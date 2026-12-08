using System.Net;
using System.Text;
using Conlanger.SDK;

namespace Conlanger.Core;

public static class SketchExporter
{
    private static string EscMd(string? val) =>
        string.IsNullOrWhiteSpace(val) ? "" : val.Replace("|", "\\|").Replace("\r", " ").Replace("\n", " ");

    private static string EscHtml(string? val) =>
        string.IsNullOrWhiteSpace(val) ? "" : WebUtility.HtmlEncode(val);

    public static string ExportMarkdown(LanguageProject project, PipelineRegistry? registry = null)
    {
        var reg = registry ?? PipelineRegistry.CreateDefaultWithPlugins();
        var engine = new LangEngine(reg);
        var cfg = project.SyntaxConfig ?? new SyntaxConfig();
        var sb = new StringBuilder();

        sb.AppendLine($"# {project.Name} — Unified Grammar & Dictionary Sketch");
        sb.AppendLine();
        sb.AppendLine($"*Generated {DateTime.UtcNow:yyyy-MM-dd}*");
        sb.AppendLine();

        // 1. Typology & Overview
        sb.AppendLine("## 1. Typological Profile & Pipeline");
        sb.AppendLine();
        sb.AppendLine($"- **Word Order:** {project.WordOrder}");
        sb.AppendLine($"- **Default Clause Template:** {project.ClauseTemplate}");
        sb.AppendLine($"- **Morphosyntactic Alignment:** {cfg.Alignment}");
        sb.AppendLine($"- **Noun Phrase Modifiers:** Det {cfg.DeterminerOrder}, Adj {cfg.AdjectiveOrder}");
        sb.AppendLine($"- **Adpositions / Questions:** {cfg.AdpositionType}, {cfg.QuestionStrategy}");
        sb.AppendLine($"- **Pro-Drop / Polypersonal / Passive:** {(cfg.ProDrop ? "Yes" : "No")} / {(cfg.PolypersonalAgreement ? "Yes" : "No")} / {(cfg.AllowPassive ? "Yes" : "No")}");
        sb.AppendLine($"- **Stress Pattern:** {project.StressPattern}");
        sb.AppendLine($"- **Writing System:** {project.WritingSystem.Name} ({project.WritingSystem.FlowDirection}, {project.WritingSystem.Glyphs.Count} glyphs)");
        sb.AppendLine();

        // 2. Phonology & Phonotactics
        sb.AppendLine("## 2. Phonology & Syllable Structure");
        sb.AppendLine();
        var cons = project.Phonemes.Where(p => p.Type == "C").Select(p => $"`{p.Symbol}`").ToList();
        var vows = project.Phonemes.Where(p => p.Type == "V").Select(p => $"`{p.Symbol}`").ToList();
        sb.AppendLine($"- **Consonants ({cons.Count}):** {(cons.Count > 0 ? string.Join(" ", cons) : "(none)")}");
        sb.AppendLine($"- **Vowels ({vows.Count}):** {(vows.Count > 0 ? string.Join(" ", vows) : "(none)")}");
        sb.AppendLine($"- **Syllable Templates:** {(project.SyllableTemplates.Count > 0 ? string.Join(", ", project.SyllableTemplates.Select(t => $"{t.Pattern} (w={t.Weight})")) : "CV")}");
        sb.AppendLine($"- **Max Clusters:** Onset ≤ {project.Phonotactics.MaxOnsetCluster}, Coda ≤ {project.Phonotactics.MaxCodaCluster}");
        if (project.Phonotactics.ForbiddenPatterns.Count > 0)
            sb.AppendLine($"- **Forbidden Patterns:** {string.Join(", ", project.Phonotactics.ForbiddenPatterns.Select(p => $"`{p}`"))}");
        sb.AppendLine();

        var activePhonoRules = project.PhonologyRules.Where(r => r.Enabled).ToList();
        if (activePhonoRules.Count > 0)
        {
            sb.AppendLine("### Active Phonological Rules");
            sb.AppendLine();
            sb.AppendLine("| Rule | Process | Context | Condition |");
            sb.AppendLine("|---|---|---|---|");
            foreach (var r in activePhonoRules)
            {
                var ctx = $"{(string.IsNullOrEmpty(r.PrevPhone) ? "#" : r.PrevPhone)} _ {(string.IsNullOrEmpty(r.NextPhone) ? "#" : r.NextPhone)}";
                sb.AppendLine($"| {EscMd(r.Name)} | `{EscMd(r.Target)} -> {EscMd(r.Replacement)}` | `{EscMd(ctx)}` | `{EscMd(r.Condition)}` |");
            }
            sb.AppendLine();
        }

        // 3. Morphology
        sb.AppendLine("## 3. Morphology & Inflectional Affixes");
        sb.AppendLine();
        var activeAffixes = project.Affixes.Where(a => a.Enabled).ToList();
        if (activeAffixes.Count == 0)
        {
            sb.AppendLine("*Isolating / analytic morphology (no active affixes).*");
            sb.AppendLine();
        }
        else
        {
            sb.AppendLine("| Name | POS | Type | Feature | Form / Pattern | Condition |");
            sb.AppendLine("|---|---|---|---|---|---|");
            foreach (var a in activeAffixes)
            {
            sb.AppendLine($"| {EscMd(a.Name)} | {EscMd(a.Pos)} | {a.EffectiveAffixType} | {EscMd(a.FeatureName)}={EscMd(a.FeatureValue)} | `{EscMd(a.Affix)}` | `{EscMd(a.Condition)}` |");
            }
            sb.AppendLine();
        }

        var inflectedSamples = project.Lexemes
            .Select(l => (Lex: l, Rows: ParadigmExporter.BuildLexemeParadigm(project, l, reg)))
            .Where(x => x.Rows.Count > 1)
            .Take(4)
            .ToList();
        if (inflectedSamples.Count > 0)
        {
            sb.AppendLine("### Sample Inflectional Paradigms");
            sb.AppendLine();
            foreach (var (lex, rows) in inflectedSamples)
            {
                sb.AppendLine($"**`{lex.Lemma}` ({lex.Pos}){(string.IsNullOrWhiteSpace(lex.Gloss) ? "" : $" — \"{lex.Gloss}\"")}**");
                sb.AppendLine();
                sb.AppendLine("| Features | UR | SR | Orthography | Origin |");
                sb.AppendLine("|---|---|---|---|---|");
                foreach (var r in rows.Take(8))
                    sb.AppendLine($"| {EscMd(r.FeatureCombo)} | `/{EscMd(r.UnderlyingForm)}/` | `[{EscMd(r.SurfaceForm)}]` | **{EscMd(r.Orthography)}** | {r.Origin} |");
                sb.AppendLine();
            }
        }

