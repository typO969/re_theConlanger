using System.Text.Json.Serialization;
using Conlanger.SDK;

namespace Conlanger.Core;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum ExpressSoundVibe
{
    Flowing,
    Crisp,
    Harsh,
    Breathy,
    Balanced
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum ExpressSyllableComplexity
{
    Simple,
    Moderate,
    Complex
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum ExpressInventorySize
{
    Compact,
    Medium,
    Rich
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum ExpressScriptLook
{
    LatinPrint,
    RomanceCursive,
    ArabicCalligraphy,
    RunicAngular,
    VerticalBrush,
    SumerianWedge
}

public sealed class ExpressLanguageRecipe
{
    public string Name { get; set; } = "New Express Language";
    public ExpressSoundVibe SoundVibe { get; set; } = ExpressSoundVibe.Flowing;
    public ExpressSyllableComplexity SyllableComplexity { get; set; } = ExpressSyllableComplexity.Simple;
    public ExpressInventorySize InventorySize { get; set; } = ExpressInventorySize.Medium;
    public WordOrder WordOrder { get; set; } = WordOrder.SVO;
    public bool MarkPluralNouns { get; set; } = true;
    public bool MarkPastTenseVerbs { get; set; } = true;
    public ModifierOrder AdjectiveOrder { get; set; } = ModifierOrder.BeforeNoun;
    public AdpositionOrder AdpositionType { get; set; } = AdpositionOrder.Preposition;
    public int NumeralBase { get; set; } = 10;
    public ExpressScriptLook ScriptLook { get; set; } = ExpressScriptLook.LatinPrint;
    public int Seed { get; set; } = 1042;
}

public static class ExpressLanguageBuilder
{
    private static readonly Dictionary<string, string> DefaultIpaToGrapheme = new(StringComparer.Ordinal)
    {
        ["ʃ"] = "sh",
        ["ʒ"] = "zh",
        ["θ"] = "th",
        ["ð"] = "dh",
        ["ŋ"] = "ng",
        ["ɲ"] = "ny",
        ["ʎ"] = "ly",
        ["ɾ"] = "r",
        ["ɹ"] = "r",
        ["ʁ"] = "rh",
        ["ʔ"] = "'",
        ["tʃ"] = "ch",
        ["dʒ"] = "j",
        ["ts"] = "ts",
        ["dz"] = "dz",
        ["ħ"] = "hh",
        ["ʕ"] = "aa",
        ["β"] = "v",
        ["ɣ"] = "gh",
        ["ɫ"] = "l",
        ["ə"] = "e",
        ["ɛ"] = "eh",
        ["ɔː"] = "o",
        ["ɑː"] = "aa",
        ["iː"] = "ii",
        ["uː"] = "uu",
        ["eː"] = "ee",
        ["oː"] = "oo",
        ["æ"] = "ae",
        ["ɪ"] = "i",
        ["ʊ"] = "u",
        ["y"] = "y"
    };

    private static string[] PickDistinct(IEnumerable<string> items, int count)
        => items.Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct(StringComparer.Ordinal)
            .Take(Math.Max(1, count))
            .ToArray();

    private static (string[] Consonants, string[] Vowels, StressPattern Stress, List<PhonologyRuleSpec> Rules) BuildSoundSet(
        ExpressSoundVibe vibe,
        ExpressInventorySize size)
    {
        int consTarget = size switch
        {
            ExpressInventorySize.Compact => 9,
            ExpressInventorySize.Rich => 18,
            _ => 13
        };
        int vowelTarget = size switch
        {
            ExpressInventorySize.Compact => 4,
            ExpressInventorySize.Rich => 7,
            _ => 5
        };

        string[] consPool;
        string[] vowelPool;
        StressPattern stress;
        var rules = new List<PhonologyRuleSpec>();

        switch (vibe)
        {
            case ExpressSoundVibe.Flowing:
                consPool = ["m", "n", "l", "ɾ", "s", "ʃ", "w", "j", "v", "p", "t", "k", "h", "z", "d", "g", "ɲ", "ʎ"];
                vowelPool = ["a", "e", "i", "o", "u", "eː", "oː"];
                stress = StressPattern.Penultimate;
                rules.Add(new() { Name = "Smooth intervocalic voicing", Target = "s", Replacement = "z", PrevPhone = "V", NextPhone = "V", Enabled = size != ExpressInventorySize.Compact });
                break;

            case ExpressSoundVibe.Crisp:
                consPool = ["p", "t", "k", "s", "tʃ", "m", "n", "ɾ", "j", "w", "ts", "ʃ", "f", "l", "h", "b", "d", "g"];
                vowelPool = ["a", "i", "u", "e", "o", "ɪ", "ɛ"];
                stress = StressPattern.Initial;
                rules.Add(new() { Name = "Nasal place assimilation", Target = "n", Replacement = "m", NextPhone = "p", Enabled = true });
                break;

            case ExpressSoundVibe.Harsh:
                consPool = ["k", "q", "x", "ɣ", "r", "t", "d", "g", "z", "ʒ", "ħ", "ʔ", "s", "m", "n", "ʃ", "b", "p"];
                vowelPool = ["a", "e", "u", "o", "i", "ɑː", "ə"];
                stress = StressPattern.Final;
                rules.Add(new() { Name = "Velar frication before back vowels", Target = "k", Replacement = "x", PrevPhone = "V", NextPhone = "u", Enabled = true });
                break;

            case ExpressSoundVibe.Breathy:
                consPool = ["h", "f", "θ", "ð", "ʃ", "s", "m", "n", "l", "w", "j", "pʰ", "tʰ", "kʰ", "v", "z", "t", "k"];
                vowelPool = ["a", "e", "i", "o", "u", "æ", "y"];
                stress = StressPattern.Penultimate;
                rules.Add(new() { Name = "Whispered /s/ palatalization", Target = "s", Replacement = "ʃ", NextPhone = "i", Enabled = true });
                break;

            default: // Balanced
                consPool = ["p", "t", "k", "b", "d", "g", "m", "n", "s", "ʃ", "l", "ɾ", "h", "f", "v", "j", "w", "z"];
                vowelPool = ["a", "e", "i", "o", "u", "ə", "ɔː"];
                stress = StressPattern.Penultimate;
                rules.Add(new() { Name = "Intervocalic sibilant voicing", Target = "s", Replacement = "z", PrevPhone = "a", NextPhone = "a", Enabled = true });
                break;
        }

        return (PickDistinct(consPool, consTarget), PickDistinct(vowelPool, vowelTarget), stress, rules);
    }

    private static WritingSystemConfig BuildWritingSystemForLook(ExpressScriptLook look)
    {
        return look switch
        {
            ExpressScriptLook.RomanceCursive => WritingSystemEngine.CreateForLanguage("spanish"),
            ExpressScriptLook.ArabicCalligraphy => WritingSystemEngine.CreateForLanguage("arabic"),
            ExpressScriptLook.RunicAngular => WritingSystemEngine.CreateForLanguage("german"),
            ExpressScriptLook.VerticalBrush => WritingSystemEngine.CreateForLanguage("mandarin"),
            ExpressScriptLook.SumerianWedge => WritingSystemEngine.CreateForLanguage("sumerian"),
            _ => WritingSystemEngine.CreateForLanguage("english")
        };
    }

    private static List<OrthRuleEntry> BuildOrthographyRules(IEnumerable<Phoneme> phonemes)
    {
        var rules = new List<OrthRuleEntry>();
        foreach (var p in phonemes)
        {
            if (DefaultIpaToGrapheme.TryGetValue(p.Symbol, out var g))
                rules.Add(new() { Phone = p.Symbol, Grapheme = g, Enabled = true });
            else if (p.Symbol.Any(ch => ch < 0x20 || ch > 0x7E))
                rules.Add(new() { Phone = p.Symbol, Grapheme = new string(p.Symbol.Where(c => c >= 'a' && c <= 'z').ToArray()) is { Length: > 0 } ascii ? ascii : "x", Enabled = true });
        }
        return rules;
    }

    private static List<string> BuildAllowedClusters(IReadOnlyList<string> consonants, ExpressSyllableComplexity complexity)
    {
        var list = consonants.ToList();
        if (complexity == ExpressSyllableComplexity.Simple)
            return list;

        string[] stopsAndFricatives = consonants.Where(c => c is "p" or "t" or "k" or "b" or "d" or "g" or "f" or "s" or "ʃ" or "x").ToArray();
        string[] liquids = consonants.Where(c => c is "r" or "ɾ" or "l" or "w" or "j" or "m" or "n").ToArray();
        foreach (var a in stopsAndFricatives.Take(6))
        {
            foreach (var b in liquids.Take(4))
            {
                if (a != b) list.Add($"{a}{b}");
            }
        }
        return list.Distinct(StringComparer.Ordinal).ToList();
    }

    private static string SafeJoinedPhones(IEnumerable<string> phones) => string.Join(" ", phones);

    public static LanguageProject BuildFromRecipe(ExpressLanguageRecipe recipe)
    {
        var safeName = string.IsNullOrWhiteSpace(recipe.Name) ? "New Express Conlang" : recipe.Name.Trim();
        var (cons, vows, stress, phonoRules) = BuildSoundSet(recipe.SoundVibe, recipe.InventorySize);

        // Ensure rules only reference phonemes present in this inventory or natural class codes
        var phonSet = new HashSet<string>(cons.Concat(vows), StringComparer.Ordinal);
        var cleanRules = phonoRules
            .Where(r => (phonSet.Contains(r.Target) || r.Target.StartsWith("[")) && !string.IsNullOrWhiteSpace(r.Replacement))
            .ToList();

        foreach (var r in cleanRules)
        {
            if (r.Replacement.Length <= 2 && !r.Replacement.StartsWith("[") && !phonSet.Contains(r.Replacement))
            {
                // Make sure target output phone is part of inventory so nothing triggers unknown phone warnings
                if (r.Replacement.Any(c => "aeiouyɑɛɪɔʊəæ".Contains(c)))
                    vows = vows.Append(r.Replacement).Distinct(StringComparer.Ordinal).ToArray();
                else
                    cons = cons.Append(r.Replacement).Distinct(StringComparer.Ordinal).ToArray();
                phonSet.Add(r.Replacement);
            }
        }

        var phonemes = cons.Select((c, i) => ProjectFactory.CreatePhoneme(c, "C", weight: i < 5 ? 3 : 2))
            .Concat(vows.Select((v, i) => ProjectFactory.CreatePhoneme(v, "V", weight: i < 3 ? 3 : 2)))
            .ToList();

        var templates = recipe.SyllableComplexity switch
        {
            ExpressSyllableComplexity.Simple => new List<SyllableTemplate>
            {
                new() { Pattern = "CV", Weight = 5 },
                new() { Pattern = "V", Weight = 1 }
            },
            ExpressSyllableComplexity.Complex => new List<SyllableTemplate>
            {
                new() { Pattern = "CV", Weight = 2 },
                new() { Pattern = "CVC", Weight = 3 },
                new() { Pattern = "CCVC", Weight = 2 }
            },
            _ => new List<SyllableTemplate>
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "CVC", Weight = 2 }
            }
        };

        int maxOnset = recipe.SyllableComplexity == ExpressSyllableComplexity.Complex ? 2 : 1;
        int maxCoda = recipe.SyllableComplexity == ExpressSyllableComplexity.Simple ? 0 : (recipe.SyllableComplexity == ExpressSyllableComplexity.Complex ? 2 : 1);

        var codas = recipe.SyllableComplexity == ExpressSyllableComplexity.Simple
            ? new List<string>()
            : cons.Where(c => c is "m" or "n" or "l" or "ɾ" or "r" or "s" or "z" or "t" or "k" or "ʃ" or "x").Take(7).ToList();
        if (codas.Count == 0 && recipe.SyllableComplexity != ExpressSyllableComplexity.Simple)
            codas = cons.Take(4).ToList();

        var phonotactics = new PhonotacticsConfig
        {
            AllowedOnsets = BuildAllowedClusters(cons, recipe.SyllableComplexity),
            AllowedCodas = codas,
            MaxOnsetCluster = maxOnset,
            MaxCodaCluster = maxCoda,
            ForbiddenPatterns = new()
        };

        var ws = BuildWritingSystemForLook(recipe.ScriptLook);
        var orthRules = BuildOrthographyRules(phonemes);

        var affixes = new List<AffixEntry>();
        string c0 = cons[0];
        string c1 = cons.Length > 1 ? cons[1] : cons[0];
        string v0 = vows[0];
        string v1 = vows.Length > 1 ? vows[1] : vows[0];
        string vLast = vows[^1];

        if (recipe.MarkPluralNouns)
        {
            affixes.Add(new()
            {
                Name = "Plural",
                Pos = "N",
                FeatureName = "Number",
                FeatureValue = "Pl",
                Affix = recipe.SyllableComplexity == ExpressSyllableComplexity.Simple ? $"-{c1} {v1}" : $"-{v1} {c1}",
                IsPrefix = false,
                Enabled = true
            });
        }
        if (recipe.MarkPastTenseVerbs)
        {
            affixes.Add(new()
            {
                Name = "Past Tense",
                Pos = "V",
                FeatureName = "Tense",
                FeatureValue = "Past",
                Affix = $"-{c0} {v0}",
                IsPrefix = false,
                Enabled = true
            });
        }

        int safeBase = Math.Clamp(recipe.NumeralBase, 2, 60);
        var project = new LanguageProject
        {
            SchemaVersion = 2,
            Name = safeName,
            Phonemes = phonemes,
            Consonants = cons.ToList(),
            Vowels = vows.ToList(),
            SyllableTemplates = templates,
            Phonotactics = phonotactics,
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = false },
            StressPattern = stress,
            PhonologyRules = cleanRules,
            DiachronicRules = new(),
            Lexemes = new()
            {
                new() { Lemma = "the", Pos = "DET", UR = SafeJoinedPhones([c0, vLast]), Gloss = "definite marker", SemanticTags = ["det:def"] },
                new() { Lemma = "a", Pos = "DET", UR = v0, Gloss = "indefinite marker", SemanticTags = ["det:indef"] },
                new() { Lemma = recipe.AdpositionType == AdpositionOrder.Postposition ? "at" : "in", Pos = "PREP", UR = SafeJoinedPhones([c1, v0]), Gloss = "locative adposition" },
                new() { Lemma = "and", Pos = "CONJ", UR = SafeJoinedPhones([c0, v1]), Gloss = "coordinating conjunction" }
            },
            Affixes = affixes,
            WordOrder = recipe.WordOrder,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = recipe.WordOrder == WordOrder.SOV && safeBase == 60 ? AlignmentSystem.ErgAbs : AlignmentSystem.NomAcc,
                AdjectiveOrder = recipe.AdjectiveOrder,
                DeterminerOrder = recipe.AdjectiveOrder,
                AdpositionType = recipe.AdpositionType,
                QuestionStrategy = QuestionStrategy.Particle,
                AllowPassive = false,
                AllowEmbeddedClauses = false,
                AllowRelativeClauses = false,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = safeBase,
                SubBase = safeBase == 60 ? 10 : (safeBase == 20 ? 5 : 0),
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = $"{c1}{v0}",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = $"-{c0} {v1}",
                Classifier = ""
            },
            OrthographyRules = orthRules,
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = ws,
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };

