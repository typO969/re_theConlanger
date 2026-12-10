using System.Text;
using Conlanger.SDK;

namespace Conlanger.Core;

public enum DerivationalMode
{
    Compound,
    Prefix,
    Suffix
}

public sealed record DerivedLexemeResult(
    LexemeEntry Entry,
    IReadOnlyList<string> PhonotacticIssues,
    string SurfacePronunciation,
    string OrthographicForm
);

public sealed record SwadeshSeedSpec(
    string Lemma,
    string Pos,
    string Gloss,
    int Syllables,
    IReadOnlyList<string> SemanticTags
);

public sealed record SwadeshSeedResult(
    IReadOnlyList<LexemeEntry> AddedLexemes,
    int SkippedExistingCount
);

public static class LexiconTools
{
    public static readonly IReadOnlyList<SwadeshSeedSpec> CoreSwadeshSpecs =
    [
        new("person", "N", "person, human", 2, ["animate", "human"]),
        new("water", "N", "water", 2, ["inanimate", "mass", "liquid"]),
        new("fire", "N", "fire", 2, ["inanimate", "element"]),
        new("sun", "N", "sun", 1, ["inanimate", "celestial"]),
        new("moon", "N", "moon", 1, ["inanimate", "celestial"]),
        new("dog", "N", "dog, hound", 2, ["animate", "animal"]),
        new("tree", "N", "tree, wood", 2, ["inanimate", "plant"]),
        new("stone", "N", "stone, rock", 2, ["inanimate"]),
        new("hand", "N", "hand", 1, ["inanimate", "body"]),
        new("eye", "N", "eye", 1, ["inanimate", "body"]),
        new("eat", "V", "to eat", 2, ["subj:animate", "obj:inanimate"]),
        new("drink", "V", "to drink", 2, ["subj:animate", "obj:liquid"]),
        new("see", "V", "to see, look at", 2, ["subj:animate"]),
        new("go", "V", "to go, walk", 1, ["subj:animate"]),
        new("come", "V", "to come, arrive", 2, ["subj:animate"]),
        new("sleep", "V", "to sleep", 2, ["subj:animate"]),
        new("big", "ADJ", "big, large", 1, []),
        new("small", "ADJ", "small, little", 2, []),
        new("good", "ADJ", "good, well", 1, []),
        new("I", "PRON", "1st person singular (I)", 1, ["pron:1sg", "animate", "human"]),
        new("you", "PRON", "2nd person singular (you)", 1, ["pron:2sg", "animate", "human"])
    ];

    public static DerivedLexemeResult CreateDerivedLexeme(
        LanguageProject project,
        DerivationalMode mode,
        string baseLemma1,
        string secondLemmaOrAffix,
        string newLemma,
        string newPos,
        string? gloss = null,
        PipelineRegistry? registry = null)
    {
        var reg = registry ?? PipelineRegistry.CreateDefaultWithPlugins();
        var base1 = project.Lexemes.FirstOrDefault(l => string.Equals(l.Lemma, baseLemma1.Trim(), StringComparison.OrdinalIgnoreCase));
        var phones1 = base1 is not null
            ? MorphologyEngine.SplitPhones(base1.UR)
            : MorphologyEngine.SplitPhones(baseLemma1);

        List<string> combinedPhones;
        string etymology;
        var cleanSecond = secondLemmaOrAffix.Trim();

        if (mode == DerivationalMode.Compound)
        {
            var base2 = project.Lexemes.FirstOrDefault(l => string.Equals(l.Lemma, cleanSecond, StringComparison.OrdinalIgnoreCase));
            var phones2 = base2 is not null
                ? MorphologyEngine.SplitPhones(base2.UR)
                : MorphologyEngine.SplitPhones(cleanSecond);
            combinedPhones = phones1.Concat(phones2).ToList();
            string l1 = base1?.Lemma ?? baseLemma1.Trim();
            string l2 = base2?.Lemma ?? cleanSecond;
            etymology = $"Compound: {l1} ({string.Concat(phones1)}) + {l2} ({string.Concat(phones2)})";
        }
        else if (mode == DerivationalMode.Prefix)
        {
            var afxPhones = MorphologyEngine.SplitPhones(cleanSecond.TrimEnd('-'));
            combinedPhones = afxPhones.Concat(phones1).ToList();
            string l1 = base1?.Lemma ?? baseLemma1.Trim();
            etymology = $"Derived: {cleanSecond.TrimEnd('-')}- + {l1} ({string.Concat(phones1)})";
        }
        else
        {
            var afxPhones = MorphologyEngine.SplitPhones(cleanSecond.TrimStart('-'));
            combinedPhones = phones1.Concat(afxPhones).ToList();
            string l1 = base1?.Lemma ?? baseLemma1.Trim();
            etymology = $"Derived: {l1} ({string.Concat(phones1)}) + -{cleanSecond.TrimStart('-')}";
        }

        var pluginRules = reg.ResolvePhonoRules(project.Pipeline?.EnabledPhonoPluginRules);
        var derived = PhonologyEngine.Derive(combinedPhones, project, pluginRules);
        var cleanSurfacePhones = derived.SurfacePhones.Where(p => p != "ˈ").ToList();
        var urOut = string.Join(" ", combinedPhones);
        var orth = reg.ResolveOrthography(project.Pipeline?.OrthographyRendererId);
        var orthText = orth.Render(new[] { derived.SurfacePhones }, project).Text;

        var entry = new LexemeEntry
        {
            Lemma = string.IsNullOrWhiteSpace(newLemma) ? $"{baseLemma1}_{cleanSecond.Trim('-')}" : newLemma.Trim(),
            Pos = string.IsNullOrWhiteSpace(newPos) ? (base1?.Pos ?? "N") : newPos.Trim(),
            UR = urOut,
            Gloss = string.IsNullOrWhiteSpace(gloss) ? null : gloss.Trim(),
            Etymology = etymology,
            LexClass = base1?.LexClass,
            SemanticTags = base1?.SemanticTags is { Count: > 0 } ? new List<string>(base1.SemanticTags) : null
        };

        return new DerivedLexemeResult(
            entry,
            derived.PhonotacticIssues,
            string.Join(" ", cleanSurfacePhones),
            orthText);
    }

