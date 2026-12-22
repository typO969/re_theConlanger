using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Conlanger.SDK;

namespace Conlanger.Core;

public enum ProjectDiffChangeType
{
    Added,
    Modified,
    Removed
}

public sealed record ProjectDiffEntry(
    string Category,
    ProjectDiffChangeType ChangeType,
    string Target,
    string Detail
);

public sealed record ProjectDiffResult(
    bool HasChanges,
    int AddedCount,
    int ModifiedCount,
    int RemovedCount,
    string SummaryLine,
    IReadOnlyList<ProjectDiffEntry> Entries,
    LanguageProject NormalizedProject,
    IReadOnlyList<DiagnosticIssue> ValidationIssues
);

public static class ProjectDiffEngine
{
    public static ProjectDiffResult ComputeDiff(LanguageProject before, LanguageProject after)
    {
        var normalizedAfter = ProjectFactory.FromJson(ProjectFactory.ToJson(after));
        ProjectFactory.SyncLegacyLists(normalizedAfter);

        var entries = new List<ProjectDiffEntry>();

        void CompareScalar(string target, string oldVal, string newVal)
        {
            if (!string.Equals(oldVal, newVal, StringComparison.Ordinal))
                entries.Add(new ProjectDiffEntry("Project", ProjectDiffChangeType.Modified, target, $"{oldVal} -> {newVal}"));
        }

        CompareScalar("Name", before.Name, normalizedAfter.Name);
        CompareScalar("WordOrder", before.WordOrder.ToString(), normalizedAfter.WordOrder.ToString());
        CompareScalar("ClauseTemplate", before.ClauseTemplate.ToString(), normalizedAfter.ClauseTemplate.ToString());
        CompareScalar("StressPattern", before.StressPattern.ToString(), normalizedAfter.StressPattern.ToString());
        CompareScalar("Capitalization", before.Capitalization.ToString(), normalizedAfter.Capitalization.ToString());

        DiffKeyedCollection(
            entries,
            "Phoneme",
            before.Phonemes,
            normalizedAfter.Phonemes,
            p => $"{p.Type}:{p.Symbol}",
            p => $"{p.Symbol} ({p.Type})",
            p => $"{p.Weight}|{p.AllowOnset}|{p.AllowCoda}|{p.Features.Voicing}|{p.Features.Manner}|{p.Features.Place}|{p.Features.Height}|{p.Features.Backness}|{p.Features.Roundness}|{p.Features.Custom}");

        DiffKeyedCollection(
            entries,
            "Phonology Rule",
            before.PhonologyRules,
            normalizedAfter.PhonologyRules,
            r => $"{r.Name}|{r.Target}|{r.Replacement}|{r.PrevPhone}|{r.NextPhone}|{r.Condition}",
            r => $"{r.Name} ({(string.IsNullOrEmpty(r.Target) ? "∅" : r.Target)}→{(string.IsNullOrEmpty(r.Replacement) ? "∅" : r.Replacement)})",
            r => r.Enabled ? "enabled" : "disabled");

        DiffKeyedCollection(
            entries,
            "Diachronic Rule",
            before.DiachronicRules,
            normalizedAfter.DiachronicRules,
            r => $"{r.Era}|{r.Name}|{r.Target}|{r.Replacement}|{r.PrevPhone}|{r.NextPhone}|{r.Condition}",
            r => $"{r.Name} ({(string.IsNullOrEmpty(r.Target) ? "∅" : r.Target)}→{(string.IsNullOrEmpty(r.Replacement) ? "∅" : r.Replacement)})",
            r => r.Enabled ? "enabled" : "disabled");

        DiffKeyedCollection(
            entries,
            "Lexeme",
            before.Lexemes,
            normalizedAfter.Lexemes,
            l => $"{l.Pos}:{l.Lemma}",
            l => $"{l.Lemma} ({l.Pos}) /{l.UR}/",
            l => $"{l.UR}|{l.Gloss}|{l.Spelling}|{l.ProtoUR}|{l.Etymology}|{l.LexClass}");

        DiffKeyedCollection(
            entries,
            "Affix",
            before.Affixes,
            normalizedAfter.Affixes,
            a => $"{a.Pos}:{a.Name}:{a.FeatureName}={a.FeatureValue}",
            a => $"{a.Name} ({a.Pos} [{a.FeatureName}={a.FeatureValue}]: {a.Affix})",
            a => $"{a.Affix}|{a.IsPrefix}|{a.AffixType}|{a.Condition}|{a.Enabled}");

        DiffKeyedCollection(
            entries,
            "Orthography Rule",
            before.OrthographyRules,
            normalizedAfter.OrthographyRules,
            o => $"{o.Phone}|{o.PrevContext}|{o.NextContext}",
            o => $"{o.Phone} → {o.Grapheme}",
            o => $"{o.Grapheme}|{o.Enabled}");

        DiffKeyedCollection(
            entries,
            "Orthography Exception",
            before.OrthographyExceptions,
            normalizedAfter.OrthographyExceptions,
            e => e.Input,
            e => $"{e.Input} → {e.Output}",
            e => e.Output);

        if (!string.Equals(before.WritingSystem.Name, normalizedAfter.WritingSystem.Name, StringComparison.Ordinal))
            entries.Add(new ProjectDiffEntry("Writing System", ProjectDiffChangeType.Modified, "Name", $"{before.WritingSystem.Name} -> {normalizedAfter.WritingSystem.Name}"));
        if (before.WritingSystem.FlowDirection != normalizedAfter.WritingSystem.FlowDirection)
            entries.Add(new ProjectDiffEntry("Writing System", ProjectDiffChangeType.Modified, "FlowDirection", $"{before.WritingSystem.FlowDirection} -> {normalizedAfter.WritingSystem.FlowDirection}"));
        if (before.WritingSystem.CursiveBonding != normalizedAfter.WritingSystem.CursiveBonding)
            entries.Add(new ProjectDiffEntry("Writing System", ProjectDiffChangeType.Modified, "CursiveBonding", $"{before.WritingSystem.CursiveBonding} -> {normalizedAfter.WritingSystem.CursiveBonding}"));
        if (before.WritingSystem.ContextualVariants != normalizedAfter.WritingSystem.ContextualVariants)
            entries.Add(new ProjectDiffEntry("Writing System", ProjectDiffChangeType.Modified, "ContextualVariants", $"{before.WritingSystem.ContextualVariants} -> {normalizedAfter.WritingSystem.ContextualVariants}"));

        DiffKeyedCollection(
            entries,
            "Glyph",
            before.WritingSystem.Glyphs.Values,
            normalizedAfter.WritingSystem.Glyphs.Values,
            g => g.Id,
            g => g.Id,
            g => $"{g.Label}|{g.SvgPath}|{g.InitialPath}|{g.MedialPath}|{g.FinalPath}|{g.AdvanceWidth}");

        DiffKeyedCollection(
            entries,
            "Featuric Rule",
            before.WritingSystem.FeaturicRules,
            normalizedAfter.WritingSystem.FeaturicRules,
            fr => fr.Id,
            fr => string.IsNullOrWhiteSpace(fr.Name) ? fr.Id : fr.Name,
            fr => $"{fr.TargetGlyphId}|{fr.ContextPosition}|{fr.AppendSvgPath}|{fr.Enabled}");

        CompareScalar("Pipeline Syntax", before.Pipeline.SyntaxGeneratorId, normalizedAfter.Pipeline.SyntaxGeneratorId);
        CompareScalar("Pipeline Morphology", before.Pipeline.MorphologyRealizerId, normalizedAfter.Pipeline.MorphologyRealizerId);
        CompareScalar("Pipeline Orthography", before.Pipeline.OrthographyRendererId, normalizedAfter.Pipeline.OrthographyRendererId);

        var oldRules = before.Pipeline.EnabledPhonoPluginRules.ToHashSet(StringComparer.OrdinalIgnoreCase);
        var newRules = normalizedAfter.Pipeline.EnabledPhonoPluginRules.ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach (var id in newRules.Except(oldRules, StringComparer.OrdinalIgnoreCase))
            entries.Add(new ProjectDiffEntry("Pipeline Phono Rule", ProjectDiffChangeType.Added, id, "Enabled in pipeline"));
        foreach (var id in oldRules.Except(newRules, StringComparer.OrdinalIgnoreCase))
            entries.Add(new ProjectDiffEntry("Pipeline Phono Rule", ProjectDiffChangeType.Removed, id, "Disabled in pipeline"));

        int added = entries.Count(e => e.ChangeType == ProjectDiffChangeType.Added);
        int modified = entries.Count(e => e.ChangeType == ProjectDiffChangeType.Modified);
        int removed = entries.Count(e => e.ChangeType == ProjectDiffChangeType.Removed);
        bool hasChanges = entries.Count > 0;

        string summaryLine = hasChanges
            ? $"+{added} added, ~{modified} modified, -{removed} removed"
            : "No project mutations detected";

        var issues = ProjectValidator.Validate(normalizedAfter);
        return new ProjectDiffResult(hasChanges, added, modified, removed, summaryLine, entries, normalizedAfter, issues);
    }

