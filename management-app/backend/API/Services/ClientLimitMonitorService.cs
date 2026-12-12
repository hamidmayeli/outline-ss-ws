using OutlineManager.API.Interfaces;
using OutlineManager.API.Models;

namespace OutlineManager.API.Services;

public class ClientLimitMonitorService : BackgroundService
{
    private readonly IClientRepository _clientRepository;
    private readonly IMetricsService _metricsService;
    private readonly IOutlineSyncService _outlineSyncService;
    private readonly ILogger<ClientLimitMonitorService> _logger;
    private readonly TimeSpan _interval;

    public ClientLimitMonitorService(
        IClientRepository clientRepository,
        IMetricsService metricsService,
        IOutlineSyncService outlineSyncService,
        AppSettings appSettings,
        ILogger<ClientLimitMonitorService> logger)
    {
        _clientRepository = clientRepository;
        _metricsService = metricsService;
        _outlineSyncService = outlineSyncService;
        _logger = logger;

        var minutes = Math.Max(1, appSettings.ClientLimitCheckMinutes);
        _interval = TimeSpan.FromMinutes(minutes);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (_logger.IsEnabled(LogLevel.Information))
        {
            _logger.LogInformation("Client limit monitor started. Interval: {IntervalMinutes} minutes", _interval.TotalMinutes);
        }

        await TryCheckLimitsAsync(stoppingToken);

        using var timer = new PeriodicTimer(_interval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await TryCheckLimitsAsync(stoppingToken);
        }
    }

    // An exception that escapes ExecuteAsync would stop the whole app.
    private async Task TryCheckLimitsAsync(CancellationToken stoppingToken)
    {
        try
        {
            await CheckLimitsAsync(stoppingToken);
        }
        catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
        {
            _logger.LogError(ex, "Client limit check failed. It will run again in {IntervalMinutes} minutes", _interval.TotalMinutes);
        }
    }

    private async Task CheckLimitsAsync(CancellationToken stoppingToken)
    {
        var clients = (await _clientRepository.GetAllAsync()).ToList();
        if (clients.Count == 0)
        {
            return;
        }

        var anyChanges = false;

        foreach (var client in clients)
        {
            if (stoppingToken.IsCancellationRequested)
            {
                return;
            }

            var usage = await _metricsService.GetClientUsageLast30DaysAsync(client.Id);
            bool isNotOverLimit() => usage.TotalBytesTransferred < client.Limit.Value;
            var shouldBeActive =
                (client.Limit is null || isNotOverLimit()) &&
                (client.ExpiresOn is null || client.ExpiresOn > DateTime.UtcNow);

            if (client.IsActive == shouldBeActive)
            {
                continue;
            }

            client.IsActive = shouldBeActive;
            await _clientRepository.UpdateAsync(client.Id, client);
            anyChanges = true;

            if (_logger.IsEnabled(LogLevel.Information))
            {
                _logger.LogInformation(
                    "Client {ClientId} status changed to {IsActive} (Usage: {UsageBytes}, Limit: {LimitBytes})",
                    client.Id,
                    client.IsActive,
                    usage.TotalBytesTransferred,
                    client.Limit);
            }
        }

        if (!anyChanges)
        {
            return;
        }

        var updatedClients = await _clientRepository.GetAllAsync();
        await _outlineSyncService.SyncClientsToOutlineAsync(updatedClients);
    }
}
