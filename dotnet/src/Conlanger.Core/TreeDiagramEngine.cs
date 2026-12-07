using System.Globalization;
using System.Security;
using System.Text;
using Conlanger.SDK;

namespace Conlanger.Core;

public sealed class VisualSyntaxNodeLayout
{
    public required string Id { get; init; }
    public required string Pos { get; init; }
    public required string Label { get; init; }
    public required string Sublabel { get; init; }
    public required string Category { get; init; } // "clause" | "phrase" | "verb" | "noun" | "modifier"
    public double X { get; init; }
    public double Y { get; init; }
    public double Width { get; init; }
    public double Height { get; init; }
    public double LeftX => X - Width / 2.0;
    public double TopY => Y - Height / 2.0;
    public bool IsLeaf { get; init; }
    public string FeaturesSummary { get; init; } = "";
}

public sealed class VisualTreeEdgeLayout
{
    public required string Id { get; init; }
    public double X1 { get; init; }
    public double Y1 { get; init; }
    public double X2 { get; init; }
    public double Y2 { get; init; }
    public double ControlY { get; init; }
    public string Label { get; init; } = "";
    public double MidX => (X1 + X2) / 2.0 - 24.0;
    public double MidY => (Y1 + Y2) / 2.0 - 10.0;
    public string BezierData => string.Format(
        CultureInfo.InvariantCulture,
        "M {0:0.##} {1:0.##} C {0:0.##} {2:0.##}, {3:0.##} {2:0.##}, {3:0.##} {4:0.##}",
        X1, Y1, ControlY, X2, Y2);
}

public sealed class VisualSyntaxTreeLayout
{
    public double Width { get; init; }
    public double Height { get; init; }
    public List<VisualSyntaxNodeLayout> Nodes { get; } = new();
    public List<VisualTreeEdgeLayout> Edges { get; } = new();
}

public sealed class FamilyBranchNodeLayout
{
    public required string Id { get; init; }
    public required string Title { get; init; }
    public required string Subtitle { get; init; }
    public required string StatsLine { get; init; }
    public string PhonemeDiffLine { get; init; } = "";
    public bool IsRoot { get; init; }
    public double X { get; init; }
    public double Y { get; init; }
    public double Width { get; init; }
    public double Height { get; init; }
    public double LeftX => X - Width / 2.0;
    public double TopY => Y - Height / 2.0;
}

public sealed class FamilyTreeDiagramLayout
{
    public double Width { get; init; }
    public double Height { get; init; }
    public List<FamilyBranchNodeLayout> Nodes { get; } = new();
    public List<VisualTreeEdgeLayout> Edges { get; } = new();
}

public static class TreeDiagramEngine
{
    private sealed class TempNode
    {
        public required string Id;
        public required SyntaxNode Raw;
        public required List<TempNode> Children;
        public double Width;
        public double Height;
        public double SubSpan;
        public double X;
        public double Y;
        public int Depth;
    }

    private static string ClassifyPos(string? category)
    {
        return (category ?? "").ToUpperInvariant() switch
        {
            "CLAUSE" or "CP" or "S" => "clause",
            "NP" or "VP" or "PP" or "REL" => "phrase",
            "V" or "AUX" => "verb",
            "N" or "PRON" or "NUM" => "noun",
            _ => "modifier"
        };
    }

