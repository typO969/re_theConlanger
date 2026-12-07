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
}