    private static void DiffKeyedCollection<T>(
        List<ProjectDiffEntry> entries,
        string category,
        IEnumerable<T> beforeItems,
        IEnumerable<T> afterItems,
        Func<T, string> keySelector,
        Func<T, string> labelSelector,
        Func<T, string> signatureSelector)
    {
        var oldMap = new Dictionary<string, T>(StringComparer.OrdinalIgnoreCase);
        foreach (var item in beforeItems)
            oldMap.TryAdd(keySelector(item), item);

        var newMap = new Dictionary<string, T>(StringComparer.OrdinalIgnoreCase);
        foreach (var item in afterItems)
            newMap.TryAdd(keySelector(item), item);

        foreach (var kv in newMap)
        {
            if (!oldMap.TryGetValue(kv.Key, out var oldItem))
            {
                entries.Add(new ProjectDiffEntry(category, ProjectDiffChangeType.Added, labelSelector(kv.Value), "Added"));
            }
            else
            {
                string oldSig = signatureSelector(oldItem);
                string newSig = signatureSelector(kv.Value);
                if (!string.Equals(oldSig, newSig, StringComparison.Ordinal))
                    entries.Add(new ProjectDiffEntry(category, ProjectDiffChangeType.Modified, labelSelector(kv.Value), $"{oldSig} -> {newSig}"));
            }
        }

        foreach (var kv in oldMap)
        {
            if (!newMap.ContainsKey(kv.Key))
                entries.Add(new ProjectDiffEntry(category, ProjectDiffChangeType.Removed, labelSelector(kv.Value), "Removed"));
        }
    }
}

public static class ClPluginPackEngine
{
    public static ClPluginPack ParsePack(string json)
    {
        var pack = JsonSerializer.Deserialize<ClPluginPack>(json, ProjectFactory.JsonOptions)
            ?? throw new InvalidDataException("Plugin pack JSON deserialized to null.");
        if (string.IsNullOrWhiteSpace(pack.Id))
            pack.Id = $"pack.{Guid.NewGuid():N}";
        if (string.IsNullOrWhiteSpace(pack.Name))
            pack.Name = pack.Id;
        if (string.IsNullOrWhiteSpace(pack.Version))
            pack.Version = "1.0.0";
        pack.Capabilities ??= new();
        pack.PhonoRules ??= new();
        pack.OrthographyRenderers ??= new();
        pack.ValidationRules ??= new();
        pack.Actions ??= new();
        return pack;
    }

    public static string SerializePack(ClPluginPack pack) =>
        JsonSerializer.Serialize(pack, ProjectFactory.JsonOptions);

    public static ClPluginPack CreateStarterPack(string name = "Community Sound & Lexicon Pack")
    {
        return new ClPluginPack
        {
            SchemaVersion = 2,
            Id = "community.nasal-lenition-pack",
            Name = name,
            Version = "1.1.0",
            Author = "Conlang Builder Studio",
            Description = "Cross-platform .clplugin.json pack adding a pipeline phonology rule, scientific romanization renderer, custom Diagnostics Bar validator, and one-click cognate injector.",
            Capabilities = ["PipelinePhonoRule", "PipelineOrthography", "ProjectValidator", "UnifiedProjectWrite", "OutputFiles"],
            PhonoRules =
            [
                new ClPluginPhonoRuleSpec
                {
                    Id = "pack-nasal-place-assimilation",
                    Name = "Nasal Place Assimilation (Pack)",
                    Description = "Assimilates /n/ to [m] before bilabials and [ŋ] before velars.",
                    Enabled = true,
                    Steps =
                    [
                        new PhonologyRuleSpec { Name = "Bilabial Assimilation", Target = "n", Replacement = "m", NextPhone = "[place=bilabial]", Enabled = true },
                        new PhonologyRuleSpec { Name = "Velar Assimilation", Target = "n", Replacement = "ŋ", NextPhone = "[place=velar]", Enabled = true }
                    ]
                }
            ],
            OrthographyRenderers =
            [
                new ClPluginOrthographyRendererSpec
                {
                    Id = "pack-americanist-orth",
                    Name = "Americanist / Academic Romanization (Pack)",
                    Description = "Renders postalveolars and velar nasals as š, ž, č, ñ with project rule fallback.",
                    Enabled = true,
                    FallbackToProjectRules = true,
                    Mappings =
                    [
                        new OrthRuleEntry { Phone = "ʃ", Grapheme = "š", Enabled = true },
                        new OrthRuleEntry { Phone = "ʒ", Grapheme = "ž", Enabled = true },
                        new OrthRuleEntry { Phone = "tʃ", Grapheme = "č", Enabled = true },
                        new OrthRuleEntry { Phone = "ŋ", Grapheme = "ñ", Enabled = true },
                        new OrthRuleEntry { Phone = "ɲ", Grapheme = "ñ", Enabled = true }
                    ]
                }
            ],
            ValidationRules =
            [
                new ClPluginValidationRuleSpec
                {
                    Id = "pack-no-double-spaces-ur",
                    Name = "Disallow Double Spaces / Empty Tokens in UR",
                    Description = "Flags lexemes whose UR contains accidental multi-space gaps.",
                    Severity = "warning",
                    Subsystem = "Phonology",
                    Enabled = true,
                    Scope = "lexemes",
                    TargetField = "ur",
                    MatchRegex = "  +",
                    MustMatch = false,
                    MessageTemplate = "Lexeme \"{lemma}\" UR contains extra consecutive whitespace."
                }
            ],
            Actions =
            [
                new ClPluginActionSpec
                {
                    ActionId = "install-nasal-pack",
                    Title = "Install Assimilation Rule & Cognates",
                    Category = "Mutate",
                    Description = "Adds bilabial/velar nasal assimilation rules and 2 test compound stems (staged for Diff Preview & Undo).",
                    EnablePackPhonoRules = true,
                    PhonologyRules =
                    [
                        new PhonologyRuleSpec { Name = "Pack: n → m / __bilabial", Target = "n", Replacement = "m", NextPhone = "[place=bilabial]", Enabled = true }
                    ],
                    Lexemes =
                    [
                        new LexemeEntry { Lemma = "sunfire", Pos = "N", UR = "s a n p a", Gloss = "sunfire" },
                        new LexemeEntry { Lemma = "stonewall", Pos = "N", UR = "s a n k a", Gloss = "stonewall" }
                    ],
                    OutputFileName = "pack-install-notes.md",
                    OutputContent = "# Community Nasal Pack\n\nStaged nasal place assimilation and two test roots (`sunfire`, `stonewall`)."
                }
            ]
        };
    }