    public static VisualSyntaxTreeLayout BuildSyntaxTreeLayout(SyntaxNode root)
    {
        const double nodeW = 114;
        const double nodeH = 54;
        const double hGap = 20;
        const double vGap = 44;
        const double padX = 28;
        const double padY = 24;

        int seq = 0;

        TempNode Wrap(SyntaxNode node, int depth)
        {
            string id = $"syn-{seq++}";
            var rawChildren = node.Children ?? Array.Empty<SyntaxNode>();
            var rawFeats = node.Features ?? Array.Empty<Feat>();
            var children = rawChildren.Select(c => Wrap(c, depth + 1)).ToList();
            bool hasSub = !string.IsNullOrEmpty(node.Lemma) || rawFeats.Count > 0;
            double w = children.Count == 0
                ? Math.Max(nodeW, Math.Min(176, (node.Lemma?.Length ?? 4) * 9 + 46))
                : nodeW;
            double h = hasSub ? nodeH : 40;
            double childSpan = children.Count == 0
                ? w
                : children.Sum(c => c.SubSpan) + hGap * Math.Max(0, children.Count - 1);

            return new TempNode
            {
                Id = id,
                Raw = node,
                Children = children,
                Width = w,
                Height = h,
                SubSpan = Math.Max(w, childSpan),
                Depth = depth
            };
        }

        var wrappedRoot = Wrap(root, 0);

        void Assign(TempNode n, double leftX)
        {
            n.X = leftX + n.SubSpan / 2.0;
            n.Y = padY + n.Depth * (nodeH + vGap) + n.Height / 2.0;
            if (n.Children.Count == 0) return;

            double totalSpan = n.Children.Sum(c => c.SubSpan) + hGap * Math.Max(0, n.Children.Count - 1);
            double cursor = n.X - totalSpan / 2.0;
            foreach (var c in n.Children)
            {
                Assign(c, cursor);
                cursor += c.SubSpan + hGap;
            }
        }

        Assign(wrappedRoot, padX);

        var nodes = new List<VisualSyntaxNodeLayout>();
        var edges = new List<VisualTreeEdgeLayout>();

        void Collect(TempNode n)
        {
            bool isLeaf = n.Children.Count == 0;
            var feats = n.Raw.Features ?? Array.Empty<Feat>();
            string featSummary = string.Join(", ", feats.Select(f => $"{f.Name}={f.Value}"));
            string sublabel = !string.IsNullOrWhiteSpace(n.Raw.Lemma)
                ? n.Raw.Lemma!
                : (feats.Count > 0 ? $"[{feats[0].Value}]" : "");

            nodes.Add(new VisualSyntaxNodeLayout
            {
                Id = n.Id,
                Pos = n.Raw.Category,
                Label = (isLeaf && !string.IsNullOrWhiteSpace(n.Raw.Lemma)) ? $"{n.Raw.Category}: {n.Raw.Lemma}" : n.Raw.Category,
                Sublabel = sublabel,
                Category = ClassifyPos(n.Raw.Category),
                X = n.X,
                Y = n.Y,
                Width = n.Width,
                Height = n.Height,
                IsLeaf = isLeaf,
                FeaturesSummary = featSummary
            });

            double parentBottomY = n.Y + n.Height / 2.0;
            foreach (var c in n.Children)
            {
                double childTopY = c.Y - c.Height / 2.0;
                edges.Add(new VisualTreeEdgeLayout
                {
                    Id = $"{n.Id}->{c.Id}",
                    X1 = n.X,
                    Y1 = parentBottomY,
                    X2 = c.X,
                    Y2 = childTopY,
                    ControlY = (parentBottomY + childTopY) / 2.0
                });
                Collect(c);
            }
        }

        Collect(wrappedRoot);

        double maxR = nodes.Count == 0 ? 240 : nodes.Max(n => n.X + n.Width / 2.0);
        double maxB = nodes.Count == 0 ? 140 : nodes.Max(n => n.Y + n.Height / 2.0);
        var layout = new VisualSyntaxTreeLayout
        {
            Width = Math.Ceiling(maxR + padX),
            Height = Math.Ceiling(maxB + padY)
        };
        layout.Nodes.AddRange(nodes);
        layout.Edges.AddRange(edges);
        return layout;
    }

