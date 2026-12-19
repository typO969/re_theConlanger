using Conlanger.Core;
using Conlanger.SDK;

using Xunit;

namespace Conlanger.Tests;

public sealed class UpgradeFeaturesTests
{
	private static uint ReadU32Be(byte[] bytes, int offset) =>
		 ((uint) bytes[offset] << 24) |
		 ((uint) bytes[offset + 1] << 16) |
		 ((uint) bytes[offset + 2] << 8) |
		 bytes[offset + 3];

	private static ushort ReadU16Be(byte[] bytes, int offset) =>
		 (ushort) ((bytes[offset] << 8) | bytes[offset + 1]);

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
			tableOffsets[tag] = (int) ReadU32Be(compiled.Bytes, entry + 8);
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
			arabTables[tag] = ((int) ReadU32Be(arabFont.Bytes, entry + 8), (int) ReadU32Be(arabFont.Bytes, entry + 12));
		}
		Assert.True(arabTables.ContainsKey("GSUB"));
		int gsubOff = arabTables["GSUB"].Offset;
		Assert.Equal((ushort) 1, ReadU16Be(arabFont.Bytes, gsubOff));
		Assert.Equal((ushort) 0, ReadU16Be(arabFont.Bytes, gsubOff + 2));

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

	[Fact]
	public void FontCompiler_StrictCustomOnly_OmitsFallbackAsciiGlyphsAndEmptyLigatureHalves()
	{
		var ws = new WritingSystemConfig
		{
			Name = "Strict Test Script",
			Glyphs = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase)
			{
				["a"] = new() { Id = "a", Label = "a", SvgPath = "M 10 20 L 40 20 L 40 60 Z", AdvanceWidth = 60 },
				["ab"] = new() { Id = "ab", Label = "ab", SvgPath = "M 10 15 L 55 15 L 55 65 Z", AdvanceWidth = 70 }
			}
		};

		var permissive = FontCompiler.CompileToTrueType(ws, "Strict Test", strictCustomOnly: false);
		var strict = FontCompiler.CompileToTrueType(ws, "Strict Test", strictCustomOnly: true);

		Assert.False(permissive.StrictCustomOnly);
		Assert.True(strict.StrictCustomOnly);
		Assert.True(permissive.GlyphCount > strict.GlyphCount);
		Assert.Equal(1, permissive.LigatureCount);
		Assert.Contains(strict.Mappings, m => m.GlyphId == "a");
		Assert.DoesNotContain(strict.Mappings, m => m.GlyphId == "A");
		Assert.Equal(0, strict.LigatureCount);
		Assert.Equal(0xB1B0AFBAu, CalcTotalSfntChecksum(strict.Bytes));
	}

	[Fact]
	public void SyntaxAndMorphology_SupportsSplitErgativityAndNounIncorporation()
	{
		var tenseCasesPres = ConfigurableSyntaxGenerator.ResolveAlignmentCases(
			AlignmentSystem.ErgAbs, hasDirectObject: true, SplitErgativityMode.AspectTense, tense: "Pres");
		var tenseCasesPast = ConfigurableSyntaxGenerator.ResolveAlignmentCases(
			AlignmentSystem.ErgAbs, hasDirectObject: true, SplitErgativityMode.AspectTense, tense: "Past");
		Assert.Equal(("Nom", "Acc", "Acc"), tenseCasesPres);
		Assert.Equal(("Erg", "Abs", "Obl"), tenseCasesPast);

		var sapSubjCases = ConfigurableSyntaxGenerator.ResolveAlignmentCases(
			AlignmentSystem.NomAcc, hasDirectObject: true, SplitErgativityMode.PersonHierarchy, subjPerson: "1", objPerson: "3");
		var thirdSubjCases = ConfigurableSyntaxGenerator.ResolveAlignmentCases(
			AlignmentSystem.NomAcc, hasDirectObject: true, SplitErgativityMode.PersonHierarchy, subjPerson: "3", objPerson: "1");
		Assert.Equal(("Nom", "Abs", "Obl"), sapSubjCases);
		Assert.Equal(("Erg", "Acc", "Obl"), thirdSubjCases);

		var project = ProjectFactory.CreateStarterProject();
		project.Lexemes.Add(new LexemeEntry { Lemma = "salmon", Pos = "N", UR = "m i tʃ i", Gloss = "salmon" });
		project.Lexemes.Add(new LexemeEntry { Lemma = "catch", Pos = "V", UR = "k w a", Gloss = "catch" });
		project.Affixes.Add(new AffixEntry
		{
			Name = "1sg",
			Pos = "V",
			FeatureName = "Agreement",
			FeatureValue = "3sg",
			Affix = "n i-",
			IsPrefix = true,
			AffixType = AffixType.Prefix,
			Enabled = true
		});
		project.SyntaxConfig.AllowNounIncorporation = true;

		var composed = PhraseComposer.Compose(new LangEngine(), project, new PhraseComposerRequest(
			SubjectLemma: project.Lexemes.First(l => l.Pos == "N").Lemma,
			VerbLemma: "catch",
			ObjectLemma: "salmon",
			Tense: "Past"));

		Assert.Contains("(incorporated)", composed.ResolvedSlotsSummary);
		Assert.Contains("SALMON-catch", composed.InterlinearGloss);
		Assert.DoesNotContain(composed.Sentence.Tree.Leaves(), n => n.Category == "N" && n.Lemma == "salmon");
	}

	[Fact]
	public void PhonologyAndMorphology_RecognizeClicksImplosivesAndEjectives()
	{
		var click = ProjectFactory.CreatePhoneme("ʘ", "C");
		var implosive = ProjectFactory.CreatePhoneme("ɓ", "C");
		var ejective = ProjectFactory.CreatePhoneme("pʼ", "C");
		var uvularTrill = ProjectFactory.CreatePhoneme("ʀ", "C");

		Assert.Equal("click", click.Features.Manner);
		Assert.Equal("implosive", implosive.Features.Custom);
		Assert.Equal("ejective", ejective.Features.Custom);
		Assert.Equal("uvular", uvularTrill.Features.Place);

		Assert.Equal(new[] { "pʼ", "a" }, MorphologyEngine.SplitPhones("pʼa"));
		Assert.Equal(new[] { "tʃʼ", "a" }, MorphologyEngine.SplitPhones("tʃʼa"));
	}

	[Fact]
	public void PluginSystem_ComputesStructuredProjectDiffAndSupportsBackwardCompatiblePluginResult()
	{
		var legacyResult = new PluginResult(true, "OK");
		Assert.Null(legacyResult.ModifiedProjectJson);
		Assert.Null(legacyResult.ChangeSummary);

		var before = ProjectFactory.CreateStarterProject();
		var after = ProjectFactory.FromJson(ProjectFactory.ToJson(before));
		after.Lexemes.Add(new LexemeEntry { Lemma = "starlight", Pos = "N", UR = "s t a r", Gloss = "starlight" });
		after.PhonologyRules.Add(new PhonologyRuleSpec { Name = "Test Rule", Target = "p", Replacement = "b", PrevPhone = "V", NextPhone = "V", Enabled = true });
		after.Phonemes.RemoveAt(0);

		var diff = ProjectDiffEngine.ComputeDiff(before, after);
		Assert.True(diff.HasChanges);
		Assert.Equal(2, diff.AddedCount);
		Assert.Equal(1, diff.RemovedCount);
		Assert.Contains(diff.Entries, e => e.Category == "Lexeme" && e.ChangeType == ProjectDiffChangeType.Added && e.Target.Contains("starlight"));
		Assert.Contains(diff.Entries, e => e.Category == "Phonology Rule" && e.ChangeType == ProjectDiffChangeType.Added && e.Target.Contains("Test Rule"));
		Assert.Contains(diff.Entries, e => e.Category == "Phoneme" && e.ChangeType == ProjectDiffChangeType.Removed);
	}

	[Fact]
	public void ClPluginPackEngine_RoundTripsPackExecutesMutatingActionAndRegistersPipelinePhonoRule()
	{
		var starterPack = ClPluginPackEngine.CreateStarterPack();
		string json = ClPluginPackEngine.SerializePack(starterPack);
		var parsed = ClPluginPackEngine.ParsePack(json);

		Assert.Equal(starterPack.Id, parsed.Id);
		Assert.Single(parsed.PhonoRules);
		Assert.Single(parsed.Actions);

		var project = ProjectFactory.CreateStarterProject();
		var (res, outFile, outContent) = ClPluginPackEngine.ExecutePackAction(parsed, parsed.Actions[0], project);
		Assert.True(res.Success);
		Assert.False(string.IsNullOrWhiteSpace(res.ModifiedProjectJson));
		Assert.Equal("pack-install-notes.md", outFile);
		Assert.Contains("Community Nasal Pack", outContent);

		var modified = ProjectFactory.FromJson(res.ModifiedProjectJson!);
		var diff = ProjectDiffEngine.ComputeDiff(project, modified);
		Assert.True(diff.HasChanges);
		Assert.Contains(diff.Entries, e => e.Category == "Lexeme" && e.Target.Contains("sunfire"));
		Assert.Contains(diff.Entries, e => e.Category == "Pipeline Phono Rule" && e.Target == "pack-nasal-place-assimilation");

		var registry = PipelineRegistry.CreateDefaultWithPlugins();
		registry.LoadDeclarativePack(parsed);
		var engine = new LangEngine(registry);
		var pluginRules = engine.ResolvePluginRules(modified);
		Assert.Contains(pluginRules, r => r.Id == "pack-nasal-place-assimilation");

		var derivedBilabial = PhonologyEngine.Derive(["s", "a", "n", "p", "a"], modified, pluginRules);
		Assert.Equal(new[] { "s", "a", "m", "p", "a" }, derivedBilabial.SurfacePhones);

		var derivedVelar = PhonologyEngine.Derive(["s", "a", "n", "k", "a"], modified, pluginRules);
		Assert.Equal(new[] { "s", "a", "ŋ", "k", "a" }, derivedVelar.SurfacePhones);

		// Starter v2 pack also registers Americanist orthography renderer and whitespace validator
		var customOrth = Assert.Single(registry.OrthographyRenderers, r => r.Id == "pack-americanist-orth");
		var orthOut = customOrth.Render([["s", "a", "ʃ", "a", "ŋ"]], modified);
		Assert.Contains("š", orthOut.Text);
		Assert.Contains("ñ", orthOut.Text);

		modified.Lexemes.Add(new LexemeEntry { Lemma = "gappy", Pos = "N", UR = "s  a  k" });
		var valIssues = ProjectValidator.Validate(modified, null, registry.Validators);
		Assert.Contains(valIssues, i => i.Subsystem == "Phonology" && i.Message.Contains("gappy"));
	}

	[Fact]
	public void ClPluginPackEngine_BuildPackFromProject_RoundTripsAndAppliesOverlays()
	{
		var source = ProjectFactory.CreatePresetProject("arabic");
		source.Phonotactics.ForbiddenPatterns.Add("p t k");

		var options = new PackBuilderOptions
		{
			PackId = "org.conlanger.test-kit",
			PackName = "Test Arabic Kit",
			Version = "2.1.0",
			Author = "Tester",
			PhonemeKeys = source.Phonemes.Take(4).Select(p => $"{p.Type}:{p.Symbol}").ToList(),
			PhonologyRuleIndices = Enumerable.Range(0, Math.Min(1, source.PhonologyRules.Count)).ToList(),
			OrthographyRuleIndices = Enumerable.Range(0, Math.Min(2, source.OrthographyRules.Count)).ToList(),
			GlyphIds = source.WritingSystem.Glyphs.Keys.Take(2).ToList(),
			IncludeWritingSystemSettings = true,
			IncludeFeaturicRules = true,
			ForbiddenPatternIndices = Enumerable.Range(0, source.Phonotactics.ForbiddenPatterns.Count).ToList(),
			ExportPhonoRulesAsPipelineHook = true,
			ExportOrthographyAsRenderer = true,
			EnablePackPhonoRulesOnInstall = true,
			ActivateOrthographyOnInstall = true
		};

		var pack = ClPluginPackEngine.BuildPackFromProject(source, options);
		var roundTripped = ClPluginPackEngine.ParsePack(ClPluginPackEngine.SerializePack(pack));

		Assert.Equal(2, roundTripped.SchemaVersion);
		Assert.Equal("org.conlanger.test-kit", roundTripped.Id);
		Assert.Single(roundTripped.OrthographyRenderers);
		Assert.NotEmpty(roundTripped.ValidationRules);
		Assert.NotNull(roundTripped.Actions[0].WritingSystemSettings);
		Assert.Equal(FlowDirection.RTL, roundTripped.Actions[0].WritingSystemSettings!.FlowDirection);

		var target = ProjectFactory.CreateStarterProject();
		target.WritingSystem.FlowDirection = FlowDirection.LTR;
		target.Lexemes.Add(new LexemeEntry { Lemma = "badcluster", Pos = "N", UR = "p t k" });
		var (res, _, _) = ClPluginPackEngine.ExecutePackAction(roundTripped, roundTripped.Actions[0], target);
		Assert.True(res.Success);
		Assert.False(string.IsNullOrWhiteSpace(res.ModifiedProjectJson));

		var mutated = ProjectFactory.FromJson(res.ModifiedProjectJson!);
		Assert.Equal(FlowDirection.RTL, mutated.WritingSystem.FlowDirection);
		Assert.Equal("org-conlanger-test-kit-orth-renderer", mutated.Pipeline.OrthographyRendererId);
		var diff = ProjectDiffEngine.ComputeDiff(target, mutated);
		Assert.Contains(diff.Entries, e => e.Category == "Writing System" && e.Target == "FlowDirection");
		Assert.Contains(diff.Entries, e => e.Target == "Pipeline Orthography");

		var registry = PipelineRegistry.CreateDefaultWithPlugins();
		registry.LoadDeclarativePack(roundTripped);
		var issues = ProjectValidator.Validate(mutated, null, registry.Validators);
		Assert.Contains(issues, i => i.Message.Contains("badcluster"));
	}
}
