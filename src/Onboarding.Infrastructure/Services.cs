using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Minio;
using Minio.DataModel.Args;
using MimeKit;
using Onboarding.Application.Abstractions;

namespace Onboarding.Infrastructure;

/// <summary>Business clock in Asia/Bangkok with a dev-only day offset for demos ("time travel").</summary>
public class BangkokClock(TimeProvider time) : IClock
{
    public static readonly TimeZoneInfo Bangkok = TimeZoneInfo.FindSystemTimeZoneById("Asia/Bangkok");
    private static int _offsetDays;

    public static int OffsetDays { get => _offsetDays; set => Interlocked.Exchange(ref _offsetDays, value); }

    public TimeZoneInfo TimeZone => Bangkok;
    public DateTimeOffset Now => TimeZoneInfo.ConvertTime(time.GetUtcNow(), Bangkok).AddDays(_offsetDays);
    public DateOnly Today => DateOnly.FromDateTime(Now.DateTime);
}

public class OutboxSignal : IOutboxSignal
{
    private readonly SemaphoreSlim _signal = new(0, 1);
    public void Notify()
    {
        if (_signal.CurrentCount == 0)
        {
            try { _signal.Release(); } catch (SemaphoreFullException) { }
        }
    }
    public Task WaitAsync(TimeSpan timeout, CancellationToken ct) => _signal.WaitAsync(timeout, ct);
}

public class SmtpOptions
{
    public const string Section = "Smtp";
    public string Host { get; set; } = "localhost";
    public int Port { get; set; } = 1025;
    public bool UseTls { get; set; }
    public string? User { get; set; }
    public string? Password { get; set; }
    public string FromEmail { get; set; } = "onboarding@supalai.example";
    public string FromName { get; set; } = "Supalai Onboarding";
}

public class SmtpEmailSender(IOptions<SmtpOptions> options) : IEmailSender
{
    public async Task SendAsync(string toEmail, string? toName, string subject, string html, CancellationToken ct)
    {
        var o = options.Value;
        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(o.FromName, o.FromEmail));
        message.To.Add(new MailboxAddress(toName ?? toEmail, toEmail));
        message.Subject = subject;
        message.Body = new BodyBuilder { HtmlBody = html }.ToMessageBody();

        using var client = new SmtpClient();
        await client.ConnectAsync(o.Host, o.Port, o.UseTls ? SecureSocketOptions.StartTls : SecureSocketOptions.None, ct);
        if (!string.IsNullOrEmpty(o.User)) await client.AuthenticateAsync(o.User, o.Password, ct);
        await client.SendAsync(message, ct);
        await client.DisconnectAsync(true, ct);
    }
}

public class StorageOptions
{
    public const string Section = "Storage";
    /// <summary>Minio or Local.</summary>
    public string Provider { get; set; } = "Local";
    public string Endpoint { get; set; } = "localhost:9000";
    public string AccessKey { get; set; } = string.Empty;
    public string SecretKey { get; set; } = string.Empty;
    public string Bucket { get; set; } = "onboarding-attachments";
    public bool UseSsl { get; set; }
    public string LocalPath { get; set; } = "data/attachments";
}

/// <summary>Private MinIO bucket. Files are never public; downloads go through short-lived signed links.</summary>
public class MinioFileStorage : IFileStorage
{
    private readonly IMinioClient _client;
    private readonly string _bucket;
    private readonly ILogger<MinioFileStorage> _logger;
    private bool _bucketReady;

    public MinioFileStorage(IOptions<StorageOptions> options, ILogger<MinioFileStorage> logger)
    {
        var o = options.Value;
        _bucket = o.Bucket;
        _logger = logger;
        _client = new MinioClient().WithEndpoint(o.Endpoint).WithCredentials(o.AccessKey, o.SecretKey).WithSSL(o.UseSsl).Build();
    }

    private async Task EnsureBucketAsync(CancellationToken ct)
    {
        if (_bucketReady) return;
        if (!await _client.BucketExistsAsync(new BucketExistsArgs().WithBucket(_bucket), ct))
        {
            await _client.MakeBucketAsync(new MakeBucketArgs().WithBucket(_bucket), ct);
            _logger.LogInformation("Created private bucket {Bucket}", _bucket);
        }
        _bucketReady = true;
    }

    public async Task PutAsync(string key, Stream content, string contentType, CancellationToken ct)
    {
        await EnsureBucketAsync(ct);
        await _client.PutObjectAsync(new PutObjectArgs().WithBucket(_bucket).WithObject(key).WithStreamData(content).WithObjectSize(content.Length).WithContentType(contentType), ct);
    }

    public async Task<Stream> GetAsync(string key, CancellationToken ct)
    {
        await EnsureBucketAsync(ct);
        var ms = new MemoryStream();
        await _client.GetObjectAsync(new GetObjectArgs().WithBucket(_bucket).WithObject(key).WithCallbackStream(s => s.CopyTo(ms)), ct);
        ms.Position = 0;
        return ms;
    }

    public async Task DeleteAsync(string key, CancellationToken ct)
    {
        await EnsureBucketAsync(ct);
        await _client.RemoveObjectAsync(new RemoveObjectArgs().WithBucket(_bucket).WithObject(key), ct);
    }
}

/// <summary>File-system storage for tests and running without MinIO.</summary>
public class LocalFileStorage(IOptions<StorageOptions> options) : IFileStorage
{
    private string PathFor(string key)
    {
        var root = Path.GetFullPath(options.Value.LocalPath);
        var full = Path.GetFullPath(Path.Combine(root, key));
        if (!full.StartsWith(root, StringComparison.Ordinal)) throw new InvalidOperationException("invalid key");
        return full;
    }

    public async Task PutAsync(string key, Stream content, string contentType, CancellationToken ct)
    {
        var path = PathFor(key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        await using var file = File.Create(path);
        await content.CopyToAsync(file, ct);
    }

    public Task<Stream> GetAsync(string key, CancellationToken ct) => Task.FromResult<Stream>(File.OpenRead(PathFor(key)));

    public Task DeleteAsync(string key, CancellationToken ct)
    {
        var path = PathFor(key);
        if (File.Exists(path)) File.Delete(path);
        return Task.CompletedTask;
    }
}
