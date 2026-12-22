using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;

namespace Conlanger.Desktop.Views;

public sealed class CommandPaletteEntry
{
    public required string Group { get; init; }
    public required string Title { get; init; }
    public string Subtitle { get; init; } = "";
    public string Keywords { get; init; } = "";
    public required Action OnSelect { get; init; }
}

public partial class CommandPaletteWindow : Window
{
    private readonly IReadOnlyList<CommandPaletteEntry> _allItems;
    private List<CommandPaletteEntry> _filtered = new();

    public CommandPaletteWindow(IReadOnlyList<CommandPaletteEntry> items)
    {
        InitializeComponent();
        _allItems = items;
        Loaded += (_, _) =>
        {
            ApplyFilter("");
            SearchBox.Focus();
            Keyboard.Focus(SearchBox);
        };
    }

    private void OnSearchTextChanged(object sender, TextChangedEventArgs e)
    {
        ApplyFilter(SearchBox.Text ?? "");
    }

    private void ApplyFilter(string query)
    {
        var q = query.Trim();
        if (string.IsNullOrEmpty(q))
        {
            _filtered = _allItems
                .Where(i => i.Group is "Tabs" or "Actions" or "Presets")
                .Concat(_allItems.Where(i => i.Group == "Lexemes").Take(12))
                .Concat(_allItems.Where(i => i.Group == "Sound Rules").Take(8))
                .ToList();
        }
        else
        {
            var tokens = q.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            _filtered = _allItems
                .Where(i =>
                {
                    var hay = $"{i.Group} {i.Title} {i.Subtitle} {i.Keywords}";
                    return tokens.All(t => hay.Contains(t, StringComparison.OrdinalIgnoreCase));
                })
                .Take(48)
                .ToList();
        }

        ResultsList.ItemsSource = _filtered;
        if (_filtered.Count > 0)
            ResultsList.SelectedIndex = 0;
        CountText.Text = $"{_filtered.Count} shown";
    }

    private void ExecuteSelected()
    {
        if (ResultsList.SelectedItem is not CommandPaletteEntry entry)
            return;

        DialogResult = true;
        Close();
        entry.OnSelect();
    }

    private void OnWindowPreviewKeyDown(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.Escape)
        {
            e.Handled = true;
            Close();
        }
        else if (e.Key == Key.Down && _filtered.Count > 0)
        {
            e.Handled = true;
            int next = (ResultsList.SelectedIndex + 1) % _filtered.Count;
            ResultsList.SelectedIndex = next;
            ResultsList.ScrollIntoView(ResultsList.SelectedItem);
        }
        else if (e.Key == Key.Up && _filtered.Count > 0)
        {
            e.Handled = true;
            int prev = (ResultsList.SelectedIndex - 1 + _filtered.Count) % _filtered.Count;
            ResultsList.SelectedIndex = prev;
            ResultsList.ScrollIntoView(ResultsList.SelectedItem);
        }
        else if (e.Key == Key.Enter)
        {
            e.Handled = true;
            ExecuteSelected();
        }
    }

    private void OnResultDoubleClick(object sender, MouseButtonEventArgs e)
    {
        ExecuteSelected();
    }
}
