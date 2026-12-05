using System.Windows;
using Conlanger.Desktop.Services;

namespace Conlanger.Desktop;

public partial class App : Application
{
    protected override void OnStartup(StartupEventArgs e)
    {
        try
        {
            var initialTheme = ThemeService.LoadSavedOrSystemTheme();
            ThemeService.ApplyTheme(initialTheme);
        }
        catch
        {
            // Keep default Light theme if startup preference lookup fails
        }

        base.OnStartup(e);
    }
}
