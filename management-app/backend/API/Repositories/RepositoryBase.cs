using System.Text.Json;
using System.Text.Json.Serialization.Metadata;

namespace OutlineManager.API.Repositories;

public abstract class RepositoryBase<T>(ILogger<RepositoryBase<T>> logger) where T : class
{
    protected abstract string DataFilePath { get; }
    protected abstract JsonTypeInfo<List<T>> JsonTypeInfo { get; }

    /// <summary>Whether damaged data may be dropped. Only for data that is safe to lose.</summary>
    protected virtual bool DiscardDamagedData => false;

    private readonly SemaphoreSlim _fileLock = new(1, 1);

    protected async Task<TResult> WithFileLockAsync<TResult>(Func<Task<TResult>> action)
    {
        await _fileLock.WaitAsync();
        try
        {
            return await action();
        }
        finally
        {
            _fileLock.Release();
        }
    }

    /// <summary>
    /// Returns an empty list only when the file does not exist. Any other failure is thrown, because
    /// reading it as "no data" would let the next login create an admin, or the next save wipe the file.
    /// </summary>
    protected async Task<IList<T>> LoadAsync()
    {
        try
        {
            var json = await File.ReadAllTextAsync(DataFilePath);
            return JsonSerializer.Deserialize(json, JsonTypeInfo)
                ?? throw new JsonException("The file contains null instead of a list.");
        }
        catch (FileNotFoundException)
        {
            return [];
        }
        catch (JsonException ex) when (DiscardDamagedData)
        {
            logger.LogWarning(ex, "{File} is damaged and will be reset", DataFilePath);
            return [];
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "{File} could not be read. Repair it or restore a backup", DataFilePath);
            throw;
        }
    }

    /// <summary>Writes a temporary file and swaps it in, so a crash or a concurrent read never sees half a file.</summary>
    protected async Task SaveAsync(IEnumerable<T> values)
    {
        var json = JsonSerializer.SerializeToUtf8Bytes(values, JsonTypeInfo);
        var temporaryPath = DataFilePath + ".tmp";

        await using (var stream = File.Create(temporaryPath))
        {
            if (!OperatingSystem.IsWindows() && File.Exists(DataFilePath))
                File.SetUnixFileMode(temporaryPath, File.GetUnixFileMode(DataFilePath));

            await stream.WriteAsync(json);
            stream.Flush(flushToDisk: true);
        }

        File.Move(temporaryPath, DataFilePath, overwrite: true);
    }
}
