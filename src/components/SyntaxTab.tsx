import React, { useMemo, useState } from 'react';
import {
  AdpositionOrder,
  AlignmentSystem,
  ClauseTemplate,
  LanguageProjectState,
  ModifierOrder,
  QuestionStrategy,
  SentenceMood,
  SplitErgativityMode,
  SyntaxConfig,
  WordOrder,
} from '../core/types';
import {
  buildEngineFromState,
  composePhrase,
  DEFAULT_SYNTAX_CONFIG,
  formatInterlinearGloss,
  formatSyntaxTree,
  normalizeSyntaxConfig,
} from '../core/languageEngine';
import { RNG } from '../core/rng';
import { IntonationContour, speakIpaSequence, synthesizeIpaWavBytes } from '../core/audioPreview';
import { downloadBinaryFile } from '../core/download';
import { SyntaxTreeGraph } from './SyntaxTreeGraph';

interface SyntaxTabProps {
  state: LanguageProjectState;
  onUpdate: (updater: (prev: LanguageProjectState) => LanguageProjectState, label: string) => void;
  isAdvancedMode?: boolean;
  showTooltips?: boolean;
}

const WORD_ORDERS: WordOrder[] = ['SVO', 'SOV', 'VSO', 'VOS', 'OVS', 'OSV'];
const CLAUSE_TEMPLATES: ClauseTemplate[] = ['Intransitive', 'Transitive', 'Copular'];
const ALIGNMENTS: AlignmentSystem[] = ['NomAcc', 'ErgAbs', 'Tripartite'];
const SPLIT_ERGATIVITY_MODES: Array<{ value: SplitErgativityMode; label: string }> = [
  { value: 'None', label: 'None (Uniform)' },
  { value: 'AspectTense', label: 'Aspect / Tense Split' },
  { value: 'PersonHierarchy', label: 'Person Hierarchy (1/2 vs 3)' },
];
const MODIFIER_ORDERS: ModifierOrder[] = ['BeforeNoun', 'AfterNoun'];
const ADPOSITION_TYPES: AdpositionOrder[] = ['Preposition', 'Postposition'];
const QUESTION_STRATEGIES: QuestionStrategy[] = ['Inversion', 'Particle'];
const MOOD_OPTIONS: SentenceMood[] = ['Decl', 'YNQuestion', 'Imp'];
const VOICE_OPTIONS = ['Auto', 'Active', 'Passive'] as const;
const TENSE_OPTIONS = ['Pres', 'Past', 'Fut'] as const;

