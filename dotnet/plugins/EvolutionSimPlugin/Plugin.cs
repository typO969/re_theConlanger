using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Conlanger.SDK;

namespace EvolutionSimPlugin;

public sealed class Plugin : IPlugin, IPipelineExtensionProvider
{
    private ILabContext? _ctx;

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = null,
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public string Id => "conlanger.evolution-sim";
    public string Name => "Evolution Simulator";
    public Version Version => new(2, 0, 0);
    public IReadOnlyList<IPluginAction> Actions { get; }

    public Plugin()
    {
        Actions =
        [
            new GenerateSamplesAction(() => _ctx!),
            new SimulateDriftAction(() => _ctx!),
            new SeedGeneratedRootsAction(() => _ctx!)
        ];
    }

    public void Initialize(ILabContext context) => _ctx = context;

    public IReadOnlyList<ISyntaxGenerator> GetSyntaxGenerators() => Array.Empty<ISyntaxGenerator>();
    public IReadOnlyList<IMorphologyRealizer> GetMorphologyRealizers() => Array.Empty<IMorphologyRealizer>();
    public IReadOnlyList<IOrthographyRenderer> GetOrthographyRenderers() => Array.Empty<IOrthographyRenderer>();

    public IReadOnlyList<IPhonoRule> GetPhonoRules() => [new SpirantizationPluginRule()];

    private sealed class SpirantizationPluginRule : IPhonoRule
    {
        public string Id => "plugin-intervocalic-spirantization";
        public string Name => "Intervocalic Spirantization (Plugin)";
        public string Description => "Softens voiceless stops between vowels into fricatives (p->f, t->s, k->x / V__V).";
        public bool Enabled => true;

        public IReadOnlyList<string> Apply(IReadOnlyList<string> wordPhones, LanguageProject project, IReadOnlySet<int>? stressedIndices = null)
        {
            var vowels = project.Phonemes.Where(p => p.Type == "V").Select(p => p.Symbol).ToHashSet(StringComparer.Ordinal);
            var list = wordPhones.ToList();
            for (int i = 1; i < list.Count - 1; i++)
            {
                if (!vowels.Contains(list[i - 1]) || !vowels.Contains(list[i + 1])) continue;
                list[i] = list[i] switch
                {
                    "p" => "f",
                    "t" => "s",
                    "k" => "x",
                    _ => list[i]
                };
            }
            return list;
        }
    }

    private sealed class GenerateSamplesAction(Func<ILabContext> ctxAccessor) : IPluginAction
    {
        public string ActionId => "generate-samples";
        public string Title => "Generate sample words";
        public string Category => "Generate";
        public string Description => "Generates phonotactically legal sample words from the unified LanguageProject.";
        public IReadOnlyList<PluginArgSpec> Args =>
        [
            new("count", "Count", PluginArgType.Number, 10, null, true, "Number of samples to generate."),
            new("syllables", "Syllables", PluginArgType.Number, 2, null, true, "Syllables per word."),
            new("fileName", "File name", PluginArgType.Text, "samples.txt", null, true, "Output file name for samples."),
            new("format", "Format", PluginArgType.Select, "txt", ["txt", "csv"], false, "Output format.")
        ];

        public Task<PluginResult> RunAsync(LanguageProject project, IReadOnlyDictionary<string, object?> args, CancellationToken ct)
        {
            int count = args.TryGetValue("count", out var cObj) && int.TryParse(cObj?.ToString(), out var c) ? Math.Clamp(c, 1, 500) : 10;
            int syllables = args.TryGetValue("syllables", out var sObj) && int.TryParse(sObj?.ToString(), out var s) ? Math.Clamp(s, 1, 8) : 2;
            string fileName = args.TryGetValue("fileName", out var fObj) && !string.IsNullOrWhiteSpace(fObj?.ToString()) ? fObj.ToString()! : "samples.txt";
            string format = args.TryGetValue("format", out var fmtObj) ? (fmtObj?.ToString() ?? "txt").ToLowerInvariant() : "txt";

            var ctx = ctxAccessor();
            var words = ctx.GenerateSampleWords(project, count, syllables);
            if (words.Count == 0)
                return Task.FromResult(new PluginResult(false, "Inventory has no phonemes to generate words."));

            string content = format == "csv" ? string.Join(",", words) : string.Join(Environment.NewLine, words);
            using var stream = ctx.CreateOutput(fileName);
            using var writer = new StreamWriter(stream, Encoding.UTF8);
            writer.Write(content);

            return Task.FromResult(new PluginResult(true, $"Generated {words.Count} samples to {fileName}"));
        }
    }

