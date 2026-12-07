using System.Text;
using System.Text.RegularExpressions;
using Conlanger.SDK;

namespace Conlanger.Core;

public sealed class PosCountEntry
{
    public required string Pos { get; init; }
    public int Count { get; init; }
    public double SharePercent { get; init; }
}

public sealed class PhonemeFreqEntry
{
    public required string Symbol { get; init; }
    public required string Type { get; init; }
    public int Count { get; init; }
    public double SharePercent { get; init; }
}

public sealed class SyllablePatternEntry
{
    public required string Pattern { get; init; }
    public int Count { get; init; }
    public double SharePercent { get; init; }
}

public sealed class ZipfWordEntry
{
    public int Rank { get; init; }
    public required string Word { get; init; }
    public required string Surface { get; init; }
    public int Count { get; init; }
    public double SharePercent { get; init; }
    public double ExpectedZipfCount { get; init; }
}

public sealed class HomophoneCollisionEntry
{
    public required string Kind { get; init; }
    public required string Form { get; init; }
    public required string LemmasText { get; init; }
}

public sealed class CorpusAnalyticsReport
{
    public int LexiconCount { get; init; }
    public int SentenceCount { get; init; }
    public int TokenCount { get; init; }
    public int TypeCount { get; init; }
    public double Ttr { get; init; }
    public double GuiraudR { get; init; }
    public double MeanWordLengthChars { get; init; }
    public double MeanSyllablesPerWord { get; init; }
    public double MeanWordsPerSentence { get; init; }
    public double ConsonantSharePercent { get; init; }
    public double VowelSharePercent { get; init; }
    public string UnusedInventoryText { get; init; } = "(none)";
    public List<PosCountEntry> PosCounts { get; } = new();
    public List<PhonemeFreqEntry> PhonemeFrequencies { get; } = new();
    public List<SyllablePatternEntry> SyllablePatterns { get; } = new();
    public List<ZipfWordEntry> ZipfTopWords { get; } = new();
    public List<HomophoneCollisionEntry> Collisions { get; } = new();
}

