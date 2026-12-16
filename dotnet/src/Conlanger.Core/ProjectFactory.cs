using System.Text.Json;
using System.Text.Json.Serialization;
using Conlanger.SDK;

namespace Conlanger.Core;

public sealed record LanguagePresetInfo(string Id, string Name, string Description);

public static class ProjectFactory
{
    public static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = null,
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private static readonly Dictionary<string, PhonologicalFeatures> KnownFeatures = new(StringComparer.Ordinal)
    {
        ["p"] = new() { Voicing = "voiceless", Manner = "stop", Place = "bilabial" },
        ["pʰ"] = new() { Voicing = "voiceless", Manner = "stop", Place = "bilabial", Custom = "aspirated" },
        ["b"] = new() { Voicing = "voiced", Manner = "stop", Place = "bilabial" },
        ["t"] = new() { Voicing = "voiceless", Manner = "stop", Place = "alveolar" },
        ["tʰ"] = new() { Voicing = "voiceless", Manner = "stop", Place = "alveolar", Custom = "aspirated" },
        ["d"] = new() { Voicing = "voiced", Manner = "stop", Place = "alveolar" },
        ["k"] = new() { Voicing = "voiceless", Manner = "stop", Place = "velar" },
        ["kʰ"] = new() { Voicing = "voiceless", Manner = "stop", Place = "velar", Custom = "aspirated" },
        ["q"] = new() { Voicing = "voiceless", Manner = "stop", Place = "uvular" },
        ["g"] = new() { Voicing = "voiced", Manner = "stop", Place = "velar" },
        ["ʔ"] = new() { Voicing = "voiceless", Manner = "stop", Place = "glottal" },
        ["tʃ"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "postalveolar", Custom = "sibilant" },
        ["dʒ"] = new() { Voicing = "voiced", Manner = "affricate", Place = "postalveolar", Custom = "sibilant" },
        ["m"] = new() { Voicing = "voiced", Manner = "nasal", Place = "bilabial" },
        ["ɱ"] = new() { Voicing = "voiced", Manner = "nasal", Place = "labiodental" },
        ["n"] = new() { Voicing = "voiced", Manner = "nasal", Place = "alveolar" },
        ["ɲ"] = new() { Voicing = "voiced", Manner = "nasal", Place = "palatal" },
        ["ŋ"] = new() { Voicing = "voiced", Manner = "nasal", Place = "velar" },
        ["f"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "labiodental" },
        ["v"] = new() { Voicing = "voiced", Manner = "fricative", Place = "labiodental" },
        ["θ"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "dental" },
        ["ð"] = new() { Voicing = "voiced", Manner = "fricative", Place = "dental" },
        ["s"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "alveolar", Custom = "sibilant" },
        ["z"] = new() { Voicing = "voiced", Manner = "fricative", Place = "alveolar", Custom = "sibilant" },
        ["ʃ"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "postalveolar", Custom = "sibilant" },
        ["ʒ"] = new() { Voicing = "voiced", Manner = "fricative", Place = "postalveolar", Custom = "sibilant" },
        ["x"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "velar" },
        ["ɣ"] = new() { Voicing = "voiced", Manner = "fricative", Place = "velar" },
        ["ħ"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "pharyngeal" },
        ["ʕ"] = new() { Voicing = "voiced", Manner = "fricative", Place = "pharyngeal" },
        ["h"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "glottal" },
        ["ɾ"] = new() { Voicing = "voiced", Manner = "tap", Place = "alveolar" },
        ["r"] = new() { Voicing = "voiced", Manner = "trill", Place = "alveolar", Custom = "liquid" },
        ["ɹ"] = new() { Voicing = "voiced", Manner = "approximant", Place = "postalveolar", Custom = "liquid rhotic" },
        ["l"] = new() { Voicing = "voiced", Manner = "approximant", Place = "alveolar", Custom = "lateral liquid" },
        ["ɫ"] = new() { Voicing = "voiced", Manner = "approximant", Place = "velar", Custom = "lateral dark liquid" },
        ["j"] = new() { Voicing = "voiced", Manner = "approximant", Place = "palatal", Custom = "glide" },
        ["w"] = new() { Voicing = "voiced", Manner = "approximant", Place = "bilabial", Custom = "glide" },
        ["a"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "central", Roundness = "unrounded" },
        ["ɑː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "back", Roundness = "unrounded", Custom = "tense long" },
        ["æ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "front", Roundness = "unrounded", Custom = "lax" },
        ["e"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "unrounded" },
        ["eɪ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "unrounded", Custom = "diphthong tense" },
        ["ɛ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "unrounded", Custom = "lax" },
        ["i"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "front", Roundness = "unrounded" },
        ["iː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "front", Roundness = "unrounded", Custom = "tense long" },
        ["ɪ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "front", Roundness = "unrounded", Custom = "lax" },
        ["y"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "front", Roundness = "rounded" },
        ["yː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "front", Roundness = "rounded", Custom = "tense long" },
        ["ø"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "rounded" },
        ["øː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "rounded", Custom = "tense long" },
        ["œ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "rounded", Custom = "lax" },
        ["ɯ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "back", Roundness = "unrounded" },
        ["ɤ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "back", Roundness = "unrounded" },
        ["o"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "back", Roundness = "rounded" },
        ["oʊ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "back", Roundness = "rounded", Custom = "diphthong tense" },
        ["ɔː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "back", Roundness = "rounded", Custom = "tense long" },
        ["u"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "back", Roundness = "rounded" },
        ["uː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "back", Roundness = "rounded", Custom = "tense long" },
        ["ʊ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "back", Roundness = "rounded", Custom = "lax" },
        ["ʌ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "central", Roundness = "unrounded", Custom = "lax" },
        ["ə"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "central", Roundness = "unrounded", Custom = "reduced" },
        ["ɚ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "central", Roundness = "unrounded", Custom = "rhotic reduced" },
        ["ɝː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "central", Roundness = "unrounded", Custom = "rhotic stressed" },
        ["aɪ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "front", Roundness = "unrounded", Custom = "diphthong" },
        ["aʊ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "back", Roundness = "rounded", Custom = "diphthong" },
        ["ɔɪ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "back", Roundness = "rounded", Custom = "diphthong" },
        ["bʰ"] = new() { Voicing = "voiced", Manner = "stop", Place = "bilabial", Custom = "aspirated" },
        ["dʰ"] = new() { Voicing = "voiced", Manner = "stop", Place = "alveolar", Custom = "aspirated" },
        ["gʰ"] = new() { Voicing = "voiced", Manner = "stop", Place = "velar", Custom = "aspirated" },
        ["ts"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "alveolar", Custom = "sibilant" },
        ["dz"] = new() { Voicing = "voiced", Manner = "affricate", Place = "alveolar", Custom = "sibilant" },
        ["ɸ"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "bilabial" },
        ["β"] = new() { Voicing = "voiced", Manner = "fricative", Place = "bilabial" },
        ["ç"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "palatal" },
        ["eː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "unrounded", Custom = "tense long" },
        ["oː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "back", Roundness = "rounded", Custom = "tense long" },
        ["ʎ"] = new() { Voicing = "voiced", Manner = "approximant", Place = "palatal", Custom = "lateral liquid" },
        ["pf"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "labiodental" },
        ["tsʰ"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "alveolar", Custom = "aspirated sibilant" },
        ["tʂ"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "retroflex", Custom = "sibilant" },
        ["tʂʰ"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "retroflex", Custom = "aspirated sibilant" },
        ["tɕ"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "alveolopalatal", Custom = "sibilant" },
        ["tɕʰ"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "alveolopalatal", Custom = "aspirated sibilant" },
        ["dʑ"] = new() { Voicing = "voiced", Manner = "affricate", Place = "alveolopalatal", Custom = "sibilant" },
        ["ʂ"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "retroflex", Custom = "sibilant" },
        ["ɕ"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "alveolopalatal", Custom = "sibilant" },
        ["ʑ"] = new() { Voicing = "voiced", Manner = "fricative", Place = "alveolopalatal", Custom = "sibilant" },
        ["ɻ"] = new() { Voicing = "voiced", Manner = "approximant", Place = "retroflex", Custom = "liquid rhotic" },
        ["ʁ"] = new() { Voicing = "voiced", Manner = "fricative", Place = "uvular" },
        ["c"] = new() { Voicing = "voiceless", Manner = "stop", Place = "palatal" },
        ["ɟ"] = new() { Voicing = "voiced", Manner = "stop", Place = "palatal" },
        ["tˤ"] = new() { Voicing = "voiceless", Manner = "stop", Place = "alveolar", Custom = "pharyngealized" },
        ["sˤ"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "alveolar", Custom = "sibilant pharyngealized" },
        ["dʲ"] = new() { Voicing = "voiced", Manner = "stop", Place = "alveolar", Custom = "palatalized" },
        ["tʲ"] = new() { Voicing = "voiceless", Manner = "stop", Place = "alveolar", Custom = "palatalized" },
        ["nʲ"] = new() { Voicing = "voiced", Manner = "nasal", Place = "alveolar", Custom = "palatalized" },
        ["lʲ"] = new() { Voicing = "voiced", Manner = "approximant", Place = "alveolar", Custom = "palatalized lateral" },
        ["ɴ"] = new() { Voicing = "voiced", Manner = "nasal", Place = "uvular" },
        ["ɨ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "central", Roundness = "unrounded" },
        ["z̩"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "central", Roundness = "unrounded", Custom = "apical" },
        ["ʘ"] = new() { Voicing = "voiceless", Manner = "click", Place = "bilabial" },
        ["ǀ"] = new() { Voicing = "voiceless", Manner = "click", Place = "dental" },
        ["ǃ"] = new() { Voicing = "voiceless", Manner = "click", Place = "alveolar" },
        ["ǂ"] = new() { Voicing = "voiceless", Manner = "click", Place = "palatal" },
        ["ǁ"] = new() { Voicing = "voiceless", Manner = "click", Place = "alveolar", Custom = "lateral" },
        ["ɓ"] = new() { Voicing = "voiced", Manner = "stop", Place = "bilabial", Custom = "implosive" },
        ["ɗ"] = new() { Voicing = "voiced", Manner = "stop", Place = "alveolar", Custom = "implosive" },
        ["ɠ"] = new() { Voicing = "voiced", Manner = "stop", Place = "velar", Custom = "implosive" },
        ["pʼ"] = new() { Voicing = "voiceless", Manner = "stop", Place = "bilabial", Custom = "ejective" },
        ["tʼ"] = new() { Voicing = "voiceless", Manner = "stop", Place = "alveolar", Custom = "ejective" },
        ["kʼ"] = new() { Voicing = "voiceless", Manner = "stop", Place = "velar", Custom = "ejective" },
        ["qʼ"] = new() { Voicing = "voiceless", Manner = "stop", Place = "uvular", Custom = "ejective" },
        ["tsʼ"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "alveolar", Custom = "ejective sibilant" },
        ["tʃʼ"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "postalveolar", Custom = "ejective sibilant" },
        ["ʀ"] = new() { Voicing = "voiced", Manner = "trill", Place = "uvular", Custom = "liquid" },
        ["ɬ"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "alveolar", Custom = "lateral" },
        ["ɮ"] = new() { Voicing = "voiced", Manner = "fricative", Place = "alveolar", Custom = "lateral" },
        ["kʷ"] = new() { Voicing = "voiceless", Manner = "stop", Place = "velar", Custom = "labialized" },
        ["gʷ"] = new() { Voicing = "voiced", Manner = "stop", Place = "velar", Custom = "labialized" },
        ["gʷʰ"] = new() { Voicing = "voiced", Manner = "stop", Place = "velar", Custom = "aspirated labialized" },
        ["h₁"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "glottal", Custom = "laryngeal" },
        ["h₂"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "pharyngeal", Custom = "laryngeal" },
        ["h₃"] = new() { Voicing = "voiced", Manner = "fricative", Place = "pharyngeal", Custom = "laryngeal labialized" },
        ["aː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "central", Roundness = "unrounded", Custom = "tense long" },
        ["æː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "front", Roundness = "unrounded", Custom = "tense long" },
        ["ae̯"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "front", Roundness = "unrounded", Custom = "diphthong" },
        ["oe̯"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "rounded", Custom = "diphthong" },
        ["au̯"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "back", Roundness = "rounded", Custom = "diphthong" },
        ["ai̯"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "front", Roundness = "unrounded", Custom = "diphthong" },
        ["ei̯"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "unrounded", Custom = "diphthong" },
        ["oi̯"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "back", Roundness = "rounded", Custom = "diphthong" },
        ["eu̯"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "rounded", Custom = "diphthong" },
        ["æɑ"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "front", Roundness = "unrounded", Custom = "diphthong" },
        ["æɑː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "low", Backness = "front", Roundness = "unrounded", Custom = "diphthong long" },
        ["eo"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "rounded", Custom = "diphthong" },
        ["eoː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "front", Roundness = "rounded", Custom = "diphthong long" },
        ["p͈"] = new() { Voicing = "voiceless", Manner = "stop", Place = "bilabial", Custom = "tense" },
        ["t͈"] = new() { Voicing = "voiceless", Manner = "stop", Place = "alveolar", Custom = "tense" },
        ["k͈"] = new() { Voicing = "voiceless", Manner = "stop", Place = "velar", Custom = "tense" },
        ["s͈"] = new() { Voicing = "voiceless", Manner = "fricative", Place = "alveolar", Custom = "tense sibilant" },
        ["tɕ͈"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "alveolopalatal", Custom = "tense sibilant" },
        ["r̥"] = new() { Voicing = "voiceless", Manner = "trill", Place = "alveolar", Custom = "liquid" },
        ["ɨː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "high", Backness = "central", Roundness = "unrounded", Custom = "tense long" },
        ["tɬ"] = new() { Voicing = "voiceless", Manner = "affricate", Place = "alveolar", Custom = "lateral" },
        ["ʌ̃"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "central", Roundness = "unrounded", Custom = "nasalized" },
        ["ʌ̃ː"] = new() { Voicing = "voiced", Manner = "vowel", Height = "mid", Backness = "central", Roundness = "unrounded", Custom = "nasalized long" }
    };

    internal static PhonologicalFeatures? TryGetKnownFeatures(string symbol)
    {
        var noStress = PhonologyEngine.StripStressMark(symbol);
        if (KnownFeatures.TryGetValue(noStress, out var f)) return f;
        var clean = PhonologyEngine.StripSuprasegmentals(symbol);
        return KnownFeatures.TryGetValue(clean, out f) ? f : null;
    }

    internal static IEnumerable<KeyValuePair<string, PhonologicalFeatures>> EnumerateKnownFeatures() => KnownFeatures;

    public static Phoneme CreatePhoneme(string symbol, string type = "C", int weight = 1, bool allowOnset = true, bool allowCoda = true)
    {
        var noStress = PhonologyEngine.StripStressMark(symbol);
        var clean = PhonologyEngine.StripSuprasegmentals(symbol);
        var hasPreset = KnownFeatures.TryGetValue(noStress, out var preset) || KnownFeatures.TryGetValue(clean, out preset);
        var features = hasPreset && preset is not null
            ? new PhonologicalFeatures
            {
                Voicing = preset.Voicing,
                Manner = preset.Manner,
                Place = preset.Place,
                Height = preset.Height,
                Backness = preset.Backness,
                Roundness = preset.Roundness,
                Custom = preset.Custom
            }
            : (type == "V" ? new PhonologicalFeatures { Voicing = "voiced", Manner = "vowel" } : new PhonologicalFeatures());

        return new Phoneme
        {
            Symbol = symbol,
            Type = type,
            Weight = Math.Max(0, weight),
            AllowOnset = allowOnset,
            AllowCoda = allowCoda,
            Features = features
        };
    }

    public static LanguageProject CreateKoreanPresetProject()
    {
        var consonants = new[]
        {
            "p", "pʰ", "p͈", "t", "tʰ", "t͈", "k", "kʰ", "k͈",
            "tɕ", "tɕʰ", "tɕ͈", "s", "s͈", "h",
            "m", "n", "ŋ", "ɾ", "l"
        };
        var vowels = new[] { "a", "ʌ", "o", "u", "ɯ", "i", "ɛ", "e" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C", weight: c == "l" ? 0 : 2))
            .Concat(vowels.Select(v => CreatePhoneme(v, "V")))
            .ToList();

        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Korean (한국어)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 5 },
                new() { Pattern = "CVC", Weight = 4 },
                new() { Pattern = "V", Weight = 1 },
                new() { Pattern = "VC", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "p", "pʰ", "p͈", "t", "tʰ", "t͈", "k", "kʰ", "k͈",
                    "tɕ", "tɕʰ", "tɕ͈", "s", "s͈", "h", "m", "n", "ɾ"
                },
                AllowedCodas = new() { "p", "t", "k", "m", "n", "ŋ", "l" },
                MaxOnsetCluster = 1,
                MaxCodaCluster = 1,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Initial,
            PhonologyRules = new()
            {
                new() { Name = "Liquid Coda Lateralization (ɾ -> l / __#)", Target = "ɾ", Replacement = "l", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Bilabial Nasal Assimilation (p -> m / __n)", Target = "p", Replacement = "m", PrevPhone = null, NextPhone = "n", Condition = "", Enabled = true },
                new() { Name = "Velar Nasal Assimilation (k -> ŋ / __m)", Target = "k", Replacement = "ŋ", PrevPhone = null, NextPhone = "m", Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Loss of Middle Korean Arae-a (*ʌ -> a)", Era = "Early Modern Korean", Target = "ʌ", Replacement = "a", Enabled = true },
                new() { Name = "Alveolar Stop Palatalization (*t -> tɕ / __i)", Era = "Early Modern Korean", Target = "t", Replacement = "tɕ", NextPhone = "i", Enabled = true },
                new() { Name = "Aspirate Stop Palatalization (*tʰ -> tɕʰ / __i)", Era = "Early Modern Korean", Target = "tʰ", Replacement = "tɕʰ", NextPhone = "i", Enabled = true },
                new() { Name = "Sino-Korean High Vowel Rounding (*ɯ -> u / p__)", Era = "Modern Korean", Target = "ɯ", Replacement = "u", PrevPhone = "p", Enabled = true },
                new() { Name = "Front Vowel Merger (*e -> ɛ)", Era = "Contemporary Seoul", Target = "e", Replacement = "ɛ", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "i_det", Pos = "DET", UR = "i", Gloss = "this (proximal)", Spelling = "이", SemanticTags = ["det:def"] },
                new() { Lemma = "geu", Pos = "DET", UR = "k ɯ", Gloss = "that / the (medial)", Spelling = "그", SemanticTags = ["det:def"] },
                new() { Lemma = "jeo", Pos = "DET", UR = "tɕ ʌ", Gloss = "that over there", Spelling = "저", SemanticTags = ["det:def"] },
                new() { Lemma = "han", Pos = "DET", UR = "h a n", Gloss = "a / one (indef)", Spelling = "한", SemanticTags = ["det:indef"] },
                new() { Lemma = "saram", Pos = "N", UR = "s a ɾ a m", Gloss = "person / human", Etymology = "Middle Korean *sʌlʌm", Spelling = "사람", ProtoUR = "s ʌ ɾ ʌ m", SemanticTags = ["animate", "human"] },
                new() { Lemma = "ai", Pos = "N", UR = "a i", Gloss = "child", Spelling = "아이", SemanticTags = ["animate", "human"] },
                new() { Lemma = "gae", Pos = "N", UR = "k ɛ", Gloss = "dog", Etymology = "Middle Korean *kahi", Spelling = "개", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "gorae", Pos = "N", UR = "k o ɾ ɛ", Gloss = "whale", Spelling = "고래", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "mul", Pos = "N", UR = "m u l", Gloss = "water", Etymology = "Middle Korean *mɯl", Spelling = "물", ProtoUR = "m ɯ l", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "bul", Pos = "N", UR = "p u l", Gloss = "fire", Etymology = "Middle Korean *pɯl", Spelling = "불", ProtoUR = "p ɯ l", SemanticTags = ["fire", "concrete"] },
                new() { Lemma = "jip", Pos = "N", UR = "tɕ i p", Gloss = "house / home", Etymology = "Middle Korean *tsip", Spelling = "집", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "namu", Pos = "N", UR = "n a m u", Gloss = "tree / wood", Spelling = "나무", SemanticTags = ["concrete"] },
                new() { Lemma = "pam", Pos = "N", UR = "p a m", Gloss = "night", Spelling = "밤", SemanticTags = ["time"] },
                new() { Lemma = "haneul", Pos = "N", UR = "h a n ɯ l", Gloss = "sky / heaven", Spelling = "하늘", SemanticTags = ["place"] },
                new() { Lemma = "abeoji", Pos = "N", UR = "a p ʌ tɕ i", Gloss = "father", Spelling = "아버지", SemanticTags = ["animate", "human"] },
                new() { Lemma = "eomeoni", Pos = "N", UR = "ʌ m ʌ n i", Gloss = "mother", Spelling = "어머니", SemanticTags = ["animate", "human"] },
                new() { Lemma = "boda", Pos = "V", UR = "p o t a", Gloss = "see / watch", Spelling = "보다", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "p o a s͈ t a" } },
                new() { Lemma = "meokda", Pos = "V", UR = "m ʌ k t͈ a", Gloss = "eat", Spelling = "먹다", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "m ʌ k ʌ s͈ t a" } },
                new() { Lemma = "hada", Pos = "V", UR = "h a t a", Gloss = "do / make", Spelling = "하다", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "h ɛ s͈ t a" } },
                new() { Lemma = "gada", Pos = "V", UR = "k a t a", Gloss = "go", Spelling = "가다", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "k a s͈ t a" } },
                new() { Lemma = "juda", Pos = "V", UR = "tɕ u t a", Gloss = "give", Spelling = "주다", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "tɕ u ʌ s͈ t a" } },
                new() { Lemma = "saranghada", Pos = "V", UR = "s a ɾ a ŋ h a t a", Gloss = "love / cherish", Spelling = "사랑하다" },
                new() { Lemma = "keun", Pos = "ADJ", UR = "kʰ ɯ n", Gloss = "big / large", Spelling = "큰" },
                new() { Lemma = "jageun", Pos = "ADJ", UR = "tɕ a k ɯ n", Gloss = "small / little", Spelling = "작은" },
                new() { Lemma = "joheun", Pos = "ADJ", UR = "tɕ o h ɯ n", Gloss = "good / fine", Spelling = "좋은" },
                new() { Lemma = "eseo", Pos = "PREP", UR = "e s ʌ", Gloss = "at / in (locative)", Spelling = "에서" },
                new() { Lemma = "gwa", Pos = "PREP", UR = "k o a", Gloss = "with / together", Spelling = "과" },
                new() { Lemma = "geurigo", Pos = "CONJ", UR = "k ɯ ɾ i k o", Gloss = "and / furthermore", Spelling = "그리고" },
                new() { Lemma = "an", Pos = "NEG", UR = "a n", Gloss = "not (negation)", Spelling = "안" },
                new() { Lemma = "na", Pos = "PRON", UR = "n a", Gloss = "I (1sg plain)", Spelling = "나", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "neo", Pos = "PRON", UR = "n ʌ", Gloss = "you (2sg plain)", Spelling = "너", SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "uri", Pos = "PRON", UR = "u ɾ i", Gloss = "we / our (1pl)", Spelling = "우리", SemanticTags = ["pron:1pl", "animate", "human"] },
                new() { Lemma = "gong", Pos = "NUM", UR = "k o ŋ", Gloss = "zero (0)", Spelling = "공", SemanticTags = ["num:0"] },
                new() { Lemma = "hana", Pos = "NUM", UR = "h a n a", Gloss = "one (1)", Spelling = "하나", SemanticTags = ["num:1"] },
                new() { Lemma = "dul", Pos = "NUM", UR = "t u l", Gloss = "two (2)", Spelling = "둘", SemanticTags = ["num:2"] },
                new() { Lemma = "set", Pos = "NUM", UR = "s e t", Gloss = "three (3)", Spelling = "셋", SemanticTags = ["num:3"] },
                new() { Lemma = "net", Pos = "NUM", UR = "n e t", Gloss = "four (4)", Spelling = "넷", SemanticTags = ["num:4"] },
                new() { Lemma = "daseot", Pos = "NUM", UR = "t a s ʌ t", Gloss = "five (5)", Spelling = "다섯", SemanticTags = ["num:5"] },
                new() { Lemma = "ilgop", Pos = "NUM", UR = "i l k o p", Gloss = "seven (7)", Spelling = "일곱", SemanticTags = ["num:7"] },
                new() { Lemma = "ahop", Pos = "NUM", UR = "a h o p", Gloss = "nine (9)", Spelling = "아홉", SemanticTags = ["num:9"] },
                new() { Lemma = "yeol", Pos = "NUM", UR = "i ʌ l", Gloss = "ten (10)", Spelling = "열", SemanticTags = ["num:10"] },
                new() { Lemma = "seumul", Pos = "NUM", UR = "s ɯ m u l", Gloss = "twenty (20)", Spelling = "스물", SemanticTags = ["num:20"] },
                new() { Lemma = "baek", Pos = "NUM", UR = "p ɛ k", Gloss = "one hundred (100)", Spelling = "백", SemanticTags = ["num:100"] }
            },
            Affixes = new()
            {
                new() { Name = "Topic -neun", Pos = "N", FeatureName = "Case", FeatureValue = "Nom", Affix = "-n ɯ n", IsPrefix = false, Condition = "[manner=vowel]", Enabled = true },
                new() { Name = "Topic -eun", Pos = "N", FeatureName = "Case", FeatureValue = "Nom", Affix = "-ɯ n", IsPrefix = false, Condition = "[-sonorant]", Enabled = true },
                new() { Name = "Object -reul", Pos = "N", FeatureName = "Case", FeatureValue = "Acc", Affix = "-ɾ ɯ l", IsPrefix = false, Condition = "[manner=vowel]", Enabled = true },
                new() { Name = "Object -eul", Pos = "N", FeatureName = "Case", FeatureValue = "Acc", Affix = "-ɯ l", IsPrefix = false, Condition = "[-sonorant]", Enabled = true },
                new() { Name = "Plural -deul", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-t ɯ l", IsPrefix = false, Enabled = true },
                new() { Name = "Honorific -si-", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-s i", IsPrefix = false, Enabled = true },
                new() { Name = "Past -eot-", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-ʌ s͈", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SOV,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Postposition,
                ProDrop = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 10,
                SubBase = 0,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "",
                MultiplierLinker = "",
                OrdinalPrefix = "tɕ e-",
                OrdinalSuffix = "-p͈ ʌ n",
                Classifier = "gɛ"
            },
            OrthographyRules = new()
            {
                new() { Phone = "pʰ", Grapheme = "p", Enabled = true },
                new() { Phone = "tʰ", Grapheme = "t", Enabled = true },
                new() { Phone = "kʰ", Grapheme = "k", Enabled = true },
                new() { Phone = "tɕʰ", Grapheme = "ch", Enabled = true },
                new() { Phone = "p͈", Grapheme = "pp", Enabled = true },
                new() { Phone = "t͈", Grapheme = "tt", Enabled = true },
                new() { Phone = "k͈", Grapheme = "kk", Enabled = true },
                new() { Phone = "s͈", Grapheme = "ss", Enabled = true },
                new() { Phone = "tɕ͈", Grapheme = "jj", Enabled = true },
                new() { Phone = "p", Grapheme = "b", Enabled = true },
                new() { Phone = "t", Grapheme = "d", Enabled = true },
                new() { Phone = "k", Grapheme = "g", Enabled = true },
                new() { Phone = "tɕ", Grapheme = "j", Enabled = true },
                new() { Phone = "ŋ", Grapheme = "ng", Enabled = true },
                new() { Phone = "ɾ", Grapheme = "r", Enabled = true },
                new() { Phone = "ʌ", Grapheme = "eo", Enabled = true },
                new() { Phone = "ɯ", Grapheme = "eu", Enabled = true },
                new() { Phone = "ɛ", Grapheme = "ae", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.None,
            WritingSystem = WritingSystemEngine.CreateForLanguage("korean"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateWelshPresetProject()
    {
        var consonants = new[]
        {
            "p", "t", "k", "b", "d", "g",
            "m", "n", "ŋ", "r", "r̥", "f", "v", "θ", "ð", "s", "ʃ", "x", "h", "ɬ", "l", "j", "w", "tʃ"
        };
        var vowels = new[] { "a", "aː", "e", "eː", "i", "iː", "o", "oː", "u", "uː", "ɨ", "ɨː", "ə" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();

        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Welsh (Cymraeg)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CVC", Weight = 4 },
                new() { Pattern = "CV", Weight = 3 },
                new() { Pattern = "CCVC", Weight = 2 },
                new() { Pattern = "CVCC", Weight = 1 },
                new() { Pattern = "V", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "p", "t", "k", "b", "d", "g", "m", "n", "r", "r̥", "f", "v", "θ", "ð", "s", "ʃ", "x", "h", "ɬ", "l", "j", "w", "tʃ",
                    "pr", "tr", "kr", "br", "dr", "gr", "fr", "θr", "pl", "kl", "bl", "gl", "fl", "gw", "xw", "sp", "st", "sk", "sn", "sm", "sw"
                },
                AllowedCodas = new()
                {
                    "p", "t", "k", "b", "d", "g", "m", "n", "ŋ", "r", "l", "ɬ", "f", "v", "θ", "ð", "s", "x", "tʃ",
                    "nt", "nd", "mp", "rt", "rd", "lt", "ld", "st", "sk", "rn", "rm", "rθ", "xt", "vr"
                },
                MaxOnsetCluster = 2,
                MaxCodaCluster = 2,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Penultimate,
            PhonologyRules = new()
            {
                new() { Name = "Soft Mutation: Intervocalic /p/ Lenition", Target = "p", Replacement = "b", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Soft Mutation: Intervocalic /t/ Lenition", Target = "t", Replacement = "d", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Soft Mutation: Intervocalic /k/ Lenition", Target = "k", Replacement = "g", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Soft Mutation: Intervocalic /b/ Spirantization", Target = "b", Replacement = "v", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Brythonic *s -> h Initial Shift", Era = "Proto-Brythonic", Target = "s", Replacement = "h", PrevPhone = "#", NextPhone = "V", Enabled = true },
                new() { Name = "Intervocalic Stop Voicing (*p -> b / V__V)", Era = "Brythonic Lenition", Target = "p", Replacement = "b", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Intervocalic Stop Voicing (*t -> d / V__V)", Era = "Brythonic Lenition", Target = "t", Replacement = "d", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Intervocalic Stop Voicing (*k -> g / V__V)", Era = "Brythonic Lenition", Target = "k", Replacement = "g", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Long High Back Fronting (*uː -> ɨː)", Era = "Old Welsh", Target = "uː", Replacement = "ɨː", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "y", Pos = "DET", UR = "ə", Gloss = "the (before consonant)", Spelling = "y", SemanticTags = ["det:def"] },
                new() { Lemma = "yr", Pos = "DET", UR = "ə r", Gloss = "the (before vowel/h)", Spelling = "yr", SemanticTags = ["det:def"] },
                new() { Lemma = "un_det", Pos = "DET", UR = "iː n", Gloss = "a / one", Spelling = "un", SemanticTags = ["det:indef"] },
                new() { Lemma = "dyn", Pos = "N", UR = "d iː n", Gloss = "person / man", Etymology = "Proto-Celtic *gdonyos", Spelling = "dyn", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "d ə n j o n" }, SemanticTags = ["animate", "human"] },
                new() { Lemma = "plentyn", Pos = "N", UR = "p l e n t ɨ n", Gloss = "child", Spelling = "plentyn", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "p l a n t" }, SemanticTags = ["animate", "human"] },
                new() { Lemma = "ci", Pos = "N", UR = "k iː", Gloss = "dog / hound", Etymology = "Proto-Celtic *kū", Spelling = "ci", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "k ɨː n" }, ProtoUR = "k uː", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "cath", Pos = "N", UR = "k a θ", Gloss = "cat", Spelling = "cath", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "dwr", Pos = "N", UR = "d uː r", Gloss = "water", Etymology = "Proto-Celtic *dubrom", Spelling = "dŵr", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "tan", Pos = "N", UR = "t aː n", Gloss = "fire", Spelling = "tân", SemanticTags = ["fire", "concrete"] },
                new() { Lemma = "ty", Pos = "N", UR = "t ɨː", Gloss = "house / home", Etymology = "Proto-Celtic *tegos", Spelling = "tŷ", ProtoUR = "t e g o s", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "llyfr", Pos = "N", UR = "ɬ ə v r", Gloss = "book", Spelling = "llyfr", SemanticTags = ["concrete"] },
                new() { Lemma = "nos", Pos = "N", UR = "n oː s", Gloss = "night", Etymology = "Proto-Celtic *noxs", Spelling = "nos", SemanticTags = ["time"] },
                new() { Lemma = "haul", Pos = "N", UR = "h a u l", Gloss = "sun", Spelling = "haul", SemanticTags = ["time"] },
                new() { Lemma = "tad", Pos = "N", UR = "t aː d", Gloss = "father", Spelling = "tad", SemanticTags = ["animate", "human"] },
                new() { Lemma = "mam", Pos = "N", UR = "m a m", Gloss = "mother", Spelling = "mam", SemanticTags = ["animate", "human"] },
                new() { Lemma = "gweld", Pos = "V", UR = "g w e l d", Gloss = "see / behold", Spelling = "gweld", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "g w e l o ð" } },
                new() { Lemma = "caru", Pos = "V", UR = "k a r ɨ", Gloss = "love / cherish", Spelling = "caru", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "k a r o ð" } },
                new() { Lemma = "rhedeg", Pos = "V", UR = "r̥ e d e g", Gloss = "run / race", Spelling = "rhedeg" },
                new() { Lemma = "bwyta", Pos = "V", UR = "b u i t a", Gloss = "eat", Spelling = "bwyta" },
                new() { Lemma = "rhoi", Pos = "V", UR = "r̥ o i", Gloss = "give / put", Spelling = "rhoi", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "r̥ o ð o ð" } },
                new() { Lemma = "bach", Pos = "ADJ", UR = "b aː x", Gloss = "small / little", Spelling = "bach" },
                new() { Lemma = "mawr", Pos = "ADJ", UR = "m a u r", Gloss = "big / great", Spelling = "mawr" },
                new() { Lemma = "da", Pos = "ADJ", UR = "d aː", Gloss = "good", Spelling = "da" },
                new() { Lemma = "hen", Pos = "ADJ", UR = "h eː n", Gloss = "old / ancient", Spelling = "hen" },
                new() { Lemma = "yn", Pos = "PREP", UR = "ə n", Gloss = "in / at", Spelling = "yn" },
                new() { Lemma = "gyda", Pos = "PREP", UR = "g ə d a", Gloss = "with", Spelling = "gyda" },
                new() { Lemma = "a_conj", Pos = "CONJ", UR = "a", Gloss = "and", Spelling = "a" },
                new() { Lemma = "nid", Pos = "NEG", UR = "n iː d", Gloss = "not", Spelling = "nid" },
                new() { Lemma = "mi", Pos = "PRON", UR = "m iː", Gloss = "I (1sg)", Spelling = "mi", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "ti", Pos = "PRON", UR = "t iː", Gloss = "you (2sg)", Spelling = "ti", SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "ef", Pos = "PRON", UR = "eː v", Gloss = "he (3sg)", Spelling = "ef", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "dim", Pos = "NUM", UR = "d i m", Gloss = "zero / nothing (0)", Spelling = "dim", SemanticTags = ["num:0"] },
                new() { Lemma = "un", Pos = "NUM", UR = "iː n", Gloss = "one (1)", Spelling = "un", SemanticTags = ["num:1"] },
                new() { Lemma = "dau", Pos = "NUM", UR = "d a u", Gloss = "two (2)", Spelling = "dau", SemanticTags = ["num:2"] },
                new() { Lemma = "tri", Pos = "NUM", UR = "t r iː", Gloss = "three (3)", Spelling = "tri", SemanticTags = ["num:3"] },
                new() { Lemma = "pedwar", Pos = "NUM", UR = "p e d w a r", Gloss = "four (4)", Spelling = "pedwar", SemanticTags = ["num:4"] },
                new() { Lemma = "pump", Pos = "NUM", UR = "p i m p", Gloss = "five (5)", Spelling = "pump", SemanticTags = ["num:5"] },
                new() { Lemma = "chwech", Pos = "NUM", UR = "x w eː x", Gloss = "six (6)", Spelling = "chwech", SemanticTags = ["num:6"] },
                new() { Lemma = "saith", Pos = "NUM", UR = "s a i θ", Gloss = "seven (7)", Spelling = "saith", SemanticTags = ["num:7"] },
                new() { Lemma = "wyth", Pos = "NUM", UR = "u i θ", Gloss = "eight (8)", Spelling = "wyth", SemanticTags = ["num:8"] },
                new() { Lemma = "naw", Pos = "NUM", UR = "n a u", Gloss = "nine (9)", Spelling = "naw", SemanticTags = ["num:9"] },
                new() { Lemma = "deg", Pos = "NUM", UR = "d eː g", Gloss = "ten (10)", Spelling = "deg", SemanticTags = ["num:10"] },
                new() { Lemma = "pymtheg", Pos = "NUM", UR = "p ə m θ e g", Gloss = "fifteen (15)", Spelling = "pymtheg", SemanticTags = ["num:15"] },
                new() { Lemma = "ugain", Pos = "NUM", UR = "ɨ g a n", Gloss = "twenty (20, vigesimal base)", Spelling = "ugain", SemanticTags = ["num:20"] },
                new() { Lemma = "cant", Pos = "NUM", UR = "k a n t", Gloss = "one hundred (100)", Spelling = "cant", SemanticTags = ["num:100"] }
            },
            Affixes = new()
            {
                new() { Name = "Plural -au", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-a u", IsPrefix = false, Enabled = true },
                new() { Name = "Plural -ion", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-j o n", IsPrefix = false, Condition = "[+sonorant]", Enabled = true },
                new() { Name = "3sg Pres -a", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-a", IsPrefix = false, Enabled = true },
                new() { Name = "Past Preterite -odd", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-o ð", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.VSO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.AfterNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 20,
                SubBase = 10,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "ar",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = "-v e d",
                Classifier = ""
            },
            OrthographyRules = new()
            {
                new() { Phone = "k", Grapheme = "c", Enabled = true },
                new() { Phone = "v", Grapheme = "f", Enabled = true },
                new() { Phone = "f", Grapheme = "ff", Enabled = true },
                new() { Phone = "θ", Grapheme = "th", Enabled = true },
                new() { Phone = "ð", Grapheme = "dd", Enabled = true },
                new() { Phone = "x", Grapheme = "ch", Enabled = true },
                new() { Phone = "ɬ", Grapheme = "ll", Enabled = true },
                new() { Phone = "r̥", Grapheme = "rh", Enabled = true },
                new() { Phone = "ŋ", Grapheme = "ng", Enabled = true },
                new() { Phone = "ʃ", Grapheme = "si", Enabled = true },
                new() { Phone = "tʃ", Grapheme = "ts", Enabled = true },
                new() { Phone = "j", Grapheme = "i", Enabled = true },
                new() { Phone = "ɨ", Grapheme = "u", Enabled = true },
                new() { Phone = "ɨː", Grapheme = "û", Enabled = true },
                new() { Phone = "ə", Grapheme = "y", Enabled = true },
                new() { Phone = "aː", Grapheme = "â", Enabled = true },
                new() { Phone = "eː", Grapheme = "ê", Enabled = true },
                new() { Phone = "iː", Grapheme = "î", Enabled = true },
                new() { Phone = "oː", Grapheme = "ô", Enabled = true },
                new() { Phone = "uː", Grapheme = "ŵ", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("welsh"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateAramaicPresetProject()
    {
        var consonants = new[]
        {
            "ʔ", "b", "g", "d", "h", "w", "z", "ħ", "tˤ", "j", "k", "l", "m", "n", "s", "ʕ", "p", "sˤ", "q", "r", "ʃ", "t",
            "v", "ɣ", "ð", "x", "f", "θ"
        };
        var vowels = new[] { "a", "aː", "e", "eː", "i", "iː", "o", "oː", "u", "uː" };
        var spirants = new HashSet<string>(StringComparer.Ordinal) { "v", "ɣ", "ð", "x", "f", "θ" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C", weight: spirants.Contains(c) ? 0 : 2))
            .Concat(vowels.Select(v => CreatePhoneme(v, "V")))
            .ToList();

        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Imperial & Syriac Aramaic (ܐܪܡܝܐ)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "CVC", Weight = 4 },
                new() { Pattern = "CCV", Weight = 1 },
                new() { Pattern = "CCVC", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "ʔ", "b", "g", "d", "h", "w", "z", "ħ", "tˤ", "j", "k", "l", "m", "n", "s", "ʕ", "p", "sˤ", "q", "r", "ʃ", "t",
                    "tl", "br", "ʃm", "kt", "ml", "tr", "zʕ", "ħd", "tm"
                },
                AllowedCodas = new()
                {
                    "ʔ", "b", "g", "d", "h", "w", "z", "ħ", "tˤ", "j", "k", "l", "m", "n", "s", "ʕ", "p", "sˤ", "q", "r", "ʃ", "t",
                    "v", "ɣ", "ð", "x", "f", "θ"
                },
                MaxOnsetCluster = 2,
                MaxCodaCluster = 1,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Final,
            PhonologyRules = new()
            {
                new() { Name = "Begadkefat: Post-Vocalic /b/ -> [v]", Target = "b", Replacement = "v", PrevPhone = "V", NextPhone = null, Condition = "", Enabled = true },
                new() { Name = "Begadkefat: Post-Vocalic /k/ -> [x]", Target = "k", Replacement = "x", PrevPhone = "V", NextPhone = null, Condition = "", Enabled = true },
                new() { Name = "Begadkefat: Post-Vocalic /p/ -> [f]", Target = "p", Replacement = "f", PrevPhone = "V", NextPhone = null, Condition = "", Enabled = true },
                new() { Name = "Begadkefat: Post-Vocalic /t/ -> [θ]", Target = "t", Replacement = "θ", PrevPhone = "V", NextPhone = null, Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Proto-Aramaic Interdental Merger (*θ -> t)", Era = "Old Aramaic", Target = "θ", Replacement = "t", Enabled = true },
                new() { Name = "Proto-Aramaic Interdental Merger (*ð -> d)", Era = "Old Aramaic", Target = "ð", Replacement = "d", Enabled = true },
                new() { Name = "Western Syriac Zqapa Vowel Shift (*aː -> oː)", Era = "Western Syriac", Target = "aː", Replacement = "oː", Enabled = true },
                new() { Name = "Begadkefat Post-Vocalic Spirantization (*p -> f)", Era = "Middle Aramaic", Target = "p", Replacement = "f", PrevPhone = "V", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "ha", Pos = "DET", UR = "h aː", Gloss = "that / demonstrative", Spelling = "ܗܐ", SemanticTags = ["det:def"] },
                new() { Lemma = "had", Pos = "DET", UR = "ħ a d", Gloss = "a / one (indef)", Spelling = "ܚܕ", SemanticTags = ["det:indef"] },
                new() { Lemma = "malka", Pos = "N", UR = "m a l k aː", Gloss = "king / sovereign", Etymology = "Proto-Semitic *malk-", Spelling = "ܡܠܟܐ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "m a l k eː" }, SemanticTags = ["animate", "human"] },
                new() { Lemma = "gavra", Pos = "N", UR = "g a v r aː", Gloss = "man / person", Spelling = "ܓܒܪܐ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "g a v r iː n" }, SemanticTags = ["animate", "human"] },
                new() { Lemma = "kalba", Pos = "N", UR = "k a l b aː", Gloss = "dog / hound", Etymology = "Proto-Semitic *kalb-", Spelling = "ܟܠܒܐ", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "maya", Pos = "N", UR = "m a j aː", Gloss = "water", Etymology = "Proto-Semitic *may-", Spelling = "ܡܝܐ", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "nura", Pos = "N", UR = "n uː r aː", Gloss = "fire", Spelling = "ܢܘܪܐ", SemanticTags = ["fire", "concrete"] },
                new() { Lemma = "bayta", Pos = "N", UR = "b a j t aː", Gloss = "house / home", Etymology = "Proto-Semitic *bayt-", Spelling = "ܒܝܬܐ", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "sefra", Pos = "N", UR = "s e f r aː", Gloss = "book / scroll", Spelling = "ܣܦܪܐ", SemanticTags = ["concrete"] },
                new() { Lemma = "lelya", Pos = "N", UR = "l e l j aː", Gloss = "night", Spelling = "ܠܠܝܐ", SemanticTags = ["time"] },
                new() { Lemma = "yamma", Pos = "N", UR = "j a m m aː", Gloss = "sea", Spelling = "ܝܡܐ", SemanticTags = ["liquid", "place"] },
                new() { Lemma = "ava", Pos = "N", UR = "ʔ a v aː", Gloss = "father", Spelling = "ܐܒܐ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "emma", Pos = "N", UR = "ʔ e m m aː", Gloss = "mother", Spelling = "ܐܡܐ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "khaza", Pos = "V", UR = "ħ a z aː", Gloss = "see / behold", Spelling = "ܚܙܐ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ħ a z aː" } },
                new() { Lemma = "katav", Pos = "V", UR = "k a θ a v", Gloss = "write / inscribe", Spelling = "ܟܬܒ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Pres"] = "k aː θ e v" } },
                new() { Lemma = "rakhem", Pos = "V", UR = "r a ħ e m", Gloss = "love / have mercy", Spelling = "ܪܚܡ" },
                new() { Lemma = "akhal", Pos = "V", UR = "ʔ a x a l", Gloss = "eat / consume", Spelling = "ܐܟܠ" },
                new() { Lemma = "yehav", Pos = "V", UR = "j e h a v", Gloss = "give / grant", Spelling = "ܝܗܒ" },
                new() { Lemma = "rab", Pos = "ADJ", UR = "r a b", Gloss = "great / large", Spelling = "ܪܒ" },
                new() { Lemma = "zeer", Pos = "ADJ", UR = "z ʕ eː r", Gloss = "small / little", Spelling = "ܙܥܝܪ" },
                new() { Lemma = "tav", Pos = "ADJ", UR = "tˤ aː v", Gloss = "good / noble", Spelling = "ܛܒ" },
                new() { Lemma = "be", Pos = "PREP", UR = "b e", Gloss = "in / within", Spelling = "ܒ" },
                new() { Lemma = "am", Pos = "PREP", UR = "ʕ a m", Gloss = "with", Spelling = "ܥܡ" },
                new() { Lemma = "we", Pos = "CONJ", UR = "w e", Gloss = "and", Spelling = "ܘ" },
                new() { Lemma = "la", Pos = "NEG", UR = "l aː", Gloss = "not", Spelling = "ܠܐ" },
                new() { Lemma = "de", Pos = "COMP", UR = "d e", Gloss = "that / which", Spelling = "ܕ" },
                new() { Lemma = "ena", Pos = "PRON", UR = "ʔ e n aː", Gloss = "I (1sg)", Spelling = "ܐܢܐ", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "att", Pos = "PRON", UR = "ʔ a t", Gloss = "you (2sg)", Spelling = "ܐܢܬ", SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "hu", Pos = "PRON", UR = "h uː", Gloss = "he (3sg)", Spelling = "ܗܘ", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "khda", Pos = "NUM", UR = "ħ d aː", Gloss = "one (1)", Spelling = "ܚܕܐ", SemanticTags = ["num:1"] },
                new() { Lemma = "tren", Pos = "NUM", UR = "t r eː n", Gloss = "two (2)", Spelling = "ܬܪܝܢ", SemanticTags = ["num:2"] },
                new() { Lemma = "tlata", Pos = "NUM", UR = "t l aː θ aː", Gloss = "three (3)", Spelling = "ܬܠܬܐ", SemanticTags = ["num:3"] },
                new() { Lemma = "arba", Pos = "NUM", UR = "ʔ a r b a ʕ", Gloss = "four (4)", Spelling = "ܐܪܒܥ", SemanticTags = ["num:4"] },
                new() { Lemma = "khamsha", Pos = "NUM", UR = "ħ a m ʃ aː", Gloss = "five (5)", Spelling = "ܚܡܫܐ", SemanticTags = ["num:5"] },
                new() { Lemma = "shta", Pos = "NUM", UR = "ʃ e t aː", Gloss = "six (6)", Spelling = "ܫܬܐ", SemanticTags = ["num:6"] },
                new() { Lemma = "shava", Pos = "NUM", UR = "ʃ a v ʕ aː", Gloss = "seven (7)", Spelling = "ܫܒܥܐ", SemanticTags = ["num:7"] },
                new() { Lemma = "tmanya", Pos = "NUM", UR = "t m aː n j aː", Gloss = "eight (8)", Spelling = "ܬܡܢܝܐ", SemanticTags = ["num:8"] },
                new() { Lemma = "tsha", Pos = "NUM", UR = "t e ʃ ʕ aː", Gloss = "nine (9)", Spelling = "ܬܫܥܐ", SemanticTags = ["num:9"] },
                new() { Lemma = "esra", Pos = "NUM", UR = "ʕ e s r aː", Gloss = "ten (10)", Spelling = "ܥܣܪܐ", SemanticTags = ["num:10"] },
                new() { Lemma = "mea", Pos = "NUM", UR = "m e ʔ aː", Gloss = "one hundred (100)", Spelling = "ܡܐܐ", SemanticTags = ["num:100"] }
            },
            Affixes = new()
            {
                new() { Name = "Emphatic State -ā", Pos = "N", FeatureName = "Case", FeatureValue = "Nom", Affix = "-aː", IsPrefix = false, Enabled = true },
                new() { Name = "Masc Plural -īn", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-iː n", IsPrefix = false, Enabled = true },
                new() { Name = "Active Participle (CaCeC)", Pos = "V", FeatureName = "Tense", FeatureValue = "Pres", Affix = "C1 aː C2 e C3", IsPrefix = false, AffixType = AffixType.Template, Enabled = true },
                new() { Name = "Perfective Root (C1aC2aC3)", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "C1 a C2 a C3", IsPrefix = false, AffixType = AffixType.Template, Enabled = true },
                new() { Name = "3sg Imperfective ne-", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "n e-", IsPrefix = true, Enabled = true }
            },
            WordOrder = WordOrder.VSO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.AfterNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 10,
                SubBase = 0,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "u",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = "-aː j aː",
                Classifier = ""
            },
            OrthographyRules = new()
            {
                new() { Phone = "ʔ", Grapheme = "'", Enabled = true },
                new() { Phone = "ħ", Grapheme = "hh", Enabled = true },
                new() { Phone = "tˤ", Grapheme = "tt", Enabled = true },
                new() { Phone = "j", Grapheme = "y", Enabled = true },
                new() { Phone = "ʕ", Grapheme = "aa", Enabled = true },
                new() { Phone = "sˤ", Grapheme = "ss", Enabled = true },
                new() { Phone = "ʃ", Grapheme = "sh", Enabled = true },
                new() { Phone = "ɣ", Grapheme = "gh", Enabled = true },
                new() { Phone = "ð", Grapheme = "dh", Enabled = true },
                new() { Phone = "x", Grapheme = "kh", Enabled = true },
                new() { Phone = "θ", Grapheme = "th", Enabled = true },
                new() { Phone = "aː", Grapheme = "ā", Enabled = true },
                new() { Phone = "eː", Grapheme = "ē", Enabled = true },
                new() { Phone = "iː", Grapheme = "ī", Enabled = true },
                new() { Phone = "oː", Grapheme = "ō", Enabled = true },
                new() { Phone = "uː", Grapheme = "ū", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.None,
            WritingSystem = WritingSystemEngine.CreateForLanguage("aramaic"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateCherokeePresetProject()
    {
        var consonants = new[]
        {
            "t", "d", "k", "g", "kʷ", "ʔ", "ts", "tɬ", "s", "h", "m", "n", "l", "j", "w"
        };
        var vowels = new[] { "a", "aː", "e", "eː", "i", "iː", "o", "oː", "u", "uː", "ʌ̃", "ʌ̃ː" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C", weight: c == "m" ? 1 : 2))
            .Concat(vowels.Select(v => CreatePhoneme(v, "V")))
            .ToList();

        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Cherokee (ᏣᎳᎩ / Tsalagi)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 5 },
                new() { Pattern = "V", Weight = 2 },
                new() { Pattern = "CVC", Weight = 2 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "t", "d", "k", "g", "kʷ", "ʔ", "ts", "tɬ", "s", "h", "m", "n", "l", "j", "w",
                    "st", "sk", "hn", "tl"
                },
                AllowedCodas = new() { "ʔ", "s", "h", "n", "l" },
                MaxOnsetCluster = 2,
                MaxCodaCluster = 1,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Penultimate,
            PhonologyRules = new()
            {
                new() { Name = "Aspiration before /h/ (d -> t / __h)", Target = "d", Replacement = "t", PrevPhone = null, NextPhone = "h", Condition = "", Enabled = true },
                new() { Name = "Aspiration before /h/ (g -> k / __h)", Target = "g", Replacement = "k", PrevPhone = null, NextPhone = "h", Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Overhill Cherokee Lateral Shift (*r -> l)", Era = "Proto-Cherokee", Target = "r", Replacement = "l", Enabled = true },
                new() { Name = "Labiovelar Labial Shift (*p -> kʷ)", Era = "Proto-Iroquoian", Target = "p", Replacement = "kʷ", Enabled = true },
                new() { Name = "Nasal Vowel Genesis (*a -> ʌ̃ / __n)", Era = "Early Cherokee", Target = "a", Replacement = "ʌ̃", NextPhone = "n", Enabled = true },
                new() { Name = "Final Glottal Reduction (*k -> ʔ / __#)", Era = "Modern Cherokee", Target = "k", Replacement = "ʔ", NextPhone = "#", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "hia", Pos = "DET", UR = "h i a", Gloss = "this (proximal)", Spelling = "ᎯᎠ", SemanticTags = ["det:def"] },
                new() { Lemma = "na", Pos = "DET", UR = "n a", Gloss = "that / the (distal)", Spelling = "Ꮎ", SemanticTags = ["det:def"] },
                new() { Lemma = "yvwi", Pos = "N", UR = "j ʌ̃ w i", Gloss = "person / human", Spelling = "ᏴᏫ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "atsutsa", Pos = "N", UR = "a t s u t s a", Gloss = "boy / child", Spelling = "ᎠᏧᏣ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "gili", Pos = "N", UR = "g i l i", Gloss = "dog", Spelling = "ᎩᎵ", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "wesa", Pos = "N", UR = "w e s a", Gloss = "cat", Spelling = "ᏪᏌ", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "yona", Pos = "N", UR = "j o n a", Gloss = "bear", Spelling = "ᏲᎾ", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "ama", Pos = "N", UR = "a m a", Gloss = "water", Spelling = "ᎠᎹ", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "atsila", Pos = "N", UR = "a t s i l a", Gloss = "fire", Spelling = "ᎠᏥᎳ", SemanticTags = ["fire", "concrete"] },
                new() { Lemma = "galvsgi", Pos = "N", UR = "g a l ʌ̃ s g i", Gloss = "house / shelter", Spelling = "ᎦᎸᏍᎩ", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "goweli", Pos = "N", UR = "g o w e l i", Gloss = "book / letter", Spelling = "ᎪᏪᎵ", SemanticTags = ["concrete"] },
                new() { Lemma = "nvda", Pos = "N", UR = "n ʌ̃ d a", Gloss = "sun / moon", Spelling = "ᏅᏓ", SemanticTags = ["time"] },
                new() { Lemma = "etoda", Pos = "N", UR = "e t o d a", Gloss = "father", Spelling = "ᎡᏙᏓ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "etsi", Pos = "N", UR = "e t s i", Gloss = "mother", Spelling = "ᎡᏥ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "agowhtiha", Pos = "V", UR = "a g o w a t i h a", Gloss = "see / look at", Spelling = "ᎠᎪᏩᏘᎭ" },
                new() { Lemma = "ageyuha", Pos = "V", UR = "a g e j u h a", Gloss = "love / care for", Spelling = "ᎠᎨᏳᎭ" },
                new() { Lemma = "agiyostiha", Pos = "V", UR = "a g i j o s t i h a", Gloss = "eat / consume", Spelling = "ᎠᎩᏲᏍᏘᎭ" },
                new() { Lemma = "adati", Pos = "V", UR = "a d a t i", Gloss = "give", Spelling = "ᎠᏓᏘ" },
                new() { Lemma = "atali", Pos = "V", UR = "a t a l i", Gloss = "run / climb", Spelling = "ᎠᏔᎵ" },
                new() { Lemma = "uwohli", Pos = "ADJ", UR = "u w o h l i", Gloss = "good / fine", Spelling = "ᎤᏬᎵ" },
                new() { Lemma = "equa", Pos = "ADJ", UR = "e kʷ aː", Gloss = "large / great", Spelling = "ᎡᏆ" },
                new() { Lemma = "usti", Pos = "ADJ", UR = "u s t i", Gloss = "small / little", Spelling = "ᎤᏍᏗ" },
                new() { Lemma = "tsalagi", Pos = "N", UR = "t s a l a g i", Gloss = "Cherokee", Spelling = "ᏣᎳᎩ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "gatlvhdi", Pos = "PREP", UR = "g a tɬ ʌ̃ h d i", Gloss = "near / at", Spelling = "ᎦᏝᎲᏗ" },
                new() { Lemma = "ale", Pos = "CONJ", UR = "a l e", Gloss = "and", Spelling = "ᎠᎴ" },
                new() { Lemma = "tla", Pos = "NEG", UR = "tɬ aː", Gloss = "not / no", Spelling = "Ꮭ" },
                new() { Lemma = "ayv", Pos = "PRON", UR = "a j ʌ̃", Gloss = "I (1sg)", Spelling = "ᎠᏴ", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "nihi", Pos = "PRON", UR = "n i h i", Gloss = "you (2sg)", Spelling = "ᏂᎯ", SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "tla_zero", Pos = "NUM", UR = "tɬ aː", Gloss = "zero / none (0)", Spelling = "Ꮭ", SemanticTags = ["num:0"] },
                new() { Lemma = "saquu", Pos = "NUM", UR = "s a kʷ u", Gloss = "one (1)", Spelling = "ᏌᏊ", SemanticTags = ["num:1"] },
                new() { Lemma = "tali", Pos = "NUM", UR = "t aː l i", Gloss = "two (2)", Spelling = "ᏔᎵ", SemanticTags = ["num:2"] },
                new() { Lemma = "tsoi", Pos = "NUM", UR = "t s o i", Gloss = "three (3)", Spelling = "ᏦᎢ", SemanticTags = ["num:3"] },
                new() { Lemma = "nvhgi", Pos = "NUM", UR = "n ʌ̃ h g i", Gloss = "four (4)", Spelling = "ᏅᎩ", SemanticTags = ["num:4"] },
                new() { Lemma = "hisgi", Pos = "NUM", UR = "h i s g i", Gloss = "five (5)", Spelling = "ᎯᏍᎩ", SemanticTags = ["num:5"] },
                new() { Lemma = "sudali", Pos = "NUM", UR = "s u d a l i", Gloss = "six (6)", Spelling = "ᏑᏓᎵ", SemanticTags = ["num:6"] },
                new() { Lemma = "galiquogi", Pos = "NUM", UR = "g a l i kʷ o g i", Gloss = "seven (7)", Spelling = "ᎦᎵᏉᎩ", SemanticTags = ["num:7"] },
                new() { Lemma = "tsunela", Pos = "NUM", UR = "t s u n e l a", Gloss = "eight (8)", Spelling = "ᏧᏁᎳ", SemanticTags = ["num:8"] },
                new() { Lemma = "sohnela", Pos = "NUM", UR = "s o h n e l a", Gloss = "nine (9)", Spelling = "ᏐᏁᎳ", SemanticTags = ["num:9"] },
                new() { Lemma = "skohi", Pos = "NUM", UR = "s k o h i", Gloss = "ten (10)", Spelling = "ᏍᎪᎯ", SemanticTags = ["num:10"] }
            },
            Affixes = new()
            {
                new() { Name = "1sg Actor tsi-", Pos = "V", FeatureName = "Agreement", FeatureValue = "1sg", Affix = "t s i-", IsPrefix = true, Enabled = true },
                new() { Name = "2sg Actor hi-", Pos = "V", FeatureName = "Agreement", FeatureValue = "2sg", Affix = "h i-", IsPrefix = true, Enabled = true },
                new() { Name = "3sg Actor a-", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "a-", IsPrefix = true, Enabled = true },
                new() { Name = "3pl Animate ani-", Pos = "V", FeatureName = "Agreement", FeatureValue = "3pl", Affix = "a n i-", IsPrefix = true, Enabled = true },
                new() { Name = "Past / Remote u-", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "u-", IsPrefix = true, Enabled = true },
                new() { Name = "Animate Plural di-", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "d i-", IsPrefix = true, Enabled = true }
            },
            WordOrder = WordOrder.SOV,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Postposition,
                ProDrop = true,
                PolypersonalAgreement = true,
                AllowNounIncorporation = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 10,
                SubBase = 0,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = "-i",
                Classifier = ""
            },
            OrthographyRules = new()
            {
                new() { Phone = "kʷ", Grapheme = "qu", Enabled = true },
                new() { Phone = "ʔ", Grapheme = "'", Enabled = true },
                new() { Phone = "tɬ", Grapheme = "tl", Enabled = true },
                new() { Phone = "j", Grapheme = "y", Enabled = true },
                new() { Phone = "ʌ̃", Grapheme = "v", Enabled = true },
                new() { Phone = "ʌ̃ː", Grapheme = "v", Enabled = true },
                new() { Phone = "aː", Grapheme = "a", Enabled = true },
                new() { Phone = "eː", Grapheme = "e", Enabled = true },
                new() { Phone = "iː", Grapheme = "i", Enabled = true },
                new() { Phone = "oː", Grapheme = "o", Enabled = true },
                new() { Phone = "uː", Grapheme = "u", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.None,
            WritingSystem = WritingSystemEngine.CreateForLanguage("cherokee"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateStarterProject()
    {
        var consonants = new[] { "p", "t", "k", "ʃ", "s", "z" };
        var vowels = new[] { "a", "e", "i", "o", "u" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C"))
            .Concat(vowels.Select(v => CreatePhoneme(v, "V")))
            .ToList();

        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "My Conlang",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 3 },
                new() { Pattern = "CVC", Weight = 2 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new() { "pr", "tr", "kr", "sp", "st", "sk" },
                AllowedCodas = new() { "m", "n", "s", "t", "k", "r", "l" },
                MaxOnsetCluster = 2,
                MaxCodaCluster = 2,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.None,
            PhonologyRules = new()
            {
                new() { Name = "Intervocalic voicing", Target = "s", Replacement = "z", PrevPhone = "a", NextPhone = "a", Condition = "", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "person", Pos = "N", UR = "p e r s o n" },
                new() { Lemma = "fish", Pos = "N", UR = "f i ʃ" },
                new() { Lemma = "water", Pos = "N", UR = "k a s a" },
                new() { Lemma = "see", Pos = "V", UR = "s i" },
                new() { Lemma = "seek", Pos = "V", UR = "t i k a" },
                new() { Lemma = "small", Pos = "ADJ", UR = "s m a l" }
            },
            Affixes = new()
            {
                new() { Name = "Plural", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-i", IsPrefix = false, Enabled = true },
                new() { Name = "Past", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-ta", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SVO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig(),
            OrthographyRules = new()
            {
                new() { Phone = "ʃ", Grapheme = "sh", Enabled = true },
                new() { Phone = "t", Grapheme = "c", NextContext = "i", Enabled = true },
                new() { Phone = "k", Grapheme = "c", NextContext = "e", Enabled = true },
                new() { Phone = "k", Grapheme = "k", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateDefaultConfig(),
            Pipeline = new PipelineSelection()
        };
    }

    public static LanguageProject CreateEnglishPresetProject()
    {
        var consonants = new[]
        {
            "p", "t", "k", "b", "d", "g",
            "tʃ", "dʒ",
            "f", "v", "θ", "ð", "s", "z", "ʃ", "ʒ", "h",
            "m", "n", "ŋ",
            "l", "ɹ", "w", "j",
            "pʰ", "tʰ", "kʰ", "ɾ", "ɫ", "ɱ", "ɲ"
        };
        var vowels = new[]
        {
            "iː", "ɪ", "eɪ", "ɛ", "æ",
            "ɑː", "ɔː", "oʊ", "ʊ", "uː",
            "ʌ", "ə", "ɚ", "ɝː", "aɪ", "aʊ", "ɔɪ"
        };
        var allophones = new HashSet<string>(StringComparer.Ordinal) { "pʰ", "tʰ", "kʰ", "ɾ", "ɫ", "ɱ", "ɲ" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C", weight: allophones.Contains(c) ? 0 : 2))
            .Concat(vowels.Select(v => CreatePhoneme(v, "V", weight: v == "ə" ? 3 : 2)))
            .ToList();

        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "General American English",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 2 },
                new() { Pattern = "CVC", Weight = 3 },
                new() { Pattern = "(C)CVC(C)", Weight = 2 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "p", "t", "k", "b", "d", "g", "f", "v", "θ", "ð", "s", "z", "ʃ", "h", "m", "n", "l", "ɹ", "w", "j",
                    "tʃ", "dʒ", "pʰ", "tʰ", "kʰ",
                    "pl", "pr", "pɹ", "bl", "br", "bɹ", "kl", "kr", "kɹ", "kw", "gl", "gr", "gɹ",
                    "tr", "tɹ", "dr", "dɹ", "fl", "fr", "fɹ", "θr", "θɹ", "sl", "sm", "sn", "sp", "st", "sk", "sw",
                    "spl", "spr", "spɹ", "str", "stɹ", "skr", "skɹ"
                },
                AllowedCodas = new()
                {
                    "p", "t", "k", "b", "d", "g", "f", "v", "θ", "ð", "s", "z", "ʃ", "ʒ", "m", "n", "ŋ", "l", "ɫ", "ɹ",
                    "tʃ", "dʒ", "ɾ",
                    "st", "sk", "sp", "nt", "nd", "ns", "nz", "mp", "ŋk", "lt", "ld", "ɫt", "ɫd", "lk", "lp",
                    "rt", "rd", "rk", "rp", "rs", "rz", "ɹt", "ɹd", "ɹk", "ɹp", "ɹs", "ɹz", "ks", "ts", "dz", "ps",
                    "gz", "bz", "vz", "mz", "ɹks", "ɹts", "ɹdz", "kt", "gd", "bd", "zd", "pt", "ft"
                },
                MaxOnsetCluster = 3,
                MaxCodaCluster = 4,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Lexical,
            PhonologyRules = new()
            {
                new() { Name = "Aspirate /p/ in stressed onset", Target = "p", Replacement = "pʰ", PrevPhone = "$", NextPhone = "[+stressed]", Condition = "", Enabled = true },
                new() { Name = "Aspirate /t/ in stressed onset", Target = "t", Replacement = "tʰ", PrevPhone = "$", NextPhone = "[+stressed]", Condition = "", Enabled = true },
                new() { Name = "Aspirate /k/ in stressed onset", Target = "k", Replacement = "kʰ", PrevPhone = "$", NextPhone = "[+stressed]", Condition = "", Enabled = true },
                new() { Name = "Intervocalic /t/ Flapping", Target = "t", Replacement = "ɾ", PrevPhone = "V", NextPhone = "[-stressed]", Condition = "", Enabled = true },
                new() { Name = "Nasal Place Assimilation", Target = "n", Replacement = "[αplace]", PrevPhone = null, NextPhone = "[manner=stop]", Condition = "", Enabled = true },
                new() { Name = "Syllable-Final Dark L", Target = "l", Replacement = "ɫ", PrevPhone = null, NextPhone = "$", Condition = "", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "the", Pos = "DET", UR = "ð ə", Spelling = "the" },
                new() { Lemma = "a", Pos = "DET", UR = "ə", Spelling = "a" },
                new() { Lemma = "that", Pos = "COMP", UR = "ð æ t", Spelling = "that" },
                new() { Lemma = "who", Pos = "REL", UR = "h uː", Spelling = "who" },
                new() { Lemma = "and", Pos = "CONJ", UR = "æ n d", Spelling = "and" },
                new() { Lemma = "by", Pos = "PREP", UR = "b aɪ", Spelling = "by" },
                new() { Lemma = "I", Pos = "PRON", UR = "ˈaɪ", Spelling = "I", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "ˈm iː" } },
                new() { Lemma = "she", Pos = "PRON", UR = "ˈʃ iː", Spelling = "she", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "ˈh ɝː" } },
                new() { Lemma = "they", Pos = "PRON", UR = "ˈð eɪ", Spelling = "they", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "ˈð ɛ m" } },
                new()
                {
                    Lemma = "be", Pos = "V", UR = "ˈb iː", Spelling = "be",
                    Irregulars = new(StringComparer.OrdinalIgnoreCase)
                    {
                        ["Person=1,Number=Sing,Tense=Pres"] = "ˈæ m",
                        ["Person=3,Number=Sing,Tense=Pres"] = "ˈɪ z",
                        ["Number=Pl,Tense=Pres"] = "ˈɑː ɹ",
                        ["Number=Sing,Tense=Past"] = "ˈw ʌ z",
                        ["Number=Pl,Tense=Past"] = "ˈw ɝː"
                    }
                },
                new()
                {
                    Lemma = "do", Pos = "AUX", UR = "ˈd uː", Spelling = "do",
                    Irregulars = new(StringComparer.OrdinalIgnoreCase)
                    {
                        ["Person=3,Number=Sing,Tense=Pres"] = "ˈd ʌ z",
                        ["Tense=Past"] = "ˈd ɪ d"
                    }
                },
                new() { Lemma = "will", Pos = "AUX", UR = "ˈw ɪ l", Spelling = "will" },
                new() { Lemma = "not", Pos = "NEG", UR = "ˈn ɑː t", Spelling = "not" },
                new() { Lemma = "in", Pos = "PREP", UR = "ɪ n", Spelling = "in" },
                new() { Lemma = "near", Pos = "PREP", UR = "ˈn ɪ ɹ", Spelling = "near" },
                new() { Lemma = "quickly", Pos = "ADV", UR = "ˈk w ɪ k l iː", Spelling = "quickly" },
                new() { Lemma = "person", Pos = "N", UR = "ˈp ɝː s ə n", Spelling = "person", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "ˈp iː p ə l" } },
                new() { Lemma = "mouse", Pos = "N", UR = "ˈm aʊ s", Spelling = "mouse", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "ˈm aɪ s" } },
                new() { Lemma = "fish", Pos = "N", UR = "ˈf ɪ ʃ", Spelling = "fish", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "ˈf ɪ ʃ" } },
                new() { Lemma = "cat", Pos = "N", UR = "ˈk æ t", Spelling = "cat" },
                new() { Lemma = "dog", Pos = "N", UR = "ˈd ɔː g", Spelling = "dog" },
                new() { Lemma = "fox", Pos = "N", UR = "ˈf ɑː k s", Spelling = "fox" },
                new() { Lemma = "water", Pos = "N", UR = "ˈw ɔː t ɚ", Spelling = "water", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "ˈw ɔː t ɚ z" } },
                new() { Lemma = "park", Pos = "N", UR = "ˈp ɑː ɹ k", Spelling = "park" },
                new() { Lemma = "knight", Pos = "N", UR = "ˈn aɪ t", Spelling = "knight" },
                new() { Lemma = "walk", Pos = "V", UR = "ˈw ɔː k", Spelling = "walk" },
                new() { Lemma = "chase", Pos = "V", UR = "ˈtʃ eɪ s", Spelling = "chase" },
                new() { Lemma = "see", Pos = "V", UR = "ˈs iː", Spelling = "see", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈs ɔː", ["Aspect=Part"] = "ˈs iː n" } },
                new() { Lemma = "go", Pos = "V", UR = "ˈg oʊ", Spelling = "go", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈw ɛ n t", ["Person=3,Number=Sing,Tense=Pres"] = "ˈg oʊ z", ["Aspect=Part"] = "ˈg ɔː n" } },
                new() { Lemma = "small", Pos = "ADJ", UR = "ˈs m ɔː l", Spelling = "small" },
                new() { Lemma = "tall", Pos = "ADJ", UR = "ˈt ɔː l", Spelling = "tall" }
            },
            Affixes = new()
            {
                new() { Name = "Plural /ɪz/", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-ɪ z", IsPrefix = false, Condition = "[+sibilant]", Enabled = true },
                new() { Name = "Plural /s/", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-s", IsPrefix = false, Condition = "[-voice]", Enabled = true },
                new() { Name = "Plural /z/", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-z", IsPrefix = false, Condition = "", Enabled = true },
                new() { Name = "Past /ɪd/", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-ɪ d", IsPrefix = false, Condition = "[place=alveolar, manner=stop]", Enabled = true },
                new() { Name = "Past /t/", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-t", IsPrefix = false, Condition = "[-voice]", Enabled = true },
                new() { Name = "Past /d/", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-d", IsPrefix = false, Condition = "", Enabled = true },
                new() { Name = "Participle /ɪd/", Pos = "V", FeatureName = "Aspect", FeatureValue = "Part", Affix = "-ɪ d", IsPrefix = false, Condition = "[place=alveolar, manner=stop]", Enabled = true },
                new() { Name = "Participle /t/", Pos = "V", FeatureName = "Aspect", FeatureValue = "Part", Affix = "-t", IsPrefix = false, Condition = "[-voice]", Enabled = true },
                new() { Name = "Participle /d/", Pos = "V", FeatureName = "Aspect", FeatureValue = "Part", Affix = "-d", IsPrefix = false, Condition = "", Enabled = true },
                new() { Name = "3sg /ɪz/", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-ɪ z", IsPrefix = false, Condition = "[+sibilant]", Enabled = true },
                new() { Name = "3sg /s/", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-s", IsPrefix = false, Condition = "[-voice]", Enabled = true },
                new() { Name = "3sg /z/", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-z", IsPrefix = false, Condition = "", Enabled = true }
            },
            WordOrder = WordOrder.SVO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                AllowPassive = true,
                MaxClauseDepth = 1
            },
            OrthographyRules = new()
            {
                new() { Phone = "tʃ", Grapheme = "ch", Enabled = true },
                new() { Phone = "dʒ", Grapheme = "j", Enabled = true },
                new() { Phone = "ʃ", Grapheme = "sh", Enabled = true },
                new() { Phone = "ʒ", Grapheme = "zh", Enabled = true },
                new() { Phone = "θ", Grapheme = "th", Enabled = true },
                new() { Phone = "ð", Grapheme = "th", Enabled = true },
                new() { Phone = "ŋ", Grapheme = "ng", Enabled = true },
                new() { Phone = "ɱ", Grapheme = "m", Enabled = true },
                new() { Phone = "ɲ", Grapheme = "n", Enabled = true },
                new() { Phone = "pʰ", Grapheme = "p", Enabled = true },
                new() { Phone = "tʰ", Grapheme = "t", Enabled = true },
                new() { Phone = "kʰ", Grapheme = "k", Enabled = true },
                new() { Phone = "ɾ", Grapheme = "t", Enabled = true },
                new() { Phone = "ɫ", Grapheme = "l", Enabled = true },
                new() { Phone = "ɹ", Grapheme = "r", Enabled = true },
                new() { Phone = "j", Grapheme = "y", Enabled = true },
                new() { Phone = "iː", Grapheme = "ee", Enabled = true },
                new() { Phone = "ɪ", Grapheme = "i", Enabled = true },
                new() { Phone = "eɪ", Grapheme = "ay", Enabled = true },
                new() { Phone = "ɛ", Grapheme = "e", Enabled = true },
                new() { Phone = "æ", Grapheme = "a", Enabled = true },
                new() { Phone = "ɑː", Grapheme = "o", Enabled = true },
                new() { Phone = "ɔː", Grapheme = "aw", Enabled = true },
                new() { Phone = "oʊ", Grapheme = "o", Enabled = true },
                new() { Phone = "ʊ", Grapheme = "oo", Enabled = true },
                new() { Phone = "uː", Grapheme = "oo", Enabled = true },
                new() { Phone = "ʌ", Grapheme = "u", Enabled = true },
                new() { Phone = "ə", Grapheme = "a", Enabled = true },
                new() { Phone = "ɚ", Grapheme = "er", Enabled = true },
                new() { Phone = "ɝː", Grapheme = "er", Enabled = true },
                new() { Phone = "aɪ", Grapheme = "i", Enabled = true },
                new() { Phone = "aʊ", Grapheme = "ou", Enabled = true },
                new() { Phone = "ɔɪ", Grapheme = "oy", Enabled = true }
            },
            OrthographyExceptions = new()
            {
                new() { Input = "miː", Output = "me" },
                new() { Input = "hɝː", Output = "her" },
                new() { Input = "hɚ", Output = "her" },
                new() { Input = "ðɛm", Output = "them" },
                new() { Input = "aɪ", Output = "I" },
                new() { Input = "ʃiː", Output = "she" },
                new() { Input = "ðeɪ", Output = "they" },
                new() { Input = "maɪs", Output = "mice" },
                new() { Input = "piːpəl", Output = "people" },
                new() { Input = "pʰiːpəl", Output = "people" },
                new() { Input = "wɛnt", Output = "went" },
                new() { Input = "sɔː", Output = "saw" },
                new() { Input = "siːn", Output = "seen" },
                new() { Input = "gɔːn", Output = "gone" },
                new() { Input = "wʌz", Output = "was" },
                new() { Input = "wɝː", Output = "were" },
                new() { Input = "ɪz", Output = "is" },
                new() { Input = "ɑːɹ", Output = "are" },
                new() { Input = "æm", Output = "am" },
                new() { Input = "dʌz", Output = "does" },
                new() { Input = "dɪd", Output = "did" },
                new() { Input = "goʊz", Output = "goes" },
                new() { Input = "ðə", Output = "the" },
                new() { Input = "ə", Output = "a" },
                new() { Input = "ðæt", Output = "that" },
                new() { Input = "huː", Output = "who" },
                new() { Input = "ænd", Output = "and" },
                new() { Input = "baɪ", Output = "by" },
                new() { Input = "wɔːɾɚz", Output = "waters" }
            },
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("english"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "morphophonemic-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static IReadOnlyList<LanguagePresetInfo> GetTop10Presets() => new LanguagePresetInfo[]
    {
        new("english", "General American English", "Germanic / Fusional-Analytic, SVO"),
        new("spanish", "Spanish (Español)", "Romance / Fusional, SVO, rich verbal inflection"),
        new("german", "Standard German (Deutsch)", "Germanic / Agglutinative-Fusional, V2/SOV"),
        new("mandarin", "Mandarin Chinese (普通话)", "Sinitic / Analytic-Tone, SVO, tone sandhi"),
        new("arabic", "Arabic (MSA - العربية)", "Afroasiatic / Root-and-Pattern, VSO/SVO"),
        new("japanese", "Japanese (日本語)", "Japonic / Agglutinative, SOV, postpositions"),
        new("turkish", "Turkish (Türkçe)", "Turkic / Agglutinative, SOV, vowel harmony"),
        new("swahili", "Swahili (Kiswahili)", "Niger-Congo / Noun Class System, SVO"),
        new("russian", "Russian (Русский)", "Slavic / Fusional, SVO, 6 cases & 3 genders"),
        new("indonesian", "Indonesian (Bahasa Indonesia)", "Austronesian / Agglutinative-Isolating, SVO"),
        new("sumerian", "Ancient Sumerian (Eme-ĝir)", "Isolate / Agglutinative Erg-Abs, SOV, Base-60 & Cuneiform"),
        new("latin", "Classical Latin (Lingua Latina)", "Italic / Fusional, SOV, 5 Cases & Romance Evolution"),
        new("old-english", "Old English (Englisc / Anglo-Saxon)", "Germanic / Fusional V2, Insular Script & Anglo-Saxon Umlaut"),
        new("ancient-greek", "Ancient Greek (Ἑλληνική - Classical Attic)", "Hellenic / Fusional, SOV, Pitch Accent & Grassmann Sound Laws"),
        new("proto-indo-european", "Proto-Indo-European (*h₁n̥dʰo-wéǵʰos)", "Reconstructed Parent / Ablaut Roots, Grimm & Greek Shift Sandbox"),
        new("korean", "Korean (한국어)", "Koreanic / Agglutinative, SOV, Hangul Syllable Blocks & 3-Way Laryngeal Contrasts"),
        new("welsh", "Welsh (Cymraeg)", "Celtic / VSO, Consonant Mutations, Vigesimal Numerals & Coelbren Script"),
        new("aramaic", "Imperial & Syriac Aramaic (ܐܪܡܝܐ)", "Semitic / Root-and-Pattern, VSO, Begadkefat Spirantization & Estrangelo Abjad"),
        new("cherokee", "Cherokee (ᏣᎳᎩ / Tsalagi)", "Iroquoian / Polysynthetic Noun Incorporation, SOV & Sequoyah Syllabary")
    };

    public static LanguageProject CreatePresetProject(string? id) => (id?.ToLowerInvariant()) switch
    {
        "spanish" => CreateSpanishPresetProject(),
        "german" => CreateGermanPresetProject(),
        "mandarin" => CreateMandarinPresetProject(),
        "arabic" => CreateArabicPresetProject(),
        "japanese" => CreateJapanesePresetProject(),
        "turkish" => CreateTurkishPresetProject(),
        "swahili" => CreateSwahiliPresetProject(),
        "russian" => CreateRussianPresetProject(),
        "indonesian" => CreateIndonesianPresetProject(),
        "sumerian" => CreateSumerianPresetProject(),
        "latin" => CreateLatinPresetProject(),
        "old-english" => CreateOldEnglishPresetProject(),
        "ancient-greek" => CreateAncientGreekPresetProject(),
        "proto-indo-european" => CreateProtoIndoEuropeanPresetProject(),
        "korean" => CreateKoreanPresetProject(),
        "welsh" => CreateWelshPresetProject(),
        "aramaic" => CreateAramaicPresetProject(),
        "cherokee" => CreateCherokeePresetProject(),
        _ => CreateEnglishPresetProject()
    };

    public static LanguageProject CreateSpanishPresetProject()
    {
        var consonants = new[] { "p", "t", "k", "b", "d", "g", "tʃ", "f", "s", "x", "m", "n", "ɲ", "l", "ʎ", "ɾ", "r", "w", "j", "β", "ð", "ɣ" };
        var vowels = new[] { "a", "e", "i", "o", "u" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Spanish (Español)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "CVC", Weight = 2 },
                new() { Pattern = "CCV", Weight = 1 },
                new() { Pattern = "V", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new() { "p", "t", "k", "b", "d", "g", "f", "s", "x", "m", "n", "ɲ", "l", "ɾ", "r", "pr", "br", "tr", "dr", "kr", "gr", "fr", "pl", "bl", "kl", "gl", "fl" },
                AllowedCodas = new() { "n", "s", "l", "r", "d", "θ", "x", "j", "w" },
                MaxOnsetCluster = 2,
                MaxCodaCluster = 1,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Penultimate,
            PhonologyRules = new()
            {
                new() { Name = "Intervocalic /b/ spirantization", Target = "b", Replacement = "β", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Intervocalic /d/ spirantization", Target = "d", Replacement = "ð", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Intervocalic /g/ spirantization", Target = "g", Replacement = "ɣ", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Nasal place assimilation", Target = "n", Replacement = "[αplace]", PrevPhone = null, NextPhone = "[manner=stop]", Condition = "", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "el", Pos = "DET", UR = "e l", Spelling = "el", SemanticTags = ["det:def"], LexClass = "Masc" },
                new() { Lemma = "la", Pos = "DET", UR = "l a", Spelling = "la", SemanticTags = ["det:def"], LexClass = "Fem" },
                new() { Lemma = "un", Pos = "DET", UR = "u n", Spelling = "un", SemanticTags = ["det:indef"], LexClass = "Masc" },
                new() { Lemma = "una", Pos = "DET", UR = "u n a", Spelling = "una", SemanticTags = ["det:indef"], LexClass = "Fem" },
                new() { Lemma = "perro", Pos = "N", UR = "ˈp e r o", Spelling = "perro", SemanticTags = ["animate", "animal"], LexClass = "Masc", ProtoUR = "ˈp e r o" },
                new() { Lemma = "gato", Pos = "N", UR = "ˈg a t o", Spelling = "gato", SemanticTags = ["animate", "animal"], LexClass = "Masc", ProtoUR = "ˈg a t o" },
                new() { Lemma = "hombre", Pos = "N", UR = "ˈo m b ɾ e", Spelling = "hombre", SemanticTags = ["animate", "human"], LexClass = "Masc", ProtoUR = "ˈh o m i n e m" },
                new() { Lemma = "mujer", Pos = "N", UR = "m u ˈx e ɾ", Spelling = "mujer", SemanticTags = ["animate", "human"], LexClass = "Fem", ProtoUR = "m u ˈl j e r" },
                new() { Lemma = "agua", Pos = "N", UR = "ˈa ɣ w a", Spelling = "agua", SemanticTags = ["liquid", "mass"], ProtoUR = "ˈa k w a" },
                new() { Lemma = "casa", Pos = "N", UR = "ˈk a s a", Spelling = "casa", SemanticTags = ["place", "concrete"], LexClass = "Fem" },
                new() { Lemma = "parque", Pos = "N", UR = "ˈp a ɾ k e", Spelling = "parque", SemanticTags = ["place", "concrete"], LexClass = "Masc" },
                new() { Lemma = "ver", Pos = "V", UR = "ˈb e ɾ", Spelling = "ver", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈb j o", ["Agreement=3sg"] = "ˈb e" }, ProtoUR = "ˈw i d eː r e" },
                new() { Lemma = "correr", Pos = "V", UR = "k o ˈr e ɾ", Spelling = "correr", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "k o ˈr j o", ["Agreement=3sg"] = "ˈk o r e" }, ProtoUR = "k u ˈr e r e" },
                new() { Lemma = "caminar", Pos = "V", UR = "k a m i ˈn a ɾ", Spelling = "caminar", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "k a m i ˈn o", ["Agreement=3sg"] = "k a ˈm i n a" } },
                new() { Lemma = "pequeño", Pos = "ADJ", UR = "p e ˈk e ɲ", Spelling = "pequeño" },
                new() { Lemma = "grande", Pos = "ADJ", UR = "ˈg ɾ a n d e", Spelling = "grande" },
                new() { Lemma = "en", Pos = "PREP", UR = "e n", Spelling = "en" },
                new() { Lemma = "con", Pos = "PREP", UR = "k o n", Spelling = "con" },
                new() { Lemma = "y", Pos = "CONJ", UR = "i", Spelling = "y" },
                new() { Lemma = "que", Pos = "COMP", UR = "k e", Spelling = "que" },
                new() { Lemma = "yo", Pos = "PRON", UR = "ˈdʒ o", Spelling = "yo", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "ella", Pos = "PRON", UR = "ˈe ʎ a", Spelling = "ella", LexClass = "Fem", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "ellos", Pos = "PRON", UR = "ˈe ʎ o s", Spelling = "ellos", LexClass = "Masc", SemanticTags = ["pron:3pl", "animate", "human"] }
            },
            Affixes = new()
            {
                new() { Name = "Plural /s/", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-s", IsPrefix = false, Condition = "[manner=vowel]", Enabled = true },
                new() { Name = "Plural /es/", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-e s", IsPrefix = false, Condition = "[-sonorant]", Enabled = true },
                new() { Name = "Fem Adj", Pos = "ADJ", FeatureName = "Class", FeatureValue = "Fem", Affix = "-a", IsPrefix = false, Enabled = true },
                new() { Name = "Masc Adj", Pos = "ADJ", FeatureName = "Class", FeatureValue = "Masc", Affix = "-o", IsPrefix = false, Enabled = true },
                new() { Name = "3sg Pres", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-e", IsPrefix = false, Enabled = true },
                new() { Name = "Past Preterite", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-o", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SVO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.AfterNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            OrthographyRules = new()
            {
                new() { Phone = "dʒ", Grapheme = "y", Enabled = true },
                new() { Phone = "tʃ", Grapheme = "ch", Enabled = true },
                new() { Phone = "ɲ", Grapheme = "ñ", Enabled = true },
                new() { Phone = "ʎ", Grapheme = "ll", Enabled = true },
                new() { Phone = "r", Grapheme = "rr", Enabled = true },
                new() { Phone = "x", Grapheme = "j", Enabled = true },
                new() { Phone = "β", Grapheme = "b", Enabled = true },
                new() { Phone = "ð", Grapheme = "d", Enabled = true },
                new() { Phone = "ɣ", Grapheme = "g", Enabled = true },
                new() { Phone = "ɾ", Grapheme = "r", Enabled = true },
                new() { Phone = "k", Grapheme = "qu", NextContext = "e", Enabled = true },
                new() { Phone = "k", Grapheme = "c", Enabled = true }
            },
            OrthographyExceptions = new()
            {
                new() { Input = "el", Output = "el" },
                new() { Input = "un", Output = "un" },
                new() { Input = "la", Output = "la" },
                new() { Input = "una", Output = "una" },
                new() { Input = "aɣwa", Output = "agua" },
                new() { Input = "pero", Output = "perro" },
                new() { Input = "peros", Output = "perros" },
                new() { Input = "gato", Output = "gato" },
                new() { Input = "omβɾe", Output = "hombre" },
                new() { Input = "omβɾes", Output = "hombres" },
                new() { Input = "i", Output = "y" },
                new() { Input = "kaminaɾ", Output = "caminar" },
                new() { Input = "kamina", Output = "camina" },
                new() { Input = "kamino", Output = "caminó" },
                new() { Input = "koɾeɾ", Output = "correr" },
                new() { Input = "koɾe", Output = "corre" },
                new() { Input = "koɾjo", Output = "corrió" }
            },
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("spanish"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateGermanPresetProject()
    {
        var consonants = new[] { "p", "t", "k", "b", "d", "g", "pf", "ts", "tʃ", "f", "v", "s", "z", "ʃ", "ç", "x", "h", "m", "n", "ŋ", "l", "ʁ", "j" };
        var vowels = new[] { "a", "eː", "iː", "oː", "uː", "ɛ", "ɪ", "ɔ", "ʊ", "yː", "øː", "aɪ", "aʊ", "ɔɪ", "ə", "ɐ" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Standard German (Deutsch)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 2 },
                new() { Pattern = "CVC", Weight = 3 },
                new() { Pattern = "CCVC", Weight = 2 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new() { "p", "t", "k", "b", "d", "g", "f", "v", "s", "z", "ʃ", "ts", "pf", "m", "n", "l", "ʁ", "j", "sp", "st", "ʃp", "ʃt", "kʁ", "gʁ", "bʁ", "dʁ", "tʁ", "pʁ", "fl", "kl", "pl", "bl", "gl" },
                AllowedCodas = new() { "p", "t", "k", "f", "s", "ʃ", "ç", "x", "m", "n", "ŋ", "l", "ʁ", "st", "nt", "nd", "lt", "ld", "ʁt", "ts", "kst" },
                MaxOnsetCluster = 3,
                MaxCodaCluster = 3,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Initial,
            PhonologyRules = new()
            {
                new() { Name = "Final Devoicing /b/ -> [p]", Target = "b", Replacement = "p", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Final Devoicing /d/ -> [t]", Target = "d", Replacement = "t", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Final Devoicing /g/ -> [k]", Target = "g", Replacement = "k", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Final Devoicing /v/ -> [f]", Target = "v", Replacement = "f", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Final Devoicing /z/ -> [s]", Target = "z", Replacement = "s", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Ich/Ach-Laut allophony", Target = "x", Replacement = "ç", PrevPhone = "[height=high]", NextPhone = null, Condition = "", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "der", Pos = "DET", UR = "d eː ɐ", Spelling = "der", SemanticTags = ["det:def"], LexClass = "Masc" },
                new() { Lemma = "die", Pos = "DET", UR = "d iː", Spelling = "die", SemanticTags = ["det:def"], LexClass = "Fem" },
                new() { Lemma = "das", Pos = "DET", UR = "d a s", Spelling = "das", SemanticTags = ["det:def"], LexClass = "Neut" },
                new() { Lemma = "ein", Pos = "DET", UR = "aɪ n", Spelling = "ein", SemanticTags = ["det:indef"], LexClass = "Masc" },
                new() { Lemma = "eine", Pos = "DET", UR = "aɪ n ə", Spelling = "eine", SemanticTags = ["det:indef"], LexClass = "Fem" },
                new() { Lemma = "Hund", Pos = "N", UR = "ˈh ʊ n t", Spelling = "Hund", SemanticTags = ["animate", "animal"], LexClass = "Masc", ProtoUR = "ˈh u n d" },
                new() { Lemma = "Katze", Pos = "N", UR = "ˈk a ts ə", Spelling = "Katze", SemanticTags = ["animate", "animal"], LexClass = "Fem", ProtoUR = "ˈk a t s a" },
                new() { Lemma = "Mensch", Pos = "N", UR = "ˈm ɛ n ʃ", Spelling = "Mensch", SemanticTags = ["animate", "human"], LexClass = "Masc" },
                new() { Lemma = "Wasser", Pos = "N", UR = "ˈv a s ɐ", Spelling = "Wasser", SemanticTags = ["liquid", "mass"], LexClass = "Neut", ProtoUR = "ˈw a t s e r" },
                new() { Lemma = "Haus", Pos = "N", UR = "ˈh aʊ s", Spelling = "Haus", SemanticTags = ["place", "concrete"], LexClass = "Neut" },
                new() { Lemma = "Park", Pos = "N", UR = "ˈp a ʁ k", Spelling = "Park", SemanticTags = ["place", "concrete"], LexClass = "Masc" },
                new() { Lemma = "Buch", Pos = "N", UR = "ˈb uː x", Spelling = "Buch", SemanticTags = ["concrete"], LexClass = "Neut" },
                new() { Lemma = "sehen", Pos = "V", UR = "ˈz eː ə n", Spelling = "sehen", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈz aː", ["Agreement=3sg"] = "ˈz iː t" } },
                new() { Lemma = "gehen", Pos = "V", UR = "ˈg eː ə n", Spelling = "gehen", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈg i ŋ", ["Agreement=3sg"] = "ˈg eː t" } },
                new() { Lemma = "laufen", Pos = "V", UR = "ˈl aʊ f ə n", Spelling = "laufen", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈl iː f", ["Agreement=3sg"] = "ˈl ɔɪ f t" } },
                new() { Lemma = "trinken", Pos = "V", UR = "ˈt ʁ ɪ ŋ k ə n", Spelling = "trinken", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈt ʁ a ŋ k", ["Agreement=3sg"] = "ˈt ʁ ɪ ŋ k t" } },
                new() { Lemma = "klein", Pos = "ADJ", UR = "k l aɪ n", Spelling = "klein" },
                new() { Lemma = "groß", Pos = "ADJ", UR = "g ʁ oː s", Spelling = "groß" },
                new() { Lemma = "schnell", Pos = "ADJ", UR = "ʃ n ɛ l", Spelling = "schnell" },
                new() { Lemma = "in", Pos = "PREP", UR = "ɪ n", Spelling = "in" },
                new() { Lemma = "mit", Pos = "PREP", UR = "m ɪ t", Spelling = "mit" },
                new() { Lemma = "und", Pos = "CONJ", UR = "ʊ n t", Spelling = "und" },
                new() { Lemma = "dass", Pos = "COMP", UR = "d a s", Spelling = "dass" },
                new() { Lemma = "ich", Pos = "PRON", UR = "ˈɪ ç", Spelling = "ich", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "er", Pos = "PRON", UR = "ˈeː ɐ", Spelling = "er", LexClass = "Masc", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "sie", Pos = "PRON", UR = "ˈz iː", Spelling = "sie", LexClass = "Fem", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "wir", Pos = "PRON", UR = "ˈv iː ɐ", Spelling = "wir", SemanticTags = ["pron:1pl", "animate", "human"] }
            },
            Affixes = new()
            {
                new() { Name = "Plural -e", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-ə", IsPrefix = false, Enabled = true },
                new() { Name = "3sg Pres", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-t", IsPrefix = false, Enabled = true },
                new() { Name = "Past -te", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-t ə", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SVO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            OrthographyRules = new()
            {
                new() { Phone = "ʃ", Grapheme = "sch", Enabled = true },
                new() { Phone = "ç", Grapheme = "ch", Enabled = true },
                new() { Phone = "x", Grapheme = "ch", Enabled = true },
                new() { Phone = "ts", Grapheme = "z", Enabled = true },
                new() { Phone = "pf", Grapheme = "pf", Enabled = true },
                new() { Phone = "aɪ", Grapheme = "ei", Enabled = true },
                new() { Phone = "aʊ", Grapheme = "au", Enabled = true },
                new() { Phone = "ɔɪ", Grapheme = "eu", Enabled = true },
                new() { Phone = "v", Grapheme = "w", Enabled = true },
                new() { Phone = "f", Grapheme = "f", Enabled = true },
                new() { Phone = "z", Grapheme = "s", Enabled = true },
                new() { Phone = "ʁ", Grapheme = "r", Enabled = true },
                new() { Phone = "ŋ", Grapheme = "ng", Enabled = true },
                new() { Phone = "eː", Grapheme = "ee", Enabled = true },
                new() { Phone = "iː", Grapheme = "ie", Enabled = true },
                new() { Phone = "oː", Grapheme = "o", Enabled = true },
                new() { Phone = "uː", Grapheme = "u", Enabled = true },
                new() { Phone = "yː", Grapheme = "ü", Enabled = true },
                new() { Phone = "øː", Grapheme = "ö", Enabled = true },
                new() { Phone = "ɛ", Grapheme = "e", Enabled = true },
                new() { Phone = "ɪ", Grapheme = "i", Enabled = true },
                new() { Phone = "ɔ", Grapheme = "o", Enabled = true },
                new() { Phone = "ʊ", Grapheme = "u", Enabled = true },
                new() { Phone = "ə", Grapheme = "e", Enabled = true },
                new() { Phone = "ɐ", Grapheme = "er", Enabled = true }
            },
            OrthographyExceptions = new()
            {
                new() { Input = "deːɐ", Output = "der" },
                new() { Input = "ʊnt", Output = "und" },
                new() { Input = "ɪn", Output = "in" },
                new() { Input = "mɪt", Output = "mit" },
                new() { Input = "hʊnt", Output = "Hund" },
                new() { Input = "hʊndə", Output = "Hunde" },
                new() { Input = "gʁoːs", Output = "groß" },
                new() { Input = "zeːən", Output = "sehen" },
                new() { Input = "zaː", Output = "sah" },
                new() { Input = "ziːt", Output = "sieht" },
                new() { Input = "geːən", Output = "gehen" },
                new() { Input = "giŋ", Output = "ging" },
                new() { Input = "geːt", Output = "geht" },
                new() { Input = "das", Output = "das" },
                new() { Input = "eːɐ", Output = "er" },
                new() { Input = "viːɐ", Output = "wir" }
            },
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("german"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateMandarinPresetProject()
    {
        var consonants = new[] { "p", "t", "k", "pʰ", "tʰ", "kʰ", "ts", "tsʰ", "tʂ", "tʂʰ", "tɕ", "tɕʰ", "f", "s", "ʂ", "ɕ", "x", "m", "n", "ŋ", "l", "ɻ", "w", "j" };
        var vowels = new[] { "a", "o", "ɤ", "e", "i", "u", "y", "aɪ", "eɪ", "aʊ", "oʊ" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Mandarin Chinese (普通话)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "CVC", Weight = 2 },
                new() { Pattern = "V", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new() { "p", "t", "k", "pʰ", "tʰ", "kʰ", "ts", "tsʰ", "tʂ", "tʂʰ", "tɕ", "tɕʰ", "f", "s", "ʂ", "ɕ", "x", "m", "n", "l", "ɻ", "w", "j" },
                AllowedCodas = new() { "n", "ŋ", "ɻ" },
                MaxOnsetCluster = 1,
                MaxCodaCluster = 1,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.None,
            PhonologyRules = new()
            {
                new() { Name = "Third-Tone Sandhi", Target = "[tone=LHL]", Replacement = "[tone=LH]", PrevPhone = null, NextPhone = "[tone=LHL]", Condition = "", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "zhè", Pos = "DET", UR = "tʂ ɤ˥˩", Spelling = "zhè", SemanticTags = ["det:def"] },
                new() { Lemma = "nà", Pos = "DET", UR = "n a˥˩", Spelling = "nà", SemanticTags = ["det:def"] },
                new() { Lemma = "yī", Pos = "DET", UR = "i˥", Spelling = "yī", SemanticTags = ["det:indef"] },
                new() { Lemma = "rén", Pos = "N", UR = "ɻ ɤ n˧˥", Spelling = "rén", SemanticTags = ["animate", "human"] },
                new() { Lemma = "gǒu", Pos = "N", UR = "k oʊ˨˩˦", Spelling = "gǒu", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "māo", Pos = "N", UR = "m aʊ˥", Spelling = "māo", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "shuǐ", Pos = "N", UR = "ʂ w eɪ˨˩˦", Spelling = "shuǐ", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "fángzi", Pos = "N", UR = "f ɑ ŋ ˧˥ ts z̩", Spelling = "fángzi", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "shū", Pos = "N", UR = "ʂ u˥", Spelling = "shū", SemanticTags = ["concrete"] },
                new() { Lemma = "kàn", Pos = "V", UR = "kʰ a n˥˩", Spelling = "kàn" },
                new() { Lemma = "chī", Pos = "V", UR = "tʂʰ ɨ˥", Spelling = "chī" },
                new() { Lemma = "hē", Pos = "V", UR = "x ɤ˥", Spelling = "hē" },
                new() { Lemma = "zǒu", Pos = "V", UR = "ts oʊ˨˩˦", Spelling = "zǒu" },
                new() { Lemma = "xiǎo", Pos = "ADJ", UR = "ɕ j aʊ˨˩˦", Spelling = "xiǎo" },
                new() { Lemma = "dà", Pos = "ADJ", UR = "t a˥˩", Spelling = "dà" },
                new() { Lemma = "zài", Pos = "PREP", UR = "ts aɪ˥˩", Spelling = "zài" },
                new() { Lemma = "hé", Pos = "CONJ", UR = "x ɤ˧˥", Spelling = "hé" },
                new() { Lemma = "wǒ", Pos = "PRON", UR = "w o˨˩˦", Spelling = "wǒ", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "nǐ", Pos = "PRON", UR = "n i˨˩˦", Spelling = "nǐ", SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "tā", Pos = "PRON", UR = "tʰ a˥", Spelling = "tā", SemanticTags = ["pron:3sg", "animate", "human"] }
            },
            Affixes = new()
            {
                new() { Name = "Plural -men", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-m ə n", IsPrefix = false, Enabled = true },
                new() { Name = "Aspect -le", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-l ə", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SVO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = false,
                AllowPassive = false,
                MaxClauseDepth = 1
            },
            OrthographyRules = new()
            {
                new() { Phone = "pʰ", Grapheme = "p", Enabled = true },
                new() { Phone = "p", Grapheme = "b", Enabled = true },
                new() { Phone = "tʰ", Grapheme = "t", Enabled = true },
                new() { Phone = "t", Grapheme = "d", Enabled = true },
                new() { Phone = "kʰ", Grapheme = "k", Enabled = true },
                new() { Phone = "k", Grapheme = "g", Enabled = true },
                new() { Phone = "tɕʰ", Grapheme = "q", Enabled = true },
                new() { Phone = "tɕ", Grapheme = "j", Enabled = true },
                new() { Phone = "ɕ", Grapheme = "x", Enabled = true },
                new() { Phone = "tʂʰ", Grapheme = "ch", Enabled = true },
                new() { Phone = "tʂ", Grapheme = "zh", Enabled = true },
                new() { Phone = "ʂ", Grapheme = "sh", Enabled = true },
                new() { Phone = "ɻ", Grapheme = "r", Enabled = true },
                new() { Phone = "tsʰ", Grapheme = "c", Enabled = true },
                new() { Phone = "ts", Grapheme = "z", Enabled = true },
                new() { Phone = "ŋ", Grapheme = "ng", Enabled = true },
                new() { Phone = "j", Grapheme = "i", Enabled = true },
                new() { Phone = "ɤ", Grapheme = "e", Enabled = true },
                new() { Phone = "ə", Grapheme = "e", Enabled = true },
                new() { Phone = "ɨ", Grapheme = "i", Enabled = true },
                new() { Phone = "ɑ", Grapheme = "a", Enabled = true }
            },
            OrthographyExceptions = new()
            {
                new() { Input = "tʂɤ˥˩", Output = "zhè" },
                new() { Input = "na˥˩", Output = "nà" },
                new() { Input = "i˥", Output = "yī" },
                new() { Input = "ɻɤn˧˥", Output = "rén" },
                new() { Input = "ɻɤn˧˥mən", Output = "rénmen" },
                new() { Input = "koʊ˨˩˦", Output = "gǒu" },
                new() { Input = "koʊ˨˩˦mən", Output = "gǒumen" },
                new() { Input = "maʊ˥", Output = "māo" },
                new() { Input = "maʊ˥mən", Output = "māomen" },
                new() { Input = "ʂweɪ˨˩˦", Output = "shuǐ" },
                new() { Input = "fɑŋ˧˥tsz̩", Output = "fángzi" },
                new() { Input = "ʂu˥", Output = "shū" },
                new() { Input = "kʰan˥˩", Output = "kàn" },
                new() { Input = "kʰan˥˩lə", Output = "kànle" },
                new() { Input = "tʂʰɨ˥", Output = "chī" },
                new() { Input = "tʂʰɨ˥lə", Output = "chīle" },
                new() { Input = "xɤ˥", Output = "hē" },
                new() { Input = "xɤ˥lə", Output = "hēle" },
                new() { Input = "tsoʊ˨˩˦", Output = "zǒu" },
                new() { Input = "tsoʊ˨˩˦lə", Output = "zǒule" },
                new() { Input = "ɕjaʊ˨˩˦", Output = "xiǎo" },
                new() { Input = "ta˥˩", Output = "dà" },
                new() { Input = "tsaɪ˥˩", Output = "zài" },
                new() { Input = "xɤ˧˥", Output = "hé" },
                new() { Input = "wo˨˩˦", Output = "wǒ" },
                new() { Input = "ni˨˩˦", Output = "nǐ" },
                new() { Input = "tʰa˥", Output = "tā" }
            },
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("mandarin"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateArabicPresetProject()
    {
        var consonants = new[] { "b", "t", "d", "k", "q", "ʔ", "tˤ", "dʒ", "f", "θ", "ð", "s", "sˤ", "z", "ʃ", "x", "ɣ", "ħ", "ʕ", "h", "m", "n", "r", "l", "w", "j" };
        var vowels = new[] { "a", "i", "u", "aː", "iː", "uː" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Arabic (MSA - العربية)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "CVC", Weight = 3 },
                new() { Pattern = "CVː", Weight = 2 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new() { "b", "t", "d", "k", "q", "ʔ", "tˤ", "dʒ", "f", "θ", "ð", "s", "sˤ", "z", "ʃ", "x", "ɣ", "ħ", "ʕ", "h", "m", "n", "r", "l", "w", "j" },
                AllowedCodas = new() { "b", "t", "d", "k", "q", "ʔ", "tˤ", "dʒ", "f", "θ", "ð", "s", "sˤ", "z", "ʃ", "x", "ɣ", "ħ", "ʕ", "h", "m", "n", "r", "l" },
                MaxOnsetCluster = 1,
                MaxCodaCluster = 2,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Penultimate,
            PhonologyRules = new()
            {
                new() { Name = "Coronal assimilation of article /l/", Target = "l", Replacement = "[αplace]", PrevPhone = "ʔ a", NextPhone = "[manner=fricative]", Condition = "", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "al", Pos = "DET", UR = "ʔ a l", Spelling = "al-", SemanticTags = ["det:def"] },
                new() { Lemma = "rajul", Pos = "N", UR = "ˈr a dʒ u l", Spelling = "rajul", SemanticTags = ["animate", "human", "masc"], LexClass = "Masc", ProtoUR = "r a g u l" },
                new() { Lemma = "imraah", Pos = "N", UR = "ˈi m r a ʔ a h", Spelling = "imra'ah", SemanticTags = ["animate", "human", "fem"], LexClass = "Fem" },
                new() { Lemma = "kalb", Pos = "N", UR = "ˈk a l b", Spelling = "kalb", SemanticTags = ["animate", "animal"], LexClass = "Masc", ProtoUR = "k a l b" },
                new() { Lemma = "qitt", Pos = "N", UR = "ˈq i tˤ", Spelling = "qitt", SemanticTags = ["animate", "animal"], LexClass = "Masc" },
                new() { Lemma = "maa", Pos = "N", UR = "ˈm aː ʔ", Spelling = "maa'", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "bayt", Pos = "N", UR = "ˈb a j t", Spelling = "bayt", SemanticTags = ["place", "concrete"], LexClass = "Masc", ProtoUR = "b a y t" },
                new() { Lemma = "kitaab", Pos = "N", UR = "k i ˈt aː b", Spelling = "kitaab", SemanticTags = ["concrete"], LexClass = "Masc" },
                new() { Lemma = "kataba", Pos = "V", UR = "ˈk a t a b a", Spelling = "kataba", ProtoUR = "k a t a b a" },
                new() { Lemma = "qaraa", Pos = "V", UR = "ˈq a r a ʔ a", Spelling = "qara'a" },
                new() { Lemma = "raaa", Pos = "V", UR = "ˈr a ʔ aː", Spelling = "ra'aa" },
                new() { Lemma = "shariba", Pos = "V", UR = "ˈʃ a r i b a", Spelling = "shariba" },
                new() { Lemma = "kabiir", Pos = "ADJ", UR = "k a ˈb iː r", Spelling = "kabiir" },
                new() { Lemma = "saghiir", Pos = "ADJ", UR = "sˤ a ˈɣ iː r", Spelling = "saghiir" },
                new() { Lemma = "fii", Pos = "PREP", UR = "f iː", Spelling = "fii" },
                new() { Lemma = "maa_prep", Pos = "PREP", UR = "ˈm a ʕ a", Spelling = "ma'a" },
                new() { Lemma = "wa", Pos = "CONJ", UR = "w a", Spelling = "wa" },
                new() { Lemma = "huwa", Pos = "PRON", UR = "ˈh u w a", Spelling = "huwa", LexClass = "Masc", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "hiya", Pos = "PRON", UR = "ˈh i j a", Spelling = "hiya", LexClass = "Fem", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "hum", Pos = "PRON", UR = "h u m", Spelling = "hum", LexClass = "Masc", SemanticTags = ["pron:3pl", "animate", "human"] }
            },
            Affixes = new()
            {
                new() { Name = "Dual -aan", Pos = "N", FeatureName = "Number", FeatureValue = "Dual", Affix = "-aː n", IsPrefix = false, Enabled = true },
                new() { Name = "Plural -uun", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-uː n", IsPrefix = false, Enabled = true },
                new() { Name = "Fem Suffix -at", Pos = "N", FeatureName = "Class", FeatureValue = "Fem", Affix = "-a t", IsPrefix = false, Enabled = true },
                new() { Name = "Passive CuCiCa", Pos = "V", FeatureName = "Voice", FeatureValue = "Passive", Affix = "C1 u C2 i C3 a", IsPrefix = false, AffixType = AffixType.Template, Enabled = true },
                new() { Name = "3sg Fem Verb", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-a t", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.VSO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.AfterNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = true,
                AllowPassive = true,
                MaxClauseDepth = 1
            },
            OrthographyRules = new()
            {
                new() { Phone = "aː", Grapheme = "aa", Enabled = true },
                new() { Phone = "iː", Grapheme = "ii", Enabled = true },
                new() { Phone = "uː", Grapheme = "uu", Enabled = true },
                new() { Phone = "ʃ", Grapheme = "sh", Enabled = true },
                new() { Phone = "x", Grapheme = "kh", Enabled = true },
                new() { Phone = "ɣ", Grapheme = "gh", Enabled = true },
                new() { Phone = "ħ", Grapheme = "h", Enabled = true },
                new() { Phone = "ʕ", Grapheme = "'", Enabled = true },
                new() { Phone = "ʔ", Grapheme = "'", Enabled = true },
                new() { Phone = "tˤ", Grapheme = "t", Enabled = true },
                new() { Phone = "sˤ", Grapheme = "s", Enabled = true },
                new() { Phone = "dʒ", Grapheme = "j", Enabled = true },
                new() { Phone = "θ", Grapheme = "th", Enabled = true },
                new() { Phone = "ð", Grapheme = "dh", Enabled = true },
                new() { Phone = "j", Grapheme = "y", Enabled = true }
            },
            OrthographyExceptions = new()
            {
                new() { Input = "ʔal", Output = "al-" },
                new() { Input = "wa", Output = "wa" },
                new() { Input = "imraʔah", Output = "imra'ah" },
                new() { Input = "imraʔahat", Output = "imra'at" },
                new() { Input = "qitˤ", Output = "qitt" }
            },
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("arabic"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateJapanesePresetProject()
    {
        var consonants = new[] { "p", "t", "k", "b", "d", "g", "ts", "tɕ", "dʑ", "s", "ɕ", "z", "ʑ", "h", "ç", "ɸ", "m", "n", "ɲ", "ŋ", "ɴ", "ɾ", "w", "j" };
        var vowels = new[] { "a", "i", "u", "e", "o", "aː", "iː", "uː", "eː", "oː" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Japanese (日本語)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "V", Weight = 1 },
                new() { Pattern = "CVC", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new() { "p", "t", "k", "b", "d", "g", "s", "z", "h", "m", "n", "ɾ", "w", "j", "tɕ", "dʑ", "ɕ", "ts" },
                AllowedCodas = new() { "n", "ŋ", "ɴ" },
                MaxOnsetCluster = 1,
                MaxCodaCluster = 1,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.None,
            PhonologyRules = new()
            {
                new() { Name = "Palatalization /t/ before /i/", Target = "t", Replacement = "tɕ", PrevPhone = null, NextPhone = "i", Condition = "", Enabled = true },
                new() { Name = "Palatalization /s/ before /i/", Target = "s", Replacement = "ɕ", PrevPhone = null, NextPhone = "i", Condition = "", Enabled = true },
                new() { Name = "Palatalization /h/ before /i/", Target = "h", Replacement = "ç", PrevPhone = null, NextPhone = "i", Condition = "", Enabled = true },
                new() { Name = "Affrication /t/ before /u/", Target = "t", Replacement = "ts", PrevPhone = null, NextPhone = "u", Condition = "", Enabled = true },
                new() { Name = "Bilabial /h/ before /u/", Target = "h", Replacement = "ɸ", PrevPhone = null, NextPhone = "u", Condition = "", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "kono", Pos = "DET", UR = "k o n o", Spelling = "kono", SemanticTags = ["det:def"] },
                new() { Lemma = "sono", Pos = "DET", UR = "s o n o", Spelling = "sono", SemanticTags = ["det:def"] },
                new() { Lemma = "hito", Pos = "N", UR = "ç i t o", Spelling = "hito", SemanticTags = ["animate", "human"], ProtoUR = "p i t o" },
                new() { Lemma = "inu", Pos = "N", UR = "i n u", Spelling = "inu", SemanticTags = ["animate", "animal"], ProtoUR = "i n u" },
                new() { Lemma = "neko", Pos = "N", UR = "n e k o", Spelling = "neko", SemanticTags = ["animate", "animal"], ProtoUR = "n e k o" },
                new() { Lemma = "mizu", Pos = "N", UR = "m i z u", Spelling = "mizu", SemanticTags = ["liquid", "mass"], ProtoUR = "m i d u" },
                new() { Lemma = "ie", Pos = "N", UR = "i e", Spelling = "ie", SemanticTags = ["place", "concrete"], ProtoUR = "i p e" },
                new() { Lemma = "hon", Pos = "N", UR = "h o ɴ", Spelling = "hon", SemanticTags = ["concrete"] },
                new() { Lemma = "miru", Pos = "V", UR = "m i ɾ u", Spelling = "miru", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "m i t a" } },
                new() { Lemma = "taberu", Pos = "V", UR = "t a b e ɾ u", Spelling = "taberu", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "t a b e t a" } },
                new() { Lemma = "nomu", Pos = "V", UR = "n o m u", Spelling = "nomu", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "n o n d a" } },
                new() { Lemma = "iku", Pos = "V", UR = "i k u", Spelling = "iku", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "i t t a" } },
                new() { Lemma = "chiisai", Pos = "ADJ", UR = "tɕ iː s a i", Spelling = "chiisai" },
                new() { Lemma = "ookii", Pos = "ADJ", UR = "oː k iː", Spelling = "ookii" },
                new() { Lemma = "hayai", Pos = "ADJ", UR = "h a j a i", Spelling = "hayai" },
                new() { Lemma = "de", Pos = "PREP", UR = "d e", Spelling = "de" },
                new() { Lemma = "ni", Pos = "PREP", UR = "n i", Spelling = "ni" },
                new() { Lemma = "to", Pos = "CONJ", UR = "t o", Spelling = "to" },
                new() { Lemma = "ka", Pos = "Q", UR = "k a", Spelling = "ka" },
                new() { Lemma = "watashi", Pos = "PRON", UR = "w a t a ɕ i", Spelling = "watashi", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "kare", Pos = "PRON", UR = "k a ɾ e", Spelling = "kare", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "kanojo", Pos = "PRON", UR = "k a n o dʑ o", Spelling = "kanojo", SemanticTags = ["pron:3sg", "animate", "human"] }
            },
            Affixes = new()
            {
                new() { Name = "Past -ta", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-t a", IsPrefix = false, Enabled = true },
                new() { Name = "Neg -nai", Pos = "V", FeatureName = "Polarity", FeatureValue = "Neg", Affix = "-n a i", IsPrefix = false, Enabled = true },
                new() { Name = "Polite -masu", Pos = "V", FeatureName = "Aspect", FeatureValue = "Part", Affix = "-m a s u", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SOV,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Postposition,
                QuestionStrategy = QuestionStrategy.Particle,
                ProDrop = true,
                AllowPassive = false,
                MaxClauseDepth = 1
            },
            OrthographyRules = new()
            {
                new() { Phone = "tɕ", Grapheme = "ch", Enabled = true },
                new() { Phone = "ɕ", Grapheme = "sh", Enabled = true },
                new() { Phone = "dʑ", Grapheme = "j", Enabled = true },
                new() { Phone = "ts", Grapheme = "ts", Enabled = true },
                new() { Phone = "ɸ", Grapheme = "f", Enabled = true },
                new() { Phone = "ç", Grapheme = "h", Enabled = true },
                new() { Phone = "ɾ", Grapheme = "r", Enabled = true },
                new() { Phone = "ɴ", Grapheme = "n", Enabled = true },
                new() { Phone = "j", Grapheme = "y", Enabled = true },
                new() { Phone = "aː", Grapheme = "aa", Enabled = true },
                new() { Phone = "oː", Grapheme = "oo", Enabled = true },
                new() { Phone = "uː", Grapheme = "uu", Enabled = true },
                new() { Phone = "eː", Grapheme = "ee", Enabled = true },
                new() { Phone = "iː", Grapheme = "ii", Enabled = true }
            },
            OrthographyExceptions = new()
            {
                new() { Input = "kononi", Output = "kono ni" },
                new() { Input = "inude", Output = "inu de" }
            },
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("japanese"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateTurkishPresetProject()
    {
        var consonants = new[] { "p", "b", "t", "d", "k", "g", "c", "ɟ", "ɰ", "tʃ", "dʒ", "f", "v", "s", "z", "ʃ", "ʒ", "h", "m", "n", "l", "ɫ", "ɾ", "j" };
        var vowels = new[] { "a", "e", "ɯ", "i", "o", "ø", "u", "y" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Turkish (Türkçe)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 3 },
                new() { Pattern = "CVC", Weight = 3 },
                new() { Pattern = "VC", Weight = 1 },
                new() { Pattern = "V", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new() { "p", "b", "t", "d", "k", "g", "c", "ɟ", "tʃ", "dʒ", "f", "v", "s", "z", "ʃ", "h", "m", "n", "l", "ɾ", "j" },
                AllowedCodas = new() { "p", "t", "k", "c", "ɰ", "tʃ", "f", "s", "ʃ", "h", "m", "n", "l", "ɾ", "j", "st", "lt", "rt", "nt" },
                MaxOnsetCluster = 1,
                MaxCodaCluster = 2,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Final,
            PhonologyRules = new()
            {
                new() { Name = "2-way Backness Harmony", Target = "e", Replacement = "[αback]", PrevPhone = "C", NextPhone = null, Condition = "", Enabled = true },
                new() { Name = "4-way Backness+Rounding Harmony", Target = "i", Replacement = "[αback, αround]", PrevPhone = "C", NextPhone = null, Condition = "", Enabled = true },
                new() { Name = "Intervocalic /k/ softening", Target = "k", Replacement = "ɰ", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "bir", Pos = "DET", UR = "b i ɾ", Spelling = "bir", SemanticTags = ["det:indef"] },
                new() { Lemma = "bu", Pos = "DET", UR = "b u", Spelling = "bu", SemanticTags = ["det:def"] },
                new() { Lemma = "ev", Pos = "N", UR = "e v", Spelling = "ev", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "adam", Pos = "N", UR = "a d a m", Spelling = "adam", SemanticTags = ["animate", "human"] },
                new() { Lemma = "kadın", Pos = "N", UR = "k a d ɯ n", Spelling = "kadın", SemanticTags = ["animate", "human"] },
                new() { Lemma = "köpek", Pos = "N", UR = "c ø p e c", Spelling = "köpek", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "kedi", Pos = "N", UR = "c e d i", Spelling = "kedi", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "su", Pos = "N", UR = "s u", Spelling = "su", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "kitap", Pos = "N", UR = "c i t a p", Spelling = "kitap", SemanticTags = ["concrete"] },
                new() { Lemma = "görmek", Pos = "V", UR = "ɟ ø ɾ m e c", Spelling = "görmek", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ɟ ø ɾ d y" } },
                new() { Lemma = "gitmek", Pos = "V", UR = "ɟ i t m e c", Spelling = "gitmek", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ɟ i t t i" } },
                new() { Lemma = "yemek", Pos = "V", UR = "j e m e c", Spelling = "yemek", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "j e d i" } },
                new() { Lemma = "içmek", Pos = "V", UR = "i tʃ m e c", Spelling = "içmek", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "i tʃ t i" } },
                new() { Lemma = "küçük", Pos = "ADJ", UR = "c y tʃ y c", Spelling = "küçük" },
                new() { Lemma = "büyük", Pos = "ADJ", UR = "b y j y c", Spelling = "büyük" },
                new() { Lemma = "güzel", Pos = "ADJ", UR = "ɟ y z e l", Spelling = "güzel" },
                new() { Lemma = "içinde", Pos = "PREP", UR = "i tʃ i n d e", Spelling = "içinde" },
                new() { Lemma = "ve", Pos = "CONJ", UR = "v e", Spelling = "ve" },
                new() { Lemma = "ben", Pos = "PRON", UR = "b e n", Spelling = "ben", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "o", Pos = "PRON", UR = "o", Spelling = "o", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "onlar", Pos = "PRON", UR = "o n l a ɾ", Spelling = "onlar", SemanticTags = ["pron:3pl", "animate", "human"] }
            },
            Affixes = new()
            {
                new() { Name = "Plural -ler/-lar", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-l e r", IsPrefix = false, Enabled = true },
                new() { Name = "Past -di/-dı", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-d i", IsPrefix = false, Enabled = true },
                new() { Name = "Accusative -i", Pos = "N", FeatureName = "Case", FeatureValue = "Acc", Affix = "-i", IsPrefix = false, Enabled = true },
                new() { Name = "Dative -e", Pos = "N", FeatureName = "Case", FeatureValue = "Dat", Affix = "-e", IsPrefix = false, Enabled = true },
                new() { Name = "Locative -de", Pos = "N", FeatureName = "Case", FeatureValue = "Loc", Affix = "-d e", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SOV,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Postposition,
                ProDrop = true,
                AllowPassive = true,
                MaxClauseDepth = 1
            },
            OrthographyRules = new()
            {
                new() { Phone = "tʃ", Grapheme = "ç", Enabled = true },
                new() { Phone = "dʒ", Grapheme = "c", Enabled = true },
                new() { Phone = "ʃ", Grapheme = "ş", Enabled = true },
                new() { Phone = "ɯ", Grapheme = "ı", Enabled = true },
                new() { Phone = "ø", Grapheme = "ö", Enabled = true },
                new() { Phone = "y", Grapheme = "ü", Enabled = true },
                new() { Phone = "ɰ", Grapheme = "ğ", Enabled = true },
                new() { Phone = "c", Grapheme = "k", Enabled = true },
                new() { Phone = "ɟ", Grapheme = "g", Enabled = true },
                new() { Phone = "ɾ", Grapheme = "r", Enabled = true },
                new() { Phone = "ɫ", Grapheme = "l", Enabled = true },
                new() { Phone = "j", Grapheme = "y", Enabled = true }
            },
            OrthographyExceptions = new()
            {
                new() { Input = "biɾ", Output = "bir" },
                new() { Input = "bu", Output = "bu" },
                new() { Input = "su", Output = "su" }
            },
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("turkish"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateSwahiliPresetProject()
    {
        var consonants = new[] { "p", "b", "t", "d", "k", "g", "tʃ", "dʒ", "f", "v", "θ", "ð", "s", "z", "ʃ", "h", "m", "n", "ɲ", "ŋ", "l", "r", "w", "j" };
        var vowels = new[] { "a", "e", "i", "o", "u" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Swahili (Kiswahili)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "V", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new() { "p", "b", "t", "d", "k", "g", "tʃ", "dʒ", "f", "v", "s", "z", "ʃ", "h", "m", "n", "ɲ", "l", "r", "w", "j", "mb", "nd", "ng", "mv", "nz" },
                AllowedCodas = new(),
                MaxOnsetCluster = 2,
                MaxCodaCluster = 0,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Penultimate,
            PhonologyRules = new(),
            Lexemes = new()
            {
                new() { Lemma = "mtu", Pos = "N", UR = "m t u", Spelling = "mtu", SemanticTags = ["animate", "human"], LexClass = "M" },
                new() { Lemma = "watu", Pos = "N", UR = "w a t u", Spelling = "watu", SemanticTags = ["animate", "human"], LexClass = "Wa" },
                new() { Lemma = "mtoto", Pos = "N", UR = "m t o t o", Spelling = "mtoto", SemanticTags = ["animate", "human"], LexClass = "M" },
                new() { Lemma = "mbwa", Pos = "N", UR = "m b w a", Spelling = "mbwa", SemanticTags = ["animate", "animal"], LexClass = "N" },
                new() { Lemma = "paka", Pos = "N", UR = "p a k a", Spelling = "paka", SemanticTags = ["animate", "animal"], LexClass = "N" },
                new() { Lemma = "maji", Pos = "N", UR = "m a dʒ i", Spelling = "maji", SemanticTags = ["liquid", "mass"], LexClass = "Ma" },
                new() { Lemma = "nyumba", Pos = "N", UR = "ɲ u m b a", Spelling = "nyumba", SemanticTags = ["place", "concrete"], LexClass = "N" },
                new() { Lemma = "kitabu", Pos = "N", UR = "k i t a b u", Spelling = "kitabu", SemanticTags = ["concrete"], LexClass = "Ki" },
                new() { Lemma = "vitabu", Pos = "N", UR = "v i t a b u", Spelling = "vitabu", SemanticTags = ["concrete"], LexClass = "Vi" },
                new() { Lemma = "ona", Pos = "V", UR = "o n a", Spelling = "ona" },
                new() { Lemma = "kula", Pos = "V", UR = "k u l a", Spelling = "kula" },
                new() { Lemma = "enda", Pos = "V", UR = "e n d a", Spelling = "enda" },
                new() { Lemma = "fanya", Pos = "V", UR = "f a ɲ a", Spelling = "fanya" },
                new() { Lemma = "dogo", Pos = "ADJ", UR = "d o g o", Spelling = "dogo" },
                new() { Lemma = "kubwa", Pos = "ADJ", UR = "k u b w a", Spelling = "kubwa" },
                new() { Lemma = "zuri", Pos = "ADJ", UR = "z u r i", Spelling = "zuri" },
                new() { Lemma = "katika", Pos = "PREP", UR = "k a t i k a", Spelling = "katika" },
                new() { Lemma = "na", Pos = "CONJ", UR = "n a", Spelling = "na" },
                new() { Lemma = "mimi", Pos = "PRON", UR = "m i m i", Spelling = "mimi", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "yeye", Pos = "PRON", UR = "j e j e", Spelling = "yeye", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "wao", Pos = "PRON", UR = "w a o", Spelling = "wao", SemanticTags = ["pron:3pl", "animate", "human"] }
            },
            Affixes = new()
            {
                new() { Name = "Pres na-", Pos = "V", FeatureName = "Tense", FeatureValue = "Pres", Affix = "n a -", IsPrefix = true, Enabled = true },
                new() { Name = "Past li-", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "l i -", IsPrefix = true, Enabled = true },
                new() { Name = "Fut ta-", Pos = "V", FeatureName = "Tense", FeatureValue = "Fut", Affix = "t a -", IsPrefix = true, Enabled = true },
                new() { Name = "Class M Adj", Pos = "ADJ", FeatureName = "Class", FeatureValue = "M", Affix = "m -", IsPrefix = true, Enabled = true },
                new() { Name = "Class Wa Adj", Pos = "ADJ", FeatureName = "Class", FeatureValue = "Wa", Affix = "w a -", IsPrefix = true, Enabled = true },
                new() { Name = "Class Ki Adj", Pos = "ADJ", FeatureName = "Class", FeatureValue = "Ki", Affix = "k i -", IsPrefix = true, Enabled = true },
                new() { Name = "Class Vi Adj", Pos = "ADJ", FeatureName = "Class", FeatureValue = "Vi", Affix = "v i -", IsPrefix = true, Enabled = true }
            },
            WordOrder = WordOrder.SVO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.AfterNoun,
                DeterminerOrder = ModifierOrder.AfterNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = false,
                MaxClauseDepth = 1
            },
            OrthographyRules = new()
            {
                new() { Phone = "tʃ", Grapheme = "ch", Enabled = true },
                new() { Phone = "dʒ", Grapheme = "j", Enabled = true },
                new() { Phone = "ʃ", Grapheme = "sh", Enabled = true },
                new() { Phone = "ɲ", Grapheme = "ny", Enabled = true },
                new() { Phone = "ŋ", Grapheme = "ng'", Enabled = true },
                new() { Phone = "j", Grapheme = "y", Enabled = true }
            },
            OrthographyExceptions = new()
            {
                new() { Input = "na", Output = "na" },
                new() { Input = "katika", Output = "katika" }
            },
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("swahili"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateRussianPresetProject()
    {
        var consonants = new[] { "p", "b", "t", "d", "k", "g", "f", "v", "s", "z", "ʃ", "ʒ", "ts", "tʃ", "x", "m", "n", "l", "r", "j", "dʲ", "tʲ", "lʲ", "nʲ" };
        var vowels = new[] { "a", "e", "i", "o", "u", "ɨ" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Russian (Русский)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 3 },
                new() { Pattern = "CVC", Weight = 3 },
                new() { Pattern = "CCVC", Weight = 2 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new() { "p", "b", "t", "d", "k", "g", "f", "v", "s", "z", "ʃ", "ʒ", "ts", "tʃ", "x", "m", "n", "l", "r", "pr", "tr", "kr", "br", "dr", "gr", "sp", "st", "sk", "str" },
                AllowedCodas = new() { "p", "t", "k", "f", "s", "ʃ", "x", "m", "n", "l", "r", "dʲ", "tʲ", "st", "nt", "kt" },
                MaxOnsetCluster = 3,
                MaxCodaCluster = 2,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Lexical,
            PhonologyRules = new()
            {
                new() { Name = "Final Devoicing /b/ -> [p]", Target = "b", Replacement = "p", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Final Devoicing /d/ -> [t]", Target = "d", Replacement = "t", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Final Devoicing /g/ -> [k]", Target = "g", Replacement = "k", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Final Devoicing /v/ -> [f]", Target = "v", Replacement = "f", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Final Devoicing /z/ -> [s]", Target = "z", Replacement = "s", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Final Devoicing /ʒ/ -> [ʃ]", Target = "ʒ", Replacement = "ʃ", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Vowel Reduction (unstressed o -> a)", Target = "o", Replacement = "a", PrevPhone = null, NextPhone = null, Condition = "[-stressed]", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "etot", Pos = "DET", UR = "ˈe t o t", Spelling = "etot", SemanticTags = ["det:def"], LexClass = "Masc" },
                new() { Lemma = "eta", Pos = "DET", UR = "ˈe t a", Spelling = "eta", SemanticTags = ["det:def"], LexClass = "Fem" },
                new() { Lemma = "chelovek", Pos = "N", UR = "tʃ e l o ˈv e k", Spelling = "chelovek", SemanticTags = ["animate", "human"], LexClass = "Masc" },
                new() { Lemma = "sobaka", Pos = "N", UR = "s o ˈb a k a", Spelling = "sobaka", SemanticTags = ["animate", "animal"], LexClass = "Fem" },
                new() { Lemma = "koshka", Pos = "N", UR = "ˈk o ʃ k a", Spelling = "koshka", SemanticTags = ["animate", "animal"], LexClass = "Fem" },
                new() { Lemma = "voda", Pos = "N", UR = "v o ˈd a", Spelling = "voda", SemanticTags = ["liquid", "mass"], LexClass = "Fem", ProtoUR = "w o d a" },
                new() { Lemma = "dom", Pos = "N", UR = "d o m", Spelling = "dom", SemanticTags = ["place", "concrete"], LexClass = "Masc" },
                new() { Lemma = "kniga", Pos = "N", UR = "ˈk n i g a", Spelling = "kniga", SemanticTags = ["concrete"], LexClass = "Fem" },
                new() { Lemma = "videt", Pos = "V", UR = "ˈv i dʲ e tʲ", Spelling = "videt'", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈv i dʲ e l", ["Agreement=3sg"] = "ˈv i dʲ i t" } },
                new() { Lemma = "chitat", Pos = "V", UR = "tʃ i ˈt a tʲ", Spelling = "chitat'", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "tʃ i ˈt a l", ["Agreement=3sg"] = "tʃ i ˈt a j e t" } },
                new() { Lemma = "idti", Pos = "V", UR = "i ˈt t i", Spelling = "idti", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ʃ o l", ["Agreement=3sg"] = "i ˈdʲ o t" } },
                new() { Lemma = "pit", Pos = "V", UR = "p i tʲ", Spelling = "pit'", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "p i l", ["Agreement=3sg"] = "p j o t" } },
                new() { Lemma = "malenkiy", Pos = "ADJ", UR = "ˈm a lʲ e nʲ k i j", Spelling = "malen'kiy" },
                new() { Lemma = "bolshoy", Pos = "ADJ", UR = "b o lʲ ˈʃ o j", Spelling = "bol'shoy" },
                new() { Lemma = "novyy", Pos = "ADJ", UR = "ˈn o v ɨ j", Spelling = "novyy" },
                new() { Lemma = "v", Pos = "PREP", UR = "v", Spelling = "v" },
                new() { Lemma = "s", Pos = "PREP", UR = "s", Spelling = "s" },
                new() { Lemma = "i", Pos = "CONJ", UR = "i", Spelling = "i" },
                new() { Lemma = "chto", Pos = "COMP", UR = "tʃ t o", Spelling = "chto" },
                new() { Lemma = "ya", Pos = "PRON", UR = "j a", Spelling = "ya", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "on", Pos = "PRON", UR = "o n", Spelling = "on", LexClass = "Masc", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "ona", Pos = "PRON", UR = "o ˈn a", Spelling = "ona", LexClass = "Fem", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "oni", Pos = "PRON", UR = "o ˈn i", Spelling = "oni", SemanticTags = ["pron:3pl", "animate", "human"] }
            },
            Affixes = new()
            {
                new() { Name = "Plural -y", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-ɨ", IsPrefix = false, Enabled = true },
                new() { Name = "Past -l", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-l", IsPrefix = false, Enabled = true },
                new() { Name = "3sg Pres", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-e t", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SVO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                MaxClauseDepth = 1
            },
            OrthographyRules = new()
            {
                new() { Phone = "ʃ", Grapheme = "sh", Enabled = true },
                new() { Phone = "ʒ", Grapheme = "zh", Enabled = true },
                new() { Phone = "tʃ", Grapheme = "ch", Enabled = true },
                new() { Phone = "ts", Grapheme = "ts", Enabled = true },
                new() { Phone = "x", Grapheme = "kh", Enabled = true },
                new() { Phone = "ɨ", Grapheme = "y", Enabled = true },
                new() { Phone = "j", Grapheme = "y", Enabled = true },
                new() { Phone = "dʲ", Grapheme = "d", Enabled = true },
                new() { Phone = "tʲ", Grapheme = "t'", Enabled = true },
                new() { Phone = "lʲ", Grapheme = "l'", Enabled = true },
                new() { Phone = "nʲ", Grapheme = "n'", Enabled = true }
            },
            OrthographyExceptions = new()
            {
                new() { Input = "etot", Output = "etot" },
                new() { Input = "etat", Output = "etot" },
                new() { Input = "v", Output = "v" },
                new() { Input = "f", Output = "v" },
                new() { Input = "s", Output = "s" },
                new() { Input = "i", Output = "i" },
                new() { Input = "tʃelavek", Output = "chelovek" },
                new() { Input = "sabaka", Output = "sobaka" },
                new() { Input = "vada", Output = "voda" },
                new() { Input = "balʲʃoj", Output = "bol'shoy" },
                new() { Input = "idʲot", Output = "idyot" },
                new() { Input = "pjot", Output = "pyot" },
                new() { Input = "ana", Output = "ona" },
                new() { Input = "ani", Output = "oni" }
            },
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("russian"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateIndonesianPresetProject()
    {
        var consonants = new[] { "p", "b", "t", "d", "k", "g", "tʃ", "dʒ", "f", "s", "z", "ʃ", "x", "h", "m", "n", "ɲ", "ŋ", "l", "r", "w", "j" };
        var vowels = new[] { "a", "e", "ə", "i", "o", "u" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Indonesian (Bahasa Indonesia)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "CVC", Weight = 3 },
                new() { Pattern = "V", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new() { "p", "b", "t", "d", "k", "g", "tʃ", "dʒ", "f", "s", "z", "ʃ", "x", "h", "m", "n", "ɲ", "ŋ", "l", "r", "w", "j", "tr", "dr", "kr", "pr", "br", "bl", "kl", "pl" },
                AllowedCodas = new() { "p", "t", "k", "s", "h", "m", "n", "ŋ", "l", "r" },
                MaxOnsetCluster = 2,
                MaxCodaCluster = 1,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Penultimate,
            PhonologyRules = new()
            {
                new() { Name = "Nasal prefix mutation before /p/", Target = "p", Replacement = "m", PrevPhone = "m ə", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Nasal prefix mutation before /t/", Target = "t", Replacement = "n", PrevPhone = "m ə", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Nasal prefix mutation before /k/", Target = "k", Replacement = "ŋ", PrevPhone = "m ə", NextPhone = "V", Condition = "", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "itu", Pos = "DET", UR = "i t u", Spelling = "itu", SemanticTags = ["det:def"] },
                new() { Lemma = "ini", Pos = "DET", UR = "i n i", Spelling = "ini", SemanticTags = ["det:def"] },
                new() { Lemma = "sebuah", Pos = "DET", UR = "s ə b u a h", Spelling = "sebuah", SemanticTags = ["det:indef"] },
                new() { Lemma = "orang", Pos = "N", UR = "o r a ŋ", Spelling = "orang", SemanticTags = ["animate", "human"] },
                new() { Lemma = "anak", Pos = "N", UR = "a n a k", Spelling = "anak", SemanticTags = ["animate", "human"] },
                new() { Lemma = "anjing", Pos = "N", UR = "a n dʒ i ŋ", Spelling = "anjing", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "kucing", Pos = "N", UR = "k u tʃ i ŋ", Spelling = "kucing", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "air", Pos = "N", UR = "a i r", Spelling = "air", SemanticTags = ["liquid", "mass"], ProtoUR = "w a y ə r" },
                new() { Lemma = "rumah", Pos = "N", UR = "r u m a h", Spelling = "rumah", SemanticTags = ["place", "concrete"], ProtoUR = "r u m a q" },
                new() { Lemma = "buku", Pos = "N", UR = "b u k u", Spelling = "buku", SemanticTags = ["concrete"] },
                new() { Lemma = "melihat", Pos = "V", UR = "m ə l i h a t", Spelling = "melihat" },
                new() { Lemma = "makan", Pos = "V", UR = "m a k a n", Spelling = "makan" },
                new() { Lemma = "minum", Pos = "V", UR = "m i n u m", Spelling = "minum" },
                new() { Lemma = "berjalan", Pos = "V", UR = "b ə r dʒ a l a n", Spelling = "berjalan" },
                new() { Lemma = "kecil", Pos = "ADJ", UR = "k ə tʃ i l", Spelling = "kecil" },
                new() { Lemma = "besar", Pos = "ADJ", UR = "b ə s a r", Spelling = "besar" },
                new() { Lemma = "cepat", Pos = "ADJ", UR = "tʃ ə p a t", Spelling = "cepat" },
                new() { Lemma = "di", Pos = "PREP", UR = "d i", Spelling = "di" },
                new() { Lemma = "dengan", Pos = "PREP", UR = "d ə ŋ a n", Spelling = "dengan" },
                new() { Lemma = "dan", Pos = "CONJ", UR = "d a n", Spelling = "dan" },
                new() { Lemma = "bahwa", Pos = "COMP", UR = "b a h w a", Spelling = "bahwa" },
                new() { Lemma = "saya", Pos = "PRON", UR = "s a j a", Spelling = "saya", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "dia", Pos = "PRON", UR = "d i a", Spelling = "dia", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "mereka", Pos = "PRON", UR = "m ə r e k a", Spelling = "mereka", SemanticTags = ["pron:3pl", "animate", "human"] }
            },
            Affixes = new()
            {
                new() { Name = "Active meN-", Pos = "V", FeatureName = "Voice", FeatureValue = "Active", Affix = "m ə n -", IsPrefix = true, Enabled = true },
                new() { Name = "Passive di-", Pos = "V", FeatureName = "Voice", FeatureValue = "Passive", Affix = "d i -", IsPrefix = true, Enabled = true },
                new() { Name = "Causative -kan", Pos = "V", FeatureName = "Aspect", FeatureValue = "Part", Affix = "-k a n", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SVO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.AfterNoun,
                DeterminerOrder = ModifierOrder.AfterNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = false,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                MaxClauseDepth = 1
            },
            OrthographyRules = new()
            {
                new() { Phone = "tʃ", Grapheme = "c", Enabled = true },
                new() { Phone = "dʒ", Grapheme = "j", Enabled = true },
                new() { Phone = "ɲ", Grapheme = "ny", Enabled = true },
                new() { Phone = "ŋ", Grapheme = "ng", Enabled = true },
                new() { Phone = "ʃ", Grapheme = "sy", Enabled = true },
                new() { Phone = "x", Grapheme = "kh", Enabled = true },
                new() { Phone = "ə", Grapheme = "e", Enabled = true },
                new() { Phone = "j", Grapheme = "y", Enabled = true }
            },
            OrthographyExceptions = new()
            {
                new() { Input = "di", Output = "di" },
                new() { Input = "dan", Output = "dan" },
                new() { Input = "ini", Output = "ini" },
                new() { Input = "itu", Output = "itu" }
            },
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("indonesian"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateSumerianPresetProject()
    {
        var consonants = new[] { "p", "t", "k", "b", "d", "g", "s", "z", "ʃ", "x", "m", "n", "ŋ", "l", "r" };
        var vowels = new[] { "a", "e", "i", "u" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Ancient Sumerian (Eme-ĝir)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "CVC", Weight = 3 },
                new() { Pattern = "VC", Weight = 2 },
                new() { Pattern = "V", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new() { "p", "t", "k", "b", "d", "g", "s", "z", "ʃ", "x", "m", "n", "ŋ", "l", "r" },
                AllowedCodas = new() { "p", "t", "k", "b", "d", "g", "s", "z", "ʃ", "x", "m", "n", "ŋ", "l", "r" },
                MaxOnsetCluster = 1,
                MaxCodaCluster = 1,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Initial,
            PhonologyRules = new()
            {
                new() { Name = "Labial nasal assimilation /n/ -> /m/ before /p/", Target = "n", Replacement = "m", PrevPhone = null, NextPhone = "p", Condition = "", Enabled = true },
                new() { Name = "Labial nasal assimilation /n/ -> /m/ before /b/", Target = "n", Replacement = "m", PrevPhone = null, NextPhone = "b", Condition = "", Enabled = true },
                new() { Name = "Velar nasal assimilation /n/ -> /ŋ/ before /k/", Target = "n", Replacement = "ŋ", PrevPhone = null, NextPhone = "k", Condition = "", Enabled = true },
                new() { Name = "Dental nasal assimilation /m/ -> /n/ before /t/", Target = "m", Replacement = "n", PrevPhone = null, NextPhone = "t", Condition = "", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "bi", Pos = "DET", UR = "b i", Gloss = "this / that (dem)", Spelling = "bi", SemanticTags = ["det:def"] },
                new() { Lemma = "dili", Pos = "DET", UR = "d i l i", Gloss = "a / single", Spelling = "dili", SemanticTags = ["det:indef"] },
                new() { Lemma = "lugal", Pos = "N", UR = "l u g a l", Gloss = "king", Etymology = "lu₂ (person) + gal (great)", Spelling = "lugal", SemanticTags = ["animate", "human"] },
                new() { Lemma = "lu", Pos = "N", UR = "l u", Gloss = "person / human", Spelling = "lu", SemanticTags = ["animate", "human"] },
                new() { Lemma = "diŋir", Pos = "N", UR = "d i ŋ i r", Gloss = "deity / god", Spelling = "diĝir", SemanticTags = ["animate", "human"] },
                new() { Lemma = "ur", Pos = "N", UR = "u r", Gloss = "dog / hound", Spelling = "ur", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "anše", Pos = "N", UR = "a n ʃ e", Gloss = "donkey / equid", Spelling = "anše", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "e", Pos = "N", UR = "e", Gloss = "house / temple", Spelling = "e", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "ki", Pos = "N", UR = "k i", Gloss = "earth / place", Spelling = "ki", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "kur", Pos = "N", UR = "k u r", Gloss = "mountain / foreign land", Spelling = "kur", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "a", Pos = "N", UR = "a", Gloss = "water", Spelling = "a", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "dub", Pos = "N", UR = "d u b", Gloss = "clay tablet", Spelling = "dub", SemanticTags = ["concrete"] },
                new() { Lemma = "gin", Pos = "V", UR = "g i n", Gloss = "go (hamṭu/marû)", Etymology = "Suppletive hamṭu gin / marû du", Spelling = "gin", Irregulars = new() { ["Tense=Pres"] = "d u", ["Tense=Fut"] = "d u" } },
                new() { Lemma = "gar", Pos = "V", UR = "ŋ a r", Gloss = "place / establish", Spelling = "ĝar" },
                new() { Lemma = "bar", Pos = "V", UR = "b a r", Gloss = "see / look upon", Spelling = "bar" },
                new() { Lemma = "gu", Pos = "V", UR = "g u", Gloss = "eat / consume", Spelling = "gu" },
                new() { Lemma = "naŋ", Pos = "V", UR = "n a ŋ", Gloss = "drink", Spelling = "naĝ" },
                new() { Lemma = "šum", Pos = "V", UR = "ʃ u m", Gloss = "give", Spelling = "šum" },
                new() { Lemma = "sar", Pos = "V", UR = "s a r", Gloss = "write / inscribe", Spelling = "sar" },
                new() { Lemma = "gal", Pos = "ADJ", UR = "g a l", Gloss = "great / large", Spelling = "gal" },
                new() { Lemma = "tur", Pos = "ADJ", UR = "t u r", Gloss = "small / young", Spelling = "tur" },
                new() { Lemma = "kug", Pos = "ADJ", UR = "k u g", Gloss = "pure / holy", Spelling = "kug" },
                new() { Lemma = "zid", Pos = "ADJ", UR = "z i d", Gloss = "faithful / true", Spelling = "zid" },
                new() { Lemma = "ta", Pos = "PREP", UR = "t a", Gloss = "from (ablative)", Spelling = "ta" },
                new() { Lemma = "da", Pos = "PREP", UR = "d a", Gloss = "with (comitative)", Spelling = "da" },
                new() { Lemma = "šè", Pos = "PREP", UR = "ʃ e", Gloss = "toward (terminative)", Spelling = "šè" },
                new() { Lemma = "ù", Pos = "CONJ", UR = "u", Gloss = "and", Spelling = "ù" },
                new() { Lemma = "tukumbi", Pos = "COMP", UR = "t u k u m b i", Gloss = "that / if", Spelling = "tukumbi" },
                new() { Lemma = "ŋe", Pos = "PRON", UR = "ŋ e", Gloss = "I (1sg)", Spelling = "ĝe", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "ze", Pos = "PRON", UR = "z e", Gloss = "you (2sg)", Spelling = "ze", SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "ene", Pos = "PRON", UR = "e n e", Gloss = "he / she (3sg.anim)", Spelling = "ene", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "enene", Pos = "PRON", UR = "e n e n e", Gloss = "they (3pl.anim)", Spelling = "enene", SemanticTags = ["pron:3pl", "animate", "human"] },
                new() { Lemma = "nu", Pos = "NUM", UR = "n u", Gloss = "zero / none (0)", Etymology = "Sumerian negative/zero particle", Spelling = "nu", SemanticTags = ["num:0"] },
                new() { Lemma = "diš", Pos = "NUM", UR = "d i ʃ", Gloss = "one (1)", Etymology = "Sumerian vertical wedge diš", Spelling = "diš", SemanticTags = ["num:1"] },
                new() { Lemma = "min", Pos = "NUM", UR = "m i n", Gloss = "two (2)", Spelling = "min", SemanticTags = ["num:2"] },
                new() { Lemma = "eš", Pos = "NUM", UR = "e ʃ", Gloss = "three (3)", Spelling = "eš", SemanticTags = ["num:3"] },
                new() { Lemma = "limmu", Pos = "NUM", UR = "l i m m u", Gloss = "four (4)", Spelling = "limmu", SemanticTags = ["num:4"] },
                new() { Lemma = "ia", Pos = "NUM", UR = "i a", Gloss = "five (5)", Spelling = "ia", SemanticTags = ["num:5"] },
                new() { Lemma = "aš", Pos = "NUM", UR = "a ʃ", Gloss = "six (6)", Etymology = "Quinary compound ia + aš (5+1)", Spelling = "aš", SemanticTags = ["num:6"] },
                new() { Lemma = "imin", Pos = "NUM", UR = "i m i n", Gloss = "seven (7)", Etymology = "Quinary compound ia + min (5+2)", Spelling = "imin", SemanticTags = ["num:7"] },
                new() { Lemma = "ussu", Pos = "NUM", UR = "u s s u", Gloss = "eight (8)", Etymology = "Quinary compound ia + eš (5+3)", Spelling = "ussu", SemanticTags = ["num:8"] },
                new() { Lemma = "ilimmu", Pos = "NUM", UR = "i l i m m u", Gloss = "nine (9)", Etymology = "Quinary compound ia + limmu (5+4)", Spelling = "ilimmu", SemanticTags = ["num:9"] },
                new() { Lemma = "u", Pos = "NUM", UR = "u", Gloss = "ten (10)", Etymology = "Sumerian Winkelhaken u", Spelling = "u", SemanticTags = ["num:10"] },
                new() { Lemma = "niš", Pos = "NUM", UR = "n i ʃ", Gloss = "twenty (20)", Spelling = "niš", SemanticTags = ["num:20"] },
                new() { Lemma = "ušu", Pos = "NUM", UR = "u ʃ u", Gloss = "thirty (30)", Etymology = "eš × u (3×10)", Spelling = "ušu", SemanticTags = ["num:30"] },
                new() { Lemma = "nimin", Pos = "NUM", UR = "n i m i n", Gloss = "forty (40)", Etymology = "niš × min (20×2)", Spelling = "nimin", SemanticTags = ["num:40"] },
                new() { Lemma = "ninnu", Pos = "NUM", UR = "n i n n u", Gloss = "fifty (50)", Etymology = "nimin + u (40+10)", Spelling = "ninnu", SemanticTags = ["num:50"] },
                new() { Lemma = "geš", Pos = "NUM", UR = "g e ʃ", Gloss = "sixty (60)", Etymology = "Base-60 unit geš₂", Spelling = "geš", SemanticTags = ["num:60"] },
                new() { Lemma = "gešu", Pos = "NUM", UR = "g e ʃ u", Gloss = "six hundred (600)", Etymology = "geš × u (60×10)", Spelling = "gešu", SemanticTags = ["num:600"] },
                new() { Lemma = "šar", Pos = "NUM", UR = "ʃ a r", Gloss = "3600 (60²)", Etymology = "Sexagesimal square šar₂", Spelling = "šar", SemanticTags = ["num:3600"] }
            },
            Affixes = new()
            {
                new() { Name = "Plural -ene", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-e n e", IsPrefix = false, Enabled = true },
                new() { Name = "Ergative -e", Pos = "N", FeatureName = "Case", FeatureValue = "Erg", Affix = "-e", IsPrefix = false, Enabled = true },
                new() { Name = "Genitive -ak", Pos = "N", FeatureName = "Case", FeatureValue = "Gen", Affix = "-a k", IsPrefix = false, Enabled = true },
                new() { Name = "Dative -ra", Pos = "N", FeatureName = "Case", FeatureValue = "Dat", Affix = "-r a", IsPrefix = false, Enabled = true },
                new() { Name = "Ablative -ta", Pos = "N", FeatureName = "Case", FeatureValue = "Abl", Affix = "-t a", IsPrefix = false, Enabled = true },
                new() { Name = "Terminative -šè", Pos = "N", FeatureName = "Case", FeatureValue = "Term", Affix = "-ʃ e", IsPrefix = false, Enabled = true },
                new() { Name = "Ventive/Past mu-", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "m u -", IsPrefix = true, Enabled = true },
                new() { Name = "Marû/Pres -e", Pos = "V", FeatureName = "Tense", FeatureValue = "Pres", Affix = "-e", IsPrefix = false, Enabled = true },
                new() { Name = "3sg Agent n-", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "n -", IsPrefix = true, Enabled = true },
                new() { Name = "Cohortative/Imp ga-", Pos = "V", FeatureName = "Mood", FeatureValue = "Imp", Affix = "g a -", IsPrefix = true, Enabled = true },
                new() { Name = "Interrogative -a", Pos = "V", FeatureName = "Mood", FeatureValue = "YNQuestion", Affix = "-a", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SOV,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.ErgAbs,
                AdjectiveOrder = ModifierOrder.AfterNoun,
                DeterminerOrder = ModifierOrder.AfterNoun,
                AdpositionType = AdpositionOrder.Postposition,
                QuestionStrategy = QuestionStrategy.Particle,
                ProDrop = true,
                PolypersonalAgreement = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 60,
                SubBase = 10,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = "-k a m",
                Classifier = ""
            },
            OrthographyRules = new()
            {
                new() { Phone = "ʃ", Grapheme = "š", Enabled = true },
                new() { Phone = "ŋ", Grapheme = "ĝ", Enabled = true },
                new() { Phone = "x", Grapheme = "ḫ", Enabled = true }
            },
            OrthographyExceptions = new()
            {
                new() { Input = "bi", Output = "bi" },
                new() { Input = "ki", Output = "ki" },
                new() { Input = "a", Output = "a" },
                new() { Input = "e", Output = "e" },
                new() { Input = "u", Output = "u" }
            },
            Capitalization = CapitalizationMode.None,
            WritingSystem = WritingSystemEngine.CreateForLanguage("sumerian"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateLatinPresetProject()
    {
        var consonants = new[]
        {
            "p", "t", "k", "b", "d", "g",
            "kʷ", "gʷ",
            "f", "s", "h",
            "m", "n",
            "l", "r",
            "j", "w"
        };
        var vowels = new[]
        {
            "a", "aː", "e", "eː", "i", "iː", "o", "oː", "u", "uː",
            "ae̯", "oe̯", "au̯"
        };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Classical Latin (Lingua Latina)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "CVC", Weight = 3 },
                new() { Pattern = "CCV", Weight = 2 },
                new() { Pattern = "CCVC", Weight = 1 },
                new() { Pattern = "V", Weight = 1 },
                new() { Pattern = "VC", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "p", "t", "k", "b", "d", "g", "kʷ", "gʷ", "f", "s", "h", "m", "n", "l", "r", "j", "w",
                    "pl", "pr", "bl", "br", "tr", "dr", "kl", "kr", "gl", "gr", "fl", "fr",
                    "sp", "st", "sk", "skʷ", "spl", "spr", "str", "skr"
                },
                AllowedCodas = new()
                {
                    "m", "n", "s", "r", "l", "t", "d", "k", "p",
                    "ks", "nt", "nd", "ns", "lt", "rt", "st"
                },
                MaxOnsetCluster = 3,
                MaxCodaCluster = 2,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Penultimate,
            PhonologyRules = new()
            {
                new() { Name = "Intervocalic Rhotacism (*s -> r / V__V)", Target = "s", Replacement = "r", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Labial Nasal Assimilation (*n -> m / __p)", Target = "n", Replacement = "m", PrevPhone = null, NextPhone = "p", Condition = "", Enabled = true },
                new() { Name = "Velar Nasal Assimilation (*n -> ŋ / __k)", Target = "n", Replacement = "ŋ", PrevPhone = null, NextPhone = "k", Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Final Nasal Loss (*m -> ∅ / __#)", Era = "Vulgar Latin", Target = "m", Replacement = "∅", NextPhone = "#", Enabled = true },
                new() { Name = "Diphthong Monophthongization (*ae̯ -> ɛ)", Era = "Vulgar Latin", Target = "ae̯", Replacement = "ɛ", Enabled = true },
                new() { Name = "Intervocalic *b Spirantization (V_V)", Era = "Vulgar Latin", Target = "b", Replacement = "v", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Intervocalic *d Loss (V_V)", Era = "Vulgar Latin", Target = "d", Replacement = "∅", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Intervocalic *p Voicing (V_V)", Era = "Western Romance", Target = "p", Replacement = "b", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Intervocalic *t Voicing (V_V)", Era = "Western Romance", Target = "t", Replacement = "d", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Intervocalic *k Voicing (V_V)", Era = "Western Romance", Target = "k", Replacement = "g", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Velar Palatalization before /i/ (*k -> tʃ)", Era = "Romance Palatalization", Target = "k", Replacement = "tʃ", NextPhone = "i", Enabled = true },
                new() { Name = "Velar Palatalization before /e/ (*k -> tʃ)", Era = "Romance Palatalization", Target = "k", Replacement = "tʃ", NextPhone = "e", Enabled = true },
                new() { Name = "Cluster Lenition (*kt -> jt)", Era = "Romance Palatalization", Target = "k", Replacement = "j", NextPhone = "t", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "ille", Pos = "DET", UR = "ˈi l l e", Gloss = "that / the (distal)", Spelling = "ille", SemanticTags = ["det:def"], LexClass = "Masc" },
                new() { Lemma = "illa", Pos = "DET", UR = "ˈi l l a", Gloss = "that / the (fem)", Spelling = "illa", SemanticTags = ["det:def"], LexClass = "Fem" },
                new() { Lemma = "hic", Pos = "DET", UR = "h i k", Gloss = "this (proximal)", Spelling = "hic", SemanticTags = ["det:def"], LexClass = "Masc" },
                new() { Lemma = "quidam", Pos = "DET", UR = "ˈkʷ iː d a m", Gloss = "a certain / some", Spelling = "quidam", SemanticTags = ["det:indef"] },
                new() { Lemma = "homo", Pos = "N", UR = "ˈh o m oː", Gloss = "human / man", Etymology = "Proto-Indo-European *dʰǵʰm̥mō", Spelling = "homo", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "ˈh o m i n e m", ["Case=Gen"] = "ˈh o m i n i s", ["Number=Pl"] = "ˈh o m i n eː s" }, ProtoUR = "ˈh o m i n e m", SemanticTags = ["animate", "human"], LexClass = "Masc" },
                new() { Lemma = "caput", Pos = "N", UR = "ˈk a p u t", Gloss = "head", Etymology = "PIE *káput", Spelling = "caput", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Gen"] = "ˈk a p i t i s", ["Number=Pl"] = "ˈk a p i t a" }, ProtoUR = "ˈk a p u t", SemanticTags = ["body", "concrete"], LexClass = "Neut" },
                new() { Lemma = "oculus", Pos = "N", UR = "ˈo k u l u s", Gloss = "eye", Etymology = "PIE *h₃ókʷelos", Spelling = "oculus", ProtoUR = "ˈo k u l u m", SemanticTags = ["body", "concrete"], LexClass = "Masc" },
                new() { Lemma = "vita", Pos = "N", UR = "ˈw iː t a", Gloss = "life", Etymology = "PIE *gʷih₃teh₂", Spelling = "vita", ProtoUR = "ˈw iː t a", SemanticTags = ["abstract"], LexClass = "Fem" },
                new() { Lemma = "canis", Pos = "N", UR = "ˈk a n i s", Gloss = "dog / hound", Etymology = "PIE *ḱwṓ", Spelling = "canis", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "ˈk a n e m", ["Number=Pl"] = "ˈk a n eː s" }, ProtoUR = "ˈk a n i s", SemanticTags = ["animate", "animal"], LexClass = "Masc" },
                new() { Lemma = "lupus", Pos = "N", UR = "ˈl uː p u s", Gloss = "wolf", Etymology = "PIE *wĺ̥kʷos", Spelling = "lupus", ProtoUR = "ˈl uː p u m", SemanticTags = ["animate", "animal"], LexClass = "Masc" },
                new() { Lemma = "aqua", Pos = "N", UR = "ˈa kʷ a", Gloss = "water", Etymology = "PIE *h₂ékʷeh₂", Spelling = "aqua", ProtoUR = "ˈa kʷ a", SemanticTags = ["liquid", "mass"], LexClass = "Fem" },
                new() { Lemma = "focus", Pos = "N", UR = "ˈf o k u s", Gloss = "hearth / fire", Etymology = "PIE *bʰoḱos", Spelling = "focus", ProtoUR = "ˈf o k u m", SemanticTags = ["fire", "concrete"], LexClass = "Masc" },
                new() { Lemma = "nox", Pos = "N", UR = "n o k s", Gloss = "night", Etymology = "PIE *nókʷts", Spelling = "nox", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "ˈn o k t e m", ["Case=Gen"] = "ˈn o k t i s" }, ProtoUR = "ˈn o k t e m", SemanticTags = ["time"], LexClass = "Fem" },
                new() { Lemma = "domus", Pos = "N", UR = "ˈd o m u s", Gloss = "house / home", Etymology = "PIE *dómos", Spelling = "domus", ProtoUR = "ˈd o m u m", SemanticTags = ["place", "concrete"], LexClass = "Fem" },
                new() { Lemma = "mare", Pos = "N", UR = "ˈm a r e", Gloss = "sea", Etymology = "PIE *móri", Spelling = "mare", ProtoUR = "ˈm a r e", SemanticTags = ["liquid", "place"], LexClass = "Neut" },
                new() { Lemma = "pater", Pos = "N", UR = "ˈp a t e r", Gloss = "father", Etymology = "PIE *ph₂tḗr", Spelling = "pater", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "ˈp a t r e m", ["Case=Gen"] = "ˈp a t r i s" }, ProtoUR = "ˈp a t e r", SemanticTags = ["animate", "human"], LexClass = "Masc" },
                new() { Lemma = "mater", Pos = "N", UR = "ˈm aː t e r", Gloss = "mother", Etymology = "PIE *méh₂tēr", Spelling = "mater", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "ˈm aː t r e m", ["Case=Gen"] = "ˈm aː t r i s" }, ProtoUR = "ˈm aː t e r", SemanticTags = ["animate", "human"], LexClass = "Fem" },
                new() { Lemma = "videre", Pos = "V", UR = "w i ˈd eː r e", Gloss = "see / perceive", Etymology = "PIE *weyd-", Spelling = "videre", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈw iː d i t", ["Agreement=3sg"] = "ˈw i d e t" }, ProtoUR = "w i ˈd eː r e" },
                new() { Lemma = "amare", Pos = "V", UR = "a ˈm aː r e", Gloss = "love / cherish", Etymology = "Proto-Italic *amāō", Spelling = "amare", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "a ˈm aː w i t", ["Agreement=3sg"] = "ˈa m a t" }, ProtoUR = "a ˈm aː r e" },
                new() { Lemma = "cantare", Pos = "V", UR = "k a n ˈt aː r e", Gloss = "sing", Etymology = "Frequentative of canere", Spelling = "cantare", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "k a n ˈt aː w i t", ["Agreement=3sg"] = "ˈk a n t a t" }, ProtoUR = "k a n ˈt aː r e" },
                new() { Lemma = "currere", Pos = "V", UR = "ˈk u r r e r e", Gloss = "run / hasten", Etymology = "PIE *ḱers-", Spelling = "currere", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "k u ˈk u r r i t", ["Agreement=3sg"] = "ˈk u r r i t" }, ProtoUR = "ˈk u r r e r e" },
                new() { Lemma = "dare", Pos = "V", UR = "ˈd a r e", Gloss = "give", Etymology = "PIE *deh₃-", Spelling = "dare", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈd e d i t", ["Agreement=3sg"] = "d a t" }, ProtoUR = "ˈd a r e" },
                new() { Lemma = "bonus", Pos = "ADJ", UR = "ˈb o n u s", Gloss = "good / noble", Etymology = "Old Latin duenos", Spelling = "bonus", ProtoUR = "ˈb o n u m" },
                new() { Lemma = "magnus", Pos = "ADJ", UR = "ˈm a g n u s", Gloss = "great / large", Etymology = "PIE *meǵh₂-", Spelling = "magnus", ProtoUR = "ˈm a g n u m" },
                new() { Lemma = "parvus", Pos = "ADJ", UR = "ˈp a r w u s", Gloss = "small / little", Spelling = "parvus", ProtoUR = "ˈp a r w u m" },
                new() { Lemma = "in", Pos = "PREP", UR = "i n", Gloss = "in / into", Spelling = "in" },
                new() { Lemma = "cum", Pos = "PREP", UR = "k u m", Gloss = "with", Spelling = "cum" },
                new() { Lemma = "et", Pos = "CONJ", UR = "e t", Gloss = "and", Spelling = "et" },
                new() { Lemma = "non", Pos = "NEG", UR = "n oː n", Gloss = "not", Spelling = "non" },
                new() { Lemma = "quod", Pos = "COMP", UR = "kʷ o d", Gloss = "that / because", Spelling = "quod" },
                new() { Lemma = "ego", Pos = "PRON", UR = "ˈe g oː", Gloss = "I (1sg)", Spelling = "ego", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "m eː", ["Case=Gen"] = "m e ˈiː", ["Case=Dat"] = "ˈm i h i" }, SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "tu", Pos = "PRON", UR = "t uː", Gloss = "you (2sg)", Spelling = "tu", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "t eː", ["Case=Gen"] = "t u ˈiː", ["Case=Dat"] = "ˈt i b i" }, SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "nos", Pos = "PRON", UR = "n oː s", Gloss = "we (1pl)", Spelling = "nos", SemanticTags = ["pron:1pl", "animate", "human"] },
                new() { Lemma = "nihil", Pos = "NUM", UR = "ˈn i h i l", Gloss = "zero / nothing (0)", Spelling = "nihil", SemanticTags = ["num:0"] },
                new() { Lemma = "unus", Pos = "NUM", UR = "ˈuː n u s", Gloss = "one (1)", Spelling = "unus", SemanticTags = ["num:1"] },
                new() { Lemma = "duo", Pos = "NUM", UR = "ˈd u oː", Gloss = "two (2)", Spelling = "duo", SemanticTags = ["num:2"] },
                new() { Lemma = "tres", Pos = "NUM", UR = "t r eː s", Gloss = "three (3)", Spelling = "tres", SemanticTags = ["num:3"] },
                new() { Lemma = "quattuor", Pos = "NUM", UR = "ˈkʷ a t t u o r", Gloss = "four (4)", Spelling = "quattuor", SemanticTags = ["num:4"] },
                new() { Lemma = "quinque", Pos = "NUM", UR = "ˈkʷ iː n kʷ e", Gloss = "five (5)", Spelling = "quinque", SemanticTags = ["num:5"] },
                new() { Lemma = "sex", Pos = "NUM", UR = "s e k s", Gloss = "six (6)", Spelling = "sex", SemanticTags = ["num:6"] },
                new() { Lemma = "septem", Pos = "NUM", UR = "ˈs e p t e m", Gloss = "seven (7)", Spelling = "septem", SemanticTags = ["num:7"] },
                new() { Lemma = "octo", Pos = "NUM", UR = "ˈo k t oː", Gloss = "eight (8)", Spelling = "octo", SemanticTags = ["num:8"] },
                new() { Lemma = "novem", Pos = "NUM", UR = "ˈn o w e m", Gloss = "nine (9)", Spelling = "novem", SemanticTags = ["num:9"] },
                new() { Lemma = "decem", Pos = "NUM", UR = "ˈd e k e m", Gloss = "ten (10)", Spelling = "decem", SemanticTags = ["num:10"] },
                new() { Lemma = "viginti", Pos = "NUM", UR = "w iː ˈg i n t iː", Gloss = "twenty (20)", Spelling = "viginti", SemanticTags = ["num:20"] },
                new() { Lemma = "centum", Pos = "NUM", UR = "ˈk e n t u m", Gloss = "one hundred (100)", Etymology = "PIE *ḱm̥tóm", Spelling = "centum", ProtoUR = "ˈk e n t u m", SemanticTags = ["num:100"] },
                new() { Lemma = "mille", Pos = "NUM", UR = "ˈm iː l l e", Gloss = "one thousand (1000)", Spelling = "mille", SemanticTags = ["num:1000"] }
            },
            Affixes = new()
            {
                new() { Name = "Accusative -m", Pos = "N", FeatureName = "Case", FeatureValue = "Acc", Affix = "-m", IsPrefix = false, Condition = "[manner=vowel]", Enabled = true },
                new() { Name = "Accusative -em", Pos = "N", FeatureName = "Case", FeatureValue = "Acc", Affix = "-e m", IsPrefix = false, Condition = "[-sonorant]", Enabled = true },
                new() { Name = "Genitive -i", Pos = "N", FeatureName = "Case", FeatureValue = "Gen", Affix = "-iː", IsPrefix = false, Enabled = true },
                new() { Name = "Dative -o", Pos = "N", FeatureName = "Case", FeatureValue = "Dat", Affix = "-oː", IsPrefix = false, Enabled = true },
                new() { Name = "Ablative -o", Pos = "N", FeatureName = "Case", FeatureValue = "Abl", Affix = "-oː", IsPrefix = false, Enabled = true },
                new() { Name = "Nom Plural -i", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-iː", IsPrefix = false, Enabled = true },
                new() { Name = "3sg Pres -t", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-t", IsPrefix = false, Enabled = true },
                new() { Name = "3pl Pres -nt", Pos = "V", FeatureName = "Agreement", FeatureValue = "3pl", Affix = "-n t", IsPrefix = false, Enabled = true },
                new() { Name = "Past Perfect -it", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-i t", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SOV,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.AfterNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 10,
                SubBase = 5,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "et",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = "-u s",
                Classifier = ""
            },
            OrthographyRules = new()
            {
                new() { Phone = "kʷ", Grapheme = "qu", Enabled = true },
                new() { Phone = "gʷ", Grapheme = "gu", Enabled = true },
                new() { Phone = "w", Grapheme = "v", Enabled = true },
                new() { Phone = "j", Grapheme = "i", Enabled = true },
                new() { Phone = "k", Grapheme = "c", Enabled = true },
                new() { Phone = "aː", Grapheme = "ā", Enabled = true },
                new() { Phone = "eː", Grapheme = "ē", Enabled = true },
                new() { Phone = "iː", Grapheme = "ī", Enabled = true },
                new() { Phone = "oː", Grapheme = "ō", Enabled = true },
                new() { Phone = "uː", Grapheme = "ū", Enabled = true },
                new() { Phone = "ae̯", Grapheme = "ae", Enabled = true },
                new() { Phone = "oe̯", Grapheme = "oe", Enabled = true },
                new() { Phone = "au̯", Grapheme = "au", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("latin"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateOldEnglishPresetProject()
    {
        var consonants = new[]
        {
            "p", "t", "k", "b", "d", "g",
            "f", "v", "θ", "ð", "s", "z", "ʃ", "tʃ", "dʒ", "x", "ɣ", "h",
            "m", "n", "ŋ", "l", "r", "w", "j"
        };
        var vowels = new[]
        {
            "i", "iː", "y", "yː", "e", "eː", "æ", "æː", "a", "aː", "o", "oː", "u", "uː",
            "æɑ", "æɑː", "eo", "eoː"
        };
        var allophones = new HashSet<string>(StringComparer.Ordinal) { "v", "ð", "z", "ɣ", "ŋ" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C", weight: allophones.Contains(c) ? 0 : 2))
            .Concat(vowels.Select(v => CreatePhoneme(v, "V")))
            .ToList();

        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Old English (Englisc)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CVC", Weight = 4 },
                new() { Pattern = "CV", Weight = 3 },
                new() { Pattern = "CCVC", Weight = 2 },
                new() { Pattern = "CVCC", Weight = 2 },
                new() { Pattern = "V", Weight = 1 },
                new() { Pattern = "VC", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "p", "t", "k", "b", "d", "g", "f", "θ", "s", "ʃ", "tʃ", "x", "h", "m", "n", "l", "r", "w", "j",
                    "pr", "br", "tr", "dr", "kr", "gr", "fr", "θr", "wr", "tw",
                    "pl", "bl", "kl", "gl", "fl", "sl", "sm", "sn", "sp", "st", "sk", "sw",
                    "hw", "hl", "hr", "hn", "xl"
                },
                AllowedCodas = new()
                {
                    "p", "t", "k", "b", "d", "g", "f", "θ", "s", "x", "m", "n", "ŋ", "l", "r", "ʃ", "tʃ",
                    "st", "sk", "sp", "nt", "nd", "nn", "lt", "ld", "lk", "lp", "rt", "rd", "rk", "rp", "rn", "rm", "rɣ", "xt", "ft", "ks"
                },
                MaxOnsetCluster = 2,
                MaxCodaCluster = 2,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Initial,
            PhonologyRules = new()
            {
                new() { Name = "Intervocalic /f/ Voicing (f -> v / V_V)", Target = "f", Replacement = "v", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Intervocalic /θ/ Voicing (θ -> ð / V_V)", Target = "θ", Replacement = "ð", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Intervocalic /s/ Voicing (s -> z / V_V)", Target = "s", Replacement = "z", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Anglo-Frisian Brightening (*a -> æ)", Era = "Anglo-Frisian", Target = "a", Replacement = "æ", Enabled = true },
                new() { Name = "Breaking of /æ/ before /r/ (*æ -> æɑ)", Era = "Anglo-Saxon Breaking", Target = "æ", Replacement = "æɑ", NextPhone = "r", Enabled = true },
                new() { Name = "Breaking of /e/ before /x/ (*e -> eo)", Era = "Anglo-Saxon Breaking", Target = "e", Replacement = "eo", NextPhone = "x", Enabled = true },
                new() { Name = "Velar Palatalization (*k -> tʃ / __[front])", Era = "Old English Palatalization", Target = "k", Replacement = "tʃ", NextPhone = "i", Enabled = true },
                new() { Name = "High Back i-Mutation (*u -> y)", Era = "i-Mutation", Target = "u", Replacement = "y", Enabled = true },
                new() { Name = "Long High Back i-Mutation (*uː -> yː)", Era = "i-Mutation", Target = "uː", Replacement = "yː", Enabled = true },
                new() { Name = "Long Mid Back i-Mutation (*oː -> eː)", Era = "i-Mutation", Target = "oː", Replacement = "eː", Enabled = true },
                new() { Name = "Front Rounded Unrounding (*y -> i)", Era = "Middle English", Target = "y", Replacement = "i", Enabled = true },
                new() { Name = "Diphthong Smoothing (*æɑ -> a)", Era = "Middle English", Target = "æɑ", Replacement = "a", Enabled = true },
                new() { Name = "High Front Diphthongization (*iː -> aɪ)", Era = "Great Vowel Shift", Target = "iː", Replacement = "aɪ", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "se", Pos = "DET", UR = "s eː", Gloss = "the / that (masc)", Spelling = "sē", SemanticTags = ["det:def"], LexClass = "Masc" },
                new() { Lemma = "seo", Pos = "DET", UR = "s e oː", Gloss = "the / that (fem)", Spelling = "sēo", SemanticTags = ["det:def"], LexClass = "Fem" },
                new() { Lemma = "þæt", Pos = "DET", UR = "θ æ t", Gloss = "the / that (neut)", Spelling = "þæt", SemanticTags = ["det:def"], LexClass = "Neut" },
                new() { Lemma = "an", Pos = "DET", UR = "aː n", Gloss = "a / an / one", Spelling = "ān", SemanticTags = ["det:indef"] },
                new() { Lemma = "mann", Pos = "N", UR = "ˈm a n n", Gloss = "human / person", Etymology = "Proto-Germanic *mannz", Spelling = "mann", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "ˈm e n n" }, ProtoUR = "ˈm a n n z", SemanticTags = ["animate", "human"], LexClass = "Masc" },
                new() { Lemma = "cild", Pos = "N", UR = "ˈtʃ i l d", Gloss = "child", Etymology = "Proto-Germanic *kindam", Spelling = "ċild", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "ˈtʃ i l d r u" }, ProtoUR = "ˈk i n d", SemanticTags = ["animate", "human"], LexClass = "Neut" },
                new() { Lemma = "mus", Pos = "N", UR = "ˈm uː s", Gloss = "mouse", Etymology = "Proto-Germanic *mūs", Spelling = "mūs", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "ˈm yː s" }, ProtoUR = "ˈm uː s i", SemanticTags = ["animate", "animal"], LexClass = "Fem" },
                new() { Lemma = "fot", Pos = "N", UR = "ˈf oː t", Gloss = "foot", Etymology = "Proto-Germanic *fōts", Spelling = "fōt", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "ˈf eː t" }, ProtoUR = "ˈf oː t i z", SemanticTags = ["body", "concrete"], LexClass = "Masc" },
                new() { Lemma = "hlaf", Pos = "N", UR = "ˈx l aː f", Gloss = "bread / loaf", Etymology = "Proto-Germanic *hlaibaz", Spelling = "hlāf", ProtoUR = "ˈx l a i b a z", SemanticTags = ["food", "concrete"], LexClass = "Masc" },
                new() { Lemma = "scip", Pos = "N", UR = "ˈʃ i p", Gloss = "ship / vessel", Etymology = "Proto-Germanic *skipan", Spelling = "scip", ProtoUR = "ˈs k i p a n", SemanticTags = ["vehicle", "concrete"], LexClass = "Neut" },
                new() { Lemma = "wæter", Pos = "N", UR = "ˈw æ t e r", Gloss = "water", Etymology = "Proto-Germanic *watōr", Spelling = "wæter", ProtoUR = "ˈw a t a r", SemanticTags = ["liquid", "mass"], LexClass = "Neut" },
                new() { Lemma = "hund", Pos = "N", UR = "ˈh u n d", Gloss = "hound / dog", Etymology = "Proto-Germanic *hundaz", Spelling = "hund", ProtoUR = "ˈx u n d a z", SemanticTags = ["animate", "animal"], LexClass = "Masc" },
                new() { Lemma = "fisc", Pos = "N", UR = "ˈf i ʃ", Gloss = "fish", Etymology = "Proto-Germanic *fiskaz", Spelling = "fisc", ProtoUR = "ˈf i s k a z", SemanticTags = ["animate", "animal"], LexClass = "Masc" },
                new() { Lemma = "stan", Pos = "N", UR = "ˈs t aː n", Gloss = "stone / rock", Etymology = "Proto-Germanic *stainaz", Spelling = "stān", ProtoUR = "ˈs t a i n a z", SemanticTags = ["concrete"], LexClass = "Masc" },
                new() { Lemma = "deor", Pos = "N", UR = "ˈd e oː r", Gloss = "beast / wild animal", Etymology = "Proto-Germanic *deuzan", Spelling = "dēor", ProtoUR = "ˈd e u z a n", SemanticTags = ["animate", "animal"], LexClass = "Neut" },
                new() { Lemma = "beorg", Pos = "N", UR = "ˈb e o r ɣ", Gloss = "hill / mountain / barrow", Etymology = "Proto-Germanic *bergaz", Spelling = "beorg", ProtoUR = "ˈb e r g", SemanticTags = ["place", "concrete"], LexClass = "Masc" },
                new() { Lemma = "seon", Pos = "V", UR = "ˈs e oː n", Gloss = "see / behold", Etymology = "Proto-Germanic *sehwanan", Spelling = "sēon", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈs æɑ x", ["Agreement=3sg"] = "ˈs i h θ" }, ProtoUR = "ˈs e xʷ a n" },
                new() { Lemma = "drifan", Pos = "V", UR = "ˈd r iː v a n", Gloss = "drive / pursue", Etymology = "Proto-Germanic *drībanan", Spelling = "drīfan", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈd r aː f", ["Agreement=3sg"] = "ˈd r iː f θ" }, ProtoUR = "ˈd r iː b a n" },
                new() { Lemma = "etan", Pos = "V", UR = "ˈe t a n", Gloss = "eat / consume", Etymology = "Proto-Germanic *etanan", Spelling = "etan", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈæː t", ["Agreement=3sg"] = "ˈi t e θ" }, ProtoUR = "ˈe t a n a n" },
                new() { Lemma = "drincan", Pos = "V", UR = "ˈd r i ŋ k a n", Gloss = "drink", Etymology = "Proto-Germanic *drinkanau", Spelling = "drincan", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈd r a ŋ k" }, ProtoUR = "ˈd r i n k a n" },
                new() { Lemma = "god", Pos = "ADJ", UR = "ˈg oː d", Gloss = "good / noble", Etymology = "Proto-Germanic *gōdaz", Spelling = "gōd", ProtoUR = "ˈg oː d a z" },
                new() { Lemma = "eald", Pos = "ADJ", UR = "ˈæɑ l d", Gloss = "old / ancient", Etymology = "Proto-Germanic *aldaz", Spelling = "eald", ProtoUR = "ˈa l d a z" },
                new() { Lemma = "micel", Pos = "ADJ", UR = "ˈm i tʃ e l", Gloss = "great / much / big", Etymology = "Proto-Germanic *mikilaz", Spelling = "miċel", ProtoUR = "ˈm e k i l a z" },
                new() { Lemma = "lytel", Pos = "ADJ", UR = "ˈl yː t e l", Gloss = "little / small", Spelling = "lȳtel", ProtoUR = "ˈl uː t i l" },
                new() { Lemma = "on", Pos = "PREP", UR = "o n", Gloss = "on / in", Spelling = "on" },
                new() { Lemma = "mid", Pos = "PREP", UR = "m i d", Gloss = "with", Spelling = "mid" },
                new() { Lemma = "and", Pos = "CONJ", UR = "a n d", Gloss = "and", Spelling = "and" },
                new() { Lemma = "ne", Pos = "NEG", UR = "n e", Gloss = "not", Spelling = "ne" },
                new() { Lemma = "þæt_comp", Pos = "COMP", UR = "θ æ t", Gloss = "that (complementizer)", Spelling = "þæt" },
                new() { Lemma = "ic", Pos = "PRON", UR = "i tʃ", Gloss = "I (1sg)", Spelling = "iċ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "m e k", ["Case=Dat"] = "m eː" }, SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "þu", Pos = "PRON", UR = "θ uː", Gloss = "thou / you (2sg)", Spelling = "þū", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "θ e k", ["Case=Dat"] = "θ eː" }, SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "he", Pos = "PRON", UR = "h eː", Gloss = "he (3sg.masc)", Spelling = "hē", SemanticTags = ["pron:3sg", "animate", "human"], LexClass = "Masc" },
                new() { Lemma = "hie", Pos = "PRON", UR = "h iː e", Gloss = "they (3pl)", Spelling = "hīe", SemanticTags = ["pron:3pl", "animate", "human"] },
                new() { Lemma = "naht", Pos = "NUM", UR = "n aː x t", Gloss = "zero / naught (0)", Spelling = "nāht", SemanticTags = ["num:0"] },
                new() { Lemma = "an_num", Pos = "NUM", UR = "aː n", Gloss = "one (1)", Spelling = "ān", SemanticTags = ["num:1"] },
                new() { Lemma = "twegen", Pos = "NUM", UR = "ˈt w eː j e n", Gloss = "two (2)", Spelling = "twēġen", SemanticTags = ["num:2"] },
                new() { Lemma = "þreo", Pos = "NUM", UR = "θ r e oː", Gloss = "three (3)", Spelling = "þrēo", SemanticTags = ["num:3"] },
                new() { Lemma = "feower", Pos = "NUM", UR = "ˈf e o w e r", Gloss = "four (4)", Spelling = "fēower", SemanticTags = ["num:4"] },
                new() { Lemma = "fif", Pos = "NUM", UR = "f iː f", Gloss = "five (5)", Spelling = "fīf", SemanticTags = ["num:5"] },
                new() { Lemma = "six", Pos = "NUM", UR = "s i k s", Gloss = "six (6)", Spelling = "six", SemanticTags = ["num:6"] },
                new() { Lemma = "seofon", Pos = "NUM", UR = "ˈs e o v o n", Gloss = "seven (7)", Spelling = "seofon", SemanticTags = ["num:7"] },
                new() { Lemma = "eahta", Pos = "NUM", UR = "ˈæɑ x t a", Gloss = "eight (8)", Spelling = "eahta", SemanticTags = ["num:8"] },
                new() { Lemma = "nigon", Pos = "NUM", UR = "ˈn i ɣ o n", Gloss = "nine (9)", Spelling = "nigon", SemanticTags = ["num:9"] },
                new() { Lemma = "tien", Pos = "NUM", UR = "t iː e n", Gloss = "ten (10)", Spelling = "tīen", SemanticTags = ["num:10"] },
                new() { Lemma = "twentig", Pos = "NUM", UR = "ˈt w e n t i ɣ", Gloss = "twenty (20)", Spelling = "twēntiġ", SemanticTags = ["num:20"] },
                new() { Lemma = "hund_num", Pos = "NUM", UR = "h u n d", Gloss = "hundred (100)", Spelling = "hund", SemanticTags = ["num:100"] }
            },
            Affixes = new()
            {
                new() { Name = "Nom/Acc Plural -as", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-a s", IsPrefix = false, Enabled = true },
                new() { Name = "Genitive -es", Pos = "N", FeatureName = "Case", FeatureValue = "Gen", Affix = "-e s", IsPrefix = false, Enabled = true },
                new() { Name = "Dative -e", Pos = "N", FeatureName = "Case", FeatureValue = "Dat", Affix = "-e", IsPrefix = false, Enabled = true },
                new() { Name = "Dative Plural -um", Pos = "N", FeatureName = "Case", FeatureValue = "Dat", Affix = "-u m", IsPrefix = false, Condition = "[+plural]", Enabled = true },
                new() { Name = "3sg Pres -eþ", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-e θ", IsPrefix = false, Enabled = true },
                new() { Name = "Plural Pres -aþ", Pos = "V", FeatureName = "Agreement", FeatureValue = "Pl", Affix = "-a θ", IsPrefix = false, Enabled = true },
                new() { Name = "Past Weak -de", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-d e", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SVO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = false,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 10,
                SubBase = 5,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "and",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = "-þ a",
                Classifier = ""
            },
            OrthographyRules = new()
            {
                new() { Phone = "æɑː", Grapheme = "ēa", Enabled = true },
                new() { Phone = "æɑ", Grapheme = "ea", Enabled = true },
                new() { Phone = "eoː", Grapheme = "ēo", Enabled = true },
                new() { Phone = "eo", Grapheme = "eo", Enabled = true },
                new() { Phone = "aː", Grapheme = "ā", Enabled = true },
                new() { Phone = "eː", Grapheme = "ē", Enabled = true },
                new() { Phone = "iː", Grapheme = "ī", Enabled = true },
                new() { Phone = "oː", Grapheme = "ō", Enabled = true },
                new() { Phone = "uː", Grapheme = "ū", Enabled = true },
                new() { Phone = "æ", Grapheme = "æ", Enabled = true },
                new() { Phone = "æː", Grapheme = "ǣ", Enabled = true },
                new() { Phone = "θ", Grapheme = "þ", Enabled = true },
                new() { Phone = "ð", Grapheme = "ð", Enabled = true },
                new() { Phone = "ʃ", Grapheme = "sc", Enabled = true },
                new() { Phone = "tʃ", Grapheme = "ċ", Enabled = true },
                new() { Phone = "dʒ", Grapheme = "cg", Enabled = true },
                new() { Phone = "j", Grapheme = "ġ", NextContext = "e", Enabled = true },
                new() { Phone = "j", Grapheme = "ġ", NextContext = "i", Enabled = true },
                new() { Phone = "x", Grapheme = "h", Enabled = true },
                new() { Phone = "ɣ", Grapheme = "g", Enabled = true },
                new() { Phone = "ŋ", Grapheme = "n", Enabled = true },
                new() { Phone = "y", Grapheme = "y", Enabled = true },
                new() { Phone = "yː", Grapheme = "ȳ", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("old-english"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateAncientGreekPresetProject()
    {
        var consonants = new[]
        {
            "p", "t", "k", "b", "d", "g",
            "pʰ", "tʰ", "kʰ",
            "s", "z", "h",
            "m", "n", "l", "r"
        };
        var vowels = new[]
        {
            "a", "aː", "e", "eː", "i", "iː", "o", "oː", "u", "uː", "y", "yː",
            "ai̯", "ei̯", "oi̯", "au̯", "eu̯"
        };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Ancient Greek (Ἑλληνική - Classical Attic)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "CVC", Weight = 3 },
                new() { Pattern = "CCV", Weight = 2 },
                new() { Pattern = "CCVC", Weight = 1 },
                new() { Pattern = "V", Weight = 1 },
                new() { Pattern = "VC", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "p", "t", "k", "b", "d", "g", "pʰ", "tʰ", "kʰ", "s", "z", "h", "m", "n", "l", "r",
                    "pr", "br", "tr", "dr", "kr", "gr", "pʰr", "tʰr", "kʰr",
                    "pl", "bl", "kl", "gl", "pʰl", "kʰl",
                    "sp", "st", "sk", "spʰ", "stʰ", "skʰ", "mn", "pn", "kn"
                },
                AllowedCodas = new() { "n", "r", "s", "k", "p", "ks", "ps" },
                MaxOnsetCluster = 3,
                MaxCodaCluster = 2,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Penultimate,
            PhonologyRules = new()
            {
                new() { Name = "Regressive Voicing Assimilation", Target = "s", Replacement = "z", PrevPhone = null, NextPhone = "b", Condition = "", Enabled = true },
                new() { Name = "Dental Stop Deletion before /s/", Target = "t", Replacement = "∅", PrevPhone = null, NextPhone = "s", Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Initial S-Debuccalization (*s -> h / #__V)", Era = "Proto-Greek", Target = "s", Replacement = "h", PrevPhone = "#", NextPhone = "V", Enabled = true },
                new() { Name = "Intervocalic S-Loss (*s -> ∅ / V__V)", Era = "Proto-Greek", Target = "s", Replacement = "∅", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Grassmann Aspirate Dissimilation (*dʰ -> t)", Era = "Grassmann's Law", Target = "dʰ", Replacement = "t", NextPhone = "i", Enabled = true },
                new() { Name = "Aspirate Voicing Neutralization (*bʰ -> pʰ)", Era = "Attic Aspirates", Target = "bʰ", Replacement = "pʰ", Enabled = true },
                new() { Name = "Aspirate Voicing Neutralization (*dʰ -> tʰ)", Era = "Attic Aspirates", Target = "dʰ", Replacement = "tʰ", Enabled = true },
                new() { Name = "Aspirate Voicing Neutralization (*gʰ -> kʰ)", Era = "Attic Aspirates", Target = "gʰ", Replacement = "kʰ", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "ho", Pos = "DET", UR = "h o", Gloss = "the (masc)", Spelling = "ὁ", SemanticTags = ["det:def"], LexClass = "Masc" },
                new() { Lemma = "he", Pos = "DET", UR = "h eː", Gloss = "the (fem)", Spelling = "ἡ", SemanticTags = ["det:def"], LexClass = "Fem" },
                new() { Lemma = "to", Pos = "DET", UR = "t o", Gloss = "the (neut)", Spelling = "τό", SemanticTags = ["det:def"], LexClass = "Neut" },
                new() { Lemma = "tis", Pos = "DET", UR = "t i s", Gloss = "a / certain / someone", Spelling = "τις", SemanticTags = ["det:indef"] },
                new() { Lemma = "anthropos", Pos = "N", UR = "ˈa n tʰ r oː p o s", Gloss = "human / man", Etymology = "Proto-Greek *ánthrōpos", Spelling = "ἄνθρωπος", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "ˈa n tʰ r oː p o n", ["Number=Pl"] = "ˈa n tʰ r oː p o i" }, ProtoUR = "ˈh₁ n̥ dʰ r o p o s", SemanticTags = ["animate", "human"], LexClass = "Masc" },
                new() { Lemma = "hippos", Pos = "N", UR = "ˈh i p p o s", Gloss = "horse", Etymology = "PIE *h₁éḱwos", Spelling = "ἵππος", ProtoUR = "ˈh₁ e ḱ w o s", SemanticTags = ["animate", "animal"], LexClass = "Masc" },
                new() { Lemma = "kuon", Pos = "N", UR = "ˈk y oː n", Gloss = "dog / hound", Etymology = "PIE *ḱwṓ", Spelling = "κύων", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "ˈk y n a", ["Case=Gen"] = "k y ˈn o s" }, ProtoUR = "ˈḱ w oː n", SemanticTags = ["animate", "animal"], LexClass = "Masc" },
                new() { Lemma = "hydor", Pos = "N", UR = "ˈh y d oː r", Gloss = "water", Etymology = "PIE *wódr̥", Spelling = "ὕδωρ", ProtoUR = "ˈw o d r̥", SemanticTags = ["liquid", "mass"], LexClass = "Neut" },
                new() { Lemma = "pyr", Pos = "N", UR = "p yː r", Gloss = "fire", Etymology = "PIE *péh₂wr̥", Spelling = "πῦρ", ProtoUR = "ˈp e h₂ w r̥", SemanticTags = ["fire", "concrete"], LexClass = "Neut" },
                new() { Lemma = "pater", Pos = "N", UR = "p a ˈt eː r", Gloss = "father", Etymology = "PIE *ph₂tḗr", Spelling = "πατήρ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "p a ˈt e r a", ["Case=Gen"] = "p a ˈt r o s" }, ProtoUR = "ˈp h₂ t eː r", SemanticTags = ["animate", "human"], LexClass = "Masc" },
                new() { Lemma = "meter", Pos = "N", UR = "m eː ˈt eː r", Gloss = "mother", Etymology = "PIE *méh₂tēr", Spelling = "μήτηρ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "m eː ˈt e r a", ["Case=Gen"] = "m eː ˈt r o s" }, ProtoUR = "ˈm e h₂ t eː r", SemanticTags = ["animate", "human"], LexClass = "Fem" },
                new() { Lemma = "adelphos", Pos = "N", UR = "a d e l ˈpʰ o s", Gloss = "brother", Spelling = "ἀδελφός", ProtoUR = "a d e l ˈpʰ o n", SemanticTags = ["animate", "human"], LexClass = "Masc" },
                new() { Lemma = "thalassa", Pos = "N", UR = "tʰ a ˈl a s s a", Gloss = "sea", Spelling = "θάλασσα", SemanticTags = ["liquid", "place"], LexClass = "Fem" },
                new() { Lemma = "oikos", Pos = "N", UR = "ˈoi̯ k o s", Gloss = "house / home", Etymology = "PIE *wóyḱos", Spelling = "οἶκος", ProtoUR = "ˈw o y ḱ o s", SemanticTags = ["place", "concrete"], LexClass = "Masc" },
                new() { Lemma = "tithemi", Pos = "V", UR = "ˈt i tʰ eː m i", Gloss = "put / place / set", Etymology = "PIE *dʰi-dʰeh₁-mi (Grassmann’s Law)", Spelling = "τίθημι", ProtoUR = "ˈdʰ i dʰ eː m i" },
                new() { Lemma = "horao", Pos = "V", UR = "h o ˈr aː oː", Gloss = "see / behold", Spelling = "ὁράω", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ˈei̯ d o n" }, ProtoUR = "ˈw e y d" },
                new() { Lemma = "phileo", Pos = "V", UR = "pʰ i ˈl e oː", Gloss = "love / cherish", Spelling = "φιλέω", ProtoUR = "pʰ i ˈl e oː" },
                new() { Lemma = "esthio", Pos = "V", UR = "e s ˈtʰ iː oː", Gloss = "eat / consume", Etymology = "PIE *h₁ed-", Spelling = "ἐσθίω", ProtoUR = "ˈh₁ e d" },
                new() { Lemma = "kalos", Pos = "ADJ", UR = "k a ˈl o s", Gloss = "beautiful / noble", Spelling = "καλός" },
                new() { Lemma = "megas", Pos = "ADJ", UR = "ˈm e g a s", Gloss = "great / big", Etymology = "PIE *meǵh₂-", Spelling = "μέγας", ProtoUR = "ˈm e ǵ h₂" },
                new() { Lemma = "en", Pos = "PREP", UR = "e n", Gloss = "in / among", Spelling = "ἐν" },
                new() { Lemma = "syn", Pos = "PREP", UR = "s y n", Gloss = "with", Spelling = "σύν" },
                new() { Lemma = "kai", Pos = "CONJ", UR = "k ai̯", Gloss = "and", Spelling = "καί" },
                new() { Lemma = "ou", Pos = "NEG", UR = "uː", Gloss = "not", Spelling = "οὐ" },
                new() { Lemma = "hoti", Pos = "COMP", UR = "ˈh o t i", Gloss = "that / because", Spelling = "ὅτι" },
                new() { Lemma = "ego", Pos = "PRON", UR = "e ˈg oː", Gloss = "I (1sg)", Spelling = "ἐγώ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "e ˈm e", ["Case=Gen"] = "e ˈm uː" }, SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "sy", Pos = "PRON", UR = "s yː", Gloss = "you (2sg)", Spelling = "σύ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Case=Acc"] = "s e", ["Case=Gen"] = "s uː" }, SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "meden", Pos = "NUM", UR = "m eː ˈd e n", Gloss = "zero / nothing (0)", Spelling = "μηδέν", SemanticTags = ["num:0"] },
                new() { Lemma = "heis", Pos = "NUM", UR = "h eː s", Gloss = "one (1)", Spelling = "εἷς", SemanticTags = ["num:1"] },
                new() { Lemma = "dyo", Pos = "NUM", UR = "ˈd y oː", Gloss = "two (2)", Spelling = "δύο", SemanticTags = ["num:2"] },
                new() { Lemma = "treis", Pos = "NUM", UR = "t r eː s", Gloss = "three (3)", Spelling = "τρεῖς", SemanticTags = ["num:3"] },
                new() { Lemma = "tettares", Pos = "NUM", UR = "ˈt e t t a r e s", Gloss = "four (4)", Spelling = "τέτταρες", SemanticTags = ["num:4"] },
                new() { Lemma = "pente", Pos = "NUM", UR = "ˈp e n t e", Gloss = "five (5)", Spelling = "πέντε", SemanticTags = ["num:5"] },
                new() { Lemma = "hex", Pos = "NUM", UR = "h e k s", Gloss = "six (6)", Spelling = "ἕξ", SemanticTags = ["num:6"] },
                new() { Lemma = "hepta", Pos = "NUM", UR = "h e p ˈt a", Gloss = "seven (7)", Etymology = "PIE *septḿ̥", Spelling = "ἑπτά", ProtoUR = "ˈs e p t m̥", SemanticTags = ["num:7"] },
                new() { Lemma = "okto", Pos = "NUM", UR = "o k ˈt oː", Gloss = "eight (8)", Spelling = "ὀκτώ", SemanticTags = ["num:8"] },
                new() { Lemma = "ennea", Pos = "NUM", UR = "e n ˈn e a", Gloss = "nine (9)", Spelling = "ἐννέα", SemanticTags = ["num:9"] },
                new() { Lemma = "deka", Pos = "NUM", UR = "ˈd e k a", Gloss = "ten (10)", Etymology = "PIE *déḱm̥", Spelling = "δέκα", ProtoUR = "ˈd e ḱ m̥", SemanticTags = ["num:10"] },
                new() { Lemma = "hekaton", Pos = "NUM", UR = "h e k a ˈt o n", Gloss = "one hundred (100)", Etymology = "PIE *sm̥ḱm̥tóm", Spelling = "ἑκατόν", ProtoUR = "ˈs m̥ ḱ m̥ t o m", SemanticTags = ["num:100"] }
            },
            Affixes = new()
            {
                new() { Name = "Accusative -n", Pos = "N", FeatureName = "Case", FeatureValue = "Acc", Affix = "-n", IsPrefix = false, Enabled = true },
                new() { Name = "Genitive -ou", Pos = "N", FeatureName = "Case", FeatureValue = "Gen", Affix = "-uː", IsPrefix = false, Enabled = true },
                new() { Name = "Dative -oi", Pos = "N", FeatureName = "Case", FeatureValue = "Dat", Affix = "-oi̯", IsPrefix = false, Enabled = true },
                new() { Name = "Nom Plural -oi", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-oi̯", IsPrefix = false, Enabled = true },
                new() { Name = "3sg Pres -ei", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-ei̯", IsPrefix = false, Enabled = true },
                new() { Name = "Past Aorist e-...-se", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "e -", IsPrefix = true, Enabled = true }
            },
            WordOrder = WordOrder.SOV,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 10,
                SubBase = 5,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "kai",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = "-t o s",
                Classifier = ""
            },
            OrthographyRules = new()
            {
                new() { Phone = "ai̯", Grapheme = "αι", Enabled = true },
                new() { Phone = "ei̯", Grapheme = "ει", Enabled = true },
                new() { Phone = "oi̯", Grapheme = "οι", Enabled = true },
                new() { Phone = "au̯", Grapheme = "αυ", Enabled = true },
                new() { Phone = "eu̯", Grapheme = "ευ", Enabled = true },
                new() { Phone = "a", Grapheme = "α", Enabled = true },
                new() { Phone = "aː", Grapheme = "α", Enabled = true },
                new() { Phone = "e", Grapheme = "ε", Enabled = true },
                new() { Phone = "eː", Grapheme = "η", Enabled = true },
                new() { Phone = "i", Grapheme = "ι", Enabled = true },
                new() { Phone = "iː", Grapheme = "ι", Enabled = true },
                new() { Phone = "o", Grapheme = "ο", Enabled = true },
                new() { Phone = "oː", Grapheme = "ω", Enabled = true },
                new() { Phone = "u", Grapheme = "ου", Enabled = true },
                new() { Phone = "uː", Grapheme = "ου", Enabled = true },
                new() { Phone = "y", Grapheme = "υ", Enabled = true },
                new() { Phone = "yː", Grapheme = "υ", Enabled = true },
                new() { Phone = "pʰ", Grapheme = "φ", Enabled = true },
                new() { Phone = "tʰ", Grapheme = "θ", Enabled = true },
                new() { Phone = "kʰ", Grapheme = "χ", Enabled = true },
                new() { Phone = "p", Grapheme = "π", Enabled = true },
                new() { Phone = "t", Grapheme = "τ", Enabled = true },
                new() { Phone = "k", Grapheme = "κ", Enabled = true },
                new() { Phone = "b", Grapheme = "β", Enabled = true },
                new() { Phone = "d", Grapheme = "δ", Enabled = true },
                new() { Phone = "g", Grapheme = "γ", Enabled = true },
                new() { Phone = "s", Grapheme = "ς", NextContext = "#", Enabled = true },
                new() { Phone = "s", Grapheme = "σ", Enabled = true },
                new() { Phone = "z", Grapheme = "ζ", Enabled = true },
                new() { Phone = "h", Grapheme = "῾", Enabled = true },
                new() { Phone = "m", Grapheme = "μ", Enabled = true },
                new() { Phone = "n", Grapheme = "ν", Enabled = true },
                new() { Phone = "l", Grapheme = "λ", Enabled = true },
                new() { Phone = "r", Grapheme = "ρ", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("ancient-greek"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateProtoIndoEuropeanPresetProject()
    {
        var consonants = new[]
        {
            "p", "t", "k", "b", "d", "g",
            "bʰ", "dʰ", "gʰ",
            "kʷ", "gʷ", "gʷʰ",
            "s", "h₁", "h₂", "h₃",
            "m", "n", "l", "r",
            "w", "j"
        };
        var vowels = new[] { "e", "eː", "o", "oː", "a", "aː", "i", "iː", "u", "uː" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();
        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Proto-Indo-European (*PIE)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CVC", Weight = 4 },
                new() { Pattern = "CCVC", Weight = 3 },
                new() { Pattern = "CV", Weight = 2 },
                new() { Pattern = "V", Weight = 1 },
                new() { Pattern = "VC", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "p", "t", "k", "b", "d", "g", "bʰ", "dʰ", "gʰ", "kʷ", "gʷ", "gʷʰ", "s", "h₁", "h₂", "h₃",
                    "m", "n", "l", "r", "w", "j",
                    "pr", "tr", "kr", "br", "dr", "gr", "bʰr", "dʰr", "gʰr",
                    "pl", "kl", "bl", "gl", "bʰl", "gʰl",
                    "sp", "st", "sk", "skʷ"
                },
                AllowedCodas = new()
                {
                    "s", "m", "n", "r", "l", "t", "d", "k", "p", "bʰ", "dʰ", "gʰ", "nt", "nd"
                },
                MaxOnsetCluster = 3,
                MaxCodaCluster = 2,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Lexical,
            PhonologyRules = new()
            {
                new() { Name = "Voicing Assimilation before Voiceless Stop", Target = "b", Replacement = "p", PrevPhone = null, NextPhone = "t", Condition = "", Enabled = true },
                new() { Name = "Voicing Assimilation before Voiceless Stop", Target = "d", Replacement = "t", PrevPhone = null, NextPhone = "t", Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Grimm: Bilabial Spirantization (*p -> f)", Era = "Grimm's Law", Target = "p", Replacement = "f", Enabled = true },
                new() { Name = "Grimm: Alveolar Spirantization (*t -> θ)", Era = "Grimm's Law", Target = "t", Replacement = "θ", Enabled = true },
                new() { Name = "Grimm: Velar Spirantization (*k -> x)", Era = "Grimm's Law", Target = "k", Replacement = "x", Enabled = true },
                new() { Name = "Grimm: Devoicing (*d -> t)", Era = "Grimm's Law", Target = "d", Replacement = "t", Enabled = true },
                new() { Name = "Grimm: Deaspiration (*bʰ -> b)", Era = "Grimm's Law", Target = "bʰ", Replacement = "b", Enabled = true },
                new() { Name = "Grimm: Deaspiration (*dʰ -> d)", Era = "Grimm's Law", Target = "dʰ", Replacement = "d", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "so", Pos = "DET", UR = "s o", Gloss = "this / the (masc anim)", Spelling = "*só", SemanticTags = ["det:def"], LexClass = "Masc" },
                new() { Lemma = "seh2", Pos = "DET", UR = "s e h₂", Gloss = "this / the (fem)", Spelling = "*séh₂", SemanticTags = ["det:def"], LexClass = "Fem" },
                new() { Lemma = "tod", Pos = "DET", UR = "t o d", Gloss = "that (neut)", Spelling = "*tód", SemanticTags = ["det:def"], LexClass = "Neut" },
                new() { Lemma = "kwon", Pos = "N", UR = "ˈk w oː n", Gloss = "dog / hound", Spelling = "*ḱwṓn", ProtoUR = "ˈk w oː n", SemanticTags = ["animate", "animal"], LexClass = "Masc" },
                new() { Lemma = "wodr", Pos = "N", UR = "ˈw o d r", Gloss = "water", Spelling = "*wódr̥", ProtoUR = "ˈw o d r", SemanticTags = ["liquid", "mass"], LexClass = "Neut" },
                new() { Lemma = "ph2ter", Pos = "N", UR = "p h₂ ˈt eː r", Gloss = "father", Spelling = "*ph₂tḗr", ProtoUR = "p h₂ ˈt eː r", SemanticTags = ["animate", "human"], LexClass = "Masc" },
                new() { Lemma = "meh2ter", Pos = "N", UR = "ˈm eː h₂ t eː r", Gloss = "mother", Spelling = "*méh₂tēr", ProtoUR = "ˈm eː h₂ t eː r", SemanticTags = ["animate", "human"], LexClass = "Fem" },
                new() { Lemma = "bhreh2ter", Pos = "N", UR = "ˈbʰ r eː h₂ t eː r", Gloss = "brother", Spelling = "*bʰréh₂tēr", ProtoUR = "ˈbʰ r eː h₂ t eː r", SemanticTags = ["animate", "human"], LexClass = "Masc" },
                new() { Lemma = "domos", Pos = "N", UR = "ˈd o m o s", Gloss = "house / settlement", Spelling = "*dómos", ProtoUR = "ˈd o m o s", SemanticTags = ["place", "concrete"], LexClass = "Masc" },
                new() { Lemma = "mori", Pos = "N", UR = "ˈm o r i", Gloss = "sea / body of water", Spelling = "*móri", ProtoUR = "ˈm o r i", SemanticTags = ["liquid", "place"], LexClass = "Neut" },
                new() { Lemma = "deywos", Pos = "N", UR = "ˈd e y w o s", Gloss = "sky-god / deity", Spelling = "*déywos", ProtoUR = "ˈd e y w o s", SemanticTags = ["divine", "human"], LexClass = "Masc" },
                new() { Lemma = "weyd", Pos = "V", UR = "ˈw e y d", Gloss = "see / perceive / know", Spelling = "*wéyd-", ProtoUR = "ˈw e y d" },
                new() { Lemma = "bher", Pos = "V", UR = "ˈbʰ e r", Gloss = "bear / carry", Spelling = "*bʰér-", ProtoUR = "ˈbʰ e r" },
                new() { Lemma = "dheh1", Pos = "V", UR = "ˈdʰ e h₁", Gloss = "put / set / establish", Spelling = "*dʰéh₁-", ProtoUR = "ˈdʰ e h₁" },
                new() { Lemma = "deh3", Pos = "V", UR = "ˈd e h₃", Gloss = "give", Spelling = "*déh₃-", ProtoUR = "ˈd e h₃" },
                new() { Lemma = "meg2", Pos = "ADJ", UR = "ˈm e ǵ h₂", Gloss = "great / big", Spelling = "*méǵh₂", ProtoUR = "ˈm e ǵ h₂" },
                new() { Lemma = "gwhros", Pos = "ADJ", UR = "ˈgʷʰ r o s", Gloss = "warm / hot", Spelling = "*gʷʰrós", ProtoUR = "ˈgʷʰ r o s" },
                new() { Lemma = "en_prep", Pos = "PREP", UR = "e n", Gloss = "in", Spelling = "*en" },
                new() { Lemma = "com", Pos = "PREP", UR = "k o m", Gloss = "with / together", Spelling = "*kom" },
                new() { Lemma = "kwe", Pos = "CONJ", UR = "kʷ e", Gloss = "and (enclitic)", Spelling = "*-kʷe" },
                new() { Lemma = "ne_pie", Pos = "NEG", UR = "n e", Gloss = "not", Spelling = "*ne" },
                new() { Lemma = "egoh", Pos = "PRON", UR = "ˈe ǵ h₂", Gloss = "I (1sg)", Spelling = "*éǵh₂", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "tuh", Pos = "PRON", UR = "t uː", Gloss = "thou / you (2sg)", Spelling = "*túh₂", SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "oynos", Pos = "NUM", UR = "ˈo y n o s", Gloss = "one (1)", Spelling = "*óynos", SemanticTags = ["num:1"] },
                new() { Lemma = "dwow", Pos = "NUM", UR = "d w oː w", Gloss = "two (2)", Spelling = "*dwóh₁", SemanticTags = ["num:2"] },
                new() { Lemma = "treyes", Pos = "NUM", UR = "ˈt r e y e s", Gloss = "three (3)", Spelling = "*tréyes", SemanticTags = ["num:3"] },
                new() { Lemma = "kwetwores", Pos = "NUM", UR = "ˈkʷ e t w o r e s", Gloss = "four (4)", Spelling = "*kʷetwóres", SemanticTags = ["num:4"] },
                new() { Lemma = "penkwe", Pos = "NUM", UR = "ˈp e n kʷ e", Gloss = "five (5)", Spelling = "*pénkʷe", SemanticTags = ["num:5"] },
                new() { Lemma = "swéks", Pos = "NUM", UR = "s w e k s", Gloss = "six (6)", Spelling = "*swéḱs", SemanticTags = ["num:6"] },
                new() { Lemma = "septm", Pos = "NUM", UR = "ˈs e p t m", Gloss = "seven (7)", Spelling = "*septḿ̥", SemanticTags = ["num:7"] },
                new() { Lemma = "oktow", Pos = "NUM", UR = "o k ˈt oː w", Gloss = "eight (8)", Spelling = "*oḱtṓw", SemanticTags = ["num:8"] },
                new() { Lemma = "newn", Pos = "NUM", UR = "ˈn e w n", Gloss = "nine (9)", Spelling = "*néwn̥", SemanticTags = ["num:9"] },
                new() { Lemma = "dekm", Pos = "NUM", UR = "ˈd e k m", Gloss = "ten (10)", Spelling = "*déḱm̥", SemanticTags = ["num:10"] },
                new() { Lemma = "kmtom", Pos = "NUM", UR = "k m ˈt o m", Gloss = "hundred (100)", Spelling = "*ḱm̥tóm", SemanticTags = ["num:100"] }
            },
            Affixes = new()
            {
                new() { Name = "Nom -s", Pos = "N", FeatureName = "Case", FeatureValue = "Nom", Affix = "-s", IsPrefix = false, Enabled = true },
                new() { Name = "Acc -m", Pos = "N", FeatureName = "Case", FeatureValue = "Acc", Affix = "-m", IsPrefix = false, Enabled = true },
                new() { Name = "Gen -os", Pos = "N", FeatureName = "Case", FeatureValue = "Gen", Affix = "-o s", IsPrefix = false, Enabled = true },
                new() { Name = "3sg Pres -ti", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-t i", IsPrefix = false, Enabled = true },
                new() { Name = "3pl Pres -nti", Pos = "V", FeatureName = "Agreement", FeatureValue = "3pl", Affix = "-n t i", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SOV,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Postposition,
                ProDrop = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 10,
                SubBase = 5,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "kwe",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = "-m o s",
                Classifier = ""
            },
            OrthographyRules = new()
            {
                new() { Phone = "kʷ", Grapheme = "kʷ", Enabled = true },
                new() { Phone = "gʷ", Grapheme = "gʷ", Enabled = true },
                new() { Phone = "gʷʰ", Grapheme = "gʷʰ", Enabled = true },
                new() { Phone = "bʰ", Grapheme = "bʰ", Enabled = true },
                new() { Phone = "dʰ", Grapheme = "dʰ", Enabled = true },
                new() { Phone = "gʰ", Grapheme = "gʰ", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.None,
            WritingSystem = WritingSystemEngine.CreateForLanguage("proto-indo-european"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateKoreanPresetProject()
    {
        var consonants = new[]
        {
            "p", "pʰ", "p͈", "t", "tʰ", "t͈", "k", "kʰ", "k͈",
            "tɕ", "tɕʰ", "tɕ͈", "s", "s͈", "h",
            "m", "n", "ŋ", "ɾ", "l"
        };
        var vowels = new[] { "a", "ʌ", "o", "u", "ɯ", "i", "ɛ", "e" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C", weight: c == "l" ? 0 : 2))
            .Concat(vowels.Select(v => CreatePhoneme(v, "V")))
            .ToList();

        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Korean (한국어)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 5 },
                new() { Pattern = "CVC", Weight = 4 },
                new() { Pattern = "V", Weight = 1 },
                new() { Pattern = "VC", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "p", "pʰ", "p͈", "t", "tʰ", "t͈", "k", "kʰ", "k͈",
                    "tɕ", "tɕʰ", "tɕ͈", "s", "s͈", "h", "m", "n", "ɾ"
                },
                AllowedCodas = new() { "p", "t", "k", "m", "n", "ŋ", "l" },
                MaxOnsetCluster = 1,
                MaxCodaCluster = 1,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Initial,
            PhonologyRules = new()
            {
                new() { Name = "Liquid Coda Lateralization (ɾ -> l / __#)", Target = "ɾ", Replacement = "l", PrevPhone = null, NextPhone = "#", Condition = "", Enabled = true },
                new() { Name = "Bilabial Nasal Assimilation (p -> m / __n)", Target = "p", Replacement = "m", PrevPhone = null, NextPhone = "n", Condition = "", Enabled = true },
                new() { Name = "Velar Nasal Assimilation (k -> ŋ / __m)", Target = "k", Replacement = "ŋ", PrevPhone = null, NextPhone = "m", Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Loss of Middle Korean Arae-a (*ʌ -> a)", Era = "Early Modern Korean", Target = "ʌ", Replacement = "a", Enabled = true },
                new() { Name = "Alveolar Stop Palatalization (*t -> tɕ / __i)", Era = "Early Modern Korean", Target = "t", Replacement = "tɕ", NextPhone = "i", Enabled = true },
                new() { Name = "Aspirate Stop Palatalization (*tʰ -> tɕʰ / __i)", Era = "Early Modern Korean", Target = "tʰ", Replacement = "tɕʰ", NextPhone = "i", Enabled = true },
                new() { Name = "Sino-Korean High Vowel Rounding (*ɯ -> u / p__)", Era = "Modern Korean", Target = "ɯ", Replacement = "u", PrevPhone = "p", Enabled = true },
                new() { Name = "Front Vowel Merger (*e -> ɛ)", Era = "Contemporary Seoul", Target = "e", Replacement = "ɛ", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "i_det", Pos = "DET", UR = "i", Gloss = "this (proximal)", Spelling = "이", SemanticTags = ["det:def"] },
                new() { Lemma = "geu", Pos = "DET", UR = "k ɯ", Gloss = "that / the (medial)", Spelling = "그", SemanticTags = ["det:def"] },
                new() { Lemma = "jeo", Pos = "DET", UR = "tɕ ʌ", Gloss = "that over there", Spelling = "저", SemanticTags = ["det:def"] },
                new() { Lemma = "han", Pos = "DET", UR = "h a n", Gloss = "a / one (indef)", Spelling = "한", SemanticTags = ["det:indef"] },
                new() { Lemma = "saram", Pos = "N", UR = "s a ɾ a m", Gloss = "person / human", Etymology = "Middle Korean *sʌlʌm", Spelling = "사람", ProtoUR = "s ʌ ɾ ʌ m", SemanticTags = ["animate", "human"] },
                new() { Lemma = "ai", Pos = "N", UR = "a i", Gloss = "child", Spelling = "아이", SemanticTags = ["animate", "human"] },
                new() { Lemma = "gae", Pos = "N", UR = "k ɛ", Gloss = "dog", Etymology = "Middle Korean *kahi", Spelling = "개", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "gorae", Pos = "N", UR = "k o ɾ ɛ", Gloss = "whale", Spelling = "고래", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "mul", Pos = "N", UR = "m u l", Gloss = "water", Etymology = "Middle Korean *mɯl", Spelling = "물", ProtoUR = "m ɯ l", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "bul", Pos = "N", UR = "p u l", Gloss = "fire", Etymology = "Middle Korean *pɯl", Spelling = "불", ProtoUR = "p ɯ l", SemanticTags = ["fire", "concrete"] },
                new() { Lemma = "jip", Pos = "N", UR = "tɕ i p", Gloss = "house / home", Etymology = "Middle Korean *tsip", Spelling = "집", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "namu", Pos = "N", UR = "n a m u", Gloss = "tree / wood", Spelling = "나무", SemanticTags = ["concrete"] },
                new() { Lemma = "pam", Pos = "N", UR = "p a m", Gloss = "night", Spelling = "밤", SemanticTags = ["time"] },
                new() { Lemma = "haneul", Pos = "N", UR = "h a n ɯ l", Gloss = "sky / heaven", Spelling = "하늘", SemanticTags = ["place"] },
                new() { Lemma = "abeoji", Pos = "N", UR = "a p ʌ tɕ i", Gloss = "father", Spelling = "아버지", SemanticTags = ["animate", "human"] },
                new() { Lemma = "eomeoni", Pos = "N", UR = "ʌ m ʌ n i", Gloss = "mother", Spelling = "어머니", SemanticTags = ["animate", "human"] },
                new() { Lemma = "boda", Pos = "V", UR = "p o t a", Gloss = "see / watch", Spelling = "보다", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "p o a s͈ t a" } },
                new() { Lemma = "meokda", Pos = "V", UR = "m ʌ k t͈ a", Gloss = "eat", Spelling = "먹다", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "m ʌ k ʌ s͈ t a" } },
                new() { Lemma = "hada", Pos = "V", UR = "h a t a", Gloss = "do / make", Spelling = "하다", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "h ɛ s͈ t a" } },
                new() { Lemma = "gada", Pos = "V", UR = "k a t a", Gloss = "go", Spelling = "가다", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "k a s͈ t a" } },
                new() { Lemma = "juda", Pos = "V", UR = "tɕ u t a", Gloss = "give", Spelling = "주다", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "tɕ u ʌ s͈ t a" } },
                new() { Lemma = "saranghada", Pos = "V", UR = "s a ɾ a ŋ h a t a", Gloss = "love / cherish", Spelling = "사랑하다" },
                new() { Lemma = "keun", Pos = "ADJ", UR = "kʰ ɯ n", Gloss = "big / large", Spelling = "큰" },
                new() { Lemma = "jageun", Pos = "ADJ", UR = "tɕ a k ɯ n", Gloss = "small / little", Spelling = "작은" },
                new() { Lemma = "joheun", Pos = "ADJ", UR = "tɕ o h ɯ n", Gloss = "good / fine", Spelling = "좋은" },
                new() { Lemma = "eseo", Pos = "PREP", UR = "e s ʌ", Gloss = "at / in (locative)", Spelling = "에서" },
                new() { Lemma = "gwa", Pos = "PREP", UR = "k o a", Gloss = "with / together", Spelling = "과" },
                new() { Lemma = "geurigo", Pos = "CONJ", UR = "k ɯ ɾ i k o", Gloss = "and / furthermore", Spelling = "그리고" },
                new() { Lemma = "an", Pos = "NEG", UR = "a n", Gloss = "not (negation)", Spelling = "안" },
                new() { Lemma = "na", Pos = "PRON", UR = "n a", Gloss = "I (1sg plain)", Spelling = "나", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "neo", Pos = "PRON", UR = "n ʌ", Gloss = "you (2sg plain)", Spelling = "너", SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "uri", Pos = "PRON", UR = "u ɾ i", Gloss = "we / our (1pl)", Spelling = "우리", SemanticTags = ["pron:1pl", "animate", "human"] },
                new() { Lemma = "gong", Pos = "NUM", UR = "k o ŋ", Gloss = "zero (0)", Spelling = "공", SemanticTags = ["num:0"] },
                new() { Lemma = "hana", Pos = "NUM", UR = "h a n a", Gloss = "one (1)", Spelling = "하나", SemanticTags = ["num:1"] },
                new() { Lemma = "dul", Pos = "NUM", UR = "t u l", Gloss = "two (2)", Spelling = "둘", SemanticTags = ["num:2"] },
                new() { Lemma = "set", Pos = "NUM", UR = "s e t", Gloss = "three (3)", Spelling = "셋", SemanticTags = ["num:3"] },
                new() { Lemma = "net", Pos = "NUM", UR = "n e t", Gloss = "four (4)", Spelling = "넷", SemanticTags = ["num:4"] },
                new() { Lemma = "daseot", Pos = "NUM", UR = "t a s ʌ t", Gloss = "five (5)", Spelling = "다섯", SemanticTags = ["num:5"] },
                new() { Lemma = "ilgop", Pos = "NUM", UR = "i l k o p", Gloss = "seven (7)", Spelling = "일곱", SemanticTags = ["num:7"] },
                new() { Lemma = "ahop", Pos = "NUM", UR = "a h o p", Gloss = "nine (9)", Spelling = "아홉", SemanticTags = ["num:9"] },
                new() { Lemma = "yeol", Pos = "NUM", UR = "i ʌ l", Gloss = "ten (10)", Spelling = "열", SemanticTags = ["num:10"] },
                new() { Lemma = "seumul", Pos = "NUM", UR = "s ɯ m u l", Gloss = "twenty (20)", Spelling = "스물", SemanticTags = ["num:20"] },
                new() { Lemma = "baek", Pos = "NUM", UR = "p ɛ k", Gloss = "one hundred (100)", Spelling = "백", SemanticTags = ["num:100"] }
            },
            Affixes = new()
            {
                new() { Name = "Topic -neun", Pos = "N", FeatureName = "Case", FeatureValue = "Nom", Affix = "-n ɯ n", IsPrefix = false, Condition = "[manner=vowel]", Enabled = true },
                new() { Name = "Topic -eun", Pos = "N", FeatureName = "Case", FeatureValue = "Nom", Affix = "-ɯ n", IsPrefix = false, Condition = "[-sonorant]", Enabled = true },
                new() { Name = "Object -reul", Pos = "N", FeatureName = "Case", FeatureValue = "Acc", Affix = "-ɾ ɯ l", IsPrefix = false, Condition = "[manner=vowel]", Enabled = true },
                new() { Name = "Object -eul", Pos = "N", FeatureName = "Case", FeatureValue = "Acc", Affix = "-ɯ l", IsPrefix = false, Condition = "[-sonorant]", Enabled = true },
                new() { Name = "Plural -deul", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-t ɯ l", IsPrefix = false, Enabled = true },
                new() { Name = "Honorific -si-", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-s i", IsPrefix = false, Enabled = true },
                new() { Name = "Past -eot-", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-ʌ s͈", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.SOV,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Postposition,
                ProDrop = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 10,
                SubBase = 0,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "",
                MultiplierLinker = "",
                OrdinalPrefix = "tɕ e-",
                OrdinalSuffix = "-p͈ ʌ n",
                Classifier = "gɛ"
            },
            OrthographyRules = new()
            {
                new() { Phone = "pʰ", Grapheme = "p", Enabled = true },
                new() { Phone = "tʰ", Grapheme = "t", Enabled = true },
                new() { Phone = "kʰ", Grapheme = "k", Enabled = true },
                new() { Phone = "tɕʰ", Grapheme = "ch", Enabled = true },
                new() { Phone = "p͈", Grapheme = "pp", Enabled = true },
                new() { Phone = "t͈", Grapheme = "tt", Enabled = true },
                new() { Phone = "k͈", Grapheme = "kk", Enabled = true },
                new() { Phone = "s͈", Grapheme = "ss", Enabled = true },
                new() { Phone = "tɕ͈", Grapheme = "jj", Enabled = true },
                new() { Phone = "p", Grapheme = "b", Enabled = true },
                new() { Phone = "t", Grapheme = "d", Enabled = true },
                new() { Phone = "k", Grapheme = "g", Enabled = true },
                new() { Phone = "tɕ", Grapheme = "j", Enabled = true },
                new() { Phone = "ŋ", Grapheme = "ng", Enabled = true },
                new() { Phone = "ɾ", Grapheme = "r", Enabled = true },
                new() { Phone = "ʌ", Grapheme = "eo", Enabled = true },
                new() { Phone = "ɯ", Grapheme = "eu", Enabled = true },
                new() { Phone = "ɛ", Grapheme = "ae", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.None,
            WritingSystem = WritingSystemEngine.CreateForLanguage("korean"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateWelshPresetProject()
    {
        var consonants = new[]
        {
            "p", "t", "k", "b", "d", "g",
            "m", "n", "ŋ", "r", "r̥", "f", "v", "θ", "ð", "s", "ʃ", "x", "h", "ɬ", "l", "j", "w", "tʃ"
        };
        var vowels = new[] { "a", "aː", "e", "eː", "i", "iː", "o", "oː", "u", "uː", "ɨ", "ɨː", "ə" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C")).Concat(vowels.Select(v => CreatePhoneme(v, "V"))).ToList();

        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Welsh (Cymraeg)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CVC", Weight = 4 },
                new() { Pattern = "CV", Weight = 3 },
                new() { Pattern = "CCVC", Weight = 2 },
                new() { Pattern = "CVCC", Weight = 1 },
                new() { Pattern = "V", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "p", "t", "k", "b", "d", "g", "m", "n", "r", "r̥", "f", "v", "θ", "ð", "s", "ʃ", "x", "h", "ɬ", "l", "j", "w", "tʃ",
                    "pr", "tr", "kr", "br", "dr", "gr", "fr", "θr", "pl", "kl", "bl", "gl", "fl", "gw", "xw", "sp", "st", "sk", "sn", "sm", "sw"
                },
                AllowedCodas = new()
                {
                    "p", "t", "k", "b", "d", "g", "m", "n", "ŋ", "r", "l", "ɬ", "f", "v", "θ", "ð", "s", "x", "tʃ",
                    "nt", "nd", "mp", "rt", "rd", "lt", "ld", "st", "sk", "rn", "rm", "rθ", "xt", "vr"
                },
                MaxOnsetCluster = 2,
                MaxCodaCluster = 2,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Penultimate,
            PhonologyRules = new()
            {
                new() { Name = "Soft Mutation: Intervocalic /p/ Lenition", Target = "p", Replacement = "b", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Soft Mutation: Intervocalic /t/ Lenition", Target = "t", Replacement = "d", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Soft Mutation: Intervocalic /k/ Lenition", Target = "k", Replacement = "g", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true },
                new() { Name = "Soft Mutation: Intervocalic /b/ Spirantization", Target = "b", Replacement = "v", PrevPhone = "V", NextPhone = "V", Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Brythonic *s -> h Initial Shift", Era = "Proto-Brythonic", Target = "s", Replacement = "h", PrevPhone = "#", NextPhone = "V", Enabled = true },
                new() { Name = "Intervocalic Stop Voicing (*p -> b / V__V)", Era = "Brythonic Lenition", Target = "p", Replacement = "b", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Intervocalic Stop Voicing (*t -> d / V__V)", Era = "Brythonic Lenition", Target = "t", Replacement = "d", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Intervocalic Stop Voicing (*k -> g / V__V)", Era = "Brythonic Lenition", Target = "k", Replacement = "g", PrevPhone = "V", NextPhone = "V", Enabled = true },
                new() { Name = "Long High Back Fronting (*uː -> ɨː)", Era = "Old Welsh", Target = "uː", Replacement = "ɨː", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "y", Pos = "DET", UR = "ə", Gloss = "the (before consonant)", Spelling = "y", SemanticTags = ["det:def"] },
                new() { Lemma = "yr", Pos = "DET", UR = "ə r", Gloss = "the (before vowel/h)", Spelling = "yr", SemanticTags = ["det:def"] },
                new() { Lemma = "un_det", Pos = "DET", UR = "iː n", Gloss = "a / one", Spelling = "un", SemanticTags = ["det:indef"] },
                new() { Lemma = "dyn", Pos = "N", UR = "d iː n", Gloss = "person / man", Etymology = "Proto-Celtic *gdonyos", Spelling = "dyn", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "d ə n j o n" }, SemanticTags = ["animate", "human"] },
                new() { Lemma = "plentyn", Pos = "N", UR = "p l e n t ɨ n", Gloss = "child", Spelling = "plentyn", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "p l a n t" }, SemanticTags = ["animate", "human"] },
                new() { Lemma = "ci", Pos = "N", UR = "k iː", Gloss = "dog / hound", Etymology = "Proto-Celtic *kū", Spelling = "ci", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "k ɨː n" }, ProtoUR = "k uː", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "cath", Pos = "N", UR = "k a θ", Gloss = "cat", Spelling = "cath", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "dwr", Pos = "N", UR = "d uː r", Gloss = "water", Etymology = "Proto-Celtic *dubrom", Spelling = "dŵr", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "tan", Pos = "N", UR = "t aː n", Gloss = "fire", Spelling = "tân", SemanticTags = ["fire", "concrete"] },
                new() { Lemma = "ty", Pos = "N", UR = "t ɨː", Gloss = "house / home", Etymology = "Proto-Celtic *tegos", Spelling = "tŷ", ProtoUR = "t e g o s", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "llyfr", Pos = "N", UR = "ɬ ə v r", Gloss = "book", Spelling = "llyfr", SemanticTags = ["concrete"] },
                new() { Lemma = "nos", Pos = "N", UR = "n oː s", Gloss = "night", Etymology = "Proto-Celtic *noxs", Spelling = "nos", SemanticTags = ["time"] },
                new() { Lemma = "haul", Pos = "N", UR = "h a u l", Gloss = "sun", Spelling = "haul", SemanticTags = ["time"] },
                new() { Lemma = "tad", Pos = "N", UR = "t aː d", Gloss = "father", Spelling = "tad", SemanticTags = ["animate", "human"] },
                new() { Lemma = "mam", Pos = "N", UR = "m a m", Gloss = "mother", Spelling = "mam", SemanticTags = ["animate", "human"] },
                new() { Lemma = "gweld", Pos = "V", UR = "g w e l d", Gloss = "see / behold", Spelling = "gweld", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "g w e l o ð" } },
                new() { Lemma = "caru", Pos = "V", UR = "k a r ɨ", Gloss = "love / cherish", Spelling = "caru", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "k a r o ð" } },
                new() { Lemma = "rhedeg", Pos = "V", UR = "r̥ e d e g", Gloss = "run / race", Spelling = "rhedeg" },
                new() { Lemma = "bwyta", Pos = "V", UR = "b u i t a", Gloss = "eat", Spelling = "bwyta" },
                new() { Lemma = "rhoi", Pos = "V", UR = "r̥ o i", Gloss = "give / put", Spelling = "rhoi", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "r̥ o ð o ð" } },
                new() { Lemma = "bach", Pos = "ADJ", UR = "b aː x", Gloss = "small / little", Spelling = "bach" },
                new() { Lemma = "mawr", Pos = "ADJ", UR = "m a u r", Gloss = "big / great", Spelling = "mawr" },
                new() { Lemma = "da", Pos = "ADJ", UR = "d aː", Gloss = "good", Spelling = "da" },
                new() { Lemma = "hen", Pos = "ADJ", UR = "h eː n", Gloss = "old / ancient", Spelling = "hen" },
                new() { Lemma = "yn", Pos = "PREP", UR = "ə n", Gloss = "in / at", Spelling = "yn" },
                new() { Lemma = "gyda", Pos = "PREP", UR = "g ə d a", Gloss = "with", Spelling = "gyda" },
                new() { Lemma = "a_conj", Pos = "CONJ", UR = "a", Gloss = "and", Spelling = "a" },
                new() { Lemma = "nid", Pos = "NEG", UR = "n iː d", Gloss = "not", Spelling = "nid" },
                new() { Lemma = "mi", Pos = "PRON", UR = "m iː", Gloss = "I (1sg)", Spelling = "mi", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "ti", Pos = "PRON", UR = "t iː", Gloss = "you (2sg)", Spelling = "ti", SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "ef", Pos = "PRON", UR = "eː v", Gloss = "he (3sg)", Spelling = "ef", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "dim", Pos = "NUM", UR = "d i m", Gloss = "zero / nothing (0)", Spelling = "dim", SemanticTags = ["num:0"] },
                new() { Lemma = "un", Pos = "NUM", UR = "iː n", Gloss = "one (1)", Spelling = "un", SemanticTags = ["num:1"] },
                new() { Lemma = "dau", Pos = "NUM", UR = "d a u", Gloss = "two (2)", Spelling = "dau", SemanticTags = ["num:2"] },
                new() { Lemma = "tri", Pos = "NUM", UR = "t r iː", Gloss = "three (3)", Spelling = "tri", SemanticTags = ["num:3"] },
                new() { Lemma = "pedwar", Pos = "NUM", UR = "p e d w a r", Gloss = "four (4)", Spelling = "pedwar", SemanticTags = ["num:4"] },
                new() { Lemma = "pump", Pos = "NUM", UR = "p i m p", Gloss = "five (5)", Spelling = "pump", SemanticTags = ["num:5"] },
                new() { Lemma = "chwech", Pos = "NUM", UR = "x w eː x", Gloss = "six (6)", Spelling = "chwech", SemanticTags = ["num:6"] },
                new() { Lemma = "saith", Pos = "NUM", UR = "s a i θ", Gloss = "seven (7)", Spelling = "saith", SemanticTags = ["num:7"] },
                new() { Lemma = "wyth", Pos = "NUM", UR = "u i θ", Gloss = "eight (8)", Spelling = "wyth", SemanticTags = ["num:8"] },
                new() { Lemma = "naw", Pos = "NUM", UR = "n a u", Gloss = "nine (9)", Spelling = "naw", SemanticTags = ["num:9"] },
                new() { Lemma = "deg", Pos = "NUM", UR = "d eː g", Gloss = "ten (10)", Spelling = "deg", SemanticTags = ["num:10"] },
                new() { Lemma = "pymtheg", Pos = "NUM", UR = "p ə m θ e g", Gloss = "fifteen (15)", Spelling = "pymtheg", SemanticTags = ["num:15"] },
                new() { Lemma = "ugain", Pos = "NUM", UR = "ɨ g a n", Gloss = "twenty (20, vigesimal base)", Spelling = "ugain", SemanticTags = ["num:20"] },
                new() { Lemma = "cant", Pos = "NUM", UR = "k a n t", Gloss = "one hundred (100)", Spelling = "cant", SemanticTags = ["num:100"] }
            },
            Affixes = new()
            {
                new() { Name = "Plural -au", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-a u", IsPrefix = false, Enabled = true },
                new() { Name = "Plural -ion", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-j o n", IsPrefix = false, Condition = "[+sonorant]", Enabled = true },
                new() { Name = "3sg Pres -a", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "-a", IsPrefix = false, Enabled = true },
                new() { Name = "Past Preterite -odd", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "-o ð", IsPrefix = false, Enabled = true }
            },
            WordOrder = WordOrder.VSO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.AfterNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 20,
                SubBase = 10,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "ar",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = "-v e d",
                Classifier = ""
            },
            OrthographyRules = new()
            {
                new() { Phone = "k", Grapheme = "c", Enabled = true },
                new() { Phone = "v", Grapheme = "f", Enabled = true },
                new() { Phone = "f", Grapheme = "ff", Enabled = true },
                new() { Phone = "θ", Grapheme = "th", Enabled = true },
                new() { Phone = "ð", Grapheme = "dd", Enabled = true },
                new() { Phone = "x", Grapheme = "ch", Enabled = true },
                new() { Phone = "ɬ", Grapheme = "ll", Enabled = true },
                new() { Phone = "r̥", Grapheme = "rh", Enabled = true },
                new() { Phone = "ŋ", Grapheme = "ng", Enabled = true },
                new() { Phone = "ʃ", Grapheme = "si", Enabled = true },
                new() { Phone = "tʃ", Grapheme = "ts", Enabled = true },
                new() { Phone = "j", Grapheme = "i", Enabled = true },
                new() { Phone = "ɨ", Grapheme = "u", Enabled = true },
                new() { Phone = "ɨː", Grapheme = "û", Enabled = true },
                new() { Phone = "ə", Grapheme = "y", Enabled = true },
                new() { Phone = "aː", Grapheme = "â", Enabled = true },
                new() { Phone = "eː", Grapheme = "ê", Enabled = true },
                new() { Phone = "iː", Grapheme = "î", Enabled = true },
                new() { Phone = "oː", Grapheme = "ô", Enabled = true },
                new() { Phone = "uː", Grapheme = "ŵ", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.SentenceInitial,
            WritingSystem = WritingSystemEngine.CreateForLanguage("welsh"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateAramaicPresetProject()
    {
        var consonants = new[]
        {
            "ʔ", "b", "g", "d", "h", "w", "z", "ħ", "tˤ", "j", "k", "l", "m", "n", "s", "ʕ", "p", "sˤ", "q", "r", "ʃ", "t",
            "v", "ɣ", "ð", "x", "f", "θ"
        };
        var vowels = new[] { "a", "aː", "e", "eː", "i", "iː", "o", "oː", "u", "uː" };
        var spirants = new HashSet<string>(StringComparer.Ordinal) { "v", "ɣ", "ð", "x", "f", "θ" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C", weight: spirants.Contains(c) ? 0 : 2))
            .Concat(vowels.Select(v => CreatePhoneme(v, "V")))
            .ToList();

        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Imperial & Syriac Aramaic (ܐܪܡܝܐ)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 4 },
                new() { Pattern = "CVC", Weight = 4 },
                new() { Pattern = "CCV", Weight = 1 },
                new() { Pattern = "CCVC", Weight = 1 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "ʔ", "b", "g", "d", "h", "w", "z", "ħ", "tˤ", "j", "k", "l", "m", "n", "s", "ʕ", "p", "sˤ", "q", "r", "ʃ", "t",
                    "tl", "br", "ʃm", "kt", "ml", "tr", "zʕ", "ħd", "tm"
                },
                AllowedCodas = new()
                {
                    "ʔ", "b", "g", "d", "h", "w", "z", "ħ", "tˤ", "j", "k", "l", "m", "n", "s", "ʕ", "p", "sˤ", "q", "r", "ʃ", "t",
                    "v", "ɣ", "ð", "x", "f", "θ"
                },
                MaxOnsetCluster = 2,
                MaxCodaCluster = 1,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Final,
            PhonologyRules = new()
            {
                new() { Name = "Begadkefat: Post-Vocalic /b/ -> [v]", Target = "b", Replacement = "v", PrevPhone = "V", NextPhone = null, Condition = "", Enabled = true },
                new() { Name = "Begadkefat: Post-Vocalic /k/ -> [x]", Target = "k", Replacement = "x", PrevPhone = "V", NextPhone = null, Condition = "", Enabled = true },
                new() { Name = "Begadkefat: Post-Vocalic /p/ -> [f]", Target = "p", Replacement = "f", PrevPhone = "V", NextPhone = null, Condition = "", Enabled = true },
                new() { Name = "Begadkefat: Post-Vocalic /t/ -> [θ]", Target = "t", Replacement = "θ", PrevPhone = "V", NextPhone = null, Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Proto-Aramaic Interdental Merger (*θ -> t)", Era = "Old Aramaic", Target = "θ", Replacement = "t", Enabled = true },
                new() { Name = "Proto-Aramaic Interdental Merger (*ð -> d)", Era = "Old Aramaic", Target = "ð", Replacement = "d", Enabled = true },
                new() { Name = "Western Syriac Zqapa Vowel Shift (*aː -> oː)", Era = "Western Syriac", Target = "aː", Replacement = "oː", Enabled = true },
                new() { Name = "Begadkefat Post-Vocalic Spirantization (*p -> f)", Era = "Middle Aramaic", Target = "p", Replacement = "f", PrevPhone = "V", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "ha", Pos = "DET", UR = "h aː", Gloss = "that / demonstrative", Spelling = "ܗܐ", SemanticTags = ["det:def"] },
                new() { Lemma = "had", Pos = "DET", UR = "ħ a d", Gloss = "a / one (indef)", Spelling = "ܚܕ", SemanticTags = ["det:indef"] },
                new() { Lemma = "malka", Pos = "N", UR = "m a l k aː", Gloss = "king / sovereign", Etymology = "Proto-Semitic *malk-", Spelling = "ܡܠܟܐ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "m a l k eː" }, SemanticTags = ["animate", "human"] },
                new() { Lemma = "gavra", Pos = "N", UR = "g a v r aː", Gloss = "man / person", Spelling = "ܓܒܪܐ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Number=Pl"] = "g a v r iː n" }, SemanticTags = ["animate", "human"] },
                new() { Lemma = "kalba", Pos = "N", UR = "k a l b aː", Gloss = "dog / hound", Etymology = "Proto-Semitic *kalb-", Spelling = "ܟܠܒܐ", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "maya", Pos = "N", UR = "m a j aː", Gloss = "water", Etymology = "Proto-Semitic *may-", Spelling = "ܡܝܐ", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "nura", Pos = "N", UR = "n uː r aː", Gloss = "fire", Spelling = "ܢܘܪܐ", SemanticTags = ["fire", "concrete"] },
                new() { Lemma = "bayta", Pos = "N", UR = "b a j t aː", Gloss = "house / home", Etymology = "Proto-Semitic *bayt-", Spelling = "ܒܝܬܐ", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "sefra", Pos = "N", UR = "s e f r aː", Gloss = "book / scroll", Spelling = "ܣܦܪܐ", SemanticTags = ["concrete"] },
                new() { Lemma = "lelya", Pos = "N", UR = "l e l j aː", Gloss = "night", Spelling = "ܠܠܝܐ", SemanticTags = ["time"] },
                new() { Lemma = "yamma", Pos = "N", UR = "j a m m aː", Gloss = "sea", Spelling = "ܝܡܐ", SemanticTags = ["liquid", "place"] },
                new() { Lemma = "ava", Pos = "N", UR = "ʔ a v aː", Gloss = "father", Spelling = "ܐܒܐ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "emma", Pos = "N", UR = "ʔ e m m aː", Gloss = "mother", Spelling = "ܐܡܐ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "khaza", Pos = "V", UR = "ħ a z aː", Gloss = "see / behold", Spelling = "ܚܙܐ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Past"] = "ħ a z aː" } },
                new() { Lemma = "katav", Pos = "V", UR = "k a θ a v", Gloss = "write / inscribe", Spelling = "ܟܬܒ", Irregulars = new(StringComparer.OrdinalIgnoreCase) { ["Tense=Pres"] = "k aː θ e v" } },
                new() { Lemma = "rakhem", Pos = "V", UR = "r a ħ e m", Gloss = "love / have mercy", Spelling = "ܪܚܡ" },
                new() { Lemma = "akhal", Pos = "V", UR = "ʔ a x a l", Gloss = "eat / consume", Spelling = "ܐܟܠ" },
                new() { Lemma = "yehav", Pos = "V", UR = "j e h a v", Gloss = "give / grant", Spelling = "ܝܗܒ" },
                new() { Lemma = "rab", Pos = "ADJ", UR = "r a b", Gloss = "great / large", Spelling = "ܪܒ" },
                new() { Lemma = "zeer", Pos = "ADJ", UR = "z ʕ eː r", Gloss = "small / little", Spelling = "ܙܥܝܪ" },
                new() { Lemma = "tav", Pos = "ADJ", UR = "tˤ aː v", Gloss = "good / noble", Spelling = "ܛܒ" },
                new() { Lemma = "be", Pos = "PREP", UR = "b e", Gloss = "in / within", Spelling = "ܒ" },
                new() { Lemma = "am", Pos = "PREP", UR = "ʕ a m", Gloss = "with", Spelling = "ܥܡ" },
                new() { Lemma = "we", Pos = "CONJ", UR = "w e", Gloss = "and", Spelling = "ܘ" },
                new() { Lemma = "la", Pos = "NEG", UR = "l aː", Gloss = "not", Spelling = "ܠܐ" },
                new() { Lemma = "de", Pos = "COMP", UR = "d e", Gloss = "that / which", Spelling = "ܕ" },
                new() { Lemma = "ena", Pos = "PRON", UR = "ʔ e n aː", Gloss = "I (1sg)", Spelling = "ܐܢܐ", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "att", Pos = "PRON", UR = "ʔ a t", Gloss = "you (2sg)", Spelling = "ܐܢܬ", SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "hu", Pos = "PRON", UR = "h uː", Gloss = "he (3sg)", Spelling = "ܗܘ", SemanticTags = ["pron:3sg", "animate", "human"] },
                new() { Lemma = "khda", Pos = "NUM", UR = "ħ d aː", Gloss = "one (1)", Spelling = "ܚܕܐ", SemanticTags = ["num:1"] },
                new() { Lemma = "tren", Pos = "NUM", UR = "t r eː n", Gloss = "two (2)", Spelling = "ܬܪܝܢ", SemanticTags = ["num:2"] },
                new() { Lemma = "tlata", Pos = "NUM", UR = "t l aː θ aː", Gloss = "three (3)", Spelling = "ܬܠܬܐ", SemanticTags = ["num:3"] },
                new() { Lemma = "arba", Pos = "NUM", UR = "ʔ a r b a ʕ", Gloss = "four (4)", Spelling = "ܐܪܒܥ", SemanticTags = ["num:4"] },
                new() { Lemma = "khamsha", Pos = "NUM", UR = "ħ a m ʃ aː", Gloss = "five (5)", Spelling = "ܚܡܫܐ", SemanticTags = ["num:5"] },
                new() { Lemma = "shta", Pos = "NUM", UR = "ʃ e t aː", Gloss = "six (6)", Spelling = "ܫܬܐ", SemanticTags = ["num:6"] },
                new() { Lemma = "shava", Pos = "NUM", UR = "ʃ a v ʕ aː", Gloss = "seven (7)", Spelling = "ܫܒܥܐ", SemanticTags = ["num:7"] },
                new() { Lemma = "tmanya", Pos = "NUM", UR = "t m aː n j aː", Gloss = "eight (8)", Spelling = "ܬܡܢܝܐ", SemanticTags = ["num:8"] },
                new() { Lemma = "tsha", Pos = "NUM", UR = "t e ʃ ʕ aː", Gloss = "nine (9)", Spelling = "ܬܫܥܐ", SemanticTags = ["num:9"] },
                new() { Lemma = "esra", Pos = "NUM", UR = "ʕ e s r aː", Gloss = "ten (10)", Spelling = "ܥܣܪܐ", SemanticTags = ["num:10"] },
                new() { Lemma = "mea", Pos = "NUM", UR = "m e ʔ aː", Gloss = "one hundred (100)", Spelling = "ܡܐܐ", SemanticTags = ["num:100"] }
            },
            Affixes = new()
            {
                new() { Name = "Emphatic State -ā", Pos = "N", FeatureName = "Case", FeatureValue = "Nom", Affix = "-aː", IsPrefix = false, Enabled = true },
                new() { Name = "Masc Plural -īn", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "-iː n", IsPrefix = false, Enabled = true },
                new() { Name = "Active Participle (CaCeC)", Pos = "V", FeatureName = "Tense", FeatureValue = "Pres", Affix = "C1 aː C2 e C3", IsPrefix = false, AffixType = AffixType.Template, Enabled = true },
                new() { Name = "Perfective Root (C1aC2aC3)", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "C1 a C2 a C3", IsPrefix = false, AffixType = AffixType.Template, Enabled = true },
                new() { Name = "3sg Imperfective ne-", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "n e-", IsPrefix = true, Enabled = true }
            },
            WordOrder = WordOrder.VSO,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.AfterNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Preposition,
                ProDrop = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 10,
                SubBase = 0,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "u",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = "-aː j aː",
                Classifier = ""
            },
            OrthographyRules = new()
            {
                new() { Phone = "ʔ", Grapheme = "'", Enabled = true },
                new() { Phone = "ħ", Grapheme = "hh", Enabled = true },
                new() { Phone = "tˤ", Grapheme = "tt", Enabled = true },
                new() { Phone = "j", Grapheme = "y", Enabled = true },
                new() { Phone = "ʕ", Grapheme = "aa", Enabled = true },
                new() { Phone = "sˤ", Grapheme = "ss", Enabled = true },
                new() { Phone = "ʃ", Grapheme = "sh", Enabled = true },
                new() { Phone = "ɣ", Grapheme = "gh", Enabled = true },
                new() { Phone = "ð", Grapheme = "dh", Enabled = true },
                new() { Phone = "x", Grapheme = "kh", Enabled = true },
                new() { Phone = "θ", Grapheme = "th", Enabled = true },
                new() { Phone = "aː", Grapheme = "ā", Enabled = true },
                new() { Phone = "eː", Grapheme = "ē", Enabled = true },
                new() { Phone = "iː", Grapheme = "ī", Enabled = true },
                new() { Phone = "oː", Grapheme = "ō", Enabled = true },
                new() { Phone = "uː", Grapheme = "ū", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.None,
            WritingSystem = WritingSystemEngine.CreateForLanguage("aramaic"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    public static LanguageProject CreateCherokeePresetProject()
    {
        var consonants = new[]
        {
            "t", "d", "k", "g", "kʷ", "ʔ", "ts", "tɬ", "s", "h", "m", "n", "l", "j", "w"
        };
        var vowels = new[] { "a", "aː", "e", "eː", "i", "iː", "o", "oː", "u", "uː", "ʌ̃", "ʌ̃ː" };
        var phonemes = consonants.Select(c => CreatePhoneme(c, "C", weight: c == "m" ? 1 : 2))
            .Concat(vowels.Select(v => CreatePhoneme(v, "V")))
            .ToList();

        return new LanguageProject
        {
            SchemaVersion = 2,
            Name = "Cherokee (ᏣᎳᎩ / Tsalagi)",
            Phonemes = phonemes,
            Consonants = consonants.ToList(),
            Vowels = vowels.ToList(),
            SyllableTemplates = new()
            {
                new() { Pattern = "CV", Weight = 5 },
                new() { Pattern = "V", Weight = 2 },
                new() { Pattern = "CVC", Weight = 2 }
            },
            Phonotactics = new PhonotacticsConfig
            {
                AllowedOnsets = new()
                {
                    "t", "d", "k", "g", "kʷ", "ʔ", "ts", "tɬ", "s", "h", "m", "n", "l", "j", "w",
                    "st", "sk", "hn", "tl"
                },
                AllowedCodas = new() { "ʔ", "s", "h", "n", "l" },
                MaxOnsetCluster = 2,
                MaxCodaCluster = 1,
                ForbiddenPatterns = new()
            },
            GeneratorOptions = new GeneratorOptions { HyphenateSyllables = false, AllowDuplicates = true },
            StressPattern = StressPattern.Penultimate,
            PhonologyRules = new()
            {
                new() { Name = "Aspiration before /h/ (d -> t / __h)", Target = "d", Replacement = "t", PrevPhone = null, NextPhone = "h", Condition = "", Enabled = true },
                new() { Name = "Aspiration before /h/ (g -> k / __h)", Target = "g", Replacement = "k", PrevPhone = null, NextPhone = "h", Condition = "", Enabled = true }
            },
            DiachronicRules = new()
            {
                new() { Name = "Overhill Cherokee Lateral Shift (*r -> l)", Era = "Proto-Cherokee", Target = "r", Replacement = "l", Enabled = true },
                new() { Name = "Labiovelar Labial Shift (*p -> kʷ)", Era = "Proto-Iroquoian", Target = "p", Replacement = "kʷ", Enabled = true },
                new() { Name = "Nasal Vowel Genesis (*a -> ʌ̃ / __n)", Era = "Early Cherokee", Target = "a", Replacement = "ʌ̃", NextPhone = "n", Enabled = true },
                new() { Name = "Final Glottal Reduction (*k -> ʔ / __#)", Era = "Modern Cherokee", Target = "k", Replacement = "ʔ", NextPhone = "#", Enabled = true }
            },
            Lexemes = new()
            {
                new() { Lemma = "hia", Pos = "DET", UR = "h i a", Gloss = "this (proximal)", Spelling = "ᎯᎠ", SemanticTags = ["det:def"] },
                new() { Lemma = "na", Pos = "DET", UR = "n a", Gloss = "that / the (distal)", Spelling = "Ꮎ", SemanticTags = ["det:def"] },
                new() { Lemma = "yvwi", Pos = "N", UR = "j ʌ̃ w i", Gloss = "person / human", Spelling = "ᏴᏫ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "atsutsa", Pos = "N", UR = "a t s u t s a", Gloss = "boy / child", Spelling = "ᎠᏧᏣ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "gili", Pos = "N", UR = "g i l i", Gloss = "dog", Spelling = "ᎩᎵ", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "wesa", Pos = "N", UR = "w e s a", Gloss = "cat", Spelling = "ᏪᏌ", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "yona", Pos = "N", UR = "j o n a", Gloss = "bear", Spelling = "ᏲᎾ", SemanticTags = ["animate", "animal"] },
                new() { Lemma = "ama", Pos = "N", UR = "a m a", Gloss = "water", Spelling = "ᎠᎹ", SemanticTags = ["liquid", "mass"] },
                new() { Lemma = "atsila", Pos = "N", UR = "a t s i l a", Gloss = "fire", Spelling = "ᎠᏥᎳ", SemanticTags = ["fire", "concrete"] },
                new() { Lemma = "galvsgi", Pos = "N", UR = "g a l ʌ̃ s g i", Gloss = "house / shelter", Spelling = "ᎦᎸᏍᎩ", SemanticTags = ["place", "concrete"] },
                new() { Lemma = "goweli", Pos = "N", UR = "g o w e l i", Gloss = "book / letter", Spelling = "ᎪᏪᎵ", SemanticTags = ["concrete"] },
                new() { Lemma = "nvda", Pos = "N", UR = "n ʌ̃ d a", Gloss = "sun / moon", Spelling = "ᏅᏓ", SemanticTags = ["time"] },
                new() { Lemma = "etoda", Pos = "N", UR = "e t o d a", Gloss = "father", Spelling = "ᎡᏙᏓ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "etsi", Pos = "N", UR = "e t s i", Gloss = "mother", Spelling = "ᎡᏥ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "agowhtiha", Pos = "V", UR = "a g o w a t i h a", Gloss = "see / look at", Spelling = "ᎠᎪᏩᏘᎭ" },
                new() { Lemma = "ageyuha", Pos = "V", UR = "a g e j u h a", Gloss = "love / care for", Spelling = "ᎠᎨᏳᎭ" },
                new() { Lemma = "agiyostiha", Pos = "V", UR = "a g i j o s t i h a", Gloss = "eat / consume", Spelling = "ᎠᎩᏲᏍᏘᎭ" },
                new() { Lemma = "adati", Pos = "V", UR = "a d a t i", Gloss = "give", Spelling = "ᎠᏓᏘ" },
                new() { Lemma = "atali", Pos = "V", UR = "a t a l i", Gloss = "run / climb", Spelling = "ᎠᏔᎵ" },
                new() { Lemma = "uwohli", Pos = "ADJ", UR = "u w o h l i", Gloss = "good / fine", Spelling = "ᎤᏬᎵ" },
                new() { Lemma = "equa", Pos = "ADJ", UR = "e kʷ aː", Gloss = "large / great", Spelling = "ᎡᏆ" },
                new() { Lemma = "usti", Pos = "ADJ", UR = "u s t i", Gloss = "small / little", Spelling = "ᎤᏍᏗ" },
                new() { Lemma = "tsalagi", Pos = "N", UR = "t s a l a g i", Gloss = "Cherokee", Spelling = "ᏣᎳᎩ", SemanticTags = ["animate", "human"] },
                new() { Lemma = "gatlvhdi", Pos = "PREP", UR = "g a tɬ ʌ̃ h d i", Gloss = "near / at", Spelling = "ᎦᏝᎲᏗ" },
                new() { Lemma = "ale", Pos = "CONJ", UR = "a l e", Gloss = "and", Spelling = "ᎠᎴ" },
                new() { Lemma = "tla", Pos = "NEG", UR = "tɬ aː", Gloss = "not / no", Spelling = "Ꮭ" },
                new() { Lemma = "ayv", Pos = "PRON", UR = "a j ʌ̃", Gloss = "I (1sg)", Spelling = "ᎠᏴ", SemanticTags = ["pron:1sg", "animate", "human"] },
                new() { Lemma = "nihi", Pos = "PRON", UR = "n i h i", Gloss = "you (2sg)", Spelling = "ᏂᎯ", SemanticTags = ["pron:2sg", "animate", "human"] },
                new() { Lemma = "tla_zero", Pos = "NUM", UR = "tɬ aː", Gloss = "zero / none (0)", Spelling = "Ꮭ", SemanticTags = ["num:0"] },
                new() { Lemma = "saquu", Pos = "NUM", UR = "s a kʷ u", Gloss = "one (1)", Spelling = "ᏌᏊ", SemanticTags = ["num:1"] },
                new() { Lemma = "tali", Pos = "NUM", UR = "t aː l i", Gloss = "two (2)", Spelling = "ᏔᎵ", SemanticTags = ["num:2"] },
                new() { Lemma = "tsoi", Pos = "NUM", UR = "t s o i", Gloss = "three (3)", Spelling = "ᏦᎢ", SemanticTags = ["num:3"] },
                new() { Lemma = "nvhgi", Pos = "NUM", UR = "n ʌ̃ h g i", Gloss = "four (4)", Spelling = "ᏅᎩ", SemanticTags = ["num:4"] },
                new() { Lemma = "hisgi", Pos = "NUM", UR = "h i s g i", Gloss = "five (5)", Spelling = "ᎯᏍᎩ", SemanticTags = ["num:5"] },
                new() { Lemma = "sudali", Pos = "NUM", UR = "s u d a l i", Gloss = "six (6)", Spelling = "ᏑᏓᎵ", SemanticTags = ["num:6"] },
                new() { Lemma = "galiquogi", Pos = "NUM", UR = "g a l i kʷ o g i", Gloss = "seven (7)", Spelling = "ᎦᎵᏉᎩ", SemanticTags = ["num:7"] },
                new() { Lemma = "tsunela", Pos = "NUM", UR = "t s u n e l a", Gloss = "eight (8)", Spelling = "ᏧᏁᎳ", SemanticTags = ["num:8"] },
                new() { Lemma = "sohnela", Pos = "NUM", UR = "s o h n e l a", Gloss = "nine (9)", Spelling = "ᏐᏁᎳ", SemanticTags = ["num:9"] },
                new() { Lemma = "skohi", Pos = "NUM", UR = "s k o h i", Gloss = "ten (10)", Spelling = "ᏍᎪᎯ", SemanticTags = ["num:10"] }
            },
            Affixes = new()
            {
                new() { Name = "1sg Actor tsi-", Pos = "V", FeatureName = "Agreement", FeatureValue = "1sg", Affix = "t s i-", IsPrefix = true, Enabled = true },
                new() { Name = "2sg Actor hi-", Pos = "V", FeatureName = "Agreement", FeatureValue = "2sg", Affix = "h i-", IsPrefix = true, Enabled = true },
                new() { Name = "3sg Actor a-", Pos = "V", FeatureName = "Agreement", FeatureValue = "3sg", Affix = "a-", IsPrefix = true, Enabled = true },
                new() { Name = "3pl Animate ani-", Pos = "V", FeatureName = "Agreement", FeatureValue = "3pl", Affix = "a n i-", IsPrefix = true, Enabled = true },
                new() { Name = "Past / Remote u-", Pos = "V", FeatureName = "Tense", FeatureValue = "Past", Affix = "u-", IsPrefix = true, Enabled = true },
                new() { Name = "Animate Plural di-", Pos = "N", FeatureName = "Number", FeatureValue = "Pl", Affix = "d i-", IsPrefix = true, Enabled = true }
            },
            WordOrder = WordOrder.SOV,
            ClauseTemplate = ClauseTemplate.Transitive,
            SyntaxConfig = new SyntaxConfig
            {
                Alignment = AlignmentSystem.NomAcc,
                AdjectiveOrder = ModifierOrder.BeforeNoun,
                DeterminerOrder = ModifierOrder.BeforeNoun,
                AdpositionType = AdpositionOrder.Postposition,
                ProDrop = true,
                PolypersonalAgreement = true,
                AllowNounIncorporation = true,
                AllowPassive = true,
                AllowEmbeddedClauses = true,
                AllowRelativeClauses = true,
                MaxClauseDepth = 1
            },
            NumeralConfig = new NumeralConfig
            {
                Base = 10,
                SubBase = 0,
                Order = NumeralOrder.BigToSmall,
                AdditiveLinker = "",
                MultiplierLinker = "",
                OrdinalPrefix = "",
                OrdinalSuffix = "-i",
                Classifier = ""
            },
            OrthographyRules = new()
            {
                new() { Phone = "kʷ", Grapheme = "qu", Enabled = true },
                new() { Phone = "ʔ", Grapheme = "'", Enabled = true },
                new() { Phone = "tɬ", Grapheme = "tl", Enabled = true },
                new() { Phone = "j", Grapheme = "y", Enabled = true },
                new() { Phone = "ʌ̃", Grapheme = "v", Enabled = true },
                new() { Phone = "ʌ̃ː", Grapheme = "v", Enabled = true },
                new() { Phone = "aː", Grapheme = "a", Enabled = true },
                new() { Phone = "eː", Grapheme = "e", Enabled = true },
                new() { Phone = "iː", Grapheme = "i", Enabled = true },
                new() { Phone = "oː", Grapheme = "o", Enabled = true },
                new() { Phone = "uː", Grapheme = "u", Enabled = true }
            },
            OrthographyExceptions = new(),
            Capitalization = CapitalizationMode.None,
            WritingSystem = WritingSystemEngine.CreateForLanguage("cherokee"),
            Pipeline = new PipelineSelection
            {
                SyntaxGeneratorId = "phrase-structure-syntax",
                MorphologyRealizerId = "standard-morphology",
                OrthographyRendererId = "standard-orthography",
                EnabledPhonoPluginRules = new()
            }
        };
    }

    

    public static void SyncLegacyLists(LanguageProject project)
    {
        if (project.Phonemes.Count == 0 && (project.Consonants.Count > 0 || project.Vowels.Count > 0))
        {
            project.Phonemes = project.Consonants.Select(c => CreatePhoneme(c, "C"))
                .Concat(project.Vowels.Select(v => CreatePhoneme(v, "V")))
                .ToList();
        }
        else if (project.Phonemes.Count > 0)
        {
            project.Consonants = project.Phonemes.Where(p => p.Type == "C").Select(p => p.Symbol).ToList();
            project.Vowels = project.Phonemes.Where(p => p.Type == "V").Select(p => p.Symbol).ToList();
        }

        project.WritingSystem ??= WritingSystemEngine.CreateDefaultConfig();
        project.WritingSystem.Glyphs ??= new(StringComparer.OrdinalIgnoreCase);
        project.WritingSystem.FeaturicRules ??= new();
        if (project.WritingSystem.Glyphs.Count == 0)
            project.WritingSystem = WritingSystemEngine.CreateDefaultConfig();

        project.Pipeline ??= new PipelineSelection();
        project.Phonotactics ??= new PhonotacticsConfig();
        project.GeneratorOptions ??= new GeneratorOptions();
        project.SyntaxConfig ??= new SyntaxConfig();
        project.SyntaxConfig.CustomRules ??= new();
        project.DiachronicRules ??= new();
        project.NumeralConfig ??= new NumeralConfig();
        project.NumeralConfig.Base = Math.Clamp(project.NumeralConfig.Base, 2, 100);
        project.NumeralConfig.SubBase = project.NumeralConfig.SubBase >= 2 && project.NumeralConfig.SubBase < project.NumeralConfig.Base
            ? project.NumeralConfig.SubBase
            : 0;
        project.SyntaxConfig.MaxClauseDepth = Math.Clamp(project.SyntaxConfig.MaxClauseDepth, 0, 3);
        project.SchemaVersion = 2;
    }

    public static string ToJson(LanguageProject project)
    {
        SyncLegacyLists(project);
        return JsonSerializer.Serialize(project, JsonOptions);
    }

    public static LanguageProject FromJson(string json)
    {
        var loaded = JsonSerializer.Deserialize<LanguageProject>(json, JsonOptions) ?? CreateStarterProject();
        SyncLegacyLists(loaded);
        return loaded;
    }
}