    public static string ExportSyntaxTreeSvg(VisualSyntaxTreeLayout layout, string? title = null)
    {
        var ic = CultureInfo.InvariantCulture;
        var sb = new StringBuilder();
        sb.AppendLine(string.Format(ic, "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {0:0.##} {1:0.##}\" width=\"{0:0.##}\" height=\"{1:0.##}\">", layout.Width, layout.Height));
        sb.AppendLine("<rect width=\"100%\" height=\"100%\" fill=\"#ffffff\" />");
        if (!string.IsNullOrWhiteSpace(title))
        {
            sb.AppendLine($"<text x=\"14\" y=\"16\" font-family=\"Segoe UI, sans-serif\" font-size=\"11\" fill=\"#64748b\">{SecurityElement.Escape(title)}</text>");
        }
        foreach (var e in layout.Edges)
        {
            sb.AppendLine($"<path d=\"{e.BezierData}\" fill=\"none\" stroke=\"#94a3b8\" stroke-width=\"1.75\" />");
        }
        foreach (var n in layout.Nodes)
        {
            var (fill, stroke, badge) = n.Category switch
            {
                "clause" => ("#eef2ff", "#4f46e5", "#3730a3"),
                "phrase" => ("#eff6ff", "#2563eb", "#1e40af"),
                "verb" => ("#ecfdf5", "#059669", "#065f46"),
                "noun" => ("#fffbeb", "#d97706", "#92400e"),
                _ => ("#f8fafc", "#64748b", "#334155")
            };
            double rx = n.LeftX;
            double ry = n.TopY;
            sb.AppendLine(string.Format(ic, "<rect x=\"{0:0.##}\" y=\"{1:0.##}\" width=\"{2:0.##}\" height=\"{3:0.##}\" rx=\"7\" fill=\"{4}\" stroke=\"{5}\" stroke-width=\"1.5\" />", rx, ry, n.Width, n.Height, fill, stroke));
            sb.AppendLine(string.Format(ic, "<text x=\"{0:0.##}\" y=\"{1:0.##}\" text-anchor=\"middle\" font-family=\"Consolas, monospace\" font-size=\"12\" font-weight=\"700\" fill=\"{2}\">{3}</text>", n.X, ry + 19, badge, SecurityElement.Escape(n.Label)));
            if (!string.IsNullOrWhiteSpace(n.Sublabel))
            {
                string clip = n.Sublabel.Length > 22 ? n.Sublabel[..21] + "…" : n.Sublabel;
                sb.AppendLine(string.Format(ic, "<text x=\"{0:0.##}\" y=\"{1:0.##}\" text-anchor=\"middle\" font-family=\"Segoe UI, sans-serif\" font-size=\"11\" fill=\"#0f172a\">{2}</text>", n.X, ry + 37, SecurityElement.Escape(clip)));
            }
        }
        sb.AppendLine("</svg>");
        return sb.ToString();
    }

    public static FamilyTreeDiagramLayout BuildFamilyTreeLayout(
        string protoName,
        int lexemeCount,
        ComparativeTreeResult tree)
    {
        int branchCount = Math.Max(1, tree.Summaries.Count);
        const double cardW = 212;
        const double cardH = 92;
        const double rootW = 224;
        const double rootH = 60;
        const double hGap = 24;
        const double padX = 28;
        const double padY = 24;

        double totalSpan = branchCount * cardW + Math.Max(0, branchCount - 1) * hGap;
        double canvasW = Math.Max(rootW + padX * 2, totalSpan + padX * 2);
        double rootX = canvasW / 2.0;
        double rootY = padY + rootH / 2.0;
        double branchY = rootY + rootH / 2.0 + 62 + cardH / 2.0;

        var layout = new FamilyTreeDiagramLayout
        {
            Width = Math.Ceiling(canvasW),
            Height = Math.Ceiling(branchY + cardH / 2.0 + padY)
        };

        layout.Nodes.Add(new FamilyBranchNodeLayout
        {
            Id = "proto-root",
            Title = $"*{(string.IsNullOrWhiteSpace(protoName) ? "Proto-Language" : protoName)}",
            Subtitle = "Proto-Stage Common Ancestor",
            StatsLine = $"{lexemeCount} attested lexeme(s)",
            IsRoot = true,
            X = rootX,
            Y = rootY,
            Width = rootW,
            Height = rootH
        });

        double startX = (canvasW - totalSpan) / 2.0;
        for (int i = 0; i < tree.Summaries.Count; i++)
        {
            var s = tree.Summaries[i];
            double cx = startX + i * (cardW + hGap) + cardW / 2.0;
            string emerg = s.EmergentPhones.Count > 0 ? $"+[{string.Join(",", s.EmergentPhones)}]" : "+∅";
            string lost = s.LostPhones.Count > 0 ? $"-[{string.Join(",", s.LostPhones)}]" : "-∅";
            layout.Nodes.Add(new FamilyBranchNodeLayout
            {
                Id = $"branch-{i}",
                Title = s.BranchName,
                Subtitle = s.RuleSource,
                StatsLine = $"{s.ShiftedCount}/{s.TotalLexemes} shifted ({s.DivergencePercent:F1}%)",
                PhonemeDiffLine = $"{emerg}  {lost}",
                IsRoot = false,
                X = cx,
                Y = branchY,
                Width = cardW,
                Height = cardH
            });

            double y1 = rootY + rootH / 2.0;
            double y2 = branchY - cardH / 2.0;
            layout.Edges.Add(new VisualTreeEdgeLayout
            {
                Id = $"proto-root->branch-{i}",
                X1 = rootX,
                Y1 = y1,
                X2 = cx,
                Y2 = y2,
                ControlY = (y1 + y2) / 2.0,
                Label = $"{s.DivergencePercent:F0}% div"
            });
        }

        return layout;
    }

