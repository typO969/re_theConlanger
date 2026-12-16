using System.Text;
using System.Text.Json;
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

        DiffKeyedCollection(
            entries,
            "Glyph",
            before.WritingSystem.Glyphs.Values,
            normalizedAfter.WritingSystem.Glyphs.Values,
            g => g.Id,
            g => g.Id,
            g => $"{g.Label}|{g.SvgPath}|{g.InitialPath}|{g.MedialPath}|{g.FinalPath}|{g.AdvanceWidth}");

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
        pack.Actions ??= new();
        return pack;
    }

    public static string SerializePack(ClPluginPack pack) =>
        JsonSerializer.Serialize(pack, ProjectFactory.JsonOptions);

    public static ClPluginPack CreateStarterPack(string name = "Community Sound & Lexicon Pack")
    {
        return new ClPluginPack
        {
            SchemaVersion = 1,
            Id = "community.nasal-lenition-pack",
            Name = name,
            Version = "1.0.0",
            Author = "Conlang Builder Studio",
            Description = "Cross-platform .clplugin.json pack adding nasal place assimilation to the pipeline plus a one-click phonology & cognate injector.",
            Capabilities = ["PipelinePhonoRule", "UnifiedProjectWrite", "OutputFiles"],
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
            Actions =
            [
                new ClPluginActionSpec
                {
                    ActionId = "install-nasal-pack",
                    Title = "Install Assimilation Rule & Cognates",
                    Category = "Mutate",
                    Description = "Adds bilabial/velar nasal assimilation rules and 3 test compound stems (staged for Diff Preview & Undo).",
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
}
