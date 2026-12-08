using System.ComponentModel;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;

namespace Conlanger.Desktop.Services;

public static class LayoutPersistenceService
{
    private static readonly Dictionary<string, (List<GridLength> Cols, List<GridLength> Rows)> DefaultGrids = new(StringComparer.Ordinal);
    private static readonly Dictionary<string, WeakReference<Grid>> RegisteredGrids = new(StringComparer.Ordinal);
    private static readonly HashSet<GridSplitter> AttachedSplitters = new();
    private static readonly HashSet<UserControl> AttachedTabs = new();
    private static Dictionary<string, SavedGridSplitState> _cachedSplits = new(StringComparer.Ordinal);
    private static CancellationTokenSource? _debounceCts;

    public static void Attach(Window window)
    {
        if (DesignerProperties.GetIsInDesignMode(window)) return;

        try
        {
            var settings = ThemeService.LoadSettingsSnapshot();
            bool persistEnabled = settings.Preferences?.PersistWindowAndSplitLayouts ?? true;
            _cachedSplits = persistEnabled && settings.SplitLayouts is not null
                ? new Dictionary<string, SavedGridSplitState>(settings.SplitLayouts, StringComparer.Ordinal)
                : new Dictionary<string, SavedGridSplitState>(StringComparer.Ordinal);

            if (persistEnabled && settings.WindowPlacement is { } wp)
                ApplyWindowPlacement(window, wp);

            window.Loaded += (_, _) => RegisterTree(window);
            window.Closing += (_, _) =>
            {
                try
                {
                    if (!(ThemeService.LoadSettingsSnapshot().Preferences?.PersistWindowAndSplitLayouts ?? true))
                        return;
                    CaptureAllLiveGrids();
                    var snapshot = CaptureWindowPlacement(window);
                    var splitsCopy = CloneSplits(_cachedSplits);
                    _ = Task.Run(() => ThemeService.UpdateSettingsAsync(s =>
                    {
                        s.WindowPlacement = snapshot;
                        s.SplitLayouts = splitsCopy;
                    }));
                }
                catch
                {
                    // Silent close persistence guard
                }
            };
            window.Closed += (_, _) =>
            {
                AttachedSplitters.Clear();
                AttachedTabs.Clear();
                RegisteredGrids.Clear();
            };
        }
        catch
        {
            // Silent resilience if settings cannot be loaded
        }
    }

    public static async Task ResetAllLayoutsAsync(Window window)
    {
        if (DesignerProperties.GetIsInDesignMode(window)) return;

        try
        {
            foreach (var kv in RegisteredGrids)
            {
                if (!kv.Value.TryGetTarget(out var grid)) continue;
                if (!DefaultGrids.TryGetValue(kv.Key, out var def)) continue;

                if (def.Cols.Count == grid.ColumnDefinitions.Count)
                {
                    for (int i = 0; i < def.Cols.Count; i++)
                        grid.ColumnDefinitions[i].Width = def.Cols[i];
                }
                if (def.Rows.Count == grid.RowDefinitions.Count)
                {
                    for (int i = 0; i < def.Rows.Count; i++)
                        grid.RowDefinitions[i].Height = def.Rows[i];
                }
            }

            _cachedSplits.Clear();
            await ThemeService.UpdateSettingsAsync(s =>
            {
                s.SplitLayouts = new Dictionary<string, SavedGridSplitState>(StringComparer.Ordinal);
            });
        }
        catch
        {
            // Silent reset resilience
        }
    }

    private static void RegisterTree(Window window)
    {
        try
        {
            RegisterScope(window, "MainWindow", stopAtUserControl: true);

            foreach (var tabControl in FindDescendants<TabControl>(window, stopAtUserControl: false))
            {
                tabControl.SelectionChanged += (_, _) =>
                {
                    window.Dispatcher.BeginInvoke(() =>
                    {
                        if (tabControl.SelectedContent is DependencyObject content)
                        {
                            string owner = content is UserControl uc ? uc.GetType().Name : "Tab";
                            RegisterScope(content, owner, stopAtUserControl: false);
                        }
                    });
                };

                foreach (var item in tabControl.Items.OfType<TabItem>())
                {
                    if (item.Content is UserControl uc && AttachedTabs.Add(uc))
                    {
                        uc.Loaded += (_, _) => RegisterScope(uc, uc.GetType().Name, stopAtUserControl: false);
                        if (uc.IsLoaded)
                            RegisterScope(uc, uc.GetType().Name, stopAtUserControl: false);
                    }
                }
            }
        }
        catch
        {
            // Silent registration resilience
        }
    }

