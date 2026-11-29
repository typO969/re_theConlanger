import React, { useMemo, useState } from 'react';
import { FeatBundle, LanguageProjectState } from '../core/types';
import {
  buildEngineFromState,
  formatInterlinearGloss,
  formatSyntaxTree,
  Morphology,
  SyntaxNode,
} from '../core/languageEngine';
import { RNG } from '../core/rng';
import { speakIpaSequence } from '../core/audioPreview';

interface InspectorsTabProps {
  state: LanguageProjectState;
}

export const InspectorsTab: React.FC<InspectorsTabProps> = ({ state }) => {
  const lexemeIds = useMemo(
    () => [...state.Lexemes].sort((a, b) => a.Lemma.localeCompare(b.Lemma)).map((l) => l.Lemma),
    [state.Lexemes]
  );

  const [selectedLexeme, setSelectedLexeme] = useState<string>('person');
  const [refreshTick, setRefreshTick] = useState(0);

  const activeLexeme = lexemeIds.includes(selectedLexeme)
    ? selectedLexeme
    : (lexemeIds[0] ?? 'person');

  const { lexemeInspector, syntaxTreeInspector, phonologyTraceInspector, paradigmRows } = useMemo(() => {
    void refreshTick;
    const engine = buildEngineFromState(state);
    const lex = engine.morphology.lexicon.resolve(activeLexeme);
    const ur = lex.rootPhones.UR ?? lex.lemma;

    const baseFeats: Array<{ name: string; value: string }> = lex.lexClass
      ? [{ name: 'Class', value: lex.lexClass }]
      : [];
    const pres = engine.morphology.realizeForPreview(lex.lemma, lex.pos, new FeatBundle(baseFeats));
    const past = engine.morphology.realizeForPreview(
      lex.lemma,
      lex.pos,
      new FeatBundle([...baseFeats, { name: 'Tense', value: 'Past' }])
    );
    const plural = engine.morphology.realizeForPreview(
      lex.lemma,
      lex.pos,
      new FeatBundle([...baseFeats, { name: 'Number', value: 'Pl' }])
    );
    const acc = engine.morphology.realizeForPreview(
      lex.lemma,
      lex.pos,
      new FeatBundle([...baseFeats, { name: 'Case', value: 'Acc' }])
    );
    const sg3 = engine.morphology.realizeForPreview(
      lex.lemma,
      lex.pos,
      new FeatBundle([
        ...baseFeats,
        { name: 'Person', value: '3' },
        { name: 'Number', value: 'Sing' },
        { name: 'Tense', value: 'Pres' },
        { name: 'Agreement', value: '3sg' },
      ])
    );
    const orthPres = engine.orthography.render(pres.replace(/\s+/g, ''));
    const irregSummary = lex.irregulars
      ? Object.entries(lex.irregulars)
          .map(([k, v]) => `${k}=${v}`)
          .join('; ')
      : '(none)';

    const lexText = [
      `Lemma: ${lex.lemma}`,
      `POS: ${lex.pos}`,
      `Gloss: ${lex.gloss ?? '(none)'}`,
      `Etymology: ${lex.etymology ?? '(none)'}`,
      `Class: ${lex.lexClass ?? '(none)'}`,
      `UR: ${ur}`,
      `Spelling: ${lex.spelling ?? '(rule-driven)'}`,
      `Irregulars: ${irregSummary}`,
      `SR(Pres): ${pres}`,
      `SR(3sg): ${sg3}`,
      `SR(Past): ${past}`,
      `SR(Plural): ${plural}`,
      `SR(Acc): ${acc}`,
      `Orth(Pres): ${orthPres}`,
    ].join('\n');

    const tree = engine.syntax.realize(
      { clauseType: state.ClauseTemplate, approxWords: 6, constraints: { Tense: 'Past' } },
      new RNG(3)
    );
    const treeText = `${formatSyntaxTree(tree.root, 0, true)}\n\n-- Interlinear Gloss (IGT) --\n${formatInterlinearGloss(engine, tree)}`;

    const urPhones = Morphology.splitPhones(ur);
    const derived = engine.phonology.derive([
      {
        morpheme: { id: 'STEM', gloss: lex.lemma, underlyingPhones: urPhones },
        underlyingPhones: urPhones,
      },
    ]);
    const syls = derived.syllables
      .map((s) => `[${s.onset.join('')}|${s.nucleus.join('')}|${s.coda.join('')}]`)
      .join(' . ');
    const traceText = [
      ...derived.steps.map((s) => `${s.label}: ${s.value}`),
      `Syllabified: ${syls}`,
    ].join('\n');

    const paradigmRows: Array<{
      featureCombo: string;
      ur: string;
      sr: string;
      orthography: string;
      origin: 'Irregular' | 'Regular';
    }> = [];
    const seenCombos = new Set<string>();
    const activePosAffixes = state.Affixes.filter(
      (a) =>
        a.Enabled &&
        a.Pos.toLowerCase() === lex.pos.toLowerCase() &&
        a.FeatureName.trim() &&
        a.FeatureValue.trim()
    );

    const axesMap = new Map<string, string[]>();
    for (const afx of activePosAffixes) {
      const name = afx.FeatureName.trim();
      const val = afx.FeatureValue.trim();
      const existing = axesMap.get(name) ?? [];
      if (!existing.some((v) => v.toLowerCase() === val.toLowerCase()) && existing.length < 4) {
        existing.push(val);
        axesMap.set(name, existing);
      }
    }
    const axes = Array.from(axesMap.entries()).slice(0, 3);
    let featureSets: Array<Array<{ name: string; value: string }>> = [[]];
    for (const [axisName, values] of axes) {
      const expanded: Array<Array<{ name: string; value: string }>> = [];
      for (const existingSet of featureSets) {
        expanded.push(existingSet);
        for (const val of values) {
          if (expanded.length >= 24) break;
          expanded.push([...existingSet, { name: axisName, value: val }]);
        }
        if (expanded.length >= 24) break;
      }
      featureSets = expanded;
    }

    const pushRow = (label: string, extraFeats: Array<{ name: string; value: string }>) => {
      const key = label.toLowerCase();
      if (seenCombos.has(key)) return;
      seenCombos.add(key);
      const bundle = new FeatBundle([...baseFeats, ...extraFeats]);
      const detailed = engine.morphology.inflectNodeDetailed(
        new SyntaxNode(lex.pos, lex.lemma, bundle)
      );
      const urForm = detailed.tokens.flatMap((t) => t.underlyingPhones).join(' ');
      const derivedForm = engine.phonology.derive(detailed.tokens);
      const srForm = derivedForm.surfacePhones.join(' ');
      const isIrregular = detailed.isIrregular;
      const orthRes = engine.orthography.renderWordsWithTokens([
        {
          surface: derivedForm.finalSurface,
          lemma: lex.lemma,
          pos: lex.pos,
          features: bundle,
          spelling: detailed.spelling,
          isIrregular,
        },
      ]);
      paradigmRows.push({
        featureCombo: label,
        ur: urForm,
        sr: srForm || urForm,
        orthography: orthRes.text,
        origin: isIrregular ? 'Irregular' : 'Regular',
      });
    };

    for (const fs of featureSets.slice(0, 24)) {
      const label =
        fs.length === 0
          ? 'Base / Citation'
          : fs.map((f) => `${f.name}=${f.value}`).join(', ');
      pushRow(label, fs);
    }
    if (lex.irregulars) {
      for (const k of Object.keys(lex.irregulars)) {
        const eq = k.indexOf('=');
        if (eq > 0) {
          const fn = k.slice(0, eq).trim();
          const fv = k.slice(eq + 1).trim();
          pushRow(`${fn}=${fv}`, [{ name: fn, value: fv }]);
        }
      }
    }

    return {
      lexemeInspector: lexText,
      syntaxTreeInspector: treeText,
      phonologyTraceInspector: traceText,
      paradigmRows,
    };
  }, [state, activeLexeme, refreshTick]);

  return (
    <div className="p-5 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="font-medium text-slate-700">Lexeme:</span>
          <select
            value={activeLexeme}
            onChange={(e) => setSelectedLexeme(e.target.value)}
            className="w-56 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
          >
            {lexemeIds.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => setRefreshTick((n) => n + 1)}
          className="px-3 py-1.5 text-sm bg-slate-200 hover:bg-slate-300 border border-slate-300 rounded"
        >
          Refresh Inspectors
        </button>
        <button
          type="button"
          onClick={() => {
            const sr = lexemeInspector.match(/^SR\(Pres\):\s*(.+)$/m)?.[1] ?? '';
            speakIpaSequence(sr, activeLexeme);
          }}
          className="px-3 py-1.5 text-sm bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded"
        >
          🔊 Pronounce Lexeme
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <div className="text-sm font-semibold text-slate-800 mb-1.5">Lexeme Inspector</div>
          <textarea
            readOnly
            value={lexemeInspector}
            rows={14}
            className="w-full p-2.5 text-sm font-mono bg-white border border-slate-300 rounded"
          />
        </div>

        <div>
          <div className="text-sm font-semibold text-slate-800 mb-1.5">Syntax Tree Viewer</div>
          <textarea
            readOnly
            value={syntaxTreeInspector}
            rows={14}
            className="w-full p-2.5 text-sm font-mono bg-white border border-slate-300 rounded"
          />
        </div>

        <div>
          <div className="text-sm font-semibold text-slate-800 mb-1.5">Phonology & Syllable Trace</div>
          <textarea
            readOnly
            value={phonologyTraceInspector}
            rows={14}
            className="w-full p-2.5 text-sm font-mono bg-white border border-slate-300 rounded"
          />
        </div>
      </div>

      <div className="border border-slate-300 bg-white rounded p-3">
        <div className="text-sm font-semibold text-slate-800 mb-2">
          Auto-Generated Inflectional Paradigm Matrix ({activeLexeme})
        </div>
        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-left text-slate-700 border-b border-slate-300">
                <th className="py-1.5 px-2">Feature Combination</th>
                <th className="py-1.5 px-2">Underlying (UR)</th>
                <th className="py-1.5 px-2">Surface (SR)</th>
                <th className="py-1.5 px-2">Orthography</th>
                <th className="py-1.5 px-2">Origin</th>
              </tr>
            </thead>
            <tbody>
              {paradigmRows.map((row) => (
                <tr key={row.featureCombo} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-1 px-2 font-mono text-slate-700">{row.featureCombo}</td>
                  <td className="py-1 px-2 font-mono text-slate-600">{row.ur}</td>
                  <td className="py-1 px-2 font-mono text-slate-900">{row.sr}</td>
                  <td className="py-1 px-2 font-semibold text-slate-900">{row.orthography}</td>
                  <td className="py-1 px-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                        row.origin === 'Irregular'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {row.origin}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
