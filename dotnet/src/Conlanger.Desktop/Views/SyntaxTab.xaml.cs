using System.IO;
using System.Windows;
using System.Windows.Controls;
using Conlanger.Desktop.ViewModels;
using Microsoft.Win32;

namespace Conlanger.Desktop.Views;

public partial class SyntaxTab : UserControl
{
    public SyntaxTab() => InitializeComponent();

    private async void OnExportSyntaxTreeSvgClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var dlg = new SaveFileDialog
            {
                Filter = "Scalable Vector Graphics (*.svg)|*.svg",
                FileName = $"{vm.ProjectName}-syntax-tree.svg"
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllTextAsync(dlg.FileName, vm.ExportSyntaxTreeSvg());
            vm.StatusMessage = $"Exported syntax tree SVG to {Path.GetFileName(dlg.FileName)}";
        }
        catch (Exception ex)
        {
            vm.StatusMessage = $"Syntax SVG export failed: {ex.Message}";
        }
    }

    private async void OnExportSyntaxWavClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var wav = await vm.SynthesizeSyntaxPreviewWavAsync();
            if (wav.Length == 0) { vm.StatusMessage = "No pronounceable IPA segments to export"; return; }
            var dlg = new SaveFileDialog
            {
                Filter = "WAVE Audio (*.wav)|*.wav",
                FileName = $"{vm.ProjectName}-syntax-seed-{vm.SyntaxPreviewSeed}.wav"
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllBytesAsync(dlg.FileName, wav);
            vm.StatusMessage = $"Exported audio to {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = "Failed to export syntax WAV audio";
        }
    }

    private async void OnExportComposerWavClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var wav = await vm.SynthesizeComposerWavAsync();
            if (wav.Length == 0) { vm.StatusMessage = "No pronounceable IPA segments to export"; return; }
            var dlg = new SaveFileDialog
            {
                Filter = "WAVE Audio (*.wav)|*.wav",
                FileName = $"{vm.ProjectName}-phrase.wav"
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllBytesAsync(dlg.FileName, wav);
            vm.StatusMessage = $"Exported audio to {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = "Failed to export phrase WAV audio";
        }
    }
}
