using System.IO;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using Conlanger.Desktop.ViewModels;
using Microsoft.Win32;

namespace Conlanger.Desktop.Views;

public partial class OutputTab : UserControl
{
    public OutputTab() => InitializeComponent();

    private async void OnExportTxtClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        var dlg = new SaveFileDialog
        {
            Filter = "Text File (*.txt)|*.txt",
            FileName = $"{vm.ProjectName}-corpus.txt"
        };
        if (dlg.ShowDialog() != true) return;

        try
        {
            var body = string.Join(Environment.NewLine, vm.GeneratedSentences);
            await File.WriteAllTextAsync(dlg.FileName, body);
            vm.StatusMessage = $"Exported TXT corpus to {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = "Failed to export TXT corpus";
        }
    }

    private async void OnExportCsvClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        var dlg = new SaveFileDialog
        {
            Filter = "CSV File (*.csv)|*.csv",
            FileName = $"{vm.ProjectName}-corpus.csv"
        };
        if (dlg.ShowDialog() != true) return;

        try
        {
            var sb = new StringBuilder();
            sb.AppendLine("Index,Sentence");
            for (int i = 0; i < vm.GeneratedSentences.Count; i++)
                sb.AppendLine($"{i + 1},\"{vm.GeneratedSentences[i].Replace("\"", "\"\"")}\"");
            await File.WriteAllTextAsync(dlg.FileName, sb.ToString());
            vm.StatusMessage = $"Exported CSV corpus to {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = "Failed to export CSV corpus";
        }
    }

    private async void OnExportAnalyticsMdClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var dlg = new SaveFileDialog
            {
                Filter = "Markdown Report (*.md)|*.md",
                FileName = $"{vm.ProjectName}-analytics.md"
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllTextAsync(dlg.FileName, vm.ExportAnalyticsMarkdown());
            vm.StatusMessage = $"Exported analytics report to {Path.GetFileName(dlg.FileName)}";
        }
        catch (Exception ex)
        {
            vm.StatusMessage = $"Failed to export analytics: {ex.Message}";
        }
    }

    private async void OnExportCorpusWavClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var wav = await vm.SynthesizeCorpusWavAsync();
            if (wav.Length == 0) { vm.StatusMessage = "No pronounceable IPA segments to export"; return; }
            var dlg = new SaveFileDialog
            {
                Filter = "WAVE Audio (*.wav)|*.wav",
                FileName = $"{vm.ProjectName}-corpus.wav"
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
