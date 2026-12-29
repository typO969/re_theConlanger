using System.Text;
using System.Text.Json;
using Conlanger.SDK;

namespace Conlanger.Core;

public sealed record ShapedGlyph(
    int Index,
    GraphemeToken Token,
    double X,
    double Y,
    string SvgPath,
    IReadOnlyList<string> ExtraPaths,
    AnchorPoint EnteringWorld,
    AnchorPoint ExitingWorld,
    string VariantUsed,
    IReadOnlyList<string> AppliedFeatures
);

public sealed record ShapingTraceEntry(int Step, string TokenId, string Variant, string AnchorMode, string Position);

public sealed record ShapingResult(
    IReadOnlyList<ShapedGlyph> Glyphs,
    IReadOnlyList<ShapingTraceEntry> Trace,
    double Width,
    double Height
);

public static class WritingSystemEngine
{
    private static GlyphDefinition MakeGlyph(
        string id,
        string label,
        string svgPath,
        double advanceWidth = 72,
        double advanceHeight = 76,
        AnchorPoint? enter = null,
        AnchorPoint? exit = null,
        string? initialPath = null,
        string? medialPath = null,
        string? finalPath = null) => new()
    {
        Id = id,
        Label = label,
        SvgPath = svgPath,
        InitialPath = initialPath,
        MedialPath = medialPath,
        FinalPath = finalPath,
        EnteringAnchor = enter ?? new AnchorPoint(15, 55),
        ExitingAnchor = exit ?? new AnchorPoint(85, 55),
        AdvanceWidth = advanceWidth,
        AdvanceHeight = advanceHeight
    };

    private static Dictionary<string, GlyphDefinition> CreateDefaultGlyphs() => new(StringComparer.OrdinalIgnoreCase)
    {
        ["a"] = MakeGlyph("a", "a", "M 15 55 C 15 30, 55 25, 65 45 L 65 70 C 65 75, 80 75, 85 55", 75),
        ["b"] = MakeGlyph("b", "b", "M 15 55 L 30 16 L 30 72 C 68 72, 72 34, 30 44 M 64 58 L 85 55"),
        ["c"] = MakeGlyph("c", "c", "M 15 55 C 35 30, 70 28, 72 38 M 36 45 C 25 68, 65 72, 85 55", 70),
        ["d"] = MakeGlyph("d", "d", "M 15 55 C 22 34, 64 34, 64 56 C 64 74, 24 74, 30 50 M 64 16 L 64 72 L 85 55"),
        ["e"] = MakeGlyph("e", "e", "M 15 55 L 70 50 C 75 30, 35 25, 30 50 C 25 75, 70 75, 85 55", 75),
        ["f"] = MakeGlyph("f", "f", "M 15 55 C 35 35, 50 15, 65 18 L 45 85 M 28 45 L 85 55", 72, 80),
        ["g"] = MakeGlyph("g", "g", "M 15 55 C 22 32, 62 32, 62 52 C 62 70, 26 70, 26 52 M 62 38 L 62 82 C 62 92, 32 92, 28 80 L 85 55", 72, 82),
        ["h"] = MakeGlyph("h", "h", "M 15 55 L 28 16 L 28 72 M 28 48 C 44 28, 66 32, 66 68 L 85 55"),
        ["i"] = MakeGlyph("i", "i", "M 15 55 C 35 55, 45 30, 50 25 C 50 45, 55 70, 85 55 M 48 12 A 4 4 0 1 0 56 12 A 4 4 0 1 0 48 12", 65),
        ["j"] = MakeGlyph("j", "j", "M 15 55 L 54 34 L 54 80 C 54 92, 28 92, 24 80 M 50 14 A 4 4 0 1 0 58 14 A 4 4 0 1 0 50 14 M 54 56 L 85 55", 66, 82),
        ["k"] = MakeGlyph("k", "k", "M 15 55 L 35 15 L 35 72 M 66 30 L 35 52 L 85 55", 75),
        ["l"] = MakeGlyph("l", "l", "M 15 55 C 35 45, 55 12, 48 12 C 40 12, 42 70, 85 55", 68),
        ["m"] = MakeGlyph("m", "m", "M 15 55 L 25 32 L 35 65 L 50 32 L 62 65 L 85 55", 78),
        ["n"] = MakeGlyph("n", "n", "M 15 55 L 32 30 L 34 68 M 34 45 C 48 25, 65 28, 66 65 L 85 55", 75),
        ["o"] = MakeGlyph("o", "o", "M 15 55 C 25 35, 65 30, 65 52 C 65 72, 30 72, 30 52 C 30 42, 60 55, 85 55", 75),
        ["p"] = MakeGlyph("p", "p", "M 15 55 L 35 28 L 35 88 M 35 38 C 68 25, 72 60, 35 58 L 85 55", 75, 80),
        ["q"] = MakeGlyph("q", "q", "M 15 55 C 24 32, 64 32, 64 52 C 64 70, 26 70, 26 52 M 64 36 L 64 88 L 85 55", 72, 82),
        ["r"] = MakeGlyph("r", "r", "M 15 55 L 35 30 L 35 68 M 35 44 C 48 28, 65 28, 70 40 L 85 55", 70),
        ["s"] = MakeGlyph("s", "s", "M 15 55 L 42 30 C 65 38, 25 62, 55 70 L 85 55", 70),
        ["sh"] = MakeGlyph("sh", "sh (ʃ)", "M 15 55 C 30 22, 48 22, 52 55 C 56 80, 72 80, 85 55 M 32 18 L 68 18", 78),
        ["t"] = MakeGlyph("t", "t", "M 15 55 L 45 15 L 48 68 C 52 74, 72 70, 85 55 M 28 32 L 66 32", 70),
        ["u"] = MakeGlyph("u", "u", "M 15 55 L 32 30 L 35 65 C 40 72, 62 72, 65 30 L 68 65 L 85 55", 75),
        ["v"] = MakeGlyph("v", "v", "M 15 55 L 30 32 L 50 70 L 68 32 L 85 55", 70),
        ["w"] = MakeGlyph("w", "w", "M 15 55 L 24 32 L 36 70 L 50 40 L 64 70 L 74 32 L 85 55", 78),
        ["x"] = MakeGlyph("x", "x", "M 15 55 L 32 30 L 68 70 M 68 30 L 32 70 L 85 55", 72),
        ["y"] = MakeGlyph("y", "y", "M 15 55 L 30 32 L 48 62 M 68 32 L 42 88 L 85 55", 72, 82),
        ["z"] = MakeGlyph("z", "z", "M 15 55 L 32 32 L 66 32 L 32 68 L 85 55", 75),
        ["'"] = MakeGlyph("'", "'", "M 15 55 M 48 16 C 54 24, 52 34, 44 38 M 60 55 L 85 55", 42),
        ["-"] = MakeGlyph("-", "-", "M 15 55 L 32 55 M 36 52 L 64 52 M 68 55 L 85 55", 48)
    };

    private static Dictionary<string, GlyphDefinition> CreateLatinPrintGlyphs()
    {
        var g = CreateDefaultGlyphs();
        g["a"] = MakeGlyph("a", "a", "M 32 38 C 46 28, 66 32, 66 52 L 66 72 M 66 50 C 30 48, 28 74, 66 70");
        g["b"] = MakeGlyph("b", "b", "M 30 16 L 30 72 M 30 44 C 72 34, 72 74, 30 70");
        g["c"] = MakeGlyph("c", "c", "M 68 38 C 30 26, 28 76, 68 64");
        g["d"] = MakeGlyph("d", "d", "M 66 16 L 66 72 M 66 44 C 24 34, 24 74, 66 70");
        g["e"] = MakeGlyph("e", "e", "M 30 52 L 68 52 C 70 30, 30 28, 30 52 C 30 74, 62 74, 68 64");
        g["f"] = MakeGlyph("f", "f", "M 64 20 C 48 14, 42 22, 42 74 M 28 42 L 62 42");
        g["g"] = MakeGlyph("g", "g", "M 66 36 C 28 28, 28 70, 66 62 M 66 34 L 66 80 C 66 94, 32 94, 28 80", 72, 84);
        g["h"] = MakeGlyph("h", "h", "M 30 16 L 30 72 M 30 48 C 42 32, 68 32, 68 72");
        g["i"] = MakeGlyph("i", "i", "M 50 34 L 50 72 M 46 16 A 4 4 0 1 0 54 16 A 4 4 0 1 0 46 16", 52);
        g["j"] = MakeGlyph("j", "j", "M 54 34 L 54 80 C 54 94, 30 92, 26 80 M 50 16 A 4 4 0 1 0 58 16 A 4 4 0 1 0 50 16", 56, 84);
        g["k"] = MakeGlyph("k", "k", "M 32 16 L 32 72 M 68 34 L 32 54 L 68 72");
        g["l"] = MakeGlyph("l", "l", "M 48 16 L 48 68 C 48 74, 58 74, 62 70", 52);
        g["m"] = MakeGlyph("m", "m", "M 22 72 L 22 36 C 34 28, 48 34, 48 72 M 48 44 C 58 28, 74 34, 74 72", 78);
        g["n"] = MakeGlyph("n", "n", "M 30 34 L 30 72 M 30 46 C 44 28, 68 32, 68 72");
        g["o"] = MakeGlyph("o", "o", "M 50 32 C 74 32, 74 72, 50 72 C 26 72, 26 32, 50 32");
        g["p"] = MakeGlyph("p", "p", "M 32 34 L 32 90 M 32 42 C 72 30, 72 72, 32 68", 72, 84);
        g["q"] = MakeGlyph("q", "q", "M 66 36 C 28 28, 28 72, 66 66 M 66 34 L 66 90", 72, 84);
        g["r"] = MakeGlyph("r", "r", "M 34 34 L 34 72 M 34 46 C 44 30, 64 30, 68 38", 64);
        g["s"] = MakeGlyph("s", "s", "M 64 38 C 36 26, 26 48, 50 52 C 74 56, 62 78, 30 66", 68);
        g["t"] = MakeGlyph("t", "t", "M 46 18 L 46 68 C 46 74, 60 74, 66 68 M 30 34 L 64 34", 64);
        g["u"] = MakeGlyph("u", "u", "M 30 34 L 30 62 C 30 76, 66 76, 66 62 L 66 34");
        g["v"] = MakeGlyph("v", "v", "M 28 34 L 50 72 L 72 34", 68);
        g["w"] = MakeGlyph("w", "w", "M 20 34 L 34 72 L 50 42 L 66 72 L 80 34", 78);
        g["x"] = MakeGlyph("x", "x", "M 28 34 L 70 72 M 70 34 L 28 72", 68);
        g["y"] = MakeGlyph("y", "y", "M 28 34 L 50 66 M 70 34 L 38 90", 72, 84);
        g["z"] = MakeGlyph("z", "z", "M 28 34 L 70 34 L 28 72 L 70 72", 68);
        g["'"] = MakeGlyph("'", "'", "M 48 16 C 54 24, 52 34, 44 38", 34);
        g["-"] = MakeGlyph("-", "-", "M 30 52 L 70 52", 46);
        g["ch"] = MakeGlyph("ch", "ch", "M 44 38 C 18 28, 18 74, 44 66 M 56 18 L 56 72 M 56 48 C 68 34, 84 36, 84 72", 82);
        g["sh"] = MakeGlyph("sh", "sh", "M 44 38 C 20 30, 18 48, 34 52 C 50 56, 42 74, 20 66 M 58 18 L 58 72 M 58 48 C 70 34, 86 36, 86 72", 84);
        g["th"] = MakeGlyph("th", "th", "M 32 20 L 32 70 M 20 36 L 44 36 M 56 18 L 56 72 M 56 48 C 68 34, 84 36, 84 72", 82);
        g["ng"] = MakeGlyph("ng", "ng", "M 20 72 L 20 36 C 32 28, 46 34, 46 72 M 80 38 C 54 30, 54 68, 80 62 M 80 34 L 80 82 C 80 92, 54 92, 52 82", 84);
        g["ee"] = MakeGlyph("ee", "ee", "M 18 52 L 44 52 C 46 34, 18 32, 18 52 C 18 72, 40 72, 44 64 M 56 52 L 82 52 C 84 34, 56 32, 56 52 C 56 72, 78 72, 82 64", 84);
        g["oo"] = MakeGlyph("oo", "oo", "M 32 34 C 48 34, 48 70, 32 70 C 16 70, 16 34, 32 34 M 68 34 C 84 34, 84 70, 68 70 C 52 70, 52 34, 68 34", 84);
        return g;
    }

    public static WritingSystemConfig CreateDefaultConfig() => new()
    {
        Name = "Agnostic Cursive Matrix",
        FlowDirection = FlowDirection.RTL,
        CursiveBonding = true,
        ContextualVariants = true,
        GlyphScale = 0.72,
        LetterSpacing = 6,
        LineSpacing = 88,
        WrapLimit = 680,
        Glyphs = CreateDefaultGlyphs(),
        FeaturicRules = new()
        {
            new()
            {
                Id = "final-flourish",
                Name = "Word-Final Flourish Tick",
                TargetGlyphId = "*",
                ContextPosition = "final",
                AppendSvgPath = "M 80 48 Q 94 35 90 66",
                Enabled = true
            }
        }
    };

