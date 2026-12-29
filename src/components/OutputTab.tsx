import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DiscourseResult, LanguageProjectState } from '../core/types';
import { buildEngineFromState, TOP_10_LANGUAGE_PRESETS } from '../core/languageEngine';
import { RNG } from '../core/rng';
import { downloadBinaryFile, downloadTextFile } from '../core/download';
import {
  exportShapedSvg,
  getWritingSystemSampleInput,
  runShapingGraph,
  tokenizeRawInput,
} from '../core/writingSystem';
import { IntonationContour, speakIpaSequence, synthesizeIpaWavBytes } from '../core/audioPreview';
import { analyzeCorpusAndLexicon, formatAnalyticsMarkdown } from '../core/corpusAnalytics';

interface OutputTabProps {
  state: LanguageProjectState;
  isAdvancedMode?: boolean;
  showTooltips?: boolean;
}

function inferPresetIdFromOutputState(state: LanguageProjectState): string {
  const matched = TOP_10_LANGUAGE_PRESETS.find((p) => p.name === state.Name);
  if (matched) return matched.id;
  const wsName = state.WritingSystem.name.toLowerCase();
  if (wsName.includes('latin') || wsName.includes('latina') || wsName.includes('roman')) return 'latin';
  if (wsName.includes('old english') || wsName.includes('englisc') || wsName.includes('insular') || wsName.includes('anglo-saxon')) return 'old-english';
  if (wsName.includes('ancient greek') || wsName.includes('greek') || wsName.includes('hellenic') || wsName.includes('attic')) return 'ancient-greek';
  if (wsName.includes('indo-european') || wsName.includes('pie')) return 'proto-indo-european';
  if (wsName.includes('english')) return 'english';
  if (wsName.includes('español') || wsName.includes('spanish')) return 'spanish';
  if (wsName.includes('deutsch') || wsName.includes('german')) return 'german';
  if (wsName.includes('普通话') || wsName.includes('sinographic') || wsName.includes('mandarin')) return 'mandarin';
  if (wsName.includes('العربية') || wsName.includes('arabic')) return 'arabic';
  if (wsName.includes('日本語') || wsName.includes('kana') || wsName.includes('japanese')) return 'japanese';
  if (wsName.includes('türkçe') || wsName.includes('turkish')) return 'turkish';
  if (wsName.includes('kiswahili') || wsName.includes('swahili')) return 'swahili';
  if (wsName.includes('русский') || wsName.includes('cyrillic') || wsName.includes('russian')) return 'russian';
  if (wsName.includes('indonesia') || wsName.includes('nusantara')) return 'indonesian';
  if (wsName.includes('cuneiform') || wsName.includes('sumerian') || wsName.includes('eme-ĝir')) return 'sumerian';
  if (wsName.includes('hangul') || wsName.includes('korean') || wsName.includes('한글')) return 'korean';
  if (wsName.includes('coelbren') || wsName.includes('welsh') || wsName.includes('cymraeg')) return 'welsh';
  if (wsName.includes('estrangelo') || wsName.includes('aramaic') || wsName.includes('ܐܪܡܝܐ')) return 'aramaic';
  if (wsName.includes('cherokee') || wsName.includes('ᏣᎳᎩ')) return 'cherokee';
  if (wsName.includes('mongol') || wsName.includes('ᠮᠣᠩᠭᠣᠯ')) return 'mongolian';
  if (wsName.includes('hieroglyph') || wsName.includes('egyptian') || wsName.includes('𓂋𓈖')) return 'egyptian';
  if (wsName.includes('coptic') || wsName.includes('ⲙⲉⲧⲣⲉⲙ')) return 'coptic';
  if (wsName.includes('navajo') || wsName.includes('diné')) return 'navajo';
  return 'default';
}

