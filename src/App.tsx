import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DiagnosticIssue, LanguageProjectState } from './core/types';
import {
  createDefaultProjectState,
  TOP_10_LANGUAGE_PRESETS,
  normalizeLoadedProjectState,
  validateProject,
} from './core/languageEngine';
import {
  BackupSnapshot,
  createBackupSnapshot,
  exportLexiconToCsv,
  exportLexiconToJson,
  importLexiconFromText,
  loadAutosavedProject,
  loadBackupSnapshots,
  loadRecentProjects,
  ProjectHistory,
  RecentProjectRecord,
  saveAutosavedProject,
  saveRecentProject,
} from './core/projectHistory';
import { downloadTextFile } from './core/download';
import { loadSavedJsPlugins, syncSavedPluginPacksToEngine } from './core/plugins';
import { runWebJsValidatorInSandbox } from './core/pluginSandbox';
import { exportGrammarSketchHtml, exportGrammarSketchMarkdown } from './core/sketchExporter';
import {
  AppPreferences,
  loadPreferences,
  savePreferences,
  WorkspaceMode,
} from './core/preferences';
import {
  IntonationContour,
  setAudioDeEsserEnabled,
  setAudioSpeechRate,
  setAudioVoiceProfile,
  setDefaultIntonationContour,
} from './core/audioPreview';
import { PreferencesModal } from './components/PreferencesModal';
import { ExpressWizardModal } from './components/ExpressWizardModal';
import { CommandPaletteItem, CommandPaletteModal } from './components/CommandPaletteModal';
import { PhonologyTab } from './components/PhonologyTab';
import { MorphologyTab } from './components/MorphologyTab';
import { SyntaxTab } from './components/SyntaxTab';
import { OrthographyTab } from './components/OrthographyTab';
import { WritingSystemsTab } from './components/WritingSystemsTab';
import { OutputTab } from './components/OutputTab';
import { InspectorsTab } from './components/InspectorsTab';
import { ExtensionsTab } from './components/ExtensionsTab';
import { EvolutionTab } from './components/EvolutionTab';

type TabId =
  | 'Phonology'
  | 'Morphology'
  | 'Syntax'
  | 'Orthography'
  | 'Writing Systems'
  | 'Evolution'
  | 'Output'
  | 'Inspectors'
  | 'Extensions';

type MenuId = 'File' | 'Edit' | 'Project' | 'Mode' | 'View' | 'Help' | null;
type FileSubmenuId = 'recent' | 'backups' | 'exportLex' | 'exportSketch' | null;
type HelpModalKind = 'guide' | 'shortcuts' | 'about' | null;

const TABS: TabId[] = [
  'Phonology',
  'Morphology',
  'Syntax',
  'Orthography',
  'Writing Systems',
  'Evolution',
  'Output',
  'Inspectors',
  'Extensions',
];

const TAB_DESCRIPTIONS: Record<TabId, string> = {
  Phonology: 'Choose consonants, vowels, syllable shapes, stress rules, and automatic sound changes.',
  Morphology: 'Manage root words (lexemes), prefixes/suffixes, derivational word rules, and number systems.',
  Syntax: 'Set word order, grammatical alignment, adjective/preposition placement, and clause rules.',
  Orthography: 'Map spoken IPA sounds into written Latin spellings, digraphs, and capitalization styles.',
  'Writing Systems': 'Design a custom conscript with vector glyphs, ligatures, kerning, and exportable TrueType fonts.',
  Evolution: 'Simulate historical sound shifts over time and compare daughter dialects in a family tree.',
  Output: 'Generate random words, full sentences, interlinear glosses, paragraphs, and listen to synthesized speech.',
  Inspectors: 'Inspect inflection paradigms, phonology rule traces, lexicon search filters, and grammar rules.',
  Extensions: 'Install optional pipeline hooks or configure custom syntax/morphology plugin profiles.',
};

const TAB_COLOR_CLASS: Record<TabId, string> = {
  Phonology: 'tab-phonology',
  Morphology: 'tab-morphology',
  Syntax: 'tab-syntax',
  Orthography: 'tab-orthography',
  'Writing Systems': 'tab-writing',
  Evolution: 'tab-evolution',
  Output: 'tab-output',
  Inspectors: 'tab-inspectors',
  Extensions: 'tab-extensions',
};

function mapPreferenceIntonation(style: AppPreferences['defaultIntonationStyle']): IntonationContour {
  if (style === 'Question') return 'QuestionRise';
  if (style === 'Declarative') return 'Declarative';
  if (style === 'Imperative') return 'Imperative';
  return 'Auto';
}