    private sealed class SimulateDriftAction(Func<ILabContext> ctxAccessor) : IPluginAction
    {
        public string ActionId => "simulate-drift";
        public string Title => "Simulate diachronic drift";
        public string Category => "Simulate";
        public string Description => "Evolves lexicon URs through N generations of enabled phonology rules (optionally staging updated URs for Diff Preview).";
        public IReadOnlyList<PluginArgSpec> Args =>
        [
            new("generations", "Generations", PluginArgType.Number, 2, null, true, "Number of sound-change passes."),
            new("sampleCount", "Sample Stems", PluginArgType.Number, 15, null, false, "Sample generated roots to include."),
            new("applyToProject", "Apply evolved URs to Lexicon", PluginArgType.Bool, false, null, false, "Stage updated URs for Diff Preview & Undo.")
        ];

        public Task<PluginResult> RunAsync(LanguageProject project, IReadOnlyDictionary<string, object?> args, CancellationToken ct)
        {
            int generations = args.TryGetValue("generations", out var gObj) && int.TryParse(gObj?.ToString(), out var g) ? Math.Clamp(g, 1, 20) : 2;
            int samples = args.TryGetValue("sampleCount", out var sObj) && int.TryParse(sObj?.ToString(), out var s) ? Math.Clamp(s, 1, 100) : 15;
            bool applyToProject = args.TryGetValue("applyToProject", out var aObj) && bool.TryParse(aObj?.ToString(), out var ap) && ap;

            var clone = JsonSerializer.Deserialize<LanguageProject>(JsonSerializer.Serialize(project, JsonOpts), JsonOpts) ?? project;
            var ctx = ctxAccessor();
            var sb = new StringBuilder();
            sb.AppendLine($"Diachronic Evolution Report for {project.Name} ({generations} generations)");
            sb.AppendLine(new string('=', 60));

            int changedCount = 0;
            foreach (var lex in clone.Lexemes)
            {
                ct.ThrowIfCancellationRequested();
                var phones = lex.UR.Split(' ', StringSplitOptions.RemoveEmptyEntries).ToList();
                var initialJoined = string.Join(" ", phones);
                var stages = new List<string> { string.Join("", phones) };
                for (int gen = 0; gen < generations; gen++)
                {
                    foreach (var rule in project.PhonologyRules.Where(r => r.Enabled))
                    {
                        for (int i = 0; i < phones.Count; i++)
                        {
                            if (phones[i] == rule.Target)
                                phones[i] = rule.Replacement is "∅" or "" ? "" : rule.Replacement;
                        }
                        phones = phones.Where(p => !string.IsNullOrEmpty(p)).ToList();
                    }
                    stages.Add(string.Join("", phones));
                }
                var evolvedJoined = string.Join(" ", phones);
                if (!string.Equals(initialJoined, evolvedJoined, StringComparison.Ordinal))
                {
                    changedCount++;
                    if (applyToProject)
                    {
                        if (string.IsNullOrWhiteSpace(lex.ProtoUR))
                            lex.ProtoUR = initialJoined;
                        lex.UR = evolvedJoined;
                    }
                }
                sb.AppendLine($"{lex.Lemma} ({lex.Pos}): {string.Join(" -> ", stages)}");
            }

            var generated = ctx.GenerateSampleWords(project, samples, 2);
            sb.AppendLine();
            sb.AppendLine("Generated Sample Roots:");
            foreach (var w in generated) sb.AppendLine($"  * {w}");

            using var stream = ctx.CreateOutput($"{project.Name}-evolution.txt");
            using var writer = new StreamWriter(stream, Encoding.UTF8);
            writer.Write(sb.ToString());

            ctx.Log($"Evolution simulation wrote {generations} generations.");
            string? modJson = applyToProject && changedCount > 0 ? JsonSerializer.Serialize(clone, JsonOpts) : null;
            string? summary = applyToProject && changedCount > 0 ? $"Evolved {changedCount} lexeme UR(s) across {generations} generation(s)" : null;
            string msg = applyToProject
                ? $"Simulated {generations} generations ({changedCount} lexeme URs staged for review)."
                : $"Simulated {generations} generations for {project.Lexemes.Count} lexemes and {generated.Count} roots.";
            return Task.FromResult(new PluginResult(true, msg, modJson, summary));
        }
    }

