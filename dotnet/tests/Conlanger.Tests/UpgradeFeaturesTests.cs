using Conlanger.Core;
using Conlanger.SDK;
using Xunit;

namespace Conlanger.Tests;

public sealed class UpgradeFeaturesTests
{
    private static uint ReadU32Be(byte[] bytes, int offset) =>
        ((uint)bytes[offset] << 24) |
        ((uint)bytes[offset + 1] << 16) |
        ((uint)bytes[offset + 2] << 8) |
        bytes[offset + 3];

    private static ushort ReadU16Be(byte[] bytes, int offset) =>
        (ushort)((bytes[offset] << 8) | bytes[offset + 1]);

    private static uint CalcTotalSfntChecksum(byte[] bytes)
    {
        uint sum = 0;
        int padded = (bytes.Length + 3) & ~3;
        for (int i = 0; i < padded; i += 4)
        {
            uint b0 = i < bytes.Length ? bytes[i] : 0u;
            uint b1 = i + 1 < bytes.Length ? bytes[i + 1] : 0u;
            uint b2 = i + 2 < bytes.Length ? bytes[i + 2] : 0u;
            uint b3 = i + 3 < bytes.Length ? bytes[i + 3] : 0u;
            sum += (b0 << 24) | (b1 << 16) | (b2 << 8) | b3;
        }
        return sum;
    }

    [Fact]
    public void FontCompiler_BuildsValidSfntTrueTypeWithPuaMappings()
    {
        var sumerian = ProjectFactory.CreatePresetProject("sumerian");
        var compiled = FontCompiler.CompileToTrueType(sumerian.WritingSystem, sumerian.Name);

        Assert.True(compiled.Bytes.Length > 512);
        Assert.EndsWith(".ttf", compiled.FileName);
        Assert.Equal(0x00010000u, ReadU32Be(compiled.Bytes, 0));

        int numTables = ReadU16Be(compiled.Bytes, 4);
        Assert.InRange(numTables, 10, 12);

        var tableOffsets = new Dictionary<string, int>(StringComparer.Ordinal);
        for (int i = 0; i < numTables; i++)
        {
            int entry = 12 + i * 16;
            string tag = System.Text.Encoding.ASCII.GetString(compiled.Bytes, entry, 4);
            tableOffsets[tag] = (int)ReadU32Be(compiled.Bytes, entry + 8);
        }

        foreach (string required in new[] { "OS/2", "cmap", "glyf", "head", "hhea", "hmtx", "loca", "maxp", "name", "post" })
        {
            Assert.True(tableOffsets.ContainsKey(required), $"Missing SFNT table: {required}");
        }

        int headOff = tableOffsets["head"];
        Assert.Equal(0x5F0F3CF5u, ReadU32Be(compiled.Bytes, headOff + 12));
        Assert.Equal(0xB1B0AFBAu, CalcTotalSfntChecksum(compiled.Bytes));

        var lugalMapping = Assert.Single(compiled.Mappings, m => m.GlyphId == "lugal");
        Assert.True(lugalMapping.IsPua);
        Assert.InRange(lugalMapping.CodePoint, 0xE000, 0xF8FF);
        Assert.True(lugalMapping.ContourCount > 0);
    }

    [Fact]
    public void CorpusAnalytics_ComputesStatsZipfAndHomophoneCollisions()
    {
        var project = ProjectFactory.CreateStarterProject();
        project.OrthographyRules = [];
        project.Lexemes.Add(new LexemeEntry { Lemma = "reed_a", Pos = "N", UR = "s a r", Spelling = "sar" });
        project.Lexemes.Add(new LexemeEntry { Lemma = "reed_b", Pos = "N", UR = "s a r", Spelling = "sar" });

        var report = CorpusAnalyticsEngine.Analyze(project, new LangEngine(), autoCorpusSize: 20, seed: 42);

        Assert.Equal(project.Lexemes.Count, report.LexiconCount);
        Assert.Equal(20, report.SentenceCount);
        Assert.True(report.TokenCount >= 20);
        Assert.True(report.TypeCount > 0);
        Assert.InRange(report.Ttr, 0.001, 1.0);
        Assert.True(report.GuiraudR > 0);
        Assert.NotEmpty(report.PosCounts);
        Assert.NotEmpty(report.PhonemeFrequencies);
        Assert.NotEmpty(report.SyllablePatterns);
        Assert.NotEmpty(report.ZipfTopWords);

        for (int i = 0; i < report.ZipfTopWords.Count; i++)
        {
            Assert.Equal(i + 1, report.ZipfTopWords[i].Rank);
            if (i > 0)
            {
                Assert.True(report.ZipfTopWords[i].ExpectedZipfCount <= report.ZipfTopWords[i - 1].ExpectedZipfCount);
            }
        }

        Assert.Contains(report.Collisions, c => c.Kind == "Surface (SR)" && c.LemmasText.Contains("reed_a") && c.LemmasText.Contains("reed_b"));
        Assert.Contains(report.Collisions, c => c.Kind == "Orthography" && c.LemmasText.Contains("reed_a") && c.LemmasText.Contains("reed_b"));

        string md = CorpusAnalyticsEngine.FormatMarkdown(report, project.Name);
        Assert.Contains("Corpus & Lexicon Analytics", md);
        Assert.Contains("Top Zipf Ranks", md);
    }