        // 4. Numeral & Counting System
        var numCfg = project.NumeralConfig ?? new NumeralConfig();
        sb.AppendLine("## 4. Numeral & Counting System");
        sb.AppendLine();
        string subLabel = numCfg.SubBase >= 2 && numCfg.SubBase < numCfg.Base ? $" (sub-base {numCfg.SubBase})" : "";
        sb.AppendLine($"- **Base & Order:** Base-{numCfg.Base}{subLabel} ({numCfg.Order})");
        sb.AppendLine($"- **Linkers / Ordinals / Classifier:** Additive `{numCfg.AdditiveLinker}`, Multiplier `{numCfg.MultiplierLinker}`, Ordinal `{numCfg.OrdinalPrefix}_{numCfg.OrdinalSuffix}`, Classifier `{numCfg.Classifier}`");
        sb.AppendLine();
        var numSampleValues = new[] { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, numCfg.Base, numCfg.Base + 1, numCfg.Base * numCfg.Base }
            .Where(v => v <= 9999)
            .ToArray();
        var numSamples = NumeralTools.GenerateNumeralTable(
            project,
            numSampleValues,
            ordinal: false,
            registry: reg);
        sb.AppendLine("| Value | Breakdown | Surface (SR) | Written |");
        sb.AppendLine("|---|---|---|---|");
        foreach (var n in numSamples)
            sb.AppendLine($"| {n.Value} | {EscMd(n.GlossBreakdown)} | `[{EscMd(n.SurfaceForm)}]` | **{EscMd(n.Written)}** |");
        sb.AppendLine();

