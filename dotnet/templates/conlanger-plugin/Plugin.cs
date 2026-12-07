using System.Text;
using Conlanger.SDK;

namespace ConlangerPluginTemplate;

public sealed class Plugin : IPlugin, IPipelineExtensionProvider
{
    private ILabContext? _context;

    public string Id => "__PLUGIN_ID__";
    public string Name => "ConlangerPluginTemplate";
    public Version Version => new(2, 0, 0);
    public IReadOnlyList<IPluginAction> Actions { get; }

    public Plugin()
    {
        Actions =
        [
            new ExportPhonemeSummaryAction(() => _context!)
        ];
    }

    public void Initialize(ILabContext context)
    {
        _context = context;
        _context.Log($"{Name} v{Version} initialized.");
    }

    public IReadOnlyList<ISyntaxGenerator> GetSyntaxGenerators() => Array.Empty<ISyntaxGenerator>();

    public IReadOnlyList<IMorphologyRealizer> GetMorphologyRealizers() => Array.Empty<IMorphologyRealizer>();

    public IReadOnlyList<IPhonoRule> GetPhonoRules() => [new FinalDevoicingRule()];

    public IReadOnlyList<IOrthographyRenderer> GetOrthographyRenderers() => [new HyphenatedOrthography()];

    private sealed class FinalDevoicingRule : IPhonoRule
    {
        private static readonly Dictionary<string, string> DevoiceMap = new(StringComparer.Ordinal)
        {
            ["b"] = "p",
            ["d"] = "t",
            ["ɡ"] = "k",
            ["g"] = "k",
            ["v"] = "f",
            ["z"] = "s",
            ["ʒ"] = "ʃ"
        };

        public string Id => "__PLUGIN_ID__.final-devoicing";
        public string Name => "ConlangerPluginTemplate Final Devoicing";
        public string Description => "Devoices word-final obstruents after core phonology rules.";
        public bool Enabled => true;

        public IReadOnlyList<string> Apply(
            IReadOnlyList<string> wordPhones,
            LanguageProject project,
            IReadOnlySet<int>? stressedIndices = null)
        {
            if (wordPhones.Count == 0) return wordPhones;
            var copy = wordPhones.ToList();
            if (DevoiceMap.TryGetValue(copy[^1], out string? devoiced))
            {
                copy[^1] = devoiced;
            }
            return copy;
        }
    }

    private sealed class HyphenatedOrthography : IOrthographyRenderer
    {
        public string Id => "__PLUGIN_ID__.hyphen-orthography";
        public string Name => "ConlangerPluginTemplate Hyphenated Orthography";
        public string Description => "Separates surface segments inside each word with hyphens (-).";

        public OrthographyResult Render(IReadOnlyList<IReadOnlyList<string>> surfaceWords, LanguageProject project)
        {
            var words = new List<string>(surfaceWords.Count);
            var tokens = new List<GraphemeToken>();
            for (int w = 0; w < surfaceWords.Count; w++)
            {
                var word = surfaceWords[w];
                words.Add(string.Join("-", word));
                for (int i = 0; i < word.Count; i++)
                {
                    string pos = word.Count == 1 ? "isolated" : i == 0 ? "initial" : i == word.Count - 1 ? "final" : "medial";
                    tokens.Add(new GraphemeToken(word[i].ToLowerInvariant(), word[i], w, pos));
                }
            }
            return new OrthographyResult(string.Join(" ", words), tokens);
        }
    }

    private sealed class ExportPhonemeSummaryAction(Func<ILabContext> ctxAccessor) : IPluginAction
    {
        public string ActionId => "export-phoneme-summary";
        public string Title => "Export Phoneme & Lexicon Card";
        public string Category => "Export";
        public string Description => "Generates a Markdown summary card of the active phonology inventory and lexicon.";

        public IReadOnlyList<PluginArgSpec> Args =>
        [
            new("fileName", "Output file", PluginArgType.Text, "plugin-summary.md", null, true, "Filename written via ILabContext.")
        ];

        public Task<PluginResult> RunAsync(
            LanguageProject project,
            IReadOnlyDictionary<string, object?> args,
            CancellationToken ct)
        {
            string fileName = args.TryGetValue("fileName", out var raw) && !string.IsNullOrWhiteSpace(raw?.ToString())
                ? raw.ToString()!
                : "plugin-summary.md";

            var sb = new StringBuilder();
            sb.AppendLine($"# {project.Name} — Plugin Summary");
            sb.AppendLine();
            sb.AppendLine($"- Phonemes: {project.Phonemes.Count}");
            sb.AppendLine($"- Lexemes: {project.Lexemes.Count}");
            sb.AppendLine($"- Word Order: {project.WordOrder}");

            var ctx = ctxAccessor();
            using var stream = ctx.CreateOutput(fileName);
            using var writer = new StreamWriter(stream, Encoding.UTF8);
            writer.Write(sb.ToString());
            return Task.FromResult(new PluginResult(true, $"Generated {fileName}"));
        }
    }
}