    public static IReadOnlyList<ClPluginPack> CreateSamplePacks() =>
    [
        CreateStarterPack(),
        new ClPluginPack
        {
            SchemaVersion = 2,
            Id = "community.romance-lenition-pack",
            Name = "Romance Lenition Pack",
            Version = "1.0.0",
            Author = "the.Conlanger Sample Library",
            Description = "Intervocalic stop voicing and spirantization rules inspired by Western Romance lenition (p/t/k -> b/d/g and b/d -> v/ð between vowels).",
            Capabilities = ["PipelinePhonoRule", "ProjectValidator", "UnifiedProjectWrite", "OutputFiles"],
            PhonoRules =
            [
                new ClPluginPhonoRuleSpec
                {
                    Id = "pack-romance-intervocalic-lenition",
                    Name = "Intervocalic Voicing & Spirantization (Pack)",
                    Description = "Applies Western Romance lenition (p/t/k -> b/d/g, b -> v, d -> ð) between vowels.",
                    Enabled = true,
                    Steps =
                    [
                        new PhonologyRuleSpec { Name = "Intervocalic b -> v", Target = "b", Replacement = "v", PrevPhone = "V", NextPhone = "V", Enabled = true },
                        new PhonologyRuleSpec { Name = "Intervocalic d -> ð", Target = "d", Replacement = "ð", PrevPhone = "V", NextPhone = "V", Enabled = true },
                        new PhonologyRuleSpec { Name = "Intervocalic p -> b", Target = "p", Replacement = "b", PrevPhone = "V", NextPhone = "V", Enabled = true },
                        new PhonologyRuleSpec { Name = "Intervocalic t -> d", Target = "t", Replacement = "d", PrevPhone = "V", NextPhone = "V", Enabled = true },
                        new PhonologyRuleSpec { Name = "Intervocalic k -> g", Target = "k", Replacement = "g", PrevPhone = "V", NextPhone = "V", Enabled = true }
                    ]
                }
            ],
            ValidationRules =
            [
                new ClPluginValidationRuleSpec
                {
                    Id = "pack-romance-voiceless-vv",
                    Name = "Check Unlenited Intervocalic Stops",
                    Description = "Notes lexemes containing voiceless stops p, t, or k between vowels.",
                    Severity = "warning",
                    Subsystem = "Phonology",
                    Enabled = true,
                    Scope = "lexemes",
                    TargetField = "ur",
                    MatchRegex = "[aeiou][ptk][aeiou]",
                    MustMatch = false,
                    MessageTemplate = "Lexeme \"{lemma}\" contains an intervocalic voiceless stop candidate for lenition."
                }
            ],
            Actions =
            [
                new ClPluginActionSpec
                {
                    ActionId = "install-romance-lenition",
                    Title = "Stage Lenition Rules & Latinate Roots",
                    Category = "Mutate",
                    Description = "Stages Romance lenition diachronic rules and two sample roots (vita, lupa) for Diff Preview & Undo.",
                    EnablePackPhonoRules = true,
                    DiachronicRules =
                    [
                        new DiachronicRuleSpec { Name = "Western Romance: p -> b / V__V", Era = "Late Latin Lenition", Target = "p", Replacement = "b", PrevPhone = "V", NextPhone = "V", Enabled = true },
                        new DiachronicRuleSpec { Name = "Western Romance: t -> d / V__V", Era = "Late Latin Lenition", Target = "t", Replacement = "d", PrevPhone = "V", NextPhone = "V", Enabled = true },
                        new DiachronicRuleSpec { Name = "Western Romance: k -> g / V__V", Era = "Late Latin Lenition", Target = "k", Replacement = "g", PrevPhone = "V", NextPhone = "V", Enabled = true }
                    ],
                    Lexemes =
                    [
                        new LexemeEntry { Lemma = "life", Pos = "N", UR = "w i t a", ProtoUR = "w i t a", Gloss = "life", Etymology = "Sample Latinate root" },
                        new LexemeEntry { Lemma = "wolf", Pos = "N", UR = "l u p a", ProtoUR = "l u p a", Gloss = "she-wolf", Etymology = "Sample Latinate root" }
                    ],
                    OutputFileName = "romance-lenition-notes.md",
                    OutputContent = "# Romance Lenition Pack\n\nStaged intervocalic lenition rules and two sample Latinate roots (`life`, `wolf`)."
                }
            ]
        },
        new ClPluginPack
        {
            SchemaVersion = 2,
            Id = "community.vowel-harmony-pack",
            Name = "Front/Back Vowel Harmony Pack",
            Version = "1.0.0",
            Author = "the.Conlanger Sample Library",
            Description = "Adds front/back vowel harmony pipeline rules assimilating suffix vowels to the preceding vowel class (Finnish/Turkish style).",
            Capabilities = ["PipelinePhonoRule", "UnifiedProjectWrite", "OutputFiles"],
            PhonoRules =
            [
                new ClPluginPhonoRuleSpec
                {
                    Id = "pack-front-back-harmony",
                    Name = "Front/Back Vowel Harmony (Pack)",
                    Description = "Harmonizes /a/ -> [e] after front vowels and /e/ -> [a] after back vowels.",
                    Enabled = true,
                    Steps =
                    [
                        new PhonologyRuleSpec { Name = "Front Harmony: a -> e / V[front]C*__", Target = "a", Replacement = "e", PrevPhone = "[backness=front]", Enabled = true },
                        new PhonologyRuleSpec { Name = "Back Harmony: e -> a / V[back]C*__", Target = "e", Replacement = "a", PrevPhone = "[backness=back]", Enabled = true }
                    ]
                }
            ],
            Actions =
            [
                new ClPluginActionSpec
                {
                    ActionId = "install-vowel-harmony",
                    Title = "Stage Vowel Harmony Rules & Harmonic Stems",
                    Category = "Mutate",
                    Description = "Adds front/back harmony phonology rules and two sample harmonic roots (house, language) for Diff Preview & Undo.",
                    EnablePackPhonoRules = true,
                    PhonologyRules =
                    [
                        new PhonologyRuleSpec { Name = "Harmony: a -> e / [backness=front]__", Target = "a", Replacement = "e", PrevPhone = "[backness=front]", Enabled = true },
                        new PhonologyRuleSpec { Name = "Harmony: e -> a / [backness=back]__", Target = "e", Replacement = "a", PrevPhone = "[backness=back]", Enabled = true }
                    ],
                    Lexemes =
                    [
                        new LexemeEntry { Lemma = "house", Pos = "N", UR = "t a l o", Gloss = "house (back harmonic stem)" },
                        new LexemeEntry { Lemma = "tongue", Pos = "N", UR = "k e l i", Gloss = "tongue (front harmonic stem)" }
                    ],
                    OutputFileName = "vowel-harmony-notes.md",
                    OutputContent = "# Vowel Harmony Pack\n\nStaged front/back harmony rules and two test stems (`house`, `tongue`)."
                }
            ]
        },
        new ClPluginPack
        {
            SchemaVersion = 2,
            Id = "community.semitic-template-pack",
            Name = "Semitic Triconsonantal Template Pack",
            Version = "1.0.0",
            Author = "the.Conlanger Sample Library",
            Description = "Adds non-linear C1-C2-C3 root-and-pattern verbal templates (Past, Present, Passive) with two triconsonantal sample roots.",
            Capabilities = ["ProjectValidator", "UnifiedProjectWrite", "OutputFiles"],
            ValidationRules =
            [
                new ClPluginValidationRuleSpec
                {
                    Id = "pack-require-gloss",
                    Name = "Encourage Lexeme Glosses",
                    Description = "Flags dictionary entries that do not yet have an English gloss.",
                    Severity = "warning",
                    Subsystem = "Morphology",
                    Enabled = true,
                    Scope = "lexemes",
                    TargetField = "gloss",
                    MatchRegex = "\\S+",
                    MustMatch = true,
                    MessageTemplate = "Lexeme \"{lemma}\" is missing a dictionary gloss."
                }
            ],
            Actions =
            [
                new ClPluginActionSpec
                {
                    ActionId = "install-semitic-templates",
                    Title = "Stage C1-C2-C3 Verbal Templates & Roots",
                    Category = "Mutate",
                    Description = "Stages Past, Present, and Passive root-and-pattern templates plus sample roots (k-t-b, d-r-s).",
                    Affixes =
                    [
                        new AffixEntry { Name = "Template Past (CaCaCa)", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "C1 a C2 a C3 a", IsPrefix = false, AffixType = AffixType.Template, Enabled = true },
                        new AffixEntry { Name = "Template Present (jaCCuC)", Pos = "V", FeatureName = "Tense", FeatureValue = "Pres", Affix = "j a C1 C2 u C3", IsPrefix = false, AffixType = AffixType.Template, Enabled = true },
                        new AffixEntry { Name = "Template Passive (CuCiCa)", Pos = "V", FeatureName = "Voice", FeatureValue = "Pass", Affix = "C1 u C2 i C3 a", IsPrefix = false, AffixType = AffixType.Template, Enabled = true }
                    ],
                    Lexemes =
                    [
                        new LexemeEntry { Lemma = "write", Pos = "V", UR = "k t b", Gloss = "write (triconsonantal root)" },
                        new LexemeEntry { Lemma = "study", Pos = "V", UR = "d r s", Gloss = "study (triconsonantal root)" }
                    ],
                    OutputFileName = "semitic-template-notes.md",
                    OutputContent = "# Semitic Triconsonantal Template Pack\n\nStaged CaCaCa / jaCCuC / CuCiCa templates and sample roots (`k-t-b`, `d-r-s`)."
                }
            ]
        }
    ];

