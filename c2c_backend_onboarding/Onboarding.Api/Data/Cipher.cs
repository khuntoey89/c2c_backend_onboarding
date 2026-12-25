using System.Security.Cryptography;
using System.Text;

namespace Onboarding.Api.Data;

/// <summary>เข้ารหัสข้อมูลส่วนตัวก่อนเก็บ (AES-256-GCM) และทำ hash ของ token กับ OTP</summary>
public class Cipher
{
    const int Nonce = 12, Tag = 16;
    readonly byte[] key, hashKey;

    public Cipher(IConfiguration config)
    {
        var secret = Convert.FromBase64String(config["App:EncryptionKey"] ?? throw new InvalidOperationException("ต้องกำหนด App__EncryptionKey"));
        if (secret.Length != 32) throw new InvalidOperationException("App__EncryptionKey ต้องเป็นข้อมูล 32 ไบต์ในรูปแบบ base64");
        key = HKDF.DeriveKey(HashAlgorithmName.SHA256, secret, 32, info: "fields"u8.ToArray());
        hashKey = HKDF.DeriveKey(HashAlgorithmName.SHA256, secret, 32, info: "tokens"u8.ToArray());
    }

    public string Encrypt(string text)
    {
        if (text.Length == 0) return "";
        var plain = Encoding.UTF8.GetBytes(text);
        var output = new byte[Nonce + Tag + plain.Length];
        RandomNumberGenerator.Fill(output.AsSpan(0, Nonce));
        using var aes = new AesGcm(key, Tag);
        aes.Encrypt(output.AsSpan(0, Nonce), plain, output.AsSpan(Nonce + Tag), output.AsSpan(Nonce, Tag));
        return Convert.ToBase64String(output);
    }

    public string Decrypt(string stored)
    {
        if (stored.Length == 0) return "";
        var data = Convert.FromBase64String(stored);
        var plain = new byte[data.Length - Nonce - Tag];
        using var aes = new AesGcm(key, Tag);
        aes.Decrypt(data.AsSpan(0, Nonce), data.AsSpan(Nonce + Tag), data.AsSpan(Nonce, Tag), plain);
        return Encoding.UTF8.GetString(plain);
    }

    public string Hash(string value) => Convert.ToHexString(HMACSHA256.HashData(hashKey, Encoding.UTF8.GetBytes(value)));
    public static string NewToken() => Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();
}
