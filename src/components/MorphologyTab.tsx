import React, { useEffect, useMemo, useState } from 'react';
import { AffixType, DerivationalMode, FeatBundle, LanguageProjectState, NumeralConfig, NumeralOrder } from '../core/types';
import {
  buildEngineFromState,
  createDerivedLexeme,
  generateCoreSwadeshStarter,
  generateNumeral,
  generateNumeralTable,
  Morphology,
  normalizeNumeralConfig,
  seedNumeralLexemes,
} from '../core/languageEngine';
import { speakIpaSequence, synthesizeIpaWavBytes } from '../core/audioPreview';
import { downloadBinaryFile } from '../core/download';

interface MorphologyTabProps {
  state: LanguageProjectState;
  onUpdate: (updater: (prev: LanguageProjectState) => LanguageProjectState, label: string) => void;
  isAdvancedMode?: boolean;
  showTooltips?: boolean;
}

const AFFIX_TYPES: AffixType[] = ['Prefix', 'Suffix', 'Infix', 'Circumfix', 'Template', 'Ablaut'];

export const MorphologyTab: React.FC<MorphologyTabProps> = ({
  state,
  onUpdate,
  isAdvancedMode = true,
  showTooltips = true,
}) => {
  const tip = (text: string): string | undefined => (showTooltips ? text : undefined);
  const [newLemma, setNewLemma] = useState('');
  const [newPos, setNewPos] = useState('');
  const [newPhonemes, setNewPhonemes] = useState('');
  const [newGloss, setNewGloss] = useState('');
  const [newEtymology, setNewEtymology] = useState('');
  const [newLexClass, setNewLexClass] = useState('');
  const [newSpelling, setNewSpelling] = useState('');
  const [newIrregulars, setNewIrregulars] = useState('');
  const [newSemanticTags, setNewSemanticTags] = useState('');
  const [newProtoUr, setNewProtoUr] = useState('');

  const [derivMode, setDerivMode] = useState<DerivationalMode>('Compound');
  const [derivBase1, setDerivBase1] = useState('');
  const [derivSecondOrAffix, setDerivSecondOrAffix] = useState('');
  const [derivNewLemma, setDerivNewLemma] = useState('');
  const [derivNewPos, setDerivNewPos] = useState('N');
  const [derivNewGloss, setDerivNewGloss] = useState('');
  const [derivFeedback, setDerivFeedback] = useState('');

  const [newAffixName, setNewAffixName] = useState('');
  const [newAffixPos, setNewAffixPos] = useState('N');
  const [newFeatureName, setNewFeatureName] = useState('Number');
  const [newFeatureValue, setNewFeatureValue] = useState('Pl');
  const [newAffixValue, setNewAffixValue] = useState('-i');
  const [newAffixCondition, setNewAffixCondition] = useState('');
  const [newAffixType, setNewAffixType] = useState<AffixType>('Suffix');

  const [previewLemma, setPreviewLemma] = useState('person');
  const [previewPos, setPreviewPos] = useState('N');
  const [previewFeatureName, setPreviewFeatureName] = useState('Number');
  const [previewFeatureValue, setPreviewFeatureValue] = useState('Pl');
  const [previewTick, setPreviewTick] = useState(0);

  const [testNumeralValue, setTestNumeralValue] = useState<number>(27);
  const [testNumeralOrdinal, setTestNumeralOrdinal] = useState(false);
  const [numeralSeedFeedback, setNumeralSeedFeedback] = useState('');

  const numeralConfig = useMemo(
    () => normalizeNumeralConfig(state.NumeralConfig),
    [state.NumeralConfig]
  );

  const [baseInput, setBaseInput] = useState<string>(String(numeralConfig.base));
  const [subBaseInput, setSubBaseInput] = useState<string>(String(numeralConfig.subBase ?? 0));

  useEffect(() => {
    setBaseInput(String(numeralConfig.base));
  }, [numeralConfig.base]);

  useEffect(() => {
    setSubBaseInput(String(numeralConfig.subBase ?? 0));
  }, [numeralConfig.subBase]);

  const numeralTestResult = useMemo(
    () => generateNumeral(state, testNumeralValue, testNumeralOrdinal),
    [state, testNumeralValue, testNumeralOrdinal]
  );

  const numeralTableRows = useMemo(
    () => generateNumeralTable(state, undefined, testNumeralOrdinal),
    [state, testNumeralOrdinal]
  );

  const updateNumeralConfig = (patch: Partial<NumeralConfig>, label = 'Numeral system updated') => {
    onUpdate(
      (prev) => ({
        ...prev,
        NumeralConfig: normalizeNumeralConfig({
          ...normalizeNumeralConfig(prev.NumeralConfig),
          ...patch,
        }),
      }),
      label
    );
  };

  const commitTypedBase = (rawText: string) => {
    const parsed = Number.parseInt(rawText.trim(), 10);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(2, Math.min(100, parsed));
      setBaseInput(String(clamped));
      if (clamped !== numeralConfig.base) {
        updateNumeralConfig({ base: clamped }, `Counting base set to ${clamped}`);
      }
    } else {
      setBaseInput(String(numeralConfig.base));
    }
  };

  const commitTypedSubBase = (rawText: string) => {
    const parsed = Number.parseInt(rawText.trim(), 10);
    if (Number.isFinite(parsed)) {
      const clamped = parsed >= 2 && parsed < numeralConfig.base ? parsed : 0;
      setSubBaseInput(String(clamped));
      if (clamped !== (numeralConfig.subBase ?? 0)) {
        updateNumeralConfig({ subBase: clamped }, `Numeral sub-base set to ${clamped}`);
      }
    } else {
      setSubBaseInput(String(numeralConfig.subBase ?? 0));
    }
  };

  const handleSeedNumerals = () => {
    const res = seedNumeralLexemes(state, Date.now(), false);
    onUpdate(
      (prev) => ({ ...prev, Lexemes: res.lexemes }),
      `Seeded ${res.addedCount} numeral root(s)`
    );
    setNumeralSeedFeedback(
      `Seeded ${res.addedCount} base-${numeralConfig.base} root(s) (${res.skippedCount} already present).`
    );
  };

  const sortedLexemes = useMemo(
    () => [...state.Lexemes].sort((a, b) => a.Lemma.localeCompare(b.Lemma)),
    [state.Lexemes]
  );

  const previewResult = useMemo(() => {
    void previewTick;
    const engine = buildEngineFromState(state);
    const features = new FeatBundle([{ name: previewFeatureName, value: previewFeatureValue }]);
    return engine.morphology.realizeForPreview(previewLemma, previewPos, features);
  }, [state, previewLemma, previewPos, previewFeatureName, previewFeatureValue, previewTick]);

  const parseIrregularsText = (raw: string): Record<string, string> | undefined => {
    const map: Record<string, string> = {};
    for (const part of raw.split(';')) {
      const idx = part.indexOf(':');
      if (idx <= 0) continue;
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      if (key && val) map[key] = val;
    }
    return Object.keys(map).length > 0 ? map : undefined;
  };

  const formatIrregulars = (irreg?: Record<string, string>): string => {
    if (!irreg) return '';
    return Object.entries(irreg)
      .map(([k, v]) => `${k}: ${v}`)
      .join('; ');
  };

  const addLexeme = () => {
    if (!newLemma.trim()) return;
    const pos = newPos.trim() || 'N';
    const ur = newPhonemes.trim().split(/\s+/).filter(Boolean).join(' ');
    const gloss = newGloss.trim();
    const etymology = newEtymology.trim();
    const lexClass = newLexClass.trim();
    const spelling = newSpelling.trim();
    const irregulars = parseIrregularsText(newIrregulars);
    const semanticTags = newSemanticTags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const protoUr = newProtoUr.trim().split(/\s+/).filter(Boolean).join(' ');
    onUpdate(
      (prev) => ({
        ...prev,
        Lexemes: [
          ...prev.Lexemes.filter((l) => l.Lemma !== newLemma.trim()),
          {
            Lemma: newLemma.trim(),
            Pos: pos,
            UR: ur,
            ...(gloss ? { Gloss: gloss } : {}),
            ...(etymology ? { Etymology: etymology } : {}),
            ...(lexClass ? { LexClass: lexClass } : {}),
            ...(spelling ? { Spelling: spelling } : {}),
            ...(irregulars ? { Irregulars: irregulars } : {}),
            ...(semanticTags.length > 0 ? { SemanticTags: semanticTags } : {}),
            ...(protoUr ? { ProtoUR: protoUr } : {}),
          },
        ],
      }),
      'Lexicon updated'
    );
    setNewLemma('');
    setNewPos('');
    setNewPhonemes('');
    setNewGloss('');
    setNewEtymology('');
    setNewLexClass('');
    setNewSpelling('');
    setNewIrregulars('');
    setNewSemanticTags('');
    setNewProtoUr('');
  };

  const handleDeriveLexeme = () => {
    const base1 = derivBase1.trim() || sortedLexemes[0]?.Lemma || '';
    const second = derivSecondOrAffix.trim() || sortedLexemes[1]?.Lemma || '';
    if (!base1 || !second) {
      setDerivFeedback('Specify base stem and second stem/affix.');
      return;
    }
    const res = createDerivedLexeme(
      state,
      derivMode,
      base1,
      second,
      derivNewLemma,
      derivNewPos,
      derivNewGloss
    );
    onUpdate(
      (prev) => ({
        ...prev,
        Lexemes: [...prev.Lexemes.filter((l) => l.Lemma !== res.entry.Lemma), res.entry],
      }),
      `Derived lexeme '${res.entry.Lemma}'`
    );
    setDerivFeedback(
      res.phonotacticIssues.length === 0
        ? `Added "${res.entry.Lemma}" [${res.surfacePronunciation}] → ${res.orthographicForm}`
        : `Added "${res.entry.Lemma}" (${res.phonotacticIssues.length} phonotactic note(s))`
    );
    setDerivNewLemma('');
    setDerivNewGloss('');
  };

  const handleSeedSwadesh = () => {
    const res = generateCoreSwadeshStarter(state, Date.now(), false);
    onUpdate(
      (prev) => ({ ...prev, Lexemes: res.lexemes }),
      `Seeded ${res.addedCount} core Swadesh root(s)`
    );
    setDerivFeedback(`Seeded ${res.addedCount} core Swadesh root(s) (${res.skippedCount} already present).`);
  };

  const removeLexeme = (lemma: string) => {
    onUpdate(
      (prev) => ({
        ...prev,
        Lexemes: prev.Lexemes.filter((l) => l.Lemma !== lemma),
      }),
      'Lexicon updated'
    );
  };

  const addAffix = () => {
    if (!newAffixName.trim()) return;
    onUpdate(
      (prev) => ({
        ...prev,
        Affixes: [
          ...prev.Affixes,
          {
            Name: newAffixName.trim(),
            Pos: newAffixPos.trim() || 'N',
            FeatureName: newFeatureName.trim(),
            FeatureValue: newFeatureValue.trim(),
            Affix: newAffixValue.trim(),
            IsPrefix: newAffixType === 'Prefix',
            AffixType: newAffixType,
            Condition: newAffixCondition.trim(),
            Enabled: true,
          },
        ],
      }),
      'Morphology rules updated'
    );
    setNewAffixName('');
    setNewAffixCondition('');
  };

  const toggleAffix = (index: number) => {
    onUpdate(
      (prev) => ({
        ...prev,
        Affixes: prev.Affixes.map((a, i) => (i === index ? { ...a, Enabled: !a.Enabled } : a)),
      }),
      'Morphology rules updated'
    );
  };

  const moveAffix = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= state.Affixes.length) return;
    onUpdate((prev) => {
      const list = [...prev.Affixes];
      const [item] = list.splice(index, 1);
      list.splice(target, 0, item);
      return { ...prev, Affixes: list };
    }, 'Morphology rule reordered');
  };

  const removeAffix = (index: number) => {
    onUpdate(
      (prev) => ({
        ...prev,
        Affixes: prev.Affixes.filter((_, i) => i !== index),
      }),
      'Morphology rules updated'
    );
  };

  return (
    <div className="p-5 space-y-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h3 className="text-base font-bold text-slate-900">Lexicon</h3>
          <button
            type="button"
            onClick={handleSeedSwadesh}
            title={tip('Automatically populate essential everyday words like water, fire, person, eat, and see')}
            className="px-3 py-1 text-xs font-medium bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded"
          >
            Seed Core Swadesh Lexicon
          </button>
        </div>
        <div className="border border-slate-300 bg-white rounded max-h-56 overflow-y-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-slate-100 border-b border-slate-300 text-xs text-slate-700 sticky top-0">
              <tr>
                <th className="px-2.5 py-1.5 font-semibold">Lemma</th>
                <th className="px-2.5 py-1.5 font-semibold w-14">POS</th>
                <th className="px-2.5 py-1.5 font-semibold">Gloss</th>
                <th className="px-2.5 py-1.5 font-semibold">UR</th>
                <th className="px-2.5 py-1.5 font-semibold">Etymology</th>
                <th className="px-2.5 py-1.5 font-semibold">Class</th>
                <th className="px-2.5 py-1.5 font-semibold">Proto UR</th>
                <th className="px-2.5 py-1.5 font-semibold">Spelling</th>
                <th className="px-2.5 py-1.5 font-semibold">Tags</th>
                <th className="px-2.5 py-1.5 font-semibold">Irregulars</th>
                <th className="px-2.5 py-1.5 w-28"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedLexemes.map((lex) => (
                <tr key={lex.Lemma} className="hover:bg-slate-50">
                  <td className="px-2.5 py-1.5 font-medium">{lex.Lemma}</td>
                  <td className="px-2.5 py-1.5 font-mono text-xs">{lex.Pos}</td>
                  <td className="px-2.5 py-1.5 text-xs text-slate-700">{lex.Gloss ?? ''}</td>
                  <td className="px-2.5 py-1.5 font-mono text-xs">{lex.UR}</td>
                  <td className="px-2.5 py-1.5 text-xs text-slate-600">{lex.Etymology ?? ''}</td>
                  <td className="px-2.5 py-1.5 font-mono text-xs text-indigo-700">{lex.LexClass ?? ''}</td>
                  <td className="px-2.5 py-1.5 font-mono text-xs text-slate-500">{lex.ProtoUR ?? ''}</td>
                  <td className="px-2.5 py-1.5 text-xs text-slate-700">{lex.Spelling ?? ''}</td>
                  <td className="px-2.5 py-1.5 font-mono text-[11px] text-emerald-700">
                    {lex.SemanticTags?.join(', ') ?? ''}
                  </td>
                  <td className="px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                    {formatIrregulars(lex.Irregulars)}
                  </td>
                  <td className="px-2.5 py-1.5 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => speakIpaSequence(lex.UR.replace(/\s+/g, ''), lex.Spelling ?? lex.Lemma)}
                      className="px-1.5 py-0.5 text-[11px] font-medium bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-300 rounded"
                      title="Pronounce UR"
                    >
                      Play
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const wav = synthesizeIpaWavBytes(lex.UR.replace(/\s+/g, ''), lex.Spelling ?? lex.Lemma);
                        if (wav.length > 0) downloadBinaryFile(`${lex.Lemma || 'lexeme'}.wav`, wav, 'audio/wav');
                      }}
                      className="px-1.5 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded"
                      title="Export UR .wav"
                    >
                      .wav
                    </button>
                    <button
                      type="button"
                      onClick={() => removeLexeme(lex.Lemma)}
                      className="px-2 py-0.5 text-xs bg-slate-100 hover:bg-rose-50 hover:text-rose-700 border border-slate-300 rounded"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-2.5">
          <input
            type="text"
            value={newLemma}
            onChange={(e) => setNewLemma(e.target.value)}
            placeholder="Lemma"
            title={tip('Dictionary name or base form for this word')}
            className="w-24 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
          />
          <input
            type="text"
            value={newPos}
            onChange={(e) => setNewPos(e.target.value)}
            placeholder="POS (N/V/DET)"
            title={tip('Part of speech: N (noun), V (verb), ADJ (adjective), DET (determiner), PREP')}
            className="w-24 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
          />
          <input
            type="text"
            value={newGloss}
            onChange={(e) => setNewGloss(e.target.value)}
            placeholder="Gloss (English meaning)"
            title={tip('English translation or meaning')}
            className="w-36 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
          />
          <input
            type="text"
            value={newPhonemes}
            onChange={(e) => setNewPhonemes(e.target.value)}
            placeholder="UR (e.g. ˈk æ t)"
            title={tip('Space-separated IPA sounds forming the root word')}
            className="w-32 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded font-mono"
          />
          {isAdvancedMode && (
            <>
              <input
                type="text"
                value={newEtymology}
                onChange={(e) => setNewEtymology(e.target.value)}
                placeholder="Etymology / Origin"
                title={tip('Historical origin note for this root')}
                className="w-36 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
              />
              <input
                type="text"
                value={newLexClass}
                onChange={(e) => setNewLexClass(e.target.value)}
                placeholder="Class"
                title={tip('Grammatical gender, noun class, or conjugation group')}
                className="w-20 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
              />
              <input
                type="text"
                value={newProtoUr}
                onChange={(e) => setNewProtoUr(e.target.value)}
                placeholder="Proto UR (opt)"
                title={tip('Ancestral proto-language pronunciation')}
                className="w-28 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded font-mono"
              />
              <input
                type="text"
                value={newSpelling}
                onChange={(e) => setNewSpelling(e.target.value)}
                placeholder="Spelling (opt)"
                title={tip('Optional irregular spelling override')}
                className="w-24 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
              />
              <input
                type="text"
                value={newSemanticTags}
                onChange={(e) => setNewSemanticTags(e.target.value)}
                placeholder="Tags (animate, subj:animate)"
                title={tip('Semantic agreement or selection tags')}
                className="w-40 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded font-mono"
              />
              <input
                type="text"
                value={newIrregulars}
                onChange={(e) => setNewIrregulars(e.target.value)}
                placeholder="Irregulars (Number=Pl: ˈm aɪ s)"
                title={tip('Explicit suppletive or irregular forms')}
                className="w-40 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded font-mono"
              />
            </>
          )}
          <button
            type="button"
            onClick={addLexeme}
            disabled={!newLemma.trim()}
            title={tip('Add or update this word in the lexicon')}
            className="px-3 py-1.5 text-sm bg-slate-800 text-white rounded hover:bg-slate-700 disabled:opacity-40"
          >
            Add Lexeme
          </button>
        </div>

        {isAdvancedMode && (
        <div className="mt-3 p-3 bg-white border border-slate-300 rounded space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-800">Derivational Word Formation &amp; Compounding</span>
            {derivFeedback && <span className="text-xs text-emerald-700 font-medium">{derivFeedback}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <select
              value={derivMode}
              onChange={(e) => setDerivMode(e.target.value as DerivationalMode)}
              className="px-2 py-1 bg-white border border-slate-300 rounded"
            >
              <option value="Compound">Compound</option>
              <option value="Prefix">Prefix</option>
              <option value="Suffix">Suffix</option>
            </select>
            <input
              type="text"
              list="lexeme-lemma-list"
              value={derivBase1}
              onChange={(e) => setDerivBase1(e.target.value)}
              placeholder={`Base 1 (e.g. ${sortedLexemes[0]?.Lemma ?? 'person'})`}
              className="w-32 px-2.5 py-1 bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              list="lexeme-lemma-list"
              value={derivSecondOrAffix}
              onChange={(e) => setDerivSecondOrAffix(e.target.value)}
              placeholder={derivMode === 'Compound' ? `Stem 2 (e.g. ${sortedLexemes[1]?.Lemma ?? 'water'})` : 'Affix phones (e.g. n a)'}
              className="w-36 px-2.5 py-1 bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              value={derivNewLemma}
              onChange={(e) => setDerivNewLemma(e.target.value)}
              placeholder="New Lemma"
              className="w-28 px-2.5 py-1 bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              value={derivNewPos}
              onChange={(e) => setDerivNewPos(e.target.value)}
              placeholder="POS"
              className="w-16 px-2.5 py-1 bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              value={derivNewGloss}
              onChange={(e) => setDerivNewGloss(e.target.value)}
              placeholder="Derived Gloss"
              className="w-36 px-2.5 py-1 bg-white border border-slate-300 rounded"
            />
            <button
              type="button"
              onClick={handleDeriveLexeme}
              className="px-3 py-1 bg-slate-800 text-white rounded hover:bg-slate-700"
            >
              Derive &amp; Add
            </button>
          </div>
          <datalist id="lexeme-lemma-list">
            {sortedLexemes.map((l) => (
              <option key={l.Lemma} value={l.Lemma} />
            ))}
          </datalist>
        </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 border border-slate-300 bg-white rounded max-h-56 overflow-y-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-slate-100 border-b border-slate-300 text-xs text-slate-700 sticky top-0">
              <tr>
                <th className="px-2 py-1.5 font-semibold w-10">On</th>
                <th className="px-2 py-1.5 font-semibold">Name</th>
                <th className="px-2 py-1.5 font-semibold">POS</th>
                <th className="px-2 py-1.5 font-semibold">Feat</th>
                <th className="px-2 py-1.5 font-semibold">Val</th>
                <th className="px-2 py-1.5 font-semibold">Affix</th>
                <th className="px-2 py-1.5 font-semibold">Condition</th>
                <th className="px-2 py-1.5 font-semibold">Kind</th>
                <th className="px-2 py-1.5 w-28"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.Affixes.map((afx, idx) => (
                <tr key={`${afx.Name}-${idx}`} className="hover:bg-slate-50">
                  <td className="px-2 py-1.5">
                    <input
                      type="checkbox"
                      checked={afx.Enabled}
                      onChange={() => toggleAffix(idx)}
                    />
                  </td>
                  <td className="px-2 py-1.5">{afx.Name}</td>
                  <td className="px-2 py-1.5 font-mono text-xs">{afx.Pos}</td>
                  <td className="px-2 py-1.5 text-xs">{afx.FeatureName}</td>
                  <td className="px-2 py-1.5 text-xs">{afx.FeatureValue}</td>
                  <td className="px-2 py-1.5 font-mono text-xs">{afx.Affix}</td>
                  <td className="px-2 py-1.5 font-mono text-[11px] text-slate-600">{afx.Condition ?? ''}</td>
                  <td className="px-2 py-1.5 text-xs text-slate-500">
                    {Morphology.getEffectiveAffixType({ affixType: afx.AffixType, isPrefix: afx.IsPrefix })}
                  </td>
                  <td className="px-2 py-1.5 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => moveAffix(idx, -1)}
                      disabled={idx === 0}
                      className="px-1.5 py-0.5 text-xs bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded disabled:opacity-40"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveAffix(idx, 1)}
                      disabled={idx === state.Affixes.length - 1}
                      className="px-1.5 py-0.5 text-xs bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded disabled:opacity-40"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAffix(idx)}
                      className="px-2 py-0.5 text-xs bg-slate-100 hover:bg-rose-50 hover:text-rose-700 border border-slate-300 rounded"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-1.5">
          <div className="text-sm font-semibold text-slate-800">Add Affix / Allomorph Rule</div>
          <input
            type="text"
            value={newAffixName}
            onChange={(e) => setNewAffixName(e.target.value)}
            placeholder="Name (e.g. Plural /s/)"
            className="w-full px-2.5 py-1 text-sm bg-white border border-slate-300 rounded"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={newAffixPos}
              onChange={(e) => setNewAffixPos(e.target.value)}
              placeholder="POS"
              className="w-full px-2.5 py-1 text-sm bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              value={newAffixValue}
              onChange={(e) => setNewAffixValue(e.target.value)}
              placeholder="Affix (-s, um, ge+...+t, C1 a C2 a, a -> o, V -> [-back])"
              className="w-full px-2.5 py-1 text-sm bg-white border border-slate-300 rounded font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={newFeatureName}
              onChange={(e) => setNewFeatureName(e.target.value)}
              placeholder="Feature (Number/Tense/Class)"
              className="w-full px-2.5 py-1 text-sm bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              value={newFeatureValue}
              onChange={(e) => setNewFeatureValue(e.target.value)}
              placeholder="Feature Value"
              className="w-full px-2.5 py-1 text-sm bg-white border border-slate-300 rounded"
            />
          </div>
          {isAdvancedMode && (
            <>
              <input
                type="text"
                value={newAffixCondition}
                onChange={(e) => setNewAffixCondition(e.target.value)}
                placeholder="Condition (e.g. [+sibilant], [class=Fem])"
                title={tip('Optional phonological or class condition limiting when this affix applies')}
                className="w-full px-2.5 py-1 text-sm bg-white border border-slate-300 rounded font-mono"
              />
              <label className="flex items-center justify-between gap-2 text-xs text-slate-700" title={tip('Select Prefix, Suffix, Infix, Circumfix, Semitic-style Template, or Ablaut vowel shift')}>
                <span>Morphology Kind:</span>
                <select
                  value={newAffixType}
                  onChange={(e) => setNewAffixType(e.target.value as AffixType)}
                  className="px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                >
                  {AFFIX_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <button
            type="button"
            onClick={addAffix}
            disabled={!newAffixName.trim()}
            title={tip('Add this prefix, suffix, or word-ending rule')}
            className="w-full px-3 py-1.5 text-sm bg-slate-800 text-white rounded hover:bg-slate-700 disabled:opacity-40"
          >
            Add Rule
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-sm font-semibold text-slate-800">Preview Realizer</div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={previewLemma}
            onChange={(e) => setPreviewLemma(e.target.value)}
            placeholder="Lemma"
            className="w-28 px-2.5 py-1 text-sm bg-white border border-slate-300 rounded"
          />
          <input
            type="text"
            value={previewPos}
            onChange={(e) => setPreviewPos(e.target.value)}
            placeholder="POS"
            className="w-16 px-2.5 py-1 text-sm bg-white border border-slate-300 rounded"
          />
          <input
            type="text"
            value={previewFeatureName}
            onChange={(e) => setPreviewFeatureName(e.target.value)}
            placeholder="Feature"
            className="w-28 px-2.5 py-1 text-sm bg-white border border-slate-300 rounded"
          />
          <input
            type="text"
            value={previewFeatureValue}
            onChange={(e) => setPreviewFeatureValue(e.target.value)}
            placeholder="Value"
            className="w-28 px-2.5 py-1 text-sm bg-white border border-slate-300 rounded"
          />
          <button
            type="button"
            onClick={() => setPreviewTick((n) => n + 1)}
            className="px-3 py-1 text-sm bg-slate-200 hover:bg-slate-300 border border-slate-300 rounded"
          >
            Preview
          </button>
          <button
            type="button"
            onClick={() => speakIpaSequence(previewResult, previewLemma)}
            disabled={!previewResult}
            className="px-3 py-1 text-xs font-medium bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded disabled:opacity-40"
          >
            Pronounce
          </button>
          <button
            type="button"
            onClick={() => {
              const wav = synthesizeIpaWavBytes(previewResult, previewLemma);
              if (wav.length > 0) downloadBinaryFile(`${previewLemma || 'morpheme'}.wav`, wav, 'audio/wav');
            }}
            disabled={!previewResult}
            className="px-2.5 py-1 text-xs font-medium bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded disabled:opacity-40"
          >
            Download .wav
          </button>
        </div>
        <input
          type="text"
          readOnly
          value={previewResult}
          className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded"
        />
      </div>

      <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">Numeral &amp; Counting System Generator</h3>
            <p className="text-xs text-slate-600">
              Type any counting base (2–100, e.g. 10, 20, or 60 sexagesimal), optional sub-base, constituent order, linkers, ordinals, and classifiers.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {numeralSeedFeedback && (
              <span className="text-xs font-medium text-emerald-700">{numeralSeedFeedback}</span>
            )}
            <button
              type="button"
              onClick={handleSeedNumerals}
              className="px-3 py-1.5 text-xs font-medium bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded"
            >
              Seed Base-{numeralConfig.base} Numerals to Lexicon
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs">
          <label className="space-y-1">
            <span className="block font-semibold text-slate-700">Counting Base</span>
            <input
              type="number"
              min={2}
              max={100}
              list="numeral-base-presets"
              value={baseInput}
              onChange={(e) => {
                const v = e.target.value;
                setBaseInput(v);
                const parsed = Number.parseInt(v.trim(), 10);
                if (Number.isFinite(parsed) && parsed >= 2 && parsed <= 100) {
                  updateNumeralConfig({ base: parsed }, `Counting base set to ${parsed}`);
                }
              }}
              onBlur={(e) => commitTypedBase(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTypedBase(baseInput);
              }}
              title="Type any base from 2 to 100 (e.g. 5, 8, 10, 12, 20, 60)"
              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm font-mono"
            />
            <datalist id="numeral-base-presets">
              <option value="2">Base-2 (Binary)</option>
              <option value="5">Base-5 (Quinary)</option>
              <option value="8">Base-8 (Octal)</option>
              <option value="10">Base-10 (Decimal)</option>
              <option value="12">Base-12 (Duodecimal)</option>
              <option value="16">Base-16 (Hexadecimal)</option>
              <option value="20">Base-20 (Vigesimal)</option>
              <option value="60">Base-60 (Sexagesimal / Sumerian)</option>
            </datalist>
          </label>
          {isAdvancedMode && (
            <>
          <label className="space-y-1">
            <span className="block font-semibold text-slate-700">Sub-Base (0=off)</span>
            <input
              type="number"
              min={0}
              max={Math.max(0, numeralConfig.base - 1)}
              list="numeral-subbase-presets"
              value={subBaseInput}
              onChange={(e) => {
                const v = e.target.value;
                setSubBaseInput(v);
                const parsed = Number.parseInt(v.trim(), 10);
                if (Number.isFinite(parsed) && (parsed === 0 || (parsed >= 2 && parsed < numeralConfig.base))) {
                  updateNumeralConfig({ subBase: parsed }, `Numeral sub-base set to ${parsed}`);
                }
              }}
              onBlur={(e) => commitTypedSubBase(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTypedSubBase(subBaseInput);
              }}
              title="Optional internal sub-base (e.g. 10 for Base-60 Sumerian)"
              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm font-mono"
            />
            <datalist id="numeral-subbase-presets">
              <option value="0">0 (None)</option>
              <option value="5">5 (Quinary sub-base)</option>
              <option value="10">10 (Decimal sub-base)</option>
              <option value="20">20 (Vigesimal sub-base)</option>
            </datalist>
          </label>
            </>
          )}
          <label className="space-y-1">
            <span className="block font-semibold text-slate-700">Order</span>
            <select
              value={numeralConfig.order}
              onChange={(e) => updateNumeralConfig({ order: e.target.value as NumeralOrder })}
              title={tip('Whether larger numeral units come before smaller ones (twenty-seven) or after (seven-and-twenty)')}
              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm"
            >
              <option value="BigToSmall">Big-to-Small (20+7)</option>
              <option value="SmallToBig">Small-to-Big (7+20)</option>
            </select>
          </label>
          {isAdvancedMode && (
            <>
          <label className="space-y-1">
            <span className="block font-semibold text-slate-700">Additive Linker</span>
            <input
              type="text"
              value={numeralConfig.additiveLinker}
              onChange={(e) => updateNumeralConfig({ additiveLinker: e.target.value })}
              placeholder="e.g. e t / na"
              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="block font-semibold text-slate-700">Multiplier Linker</span>
            <input
              type="text"
              value={numeralConfig.multiplierLinker}
              onChange={(e) => updateNumeralConfig({ multiplierLinker: e.target.value })}
              placeholder="opt"
              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="block font-semibold text-slate-700">Ordinal Prefix</span>
            <input
              type="text"
              value={numeralConfig.ordinalPrefix}
              onChange={(e) => updateNumeralConfig({ ordinalPrefix: e.target.value })}
              placeholder="e.g. k e -"
              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="block font-semibold text-slate-700">Ordinal Suffix</span>
            <input
              type="text"
              value={numeralConfig.ordinalSuffix}
              onChange={(e) => updateNumeralConfig({ ordinalSuffix: e.target.value })}
              placeholder="e.g. -t o"
              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="block font-semibold text-slate-700">Classifier</span>
            <input
              type="text"
              value={numeralConfig.classifier}
              onChange={(e) => updateNumeralConfig({ classifier: e.target.value })}
              placeholder="e.g. k o"
              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm font-mono"
            />
          </label>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <span>Test Integer:</span>
            <input
              type="number"
              min={0}
              max={9999}
              value={testNumeralValue}
              onChange={(e) => setTestNumeralValue(Math.max(0, Math.min(9999, Number(e.target.value) || 0)))}
              className="w-24 px-2 py-1 text-sm bg-white border border-slate-300 rounded font-mono"
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={testNumeralOrdinal}
              onChange={(e) => setTestNumeralOrdinal(e.target.checked)}
            />
            <span>Ordinal form</span>
          </label>
          <div className="flex-1 text-xs flex flex-wrap items-center gap-2">
            <span className="px-2 py-1 bg-white border border-slate-300 rounded font-semibold text-slate-900">
              {numeralTestResult.written}
            </span>
            <span className="font-mono text-indigo-700">[{numeralTestResult.surfaceForm}]</span>
            <span className="text-slate-500">({numeralTestResult.glossBreakdown})</span>
          </div>
          <button
            type="button"
            onClick={() => speakIpaSequence(numeralTestResult.surfaceForm, numeralTestResult.written)}
            disabled={!numeralTestResult.surfaceForm}
            className="px-2.5 py-1 text-xs font-medium bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded disabled:opacity-40"
          >
            Pronounce
          </button>
          <button
            type="button"
            onClick={() => {
              const wav = synthesizeIpaWavBytes(numeralTestResult.surfaceForm, numeralTestResult.written);
              if (wav.length > 0) downloadBinaryFile(`numeral-${testNumeralValue}.wav`, wav, 'audio/wav');
            }}
            disabled={!numeralTestResult.surfaceForm}
            className="px-2.5 py-1 text-xs font-medium bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded disabled:opacity-40"
          >
            Download .wav
          </button>
        </div>

        <div className="border border-slate-200 rounded max-h-52 overflow-y-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 sticky top-0">
              <tr>
                <th className="px-2.5 py-1.5 w-14">Value</th>
                <th className="px-2.5 py-1.5">Gloss Breakdown</th>
                <th className="px-2.5 py-1.5">Underlying (UR)</th>
                <th className="px-2.5 py-1.5">Surface (SR)</th>
                <th className="px-2.5 py-1.5">Written</th>
                <th className="px-2.5 py-1.5 w-20"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {numeralTableRows.map((row) => (
                <tr key={row.value} className="hover:bg-slate-50">
                  <td className="px-2.5 py-1 font-mono font-bold text-slate-900">{row.value}</td>
                  <td className="px-2.5 py-1 text-slate-600">{row.glossBreakdown}</td>
                  <td className="px-2.5 py-1 font-mono text-slate-500">{row.underlyingForm}</td>
                  <td className="px-2.5 py-1 font-mono text-slate-800">[{row.surfaceForm}]</td>
                  <td className="px-2.5 py-1 font-semibold text-indigo-800">{row.written}</td>
                  <td className="px-2.5 py-1 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => speakIpaSequence(row.surfaceForm, row.written)}
                      className="px-1.5 py-0.5 text-[11px] font-medium bg-slate-100 hover:bg-indigo-50 border border-slate-300 rounded"
                      title="Pronounce numeral"
                    >
                      Play
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const wav = synthesizeIpaWavBytes(row.surfaceForm, row.written);
                        if (wav.length > 0) downloadBinaryFile(`numeral-${row.value}.wav`, wav, 'audio/wav');
                      }}
                      className="px-1.5 py-0.5 text-[11px] font-medium bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded"
                      title="Export numeral .wav"
                    >
                      .wav
                    </button>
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