export const OutputTab: React.FC<OutputTabProps> = ({
  state,
  isAdvancedMode = true,
  showTooltips = true,
}) => {
  const tip = (text: string): string | undefined => (showTooltips ? text : undefined);
  const [sampleCount, setSampleCount] = useState(5);
  const [approxWords, setApproxWords] = useState(6);
  const [seed, setSeed] = useState('');
  const [moodFilter, setMoodFilter] = useState<'Decl' | 'YNQuestion' | 'Imp'>('Decl');
  const [voiceFilter, setVoiceFilter] = useState<'Auto' | 'Active' | 'Passive'>('Auto');
  const [featureName, setFeatureName] = useState('Tense');
  const [featureValue, setFeatureValue] = useState('Past');
  const [samples, setSamples] = useState<string[]>([]);
  const [sampleSurfaces, setSampleSurfaces] = useState<string[]>([]);
  const [outputText, setOutputText] = useState('');

  const [discourseCount, setDiscourseCount] = useState(4);
  const [discourseWords, setDiscourseWords] = useState(6);
  const [discourseTense, setDiscourseTense] = useState<'Pres' | 'Past' | 'Fut'>('Past');
  const [enforceSemantics, setEnforceSemantics] = useState(true);
  const [trackDefiniteness, setTrackDefiniteness] = useState(true);
  const [usePronouns, setUsePronouns] = useState(true);
  const [useConnectives, setUseConnectives] = useState(true);
  const [discourseResult, setDiscourseResult] = useState<DiscourseResult | null>(null);
  const [renderInScript, setRenderInScript] = useState(true);
  const [selectedSampleIdx, setSelectedSampleIdx] = useState(0);
  const [intonation, setIntonation] = useState<IntonationContour>('Auto');
  const [analyticsAutoSize, setAnalyticsAutoSize] = useState(40);

  const projectKey = `${state.Name}::${state.WritingSystem.name}`;
  const prevProjectKeyRef = useRef(projectKey);
  useEffect(() => {
    if (prevProjectKeyRef.current !== projectKey) {
      prevProjectKeyRef.current = projectKey;
      setSamples([]);
      setSampleSurfaces([]);
      setOutputText('');
      setDiscourseResult(null);
      setSelectedSampleIdx(0);
    }
  }, [projectKey]);

  const scriptPreviewText = useMemo(() => {
    if (samples.length > 0) {
      return samples[Math.min(selectedSampleIdx, samples.length - 1)] ?? samples[0];
    }
    if (discourseResult?.sentences[0]?.written) {
      return discourseResult.sentences[0].written;
    }
    return getWritingSystemSampleInput(inferPresetIdFromOutputState(state));
  }, [samples, selectedSampleIdx, discourseResult, state]);

  const shapedScript = useMemo(() => {
    if (!renderInScript || !scriptPreviewText.trim()) return null;
    const tokens = tokenizeRawInput(scriptPreviewText, Object.keys(state.WritingSystem.glyphs));
    return runShapingGraph(tokens, state.WritingSystem);
  }, [renderInScript, scriptPreviewText, state.WritingSystem]);

  const generate = () => {
    const engine = buildEngineFromState(state);
    const constraints: Record<string, string> = {};
    if (moodFilter !== 'Decl') {
      constraints.Mood = moodFilter;
    }
    if (voiceFilter !== 'Auto') {
      constraints.Voice = voiceFilter;
    }
    if (!enforceSemantics) {
      constraints.SemanticFilter = 'false';
    }
    if (featureName.trim() && featureValue.trim()) {
      constraints[featureName.trim()] = featureValue.trim();
    }

    const parsedSeed = Number.parseInt(seed, 10);
    const baseSeed = Number.isFinite(parsedSeed) ? parsedSeed : Date.now();
    const count = Math.max(1, sampleCount);
    const nextSamples: string[] = [];
    const nextSurfaces: string[] = [];

    for (let i = 0; i < count; i++) {
      const rng = new RNG(baseSeed + i);
      const { written, surface } = engine.generateSentence(rng, {
        clauseType: state.ClauseTemplate,
        approxWords: Math.max(1, approxWords),
        constraints,
      });
      nextSamples.push(written);
      nextSurfaces.push(surface);
    }

    setSamples(nextSamples);
    setSampleSurfaces(nextSurfaces);
    setOutputText(nextSamples.map((s, i) => `${i + 1}. ${s}`).join('\n'));
  };

  const generateDiscourse = () => {
    const engine = buildEngineFromState(state);
    const parsedSeed = Number.parseInt(seed, 10);
    const baseSeed = Number.isFinite(parsedSeed) ? parsedSeed : Date.now();
    const rng = new RNG(baseSeed);
    const res = engine.generateDiscourse(rng, {
      sentenceCount: discourseCount,
      approxWords: discourseWords,
      enforceSelectionalRestrictions: enforceSemantics,
      trackDefiniteness,
      useAnaphoricPronouns: usePronouns,
      useConnectives,
      constraints: { Tense: discourseTense },
    });
    setDiscourseResult(res);
  };

  const analyticsReport = useMemo(() => {
    const provided =
      samples.length > 0
        ? samples.map((w, i) => ({ written: w, surface: sampleSurfaces[i] ?? '' }))
        : discourseResult
          ? discourseResult.sentences.map((s) => ({ written: s.written, surface: s.surface }))
          : undefined;
    return analyzeCorpusAndLexicon(state, {
      sentences: provided,
      autoCorpusSize: analyticsAutoSize,
      seed: Number.parseInt(seed, 10) || 42,
    });
  }, [state, samples, sampleSurfaces, discourseResult, analyticsAutoSize, seed]);

  const exportFile = (kind: 'txt' | 'csv') => {
    if (samples.length === 0) return;
    if (kind === 'csv') {
      const lines = [
        'Index,Sentence',
        ...samples.map((s, i) => `${i + 1},"${s.replace(/"/g, '""')}"`),
      ];
      downloadTextFile('samples.csv', lines.join('\n'), 'text/csv;charset=utf-8');
    } else {
      downloadTextFile('samples.txt', samples.join('\n'), 'text/plain;charset=utf-8');
    }
  };

  return (
    <div className="p-5 space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-1.5">
            <span className="text-slate-700">N</span>
            <input
              type="number"
              min={1}
              value={sampleCount}
              onChange={(e) => setSampleCount(Math.max(1, Number(e.target.value) || 1))}
              className="w-16 px-2 py-1 font-mono tabular-nums bg-white border border-slate-300 rounded"
            />
          </label>

          <label className="flex items-center gap-1.5">
            <span className="text-slate-700">Words</span>
            <input
              type="number"
              min={1}
              value={approxWords}
              onChange={(e) => setApproxWords(Math.max(1, Number(e.target.value) || 1))}
              className="w-16 px-2 py-1 font-mono tabular-nums bg-white border border-slate-300 rounded"
            />
          </label>

          {isAdvancedMode && (
            <>
              <label className="flex items-center gap-1.5" title={tip('Optional random seed to generate the exact same sentences repeatedly')}>
                <span className="text-slate-700">Seed</span>
                <input
                  type="text"
                  value={seed}
                  onChange={(e) => setSeed(e.target.value)}
                  placeholder="auto"
                  className="w-20 px-2 py-1 font-mono tabular-nums bg-white border border-slate-300 rounded"
                />
              </label>
            </>
          )}

          <label className="flex items-center gap-1.5" title={tip('Generate statements (Decl), yes/no questions, or commands (Imp)')}>
            <span className="text-slate-700">Mood</span>
            <select
              value={moodFilter}
              onChange={(e) => setMoodFilter(e.target.value as 'Decl' | 'YNQuestion' | 'Imp')}
              className="px-2 py-1 bg-white border border-slate-300 rounded"
            >
              <option value="Decl">Decl</option>
              <option value="YNQuestion">YNQuestion</option>
              <option value="Imp">Imp</option>
            </select>
          </label>

          {isAdvancedMode && (
            <>
              <label className="flex items-center gap-1.5" title={tip('Filter generated sentences by Active or Passive grammatical voice')}>
                <span className="text-slate-700">Voice</span>
                <select
                  value={voiceFilter}
                  onChange={(e) => setVoiceFilter(e.target.value as 'Auto' | 'Active' | 'Passive')}
                  className="px-2 py-1 bg-white border border-slate-300 rounded"
                >
                  <option value="Auto">Auto</option>
                  <option value="Active">Active</option>
                  <option value="Passive">Passive</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5" title={tip('Force a grammatical feature such as Tense=Past on generated sentences')}>
                <span className="text-slate-700">Feature</span>
                <input
                  type="text"
                  value={featureName}
                  onChange={(e) => setFeatureName(e.target.value)}
                  className="w-20 px-2 py-1 bg-white border border-slate-300 rounded"
                />
                <input
                  type="text"
                  value={featureValue}
                  onChange={(e) => setFeatureValue(e.target.value)}
                  className="w-20 px-2 py-1 bg-white border border-slate-300 rounded"
                />
              </label>
            </>
          )}

          <label className="flex items-center gap-1.5" title={tip('Pitch contour used when speaking generated sentences aloud')}>
            <span className="text-slate-700">Intonation</span>
            <select
              value={intonation}
              onChange={(e) => setIntonation(e.target.value as IntonationContour)}
              className="px-2 py-1 bg-white border border-slate-300 rounded"
            >
              <option value="Auto">Auto</option>
              <option value="Declarative">Declarative (↘)</option>
              <option value="QuestionRise">Question (↗)</option>
              <option value="Imperative">Imperative (↘!)</option>
              <option value="ListContinuation">List (→↗)</option>
              <option value="Flat">Flat (→)</option>
            </select>
          </label>

          <button
            type="button"
            onClick={generate}
            className="px-3.5 py-1 bg-slate-800 text-white rounded hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            Generate
          </button>
          <button
            type="button"
            onClick={() => {
              const idx = Math.min(selectedSampleIdx, Math.max(0, samples.length - 1));
              const surf = sampleSurfaces[idx] ?? discourseResult?.sentences[0]?.surface ?? '';
              const fallback = samples[idx] ?? discourseResult?.sentences[0]?.written ?? scriptPreviewText;
              speakIpaSequence(surf, fallback, intonation);
            }}
            disabled={!scriptPreviewText.trim()}
            className="px-3 py-1 font-medium bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Pronounce
          </button>
          <button
            type="button"
            onClick={() => {
              const idx = Math.min(selectedSampleIdx, Math.max(0, samples.length - 1));
              const surf = sampleSurfaces[idx] ?? discourseResult?.sentences[0]?.surface ?? '';
              const fallback = samples[idx] ?? discourseResult?.sentences[0]?.written ?? scriptPreviewText;
              const wav = synthesizeIpaWavBytes(surf, fallback, intonation);
              if (wav.length > 0) downloadBinaryFile(`corpus-sample-${idx + 1}.wav`, wav, 'audio/wav');
            }}
            disabled={!scriptPreviewText.trim()}
            className="px-2.5 py-1 font-medium bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Download .wav
          </button>
          <button
            type="button"
            onClick={() => exportFile('txt')}
            disabled={samples.length === 0}
            className="px-3 py-1 bg-slate-200 hover:bg-slate-300 border border-slate-300 rounded disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Export TXT
          </button>
          <button
            type="button"
            onClick={() => exportFile('csv')}
            disabled={samples.length === 0}
            className="px-3 py-1 bg-slate-200 hover:bg-slate-300 border border-slate-300 rounded disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Export CSV
          </button>
        </div>

        <textarea
          readOnly
          value={outputText}
          rows={5}
          placeholder="Click Generate to synthesize sentences using the active Syntax, Morphology, Phonology, and Orthography pipeline."
          className="w-full p-2.5 text-sm font-mono bg-white border border-slate-300 rounded"
        />

        <div className="border border-slate-300 bg-white rounded min-h-32 max-h-52 overflow-y-auto divide-y divide-slate-100">
          {samples.length === 0 ? (
            <div className="p-3 text-sm text-slate-400">No generated samples yet.</div>
          ) : (
            samples.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedSampleIdx(idx)}
                className={`w-full text-left px-3 py-1.5 text-sm font-mono transition-colors ${
                  idx === selectedSampleIdx ? 'bg-indigo-50 text-indigo-950' : 'hover:bg-slate-50'
                }`}
              >
                {s}
              </button>
            ))
          )}
        </div>

        <div className="border border-slate-300 bg-white rounded p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold uppercase tracking-wide text-slate-700">
                Active Writing System Render
              </span>
              <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 font-medium">
                {state.WritingSystem.name} ({state.WritingSystem.flowDirection})
              </span>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-slate-700">
                <input
                  type="checkbox"
                  checked={renderInScript}
                  onChange={(e) => setRenderInScript(e.target.checked)}
                />
                <span>Render in Active Script</span>
              </label>
              <button
                type="button"
                disabled={!shapedScript}
                onClick={() =>
                  shapedScript &&
                  downloadTextFile(
                    `${state.Name || 'output'}-script.svg`,
                    exportShapedSvg(shapedScript, state.WritingSystem),
                    'image/svg+xml;charset=utf-8'
                  )
                }
                className="px-2.5 py-1 bg-slate-200 hover:bg-slate-300 border border-slate-300 rounded disabled:opacity-40"
              >
                Export Script SVG
              </button>
            </div>
          </div>

          {renderInScript && shapedScript ? (
            <div className="border border-slate-200 bg-slate-50 rounded overflow-x-auto max-h-56">
              <svg
                viewBox={`0 0 ${shapedScript.bounds.width} ${shapedScript.bounds.height}`}
                className="w-full min-h-[140px] max-h-52 bg-white ws-svg-canvas"
              >
                {shapedScript.glyphs.map((g) => (
                  <g
                    key={g.index}
                    transform={`translate(${g.x}, ${g.y}) scale(${state.WritingSystem.glyphScale || 0.72})`}
                  >
                    <path
                      d={g.svgPath}
                      fill="none"
                      stroke="var(--ws-canvas-ink)"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {g.extraPaths.map((ep, idx) => (
                      <path
                        key={idx}
                        d={ep}
                        fill="none"
                        stroke="var(--ws-canvas-ink-secondary)"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                  </g>
                ))}
              </svg>
            </div>
          ) : (
            <div className="text-xs text-slate-400 py-2">
              {renderInScript
                ? 'Generate sentences or a discourse paragraph above to preview them rendered in the active writing system.'
                : 'Script preview paused.'}
            </div>
          )}
        </div>
      </div>

      {isAdvancedMode && (
      <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Discourse & Narrative Paragraph Generator</h3>
            <p className="text-xs text-slate-600">
              Synthesizes multi-sentence connected prose with selectional restrictions, definiteness tracking (a → the), and anaphoric pronouns.
            </p>
          </div>
          <button
            type="button"
            onClick={generateDiscourse}
            className="px-3.5 py-1.5 text-xs font-medium bg-indigo-700 text-white rounded hover:bg-indigo-800 whitespace-nowrap"
          >
            Generate Discourse Paragraph
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5">
            <span className="text-slate-700">Sentences (2-10)</span>
            <input
              type="number"
              min={2}
              max={10}
              value={discourseCount}
              onChange={(e) => setDiscourseCount(Math.max(2, Math.min(10, Number(e.target.value) || 4)))}
              className="w-14 px-2 py-1 font-mono bg-white border border-slate-300 rounded"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-slate-700">Words/Clause</span>
            <input
              type="number"
              min={2}
              max={12}
              value={discourseWords}
              onChange={(e) => setDiscourseWords(Math.max(2, Number(e.target.value) || 6))}
              className="w-14 px-2 py-1 font-mono bg-white border border-slate-300 rounded"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-slate-700">Tense</span>
            <select
              value={discourseTense}
              onChange={(e) => setDiscourseTense(e.target.value as 'Pres' | 'Past' | 'Fut')}
              className="px-2 py-1 bg-white border border-slate-300 rounded"
            >
              <option value="Pres">Pres</option>
              <option value="Past">Past</option>
              <option value="Fut">Fut</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-slate-700">
            <input
              type="checkbox"
              checked={enforceSemantics}
              onChange={(e) => setEnforceSemantics(e.target.checked)}
            />
            <span>Selectional Restrictions</span>
          </label>
          <label className="flex items-center gap-1.5 text-slate-700">
            <input
              type="checkbox"
              checked={trackDefiniteness}
              onChange={(e) => setTrackDefiniteness(e.target.checked)}
            />
            <span>Definiteness (a → the)</span>
          </label>
          <label className="flex items-center gap-1.5 text-slate-700">
            <input
              type="checkbox"
              checked={usePronouns}
              onChange={(e) => setUsePronouns(e.target.checked)}
            />
            <span>Anaphoric Pronouns</span>
          </label>
          <label className="flex items-center gap-1.5 text-slate-700">
            <input
              type="checkbox"
              checked={useConnectives}
              onChange={(e) => setUseConnectives(e.target.checked)}
            />
            <span>Connectives</span>
          </label>
        </div>

        {discourseResult && (
          <div className="space-y-2">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded text-sm font-serif text-slate-900 leading-relaxed">
              {discourseResult.paragraph}
            </div>
            <div className="text-xs text-slate-600">
              Tracked entities:{' '}
              <span className="font-mono text-indigo-700">
                {discourseResult.trackedEntities.length > 0
                  ? discourseResult.trackedEntities.join(', ')
                  : '(none)'}
              </span>
            </div>
            <div className="border border-slate-200 rounded divide-y divide-slate-100 text-xs">
              {discourseResult.sentences.map((s) => (
                <div key={s.index} className="px-2.5 py-1.5 flex flex-wrap justify-between gap-2">
                  <span className="font-mono text-slate-900">
                    {s.index}. {s.written}
                  </span>
                  <span className="font-mono text-slate-500">/{s.surface}/</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      )}

      {/* Corpus & Lexicon Analytics Dashboard */}
      <div className="bg-white border border-slate-300 rounded p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Corpus &amp; Lexicon Analytics</h3>
            <p className="text-xs text-slate-600">
              {samples.length > 0
                ? `Analyzing your ${samples.length} generated sample sentence(s) + ${state.Lexemes.length} lexicon entries.`
                : discourseResult
                  ? `Analyzing your ${discourseResult.sentences.length} discourse sentence(s) + ${state.Lexemes.length} lexicon entries.`
                  : `Auto-benchmarking a ${analyticsAutoSize}-sentence synthetic corpus + ${state.Lexemes.length} lexicon entries.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {samples.length === 0 && !discourseResult && (
              <label className="flex items-center gap-1.5">
                <span className="text-slate-600">Benchmark Sentences:</span>
                <input
                  type="number"
                  min={12}
                  max={80}
                  value={analyticsAutoSize}
                  onChange={(e) => setAnalyticsAutoSize(Math.max(12, Math.min(80, Number(e.target.value) || 40)))}
                  className="w-16 px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                />
              </label>
            )}
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  `${(state.Name || 'conlang').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-analytics.md`,
                  formatAnalyticsMarkdown(analyticsReport, state.Name),
                  'text/markdown;charset=utf-8'
                )
              }
              className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded font-medium"
            >
              Export Report (.md)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
            <div className="text-slate-500">Lexicon Entries</div>
            <div className="text-lg font-bold font-mono text-slate-900">{analyticsReport.lexiconCount}</div>
          </div>
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
            <div className="text-slate-500">Tokens / Types</div>
            <div className="text-lg font-bold font-mono text-slate-900">
              {analyticsReport.tokenCount} / {analyticsReport.typeCount}
            </div>
          </div>
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
            <div className="text-slate-500">TTR / Guiraud R</div>
            <div className="text-lg font-bold font-mono text-indigo-700">
              {analyticsReport.ttr.toFixed(2)} / {analyticsReport.guiraudR.toFixed(1)}
            </div>
          </div>
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
            <div className="text-slate-500">Mean Len / Syls</div>
            <div className="text-lg font-bold font-mono text-slate-900">
              {analyticsReport.meanWordLengthChars}ch / {analyticsReport.meanSyllablesPerWord}σ
            </div>
          </div>
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
            <div className="text-slate-500">C / V Balance</div>
            <div className="text-lg font-bold font-mono text-emerald-700">
              {analyticsReport.consonantSharePercent.toFixed(0)}% / {analyticsReport.vowelSharePercent.toFixed(0)}%
            </div>
          </div>
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
            <div className="text-slate-500">Homophone Collisions</div>
            <div className={`text-lg font-bold font-mono ${analyticsReport.collisions.length > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
              {analyticsReport.collisions.length}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          {/* Top Phoneme & Syllable Frequencies */}
          <div className="border border-slate-200 rounded p-2.5 space-y-2">
            <div className="font-semibold text-slate-800">Top Phonemes &amp; Syllable Shapes</div>
            <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
              {analyticsReport.phonemeFrequencies.slice(0, 14).map((p) => (
                <div key={p.symbol} className="flex items-center gap-2 font-mono">
                  <span className={`w-8 text-center rounded px-1 ${p.type === 'V' ? 'bg-amber-50 text-amber-800' : 'bg-blue-50 text-blue-800'}`}>
                    {p.symbol}
                  </span>
                  <div className="flex-1 h-2 bg-slate-100 rounded overflow-hidden">
                    <div
                      className={p.type === 'V' ? 'h-full bg-amber-500' : 'h-full bg-blue-600'}
                      style={{ width: `${Math.min(100, p.sharePercent * 3)}%` }}
                    />
                  </div>
                  <span className="w-12 text-right text-slate-600">{p.sharePercent.toFixed(1)}%</span>
                </div>
              ))}
            </div>
            <div className="pt-1 border-t border-slate-100 flex flex-wrap gap-1">
              {analyticsReport.syllablePatterns.slice(0, 8).map((s) => (
                <span key={s.pattern} className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono">
                  {s.pattern}: {s.sharePercent.toFixed(0)}%
                </span>
              ))}
            </div>
            {analyticsReport.unusedInventoryPhones.length > 0 && (
              <div className="text-[11px] text-amber-700 font-mono">
                Unused inventory: {analyticsReport.unusedInventoryPhones.join(', ')}
              </div>
            )}
          </div>

          {/* Zipf Word Rank-Frequency Table */}
          <div className="border border-slate-200 rounded p-2.5 space-y-2">
            <div className="font-semibold text-slate-800">Zipf Word Rank Distribution</div>
            <div className="max-h-56 overflow-y-auto">
              <table className="w-full text-left border-collapse font-mono text-[11px]">
                <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 sticky top-0">
                  <tr>
                    <th className="px-1.5 py-1">#</th>
                    <th className="px-1.5 py-1">Word</th>
                    <th className="px-1.5 py-1">Cnt</th>
                    <th className="px-1.5 py-1">Zipf</th>
                    <th className="px-1.5 py-1">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analyticsReport.zipfTopWords.map((z) => (
                    <tr key={z.rank}>
                      <td className="px-1.5 py-1 text-slate-500">{z.rank}</td>
                      <td className="px-1.5 py-1 font-semibold">{z.word}</td>
                      <td className="px-1.5 py-1">{z.count}</td>
                      <td className="px-1.5 py-1 text-slate-500">{z.expectedZipfCount.toFixed(1)}</td>
                      <td className="px-1.5 py-1">{z.sharePercent.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* POS Breakdown & Homophone Collisions */}
          <div className="border border-slate-200 rounded p-2.5 space-y-2">
            <div className="font-semibold text-slate-800">POS Balance &amp; Collisions</div>
            <div className="flex flex-wrap gap-1.5">
              {analyticsReport.posCounts.map((pos) => (
                <span key={pos.pos} className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono">
                  {pos.pos}: {pos.count} ({pos.sharePercent.toFixed(0)}%)
                </span>
              ))}
            </div>
            <div className="pt-1 border-t border-slate-100 space-y-1 max-h-40 overflow-y-auto">
              <div className="font-medium text-slate-700">UR → SR / Orthography Collisions:</div>
              {analyticsReport.collisions.length === 0 ? (
                <div className="text-emerald-700">No homophone or homograph collisions in lexicon.</div>
              ) : (
                analyticsReport.collisions.map((c, idx) => (
                  <div key={idx} className="p-1.5 bg-amber-50 border border-amber-200 rounded font-mono text-[11px]">
                    <span className="font-semibold text-amber-800">[{c.kind}] {c.form}:</span>{' '}
                    <span className="text-slate-700">{c.lemmas.join(', ')}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
