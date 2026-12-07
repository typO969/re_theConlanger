using System.Globalization;
using System.IO;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using Conlanger.Core;
using Conlanger.Desktop.ViewModels;
using Microsoft.Win32;

namespace Conlanger.Desktop.Views;

public partial class WritingSystemsTab : UserControl
{
    private bool _isDraggingGlyph;
    private readonly List<Point> _activeStroke = new();

    public WritingSystemsTab() => InitializeComponent();

    private Point ClampCanvasPoint(Point raw) =>
        new(Math.Clamp(raw.X, 0, 100), Math.Clamp(raw.Y, 0, 100));

    private void OnGlyphCanvasMouseDown(object sender, MouseButtonEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        var pt = ClampCanvasPoint(e.GetPosition(GlyphEditorCanvas));
        _isDraggingGlyph = true;
        GlyphEditorCanvas.CaptureMouse();

        if (DrawModeEnter.IsChecked == true)
        {
            vm.SetSelectedGlyphAnchor(true, pt.X, pt.Y);
            return;
        }
        if (DrawModeExit.IsChecked == true)
        {
            vm.SetSelectedGlyphAnchor(false, pt.X, pt.Y);
            return;
        }

        _activeStroke.Clear();
        _activeStroke.Add(pt);
        LiveStrokePolyline.Points.Clear();
        LiveStrokePolyline.Points.Add(pt);
    }

    private void OnGlyphCanvasMouseMove(object sender, MouseEventArgs e)
    {
        if (!_isDraggingGlyph || DataContext is not MainViewModel vm) return;
        var pt = ClampCanvasPoint(e.GetPosition(GlyphEditorCanvas));

        if (DrawModeEnter.IsChecked == true)
        {
            vm.SetSelectedGlyphAnchor(true, pt.X, pt.Y);
            return;
        }
        if (DrawModeExit.IsChecked == true)
        {
            vm.SetSelectedGlyphAnchor(false, pt.X, pt.Y);
            return;
        }

        if (_activeStroke.Count > 0)
        {
            var last = _activeStroke[^1];
            double dx = pt.X - last.X;
            double dy = pt.Y - last.Y;
            if (dx * dx + dy * dy < 6.25) return;
        }

        _activeStroke.Add(pt);
        LiveStrokePolyline.Points.Add(pt);
    }

    private void OnGlyphCanvasMouseUp(object sender, MouseButtonEventArgs e)
    {
        if (!_isDraggingGlyph) return;
        _isDraggingGlyph = false;
        GlyphEditorCanvas.ReleaseMouseCapture();

        if (DataContext is MainViewModel vm && DrawModeStroke.IsChecked == true && _activeStroke.Count > 0)
        {
            var pt = ClampCanvasPoint(e.GetPosition(GlyphEditorCanvas));
            if (_activeStroke.Count == 1)
                _activeStroke.Add(new Point(Math.Min(100, pt.X + 0.5), pt.Y));

            var sb = new StringBuilder();
            sb.AppendFormat(CultureInfo.InvariantCulture, "M {0:0.#} {1:0.#}", _activeStroke[0].X, _activeStroke[0].Y);
            for (int i = 1; i < _activeStroke.Count; i++)
                sb.AppendFormat(CultureInfo.InvariantCulture, " L {0:0.#} {1:0.#}", _activeStroke[i].X, _activeStroke[i].Y);

            vm.AppendGlyphStroke(sb.ToString());
        }

        _activeStroke.Clear();
        LiveStrokePolyline.Points.Clear();
    }

    private async void OnExportSvgClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        var tokens = vm.BuildCurrentLayer1Tokens(out _);
        var shaped = WritingSystemEngine.RunShapingGraph(tokens, vm.Project.WritingSystem);
        var svg = WritingSystemEngine.ExportShapedSvg(shaped, vm.Project.WritingSystem);

        var dlg = new SaveFileDialog
        {
            Filter = "Scalable Vector Graphics (*.svg)|*.svg",
            FileName = $"{vm.ProjectName}-script.svg"
        };
        if (dlg.ShowDialog() != true) return;

        try
        {
            await File.WriteAllTextAsync(dlg.FileName, svg);
            vm.StatusMessage = $"Exported SVG to {Path.GetFileName(dlg.FileName)}";
        }
        catch
        {
            vm.StatusMessage = "Failed to export SVG";
        }
    }

    private async void OnCompileTtfClick(object sender, RoutedEventArgs e)
    {
        if (DataContext is not MainViewModel vm) return;
        try
        {
            var compiled = vm.BuildCompiledFont();
            var dlg = new SaveFileDialog
            {
                Filter = "TrueType Font (*.ttf)|*.ttf",
                FileName = compiled.FileName
            };
            if (dlg.ShowDialog() != true) return;

            await File.WriteAllBytesAsync(dlg.FileName, compiled.Bytes);
            vm.StatusMessage = $"Compiled .ttf font '{compiled.FamilyName}' ({compiled.GlyphCount} glyphs) → {Path.GetFileName(dlg.FileName)}";
        }
        catch (Exception ex)
        {
            vm.StatusMessage = $"Failed to compile .ttf: {ex.Message}";
        }
    }
}
