using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using OutlineManager.API.DTOs;
using OutlineManager.API.Interfaces;
using OutlineManager.API.Models;
using OutlineManager.API.Services;
using System.Net;
using System.Net.Http.Json;

namespace OutlineManager.API.Tests.TestCases;

public class DataFileIsDamaged : TestCaseBase
{
    private static readonly LoginRequest Login = new() { Username = "intruder", Password = "password123" };

    [Theory]
    [InlineData("")]
    [InlineData("null")]
    [InlineData("[{\"Id\":\"1\",\"Usern")]
    public async Task When_UsersFileIsDamaged_LoginFails_And_FileIsKept(string content)
    {
        await _fixture.SetDataFile("users.json", content);

        var response = await _fixture.CreateClient().PostAsJsonAsync("/api/v1/auth/login", Login);

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal(content, await _fixture.GetDataFile("users.json"));
    }

    [Fact]
    public async Task When_ClientsFileIsDamaged_CreatingClientFails_And_FileIsKept()
    {
        const string content = "[{\"Id\":\"1\",\"Na";
        await _fixture.SetDataFile("clients.json", content);

        var response = await _fixture.GetAuthenticatedClient()
            .PostAsJsonAsync("/api/v1/clients", new CreateClientRequest { Name = "New client" });

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal(content, await _fixture.GetDataFile("clients.json"));
    }

    [Fact]
    public async Task When_RefreshTokensFileIsDamaged_LoginStillWorks()
    {
        await _fixture.SetDataFile("refresh-tokens.json", "[{");

        var response = await _fixture.CreateClient().PostAsJsonAsync("/api/v1/auth/login", Login);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Single(await _fixture.GetRefreshTokens());
    }

    [Fact]
    public async Task When_LimitCheckFails_MonitorKeepsRunning()
    {
        var clientRepository = Substitute.For<IClientRepository>();
        clientRepository.GetAllAsync().Returns<IEnumerable<Client>>(_ => throw new IOException("unreadable"));
        using var monitor = new ClientLimitMonitorService(
            clientRepository,
            Substitute.For<IMetricsService>(),
            Substitute.For<IOutlineSyncService>(),
            _fixture.Services.GetRequiredService<AppSettings>(),
            NullLogger<ClientLimitMonitorService>.Instance);

        await monitor.StartAsync(CancellationToken.None);
        await Task.Delay(100);

        await clientRepository.Received(1).GetAllAsync();
        Assert.False(monitor.ExecuteTask!.IsCompleted);
        await monitor.StopAsync(CancellationToken.None);
    }
}
