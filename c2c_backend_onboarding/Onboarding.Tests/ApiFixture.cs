using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Onboarding.Api.Data;
using Onboarding.Api.Domain;

namespace Onboarding.Tests;

/// <summary>API ตัวจริงกับ PostgreSQL จริง แต่ละชุดทดสอบมีฐานข้อมูลของตัวเอง</summary>
public class ApiFixture : WebApplicationFactory<Program>
{
    public const string Origin = "http://localhost:3001", Password = "test-password-123", ApiKey = "test-key-test-key-test-key";
    readonly string database = $"t_{Guid.NewGuid():N}";
    public readonly string Files = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
    public virtual bool Demo => true;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Demo");
        foreach (var (k, v) in new Dictionary<string, string>
        {
            ["ConnectionStrings:Default"] = $"{Environment.GetEnvironmentVariable("TEST_DB")};Database={database}", ["App:EncryptionKey"] = Convert.ToBase64String(new byte[32]),
            ["App:FilesPath"] = Files, ["App:ManpowerApiKey"] = ApiKey, ["App:AuthRequestsPerMinute"] = "100000", ["Demo:Enabled"] = Demo.ToString(), ["Demo:Password"] = Password,
            ["App:BootstrapHrEmail"] = "first@example.com", ["App:BootstrapHrPassword"] = Password,
        }) builder.UseSetting(k, v);
    }

    public Client Anonymous() => new(this, CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false }));
    /// <summary>key แบบเดียวกับหน้าเข้าสู่ระบบ เช่น hr, team:it, hire:mp-1001</summary>
    public async Task<Client> As(string key)
    {
        var c = Anonymous();
        var href = (string?)(await c.Post("/api/demo/login", new { key }))!["href"];
        Assert.DoesNotContain("/invite/", href);
        return c;
    }
    public async Task<T> Db<T>(Func<OnboardingDb, Task<T>> read)
    {
        await using var scope = Services.CreateAsyncScope();
        return await read(scope.ServiceProvider.GetRequiredService<OnboardingDb>());
    }
    public async Task Today(DateOnly date) => await Anonymous().Post("/api/demo/date", new { date });
    public Task<string> LastMail(string to) => Db(async db => (await db.Notifications.Where(n => n.Recipient == to).OrderByDescending(n => n.CreatedAt).FirstAsync()).Body);
    public async Task<string> LastCode(string to) => System.Text.RegularExpressions.Regex.Match(await LastMail(to), @"\d{6}").Value;
}

public static class JsonText
{
    static readonly JsonSerializerOptions Plain = new() { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    /// <summary>ค่าเริ่มต้นแปลงภาษาไทยเป็นรหัส การค้นหาคำไทยจึงไม่มีวันเจอ</summary>
    public static string Readable(this JsonNode node) => node.ToJsonString(Plain);
}

public class Client(ApiFixture api, HttpClient http)
{
    public HttpClient Http => http;
    public async Task<HttpResponseMessage> Raw(HttpMethod method, string path, object? body = null, string? origin = ApiFixture.Origin)
    {
        var r = new HttpRequestMessage(method, path) { Content = body as HttpContent ?? (body is null ? null : JsonContent.Create(body, body.GetType(), options: JsonDefaults.Options)) };
        if (origin is not null) r.Headers.Add("Origin", origin);
        return await http.SendAsync(r);
    }
    async Task<JsonNode?> Ok(HttpMethod m, string path, object? body)
    {
        var r = await Raw(m, path, body);
        var text = await r.Content.ReadAsStringAsync();
        Assert.True(r.IsSuccessStatusCode, $"{m} {path}: {(int)r.StatusCode} {text}");
        return text.Length == 0 ? null : JsonNode.Parse(text);
    }
    public Task<JsonNode?> Post(string path, object? body = null) => Ok(HttpMethod.Post, path, body);
    public Task<JsonNode?> Put(string path, object body) => Ok(HttpMethod.Put, path, body);
    public Task<JsonNode?> Patch(string path, object body) => Ok(HttpMethod.Patch, path, body);
    public Task<JsonNode?> Delete(string path) => Ok(HttpMethod.Delete, path, null);
    public async Task<JsonNode> Workspace() => (await Ok(HttpMethod.Get, "/api/workspace", null))!;
    public async Task<CaseDto> Case(string id) => (await Workspace())["cases"]!.AsArray().Single(c => (string)c!["id"]! == id).Deserialize<CaseDto>(JsonDefaults.Lenient)!;

    /// <summary>คำสั่งนี้ต้องไม่สำเร็จ และข้อความต้องบอกเหตุผล</summary>
    public async Task Fails(HttpMethod m, string path, object? body, int status, string message = "")
    {
        var r = await Raw(m, path, body);
        var text = await r.Content.ReadAsStringAsync();
        Assert.True((int)r.StatusCode == status, $"{m} {path}: คาด {status} ได้ {(int)r.StatusCode} {text}");
        if (message.Length > 0) Assert.Contains(message, (string)JsonNode.Parse(text)!["message"]!);
    }
    public ApiFixture Api => api;
    public static MultipartFormDataContent Pdf(string name = "a.pdf", string content = "%PDF-1.4 test") =>
        new() { { new ByteArrayContent(System.Text.Encoding.UTF8.GetBytes(content)) { Headers = { ContentType = new("application/pdf") } }, "file", name } };
}