    public static string ExportFamilyTreeSvg(FamilyTreeDiagramLayout layout)
    {
        var ic = CultureInfo.InvariantCulture;
        var sb = new StringBuilder();
        sb.AppendLine(string.Format(ic, "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {0:0.##} {1:0.##}\" width=\"{0:0.##}\" height=\"{1:0.##}\">", layout.Width, layout.Height));
        sb.AppendLine("<rect width=\"100%\" height=\"100%\" fill=\"#ffffff\" />");
        foreach (var e in layout.Edges)
        {
            sb.AppendLine($"<path d=\"{e.BezierData}\" fill=\"none\" stroke=\"#94a3b8\" stroke-width=\"2\" />");
            double lx = (e.X1 + e.X2) / 2.0;
            double ly = (e.Y1 + e.Y2) / 2.0 - 4;
            sb.AppendLine(string.Format(ic, "<text x=\"{0:0.##}\" y=\"{1:0.##}\" text-anchor=\"middle\" font-family=\"Consolas, monospace\" font-size=\"10\" fill=\"#475569\">{2}</text>", lx, ly, SecurityElement.Escape(e.Label)));
        }
        foreach (var n in layout.Nodes)
        {
            double rx = n.LeftX;
            double ry = n.TopY;
            string fill = n.IsRoot ? "#eef2ff" : "#fff7ed";
            string stroke = n.IsRoot ? "#4f46e5" : "#ea580c";
            sb.AppendLine(string.Format(ic, "<rect x=\"{0:0.##}\" y=\"{1:0.##}\" width=\"{2:0.##}\" height=\"{3:0.##}\" rx=\"8\" fill=\"{4}\" stroke=\"{5}\" stroke-width=\"1.6\" />", rx, ry, n.Width, n.Height, fill, stroke));
            sb.AppendLine(string.Format(ic, "<text x=\"{0:0.##}\" y=\"{1:0.##}\" text-anchor=\"middle\" font-family=\"Segoe UI, sans-serif\" font-size=\"12.5\" font-weight=\"700\" fill=\"#0f172a\">{2}</text>", n.X, ry + 20, SecurityElement.Escape(n.Title)));
            string sub = n.Subtitle.Length > 29 ? n.Subtitle[..28] + "…" : n.Subtitle;
            sb.AppendLine(string.Format(ic, "<text x=\"{0:0.##}\" y=\"{1:0.##}\" text-anchor=\"middle\" font-family=\"Segoe UI, sans-serif\" font-size=\"10.5\" fill=\"#475569\">{2}</text>", n.X, ry + 36, SecurityElement.Escape(sub)));
            sb.AppendLine(string.Format(ic, "<text x=\"{0:0.##}\" y=\"{1:0.##}\" text-anchor=\"middle\" font-family=\"Consolas, monospace\" font-size=\"10.5\" font-weight=\"600\" fill=\"#9a3412\">{2}</text>", n.X, ry + 54, SecurityElement.Escape(n.StatsLine)));
            if (!n.IsRoot && !string.IsNullOrWhiteSpace(n.PhonemeDiffLine))
            {
                sb.AppendLine(string.Format(ic, "<text x=\"{0:0.##}\" y=\"{1:0.##}\" text-anchor=\"middle\" font-family=\"Consolas, monospace\" font-size=\"10\" fill=\"#065f46\">{2}</text>", n.X, ry + 73, SecurityElement.Escape(n.PhonemeDiffLine)));
            }
        }
        sb.AppendLine("</svg>");
        return sb.ToString();
    }
}