    public static IReadOnlyList<IPhonoRule> CreatePhonoRules(ClPluginPack pack)
    {
        var rules = new List<IPhonoRule>();
        foreach (var spec in pack.PhonoRules)
        {
            if (string.IsNullOrWhiteSpace(spec.Id)) continue;
            var stepsCopy = spec.Steps.Select(s => new PhonologyRuleSpec
            {
                Name = s.Name,
                Target = s.Target,
                Replacement = s.Replacement,
                PrevPhone = s.PrevPhone,
                NextPhone = s.NextPhone,
                Condition = s.Condition,
                Enabled = s.Enabled
            }).ToList();

            rules.Add(new BuiltInPhonoRule(
                spec.Id,
                string.IsNullOrWhiteSpace(spec.Name) ? spec.Id : spec.Name,
                spec.Description ?? "",
                (phones, project, stressed) =>
                {
                    IReadOnlyList<string> cur = phones;
                    foreach (var step in stepsCopy)
                        cur = PhonologyEngine.ApplyRule(cur, step, project, stressed);
                    return cur;
                })
            {
                Enabled = spec.Enabled
            });
        }
        return rules;
    }

    public static (PluginResult Result, string? OutputFileName, string? OutputContent) ExecutePackAction(
        ClPluginPack pack,
        ClPluginActionSpec action,
        LanguageProject project)
    {
        var next = ProjectFactory.FromJson(ProjectFactory.ToJson(project));
        var addedParts = new List<string>();

        int phAdded = 0;
        foreach (var ph in action.Phonemes)
        {
            if (string.IsNullOrWhiteSpace(ph.Symbol)) continue;
            if (!next.Phonemes.Any(x => string.Equals(x.Symbol, ph.Symbol, StringComparison.Ordinal) && string.Equals(x.Type, ph.Type, StringComparison.OrdinalIgnoreCase)))
            {
                next.Phonemes.Add(ProjectFactory.CreatePhoneme(ph.Symbol, string.IsNullOrWhiteSpace(ph.Type) ? "C" : ph.Type));
                phAdded++;
            }
        }
        if (phAdded > 0) addedParts.Add($"+{phAdded} phoneme(s)");

        int prAdded = 0;
        foreach (var pr in action.PhonologyRules)
        {
            if (string.IsNullOrWhiteSpace(pr.Name) && string.IsNullOrWhiteSpace(pr.Target)) continue;
            if (!next.PhonologyRules.Any(x => string.Equals(x.Name, pr.Name, StringComparison.OrdinalIgnoreCase) && x.Target == pr.Target && x.Replacement == pr.Replacement))
            {
                next.PhonologyRules.Add(new PhonologyRuleSpec
                {
                    Name = pr.Name,
                    Target = pr.Target,
                    Replacement = pr.Replacement,
                    PrevPhone = pr.PrevPhone,
                    NextPhone = pr.NextPhone,
                    Condition = pr.Condition,
                    Enabled = pr.Enabled
                });
                prAdded++;
            }
        }
        if (prAdded > 0) addedParts.Add($"+{prAdded} phonology rule(s)");

        int drAdded = 0;
        foreach (var dr in action.DiachronicRules)
        {
            if (string.IsNullOrWhiteSpace(dr.Name) && string.IsNullOrWhiteSpace(dr.Target)) continue;
            if (!next.DiachronicRules.Any(x => string.Equals(x.Name, dr.Name, StringComparison.OrdinalIgnoreCase) && x.Target == dr.Target))
            {
                next.DiachronicRules.Add(new DiachronicRuleSpec
                {
                    Name = dr.Name,
                    Era = dr.Era,
                    Target = dr.Target,
                    Replacement = dr.Replacement,
                    PrevPhone = dr.PrevPhone,
                    NextPhone = dr.NextPhone,
                    Condition = dr.Condition,
                    Enabled = dr.Enabled
                });
                drAdded++;
            }
        }
        if (drAdded > 0) addedParts.Add($"+{drAdded} diachronic rule(s)");

        int orAdded = 0;
        foreach (var or in action.OrthographyRules)
        {
            if (string.IsNullOrWhiteSpace(or.Phone)) continue;
            if (!next.OrthographyRules.Any(x => x.Phone == or.Phone && x.PrevContext == or.PrevContext && x.NextContext == or.NextContext))
            {
                next.OrthographyRules.Add(new OrthRuleEntry
                {
                    Phone = or.Phone,
                    Grapheme = or.Grapheme,
                    PrevContext = or.PrevContext,
                    NextContext = or.NextContext,
                    Enabled = or.Enabled
                });
                orAdded++;
            }
        }
        if (orAdded > 0) addedParts.Add($"+{orAdded} orthography rule(s)");

        int afxAdded = 0;
        foreach (var afx in action.Affixes)
        {
            if (string.IsNullOrWhiteSpace(afx.Name)) continue;
            if (!next.Affixes.Any(x => string.Equals(x.Name, afx.Name, StringComparison.OrdinalIgnoreCase) && string.Equals(x.Pos, afx.Pos, StringComparison.OrdinalIgnoreCase)))
            {
                next.Affixes.Add(new AffixEntry
                {
                    Name = afx.Name,
                    Pos = afx.Pos,
                    FeatureName = afx.FeatureName,
                    FeatureValue = afx.FeatureValue,
                    Affix = afx.Affix,
                    IsPrefix = afx.IsPrefix,
                    AffixType = afx.AffixType,
                    Condition = afx.Condition,
                    Enabled = afx.Enabled
                });
                afxAdded++;
            }
        }
        if (afxAdded > 0) addedParts.Add($"+{afxAdded} affix(es)");

        int lexAdded = 0;
        foreach (var lex in action.Lexemes)
        {
            if (string.IsNullOrWhiteSpace(lex.Lemma)) continue;
            if (!next.Lexemes.Any(x => string.Equals(x.Lemma, lex.Lemma, StringComparison.OrdinalIgnoreCase) && string.Equals(x.Pos, lex.Pos, StringComparison.OrdinalIgnoreCase)))
            {
                next.Lexemes.Add(new LexemeEntry
                {
                    Lemma = lex.Lemma,
                    Pos = lex.Pos,
                    UR = lex.UR,
                    Gloss = lex.Gloss,
                    Etymology = lex.Etymology,
                    LexClass = lex.LexClass,
                    Spelling = lex.Spelling,
                    ProtoUR = lex.ProtoUR
                });
                lexAdded++;
            }
        }
        if (lexAdded > 0) addedParts.Add($"+{lexAdded} lexeme(s)");

        int glyphAdded = 0;
        foreach (var kv in action.WritingSystemGlyphs)
        {
            if (string.IsNullOrWhiteSpace(kv.Key) || kv.Value is null) continue;
            next.WritingSystem.Glyphs[kv.Key] = kv.Value;
            glyphAdded++;
        }
        if (glyphAdded > 0) addedParts.Add($"+{glyphAdded} glyph(s)");

        int wsUpdated = 0;
        if (action.WritingSystemSettings is { } ws)
        {
            if (!string.IsNullOrWhiteSpace(ws.Name) && !string.Equals(ws.Name.Trim(), next.WritingSystem.Name, StringComparison.Ordinal))
            {
                next.WritingSystem.Name = ws.Name.Trim();
                wsUpdated++;
            }
            if (ws.FlowDirection.HasValue && ws.FlowDirection.Value != next.WritingSystem.FlowDirection)
            {
                next.WritingSystem.FlowDirection = ws.FlowDirection.Value;
                wsUpdated++;
            }
            if (ws.CursiveBonding.HasValue && ws.CursiveBonding.Value != next.WritingSystem.CursiveBonding)
            {
                next.WritingSystem.CursiveBonding = ws.CursiveBonding.Value;
                wsUpdated++;
            }
            if (ws.ContextualVariants.HasValue && ws.ContextualVariants.Value != next.WritingSystem.ContextualVariants)
            {
                next.WritingSystem.ContextualVariants = ws.ContextualVariants.Value;
                wsUpdated++;
            }
            if (ws.GlyphScale is > 0 && Math.Abs(ws.GlyphScale.Value - next.WritingSystem.glyphScaleSafe()) > 0.0001)
            {
                next.WritingSystem.GlyphScale = ws.GlyphScale.Value;
                wsUpdated++;
            }
            foreach (var fr in ws.FeaturicRules ?? [])
            {
                if (string.IsNullOrWhiteSpace(fr.Id) && string.IsNullOrWhiteSpace(fr.Name)) continue;
                if (!next.WritingSystem.FeaturicRules.Any(x => string.Equals(x.Id, fr.Id, StringComparison.OrdinalIgnoreCase)))
                {
                    next.WritingSystem.FeaturicRules.Add(new FeaturicAssemblyRule
                    {
                        Id = fr.Id,
                        Name = fr.Name,
                        TargetGlyphId = fr.TargetGlyphId,
                        ContextPosition = fr.ContextPosition,
                        ContextGlyphId = fr.ContextGlyphId,
                        AppendSvgPath = fr.AppendSvgPath,
                        OffsetX = fr.OffsetX,
                        OffsetY = fr.OffsetY,
                        Enabled = fr.Enabled
                    });
                    wsUpdated++;
                }
            }
        }
        if (wsUpdated > 0) addedParts.Add($"updated {wsUpdated} writing system setting(s)");

        if (action.EnablePackPhonoRules)
        {
            int pipeEnabled = 0;
            foreach (var r in pack.PhonoRules)
            {
                if (!string.IsNullOrWhiteSpace(r.Id) &&
                    !next.Pipeline.EnabledPhonoPluginRules.Contains(r.Id, StringComparer.OrdinalIgnoreCase))
                {
                    next.Pipeline.EnabledPhonoPluginRules.Add(r.Id);
                    pipeEnabled++;
                }
            }
            if (pipeEnabled > 0) addedParts.Add($"enabled {pipeEnabled} pipeline rule(s)");
        }

        if (!string.IsNullOrWhiteSpace(action.ActivateOrthographyRendererId) &&
            !string.Equals(action.ActivateOrthographyRendererId, next.Pipeline.OrthographyRendererId, StringComparison.OrdinalIgnoreCase))
        {
            next.Pipeline.OrthographyRendererId = action.ActivateOrthographyRendererId;
            addedParts.Add($"selected orthography \"{action.ActivateOrthographyRendererId}\"");
        }

        ProjectFactory.SyncLegacyLists(next);

        string summary = addedParts.Count > 0
            ? string.Join(", ", addedParts)
            : "All pack entries were already present in this project.";

        string? modJson = addedParts.Count > 0 ? ProjectFactory.ToJson(next) : null;
        string? outName = !string.IsNullOrWhiteSpace(action.OutputFileName) ? action.OutputFileName : null;
        string? outContent = !string.IsNullOrWhiteSpace(action.OutputContent)
            ? action.OutputContent
            : (addedParts.Count > 0
                ? new StringBuilder()
                    .AppendLine($"# {pack.Name} ({action.Title})")
                    .AppendLine()
                    .AppendLine($"Summary: {summary}")
                    .ToString()
                : null);

        return (new PluginResult(true, $"{pack.Name}: {summary}", modJson, summary), outName, outContent);
    }