    public static SwadeshSeedResult GenerateCoreSwadeshStarter(
        LanguageProject project,
        int seed = 42,
        bool overwriteExisting = false,
        PipelineRegistry? registry = null)
    {
        var reg = registry ?? PipelineRegistry.CreateDefaultWithPlugins();
        var vowels = project.Phonemes.Where(p => p.Type == "V").ToList();
        var onsets = project.Phonemes.Where(p => p.Type == "C" && p.AllowOnset).ToList();
        var codas = project.Phonemes.Where(p => p.Type == "C" && p.AllowCoda).ToList();
        var allCons = project.Phonemes.Where(p => p.Type == "C").ToList();
        if (vowels.Count == 0 || allCons.Count == 0)
            return new SwadeshSeedResult(Array.Empty<LexemeEntry>(), 0);

        var rng = new Random(seed);
        var pluginRules = reg.ResolvePhonoRules(project.Pipeline?.EnabledPhonoPluginRules);
        var orth = reg.ResolveOrthography(project.Pipeline?.OrthographyRendererId);
        var usedUrs = project.Lexemes.Select(l => l.UR).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var existingLemmas = project.Lexemes.Select(l => l.Lemma).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var added = new List<LexemeEntry>();
        int skipped = 0;

        static Phoneme PickWeighted(IReadOnlyList<Phoneme> pool, Random r)
        {
            int total = pool.Sum(p => Math.Max(1, p.Weight));
            int roll = r.Next(total);
            int acc = 0;
            foreach (var p in pool)
            {
                acc += Math.Max(1, p.Weight);
                if (roll < acc) return p;
            }
            return pool[^1];
        }

        var templates = project.SyllableTemplates.Count > 0
            ? project.SyllableTemplates
            : new List<SyllableTemplate> { new() { Pattern = "CV", Weight = 1 } };

        foreach (var spec in CoreSwadeshSpecs)
        {
            var existing = project.Lexemes.FirstOrDefault(l => string.Equals(l.Lemma, spec.Lemma, StringComparison.OrdinalIgnoreCase));
            if ((existing is not null || existingLemmas.Contains(spec.Lemma)) && !overwriteExisting)
            {
                skipped++;
                continue;
            }

            List<string>? chosenPhones = null;
            for (int attempt = 0; attempt < 60; attempt++)
            {
                var flat = new List<string>();
                for (int s = 0; s < spec.Syllables; s++)
                {
                    int totalW = templates.Sum(t => Math.Max(1, t.Weight));
                    int roll = rng.Next(totalW);
                    int acc = 0;
                    var tmpl = templates[^1];
                    foreach (var t in templates)
                    {
                        acc += Math.Max(1, t.Weight);
                        if (roll < acc) { tmpl = t; break; }
                    }

                    bool optional = false;
                    bool seenVowel = false;
                    foreach (char raw in tmpl.Pattern)
                    {
                        if (raw == '(') { optional = true; continue; }
                        if (raw == ')') { optional = false; continue; }
                        if (optional && rng.NextDouble() < 0.5) continue;

                        char slot = char.ToUpperInvariant(raw);
                        if (slot == 'V')
                        {
                            seenVowel = true;
                            flat.Add(PickWeighted(vowels, rng).Symbol);
                        }
                        else if (slot == 'C')
                        {
                            var pool = !seenVowel
                                ? (onsets.Count > 0 ? onsets : allCons)
                                : (codas.Count > 0 ? codas : allCons);
                            flat.Add(PickWeighted(pool, rng).Symbol);
                        }
                    }
                }

                if (flat.Count == 0) continue;
                var derived = PhonologyEngine.Derive(flat, project, pluginRules);
                if (derived.PhonotacticIssues.Count > 0) continue;

                var candidateUr = string.Join(" ", flat);
                if (usedUrs.Add(candidateUr))
                {
                    chosenPhones = flat;
                    break;
                }
            }

            if (chosenPhones is null) continue;
            var urStr = string.Join(" ", chosenPhones);
            var surfacePreview = PhonologyEngine.Derive(chosenPhones, project, pluginRules).SurfacePhones;
            var spelling = orth.Render(new[] { surfacePreview }, project).Text.ToLowerInvariant();

            if (existing is not null && overwriteExisting)
                project.Lexemes.Remove(existing);

            var entry = new LexemeEntry
            {
                Lemma = spec.Lemma,
                Pos = spec.Pos,
                UR = urStr,
                Gloss = spec.Gloss,
                Etymology = "Generated Swadesh core root",
                Spelling = string.IsNullOrWhiteSpace(spelling) ? null : spelling,
                SemanticTags = spec.SemanticTags.Count > 0 ? new List<string>(spec.SemanticTags) : null
            };
            project.Lexemes.Add(entry);
            existingLemmas.Add(entry.Lemma);
            added.Add(entry);
        }

        return new SwadeshSeedResult(added, skipped);
    }
}

public sealed record PhraseComposerRequest(
    string? SubjectLemma = null,
    string? SubjectDetLemma = null,
    string? SubjectAdjLemma = null,
    string? VerbLemma = null,
    string? ObjectLemma = null,
    string? ObjectDetLemma = null,
    string? ObjectAdjLemma = null,
    string? GlossPrompt = null,
    string Tense = "Pres",
    string Mood = "Decl",
    string Voice = "Active",
    string SubjectNumber = "Sing",
    string ObjectNumber = "Sing"
);

public sealed record PhraseCompositionResult(
    SentenceGenerationResult Sentence,
    string InterlinearGloss,
    string SyntaxTreeText,
    string ResolvedSlotsSummary
);

public static class PhraseComposer
{
    private static LexemeEntry? FindLexemeByToken(LanguageProject project, string token, string? preferredPos = null)
    {
        var clean = token.Trim().Trim('.', ',', '?', '!', ';', ':');
        if (string.IsNullOrWhiteSpace(clean)) return null;

        IEnumerable<LexemeEntry> candidates = string.IsNullOrWhiteSpace(preferredPos)
            ? project.Lexemes
            : project.Lexemes.Where(l => string.Equals(l.Pos, preferredPos, StringComparison.OrdinalIgnoreCase));

        var list = candidates.ToList();
        return list.FirstOrDefault(l => string.Equals(l.Lemma, clean, StringComparison.OrdinalIgnoreCase))
            ?? list.FirstOrDefault(l => !string.IsNullOrWhiteSpace(l.Gloss) &&
                l.Gloss.Split([',', ';', '/', ' '], StringSplitOptions.RemoveEmptyEntries)
                    .Any(g => string.Equals(g, clean, StringComparison.OrdinalIgnoreCase)))
            ?? list.FirstOrDefault(l => !string.IsNullOrWhiteSpace(l.Gloss) &&
                l.Gloss.Contains(clean, StringComparison.OrdinalIgnoreCase));
    }