        // 5. Orthography
        sb.AppendLine("## 5. Orthography");
        sb.AppendLine();
        sb.AppendLine($"- **Capitalization Mode:** {project.Capitalization}");
        var activeOrth = project.OrthographyRules.Where(r => r.Enabled).ToList();
        if (activeOrth.Count > 0)
        {
            sb.AppendLine();
            sb.AppendLine("| Phoneme | Grapheme | Left Context | Right Context |");
            sb.AppendLine("|---|---|---|---|");
            foreach (var o in activeOrth)
                sb.AppendLine($"| `{EscMd(o.Phone)}` | `{EscMd(o.Grapheme)}` | `{EscMd(o.PrevContext)}` | `{EscMd(o.NextContext)}` |");
        }
        sb.AppendLine();

        // 6. Sample Sentences
        sb.AppendLine("## 6. Interlinear Sample Sentences");
        sb.AppendLine();
        for (int i = 1; i <= 3; i++)
        {
            var res = engine.GenerateSentence(project, seed: i * 17, approxWords: 5);
            var igt = LangEngine.FormatInterlinearGloss(engine, res.Tree, project);
            sb.AppendLine($"### Sample {i}: {res.Written}");
            sb.AppendLine("```text");
            sb.AppendLine(igt);
            sb.AppendLine("```");
            sb.AppendLine();
        }

        // 7. Lexicon / Dictionary
        var morph = engine.ResolveMorphology(project);
        var orth = engine.ResolveOrthography(project);
        var pluginRules = engine.ResolvePluginRules(project);

        sb.AppendLine($"## 7. Lexicon ({project.Lexemes.Count} Entries)");
        sb.AppendLine();
        sb.AppendLine("| Lemma | POS | Gloss | UR | Surface | Written | Etymology / Notes |");
        sb.AppendLine("|---|---|---|---|---|---|---|");
        foreach (var lex in project.Lexemes.OrderBy(l => l.Lemma, StringComparer.OrdinalIgnoreCase))
        {
            var urPhones = MorphologyEngine.SplitPhones(lex.UR);
            var derived = PhonologyEngine.Derive(urPhones, project, pluginRules);
            var ctx = new RealizedWordContext(derived.SurfacePhones, lex.Lemma, lex.Pos, Array.Empty<Feat>(), lex.Spelling, false);
            var written = orth.RenderWords(new[] { ctx }, project).Text;
            var notes = new List<string>();
            if (!string.IsNullOrWhiteSpace(lex.Etymology)) notes.Add(lex.Etymology!);
            if (!string.IsNullOrWhiteSpace(lex.ProtoUR)) notes.Add($"Proto: *{lex.ProtoUR}");
            if (!string.IsNullOrWhiteSpace(lex.LexClass)) notes.Add($"Class: {lex.LexClass}");
            if (lex.SemanticTags is { Count: > 0 }) notes.Add($"Tags: {string.Join(", ", lex.SemanticTags)}");

            sb.AppendLine($"| {EscMd(lex.Lemma)} | {EscMd(lex.Pos)} | {EscMd(lex.Gloss)} | `/{EscMd(lex.UR)}/` | `[{EscMd(string.Join(" ", derived.SurfacePhones))}]` | **{EscMd(written)}** | {EscMd(string.Join("; ", notes))} |");
        }