        var existingLemmas = new HashSet<string>(project.Lexemes.Select(l => l.Lemma), StringComparer.OrdinalIgnoreCase);
        var seedResult = LexiconTools.GenerateCoreSwadeshStarter(project, recipe.Seed, overwriteExisting: false);
        foreach (var l in seedResult.AddedLexemes)
        {
            if (existingLemmas.Add(l.Lemma))
            {
                project.Lexemes.Add(l);
            }
        }

        // Add clean numerals 1..5 built from inventory so the Numerals workbench works immediately
        string[] numLemmas = ["one", "two", "three", "four", "five", "ten", "twenty", "sixty"];
        for (int i = 0; i < numLemmas.Length; i++)
        {
            int val = i < 5 ? i + 1 : (i == 5 ? 10 : (i == 6 ? 20 : 60));
            string cA = cons[i % cons.Length];
            string vA = vows[i % vows.Length];
            string cB = cons[(i + 2) % cons.Length];
            string ur = maxCoda > 0 && i % 2 == 1 && codas.Count > 0
                ? SafeJoinedPhones([cA, vA, codas[i % codas.Count]])
                : SafeJoinedPhones([cA, vA, cB, vows[(i + 1) % vows.Length]]);
            project.Lexemes.Add(new LexemeEntry
            {
                Lemma = numLemmas[i],
                Pos = "NUM",
                UR = ur,
                Gloss = $"cardinal {val}",
                SemanticTags = [$"num:{val}"]
            });
        }