export const App: React.FC = () => {
  const [initialLoaded] = useState(() => {
    syncSavedPluginPacksToEngine();
    return loadAutosavedProject();
  });
  const [projectState, setProjectState] = useState<LanguageProjectState>(() =>
    initialLoaded ? initialLoaded.state : createDefaultProjectState()
  );
  const [autosaveTime, setAutosaveTime] = useState<string>(initialLoaded?.savedAt ?? '');
  const [currentProjectFile, setCurrentProjectFile] = useState<string>('(unsaved)');
  const [activeTab, setActiveTab] = useState<TabId>('Phonology');
  const [recentProjects, setRecentProjects] = useState<RecentProjectRecord[]>(() =>
    loadRecentProjects()
  );
  const [backups, setBackups] = useState<BackupSnapshot[]>(() => loadBackupSnapshots());
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [historyVersion, setHistoryVersion] = useState(0);
  const [diagnosticsExpanded, setDiagnosticsExpanded] = useState(false);

  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());
  const [openMenu, setOpenMenu] = useState<MenuId>(null);
  const [fileSubmenu, setFileSubmenu] = useState<FileSubmenuId>(null);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [requestedInspectorLexeme, setRequestedInspectorLexeme] = useState<string | null>(null);
  const [expressModalOpen, setExpressModalOpen] = useState(false);
  const [expressInitialTab, setExpressInitialTab] = useState<'express' | 'blender'>('express');
  const [helpModal, setHelpModal] = useState<HelpModalKind>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem('conlanger.theme');
      if (saved === 'dark' || saved === 'light') return saved;
      if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
    } catch {
      // silent UI preference fallback
    }
    return 'light';
  });

  const historyRef = useRef<ProjectHistory | null>(null);
  if (historyRef.current === null) {
    const h = new ProjectHistory(60);
    h.push(projectState, 'Initial');
    historyRef.current = h;
  }

  const menuBarRef = useRef<HTMLDivElement>(null);
  const loadProjectInputRef = useRef<HTMLInputElement>(null);
  const importLexiconInputRef = useRef<HTMLInputElement>(null);

  const isAdvancedMode = preferences.workspaceMode === 'Advanced';
  const tip = useCallback(
    (text: string): string | undefined => (preferences.showDetailedTooltips ? text : undefined),
    [preferences.showDetailedTooltips]
  );

  const [pluginsEpoch, setPluginsEpoch] = useState(0);
  const [jsDiagnostics, setJsDiagnostics] = useState<DiagnosticIssue[]>([]);

  useEffect(() => {
    const onPluginsChanged = () => setPluginsEpoch((v) => v + 1);
    window.addEventListener('conlanger:plugins-changed', onPluginsChanged);
    return () => window.removeEventListener('conlanger:plugins-changed', onPluginsChanged);
  }, []);

  useEffect(() => {
    if (!preferences.runLiveValidation) {
      setJsDiagnostics([]);
      return;
    }
    const jsValidators = loadSavedJsPlugins().filter((jp) => /\bvalidateProject\b/.test(jp.script));
    if (jsValidators.length === 0) {
      setJsDiagnostics([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      void Promise.all(
        jsValidators.map((jp) => runWebJsValidatorInSandbox(jp, projectState))
      ).then((lists) => {
        if (!cancelled) {
          setJsDiagnostics(lists.flat());
        }
      });
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [projectState, preferences.runLiveValidation, pluginsEpoch]);

  const diagnostics = useMemo(
    () =>
      preferences.runLiveValidation
        ? [...validateProject(projectState), ...jsDiagnostics]
        : [],
    [projectState, preferences.runLiveValidation, pluginsEpoch, jsDiagnostics]
  );
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;

  useEffect(() => {
    savePreferences(preferences);
    setAudioDeEsserEnabled(preferences.enableAudioDeEsser);
    setAudioVoiceProfile(preferences.voiceProfile);
    setAudioSpeechRate(preferences.speechRate);
    setDefaultIntonationContour(mapPreferenceIntonation(preferences.defaultIntonationStyle));
  }, [preferences]);

  useEffect(() => {
    if (!preferences.enableAutosave) return;
    const t = setTimeout(() => {
      const stamp = saveAutosavedProject(projectState);
      setAutosaveTime(stamp);
    }, 350);
    return () => clearTimeout(t);
  }, [projectState, preferences.enableAutosave]);

  useEffect(() => {
    if (!statusMessage) return;
    const t = setTimeout(() => setStatusMessage(''), 3500);
    return () => clearTimeout(t);
  }, [statusMessage]);

  useEffect(() => {
    try {
      document.documentElement.classList.toggle('dark', theme === 'dark');
      document.documentElement.style.colorScheme = theme;
      window.localStorage.setItem('conlanger.theme', theme);
    } catch {
      // ignore storage errors in restricted contexts
    }
  }, [theme]);

  useEffect(() => {
    if (!openMenu) {
      setFileSubmenu(null);
      return;
    }
    const onPointerDown = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const setWorkspaceMode = useCallback((mode: WorkspaceMode) => {
    setPreferences((prev) => ({ ...prev, workspaceMode: mode }));
    setStatusMessage(
      mode === 'Basic'
        ? 'Switched to Basic Mode (simplified plain-English workspace)'
        : 'Switched to Advanced Mode (full linguistic controls)'
    );
  }, []);

  const updateProject = useCallback(
    (updater: (prev: LanguageProjectState) => LanguageProjectState, label: string) => {
      setProjectState((prev) => {
        const next = updater(prev);
        historyRef.current?.push(next, label);
        setHistoryVersion((v) => v + 1);
        return next;
      });
    },
    []
  );

  const maybeCreateBackup = useCallback(
    (stateSnapshot: LanguageProjectState, label: string) => {
      if (!preferences.autoBackupOnSaveAndReset) return;
      setBackups(createBackupSnapshot(stateSnapshot, label));
    },
    [preferences.autoBackupOnSaveAndReset]
  );

  const executeReset = useCallback(() => {
    maybeCreateBackup(projectState, 'before-reset');
    const fresh = createDefaultProjectState();
    setProjectState(fresh);
    setCurrentProjectFile('(unsaved)');
    historyRef.current?.push(fresh, 'Reset to default');
    setHistoryVersion((v) => v + 1);
    setStatusMessage('Created new blank project');
  }, [maybeCreateBackup, projectState]);

  const handleReset = useCallback(() => {
    setOpenMenu(null);
    if (preferences.confirmDestructiveResets) {
      setPendingConfirm({
        title: 'Reset Project to Blank Defaults?',
        message: preferences.autoBackupOnSaveAndReset
          ? 'This replaces the current workspace with a blank starter project. An automatic backup snapshot will be saved first.'
          : 'This replaces the current workspace with a blank starter project and clears unsaved edits.',
        confirmLabel: 'Reset Project',
        onConfirm: () => {
          setPendingConfirm(null);
          executeReset();
        },
      });
      return;
    }
    executeReset();
  }, [executeReset, preferences.autoBackupOnSaveAndReset, preferences.confirmDestructiveResets]);

  const executeLoadPreset = useCallback(
    (presetId: string) => {
      const presetInfo =
        TOP_10_LANGUAGE_PRESETS.find((p) => p.id === presetId) ?? TOP_10_LANGUAGE_PRESETS[0];
      maybeCreateBackup(projectState, `before-${presetInfo.id}-preset`);
      const preset = presetInfo.create();
      setProjectState(preset);
      setCurrentProjectFile('(unsaved)');
      historyRef.current?.push(preset, `Loaded ${presetInfo.name} preset`);
      setHistoryVersion((v) => v + 1);
      setStatusMessage(`Loaded ${presetInfo.name} showcase preset`);
    },
    [maybeCreateBackup, projectState]
  );

  const handleLoadPreset = useCallback(
    (presetId: string) => {
      setOpenMenu(null);
      const presetInfo =
        TOP_10_LANGUAGE_PRESETS.find((p) => p.id === presetId) ?? TOP_10_LANGUAGE_PRESETS[0];
      if (preferences.confirmDestructiveResets) {
        setPendingConfirm({
          title: `Load Showcase Preset: ${presetInfo.name}?`,
          message:
            'Loading a showcase preset replaces the current workspace. A backup snapshot will be captured if enabled in Preferences.',
          confirmLabel: 'Load Preset',
          onConfirm: () => {
            setPendingConfirm(null);
            executeLoadPreset(presetInfo.id);
          },
        });
        return;
      }
      executeLoadPreset(presetInfo.id);
    },
    [executeLoadPreset, preferences.confirmDestructiveResets]
  );

  const handleSave = useCallback(
    (saveAs: boolean) => {
      setOpenMenu(null);
      let fileName = currentProjectFile;
      if (saveAs || fileName === '(unsaved)' || !fileName.trim()) {
        const safeName = (projectState.Name || 'My Conlang').trim().replace(/[\\/:*?"<>|]+/g, '_');
        fileName = `${safeName}.clproj.json`;
      }
      const json = JSON.stringify(projectState, null, 2);
      downloadTextFile(fileName, json, 'application/json;charset=utf-8');
      setCurrentProjectFile(fileName);
      setRecentProjects(saveRecentProject(fileName, projectState));
      maybeCreateBackup(projectState, 'manual-save');
      setStatusMessage(`Saved ${fileName}`);
    },
    [currentProjectFile, maybeCreateBackup, projectState]
  );

  const handleLoadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<LanguageProjectState>;
      const merged = normalizeLoadedProjectState(parsed);
      maybeCreateBackup(projectState, 'before-open');
      setProjectState(merged);
      setCurrentProjectFile(file.name);
      historyRef.current?.push(merged, 'Project loaded');
      setHistoryVersion((v) => v + 1);
      setRecentProjects(saveRecentProject(file.name, merged));
      setStatusMessage(`Loaded ${file.name}`);
    } catch {
      setStatusMessage('Failed to parse project JSON.');
    }
  };

  const handleUndo = useCallback(() => {
    setOpenMenu(null);
    if (!historyRef.current) return;
    const prev = historyRef.current.undo(projectState);
    if (!prev) return;
    setProjectState(prev);
    setHistoryVersion((v) => v + 1);
    setStatusMessage('Undid last change');
  }, [projectState]);

  const handleRedo = useCallback(() => {
    setOpenMenu(null);
    if (!historyRef.current) return;
    const next = historyRef.current.redo();
    if (!next) return;
    setProjectState(next);
    setHistoryVersion((v) => v + 1);
    setStatusMessage('Redid change');
  }, []);

  const handleImportLexicon = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = importLexiconFromText(file.name, text);
      if (imported.length === 0) {
        setStatusMessage('No valid lexemes found in file.');
        return;
      }
      updateProject((prev) => ({ ...prev, Lexemes: imported }), 'Lexicon imported');
      setStatusMessage(`Imported ${imported.length} lexeme(s) from ${file.name}`);
    } catch {
      setStatusMessage('Failed to import lexicon.');
    }
  };

  const handleExportLexicon = (format: 'csv' | 'json') => {
    setOpenMenu(null);
    if (format === 'json') {
      downloadTextFile(
        'lexicon.json',
        exportLexiconToJson(projectState.Lexemes),
        'application/json;charset=utf-8'
      );
      setStatusMessage('Exported lexicon.json');
    } else {
      downloadTextFile(
        'lexicon.csv',
        exportLexiconToCsv(projectState.Lexemes),
        'text/csv;charset=utf-8'
      );
      setStatusMessage('Exported lexicon.csv');
    }
  };

  const handleExportSketch = (format: 'md' | 'html') => {
    setOpenMenu(null);
    const safeName = (projectState.Name || 'conlang').trim().replace(/[\\/:*?"<>|]+/g, '_');
    if (format === 'html') {
      downloadTextFile(
        `${safeName}-grammar-sketch.html`,
        exportGrammarSketchHtml(projectState, preferences.preferEmbeddedFontsInSketch),
        'text/html;charset=utf-8'
      );
      setStatusMessage(`Exported ${safeName}-grammar-sketch.html`);
    } else {
      downloadTextFile(
        `${safeName}-grammar-sketch.md`,
        exportGrammarSketchMarkdown(projectState),
        'text/markdown;charset=utf-8'
      );
      setStatusMessage(`Exported ${safeName}-grammar-sketch.md`);
    }
  };

  const openRecent = (rec: RecentProjectRecord) => {
    setOpenMenu(null);
    const normalized = normalizeLoadedProjectState(rec.state);
    maybeCreateBackup(projectState, 'before-recent-open');
    setProjectState(normalized);
    setCurrentProjectFile(rec.fileName);
    historyRef.current?.push(normalized, 'Project loaded');
    setHistoryVersion((v) => v + 1);
    setStatusMessage(`Opened ${rec.fileName}`);
  };

  const restoreBackup = (snap: BackupSnapshot) => {
    setOpenMenu(null);
    const normalized = normalizeLoadedProjectState(snap.state);
    setProjectState(normalized);
    historyRef.current?.push(normalized, 'Restored backup');
    setHistoryVersion((v) => v + 1);
    setStatusMessage(`Restored backup: ${snap.label}`);
  };

  const openExpressWizard = useCallback((tab: 'express' | 'blender' = 'express') => {
    setOpenMenu(null);
    setExpressInitialTab(tab);
    setExpressModalOpen(true);
  }, []);

  const handleExpressCreate = (created: LanguageProjectState, startBasicWithStepper: boolean) => {
    maybeCreateBackup(projectState, 'before-express-create');
    setProjectState(created);
    setCurrentProjectFile('(unsaved)');
    historyRef.current?.push(created, `Created ${created.Name}`);
    setHistoryVersion((v) => v + 1);
    setExpressModalOpen(false);
    setActiveTab('Phonology');
    if (startBasicWithStepper) {
      updatePreferences({ workspaceMode: 'Basic', showBottomStepper: true });
    }
    setStatusMessage(`Created "${created.Name}" (${created.Lexemes.length} starter words)`);
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (key === 'k') {
        e.preventDefault();
        setOpenMenu(null);
        setCommandPaletteOpen((v) => !v);
      } else if (key === 's') {
        e.preventDefault();
        handleSave(e.shiftKey);
      } else if (key === 'o') {
        e.preventDefault();
        loadProjectInputRef.current?.click();
      } else if (key === 'e') {
        e.preventDefault();
        openExpressWizard('express');
      } else if (key === ',') {
        e.preventDefault();
        setOpenMenu(null);
        setPreferencesOpen(true);
      } else if (key === 'z' && !isTextInput) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (key === 'y' && !isTextInput) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleSave, handleUndo, openExpressWizard]);

  const commandPaletteItems = useMemo<CommandPaletteItem[]>(() => {
    const items: CommandPaletteItem[] = [];
    for (const tab of TABS) {
      items.push({
        id: `tab:${tab}`,
        group: 'Tabs',
        title: tab,
        subtitle: TAB_DESCRIPTIONS[tab],
        onSelect: () => setActiveTab(tab),
      });
    }
    items.push(
      {
        id: 'act:theme',
        group: 'Actions',
        title: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        keywords: 'theme dark light workbench palette',
        onSelect: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
      },
      {
        id: 'act:mode',
        group: 'Actions',
        title: isAdvancedMode ? 'Switch to Basic Mode' : 'Switch to Advanced Mode',
        keywords: 'workspace complexity mode',
        onSelect: () => setWorkspaceMode(isAdvancedMode ? 'Basic' : 'Advanced'),
      },
      {
        id: 'act:express',
        group: 'Actions',
        title: 'Open Express Language Wizard',
        shortcut: 'Ctrl+E',
        keywords: 'new create wizard blender',
        onSelect: () => openExpressWizard('express'),
      },
      {
        id: 'act:prefs',
        group: 'Actions',
        title: 'Open Preferences',
        shortcut: 'Ctrl+,',
        keywords: 'settings options audio tooltips',
        onSelect: () => setPreferencesOpen(true),
      },
      {
        id: 'act:sketch-md',
        group: 'Actions',
        title: 'Export Grammar Sketch (Markdown)',
        keywords: 'export grammar markdown md',
        onSelect: () => handleExportSketch('md'),
      },
      {
        id: 'act:sketch-html',
        group: 'Actions',
        title: 'Export Grammar Sketch (HTML)',
        keywords: 'export grammar html print',
        onSelect: () => handleExportSketch('html'),
      },
      {
        id: 'act:undo',
        group: 'Actions',
        title: 'Undo Last Change',
        shortcut: 'Ctrl+Z',
        onSelect: () => handleUndo(),
      },
      {
        id: 'act:redo',
        group: 'Actions',
        title: 'Redo Change',
        shortcut: 'Ctrl+Y',
        onSelect: () => handleRedo(),
      }
    );
    for (const preset of TOP_10_LANGUAGE_PRESETS) {
      items.push({
        id: `preset:${preset.id}`,
        group: 'Presets',
        title: `Load Preset: ${preset.name}`,
        subtitle: preset.id,
        keywords: preset.description,
        onSelect: () => handleLoadPreset(preset.id),
      });
    }
    for (const lex of [...projectState.Lexemes].sort((a, b) => a.Lemma.localeCompare(b.Lemma))) {
      items.push({
        id: `lex:${lex.Pos}:${lex.Lemma}`,
        group: 'Lexemes',
        title: lex.Lemma,
        subtitle: `${lex.Pos} /${lex.UR}/${lex.Gloss ? ` · ${lex.Gloss}` : ''}`,
        keywords: `${lex.Gloss ?? ''} ${lex.Etymology ?? ''}`,
        onSelect: () => {
          setRequestedInspectorLexeme(lex.Lemma);
          setActiveTab('Inspectors');
        },
      });
    }
    for (let i = 0; i < projectState.PhonologyRules.length; i++) {
      const rule = projectState.PhonologyRules[i];
      items.push({
        id: `rule:${i}:${rule.Name}`,
        group: 'Sound Rules',
        title: rule.Name || `Rule #${i + 1}`,
        subtitle: `${rule.Target || '∅'} -> ${rule.Replacement || '∅'}`,
        keywords: `${rule.PrevPhone ?? ''} ${rule.NextPhone ?? ''} ${rule.Condition ?? ''}`,
        onSelect: () => setActiveTab('Phonology'),
      });
    }
    return items;
  }, [
    theme,
    isAdvancedMode,
    projectState.Lexemes,
    projectState.PhonologyRules,
    handleExportSketch,
    handleLoadPreset,
    handleRedo,
    handleUndo,
    openExpressWizard,
    setWorkspaceMode,
  ]);

  void historyVersion;
  const canUndo = historyRef.current.canUndo;
  const canRedo = historyRef.current.canRedo;
  const activeTabIndex = TABS.indexOf(activeTab);
  const prevTab = activeTabIndex > 0 ? TABS[activeTabIndex - 1] : null;
  const nextTab = activeTabIndex < TABS.length - 1 ? TABS[activeTabIndex + 1] : null;

  const menuTriggerClass = (id: Exclude<MenuId, null>) =>
    `px-2.5 py-1 text-xs font-medium rounded transition-colors ${
      openMenu === id
        ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100'
        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
    }`;

  const menuItemClass =
    'w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-4 text-slate-800 dark:text-slate-100 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 disabled:opacity-40 disabled:pointer-events-none';

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Hidden file inputs */}
      <input
        ref={loadProjectInputRef}
        type="file"
        accept=".json,.clproj.json"
        onChange={handleLoadFile}
        className="hidden"
      />
      <input
        ref={importLexiconInputRef}
        type="file"
        accept=".csv,.json"
        onChange={handleImportLexicon}
        className="hidden"
      />

      {/* Unified Menu Bar + Minimal 4-Icon Toolbar */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
        {/* Top Row: Menu Bar */}
        <div
          ref={menuBarRef}
          className="px-4 py-1 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 select-none"
        >
          <div className="flex items-center gap-1 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 pr-3 mr-1 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap shrink-0">
              <svg className="w-4 h-4 text-indigo-600 dark:text-indigo-400" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <polygon points="3,4 17,4 12,16 5,16" />
                <line x1="4" y1="10" x2="14.5" y2="10" />
                <circle cx="9.5" cy="10" r="1.2" fill="currentColor" stroke="none" />
              </svg>
              <span>the.Conlanger</span>
            </span>

            {/* FILE MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'File' ? null : 'File')}
                onMouseEnter={() => openMenu && setOpenMenu('File')}
                className={menuTriggerClass('File')}
              >
                File
              </button>
              {openMenu === 'File' && (
                <div className="absolute left-0 top-full mt-0.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded shadow-lg py-1 z-40">
                  <button
                    type="button"
                    onClick={handleReset}
                    title={tip('Start a clean empty language project')}
                    className={menuItemClass}
                  >
                    <span>New / Blank Project</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openExpressWizard('express')}
                    title={tip('Create a playable language in seconds using plain-English choices')}
                    className={menuItemClass}
                  >
                    <span>Guided Express Wizard…</span>
                    <span className="text-[10px] text-slate-400 font-mono">Ctrl+E</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      loadProjectInputRef.current?.click();
                    }}
                    title={tip('Open a saved .clproj.json language project from disk')}
                    className={menuItemClass}
                  >
                    <span>Open Project…</span>
                    <span className="text-[10px] text-slate-400 font-mono">Ctrl+O</span>
                  </button>

                  {/* Recent Projects Submenu */}
                  <div
                    className="relative"
                    onMouseEnter={() => setFileSubmenu('recent')}
                  >
                    <button
                      type="button"
                      onClick={() => setFileSubmenu(fileSubmenu === 'recent' ? null : 'recent')}
                      disabled={recentProjects.length === 0}
                      className={menuItemClass}
                    >
                      <span>Recent Projects ({recentProjects.length})</span>
                      <span className="text-slate-400">▸</span>
                    </button>
                    {fileSubmenu === 'recent' && recentProjects.length > 0 && (
                      <div className="absolute left-full top-0 ml-0.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded shadow-lg py-1 z-50">
                        {recentProjects.map((rec) => (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => openRecent(rec)}
                            className={menuItemClass}
                          >
                            <span className="truncate font-mono">{rec.fileName}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Backups Submenu */}
                  <div
                    className="relative"
                    onMouseEnter={() => setFileSubmenu('backups')}
                  >
                    <button
                      type="button"
                      onClick={() => setFileSubmenu(fileSubmenu === 'backups' ? null : 'backups')}
                      disabled={backups.length === 0}
                      className={menuItemClass}
                    >
                      <span>Restore Backup ({backups.length})</span>
                      <span className="text-slate-400">▸</span>
                    </button>
                    {fileSubmenu === 'backups' && backups.length > 0 && (
                      <div className="absolute left-full top-0 ml-0.5 w-72 max-h-64 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded shadow-lg py-1 z-50">
                        {backups.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => restoreBackup(b)}
                            className={menuItemClass}
                          >
                            <span className="truncate">
                              <span className="font-mono text-[11px] text-slate-500 mr-1.5">
                                {b.createdAt}
                              </span>
                              {b.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

                  <button
                    type="button"
                    onClick={() => handleSave(false)}
                    className={menuItemClass}
                  >
                    <span>Save Project</span>
                    <span className="text-[10px] text-slate-400 font-mono">Ctrl+S</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSave(true)}
                    className={menuItemClass}
                  >
                    <span>Save Project As…</span>
                    <span className="text-[10px] text-slate-400 font-mono">Ctrl+Shift+S</span>
                  </button>

                  <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      importLexiconInputRef.current?.click();
                    }}
                    title={tip('Import a vocabulary table from CSV or JSON')}
                    className={menuItemClass}
                  >
                    <span>Import Lexicon (CSV / JSON)…</span>
                  </button>

                  <div
                    className="relative"
                    onMouseEnter={() => setFileSubmenu('exportLex')}
                  >
                    <button
                      type="button"
                      onClick={() => setFileSubmenu(fileSubmenu === 'exportLex' ? null : 'exportLex')}
                      className={menuItemClass}
                    >
                      <span>Export Lexicon</span>
                      <span className="text-slate-400">▸</span>
                    </button>
                    {fileSubmenu === 'exportLex' && (
                      <div className="absolute left-full top-0 ml-0.5 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded shadow-lg py-1 z-50">
                        <button
                          type="button"
                          onClick={() => handleExportLexicon('csv')}
                          className={menuItemClass}
                        >
                          <span>Spreadsheet (.csv)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportLexicon('json')}
                          className={menuItemClass}
                        >
                          <span>Structured JSON (.json)</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div
                    className="relative"
                    onMouseEnter={() => setFileSubmenu('exportSketch')}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setFileSubmenu(fileSubmenu === 'exportSketch' ? null : 'exportSketch')
                      }
                      className={menuItemClass}
                    >
                      <span>Export Grammar Sketch</span>
                      <span className="text-slate-400">▸</span>
                    </button>
                    {fileSubmenu === 'exportSketch' && (
                      <div className="absolute left-full top-0 ml-0.5 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded shadow-lg py-1 z-50">
                        <button
                          type="button"
                          onClick={() => handleExportSketch('html')}
                          title={tip(
                            preferences.preferEmbeddedFontsInSketch
                              ? 'Exports a self-contained HTML sketch with your TrueType font embedded'
                              : 'Exports a clean HTML grammar sketch without embedded TTF font bytes'
                          )}
                          className={menuItemClass}
                        >
                          <span>Printable Web Page (.html)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportSketch('md')}
                          className={menuItemClass}
                        >
                          <span>Markdown Document (.md)</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* EDIT MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'Edit' ? null : 'Edit')}
                onMouseEnter={() => openMenu && setOpenMenu('Edit')}
                className={menuTriggerClass('Edit')}
              >
                Edit
              </button>
              {openMenu === 'Edit' && (
                <div className="absolute left-0 top-full mt-0.5 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded shadow-lg py-1 z-40">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={!canUndo}
                    className={menuItemClass}
                  >
                    <span>Undo</span>
                    <span className="text-[10px] text-slate-400 font-mono">Ctrl+Z</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={!canRedo}
                    className={menuItemClass}
                  >
                    <span>Redo</span>
                    <span className="text-[10px] text-slate-400 font-mono">Ctrl+Y</span>
                  </button>
                  <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      setPreferencesOpen(true);
                    }}
                    className={menuItemClass}
                  >
                    <span>Preferences / Settings…</span>
                    <span className="text-[10px] text-slate-400 font-mono">Ctrl+,</span>
                  </button>
                </div>
              )}
            </div>

            {/* PROJECT MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'Project' ? null : 'Project')}
                onMouseEnter={() => openMenu && setOpenMenu('Project')}
                className={menuTriggerClass('Project')}
              >
                Project
              </button>
              {openMenu === 'Project' && (
                <div className="absolute left-0 top-full mt-0.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded shadow-lg py-1 z-40">
                  <button
                    type="button"
                    onClick={() => openExpressWizard('blender')}
                    title={tip('Combine the sounds of one language with the grammar and script of others')}
                    className={menuItemClass}
                  >
                    <span>Quick-Start Preset Blender…</span>
                  </button>
                  <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Load Showcase Preset
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    {TOP_10_LANGUAGE_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleLoadPreset(p.id)}
                        className={menuItemClass}
                      >
                        <span className="truncate">{p.name}</span>
                      </button>
                    ))}
                  </div>
                  <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={handleReset}
                    className="w-full px-3 py-1.5 text-left text-xs text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                  >
                    Reset Current Project to Blank
                  </button>
                </div>
              )}
            </div>

            {/* MODE MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'Mode' ? null : 'Mode')}
                onMouseEnter={() => openMenu && setOpenMenu('Mode')}
                className={menuTriggerClass('Mode')}
              >
                Mode
              </button>
              {openMenu === 'Mode' && (
                <div className="absolute left-0 top-full mt-0.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded shadow-lg py-1 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setWorkspaceMode('Basic');
                      setOpenMenu(null);
                    }}
                    className={menuItemClass}
                  >
                    <span>Basic Mode (Plain-English Workspace)</span>
                    <span className="font-mono text-indigo-600 dark:text-indigo-300">
                      {!isAdvancedMode ? '✓' : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWorkspaceMode('Advanced');
                      setOpenMenu(null);
                    }}
                    className={menuItemClass}
                  >
                    <span>Advanced Mode (Full Linguistic Controls)</span>
                    <span className="font-mono text-indigo-600 dark:text-indigo-300">
                      {isAdvancedMode ? '✓' : ''}
                    </span>
                  </button>
                  <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => openExpressWizard('express')}
                    className={menuItemClass}
                  >
                    <span>Open Guided Express Wizard…</span>
                    <span className="text-[10px] text-slate-400 font-mono">Ctrl+E</span>
                  </button>
                </div>
              )}
            </div>

            {/* VIEW MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'View' ? null : 'View')}
                onMouseEnter={() => openMenu && setOpenMenu('View')}
                className={menuTriggerClass('View')}
              >
                View
              </button>
              {openMenu === 'View' && (
                <div className="absolute left-0 top-full mt-0.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded shadow-lg py-1 z-40">
                  <button
                    type="button"
                    onClick={() =>
                      updatePreferences({ showQuickToolbar: !preferences.showQuickToolbar })
                    }
                    className={menuItemClass}
                  >
                    <span>Show Quick Icon Toolbar</span>
                    <span className="font-mono">{preferences.showQuickToolbar ? '✓' : ''}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updatePreferences({ showToolbarLabels: !preferences.showToolbarLabels })
                    }
                    className={menuItemClass}
                  >
                    <span>Show Toolbar Text Labels</span>
                    <span className="font-mono">{preferences.showToolbarLabels ? '✓' : ''}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updatePreferences({ showBottomStepper: !preferences.showBottomStepper })
                    }
                    className={menuItemClass}
                  >
                    <span>Show Bottom Stepper (Next / Previous)</span>
                    <span className="font-mono">{preferences.showBottomStepper ? '✓' : ''}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updatePreferences({ showDiagnosticsBar: !preferences.showDiagnosticsBar })
                    }
                    className={menuItemClass}
                  >
                    <span>Show Live Diagnostics Bar</span>
                    <span className="font-mono">{preferences.showDiagnosticsBar ? '✓' : ''}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updatePreferences({ showDetailedTooltips: !preferences.showDetailedTooltips })
                    }
                    className={menuItemClass}
                  >
                    <span>Show Explanatory Tooltips</span>
                    <span className="font-mono">{preferences.showDetailedTooltips ? '✓' : ''}</span>
                  </button>
                  <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
                      setOpenMenu(null);
                    }}
                    className={menuItemClass}
                  >
                    <span>Dark Mode</span>
                    <span className="font-mono">{theme === 'dark' ? '✓' : ''}</span>
                  </button>
                </div>
              )}
            </div>

            {/* HELP MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'Help' ? null : 'Help')}
                onMouseEnter={() => openMenu && setOpenMenu('Help')}
                className={menuTriggerClass('Help')}
              >
                Help
              </button>
              {openMenu === 'Help' && (
                <div className="absolute left-0 top-full mt-0.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded shadow-lg py-1 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      setHelpModal('guide');
                    }}
                    className={menuItemClass}
                  >
                    <span>How Conlanger Works (Workflow Guide)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      setHelpModal('shortcuts');
                    }}
                    className={menuItemClass}
                  >
                    <span>Keyboard Shortcuts</span>
                  </button>
                  <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      setHelpModal('about');
                    }}
                    className={menuItemClass}
                  >
                    <span>About Conlanger Studio</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            {statusMessage && (
              <span className="font-medium text-emerald-700 dark:text-emerald-300">
                {statusMessage}
              </span>
            )}
            <button
              type="button"
              onClick={() => openExpressWizard('express')}
              title={tip('Open the Guided Express Wizard or mix presets into a new language')}
              className="px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-700 rounded"
            >
              Express Wizard…
            </button>
          </div>
        </div>

        {/* Bottom Header Row: Slim 4-Icon Strip + Project Name + Mode Toggle */}
        {preferences.showQuickToolbar && (
          <div className="px-4 py-1.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <input
                type="text"
                value={projectState.Name}
                onChange={(e) =>
                  updateProject((prev) => ({ ...prev, Name: e.target.value }), 'Project renamed')
                }
                aria-label="Project Name"
                title={tip('Rename your constructed language project')}
                className="px-2.5 py-1 text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded w-48"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate max-w-[14rem]">
                {currentProjectFile}
              </span>
              {autosaveTime && preferences.enableAutosave && (
                <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                  · Saved {autosaveTime}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {/* Icon 1: Open */}
              <button
                type="button"
                onClick={() => loadProjectInputRef.current?.click()}
                aria-label="Open Project"
                title={tip('Open an existing .clproj.json project file (Ctrl+O)')}
                className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium bg-slate-50 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded text-slate-700 dark:text-slate-200"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
                </svg>
                {preferences.showToolbarLabels && <span>Open</span>}
              </button>

              {/* Icon 2: Save */}
              <button
                type="button"
                onClick={() => handleSave(false)}
                aria-label="Save Project"
                title={tip('Download/save your project JSON file (Ctrl+S)')}
                className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium bg-slate-50 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded text-slate-700 dark:text-slate-200"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                  <polyline points="17 21 17 13 7 13 7 21" />
                  <polyline points="7 3 7 8 15 8" />
                </svg>
                {preferences.showToolbarLabels && <span>Save</span>}
              </button>

              {/* Icon 3: Undo */}
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                aria-label="Undo"
                title={tip('Undo last edit (Ctrl+Z)')}
                className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium bg-slate-50 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:pointer-events-none"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 14L4 9l5-5" />
                  <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11" />
                </svg>
                {preferences.showToolbarLabels && <span>Undo</span>}
              </button>

              {/* Icon 4: Settings */}
              <button
                type="button"
                onClick={() => setPreferencesOpen(true)}
                aria-label="Preferences"
                title={tip('Open Preferences & optional feature toggles (Ctrl+,)')}
                className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium bg-slate-50 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded text-slate-700 dark:text-slate-200"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                {preferences.showToolbarLabels && <span>Settings</span>}
              </button>

              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                title={tip('Quick jump to any tab, lexeme, preset, sound rule, or action (Ctrl+K)')}
                className="inline-flex items-center gap-1.5 px-2 py-1 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded whitespace-nowrap shrink-0"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <line x1="20" y1="20" x2="16.2" y2="16.2" />
                </svg>
                <span className="hidden sm:inline">Jump</span>
                <kbd className="text-[10px] font-mono text-slate-400">Ctrl+K</kbd>
              </button>

              <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" />

              {/* Workspace Complexity Switch: Basic | Advanced */}
              <div
                role="group"
                aria-label="Workspace Complexity Mode"
                className="inline-flex border border-slate-300 dark:border-slate-700 rounded overflow-hidden bg-slate-100 dark:bg-slate-800"
              >
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('Basic')}
                  title={tip('Basic Mode hides technical linguistics panels while keeping every rule working behind the scenes')}
                  className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    !isAdvancedMode
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Basic
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('Advanced')}
                  title={tip('Advanced Mode exposes every detailed phonology, morphology, CFG syntax, and script-shaping control')}
                  className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isAdvancedMode
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Advanced
                </button>
              </div>

              {/* Light / Dark Mode Toggle */}
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-pressed={theme === 'dark'}
                title={tip(theme === 'dark' ? 'Switch to light studio workbench' : 'Switch to dark graphite workbench')}
                className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded transition-colors whitespace-nowrap shrink-0"
              >
                {theme === 'dark' ? (
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                  </svg>
                ) : (
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                )}
                {preferences.showToolbarLabels && (
                  <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                )}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Workspace Tabs */}
      <nav className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-4 flex flex-wrap gap-0.5">
        {TABS.map((tab) => {
          const isActive = activeTab === tab;
          const colorCls = TAB_COLOR_CLASS[tab];
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              title={tip(TAB_DESCRIPTIONS[tab])}
              className={`tab-btn-hint ${colorCls} px-3.5 py-2 text-[13px] whitespace-nowrap shrink-0 ${
                isActive ? 'tab-active font-semibold -mb-px' : 'tab-inactive font-medium'
              }`}
            >
              {tab}
            </button>
          );
        })}
      </nav>

      {/* Active Tab Body */}
      <div className={`flex-1 flex flex-col tab-workspace-accent ${TAB_COLOR_CLASS[activeTab]}`}>
        <main className="flex-1 max-w-[1440px] w-full mx-auto pb-4">
          {activeTab === 'Phonology' && (
            <PhonologyTab
              state={projectState}
              onUpdate={updateProject}
              isAdvancedMode={isAdvancedMode}
              showTooltips={preferences.showDetailedTooltips}
            />
          )}
          {activeTab === 'Morphology' && (
            <MorphologyTab
              state={projectState}
              onUpdate={updateProject}
              isAdvancedMode={isAdvancedMode}
              showTooltips={preferences.showDetailedTooltips}
            />
          )}
          {activeTab === 'Syntax' && (
            <SyntaxTab
              state={projectState}
              onUpdate={updateProject}
              isAdvancedMode={isAdvancedMode}
              showTooltips={preferences.showDetailedTooltips}
            />
          )}
          {activeTab === 'Orthography' && (
            <OrthographyTab
              state={projectState}
              onUpdate={updateProject}
              isAdvancedMode={isAdvancedMode}
              showTooltips={preferences.showDetailedTooltips}
            />
          )}
          {activeTab === 'Writing Systems' && (
            <WritingSystemsTab
              state={projectState}
              onUpdate={updateProject}
              isAdvancedMode={isAdvancedMode}
              showTooltips={preferences.showDetailedTooltips}
              strictCustomFontOnly={preferences.strictCustomFontOnly}
              onToggleStrictCustomFont={(next) =>
                setPreferences((prev) => ({ ...prev, strictCustomFontOnly: next }))
              }
            />
          )}
          {activeTab === 'Evolution' && (
            <EvolutionTab
              state={projectState}
              onUpdate={updateProject}
              isAdvancedMode={isAdvancedMode}
              showTooltips={preferences.showDetailedTooltips}
            />
          )}
          {activeTab === 'Output' && (
            <OutputTab
              state={projectState}
              isAdvancedMode={isAdvancedMode}
              showTooltips={preferences.showDetailedTooltips}
            />
          )}
          {activeTab === 'Inspectors' && (
            <InspectorsTab
              state={projectState}
              isAdvancedMode={isAdvancedMode}
              showTooltips={preferences.showDetailedTooltips}
              requestedLexeme={requestedInspectorLexeme}
            />
          )}
          {activeTab === 'Extensions' && (
            <ExtensionsTab
              state={projectState}
              onUpdate={updateProject}
              isAdvancedMode={isAdvancedMode}
              showTooltips={preferences.showDetailedTooltips}
              onSwitchToAdvanced={() => setWorkspaceMode('Advanced')}
            />
          )}
        </main>

        {/* Toggleable Guided Bottom Stepper */}
        {preferences.showBottomStepper && (
          <div className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 px-5 py-2.5">
            <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={!prevTab}
                onClick={() => prevTab && setActiveTab(prevTab)}
                title={tip('Return to the previous design stage')}
                className="px-3.5 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0"
              >
                ← Previous{prevTab ? `: ${prevTab}` : ''}
              </button>

              <div className="text-center">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {activeTabIndex + 1} / {TABS.length} · {activeTab}
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                  {TAB_DESCRIPTIONS[activeTab]}
                </p>
              </div>

              <button
                type="button"
                disabled={!nextTab}
                onClick={() => nextTab && setActiveTab(nextTab)}
                title={tip('Advance to the next stage in the language pipeline')}
                className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-950 rounded disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0"
              >
                Next{nextTab ? `: ${nextTab}` : ''} →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Diagnostics Bar */}
      {preferences.showDiagnosticsBar && (
        <footer className="bg-white dark:bg-slate-900 border-t border-slate-300 dark:border-slate-700 px-5 py-2 text-xs">
          <div className="max-w-[1440px] mx-auto">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setDiagnosticsExpanded((v) => !v)}
                className="flex items-center gap-3 font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900"
              >
                <span>Diagnostics:</span>
                {preferences.runLiveValidation ? (
                  <>
                    <span className={errorCount > 0 ? 'text-rose-700 dark:text-rose-300 font-semibold' : 'text-slate-500 dark:text-slate-400'}>
                      {errorCount} Error(s)
                    </span>
                    <span className={warningCount > 0 ? 'text-amber-700 dark:text-amber-300 font-semibold' : 'text-slate-500 dark:text-slate-400'}>
                      {warningCount} Warning(s)
                    </span>
                  </>
                ) : (
                  <span className="text-slate-400 italic">Live validation paused in Preferences</span>
                )}
                <span className="text-slate-400">
                  {diagnosticsExpanded ? '▼ Hide' : '▲ Show details'}
                </span>
              </button>
              <span className="text-slate-400 font-mono">Unified Schema v{projectState.SchemaVersion}</span>
            </div>

            {diagnosticsExpanded && (
              <div className="mt-2 border border-slate-200 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-800 max-h-36 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-700">
                {diagnostics.length === 0 ? (
                  <div className="px-3 py-2 text-emerald-700 dark:text-emerald-300">
                    {preferences.runLiveValidation
                      ? 'No validation or phonotactic issues detected.'
                      : 'Enable Live Validation in Preferences to run diagnostics automatically.'}
                  </div>
                ) : (
                  diagnostics.map((d, idx) => (
                    <div key={idx} className="px-3 py-1.5 flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                          d.severity === 'error'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {d.severity}
                      </span>
                      <span className="font-mono text-slate-600 dark:text-slate-300">[{d.subsystem}]</span>
                      <span className="text-slate-800 dark:text-slate-100">{d.message}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </footer>
      )}

      {/* Modals */}
      <PreferencesModal
        open={preferencesOpen}
        preferences={preferences}
        theme={theme}
        onThemeChange={setTheme}
        onSave={(next) => {
          setPreferences(next);
          setPreferencesOpen(false);
          setStatusMessage('Saved preferences');
        }}
        onClose={() => setPreferencesOpen(false)}
      />

      <ExpressWizardModal
        open={expressModalOpen}
        initialTab={expressInitialTab}
        onCreateProject={handleExpressCreate}
        onClose={() => setExpressModalOpen(false)}
      />

      <CommandPaletteModal
        open={commandPaletteOpen}
        items={commandPaletteItems}
        onClose={() => setCommandPaletteOpen(false)}
      />

      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPendingConfirm(null);
          }}
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {pendingConfirm.title}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {pendingConfirm.message}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={pendingConfirm.onConfirm}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded"
              >
                {pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {helpModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setHelpModal(null);
          }}
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl p-5 space-y-4 text-sm text-slate-700 dark:text-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2.5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {helpModal === 'guide'
                  ? 'How Conlanger Works'
                  : helpModal === 'shortcuts'
                    ? 'Keyboard Shortcuts'
                    : 'About Conlanger Studio'}
              </h3>
              <button
                type="button"
                onClick={() => setHelpModal(null)}
                className="px-2 py-0.5 text-xs border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>

            {helpModal === 'guide' && (
              <div className="space-y-2.5 text-xs leading-relaxed">
                <p>
                  <strong>1. Guided Express vs. Full Studio:</strong> Use{' '}
                  <span className="font-mono">File → Guided Express Wizard</span> (or{' '}
                  <span className="font-mono">Ctrl+E</span>) to create a complete language in plain English or blend presets.
                </p>
                <p>
                  <strong>2. Basic vs. Advanced Mode:</strong> Toggle{' '}
                  <strong>Basic</strong> in the toolbar to focus on core sounds, words, word order, spelling, and speech without hiding or altering your underlying rules.
                </p>
                <p>
                  <strong>3. Step-by-Step Pipeline:</strong> Turn on{' '}
                  <span className="font-mono">View → Show Bottom Stepper</span> to step cleanly through all 9 stages from Phonology to Output.
                </p>
                <p>
                  <strong>4. Grammar Sketch Export:</strong> Save your entire language—orthography, grammar tables, script SVGs, embedded font specimen, and full lexicon—via{' '}
                  <span className="font-mono">File → Export Grammar Sketch</span>.
                </p>
              </div>
            )}

            {helpModal === 'shortcuts' && (
              <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
                <span className="font-mono text-slate-500 dark:text-slate-400">Ctrl+O</span>
                <span>Open project JSON</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">Ctrl+S</span>
                <span>Save / download project JSON</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">Ctrl+Shift+S</span>
                <span>Save project As…</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">Ctrl+E</span>
                <span>Open Guided Express Creation Wizard</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">Ctrl+K</span>
                <span>Quick Jump Palette</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">Ctrl+,</span>
                <span>Open Preferences & Settings</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">Ctrl+Z / Ctrl+Y</span>
                <span>Undo / Redo project edit</span>
              </div>
            )}

            {helpModal === 'about' && (
              <div className="space-y-2 text-xs leading-relaxed">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  the.Conlanger Studio v2.1.0 — Unified Schema v{projectState.SchemaVersion}
                </p>
                <p>
                  End-to-end constructed language workbench uniting phonology, syllable phonotactics, inflected &amp; derivational morphology, syntax, orthography, OpenType script shaping, diachronic evolution, and formant IPA speech synthesis.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
