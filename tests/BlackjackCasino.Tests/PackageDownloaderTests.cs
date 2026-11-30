using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using BlackjackCasino.Update;

namespace BlackjackCasino.Tests;

public sealed class PackageDownloaderTests : IDisposable
{
    private readonly string root = Path.Combine(Path.GetTempPath(), "BlackjackCasino.Tests", Guid.NewGuid().ToString("N"));

    public PackageDownloaderTests()
    {
        Directory.CreateDirectory(root);
    }

    [Fact]
    public async Task DownloadAndVerifyAsync_ReleasesDownloadedFileBeforeVerificationAndReturn()
    {
        byte[] payload = "blackjack-update-payload"u8.ToArray();
        string sha256 = Convert.ToHexString(SHA256.HashData(payload));

        using var httpClient = new HttpClient(new StaticResponseHandler(payload));
        var downloader = new PackageDownloader(httpClient);
        var package = new UpdatePackage
        {
            Url = "https://updates.example.test/blackjack.zip",
            Sha256 = sha256,
            SizeBytes = payload.Length,
        };

        string path = await downloader.DownloadAndVerifyAsync(package, root);

        Assert.Equal(payload, await File.ReadAllBytesAsync(path));

        await using FileStream exclusive = new(
            path,
            FileMode.Open,
            FileAccess.ReadWrite,
            FileShare.None,
            bufferSize: 4096,
            useAsync: true);
        Assert.Equal(payload.Length, exclusive.Length);
    }

    [Fact]
    public async Task DownloadProgressIsBoundedMonotonicAndFinishesAfterVerification()
    {
        byte[] payload = new byte[16 * 1024 * 1024];
        using var httpClient = new HttpClient(new StaticResponseHandler(payload));
        var downloader = new PackageDownloader(httpClient);
        var package = new UpdatePackage
        {
            Url = "https://updates.example.test/blackjack.zip",
            Sha256 = Convert.ToHexString(SHA256.HashData(payload)),
            SizeBytes = payload.Length,
        };
        var progress = new RecordingProgress();
        string path = await downloader.DownloadAndVerifyAsync(package, root, progress);

        Assert.Equal(payload.Length, new FileInfo(path).Length);
        Assert.InRange(progress.Values.Count, 2, 101);
        Assert.Equal(1d, progress.Values[^1]);
        Assert.All(progress.Values.Take(progress.Values.Count - 1), value => Assert.InRange(value, 0d, .99d));
        for (int i = 1; i < progress.Values.Count; i++)
            Assert.True(progress.Values[i] > progress.Values[i - 1]);
    }

    [Fact]
    public async Task FailedVerificationNeverReportsCompletionAndDeletesPartialPackage()
    {
        byte[] payload = "incorrect-package"u8.ToArray();
        using var httpClient = new HttpClient(new StaticResponseHandler(payload));
        var downloader = new PackageDownloader(httpClient);
        var package = new UpdatePackage
        {
            Url = "https://updates.example.test/blackjack.zip",
            Sha256 = new string('0', 64),
            SizeBytes = payload.Length,
        };
        var progress = new RecordingProgress();
        await Assert.ThrowsAsync<InvalidDataException>(() =>
            downloader.DownloadAndVerifyAsync(package, root, progress));
        Assert.DoesNotContain(1d, progress.Values);
        Assert.Empty(Directory.EnumerateFiles(root));
    }

    private sealed class RecordingProgress : IProgress<double>
    {
        public List<double> Values { get; } = [];
        public void Report(double value) => Values.Add(value);
    }

    public void Dispose()
    {
        try
        {
            if (Directory.Exists(root))
            {
                Directory.Delete(root, recursive: true);
            }
        }
        catch
        {
        }
    }

    private sealed class StaticResponseHandler(byte[] payload) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var response = new HttpResponseMessage(HttpStatusCode.OK)
            {
                RequestMessage = request,
                Content = new ByteArrayContent(payload),
            };
            response.Content.Headers.ContentLength = payload.Length;
            return Task.FromResult(response);
        }
    }
}
