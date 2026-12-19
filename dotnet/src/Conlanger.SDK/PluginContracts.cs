namespace Conlanger.SDK;

public enum PluginArgType { Text, Number, Bool, Select }

public sealed record PluginArgSpec(
    string Key,
    string Label,
    PluginArgType Type,
    object? DefaultValue = null,
    IReadOnlyList<string>? Choices = null,
    bool Required = false,
    string Description = ""
);

public sealed record PluginResult(
    bool Success,
    string Message,
    string? ModifiedProjectJson = null,
    string? ChangeSummary = null
);

public sealed class PluginManifest
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Version { get; set; } = "2.0.0";
    public string Author { get; set; } = "";
    public string Description { get; set; } = "";
    public string Website { get; set; } = "";
    public string IsolationMode { get; set; } = "OutOfProcess";
    public List<string> Capabilities { get; set; } = new();
    public string EntryAssembly { get; set; } = "";
    public string PluginTypeName { get; set; } = "";
}

public sealed class ClPluginPhonoRuleSpec
{
    [System.Text.Json.Serialization.JsonPropertyName("id")]
    public string Id { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("name")]
    public string Name { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("description")]
    public string Description { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("enabled")]
    public bool Enabled { get; set; } = true;

    [System.Text.Json.Serialization.JsonPropertyName("steps")]
    public List<PhonologyRuleSpec> Steps { get; set; } = new();
}

public sealed class ClPluginOrthographyRendererSpec
{
    [System.Text.Json.Serialization.JsonPropertyName("id")]
    public string Id { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("name")]
    public string Name { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("description")]
    public string Description { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("enabled")]
    public bool Enabled { get; set; } = true;

    [System.Text.Json.Serialization.JsonPropertyName("fallbackToProjectRules")]
    public bool FallbackToProjectRules { get; set; } = true;

    [System.Text.Json.Serialization.JsonPropertyName("prefix")]
    public string? Prefix { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("suffix")]
    public string? Suffix { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("mappings")]
    public List<OrthRuleEntry> Mappings { get; set; } = new();

    [System.Text.Json.Serialization.JsonPropertyName("exceptions")]
    public List<OrthExceptionEntry> Exceptions { get; set; } = new();
}

public sealed class ClPluginValidationRuleSpec
{
    [System.Text.Json.Serialization.JsonPropertyName("id")]
    public string Id { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("name")]
    public string Name { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("description")]
    public string Description { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("severity")]
    public string Severity { get; set; } = "warning";

    [System.Text.Json.Serialization.JsonPropertyName("subsystem")]
    public string Subsystem { get; set; } = "Plugin";

    [System.Text.Json.Serialization.JsonPropertyName("enabled")]
    public bool Enabled { get; set; } = true;

    [System.Text.Json.Serialization.JsonPropertyName("scope")]
    public string Scope { get; set; } = "lexemes";

    [System.Text.Json.Serialization.JsonPropertyName("targetField")]
    public string TargetField { get; set; } = "ur";

    [System.Text.Json.Serialization.JsonPropertyName("matchRegex")]
    public string? MatchRegex { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("mustMatch")]
    public bool MustMatch { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("minCount")]
    public int? MinCount { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("maxCount")]
    public int? MaxCount { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("messageTemplate")]
    public string MessageTemplate { get; set; } = "";
}

public sealed class ClPluginWritingSystemOverlaySpec
{
    [System.Text.Json.Serialization.JsonPropertyName("name")]
    public string? Name { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("flowDirection")]
    public FlowDirection? FlowDirection { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("cursiveBonding")]
    public bool? CursiveBonding { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("contextualVariants")]
    public bool? ContextualVariants { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("glyphScale")]
    public double? GlyphScale { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("featuricRules")]
    public List<FeaturicAssemblyRule> FeaturicRules { get; set; } = new();
}

public sealed class ClPluginActionSpec
{
    [System.Text.Json.Serialization.JsonPropertyName("actionId")]
    public string ActionId { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("title")]
    public string Title { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("category")]
    public string Category { get; set; } = "Mutate";

