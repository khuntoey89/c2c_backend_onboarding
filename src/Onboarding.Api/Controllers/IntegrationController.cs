using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Onboarding.Api.Auth;
using Onboarding.Application.Dtos;
using Onboarding.Application.Services;

namespace Onboarding.Api.Controllers;

/// <summary>Manpower → Onboarding. Authenticated with X-Api-Key (+ optional HMAC X-Signature of the body).</summary>
[ApiController]
[Route("api/integrations/manpower")]
public class IntegrationController(CaseEngine engine, IConfiguration config, ILogger<IntegrationController> logger) : ControllerBase
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() } };

    /// <summary>202 accepted · 200 duplicate (already received) · 400 bad payload · 401 bad key · 409 case already exists with another eventId.</summary>
    [HttpPost("events")]
    [RequestSizeLimit(256 * 1024)]
    public async Task<IActionResult> Receive(CancellationToken ct)
    {
        using var reader = new StreamReader(Request.Body, Encoding.UTF8);
        var raw = await reader.ReadToEndAsync(ct);

        if (!IsAuthorized(raw, out var reason))
        {
            logger.LogWarning("Rejected Manpower event: {Reason}", reason);
            return Problem(statusCode: 401, title: reason);
        }
        HttpContext.Items[CurrentUser.IntegrationItemKey] = true;

        ManpowerEvent? evt;
        try { evt = JsonSerializer.Deserialize<ManpowerEvent>(raw, Json); }
        catch (JsonException ex) { return ValidationProblem(new ValidationProblemDetails(new Dictionary<string, string[]> { ["body"] = [$"JSON ไม่ถูกต้อง: {ex.Message}"] })); }

        var result = await engine.HandleAsync(evt!, raw, ct);
        var body = new { outcome = result.Outcome.ToString().ToUpperInvariant(), caseId = result.CaseId, message = result.Message };
        return result.Outcome switch
        {
            EventOutcome.Duplicate => Ok(body),
            EventOutcome.Conflict => Problem(statusCode: 409, title: result.Message),
            _ => Accepted(body),
        };
    }

    private bool IsAuthorized(string raw, out string reason)
    {
        var expected = config["Integration:ManpowerApiKey"];
        var provided = Request.Headers["X-Api-Key"].ToString();
        if (string.IsNullOrEmpty(expected) || !FixedEquals(expected, provided)) { reason = "X-Api-Key ไม่ถูกต้อง"; return false; }

        var secret = config["Integration:HmacSecret"];
        if (!string.IsNullOrEmpty(secret))
        {
            var signature = Request.Headers["X-Signature"].ToString();
            var mac = Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(raw)));
            if (!FixedEquals($"sha256={mac}", signature)) { reason = "X-Signature ไม่ถูกต้อง"; return false; }
        }
        reason = string.Empty;
        return true;
    }

    private static bool FixedEquals(string a, string b) =>
        CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(a), Encoding.UTF8.GetBytes(b));
}
