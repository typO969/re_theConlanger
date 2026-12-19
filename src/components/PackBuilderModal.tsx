import React, { useMemo, useState } from 'react';
import { LanguageProjectState } from '../core/types';
import {
  buildClPluginPackFromProject,
  ClPluginPack,
  PackBuilderSelection,
  serializeClPluginPack,
} from '../core/plugins';
import { downloadTextFile } from '../core/download';

interface PackBuilderModalProps {
  project: LanguageProjectState;
  onClose: () => void;
  onInstallPack: (pack: ClPluginPack) => void;
  onOpenInStudio?: (pack: ClPluginPack) => void;
}

type BuilderSection =
  | 'phonemes'
  | 'phonoRules'
  | 'diachronic'
  | 'orthography'
  | 'affixes'
  | 'lexemes'
  | 'writingSystem'
  | 'validation';

function slugifyId(name: string): string {
  const slug = (name || 'custom')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `org.conlanger.${slug || 'custom'}-pack`;
}

export const PackBuilderModal: React.FC<PackBuilderModalProps> = ({
  project,
  onClose,
  onInstallPack,
  onOpenInStudio,
}) => {
  const [packId, setPackId] = useState(() => slugifyId(project.Name));
  const [packName, setPackName] = useState(() => `${project.Name} Sound & Script Pack`);
  const [version, setVersion] = useState('1.0.0');
  const [author, setAuthor] = useState('Conlang Builder User');
  const [description, setDescription] = useState(
    () => `Reusable phonology, orthography, writing system, and lexicon pack from ${project.Name}.`
  );
  const [actionTitle, setActionTitle] = useState(() => `Install ${project.Name} Pack`);

  const [selectedPhonemes, setSelectedPhonemes] = useState<string[]>(() =>
    project.Phonemes.map((p) => `${p.type}:${p.symbol}`)
  );
  const [selectedPhonoRules, setSelectedPhonoRules] = useState<number[]>(() =>
    project.PhonologyRules.map((_, i) => i)
  );
  const [selectedDiachronic, setSelectedDiachronic] = useState<number[]>(() =>
    (project.DiachronicRules ?? []).map((_, i) => i)
  );
  const [selectedOrthRules, setSelectedOrthRules] = useState<number[]>(() =>
    project.OrthographyRules.map((_, i) => i)
  );
  const [selectedAffixes, setSelectedAffixes] = useState<number[]>(() =>
    project.Affixes.map((_, i) => i)
  );
  const [selectedLexemes, setSelectedLexemes] = useState<string[]>(() =>
    project.Lexemes.map((l) => `${l.Pos}:${l.Lemma}`)
  );
  const [selectedGlyphs, setSelectedGlyphs] = useState<string[]>(() =>
    Object.keys(project.WritingSystem.glyphs)
  );
  const [selectedForbidden, setSelectedForbidden] = useState<number[]>(() =>
    project.Phonotactics.forbiddenPatterns.map((_, i) => i)
  );

  const [includeWritingSystemSettings, setIncludeWritingSystemSettings] = useState(
    () => Object.keys(project.WritingSystem.glyphs).length > 0 || project.WritingSystem.cursiveBonding || project.WritingSystem.contextualVariants
  );
  const [includeFeaturicRules, setIncludeFeaturicRules] = useState(
    () => (project.WritingSystem.featuricRules ?? []).length > 0
  );

  const [exportPhonoRulesAsPipelineHook, setExportPhonoRulesAsPipelineHook] = useState(true);
  const [exportOrthographyAsRenderer, setExportOrthographyAsRenderer] = useState(true);
  const [orthographyFallbackToProjectRules, setOrthographyFallbackToProjectRules] = useState(true);
  const [enablePackPhonoRulesOnInstall, setEnablePackPhonoRulesOnInstall] = useState(true);
  const [activateOrthographyOnInstall, setActivateOrthographyOnInstall] = useState(false);

  const [activeSection, setActiveSection] = useState<BuilderSection>('phonemes');
  const [filterText, setFilterText] = useState('');
  const [showJsonPreview, setShowJsonPreview] = useState(false);

  const glyphEntries = useMemo(
    () => Object.values(project.WritingSystem.glyphs),
    [project.WritingSystem.glyphs]
  );

  const selection: PackBuilderSelection = useMemo(
    () => ({
      packId,
      packName,
      version,
      author,
      description,
      actionTitle,
      phonemeKeys: selectedPhonemes,
      phonologyRuleIndices: selectedPhonoRules,
      diachronicRuleIndices: selectedDiachronic,
      orthographyRuleIndices: selectedOrthRules,
      affixIndices: selectedAffixes,
      lexemeKeys: selectedLexemes,
      glyphIds: selectedGlyphs,
      includeWritingSystemSettings,
      includeFeaturicRules,
      forbiddenPatternIndices: selectedForbidden,
      exportPhonoRulesAsPipelineHook,
      exportOrthographyAsRenderer,
      orthographyFallbackToProjectRules,
      enablePackPhonoRulesOnInstall,
      activateOrthographyOnInstall,
    }),
    [
      packId,
      packName,
      version,
      author,
      description,
      actionTitle,
      selectedPhonemes,
      selectedPhonoRules,
      selectedDiachronic,
      selectedOrthRules,
      selectedAffixes,
      selectedLexemes,
      selectedGlyphs,
      includeWritingSystemSettings,
      includeFeaturicRules,
      selectedForbidden,
      exportPhonoRulesAsPipelineHook,
      exportOrthographyAsRenderer,
      orthographyFallbackToProjectRules,
      enablePackPhonoRulesOnInstall,
      activateOrthographyOnInstall,
    ]
  );

  const generatedPack = useMemo(
    () => buildClPluginPackFromProject(project, selection),
    [project, selection]
  );
  const generatedJson = useMemo(() => serializeClPluginPack(generatedPack), [generatedPack]);

  const toggleString = (_list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, key: string) => {
    setList((prev) => (prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]));
  };

  const toggleIndex = (_list: number[], setList: React.Dispatch<React.SetStateAction<number[]>>, idx: number) => {
    setList((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]));
  };

  const query = filterText.trim().toLowerCase();

  const sections: { id: BuilderSection; label: string; count: string }[] = [
    { id: 'phonemes', label: 'Phonemes', count: `${selectedPhonemes.length}/${project.Phonemes.length}` },
    { id: 'phonoRules', label: 'Phonology', count: `${selectedPhonoRules.length}/${project.PhonologyRules.length}` },
    { id: 'diachronic', label: 'Diachronic', count: `${selectedDiachronic.length}/${(project.DiachronicRules ?? []).length}` },
    { id: 'orthography', label: 'Orthography', count: `${selectedOrthRules.length}/${project.OrthographyRules.length}` },
    { id: 'affixes', label: 'Affixes', count: `${selectedAffixes.length}/${project.Affixes.length}` },
    { id: 'lexemes', label: 'Lexemes', count: `${selectedLexemes.length}/${project.Lexemes.length}` },
    { id: 'writingSystem', label: 'Writing Script', count: `${selectedGlyphs.length}/${glyphEntries.length}` },
    { id: 'validation', label: 'Validators', count: `${selectedForbidden.length}/${project.Phonotactics.forbiddenPatterns.length}` },
  ];

  const selectAllInCurrentSection = (selectAll: boolean) => {
    switch (activeSection) {
      case 'phonemes':
        setSelectedPhonemes(selectAll ? project.Phonemes.map((p) => `${p.type}:${p.symbol}`) : []);
        break;
      case 'phonoRules':
        setSelectedPhonoRules(selectAll ? project.PhonologyRules.map((_, i) => i) : []);
        break;
      case 'diachronic':
        setSelectedDiachronic(selectAll ? (project.DiachronicRules ?? []).map((_, i) => i) : []);
        break;
      case 'orthography':
        setSelectedOrthRules(selectAll ? project.OrthographyRules.map((_, i) => i) : []);
        break;
      case 'affixes':
        setSelectedAffixes(selectAll ? project.Affixes.map((_, i) => i) : []);
        break;
      case 'lexemes':
        setSelectedLexemes(selectAll ? project.Lexemes.map((l) => `${l.Pos}:${l.Lemma}`) : []);
        break;
      case 'writingSystem':
        setSelectedGlyphs(selectAll ? Object.keys(project.WritingSystem.glyphs) : []);
        setIncludeWritingSystemSettings(selectAll);
        setIncludeFeaturicRules(selectAll && (project.WritingSystem.featuricRules ?? []).length > 0);
        break;
      case 'validation':
        setSelectedForbidden(selectAll ? project.Phonotactics.forbiddenPatterns.map((_, i) => i) : []);
        break;
    }
  };

  const handleSelectCoreOnly = () => {
    setSelectedLexemes([]);
    setSelectedDiachronic([]);
    setSelectedPhonemes(project.Phonemes.map((p) => `${p.type}:${p.symbol}`));
    setSelectedPhonoRules(project.PhonologyRules.map((_, i) => i));
    setSelectedOrthRules(project.OrthographyRules.map((_, i) => i));
    setSelectedGlyphs(Object.keys(project.WritingSystem.glyphs));
    setSelectedForbidden(project.Phonotactics.forbiddenPatterns.map((_, i) => i));
  };

  const handleInstallNow = () => {
    onInstallPack(generatedPack);
    onClose();
  };

  const handleExportFile = () => {
    downloadTextFile(`${generatedPack.id}.clplugin.json`, generatedJson, 'application/json');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pack-builder-title"
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/70">
          <div>
            <h2 id="pack-builder-title" className="text-base font-bold">
              One-Click Pack Builder Wizard (.clplugin.json)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Package selected sounds, rules, affixes, lexemes, script glyphs, and validators from{' '}
              <span className="font-semibold">{project.Name}</span> into a portable pack for Web &amp; Windows Desktop.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Pack Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Pack ID</span>
              <input
                type="text"
                value={packId}
                onChange={(e) => setPackId(e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Display Name</span>
              <input
                type="text"
                value={packName}
                onChange={(e) => setPackName(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Version</span>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Author</span>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1 md:col-span-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Description</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Install Action Label</span>
              <input
                type="text"
                value={actionTitle}
                onChange={(e) => setActionTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
              />
            </label>
          </div>

          {/* Pipeline Hooks & Behavior Options */}
          <div className="border border-slate-200 dark:border-slate-700 rounded p-3 bg-slate-50/70 dark:bg-slate-800/40 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Pipeline Extension &amp; Install Behavior
              </span>
              <button
                type="button"
                onClick={handleSelectCoreOnly}
                className="px-2.5 py-1 text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                Preset: Sound &amp; Script Kit (Skip Lexemes)
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={exportPhonoRulesAsPipelineHook}
                  onChange={(e) => setExportPhonoRulesAsPipelineHook(e.target.checked)}
                />
                <span>Expose selected phonology rules as IPhonoRule hook</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={exportOrthographyAsRenderer}
                  onChange={(e) => setExportOrthographyAsRenderer(e.target.checked)}
                />
                <span>Expose orthography mappings as IOrthographyRenderer</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={orthographyFallbackToProjectRules}
                  disabled={!exportOrthographyAsRenderer}
                  onChange={(e) => setOrthographyFallbackToProjectRules(e.target.checked)}
                />
                <span className={!exportOrthographyAsRenderer ? 'opacity-50' : ''}>
                  Renderer falls back to host project rules
                </span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={enablePackPhonoRulesOnInstall}
                  disabled={!exportPhonoRulesAsPipelineHook}
                  onChange={(e) => setEnablePackPhonoRulesOnInstall(e.target.checked)}
                />
                <span className={!exportPhonoRulesAsPipelineHook ? 'opacity-50' : ''}>
                  Auto-enable pipeline rule when action runs
                </span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={activateOrthographyOnInstall}
                  disabled={!exportOrthographyAsRenderer}
                  onChange={(e) => setActivateOrthographyOnInstall(e.target.checked)}
                />
                <span className={!exportOrthographyAsRenderer ? 'opacity-50' : ''}>
                  Auto-activate orthography renderer on install
                </span>
              </label>
            </div>
          </div>

          {/* Checklist Selector */}
          <div className="border border-slate-200 dark:border-slate-700 rounded overflow-hidden">
            <div className="flex flex-wrap items-center gap-1 px-2.5 pt-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
              {sections.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(sec.id);
                    setFilterText('');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                    activeSection === sec.id
                      ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-900'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {sec.label}{' '}
                  <span className="font-mono text-[11px] opacity-75">({sec.count})</span>
                </button>
              ))}
            </div>

            <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 text-xs">
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder={`Filter ${sections.find((s) => s.id === activeSection)?.label.toLowerCase()}...`}
                className="px-2.5 py-1 w-64 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => selectAllInCurrentSection(true)}
                  className="px-2.5 py-1 border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => selectAllInCurrentSection(false)}
                  className="px-2.5 py-1 border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="p-3 max-h-56 overflow-y-auto bg-white dark:bg-slate-900 text-xs">
              {activeSection === 'phonemes' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {project.Phonemes.filter(
                    (p) =>
                      !query ||
                      p.symbol.toLowerCase().includes(query) ||
                      p.type.toLowerCase().includes(query) ||
                      p.features.manner.toLowerCase().includes(query)
                  ).map((p) => {
                    const key = `${p.type}:${p.symbol}`;
                    return (
                      <label
                        key={key}
                        className="flex items-center gap-2 p-1.5 border border-slate-200 dark:border-slate-700 rounded cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <input
                          type="checkbox"
                          checked={selectedPhonemes.includes(key)}
                          onChange={() => toggleString(selectedPhonemes, setSelectedPhonemes, key)}
                        />
                        <span className="font-mono font-semibold text-sm">{p.symbol}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {p.type} · {p.features.manner || p.features.height || 'seg'}
                        </span>
                      </label>
                    );
                  })}
                  {project.Phonemes.length === 0 && (
                    <div className="text-slate-500">No phonemes defined in this project.</div>
                  )}
                </div>
              )}

              {activeSection === 'phonoRules' && (
                <div className="space-y-1.5">
                  {project.PhonologyRules.map((r, idx) => ({ r, idx }))
                    .filter(
                      ({ r }) =>
                        !query ||
                        r.Name.toLowerCase().includes(query) ||
                        r.Target.toLowerCase().includes(query) ||
                        r.Replacement.toLowerCase().includes(query)
                    )
                    .map(({ r, idx }) => (
                      <label
                        key={`${r.Name}-${idx}`}
                        className="flex items-center gap-2.5 p-1.5 border border-slate-200 dark:border-slate-700 rounded cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <input
                          type="checkbox"
                          checked={selectedPhonoRules.includes(idx)}
                          onChange={() => toggleIndex(selectedPhonoRules, setSelectedPhonoRules, idx)}
                        />
                        <span className="font-medium">{r.Name || `Rule #${idx + 1}`}</span>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          /{r.Target || '∅'}/ → /{r.Replacement || '∅'}/ ({r.PrevPhone ?? ''}_{r.NextPhone ?? ''})
                        </span>
                      </label>
                    ))}
                  {project.PhonologyRules.length === 0 && (
                    <div className="text-slate-500">No synchronic phonology rules defined.</div>
                  )}
                </div>
              )}

              {activeSection === 'diachronic' && (
                <div className="space-y-1.5">
                  {(project.DiachronicRules ?? []).map((r, idx) => ({ r, idx }))
                    .filter(
                      ({ r }) =>
                        !query ||
                        r.Name.toLowerCase().includes(query) ||
                        (r.Era ?? '').toLowerCase().includes(query) ||
                        r.Target.toLowerCase().includes(query)
                    )
                    .map(({ r, idx }) => (
                      <label
                        key={`${r.Name}-${idx}`}
                        className="flex items-center gap-2.5 p-1.5 border border-slate-200 dark:border-slate-700 rounded cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <input
                          type="checkbox"
                          checked={selectedDiachronic.includes(idx)}
                          onChange={() => toggleIndex(selectedDiachronic, setSelectedDiachronic, idx)}
                        />
                        <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">{r.Era}</span>
                        <span className="font-medium">{r.Name}</span>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {r.Target || '∅'} → {r.Replacement || '∅'}
                        </span>
                      </label>
                    ))}
                  {(project.DiachronicRules ?? []).length === 0 && (
                    <div className="text-slate-500">No diachronic sound changes defined.</div>
                  )}
                </div>
              )}

              {activeSection === 'orthography' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {project.OrthographyRules.map((o, idx) => ({ o, idx }))
                    .filter(
                      ({ o }) =>
                        !query ||
                        o.Phone.toLowerCase().includes(query) ||
                        o.Grapheme.toLowerCase().includes(query)
                    )
                    .map(({ o, idx }) => (
                      <label
                        key={`${o.Phone}-${idx}`}
                        className="flex items-center gap-2 p-1.5 border border-slate-200 dark:border-slate-700 rounded cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <input
                          type="checkbox"
                          checked={selectedOrthRules.includes(idx)}
                          onChange={() => toggleIndex(selectedOrthRules, setSelectedOrthRules, idx)}
                        />
                        <span className="font-mono">
                          /{o.Phone}/ → <span className="font-bold">{o.Grapheme}</span>
                          {(o.PrevContext || o.NextContext) ? ` (${o.PrevContext ?? ''}_${o.NextContext ?? ''})` : ''}
                        </span>
                      </label>
                    ))}
                  {project.OrthographyRules.length === 0 && (
                    <div className="text-slate-500">No orthography rules defined.</div>
                  )}
                </div>
              )}

              {activeSection === 'affixes' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {project.Affixes.map((a, idx) => ({ a, idx }))
                    .filter(
                      ({ a }) =>
                        !query ||
                        a.Name.toLowerCase().includes(query) ||
                        a.Pos.toLowerCase().includes(query) ||
                        a.Affix.toLowerCase().includes(query)
                    )
                    .map(({ a, idx }) => (
                      <label
                        key={`${a.Name}-${idx}`}
                        className="flex items-center gap-2 p-1.5 border border-slate-200 dark:border-slate-700 rounded cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <input
                          type="checkbox"
                          checked={selectedAffixes.includes(idx)}
                          onChange={() => toggleIndex(selectedAffixes, setSelectedAffixes, idx)}
                        />
                        <span className="font-medium">{a.Name}</span>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {a.Pos} [{a.FeatureName}={a.FeatureValue}] {a.Affix}
                        </span>
                      </label>
                    ))}
                  {project.Affixes.length === 0 && (
                    <div className="text-slate-500">No affixes defined.</div>
                  )}
                </div>
              )}

              {activeSection === 'lexemes' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {project.Lexemes.filter(
                    (l) =>
                      !query ||
                      l.Lemma.toLowerCase().includes(query) ||
                      (l.Gloss ?? '').toLowerCase().includes(query) ||
                      l.UR.toLowerCase().includes(query)
                  ).map((l) => {
                    const key = `${l.Pos}:${l.Lemma}`;
                    return (
                      <label
                        key={key}
                        className="flex items-center gap-2 p-1.5 border border-slate-200 dark:border-slate-700 rounded cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <input
                          type="checkbox"
                          checked={selectedLexemes.includes(key)}
                          onChange={() => toggleString(selectedLexemes, setSelectedLexemes, key)}
                        />
                        <span className="font-medium truncate">{l.Lemma}</span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 truncate">
                          ({l.Pos}) /{l.UR}/
                        </span>
                      </label>
                    );
                  })}
                  {project.Lexemes.length === 0 && (
                    <div className="text-slate-500">No lexemes defined.</div>
                  )}
                </div>
              )}

              {activeSection === 'writingSystem' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-4 pb-2 border-b border-slate-200 dark:border-slate-700">
                    <label className="flex items-center gap-2 font-medium">
                      <input
                        type="checkbox"
                        checked={includeWritingSystemSettings}
                        onChange={(e) => setIncludeWritingSystemSettings(e.target.checked)}
                      />
                      <span>
                        Include script direction &amp; shaping settings ({project.WritingSystem.name || 'Unnamed'},{' '}
                        {project.WritingSystem.flowDirection}, cursive={String(project.WritingSystem.cursiveBonding)},
                        variants={String(project.WritingSystem.contextualVariants)})
                      </span>
                    </label>
                    <label className="flex items-center gap-2 font-medium">
                      <input
                        type="checkbox"
                        checked={includeFeaturicRules}
                        disabled={(project.WritingSystem.featuricRules ?? []).length === 0}
                        onChange={(e) => setIncludeFeaturicRules(e.target.checked)}
                      />
                      <span className={(project.WritingSystem.featuricRules ?? []).length === 0 ? 'opacity-50' : ''}>
                        Include {(project.WritingSystem.featuricRules ?? []).length} featuric assembly rule(s)
                      </span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {glyphEntries
                      .filter(
                        (g) =>
                          !query ||
                          g.id.toLowerCase().includes(query) ||
                          g.label.toLowerCase().includes(query)
                      )
                      .map((g) => (
                        <label
                          key={g.id}
                          className="flex items-center gap-2 p-1.5 border border-slate-200 dark:border-slate-700 rounded cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          <input
                            type="checkbox"
                            checked={selectedGlyphs.includes(g.id)}
                            onChange={() => toggleString(selectedGlyphs, setSelectedGlyphs, g.id)}
                          />
                          <span className="font-mono font-semibold">{g.id}</span>
                          <span className="text-slate-500 dark:text-slate-400 truncate">{g.label}</span>
                        </label>
                      ))}
                    {glyphEntries.length === 0 && (
                      <div className="text-slate-500">No custom SVG glyphs defined in this writing system.</div>
                    )}
                  </div>
                </div>
              )}

              {activeSection === 'validation' && (
                <div className="space-y-2">
                  <p className="text-slate-600 dark:text-slate-400">
                    Each selected forbidden pattern is compiled into a reusable diagnostic rule in{' '}
                    <span className="font-mono">validationRules</span> that checks lexeme URs across projects:
                  </p>
                  <div className="space-y-1.5">
                    {project.Phonotactics.forbiddenPatterns.map((pat, idx) => ({ pat, idx }))
                      .filter(({ pat }) => !query || pat.toLowerCase().includes(query))
                      .map(({ pat, idx }) => (
                        <label
                          key={`${pat}-${idx}`}
                          className="flex items-center gap-2 p-1.5 border border-slate-200 dark:border-slate-700 rounded cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          <input
                            type="checkbox"
                            checked={selectedForbidden.includes(idx)}
                            onChange={() => toggleIndex(selectedForbidden, setSelectedForbidden, idx)}
                          />
                          <span className="font-mono">/{pat}/</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            → Emits Phonotactics warning if a lexeme UR matches
                          </span>
                        </label>
                      ))}
                    {project.Phonotactics.forbiddenPatterns.length === 0 && (
                      <div className="text-slate-500">
                        No forbidden patterns configured in Phonotactics; you can still author custom{' '}
                        <span className="font-mono">validationRules</span> in Studio JSON.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Summary & Optional JSON Preview */}
          <div className="border border-slate-200 dark:border-slate-700 rounded p-3 bg-slate-50 dark:bg-slate-800/50 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-slate-700 dark:text-slate-300">
                Schema v{generatedPack.schemaVersion} · {generatedPack.capabilities.join(' · ')} ·{' '}
                {generatedPack.phonoRules.length} phono hook(s) · {generatedPack.orthographyRenderers.length} orth renderer(s) ·{' '}
                {generatedPack.validationRules.length} validator(s)
              </div>
              <button
                type="button"
                onClick={() => setShowJsonPreview((v) => !v)}
                className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
              >
                {showJsonPreview ? 'Hide JSON Preview' : 'Preview Generated .clplugin.json'}
              </button>
            </div>
            {showJsonPreview && (
              <pre className="p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded max-h-48 overflow-auto font-mono text-[11px]">
                {generatedJson}
              </pre>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/70">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenInStudio && (
              <button
                type="button"
                onClick={() => {
                  onOpenInStudio(generatedPack);
                  onClose();
                }}
                className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                Edit in Pack JSON Studio
              </button>
            )}
            <button
              type="button"
              onClick={handleExportFile}
              className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              Export .clplugin.json
            </button>
            <button
              type="button"
              onClick={handleInstallNow}
              className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded"
            >
              Save &amp; Install to Plugins
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
