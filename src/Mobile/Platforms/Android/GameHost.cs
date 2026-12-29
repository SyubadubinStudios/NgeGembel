using Android.Webkit;
using System.Text.Json;
using Game;

namespace Mobile;

// Strictly lock the Android WebView to bundled offline android_asset files.
sealed class OfflineAssetClient : WebViewClient
{
    public override bool ShouldOverrideUrlLoading(Android.Webkit.WebView? view, IWebResourceRequest? request)
    {
        var url = request?.Url?.ToString();
        return url is null || !url.StartsWith("file:///android_asset/", StringComparison.Ordinal);
    }
}

// Dispatch local game actions on the WebView UI thread.
sealed class LocalSession : WebChromeClient
{
    public const string Page = "file:///android_asset/wwwroot/_content/Game/android.html";

    public override bool OnJsPrompt(Android.Webkit.WebView? view, string? url, string? message, string? defaultValue, JsPromptResult? result)
    {
        if (url != Page || result is null || defaultValue is null) return false;
        result.Confirm(message == "data" ? Data() : Call(message!, defaultValue));
        return true;
    }

    readonly Play game = new();
    static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public string Data() => JsonSerializer.Serialize(new object[] { World.Places, World.Story, World.Endings, World.Outcomes }, Json);

    public string Call(string name, string args)
    {
        using var doc = JsonDocument.Parse(args);
        var values = doc.RootElement;
        object result = name switch
        {
            "Start" => game.Start(values[0].Deserialize<World>(Json) ?? new()),
            "Step" => game.Step(values[0].GetDouble(), values[1].GetDouble(), values[2].GetInt32(),
                values[3].GetBoolean(), values[4].GetInt32(), values[5].GetInt32()),
            _ => throw new InvalidOperationException()
        };
        return JsonSerializer.Serialize(result, Json);
    }
}
