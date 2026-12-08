using System.IO;
using System.Windows;
using System.Windows.Controls;
using Conlanger.Desktop.ViewModels;
using Microsoft.Win32;

namespace Conlanger.Desktop.Views;

public partial class InspectorsTab : UserControl
{
    public InspectorsTab() => InitializeComponent();

    private async void ExportSingleParadigmMd_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var dlg = new SaveFileDialog
            {
                Filter = "Markdown Document (*.md)|*.md",
                FileName = $"{(string.IsNullOrWhiteSpace(vm.SelectedInspectorLexeme) ? "lexeme" : vm.SelectedInspectorLexeme)}-paradigm.md"
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllTextAsync(dlg.FileName, vm.ExportSelectedLexemeParadigmMarkdown());
            vm.StatusMessage = $"Exported lexeme paradigm to {Path.GetFileName(dlg.FileName)}";
        }
        catch (Exception ex)
        {
            vm.StatusMessage = $"Export failed: {ex.Message}";
        }
    }

    private async void ExportAllParadigmsMd_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var dlg = new SaveFileDialog
            {
                Filter = "Markdown Document (*.md)|*.md",
                FileName = "all-paradigms.md"
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllTextAsync(dlg.FileName, vm.ExportAllParadigmsMarkdown());
            vm.StatusMessage = $"Exported full paradigms to {Path.GetFileName(dlg.FileName)}";
        }
        catch (Exception ex)
        {
            vm.StatusMessage = $"Export failed: {ex.Message}";
        }
    }

    private async void ExportParadigmsCsv_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var dlg = new SaveFileDialog
            {
                Filter = "CSV Table (*.csv)|*.csv",
                FileName = "paradigms.csv"
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllTextAsync(dlg.FileName, vm.ExportAllParadigmsCsv());
            vm.StatusMessage = $"Exported paradigm CSV to {Path.GetFileName(dlg.FileName)}";
        }
        catch (Exception ex)
        {
            vm.StatusMessage = $"Export failed: {ex.Message}";
        }
    }

    private async void ExportInspectorWav_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var wav = await vm.SynthesizeInspectorLexemeWavAsync();
            if (wav.Length == 0) { vm.StatusMessage = "No pronounceable IPA segments to export"; return; }
            string slug = string.IsNullOrWhiteSpace(vm.SelectedInspectorLexeme) ? "lexeme" : vm.SelectedInspectorLexeme;
            var dlg = new SaveFileDialog
            {
                Filter = "WAVE Audio (*.wav)|*.wav",
                FileName = $"{slug}.wav"
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllBytesAsync(dlg.FileName, wav);
            vm.StatusMessage = $"Exported audio to {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = "Failed to export WAV audio";
        }
    }
}