    public static PhraseComposerRequest ResolvePromptToRequest(LanguageProject project, PhraseComposerRequest baseReq)
    {
        if (string.IsNullOrWhiteSpace(baseReq.GlossPrompt))
            return baseReq;

        var raw = baseReq.GlossPrompt.Trim();
        var mood = baseReq.Mood;
        var tense = baseReq.Tense;
        var voice = baseReq.Voice;

        if (raw.EndsWith('?')) mood = "YNQuestion";
        else if (raw.EndsWith('!')) mood = "Imp";

        var tokens = raw.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        string? subj = null, subjDet = null, subjAdj = null;
        string? verb = null;
        string? obj = null, objDet = null, objAdj = null;
        string subjNum = baseReq.SubjectNumber;
        string objNum = baseReq.ObjectNumber;

        bool seenVerb = false;
        string? pendingDet = null;
        string? pendingAdj = null;

        foreach (var rawTok in tokens)
        {
            var tok = rawTok.Trim('[', ']', '(', ')', '.', ',', '?', '!');
            if (string.IsNullOrWhiteSpace(tok)) continue;

            if (tok.Equals("past", StringComparison.OrdinalIgnoreCase)) { tense = "Past"; continue; }
            if (tok.Equals("fut", StringComparison.OrdinalIgnoreCase) || tok.Equals("future", StringComparison.OrdinalIgnoreCase) || tok.Equals("will", StringComparison.OrdinalIgnoreCase)) { tense = "Fut"; continue; }
            if (tok.Equals("pres", StringComparison.OrdinalIgnoreCase)) { tense = "Pres"; continue; }
            if (tok.Equals("passive", StringComparison.OrdinalIgnoreCase) || tok.Equals("pass", StringComparison.OrdinalIgnoreCase)) { voice = "Passive"; continue; }
            if (tok.Equals("pl", StringComparison.OrdinalIgnoreCase) || tok.Equals("plural", StringComparison.OrdinalIgnoreCase))
            {
                if (!seenVerb) subjNum = "Pl";
                else objNum = "Pl";
                continue;
            }

            var match = FindLexemeByToken(project, tok);
            if (match is null)
            {
                if (!seenVerb && subj is not null)
                    verb = tok;
                else if (!seenVerb)
                    subj = tok;
                else
                    obj = tok;
                continue;
            }

            var pos = match.Pos.ToUpperInvariant();
            if (pos == "DET")
            {
                pendingDet = match.Lemma;
            }
            else if (pos == "ADJ")
            {
                pendingAdj = match.Lemma;
            }
            else if (pos is "V" or "AUX")
            {
                verb ??= match.Lemma;
                seenVerb = true;
            }
            else if (pos is "N" or "PRON")
            {
                if (!seenVerb && subj is null)
                {
                    subj = match.Lemma;
                    subjDet = pendingDet;
                    subjAdj = pendingAdj;
                    pendingDet = null;
                    pendingAdj = null;
                }
                else
                {
                    obj = match.Lemma;
                    objDet = pendingDet;
                    objAdj = pendingAdj;
                    pendingDet = null;
                    pendingAdj = null;
                }
            }
        }

        return baseReq with
        {
            SubjectLemma = string.IsNullOrWhiteSpace(subj) ? baseReq.SubjectLemma : subj,
            SubjectDetLemma = string.IsNullOrWhiteSpace(subjDet) ? baseReq.SubjectDetLemma : subjDet,
            SubjectAdjLemma = string.IsNullOrWhiteSpace(subjAdj) ? baseReq.SubjectAdjLemma : subjAdj,
            VerbLemma = string.IsNullOrWhiteSpace(verb) ? baseReq.VerbLemma : verb,
            ObjectLemma = string.IsNullOrWhiteSpace(obj) ? baseReq.ObjectLemma : obj,
            ObjectDetLemma = string.IsNullOrWhiteSpace(objDet) ? baseReq.ObjectDetLemma : objDet,
            ObjectAdjLemma = string.IsNullOrWhiteSpace(objAdj) ? baseReq.ObjectAdjLemma : objAdj,
            Tense = tense,
            Mood = mood,
            Voice = voice,
            SubjectNumber = subjNum,
            ObjectNumber = objNum
        };
    }