    [Fact]
    public void TreeDiagramEngine_BuildsSyntaxAndFamilyLayoutsAndSvgExports()
    {
        var eng = ProjectFactory.CreateEnglishPresetProject();
        var engine = new LangEngine();
        var sentence = engine.GenerateSentence(eng, seed: 7, approxWords: 5);

        var synLayout = TreeDiagramEngine.BuildSyntaxTreeLayout(sentence.Tree.Root);
        Assert.True(synLayout.Nodes.Count >= 3);
        Assert.True(synLayout.Edges.Count >= 2);
        Assert.True(synLayout.Width > 0 && synLayout.Height > 0);

        string synSvg = TreeDiagramEngine.ExportSyntaxTreeSvg(synLayout, sentence.Written);
        Assert.StartsWith("<svg", synSvg);
        Assert.Contains("</svg>", synSvg);

        var branches = new[]
        {
            new HistoricalBranchSpec("b1", "Northern Branch", "grimms-law"),
            new HistoricalBranchSpec("b2", "Southern Branch", "romance-lenition")
        };
        var tree = DiachronicEngine.SimulateBranchSplit(eng, branches);
        var famLayout = TreeDiagramEngine.BuildFamilyTreeLayout(eng.Name, eng.Lexemes.Count, tree);

        Assert.Equal(3, famLayout.Nodes.Count);
        Assert.Equal(2, famLayout.Edges.Count);
        Assert.NotEqual(famLayout.Nodes[1].X, famLayout.Nodes[2].X);

        string famSvg = TreeDiagramEngine.ExportFamilyTreeSvg(famLayout);
        Assert.StartsWith("<svg", famSvg);
        Assert.Contains("Northern Branch", famSvg);
        Assert.Contains("Southern Branch", famSvg);
        Assert.Contains("</svg>", famSvg);
    }

    [Fact]
    public void FontCompiler_EmitsOpenTypeGsubContextualAndLigatureAndGposKerningTables()
    {
        var arabic = ProjectFactory.CreatePresetProject("arabic");
        var arabFont = FontCompiler.CompileToTrueType(arabic.WritingSystem, arabic.Name);
        Assert.True(arabFont.ContextualVariantCount > 0);
        Assert.Equal(0xB1B0AFBAu, CalcTotalSfntChecksum(arabFont.Bytes));

        var arabTables = new Dictionary<string, (int Offset, int Length)>(StringComparer.Ordinal);
        int arabNumTables = ReadU16Be(arabFont.Bytes, 4);
        for (int i = 0; i < arabNumTables; i++)
        {
            int entry = 12 + i * 16;
            string tag = System.Text.Encoding.ASCII.GetString(arabFont.Bytes, entry, 4);
            arabTables[tag] = ((int)ReadU32Be(arabFont.Bytes, entry + 8), (int)ReadU32Be(arabFont.Bytes, entry + 12));
        }
        Assert.True(arabTables.ContainsKey("GSUB"));
        int gsubOff = arabTables["GSUB"].Offset;
        Assert.Equal((ushort)1, ReadU16Be(arabFont.Bytes, gsubOff));
        Assert.Equal((ushort)0, ReadU16Be(arabFont.Bytes, gsubOff + 2));

        var sumerian = ProjectFactory.CreatePresetProject("sumerian");
        var sumerFont = FontCompiler.CompileToTrueType(sumerian.WritingSystem, sumerian.Name);
        Assert.True(sumerFont.LigatureCount > 0);
        Assert.Equal(0xB1B0AFBAu, CalcTotalSfntChecksum(sumerFont.Bytes));
    }

