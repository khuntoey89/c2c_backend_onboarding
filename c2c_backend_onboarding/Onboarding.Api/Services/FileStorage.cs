using Microsoft.Extensions.Options;
using Onboarding.Api.Domain;

namespace Onboarding.Api.Services;

/// <summary>เก็บไฟล์นอกโฟลเดอร์เว็บ ชื่อไฟล์จริงเป็นรหัสสุ่ม ชื่อเดิมอยู่ในฐานข้อมูลเท่านั้น</summary>
public class FileStorage(IOptions<AppOptions> app)
{
    public const long MaxBytes = 10 * 1024 * 1024;
    string Root => app.Value.FilesPath;

    public async Task<string> Save(IFormFile file)
    {
        if (file.Length > MaxBytes) throw new RuleException("ไฟล์ต้องไม่เกิน 10 MB");
        await using var input = file.OpenReadStream();
        var head = new byte[8];
        var read = await input.ReadAtLeastAsync(head, 8, throwOnEndOfStream: false);
        if (TypeOf(head.AsSpan(0, read)) is null) throw new RuleException("ใช้ได้เฉพาะไฟล์ PDF, PNG หรือ JPG");
        input.Position = 0;
        System.IO.Directory.CreateDirectory(Root);
        var key = Guid.NewGuid().ToString("N");
        await using var output = File.Create(Path.Combine(Root, key));
        await input.CopyToAsync(output);
        return key;
    }

    public (Stream Stream, string Type) Open(string key)
    {
        var path = Path.Combine(Root, Guid.ParseExact(key, "N").ToString("N"));
        if (!File.Exists(path)) throw new RuleException("ไม่พบไฟล์ในที่เก็บ", 404);
        var stream = File.OpenRead(path);
        var head = new byte[8];
        var read = stream.ReadAtLeast(head, 8, throwOnEndOfStream: false);
        stream.Position = 0;
        return (stream, TypeOf(head.AsSpan(0, read)) ?? "application/octet-stream");
    }

    public void Delete(string key) => File.Delete(Path.Combine(Root, key));
    public void Clear() { if (System.IO.Directory.Exists(Root)) foreach (var f in System.IO.Directory.GetFiles(Root)) File.Delete(f); }

    /// <summary>ดูจากเนื้อไฟล์ ไม่เชื่อนามสกุลหรือชนิดที่เบราว์เซอร์บอก</summary>
    static string? TypeOf(ReadOnlySpan<byte> head) =>
        head.StartsWith("%PDF-"u8) ? "application/pdf"
        : head.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) ? "image/png"
        : head.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]) ? "image/jpeg" : null;
}