    public static PhraseCompositionResult Compose(LangEngine engine, LanguageProject project, PhraseComposerRequest request)
    {
        var req = ResolvePromptToRequest(project, request);
        var cfg = project.SyntaxConfig ?? new SyntaxConfig();
        var isPassive = string.Equals(req.Voice, "Passive", StringComparison.OrdinalIgnoreCase);
        var mood = string.IsNullOrWhiteSpace(req.Mood) ? "Decl" : req.Mood;
        var tense = string.IsNullOrWhiteSpace(req.Tense) ? "Pres" : req.Tense;

        var verbLemma = !string.IsNullOrWhiteSpace(req.VerbLemma)
            ? req.VerbLemma.Trim()
            : project.Lexemes.FirstOrDefault(l => string.Equals(l.Pos, "V", StringComparison.OrdinalIgnoreCase))?.Lemma ?? "see";
        var subjLemma = !string.IsNullOrWhiteSpace(req.SubjectLemma)
            ? req.SubjectLemma.Trim()
            : project.Lexemes.FirstOrDefault(l => string.Equals(l.Pos, "N", StringComparison.OrdinalIgnoreCase) || string.Equals(l.Pos, "PRON", StringComparison.OrdinalIgnoreCase))?.Lemma ?? "person";
        var objLemma = !string.IsNullOrWhiteSpace(req.ObjectLemma)
            ? req.ObjectLemma.Trim()
            : null;

        bool hasObj = !string.IsNullOrWhiteSpace(objLemma) && !isPassive && project.ClauseTemplate != ClauseTemplate.Intransitive;

        string ResolveHeadPerson(string? headLemma)
        {
            if (string.IsNullOrWhiteSpace(headLemma)) return "3";
            var headLex = project.Lexemes.FirstOrDefault(l => string.Equals(l.Lemma, headLemma, StringComparison.OrdinalIgnoreCase));
            if (!string.Equals(headLex?.Pos ?? "N", "PRON", StringComparison.OrdinalIgnoreCase)) return "3";
            var low = headLemma.ToLowerInvariant();
            bool HasTag(string tag) => headLex?.SemanticTags?.Any(t => string.Equals(t, tag, StringComparison.OrdinalIgnoreCase)) == true;
            return HasTag("pron:1sg") || HasTag("pron:1pl") || low is "i" or "we" ? "1"
                : HasTag("pron:2sg") || HasTag("pron:2pl") || low == "you" ? "2"
                : "3";
        }

        var cases = ConfigurableSyntaxGenerator.ResolveAlignmentCases(
            cfg.Alignment,
            hasObj,
            cfg.SplitErgativity,
            tense,
            ResolveHeadPerson(subjLemma),
            ResolveHeadPerson(objLemma));

        SyntaxNode BuildNpNode(string role, string headLemma, string? detLemma, string? adjLemma, string number, string gramCase, out string person, out string? headClass)
        {
            var headLex = project.Lexemes.FirstOrDefault(l => string.Equals(l.Lemma, headLemma, StringComparison.OrdinalIgnoreCase));
            var headPos = headLex?.Pos ?? "N";
            headClass = string.IsNullOrWhiteSpace(headLex?.LexClass) ? null : headLex!.LexClass!.Trim();

            person = "3";
            if (string.Equals(headPos, "PRON", StringComparison.OrdinalIgnoreCase))
            {
                var low = headLemma.ToLowerInvariant();
                bool HasTag(string tag) => headLex?.SemanticTags?.Any(t => string.Equals(t, tag, StringComparison.OrdinalIgnoreCase)) == true;
                person = HasTag("pron:1sg") || HasTag("pron:1pl") || low is "i" or "we" ? "1"
                    : HasTag("pron:2sg") || HasTag("pron:2pl") || low == "you" ? "2"
                    : "3";
            }

            var headFeats = new List<Feat>
            {
                new("Role", role),
                new("Person", person),
                new("Number", number),
                new("Case", gramCase)
            };
            if (!string.IsNullOrEmpty(headClass)) headFeats.Add(new("Class", headClass));
            var headNode = new SyntaxNode(headPos, headLex?.Lemma ?? headLemma, headFeats);

            if (string.Equals(headPos, "PRON", StringComparison.OrdinalIgnoreCase) ||
                (string.IsNullOrWhiteSpace(detLemma) && string.IsNullOrWhiteSpace(adjLemma)))
            {
                return headNode;
            }

            SyntaxNode? detNode = null;
            if (!string.IsNullOrWhiteSpace(detLemma))
            {
                var detFeats = new List<Feat> { new("Role", "Det"), new("Number", number) };
                if (!string.IsNullOrEmpty(headClass)) detFeats.Add(new("Class", headClass));
                detNode = new SyntaxNode("DET", detLemma.Trim(), detFeats);
            }

            SyntaxNode? adjNode = null;
            if (!string.IsNullOrWhiteSpace(adjLemma))
            {
                var adjFeats = new List<Feat> { new("Role", "Mod"), new("Number", number) };
                if (!string.IsNullOrEmpty(headClass)) adjFeats.Add(new("Class", headClass));
                adjNode = new SyntaxNode("ADJ", adjLemma.Trim(), adjFeats);
            }

            var npChildren = new List<SyntaxNode>();
            if (detNode is not null && cfg.DeterminerOrder == ModifierOrder.BeforeNoun) npChildren.Add(detNode);
            if (adjNode is not null && cfg.AdjectiveOrder == ModifierOrder.BeforeNoun) npChildren.Add(adjNode);
            npChildren.Add(headNode);
            if (adjNode is not null && cfg.AdjectiveOrder == ModifierOrder.AfterNoun) npChildren.Add(adjNode);
            if (detNode is not null && cfg.DeterminerOrder == ModifierOrder.AfterNoun) npChildren.Add(detNode);

            return new SyntaxNode("NP", $"{role}NP", [new Feat("Role", $"{role}NP")], npChildren);
        }

        var subjNode = BuildNpNode("Subj", subjLemma, req.SubjectDetLemma, req.SubjectAdjLemma, req.SubjectNumber, cases.SubjCase, out var subjPerson, out var subjClass);
        string objPerson = "3";
        string? objClass = null;
        SyntaxNode? objNode = hasObj
            ? BuildNpNode("Obj", objLemma!, req.ObjectDetLemma, req.ObjectAdjLemma, req.ObjectNumber, cases.ObjCase, out objPerson, out objClass)
            : null;

        var verbLex = project.Lexemes.FirstOrDefault(l => string.Equals(l.Lemma, verbLemma, StringComparison.OrdinalIgnoreCase));
        var verbClass = string.IsNullOrWhiteSpace(verbLex?.LexClass) ? null : verbLex!.LexClass!.Trim();
        var verbFeats = new List<Feat> { new("Role", "Head") };
        if (mood == "Imp")
        {
            verbFeats.Add(new("Finiteness", "Bare"));
            verbFeats.Add(new("Person", "2"));
        }
        else
        {
            verbFeats.Add(new("Tense", tense));
            verbFeats.Add(new("Person", subjPerson));
            verbFeats.Add(new("Number", req.SubjectNumber));
            verbFeats.Add(new("Agreement", $"{subjPerson}{(req.SubjectNumber.Equals("Pl", StringComparison.OrdinalIgnoreCase) ? "pl" : "sg")}"));
        }
        if (isPassive)
        {
            verbFeats.Add(new("Voice", "Passive"));
            verbFeats.Add(new("Aspect", "Part"));
        }
        if (!string.IsNullOrEmpty(verbClass)) verbFeats.Add(new("Class", verbClass));
        if (!string.IsNullOrEmpty(subjClass)) verbFeats.Add(new("SubjectClass", subjClass));
        if (cfg.PolypersonalAgreement)
        {
            verbFeats.Add(new("SubjAgr", $"{(mood == "Imp" ? "2" : subjPerson)}{(req.SubjectNumber.Equals("Pl", StringComparison.OrdinalIgnoreCase) ? "pl" : "sg")}"));
            if (objNode is not null)
            {
                verbFeats.Add(new("ObjAgr", $"{objPerson}{(req.ObjectNumber.Equals("Pl", StringComparison.OrdinalIgnoreCase) ? "pl" : "sg")}"));
                if (!string.IsNullOrEmpty(objClass)) verbFeats.Add(new("ObjectClass", objClass));
            }
        }
        var objLex = !string.IsNullOrWhiteSpace(objLemma)
            ? project.Lexemes.FirstOrDefault(l => string.Equals(l.Lemma, objLemma, StringComparison.OrdinalIgnoreCase))
            : null;
        bool objIsBareNoun = hasObj
            && !string.IsNullOrWhiteSpace(objLemma)
            && !string.Equals(objLex?.Pos ?? "N", "PRON", StringComparison.OrdinalIgnoreCase)
            && string.IsNullOrWhiteSpace(req.ObjectDetLemma)
            && string.IsNullOrWhiteSpace(req.ObjectAdjLemma);
        bool objIncorporated = cfg.AllowNounIncorporation && objIsBareNoun && objNode is not null;
        if (objIncorporated && objLemma is not null)
        {
            verbFeats.Add(new("IncObj", objLex?.Lemma ?? objLemma));
            if (!verbFeats.Any(f => f.Name == "ObjectNumber"))
                verbFeats.Add(new("ObjectNumber", req.ObjectNumber));
        }
        var vNode = new SyntaxNode("V", verbLex?.Lemma ?? verbLemma, verbFeats);

        var roles = new Dictionary<string, SyntaxNode> { ["V"] = vNode };
        if (mood != "Imp" && !(cfg.ProDrop && subjNode.Category == "PRON"))
            roles["S"] = subjNode;
        if (objNode is not null && !objIncorporated && !(cfg.ProDrop && objNode.Category == "PRON"))
            roles["O"] = objNode;

        string[] canonicalOrder = project.WordOrder switch
        {
            WordOrder.SOV => ["S", "O", "V"],
            WordOrder.VSO => ["V", "S", "O"],
            WordOrder.VOS => ["V", "O", "S"],
            WordOrder.OVS => ["O", "V", "S"],
            WordOrder.OSV => ["O", "S", "V"],
            _ => ["S", "V", "O"]
        };

        string[] effectiveOrder = mood == "YNQuestion" && cfg.QuestionStrategy == QuestionStrategy.Inversion
            ? (project.WordOrder is WordOrder.VOS or WordOrder.OVS ? ["V", "O", "S"] : ["V", "S", "O"])
            : canonicalOrder;

        var rootChildren = new List<SyntaxNode>();
        foreach (var r in effectiveOrder)
        {
            if (roles.TryGetValue(r, out var rn))
                rootChildren.Add(rn);
        }

        if (mood == "YNQuestion" && cfg.QuestionStrategy == QuestionStrategy.Particle)
        {
            var qPart = project.Lexemes.FirstOrDefault(l => string.Equals(l.Pos, "Q", StringComparison.OrdinalIgnoreCase) || string.Equals(l.Pos, "PART", StringComparison.OrdinalIgnoreCase));
            if (qPart is not null)
            {
                var qLeaf = new SyntaxNode(qPart.Pos, qPart.Lemma, [new Feat("Role", "QPart")]);
                if (project.WordOrder is WordOrder.VSO or WordOrder.VOS)
                    rootChildren.Insert(0, qLeaf);
                else
                    rootChildren.Add(qLeaf);
            }
        }

        var clauseFeats = new List<Feat>();
        if (mood != "Decl") clauseFeats.Add(new("Mood", mood));
        if (isPassive) clauseFeats.Add(new("Voice", "Passive"));
        if (cfg.Alignment != AlignmentSystem.NomAcc) clauseFeats.Add(new("Alignment", cfg.Alignment.ToString()));
        if (cfg.SplitErgativity != SplitErgativityMode.None) clauseFeats.Add(new("Split", cfg.SplitErgativity.ToString()));

        var tree = new SyntaxTree(new SyntaxNode("CLAUSE", isPassive ? "Passive" : (objNode is null ? "Intransitive" : "Transitive"), clauseFeats, rootChildren));

        var morphology = engine.ResolveMorphology(project);
        var orthography = engine.ResolveOrthography(project);
        var pluginRules = engine.ResolvePluginRules(project);

        var realizedWords = morphology.RealizeDetailed(tree, project);
        var surfaceWords = new List<IReadOnlyList<string>>(realizedWords.Count);
        var contexts = new List<RealizedWordContext>(realizedWords.Count);
        var issues = new List<string>();
        foreach (var rw in realizedWords)
        {
            var derived = PhonologyEngine.Derive(rw.Phones, project, pluginRules);
            surfaceWords.Add(derived.SurfacePhones);
            contexts.Add(new RealizedWordContext(derived.SurfacePhones, rw.Lemma, rw.Pos, rw.Features, rw.Spelling, rw.IsIrregular));
            foreach (var issue in derived.PhonotacticIssues)
                issues.Add($"{string.Concat(derived.SurfacePhones)}: {issue}");
        }

        var orth = orthography.RenderWords(contexts, project);
        var written = orth.Text;
        bool isIpaWrapped = written.StartsWith("/", StringComparison.Ordinal) && written.EndsWith("/", StringComparison.Ordinal);
        if (!isIpaWrapped && !string.IsNullOrWhiteSpace(written))
        {
            if (string.Equals(mood, "YNQuestion", StringComparison.OrdinalIgnoreCase) && !written.EndsWith("?", StringComparison.Ordinal))
                written += "?";
            else if (string.Equals(mood, "Imp", StringComparison.OrdinalIgnoreCase) && !written.EndsWith("!", StringComparison.Ordinal))
                written += "!";
        }

        var sentenceRes = new SentenceGenerationResult(written, orth.Tokens, surfaceWords, issues, tree);
        var igt = LangEngine.FormatInterlinearGloss(engine, tree, project);
        var treeText = ConfigurableSyntaxGenerator.FormatSyntaxTree(tree.Root, 0, false);
        var objSummary = objLemma is null ? "(none)" : (objIncorporated ? $"{objLemma} (incorporated)" : objLemma);
        var slotSummary = $"Subj={subjLemma} ({req.SubjectNumber}), Verb={verbLemma} ({tense}/{mood}/{req.Voice}), Obj={objSummary}";

        return new PhraseCompositionResult(sentenceRes, igt, treeText, slotSummary);
    }
}