    [Fact]
    public void SketchExporter_EmbedsCompiledTtfWebfontInHtml()
    {
        var sumerian = ProjectFactory.CreatePresetProject("sumerian");
        string html = SketchExporter.ExportPrintableHtml(sumerian);
        Assert.Contains("@font-face", html);
        Assert.Contains("data:font/ttf;base64,", html);
        Assert.Contains(".script-font", html);
        Assert.Contains("font-feature-settings:\"liga\" 1,\"kern\" 1", html);

        string unembeddedHtml = SketchExporter.ExportPrintableHtml(sumerian, null, embedFonts: false);
        Assert.DoesNotContain("data:font/ttf;base64,", unembeddedHtml);
    }

    [Fact]
    public void ExpressLanguageBuilder_BuildsValidCompleteProjectsAcrossProfiles()
    {
        var profiles = new[]
        {
            (ExpressSoundVibe.Flowing, ExpressSyllableComplexity.Simple, ExpressScriptLook.RomanceCursive, WordOrder.SVO, 10),
            (ExpressSoundVibe.Crisp, ExpressSyllableComplexity.Moderate, ExpressScriptLook.LatinPrint, WordOrder.SOV, 20),
            (ExpressSoundVibe.Harsh, ExpressSyllableComplexity.Complex, ExpressScriptLook.RunicAngular, WordOrder.VSO, 60),
            (ExpressSoundVibe.Breathy, ExpressSyllableComplexity.Simple, ExpressScriptLook.ArabicCalligraphy, WordOrder.VOS, 12),
            (ExpressSoundVibe.Balanced, ExpressSyllableComplexity.Moderate, ExpressScriptLook.SumerianWedge, WordOrder.OSV, 8)
        };

        var engine = new LangEngine();
        foreach (var (vibe, complexity, look, order, numBase) in profiles)
        {
            var recipe = new ExpressLanguageRecipe
            {
                Name = $"Express {vibe}",
                SoundVibe = vibe,
                SyllableComplexity = complexity,
                InventorySize = ExpressInventorySize.Medium,
                WordOrder = order,
                MarkPluralNouns = true,
                MarkPastTenseVerbs = true,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                NumeralBase = numBase,
                ScriptLook = look,
                Seed = 515
            };

            var project = ExpressLanguageBuilder.BuildFromRecipe(recipe);
            Assert.Equal(2, project.SchemaVersion);
            Assert.Equal(order, project.WordOrder);
            Assert.Equal(numBase, project.NumeralConfig.Base);
            Assert.True(project.Lexemes.Count >= 20);
            Assert.Contains(project.Affixes, a => a.Name == "Plural");
            Assert.Contains(project.Affixes, a => a.Name == "Past Tense");

            var issues = ProjectValidator.Validate(project);
            Assert.DoesNotContain(issues, i => i.Severity == DiagnosticSeverity.Error);

            var sentence = engine.GenerateSentence(project, seed: 42, approxWords: 5);
            Assert.False(string.IsNullOrWhiteSpace(sentence.Written));
        }
    }

    [Fact]
    public void ExpressLanguageBuilder_BlendsIndependentSoundGrammarAndScriptPresets()
    {
        var blended = ExpressLanguageBuilder.BlendPresets("japanese", "turkish", "arabic", "Japo-Turkic Blend", seed: 707);

        Assert.Equal("Japo-Turkic Blend", blended.Name);
        Assert.Equal(WordOrder.SOV, blended.WordOrder);
        Assert.Equal(FlowDirection.RTL, blended.WritingSystem.FlowDirection);
        Assert.NotEmpty(blended.Lexemes);

        var issues = ProjectValidator.Validate(blended);
        Assert.DoesNotContain(issues, i => i.Severity == DiagnosticSeverity.Error);

        var sentence = new LangEngine().GenerateSentence(blended, seed: 99, approxWords: 5);
        Assert.False(string.IsNullOrWhiteSpace(sentence.Written));
    }
}

