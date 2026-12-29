import React, { useEffect, useMemo, useState } from 'react';
import {
  AdpositionOrder,
  LanguageProjectState,
  ModifierOrder,
  WordOrder,
} from '../core/types';
import { buildEngineFromState, TOP_10_LANGUAGE_PRESETS } from '../core/languageEngine';
import { RNG } from '../core/rng';
import { speakIpaSequence } from '../core/audioPreview';
import {
  blendLanguagePresets,
  buildExpressLanguageProject,
  DEFAULT_EXPRESS_RECIPE,
  ExpressInventorySize,
  ExpressLanguageRecipe,
  ExpressScriptLook,
  ExpressSoundVibe,
  ExpressSyllableComplexity,
} from '../core/expressBuilder';

interface ExpressWizardModalProps {
  open: boolean;
  initialTab?: 'express' | 'blender';
  onCreateProject: (project: LanguageProjectState, startBasicWithStepper: boolean) => void;
  onClose: () => void;
}

type BuilderTab = 'express' | 'blender';

export const ExpressWizardModal: React.FC<ExpressWizardModalProps> = ({
  open,
  initialTab = 'express',
  onCreateProject,
  onClose,
}) => {
  const [tab, setTab] = useState<BuilderTab>(initialTab);
  const [recipe, setRecipe] = useState<ExpressLanguageRecipe>({ ...DEFAULT_EXPRESS_RECIPE });
  const [blenderSoundId, setBlenderSoundId] = useState('japanese');
  const [blenderGrammarId, setBlenderGrammarId] = useState('latin');
  const [blenderScriptId, setBlenderScriptId] = useState('arabic');
  const [blenderCustomName, setBlenderCustomName] = useState('');
  const [blenderSeed, setBlenderSeed] = useState(707);
  const [startBasicWithStepper, setStartBasicWithStepper] = useState(true);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const previewProject = useMemo(() => {
    return tab === 'express'
      ? buildExpressLanguageProject(recipe)
      : blendLanguagePresets(
          blenderSoundId,
          blenderGrammarId,
          blenderScriptId,
          blenderCustomName,
          blenderSeed
        );
  }, [tab, recipe, blenderSoundId, blenderGrammarId, blenderScriptId, blenderCustomName, blenderSeed]);

  const previewDetails = useMemo(() => {
    const engine = buildEngineFromState(previewProject);
    const sample = engine.generateSentence(new RNG(tab === 'express' ? recipe.seed : blenderSeed), {
      clauseType: previewProject.ClauseTemplate,
      approxWords: 5,
    });
    const starterSample = previewProject.Lexemes
      .filter((l) => l.Pos === 'N' || l.Pos === 'V' || l.Pos === 'ADJ' || l.Pos === 'NUM')
      .slice(0, 8)
      .map((l) => `${l.Gloss || l.Lemma}: /${l.UR.replace(/\s+/g, '')}/`)
      .join('  ·  ');
    const sentenceEnglish = sample.tree
      .linearize()
      .filter((n) => Boolean(n.lemmaId))
      .map((n) => n.lemmaId)
      .join(' ');
    return {
      sentenceWritten: sample.written,
      sentenceIpa: sample.surface,
      sentenceEnglish,
      starterSample,
    };
  }, [previewProject, tab, recipe.seed, blenderSeed]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="express-wizard-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl overflow-hidden text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 id="express-wizard-title" className="text-base font-semibold">
              Express Language Wizard &amp; Preset Blender
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Build a complete, speakable constructed language in seconds using plain-English choices—or blend showcase presets together.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-700 px-5 pt-2 gap-1 bg-slate-50 dark:bg-slate-950/50 text-xs font-medium">
          <button
            type="button"
            onClick={() => setTab('express')}
            className={`px-3.5 py-2 border-b-2 transition-colors whitespace-nowrap ${
              tab === 'express'
                ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-900'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            1. Guided Express Builder
          </button>
          <button
            type="button"
            onClick={() => setTab('blender')}
            className={`px-3.5 py-2 border-b-2 transition-colors whitespace-nowrap ${
              tab === 'blender'
                ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-900'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            2. Quick-Start Preset Blender
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 max-h-[68vh] overflow-y-auto">
          <div className="lg:col-span-7 space-y-4 text-sm">
            {tab === 'express' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Language Name
                    </span>
                    <input
                      type="text"
                      value={recipe.name}
                      onChange={(e) => setRecipe((p) => ({ ...p, name: e.target.value }))}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Overall Sound Feel
                    </span>
                    <select
                      value={recipe.soundVibe}
                      onChange={(e) => setRecipe((p) => ({ ...p, soundVibe: e.target.value as ExpressSoundVibe }))}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                    >
                      <option value="Flowing">Flowing &amp; Melodic (Vowels + l, m, n, r)</option>
                      <option value="Crisp">Crisp &amp; Staccato (Clean stops + bright vowels)</option>
                      <option value="Harsh">Harsh &amp; Guttural (Velar / uvular / emphatic)</option>
                      <option value="Breathy">Breathy &amp; Whispered (Aspirated &amp; fricatives)</option>
                      <option value="Balanced">Balanced Everyday Blend</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Syllable Difficulty
                    </span>
                    <select
                      value={recipe.syllableComplexity}
                      onChange={(e) =>
                        setRecipe((p) => ({ ...p, syllableComplexity: e.target.value as ExpressSyllableComplexity }))
                      }
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                    >
                      <option value="Simple">Simple Open Syllables (ma, ka, ta)</option>
                      <option value="Moderate">Moderate Closed Syllables (mak, tan)</option>
                      <option value="Complex">Complex Consonant Clusters (strak, prun)</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Sound Palette Size
                    </span>
                    <select
                      value={recipe.inventorySize}
                      onChange={(e) =>
                        setRecipe((p) => ({ ...p, inventorySize: e.target.value as ExpressInventorySize }))
                      }
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                    >
                      <option value="Compact">Compact &amp; Minimal (9C / 4V)</option>
                      <option value="Medium">Standard Everyday (13C / 5V)</option>
                      <option value="Rich">Rich &amp; Expressive (18C / 7V)</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Sentence Word Order
                    </span>
                    <select
                      value={recipe.wordOrder}
                      onChange={(e) => setRecipe((p) => ({ ...p, wordOrder: e.target.value as WordOrder }))}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                    >
                      <option value="SVO">SVO — Subject Verb Object ("Dogs chase cats")</option>
                      <option value="SOV">SOV — Subject Object Verb ("Dogs cats chase")</option>
                      <option value="VSO">VSO — Verb Subject Object ("Chase dogs cats")</option>
                      <option value="VOS">VOS — Verb Object Subject</option>
                      <option value="OVS">OVS — Object Verb Subject</option>
                      <option value="OSV">OSV — Object Subject Verb</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Adjective &amp; Location Style
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={recipe.adjectiveOrder}
                        onChange={(e) =>
                          setRecipe((p) => ({ ...p, adjectiveOrder: e.target.value as ModifierOrder }))
                        }
                        className="px-2 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                      >
                        <option value="BeforeNoun">Adj Before Noun</option>
                        <option value="AfterNoun">Adj After Noun</option>
                      </select>
                      <select
                        value={recipe.adpositionType}
                        onChange={(e) =>
                          setRecipe((p) => ({ ...p, adpositionType: e.target.value as AdpositionOrder }))
                        }
                        className="px-2 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                      >
                        <option value="Preposition">Prepositions ("in house")</option>
                        <option value="Postposition">Postpositions ("house in")</option>
                      </select>
                    </div>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Counting System Base
                    </span>
                    <select
                      value={recipe.numeralBase}
                      onChange={(e) => setRecipe((p) => ({ ...p, numeralBase: Number(e.target.value) || 10 }))}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                    >
                      <option value={10}>Base 10 — Decimal (Standard)</option>
                      <option value={20}>Base 20 — Vigesimal (Finger &amp; Toe)</option>
                      <option value={12}>Base 12 — Duodecimal (Dozenal)</option>
                      <option value={60}>Base 60 — Sexagesimal (Sumerian)</option>
                      <option value={8}>Base 8 — Octal</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Script &amp; Visual Style
                    </span>
                    <select
                      value={recipe.scriptLook}
                      onChange={(e) => setRecipe((p) => ({ ...p, scriptLook: e.target.value as ExpressScriptLook }))}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                    >
                      <option value="RomanceCursive">Flowing Connected Cursive (LTR)</option>
                      <option value="LatinPrint">Clean Geometric Alphabet (LTR)</option>
                      <option value="LatinMonumental">Roman Imperial Monumental Lapidary (LTR)</option>
                      <option value="OldEnglishInsular">Insular Anglo-Saxon &amp; Runes (LTR)</option>
                      <option value="AncientGreek">Classical Greek Script (LTR)</option>
                      <option value="KoreanHangul">Hangul Featural Syllable Blocks (LTR)</option>
                      <option value="WelshInsular">Coelbren &amp; Insular Celtic (LTR)</option>
                      <option value="AramaicAbjad">Estrangelo Aramaic Abjad (RTL)</option>
                      <option value="CherokeeSyllabary">Cherokee Sequoyah Syllabary (LTR)</option>
                      <option value="MongolianVertical">Traditional Vertical Mongolian Spine (TTB-LTR)</option>
                      <option value="EgyptianHieroglyphs">Egyptian Hieroglyphs &amp; Determinatives (LTR)</option>
                      <option value="CopticAlphabet">Coptic Alphabet (LTR)</option>
                      <option value="NavajoOrthography">Diné Bizaad / Navajo Orthography (LTR)</option>
                      <option value="ArabicCalligraphy">Right-to-Left Calligraphic (RTL)</option>
                      <option value="RunicAngular">Angular Carved Script (LTR)</option>
                      <option value="VerticalBrush">Vertical Ink Columns (Top-to-Bottom)</option>
                      <option value="SumerianWedge">Impressed Clay Wedge Glyphs</option>
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap gap-5 pt-1 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recipe.markPluralNouns}
                      onChange={(e) => setRecipe((p) => ({ ...p, markPluralNouns: e.target.checked }))}
                    />
                    <span>Add automatic Plural noun ending</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recipe.markPastTenseVerbs}
                      onChange={(e) => setRecipe((p) => ({ ...p, markPastTenseVerbs: e.target.checked }))}
                    />
                    <span>Add automatic Past Tense verb ending</span>
                  </label>
                </div>
              </>
            ) : (
              <div className="space-y-3.5">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Combine parts of three showcase reference languages: sounds and spelling from one, sentence grammar from a second, and visual handwriting style from a third.
                </p>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    1. Sounds &amp; Spelling From
                  </span>
                  <select
                    value={blenderSoundId}
                    onChange={(e) => setBlenderSoundId(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                  >
                    {TOP_10_LANGUAGE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    2. Word Order, Grammar &amp; Numerals From
                  </span>
                  <select
                    value={blenderGrammarId}
                    onChange={(e) => setBlenderGrammarId(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                  >
                    {TOP_10_LANGUAGE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    3. Script &amp; Vector Glyphs From
                  </span>
                  <select
                    value={blenderScriptId}
                    onChange={(e) => setBlenderScriptId(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                  >
                    {TOP_10_LANGUAGE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Custom Blended Name (optional)
                  </span>
                  <input
                    type="text"
                    placeholder="Auto-named from selection"
                    value={blenderCustomName}
                    onChange={(e) => setBlenderCustomName(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md p-4 flex flex-col justify-between space-y-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Instant Preview
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {previewProject.Consonants.length}C / {previewProject.Vowels.length}V · {previewProject.Lexemes.length} words
                </span>
              </div>

              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Sample Sentence</div>
                <div className="text-base font-semibold mt-0.5">{previewDetails.sentenceWritten}</div>
                <div className="text-xs font-mono text-indigo-700 dark:text-indigo-300 mt-0.5">
                  [{previewDetails.sentenceIpa}]
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {previewDetails.sentenceEnglish}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Starter Vocabulary</div>
                <div className="text-xs font-mono leading-relaxed text-slate-700 dark:text-slate-300">
                  {previewDetails.starterSample}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  if (tab === 'express') {
                    setRecipe((p) => ({ ...p, seed: (p.seed + 37) % 9999 || 101 }));
                  } else {
                    setBlenderSeed((s) => (s + 37) % 9999 || 101);
                  }
                }}
                className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                New Words Seed
              </button>
              <button
                type="button"
                onClick={() => speakIpaSequence(previewDetails.sentenceIpa, previewDetails.sentenceWritten)}
                className="px-3 py-1.5 text-xs font-medium bg-indigo-50 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-700 rounded hover:bg-indigo-100"
              >
                Pronounce Sample
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60">
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={startBasicWithStepper}
              onChange={(e) => setStartBasicWithStepper(e.target.checked)}
            />
            <span>Open in Basic Mode with the Bottom Previous / Next Stepper enabled</span>
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onCreateProject(previewProject, startBasicWithStepper);
                onClose();
              }}
              className="px-4 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded"
            >
              Create &amp; Open Language
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