    private sealed class SeedGeneratedRootsAction(Func<ILabContext> ctxAccessor) : IPluginAction
    {
        public string ActionId => "seed-generated-roots";
        public string Title => "Seed generated roots into lexicon";
        public string Category => "Mutate";
        public string Description => "Generates phonotactically legal words and stages them as new lexicon entries for Diff Preview & Undo.";
        public IReadOnlyList<PluginArgSpec> Args =>
        [
            new("count", "Count", PluginArgType.Number, 6, null, true, "Number of candidate stems to add."),
            new("syllables", "Syllables", PluginArgType.Number, 2, null, true, "Syllables per generated root."),
            new("pos", "Part of Speech", PluginArgType.Select, "N", ["N", "V", "ADJ", "ADV"], true, "POS assigned to seeded roots.")
        ];

        public Task<PluginResult> RunAsync(LanguageProject project, IReadOnlyDictionary<string, object?> args, CancellationToken ct)
        {
            int count = args.TryGetValue("count", out var cObj) && int.TryParse(cObj?.ToString(), out var c) ? Math.Clamp(c, 1, 50) : 6;
            int syllables = args.TryGetValue("syllables", out var sObj) && int.TryParse(sObj?.ToString(), out var s) ? Math.Clamp(s, 1, 5) : 2;
            string pos = args.TryGetValue("pos", out var pObj) && !string.IsNullOrWhiteSpace(pObj?.ToString()) ? pObj.ToString()! : "N";

            var ctx = ctxAccessor();
            var words = ctx.GenerateSampleWords(project, count, syllables, seed: project.Lexemes.Count * 31 + 42);
            if (words.Count == 0)
                return Task.FromResult(new PluginResult(false, "Inventory has no phonemes to generate candidate stems."));

            var clone = JsonSerializer.Deserialize<LanguageProject>(JsonSerializer.Serialize(project, JsonOpts), JsonOpts) ?? project;
            var inventorySymbols = clone.Phonemes.Select(p => p.Symbol).Where(s => !string.IsNullOrEmpty(s)).OrderByDescending(s => s.Length).ToList();
            var existingLemmas = clone.Lexemes.Select(l => l.Lemma).ToHashSet(StringComparer.OrdinalIgnoreCase);

            var added = new List<LexemeEntry>();
            int idx = 1;
            foreach (var word in words)
            {
                ct.ThrowIfCancellationRequested();
                string lemma = $"coin_{pos.ToLowerInvariant()}_{idx}";
                while (existingLemmas.Contains(lemma))
                {
                    idx++;
                    lemma = $"coin_{pos.ToLowerInvariant()}_{idx}";
                }
                existingLemmas.Add(lemma);
                idx++;

                string ur = SegmentToPhones(word, inventorySymbols);
                var entry = new LexemeEntry
                {
                    Lemma = lemma,
                    Pos = pos,
                    UR = ur,
                    Gloss = $"{word} (coined)",
                    Etymology = "Plugin: Evolution Simulator"
                };
                clone.Lexemes.Add(entry);
                added.Add(entry);
            }

            using var stream = ctx.CreateOutput("seeded-roots.txt");
            using var writer = new StreamWriter(stream, Encoding.UTF8);
            foreach (var e in added)
                writer.WriteLine($"{e.Lemma}\t{e.Pos}\t/{e.UR}/");

            string summary = $"+{added.Count} generated {pos} lexeme(s)";
            return Task.FromResult(new PluginResult(
                true,
                $"Prepared {added.Count} generated {pos} root(s) for review.",
                JsonSerializer.Serialize(clone, JsonOpts),
                summary));
        }

        private static string SegmentToPhones(string word, List<string> inventorySymbols)
        {
            var outPhones = new List<string>();
            int i = 0;
            while (i < word.Length)
            {
                string? matched = null;
                foreach (var sym in inventorySymbols)
                {
                    if (i + sym.Length <= word.Length &&
                        string.CompareOrdinal(word, i, sym, 0, sym.Length) == 0)
                    {
                        matched = sym;
                        break;
                    }
                }
                if (matched is not null)
                {
                    outPhones.Add(matched);
                    i += matched.Length;
                }
                else
                {
                    if (!char.IsWhiteSpace(word[i]))
                        outPhones.Add(word[i].ToString());
                    i++;
                }
            }
            return string.Join(" ", outPhones);
        }
    }
}
