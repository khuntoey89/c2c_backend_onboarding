using System.Text.Json;
using System.Text.Json.Serialization;

namespace Onboarding.Api.Data;

public static class JsonDefaults
{
    public static readonly JsonSerializerOptions Options = Apply(new JsonSerializerOptions(JsonSerializerDefaults.Web));

    /// <summary>ใช้อ่านไฟล์ข้อมูลเดโม ซึ่งไม่ใส่ช่องที่ว่าง</summary>
    public static readonly JsonSerializerOptions Lenient = new(Options) { RespectRequiredConstructorParameters = false };

    public static JsonSerializerOptions Apply(JsonSerializerOptions o)
    {
        o.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
        o.RespectNullableAnnotations = true;
        o.RespectRequiredConstructorParameters = true;
        o.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false));
        return o;
    }
}
