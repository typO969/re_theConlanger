using System.IO;
using System.Windows;
using System.Windows.Controls;
using Conlanger.Core;
using Conlanger.Desktop.ViewModels;
using Conlanger.SDK;
using Microsoft.Win32;

namespace Conlanger.Desktop.Views;

public partial class MorphologyTab : UserControl
{
    public MorphologyTab() => InitializeComponent();

    private static async Task SaveWavAsync(MainViewModel vm, Task<byte[]> wavTask, string defaultName)
    {
        try
        {
            var bytes = await wavTask;
            if (bytes.Length == 0)
            {
                vm.StatusMessage = "No pronounceable IPA segments to export";
                return;
            }
            var dlg = new SaveFileDialog
            {
                Filter = "WAVE Audio (*.wav)|*.wav",
                FileName = defaultName
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllBytesAsync(dlg.FileName, bytes);
            vm.StatusMessage = $"Exported audio to {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = "Failed to export WAV audio";
        }
    }

    private async void OnExportLexemeWavClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        if (sender is FrameworkElement { DataContext: LexemeEntry lex })
        {
            string slug = string.IsNullOrWhiteSpace(lex.Lemma) ? "lexeme" : lex.Lemma;
            await SaveWavAsync(vm, vm.SynthesizeLexemeWavAsync(lex), $"{slug}.wav");
        }
    }

    private async void OnExportMorphPreviewWavClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        string slug = string.IsNullOrWhiteSpace(vm.MorphPreviewLemma) ? "morpheme" : vm.MorphPreviewLemma;
        await SaveWavAsync(vm, vm.SynthesizeMorphPreviewWavAsync(), $"{slug}.wav");
    }

    private async void OnExportNumeralWavClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        await SaveWavAsync(vm, vm.SynthesizeNumeralWavAsync(), $"numeral-{vm.TestNumeralValue}.wav");
    }

    private async void OnExportNumeralRowWavClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        if (sender is FrameworkElement { DataContext: NumeralEntryResult row })
        {
            await SaveWavAsync(vm, vm.SynthesizeNumeralRowWavAsync(row), $"numeral-{row.Value}.wav");
        }
    }
}
