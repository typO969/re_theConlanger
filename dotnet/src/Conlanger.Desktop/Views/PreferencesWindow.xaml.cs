using System.Windows;
using System.Windows.Controls;
using Conlanger.Desktop.Services;
using Conlanger.Desktop.ViewModels;

namespace Conlanger.Desktop.Views;

public partial class PreferencesWindow : Window
{
    private readonly MainViewModel _viewModel;
    private readonly Window _ownerWindow;

    public PreferencesWindow(MainViewModel viewModel, Window ownerWindow)
    {
        InitializeComponent();
        _viewModel = viewModel;
        _ownerWindow = ownerWindow;
        SourceInitialized += (_, _) =>
            ThemeService.ApplyWindowTitleBarTheme(ThemeService.CurrentTheme, this);

        LoadFrom(_viewModel.Preferences, _viewModel.IsDarkTheme);
    }

    private void LoadFrom(AppPreferences prefs, bool isDark)
    {
        SelectComboTag(WorkspaceModeCombo, prefs.WorkspaceMode);
        DarkThemeCheck.IsChecked = isDark;
        ShowQuickToolbarCheck.IsChecked = prefs.ShowQuickToolbar;
        ShowToolbarLabelsCheck.IsChecked = prefs.ShowToolbarLabels;
        ShowBottomStepperCheck.IsChecked = prefs.ShowBottomStepper;
        ShowDiagnosticsBarCheck.IsChecked = prefs.ShowDiagnosticsBar;
        PersistLayoutsCheck.IsChecked = prefs.PersistWindowAndSplitLayouts;
        ShowTooltipsCheck.IsChecked = prefs.ShowDetailedTooltips;

        EnableAutosaveCheck.IsChecked = prefs.EnableAutosave;
        AutoBackupCheck.IsChecked = prefs.AutoBackupOnSaveAndReset;
        ConfirmResetsCheck.IsChecked = prefs.ConfirmDestructiveResets;

        EnableDeEsserCheck.IsChecked = prefs.EnableAudioDeEsser;
        SelectComboTag(VoiceProfileCombo, prefs.VoiceProfile);
        SelectComboTag(SpeechRateCombo, prefs.SpeechRate.ToString(System.Globalization.CultureInfo.InvariantCulture));
        SelectComboTag(IntonationCombo, prefs.DefaultIntonationStyle);

        RunLiveValidationCheck.IsChecked = prefs.RunLiveValidation;
        EmbedFontsInSketchCheck.IsChecked = prefs.PreferEmbeddedFontsInSketch;
        StrictCustomFontCheck.IsChecked = prefs.StrictCustomFontOnly;
    }

    private static void SelectComboTag(ComboBox combo, string? tag)
    {
        foreach (ComboBoxItem item in combo.Items)
        {
            if (string.Equals(item.Tag?.ToString(), tag, StringComparison.OrdinalIgnoreCase))
            {
                combo.SelectedItem = item;
                return;
            }
        }
        if (combo.Items.Count > 0)
            combo.SelectedIndex = 0;
    }

    private static string GetSelectedTag(ComboBox combo, string fallback)
        => (combo.SelectedItem as ComboBoxItem)?.Tag?.ToString() ?? fallback;

    private AppPreferences BuildPreferences()
    {
        var rateRaw = GetSelectedTag(SpeechRateCombo, "1.0");
        double rate = double.TryParse(rateRaw, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var parsed)
            ? Math.Clamp(parsed, 0.75, 1.35)
            : 1.0;
        return new()
        {
            WorkspaceMode = GetSelectedTag(WorkspaceModeCombo, "Advanced"),
            ShowQuickToolbar = ShowQuickToolbarCheck.IsChecked == true,
            ShowToolbarLabels = ShowToolbarLabelsCheck.IsChecked == true,
            ShowBottomStepper = ShowBottomStepperCheck.IsChecked == true,
            ShowDiagnosticsBar = ShowDiagnosticsBarCheck.IsChecked == true,
            PersistWindowAndSplitLayouts = PersistLayoutsCheck.IsChecked == true,
            ShowDetailedTooltips = ShowTooltipsCheck.IsChecked == true,
            EnableAutosave = EnableAutosaveCheck.IsChecked == true,
            AutoBackupOnSaveAndReset = AutoBackupCheck.IsChecked == true,
            ConfirmDestructiveResets = ConfirmResetsCheck.IsChecked == true,
            EnableAudioDeEsser = EnableDeEsserCheck.IsChecked == true,
            VoiceProfile = GetSelectedTag(VoiceProfileCombo, "Neutral"),
            SpeechRate = rate,
            DefaultIntonationStyle = GetSelectedTag(IntonationCombo, "Auto"),
            RunLiveValidation = RunLiveValidationCheck.IsChecked == true,
            PreferEmbeddedFontsInSketch = EmbedFontsInSketchCheck.IsChecked == true,
            StrictCustomFontOnly = StrictCustomFontCheck.IsChecked == true
        };
    }

    private async void OnResetLayoutsNowClick(object sender, RoutedEventArgs e)
    {
        await LayoutPersistenceService.ResetAllLayoutsAsync(_ownerWindow);
        _viewModel.StatusMessage = "Panel proportions reset to defaults";
    }

    private void OnRestoreDefaultsClick(object sender, RoutedEventArgs e)
    {
        LoadFrom(new AppPreferences(), _viewModel.IsDarkTheme);
    }

    private void OnCancelClick(object sender, RoutedEventArgs e)
    {
        DialogResult = false;
        Close();
    }

    private void OnSaveClick(object sender, RoutedEventArgs e)
    {
        bool wantDark = DarkThemeCheck.IsChecked == true;
        if (_viewModel.IsDarkTheme != wantDark)
            _viewModel.IsDarkTheme = wantDark;

        _viewModel.ApplyPreferences(BuildPreferences(), persist: true);
        DialogResult = true;
        Close();
    }
}