public sealed record ParadigmMatrixEntry(
    string FeatureCombo,
    string UnderlyingForm,
    string SurfaceForm,
    string Orthography,
    string Origin
);

public static class ParadigmExporter
{
    public static IReadOnlyList<ParadigmMatrixEntry> BuildLexemeParadigm(
        LanguageProject project,
        LexemeEntry lex,
        PipelineRegistry? registry = null)
    {
        var reg = registry ?? PipelineRegistry.CreateDefaultWithPlugins();
        var engine = new LangEngine(reg);
        var morph = engine.ResolveMorphology(project);
        var orth = engine.ResolveOrthography(project);
        var pluginRules = engine.ResolvePluginRules(project);

        var rows = new List<ParadigmMatrixEntry>();
        var seenCombos = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        var activePosAffixes = project.Affixes
            .Where(a => a.Enabled &&
                (string.Equals(a.Pos, lex.Pos, StringComparison.OrdinalIgnoreCase) ||
                 (string.Equals(lex.Pos, "V", StringComparison.OrdinalIgnoreCase) && string.Equals(a.Pos, "Cop", StringComparison.OrdinalIgnoreCase))) &&
                !string.IsNullOrWhiteSpace(a.FeatureName) &&
                !string.IsNullOrWhiteSpace(a.FeatureValue))
            .ToList();

        var featureAxes = activePosAffixes
            .GroupBy(a => a.FeatureName.Trim(), StringComparer.OrdinalIgnoreCase)
            .Select(g => (Name: g.Key, Values: g.Select(x => x.FeatureValue.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).Take(4).ToList()))
            .Take(3)
            .ToList();

        var featureSets = new List<List<Feat>> { new() };
        foreach (var axis in featureAxes)
        {
            var expanded = new List<List<Feat>>();
            foreach (var existingSet in featureSets)
            {
                expanded.Add(existingSet);
                foreach (var val in axis.Values)
                {
                    if (expanded.Count >= 24) break;
                    expanded.Add(new List<Feat>(existingSet) { new Feat(axis.Name, val) });
                }
                if (expanded.Count >= 24) break;
            }
            featureSets = expanded;
        }

        var baseFeats = !string.IsNullOrWhiteSpace(lex.LexClass)
            ? new List<Feat> { new("Class", lex.LexClass.Trim()) }
            : new List<Feat>();

        void AddRow(string label, IReadOnlyList<Feat> extraFeats)
        {
            if (!seenCombos.Add(label)) return;
            var feats = new List<Feat>(baseFeats);
            feats.AddRange(extraFeats);

            (IReadOnlyList<(string Id, string Gloss, IReadOnlyList<string> Phones)> Morphemes, bool IsIrregular, string? Spelling) detailed =
                morph is MorphologyEngine me
                    ? me.InflectSingleMorphemes(lex.Lemma, lex.Pos, feats, project)
                    : (new[] { ("STEM", lex.Lemma, (IReadOnlyList<string>)MorphologyEngine.SplitPhones(lex.UR)) }, false, lex.Spelling);

            var urPhones = detailed.Morphemes.SelectMany(m => m.Phones).ToList();
            if (morph is not MorphologyEngine)
            {
                var tree = new SyntaxTree(new SyntaxNode(lex.Pos, lex.Lemma, feats));
                urPhones = morph.RealizeWords(tree, project).SelectMany(x => x).ToList();
            }

            var derived = PhonologyEngine.Derive(urPhones, project, pluginRules);
            var ctx = new RealizedWordContext(derived.SurfacePhones, lex.Lemma, lex.Pos, feats, detailed.Spelling ?? lex.Spelling, detailed.IsIrregular);
            var written = orth.RenderWords(new[] { ctx }, project).Text;
            rows.Add(new ParadigmMatrixEntry(
                label,
                string.Join(" ", urPhones),
                string.Join(" ", derived.SurfacePhones),
                written,
                detailed.IsIrregular ? "Irregular" : "Regular"));
        }

        foreach (var fs in featureSets.Take(24))
        {
            var label = fs.Count == 0 ? "Base / Citation" : string.Join(", ", fs.Select(f => $"{f.Name}={f.Value}"));
            AddRow(label, fs);
        }

        if (lex.Irregulars is not null)
        {
            foreach (var kv in lex.Irregulars)
            {
                var eq = kv.Key.IndexOf('=');
                if (eq > 0)
                {
                    var fn = kv.Key[..eq].Trim();
                    var fv = kv.Key[(eq + 1)..].Trim();
                    AddRow($"{fn}={fv}", new[] { new Feat(fn, fv) });
                }
            }
        }

        return rows;
    }