    private static double glyphScaleSafe(this WritingSystemConfig ws) => ws.GlyphScale;

    public static IReadOnlyList<IOrthographyRenderer> CreateOrthographyRenderers(ClPluginPack pack)
    {
        var list = new List<IOrthographyRenderer>();
        foreach (var spec in pack.OrthographyRenderers ?? [])
        {
            if (string.IsNullOrWhiteSpace(spec.Id) || !spec.Enabled) continue;
            list.Add(new PackOrthographyRenderer(spec));
        }
        return list;
    }

    public static IReadOnlyList<IProjectValidator> CreateValidators(ClPluginPack pack)
    {
        if (pack.ValidationRules is null || pack.ValidationRules.Count == 0)
            return Array.Empty<IProjectValidator>();
        return [new PackProjectValidator(pack.Id, pack.Name, pack.ValidationRules)];
    }

    public static IReadOnlyList<DiagnosticIssue> EvaluateValidationRules(
        LanguageProject project,
        IEnumerable<ClPluginValidationRuleSpec> rules)
    {
        var issues = new List<DiagnosticIssue>();
        foreach (var rule in rules)
        {
            if (!rule.Enabled) continue;
            var severity = string.Equals(rule.Severity, "error", StringComparison.OrdinalIgnoreCase)
                ? DiagnosticSeverity.Error
                : DiagnosticSeverity.Warning;
            string subsystem = string.IsNullOrWhiteSpace(rule.Subsystem) ? "Plugin" : rule.Subsystem;

            Regex? regex = null;
            if (!string.IsNullOrWhiteSpace(rule.MatchRegex))
            {
                try
                {
                    regex = new Regex(rule.MatchRegex);
                }
                catch
                {
                    issues.Add(new(DiagnosticSeverity.Warning, "Plugin",
                        $"Plugin validation rule \"{rule.Name}\" has invalid regex \"{rule.MatchRegex}\"."));
                    continue;
                }
            }

            string scope = (rule.Scope ?? "lexemes").Trim().ToLowerInvariant();
            string field = (rule.TargetField ?? "ur").Trim().ToLowerInvariant();

            if (scope == "lexemes")
            {
                int matchCount = 0;
                foreach (var lex in project.Lexemes)
                {
                    string val = field switch
                    {
                        "lemma" => lex.Lemma ?? "",
                        "spelling" => lex.Spelling ?? "",
                        "gloss" => lex.Gloss ?? "",
                        "pos" => lex.Pos ?? "",
                        _ => lex.UR ?? ""
                    };
                    if (regex is not null)
                    {
                        bool hit = regex.IsMatch(val);
                        if (hit) matchCount++;
                        bool failed = rule.MustMatch ? !hit : hit;
                        if (failed && rule.MinCount is null && rule.MaxCount is null)
                        {
                            string tpl = string.IsNullOrWhiteSpace(rule.MessageTemplate)
                                ? $"{(string.IsNullOrWhiteSpace(rule.Name) ? rule.Id : rule.Name)}: Lexeme \"{{lemma}}\" (/{{ur}}/) failed check on {field}."
                                : rule.MessageTemplate;
                            issues.Add(new(severity, subsystem, FormatTemplate(tpl, new()
                            {
                                ["ruleName"] = string.IsNullOrWhiteSpace(rule.Name) ? rule.Id : rule.Name,
                                ["lemma"] = lex.Lemma ?? "",
                                ["ur"] = lex.UR ?? "",
                                ["pos"] = lex.Pos ?? "",
                                ["gloss"] = lex.Gloss ?? "",
                                ["spelling"] = lex.Spelling ?? "",
                                ["value"] = val
                            })));
                        }
                    }
                    else
                    {
                        matchCount++;
                    }
                }
                if (rule.MinCount.HasValue && matchCount < rule.MinCount.Value)
                {
                    string tpl = string.IsNullOrWhiteSpace(rule.MessageTemplate)
                        ? $"{rule.Name}: Expected at least {rule.MinCount.Value} matching lexeme(s), found {matchCount}."
                        : rule.MessageTemplate;
                    issues.Add(new(severity, subsystem, FormatTemplate(tpl, new() { ["ruleName"] = rule.Name, ["value"] = matchCount.ToString() })));
                }
                if (rule.MaxCount.HasValue && matchCount > rule.MaxCount.Value)
                {
                    string tpl = string.IsNullOrWhiteSpace(rule.MessageTemplate)
                        ? $"{rule.Name}: Expected at most {rule.MaxCount.Value} matching lexeme(s), found {matchCount}."
                        : rule.MessageTemplate;
                    issues.Add(new(severity, subsystem, FormatTemplate(tpl, new() { ["ruleName"] = rule.Name, ["value"] = matchCount.ToString() })));
                }
            }
            else if (scope == "phonemes")
            {
                int matchCount = 0;
                foreach (var p in project.Phonemes)
                {
                    string val = field == "type" ? (p.Type ?? "") : (p.Symbol ?? "");
                    if (regex is not null)
                    {
                        bool hit = regex.IsMatch(val);
                        if (hit) matchCount++;
                        bool failed = rule.MustMatch ? !hit : hit;
                        if (failed && rule.MinCount is null && rule.MaxCount is null)
                        {
                            string tpl = string.IsNullOrWhiteSpace(rule.MessageTemplate)
                                ? $"{rule.Name}: Phoneme \"{p.Symbol}\" ({p.Type}) triggered rule."
                                : rule.MessageTemplate;
                            issues.Add(new(severity, subsystem, FormatTemplate(tpl, new()
                            {
                                ["ruleName"] = rule.Name,
                                ["symbol"] = p.Symbol ?? "",
                                ["type"] = p.Type ?? "",
                                ["value"] = val
                            })));
                        }
                    }
                    else
                    {
                        matchCount++;
                    }
                }
                if (rule.MinCount.HasValue && matchCount < rule.MinCount.Value)
                    issues.Add(new(severity, subsystem, $"{rule.Name}: Expected at least {rule.MinCount.Value} phoneme(s), found {matchCount}."));
                if (rule.MaxCount.HasValue && matchCount > rule.MaxCount.Value)
                    issues.Add(new(severity, subsystem, $"{rule.Name}: Expected at most {rule.MaxCount.Value} phoneme(s), found {matchCount}."));
            }
            else if (scope == "orthography")
            {
                foreach (var r in project.OrthographyRules.Where(x => x.Enabled))
                {
                    string val = field == "phone" ? (r.Phone ?? "") : (r.Grapheme ?? "");
                    if (regex is not null)
                    {
                        bool hit = regex.IsMatch(val);
                        if (rule.MustMatch ? !hit : hit)
                        {
                            string tpl = string.IsNullOrWhiteSpace(rule.MessageTemplate)
                                ? $"{rule.Name}: Orthography mapping \"{r.Phone} → {r.Grapheme}\" failed check."
                                : rule.MessageTemplate;
                            issues.Add(new(severity, subsystem, FormatTemplate(tpl, new()
                            {
                                ["ruleName"] = rule.Name,
                                ["phone"] = r.Phone ?? "",
                                ["grapheme"] = r.Grapheme ?? "",
                                ["value"] = val
                            })));
                        }
                    }
                }
            }
            else if (scope == "writingsystem")
            {
                int glyphCount = project.WritingSystem?.Glyphs.Count ?? 0;
                if (rule.MinCount.HasValue && glyphCount < rule.MinCount.Value)
                    issues.Add(new(severity, subsystem, $"{rule.Name}: Expected at least {rule.MinCount.Value} glyph(s), found {glyphCount}."));
                if (regex is not null && project.WritingSystem is not null)
                {
                    string val = field == "flowdirection" ? project.WritingSystem.FlowDirection.ToString() : project.WritingSystem.Name;
                    bool hit = regex.IsMatch(val);
                    if (rule.MustMatch ? !hit : hit)
                        issues.Add(new(severity, subsystem, $"{rule.Name}: WritingSystem \"{val}\" failed check."));
                }
            }
            else
            {
                int countVal = field switch
                {
                    "lexemecount" => project.Lexemes.Count,
                    "phonemecount" => project.Phonemes.Count,
                    "rulecount" => project.PhonologyRules.Count,
                    "glyphcount" => project.WritingSystem?.Glyphs.Count ?? 0,
                    _ => project.Lexemes.Count
                };
                if (rule.MinCount.HasValue && countVal < rule.MinCount.Value)
                    issues.Add(new(severity, subsystem, $"{rule.Name}: {field} ({countVal}) is below {rule.MinCount.Value}."));
                if (rule.MaxCount.HasValue && countVal > rule.MaxCount.Value)
                    issues.Add(new(severity, subsystem, $"{rule.Name}: {field} ({countVal}) exceeds {rule.MaxCount.Value}."));
                if (regex is not null)
                {
                    string val = field switch
                    {
                        "wordorder" => project.WordOrder.ToString(),
                        "stresspattern" => project.StressPattern.ToString(),
                        "clausetemplate" => project.ClauseTemplate.ToString(),
                        _ => project.Name
                    };
                    bool hit = regex.IsMatch(val);
                    if (rule.MustMatch ? !hit : hit)
                        issues.Add(new(severity, subsystem, $"{rule.Name}: Project {field} (\"{val}\") failed check."));
                }
            }
        }
        return issues;
    }

