import { FeatBundle, LanguageProjectState } from './types';
import {
  buildEngineFromState,
  formatInterlinearGloss,
  Morphology,
  normalizeSyntaxConfig,
} from './languageEngine';
import { RNG } from './rng';
import { exportShapedSvg, runShapingGraph, tokenizeRawInput } from './writingSystem';

function escMd(val: string | undefined): string {
  if (!val) return '';
  return val.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function escHtml(val: string | undefined): string {
  if (!val) return '';
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportGrammarSketchMarkdown(state: LanguageProjectState): string {
  const engine = buildEngineFromState(state);
  const cfg = normalizeSyntaxConfig(state.SyntaxConfig);
  const lines: string[] = [];

  lines.push(`# ${state.Name} — Unified Grammar & Dictionary Sketch`);
  lines.push('');
  lines.push(`*Generated ${new Date().toISOString().slice(0, 10)}*`);
  lines.push('');

  lines.push('## 1. Typological Profile & Pipeline');
  lines.push('');
  lines.push(`- **Word Order:** ${state.WordOrder}`);
  lines.push(`- **Default Clause Template:** ${state.ClauseTemplate}`);
  lines.push(`- **Morphosyntactic Alignment:** ${cfg.alignment}`);
  lines.push(`- **Noun Phrase Modifiers:** Det ${cfg.determinerOrder}, Adj ${cfg.adjectiveOrder}`);
  lines.push(`- **Adpositions / Questions:** ${cfg.adpositionType}, ${cfg.questionStrategy}`);
  lines.push(`- **Pro-Drop / Polypersonal / Passive:** ${cfg.proDrop ? 'Yes' : 'No'} / ${cfg.polypersonalAgreement ? 'Yes' : 'No'} / ${cfg.allowPassive ? 'Yes' : 'No'}`);
  lines.push(`- **Stress Pattern:** ${state.StressPattern}`);
  lines.push(`- **Writing System:** ${state.WritingSystem.name} (${state.WritingSystem.flowDirection}, ${Object.keys(state.WritingSystem.glyphs).length} glyphs)`);
  lines.push('');

  lines.push('## 2. Phonology & Syllable Structure');
  lines.push('');
  const cons = state.Phonemes.filter((p) => p.type === 'C').map((p) => `\`${p.symbol}\``);
  const vows = state.Phonemes.filter((p) => p.type === 'V').map((p) => `\`${p.symbol}\``);
  lines.push(`- **Consonants (${cons.length}):** ${cons.length > 0 ? cons.join(' ') : '(none)'}`);
  lines.push(`- **Vowels (${vows.length}):** ${vows.length > 0 ? vows.join(' ') : '(none)'}`);
  lines.push(`- **Syllable Templates:** ${state.SyllableTemplates.length > 0 ? state.SyllableTemplates.map((t) => `${t.pattern} (w=${t.weight})`).join(', ') : 'CV'}`);
  lines.push(`- **Max Clusters:** Onset ≤ ${state.Phonotactics.maxOnsetCluster}, Coda ≤ ${state.Phonotactics.maxCodaCluster}`);
  if (state.Phonotactics.forbiddenPatterns.length > 0) {
    lines.push(`- **Forbidden Patterns:** ${state.Phonotactics.forbiddenPatterns.map((p) => `\`${p}\``).join(', ')}`);
  }
  lines.push('');

  const activePhono = state.PhonologyRules.filter((r) => r.Enabled);
  if (activePhono.length > 0) {
    lines.push('### Active Phonological Rules');
    lines.push('');
    lines.push('| Rule | Process | Context | Condition |');
    lines.push('|---|---|---|---|');
    for (const r of activePhono) {
      const ctx = `${r.PrevPhone || '#'} _ ${r.NextPhone || '#'}`;
      lines.push(`| ${escMd(r.Name)} | \`${escMd(r.Target)} -> ${escMd(r.Replacement)}\` | \`${escMd(ctx)}\` | \`${escMd(r.Condition)}\` |`);
    }
    lines.push('');
  }

  lines.push('## 3. Morphology & Inflectional Affixes');
  lines.push('');
  const activeAffixes = state.Affixes.filter((a) => a.Enabled);
  if (activeAffixes.length === 0) {
    lines.push('*Isolating / analytic morphology (no active affixes).*');
    lines.push('');
  } else {
    lines.push('| Name | POS | Type | Feature | Form / Pattern | Condition |');
    lines.push('|---|---|---|---|---|---|');
    for (const a of activeAffixes) {
      const kind = Morphology.getEffectiveAffixType({ affixType: a.AffixType, isPrefix: a.IsPrefix });
      lines.push(`| ${escMd(a.Name)} | ${escMd(a.Pos)} | ${kind} | ${escMd(a.FeatureName)}=${escMd(a.FeatureValue)} | \`${escMd(a.Affix)}\` | \`${escMd(a.Condition)}\` |`);
    }
    lines.push('');
  }

  lines.push('## 4. Orthography');
  lines.push('');
  lines.push(`- **Capitalization Mode:** ${state.Capitalization}`);
  const activeOrth = state.OrthographyRules.filter((r) => r.Enabled);
  if (activeOrth.length > 0) {
    lines.push('');
    lines.push('| Phoneme | Grapheme | Left Context | Right Context |');
    lines.push('|---|---|---|---|');
    for (const o of activeOrth) {
      lines.push(`| \`${escMd(o.Phone)}\` | \`${escMd(o.Grapheme)}\` | \`${escMd(o.PrevContext ?? '')}\` | \`${escMd(o.NextContext ?? '')}\` |`);
    }
  }
  lines.push('');

  lines.push('## 5. Interlinear Sample Sentences');
  lines.push('');
  for (let i = 1; i <= 3; i++) {
    const gen = engine.generateSentence(new RNG(i * 17), {
      clauseType: state.ClauseTemplate,
      approxWords: 5,
    });
    const igt = formatInterlinearGloss(engine, gen.tree);
    lines.push(`### Sample ${i}: ${gen.written}`);
    lines.push('```text');
    lines.push(igt);
    lines.push('```');
    lines.push('');
  }

  lines.push(`## 6. Lexicon (${state.Lexemes.length} Entries)`);
  lines.push('');
  lines.push('| Lemma | POS | Gloss | UR | Surface | Written | Etymology / Notes |');
  lines.push('|---|---|---|---|---|---|---|');
  const sorted = [...state.Lexemes].sort((a, b) => a.Lemma.localeCompare(b.Lemma));
  for (const lex of sorted) {
    const urPhones = Morphology.splitPhones(lex.UR);
    const derived = engine.phonology.derive([
      { morpheme: { id: 'STEM', gloss: lex.Lemma, underlyingPhones: urPhones }, underlyingPhones: urPhones },
    ]);
    const written = engine.orthography.renderWordsWithTokens([
      { surface: derived.finalSurface, lemma: lex.Lemma, pos: lex.Pos, features: new FeatBundle([]), spelling: lex.Spelling, isIrregular: false },
    ]).text;
    const notes: string[] = [];
    if (lex.Etymology) notes.push(lex.Etymology);
    if (lex.ProtoUR) notes.push(`Proto: *${lex.ProtoUR}`);
    if (lex.LexClass) notes.push(`Class: ${lex.LexClass}`);
    if (lex.SemanticTags?.length) notes.push(`Tags: ${lex.SemanticTags.join(', ')}`);
    lines.push(
      `| ${escMd(lex.Lemma)} | ${escMd(lex.Pos)} | ${escMd(lex.Gloss)} | \`/${escMd(lex.UR)}/\` | \`[${escMd(derived.finalSurface)}]\` | **${escMd(written)}** | ${escMd(notes.join('; '))} |`
    );
  }

  return lines.join('\n');
}