    private static string EscMd(string val) =>
        string.IsNullOrEmpty(val) ? "" : val.Replace("|", "\\|").Replace("\r", " ").Replace("\n", " ");

    private static string EscCsv(string val) =>
        $"\"{(val ?? "").Replace("\"", "\"\"")}\"";

    public static string ExportSingleLexemeMarkdown(LanguageProject project, LexemeEntry lex, PipelineRegistry? registry = null)
    {
        var rows = BuildLexemeParadigm(project, lex, registry);
        var sb = new StringBuilder();
        sb.AppendLine($"# {project.Name} — Inflectional Paradigm: `{lex.Lemma}` ({lex.Pos})");
        if (!string.IsNullOrWhiteSpace(lex.Gloss))
            sb.AppendLine($"- **Gloss:** {lex.Gloss}");
        if (!string.IsNullOrWhiteSpace(lex.LexClass))
            sb.AppendLine($"- **Class:** {lex.LexClass}");
        sb.AppendLine();
        sb.AppendLine("| Features | Underlying (UR) | Surface (SR) | Orthography | Origin |");
        sb.AppendLine("|---|---|---|---|---|");
        foreach (var r in rows)
            sb.AppendLine($"| {EscMd(r.FeatureCombo)} | `/{EscMd(r.UnderlyingForm)}/` | `[{EscMd(r.SurfaceForm)}]` | **{EscMd(r.Orthography)}** | {r.Origin} |");
        return sb.ToString();
    }

    public static string ExportAllParadigmsMarkdown(LanguageProject project, PipelineRegistry? registry = null)
    {
        var reg = registry ?? PipelineRegistry.CreateDefaultWithPlugins();
        var sb = new StringBuilder();
        sb.AppendLine($"# {project.Name} — Complete Inflectional Paradigms ({project.Lexemes.Count} Lexemes)");
        sb.AppendLine();
        foreach (var lex in project.Lexemes.OrderBy(l => l.Pos).ThenBy(l => l.Lemma, StringComparer.OrdinalIgnoreCase))
        {
            var rows = BuildLexemeParadigm(project, lex, reg);
            sb.AppendLine($"## `{lex.Lemma}` ({lex.Pos}){(string.IsNullOrWhiteSpace(lex.Gloss) ? "" : $" — \"{lex.Gloss}\"")}");
            sb.AppendLine();
            sb.AppendLine("| Features | Underlying (UR) | Surface (SR) | Orthography | Origin |");
            sb.AppendLine("|---|---|---|---|---|");
            foreach (var r in rows)
                sb.AppendLine($"| {EscMd(r.FeatureCombo)} | `/{EscMd(r.UnderlyingForm)}/` | `[{EscMd(r.SurfaceForm)}]` | **{EscMd(r.Orthography)}** | {r.Origin} |");
            sb.AppendLine();
        }
        return sb.ToString();
    }

    public static string ExportParadigmsCsv(LanguageProject project, IEnumerable<LexemeEntry> lexemes, PipelineRegistry? registry = null)
    {
        var reg = registry ?? PipelineRegistry.CreateDefaultWithPlugins();
        var sb = new StringBuilder();
        sb.AppendLine("Lemma,POS,Gloss,Features,UnderlyingUR,SurfaceSR,Orthography,Origin");
        foreach (var lex in lexemes)
        {
            foreach (var r in BuildLexemeParadigm(project, lex, reg))
            {
                sb.AppendLine(string.Join(",",
                    EscCsv(lex.Lemma),
                    EscCsv(lex.Pos),
                    EscCsv(lex.Gloss ?? ""),
                    EscCsv(r.FeatureCombo),
                    EscCsv(r.UnderlyingForm),
                    EscCsv(r.SurfaceForm),
                    EscCsv(r.Orthography),
                    EscCsv(r.Origin)));
            }
        }
        return sb.ToString();
    }
}

public sealed record NumeralEntryResult(
    int Value,
    bool IsOrdinal,
    string GlossBreakdown,
    string UnderlyingForm,
    string SurfaceForm,
    string Written
);

public sealed record NumeralSeedResult(
    IReadOnlyList<LexemeEntry> AddedLexemes,
    int SkippedExistingCount
);

public static class NumeralTools
{
    private static readonly Dictionary<int, string> EnglishNumeralNames = new()
    {
        [0] = "zero", [1] = "one", [2] = "two", [3] = "three", [4] = "four",
        [5] = "five", [6] = "six", [7] = "seven", [8] = "eight", [9] = "nine",
        [10] = "ten", [11] = "eleven", [12] = "twelve", [13] = "thirteen",
        [14] = "fourteen", [15] = "fifteen", [16] = "sixteen", [17] = "seventeen",
        [18] = "eighteen", [19] = "nineteen", [20] = "twenty",
        [25] = "twenty-five", [30] = "thirty", [40] = "forty", [50] = "fifty",
        [60] = "sixty", [64] = "sixty-four", [100] = "hundred",
        [125] = "base5-cubed", [144] = "gross", [400] = "four-hundred",
        [600] = "six-hundred", [1000] = "thousand", [3600] = "thirty-six-hundred"
    };