    [System.Text.Json.Serialization.JsonPropertyName("description")]
    public string Description { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("phonemes")]
    public List<Phoneme> Phonemes { get; set; } = new();

    [System.Text.Json.Serialization.JsonPropertyName("phonologyRules")]
    public List<PhonologyRuleSpec> PhonologyRules { get; set; } = new();

    [System.Text.Json.Serialization.JsonPropertyName("diachronicRules")]
    public List<DiachronicRuleSpec> DiachronicRules { get; set; } = new();

    [System.Text.Json.Serialization.JsonPropertyName("orthographyRules")]
    public List<OrthRuleEntry> OrthographyRules { get; set; } = new();

    [System.Text.Json.Serialization.JsonPropertyName("affixes")]
    public List<AffixEntry> Affixes { get; set; } = new();

    [System.Text.Json.Serialization.JsonPropertyName("lexemes")]
    public List<LexemeEntry> Lexemes { get; set; } = new();

    [System.Text.Json.Serialization.JsonPropertyName("writingSystemGlyphs")]
    public Dictionary<string, GlyphDefinition> WritingSystemGlyphs { get; set; } = new(StringComparer.OrdinalIgnoreCase);

    [System.Text.Json.Serialization.JsonPropertyName("writingSystemSettings")]
    public ClPluginWritingSystemOverlaySpec? WritingSystemSettings { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("enablePackPhonoRules")]
    public bool EnablePackPhonoRules { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("activateOrthographyRendererId")]
    public string? ActivateOrthographyRendererId { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("outputFileName")]
    public string? OutputFileName { get; set; }

    [System.Text.Json.Serialization.JsonPropertyName("outputContent")]
    public string? OutputContent { get; set; }
}

public sealed class ClPluginPack
{
    [System.Text.Json.Serialization.JsonPropertyName("schemaVersion")]
    public int SchemaVersion { get; set; } = 2;

    [System.Text.Json.Serialization.JsonPropertyName("id")]
    public string Id { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("name")]
    public string Name { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("version")]
    public string Version { get; set; } = "1.0.0";

    [System.Text.Json.Serialization.JsonPropertyName("author")]
    public string Author { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("description")]
    public string Description { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("website")]
    public string Website { get; set; } = "";

    [System.Text.Json.Serialization.JsonPropertyName("capabilities")]
    public List<string> Capabilities { get; set; } = new();

    [System.Text.Json.Serialization.JsonPropertyName("phonoRules")]
    public List<ClPluginPhonoRuleSpec> PhonoRules { get; set; } = new();

    [System.Text.Json.Serialization.JsonPropertyName("orthographyRenderers")]
    public List<ClPluginOrthographyRendererSpec> OrthographyRenderers { get; set; } = new();

    [System.Text.Json.Serialization.JsonPropertyName("validationRules")]
    public List<ClPluginValidationRuleSpec> ValidationRules { get; set; } = new();

    [System.Text.Json.Serialization.JsonPropertyName("actions")]
    public List<ClPluginActionSpec> Actions { get; set; } = new();
}

public interface ILabContext
{
    string AppDataDir { get; }
    void Log(string message);
    Stream CreateOutput(string suggestedFileName);
    IReadOnlyList<string> GenerateSampleWords(LanguageProject project, int count, int syllablesPerWord, int seed = 42);
}

public interface IPluginAction
{
    string ActionId { get; }
    string Title { get; }
    string Category { get; }
    string Description { get; }
    IReadOnlyList<PluginArgSpec> Args { get; }
    Task<PluginResult> RunAsync(LanguageProject project, IReadOnlyDictionary<string, object?> args, CancellationToken ct);
}

public interface IPlugin
{
    string Id { get; }
    string Name { get; }
    Version Version { get; }
    IReadOnlyList<IPluginAction> Actions { get; }
    void Initialize(ILabContext context);
}
