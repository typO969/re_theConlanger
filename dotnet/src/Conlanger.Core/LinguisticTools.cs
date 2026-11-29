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
            if (existing is not null && !overwriteExisting)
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
        var cases = ConfigurableSyntaxGenerator.ResolveAlignmentCases(cfg.Alignment, hasObj);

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
        SyntaxNode? objNode = hasObj
            ? BuildNpNode("Obj", objLemma!, req.ObjectDetLemma, req.ObjectAdjLemma, req.ObjectNumber, cases.ObjCase, out var objPerson, out var objClass)
            : null;
        if (!hasObj)
        {
            objPerson = "3";
            objClass = null;
        }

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
        var vNode = new SyntaxNode("V", verbLex?.Lemma ?? verbLemma, verbFeats);

        var roles = new Dictionary<string, SyntaxNode> { ["V"] = vNode };
        if (mood != "Imp" && !(cfg.ProDrop && subjNode.Category == "PRON"))
            roles["S"] = subjNode;
        if (objNode is not null && !(cfg.ProDrop && objNode.Category == "PRON"))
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
        var slotSummary = $"Subj={subjLemma} ({req.SubjectNumber}), Verb={verbLemma} ({tense}/{mood}/{req.Voice}), Obj={objLemma ?? "(none)"}";

        return new PhraseCompositionResult(sentenceRes, igt, treeText, slotSummary);
    }
}