    private static string FormatTemplate(string template, Dictionary<string, string> vars)
    {
        string result = template;
        foreach (var kv in vars)
            result = Regex.Replace(result, $@"\{{{Regex.Escape(kv.Key)}\}}", kv.Value ?? "", RegexOptions.IgnoreCase);
        return result;
    }

    public static ClPluginPack BuildPackFromProject(LanguageProject project, PackBuilderOptions options)
    {
        string slug = Regex.Replace((options.PackId is { Length: > 0 } ? options.PackId : $"pack.{project.Name}").ToLowerInvariant(), @"[^a-z0-9.-]+", "-").Trim('-');
        if (string.IsNullOrWhiteSpace(slug)) slug = "pack.custom";
        string cleanId = string.IsNullOrWhiteSpace(options.PackId) ? slug : options.PackId.Trim();
        string cleanName = string.IsNullOrWhiteSpace(options.PackName) ? $"{project.Name} Sound & Script Pack" : options.PackName.Trim();
        string actionSlug = Regex.Replace(cleanId.ToLowerInvariant(), @"[^a-z0-9-]+", "-");

        var phonemeKeys = options.PhonemeKeys.ToHashSet(StringComparer.Ordinal);
        var phonemes = project.Phonemes
            .Where(p => phonemeKeys.Contains($"{p.Type}:{p.Symbol}"))
            .Select(p => ProjectFactory.FromJson(ProjectFactory.ToJson(new LanguageProject { Phonemes = [p] })).Phonemes[0])
            .ToList();

        var phonoRulesList = options.PhonologyRuleIndices
            .Where(i => i >= 0 && i < project.PhonologyRules.Count)
            .Select(i => project.PhonologyRules[i])
            .Select(r => new PhonologyRuleSpec
            {
                Name = r.Name,
                Target = r.Target,
                Replacement = r.Replacement,
                PrevPhone = r.PrevPhone,
                NextPhone = r.NextPhone,
                Condition = r.Condition,
                Enabled = r.Enabled
            })
            .ToList();

        var diachronicList = options.DiachronicRuleIndices
            .Where(i => i >= 0 && i < project.DiachronicRules.Count)
            .Select(i => project.DiachronicRules[i])
            .Select(r => new DiachronicRuleSpec
            {
                Name = r.Name,
                Era = r.Era,
                Target = r.Target,
                Replacement = r.Replacement,
                PrevPhone = r.PrevPhone,
                NextPhone = r.NextPhone,
                Condition = r.Condition,
                Enabled = r.Enabled
            })
            .ToList();

        var orthList = options.OrthographyRuleIndices
            .Where(i => i >= 0 && i < project.OrthographyRules.Count)
            .Select(i => project.OrthographyRules[i])
            .Select(r => new OrthRuleEntry
            {
                Phone = r.Phone,
                Grapheme = r.Grapheme,
                PrevContext = r.PrevContext,
                NextContext = r.NextContext,
                Enabled = r.Enabled
            })
            .ToList();

        var affixList = options.AffixIndices
            .Where(i => i >= 0 && i < project.Affixes.Count)
            .Select(i => project.Affixes[i])
            .Select(a => new AffixEntry
            {
                Name = a.Name,
                Pos = a.Pos,
                FeatureName = a.FeatureName,
                FeatureValue = a.FeatureValue,
                Affix = a.Affix,
                IsPrefix = a.IsPrefix,
                AffixType = a.AffixType,
                Condition = a.Condition,
                Enabled = a.Enabled
            })
            .ToList();

        var lexKeys = options.LexemeKeys.ToHashSet(StringComparer.OrdinalIgnoreCase);
        var lexList = project.Lexemes
            .Where(l => lexKeys.Contains($"{l.Pos}:{l.Lemma}"))
            .Select(l => new LexemeEntry
            {
                Lemma = l.Lemma,
                Pos = l.Pos,
                UR = l.UR,
                Gloss = l.Gloss,
                Etymology = l.Etymology,
                LexClass = l.LexClass,
                Spelling = l.Spelling,
                ProtoUR = l.ProtoUR
            })
            .ToList();

        var glyphs = new Dictionary<string, GlyphDefinition>(StringComparer.OrdinalIgnoreCase);
        foreach (var gid in options.GlyphIds)
        {
            if (project.WritingSystem.Glyphs.TryGetValue(gid, out var g))
                glyphs[gid] = g;
        }

        ClPluginWritingSystemOverlaySpec? wsSettings = null;
        if (options.IncludeWritingSystemSettings || options.IncludeFeaturicRules)
        {
            wsSettings = new ClPluginWritingSystemOverlaySpec
            {
                Name = options.IncludeWritingSystemSettings ? project.WritingSystem.Name : null,
                FlowDirection = options.IncludeWritingSystemSettings ? project.WritingSystem.FlowDirection : null,
                CursiveBonding = options.IncludeWritingSystemSettings ? project.WritingSystem.CursiveBonding : null,
                ContextualVariants = options.IncludeWritingSystemSettings ? project.WritingSystem.ContextualVariants : null,
                GlyphScale = options.IncludeWritingSystemSettings ? project.WritingSystem.GlyphScale : null,
                FeaturicRules = options.IncludeFeaturicRules ? project.WritingSystem.FeaturicRules.ToList() : new()
            };
        }

        var packPhonoRules = new List<ClPluginPhonoRuleSpec>();
        if (options.ExportPhonoRulesAsPipelineHook && phonoRulesList.Count > 0)
        {
            packPhonoRules.Add(new ClPluginPhonoRuleSpec
            {
                Id = $"{actionSlug}-phono-pipeline",
                Name = $"{cleanName} Phonology",
                Description = $"{phonoRulesList.Count} rule(s) packaged from {project.Name}.",
                Enabled = true,
                Steps = phonoRulesList.Select(r => new PhonologyRuleSpec
                {
                    Name = r.Name,
                    Target = r.Target,
                    Replacement = r.Replacement,
                    PrevPhone = r.PrevPhone,
                    NextPhone = r.NextPhone,
                    Condition = r.Condition,
                    Enabled = true
                }).ToList()
            });
        }

        var packOrthRenderers = new List<ClPluginOrthographyRendererSpec>();
        if (options.ExportOrthographyAsRenderer && orthList.Count > 0)
        {
            packOrthRenderers.Add(new ClPluginOrthographyRendererSpec
            {
                Id = $"{actionSlug}-orth-renderer",
                Name = $"{cleanName} Romanization",
                Description = $"{orthList.Count} grapheme mapping(s) packaged from {project.Name}.",
                Enabled = true,
                FallbackToProjectRules = options.OrthographyFallbackToProjectRules,
                Mappings = orthList.Select(r => new OrthRuleEntry
                {
                    Phone = r.Phone,
                    Grapheme = r.Grapheme,
                    PrevContext = r.PrevContext,
                    NextContext = r.NextContext,
                    Enabled = true
                }).ToList()
            });
        }

        var packValidationRules = new List<ClPluginValidationRuleSpec>();
        int valIdx = 1;
        foreach (int idx in options.ForbiddenPatternIndices)
        {
            if (idx < 0 || idx >= project.Phonotactics.ForbiddenPatterns.Count) continue;
            string pat = project.Phonotactics.ForbiddenPatterns[idx];
            if (string.IsNullOrWhiteSpace(pat)) continue;
            packValidationRules.Add(new ClPluginValidationRuleSpec
            {
                Id = $"{actionSlug}-forbid-{valIdx++}",
                Name = $"Forbid \"{pat}\" ({project.Name})",
                Description = $"Exported forbidden phonotactic pattern /{pat}/ from {project.Name}.",
                Severity = "warning",
                Subsystem = "Phonotactics",
                Enabled = true,
                Scope = "lexemes",
                TargetField = "ur",
                MatchRegex = pat,
                MustMatch = false,
                MessageTemplate = $"Lexeme \"{{lemma}}\" (/{{ur}}/) matches forbidden pattern \"{pat}\"."
            });
        }

        var caps = new List<string> { "UnifiedProjectWrite", "OutputFiles" };
        if (packPhonoRules.Count > 0) caps.Add("PipelinePhonoRule");
        if (packOrthRenderers.Count > 0) caps.Add("PipelineOrthography");
        if (packValidationRules.Count > 0) caps.Add("ProjectValidator");

        var summaryParts = new List<string>();
        if (phonemes.Count > 0) summaryParts.Add($"{phonemes.Count} phoneme(s)");
        if (phonoRulesList.Count > 0) summaryParts.Add($"{phonoRulesList.Count} phonology rule(s)");
        if (diachronicList.Count > 0) summaryParts.Add($"{diachronicList.Count} diachronic rule(s)");
        if (orthList.Count > 0) summaryParts.Add($"{orthList.Count} orthography rule(s)");
        if (affixList.Count > 0) summaryParts.Add($"{affixList.Count} affix(es)");
        if (lexList.Count > 0) summaryParts.Add($"{lexList.Count} lexeme(s)");
        if (glyphs.Count > 0) summaryParts.Add($"{glyphs.Count} glyph(s)");
        if (packValidationRules.Count > 0) summaryParts.Add($"{packValidationRules.Count} validation rule(s)");
        string summaryJoined = summaryParts.Count > 0 ? string.Join(", ", summaryParts) : "Pipeline hooks only";

        return new ClPluginPack
        {
            SchemaVersion = 2,
            Id = cleanId,
            Name = cleanName,
            Version = string.IsNullOrWhiteSpace(options.Version) ? "1.0.0" : options.Version.Trim(),
            Author = string.IsNullOrWhiteSpace(options.Author) ? "Conlang Builder User" : options.Author.Trim(),
            Description = string.IsNullOrWhiteSpace(options.Description)
                ? $"Packaged from {project.Name} ({summaryJoined})."
                : options.Description.Trim(),
            Capabilities = caps,
            PhonoRules = packPhonoRules,
            OrthographyRenderers = packOrthRenderers,
            ValidationRules = packValidationRules,
            Actions =
            [
                new ClPluginActionSpec
                {
                    ActionId = $"install-{actionSlug}",
                    Title = string.IsNullOrWhiteSpace(options.ActionTitle) ? $"Install {cleanName}" : options.ActionTitle.Trim(),
                    Category = "Mutate",
                    Description = $"Applies packaged components from {project.Name} via Diff Preview & Undo.",
                    Phonemes = phonemes,
                    PhonologyRules = phonoRulesList,
                    DiachronicRules = diachronicList,
                    OrthographyRules = orthList,
                    Affixes = affixList,
                    Lexemes = lexList,
                    WritingSystemGlyphs = glyphs,
                    WritingSystemSettings = wsSettings,
                    EnablePackPhonoRules = options.EnablePackPhonoRulesOnInstall && packPhonoRules.Count > 0,
                    ActivateOrthographyRendererId = options.ActivateOrthographyOnInstall && packOrthRenderers.Count > 0
                        ? packOrthRenderers[0].Id
                        : null,
                    OutputFileName = $"{actionSlug}-manifest.md",
                    OutputContent = $"# {cleanName}\n\nSource Language: **{project.Name}**\n\nContents: {summaryJoined}"
                }
            ]
        };
    }

