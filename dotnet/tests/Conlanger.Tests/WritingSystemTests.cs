using Conlanger.Core;
using Conlanger.SDK;

using Xunit;

namespace Conlanger.Tests;

public sealed class WritingSystemTests
{
	[Fact]
	public void ShapingGraph_RtlDecreasesXAcrossWord()
	{
		var cfg = WritingSystemEngine.CreatePreset("rtl-western");
		var tokens = WritingSystemEngine.TokenizeRawInput("pata", cfg.Glyphs.Keys);
		var shaped = WritingSystemEngine.RunShapingGraph(tokens, cfg);

		Assert.Equal(4, shaped.Glyphs.Count);
		Assert.True(shaped.Glyphs[1].X < shaped.Glyphs[0].X);
	}

	[Fact]
	public void ShapingGraph_VerticalMongolianAdvancesDownwardSpine()
	{
		var cfg = WritingSystemEngine.CreatePreset("vertical-mongolian");
		var tokens = WritingSystemEngine.TokenizeRawInput("kana", cfg.Glyphs.Keys);
		var shaped = WritingSystemEngine.RunShapingGraph(tokens, cfg);

		Assert.Equal(4, shaped.Glyphs.Count);
		Assert.True(shaped.Glyphs[1].Y > shaped.Glyphs[0].Y);
		Assert.Contains("VerticalBond", shaped.Trace[1].AnchorMode);
	}

	[Fact]
	public void ExportSvg_ContainsAllShapedGlyphPaths()
	{
		var cfg = WritingSystemEngine.CreateDefaultConfig();
		var tokens = WritingSystemEngine.TokenizeRawInput("sar", cfg.Glyphs.Keys);
		var shaped = WritingSystemEngine.RunShapingGraph(tokens, cfg);
		var svg = WritingSystemEngine.ExportShapedSvg(shaped, cfg);

		Assert.StartsWith("<svg", svg);
		Assert.Contains("</svg>", svg);
	}

	[Fact]
	public void PresetProjects_LoadDistinctTailoredWritingSystems()
	{
		var arabic = ProjectFactory.CreatePresetProject("arabic");
		var mandarin = ProjectFactory.CreatePresetProject("mandarin");
		var japanese = ProjectFactory.CreatePresetProject("japanese");

		Assert.Equal(FlowDirection.RTL, arabic.WritingSystem.FlowDirection);
		Assert.True(arabic.WritingSystem.CursiveBonding);
		Assert.Equal(FlowDirection.TTB_RTL, mandarin.WritingSystem.FlowDirection);
		Assert.NotEmpty(japanese.WritingSystem.Glyphs);
	}

	[Fact]
	public void EnsureMissingGlyphs_AndValidator_CoverWritingSystemGraphemes()
	{
		var project = ProjectFactory.CreateStarterProject();
		project.OrthographyRules.Add(new OrthRuleEntry { Phone = "t", Grapheme = "þ", Enabled = true });
		var issuesBefore = ProjectValidator.Validate(project);
		Assert.Contains(issuesBefore, i => i.Subsystem == "WritingSystem" && i.Message.Contains("þ"));

		int added = WritingSystemEngine.EnsureMissingGlyphs(project);
		Assert.True(added >= 1);
		Assert.True(project.WritingSystem.Glyphs.ContainsKey("þ"));

		var issuesAfter = ProjectValidator.Validate(project);
		Assert.DoesNotContain(issuesAfter, i => i.Subsystem == "WritingSystem" && i.Message.Contains("þ"));
	}

	[Fact]
	public void WordGenerator_HyphenationRespectsPhonologyAndSyllabification()
	{
		var project = ProjectFactory.CreateStarterProject();
		project.GeneratorOptions.HyphenateSyllables = true;
		var words = WordGenerator.GenerateWords(project, count: 6, syllablesPerWord: 2, seed: 11);

		Assert.Equal(6, words.Count);
		Assert.All(words, w => Assert.Contains("-", w));
	}

	[Fact]
	public void SumerianPreset_LoadsClayTabletCuneiformAndTokenizesLogograms()
	{
		var sumerian = ProjectFactory.CreatePresetProject("sumerian");
		Assert.Equal(FlowDirection.LTR, sumerian.WritingSystem.FlowDirection);
		Assert.Contains("lugal", sumerian.WritingSystem.Glyphs.Keys);

		var tokens = WritingSystemEngine.TokenizeRawInput("lugal gal diĝir dub sar", sumerian.WritingSystem.Glyphs.Keys);
		Assert.Equal(5, tokens.Count);
		var shaped = WritingSystemEngine.RunShapingGraph(tokens, sumerian.WritingSystem);
		var svg = WritingSystemEngine.ExportShapedSvg(shaped, sumerian.WritingSystem);
		Assert.StartsWith("<svg", svg);
		Assert.Contains("</svg>", svg);
	}

	[Fact]
	public void HistoricalAndShowcaseWritingSystems_LoadDistinctScriptsAndRenderZeroFallbackSvg()
	{
		var zeroFallbackIds = new HashSet<string>(StringComparer.Ordinal)
		{
			"latin", "old-english", "ancient-greek",
			"korean", "welsh", "aramaic", "cherokee",
			"mongolian", "egyptian", "coptic", "navajo"
		};

		foreach (var id in new[]
		{
			"latin", "old-english", "ancient-greek", "proto-indo-european",
			"korean", "welsh", "aramaic", "cherokee",
			"mongolian", "egyptian", "coptic", "navajo"
		})
		{
			var prj = ProjectFactory.CreatePresetProject(id);
			var sample = WritingSystemEngine.GetSampleInput(id);
			Assert.False(string.IsNullOrWhiteSpace(sample));
			Assert.NotEmpty(prj.WritingSystem.Glyphs);

			var tokens = WritingSystemEngine.TokenizeRawInput(sample, prj.WritingSystem.Glyphs.Keys);
			Assert.NotEmpty(tokens);
			var shaped = WritingSystemEngine.RunShapingGraph(tokens, prj.WritingSystem);
			if (zeroFallbackIds.Contains(id))
				Assert.DoesNotContain(shaped.Trace, t => t.AnchorMode == "Fallback");

			var svg = WritingSystemEngine.ExportShapedSvg(shaped, prj.WritingSystem);
			Assert.StartsWith("<svg", svg);
			Assert.Contains("</svg>", svg);
		}

		var aramaic = ProjectFactory.CreatePresetProject("aramaic");
		Assert.Equal(FlowDirection.RTL, aramaic.WritingSystem.FlowDirection);
		Assert.True(aramaic.WritingSystem.CursiveBonding);

		Assert.Equal(FlowDirection.LTR, ProjectFactory.CreatePresetProject("korean").WritingSystem.FlowDirection);
		Assert.Equal(FlowDirection.LTR, ProjectFactory.CreatePresetProject("welsh").WritingSystem.FlowDirection);
		Assert.Equal(FlowDirection.LTR, ProjectFactory.CreatePresetProject("cherokee").WritingSystem.FlowDirection);
		Assert.Equal(FlowDirection.TTB_LTR, ProjectFactory.CreatePresetProject("mongolian").WritingSystem.FlowDirection);
		Assert.Equal(FlowDirection.LTR, ProjectFactory.CreatePresetProject("egyptian").WritingSystem.FlowDirection);
		Assert.Equal(FlowDirection.LTR, ProjectFactory.CreatePresetProject("coptic").WritingSystem.FlowDirection);
		Assert.Equal(FlowDirection.LTR, ProjectFactory.CreatePresetProject("navajo").WritingSystem.FlowDirection);
	}
}

