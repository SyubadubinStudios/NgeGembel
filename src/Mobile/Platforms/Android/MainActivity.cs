using Android.App;
using Android.Content.PM;
using Android.OS;

namespace Mobile;

[Activity(Theme = "@android:style/Theme.Material.Light.NoActionBar", MainLauncher = true, ConfigurationChanges = ConfigChanges.ScreenSize | ConfigChanges.Orientation | ConfigChanges.UiMode | ConfigChanges.ScreenLayout | ConfigChanges.SmallestScreenSize | ConfigChanges.Density)]
public class MainActivity : Activity
{
    Android.Webkit.WebView? game;
    protected override void OnCreate(Bundle? savedInstanceState)
    {
        base.OnCreate(savedInstanceState);
        game = new Android.Webkit.WebView(this);
        game.Settings.JavaScriptEnabled = true;
        game.Settings.DomStorageEnabled = true;
        game.Settings.AllowFileAccess = false;
        game.Settings.AllowContentAccess = false;
        game.Settings.BlockNetworkLoads = true;
        game.SetWebChromeClient(new LocalSession());
        SetContentView(game);
        game.LoadUrl(LocalSession.Page);
    }

    protected override void OnPause()
    {
        game?.OnPause();
        base.OnPause();
    }

    protected override void OnResume()
    {
        base.OnResume();
        game?.OnResume();
    }

    protected override void OnDestroy()
    {
        game?.Destroy();
        game = null;
        base.OnDestroy();
    }
}