    private sealed class PackOrthographyRenderer(ClPluginOrthographyRendererSpec spec) : OrthographyEngine
    {
        public override string Id => spec.Id;
        public override string Name => string.IsNullOrWhiteSpace(spec.Name) ? spec.Id : spec.Name;
        public override string Description => spec.Description ?? "";

        public override OrthographyResult Render(IReadOnlyList<IReadOnlyList<string>> surfaceWords, LanguageProject project)
        {
            var packRules = (spec.Mappings ?? [])
                .Where(r => r.Enabled && !string.IsNullOrWhiteSpace(r.Phone))
                .OrderByDescending(r => r.Phone.Length)
                .ToList();
            var combinedRules = spec.FallbackToProjectRules
                ? packRules.Concat(project.OrthographyRules.Where(r => r.Enabled && !string.IsNullOrWhiteSpace(r.Phone)).OrderByDescending(r => r.Phone.Length))
                    .OrderByDescending(r => r.Phone.Length)
                    .ToList()
                : packRules;

            var renderedWords = new List<string>(surfaceWords.Count);
            var tokens = new List<GraphemeToken>();

            for (int wordIdx = 0; wordIdx < surfaceWords.Count; wordIdx++)
            {
                var wordPhones = surfaceWords[wordIdx];
                var joinedRaw = string.Concat(wordPhones);
                var cleanWord = string.Concat(wordPhones.Select(PhonologyEngine.StripStressMark));

                var packEx = spec.Exceptions?.FirstOrDefault(e => e.Input == joinedRaw)
                    ?? spec.Exceptions?.FirstOrDefault(e => e.Input.Replace("ˈ", "", StringComparison.Ordinal) == cleanWord);

                string wordText;
                List<string> graphemeUnits;
                if (packEx is not null)
                {
                    wordText = packEx.Output;
                    graphemeUnits = packEx.Output.Select(c => c.ToString()).ToList();
                }
                else if (spec.FallbackToProjectRules)
                {
                    graphemeUnits = MapWordDetailed(wordPhones, project, combinedRules, out wordText);
                }
                else
                {
                    graphemeUnits = new List<string>(wordPhones.Count);
                    var cleanPhones = wordPhones.Select(PhonologyEngine.StripStressMark).ToList();
                    for (int i = 0; i < cleanPhones.Count; i++)
                    {
                        var p = cleanPhones[i];
                        var prev = i > 0 ? cleanPhones[i - 1] : null;
                        var next = i < cleanPhones.Count - 1 ? cleanPhones[i + 1] : null;
                        var match = combinedRules.FirstOrDefault(r =>
                            r.Phone == p &&
                            (string.IsNullOrEmpty(r.PrevContext) || r.PrevContext == prev) &&
                            (string.IsNullOrEmpty(r.NextContext) || r.NextContext == next)
                        ) ?? combinedRules.FirstOrDefault(r => r.Phone == p && string.IsNullOrEmpty(r.PrevContext) && string.IsNullOrEmpty(r.NextContext));
                        var grapheme = match?.Grapheme ?? p;
                        if (!string.IsNullOrEmpty(grapheme))
                            graphemeUnits.Add(grapheme);
                    }
                    wordText = string.Concat(graphemeUnits);
                }

                wordText = ApplyWordCapitalization(wordText, wordIdx, project.Capitalization);
                renderedWords.Add(wordText);
                for (int gIdx = 0; gIdx < graphemeUnits.Count; gIdx++)
                {
                    string pos = graphemeUnits.Count == 1 ? "isolated"
                        : gIdx == 0 ? "initial"
                        : gIdx == graphemeUnits.Count - 1 ? "final"
                        : "medial";
                    tokens.Add(new GraphemeToken(graphemeUnits[gIdx].ToLowerInvariant(), graphemeUnits[gIdx], wordIdx, pos));
                }
            }

            string text = string.Join(" ", renderedWords);
            if (!string.IsNullOrEmpty(text) && (!string.IsNullOrEmpty(spec.Prefix) || !string.IsNullOrEmpty(spec.Suffix)))
                text = $"{spec.Prefix}{text}{spec.Suffix}";
            return new OrthographyResult(text, tokens);
        }

