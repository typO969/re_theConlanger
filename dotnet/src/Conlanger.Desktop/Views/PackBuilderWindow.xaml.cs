using System.Collections.ObjectModel;
using System.ComponentModel;
using System.IO;
using System.Runtime.CompilerServices;
using System.Text.RegularExpressions;
using System.Windows;
using System.Windows.Controls;
using Conlanger.Core;
using Conlanger.Desktop.Services;
using Conlanger.Desktop.ViewModels;
using Conlanger.SDK;
using Microsoft.Win32;

namespace Conlanger.Desktop.Views;

public partial class PackBuilderWindow : Window
{
    public sealed class PackCheckItem : INotifyPropertyChanged
    {
        private bool _isSelected = true;

        public string Key { get; init; } = "";
        public int Index { get; init; }
        public string Title { get; init; } = "";
        public string Subtitle { get; init; } = "";

        public bool IsSelected
        {
            get => _isSelected;
            set
            {
                if (_isSelected == value) return;
                _isSelected = value;
                OnPropertyChanged();
            }
        }

        public event PropertyChangedEventHandler? PropertyChanged;
        private void OnPropertyChanged([CallerMemberName] string? prop = null) =>
            PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(prop));
    }

    private readonly MainViewModel _viewModel;
    private readonly LanguageProject _project;
    private readonly ObservableCollection<PackCheckItem> _phonemes = new();
    private readonly ObservableCollection<PackCheckItem> _phonoRules = new();
    private readonly ObservableCollection<PackCheckItem> _diachronicRules = new();
    private readonly ObservableCollection<PackCheckItem> _orthRules = new();
    private readonly ObservableCollection<PackCheckItem> _affixes = new();
    private readonly ObservableCollection<PackCheckItem> _lexemes = new();
    private readonly ObservableCollection<PackCheckItem> _glyphs = new();
    private readonly ObservableCollection<PackCheckItem> _validators = new();
    private bool _ready;
    private ClPluginPack? _latestPack;

    public PackBuilderWindow(MainViewModel viewModel)
    {
        InitializeComponent();
        _viewModel = viewModel;
        _viewModel.PushCollectionsBackToProject();
        _project = _viewModel.Project;

        SourceInitialized += (_, _) =>
            ThemeService.ApplyWindowTitleBarTheme(ThemeService.CurrentTheme, this);

        string slug = Regex.Replace((_project.Name ?? "custom").ToLowerInvariant(), @"[^a-z0-9]+", "-").Trim('-');
        if (string.IsNullOrWhiteSpace(slug)) slug = "custom";

        PackIdBox.Text = $"org.conlanger.{slug}-pack";
        PackNameBox.Text = $"{_project.Name} Sound & Script Pack";
        DescriptionBox.Text = $"Reusable phonology, orthography, writing system, and lexicon pack from {_project.Name}.";
        ActionTitleBox.Text = $"Install {_project.Name} Pack";

        foreach (var p in _project.Phonemes)
        {
            string desc = !string.IsNullOrWhiteSpace(p.Features.Manner) ? p.Features.Manner : p.Features.Height;
            _phonemes.Add(new PackCheckItem
            {
                Key = $"{p.Type}:{p.Symbol}",
                Title = p.Symbol,
                Subtitle = $"{p.Type} · {(string.IsNullOrWhiteSpace(desc) ? "segment" : desc)}"
            });
        }

        for (int i = 0; i < _project.PhonologyRules.Count; i++)
        {
            var r = _project.PhonologyRules[i];
            _phonoRules.Add(new PackCheckItem
            {
                Index = i,
                Title = string.IsNullOrWhiteSpace(r.Name) ? $"Rule #{i + 1}" : r.Name,
                Subtitle = $"/{(string.IsNullOrEmpty(r.Target) ? "∅" : r.Target)}/ → /{(string.IsNullOrEmpty(r.Replacement) ? "∅" : r.Replacement)}/ ({r.PrevPhone ?? ""}_{r.NextPhone ?? ""})"
            });
        }

        for (int i = 0; i < _project.DiachronicRules.Count; i++)
        {
            var r = _project.DiachronicRules[i];
            _diachronicRules.Add(new PackCheckItem
            {
                Index = i,
                Title = $"[{r.Era}] {r.Name}",
                Subtitle = $"{(string.IsNullOrEmpty(r.Target) ? "∅" : r.Target)} → {(string.IsNullOrEmpty(r.Replacement) ? "∅" : r.Replacement)}"
            });
        }

        for (int i = 0; i < _project.OrthographyRules.Count; i++)
        {
            var o = _project.OrthographyRules[i];
            string ctx = !string.IsNullOrEmpty(o.PrevContext) || !string.IsNullOrEmpty(o.NextContext)
                ? $" ({o.PrevContext ?? ""}_{o.NextContext ?? ""})"
                : "";
            _orthRules.Add(new PackCheckItem
            {
                Index = i,
                Title = $"/{o.Phone}/ → {o.Grapheme}",
                Subtitle = ctx
            });
        }

        for (int i = 0; i < _project.Affixes.Count; i++)
        {
            var a = _project.Affixes[i];
            _affixes.Add(new PackCheckItem
            {
                Index = i,
                Title = a.Name,
                Subtitle = $"{a.Pos} [{a.FeatureName}={a.FeatureValue}] {a.Affix}"
            });
        }

        foreach (var l in _project.Lexemes)
        {
            _lexemes.Add(new PackCheckItem
            {
                Key = $"{l.Pos}:{l.Lemma}",
                Title = l.Lemma,
                Subtitle = $"({l.Pos}) /{l.UR}/"
            });
        }

        foreach (var kv in _project.WritingSystem.Glyphs)
        {
            _glyphs.Add(new PackCheckItem
            {
                Key = kv.Key,
                Title = kv.Value.Id,
                Subtitle = kv.Value.Label
            });
        }

        for (int i = 0; i < _project.Phonotactics.ForbiddenPatterns.Count; i++)
        {
            var pat = _project.Phonotactics.ForbiddenPatterns[i];
            _validators.Add(new PackCheckItem
            {
                Index = i,
                Title = $"/{pat}/",
                Subtitle = "Emits Phonotactics diagnostic warning when matched in lexeme UR"
            });
        }

        PhonemesList.ItemsSource = _phonemes;
        PhonoRulesList.ItemsSource = _phonoRules;
        DiachronicList.ItemsSource = _diachronicRules;
        OrthRulesList.ItemsSource = _orthRules;
        AffixesList.ItemsSource = _affixes;
        LexemesList.ItemsSource = _lexemes;
        GlyphsList.ItemsSource = _glyphs;
        ValidatorsList.ItemsSource = _validators;

        IncludeWsSettingsCheck.Content =
            $"Include script direction & shaping settings ({_project.WritingSystem.Name}, {_project.WritingSystem.FlowDirection}, cursive={_project.WritingSystem.CursiveBonding}, variants={_project.WritingSystem.ContextualVariants})";
        IncludeWsSettingsCheck.IsChecked = _project.WritingSystem.Glyphs.Count > 0 || _project.WritingSystem.CursiveBonding || _project.WritingSystem.ContextualVariants;

        IncludeFeaturicRulesCheck.Content = $"Include {_project.WritingSystem.FeaturicRules.Count} featuric glyph assembly rule(s)";
        IncludeFeaturicRulesCheck.IsEnabled = _project.WritingSystem.FeaturicRules.Count > 0;
        IncludeFeaturicRulesCheck.IsChecked = _project.WritingSystem.FeaturicRules.Count > 0;

        _ready = true;
        RebuildPreview();
    }

    private ClPluginPack BuildCurrentPack()
    {
        var opts = new PackBuilderOptions
        {
            PackId = PackIdBox.Text,
            PackName = PackNameBox.Text,
            Version = VersionBox.Text,
            Author = AuthorBox.Text,
            Description = DescriptionBox.Text,
            ActionTitle = ActionTitleBox.Text,
            PhonemeKeys = _phonemes.Where(x => x.IsSelected).Select(x => x.Key).ToList(),
            PhonologyRuleIndices = _phonoRules.Where(x => x.IsSelected).Select(x => x.Index).ToList(),
            DiachronicRuleIndices = _diachronicRules.Where(x => x.IsSelected).Select(x => x.Index).ToList(),
            OrthographyRuleIndices = _orthRules.Where(x => x.IsSelected).Select(x => x.Index).ToList(),
            AffixIndices = _affixes.Where(x => x.IsSelected).Select(x => x.Index).ToList(),
            LexemeKeys = _lexemes.Where(x => x.IsSelected).Select(x => x.Key).ToList(),
            GlyphIds = _glyphs.Where(x => x.IsSelected).Select(x => x.Key).ToList(),
            IncludeWritingSystemSettings = IncludeWsSettingsCheck.IsChecked == true,
            IncludeFeaturicRules = IncludeFeaturicRulesCheck.IsChecked == true,
            ForbiddenPatternIndices = _validators.Where(x => x.IsSelected).Select(x => x.Index).ToList(),
            ExportPhonoRulesAsPipelineHook = ExportPhonoHookCheck.IsChecked == true,
            ExportOrthographyAsRenderer = ExportOrthRendererCheck.IsChecked == true,
            OrthographyFallbackToProjectRules = OrthFallbackCheck.IsChecked == true,
            EnablePackPhonoRulesOnInstall = EnablePhonoOnInstallCheck.IsChecked == true,
            ActivateOrthographyOnInstall = ActivateOrthOnInstallCheck.IsChecked == true
        };

        return ClPluginPackEngine.BuildPackFromProject(_project, opts);
    }

    private void RebuildPreview()
    {
        if (!_ready) return;

        OrthFallbackCheck.IsEnabled = ExportOrthRendererCheck.IsChecked == true;
        ActivateOrthOnInstallCheck.IsEnabled = ExportOrthRendererCheck.IsChecked == true;
        EnablePhonoOnInstallCheck.IsEnabled = ExportPhonoHookCheck.IsChecked == true;

        PhonemesTab.Header = $"Phonemes ({_phonemes.Count(x => x.IsSelected)}/{_phonemes.Count})";
        PhonoRulesTab.Header = $"Phonology ({_phonoRules.Count(x => x.IsSelected)}/{_phonoRules.Count})";
        DiachronicTab.Header = $"Diachronic ({_diachronicRules.Count(x => x.IsSelected)}/{_diachronicRules.Count})";
        OrthographyTab.Header = $"Orthography ({_orthRules.Count(x => x.IsSelected)}/{_orthRules.Count})";
        AffixesTab.Header = $"Affixes ({_affixes.Count(x => x.IsSelected)}/{_affixes.Count})";
        LexemesTab.Header = $"Lexemes ({_lexemes.Count(x => x.IsSelected)}/{_lexemes.Count})";
        ScriptTab.Header = $"Script ({_glyphs.Count(x => x.IsSelected)}/{_glyphs.Count})";
        ValidatorsTab.Header = $"Validators ({_validators.Count(x => x.IsSelected)}/{_validators.Count})";

        _latestPack = BuildCurrentPack();
        JsonPreviewBox.Text = ClPluginPackEngine.SerializePack(_latestPack);
        SummaryText.Text =
            $"Schema v{_latestPack.SchemaVersion} · {string.Join(" · ", _latestPack.Capabilities)} · {_latestPack.PhonoRules.Count} phono hook(s) · {_latestPack.OrthographyRenderers.Count} orth renderer(s) · {_latestPack.ValidationRules.Count} validator(s)";
    }

    private void SetGroupSelection(string tag, bool selected)
    {
        ObservableCollection<PackCheckItem>? target = tag switch
        {
            "phonemes" => _phonemes,
            "phono" => _phonoRules,
            "diachronic" => _diachronicRules,
            "orth" => _orthRules,
            "affixes" => _affixes,
            "lexemes" => _lexemes,
            "glyphs" => _glyphs,
            "validators" => _validators,
            _ => null
        };
        if (target is null) return;

        _ready = false;
        foreach (var item in target)
            item.IsSelected = selected;
        if (tag == "glyphs")
        {
            IncludeWsSettingsCheck.IsChecked = selected;
            if (IncludeFeaturicRulesCheck.IsEnabled)
                IncludeFeaturicRulesCheck.IsChecked = selected;
        }
        _ready = true;
        RebuildPreview();
    }

    private void OnSelectAllClick(object sender, RoutedEventArgs e)
    {
        if (sender is Button btn && btn.Tag is string tag)
            SetGroupSelection(tag, true);
    }

    private void OnClearAllClick(object sender, RoutedEventArgs e)
    {
        if (sender is Button btn && btn.Tag is string tag)
            SetGroupSelection(tag, false);
    }

    private void OnSoundAndScriptKitClick(object sender, RoutedEventArgs e)
    {
        _ready = false;
        foreach (var item in _lexemes) item.IsSelected = false;
        foreach (var item in _diachronicRules) item.IsSelected = false;
        foreach (var item in _phonemes) item.IsSelected = true;
        foreach (var item in _phonoRules) item.IsSelected = true;
        foreach (var item in _orthRules) item.IsSelected = true;
        foreach (var item in _glyphs) item.IsSelected = true;
        foreach (var item in _validators) item.IsSelected = true;
        _ready = true;
        RebuildPreview();
    }

    private void OnMetadataChanged(object sender, TextChangedEventArgs e) => RebuildPreview();
    private void OnOptionChanged(object sender, RoutedEventArgs e) => RebuildPreview();
    private void OnItemCheckChanged(object sender, RoutedEventArgs e) => RebuildPreview();

    private void OnCancelClick(object sender, RoutedEventArgs e) => Close();

    private async void OnExportFileClick(object sender, RoutedEventArgs e)
    {
        var pack = _latestPack ?? BuildCurrentPack();
        var dlg = new SaveFileDialog
        {
            Title = "Export Cross-Platform Plugin Pack (.clplugin.json)",
            Filter = "Conlanger Plugin Pack (*.clplugin.json)|*.clplugin.json|JSON Files (*.json)|*.json",
            FileName = $"{pack.Id}.clplugin.json"
        };
        if (dlg.ShowDialog() != true || string.IsNullOrWhiteSpace(dlg.FileName)) return;

        await File.WriteAllTextAsync(dlg.FileName, ClPluginPackEngine.SerializePack(pack));
        _viewModel.StatusMessage = $"Exported plugin pack {Path.GetFileName(dlg.FileName)}";
    }

    private async void OnSaveAndInstallClick(object sender, RoutedEventArgs e)
    {
        var pack = _latestPack ?? BuildCurrentPack();
        await _viewModel.InstallBuiltPackAsync(pack);
        Close();
    }
}