export const SyntaxTab: React.FC<SyntaxTabProps> = ({
  state,
  onUpdate,
  isAdvancedMode = true,
  showTooltips = true,
}) => {
  const tip = (text: string): string | undefined => (showTooltips ? text : undefined);
  const [previewSeed, setPreviewSeed] = useState(1);
  const [approxWords, setApproxWords] = useState(6);
  const [previewMood, setPreviewMood] = useState<SentenceMood>('Decl');
  const [previewVoice, setPreviewVoice] = useState<'Auto' | 'Active' | 'Passive'>('Auto');
  const [previewTense, setPreviewTense] = useState<'Pres' | 'Past' | 'Fut'>('Past');
  const [intonation, setIntonation] = useState<IntonationContour>('Auto');
  const [treeViewMode, setTreeViewMode] = useState<'split' | 'visual' | 'text'>('split');

  const nominalLemmas = useMemo(
    () => state.Lexemes.filter((l) => l.Pos === 'N' || l.Pos === 'PRON').map((l) => l.Lemma),
    [state.Lexemes]
  );
  const detLemmas = useMemo(
    () => state.Lexemes.filter((l) => l.Pos === 'DET').map((l) => l.Lemma),
    [state.Lexemes]
  );
  const adjLemmas = useMemo(
    () => state.Lexemes.filter((l) => l.Pos === 'ADJ').map((l) => l.Lemma),
    [state.Lexemes]
  );
  const verbLemmas = useMemo(
    () => state.Lexemes.filter((l) => l.Pos === 'V').map((l) => l.Lemma),
    [state.Lexemes]
  );

  const [compPrompt, setCompPrompt] = useState('');
  const [compSubj, setCompSubj] = useState('');
  const [compSubjDet, setCompSubjDet] = useState('');
  const [compSubjAdj, setCompSubjAdj] = useState('');
  const [compSubjNum, setCompSubjNum] = useState<'Sing' | 'Pl'>('Sing');
  const [compVerb, setCompVerb] = useState('');
  const [compObj, setCompObj] = useState('');
  const [compObjDet, setCompObjDet] = useState('');
  const [compObjAdj, setCompObjAdj] = useState('');
  const [compObjNum, setCompObjNum] = useState<'Sing' | 'Pl'>('Sing');
  const [compTense, setCompTense] = useState<'Pres' | 'Past' | 'Fut'>('Pres');
  const [compMood, setCompMood] = useState<SentenceMood>('Decl');
  const [compVoice, setCompVoice] = useState<'Active' | 'Passive'>('Active');

  const composedResult = useMemo(
    () =>
      composePhrase(state, {
        glossPrompt: compPrompt.trim() || undefined,
        subjectLemma: compSubj || nominalLemmas[0],
        subjectDetLemma: compSubjDet || undefined,
        subjectAdjLemma: compSubjAdj || undefined,
        subjectNumber: compSubjNum,
        verbLemma: compVerb || verbLemmas[0],
        objectLemma: compObj || undefined,
        objectDetLemma: compObjDet || undefined,
        objectAdjLemma: compObjAdj || undefined,
        objectNumber: compObjNum,
        tense: compTense,
        mood: compMood,
        voice: compVoice,
      }),
    [
      state,
      compPrompt,
      compSubj,
      compSubjDet,
      compSubjAdj,
      compSubjNum,
      compVerb,
      compObj,
      compObjDet,
      compObjAdj,
      compObjNum,
      compTense,
      compMood,
      compVoice,
      nominalLemmas,
      verbLemmas,
    ]
  );

  const syntaxCfg = useMemo(() => normalizeSyntaxConfig(state.SyntaxConfig), [state.SyntaxConfig]);

  const updateSyntaxConfig = (patch: Partial<SyntaxConfig>, label: string) => {
    onUpdate(
      (prev) => ({
        ...prev,
        SyntaxConfig: {
          ...normalizeSyntaxConfig(prev.SyntaxConfig),
          ...patch,
        },
      }),
      label
    );
  };

  const { writtenPreview, surfacePreview, linearPreview, igtPreview, treePreview, treeRootPreview } = useMemo(() => {
    const engine = buildEngineFromState(state);
    const constraints: Record<string, string> = {
      Tense: previewTense,
      Mood: previewMood,
    };
    if (previewVoice !== 'Auto') {
      constraints.Voice = previewVoice;
    }
    const generated = engine.generateSentence(new RNG(previewSeed), {
      clauseType: state.ClauseTemplate,
      approxWords,
      constraints,
    });
    const linear = generated.tree
      .linearize()
      .map((n) => `${n.lemmaId}/${n.pos}`)
      .join(' ');
    const igt = formatInterlinearGloss(engine, generated.tree);
    const treeText = formatSyntaxTree(generated.tree.root, 0, false);
    return {
      writtenPreview: generated.written,
      surfacePreview: generated.surface,
      linearPreview: linear,
      igtPreview: igt,
      treePreview: treeText,
      treeRootPreview: generated.tree.root,
    };
  }, [state, previewSeed, approxWords, previewMood, previewVoice, previewTense]);

  return (
    <div className="p-5 space-y-5">
      {/* Clause & Typological Grammar Parameters */}
      <div className="border border-slate-300 bg-white rounded p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Clause Architecture & Typology</h3>
          <span className="text-xs text-slate-500">
            Active Generator: {state.Pipeline?.syntaxGeneratorId ?? 'configurable-syntax'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-sm">
          <label className="flex flex-col gap-1" title={tip('Default sentence word order: Subject, Verb, and Object placement')}>
            <span className="text-xs font-medium text-slate-600">Word Order</span>
            <select
              value={state.WordOrder}
              onChange={(e) =>
                onUpdate(
                  (prev) => ({ ...prev, WordOrder: e.target.value as WordOrder }),
                  'Word order updated'
                )
              }
              className="px-2 py-1.5 text-sm bg-white border border-slate-300 rounded"
            >
              {WORD_ORDERS.map((wo) => (
                <option key={wo} value={wo}>
                  {wo}
                </option>
              ))}
            </select>
          </label>

          {isAdvancedMode && (
            <>
              <label className="flex flex-col gap-1" title={tip('Default clause template used when sampling sentences')}>
                <span className="text-xs font-medium text-slate-600">Clause</span>
                <select
                  value={state.ClauseTemplate}
                  onChange={(e) =>
                    onUpdate(
                      (prev) => ({ ...prev, ClauseTemplate: e.target.value as ClauseTemplate }),
                      'Clause template updated'
                    )
                  }
                  className="px-2 py-1.5 text-sm bg-white border border-slate-300 rounded"
                >
                  {CLAUSE_TEMPLATES.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1" title={tip('Grammatical case alignment: Nominative-Accusative vs. Ergative-Absolutive')}>
                <span className="text-xs font-medium text-slate-600">Alignment</span>
                <select
                  value={syntaxCfg.alignment}
                  onChange={(e) =>
                    updateSyntaxConfig({ alignment: e.target.value as AlignmentSystem }, 'Alignment updated')
                  }
                  className="px-2 py-1.5 text-sm bg-white border border-slate-300 rounded"
                >
                  {ALIGNMENTS.map((al) => (
                    <option key={al} value={al}>
                      {al}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1" title={tip('Switch case marking between Nom/Acc and Erg/Abs by past tense or speech-act participant hierarchy')}>
                <span className="text-xs font-medium text-slate-600">Split Ergativity</span>
                <select
                  value={syntaxCfg.splitErgativity ?? 'None'}
                  onChange={(e) =>
                    updateSyntaxConfig({ splitErgativity: e.target.value as SplitErgativityMode }, 'Split ergativity updated')
                  }
                  className="px-2 py-1.5 text-sm bg-white border border-slate-300 rounded"
                >
                  {SPLIT_ERGATIVITY_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Adjective Order</span>
            <select
              value={syntaxCfg.adjectiveOrder}
              onChange={(e) =>
                updateSyntaxConfig(
                  { adjectiveOrder: e.target.value as ModifierOrder },
                  'Adjective order updated'
                )
              }
              className="px-2 py-1.5 text-sm bg-white border border-slate-300 rounded"
            >
              {MODIFIER_ORDERS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Determiner Order</span>
            <select
              value={syntaxCfg.determinerOrder}
              onChange={(e) =>
                updateSyntaxConfig(
                  { determinerOrder: e.target.value as ModifierOrder },
                  'Determiner order updated'
                )
              }
              className="px-2 py-1.5 text-sm bg-white border border-slate-300 rounded"
            >
              {MODIFIER_ORDERS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Adposition</span>
            <select
              value={syntaxCfg.adpositionType}
              onChange={(e) =>
                updateSyntaxConfig(
                  { adpositionType: e.target.value as AdpositionOrder },
                  'Adposition order updated'
                )
              }
              className="px-2 py-1.5 text-sm bg-white border border-slate-300 rounded"
            >
              {ADPOSITION_TYPES.map((adp) => (
                <option key={adp} value={adp}>
                  {adp}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Questions</span>
            <select
              value={syntaxCfg.questionStrategy}
              onChange={(e) =>
                updateSyntaxConfig(
                  { questionStrategy: e.target.value as QuestionStrategy },
                  'Question strategy updated'
                )
              }
              className="px-2 py-1.5 text-sm bg-white border border-slate-300 rounded"
            >
              {QUESTION_STRATEGIES.map((qs) => (
                <option key={qs} value={qs}>
                  {qs}
                </option>
              ))}
            </select>
          </label>
        </div>

        {isAdvancedMode && (
        <>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 border-t border-slate-200 text-sm">
          <label className="flex items-center gap-1.5 cursor-pointer" title={tip('Allow sentences to omit explicit subject pronouns when understood')}>
            <input
              type="checkbox"
              checked={syntaxCfg.proDrop}
              onChange={(e) => updateSyntaxConfig({ proDrop: e.target.checked }, 'Pro-drop updated')}
            />
            <span className="text-slate-700">Pro-Drop</span>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer" title={tip('Allow verbs to carry agreement markers for both subject and object')}>
            <input
              type="checkbox"
              checked={syntaxCfg.polypersonalAgreement}
              onChange={(e) =>
                updateSyntaxConfig(
                  { polypersonalAgreement: e.target.checked },
                  'Polypersonal agreement updated'
                )
              }
            />
            <span className="text-slate-700">Polypersonal Agreement</span>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer" title={tip('Incorporate bare generic direct-object nouns directly into the verb stem (polysynthesis)')}>
            <input
              type="checkbox"
              checked={Boolean(syntaxCfg.allowNounIncorporation)}
              onChange={(e) =>
                updateSyntaxConfig(
                  { allowNounIncorporation: e.target.checked },
                  'Noun incorporation updated'
                )
              }
            />
            <span className="text-slate-700">Noun Incorporation</span>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer" title={tip('Allow nested complement clauses inside verbs like "say" or "know"')}>
            <input
              type="checkbox"
              checked={syntaxCfg.allowEmbeddedClauses}
              onChange={(e) =>
                updateSyntaxConfig(
                  { allowEmbeddedClauses: e.target.checked },
                  'Embedded clauses updated'
                )
              }
            />
            <span className="text-slate-700">Complement Clauses (COMP)</span>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer" title={tip('Allow relative clauses describing nouns (e.g. "person who saw...")')}>
            <input
              type="checkbox"
              checked={syntaxCfg.allowRelativeClauses}
              onChange={(e) =>
                updateSyntaxConfig(
                  { allowRelativeClauses: e.target.checked },
                  'Relative clauses updated'
                )
              }
            />
            <span className="text-slate-700">Relative Clauses (REL)</span>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer" title={tip('Enable passive voice clauses alongside active voice')}>
            <input
              type="checkbox"
              checked={syntaxCfg.allowPassive}
              onChange={(e) =>
                updateSyntaxConfig({ allowPassive: e.target.checked }, 'Passive voice updated')
              }
            />
            <span className="text-slate-700">Passive Voice</span>
          </label>

          <label className="flex items-center gap-1.5" title={tip('Maximum nesting depth for recursive subordinate clauses')}>
            <span className="text-xs font-medium text-slate-600">Max Depth:</span>
            <input
              type="number"
              min={0}
              max={3}
              value={syntaxCfg.maxClauseDepth}
              onChange={(e) =>
                updateSyntaxConfig(
                  { maxClauseDepth: Math.max(0, Math.min(3, Number(e.target.value) || 0)) },
                  'Max clause depth updated'
                )
              }
              className="w-14 px-2 py-0.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-600">
            Custom Phrase-Structure Overrides (optional, one per line e.g. CLAUSE -&gt; S O V CP or NP -&gt; DET N ADJ)
          </span>
          <textarea
            rows={2}
            value={(syntaxCfg.customRules ?? DEFAULT_SYNTAX_CONFIG.customRules).join('\n')}
            onChange={(e) =>
              updateSyntaxConfig(
                {
                  customRules: e.target.value
                    .split(/\r?\n/)
                    .map((line) => line.trimEnd()),
                },
                'Custom CFG rules updated'
              )
            }
            placeholder="NP -> DET N ADJ&#10;PP -> NP POSTP"
            className="w-full px-2.5 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded"
          />
        </label>
        </>
        )}
      </div>

      {/* Live Clause Preview Controls */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1.5">
          <span className="font-medium text-slate-700">Words</span>
          <input
            type="number"
            min={1}
            max={10}
            value={approxWords}
            onChange={(e) => setApproxWords(Math.max(1, Math.min(10, Number(e.target.value) || 4)))}
            className="w-14 px-2 py-1 font-mono tabular-nums bg-white border border-slate-300 rounded"
          />
        </label>

        <label className="flex items-center gap-1.5">
          <span className="font-medium text-slate-700">Mood</span>
          <select
            value={previewMood}
            onChange={(e) => setPreviewMood(e.target.value as SentenceMood)}
            className="px-2 py-1 bg-white border border-slate-300 rounded"
          >
            {MOOD_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>

        {isAdvancedMode && (
        <label className="flex items-center gap-1.5" title={tip('Filter previewed clauses between Active and Passive voice')}>
          <span className="font-medium text-slate-700">Voice</span>
          <select
            value={previewVoice}
            onChange={(e) => setPreviewVoice(e.target.value as 'Auto' | 'Active' | 'Passive')}
            className="px-2 py-1 bg-white border border-slate-300 rounded"
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
        )}

        <label className="flex items-center gap-1.5">
          <span className="font-medium text-slate-700">Tense</span>
          <select
            value={previewTense}
            onChange={(e) => setPreviewTense(e.target.value as 'Pres' | 'Past' | 'Fut')}
            className="px-2 py-1 bg-white border border-slate-300 rounded"
          >
            {TENSE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-1.5">
          <span className="font-medium text-slate-700">Intonation</span>
          <select
            value={intonation}
            onChange={(e) => setIntonation(e.target.value as IntonationContour)}
            className="px-2 py-1 bg-white border border-slate-300 rounded"
          >
            <option value="Auto">Auto (Mood)</option>
            <option value="Declarative">Declarative (↘)</option>
            <option value="QuestionRise">Question Rise (↗)</option>
            <option value="Imperative">Imperative (↘!)</option>
            <option value="ListContinuation">List Continuation (→↗)</option>
            <option value="Flat">Flat (→)</option>
          </select>
        </label>

        <button
          type="button"
          onClick={() => setPreviewSeed((s) => s + 1)}
          className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded whitespace-nowrap shrink-0 tabular-nums"
        >
          Sample New Seed (#{previewSeed})
        </button>
        <button
          type="button"
          onClick={() => speakIpaSequence(surfacePreview, writtenPreview, intonation)}
          disabled={!surfacePreview && !writtenPreview}
          className="px-3 py-1.5 font-medium bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded whitespace-nowrap shrink-0 disabled:opacity-40"
        >
          Pronounce
        </button>
        <button
          type="button"
          onClick={() => {
            const wav = synthesizeIpaWavBytes(surfacePreview, writtenPreview, intonation);
            if (wav.length > 0) downloadBinaryFile(`syntax-seed-${previewSeed}.wav`, wav, 'audio/wav');
          }}
          disabled={!surfacePreview && !writtenPreview}
          className="px-2.5 py-1.5 font-medium bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded whitespace-nowrap shrink-0 disabled:opacity-40"
        >
          Download .wav
        </button>
      </div>

      {/* Rendered Output & Leipzig Interlinear Gloss */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="text-sm font-semibold text-slate-800">Orthographic &amp; Phonological Output</div>
          <div className="border border-slate-300 bg-white rounded p-3 space-y-2">
            <div>
              <div className="text-xs text-slate-500">Written</div>
              <div className="text-base font-semibold text-slate-900">{writtenPreview || '(empty)'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Surface Phonology</div>
              <div className="text-sm font-mono text-slate-700">{surfacePreview || '(empty)'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Linearized Leaves</div>
              <div className="text-xs font-mono text-slate-600">{linearPreview}</div>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-semibold text-slate-800">Interlinear Glossed Text (Leipzig IGT)</div>
          <textarea
            readOnly
            value={igtPreview}
            rows={5}
            className="w-full p-2.5 text-xs font-mono bg-white border border-slate-300 rounded whitespace-pre overflow-x-auto"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-slate-800">Syntax Tree Hierarchy</div>
          <div className="flex items-center gap-1 text-xs">
            {(['split', 'visual', 'text'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTreeViewMode(m)}
                className={`px-2.5 py-1 border rounded capitalize ${
                  treeViewMode === m
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className={treeViewMode === 'split' ? 'grid grid-cols-1 lg:grid-cols-2 gap-3' : 'space-y-3'}>
          {treeViewMode !== 'text' && (
            <SyntaxTreeGraph
              root={treeRootPreview}
              title={`CFG Phrase Structure — ${writtenPreview || state.Name}`}
              filePrefix={`${(state.Name || 'conlang').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-syntax-seed-${previewSeed}`}
            />
          )}
          {treeViewMode !== 'visual' && (
            <textarea
              readOnly
              value={treePreview}
              rows={12}
              className="w-full p-2.5 text-sm font-mono bg-white border border-slate-300 rounded"
            />
          )}
        </div>
      </div>

      {/* Interactive Phrase / Gloss Composer */}
      <div className="border border-slate-300 bg-white rounded p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Interactive Phrase / Gloss Composer</h3>
          <span className="text-xs text-slate-500 font-mono">{composedResult.resolvedSlotsSummary}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5 flex-1 min-w-[240px]">
            <span className="font-medium text-slate-700 whitespace-nowrap">Gloss Prompt:</span>
            <input
              type="text"
              value={compPrompt}
              onChange={(e) => setCompPrompt(e.target.value)}
              placeholder="Optional phrase e.g. big dog see small person past"
              className="w-full px-2.5 py-1.5 text-sm bg-slate-50 border border-slate-300 rounded"
            />
          </label>
          <button
            type="button"
            onClick={() => speakIpaSequence(composedResult.surface, composedResult.written, intonation)}
            className="px-3 py-1.5 text-xs font-medium bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded"
          >
            Pronounce Phrase
          </button>
          <button
            type="button"
            onClick={() => {
              const wav = synthesizeIpaWavBytes(composedResult.surface, composedResult.written, intonation);
              if (wav.length > 0) downloadBinaryFile('composed-phrase.wav', wav, 'audio/wav');
            }}
            disabled={!composedResult.surface && !composedResult.written}
            className="px-2.5 py-1.5 text-xs font-medium bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded disabled:opacity-40"
          >
            Download .wav
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">Subj:</span>
          <select value={compSubj} onChange={(e) => setCompSubj(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 rounded">
            <option value="">{nominalLemmas[0] ?? 'person'} (default)</option>
            {nominalLemmas.map((l) => (
              <option key={`s-${l}`} value={l}>{l}</option>
            ))}
          </select>
          <select value={compSubjNum} onChange={(e) => setCompSubjNum(e.target.value as 'Sing' | 'Pl')} className="px-2 py-1 bg-white border border-slate-300 rounded">
            <option value="Sing">Sing</option>
            <option value="Pl">Pl</option>
          </select>
          <select value={compSubjDet} onChange={(e) => setCompSubjDet(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 rounded">
            <option value="">(no DET)</option>
            {detLemmas.map((l) => (
              <option key={`sd-${l}`} value={l}>{l}</option>
            ))}
          </select>
          <select value={compSubjAdj} onChange={(e) => setCompSubjAdj(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 rounded">
            <option value="">(no ADJ)</option>
            {adjLemmas.map((l) => (
              <option key={`sa-${l}`} value={l}>{l}</option>
            ))}
          </select>

          <span className="font-semibold text-slate-700 ml-2">Verb:</span>
          <select value={compVerb} onChange={(e) => setCompVerb(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 rounded">
            <option value="">{verbLemmas[0] ?? 'see'} (default)</option>
            {verbLemmas.map((l) => (
              <option key={`v-${l}`} value={l}>{l}</option>
            ))}
          </select>

          <span className="font-semibold text-slate-700 ml-2">Obj:</span>
          <select value={compObj} onChange={(e) => setCompObj(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 rounded">
            <option value="">(none / intransitive)</option>
            {nominalLemmas.map((l) => (
              <option key={`o-${l}`} value={l}>{l}</option>
            ))}
          </select>
          <select value={compObjNum} onChange={(e) => setCompObjNum(e.target.value as 'Sing' | 'Pl')} className="px-2 py-1 bg-white border border-slate-300 rounded">
            <option value="Sing">Sing</option>
            <option value="Pl">Pl</option>
          </select>
          <select value={compObjDet} onChange={(e) => setCompObjDet(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 rounded">
            <option value="">(no DET)</option>
            {detLemmas.map((l) => (
              <option key={`od-${l}`} value={l}>{l}</option>
            ))}
          </select>
          <select value={compObjAdj} onChange={(e) => setCompObjAdj(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 rounded">
            <option value="">(no ADJ)</option>
            {adjLemmas.map((l) => (
              <option key={`oa-${l}`} value={l}>{l}</option>
            ))}
          </select>

          <select value={compTense} onChange={(e) => setCompTense(e.target.value as 'Pres' | 'Past' | 'Fut')} className="px-2 py-1 bg-white border border-slate-300 rounded ml-2">
            {TENSE_OPTIONS.map((t) => (
              <option key={`ct-${t}`} value={t}>{t}</option>
            ))}
          </select>
          <select value={compMood} onChange={(e) => setCompMood(e.target.value as SentenceMood)} className="px-2 py-1 bg-white border border-slate-300 rounded">
            {MOOD_OPTIONS.map((m) => (
              <option key={`cm-${m}`} value={m}>{m}</option>
            ))}
          </select>
          <select value={compVoice} onChange={(e) => setCompVoice(e.target.value as 'Active' | 'Passive')} className="px-2 py-1 bg-white border border-slate-300 rounded">
            <option value="Active">Active</option>
            <option value="Passive">Passive</option>
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded space-y-1">
            <div className="text-base font-semibold text-slate-900">{composedResult.written || '(empty)'}</div>
            <div className="text-xs font-mono text-slate-600">{composedResult.surface || '(empty)'}</div>
          </div>
          <textarea
            readOnly
            value={composedResult.igt}
            rows={4}
            className="w-full p-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded whitespace-pre overflow-x-auto"
          />
        </div>

        {composedResult.treeRoot && (
          <SyntaxTreeGraph
            root={composedResult.treeRoot}
            title={`Composed Phrase Structure — ${composedResult.written || '(empty)'}`}
            filePrefix={`${(state.Name || 'conlang').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-composed-tree`}
          />
        )}
      </div>
    </div>
  );
};