    private static void RegisterScope(DependencyObject root, string ownerKey, bool stopAtUserControl)
    {
        int gridIdx = 0;
        foreach (var grid in FindDescendants<Grid>(root, stopAtUserControl))
        {
            bool hasSplitter = false;
            for (int c = 0; c < VisualTreeHelper.GetChildrenCount(grid); c++)
            {
                if (VisualTreeHelper.GetChild(grid, c) is GridSplitter splitter)
                {
                    hasSplitter = true;
                    if (AttachedSplitters.Add(splitter))
                    {
                        splitter.DragCompleted += OnSplitterDragCompleted;
                    }
                }
            }
            if (!hasSplitter) continue;

            string key = string.IsNullOrWhiteSpace(grid.Name)
                ? $"{ownerKey}:G{gridIdx}"
                : $"{ownerKey}:{grid.Name}";
            gridIdx++;

            RegisteredGrids[key] = new WeakReference<Grid>(grid);
            if (!DefaultGrids.ContainsKey(key))
            {
                DefaultGrids[key] = (
                    grid.ColumnDefinitions.Select(cd => cd.Width).ToList(),
                    grid.RowDefinitions.Select(rd => rd.Height).ToList());
            }

            if (_cachedSplits.TryGetValue(key, out var saved))
                ApplySplitState(grid, saved);
        }
    }

    private static void OnSplitterDragCompleted(object sender, DragCompletedEventArgs e)
    {
        try
        {
            if (!(ThemeService.LoadSettingsSnapshot().Preferences?.PersistWindowAndSplitLayouts ?? true))
                return;
            CaptureAllLiveGrids();
            ScheduleDebouncedSave();
        }
        catch
        {
            // Silent drag persistence guard
        }
    }

    private static void CaptureAllLiveGrids()
    {
        foreach (var kv in RegisteredGrids)
        {
            if (!kv.Value.TryGetTarget(out var grid)) continue;
            var state = new SavedGridSplitState
            {
                Columns = grid.ColumnDefinitions.Select(cd => ToSaved(cd.Width)).ToList(),
                Rows = grid.RowDefinitions.Select(rd => ToSaved(rd.Height)).ToList()
            };
            _cachedSplits[kv.Key] = state;
        }
    }

    private static void ScheduleDebouncedSave()
    {
        _debounceCts?.Cancel();
        _debounceCts = new CancellationTokenSource();
        var token = _debounceCts.Token;
        var splitsCopy = CloneSplits(_cachedSplits);

        _ = Task.Run(async () =>
        {
            try
            {
                await Task.Delay(300, token).ConfigureAwait(false);
                await ThemeService.UpdateSettingsAsync(s => s.SplitLayouts = splitsCopy, token).ConfigureAwait(false);
            }
            catch
            {
                // Ignored (cancelled or IO guard)
            }
        }, token);
    }

    private static SavedGridLength ToSaved(GridLength len) => new()
    {
        Type = len.GridUnitType switch
        {
            GridUnitType.Auto => "Auto",
            GridUnitType.Pixel => "Pixel",
            _ => "Star"
        },
        Value = Math.Round(len.Value, 3)
    };

    private static GridLength FromSaved(SavedGridLength saved) => saved.Type switch
    {
        "Auto" => GridLength.Auto,
        "Pixel" => new GridLength(Math.Max(0, saved.Value), GridUnitType.Pixel),
        _ => new GridLength(Math.Max(0.05, saved.Value), GridUnitType.Star)
    };