    private static List<string> DeterministicPhonotacticRoot(LanguageProject project, int numeralValue)
    {
        var cons = project.Phonemes.Where(p => p.Type == "C" && p.AllowOnset).Select(p => p.Symbol).ToList();
        if (cons.Count == 0) cons = project.Phonemes.Where(p => p.Type == "C").Select(p => p.Symbol).ToList();
        var vows = project.Phonemes.Where(p => p.Type == "V").Select(p => p.Symbol).ToList();
        var codas = project.Phonemes.Where(p => p.Type == "C" && p.AllowCoda).Select(p => p.Symbol).ToList();

        if (cons.Count == 0) cons = ["p", "t", "k", "m", "n", "s", "l"];
        if (vows.Count == 0) vows = ["a", "e", "i", "o", "u"];

        int h = Math.Abs((numeralValue * 73856093) ^ 19349663);
        string c1 = cons[h % cons.Count];
        string v1 = vows[(h / cons.Count) % vows.Count];
        if (numeralValue >= 10 && codas.Count > 0)
        {
            string c2 = codas[(h / (cons.Count * vows.Count)) % codas.Count];
            return [c1, v1, c2];
        }
        if (numeralValue >= 5)
        {
            string c2 = cons[(h + 3) % cons.Count];
            string v2 = vows[(h + 2) % vows.Count];
            return [c1, v1, c2, v2];
        }
        return [c1, v1];
    }

    private static LexemeEntry? FindExplicitNumeralLexeme(LanguageProject project, int value)
    {
        var tag = $"num:{value}";
        var byTag = project.Lexemes.FirstOrDefault(l =>
            l.SemanticTags?.Any(t => string.Equals(t.Trim(), tag, StringComparison.OrdinalIgnoreCase)) == true);
        if (byTag is not null)
            return byTag;

        EnglishNumeralNames.TryGetValue(value, out var engName);
        return project.Lexemes.FirstOrDefault(l =>
            string.Equals(l.Pos, "NUM", StringComparison.OrdinalIgnoreCase) &&
            (string.Equals(l.Lemma, value.ToString(), StringComparison.OrdinalIgnoreCase) ||
             (engName is not null && string.Equals(l.Lemma, engName, StringComparison.OrdinalIgnoreCase)) ||
             (!string.IsNullOrWhiteSpace(l.Gloss) && engName is not null &&
              l.Gloss.Contains(engName, StringComparison.OrdinalIgnoreCase))));
    }

    private static (List<string> Phones, string Gloss) ResolveRootForValue(LanguageProject project, int value)
    {
        var explicitLex = FindExplicitNumeralLexeme(project, value);
        if (explicitLex is not null)
            return (MorphologyEngine.SplitPhones(explicitLex.UR), explicitLex.Lemma);

        EnglishNumeralNames.TryGetValue(value, out var engName);
        var gen = DeterministicPhonotacticRoot(project, value);
        return (gen, engName ?? value.ToString());
    }

    private static List<(List<string> Phones, string Gloss)> DecomposeComponents(
        LanguageProject project,
        int value,
        int numBase,
        int subBase,
        NumeralConfig cfg)
    {
        if (value <= 0)
            return [ResolveRootForValue(project, 0)];

        if (FindExplicitNumeralLexeme(project, value) is not null)
            return [ResolveRootForValue(project, value)];

        if (value < numBase)
        {
            if (subBase >= 2 && subBase < numBase && value >= subBase)
                return DecomposeComponents(project, value, subBase, 0, cfg);
            return [ResolveRootForValue(project, value)];
        }

        var powers = new List<int>();
        int p = numBase;
        while (p <= value && p <= 9999)
        {
            powers.Add(p);
            if (p > 9999 / numBase) break;
            p *= numBase;
        }
        powers.Reverse();

        int rem = value;
        var components = new List<(List<string> Phones, string Gloss)>();
        foreach (var pw in powers)
        {
            int mult = rem / pw;
            if (mult <= 0) continue;

            int exactMultiple = mult * pw;
            if (mult > 1 && FindExplicitNumeralLexeme(project, exactMultiple) is not null)
            {
                rem %= pw;
                components.Add(ResolveRootForValue(project, exactMultiple));
                continue;
            }
            rem %= pw;

            var placeRoot = ResolveRootForValue(project, pw);
            if (mult == 1)
            {
                components.Add((placeRoot.Phones, placeRoot.Gloss));
            }
            else
            {
                (List<string> Phones, string Gloss) multPart;
                if (subBase >= 2 && subBase < numBase && mult >= subBase && FindExplicitNumeralLexeme(project, mult) is null)
                {
                    var subParts = DecomposeComponents(project, mult, subBase, 0, cfg);
                    var subAddPhones = string.IsNullOrWhiteSpace(cfg.AdditiveLinker)
                        ? new List<string>()
                        : MorphologyEngine.SplitPhones(cfg.AdditiveLinker.Replace("-", ""));
                    var mergedPhones = new List<string>();
                    for (int s = 0; s < subParts.Count; s++)
                    {
                        if (s > 0 && subAddPhones.Count > 0) mergedPhones.AddRange(subAddPhones);
                        mergedPhones.AddRange(subParts[s].Phones);
                    }
                    string subGloss = subParts.Count > 1
                        ? $"({string.Join("+", subParts.Select(sp => sp.Gloss))})"
                        : subParts[0].Gloss;
                    multPart = (mergedPhones, subGloss);
                }
                else
                {
                    multPart = ResolveRootForValue(project, mult);
                }

                var phones = new List<string>(multPart.Phones);
                if (!string.IsNullOrWhiteSpace(cfg.MultiplierLinker))
                    phones.AddRange(MorphologyEngine.SplitPhones(cfg.MultiplierLinker.Replace("-", "")));
                phones.AddRange(placeRoot.Phones);
                components.Add((phones, $"{multPart.Gloss}×{placeRoot.Gloss}"));
            }
        }

        if (rem > 0)
        {
            if (subBase >= 2 && subBase < numBase && rem >= subBase && FindExplicitNumeralLexeme(project, rem) is null)
                components.AddRange(DecomposeComponents(project, rem, subBase, 0, cfg));
            else
                components.Add(ResolveRootForValue(project, rem));
        }

        if (cfg.Order == NumeralOrder.SmallToBig)
            components.Reverse();

        return components;
    }

