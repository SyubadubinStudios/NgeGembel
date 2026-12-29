using System.Windows;
using Microsoft.AspNetCore.Components.WebView.Wpf;
using Microsoft.Extensions.DependencyInjection;

class Program
{
    [STAThread]
    static void Main()
    {
        var app = new Application();
        var services = new ServiceCollection();
        services.AddWpfBlazorWebView();
        using var provider = services.BuildServiceProvider();
        var view = new BlazorWebView { HostPage = "wwwroot/index.html", Services = provider };
        view.RootComponents.Add(new RootComponent { Selector = "#game", ComponentType = typeof(Game.Play) });
        app.Run(new Window { Title = "Nge-Gembel • Syubadubin Studios", Width = 1360, Height = 840, Content = view });
    }
}