    private static WritingSystemConfig CreateSpanishWritingSystem()
    {
        var g = CreateDefaultGlyphs();
        g["b"] = MakeGlyph("b", "b", "M 15 55 L 30 16 L 30 70 C 66 70, 68 36, 30 44 L 85 55");
        g["d"] = MakeGlyph("d", "d", "M 15 55 C 24 34, 62 34, 62 56 C 62 72, 24 72, 30 50 M 62 16 L 62 70 L 85 55");
        g["ñ"] = MakeGlyph("ñ", "ñ", "M 15 55 L 32 30 L 34 68 M 34 45 C 48 25, 65 28, 66 65 L 85 55 M 28 18 Q 42 10, 50 18 Q 58 26, 72 18", 75);
        g["á"] = MakeGlyph("á", "á", g["a"].SvgPath + " M 42 20 L 62 10", 75);
        g["é"] = MakeGlyph("é", "é", g["e"].SvgPath + " M 42 20 L 62 10", 75);
        g["í"] = MakeGlyph("í", "í", "M 15 55 C 35 55, 45 30, 50 25 C 50 45, 55 70, 85 55 M 44 18 L 62 8", 65);
        g["ó"] = MakeGlyph("ó", "ó", g["o"].SvgPath + " M 42 20 L 62 10", 75);
        g["ú"] = MakeGlyph("ú", "ú", g["u"].SvgPath + " M 42 20 L 62 10", 75);
        g["ü"] = MakeGlyph("ü", "ü", g["u"].SvgPath + " M 36 16 A 3 3 0 1 0 42 16 A 3 3 0 1 0 36 16 M 56 16 A 3 3 0 1 0 62 16 A 3 3 0 1 0 56 16", 75);
        g["ll"] = MakeGlyph("ll", "ll", "M 15 55 C 28 45, 40 14, 34 14 C 28 14, 30 68, 52 55 C 62 45, 72 14, 66 14 C 60 14, 62 68, 85 55", 78);
        g["rr"] = MakeGlyph("rr", "rr", "M 15 55 L 26 32 L 26 68 M 26 44 C 36 30, 48 30, 50 55 L 58 32 L 58 68 M 58 44 C 68 30, 78 30, 85 55", 78);
        g["ch"] = MakeGlyph("ch", "ch", "M 15 55 C 30 34, 48 34, 46 46 C 30 48, 28 70, 52 58 L 58 18 L 58 70 M 58 48 C 68 34, 78 36, 85 55", 80);

        return new WritingSystemConfig
        {
            Name = "Romance Calligraphic Cursive (Español)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = true,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 3,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "spanish-final-sweep", Name = "Word-Final Romance Flourish", TargetGlyphId = "*", ContextPosition = "final", AppendSvgPath = "M 80 50 Q 94 36 90 68", Enabled = true }
            }
        };
    }

    private static WritingSystemConfig CreateGermanWritingSystem()
    {
        var g = CreateLatinPrintGlyphs();
        g["a"] = MakeGlyph("a", "a", "M 32 38 L 50 28 L 66 38 L 66 72 M 66 48 L 32 54 L 32 72 L 66 68");
        g["e"] = MakeGlyph("e", "e", "M 30 52 L 68 48 L 62 32 L 34 32 L 30 52 L 34 72 L 66 66");
        g["h"] = MakeGlyph("h", "h", "M 30 16 L 30 72 M 30 46 L 52 32 L 68 42 L 64 74");
        g["k"] = MakeGlyph("k", "k", "M 32 16 L 32 72 M 68 32 L 32 52 L 68 72 M 26 20 L 40 16");
        g["s"] = MakeGlyph("s", "s", "M 64 36 L 38 30 L 32 46 L 64 56 L 58 72 L 30 66", 68);
        g["ä"] = MakeGlyph("ä", "ä", g["a"].SvgPath + " M 36 16 L 42 20 L 36 24 L 30 20 M 60 16 L 66 20 L 60 24 L 54 20");
        g["ö"] = MakeGlyph("ö", "ö", g["o"].SvgPath + " M 36 16 L 42 20 L 36 24 L 30 20 M 60 16 L 66 20 L 60 24 L 54 20");
        g["ü"] = MakeGlyph("ü", "ü", g["u"].SvgPath + " M 36 16 L 42 20 L 36 24 L 30 20 M 60 16 L 66 20 L 60 24 L 54 20");
        g["ß"] = MakeGlyph("ß", "ß", "M 30 82 L 30 26 C 34 14, 68 14, 64 34 L 46 44 C 74 48, 74 74, 42 70", 72, 82);
        g["sch"] = MakeGlyph("sch", "sch", "M 34 36 L 16 32 L 14 48 L 34 56 L 26 70 M 58 38 L 40 34 L 40 68 L 58 66 M 68 18 L 68 72 M 68 46 L 86 36 L 86 72", 88);
        g["pf"] = MakeGlyph("pf", "pf", "M 20 34 L 20 88 M 20 40 L 46 34 L 46 64 L 20 64 M 78 20 L 62 18 L 62 78 M 50 42 L 78 42", 84);

        return new WritingSystemConfig
        {
            Name = "Geometric Fraktur-Latin (Deutsch)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "fraktur-initial-crest", Name = "Initial Blackletter Crest", TargetGlyphId = "*", ContextPosition = "initial", AppendSvgPath = "M 14 26 L 26 16 L 34 22", Enabled = true }
            }
        };
    }

    private static WritingSystemConfig CreateMandarinWritingSystem()
    {
        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        GlyphDefinition Vg(string id, string path) =>
            MakeGlyph(id, id, path, 76, 80, new AnchorPoint(50, 10), new AnchorPoint(50, 90));

        (string Id, string Path)[] cons =
        [
            ("b", "M 24 26 L 76 26 L 72 74 L 28 74 L 24 26 M 50 18 L 50 82"),
            ("p", "M 24 24 L 76 24 M 36 24 L 36 78 M 64 24 L 64 78 M 22 52 L 78 52"),
            ("m", "M 22 24 L 78 24 M 28 24 L 28 78 M 50 24 L 50 78 M 72 24 L 72 78"),
            ("f", "M 24 28 L 76 28 M 50 18 L 50 82 M 26 54 L 74 54"),
            ("d", "M 24 26 L 76 26 M 50 18 L 50 80 L 38 72"),
            ("t", "M 20 38 L 80 38 M 50 16 L 50 82 M 28 60 L 72 78"),
            ("n", "M 28 24 L 28 78 M 28 46 L 72 46 L 72 78"),
            ("l", "M 34 20 L 34 76 M 66 20 L 66 80 L 54 70"),
            ("g", "M 26 24 L 74 24 M 50 24 L 32 76 M 44 50 L 74 50 L 74 78"),
            ("k", "M 28 22 L 28 80 M 28 48 L 72 26 M 46 42 L 76 78"),
            ("h", "M 22 28 L 78 28 M 36 28 L 28 78 M 64 28 L 74 78 M 28 56 L 72 56"),
            ("j", "M 26 28 L 74 28 M 50 18 L 50 78 C 50 86, 32 84, 28 74"),
            ("q", "M 24 26 L 76 26 L 70 64 M 50 18 L 50 82 M 26 52 L 74 52"),
            ("x", "M 26 28 L 74 76 M 74 28 L 26 76 M 24 52 L 76 52"),
            ("zh", "M 24 24 L 76 24 L 76 52 L 24 52 L 24 78 L 76 78 M 50 16 L 50 84"),
            ("ch", "M 22 32 L 78 32 M 36 20 L 36 74 M 64 20 L 64 74 M 24 68 L 76 68"),
            ("sh", "M 24 22 L 24 78 M 50 22 L 50 78 M 76 22 L 76 78 M 22 76 L 78 76"),
            ("r", "M 28 24 L 72 24 L 72 76 L 28 76 L 28 24 M 28 50 L 72 50"),
            ("z", "M 26 26 L 74 26 L 26 74 L 74 74"),
            ("c", "M 26 28 L 74 28 L 70 74 L 26 74"),
            ("s", "M 32 24 L 72 24 L 50 52 L 74 78 L 28 78"),
            ("w", "M 22 28 L 40 76 L 50 44 L 60 76 L 78 28"),
            ("y", "M 26 24 L 50 52 M 74 24 L 50 52 L 50 82")
        ];
        foreach (var (id, path) in cons) g[id] = Vg(id, path);

        var tones = new Dictionary<int, string>
        {
            [0] = "",
            [1] = "M 30 14 L 70 14",
            [2] = "M 34 18 L 68 10",
            [3] = "M 32 10 L 50 20 L 68 10",
            [4] = "M 32 10 L 68 18"
        };

        void AddTonedVowels(string basePath, params string[] chars)
        {
            for (int t = 0; t < chars.Length; t++)
                g[chars[t]] = Vg(chars[t], string.IsNullOrEmpty(tones[t]) ? basePath : $"{basePath} {tones[t]}");
        }

        AddTonedVowels("M 28 32 L 72 32 M 50 24 L 50 80 M 24 58 L 76 58", "a", "ā", "á", "ǎ", "à");
        AddTonedVowels("M 30 30 L 70 30 L 70 74 L 30 74 L 30 30", "o", "ō", "ó", "ǒ", "ò");
        AddTonedVowels("M 26 32 L 74 32 M 26 52 L 70 52 M 26 74 L 74 74 M 36 32 L 36 74", "e", "ē", "é", "ě", "è");
        AddTonedVowels("M 50 24 L 50 80 M 30 78 L 70 78", "i", "ī", "í", "ǐ", "ì");
        AddTonedVowels("M 28 32 L 28 74 L 72 74 L 72 32", "u", "ū", "ú", "ǔ", "ù");
        g["ü"] = Vg("ü", "M 28 32 L 28 74 L 72 74 L 72 32 M 38 20 A 3 3 0 1 0 44 20 A 3 3 0 1 0 38 20 M 56 20 A 3 3 0 1 0 62 20 A 3 3 0 1 0 56 20");
        g["ɤ"] = Vg("ɤ", "M 26 32 L 74 32 M 26 52 L 70 52 M 26 74 L 74 74");
        g["-"] = Vg("-", "M 50 28 L 50 72");

        return new WritingSystemConfig
        {
            Name = "Vertical Sinographic Grid (普通话)",
            FlowDirection = FlowDirection.TTB_RTL,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 8,
            LineSpacing = 86,
            WrapLimit = 380,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "sinographic-hook", Name = "Brush Hook Terminal", TargetGlyphId = "*", ContextPosition = "final", AppendSvgPath = "M 72 74 L 84 64", Enabled = true }
            }
        };
    }

    private static WritingSystemConfig CreateArabicWritingSystem()
    {
        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        void Ar(string id, string label, string iso, string? init = null, string? med = null, string? fin = null) =>
            g[id] = MakeGlyph(id, label, iso, 70, 80, new AnchorPoint(15, 58), new AnchorPoint(85, 58), init, med, fin);

        Ar("a", "ا (a)", "M 50 14 L 50 72", "M 50 14 L 50 72", "M 50 14 L 50 58 L 85 58", "M 50 14 L 50 58 L 85 58");
        Ar("aa", "آ (aa)", "M 50 16 L 50 74 M 36 10 Q 50 4 64 10", null, "M 50 16 L 50 58 L 85 58", "M 50 16 L 50 58 L 85 58");
        Ar("b", "ب (b)",
            "M 22 44 C 22 72, 78 72, 78 44 M 48 80 A 3 3 0 1 0 54 80 A 3 3 0 1 0 48 80",
            "M 15 58 L 58 58 L 62 36 M 56 76 A 3 3 0 1 0 62 76 A 3 3 0 1 0 56 76",
            "M 15 58 L 50 58 L 52 38 L 54 58 L 85 58 M 48 76 A 3 3 0 1 0 54 76 A 3 3 0 1 0 48 76",
            "M 20 44 C 22 72, 72 72, 74 58 L 85 58 M 48 80 A 3 3 0 1 0 54 80 A 3 3 0 1 0 48 80");
        Ar("t", "ت (t)",
            "M 22 44 C 22 72, 78 72, 78 44 M 40 34 A 3 3 0 1 0 46 34 A 3 3 0 1 0 40 34 M 54 34 A 3 3 0 1 0 60 34 A 3 3 0 1 0 54 34",
            "M 15 58 L 58 58 L 62 36 M 52 24 A 3 3 0 1 0 58 24 A 3 3 0 1 0 52 24 M 64 24 A 3 3 0 1 0 70 24 A 3 3 0 1 0 64 24",
            "M 15 58 L 50 58 L 52 38 L 54 58 L 85 58 M 44 26 A 3 3 0 1 0 50 26 A 3 3 0 1 0 44 26 M 56 26 A 3 3 0 1 0 62 26 A 3 3 0 1 0 56 26",
            "M 20 44 C 22 72, 72 72, 74 58 L 85 58 M 40 34 A 3 3 0 1 0 46 34 A 3 3 0 1 0 40 34 M 54 34 A 3 3 0 1 0 60 34 A 3 3 0 1 0 54 34");
        Ar("th", "ث (th)", "M 22 44 C 22 72, 78 72, 78 44 M 40 36 A 3 3 0 1 0 46 36 A 3 3 0 1 0 40 36 M 54 36 A 3 3 0 1 0 60 36 A 3 3 0 1 0 54 36 M 47 26 A 3 3 0 1 0 53 26 A 3 3 0 1 0 47 26");
        Ar("j", "ج (j)",
            "M 34 32 L 72 32 C 30 48, 28 84, 72 78 M 48 56 A 3 3 0 1 0 54 56 A 3 3 0 1 0 48 56",
            "M 15 58 L 48 58 L 68 38 L 40 38 M 48 72 A 3 3 0 1 0 54 72 A 3 3 0 1 0 48 72",
            "M 15 58 L 85 58 M 42 42 L 66 42 L 46 58 M 48 72 A 3 3 0 1 0 54 72 A 3 3 0 1 0 48 72");
        Ar("h", "ح/ه (h)", "M 36 32 L 72 32 C 30 48, 28 84, 72 78", "M 15 58 L 52 58 L 68 38 L 40 38", "M 15 58 L 85 58 M 42 42 L 66 42 L 46 58");
        Ar("kh", "خ (kh)", "M 36 36 L 72 36 C 30 50, 28 84, 72 78 M 50 20 A 3 3 0 1 0 56 20 A 3 3 0 1 0 50 20", "M 15 58 L 52 58 L 68 38 L 40 38 M 50 22 A 3 3 0 1 0 56 22 A 3 3 0 1 0 50 22");
        Ar("d", "د (d)", "M 42 32 L 66 56 L 34 68", null, "M 44 36 L 66 58 L 85 58", "M 44 36 L 66 58 L 85 58");
        Ar("dh", "ذ (dh)", "M 42 34 L 66 56 L 34 68 M 48 20 A 3 3 0 1 0 54 20 A 3 3 0 1 0 48 20");
        Ar("r", "ر (r)", "M 62 42 C 62 66, 44 82, 26 84", null, "M 85 58 L 64 58 C 56 76, 40 84, 24 84", "M 85 58 L 64 58 C 56 76, 40 84, 24 84");
        Ar("z", "ز (z)", "M 62 42 C 62 66, 44 82, 26 84 M 56 24 A 3 3 0 1 0 62 24 A 3 3 0 1 0 56 24");
        Ar("s", "س (s)",
            "M 78 42 L 72 56 L 62 42 L 56 56 L 46 42 C 42 74, 20 74, 20 50",
            "M 15 58 L 46 58 L 54 40 L 62 58 L 70 40 L 78 58",
            "M 15 58 L 42 58 L 50 40 L 58 58 L 66 40 L 74 58 L 85 58");
        Ar("sh", "ش (sh)", "M 78 42 L 72 56 L 62 42 L 56 56 L 46 42 C 42 74, 20 74, 20 50 M 54 24 A 3 3 0 1 0 60 24 A 3 3 0 1 0 54 24 M 68 24 A 3 3 0 1 0 74 24 A 3 3 0 1 0 68 24 M 61 14 A 3 3 0 1 0 67 14 A 3 3 0 1 0 61 14");
        Ar("gh", "غ (gh)", "M 66 36 C 46 30, 44 48, 66 52 C 30 62, 32 88, 72 82 M 52 20 A 3 3 0 1 0 58 20 A 3 3 0 1 0 52 20");
        Ar("f", "ف (f)", "M 68 38 C 52 28, 48 52, 68 50 L 72 64 C 50 72, 24 68, 22 48 M 56 20 A 3 3 0 1 0 62 20 A 3 3 0 1 0 56 20", "M 15 58 L 68 58 C 72 34, 52 34, 54 58 M 56 22 A 3 3 0 1 0 62 22 A 3 3 0 1 0 56 22");
        Ar("q", "ق (q)", "M 68 38 C 52 28, 48 52, 68 50 L 70 68 C 50 88, 22 82, 22 52 M 48 20 A 3 3 0 1 0 54 20 A 3 3 0 1 0 48 20 M 62 20 A 3 3 0 1 0 68 20 A 3 3 0 1 0 62 20");
        Ar("k", "ك (k)", "M 68 20 L 68 68 L 24 68 L 24 54 M 44 38 L 54 46 L 44 52", "M 15 58 L 58 58 L 46 38 L 68 22");
        Ar("l", "ل (l)", "M 64 16 L 64 68 C 60 88, 24 88, 24 58", "M 15 58 L 62 58 L 62 16", "M 15 58 L 54 58 L 54 16 L 54 58 L 85 58");
        Ar("m", "م (m)", "M 54 46 C 72 34, 74 62, 54 58 L 32 60 L 32 88", "M 15 58 L 52 58 C 68 42, 68 62, 52 58", "M 15 58 L 52 58 C 66 42, 66 62, 52 58 L 85 58");
        Ar("n", "ن (n)", "M 72 44 C 72 82, 26 82, 26 44 M 48 32 A 3 3 0 1 0 54 32 A 3 3 0 1 0 48 32", "M 15 58 L 58 58 L 62 36 M 56 22 A 3 3 0 1 0 62 22 A 3 3 0 1 0 56 22", "M 15 58 L 50 58 L 52 38 L 54 58 L 85 58 M 48 24 A 3 3 0 1 0 54 24 A 3 3 0 1 0 48 24");
        Ar("w", "و (w)", "M 60 40 C 44 34, 42 56, 62 54 C 62 74, 40 84, 24 80", null, "M 85 58 L 62 58 C 46 42, 46 58, 62 58 C 58 76, 38 84, 24 80");
        Ar("y", "ي (y)", "M 66 40 C 46 38, 46 54, 68 58 C 68 82, 24 84, 24 56 M 42 84 A 3 3 0 1 0 48 84 A 3 3 0 1 0 42 84 M 56 84 A 3 3 0 1 0 62 84 A 3 3 0 1 0 56 84");
        Ar("i", "ي/i", g["y"].SvgPath, "M 15 58 L 58 58 L 62 36 M 52 76 A 3 3 0 1 0 58 76 A 3 3 0 1 0 52 76 M 64 76 A 3 3 0 1 0 70 76 A 3 3 0 1 0 64 76");
        Ar("ii", "ي (ii)", g["i"].SvgPath, g["i"].InitialPath);
        Ar("u", "و/u", g["w"].SvgPath, null, g["w"].MedialPath);
        Ar("uu", "و (uu)", g["w"].SvgPath, null, g["w"].MedialPath);
        Ar("e", "e", "M 15 58 L 85 58 M 42 32 L 62 24");
        Ar("o", "o", "M 15 58 L 85 58 M 50 28 C 60 28, 60 40, 50 40 L 42 46");
        Ar("'", "ء/ع (')", "M 58 34 C 38 30, 38 52, 62 54 C 34 62, 34 86, 68 80");
        Ar("-", "-", "M 15 58 L 85 58", null, null, "M 25 58 L 85 58");

        return new WritingSystemConfig
        {
            Name = "Arabic RTL Cursive Abjad (العربية)",
            FlowDirection = FlowDirection.RTL,
            CursiveBonding = true,
            ContextualVariants = true,
            GlyphScale = 0.72,
            LetterSpacing = 2,
            LineSpacing = 90,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "arabic-final-tail", Name = "Final Calligraphic Sweep", TargetGlyphId = "*", ContextPosition = "final", AppendSvgPath = "M 24 58 Q 10 74 30 82", Enabled = true }
            }
        };
    }

    private static WritingSystemConfig CreateJapaneseWritingSystem()
    {
        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        void Kana(string id, string label, string path) =>
            g[id] = MakeGlyph(id, label, path, 74, 80, new AnchorPoint(50, 10), new AnchorPoint(50, 90));

        const string dakuten = "M 74 18 L 82 28 M 84 14 L 92 24";
        const string handakuten = "M 78 20 A 5 5 0 1 0 88 20 A 5 5 0 1 0 78 20";

        Kana("a", "あ (a)", "M 24 30 L 74 28 M 50 16 L 46 78 M 68 42 C 68 78, 22 78, 26 56 C 30 40, 74 44, 72 74");
        Kana("i", "い (i)", "M 32 24 C 28 54, 34 72, 46 60 M 64 28 C 72 44, 74 62, 68 72");
        Kana("u", "う (u)", "M 42 18 L 58 26 M 28 42 C 74 30, 74 68, 40 82");
        Kana("e", "え (e)", "M 38 18 L 58 24 M 26 40 L 66 36 L 28 76 L 52 54 L 74 74");
        Kana("o", "お (o)", "M 24 32 L 62 30 M 44 18 L 44 76 C 32 76, 22 66, 36 56 C 54 44, 76 58, 64 78 M 70 22 L 80 30");
        Kana("k", "か (k)", "M 24 38 C 56 32, 60 66, 44 78 M 46 20 L 34 76 M 68 32 L 80 54");
        Kana("g", "が (g)", $"{g["k"].SvgPath} {dakuten}");
        Kana("s", "さ (s)", "M 24 34 L 74 28 M 44 18 L 58 56 M 30 62 C 38 78, 60 78, 70 72");
        Kana("z", "ざ (z)", $"{g["s"].SvgPath} {dakuten}");
        Kana("sh", "し (sh)", "M 38 20 L 38 66 C 38 82, 68 80, 78 60");
        Kana("j", "じ (j)", $"{g["sh"].SvgPath} {dakuten}");
        Kana("t", "た (t)", "M 22 32 L 58 28 M 42 18 L 30 78 M 52 46 L 74 44 M 50 68 C 58 76, 72 76, 78 72");
        Kana("d", "だ (d)", $"{g["t"].SvgPath} {dakuten}");
        Kana("ch", "ち (ch)", "M 24 32 L 72 28 M 46 18 L 38 52 C 74 42, 74 76, 40 80");
        Kana("ts", "つ (ts)", "M 22 38 C 78 24, 80 68, 36 78");
        Kana("n", "な (n)", "M 22 30 L 54 28 M 38 18 L 28 62 M 66 28 L 78 36 M 60 44 L 60 74 C 48 80, 34 74, 42 64 C 52 56, 72 68, 76 74");
        Kana("h", "は (h)", "M 28 22 C 24 48, 26 68, 32 76 M 46 34 L 76 32 M 62 20 L 62 72 C 50 78, 40 72, 46 62 C 56 54, 72 64, 78 72");
        Kana("b", "ば (b)", $"{g["h"].SvgPath} {dakuten}");
        Kana("p", "ぱ (p)", $"{g["h"].SvgPath} {handakuten}");
        Kana("f", "ふ (f)", "M 44 18 L 56 26 M 38 42 C 54 46, 58 68, 44 76 M 22 58 L 32 72 M 68 54 L 80 70");
        Kana("m", "ま (m)", "M 26 30 L 72 28 M 28 48 L 70 46 M 50 18 L 50 74 C 36 80, 26 70, 36 62 C 48 56, 72 68, 76 74");
        Kana("y", "や (y)", "M 24 46 C 72 24, 78 58, 52 62 M 56 20 L 48 34 M 34 26 L 48 80");
        Kana("r", "ら (r)", "M 40 18 L 62 26 M 34 36 L 32 58 C 72 44, 74 76, 38 80");
        Kana("w", "わ (w)", "M 36 18 L 36 80 M 22 36 L 48 32 L 22 58 C 74 30, 78 68, 48 78");
        Kana("ɴ", "ん (ɴ)", "M 48 20 L 24 76 M 38 56 C 52 44, 56 76, 76 68");
        Kana("aa", "あー", $"{g["a"].SvgPath} M 50 82 L 50 92");
        Kana("ii", "いー", $"{g["i"].SvgPath} M 50 82 L 50 92");
        Kana("uu", "うー", $"{g["u"].SvgPath} M 50 84 L 50 94");
        Kana("ee", "えー", $"{g["e"].SvgPath} M 50 82 L 50 92");
        Kana("oo", "おー", $"{g["o"].SvgPath} M 50 82 L 50 92");
        Kana("-", "ー", "M 50 20 L 50 80");

        return new WritingSystemConfig
        {
            Name = "Vertical Kana-Style Tategaki (日本語)",
            FlowDirection = FlowDirection.TTB_RTL,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 8,
            LineSpacing = 86,
            WrapLimit = 380,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "japanese-brush-sweep", Name = "Vertical Brush Sweep", TargetGlyphId = "*", ContextPosition = "final", AppendSvgPath = "M 44 82 Q 62 92 78 76", Enabled = true }
            }
        };
    }

    private static WritingSystemConfig CreateTurkishWritingSystem()
    {
        var g = CreateLatinPrintGlyphs();
        g["ı"] = MakeGlyph("ı", "ı (dotless)", "M 50 34 L 50 72", 50);
        g["ç"] = MakeGlyph("ç", "ç", "M 68 38 C 30 26, 28 74, 68 64 M 50 70 L 46 82 C 56 86, 56 92, 44 90", 72, 86);
        g["ş"] = MakeGlyph("ş", "ş", "M 64 38 C 36 26, 26 48, 50 52 C 74 56, 62 76, 30 66 M 48 72 L 44 84 C 54 88, 54 94, 42 92", 68, 86);
        g["ğ"] = MakeGlyph("ğ", "ğ", "M 66 36 C 28 28, 28 70, 66 62 M 66 34 L 66 80 C 66 94, 32 94, 28 80 M 34 18 Q 50 28 66 18", 72, 86);
        g["ö"] = MakeGlyph("ö", "ö", g["o"].SvgPath + " M 36 18 A 3 3 0 1 0 42 18 A 3 3 0 1 0 36 18 M 58 18 A 3 3 0 1 0 64 18 A 3 3 0 1 0 58 18");
        g["ü"] = MakeGlyph("ü", "ü", g["u"].SvgPath + " M 36 18 A 3 3 0 1 0 42 18 A 3 3 0 1 0 36 18 M 58 18 A 3 3 0 1 0 64 18 A 3 3 0 1 0 58 18");
        return new WritingSystemConfig
        {
            Name = "Harmonic Extended Latin (Türkçe)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g
        };
    }

    private static WritingSystemConfig CreateSwahiliWritingSystem()
    {
        var g = CreateLatinPrintGlyphs();
        g["ny"] = MakeGlyph("ny", "ny", "M 18 36 L 18 72 M 18 46 C 30 32, 46 34, 46 72 M 58 36 L 72 64 M 86 36 L 62 88", 84, 84);
        g["ng'"] = MakeGlyph("ng'", "ng'", "M 16 72 L 16 36 C 28 30, 42 36, 42 72 M 72 38 C 48 32, 48 68, 72 62 M 72 34 L 72 82 C 72 90, 48 90, 46 80 M 84 18 C 88 26, 84 34, 78 38", 86);
        g["dh"] = MakeGlyph("dh", "dh", "M 46 16 L 46 72 M 46 44 C 16 34, 16 74, 46 70 M 58 16 L 58 72 M 58 48 C 70 34, 86 36, 86 72", 84);
        g["mb"] = MakeGlyph("mb", "mb", "M 14 72 L 14 36 C 24 30, 34 36, 34 72 M 34 44 C 42 32, 52 36, 52 72 M 62 18 L 62 72 M 62 46 C 88 38, 88 72, 62 70", 86);
        g["nd"] = MakeGlyph("nd", "nd", "M 18 36 L 18 72 M 18 46 C 32 32, 46 34, 46 72 M 82 18 L 82 72 M 82 46 C 54 36, 54 72, 82 70", 84);
        return new WritingSystemConfig
        {
            Name = "Coastal Bantu Script (Kiswahili)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g
        };
    }

    private static WritingSystemConfig CreateRussianWritingSystem()
    {
        var g = CreateLatinPrintGlyphs();
        g["a"] = MakeGlyph("a", "А (a)", "M 24 72 L 50 22 L 76 72 M 34 54 L 66 54");
        g["b"] = MakeGlyph("b", "Б (b)", "M 28 24 L 72 24 M 28 24 L 28 72 L 66 72 C 74 52, 66 44, 28 46");
        g["v"] = MakeGlyph("v", "В (v)", "M 28 22 L 28 72 M 28 22 C 70 22, 70 46, 28 46 C 74 46, 74 72, 28 72");
        g["g"] = MakeGlyph("g", "Г (g)", "M 32 72 L 32 24 L 72 24");
        g["d"] = MakeGlyph("d", "Д (d)", "M 26 64 L 38 24 L 64 24 L 72 64 M 18 64 L 82 64 M 22 64 L 22 78 M 78 64 L 78 78");
        g["e"] = MakeGlyph("e", "Е (e)", "M 68 24 L 30 24 L 30 72 L 68 72 M 30 48 L 60 48");
        g["zh"] = MakeGlyph("zh", "Ж (zh)", "M 50 22 L 50 74 M 22 24 L 78 72 M 78 24 L 22 72", 78);
        g["z"] = MakeGlyph("z", "З (z)", "M 28 28 C 72 18, 72 46, 40 48 C 74 50, 74 78, 28 68");
        g["i"] = MakeGlyph("i", "И (i)", "M 28 24 L 28 72 L 72 24 L 72 72");
        g["y"] = MakeGlyph("y", "Ы/Й (y)", "M 22 24 L 22 72 L 50 72 C 60 54, 54 46, 22 48 M 74 24 L 74 72", 78);
        g["k"] = MakeGlyph("k", "К (k)", "M 30 22 L 30 72 M 70 24 L 30 48 L 70 72");
        g["l"] = MakeGlyph("l", "Л (l)", "M 22 72 C 30 68, 36 42, 42 24 L 72 24 L 72 72");
        g["m"] = MakeGlyph("m", "М (m)", "M 24 72 L 24 24 L 50 56 L 76 24 L 76 72", 78);
        g["n"] = MakeGlyph("n", "Н (n)", "M 28 24 L 28 72 M 72 24 L 72 72 M 28 48 L 72 48");
        g["o"] = MakeGlyph("o", "О (o)", "M 50 24 C 76 24, 76 72, 50 72 C 24 72, 24 24, 50 24");
        g["p"] = MakeGlyph("p", "П (p)", "M 28 72 L 28 24 L 72 24 L 72 72");
        g["r"] = MakeGlyph("r", "Р (r)", "M 30 24 L 30 74 M 30 24 C 72 24, 72 52, 30 52");
        g["s"] = MakeGlyph("s", "С (s)", "M 70 30 C 26 18, 26 78, 70 66");
        g["t"] = MakeGlyph("t", "Т (t)", "M 22 24 L 78 24 M 50 24 L 50 72");
        g["u"] = MakeGlyph("u", "У (u)", "M 26 24 L 50 54 M 72 24 L 40 78");
        g["f"] = MakeGlyph("f", "Ф (f)", "M 50 16 L 50 80 M 50 28 C 82 28, 82 64, 50 64 C 18 64, 18 28, 50 28", 78);
        g["kh"] = MakeGlyph("kh", "Х (kh)", "M 26 24 L 74 72 M 74 24 L 26 72");
        g["ts"] = MakeGlyph("ts", "Ц (ts)", "M 26 24 L 26 68 L 70 68 L 70 24 M 70 68 L 76 82", 76);
        g["ch"] = MakeGlyph("ch", "Ч (ch)", "M 28 24 L 28 48 C 28 58, 68 58, 68 44 M 68 24 L 68 72");
        g["sh"] = MakeGlyph("sh", "Ш (sh)", "M 22 24 L 22 72 L 78 72 L 78 24 M 50 24 L 50 72", 78);
        g["'"] = MakeGlyph("'", "Ь (pal)", "M 34 22 L 34 72 L 64 72 C 74 52, 64 46, 34 48", 64);

        return new WritingSystemConfig
        {
            Name = "Cyrillic-Geometric Script (Русский)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g
        };
    }

    private static WritingSystemConfig CreateIndonesianWritingSystem()
    {
        var g = CreateLatinPrintGlyphs();
        g["ny"] = MakeGlyph("ny", "ny", "M 18 36 L 18 72 M 18 46 C 30 32, 46 34, 46 72 M 58 36 L 72 64 M 86 36 L 62 88", 84, 84);
        g["sy"] = MakeGlyph("sy", "sy", "M 42 38 C 20 30, 18 48, 34 52 C 50 56, 42 74, 20 66 M 56 36 L 70 64 M 86 36 L 60 88", 84, 84);
        g["kh"] = MakeGlyph("kh", "kh", "M 22 18 L 22 72 M 48 34 L 22 52 L 48 72 M 60 18 L 60 72 M 60 48 C 72 34, 86 36, 86 72", 84);
        g["ə"] = MakeGlyph("ə", "ə", "M 68 48 L 30 48 C 28 70, 68 72, 68 48 C 68 28, 36 28, 32 36");
        return new WritingSystemConfig
        {
            Name = "Nusantara Latin Script (Bahasa Indonesia)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g
        };
    }

    private static WritingSystemConfig CreateSumerianWritingSystem()
    {
        static GlyphDefinition Wedge(string id, string label, string svgPath, double advanceWidth = 78) =>
            MakeGlyph(id, label, svgPath, advanceWidth, 82, new AnchorPoint(12, 50), new AnchorPoint(88, 50));

        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase)
        {
            ["lugal"] = Wedge("lugal", "LUGAL (king)", "M 14 26 L 24 32 L 14 38 L 14 26 M 22 32 L 76 32 M 14 54 L 24 60 L 14 66 L 14 54 M 22 60 L 76 60 M 36 16 L 42 28 L 48 16 L 36 16 M 42 24 L 42 82 M 58 16 L 64 28 L 70 16 L 58 16 M 64 24 L 64 82 M 72 40 L 86 50 L 72 60 L 76 50 L 72 40", 86),
            ["diŋir"] = Wedge("diŋir", "DINGIR/AN (god)", "M 50 14 L 50 86 M 14 50 L 86 50 M 24 24 L 76 76 M 76 24 L 24 76 M 45 14 L 50 24 L 55 14 L 45 14 M 14 45 L 24 50 L 14 55 L 14 45", 84),
            ["diĝir"] = Wedge("diĝir", "DINGIR/AN (god)", "M 50 14 L 50 86 M 14 50 L 86 50 M 24 24 L 76 76 M 76 24 L 24 76 M 45 14 L 50 24 L 55 14 L 45 14 M 14 45 L 24 50 L 14 55 L 14 45", 84),
            ["dingir"] = Wedge("dingir", "DINGIR/AN (god)", "M 50 14 L 50 86 M 14 50 L 86 50 M 24 24 L 76 76 M 76 24 L 24 76 M 45 14 L 50 24 L 55 14 L 45 14 M 14 45 L 24 50 L 14 55 L 14 45", 84),
            ["gal"] = Wedge("gal", "GAL (great)", "M 14 30 L 26 36 L 14 42 L 14 30 M 22 36 L 82 36 M 14 60 L 26 66 L 14 72 L 14 60 M 22 66 L 82 66 M 48 16 L 54 30 L 60 16 L 48 16 M 54 26 L 54 84", 82),
            ["kur"] = Wedge("kur", "KUR (land/mountain)", "M 18 28 L 42 42 L 18 56 L 26 42 L 18 28 M 44 22 L 68 36 L 44 50 L 52 36 L 44 22 M 44 52 L 68 66 L 44 80 L 52 66 L 44 52", 78),
            ["dub"] = Wedge("dub", "DUB (tablet)", "M 16 24 L 28 30 L 16 36 L 16 24 M 24 30 L 78 30 M 16 64 L 28 70 L 16 76 L 16 64 M 24 70 L 78 70 M 24 18 L 30 30 L 36 18 L 24 18 M 30 26 L 30 80 M 62 18 L 68 30 L 74 18 L 62 18 M 68 26 L 68 80 M 44 40 L 62 50 L 44 60 L 48 50 L 44 40", 82),
            ["geš"] = Wedge("geš", "GEŠ (60)", "M 42 14 L 50 32 L 58 14 L 42 14 M 50 26 L 50 86", 68),
            ["šar"] = Wedge("šar", "ŠAR (3600)", "M 50 16 L 78 50 L 50 84 L 22 50 L 50 16 M 38 42 L 62 50 L 38 58 L 44 50 L 38 42", 80),
            ["lu"] = Wedge("lu", "LU₂ (person)", "M 16 28 L 26 34 L 16 40 L 16 28 M 24 34 L 78 34 M 16 56 L 26 62 L 16 68 L 16 56 M 24 62 L 78 62 M 50 18 L 56 30 L 62 18 L 50 18 M 56 26 L 56 82", 80),
            ["ki"] = Wedge("ki", "KI (earth)", "M 22 30 L 44 44 L 22 58 L 30 44 L 22 30 M 18 68 L 28 74 L 18 80 L 18 68 M 26 74 L 78 74 M 58 20 L 64 34 L 70 20 L 58 20 M 64 30 L 64 82", 78),
            ["mu"] = Wedge("mu", "MU (name/year)", "M 16 44 L 28 50 L 16 56 L 16 44 M 24 50 L 82 50 M 46 22 L 52 34 L 58 22 L 46 22 M 52 30 L 52 78 M 64 26 L 78 36 L 64 46", 78),
            ["ba"] = Wedge("ba", "BA", "M 16 32 L 28 38 L 16 44 L 16 32 M 24 38 L 78 38 M 16 58 L 28 64 L 16 70 L 16 58 M 24 64 L 78 64 M 62 20 L 68 32 L 74 20 L 62 20 M 68 28 L 68 80", 78),
            ["na"] = Wedge("na", "NA", "M 16 44 L 28 50 L 16 56 L 16 44 M 24 50 L 76 50 M 32 20 L 38 32 L 44 20 L 32 20 M 38 28 L 38 78 M 62 28 L 78 40 L 62 52 L 66 40 L 62 28", 78),
            ["ni"] = Wedge("ni", "NI", "M 16 34 L 28 40 L 16 46 L 16 34 M 24 40 L 74 40 M 24 60 L 44 70 L 24 80 M 56 20 L 62 32 L 68 20 L 56 20 M 62 28 L 62 80", 76),
            ["ra"] = Wedge("ra", "RA", "M 16 28 L 26 34 L 16 40 L 16 28 M 24 34 L 78 34 M 16 58 L 26 64 L 16 70 L 16 58 M 24 64 L 78 64 M 34 18 L 40 30 L 46 18 L 34 18 M 40 26 L 40 80 M 58 18 L 64 30 L 70 18 L 58 18 M 64 26 L 64 80", 80),
            ["ta"] = Wedge("ta", "TA", "M 20 26 L 26 38 L 32 26 L 20 26 M 26 34 L 26 80 M 16 52 L 28 58 L 16 64 L 16 52 M 24 58 L 78 58 M 54 22 L 74 36 L 54 50 L 60 36 L 54 22", 78),
            ["da"] = Wedge("da", "DA", "M 16 30 L 26 36 L 16 42 L 16 30 M 24 36 L 62 36 M 16 60 L 26 66 L 16 72 L 16 60 M 24 66 L 62 66 M 62 18 L 68 32 L 74 18 L 62 18 M 68 28 L 68 82", 78),
            ["ka"] = Wedge("ka", "KA", "M 16 26 L 26 32 L 16 38 L 16 26 M 24 32 L 76 32 M 16 46 L 26 52 L 16 58 L 16 46 M 24 52 L 76 52 M 16 66 L 26 72 L 16 78 L 16 66 M 24 72 L 76 72 M 64 18 L 70 30 L 76 18 L 64 18 M 70 26 L 70 82", 80),
            ["ga"] = Wedge("ga", "GA", "M 16 34 L 26 40 L 16 46 L 16 34 M 24 40 L 76 40 M 28 20 L 34 32 L 40 20 L 28 20 M 34 28 L 34 78 M 56 20 L 62 32 L 68 20 L 56 20 M 62 28 L 62 78 M 40 62 L 62 72 L 40 82", 78),
            ["šè"] = Wedge("šè", "ŠE₃ (term)", "M 16 38 L 28 44 L 16 50 L 16 38 M 24 44 L 74 44 M 44 20 L 68 34 L 44 48 L 52 34 L 44 20 M 44 54 L 68 68 L 44 82 L 52 68 L 44 54", 78),
            ["še"] = Wedge("še", "ŠE", "M 16 38 L 28 44 L 16 50 L 16 38 M 24 44 L 74 44 M 44 20 L 68 34 L 44 48 L 52 34 L 44 20 M 44 54 L 68 68 L 44 82 L 52 68 L 44 54", 78),
            ["en"] = Wedge("en", "EN (lord)", "M 16 30 L 26 36 L 16 42 L 16 30 M 24 36 L 78 36 M 28 48 L 50 60 L 28 72 L 34 60 L 28 48 M 62 18 L 68 32 L 74 18 L 62 18 M 68 28 L 68 82", 80),
            ["ur"] = Wedge("ur", "UR (dog/hero)", "M 16 36 L 26 42 L 16 48 L 16 36 M 24 42 L 76 42 M 16 58 L 26 64 L 16 70 L 16 58 M 24 64 L 76 64 M 34 20 L 40 32 L 46 20 L 34 20 M 40 28 L 40 78 M 64 52 L 80 62 L 64 72", 78),
            ["sar"] = Wedge("sar", "SAR (write)", "M 20 26 L 40 38 L 20 50 L 26 38 L 20 26 M 20 54 L 40 66 L 20 78 L 26 66 L 20 54 M 50 18 L 56 30 L 62 18 L 50 18 M 56 26 L 56 82 M 66 44 L 82 52 L 66 60", 80),
            ["gin"] = Wedge("gin", "DU/GIN (go)", "M 16 44 L 28 50 L 16 56 L 16 44 M 24 50 L 64 50 M 54 20 L 60 34 L 66 20 L 54 20 M 60 30 L 60 82 M 66 42 L 82 52 L 66 62", 78),
            ["du"] = Wedge("du", "DU (go)", "M 16 44 L 28 50 L 16 56 L 16 44 M 24 50 L 64 50 M 54 20 L 60 34 L 66 20 L 54 20 M 60 30 L 60 82 M 66 42 L 82 52 L 66 62", 78),
            ["tur"] = Wedge("tur", "TUR (small)", "M 16 46 L 26 52 L 16 58 L 16 46 M 24 52 L 72 52 M 36 22 L 42 34 L 48 22 L 36 22 M 42 30 L 42 76 M 56 22 L 62 34 L 68 22 L 56 22 M 62 30 L 62 76", 74),
            ["a"] = Wedge("a", "A (water)", "M 30 18 L 36 32 L 42 18 L 30 18 M 36 28 L 36 82 M 58 18 L 64 32 L 70 18 L 58 18 M 64 28 L 64 82", 70),
            ["e"] = Wedge("e", "E (house)", "M 18 28 L 28 34 L 18 40 L 18 28 M 24 34 L 78 34 M 18 62 L 28 68 L 18 74 L 18 62 M 24 68 L 78 68 M 32 18 L 38 30 L 44 18 L 32 18 M 38 26 L 38 80 M 64 18 L 70 30 L 76 18 L 64 18 M 70 26 L 70 80", 78),
            ["i"] = Wedge("i", "I", "M 18 26 L 28 32 L 18 38 L 18 26 M 26 32 L 74 32 M 18 44 L 28 50 L 18 56 L 18 44 M 26 50 L 74 50 M 18 62 L 28 68 L 18 74 L 18 62 M 26 68 L 74 68", 72),
            ["u"] = Wedge("u", "U (10)", "M 28 28 L 68 50 L 28 72 L 42 50 L 28 28", 68),
            ["p"] = Wedge("p", "P-wedge", "M 20 34 L 30 40 L 20 46 L 20 34 M 28 40 L 74 40 M 44 22 L 50 34 L 56 22 L 44 22 M 50 30 L 50 78", 70),
            ["b"] = Wedge("b", "B-wedge", "M 20 34 L 30 40 L 20 46 L 20 34 M 28 40 L 74 40 M 20 58 L 30 64 L 20 70 L 20 58 M 28 64 L 74 64 M 54 20 L 60 32 L 66 20 L 54 20 M 60 28 L 60 80", 72),
            ["t"] = Wedge("t", "T-wedge", "M 22 46 L 32 52 L 22 58 L 22 46 M 30 52 L 74 52 M 44 20 L 50 32 L 56 20 L 44 20 M 50 28 L 50 80", 70),
            ["d"] = Wedge("d", "D-wedge", "M 20 44 L 30 50 L 20 56 L 20 44 M 28 50 L 70 50 M 54 20 L 60 32 L 66 20 L 54 20 M 60 28 L 60 82 M 24 24 L 40 36 L 24 44", 72),
            ["k"] = Wedge("k", "K-wedge", "M 20 30 L 30 36 L 20 42 L 20 30 M 28 36 L 72 36 M 20 60 L 30 66 L 20 72 L 20 60 M 28 66 L 72 66 M 60 20 L 66 32 L 72 20 L 60 20 M 66 28 L 66 80", 72),
            ["g"] = Wedge("g", "G-wedge", "M 24 22 L 30 34 L 36 22 L 24 22 M 30 30 L 30 78 M 56 22 L 62 34 L 68 22 L 56 22 M 62 30 L 62 78 M 20 46 L 30 52 L 20 58 L 20 46 M 28 52 L 74 52", 74),
            ["s"] = Wedge("s", "S-wedge", "M 22 26 L 44 40 L 22 54 L 30 40 L 22 26 M 50 26 L 72 40 L 50 54 L 58 40 L 50 26 M 22 66 L 76 66", 74),
            ["z"] = Wedge("z", "Z-wedge", "M 22 28 L 46 42 L 22 56 L 30 42 L 22 28 M 22 56 L 46 70 L 22 84 L 30 70 L 22 56 M 58 20 L 64 32 L 70 20 L 58 20 M 64 28 L 64 80", 74),
            ["š"] = Wedge("š", "Š (sh)", "M 20 26 L 44 38 L 20 50 L 28 38 L 20 26 M 20 54 L 44 66 L 20 78 L 28 66 L 20 54 M 50 40 L 74 52 L 50 64 L 58 52 L 50 40", 76),
            ["ʃ"] = Wedge("ʃ", "Š (sh)", "M 20 26 L 44 38 L 20 50 L 28 38 L 20 26 M 20 54 L 44 66 L 20 78 L 28 66 L 20 54 M 50 40 L 74 52 L 50 64 L 58 52 L 50 40", 76),
            ["ḫ"] = Wedge("ḫ", "Ḫ (kh)", "M 20 24 L 42 36 L 20 48 L 28 36 L 20 24 M 20 52 L 42 64 L 20 76 L 28 64 L 20 52 M 52 24 L 74 36 L 52 48 L 60 36 L 52 24 M 52 52 L 74 64 L 52 76 L 60 64 L 52 52", 78),
            ["h"] = Wedge("h", "Ḫ (h)", "M 20 24 L 42 36 L 20 48 L 28 36 L 20 24 M 20 52 L 42 64 L 20 76 L 28 64 L 20 52 M 52 24 L 74 36 L 52 48 L 60 36 L 52 24 M 52 52 L 74 64 L 52 76 L 60 64 L 52 52", 78),
            ["m"] = Wedge("m", "M-wedge", "M 22 22 L 28 34 L 34 22 L 22 22 M 28 30 L 28 80 M 28 46 L 76 46 M 48 34 L 68 46 L 48 58 L 54 46 L 48 34", 74),
            ["n"] = Wedge("n", "N-wedge", "M 18 44 L 28 50 L 18 56 L 18 44 M 26 50 L 74 50 M 52 20 L 58 32 L 64 20 L 52 20 M 58 28 L 58 80", 72),
            ["ĝ"] = Wedge("ĝ", "Ĝ (ng)", "M 24 20 L 30 32 L 36 20 L 24 20 M 30 28 L 30 78 M 44 20 L 50 32 L 56 20 L 44 20 M 50 28 L 50 78 M 62 36 L 80 48 L 62 60 L 68 48 L 62 36", 78),
            ["ŋ"] = Wedge("ŋ", "Ĝ (ng)", "M 24 20 L 30 32 L 36 20 L 24 20 M 30 28 L 30 78 M 44 20 L 50 32 L 56 20 L 44 20 M 50 28 L 50 78 M 62 36 L 80 48 L 62 60 L 68 48 L 62 36", 78),
            ["l"] = Wedge("l", "L-wedge", "M 32 18 L 38 30 L 44 18 L 32 18 M 38 26 L 38 80 M 18 60 L 28 66 L 18 72 L 18 60 M 26 66 L 74 66", 68),
            ["r"] = Wedge("r", "R-wedge", "M 18 32 L 28 38 L 18 44 L 18 32 M 26 38 L 76 38 M 32 54 L 54 66 L 32 78 L 40 66 L 32 54 M 58 20 L 64 32 L 70 20 L 58 20 M 64 28 L 64 80", 74),
            ["-"] = Wedge("-", "hyphen", "M 26 50 L 74 50", 44)
        };

        return new WritingSystemConfig
        {
            Name = "Clay-Tablet Cuneiform (Sumerian)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "sumerian-tablet-divider", Name = "Clay Tablet Word-End Stylus Tick", TargetGlyphId = "*", ContextPosition = "final", AppendSvgPath = "M 86 70 L 92 78", Enabled = false }
            }
        };
    }

    private static WritingSystemConfig CreateLatinMonumentalWritingSystem()
    {
        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        GlyphDefinition Cap(string id, string label, string svgPath, double advanceWidth = 74, double advanceHeight = 80) =>
            MakeGlyph(id, label, svgPath, advanceWidth, advanceHeight);

        g["a"] = Cap("a", "A", "M 22 74 L 50 20 L 78 74 M 33 54 L 67 54 M 16 74 L 28 74 M 72 74 L 84 74", 76);
        g["b"] = Cap("b", "B", "M 28 20 L 28 74 M 22 20 L 54 20 C 70 20, 70 46, 52 46 L 28 46 M 52 46 C 74 46, 74 74, 54 74 L 22 74", 72);
        g["c"] = Cap("c", "C", "M 72 28 C 62 18, 28 18, 26 47 C 26 76, 62 76, 72 66", 70);
        g["d"] = Cap("d", "D", "M 28 20 L 28 74 M 22 20 L 50 20 C 78 20, 78 74, 50 74 L 22 74", 74);
        g["e"] = Cap("e", "E", "M 30 20 L 30 74 M 24 20 L 70 20 M 30 46 L 62 46 M 24 74 L 72 74", 68);
        g["f"] = Cap("f", "F", "M 30 20 L 30 74 M 24 20 L 70 20 M 30 46 L 60 46 M 24 74 L 38 74", 64);
        g["g"] = Cap("g", "G", "M 72 28 C 62 18, 28 18, 26 47 C 26 76, 60 76, 72 68 L 72 48 L 54 48", 74);
        g["h"] = Cap("h", "H", "M 28 20 L 28 74 M 72 20 L 72 74 M 28 46 L 72 46 M 22 20 L 34 20 M 66 20 L 78 20 M 22 74 L 34 74 M 66 74 L 78 74", 76);
        g["i"] = Cap("i", "I", "M 50 20 L 50 74 M 40 20 L 60 20 M 40 74 L 60 74", 46);
        g["j"] = Cap("j", "I (consonantal)", "M 50 20 L 50 78 C 50 86, 36 86, 32 80 M 40 20 L 60 20", 48, 86);
        g["k"] = Cap("k", "K", "M 28 20 L 28 74 M 22 20 L 34 20 M 22 74 L 34 74 M 70 20 L 28 48 L 72 74", 72);
        g["l"] = Cap("l", "L", "M 30 20 L 30 74 M 24 20 L 36 20 M 24 74 L 72 74", 66);
        g["m"] = Cap("m", "M", "M 22 74 L 28 20 L 50 62 L 72 20 L 78 74 M 16 74 L 28 74 M 72 74 L 84 74", 82);
        g["n"] = Cap("n", "N", "M 28 74 L 28 20 L 72 74 L 72 20 M 22 74 L 34 74 M 66 20 L 78 20", 76);
        g["o"] = Cap("o", "O", "M 50 20 C 78 20, 78 74, 50 74 C 22 74, 22 20, 50 20", 76);
        g["p"] = Cap("p", "P", "M 28 20 L 28 74 M 22 20 L 56 20 C 74 20, 74 48, 56 48 L 28 48 M 22 74 L 36 74", 68);
        g["q"] = Cap("q", "Q", "M 50 20 C 76 20, 76 72, 50 72 C 24 72, 24 20, 50 20 M 54 64 C 66 76, 76 84, 88 82", 78, 86);
        g["r"] = Cap("r", "R", "M 28 20 L 28 74 M 22 20 L 54 20 C 72 20, 72 46, 54 46 L 28 46 M 48 46 L 74 74 M 22 74 L 36 74 M 68 74 L 80 74", 72);
        g["s"] = Cap("s", "S", "M 68 28 C 60 18, 32 18, 32 34 C 32 48, 70 46, 70 62 C 70 76, 36 76, 28 66", 68);
        g["t"] = Cap("t", "T", "M 20 20 L 80 20 M 20 20 L 20 26 M 80 20 L 80 26 M 50 20 L 50 74 M 40 74 L 60 74", 72);
        g["v"] = Cap("v", "V", "M 22 20 L 50 74 L 78 20 M 16 20 L 28 20 M 72 20 L 84 20", 74);
        g["u"] = Cap("u", "V / U", "M 22 20 L 50 74 L 78 20 M 16 20 L 28 20 M 72 20 L 84 20", 74);
        g["w"] = Cap("w", "VV", "M 16 20 L 34 74 L 50 32 L 66 74 L 84 20", 84);
        g["x"] = Cap("x", "X", "M 26 20 L 74 74 M 74 20 L 26 74 M 20 20 L 32 20 M 68 20 L 80 20 M 20 74 L 32 74 M 68 74 L 80 74", 72);
        g["y"] = Cap("y", "Y", "M 24 20 L 50 48 L 76 20 M 50 48 L 50 74 M 40 74 L 60 74", 72);
        g["z"] = Cap("z", "Z", "M 24 20 L 76 20 L 24 74 L 76 74", 70);
        g["-"] = Cap("-", "-", "M 30 48 L 70 48", 44);
        g["·"] = Cap("·", "· (interpunct)", "M 47 48 A 3 3 0 1 0 53 48 A 3 3 0 1 0 47 48", 36);
        g["ae"] = Cap("ae", "Æ", "M 16 74 L 34 20 L 52 74 M 24 52 L 46 52 M 48 20 L 78 20 M 48 46 L 70 46 M 48 74 L 78 74", 84);
        g["oe"] = Cap("oe", "Œ", "M 38 20 C 58 20, 58 74, 38 74 C 18 74, 18 20, 38 20 M 52 20 L 80 20 M 52 46 L 72 46 M 52 74 L 80 74", 84);
        g["qu"] = Cap("qu", "QV", "M 34 22 C 52 22, 52 70, 34 70 C 16 70, 16 22, 34 22 M 38 62 L 50 78 M 54 22 L 70 72 L 86 22", 86);
        g["gu"] = Cap("gu", "GV", "M 48 28 C 40 18, 20 18, 18 47 C 18 76, 40 76, 48 68 L 48 48 L 34 48 M 54 20 L 70 74 L 86 20", 86);
        g["au"] = Cap("au", "AV", "M 14 74 L 34 20 L 54 74 M 22 54 L 46 54 M 54 20 L 70 74 L 86 20", 86);

        g["ā"] = Cap("ā", "Ā", $"{g["a"].SvgPath} M 34 10 L 66 10", 76);
        g["ē"] = Cap("ē", "Ē", $"{g["e"].SvgPath} M 32 10 L 68 10", 68);
        g["ī"] = Cap("ī", "Ī", $"{g["i"].SvgPath} M 36 10 L 64 10", 46);
        g["ō"] = Cap("ō", "Ō", $"{g["o"].SvgPath} M 32 10 L 68 10", 76);
        g["ū"] = Cap("ū", "Ū", $"{g["u"].SvgPath} M 32 10 L 68 10", 74);

        return new WritingSystemConfig
        {
            Name = "Roman Imperial Monumental (Lingua Latina)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 5,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "roman-interpunct-dot", Name = "Word-Boundary Roman Interpunct Dot", TargetGlyphId = "*", ContextPosition = "final", AppendSvgPath = "M 83 48 A 2 2 0 1 0 87 48 A 2 2 0 1 0 83 48", Enabled = true }
            }
        };
    }

    private static WritingSystemConfig CreateOldEnglishWritingSystem()
    {
        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        GlyphDefinition Ins(string id, string label, string svgPath, double advanceWidth = 68, double advanceHeight = 84) =>
            MakeGlyph(id, label, svgPath, advanceWidth, advanceHeight);

        g["a"] = Ins("a", "a (uncial)", "M 32 38 C 48 28, 66 32, 66 52 L 66 72 M 66 48 C 28 46, 26 74, 66 68", 70);
        g["b"] = Ins("b", "b", "M 24 22 L 32 16 L 32 72 M 32 42 C 72 34, 72 74, 32 70");
        g["c"] = Ins("c", "c", "M 66 38 C 28 28, 28 74, 66 64", 66);
        g["d"] = Ins("d", "d (insular)", "M 64 48 C 26 38, 26 74, 64 68 M 64 52 C 62 32, 46 20, 32 22", 68);
        g["e"] = Ins("e", "e (uncial)", "M 28 50 L 66 48 C 68 28, 30 28, 28 50 C 28 74, 60 74, 66 62", 66);
        g["f"] = Ins("f", "f (insular)", "M 34 32 L 34 86 M 34 34 L 70 34 M 34 52 L 60 52", 66, 86);
        g["g"] = Ins("g", "ᵹ (insular g)", "M 28 34 L 72 34 M 50 34 L 36 52 C 70 50, 74 84, 32 86", 70, 86);
        g["h"] = Ins("h", "h", "M 24 22 L 32 16 L 32 72 M 32 46 C 48 30, 68 34, 66 72", 70);
        g["i"] = Ins("i", "i", "M 50 34 L 50 72 M 44 72 L 56 72", 44);
        g["j"] = Ins("j", "j", "M 52 34 L 52 80 C 52 92, 30 92, 26 80", 50, 88);
        g["k"] = Ins("k", "k", "M 24 22 L 32 16 L 32 72 M 66 34 L 32 54 L 68 72", 68);
        g["l"] = Ins("l", "l", "M 36 22 L 44 16 L 44 68 C 44 74, 58 74, 64 68", 54);
        g["m"] = Ins("m", "m (uncial)", "M 20 72 L 20 36 C 34 28, 48 34, 48 72 M 48 44 C 58 28, 76 34, 76 72", 78);
        g["n"] = Ins("n", "n", "M 28 34 L 28 72 M 28 46 C 44 30, 68 34, 68 72", 70);
        g["o"] = Ins("o", "o", "M 50 34 C 74 34, 74 72, 50 72 C 26 72, 26 34, 50 34", 70);
        g["p"] = Ins("p", "p", "M 32 34 L 32 88 M 32 42 C 72 30, 72 70, 32 66", 68, 88);
        g["q"] = Ins("q", "q", "M 66 38 C 28 30, 28 70, 66 64 M 66 34 L 66 88", 68, 88);
        g["r"] = Ins("r", "r (insular)", "M 32 34 L 32 84 M 32 44 C 46 32, 66 34, 66 56 L 72 60", 68, 86);
        g["s"] = Ins("s", "ſ (insular s)", "M 42 82 L 42 26 C 42 14, 66 14, 70 26", 56, 86);
        g["t"] = Ins("t", "t (uncial)", "M 28 36 L 68 36 M 46 36 C 38 58, 42 74, 68 68", 66);
        g["u"] = Ins("u", "u", "M 28 34 L 28 62 C 28 76, 66 76, 66 62 L 66 34", 70);
        g["v"] = Ins("v", "v", "M 26 34 L 50 72 L 74 34", 68);
        g["w"] = Ins("w", "w", "M 20 34 L 34 72 L 50 42 L 66 72 L 80 34", 78);
        g["x"] = Ins("x", "x", "M 28 34 L 70 72 M 70 34 L 28 72", 68);
        g["y"] = Ins("y", "y (dotted)", "M 28 34 L 50 64 M 72 34 L 38 88 M 48 20 A 3 3 0 1 0 54 20 A 3 3 0 1 0 48 20", 68, 88);
        g["z"] = Ins("z", "z", "M 28 34 L 70 34 L 28 72 L 70 72", 68);
        g["-"] = Ins("-", "-", "M 30 52 L 70 52", 44);
        g["æ"] = Ins("æ", "æ (Ash)", "M 24 40 C 40 30, 52 34, 52 52 L 52 72 M 52 50 C 24 48, 24 74, 52 70 M 52 52 L 82 52 C 84 32, 52 30, 52 52 C 52 72, 76 72, 82 64", 84);
        g["þ"] = Ins("þ", "þ (Thorn)", "M 26 22 L 32 16 L 32 88 M 32 36 C 72 30, 72 64, 32 62", 68, 88);
        g["ð"] = Ins("ð", "ð (Eth)", "M 64 48 C 26 38, 26 74, 64 68 M 64 52 C 62 30, 44 18, 30 22 M 40 24 L 66 16", 68);
        g["ƿ"] = Ins("ƿ", "ƿ (Wynn)", "M 26 22 L 32 16 L 32 86 M 32 28 C 72 22, 72 56, 32 54", 68, 86);
        g["ċ"] = Ins("ċ", "ċ [tʃ]", "M 66 38 C 28 28, 28 74, 66 64 M 46 20 A 3 3 0 1 0 52 20 A 3 3 0 1 0 46 20", 66);
        g["ġ"] = Ins("ġ", "ġ [j]", "M 28 34 L 72 34 M 50 34 L 36 52 C 70 50, 74 84, 32 86 M 47 18 A 3 3 0 1 0 53 18 A 3 3 0 1 0 47 18", 70, 86);
        g["sc"] = Ins("sc", "sc [ʃ]", "M 32 82 L 32 26 C 32 16, 48 16, 52 26 M 82 38 C 54 30, 54 72, 82 64", 82, 86);
        g["cg"] = Ins("cg", "cg [dʒ]", "M 42 38 C 18 30, 18 72, 42 64 M 50 34 L 84 34 M 66 34 L 54 52 C 82 50, 84 82, 52 84", 84, 86);
        g["th"] = Ins("th", "þ", "M 26 22 L 32 16 L 32 88 M 32 36 C 72 30, 72 64, 32 62", 68, 88);
        g["dh"] = Ins("dh", "ð", "M 64 48 C 26 38, 26 74, 64 68 M 64 52 C 62 30, 44 18, 30 22 M 40 24 L 66 16", 68);
        g["hw"] = Ins("hw", "hw", "M 18 20 L 18 72 M 18 46 C 30 34, 42 38, 42 72 M 52 20 L 52 84 M 52 28 C 82 24, 82 56, 52 54", 84, 86);

        g["ā"] = Ins("ā", "ā", $"{g["a"].SvgPath} M 34 20 L 66 20", 70);
        g["ǣ"] = Ins("ǣ", "ǣ", $"{g["æ"].SvgPath} M 32 18 L 72 18", 84);
        g["ē"] = Ins("ē", "ē", $"{g["e"].SvgPath} M 32 20 L 64 20", 66);
        g["ī"] = Ins("ī", "ī", $"{g["i"].SvgPath} M 36 22 L 64 22", 44);
        g["ō"] = Ins("ō", "ō", $"{g["o"].SvgPath} M 34 22 L 66 22", 70);
        g["ū"] = Ins("ū", "ū", $"{g["u"].SvgPath} M 32 22 L 66 22", 70);
        g["ȳ"] = Ins("ȳ", "ȳ", "M 28 34 L 50 64 M 72 34 L 38 88 M 34 20 L 66 20", 68, 88);
        g["ea"] = Ins("ea", "ea", "M 18 50 L 46 48 C 48 30, 18 30, 18 50 C 18 72, 42 72, 46 62 M 54 38 C 68 30, 84 34, 84 52 L 84 72 M 84 50 C 52 48, 52 74, 84 68", 84);
        g["ēa"] = Ins("ēa", "ēa", $"{g["ea"].SvgPath} M 18 20 L 46 20", 84);
        g["eo"] = Ins("eo", "eo", "M 18 50 L 46 48 C 48 30, 18 30, 18 50 C 18 72, 42 72, 46 62 M 68 34 C 88 34, 88 72, 68 72 C 48 72, 48 34, 68 34", 84);
        g["ēo"] = Ins("ēo", "ēo", $"{g["eo"].SvgPath} M 18 20 L 46 20", 84);

        return new WritingSystemConfig
        {
            Name = "Insular & Anglo-Saxon Script (Englisc)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "insular-serif-wedge", Name = "Insular Initial Wedge Finial", TargetGlyphId = "*", ContextPosition = "initial", AppendSvgPath = "M 20 22 L 30 16 L 30 28", Enabled = true }
            }
        };
    }

    private static WritingSystemConfig CreateAncientGreekWritingSystem()
    {
        GlyphDefinition Gr(string id, string label, string svgPath, double advanceWidth = 72, double advanceHeight = 86) =>
            MakeGlyph(id, label, svgPath, advanceWidth, advanceHeight);

        var alpha = Gr("α", "α (Alpha)", "M 68 34 C 36 24, 24 44, 28 58 C 32 72, 54 72, 66 52 M 72 34 C 66 50, 66 68, 76 70", 74);
        var beta = Gr("β", "β (Beta)", "M 32 86 L 32 22 C 62 18, 62 44, 34 46 C 68 46, 68 72, 34 72", 68);
        var gamma = Gr("γ", "γ (Gamma)", "M 26 34 C 36 32, 46 46, 50 72 M 72 34 L 50 72 L 50 88", 70);
        var delta = Gr("δ", "δ (Delta)", "M 54 20 C 38 18, 36 32, 52 44 C 72 56, 68 74, 48 74 C 28 74, 26 52, 52 44", 72);
        var epsilon = Gr("ε", "ε (Epsilon)", "M 66 34 C 34 26, 30 48, 52 50 C 30 50, 30 74, 66 66", 66);
        var zeta = Gr("ζ", "ζ (Zeta)", "M 32 22 C 52 18, 66 28, 42 46 C 28 58, 36 72, 56 72 C 64 72, 62 86, 46 88", 68);
        var eta = Gr("η", "η (Eta)", "M 28 34 L 28 72 M 28 46 C 44 30, 68 32, 68 72 L 68 88", 72);
        var theta = Gr("θ", "θ (Theta)", "M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 28 48 L 72 48", 72);
        var iota = Gr("ι", "ι (Iota)", "M 48 34 L 48 68 C 48 74, 56 74, 62 70", 46);
        var kappa = Gr("κ", "κ (Kappa)", "M 30 34 L 30 72 M 66 34 L 32 52 L 68 72", 68);
        var lambda = Gr("λ", "λ (Lambda)", "M 32 20 C 42 20, 48 36, 72 72 M 48 42 L 26 72", 70);
        var mu = Gr("μ", "μ (Mu)", "M 24 88 L 24 34 M 24 58 C 30 74, 52 74, 56 34 L 56 70 C 60 74, 70 74, 76 68", 74);
        var nu = Gr("ν", "ν (Nu)", "M 28 34 L 48 72 C 64 58, 70 44, 68 34", 68);
        var xi = Gr("ξ", "ξ (Xi)", "M 34 20 L 66 20 M 32 46 C 44 32, 64 42, 40 54 C 28 60, 34 74, 58 74 C 66 74, 62 88, 44 88", 68);
        var omicron = Gr("ο", "ο (Omicron)", "M 50 34 C 74 34, 74 72, 50 72 C 26 72, 26 34, 50 34", 72);
        var pi = Gr("π", "π (Pi)", "M 22 34 L 78 34 M 36 34 L 36 72 M 64 34 L 64 68 C 64 74, 72 74, 76 70", 76);
        var rho = Gr("ρ", "ρ (Rho)", "M 32 88 L 32 48 C 32 30, 70 30, 70 50 C 70 72, 32 72, 32 52", 70);
        var sigma = Gr("σ", "σ (Sigma)", "M 74 34 L 46 34 C 24 34, 24 72, 48 72 C 70 72, 70 36, 46 34", 72);
        var sigmaFinal = Gr("ς", "ς (Final Sigma)", "M 68 36 C 40 26, 26 50, 44 68 C 60 78, 66 86, 48 88", 66);
        var tau = Gr("τ", "τ (Tau)", "M 24 34 L 76 34 M 50 34 L 50 68 C 50 74, 60 74, 66 70", 70);
        var upsilon = Gr("υ", "υ (Upsilon)", "M 26 34 C 28 72, 68 72, 70 34", 70);
        var phi = Gr("φ", "φ (Phi)", "M 50 22 L 50 88 M 50 32 C 78 32, 78 72, 50 72 C 22 72, 22 32, 50 32", 76);
        var chi = Gr("χ", "χ (Chi)", "M 28 32 L 72 82 M 72 32 L 28 82", 72);
        var psi = Gr("ψ", "ψ (Psi)", "M 50 18 L 50 88 M 24 34 C 24 70, 76 70, 76 34", 76);
        var omega = Gr("ω", "ω (Omega)", "M 22 36 C 22 74, 48 74, 50 52 C 52 74, 78 74, 78 36", 78);
        var rough = Gr("῾", "῾ (Rough Breathing)", "M 58 18 C 42 18, 42 32, 56 32", 34);

        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        g["α"] = alpha; g["β"] = beta; g["γ"] = gamma; g["δ"] = delta; g["ε"] = epsilon; g["ζ"] = zeta; g["η"] = eta; g["θ"] = theta;
        g["ι"] = iota; g["κ"] = kappa; g["λ"] = lambda; g["μ"] = mu; g["ν"] = nu; g["ξ"] = xi; g["ο"] = omicron; g["π"] = pi;
        g["ρ"] = rho; g["σ"] = sigma; g["ς"] = sigmaFinal; g["τ"] = tau; g["υ"] = upsilon; g["φ"] = phi; g["χ"] = chi; g["ψ"] = psi; g["ω"] = omega;
        g["῾"] = rough;
        g["-"] = Gr("-", "-", "M 30 52 L 70 52", 44);
        foreach (var k in new[] { "ά", "ὰ", "ᾶ", "ἀ", "ἁ", "ἄ", "ἅ", "ᾳ" }) g[k] = alpha;
        foreach (var k in new[] { "έ", "ὲ", "ἐ", "ἑ", "ἔ", "ἕ" }) g[k] = epsilon;
        foreach (var k in new[] { "ή", "ὴ", "ῆ", "ῇ", "ἠ", "ἡ", "ἤ", "ἥ" }) g[k] = eta;
        foreach (var k in new[] { "ί", "ὶ", "ῖ", "ἰ", "ἱ", "ἴ", "ἵ", "ϊ", "ΐ" }) g[k] = iota;
        foreach (var k in new[] { "ό", "ὸ", "ὀ", "ὁ", "ὄ", "ὅ" }) g[k] = omicron;
        foreach (var k in new[] { "ύ", "ὺ", "ῦ", "ὐ", "ὑ", "ὔ", "ὕ", "ϋ" }) g[k] = upsilon;
        foreach (var k in new[] { "ώ", "ὼ", "ῶ", "ὠ", "ὡ", "ὤ", "ὥ", "ῳ", "ῷ" }) g[k] = omega;
        g["ῥ"] = rho;

        g["a"] = alpha; g["b"] = beta; g["g"] = gamma; g["d"] = delta; g["e"] = epsilon; g["z"] = zeta;
        g["ē"] = eta; g["ee"] = eta; g["eta"] = eta;
        g["th"] = theta; g["i"] = iota; g["k"] = kappa; g["c"] = kappa; g["l"] = lambda; g["m"] = mu; g["n"] = nu;
        g["x"] = xi; g["ks"] = xi; g["o"] = omicron; g["p"] = pi; g["r"] = rho; g["s"] = sigma; g["t"] = tau;
        g["u"] = upsilon; g["y"] = upsilon; g["ph"] = phi; g["f"] = phi;
        g["ch"] = chi; g["kh"] = chi; g["ps"] = psi;
        g["w"] = omega; g["ō"] = omega; g["oo"] = omega;
        g["h"] = rough;

        g["αι"] = Gr("αι", "αι", "M 52 34 C 24 24, 16 44, 20 58 C 24 72, 42 72, 50 52 M 54 34 C 50 50, 50 68, 58 70 M 74 34 L 74 68 C 74 74, 82 74, 86 70", 86);
        g["ει"] = Gr("ει", "ει", "M 52 34 C 22 26, 20 48, 40 50 C 20 50, 20 74, 52 66 M 72 34 L 72 68 C 72 74, 80 74, 86 70", 86);
        g["οι"] = Gr("οι", "οι", "M 38 34 C 56 34, 56 72, 38 72 C 20 72, 20 34, 38 34 M 72 34 L 72 68 C 72 74, 80 74, 86 70", 86);
        g["αυ"] = Gr("αυ", "αυ", "M 50 34 C 24 24, 16 44, 20 58 C 24 72, 40 72, 48 52 M 50 34 C 46 50, 46 68, 54 70 M 58 34 C 60 72, 84 72, 86 34", 88);
        g["ευ"] = Gr("ευ", "ευ", "M 50 34 C 22 26, 20 48, 38 50 C 20 50, 20 74, 50 66 M 58 34 C 60 72, 84 72, 86 34", 86);
        g["ου"] = Gr("ου", "ου", "M 34 34 C 52 34, 52 72, 34 72 C 16 72, 16 34, 34 34 M 58 34 C 60 72, 84 72, 86 34", 86);

        return new WritingSystemConfig
        {
            Name = "Classical Greek Script (Ἑλληνική)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
        };
    }

    private static WritingSystemConfig CreateProtoIndoEuropeanWritingSystem()
    {
        var g = CreateLatinPrintGlyphs();
        g["h"] = MakeGlyph("h", "h (laryngeal)", "M 30 18 L 30 72 M 30 48 C 42 32, 68 32, 68 72");
        g["kw"] = MakeGlyph("kw", "kʷ", "M 28 18 L 28 72 M 54 34 L 28 54 L 54 72 M 62 38 L 70 60 L 78 44 L 86 60 L 92 38", 94);
        g["gw"] = MakeGlyph("gw", "gʷ", "M 54 36 C 24 28, 24 70, 54 62 M 54 34 L 54 80 M 62 38 L 70 60 L 78 44 L 86 60 L 92 38", 94, 84);
        g["bh"] = MakeGlyph("bh", "bʰ", "M 30 16 L 30 72 M 30 44 C 66 34, 66 74, 30 70 M 68 32 L 68 56 M 68 42 C 76 36, 84 36, 84 56", 88);
        g["dh"] = MakeGlyph("dh", "dʰ", "M 56 16 L 56 72 M 56 44 C 22 34, 22 74, 56 70 M 68 32 L 68 56 M 68 42 C 76 36, 84 36, 84 56", 88);
        g["gh"] = MakeGlyph("gh", "gʰ", "M 54 36 C 24 28, 24 70, 54 62 M 54 34 L 54 80 M 68 32 L 68 56 M 68 42 C 76 36, 84 36, 84 56", 88, 84);

        return new WritingSystemConfig
        {
            Name = "Comparative Indo-European Script (*PIE)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
        };
    }

    private static WritingSystemConfig CreateKoreanWritingSystem()
    {
        GlyphDefinition Hg(string id, string label, string svgPath, double advanceWidth = 78) =>
            MakeGlyph(id, label, svgPath, advanceWidth, 82, new AnchorPoint(14, 50), new AnchorPoint(86, 50));

        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        void AddSyl(string[] keys, string label, string svgPath)
        {
            foreach (var k in keys) g[k] = Hg(k, label, svgPath);
        }

        AddSyl(["한", "han"], "한 (han)", "M 26 20 L 42 20 M 22 28 L 48 28 M 35 34 C 46 34, 46 50, 35 50 C 24 50, 24 34, 35 34 M 64 16 L 64 54 M 64 34 L 78 34 M 32 62 L 32 82 L 72 82");
        AddSyl(["글", "geul"], "글 (geul)", "M 24 22 L 72 22 L 72 44 M 20 52 L 78 52 M 30 60 L 70 60 L 70 70 L 30 70 L 30 82 L 72 82");
        AddSyl(["사", "sa"], "사 (sa)", "M 42 20 L 22 72 M 36 44 L 54 70 M 68 18 L 68 78 M 68 46 L 82 46");
        AddSyl(["람", "ram"], "람 (ram)", "M 22 20 L 46 20 L 46 36 L 22 36 L 22 52 L 48 52 M 68 16 L 68 54 M 68 34 L 82 34 M 28 62 L 72 62 L 72 82 L 28 82 L 28 62");
        AddSyl(["물", "mul"], "물 (mul)", "M 26 18 L 74 18 L 74 42 L 26 42 L 26 18 M 20 50 L 80 50 M 36 50 L 36 62 M 64 50 L 64 62 M 30 64 L 70 64 L 70 73 L 30 73 L 30 84 L 72 84");
        AddSyl(["불", "bul"], "불 (bul)", "M 30 16 L 30 42 L 70 42 L 70 16 M 30 28 L 70 28 M 20 50 L 80 50 M 50 50 L 50 62 M 30 64 L 70 64 L 70 73 L 30 73 L 30 84 L 72 84");
        AddSyl(["집", "jip", "jib"], "집 (jip)", "M 22 24 L 50 24 L 22 52 M 36 38 L 54 52 M 68 16 L 68 56 M 30 62 L 30 82 L 70 82 L 70 62 M 30 72 L 70 72");
        AddSyl(["보", "bo"], "보 (bo)", "M 28 18 L 28 48 L 72 48 L 72 18 M 28 32 L 72 32 M 50 52 L 50 72 M 20 72 L 80 72");
        AddSyl(["다", "da"], "다 (da)", "M 48 24 L 24 24 L 24 68 L 50 68 M 68 18 L 68 78 M 68 46 L 82 46");
        AddSyl(["개", "gae"], "개 (gae)", "M 22 24 L 46 24 L 42 66 M 60 18 L 60 76 M 60 46 L 72 46 M 76 18 L 76 76");
        AddSyl(["고", "go"], "고 (go)", "M 26 22 L 72 22 L 66 56 M 50 56 L 50 74 M 20 74 L 80 74");
        AddSyl(["이", "i"], "이 (i)", "M 36 32 C 50 32, 50 62, 36 62 C 22 62, 22 32, 36 32 M 68 18 L 68 78");
        AddSyl(["가", "ga"], "가 (ga)", "M 22 26 L 50 26 L 42 68 M 68 18 L 68 78 M 68 46 L 82 46");
        AddSyl(["나", "na"], "나 (na)", "M 26 24 L 26 68 L 52 64 M 68 18 L 68 78 M 68 46 L 82 46");
        AddSyl(["너", "neo"], "너 (neo)", "M 26 24 L 26 68 L 52 64 M 56 46 L 70 46 M 70 18 L 70 78");
        AddSyl(["큰", "keun"], "큰 (keun)", "M 24 22 L 72 22 L 66 48 M 24 36 L 68 36 M 20 56 L 80 56 M 32 64 L 32 82 L 72 82");
        AddSyl(["는", "neun"], "는 (neun)", "M 26 22 L 26 44 L 72 44 M 20 54 L 80 54 M 32 64 L 32 82 L 72 82");
        AddSyl(["을", "eul"], "을 (eul)", "M 50 18 C 64 18, 64 42, 50 42 C 36 42, 36 18, 50 18 M 20 50 L 80 50 M 30 58 L 70 58 L 70 69 L 30 69 L 30 82 L 72 82");
        AddSyl(["를", "reul"], "를 (reul)", "M 28 20 L 72 20 L 72 30 L 28 30 L 28 42 L 74 42 M 20 50 L 80 50 M 30 58 L 70 58 L 70 69 L 30 69 L 30 82 L 72 82");
        AddSyl(["하", "ha"], "하 (ha)", "M 36 18 L 36 24 M 22 28 L 50 28 M 36 36 C 48 36, 48 62, 36 62 C 24 62, 24 36, 36 36 M 68 18 L 68 78 M 68 46 L 82 46");
        AddSyl(["라", "ra"], "라 (ra)", "M 24 24 L 48 24 L 48 44 L 24 44 L 24 66 L 50 66 M 68 18 L 68 78 M 68 46 L 82 46");
        AddSyl(["마", "ma"], "마 (ma)", "M 24 26 L 48 26 L 48 66 L 24 66 L 24 26 M 68 18 L 68 78 M 68 46 L 82 46");
        AddSyl(["바", "ba"], "바 (ba)", "M 24 24 L 24 66 L 48 66 L 48 24 M 24 44 L 48 44 M 68 18 L 68 78 M 68 46 L 82 46");
        AddSyl(["자", "ja"], "자 (ja)", "M 22 26 L 50 26 L 22 66 M 36 46 L 54 66 M 68 18 L 68 78 M 68 46 L 82 46");
        AddSyl(["서", "seo"], "서 (seo)", "M 36 22 L 20 68 M 30 44 L 48 68 M 54 46 L 70 46 M 70 18 L 70 78");
        AddSyl(["먹", "meok"], "먹 (meok)", "M 22 24 L 46 24 L 46 54 L 22 54 L 22 24 M 52 38 L 68 38 M 68 18 L 68 58 M 32 64 L 70 64 L 70 84");
        AddSyl(["시", "si", "shi"], "시 (si)", "M 40 22 L 22 68 M 34 44 L 52 68 M 68 18 L 68 78");
        AddSyl(["양", "yang"], "양 (yang)", "M 36 22 C 50 22, 50 52, 36 52 C 22 52, 22 22, 36 22 M 54 30 L 68 30 M 54 44 L 68 44 M 68 16 L 68 56 M 50 62 C 66 62, 66 84, 50 84 C 34 84, 34 62, 50 62");
        AddSyl(["은", "eun"], "은 (eun)", "M 50 18 C 64 18, 64 42, 50 42 C 36 42, 36 18, 50 18 M 20 52 L 80 52 M 32 62 L 32 82 L 72 82");
        AddSyl(["에", "e"], "에 (e)", "M 34 32 C 48 32, 48 62, 34 62 C 20 62, 20 32, 34 32 M 50 46 L 62 46 M 62 18 L 62 78 M 76 18 L 76 78");
        AddSyl(["와", "wa"], "와 (wa)", "M 36 24 C 50 24, 50 48, 36 48 C 22 48, 22 24, 36 24 M 36 48 L 36 66 M 20 66 L 54 66 M 70 18 L 70 78 M 70 46 L 84 46");
        AddSyl(["사랑", "sarang"], "사랑", "M 24 22 L 14 50 M 20 36 L 30 50 M 36 18 L 36 52 M 36 34 L 44 34 M 52 22 L 66 22 L 66 36 L 52 36 L 52 50 L 68 50 M 78 18 L 78 52 M 78 34 L 88 34 M 66 62 C 78 62, 78 82, 66 82 C 54 82, 54 62, 66 62");

        (string Id, string Label, string Path)[] jamo =
        [
            ("g", "ㄱ (g)", "M 26 24 L 74 24 L 68 74"),
            ("k", "ㅋ (k)", "M 26 24 L 74 24 L 68 74 M 26 48 L 70 48"),
            ("kk", "ㄲ (kk)", "M 20 26 L 46 26 L 42 72 M 54 26 L 80 26 L 76 72"),
            ("n", "ㄴ (n)", "M 28 22 L 28 72 L 76 72"),
            ("d", "ㄷ (d)", "M 72 24 L 28 24 L 28 72 L 74 72"),
            ("t", "ㅌ (t)", "M 72 24 L 28 24 L 28 72 L 74 72 M 28 48 L 66 48"),
            ("tt", "ㄸ (tt)", "M 46 24 L 22 24 L 22 72 L 46 72 M 78 24 L 54 24 L 54 72 L 78 72"),
            ("r", "ㄹ (r/l)", "M 26 22 L 74 22 L 74 44 L 26 44 L 26 74 L 76 74"),
            ("l", "ㄹ (l)", "M 26 22 L 74 22 L 74 44 L 26 44 L 26 74 L 76 74"),
            ("m", "ㅁ (m)", "M 26 24 L 74 24 L 74 72 L 26 72 L 26 24"),
            ("b", "ㅂ (b)", "M 28 20 L 28 74 L 72 74 L 72 20 M 28 48 L 72 48"),
            ("p", "ㅍ (p)", "M 22 24 L 78 24 M 36 24 L 36 72 M 64 24 L 64 72 M 22 72 L 78 72"),
            ("pp", "ㅃ (pp)", "M 20 24 L 20 72 L 44 72 L 44 24 M 20 48 L 44 48 M 56 24 L 56 72 L 80 72 L 80 24 M 56 48 L 80 48"),
            ("s", "ㅅ (s)", "M 50 20 L 24 74 M 44 44 L 76 74"),
            ("ss", "ㅆ (ss)", "M 34 22 L 16 72 M 30 46 L 46 72 M 66 22 L 48 72 M 62 46 L 82 72"),
            ("ng", "ㅇ (ng)", "M 50 24 C 78 24, 78 74, 50 74 C 22 74, 22 24, 50 24"),
            ("j", "ㅈ (j)", "M 24 26 L 76 26 M 50 26 L 24 74 M 46 46 L 76 74"),
            ("ch", "ㅊ (ch)", "M 44 14 L 56 20 M 24 28 L 76 28 M 50 28 L 24 74 M 46 48 L 76 74"),
            ("jj", "ㅉ (jj)", "M 18 26 L 46 26 L 18 72 M 32 48 L 48 72 M 54 26 L 82 26 L 54 72 M 68 48 L 84 72"),
            ("h", "ㅎ (h)", "M 44 14 L 56 18 M 24 28 L 76 28 M 50 38 C 72 38, 72 74, 50 74 C 28 74, 28 38, 50 38"),
            ("a", "ㅏ (a)", "M 42 18 L 42 80 M 42 48 L 68 48"),
            ("ya", "ㅑ (ya)", "M 42 18 L 42 80 M 42 38 L 68 38 M 42 58 L 68 58"),
            ("eo", "ㅓ (eo)", "M 32 48 L 58 48 M 58 18 L 58 80"),
            ("yeo", "ㅕ (yeo)", "M 32 38 L 58 38 M 32 58 L 58 58 M 58 18 L 58 80"),
            ("o", "ㅗ (o)", "M 50 34 L 50 64 M 20 64 L 80 64"),
            ("yo", "ㅛ (yo)", "M 38 34 L 38 64 M 62 34 L 62 64 M 20 64 L 80 64"),
            ("u", "ㅜ (u)", "M 20 38 L 80 38 M 50 38 L 50 68"),
            ("yu", "ㅠ (yu)", "M 20 38 L 80 38 M 38 38 L 38 68 M 62 38 L 62 68"),
            ("eu", "ㅡ (eu)", "M 18 50 L 82 50"),
            ("ae", "ㅐ (ae)", "M 38 18 L 38 80 M 38 48 L 54 48 M 62 18 L 62 80"),
            ("y", "ㅣ/y", "M 42 18 L 42 80 M 42 38 L 66 38 M 42 58 L 66 58"),
            ("w", "ㅗ/w", "M 50 34 L 50 64 M 20 64 L 80 64"),
            ("-", "-", "M 28 50 L 72 50")
        ];
        foreach (var (id, lbl, path) in jamo)
        {
            if (!g.ContainsKey(id)) g[id] = Hg(id, lbl, path, id == "-" ? 44 : 74);
        }

        return new WritingSystemConfig
        {
            Name = "Hangul Featural Syllable Blocks (한글)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.70,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "hangul-syllable-border", Name = "Syllable Block Final Tick", TargetGlyphId = "*", ContextPosition = "final", AppendSvgPath = "M 78 78 L 86 78", Enabled = false }
            }
        };
    }

    private static WritingSystemConfig CreateWelshWritingSystem()
    {
        GlyphDefinition Cw(string id, string label, string svgPath, double advanceWidth = 70, double advanceHeight = 84) =>
            MakeGlyph(id, label, svgPath, advanceWidth, advanceHeight);

        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        g["a"] = Cw("a", "a", "M 28 72 L 48 24 L 68 72 M 34 52 L 62 52");
        g["b"] = Cw("b", "b", "M 30 18 L 30 72 M 30 28 L 64 42 L 30 50 L 66 64 L 30 72");
        g["c"] = Cw("c", "c [k]", "M 64 32 L 34 32 L 26 52 L 34 70 L 64 70");
        g["d"] = Cw("d", "d", "M 62 18 L 62 72 M 62 42 C 26 32, 26 72, 62 68");
        g["e"] = Cw("e", "e", "M 64 32 L 30 32 L 30 70 L 64 70 M 30 50 L 58 50");
        g["f"] = Cw("f", "f [v]", "M 42 20 L 42 78 M 42 22 L 70 30 M 30 48 L 62 48");
        g["g"] = Cw("g", "g", "M 28 32 L 68 32 M 48 32 L 34 52 C 68 50, 70 84, 32 84", 70, 86);
        g["h"] = Cw("h", "h", "M 30 18 L 30 72 M 30 46 L 64 34 L 64 72");
        g["i"] = Cw("i", "i", "M 50 26 L 50 72 M 42 26 L 58 26 M 42 72 L 58 72", 48);
        g["j"] = Cw("j", "j", "M 52 28 L 52 80 L 34 86", 52, 88);
        g["k"] = Cw("k", "k", "M 30 18 L 30 72 M 66 28 L 30 50 L 68 72");
        g["l"] = Cw("l", "l", "M 38 18 L 38 72 M 38 38 L 64 26");
        g["m"] = Cw("m", "m", "M 22 72 L 22 26 L 50 52 L 78 26 L 78 72", 80);
        g["n"] = Cw("n", "n", "M 30 72 L 30 28 L 70 72 L 70 28");
        g["o"] = Cw("o", "o", "M 50 28 L 72 50 L 50 72 L 28 50 L 50 28");
        g["p"] = Cw("p", "p", "M 30 28 L 30 84 M 30 28 L 68 42 L 30 58", 70, 86);
        g["q"] = Cw("q", "q", "M 50 28 L 70 48 L 50 68 L 30 48 L 50 28 M 52 60 L 72 82");
        g["r"] = Cw("r", "r", "M 32 22 L 32 72 M 32 34 L 66 24 M 32 48 L 68 72");
        g["s"] = Cw("s", "s", "M 64 28 L 32 42 L 66 56 L 32 72");
        g["t"] = Cw("t", "t", "M 24 28 L 76 28 M 50 28 L 50 72");
        g["u"] = Cw("u", "u [ɨ]", "M 28 28 L 28 62 L 50 72 L 72 62 L 72 28");
        g["v"] = Cw("v", "v", "M 26 28 L 50 72 L 74 28");
        g["w"] = Cw("w", "w", "M 20 28 L 36 72 L 50 42 L 64 72 L 80 28", 80);
        g["x"] = Cw("x", "x", "M 28 28 L 72 72 M 72 28 L 28 72");
        g["y"] = Cw("y", "y [ə/ɨ]", "M 28 28 L 50 54 L 72 28 M 50 54 L 50 84", 70, 86);
        g["z"] = Cw("z", "z", "M 28 28 L 72 28 L 28 72 L 72 72");
        g["-"] = Cw("-", "-", "M 30 50 L 70 50", 44);
        g["ll"] = Cw("ll", "ll [ɬ]", "M 34 16 L 34 74 M 62 16 L 62 74 M 22 46 L 76 34 M 22 58 L 76 46", 78);
        g["dd"] = Cw("dd", "dd [ð]", "M 66 18 L 66 72 M 66 44 C 24 34, 24 72, 66 68 M 48 24 L 78 16", 74);
        g["ch"] = Cw("ch", "ch [x]", "M 26 24 L 74 72 M 74 24 L 26 72 M 50 16 L 50 82", 76, 84);
        g["th"] = Cw("th", "th [θ]", "M 30 18 L 30 74 M 18 36 L 44 36 M 56 18 L 56 74 M 56 44 L 82 32 L 82 74", 82);
        g["ph"] = Cw("ph", "ph [f]", "M 24 28 L 24 84 M 24 28 L 50 42 L 24 56 M 60 18 L 60 72 M 60 44 L 82 34 L 82 72", 82, 86);
        g["ff"] = Cw("ff", "ff [f]", "M 32 18 L 32 76 M 32 22 L 56 28 M 62 18 L 62 76 M 62 22 L 86 28 M 22 48 L 80 48", 80);
        g["ng"] = Cw("ng", "ng [ŋ]", "M 20 72 L 20 30 L 46 72 L 46 30 M 54 32 L 84 32 M 68 32 L 56 52 C 84 50, 84 84, 54 84", 84, 86);
        g["rh"] = Cw("rh", "rh [r̥]", "M 28 22 L 28 74 M 28 34 L 56 24 M 28 48 L 56 72 M 68 18 L 68 74 M 68 44 L 86 36 L 86 74", 84);
        g["ts"] = Cw("ts", "ts [tʃ]", "M 18 28 L 52 28 M 34 28 L 34 72 M 82 30 L 56 44 L 82 58 L 56 72", 82);
        g["si"] = Cw("si", "si [ʃ]", "M 54 28 L 24 42 L 56 56 L 24 72 M 74 28 L 74 72", 78);

        const string circum = "M 34 18 L 50 8 L 66 18";
        g["â"] = Cw("â", "â", $"{g["a"].SvgPath} {circum}");
        g["ê"] = Cw("ê", "ê", $"{g["e"].SvgPath} {circum}");
        g["î"] = Cw("î", "î", $"{g["i"].SvgPath} {circum}", 48);
        g["ô"] = Cw("ô", "ô", $"{g["o"].SvgPath} {circum}");
        g["û"] = Cw("û", "û", $"{g["u"].SvgPath} {circum}");
        g["ŵ"] = Cw("ŵ", "ŵ", $"{g["w"].SvgPath} {circum}", 80);
        g["ŷ"] = Cw("ŷ", "ŷ", $"{g["y"].SvgPath} {circum}", 70, 86);
        g["á"] = g["â"]; g["é"] = g["ê"]; g["í"] = g["î"]; g["ó"] = g["ô"]; g["ú"] = g["û"]; g["ẅ"] = g["ŵ"]; g["ÿ"] = g["ŷ"];

        return new WritingSystemConfig
        {
            Name = "Coelbren & Insular Celtic (Cymraeg)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "coelbren-bardic-notch", Name = "Coelbren Bardic Notch Tick", TargetGlyphId = "*", ContextPosition = "initial", AppendSvgPath = "M 14 26 L 24 18 L 24 34", Enabled = true }
            }
        };
    }

    private static WritingSystemConfig CreateAramaicWritingSystem()
    {
        GlyphDefinition Abj(string id, string label, string svgPath, double advanceWidth = 68, string? initialPath = null, string? medialPath = null) =>
            MakeGlyph(id, label, svgPath, advanceWidth, 82, new AnchorPoint(14, 58), new AnchorPoint(86, 58), initialPath, medialPath);

        var alaph = Abj("'", "ܐ/א (Alaph)", "M 66 20 L 34 74 M 34 26 L 64 58 L 28 58 L 86 58", initialPath: "M 66 20 L 34 74 M 34 26 L 56 58 L 14 58");
        var beth = Abj("b", "ܒ/ב (Beth)", "M 28 24 L 68 24 L 68 58 L 20 58 L 86 58", medialPath: "M 14 58 L 68 58 L 68 26 L 34 26 L 86 58");
        var gamal = Abj("g", "ܓ/ג (Gamal)", "M 68 22 L 42 58 L 22 78 M 42 58 L 86 58");
        var dalath = Abj("d", "ܕ/ד (Dalath)", "M 26 26 L 66 26 L 66 74 M 44 76 A 3 3 0 1 0 50 76 A 3 3 0 1 0 44 76");
        var he = Abj("h", "ܗ/ה (He)", "M 28 24 L 72 24 L 72 68 M 34 38 L 34 68 M 14 58 L 86 58");
        var waw = Abj("w", "ܘ/ו (Waw)", "M 50 28 C 66 28, 66 56, 50 56 C 34 56, 34 28, 50 28 M 62 46 L 86 58");
        var zayn = Abj("z", "ܙ/ז (Zayn)", "M 40 22 L 58 22 L 48 22 L 48 74");
        var heth = Abj("hh", "ܚ/ח (Heth)", "M 28 68 L 28 26 L 70 26 L 70 58 L 86 58 M 14 58 L 28 58");
        var teth = Abj("tt", "ܛ/ט (Teth)", "M 28 22 L 28 64 C 28 74, 72 74, 72 34 L 46 34 C 38 44, 46 56, 60 56 M 14 58 L 86 58");
        var yodh = Abj("y", "ܝ/י (Yodh)", "M 56 32 C 40 32, 38 56, 58 58 L 86 58 M 14 58 L 58 58");
        var kaph = Abj("k", "ܟ/כ (Kaph)", "M 24 26 L 68 26 L 68 58 L 20 58 L 86 58 M 14 58 L 24 58");
        var lamadh = Abj("l", "ܠ/ל (Lamadh)", "M 40 16 L 56 58 L 86 58 M 14 58 L 56 58");
        var mim = Abj("m", "ܡ/מ (Mim)", "M 28 30 C 28 20, 72 20, 72 58 L 24 58 L 24 78 M 14 58 L 86 58");
        var nun = Abj("n", "ܢ/נ (Nun)", "M 62 32 L 62 58 L 24 78 M 14 58 L 62 58 L 86 58");
        var semkath = Abj("s", "ܣ/ס (Semkath)", "M 36 26 C 64 26, 64 56, 36 56 C 18 56, 18 26, 36 26 M 62 26 C 78 26, 78 58, 62 58 L 86 58 M 14 58 L 36 58");
        var ayin = Abj("aa", "ܥ/ע (Ayin)", "M 30 24 L 54 58 L 74 24 M 54 58 L 36 78 M 14 58 L 86 58");
        var pe = Abj("p", "ܦ/פ (Pe)", "M 24 58 L 24 34 C 24 20, 74 20, 74 58 L 86 58 M 14 58 L 24 58");
        var sadhe = Abj("ss", "ܨ/צ (Sadhe)", "M 30 24 L 56 58 L 74 24 M 56 58 L 56 78 L 26 78");
        var qoph = Abj("q", "ܩ/ק (Qoph)", "M 28 24 L 72 24 L 72 58 M 38 38 L 38 82 M 14 58 L 86 58");
        var resh = Abj("r", "ܪ/ר (Resh)", "M 26 26 L 66 26 L 66 74 M 44 14 A 3 3 0 1 0 50 14 A 3 3 0 1 0 44 14");
        var shin = Abj("sh", "ܫ/ש (Shin)", "M 24 28 L 24 58 L 76 58 L 76 28 M 50 28 L 50 58 M 14 58 L 86 58");
        var taw = Abj("t", "ܬ/ת (Taw)", "M 30 72 L 30 24 L 70 24 L 70 72 M 20 72 L 36 72 M 14 58 L 86 58");

        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        g["'"] = alaph; g["ʔ"] = alaph; g["a"] = alaph; g["ā"] = alaph;
        g["b"] = beth; g["v"] = beth; g["g"] = gamal; g["gh"] = gamal; g["d"] = dalath; g["dh"] = dalath;
        g["h"] = he; g["w"] = waw; g["u"] = waw; g["ū"] = waw; g["o"] = waw; g["ō"] = waw;
        g["z"] = zayn; g["hh"] = heth; g["ħ"] = heth; g["tt"] = teth; g["tˤ"] = teth;
        g["y"] = yodh; g["i"] = yodh; g["ī"] = yodh; g["e"] = yodh; g["ē"] = yodh;
        g["k"] = kaph; g["kh"] = kaph; g["l"] = lamadh; g["m"] = mim; g["n"] = nun;
        g["s"] = semkath; g["aa"] = ayin; g["ʕ"] = ayin; g["p"] = pe; g["f"] = pe;
        g["ss"] = sadhe; g["sˤ"] = sadhe; g["q"] = qoph; g["r"] = resh; g["sh"] = shin; g["ʃ"] = shin;
        g["t"] = taw; g["th"] = taw;
        g["-"] = Abj("-", "-", "M 14 58 L 86 58", 46);
        foreach (var k in new[] { "א", "ܐ" }) g[k] = alaph;
        foreach (var k in new[] { "ב", "ܒ" }) g[k] = beth;
        foreach (var k in new[] { "ג", "ܓ" }) g[k] = gamal;
        foreach (var k in new[] { "ד", "ܕ" }) g[k] = dalath;
        foreach (var k in new[] { "ה", "ܗ" }) g[k] = he;
        foreach (var k in new[] { "ו", "ܘ" }) g[k] = waw;
        foreach (var k in new[] { "ז", "ܙ" }) g[k] = zayn;
        foreach (var k in new[] { "ח", "ܚ" }) g[k] = heth;
        foreach (var k in new[] { "ט", "ܛ" }) g[k] = teth;
        foreach (var k in new[] { "י", "ܝ" }) g[k] = yodh;
        foreach (var k in new[] { "כ", "ך", "ܟ" }) g[k] = kaph;
        foreach (var k in new[] { "ל", "ܠ" }) g[k] = lamadh;
        foreach (var k in new[] { "מ", "ם", "ܡ" }) g[k] = mim;
        foreach (var k in new[] { "נ", "ן", "ܢ" }) g[k] = nun;
        foreach (var k in new[] { "ס", "ܣ" }) g[k] = semkath;
        foreach (var k in new[] { "ע", "ܥ" }) g[k] = ayin;
        foreach (var k in new[] { "פ", "ף", "ܦ" }) g[k] = pe;
        foreach (var k in new[] { "צ", "ץ", "ܨ" }) g[k] = sadhe;
        foreach (var k in new[] { "ק", "ܩ" }) g[k] = qoph;
        foreach (var k in new[] { "ר", "ܪ" }) g[k] = resh;
        foreach (var k in new[] { "ש", "ܫ" }) g[k] = shin;
        foreach (var k in new[] { "ת", "ܬ" }) g[k] = taw;

        return new WritingSystemConfig
        {
            Name = "Estrangelo Aramaic Abjad (ܐܪܡܝܐ)",
            FlowDirection = FlowDirection.RTL,
            CursiveBonding = true,
            ContextualVariants = true,
            GlyphScale = 0.70,
            LetterSpacing = 2,
            LineSpacing = 88,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "aramaic-siyame", Name = "Estrangelo Final Flourish", TargetGlyphId = "*", ContextPosition = "final", AppendSvgPath = "M 22 58 Q 10 72 28 80", Enabled = true }
            }
        };
    }

    private static WritingSystemConfig CreateCherokeeWritingSystem()
    {
        GlyphDefinition Ch(string id, string label, string svgPath, double advanceWidth = 76) =>
            MakeGlyph(id, label, svgPath, advanceWidth, 84, new AnchorPoint(14, 50), new AnchorPoint(86, 50));

        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        void AddSyl(string[] keys, string label, string svgPath, double adv = 76)
        {
            var def = Ch(keys[0], label, svgPath, adv);
            foreach (var k in keys)
            {
                g[k] = def;
                g[k.ToLowerInvariant()] = def;
            }
        }

        AddSyl(["a", "Ꭰ"], "Ꭰ (a)", "M 28 22 L 28 74 M 28 22 C 74 22, 74 74, 28 74 M 18 22 L 36 22 M 18 74 L 36 74");
        AddSyl(["e", "Ꭱ"], "Ꭱ (e)", "M 28 22 L 28 74 M 28 22 L 62 22 C 74 22, 74 48, 52 48 L 28 48 L 68 74");
        AddSyl(["i", "Ꭲ"], "Ꭲ (i)", "M 24 22 L 76 22 M 50 22 L 50 74 M 38 74 L 62 74");
        AddSyl(["o", "Ꭳ"], "Ꭳ (o)", "M 54 20 C 32 20, 32 46, 54 46 C 72 46, 72 74, 48 74 C 30 74, 28 58, 34 52");
        AddSyl(["u", "Ꭴ"], "Ꭴ (u)", "M 52 20 C 76 20, 76 74, 50 74 C 24 74, 24 20, 52 20 M 44 48 L 80 48");
        AddSyl(["v", "Ꭵ"], "Ꭵ (v)", "M 50 24 L 50 74 M 26 24 C 34 44, 66 44, 74 24");

        AddSyl(["ga", "Ꭶ"], "Ꭶ (ga)", "M 66 28 C 40 16, 26 36, 48 48 C 72 58, 60 76, 30 70 M 22 48 L 76 48");
        AddSyl(["ka", "Ꭷ"], "Ꭷ (ka)", "M 26 24 L 26 74 M 68 24 L 26 48 L 68 74 M 60 22 L 76 22");
        AddSyl(["ge", "Ꭸ"], "Ꭸ (ge)", "M 24 44 C 24 22, 72 22, 72 46 L 40 46 M 32 46 L 32 74 M 50 46 L 68 74");
        AddSyl(["gi", "Ꭹ"], "Ꭹ (gi)", "M 28 24 L 50 56 L 72 24 M 50 56 L 50 78 M 24 52 C 36 38, 64 38, 76 52");
        AddSyl(["go", "Ꭺ"], "Ꭺ (go)", "M 28 74 L 50 22 L 72 74 M 36 54 L 64 54 M 66 22 C 78 36, 78 60, 66 72");
        AddSyl(["gu", "Ꭻ"], "Ꭻ (gu)", "M 28 22 L 62 22 L 32 74 L 68 74 M 24 48 L 56 48");
        AddSyl(["gv", "Ꭼ"], "Ꭼ (gv)", "M 64 24 L 30 24 L 30 72 L 66 72 M 30 48 L 62 48 M 74 34 L 74 64");

        AddSyl(["ha", "Ꭽ"], "Ꭽ (ha)", "M 28 74 L 28 24 M 48 24 L 48 74 M 28 48 L 68 48 M 58 24 C 76 24, 76 74, 58 74");
        AddSyl(["he", "Ꭾ"], "Ꭾ (he)", "M 26 24 L 74 24 M 50 24 L 28 72 L 74 72");
        AddSyl(["hi", "Ꭿ"], "Ꭿ (hi)", "M 28 74 L 28 22 M 66 22 L 66 74 M 28 48 L 66 48 M 36 22 C 44 36, 56 36, 64 22");
        AddSyl(["ho", "Ꮀ"], "Ꮀ (ho)", "M 28 74 L 28 22 M 28 48 L 66 48 M 66 22 C 80 34, 80 62, 66 74");
        AddSyl(["hu", "Ꮁ"], "Ꮁ (hu)", "M 30 22 L 30 74 M 68 22 L 68 74 M 30 48 L 68 48 M 20 22 L 40 22");
        AddSyl(["hv", "Ꮂ"], "Ꮂ (hv)", "M 28 74 L 50 22 L 72 74 M 20 50 L 80 50");

        AddSyl(["la", "Ꮃ"], "Ꮃ (la)", "M 20 24 L 36 74 L 50 38 L 64 74 L 80 24", 82);
        AddSyl(["le", "Ꮄ"], "Ꮄ (le)", "M 30 22 L 30 74 M 20 74 L 72 74 M 52 22 L 52 54");
        AddSyl(["li", "Ꮅ"], "Ꮅ (li)", "M 32 22 L 32 74 M 24 22 L 58 22 C 74 22, 74 50, 56 50 L 32 50");
        AddSyl(["lo", "Ꮆ"], "Ꮆ (lo)", "M 68 30 C 32 18, 28 74, 68 68 M 48 50 L 74 50 L 74 74");
        AddSyl(["lu", "Ꮇ"], "Ꮇ (lu)", "M 26 74 L 26 24 L 50 56 L 74 24 L 74 74 M 20 74 L 34 74");
        AddSyl(["lv", "Ꮈ"], "Ꮈ (lv)", "M 32 22 L 32 74 M 32 48 L 68 48 M 68 22 L 68 62");

        AddSyl(["ma", "Ꮉ"], "Ꮉ (ma)", "M 26 74 L 26 24 L 50 52 L 74 24 L 74 74 M 44 14 L 56 20");
        AddSyl(["me", "Ꮊ"], "Ꮊ (me)", "M 54 22 C 74 22, 74 74, 50 74 C 26 74, 26 42, 48 42");
        AddSyl(["mi", "Ꮋ"], "Ꮋ (mi)", "M 28 22 L 28 74 M 70 22 L 70 74 M 28 48 L 70 48 M 42 74 L 56 74");
        AddSyl(["mo", "Ꮌ"], "Ꮌ (mo)", "M 26 74 L 40 24 L 54 60 L 74 24 M 24 52 L 64 52");
        AddSyl(["mu", "Ꮍ"], "Ꮍ (mu)", "M 26 24 L 50 58 L 74 24 M 50 58 L 50 82");

        AddSyl(["na", "hna", "nah", "Ꮎ", "Ꮏ", "Ꮐ"], "Ꮎ (na)", "M 26 74 L 26 24 M 72 24 L 72 74 M 26 48 L 72 48 M 36 74 L 62 74");
        AddSyl(["ne", "Ꮑ"], "Ꮑ (ne)", "M 28 74 L 28 22 L 72 74 L 72 22 M 22 48 L 46 48");
        AddSyl(["ni", "Ꮒ"], "Ꮒ (ni)", "M 28 22 L 28 74 M 28 44 C 46 30, 68 34, 68 74");
        AddSyl(["no", "Ꮓ"], "Ꮓ (no)", "M 26 24 L 74 24 L 26 74 L 74 74");
        AddSyl(["nu", "Ꮔ"], "Ꮔ (nu)", "M 30 22 L 30 74 M 58 22 L 58 74 M 18 48 L 78 48");
        AddSyl(["nv", "Ꮕ"], "Ꮕ (nv)", "M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 50 22 L 50 74");

        AddSyl(["qua", "kwa", "Ꮖ"], "Ꮖ (qua)", "M 22 24 L 78 24 M 50 24 L 50 74 M 26 48 C 26 72, 74 72, 74 48");
        AddSyl(["que", "kwe", "Ꮗ"], "Ꮗ (que)", "M 24 24 L 72 24 M 36 24 L 36 74 M 36 52 C 74 38, 74 74, 36 74");
        AddSyl(["qui", "kwi", "Ꮘ"], "Ꮘ (qui)", "M 32 24 C 58 18, 64 46, 36 50 C 66 52, 68 78, 34 72 M 50 16 L 50 82");
        AddSyl(["quo", "kwo", "Ꮙ"], "Ꮙ (quo)", "M 28 22 L 50 74 L 72 22 M 36 42 L 64 42");
        AddSyl(["quu", "kwu", "Ꮚ"], "Ꮚ (quu)", "M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 22 48 L 78 48");
        AddSyl(["quv", "kwv", "Ꮛ"], "Ꮛ (quv)", "M 64 26 C 32 18, 28 48, 52 50 C 28 50, 28 78, 66 68 M 20 50 L 76 50");

        AddSyl(["sa", "Ꮜ"], "Ꮜ (sa)", "M 32 22 L 68 22 L 68 48 L 32 48 L 32 74 L 72 74");
        AddSyl(["s", "Ꮝ"], "Ꮝ (s)", "M 50 22 C 70 22, 70 46, 50 48 C 30 50, 30 74, 50 74 C 70 74, 70 50, 50 48 C 30 46, 30 22, 50 22");
        AddSyl(["se", "Ꮞ"], "Ꮞ (se)", "M 42 22 L 42 74 M 42 22 C 74 22, 74 52, 42 52 M 26 44 L 42 44");
        AddSyl(["si", "Ꮟ"], "Ꮟ (si)", "M 28 74 L 28 24 L 68 24 M 28 48 L 62 48 M 62 48 L 62 74");
        AddSyl(["so", "Ꮠ"], "Ꮠ (so)", "M 66 26 C 32 16, 26 74, 66 66 M 66 24 L 66 74");
        AddSyl(["su", "Ꮡ"], "Ꮡ (su)", "M 28 22 L 28 62 C 28 76, 70 76, 70 62 L 70 22 M 20 48 L 80 48");
        AddSyl(["sv", "Ꮢ"], "Ꮢ (sv)", "M 28 22 L 28 74 M 28 22 L 58 22 C 74 22, 74 48, 56 48 L 28 48 L 70 74");

        AddSyl(["da", "ta", "Ꮣ", "Ꮤ"], "Ꮣ (da)", "M 32 74 L 32 24 M 22 24 L 72 24 C 72 52, 58 74, 32 74");
        AddSyl(["de", "te", "Ꮥ", "Ꮦ"], "Ꮥ (de)", "M 66 28 C 34 16, 28 46, 52 50 C 76 54, 64 78, 28 68 M 20 48 L 76 48");
        AddSyl(["di", "ti", "Ꮧ", "Ꮨ"], "Ꮧ (di)", "M 26 22 L 26 74 M 46 22 L 46 74 M 20 22 L 76 22");
        AddSyl(["do", "to", "Ꮩ"], "Ꮩ (do)", "M 26 22 L 50 74 L 74 22 M 20 22 L 80 22");
        AddSyl(["du", "tu", "Ꮪ"], "Ꮪ (du)", "M 50 20 L 26 52 L 50 74 L 74 52 L 50 20");
        AddSyl(["dv", "tv", "Ꮫ"], "Ꮫ (dv)", "M 64 26 C 34 18, 28 48, 52 50 C 74 52, 68 78, 32 70 M 50 18 L 50 82");

        AddSyl(["dla", "tla", "Ꮬ", "Ꮭ"], "Ꮭ (tla)", "M 26 24 C 26 52, 54 52, 54 24 L 54 74 L 76 74");
        AddSyl(["dle", "tle", "Ꮮ"], "Ꮮ (tle)", "M 32 22 L 32 74 L 70 74 M 24 46 L 56 46");
        AddSyl(["dli", "tli", "Ꮯ"], "Ꮯ (tli)", "M 66 32 C 28 22, 28 74, 66 64 M 44 20 L 44 78");
        AddSyl(["dlo", "tlo", "Ꮰ"], "Ꮰ (tlo)", "M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 28 64 L 72 34");
        AddSyl(["dlu", "tlu", "Ꮱ"], "Ꮱ (tlu)", "M 28 24 L 28 74 M 72 24 L 72 74 M 28 48 L 72 48 L 50 22 L 28 48");
        AddSyl(["dlv", "tlv", "Ꮲ"], "Ꮲ (tlv)", "M 30 74 L 30 22 L 62 22 C 76 22, 76 50, 56 50 L 30 50");

        AddSyl(["tsa", "Ꮳ"], "Ꮳ (tsa)", "M 22 24 L 78 24 M 50 24 L 50 74 M 32 50 C 32 74, 68 74, 68 50");
        AddSyl(["tse", "Ꮴ"], "Ꮴ (tse)", "M 26 24 L 26 74 M 56 24 L 56 74 M 26 48 L 76 48 M 56 74 L 78 74");
        AddSyl(["tsi", "Ꮵ"], "Ꮵ (tsi)", "M 30 24 L 70 24 M 50 24 L 50 64 C 50 76, 28 76, 26 62 M 72 36 L 72 74");
        AddSyl(["tso", "Ꮶ"], "Ꮶ (tso)", "M 26 24 L 74 24 L 74 74 L 26 74 L 26 24 M 26 48 L 74 48");
        AddSyl(["tsu", "Ꮷ"], "Ꮷ (tsu)", "M 26 24 L 26 64 C 26 76, 74 76, 74 64 L 74 24 M 26 46 L 74 46");
        AddSyl(["tsv", "Ꮸ"], "Ꮸ (tsv)", "M 24 24 L 44 74 M 64 24 L 44 74 M 74 24 L 74 74");

        AddSyl(["wa", "Ꮹ"], "Ꮹ (wa)", "M 24 74 L 42 22 L 58 74 M 30 54 L 52 54 M 62 22 L 78 74");
        AddSyl(["we", "Ꮺ"], "Ꮺ (we)", "M 22 26 L 36 74 L 50 40 L 64 74 L 78 26 M 20 50 L 80 50", 82);
        AddSyl(["wi", "Ꮻ"], "Ꮻ (wi)", "M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 26 26 C 36 44, 64 44, 74 26");
        AddSyl(["wo", "Ꮼ"], "Ꮼ (wo)", "M 66 28 C 28 18, 26 74, 68 68 M 20 50 L 58 50");
        AddSyl(["wu", "Ꮽ"], "Ꮽ (wu)", "M 28 24 L 28 62 C 28 76, 70 76, 70 62 L 70 24 M 50 24 L 50 74");
        AddSyl(["wv", "Ꮾ"], "Ꮾ (wv)", "M 28 24 L 50 74 L 72 24 M 50 24 L 50 74");

        AddSyl(["ya", "Ꮿ"], "Ꮿ (ya)", "M 50 22 L 50 74 M 26 24 C 36 46, 64 46, 74 24 M 26 72 C 36 52, 64 52, 74 72");
        AddSyl(["ye", "Ᏸ"], "Ᏸ (ye)", "M 30 22 L 66 22 C 76 22, 76 46, 54 46 C 78 46, 78 74, 54 74 L 30 74 M 30 22 L 30 74");
        AddSyl(["yi", "Ᏹ"], "Ᏹ (yi)", "M 34 22 L 34 74 M 34 48 L 68 22 M 46 40 L 72 74");
        AddSyl(["yo", "Ᏺ"], "Ᏺ (yo)", "M 50 20 L 28 74 M 50 20 L 72 74 M 22 48 L 78 48");
        AddSyl(["yu", "Ᏻ"], "Ᏻ (yu)", "M 28 32 C 50 18, 72 32, 72 52 C 72 74, 28 74, 28 52 M 28 32 L 28 74");
        AddSyl(["yv", "Ᏼ"], "Ᏼ (yv)", "M 28 22 L 28 74 M 28 22 L 58 22 C 74 22, 74 46, 56 46 L 28 46 C 76 46, 76 74, 54 74 L 28 74");

        g["g"] = g["ga"]; g["k"] = g["ka"]; g["d"] = g["da"]; g["t"] = g["ta"];
        g["h"] = g["ha"]; g["l"] = g["la"]; g["m"] = g["ma"]; g["n"] = g["na"];
        g["w"] = g["wa"]; g["y"] = g["ya"]; g["q"] = g["qua"]; g["qu"] = g["qua"];
        g["tl"] = g["tla"]; g["ts"] = g["tsa"];
        g["'"] = Ch("'", "' (glottal)", "M 48 18 C 54 26, 52 36, 44 40", 36);
        g["-"] = Ch("-", "-", "M 28 50 L 72 50", 44);

        return new WritingSystemConfig
        {
            Name = "Cherokee Syllabary (ᏣᎳᎩ)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
        };
    }

    private static WritingSystemConfig CreateMongolianWritingSystem()
    {
        GlyphDefinition Vm(string id, string label, string svgPath, string? initialPath = null, string? medialPath = null, string? finalPath = null, double advanceHeight = 78) =>
            MakeGlyph(id, label, svgPath, 74, advanceHeight, new AnchorPoint(50, 10), new AnchorPoint(50, 90), initialPath, medialPath, finalPath);

        var aDef = Vm("a", "ᠠ (a)", "M 50 10 L 50 90 M 50 42 L 74 48 L 50 56",
            initialPath: "M 32 16 C 44 12, 66 20, 50 32 L 50 90 M 50 50 L 74 56 L 50 64",
            finalPath: "M 50 10 L 50 66 Q 66 86 86 72");
        var eDef = Vm("e", "ᠡ (e)", "M 50 10 L 50 90 M 50 44 L 72 52 L 50 58",
            initialPath: "M 50 14 L 50 90 M 50 42 L 74 48 L 50 56",
            finalPath: "M 50 10 L 50 68 Q 34 86 18 72");
        var iDef = Vm("i", "ᠢ (i)", "M 50 10 L 50 90 M 50 32 C 74 36, 74 62, 50 66",
            initialPath: "M 34 16 L 50 28 L 50 90 M 50 42 L 74 50 L 50 58",
            finalPath: "M 50 10 L 50 54 C 76 58, 76 80, 50 86 L 26 78");
        var oDef = Vm("o", "ᠣ (o/u)", "M 50 10 L 50 34 C 78 38, 78 72, 50 74 L 50 90",
            initialPath: "M 32 16 L 50 30 C 78 34, 78 68, 50 70 L 50 90",
            finalPath: "M 50 10 L 50 44 C 78 48, 78 78, 50 80 Q 62 92 84 82");
        var oeDef = Vm("ö", "ᠥ (ö/ü)", "M 50 10 L 50 30 C 78 34, 78 66, 50 68 L 50 90 M 50 68 L 76 76 L 50 82",
            initialPath: "M 32 16 L 50 28 C 78 32, 78 64, 50 66 L 50 90 M 50 66 L 76 74",
            finalPath: "M 50 10 L 50 42 C 78 46, 78 74, 50 76 L 24 84");
        var nDef = Vm("n", "ᠨ (n)", "M 50 10 L 50 90 M 50 42 L 72 48 L 50 54 M 24 44 A 4 4 0 1 0 32 44 A 4 4 0 1 0 24 44",
            finalPath: "M 50 10 L 50 62 Q 68 84 86 70");
        var ngDef = Vm("ng", "ᠩ (ng)", "M 50 10 L 50 90 M 50 36 L 72 42 L 50 50 M 50 56 C 72 60, 72 78, 50 82");
        var bDef = Vm("b", "ᠪ (b/p)", "M 50 10 L 50 28 C 22 32, 22 68, 50 72 L 50 90",
            finalPath: "M 50 10 L 50 44 C 24 48, 24 78, 50 80 L 76 76");
        var pDef = Vm("p", "ᠫ (p)", "M 50 10 L 50 28 C 22 32, 22 68, 50 72 L 50 90 M 20 26 L 34 32");
        var khDef = Vm("kh", "ᠬ (kh/q)", "M 50 10 L 50 30 L 74 38 L 50 48 L 74 58 L 50 68 L 50 90 M 22 36 A 4 4 0 1 0 30 36 A 4 4 0 1 0 22 36");
        var ghDef = Vm("gh", "ᠭ (gh)", "M 50 10 L 50 30 L 74 38 L 50 48 L 74 58 L 50 68 L 50 90 M 22 34 A 4 4 0 1 0 30 34 M 22 52 A 4 4 0 1 0 30 52");
        var gDef = Vm("g", "ᠺ (k/g)", "M 50 10 L 50 28 C 22 32, 22 58, 50 62 L 50 90 M 50 44 L 74 52");
        var mDef = Vm("m", "ᠮ (m)", "M 50 10 L 50 34 L 22 46 L 50 58 L 50 90 M 50 46 L 74 54",
            finalPath: "M 50 10 L 50 44 L 24 54 L 50 66 Q 68 88 86 72");
        var lDef = Vm("l", "ᠯ (l)", "M 50 10 L 50 44 L 76 34 L 50 64 L 50 90",
            finalPath: "M 50 10 L 50 50 L 78 38 L 50 72 Q 70 90 86 76");
        var sDef = Vm("s", "ᠰ (s)", "M 50 10 L 50 28 L 76 36 L 56 54 L 76 62 L 50 70 L 50 90");
        var shDef = Vm("sh", "ᠱ (sh)", "M 50 10 L 50 28 L 76 36 L 56 54 L 76 62 L 50 70 L 50 90 M 22 36 A 4 4 0 1 0 30 36 M 22 54 A 4 4 0 1 0 30 54");
        var tDef = Vm("t", "ᠲ (t/d)", "M 50 10 L 50 34 L 26 26 L 26 58 L 50 50 L 50 90 M 50 44 L 74 52");
        var dDef = Vm("d", "ᠳ (d)", "M 50 10 L 50 34 C 24 38, 24 62, 50 66 L 50 90 M 50 48 L 76 54");
        var chDef = Vm("ch", "ᠴ (ch)", "M 50 10 L 50 32 L 26 42 L 74 42 L 50 56 L 50 90");
        var jDef = Vm("j", "ᠵ (j)", "M 50 10 L 50 32 L 76 48 L 50 64 L 50 90");
        var yDef = Vm("y", "ᠶ (y)", "M 50 10 L 50 34 L 24 52 L 50 62 L 50 90");
        var rDef = Vm("r", "ᠷ (r)", "M 50 10 L 50 36 L 76 46 L 50 54 L 30 66 L 50 72 L 50 90");
        var wDef = Vm("w", "ᠸ (w)", "M 50 10 L 50 32 L 74 44 L 56 64 L 50 64 L 50 90");
        var tsDef = Vm("ts", "ᠼ (ts)", "M 50 10 L 50 30 L 24 44 L 76 44 L 50 60 L 72 72 L 50 90");
        var lhDef = Vm("lh", "ᡀ (lh)", "M 50 10 L 50 38 L 76 28 L 50 56 L 76 66 L 50 74 L 50 90");

        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase)
        {
            ["a"] = aDef, ["e"] = eDef, ["i"] = iDef, ["o"] = oDef, ["u"] = oDef, ["ö"] = oeDef, ["ü"] = oeDef,
            ["aa"] = aDef, ["ee"] = eDef, ["ii"] = iDef, ["oo"] = oDef, ["uu"] = oDef, ["öö"] = oeDef, ["üü"] = oeDef,
            ["ā"] = aDef, ["ē"] = eDef, ["ī"] = iDef, ["ō"] = oDef, ["ū"] = oDef, ["ɵ"] = oeDef, ["ʊ"] = oDef,
            ["n"] = nDef, ["ng"] = ngDef, ["b"] = bDef, ["p"] = pDef, ["kh"] = khDef, ["q"] = khDef, ["gh"] = ghDef, ["x"] = khDef,
            ["k"] = gDef, ["g"] = gDef, ["m"] = mDef, ["l"] = lDef, ["s"] = sDef, ["sh"] = shDef, ["t"] = tDef, ["d"] = dDef,
            ["ch"] = chDef, ["j"] = jDef, ["y"] = yDef, ["r"] = rDef, ["w"] = wDef, ["ts"] = tsDef, ["dz"] = tsDef, ["lh"] = lhDef,
            ["-"] = Vm("-", "-", "M 50 10 L 50 90", advanceHeight: 42),
            ["ᠠ"] = aDef, ["ᠡ"] = eDef, ["ᠢ"] = iDef, ["ᠣ"] = oDef, ["ᠤ"] = oDef, ["ᠥ"] = oeDef, ["ᠦ"] = oeDef, ["ᠧ"] = eDef,
            ["ᠨ"] = nDef, ["ᠩ"] = ngDef, ["ᠪ"] = bDef, ["ᠫ"] = pDef, ["ᠬ"] = khDef, ["ᠭ"] = ghDef,
            ["ᠮ"] = mDef, ["ᠯ"] = lDef, ["ᠰ"] = sDef, ["ᠱ"] = shDef, ["ᠲ"] = tDef, ["ᠳ"] = dDef,
            ["ᠴ"] = chDef, ["ᠵ"] = jDef, ["ᠶ"] = yDef, ["ᠷ"] = rDef, ["ᠸ"] = wDef, ["ᠺ"] = gDef, ["ᠼ"] = tsDef, ["ᡀ"] = lhDef,
            ["а"] = aDef, ["э"] = eDef, ["и"] = iDef, ["о"] = oDef, ["у"] = oDef, ["ө"] = oeDef, ["ү"] = oeDef,
            ["н"] = nDef, ["б"] = bDef, ["п"] = pDef, ["х"] = khDef, ["г"] = ghDef, ["к"] = gDef,
            ["м"] = mDef, ["л"] = lDef, ["с"] = sDef, ["ш"] = shDef, ["т"] = tDef, ["д"] = dDef,
            ["ч"] = chDef, ["ж"] = jDef, ["й"] = yDef, ["р"] = rDef, ["в"] = wDef, ["ц"] = tsDef, ["з"] = tsDef, ["я"] = aDef, ["е"] = eDef, ["ё"] = oDef, ["ю"] = oDef
        };

        return new WritingSystemConfig
        {
            Name = "Traditional Vertical Mongolian (ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ)",
            FlowDirection = FlowDirection.TTB_LTR,
            CursiveBonding = true,
            ContextualVariants = true,
            GlyphScale = 0.72,
            LetterSpacing = 0,
            LineSpacing = 84,
            WrapLimit = 360,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "mongolian-suul", Name = "Final Spine Sweep (Suul)", TargetGlyphId = "*", ContextPosition = "final", AppendSvgPath = "M 50 84 Q 70 96 86 78", Enabled = true }
            }
        };
    }

    private static WritingSystemConfig CreateEgyptianWritingSystem()
    {
        GlyphDefinition Hg(string id, string label, string svgPath, double adv = 78) =>
            MakeGlyph(id, label, svgPath, adv, 84, new AnchorPoint(12, 52), new AnchorPoint(88, 52));

        var aleph = Hg("'", "𓄿 (ꜣ Vulture)", "M 54 22 C 66 20, 72 30, 58 34 C 66 48, 56 68, 38 74 M 50 48 L 28 66 M 48 74 L 66 74");
        var reed = Hg("i", "𓇋 (j Reed)", "M 42 78 L 42 20 C 58 18, 62 42, 42 46 M 32 78 L 54 78");
        var ayin = Hg("aa", "𓂝 (ꜥ Forearm)", "M 22 48 L 56 58 L 76 58 M 76 58 C 82 54, 82 64, 72 64 M 22 48 L 28 36 L 34 48");
        var chick = Hg("w", "𓅱 (w Quail Chick)", "M 60 28 C 72 28, 72 42, 58 42 C 64 56, 48 68, 34 62 L 26 68 M 48 66 L 46 78 M 58 64 L 62 78");
        var foot = Hg("b", "𓃀 (b Foot)", "M 44 20 L 44 62 L 22 72 L 72 72 L 72 64 L 54 60 L 54 20 Z");
        var stool = Hg("p", "𓊪 (p Stool)", "M 24 30 L 76 30 L 76 72 L 24 72 Z M 36 42 L 64 42 M 36 58 L 64 58");
        var viper = Hg("f", "𓆑 (f Horned Viper)", "M 22 64 C 36 48, 54 74, 76 56 M 72 52 L 68 38 M 78 52 L 82 38");
        var owl = Hg("m", "𓅓 (m Owl)", "M 36 28 C 36 18, 62 18, 62 28 C 66 52, 58 72, 40 74 M 38 30 A 3 3 0 1 0 44 30 M 54 30 A 3 3 0 1 0 60 30 M 46 74 L 46 80 M 54 74 L 54 80");
        var water = Hg("n", "𓈖 (n Water Ripple)", "M 18 54 L 30 42 L 42 54 L 54 42 L 66 54 L 78 42 L 84 48");
        var mouth = Hg("r", "𓂋 (r Mouth)", "M 20 50 Q 50 30 80 50 Q 50 70 20 50 Z");
        var shelter = Hg("h", "𓉔 (h Reed Shelter)", "M 28 74 L 28 24 L 72 24 L 72 56 L 44 56 L 44 74");
        var flax = Hg("hh", "𓎛 (ḥ Twisted Flax)", "M 50 18 C 34 26, 66 38, 50 48 C 34 58, 66 70, 50 78 C 38 78, 38 66, 50 64");
        var placenta = Hg("kh", "𓐍 (ḫ Sieve)", "M 50 22 A 26 26 0 1 0 50 74 A 26 26 0 1 0 50 22 M 26 38 L 74 38 M 24 48 L 76 48 M 26 58 L 74 58");
        var belly = Hg("xh", "𓄡 (ẖ Belly/Tail)", "M 24 42 C 42 26, 64 26, 74 44 C 78 58, 66 72, 48 64 M 24 42 L 18 68");
        var cloth = Hg("s", "𓋴 (s Folded Cloth)", "M 38 76 L 38 24 C 38 14, 62 14, 62 28 L 62 56 L 38 56");
        var bolt = Hg("z", "𓊃 (z Door Bolt)", "M 18 50 L 82 50 M 36 40 L 36 60 M 64 40 L 64 60");
        var pool = Hg("sh", "𓈙 (š Pool)", "M 20 36 L 80 36 L 80 64 L 20 64 Z M 28 46 L 72 46 M 28 54 L 72 54");
        var hill = Hg("q", "𓈎 (q Hill Slope)", "M 22 70 L 74 70 L 74 26 C 54 32, 36 48, 22 70 Z");
        var basket = Hg("k", "𓎡 (k Basket w/ Handle)", "M 28 44 L 74 44 C 74 72, 28 72, 28 44 Z M 28 50 C 16 48, 16 62, 28 60");
        var stand = Hg("g", "𓎼 (g Jar Stand)", "M 26 28 L 74 28 L 66 74 L 34 74 Z M 42 54 L 58 54");
        var loaf = Hg("t", "𓏏 (t Bread Loaf)", "M 22 64 C 22 32, 78 32, 78 64 Z");
        var tether = Hg("th", "𓍿 (ṯ Tethering Rope)", "M 24 50 C 32 34, 68 34, 76 50 M 34 40 L 34 70 M 66 40 L 66 70 M 22 50 A 4 4 0 1 0 22 51 M 78 50 A 4 4 0 1 0 78 51");
        var hand = Hg("d", "𓂧 (d Hand)", "M 20 56 L 64 56 C 78 56, 78 44, 64 44 L 40 44 L 34 32 L 24 44");
        var cobra = Hg("dj", "𓆓 (ḏ Cobra)", "M 32 76 L 68 76 C 58 64, 48 56, 56 34 C 60 22, 44 18, 40 28 C 36 38, 48 48, 44 76");

        var ankh = Hg("ankh", "𓋹 (ꜥnḫ Life)", "M 50 42 C 36 42, 36 18, 50 18 C 64 18, 64 42, 50 42 M 50 42 L 50 82 M 28 48 L 72 48");
        var nefer = Hg("nfr", "𓄤 (nfr Good/Beauty)", "M 50 18 L 50 54 M 36 30 L 64 30 M 36 40 L 64 40 M 50 54 C 30 56, 30 82, 50 82 C 70 82, 70 56, 50 54");
        var house = Hg("pr", "𓉐 (pr House)", "M 24 24 L 76 24 L 76 74 L 58 74 M 42 74 L 24 74 L 24 24");
        var sun = Hg("ra", "𓇳 (rꜥ Sun Disk)", "M 50 22 A 28 28 0 1 0 50 78 A 28 28 0 1 0 50 22 M 46 50 A 4 4 0 1 0 54 50 A 4 4 0 1 0 46 50");
        var god = Hg("ntr", "𓊹 (nṯr God/Standard)", "M 36 20 L 36 80 M 36 22 L 72 22 L 72 42 L 36 42 M 36 30 L 66 30");
        var eye = Hg("ir", "𓁹 (jr Eye)", "M 18 50 Q 50 28 82 50 Q 50 72 18 50 Z M 44 50 A 6 6 0 1 0 56 50 A 6 6 0 1 0 44 50");
        var waters = Hg("mw", "𓈗 (mw Waters)", "M 18 34 L 30 24 L 42 34 L 54 24 L 66 34 L 78 24 M 18 52 L 30 42 L 42 52 L 54 42 L 66 52 L 78 42 M 18 70 L 30 60 L 42 70 L 54 60 L 66 70 L 78 60");
        var swallow = Hg("wr", "𓅨 (wr Great)", "M 24 58 L 54 46 C 68 38, 72 22, 58 24 C 48 26, 46 40, 32 48 L 18 52 M 44 54 L 42 74 M 54 52 L 58 74");
        var town = Hg("kmt", "𓊖 (kmt Town)", "M 50 22 A 28 28 0 1 0 50 78 A 28 28 0 1 0 50 22 M 30 30 L 70 70 M 70 30 L 30 70");

        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase)
        {
            ["'"] = aleph, ["3"] = aleph, ["ʔ"] = aleph, ["ꜣ"] = aleph, ["a"] = aleph, ["ā"] = aleph,
            ["i"] = reed, ["j"] = reed, ["y"] = reed, ["ī"] = reed,
            ["aa"] = ayin, ["ʕ"] = ayin, ["ꜥ"] = ayin,
            ["w"] = chick, ["u"] = chick, ["ū"] = chick, ["o"] = chick,
            ["b"] = foot, ["p"] = stool, ["f"] = viper, ["m"] = owl, ["n"] = water, ["r"] = mouth,
            ["h"] = shelter, ["hh"] = flax, ["ħ"] = flax, ["kh"] = placenta, ["x"] = placenta, ["ḫ"] = placenta,
            ["xh"] = belly, ["ç"] = belly, ["ẖ"] = belly,
            ["s"] = cloth, ["z"] = bolt, ["sh"] = pool, ["ʃ"] = pool, ["š"] = pool,
            ["q"] = hill, ["k"] = basket, ["g"] = stand,
            ["t"] = loaf, ["e"] = loaf, ["th"] = tether, ["tj"] = tether, ["c"] = tether, ["ṯ"] = tether,
            ["d"] = hand, ["dj"] = cobra, ["ɟ"] = cobra, ["ḏ"] = cobra,
            ["-"] = Hg("-", "-", "M 28 50 L 72 50", 44),
            ["ankh"] = ankh, ["☥"] = ankh, ["nfr"] = nefer, ["pr"] = house, ["ra"] = sun, ["ntr"] = god, ["ir"] = eye, ["mw"] = waters, ["wr"] = swallow, ["kmt"] = town,
            ["𓄿"] = aleph, ["𓇋"] = reed, ["𓂝"] = ayin, ["𓅱"] = chick, ["𓃀"] = foot, ["𓊪"] = stool, ["𓆑"] = viper,
            ["𓅓"] = owl, ["𓈖"] = water, ["𓂋"] = mouth, ["𓉔"] = shelter, ["𓎛"] = flax, ["𓐍"] = placenta, ["𓄡"] = belly,
            ["𓋴"] = cloth, ["𓊃"] = bolt, ["𓈙"] = pool, ["𓈎"] = hill, ["𓎡"] = basket, ["𓎼"] = stand, ["𓏏"] = loaf,
            ["𓍿"] = tether, ["𓂧"] = hand, ["𓆓"] = cobra,
            ["𓋹"] = ankh, ["𓄤"] = nefer, ["𓉐"] = house, ["𓇳"] = sun, ["𓊹"] = god, ["𓁹"] = eye, ["𓈗"] = waters, ["𓅨"] = swallow, ["𓊖"] = town, ["𓆎"] = town,
            ["𓀀"] = Hg("𓀀", "𓀀 (Man det.)", "M 50 22 A 8 8 0 1 0 50 38 A 8 8 0 1 0 50 22 M 46 38 L 46 60 L 30 76 L 56 76 L 56 58"),
            ["𓊮"] = Hg("𓊮", "𓊮 (Fire det.)", "M 26 72 L 74 72 M 50 72 C 36 52, 46 34, 52 22 C 62 38, 66 54, 50 72"),
            ["𓇯"] = Hg("𓇯", "𓇯 (Sky det.)", "M 20 32 L 80 32 L 72 44 L 28 44 Z M 22 44 L 22 56 M 78 44 L 78 56"),
            ["𓏤"] = Hg("𓏤", "𓏤 (One stroke)", "M 50 24 L 50 76", 40)
        };

        return new WritingSystemConfig
        {
            Name = "Egyptian Hieroglyphs (𓂋𓈖 𓆎𓅓𓏏𓊖)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = false,
            GlyphScale = 0.72,
            LetterSpacing = 6,
            LineSpacing = 90,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "egyptian-cartouche", Name = "Royal Cartouche Frame (Initial)", TargetGlyphId = "*", ContextPosition = "initial", AppendSvgPath = "M 14 14 L 88 14 M 14 86 L 88 86 M 14 14 C 4 30, 4 70, 14 86", Enabled = false }
            }
        };
    }

    private static WritingSystemConfig CreateCopticWritingSystem()
    {
        GlyphDefinition Cp(string id, string label, string svgPath, double advanceWidth = 74) =>
            MakeGlyph(id, label, svgPath, advanceWidth, 82, new AnchorPoint(14, 52), new AnchorPoint(86, 52));

        var g = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        void AddCopt(string[] keys, string label, string svgPath, double adv = 74)
        {
            var def = Cp(keys[0], label, svgPath, adv);
            foreach (var k in keys)
            {
                g[k] = def;
                g[k.ToLowerInvariant()] = def;
            }
        }

        AddCopt(["a", "Ⲁ", "ⲁ"], "Ⲁ/ⲁ (Alpha)", "M 26 74 L 50 22 L 74 74 M 34 54 L 66 54");
        AddCopt(["b", "v", "Ⲃ", "ⲃ"], "Ⲃ/ⲃ (Vida)", "M 30 22 L 30 74 M 30 22 L 56 22 C 70 22, 70 46, 54 46 L 30 46 C 72 46, 72 74, 54 74 L 30 74");
        AddCopt(["g", "Ⲅ", "ⲅ"], "Ⲅ/ⲅ (Gamma)", "M 32 74 L 32 24 L 72 24 L 72 34");
        AddCopt(["d", "Ⲇ", "ⲇ"], "Ⲇ/ⲇ (Dalda)", "M 26 74 L 50 22 L 74 74 Z M 20 74 L 80 74");
        AddCopt(["e", "Ⲉ", "ⲉ"], "Ⲉ/ⲉ (Eie)", "M 68 28 C 28 18, 28 78, 68 68 M 28 48 L 62 48");
        AddCopt(["z", "Ⲍ", "ⲍ"], "Ⲍ/ⲍ (Zeta)", "M 26 24 L 72 24 L 26 74 L 74 74");
        AddCopt(["ē", "ee", "Ⲏ", "ⲏ"], "Ⲏ/ⲏ (Hate)", "M 28 22 L 28 74 M 70 22 L 70 74 M 28 48 L 70 48");
        AddCopt(["th", "Ⲑ", "ⲑ"], "Ⲑ/ⲑ (Thethe)", "M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 24 48 L 76 48");
        AddCopt(["i", "y", "Ⲓ", "ⲓ"], "Ⲓ/ⲓ (Iauda)", "M 50 22 L 50 74 M 38 22 L 62 22 M 38 74 L 62 74", 52);
        AddCopt(["k", "Ⲕ", "ⲕ"], "Ⲕ/ⲕ (Kapa)", "M 30 22 L 30 74 M 68 22 L 32 48 L 70 74");
        AddCopt(["l", "Ⲗ", "ⲗ"], "Ⲗ/ⲗ (Laula)", "M 26 74 L 50 22 L 74 74 M 20 74 L 34 74");
        AddCopt(["m", "Ⲙ", "ⲙ"], "Ⲙ/ⲙ (Mi)", "M 24 74 L 24 24 C 34 52, 66 52, 76 24 L 76 74");
        AddCopt(["n", "Ⲛ", "ⲛ"], "Ⲛ/ⲛ (Ni)", "M 28 74 L 28 24 L 72 74 L 72 24");
        AddCopt(["ks", "Ⲝ", "ⲝ"], "Ⲝ/ⲝ (Ksi)", "M 30 24 L 70 24 M 26 48 L 74 48 M 30 74 L 70 74 M 50 24 L 50 74");
        AddCopt(["o", "Ⲟ", "ⲟ"], "Ⲟ/ⲟ (O)", "M 50 24 C 74 24, 74 74, 50 74 C 26 74, 26 24, 50 24");
        AddCopt(["p", "Ⲡ", "ⲡ"], "Ⲡ/ⲡ (Pi)", "M 28 74 L 28 24 L 72 24 L 72 74");
        AddCopt(["r", "Ⲣ", "ⲣ"], "Ⲣ/ⲣ (Ro)", "M 32 74 L 32 24 L 58 24 C 74 24, 74 52, 56 52 L 32 52");
        AddCopt(["s", "Ⲥ", "ⲥ"], "Ⲥ/ⲥ (Sima)", "M 68 28 C 28 18, 28 78, 68 68");
        AddCopt(["t", "Ⲧ", "ⲧ"], "Ⲧ/ⲧ (Tau)", "M 24 24 L 76 24 M 50 24 L 50 74");
        AddCopt(["u", "w", "Ⲩ", "ⲩ"], "Ⲩ/ⲩ (Ua)", "M 26 24 L 50 52 L 74 24 M 50 52 L 50 76");
        AddCopt(["ph", "Ⲫ", "ⲫ"], "Ⲫ/ⲫ (Phi)", "M 50 18 L 50 80 M 50 32 C 74 32, 74 64, 50 64 C 26 64, 26 32, 50 32");
        AddCopt(["kh", "x", "Ⲭ", "ⲭ"], "Ⲭ/ⲭ (Khi)", "M 28 24 L 72 74 M 72 24 L 28 74");
        AddCopt(["ps", "Ⲯ", "ⲯ"], "Ⲯ/ⲯ (Psi)", "M 50 20 L 50 76 M 24 30 C 24 58, 76 58, 76 30");
        AddCopt(["ō", "oo", "Ⲱ", "ⲱ"], "Ⲱ/ⲱ (Ou)", "M 24 28 L 24 62 C 24 74, 48 74, 50 50 C 52 74, 76 74, 76 62 L 76 28");
        AddCopt(["sh", "ʃ", "Ϣ", "ϣ"], "Ϣ/ϣ (Shai)", "M 24 28 L 24 64 L 76 64 L 76 28 M 50 28 L 50 64 M 50 64 L 50 80");
        AddCopt(["f", "Ϥ", "ϥ"], "Ϥ/ϥ (Fai)", "M 48 20 C 32 28, 32 52, 52 54 L 74 54 M 52 40 L 52 78");
        AddCopt(["hh", "ⳉ", "Ϧ", "ϧ"], "Ϧ/ϧ (Khai)", "M 28 26 L 28 62 C 28 76, 68 76, 68 58 C 68 42, 42 42, 42 54 M 22 40 L 42 40");
        AddCopt(["h", "Ϩ", "ϩ"], "Ϩ/ϩ (Hori)", "M 32 22 L 32 74 M 32 48 C 52 38, 70 46, 70 74");
        AddCopt(["j", "tʃ", "Ϫ", "ϫ"], "Ϫ/ϫ (Janja)", "M 26 42 L 66 24 L 46 50 L 72 50 C 72 74, 34 74, 32 58");
        AddCopt(["c", "ch", "Ϭ", "ϭ"], "Ϭ/ϭ (Chima)", "M 54 22 C 30 22, 28 74, 56 74 C 74 74, 74 52, 54 52 L 40 52");
        AddCopt(["ti", "ϯ", "Ϯ"], "Ϯ/ϯ (Ti)", "M 24 24 L 76 24 M 50 24 L 50 76 M 40 52 L 60 52");
        AddCopt(["ə", "'", "ʔ"], "' (ə)", "M 48 18 C 54 24, 52 32, 46 36", 40);
        AddCopt(["-"], "-", "M 28 50 L 72 50", 44);
        g["̀"] = Cp("̀", "̀", "M 34 16 L 66 16", 24);

        return new WritingSystemConfig
        {
            Name = "Coptic Alphabet (Ⲙⲉⲧⲣⲉⲙⲛ̀ⲭⲏⲙⲓ)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = false,
            GlyphScale = 0.70,
            LetterSpacing = 4,
            LineSpacing = 86,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
            {
                new() { Id = "coptic-supralinear", Name = "Syllabic Supralinear Stroke", TargetGlyphId = "*", ContextPosition = "initial", AppendSvgPath = "M 28 12 L 72 12", Enabled = false }
            }
        };
    }

    private static WritingSystemConfig CreateNavajoWritingSystem()
    {
        GlyphDefinition Nv(string id, string label, string svgPath, double advanceWidth = 72) =>
            MakeGlyph(id, label, svgPath, advanceWidth, 82, new AnchorPoint(14, 52), new AnchorPoint(86, 52));

        var g = CreateLatinPrintGlyphs();
        var glottal = Nv("ʼ", "ʼ (glottal)", "M 48 16 C 56 22, 54 34, 44 40", 36);
        var barredL = Nv("ł", "ł (voiceless lateral)", "M 46 18 L 46 74 L 60 74 M 28 52 L 66 38", 58);
        var tl = Nv("tł", "tł", "M 34 22 L 34 74 M 22 36 L 46 36 M 60 18 L 60 74 L 74 74 M 48 52 L 80 38", 80);
        var tlej = Nv("tłʼ", "tłʼ", "M 28 22 L 28 74 M 18 36 L 38 36 M 52 18 L 52 74 L 66 74 M 42 52 L 72 38 M 80 18 C 86 24, 84 34, 76 38", 84);
        var ch = Nv("ch", "ch", "M 48 40 C 26 32, 22 68, 48 64 M 56 20 L 56 74 M 56 48 C 68 38, 78 44, 78 74", 80);
        var chej = Nv("chʼ", "chʼ", "M 44 40 C 24 32, 20 68, 44 64 M 52 20 L 52 74 M 52 48 C 64 38, 72 44, 72 74 M 80 18 C 86 24, 84 34, 76 38", 84);
        var ts = Nv("ts", "ts", "M 34 22 L 34 74 M 22 36 L 46 36 M 74 42 C 52 34, 52 50, 66 54 C 80 58, 76 74, 52 68", 78);
        var tsej = Nv("tsʼ", "tsʼ", "M 28 22 L 28 74 M 18 36 L 38 36 M 68 42 C 48 34, 48 50, 60 54 C 72 58, 70 74, 48 68 M 80 18 C 86 24, 84 34, 76 38", 84);
        var tej = Nv("tʼ", "tʼ", "M 40 22 L 40 74 M 24 36 L 56 36 M 72 18 C 78 24, 76 34, 68 38", 74);
        var kej = Nv("kʼ", "kʼ", "M 32 18 L 32 74 M 62 36 L 34 54 L 64 74 M 76 18 C 82 24, 80 34, 72 38", 76);
        var gh = Nv("gh", "gh", "M 44 42 C 26 36, 26 68, 46 64 L 46 78 C 46 86, 26 86, 24 76 M 56 20 L 56 74 M 56 48 C 68 38, 78 44, 78 74", 82);
        var zh = Nv("zh", "zh", "M 22 40 L 48 40 L 22 72 L 48 72 M 58 20 L 58 74 M 58 48 C 70 38, 80 44, 80 74", 82);
        var kw = Nv("kw", "kw", "M 24 20 L 24 74 M 46 38 L 26 54 L 48 74 M 52 40 L 60 74 L 68 50 L 76 74 L 84 40", 86);
        var hw = Nv("hw", "hw", "M 24 20 L 24 74 M 24 48 C 36 38, 46 44, 46 74 M 52 40 L 60 74 L 68 50 L 76 74 L 84 40", 86);

        g["ʼ"] = glottal;
        g["'"] = glottal;
        g["ʔ"] = glottal;
        g["ł"] = barredL;
        g["ɬ"] = barredL;
        g["tł"] = tl;
        g["tɬ"] = tl;
        g["tłʼ"] = tlej;
        g["tɬʼ"] = tlej;
        g["tɬʰ"] = tl;
        g["ch"] = ch;
        g["chʼ"] = chej;
        g["tʃ"] = ch;
        g["tʃʰ"] = ch;
        g["tʃʼ"] = chej;
        g["ts"] = ts;
        g["tsʰ"] = ts;
        g["tsʼ"] = tsej;
        g["tʼ"] = tej;
        g["kʼ"] = kej;
        g["gh"] = gh;
        g["ɣ"] = gh;
        g["zh"] = zh;
        g["ʒ"] = zh;
        g["kw"] = kw;
        g["kʷ"] = kw;
        g["hw"] = hw;
        g["dl"] = Nv("dl", "dl", "M 48 20 L 48 74 M 48 44 C 24 38, 24 72, 48 68 M 66 20 L 66 74", 76);
        g["dz"] = Nv("dz", "dz", "M 44 20 L 44 74 M 44 44 C 22 38, 22 72, 44 68 M 54 40 L 80 40 L 54 72 L 80 72", 82);

        string aPath = g["a"].SvgPath;
        string ePath = g["e"].SvgPath;
        string iPath = g["i"].SvgPath;
        string oPath = g["o"].SvgPath;
        const string acute = " M 46 28 L 58 14";
        const string ogonek = " M 54 74 C 50 84, 62 88, 66 80";

        g["á"] = Nv("á", "á (high tone)", $"{aPath}{acute}", 66);
        g["é"] = Nv("é", "é (high tone)", $"{ePath}{acute}", 66);
        g["í"] = Nv("í", "í (high tone)", $"{iPath}{acute}", 48);
        g["ó"] = Nv("ó", "ó (high tone)", $"{oPath}{acute}", 66);
        g["ą"] = Nv("ą", "ą (nasal)", $"{aPath}{ogonek}", 66);
        g["ę"] = Nv("ę", "ę (nasal)", $"{ePath}{ogonek}", 66);
        g["į"] = Nv("į", "į (nasal)", $"{iPath}{ogonek}", 48);
        g["ǫ"] = Nv("ǫ", "ǫ (nasal)", $"{oPath}{ogonek}", 66);
        g["ą́"] = Nv("ą́", "ą́ (nasal high)", $"{aPath}{acute}{ogonek}", 66);
        g["ę́"] = Nv("ę́", "ę́ (nasal high)", $"{ePath}{acute}{ogonek}", 66);
        g["į́"] = Nv("į́", "į́ (nasal high)", $"{iPath}{acute}{ogonek}", 48);
        g["ǫ́"] = Nv("ǫ́", "ǫ́ (nasal high)", $"{oPath}{acute}{ogonek}", 66);
        g["ã"] = g["ą"];
        g["ẽ"] = g["ę"];
        g["ĩ"] = g["į"];
        g["õ"] = g["ǫ"];
        g["aa"] = g["a"];
        g["ee"] = g["e"];
        g["ii"] = g["i"];
        g["oo"] = g["o"];
        g["ąą"] = g["ą"];
        g["ęę"] = g["ę"];
        g["įį"] = g["į"];
        g["ǫǫ"] = g["ǫ"];

        return new WritingSystemConfig
        {
            Name = "Diné Bizaad Orthography (Navajo)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = false,
            GlyphScale = 0.68,
            LetterSpacing = 4,
            LineSpacing = 84,
            WrapLimit = 680,
            Glyphs = g,
            FeaturicRules = new()
        };
    }

    public static WritingSystemConfig CreateForLanguage(string? langId) => (langId?.ToLowerInvariant()) switch
    {
        "english" => new WritingSystemConfig
        {
            Name = "Latin Print & Digraphs (English)",
            FlowDirection = FlowDirection.LTR,
            CursiveBonding = false,
            ContextualVariants = true,
            GlyphScale = 0.66,
            LetterSpacing = 4,
            LineSpacing = 84,
            WrapLimit = 680,
            Glyphs = CreateLatinPrintGlyphs(),
            FeaturicRules = new()
            {
                new() { Id = "english-serif-tick", Name = "Word-Final Serif Tick", TargetGlyphId = "*", ContextPosition = "final", AppendSvgPath = "M 70 72 L 80 68", Enabled = false }
            }
        },
        "spanish" => CreateSpanishWritingSystem(),
        "german" => CreateGermanWritingSystem(),
        "mandarin" => CreateMandarinWritingSystem(),
        "arabic" => CreateArabicWritingSystem(),
        "japanese" => CreateJapaneseWritingSystem(),
        "turkish" => CreateTurkishWritingSystem(),
        "swahili" => CreateSwahiliWritingSystem(),
        "russian" => CreateRussianWritingSystem(),
        "indonesian" => CreateIndonesianWritingSystem(),
        "sumerian" => CreateSumerianWritingSystem(),
        "latin" => CreateLatinMonumentalWritingSystem(),
        "old-english" => CreateOldEnglishWritingSystem(),
        "ancient-greek" => CreateAncientGreekWritingSystem(),
        "proto-indo-european" => CreateProtoIndoEuropeanWritingSystem(),
        "korean" => CreateKoreanWritingSystem(),
        "welsh" => CreateWelshWritingSystem(),
        "aramaic" => CreateAramaicWritingSystem(),
        "cherokee" => CreateCherokeeWritingSystem(),
        "mongolian" => CreateMongolianWritingSystem(),
        "egyptian" => CreateEgyptianWritingSystem(),
        "coptic" => CreateCopticWritingSystem(),
        "navajo" => CreateNavajoWritingSystem(),
        _ => CreateDefaultConfig()
    };

    public static string GetSampleInput(string? langId) => (langId?.ToLowerInvariant()) switch
    {
        "english" => "the quick fox saw a mouse",
        "spanish" => "el perro pequeño vio la casa",
        "german" => "der große hund sah das buch",
        "mandarin" => "rén kàn xiǎo māo hé shū",
        "arabic" => "kataba al-rajul kitaab fii bayt",
        "japanese" => "watashi wa inu to neko o miru",
        "turkish" => "küçük köpek güzel ev gördü",
        "swahili" => "mtu mdogo aliona nyumba kubwa",
        "russian" => "bolshoy chelovek videt dom",
        "indonesian" => "anak kecil melihat rumah besar",
        "sumerian" => "lugal gal diĝir dub sar",
        "latin" => "senātus populusque rōmānus concordia",
        "old-english" => "hwæt wē gārdena in geārdagum",
        "ancient-greek" => "ὁ ἄνθρωπος καὶ ὁ ἵππος ἐν οἴκῳ",
        "proto-indo-european" => "h₁n̥dʰo wódr̥ ph₂tḗr meh₂tḗr",
        "korean" => "한글 사람 물 집 보다",
        "welsh" => "mae ci bach a cath fawr yn y tŷ",
        "aramaic" => "malka rabba katav sefra bayta",
        "cherokee" => "ᏣᎳᎩ ᎠᎹ ᎩᎵ ᏪᏌ",
        "mongolian" => "ᠮᠣᠩᠭᠣᠯ khümüün noqai usun gal ger",
        "egyptian" => "𓉐 𓄤 𓊹 𓇳 𓈗 𓋹",
        "coptic" => "ⲡⲓ ⲣⲱⲙⲓ ⲛⲁⲩ ⲙⲱⲟⲩ ϧⲉⲛ ⲏⲓ",
        "navajo" => "diné bizaad tó hooghan shash yáʼátʼééh",
        _ => "shika taka person"
    };

    public static WritingSystemConfig CreatePreset(string presetKey)
    {
        var baseCfg = CreateDefaultConfig();
        if (presetKey == "vertical-mongolian")
        {
            var vGlyphs = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
            foreach (var (k, g) in baseCfg.Glyphs)
            {
                bool isVowel = k is "a" or "e" or "i" or "o" or "u";
                vGlyphs[k] = new GlyphDefinition
                {
                    Id = g.Id,
                    Label = g.Label,
                    SvgPath = isVowel
                        ? "M 50 10 L 50 38 C 72 45, 72 65, 50 70 L 50 90"
                        : "M 50 10 L 50 32 L 74 48 L 50 55 L 50 90",
                    InitialPath = "M 50 12 C 30 12, 30 32, 50 35 L 50 90",
                    FinalPath = "M 50 10 L 50 65 C 50 85, 80 85, 88 70",
                    EnteringAnchor = new(50, 10),
                    ExitingAnchor = new(50, 90),
                    AdvanceWidth = 72,
                    AdvanceHeight = 80
                };
            }
            baseCfg.Name = "Traditional Vertical Spine";
            baseCfg.FlowDirection = FlowDirection.TTB_LTR;
            baseCfg.LetterSpacing = 0;
            baseCfg.LineSpacing = 84;
            baseCfg.WrapLimit = 360;
            baseCfg.Glyphs = vGlyphs;
            baseCfg.FeaturicRules = new()
            {
                new() { Id = "vertical-tail", Name = "Final Spine Sweep", TargetGlyphId = "*", ContextPosition = "final", AppendSvgPath = "M 50 86 Q 72 95 85 80", Enabled = true }
            };
        }
        else if (presetKey == "boustrophedon")
        {
            baseCfg.Name = "Boustrophedon Alternating Matrix";
            baseCfg.FlowDirection = FlowDirection.Boustrophedon;
            baseCfg.CursiveBonding = false;
            baseCfg.WrapLimit = 420;
        }
        return baseCfg;
    }

    public static IReadOnlyList<GraphemeToken> TokenizeRawInput(string input, IEnumerable<string> knownIds)
    {
        var sorted = knownIds.Where(k => k.Length > 1).OrderByDescending(k => k.Length).ToList();
        var words = input.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        var tokens = new List<GraphemeToken>();

        for (int w = 0; w < words.Length; w++)
        {
            var lower = words[w].ToLowerInvariant();
            var pieces = new List<string>();
            for (int i = 0; i < lower.Length;)
            {
                var multi = sorted.FirstOrDefault(gid => lower.AsSpan(i).StartsWith(gid.AsSpan(), StringComparison.OrdinalIgnoreCase));
                if (multi is not null)
                {
                    pieces.Add(multi);
                    i += multi.Length;
                }
                else
                {
                    pieces.Add(lower[i].ToString());
                    i++;
                }
            }

            for (int p = 0; p < pieces.Count; p++)
            {
                string pos = pieces.Count == 1 ? "isolated" : p == 0 ? "initial" : p == pieces.Count - 1 ? "final" : "medial";
                tokens.Add(new GraphemeToken(pieces[p], pieces[p], w, pos));
            }
        }
        return tokens;
    }

    public static GlyphDefinition SynthesizeFallback(string id, FlowDirection flow)
    {
        int hash = id.Aggregate(0, (acc, ch) => acc * 31 + ch);
        int h = Math.Abs(hash);
        int loopY = 25 + (h % 30);
        int midX = 35 + ((h >> 3) % 30);
        if (flow is FlowDirection.TTB_LTR or FlowDirection.TTB_RTL)
        {
            return new GlyphDefinition
            {
                Id = id,
                Label = id,
                SvgPath = $"M 50 10 L 50 32 Q {midX} {loopY} 50 65 L 50 90",
                EnteringAnchor = new(50, 10),
                ExitingAnchor = new(50, 90),
                AdvanceWidth = 72,
                AdvanceHeight = 80
            };
        }
        return new GlyphDefinition
        {
            Id = id,
            Label = id,
            SvgPath = $"M 15 55 Q {midX} {loopY} 65 45 T 85 55",
            EnteringAnchor = new(15, 55),
            ExitingAnchor = new(85, 55),
            AdvanceWidth = 74,
            AdvanceHeight = 75
        };
    }

    public static int EnsureMissingGlyphs(LanguageProject project)
    {
        project.WritingSystem ??= CreateDefaultConfig();
        project.WritingSystem.Glyphs ??= new(StringComparer.OrdinalIgnoreCase);

        var candidates = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var mappedPhones = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var r in project.OrthographyRules.Where(r => r.Enabled))
        {
            if (!string.IsNullOrWhiteSpace(r.Phone))
                mappedPhones.Add(r.Phone.Trim());
            var g = r.Grapheme?.Trim();
            if (!string.IsNullOrEmpty(g) && g.Length <= 4)
                candidates.Add(g.ToLowerInvariant());
        }
        foreach (var p in project.Phonemes)
        {
            var sym = p.Symbol?.Trim();
            if (!string.IsNullOrEmpty(sym) && !mappedPhones.Contains(sym))
                candidates.Add(sym.ToLowerInvariant());
        }

        int added = 0;
        foreach (var id in candidates)
        {
            if (!project.WritingSystem.Glyphs.ContainsKey(id))
            {
                project.WritingSystem.Glyphs[id] = SynthesizeFallback(id, project.WritingSystem.FlowDirection);
                added++;
            }
        }
        return added;
    }

    private static bool MatchesFeaturicRule(FeaturicAssemblyRule rule, IReadOnlyList<GraphemeToken> tokens, int idx)
    {
        if (!rule.Enabled) return false;
        var tok = tokens[idx];
        if (rule.TargetGlyphId != "*" && !string.Equals(rule.TargetGlyphId, tok.Id, StringComparison.OrdinalIgnoreCase))
            return false;

        return rule.ContextPosition switch
        {
            "any" => true,
            "initial" => tok.PositionInWord is "initial" or "isolated",
            "medial" => tok.PositionInWord == "medial",
            "final" => tok.PositionInWord is "final" or "isolated",
            "after" => idx > 0 && tokens[idx - 1].WordIndex == tok.WordIndex &&
                       (string.IsNullOrEmpty(rule.ContextGlyphId) || string.Equals(tokens[idx - 1].Id, rule.ContextGlyphId, StringComparison.OrdinalIgnoreCase)),
            "before" => idx < tokens.Count - 1 && tokens[idx + 1].WordIndex == tok.WordIndex &&
                        (string.IsNullOrEmpty(rule.ContextGlyphId) || string.Equals(tokens[idx + 1].Id, rule.ContextGlyphId, StringComparison.OrdinalIgnoreCase)),
            _ => false
        };
    }

    private sealed record Draft(int Idx, GraphemeToken Token, GlyphDefinition Def, string Variant, string SvgPath, List<string> Extras, List<string> Features, int Line, bool NewWord);

    public static ShapingResult RunShapingGraph(IReadOnlyList<GraphemeToken> tokens, WritingSystemConfig config)
    {
        double scale = config.GlyphScale > 0 ? config.GlyphScale : 0.72;
        const double padding = 48;
        bool isVertical = config.FlowDirection is FlowDirection.TTB_LTR or FlowDirection.TTB_RTL;
        double wordGap = 28 * scale;
        double wrap = Math.Max(200, config.WrapLimit);

        var drafts = new List<Draft>(tokens.Count);
        int line = 0;
        double span = 0;
        int prevWord = tokens.Count > 0 ? tokens[0].WordIndex : 0;

        for (int i = 0; i < tokens.Count; i++)
        {
            var tok = tokens[i];
            if (!config.Glyphs.TryGetValue(tok.Id, out var def))
                def = SynthesizeFallback(tok.Id, config.FlowDirection);

            bool newWord = i > 0 && tok.WordIndex != prevWord;
            double stepSpan = (isVertical ? def.AdvanceHeight : def.AdvanceWidth) * scale + config.LetterSpacing + (newWord ? wordGap : 0);
            if (i > 0 && span + stepSpan > wrap && newWord)
            {
                line++;
                span = 0;
            }

            string variant = config.ContextualVariants ? tok.PositionInWord : "isolated";
            string chosenPath = def.SvgPath;
            if (config.ContextualVariants)
            {
                if (variant == "initial" && !string.IsNullOrEmpty(def.InitialPath)) chosenPath = def.InitialPath;
                else if (variant == "medial" && !string.IsNullOrEmpty(def.MedialPath)) chosenPath = def.MedialPath;
                else if (variant == "final" && !string.IsNullOrEmpty(def.FinalPath)) chosenPath = def.FinalPath;
            }

            var extras = new List<string>();
            var features = new List<string>();
            foreach (var r in config.FeaturicRules)
            {
                if (MatchesFeaturicRule(r, tokens, i) && !string.IsNullOrWhiteSpace(r.AppendSvgPath))
                {
                    extras.Add(r.AppendSvgPath.Trim());
                    features.Add(r.Name);
                }
            }

            drafts.Add(new Draft(i, tok, def, variant, chosenPath, extras, features, line, newWord));
            span += stepSpan;
            prevWord = tok.WordIndex;
        }

        int totalLines = line + 1;
        double maxX = padding * 2 + 240;
        double maxY = padding * 2 + 180;
        var glyphs = new List<ShapedGlyph>(drafts.Count);
        var trace = new List<ShapingTraceEntry>(drafts.Count);

        for (int l = 0; l < totalLines; l++)
        {
            var lineDrafts = drafts.Where(d => d.Line == l).ToList();
            string lineFlow = isVertical ? "TTB"
                : config.FlowDirection == FlowDirection.RTL || (config.FlowDirection == FlowDirection.Boustrophedon && l % 2 == 1)
                ? "RTL" : "LTR";

            AnchorPoint? prevExit = null;
            double primary = lineFlow == "RTL" ? wrap + padding : padding;
            double secondary = config.FlowDirection == FlowDirection.TTB_RTL
                ? padding + (totalLines - 1 - l) * config.LineSpacing
                : padding + l * config.LineSpacing;

            for (int k = 0; k < lineDrafts.Count; k++)
            {
                var d = lineDrafts[k];
                var def = d.Def;
                bool newWordOnLine = k > 0 && d.NewWord;
                double gx, gy;
                string mode = "GridAdvance";

                if (lineFlow == "LTR")
                {
                    if (config.CursiveBonding && prevExit is not null && !newWordOnLine)
                    {
                        gx = prevExit.X - def.EnteringAnchor.X * scale + config.LetterSpacing * 0.25;
                        gy = prevExit.Y - def.EnteringAnchor.Y * scale;
                        mode = "Bond(#exiting -> #entering)";
                    }
                    else
                    {
                        if (newWordOnLine) primary += wordGap;
                        gx = primary;
                        gy = secondary;
                    }
                    primary = gx + def.AdvanceWidth * scale + config.LetterSpacing;
                }
                else if (lineFlow == "RTL")
                {
                    if (config.CursiveBonding && prevExit is not null && !newWordOnLine)
                    {
                        gx = prevExit.X - def.ExitingAnchor.X * scale - config.LetterSpacing * 0.25;
                        gy = prevExit.Y - def.ExitingAnchor.Y * scale;
                        mode = "RTL-Bond(#entering <- #exiting)";
                    }
                    else
                    {
                        if (newWordOnLine) primary -= wordGap;
                        gx = primary - def.AdvanceWidth * scale;
                        gy = secondary;
                    }
                    primary = gx - config.LetterSpacing;
                }
                else
                {
                    if (config.CursiveBonding && prevExit is not null && !newWordOnLine)
                    {
                        gx = prevExit.X - def.EnteringAnchor.X * scale;
                        gy = prevExit.Y - def.EnteringAnchor.Y * scale + config.LetterSpacing * 0.25;
                        mode = "VerticalBond(#exiting -> #entering)";
                    }
                    else
                    {
                        if (newWordOnLine) primary += wordGap;
                        gx = secondary;
                        gy = primary;
                    }
                    primary = gy + def.AdvanceHeight * scale + config.LetterSpacing;
                }

                var enterWorld = new AnchorPoint(gx + def.EnteringAnchor.X * scale, gy + def.EnteringAnchor.Y * scale);
                var exitWorld = new AnchorPoint(gx + def.ExitingAnchor.X * scale, gy + def.ExitingAnchor.Y * scale);
                prevExit = lineFlow == "RTL" ? enterWorld : exitWorld;

                maxX = Math.Max(maxX, gx + 100 * scale + padding);
                maxY = Math.Max(maxY, gy + 100 * scale + padding);

                glyphs.Add(new ShapedGlyph(d.Idx, d.Token, gx, gy, d.SvgPath, d.Extras, enterWorld, exitWorld, d.Variant, d.Features));
                trace.Add(new ShapingTraceEntry(d.Idx + 1, d.Token.Id, d.Variant, mode, $"({Math.Round(gx)}, {Math.Round(gy)})"));
            }
        }

        return new ShapingResult(glyphs, trace, Math.Ceiling(maxX), Math.Ceiling(maxY));
    }

    public static string ExportShapedSvg(ShapingResult result, WritingSystemConfig config)
    {
        double scale = config.GlyphScale > 0 ? config.GlyphScale : 0.72;
        var sb = new StringBuilder();
        sb.AppendLine($@"<svg xmlns=""http://www.w3.org/2000/svg"" viewBox=""0 0 {result.Width} {result.Height}"" width=""{result.Width}"" height=""{result.Height}"">");
        sb.AppendLine(@"  <rect width=""100%"" height=""100%"" fill=""#ffffff"" />");
        foreach (var g in result.Glyphs)
        {
            sb.AppendLine($@"  <g transform=""translate({g.X:F1}, {g.Y:F1}) scale({scale})"">");
            sb.AppendLine($@"    <path d=""{g.SvgPath}"" fill=""none"" stroke=""#0f172a"" stroke-width=""4.5"" stroke-linecap=""round"" stroke-linejoin=""round"" />");
            foreach (var ep in g.ExtraPaths)
                sb.AppendLine($@"    <path d=""{ep}"" fill=""none"" stroke=""#1e293b"" stroke-width=""4"" stroke-linecap=""round"" stroke-linejoin=""round"" />");
            sb.AppendLine("  </g>");
        }
        sb.AppendLine("</svg>");
        return sb.ToString();
    }
}
