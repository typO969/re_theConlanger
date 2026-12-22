using System.IO;
using System.Windows;
using System.Windows.Input;
using Conlanger.Core;
using Conlanger.Desktop.Services;
using Conlanger.Desktop.ViewModels;
using Conlanger.Desktop.Views;
using Microsoft.Win32;

namespace Conlanger.Desktop;

public partial class MainWindow : Window
{
    public MainWindow()
    {
        InitializeComponent();
        LayoutPersistenceService.Attach(this);
        SourceInitialized += (_, _) =>
            ThemeService.ApplyWindowTitleBarTheme(ThemeService.CurrentTheme, this);
        PreviewKeyDown += OnMainWindowPreviewKeyDown;
    }

    private void OnMainWindowPreviewKeyDown(object sender, KeyEventArgs e)
    {
        if ((Keyboard.Modifiers & ModifierKeys.Control) == 0) return;

        if (e.Key == Key.O)
        {
            e.Handled = true;
            OnOpenProjectClick(this, new RoutedEventArgs());
        }
        else if (e.Key == Key.S && (Keyboard.Modifiers & ModifierKeys.Shift) != 0)
        {
            e.Handled = true;
            OnSaveAsProjectClick(this, new RoutedEventArgs());
        }
        else if (e.Key == Key.S)
        {
            e.Handled = true;
            OnSaveProjectClick(this, new RoutedEventArgs());
        }
        else if (e.Key == Key.OemComma)
        {
            e.Handled = true;
            OnOpenPreferencesClick(this, new RoutedEventArgs());
        }
        else if (e.Key == Key.E)
        {
            e.Handled = true;
            OnOpenExpressWizardClick(this, new RoutedEventArgs());
        }
        else if (e.Key == Key.N)
        {
            e.Handled = true;
            OnNewResetClick(this, new RoutedEventArgs());
        }
        else if (e.Key == Key.K)
        {
            e.Handled = true;
            OnOpenCommandPaletteClick(this, new RoutedEventArgs());
        }
    }

    private async void OnOpenProjectClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        var dlg = new OpenFileDialog
        {
            Filter = "Conlanger Project (*.clproj.json;*.json)|*.clproj.json;*.json|All Files (*.*)|*.*"
        };
        if (dlg.ShowDialog(this) != true) return;

