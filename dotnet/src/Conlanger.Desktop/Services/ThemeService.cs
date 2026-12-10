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

public sealed class SavedGridLength
{
    public string Type { get; set; } = "Star";
    public double Value { get; set; } = 1.0;
}

public sealed class SavedGridSplitState
{
    public List<SavedGridLength> Columns { get; set; } = new();
    public List<SavedGridLength> Rows { get; set; } = new();
}

public sealed class SavedWindowPlacement
{
    public double Width { get; set; }
    public double Height { get; set; }
    public double Left { get; set; }
    public double Top { get; set; }
    public string WindowState { get; set; } = "Normal";
}

public sealed class AppPreferences
{
    public string WorkspaceMode { get; set; } = "Advanced"; // "Basic" | "Advanced"
    public bool ShowQuickToolbar { get; set; } = true;
    public bool ShowToolbarLabels { get; set; } = false;
    public bool ShowBottomStepper { get; set; } = false;
    public bool ShowDiagnosticsBar { get; set; } = true;
    public bool PersistWindowAndSplitLayouts { get; set; } = true;
    public bool ShowDetailedTooltips { get; set; } = true;
    public bool EnableAutosave { get; set; } = true;
    public bool AutoBackupOnSaveAndReset { get; set; } = true;
    public bool ConfirmDestructiveResets { get; set; } = true;
    public bool EnableAudioDeEsser { get; set; } = true;
    public string VoiceProfile { get; set; } = "Neutral"; // "Neutral" | "Baritone" | "Tenor" | "Alto"
    public double SpeechRate { get; set; } = 1.0;
    public string DefaultIntonationStyle { get; set; } = "Auto";
    public bool RunLiveValidation { get; set; } = true;
    public bool PreferEmbeddedFontsInSketch { get; set; } = true;
    public bool StrictCustomFontOnly { get; set; } = false;

    public AppPreferences Clone() => new()
    {
        WorkspaceMode = WorkspaceMode,
        ShowQuickToolbar = ShowQuickToolbar,
        ShowToolbarLabels = ShowToolbarLabels,
        ShowBottomStepper = ShowBottomStepper,
        ShowDiagnosticsBar = ShowDiagnosticsBar,
        PersistWindowAndSplitLayouts = PersistWindowAndSplitLayouts,
        ShowDetailedTooltips = ShowDetailedTooltips,
        EnableAutosave = EnableAutosave,
        AutoBackupOnSaveAndReset = AutoBackupOnSaveAndReset,
        ConfirmDestructiveResets = ConfirmDestructiveResets,
        EnableAudioDeEsser = EnableAudioDeEsser,
        VoiceProfile = VoiceProfile,
        SpeechRate = Math.Clamp(SpeechRate, 0.75, 1.35),
        DefaultIntonationStyle = DefaultIntonationStyle,
        RunLiveValidation = RunLiveValidation,
        PreferEmbeddedFontsInSketch = PreferEmbeddedFontsInSketch,
        StrictCustomFontOnly = StrictCustomFontOnly
    };
}

public sealed class AppUserSettings
{
    public string? Theme { get; set; }
    public SavedWindowPlacement? WindowPlacement { get; set; }
    public Dictionary<string, SavedGridSplitState>? SplitLayouts { get; set; }
    public AppPreferences? Preferences { get; set; }
}

public static class ThemeService
{
    private const int DwmwaUseImmersiveDarkModeBefore20H1 = 19;
    private const int DwmwaUseImmersiveDarkMode = 20;

    private static readonly Uri LightThemeUri = new("Themes/LightTheme.xaml", UriKind.Relative);
    private static readonly Uri DarkThemeUri = new("Themes/DarkTheme.xaml", UriKind.Relative);
    private static readonly SemaphoreSlim SettingsLock = new(1, 1);

    private static string SettingsPath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Conlanger",
        "settings.json");

    public static AppThemeMode CurrentTheme { get; private set; } = AppThemeMode.Light;

    [DllImport("dwmapi.dll", PreserveSig = true)]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

    public static AppUserSettings LoadSettingsSnapshot()
    {
        try
        {
            if (File.Exists(SettingsPath))
            {
                var json = File.ReadAllText(SettingsPath);
                return JsonSerializer.Deserialize<AppUserSettings>(json, ProjectFactory.JsonOptions) ?? new AppUserSettings();
            }
        }
        catch
        {
            // Silent UI settings fallback
        }
        return new AppUserSettings();
    }

    public static AppPreferences GetPreferencesSnapshot()
        => (LoadSettingsSnapshot().Preferences ?? new AppPreferences()).Clone();

    public static Task SavePreferencesAsync(AppPreferences preferences, CancellationToken ct = default)
        => UpdateSettingsAsync(s => s.Preferences = preferences.Clone(), ct);

    public static async Task UpdateSettingsAsync(Action<AppUserSettings> mutator, CancellationToken ct = default)
    {
        await SettingsLock.WaitAsync(ct).ConfigureAwait(false);
        try
        {
            var settings = LoadSettingsSnapshot();
            mutator(settings);
            var dir = Path.GetDirectoryName(SettingsPath);
            if (!string.IsNullOrEmpty(dir))
                Directory.CreateDirectory(dir);
            var json = JsonSerializer.Serialize(settings, ProjectFactory.JsonOptions);
            await File.WriteAllTextAsync(SettingsPath, json, ct).ConfigureAwait(false);
        }
        catch
        {
            // Silent persistence guard for UI preferences
        }
        finally
        {
            SettingsLock.Release();
        }
    }

    public static AppThemeMode LoadSavedOrSystemTheme()
    {
        try
        {
            var parsed = LoadSettingsSnapshot();
            if (string.Equals(parsed.Theme, "dark", StringComparison.OrdinalIgnoreCase))
                return AppThemeMode.Dark;
            if (string.Equals(parsed.Theme, "light", StringComparison.OrdinalIgnoreCase))
                return AppThemeMode.Light;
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

    public static Task SaveThemeAsync(AppThemeMode mode, CancellationToken ct = default)
        => UpdateSettingsAsync(s => s.Theme = mode == AppThemeMode.Dark ? "dark" : "light", ct);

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
