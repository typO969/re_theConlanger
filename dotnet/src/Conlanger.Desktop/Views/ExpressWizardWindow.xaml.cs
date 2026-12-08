using System.Windows;
using System.Windows.Controls;
using Conlanger.Core;
using Conlanger.Desktop.Services;
using Conlanger.Desktop.ViewModels;
using Conlanger.SDK;

namespace Conlanger.Desktop.Views;

public partial class ExpressWizardWindow : Window
{
    private readonly MainViewModel _viewModel;
    private LanguageProject? _previewProject;
    private string _sampleSurfaceIpa = "";
    private string _sampleWritten = "";
    private int _seed = 1042;
    private bool _ready;

    public ExpressWizardWindow(MainViewModel viewModel)
    {
        InitializeComponent();
        _viewModel = viewModel;
        SourceInitialized += (_, _) =>
            ThemeService.ApplyWindowTitleBarTheme(ThemeService.CurrentTheme, this);

        var presets = _viewModel.Top10Presets;
        BlendSoundCombo.ItemsSource = presets;
        BlendGrammarCombo.ItemsSource = presets;
        BlendScriptCombo.ItemsSource = presets;

        BlendSoundCombo.SelectedValue = "japanese";
        BlendGrammarCombo.SelectedValue = "spanish";
        BlendScriptCombo.SelectedValue = "sumerian";

        _ready = true;
        RebuildPreview();
    }

    private static string GetComboTag(ComboBox combo, string fallback)
        => (combo.SelectedItem as ComboBoxItem)?.Tag?.ToString() ?? fallback;

    private LanguageProject BuildCandidateProject()
    {
        if (WizardModeTabs.SelectedIndex == 1)
        {
            var soundId = BlendSoundCombo.SelectedValue as string ?? "japanese";
            var grammarId = BlendGrammarCombo.SelectedValue as string ?? "spanish";
            var scriptId = BlendScriptCombo.SelectedValue as string ?? "spanish";
            return ExpressLanguageBuilder.BlendPresets(soundId, grammarId, scriptId, BlendNameBox.Text, _seed);
        }

        Enum.TryParse<ExpressSoundVibe>(GetComboTag(SoundVibeCombo, "Flowing"), out var vibe);
        Enum.TryParse<ExpressInventorySize>(GetComboTag(InventorySizeCombo, "Medium"), out var size);
        Enum.TryParse<ExpressSyllableComplexity>(GetComboTag(SyllableCombo, "Simple"), out var syl);
        Enum.TryParse<WordOrder>(GetComboTag(WordOrderCombo, "SVO"), out var wo);
        Enum.TryParse<ModifierOrder>(GetComboTag(AdjOrderCombo, "BeforeNoun"), out var adjOrder);
        Enum.TryParse<AdpositionOrder>(GetComboTag(AdpositionCombo, "Preposition"), out var adpos);
        Enum.TryParse<ExpressScriptLook>(GetComboTag(ScriptLookCombo, "RomanceCursive"), out var scriptLook);
        int baseNum = int.TryParse(GetComboTag(NumeralBaseCombo, "10"), out var parsedBase) ? parsedBase : 10;

        return ExpressLanguageBuilder.BuildFromRecipe(new ExpressLanguageRecipe
        {
            Name = ExpressNameBox.Text,
            SoundVibe = vibe,
            InventorySize = size,
            SyllableComplexity = syl,
            WordOrder = wo,
            MarkPluralNouns = PluralCheck.IsChecked == true,
            MarkPastTenseVerbs = PastCheck.IsChecked == true,
            AdjectiveOrder = adjOrder,
            AdpositionType = adpos,
            NumeralBase = baseNum,
            ScriptLook = scriptLook,
            Seed = _seed
        });
    }

    private void RebuildPreview()
    {
        if (!_ready) return;
        try
        {
            var prj = BuildCandidateProject();
            _previewProject = prj;
            var engine = new LangEngine();
            var sent = engine.GenerateSentence(prj, _seed, 5);
            _sampleWritten = sent.Written;
            _sampleSurfaceIpa = string.Join(" ", sent.SurfaceWords.Select(w => string.Concat(w)));

            PreviewStatsText.Text =
                $"{prj.Consonants.Count} consonants · {prj.Vowels.Count} vowels · {prj.WordOrder} · Base-{prj.NumeralConfig.Base} · {prj.WritingSystem.Name}";
            PreviewSentenceWrittenText.Text = string.IsNullOrWhiteSpace(_sampleWritten) ? "(preview unavailable)" : _sampleWritten;
            PreviewSentenceIpaText.Text = string.IsNullOrWhiteSpace(_sampleSurfaceIpa) ? "" : $"/{_sampleSurfaceIpa}/";

            var lines = prj.Lexemes
                .Where(l => l.Pos is "N" or "V" or "ADJ" or "NUM")
                .Take(14)
                .Select(l => $"{l.Lemma,-10} [{l.Pos,-3}]  {l.Spelling ?? l.UR.Replace(" ", "")}  /{l.UR}/");
            PreviewLexiconBox.Text = string.Join(Environment.NewLine, lines);
        }
        catch (Exception ex)
        {
            PreviewStatsText.Text = $"Preview error: {ex.Message}";
        }
    }

    private void OnWizardInputChanged(object sender, EventArgs e)
        => RebuildPreview();

    private void OnReseedClick(object sender, RoutedEventArgs e)
    {
        _seed += 73;
        RebuildPreview();
    }

    private void OnPronouncePreviewClick(object sender, RoutedEventArgs e)
    {
        if (!string.IsNullOrWhiteSpace(_sampleSurfaceIpa))
            IpaAudioPlayer.PlayIpaAsync(_sampleSurfaceIpa, IpaAudioPlayer.IntonationContour.Auto, _sampleWritten);
    }

    private void OnCancelClick(object sender, RoutedEventArgs e)
    {
        DialogResult = false;
        Close();
    }

    private void OnCreateLanguageClick(object sender, RoutedEventArgs e)
    {
        try
        {
            var project = _previewProject ?? BuildCandidateProject();
            _viewModel.LoadProject(project, "(unsaved)", "");
            if (SwitchToBasicAndStepperCheck.IsChecked == true)
            {
                var updated = _viewModel.Preferences;
                updated.WorkspaceMode = "Basic";
                updated.ShowBottomStepper = true;
                _viewModel.ApplyPreferences(updated, persist: true);
            }
            _viewModel.ActiveTabIndex = 0;
            _viewModel.StatusMessage = $"Created express language '{project.Name}'";
            DialogResult = true;
            Close();
        }
        catch
        {
            DialogResult = false;
            Close();
        }
    }
}
