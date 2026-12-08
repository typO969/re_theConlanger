import React, { useMemo, useState } from 'react';
import { FeatBundle, LanguageProjectState, ParadigmMatrixEntry } from '../core/types';
import {
  buildEngineFromState,
  formatInterlinearGloss,
  formatSyntaxTree,
  Morphology,
} from '../core/languageEngine';
import {
  buildLexemeParadigm,
  exportAllParadigmsMarkdown,
  exportParadigmsCsv,
  exportSingleLexemeParadigmMarkdown,
} from '../core/sketchExporter';
import { RNG } from '../core/rng';
import { speakIpaSequence, synthesizeIpaWavBytes } from '../core/audioPreview';
import { downloadBinaryFile } from '../core/download';

interface InspectorsTabProps {
  state: LanguageProjectState;
  isAdvancedMode?: boolean;
  showTooltips?: boolean;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const InspectorsTab: React.FC<InspectorsTabProps> = ({
  state,
  isAdvancedMode = true,
  showTooltips = true,
}) => {
  const tip = (text: string): string | undefined => (showTooltips ? text : undefined);
  const lexemeIds = useMemo(
    () => [...state.Lexemes].sort((a, b) => a.Lemma.localeCompare(b.Lemma)).map((l) => l.Lemma),
    [state.Lexemes]
  );

  const [selectedLexeme, setSelectedLexeme] = useState<string>('person');
  const [refreshTick, setRefreshTick] = useState(0);

  const activeLexeme = lexemeIds.includes(selectedLexeme)
    ? selectedLexeme
    : (lexemeIds[0] ?? 'person');

  const activeLexState = useMemo(
    () => state.Lexemes.find((l) => l.Lemma === activeLexeme) ?? state.Lexemes[0],
    [state.Lexemes, activeLexeme]
  );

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

    const rows: ParadigmMatrixEntry[] = activeLexState
      ? buildLexemeParadigm(state, activeLexState)
      : buildLexemeParadigm(state, { Lemma: lex.lemma, Pos: lex.pos, UR: ur });

    return {
      lexemeInspector: lexText,
      syntaxTreeInspector: treeText,
      phonologyTraceInspector: traceText,
      paradigmRows: rows,
    };
  }, [state, activeLexeme, activeLexState, refreshTick]);

  const safeSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'conlang';

  return (
    <div className="p-5 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="font-medium text-slate-700">Lexeme:</span>
          <select
            value={activeLexeme}
            onChange={(e) => setSelectedLexeme(e.target.value)}
            title={tip('Choose a root word to inspect its forms, spelling, and inflection table')}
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
          title={tip('Recompute inflection forms, trees, and traces')}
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
          title={tip('Hear synthesized IPA speech for this word')}
          className="px-3 py-1.5 text-sm bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded"
        >
          🔊 Pronounce Lexeme
        </button>
        <button
          type="button"
          onClick={() => {
            const sr = lexemeInspector.match(/^SR\(Pres\):\s*(.+)$/m)?.[1] ?? '';
            const wav = synthesizeIpaWavBytes(sr, activeLexeme);
            if (wav.length > 0) downloadBinaryFile(`${activeLexeme || 'lexeme'}.wav`, wav, 'audio/wav');
          }}
          title={tip('Download synthesized pronunciation audio as a WAV file')}
          className="px-2.5 py-1.5 text-sm bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 rounded"
        >
          ⬇ .wav
        </button>
      </div>

      <div className={isAdvancedMode ? 'grid grid-cols-1 md:grid-cols-3 gap-4' : 'grid grid-cols-1 gap-4'}>
        <div>
          <div className="text-sm font-semibold text-slate-800 mb-1.5">Lexeme Inspector</div>
          <textarea
            readOnly
            value={lexemeInspector}
            rows={isAdvancedMode ? 14 : 10}
            className="w-full p-2.5 text-sm font-mono bg-white border border-slate-300 rounded"
          />
        </div>

        {isAdvancedMode && (
          <>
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
          </>
        )}
      </div>

      <div className="border border-slate-300 bg-white rounded p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="text-sm font-semibold text-slate-800">
            Auto-Generated Inflectional Paradigm Matrix ({activeLexeme})
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!activeLexState}
              onClick={() => {
                if (!activeLexState) return;
                const md = exportSingleLexemeParadigmMarkdown(state, activeLexState);
                triggerDownload(`${safeSlug(activeLexState.Lemma)}-paradigm.md`, md, 'text/markdown;charset=utf-8');
              }}
              className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded disabled:opacity-40"
            >
              Export Lexeme (.md)
            </button>
            <button
              type="button"
              onClick={() => {
                const md = exportAllParadigmsMarkdown(state);
                triggerDownload(`${safeSlug(state.Name)}-paradigms.md`, md, 'text/markdown;charset=utf-8');
              }}
              className="px-2.5 py-1 text-xs font-medium bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded"
            >
              Export All Paradigms (.md)
            </button>
            <button
              type="button"
              onClick={() => {
                const csv = exportParadigmsCsv(state);
                triggerDownload(`${safeSlug(state.Name)}-paradigms.csv`, csv, 'text/csv;charset=utf-8');
              }}
              className="px-2.5 py-1 text-xs font-medium bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 rounded"
            >
              Export CSV
            </button>
          </div>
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