    private static void ApplySplitState(Grid grid, SavedGridSplitState saved)
    {
        if (saved.Columns.Count == grid.ColumnDefinitions.Count)
        {
            for (int i = 0; i < saved.Columns.Count; i++)
                grid.ColumnDefinitions[i].Width = FromSaved(saved.Columns[i]);
        }
        if (saved.Rows.Count == grid.RowDefinitions.Count)
        {
            for (int i = 0; i < saved.Rows.Count; i++)
                grid.RowDefinitions[i].Height = FromSaved(saved.Rows[i]);
        }
    }

    private static void ApplyWindowPlacement(Window window, SavedWindowPlacement wp)
    {
        double minW = Math.Max(640, window.MinWidth);
        double minH = Math.Max(480, window.MinHeight);
        double vsLeft = SystemParameters.VirtualScreenLeft;
        double vsTop = SystemParameters.VirtualScreenTop;
        double vsWidth = Math.Max(800, SystemParameters.VirtualScreenWidth);
        double vsHeight = Math.Max(600, SystemParameters.VirtualScreenHeight);

        if (wp.Width >= minW && wp.Width <= vsWidth)
            window.Width = wp.Width;
        if (wp.Height >= minH && wp.Height <= vsHeight)
            window.Height = wp.Height;

        if (!double.IsNaN(wp.Left) && !double.IsNaN(wp.Top) &&
            wp.Left >= vsLeft - 100 && wp.Left <= vsLeft + vsWidth - 180 &&
            wp.Top >= vsTop - 40 && wp.Top <= vsTop + vsHeight - 120)
        {
            window.WindowStartupLocation = WindowStartupLocation.Manual;
            window.Left = wp.Left;
            window.Top = wp.Top;
        }

        if (string.Equals(wp.WindowState, nameof(WindowState.Maximized), StringComparison.OrdinalIgnoreCase))
            window.WindowState = WindowState.Maximized;
    }

    private static SavedWindowPlacement CaptureWindowPlacement(Window window)
    {
        var bounds = window.WindowState == WindowState.Normal
            ? new Rect(window.Left, window.Top, window.Width, window.Height)
            : window.RestoreBounds;

        return new SavedWindowPlacement
        {
            Left = double.IsFinite(bounds.Left) ? Math.Round(bounds.Left, 1) : window.Left,
            Top = double.IsFinite(bounds.Top) ? Math.Round(bounds.Top, 1) : window.Top,
            Width = double.IsFinite(bounds.Width) && bounds.Width >= 400 ? Math.Round(bounds.Width, 1) : window.Width,
            Height = double.IsFinite(bounds.Height) && bounds.Height >= 300 ? Math.Round(bounds.Height, 1) : window.Height,
            WindowState = window.WindowState == WindowState.Maximized ? nameof(WindowState.Maximized) : nameof(WindowState.Normal)
        };
    }

    private static Dictionary<string, SavedGridSplitState> CloneSplits(Dictionary<string, SavedGridSplitState> source)
    {
        var copy = new Dictionary<string, SavedGridSplitState>(source.Count, StringComparer.Ordinal);
        foreach (var kv in source)
        {
            copy[kv.Key] = new SavedGridSplitState
            {
                Columns = kv.Value.Columns.Select(c => new SavedGridLength { Type = c.Type, Value = c.Value }).ToList(),
                Rows = kv.Value.Rows.Select(r => new SavedGridLength { Type = r.Type, Value = r.Value }).ToList()
            };
        }
        return copy;
    }

    private static IEnumerable<T> FindDescendants<T>(DependencyObject root, bool stopAtUserControl) where T : DependencyObject
    {
        int count = VisualTreeHelper.GetChildrenCount(root);
        for (int i = 0; i < count; i++)
        {
            var child = VisualTreeHelper.GetChild(root, i);
            if (child is T match)
                yield return match;

            if (stopAtUserControl && child is UserControl && !ReferenceEquals(child, root))
                continue;

            foreach (var nested in FindDescendants<T>(child, stopAtUserControl))
                yield return nested;
        }
    }
}
