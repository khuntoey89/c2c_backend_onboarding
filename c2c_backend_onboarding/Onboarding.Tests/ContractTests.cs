using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Extensions.Configuration;
using Onboarding.Api.Data;
using Onboarding.Api.Domain;

namespace Onboarding.Tests;

/// <summary>กติกาฝั่ง API ต้องให้ผลเท่ากับหน้าเว็บ ค่าที่คาดสร้างจาก src/data/contract.test.ts</summary>
public class ContractTests
{
    record ViewCase(StaffRole Role, string Id, JsonNode? View = null);
    record StateCase(DateOnly Today, string Id, CaseStatus Status, List<RoundState> Rounds);
    record NoticeCase(DateOnly Today, JsonNode Role, List<string> Lines);
    record Expected(List<CaseDto> ExtraCases, List<JsonNode> Views, List<StateCase> States, List<NoticeCase> Notices);

    static readonly Cipher Cipher = new(new ConfigurationBuilder().AddInMemoryCollection([new("App:EncryptionKey", Convert.ToBase64String(new byte[32]))]).Build());
    static readonly Expected Data = JsonSerializer.Deserialize<Expected>(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "expected.json")), JsonDefaults.Lenient)!;
    static readonly List<OnboardingCase> Cases = Seeder.File.Value.Cases.Concat(Data.ExtraCases).Select(d =>
    {
        var c = CaseFactory.From(d, Cipher);
        for (var i = 0; i < c.Logs.Count; i++) c.Logs[i].Id = i + 1;
        return c;
    }).ToList();

    static Actor ActorOf(JsonNode role)
    {
        var r = role.Deserialize<StaffRole>(JsonDefaults.Lenient)!;
        return new Actor(Guid.Empty, "", r.Kind, r.Department, r.OrgUnits ?? [], (string?)role["caseId"]);
    }

    [Fact]
    public void แต่ละบทบาทเห็นข้อมูลเท่ากันทั้งสองฝั่ง()
    {
        Assert.NotEmpty(Data.Views);
        foreach (var v in Data.Views)
        {
            var actual = JsonSerializer.SerializeToNode(Visibility.View(ActorOf(v["role"]!), Cases.Single(c => c.Id == (string)v["id"]!)), JsonDefaults.Options);
            var (a, e) = (Normal(actual), Normal(v["view"]?.DeepClone()));
            Assert.True(JsonNode.DeepEquals(a, e), $"{v["role"]!.ToJsonString()} ดู {v["id"]}\nคาด {e?.ToJsonString()}\nได้ {a?.ToJsonString()}");
        }
    }

    /// <summary>ลำดับของสองรายการนี้ไม่มีความหมาย</summary>
    static JsonNode? Normal(JsonNode? view)
    {
        if (view is null) return null;
        foreach (var (list, key) in new[] { ("policies", "policyId"), ("quizzes", "courseId") })
            view[list] = new JsonArray(view[list]!.AsArray().OrderBy(x => (string)x![key]!).Select(x => x!.DeepClone()).ToArray());
        return view;
    }

    [Fact]
    public void สถานะและรอบติดตามตรงกัน()
    {
        Assert.NotEmpty(Data.States);
        foreach (var s in Data.States)
        {
            var c = Cases.Single(c => c.Id == s.Id);
            Assert.Equal((s.Id, s.Status), (c.Id, c.Status()));
            Assert.Equal(s.Rounds, Rules.FollowUpDays.Select(d => c.Round(d, s.Today)));
        }
    }

    [Fact]
    public void เรื่องที่แจ้งตรงกัน()
    {
        Assert.Contains(Data.Notices, n => n.Lines.Count > 0);
        foreach (var n in Data.Notices) Assert.Equal(n.Lines, Notices.For(ActorOf(n.Role), Cases, n.Today).Select(x => $"{x.Text} -> {x.Href}"));
    }

    [Theory]
    [InlineData(1, 1), InlineData(3, 2), InlineData(4, 3), InlineData(5, 4), InlineData(6, 4)]
    public void ผ่านที่สองในสาม(int total, int need) => Assert.Equal(need, Rules.PassScore(total));

    [Fact]
    public void วันที่119นับวันเริ่มงานเป็นวันที่1()
    {
        var start = new DateOnly(2027, 1, 19);
        Assert.Equal(new DateOnly(2027, 5, 17), Dates.ProbationEnd(start));
        Assert.Equal(new DateOnly(2027, 5, 10), Dates.EvaluationOpens(start));
        Assert.Equal("19 มกราคม 2570", Dates.FormatLong(start));
    }

    [Fact]
    public void เข้ารหัสแล้วอ่านกลับได้และแก้ข้อความไม่ได้()
    {
        var secret = Cipher.Encrypt("0000001234");
        Assert.DoesNotContain("1234", secret);
        Assert.Equal("0000001234", Cipher.Decrypt(secret));
        var bytes = Convert.FromBase64String(secret);
        bytes[^1] ^= 1;
        Assert.ThrowsAny<System.Security.Cryptography.CryptographicException>(() => Cipher.Decrypt(Convert.ToBase64String(bytes)));
    }
}