        public override OrthographyResult RenderWords(IReadOnlyList<RealizedWordContext> words, LanguageProject project) =>
            Render(words.Select(w => w.SurfacePhones).ToList(), project);
    }

    private sealed class PackProjectValidator(string packId, string packName, IReadOnlyList<ClPluginValidationRuleSpec> rules) : IProjectValidator
    {
        public string Id => $"pack-validator:{packId}";
        public string Name => $"{packName} Validators";
        public string Description => $"{rules.Count} declarative validation rule(s) from {packName}.";
        public IReadOnlyList<DiagnosticIssue> Validate(LanguageProject project) =>
            EvaluateValidationRules(project, rules);
    }
}

public sealed class PackBuilderOptions
{
    public string PackId { get; set; } = "";
    public string PackName { get; set; } = "";
    public string Version { get; set; } = "1.0.0";
    public string Author { get; set; } = "Conlang Builder User";
    public string Description { get; set; } = "";
    public string ActionTitle { get; set; } = "";
    public List<string> PhonemeKeys { get; set; } = new();
    public List<int> PhonologyRuleIndices { get; set; } = new();
    public List<int> DiachronicRuleIndices { get; set; } = new();
    public List<int> OrthographyRuleIndices { get; set; } = new();
    public List<int> AffixIndices { get; set; } = new();
    public List<string> LexemeKeys { get; set; } = new();
    public List<string> GlyphIds { get; set; } = new();
    public bool IncludeWritingSystemSettings { get; set; }
    public bool IncludeFeaturicRules { get; set; }
    public List<int> ForbiddenPatternIndices { get; set; } = new();
    public bool ExportPhonoRulesAsPipelineHook { get; set; } = true;
    public bool ExportOrthographyAsRenderer { get; set; } = true;
    public bool OrthographyFallbackToProjectRules { get; set; } = true;
    public bool EnablePackPhonoRulesOnInstall { get; set; } = true;
    public bool ActivateOrthographyOnInstall { get; set; }
}