    public static NumeralEntryResult GenerateNumeral(
        LanguageProject project,
        int value,
        bool ordinal = false,
        PipelineRegistry? registry = null)
    {
        var reg = registry ?? PipelineRegistry.CreateDefaultWithPlugins();
        var engine = new LangEngine(reg);
        var orth = engine.ResolveOrthography(project);
        var pluginRules = engine.ResolvePluginRules(project);
        var cfg = project.NumeralConfig ?? new NumeralConfig();
        int numBase = Math.Clamp(cfg.Base, 2, 100);
        int subBase = cfg.SubBase >= 2 && cfg.SubBase < numBase ? cfg.SubBase : 0;

        int clamped = Math.Clamp(value, 0, 9999);
        var wordGroups = new List<(List<string> Phones, string Gloss)>();

        var components = DecomposeComponents(project, clamped, numBase, subBase, cfg);
        var addLinkerPhones = string.IsNullOrWhiteSpace(cfg.AdditiveLinker)
            ? new List<string>()
            : MorphologyEngine.SplitPhones(cfg.AdditiveLinker.Replace("-", ""));

        for (int i = 0; i < components.Count; i++)
        {
            if (i > 0 && addLinkerPhones.Count > 0)
                wordGroups.Add((new List<string>(addLinkerPhones), "AND"));
            wordGroups.Add(components[i]);
        }

        if (ordinal && wordGroups.Count > 0)
        {
            if (!string.IsNullOrWhiteSpace(cfg.OrdinalPrefix))
            {
                var pre = MorphologyEngine.SplitPhones(cfg.OrdinalPrefix.Replace("-", ""));
                var target = wordGroups[0];
                var merged = pre.Concat(target.Phones).ToList();
                wordGroups[0] = (merged, $"ORD-{target.Gloss}");
            }
            if (!string.IsNullOrWhiteSpace(cfg.OrdinalSuffix))
            {
                var suf = MorphologyEngine.SplitPhones(cfg.OrdinalSuffix.Replace("-", ""));
                var target = wordGroups[^1];
                var merged = target.Phones.Concat(suf).ToList();
                wordGroups[^1] = (merged, $"{target.Gloss}-ORD");
            }
        }
        else if (!ordinal && clamped > 0 && !string.IsNullOrWhiteSpace(cfg.Classifier))
        {
            var clf = MorphologyEngine.SplitPhones(cfg.Classifier.Replace("-", ""));
            if (clf.Count > 0)
                wordGroups.Add((clf, "CLF"));
        }

        var urForm = string.Join("  ", wordGroups.Select(w => string.Join(" ", w.Phones)));
        var surfaceWords = new List<string>();
        var contexts = new List<RealizedWordContext>();
        foreach (var wg in wordGroups)
        {
            var derived = PhonologyEngine.Derive(wg.Phones, project, pluginRules);
            surfaceWords.Add(string.Join("", derived.SurfacePhones));
            contexts.Add(new RealizedWordContext(derived.SurfacePhones, wg.Gloss, "NUM", Array.Empty<Feat>(), null, false));
        }

        var written = orth.RenderWords(contexts, project).Text;
        var glossBreakdown = string.Join(" + ", wordGroups.Select(w => w.Gloss));
        return new NumeralEntryResult(
            clamped,
            ordinal,
            glossBreakdown,
            urForm,
            string.Join(" ", surfaceWords),
            written);
    }

    public static IReadOnlyList<NumeralEntryResult> GenerateNumeralTable(
        LanguageProject project,
        IReadOnlyList<int>? sampleValues = null,
        bool ordinal = false,
        PipelineRegistry? registry = null)
    {
        var reg = registry ?? PipelineRegistry.CreateDefaultWithPlugins();
        var cfg = project.NumeralConfig ?? new NumeralConfig();
        int b = Math.Clamp(cfg.Base, 2, 100);
        int sub = cfg.SubBase >= 2 && cfg.SubBase < b ? cfg.SubBase : 0;
        var defaultValues = new List<int> { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9 };
        if (sub >= 2 && sub < b)
        {
            defaultValues.Add(sub);
            defaultValues.Add(sub + 1);
            defaultValues.Add(sub * 2 + 3);
        }
        defaultValues.AddRange([b, b + 1, b * 2 + 3]);
        if (b * b <= 9999) defaultValues.Add(b * b);
        if (b * b + b + 2 <= 9999) defaultValues.Add(b * b + b + 2);

        var values = sampleValues ?? defaultValues.Where(v => v is >= 0 and <= 9999).ToList();
        return values.Distinct().OrderBy(v => v).Select(v => GenerateNumeral(project, v, ordinal, reg)).ToList();
    }

    public static NumeralSeedResult SeedNumeralLexemes(
        LanguageProject project,
        int seed = 101,
        bool overwriteExisting = false,
        PipelineRegistry? registry = null)
    {
        var reg = registry ?? PipelineRegistry.CreateDefaultWithPlugins();
        var orth = reg.ResolveOrthography(project.Pipeline?.OrthographyRendererId);
        var pluginRules = reg.ResolvePhonoRules(project.Pipeline?.EnabledPhonoPluginRules);
        var cfg = project.NumeralConfig ?? new NumeralConfig();
        int b = Math.Clamp(cfg.Base, 2, 100);
        int sub = cfg.SubBase >= 2 && cfg.SubBase < b ? cfg.SubBase : 0;

        var baseDigits = sub >= 2 && sub < b
            ? Enumerable.Range(0, sub).Concat(b * sub <= 9999 ? [sub, b * sub] : [sub])
            : Enumerable.Range(0, b);

        var valuesToSeed = baseDigits
            .Concat([b, b * b, b is 10 ? 1000 : b * b * b])
            .Distinct()
            .OrderBy(v => v)
            .ToList();

        var added = new List<LexemeEntry>();
        int skipped = 0;

        foreach (var val in valuesToSeed)
        {
            var tag = $"num:{val}";
            EnglishNumeralNames.TryGetValue(val, out var lemmaName);
            lemmaName ??= $"num_{val}";

            var existing = project.Lexemes.FirstOrDefault(l =>
                l.SemanticTags?.Any(t => string.Equals(t, tag, StringComparison.OrdinalIgnoreCase)) == true ||
                string.Equals(l.Lemma, lemmaName, StringComparison.OrdinalIgnoreCase));

            if (existing is not null && !overwriteExisting)
            {
                skipped++;
                continue;
            }

            var phones = DeterministicPhonotacticRoot(project, val + (seed % 17));
            var derived = PhonologyEngine.Derive(phones, project, pluginRules);
            var spelling = orth.Render(new[] { derived.SurfacePhones }, project).Text.ToLowerInvariant();

            if (existing is not null && overwriteExisting)
                project.Lexemes.Remove(existing);

            var entry = new LexemeEntry
            {
                Lemma = lemmaName,
                Pos = "NUM",
                UR = string.Join(" ", phones),
                Gloss = EnglishNumeralNames.TryGetValue(val, out var g) ? $"{g} ({val})" : val.ToString(),
                Etymology = $"Base-{b} numeral root ({val})",
                Spelling = string.IsNullOrWhiteSpace(spelling) ? null : spelling,
                SemanticTags = [tag]
            };
            project.Lexemes.Add(entry);
            added.Add(entry);
        }

        return new NumeralSeedResult(added, skipped);
    }
}