export function exportGrammarSketchHtml(state: LanguageProjectState): string {
  const engine = buildEngineFromState(state);
  const cfg = normalizeSyntaxConfig(state.SyntaxConfig);

  const sample = engine.generateSentence(new RNG(7), { clauseType: state.ClauseTemplate, approxWords: 5 });
  const tokens = tokenizeRawInput(sample.written, Object.keys(state.WritingSystem.glyphs));
  const shaped = runShapingGraph(tokens, state.WritingSystem);
  const svg = exportShapedSvg(shaped, state.WritingSystem);

  const consHtml = state.Phonemes.filter((p) => p.type === 'C').map((p) => `<code>${escHtml(p.symbol)}</code>`).join(' ');
  const vowsHtml = state.Phonemes.filter((p) => p.type === 'V').map((p) => `<code>${escHtml(p.symbol)}</code>`).join(' ');

  const activeRules = state.PhonologyRules.filter((r) => r.Enabled);
  const phonoRows = activeRules
    .map((r) => {
      const ctx = `${r.PrevPhone || '#'} _ ${r.NextPhone || '#'}`;
      return `<tr><td>${escHtml(r.Name)}</td><td><code>${escHtml(r.Target)} → ${escHtml(r.Replacement)}</code></td><td><code>${escHtml(ctx)}</code></td><td><code>${escHtml(r.Condition)}</code></td></tr>`;
    })
    .join('');

  const activeAffixes = state.Affixes.filter((a) => a.Enabled);
  const affixRows = activeAffixes
    .map((a) => {
      const kind = Morphology.getEffectiveAffixType({ affixType: a.AffixType, isPrefix: a.IsPrefix });
      return `<tr><td>${escHtml(a.Name)}</td><td>${escHtml(a.Pos)}</td><td>${kind}</td><td>${escHtml(a.FeatureName)}=${escHtml(a.FeatureValue)}</td><td><code>${escHtml(a.Affix)}</code></td><td><code>${escHtml(a.Condition)}</code></td></tr>`;
    })
    .join('');

  const exampleBlocks = [1, 2, 3]
    .map((i) => {
      const gen = engine.generateSentence(new RNG(i * 17), { clauseType: state.ClauseTemplate, approxWords: 5 });
      const igt = formatInterlinearGloss(engine, gen.tree);
      return `<p><strong>Example ${i}:</strong> ${escHtml(gen.written)}</p><pre>${escHtml(igt)}</pre>`;
    })
    .join('');

  const sorted = [...state.Lexemes].sort((a, b) => a.Lemma.localeCompare(b.Lemma));
  const lexRows = sorted
    .map((lex) => {
      const urPhones = Morphology.splitPhones(lex.UR);
      const derived = engine.phonology.derive([
        { morpheme: { id: 'STEM', gloss: lex.Lemma, underlyingPhones: urPhones }, underlyingPhones: urPhones },
      ]);
      const written = engine.orthography.renderWordsWithTokens([
        { surface: derived.finalSurface, lemma: lex.Lemma, pos: lex.Pos, features: new FeatBundle([]), spelling: lex.Spelling, isIrregular: false },
      ]).text;
      const notes: string[] = [];
      if (lex.Etymology) notes.push(lex.Etymology);
      if (lex.ProtoUR) notes.push(`Proto: *${lex.ProtoUR}`);
      if (lex.LexClass) notes.push(`Class: ${lex.LexClass}`);
      if (lex.SemanticTags?.length) notes.push(`Tags: ${lex.SemanticTags.join(', ')}`);
      return `<tr><td>${escHtml(lex.Lemma)}</td><td>${escHtml(lex.Pos)}</td><td>${escHtml(lex.Gloss)}</td><td><code>/${escHtml(lex.UR)}/</code></td><td><code>[${escHtml(derived.finalSurface)}]</code></td><td><strong>${escHtml(written)}</strong></td><td>${escHtml(notes.join('; '))}</td></tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escHtml(state.Name)} — Grammar &amp; Dictionary Sketch</title>
<style>
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:960px;margin:32px auto;padding:0 20px;color:#0f172a;line-height:1.5}
h1{font-size:28px;border-bottom:2px solid #0f172a;padding-bottom:8px;margin-bottom:6px}
h2{font-size:18px;margin-top:28px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;color:#1e293b}
table{width:100%;border-collapse:collapse;margin:10px 0 18px;font-size:13px}
th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;vertical-align:top}
th{background:#f1f5f9;font-weight:600}
code,pre{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px}
code{padding:1px 4px;font-size:12px} pre{padding:10px;overflow-x:auto;font-size:12px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin:10px 0}
.card{background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:8px 12px;font-size:13px}
.svgbox{border:1px solid #cbd5e1;border-radius:6px;padding:12px;background:#fff;overflow-x:auto;margin:10px 0}
@media print{body{margin:12px;max-width:none}}
</style>
</head>
<body>
<h1>${escHtml(state.Name)} — Grammar &amp; Dictionary Sketch</h1>
<p style="color:#475569;font-size:13px">Generated ${new Date().toISOString().slice(0, 10)} • Word Order: <strong>${state.WordOrder}</strong> • Alignment: <strong>${cfg.alignment}</strong> • Script: <strong>${escHtml(state.WritingSystem.name)}</strong></p>

<h2>1. Typological Overview</h2>
<div class="grid">
  <div class="card"><strong>Clause &amp; Order</strong><br/>${state.WordOrder} (${state.ClauseTemplate})<br/>Adposition: ${cfg.adpositionType}<br/>Questions: ${cfg.questionStrategy}</div>
  <div class="card"><strong>NP Modifiers</strong><br/>Determiner: ${cfg.determinerOrder}<br/>Adjective: ${cfg.adjectiveOrder}<br/>Stress: ${state.StressPattern}</div>
  <div class="card"><strong>Morphosyntax</strong><br/>Pro-Drop: ${cfg.proDrop ? 'Yes' : 'No'}<br/>Polypersonal: ${cfg.polypersonalAgreement ? 'Yes' : 'No'}<br/>Passive: ${cfg.allowPassive ? 'Yes' : 'No'}</div>
</div>

<h2>2. Phonology &amp; Syllable Structure</h2>
<p><strong>Consonants:</strong> ${consHtml || '(none)'}</p>
<p><strong>Vowels:</strong> ${vowsHtml || '(none)'}</p>
<p><strong>Syllable Templates:</strong> ${state.SyllableTemplates.map((t) => `${escHtml(t.pattern)} (w=${t.weight})`).join(', ') || 'CV'}</p>
${activeRules.length > 0 ? `<table><thead><tr><th>Rule</th><th>Process</th><th>Context</th><th>Condition</th></tr></thead><tbody>${phonoRows}</tbody></table>` : ''}

<h2>3. Morphology &amp; Affixes</h2>
${activeAffixes.length > 0 ? `<table><thead><tr><th>Name</th><th>POS</th><th>Kind</th><th>Feature</th><th>Pattern</th><th>Condition</th></tr></thead><tbody>${affixRows}</tbody></table>` : '<p><em>No active inflectional affixes.</em></p>'}

<h2>4. Writing System &amp; Interlinear Examples</h2>
<p><strong>Sample Output:</strong> ${escHtml(sample.written)}</p>
<div class="svgbox">${svg}</div>
${exampleBlocks}

<h2>5. Lexicon (${state.Lexemes.length} Entries)</h2>
<table><thead><tr><th>Lemma</th><th>POS</th><th>Gloss</th><th>UR</th><th>Surface</th><th>Written</th><th>Etymology / Notes</th></tr></thead><tbody>${lexRows}</tbody></table>
</body>
</html>`;
}