        _ = morph;
        return sb.ToString();
    }

    public static string ExportPrintableHtml(LanguageProject project, PipelineRegistry? registry = null, bool embedFonts = true)
    {
        var reg = registry ?? PipelineRegistry.CreateDefaultWithPlugins();
        var engine = new LangEngine(reg);
        var cfg = project.SyntaxConfig ?? new SyntaxConfig();
        var numCfg = project.NumeralConfig ?? new NumeralConfig();
        var pluginRules = engine.ResolvePluginRules(project);
        var orth = engine.ResolveOrthography(project);

        var sampleSentence = engine.GenerateSentence(project, seed: 7, approxWords: 5);
        var tokens = WritingSystemEngine.TokenizeRawInput(sampleSentence.Written, project.WritingSystem.Glyphs.Keys);
        var shaped = WritingSystemEngine.RunShapingGraph(tokens, project.WritingSystem);
        var svg = WritingSystemEngine.ExportShapedSvg(shaped, project.WritingSystem);
        var compiledFont = embedFonts ? FontCompiler.CompileToTrueType(project.WritingSystem, project.Name) : null;
        string fontBase64 = compiledFont is not null ? Convert.ToBase64String(compiledFont.Bytes) : "";
        string scriptDir = project.WritingSystem.FlowDirection == FlowDirection.RTL ? "rtl" : "ltr";

        var sb = new StringBuilder();
        sb.AppendLine("<!DOCTYPE html>");
        sb.AppendLine("<html lang=\"en\"><head><meta charset=\"utf-8\" />");
        sb.AppendLine($"<title>{EscHtml(project.Name)} — Grammar &amp; Dictionary Sketch</title>");
        sb.AppendLine("<style>");
        if (!string.IsNullOrEmpty(fontBase64))
            sb.AppendLine($"@font-face{{font-family:'ConlangerScript';src:url('data:font/ttf;base64,{fontBase64}') format('truetype');font-weight:normal;font-style:normal;}}");
        sb.AppendLine("body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:960px;margin:32px auto;padding:0 20px;color:#0f172a;line-height:1.5}");
        sb.AppendLine("h1{font-size:28px;border-bottom:2px solid #0f172a;padding-bottom:8px;margin-bottom:6px}");
        sb.AppendLine("h2{font-size:18px;margin-top:28px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;color:#1e293b}");
        sb.AppendLine("h3{font-size:15px;margin-top:16px;color:#334155}");
        sb.AppendLine("table{width:100%;border-collapse:collapse;margin:10px 0 18px;font-size:13px}");
        sb.AppendLine("th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;vertical-align:top}");
        sb.AppendLine("th{background:#f1f5f9;font-weight:600}");
        sb.AppendLine("code,pre{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px}");
        sb.AppendLine("code{padding:1px 4px;font-size:12px} pre{padding:10px;overflow-x:auto;font-size:12px}");
        sb.AppendLine(".grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin:10px 0}");
        sb.AppendLine(".card{background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:8px 12px;font-size:13px}");
        sb.AppendLine(".svgbox{border:1px solid #cbd5e1;border-radius:6px;padding:12px;background:#fff;overflow-x:auto;margin:10px 0}");
        sb.AppendLine(".script-font{font-family:'ConlangerScript',system-ui,sans-serif;font-feature-settings:\"liga\" 1,\"kern\" 1;font-size:1.25em;line-height:1.45;color:#1e1b4b}");
        sb.AppendLine(".specimen{border:1px solid #cbd5e1;border-radius:6px;padding:12px 14px;background:#f8fafc;margin:10px 0}");
        sb.AppendLine("@media print{body{margin:12px;max-width:none}}");
        sb.AppendLine("</style></head><body>");

        sb.AppendLine($"<h1>{EscHtml(project.Name)} — Grammar &amp; Dictionary Sketch</h1>");
        sb.AppendLine($"<p style=\"color:#475569;font-size:13px\">Generated {DateTime.UtcNow:yyyy-MM-dd} • Word Order: <strong>{project.WordOrder}</strong> • Alignment: <strong>{cfg.Alignment}</strong> • Script: <strong>{EscHtml(project.WritingSystem.Name)}</strong></p>");

        sb.AppendLine("<h2>1. Typological Overview</h2><div class=\"grid\">");
        sb.AppendLine($"<div class=\"card\"><strong>Clause &amp; Order</strong><br/>{project.WordOrder} ({project.ClauseTemplate})<br/>Adposition: {cfg.AdpositionType}<br/>Questions: {cfg.QuestionStrategy}</div>");
        sb.AppendLine($"<div class=\"card\"><strong>NP Modifiers</strong><br/>Determiner: {cfg.DeterminerOrder}<br/>Adjective: {cfg.AdjectiveOrder}<br/>Stress: {project.StressPattern}</div>");
        sb.AppendLine($"<div class=\"card\"><strong>Morphosyntax</strong><br/>Pro-Drop: {(cfg.ProDrop ? "Yes" : "No")}<br/>Polypersonal: {(cfg.PolypersonalAgreement ? "Yes" : "No")}<br/>Passive: {(cfg.AllowPassive ? "Yes" : "No")}</div>");
        sb.AppendLine("</div>");

        sb.AppendLine("<h2>2. Phonology &amp; Syllable Structure</h2>");
        sb.AppendLine($"<p><strong>Consonants:</strong> {string.Join(" ", project.Phonemes.Where(p => p.Type == "C").Select(p => $"<code>{EscHtml(p.Symbol)}</code>"))}</p>");
        sb.AppendLine($"<p><strong>Vowels:</strong> {string.Join(" ", project.Phonemes.Where(p => p.Type == "V").Select(p => $"<code>{EscHtml(p.Symbol)}</code>"))}</p>");
        sb.AppendLine($"<p><strong>Syllable Templates:</strong> {string.Join(", ", project.SyllableTemplates.Select(t => $"{EscHtml(t.Pattern)} (w={t.Weight})"))}</p>");

        var activeRules = project.PhonologyRules.Where(r => r.Enabled).ToList();
        if (activeRules.Count > 0)
        {
            sb.AppendLine("<table><thead><tr><th>Rule</th><th>Process</th><th>Context</th><th>Condition</th></tr></thead><tbody>");
            foreach (var r in activeRules)
            {
                var ctx = $"{(string.IsNullOrEmpty(r.PrevPhone) ? "#" : r.PrevPhone)} _ {(string.IsNullOrEmpty(r.NextPhone) ? "#" : r.NextPhone)}";
                sb.AppendLine($"<tr><td>{EscHtml(r.Name)}</td><td><code>{EscHtml(r.Target)} → {EscHtml(r.Replacement)}</code></td><td><code>{EscHtml(ctx)}</code></td><td><code>{EscHtml(r.Condition)}</code></td></tr>");
            }
            sb.AppendLine("</tbody></table>");
        }

        sb.AppendLine("<h2>3. Morphology, Affixes &amp; Sample Paradigms</h2>");
        var activeAffixes = project.Affixes.Where(a => a.Enabled).ToList();
        if (activeAffixes.Count > 0)
        {
            sb.AppendLine("<table><thead><tr><th>Name</th><th>POS</th><th>Kind</th><th>Feature</th><th>Pattern</th><th>Condition</th></tr></thead><tbody>");
            foreach (var a in activeAffixes)
            {
                sb.AppendLine($"<tr><td>{EscHtml(a.Name)}</td><td>{EscHtml(a.Pos)}</td><td>{a.EffectiveAffixType}</td><td>{EscHtml(a.FeatureName)}={EscHtml(a.FeatureValue)}</td><td><code>{EscHtml(a.Affix)}</code></td><td><code>{EscHtml(a.Condition)}</code></td></tr>");
            }
            sb.AppendLine("</tbody></table>");
        }
        else
        {
            sb.AppendLine("<p><em>No active inflectional affixes.</em></p>");
        }

        var inflectedSamplesHtml = project.Lexemes
            .Select(l => (Lex: l, Rows: ParadigmExporter.BuildLexemeParadigm(project, l, reg)))
            .Where(x => x.Rows.Count > 1)
            .Take(4)
            .ToList();
        foreach (var (lex, rows) in inflectedSamplesHtml)
        {
            sb.AppendLine($"<h3><code>{EscHtml(lex.Lemma)}</code> ({EscHtml(lex.Pos)})</h3>");
            sb.AppendLine("<table><thead><tr><th>Features</th><th>UR</th><th>SR</th><th>Orthography</th><th>Origin</th></tr></thead><tbody>");
            foreach (var r in rows.Take(8))
                sb.AppendLine($"<tr><td>{EscHtml(r.FeatureCombo)}</td><td><code>/{EscHtml(r.UnderlyingForm)}/</code></td><td><code>[{EscHtml(r.SurfaceForm)}]</code></td><td><strong>{EscHtml(r.Orthography)}</strong></td><td>{r.Origin}</td></tr>");
            sb.AppendLine("</tbody></table>");
        }

        string htmlSubLabel = numCfg.SubBase >= 2 && numCfg.SubBase < numCfg.Base ? $", sub-base {numCfg.SubBase}" : "";
        sb.AppendLine($"<h2>4. Numeral &amp; Counting System (Base-{numCfg.Base}{htmlSubLabel}, {numCfg.Order})</h2>");
        var htmlNumSampleValues = new[] { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, numCfg.Base, numCfg.Base + 1, numCfg.Base * numCfg.Base }
            .Where(v => v <= 9999)
            .ToArray();
        var htmlNumSamples = NumeralTools.GenerateNumeralTable(
            project,
            htmlNumSampleValues,
            ordinal: false,
            registry: reg);
        sb.AppendLine("<table><thead><tr><th>Value</th><th>Breakdown</th><th>Surface (SR)</th><th>Written</th></tr></thead><tbody>");
        foreach (var n in htmlNumSamples)
            sb.AppendLine($"<tr><td>{n.Value}</td><td>{EscHtml(n.GlossBreakdown)}</td><td><code>[{EscHtml(n.SurfaceForm)}]</code></td><td><strong>{EscHtml(n.Written)}</strong> <span class=\"script-font\" dir=\"{scriptDir}\">{EscHtml(n.Written)}</span></td></tr>");
        sb.AppendLine("</tbody></table>");

        sb.AppendLine("<h2>5. Writing System &amp; Interlinear Examples</h2>");
        sb.AppendLine($"<p><strong>Sample Output:</strong> {EscHtml(sampleSentence.Written)}</p>");
        sb.AppendLine($"<div class=\"svgbox\">{svg}</div>");
        if (compiledFont is not null)
        {
            sb.AppendLine("<div class=\"specimen\">");
            sb.AppendLine($"  <div style=\"font-size:12px;color:#475569;margin-bottom:4px\"><strong>Embedded OpenType Font Specimen</strong> ({compiledFont.GlyphCount} glyphs • {compiledFont.LigatureCount} ligatures • {compiledFont.ContextualVariantCount} init/medi/fina • {compiledFont.KerningPairCount} kern pairs):</div>");
            sb.AppendLine($"  <div class=\"script-font\" dir=\"{scriptDir}\" style=\"font-size:24px\">{EscHtml(sampleSentence.Written)}</div>");
            sb.AppendLine("</div>");
        }
        for (int i = 1; i <= 3; i++)
        {
            var res = engine.GenerateSentence(project, seed: i * 17, approxWords: 5);
            var igt = LangEngine.FormatInterlinearGloss(engine, res.Tree, project);
            sb.AppendLine($"<p><strong>Example {i}:</strong> {EscHtml(res.Written)} &nbsp; <span class=\"script-font\" dir=\"{scriptDir}\">{EscHtml(res.Written)}</span></p><pre>{EscHtml(igt)}</pre>");
        }

        sb.AppendLine($"<h2>6. Lexicon ({project.Lexemes.Count} Entries)</h2>");
        sb.AppendLine("<table><thead><tr><th>Lemma</th><th>POS</th><th>Gloss</th><th>UR</th><th>Surface</th><th>Written</th><th>Etymology / Notes</th></tr></thead><tbody>");
        foreach (var lex in project.Lexemes.OrderBy(l => l.Lemma, StringComparer.OrdinalIgnoreCase))
        {
            var urPhones = MorphologyEngine.SplitPhones(lex.UR);
            var derived = PhonologyEngine.Derive(urPhones, project, pluginRules);
            var ctx = new RealizedWordContext(derived.SurfacePhones, lex.Lemma, lex.Pos, Array.Empty<Feat>(), lex.Spelling, false);
            var written = orth.RenderWords(new[] { ctx }, project).Text;
            var notes = new List<string>();
            if (!string.IsNullOrWhiteSpace(lex.Etymology)) notes.Add(lex.Etymology!);
            if (!string.IsNullOrWhiteSpace(lex.ProtoUR)) notes.Add($"Proto: *{lex.ProtoUR}");
            if (!string.IsNullOrWhiteSpace(lex.LexClass)) notes.Add($"Class: {lex.LexClass}");
            if (lex.SemanticTags is { Count: > 0 }) notes.Add($"Tags: {string.Join(", ", lex.SemanticTags)}");

            sb.AppendLine($"<tr><td>{EscHtml(lex.Lemma)}</td><td>{EscHtml(lex.Pos)}</td><td>{EscHtml(lex.Gloss)}</td><td><code>/{EscHtml(lex.UR)}/</code></td><td><code>[{EscHtml(string.Join(" ", derived.SurfacePhones))}]</code></td><td><strong>{EscHtml(written)}</strong><br/><span class=\"script-font\" dir=\"{scriptDir}\">{EscHtml(written)}</span></td><td>{EscHtml(string.Join("; ", notes))}</td></tr>");
        }
        sb.AppendLine("</tbody></table></body></html>");
        return sb.ToString();
    }
}