public static class CorpusAnalyticsEngine
{
    public static CorpusAnalyticsReport Analyze(
        LanguageProject project,
        LangEngine? engine = null,
        IReadOnlyList<(string Written, string Surface)>? sentences = null,
        int autoCorpusSize = 40,
        int seed = 42)
    {
        engine ??= new LangEngine();
        var orth = engine.ResolveOrthography(project);
        var pluginRules = engine.ResolvePluginRules(project);

        var posMap = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        var srToLemmas = new Dictionary<string, SortedSet<string>>(StringComparer.Ordinal);
        var writtenToLemmas = new Dictionary<string, SortedSet<string>>(StringComparer.OrdinalIgnoreCase);

        foreach (var lex in project.Lexemes)
        {
            string pos = string.IsNullOrWhiteSpace(lex.Pos) ? "UNK" : lex.Pos.Trim().ToUpperInvariant();
            posMap[pos] = posMap.GetValueOrDefault(pos) + 1;

            var urPhones = MorphologyEngine.SplitPhones(lex.UR);
            var derived = PhonologyEngine.Derive(urPhones, project, pluginRules);
            string sr = string.Concat(derived.SurfacePhones);
            if (!string.IsNullOrWhiteSpace(sr))
            {
                if (!srToLemmas.TryGetValue(sr, out var set))
                {
                    set = new SortedSet<string>(StringComparer.OrdinalIgnoreCase);
                    srToLemmas[sr] = set;
                }
                set.Add($"{lex.Lemma} ({lex.Pos})");
            }

            var ctx = new RealizedWordContext(
                derived.SurfacePhones,
                lex.Lemma,
                lex.Pos,
                Array.Empty<Feat>(),
                lex.Spelling,
                false);
            string written = orth.RenderWords(new[] { ctx }, project).Text.Trim();
            if (!string.IsNullOrWhiteSpace(written))
            {
                if (!writtenToLemmas.TryGetValue(written, out var wset))
                {
                    wset = new SortedSet<string>(StringComparer.OrdinalIgnoreCase);
                    writtenToLemmas[written] = wset;
                }
                wset.Add($"{lex.Lemma} ({lex.Pos})");
            }
        }

        var corpus = new List<(string Written, string Surface)>();
        if (sentences != null)
        {
            foreach (var s in sentences)
            {
                if (!string.IsNullOrWhiteSpace(s.Written)) corpus.Add(s);
            }
        }

        if (corpus.Count == 0)
        {
            int target = Math.Clamp(autoCorpusSize, 12, 80);
            string[] tenses = ["Pres", "Past", "Fut"];
            for (int i = 0; i < target; i++)
            {
                var res = engine.GenerateSentence(
                    project,
                    seed + i,
                    5 + (i % 4),
                    new Dictionary<string, string> { ["Tense"] = tenses[i % tenses.Length] });
                string surf = string.Join(" ", res.SurfaceWords.Select(w => string.Concat(w)));
                corpus.Add((res.Written, surf));
            }
        }

        var wordFreq = new Dictionary<string, (int Count, string Surface)>(StringComparer.OrdinalIgnoreCase);
        var phoneFreq = new Dictionary<string, int>(StringComparer.Ordinal);
        var sylPatFreq = new Dictionary<string, int>(StringComparer.Ordinal);

        var consonantSet = project.Phonemes
            .Where(p => p.Type.Equals("C", StringComparison.OrdinalIgnoreCase))
            .Select(p => PhonologyEngine.StripSuprasegmentals(p.Symbol))
            .ToHashSet(StringComparer.Ordinal);
        var vowelSet = project.Phonemes
            .Where(p => p.Type.Equals("V", StringComparison.OrdinalIgnoreCase))
            .Select(p => PhonologyEngine.StripSuprasegmentals(p.Symbol))
            .ToHashSet(StringComparer.Ordinal);

        int tokenCount = 0;
        int totalChars = 0;
        int totalSyls = 0;
        int totalPhones = 0;
        int totalCons = 0;
        int totalVows = 0;

        foreach (var (writtenRaw, surfRaw) in corpus)
        {
            var wWords = Regex.Replace(writtenRaw, @"[.,?!;:""'()\[\]]+", "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
            var sWords = Regex.Replace(surfRaw ?? "", @"[.,?!;:""'()\[\]]+", "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);

            for (int i = 0; i < wWords.Length; i++)
            {
                string w = wWords[i];
                string surf = i < sWords.Length ? sWords[i] : "";
                tokenCount++;
                totalChars += w.Length;

                if (wordFreq.TryGetValue(w, out var cur))
                    wordFreq[w] = (cur.Count + 1, cur.Surface);
                else
                    wordFreq[w] = (1, surf);

                if (!string.IsNullOrWhiteSpace(surf))
                {
                    var phones = MorphologyEngine.SplitPhones(surf)
                        .Select(PhonologyEngine.StripSuprasegmentals)
                        .Where(p => !string.IsNullOrEmpty(p))
                        .ToList();
                    foreach (var ph in phones)
                    {
                        totalPhones++;
                        phoneFreq[ph] = phoneFreq.GetValueOrDefault(ph) + 1;
                        if (vowelSet.Contains(ph)) totalVows++;
                        else totalCons++;
                    }
                    var syls = PhonologyEngine.Syllabify(phones, project);
                    totalSyls += Math.Max(1, syls.Count);
                    foreach (var s in syls)
                    {
                        string pat = new string('C', s.Onset.Count) + new string('V', Math.Max(1, s.Nucleus.Count)) + new string('C', s.Coda.Count);
                        sylPatFreq[pat] = sylPatFreq.GetValueOrDefault(pat) + 1;
                    }
                }
            }
        }

        int lexCount = project.Lexemes.Count;
        int typeCount = wordFreq.Count;
        double ttr = tokenCount > 0 ? Math.Round(typeCount / (double)tokenCount, 3) : 0.0;
        double guiraud = tokenCount > 0 ? Math.Round(typeCount / Math.Sqrt(tokenCount), 2) : 0.0;

        var unused = project.Phonemes
            .Select(p => PhonologyEngine.StripSuprasegmentals(p.Symbol))
            .Where(s => !string.IsNullOrEmpty(s) && !phoneFreq.ContainsKey(s))
            .Distinct(StringComparer.Ordinal)
            .OrderBy(s => s, StringComparer.Ordinal)
            .ToList();

        var report = new CorpusAnalyticsReport
        {
            LexiconCount = lexCount,
            SentenceCount = corpus.Count,
            TokenCount = tokenCount,
            TypeCount = typeCount,
            Ttr = ttr,
            GuiraudR = guiraud,
            MeanWordLengthChars = tokenCount > 0 ? Math.Round(totalChars / (double)tokenCount, 2) : 0.0,
            MeanSyllablesPerWord = tokenCount > 0 ? Math.Round(totalSyls / (double)tokenCount, 2) : 0.0,
            MeanWordsPerSentence = corpus.Count > 0 ? Math.Round(tokenCount / (double)corpus.Count, 2) : 0.0,
            ConsonantSharePercent = totalPhones > 0 ? Math.Round(totalCons * 1000.0 / totalPhones) / 10.0 : 0.0,
            VowelSharePercent = totalPhones > 0 ? Math.Round(totalVows * 1000.0 / totalPhones) / 10.0 : 0.0,
            UnusedInventoryText = unused.Count > 0 ? string.Join(", ", unused) : "(none)"
        };

        foreach (var kv in posMap.OrderByDescending(x => x.Value).ThenBy(x => x.Key))
        {
            report.PosCounts.Add(new PosCountEntry
            {
                Pos = kv.Key,
                Count = kv.Value,
                SharePercent = lexCount > 0 ? Math.Round(kv.Value * 1000.0 / lexCount) / 10.0 : 0.0
            });
        }

        var topWords = wordFreq.OrderByDescending(x => x.Value.Count).ThenBy(x => x.Key).Take(15).ToList();
        double top1 = topWords.Count > 0 ? topWords[0].Value.Count : 0;
        for (int idx = 0; idx < topWords.Count; idx++)
        {
            var kv = topWords[idx];
            report.ZipfTopWords.Add(new ZipfWordEntry
            {
                Rank = idx + 1,
                Word = kv.Key,
                Surface = kv.Value.Surface,
                Count = kv.Value.Count,
                SharePercent = tokenCount > 0 ? Math.Round(kv.Value.Count * 1000.0 / tokenCount) / 10.0 : 0.0,
                ExpectedZipfCount = Math.Round(top1 / (idx + 1.0) * 10.0) / 10.0
            });
        }

        foreach (var kv in phoneFreq.OrderByDescending(x => x.Value).ThenBy(x => x.Key))
        {
            report.PhonemeFrequencies.Add(new PhonemeFreqEntry
            {
                Symbol = kv.Key,
                Type = (vowelSet.Contains(kv.Key) && !consonantSet.Contains(kv.Key)) ? "V" : "C",
                Count = kv.Value,
                SharePercent = totalPhones > 0 ? Math.Round(kv.Value * 1000.0 / totalPhones) / 10.0 : 0.0
            });
        }

        int totalSylPat = sylPatFreq.Values.Sum();
        foreach (var kv in sylPatFreq.OrderByDescending(x => x.Value).ThenBy(x => x.Key))
        {
            report.SyllablePatterns.Add(new SyllablePatternEntry
            {
                Pattern = kv.Key,
                Count = kv.Value,
                SharePercent = totalSylPat > 0 ? Math.Round(kv.Value * 1000.0 / totalSylPat) / 10.0 : 0.0
            });
        }

        foreach (var kv in srToLemmas.Where(x => x.Value.Count > 1))
        {
            report.Collisions.Add(new HomophoneCollisionEntry
            {
                Kind = "Surface (SR)",
                Form = $"/{kv.Key}/",
                LemmasText = string.Join(", ", kv.Value)
            });
        }
        foreach (var kv in writtenToLemmas.Where(x => x.Value.Count > 1))
        {
            report.Collisions.Add(new HomophoneCollisionEntry
            {
                Kind = "Orthography",
                Form = kv.Key,
                LemmasText = string.Join(", ", kv.Value)
            });
        }

        return report;
    }

    public static string FormatMarkdown(CorpusAnalyticsReport r, string projectName)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"# {(string.IsNullOrWhiteSpace(projectName) ? "Conlang" : projectName)} — Corpus & Lexicon Analytics");
        sb.AppendLine();
        sb.AppendLine($"- **Lexemes**: {r.LexiconCount}");
        sb.AppendLine($"- **Sentences**: {r.SentenceCount}");
        sb.AppendLine($"- **Tokens / Types**: {r.TokenCount} tokens / {r.TypeCount} types (TTR: {r.Ttr:F3}, Guiraud R: {r.GuiraudR:F2})");
        sb.AppendLine($"- **Means**: {r.MeanWordsPerSentence:F2} words/sentence, {r.MeanWordLengthChars:F2} chars/word, {r.MeanSyllablesPerWord:F2} syllables/word");
        sb.AppendLine($"- **C/V Balance**: {r.ConsonantSharePercent:F1}% C / {r.VowelSharePercent:F1}% V");
        sb.AppendLine($"- **Unused Inventory Phones**: {r.UnusedInventoryText}");
        sb.AppendLine();
        sb.AppendLine("## Top Zipf Ranks");
        sb.AppendLine("| Rank | Word | Count | Share | Expected Zipf |");
        sb.AppendLine("|---|---|---|---|---|");
        foreach (var z in r.ZipfTopWords)
            sb.AppendLine($"| {z.Rank} | {z.Word} | {z.Count} | {z.SharePercent:F1}% | {z.ExpectedZipfCount:F1} |");
        sb.AppendLine();
        sb.AppendLine("## Homophone / Homograph Collisions");
        if (r.Collisions.Count == 0) sb.AppendLine("- None detected.");
        else foreach (var c in r.Collisions) sb.AppendLine($"- **{c.Kind}** `{c.Form}`: {c.LemmasText}");
        return sb.ToString();
    }
}
