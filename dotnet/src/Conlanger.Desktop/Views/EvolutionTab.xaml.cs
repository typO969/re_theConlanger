using System.IO;
using System.Windows;
using System.Windows.Controls;
using Conlanger.Desktop.ViewModels;
using Microsoft.Win32;

namespace Conlanger.Desktop.Views;

public partial class EvolutionTab : UserControl
{
    public EvolutionTab()
    {
        InitializeComponent();
    }

    private async void ExportComparativeMd_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var dlg = new SaveFileDialog
            {
                Filter = "Markdown Document (*.md)|*.md",
                FileName = "comparative-tree.md"
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllTextAsync(dlg.FileName, vm.ExportComparativeTreeMarkdown());
            vm.StatusMessage = $"Exported comparative tree to {Path.GetFileName(dlg.FileName)}";
        }
        catch (Exception ex)
        {
            vm.StatusMessage = $"Export failed: {ex.Message}";
        }
    }

    private async void ExportComparativeCsv_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var dlg = new SaveFileDialog
            {
                Filter = "CSV Table (*.csv)|*.csv",
                FileName = "comparative-tree.csv"
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllTextAsync(dlg.FileName, vm.ExportComparativeTreeCsv());
            vm.StatusMessage = $"Exported comparative CSV to {Path.GetFileName(dlg.FileName)}";
        }
        catch (Exception ex)
        {
            vm.StatusMessage = $"Export failed: {ex.Message}";
        }
    }

    private async void ExportComparativeSvg_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var dlg = new SaveFileDialog
            {
                Filter = "Scalable Vector Graphics (*.svg)|*.svg",
                FileName = $"{vm.ProjectName}-family-tree.svg"
            };
            if (dlg.ShowDialog() != true) return;
            await File.WriteAllTextAsync(dlg.FileName, vm.ExportFamilyTreeSvg());
            vm.StatusMessage = $"Exported family tree SVG to {Path.GetFileName(dlg.FileName)}";
        }
        catch (Exception ex)
        {
            vm.StatusMessage = $"SVG export failed: {ex.Message}";
        }
    }
}
