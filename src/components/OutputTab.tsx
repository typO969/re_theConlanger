import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DiscourseResult, LanguageProjectState } from '../core/types';
import { buildEngineFromState, TOP_10_LANGUAGE_PRESETS } from '../core/languageEngine';
import { RNG } from '../core/rng';
import { downloadTextFile } from '../core/download';
import {
  exportShapedSvg,
  getWritingSystemSampleInput,
  runShapingGraph,
  tokenizeRawInput,
} from '../core/writingSystem';
import { speakIpaSequence } from '../core/audioPreview';

interface OutputTabProps {
  state: LanguageProjectState;
}

function inferPresetIdFromOutputState(state: LanguageProjectState): string {
  const matched = TOP_10_LANGUAGE_PRESETS.find((p) => p.name === state.Name);
  if (matched) return matched.id;
  const wsName = state.WritingSystem.name.toLowerCase();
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
  return 'default';
}

export const OutputTab: React.FC<OutputTabProps> = ({ state }) => {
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

          <label className="flex items-center gap-1.5">
            <span className="text-slate-700">Seed</span>
            <input
              type="text"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              placeholder="auto"
              className="w-20 px-2 py-1 font-mono tabular-nums bg-white border border-slate-300 rounded"
            />
          </label>

          <label className="flex items-center gap-1.5">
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

          <label className="flex items-center gap-1.5">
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

          <label className="flex items-center gap-1.5">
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
              speakIpaSequence(surf, fallback);
            }}
            disabled={!scriptPreviewText.trim()}
            className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            🔊 Pronounce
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
    </div>
  );
};
