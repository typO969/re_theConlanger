using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
using Conlanger.Core;
using Microsoft.Win32;

namespace Conlanger.Desktop.Services;

public enum AppThemeMode
{
    Light,
    Dark
}

public static class ThemeService
{
    private const int DwmwaUseImmersiveDarkModeBefore20H1 = 19;
    private const int DwmwaUseImmersiveDarkMode = 20;

    private static readonly Uri LightThemeUri = new("Themes/LightTheme.xaml", UriKind.Relative);
    private static readonly Uri DarkThemeUri = new("Themes/DarkTheme.xaml", UriKind.Relative);

    private sealed record UserThemeSettings(string Theme);

    private static string SettingsPath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Conlanger",
        "settings.json");

    public static AppThemeMode CurrentTheme { get; private set; } = AppThemeMode.Light;

    [DllImport("dwmapi.dll", PreserveSig = true)]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

    public static AppThemeMode LoadSavedOrSystemTheme()
    {
        try
        {
            if (File.Exists(SettingsPath))
            {
                var json = File.ReadAllText(SettingsPath);
                var parsed = JsonSerializer.Deserialize<UserThemeSettings>(json, ProjectFactory.JsonOptions);
                if (string.Equals(parsed?.Theme, "dark", StringComparison.OrdinalIgnoreCase))
                    return AppThemeMode.Dark;
                if (string.Equals(parsed?.Theme, "light", StringComparison.OrdinalIgnoreCase))
                    return AppThemeMode.Light;
            }
        }
        catch
        {
            // Silent UI settings fallback
        }

        try
        {
            var raw = Registry.GetValue(
                @"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize",
                "AppsUseLightTheme",
                1);
            if (raw is int appsUseLightTheme && appsUseLightTheme == 0)
                return AppThemeMode.Dark;
        }
        catch
        {
            // Ignore registry unavailability
        }

        return AppThemeMode.Light;
    }

    public static async Task SaveThemeAsync(AppThemeMode mode, CancellationToken ct = default)
    {
        try
        {
            var dir = Path.GetDirectoryName(SettingsPath);
            if (!string.IsNullOrEmpty(dir))
                Directory.CreateDirectory(dir);
            var payload = new UserThemeSettings(mode == AppThemeMode.Dark ? "dark" : "light");
            var json = JsonSerializer.Serialize(payload, ProjectFactory.JsonOptions);
            await File.WriteAllTextAsync(SettingsPath, json, ct).ConfigureAwait(false);
        }
        catch
        {
            // Silent persistence guard for UI preferences
        }
    }

    public static void ApplyTheme(AppThemeMode mode, Window? targetWindow = null)
    {
        CurrentTheme = mode;
        try
        {
            var app = Application.Current;
            if (app is not null)
            {
                var merged = app.Resources.MergedDictionaries;
                var targetUri = mode == AppThemeMode.Dark ? DarkThemeUri : LightThemeUri;
                var existing = merged.FirstOrDefault(d =>
                    d.Source is not null &&
                    (d.Source.OriginalString.EndsWith("Themes/LightTheme.xaml", StringComparison.OrdinalIgnoreCase) ||
                     d.Source.OriginalString.EndsWith("Themes/DarkTheme.xaml", StringComparison.OrdinalIgnoreCase)));

                var replacement = new ResourceDictionary { Source = targetUri };
                if (existing is not null)
                {
                    int idx = merged.IndexOf(existing);
                    merged[idx] = replacement;
                }
                else
                {
                    merged.Insert(0, replacement);
                }
            }
        }
        catch
        {
            // Silent guard for theme dictionary swap
        }

        ApplyWindowTitleBarTheme(mode, targetWindow);
    }

    public static void ApplyWindowTitleBarTheme(AppThemeMode mode, Window? targetWindow = null)
    {
        try
        {
            var windows = new List<Window>();
            if (targetWindow is not null)
            {
                windows.Add(targetWindow);
            }
            else if (Application.Current is not null)
            {
                foreach (Window w in Application.Current.Windows)
                    windows.Add(w);
            }

            int useDark = mode == AppThemeMode.Dark ? 1 : 0;
            foreach (var w in windows)
            {
                var hwnd = new WindowInteropHelper(w).Handle;
                if (hwnd == IntPtr.Zero) continue;
                int hr = DwmSetWindowAttribute(hwnd, DwmwaUseImmersiveDarkMode, ref useDark, sizeof(int));
                if (hr != 0)
                    _ = DwmSetWindowAttribute(hwnd, DwmwaUseImmersiveDarkModeBefore20H1, ref useDark, sizeof(int));
            }
        }
        catch
        {
            // Silent Win32 DWM interop guard on unsupported OS builds
        }
    }
}