        ProjectFactory.SyncLegacyLists(project);
        return project;
    }

    public static LanguageProject BlendPresets(
        string soundPresetId,
        string grammarPresetId,
        string? scriptPresetId = null,
        string? customName = null,
        int seed = 707)
    {
        var soundSrc = ProjectFactory.CreatePresetProject(soundPresetId);
        var grammarSrc = ProjectFactory.CreatePresetProject(grammarPresetId);
        var scriptSrc = string.IsNullOrWhiteSpace(scriptPresetId)
            ? grammarSrc
            : ProjectFactory.CreatePresetProject(scriptPresetId);

        var sName = soundSrc.Name.Split('(')[0].Trim();
        var gName = grammarSrc.Name.Split('(')[0].Trim();
        var blendedName = string.IsNullOrWhiteSpace(customName) ? $"{sName} × {gName}" : customName.Trim();

        // Deep clone key collections via JSON serializer for zero shared reference mutation
        var clonedSound = ProjectFactory.FromJson(ProjectFactory.ToJson(soundSrc));
        var clonedGrammar = ProjectFactory.FromJson(ProjectFactory.ToJson(grammarSrc));
        var clonedScript = ProjectFactory.FromJson(ProjectFactory.ToJson(scriptSrc));

        var blended = new LanguageProject
        {
            SchemaVersion = 2,
            Name = blendedName,
            Phonemes = clonedSound.Phonemes,
            Consonants = clonedSound.Consonants,
            Vowels = clonedSound.Vowels,
            SyllableTemplates = clonedSound.SyllableTemplates,
            Phonotactics = clonedSound.Phonotactics,
            GeneratorOptions = clonedSound.GeneratorOptions,
            StressPattern = clonedSound.StressPattern,
            PhonologyRules = clonedSound.PhonologyRules,
            DiachronicRules = clonedSound.DiachronicRules,
            OrthographyRules = clonedSound.OrthographyRules,
            OrthographyExceptions = new(),
            Capitalization = clonedGrammar.Capitalization,
            WordOrder = clonedGrammar.WordOrder,
            ClauseTemplate = clonedGrammar.ClauseTemplate,
            SyntaxConfig = clonedGrammar.SyntaxConfig,
            NumeralConfig = clonedGrammar.NumeralConfig,
            WritingSystem = clonedScript.WritingSystem,
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            },
            Lexemes = new(),
            Affixes = new()
        };

        var cons = blended.Consonants.Count > 0 ? blended.Consonants : ["p", "t", "k", "m", "n"];
        var vows = blended.Vowels.Count > 0 ? blended.Vowels : ["a", "e", "i", "o", "u"];
        var invSet = new HashSet<string>(cons.Concat(vows), StringComparer.Ordinal);

        // Adapt grammar source's affixes so they only use phonemes present in the sound inventory
        int aIdx = 0;
        foreach (var afx in clonedGrammar.Affixes.Where(a => a.Enabled).Take(6))
        {
            var phones = MorphologyEngine.SplitPhones(afx.Affix.Replace("-", "").Trim());
            var adapted = phones.Select(p =>
            {
                if (invSet.Contains(p)) return p;
                bool isVow = "aeiouyɑɛɪɔʊəæɐʌɨɯɤ".Any(ch => p.Contains(ch));
                return isVow ? vows[aIdx % vows.Count] : cons[aIdx % cons.Count];
            }).ToList();
            aIdx++;
            if (adapted.Count == 0) adapted.Add(vows[0]);

            var formatted = afx.IsPrefix ? $"{string.Join(" ", adapted)}-" : $"-{string.Join(" ", adapted)}";
            blended.Affixes.Add(new AffixEntry
            {
                Name = afx.Name,
                Pos = afx.Pos,
                FeatureName = afx.FeatureName,
                FeatureValue = afx.FeatureValue,
                Affix = formatted,
                IsPrefix = afx.IsPrefix,
                AffixType = afx.AffixType,
                Condition = "",
                Enabled = true
            });
        }

        // Seed essential grammatical particles from the target phonology
        blended.Lexemes.AddRange([
            new LexemeEntry { Lemma = "the", Pos = "DET", UR = $"{cons[0]} {vows[0]}", Gloss = "definite", SemanticTags = ["det:def"] },
            new LexemeEntry { Lemma = "a", Pos = "DET", UR = vows[^1], Gloss = "indefinite", SemanticTags = ["det:indef"] },
            new LexemeEntry { Lemma = "and", Pos = "CONJ", UR = $"{cons[1 % cons.Count]} {vows[1 % vows.Count]}", Gloss = "and" },
            new LexemeEntry { Lemma = "in", Pos = "PREP", UR = $"{vows[0]} {cons[Math.Min(1, cons.Count - 1)]}", Gloss = "in / at" }
        ]);

        var blendExisting = new HashSet<string>(blended.Lexemes.Select(l => l.Lemma), StringComparer.OrdinalIgnoreCase);
        var swadesh = LexiconTools.GenerateCoreSwadeshStarter(blended, seed, overwriteExisting: false);
        foreach (var l in swadesh.AddedLexemes)
        {
            if (blendExisting.Add(l.Lemma))
            {
                blended.Lexemes.Add(l);
            }
        }

        ProjectFactory.SyncLegacyLists(blended);
        return blended;
    }
}