        try
        {
            var json = await File.ReadAllTextAsync(dlg.FileName);
            var loaded = ProjectFactory.FromJson(json);
            vm.LoadProject(loaded, Path.GetFileName(dlg.FileName), dlg.FileName);
            await vm.SaveBackupAndRecordRecentAsync(dlg.FileName, "opened");
            vm.StatusMessage = $"Loaded {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = $"Failed to load {Path.GetFileName(dlg.FileName)}";
        }
    }

    private async void OnSaveProjectClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        if (!string.IsNullOrWhiteSpace(vm.CurrentFilePath) && File.Exists(vm.CurrentFilePath))
        {
            await SaveProjectToPathAsync(vm, vm.CurrentFilePath);
            return;
        }
        await PromptSaveAsAsync(vm);
    }

    private async void OnSaveAsProjectClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        await PromptSaveAsAsync(vm);
    }

    private async Task PromptSaveAsAsync(MainViewModel vm)
    {
        var dlg = new SaveFileDialog
        {
            Filter = "Conlanger Project (*.clproj.json)|*.clproj.json|JSON Files (*.json)|*.json",
            FileName = $"{vm.ProjectName}.clproj.json"
        };
        if (dlg.ShowDialog(this) == true)
            await SaveProjectToPathAsync(vm, dlg.FileName);
    }

    private static async Task SaveProjectToPathAsync(MainViewModel vm, string filePath)
    {
        try
        {
            vm.PushCollectionsBackToProject();
            await File.WriteAllTextAsync(filePath, ProjectFactory.ToJson(vm.Project));
            vm.CurrentFileName = Path.GetFileName(filePath);
            vm.CurrentFilePath = filePath;
            await vm.SaveBackupAndRecordRecentAsync(filePath, "manual-save");
            vm.StatusMessage = $"Saved {vm.CurrentFileName}";
        }
        catch
        {
            vm.StatusMessage = "Failed to save project file";
        }
    }

    private void OnNewResetClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        if (vm.Preferences.ConfirmDestructiveResets)
        {
            var res = MessageBox.Show(
                this,
                "Reset the current project back to starter defaults? (A recovery snapshot will be created if enabled in Preferences.)",
                "Confirm New / Reset Project",
                MessageBoxButton.YesNo,
                MessageBoxImage.Question);
            if (res != MessageBoxResult.Yes) return;
        }
        if (vm.NewProjectCommand.CanExecute(null))
            vm.NewProjectCommand.Execute(null);
    }

    private async void OnImportLexiconClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        var dlg = new OpenFileDialog
        {
            Filter = "Lexicon Files (*.csv;*.json)|*.csv;*.json|All Files (*.*)|*.*"
        };
        if (dlg.ShowDialog(this) != true) return;

        try
        {
            var text = await File.ReadAllTextAsync(dlg.FileName);
            var entries = ProjectPersistence.ImportLexiconFromText(dlg.FileName, text);
            if (entries.Count == 0)
            {
                vm.StatusMessage = "No valid lexeme entries found in file";
                return;
            }

            vm.PushCollectionsBackToProject();
            foreach (var entry in entries)
            {
                vm.Project.Lexemes.RemoveAll(l => string.Equals(l.Lemma, entry.Lemma, StringComparison.OrdinalIgnoreCase));
                vm.Project.Lexemes.Add(entry);
            }
            vm.LoadProject(vm.Project, vm.CurrentFileName, vm.CurrentFilePath);
            vm.StatusMessage = $"Imported {entries.Count} lexeme(s)";
        }
        catch
        {
            vm.StatusMessage = "Failed to import lexicon";
        }
    }

    private async void OnExportLexiconCsvClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        vm.PushCollectionsBackToProject();
        var dlg = new SaveFileDialog
        {
            Filter = "CSV File (*.csv)|*.csv",
            FileName = $"{vm.ProjectName}-lexicon.csv"
        };
        if (dlg.ShowDialog(this) != true) return;

        try
        {
            await File.WriteAllTextAsync(dlg.FileName, ProjectPersistence.ExportLexiconCsv(vm.Project.Lexemes));
            vm.StatusMessage = $"Exported CSV lexicon to {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = "Failed to export CSV lexicon";
        }
    }

    private async void OnExportLexiconJsonClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        vm.PushCollectionsBackToProject();
        var dlg = new SaveFileDialog
        {
            Filter = "JSON File (*.json)|*.json",
            FileName = $"{vm.ProjectName}-lexicon.json"
        };
        if (dlg.ShowDialog(this) != true) return;

        try
        {
            await File.WriteAllTextAsync(dlg.FileName, ProjectPersistence.ExportLexiconJson(vm.Project.Lexemes));
            vm.StatusMessage = $"Exported JSON lexicon to {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = "Failed to export JSON lexicon";
        }
    }

    private async void OnExportSketchMarkdownClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        vm.PushCollectionsBackToProject();
        var dlg = new SaveFileDialog
        {
            Filter = "Markdown Reference Grammar (*.md)|*.md",
            FileName = $"{vm.ProjectName}-grammar-sketch.md"
        };
        if (dlg.ShowDialog(this) != true) return;

        try
        {
            var md = SketchExporter.ExportMarkdown(vm.Project);
            await File.WriteAllTextAsync(dlg.FileName, md);
            vm.StatusMessage = $"Exported Markdown grammar sketch to {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = "Failed to export Markdown grammar sketch";
        }
    }

    private async void OnExportSketchHtmlClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        vm.PushCollectionsBackToProject();
        var dlg = new SaveFileDialog
        {
            Filter = "Printable HTML Grammar Sketch (*.html)|*.html",
            FileName = $"{vm.ProjectName}-grammar-sketch.html"
        };
        if (dlg.ShowDialog(this) != true) return;

        try
        {
            var html = SketchExporter.ExportPrintableHtml(vm.Project, embedFonts: vm.Preferences.PreferEmbeddedFontsInSketch);
            await File.WriteAllTextAsync(dlg.FileName, html);
            vm.StatusMessage = $"Exported HTML grammar sketch to {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = "Failed to export HTML grammar sketch";
        }
    }

    private async void OnResetLayoutClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is MainViewModel vm && vm.Preferences.ConfirmDestructiveResets)
        {
            var res = MessageBox.Show(
                this,
                "Restore default GridSplitter panel proportions across every tab?",
                "Confirm Reset Layouts",
                MessageBoxButton.YesNo,
                MessageBoxImage.Question);
            if (res != MessageBoxResult.Yes) return;
        }
        await LayoutPersistenceService.ResetAllLayoutsAsync(this);
        if (DataContext is MainViewModel vm2)
            vm2.StatusMessage = "Panel proportions reset to defaults";
    }

    private void OnOpenPreferencesClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        var dlg = new PreferencesWindow(vm, this) { Owner = this };
        dlg.ShowDialog();
    }

    private void OnOpenExpressWizardClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        var dlg = new ExpressWizardWindow(vm) { Owner = this };
        dlg.ShowDialog();
    }

    private void OnOpenCommandPaletteClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        var items = new List<CommandPaletteEntry>();

        string[] tabNames =
        [
            "Phonology & Phonotactics",
            "Morphology & Lexicon",
            "Syntax",
            "Orthography",
            "Writing Systems (Vector Shaping)",
            "Output & Generator",
            "Inspectors",
            "Extensions & Pipeline",
            "Evolution"
        ];
        for (int i = 0; i < tabNames.Length; i++)
        {
            int tabIndex = i;
            items.Add(new CommandPaletteEntry
            {
                Group = "Tabs",
                Title = tabNames[i],
                Subtitle = $"Tab {i + 1}",
                OnSelect = () => vm.ActiveTabIndex = tabIndex
            });
        }

        items.Add(new CommandPaletteEntry
        {
            Group = "Actions",
            Title = vm.IsDarkTheme ? "Switch to Light Mode" : "Switch to Dark Mode",
            Keywords = "theme dark light workbench",
            OnSelect = () => vm.IsDarkTheme = !vm.IsDarkTheme
        });
        items.Add(new CommandPaletteEntry
        {
            Group = "Actions",
            Title = vm.IsBasicMode ? "Switch to Advanced Mode" : "Switch to Basic Mode",
            Keywords = "workspace mode complexity",
            OnSelect = () => vm.IsBasicMode = !vm.IsBasicMode
        });
        items.Add(new CommandPaletteEntry
        {
            Group = "Actions",
            Title = "Open Express Language Wizard",
            Subtitle = "Ctrl+E",
            Keywords = "new wizard blender",
            OnSelect = () => OnOpenExpressWizardClick(this, new RoutedEventArgs())
        });
        items.Add(new CommandPaletteEntry
        {
            Group = "Actions",
            Title = "Open Preferences",
            Subtitle = "Ctrl+,",
            Keywords = "settings options",
            OnSelect = () => OnOpenPreferencesClick(this, new RoutedEventArgs())
        });
        items.Add(new CommandPaletteEntry
        {
            Group = "Actions",
            Title = "Export Grammar Sketch (Markdown)",
            Keywords = "export grammar md",
            OnSelect = () => OnExportSketchMarkdownClick(this, new RoutedEventArgs())
        });
        items.Add(new CommandPaletteEntry
        {
            Group = "Actions",
            Title = "Export Grammar Sketch (HTML)",
            Keywords = "export grammar html print",
            OnSelect = () => OnExportSketchHtmlClick(this, new RoutedEventArgs())
        });
        items.Add(new CommandPaletteEntry
        {
            Group = "Actions",
            Title = "Sync & Validate All",
            Subtitle = "F5",
            OnSelect = () => vm.RefreshAllCommand.Execute(null)
        });
        items.Add(new CommandPaletteEntry
        {
            Group = "Actions",
            Title = "Undo Last Change",
            Subtitle = "Ctrl+Z",
            OnSelect = () => vm.UndoCommand.Execute(null)
        });
        items.Add(new CommandPaletteEntry
        {
            Group = "Actions",
            Title = "Redo Change",
            Subtitle = "Ctrl+Y",
            OnSelect = () => vm.RedoCommand.Execute(null)
        });

        foreach (var preset in vm.Top10Presets)
        {
            var presetId = preset.Id;
            items.Add(new CommandPaletteEntry
            {
                Group = "Presets",
                Title = $"Load Preset: {preset.Name}",
                Subtitle = preset.Id,
                Keywords = preset.Description,
                OnSelect = () => vm.LoadPresetByIdCommand.Execute(presetId)
            });
        }

        foreach (var lex in vm.Lexemes.OrderBy(l => l.Lemma, StringComparer.OrdinalIgnoreCase))
        {
            var lemma = lex.Lemma;
            items.Add(new CommandPaletteEntry
            {
                Group = "Lexemes",
                Title = lex.Lemma,
                Subtitle = $"{lex.Pos} /{lex.UR}/",
                Keywords = $"{lex.Gloss} {lex.Etymology}",
                OnSelect = () =>
                {
                    vm.SelectedInspectorLexeme = lemma;
                    vm.ActiveTabIndex = 6;
                    vm.RefreshInspectorsCommand.Execute(null);
                }
            });
        }

        foreach (var rule in vm.PhonologyRules)
        {
            items.Add(new CommandPaletteEntry
            {
                Group = "Sound Rules",
                Title = string.IsNullOrWhiteSpace(rule.Name) ? "Phonology Rule" : rule.Name,
                Subtitle = $"{(string.IsNullOrEmpty(rule.Target) ? "∅" : rule.Target)} -> {(string.IsNullOrEmpty(rule.Replacement) ? "∅" : rule.Replacement)}",
                Keywords = $"{rule.PrevPhone} {rule.NextPhone} {rule.Condition}",
                OnSelect = () => vm.ActiveTabIndex = 0
            });
        }

        var dlg = new CommandPaletteWindow(items) { Owner = this };
        dlg.ShowDialog();
    }

    private void OnOpenShortcutsHelpClick(object sender, RoutedEventArgs e)
    {
        MessageBox.Show(
            this,
            "Keyboard Shortcuts:\n" +
            "  Ctrl+K   Quick Jump Palette\n" +
            "  Ctrl+E   Express Language Wizard & Preset Blender\n" +
            "  Ctrl+O   Open .clproj.json Project\n" +
            "  Ctrl+S   Save Project  (Ctrl+Shift+S: Save As)\n" +
            "  Ctrl+Z   Undo  /  Ctrl+Y: Redo\n" +
            "  Ctrl+,   Studio Preferences\n" +
            "  F5       Sync & Validate All\n\n" +
            "Workspace Modes:\n" +
            "  • Basic Mode simplifies the interface by hiding advanced linguistics panels across all 9 tabs without modifying any project rules.\n" +
            "  • Advanced Mode exposes all phonotactic regexes, morphophonemic derivation, phrase-structure rules, .ttf compiling, and comparative evolution.",
            "Conlanger Shortcuts & Guide",
            MessageBoxButton.OK,
            MessageBoxImage.Information);
    }

    private void OnOpenAboutClick(object sender, RoutedEventArgs e)
    {
        MessageBox.Show(
            this,
            "the.Conlanger Studio v2.1.0 (.NET 10 LTS Desktop Studio)\n" +
            "Schema v2 Constructed Language Workbench featuring offline IPA synthesis, vector glyph shaping, TrueType font compilation, and historical sound-change simulation.",
            "About the.Conlanger",
            MessageBoxButton.OK,
            MessageBoxImage.Information);
    }

    private void OnExitClick(object sender, RoutedEventArgs e) => Close();
}

