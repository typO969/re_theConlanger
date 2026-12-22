import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LanguageProjectState } from '../core/types';
import {
  BUILTIN_MORPHOLOGY_MODULES,
  BUILTIN_SYNTAX_MODULES,
  DEFAULT_PIPELINE_SELECTION,
  getAllOrthographyModules,
  getAllPluginPhonoRules,
  getCustomPluginValidationRules,
} from '../core/languageEngine';
import {
  buildPluginCatalog,
  ClPluginPack,
  computeProjectDiff,
  createStarterClPluginPack,
  getBundledSampleClPluginPacks,
  loadSavedJsPlugins,
  loadSavedPluginPacks,
  parseClPluginPack,
  PluginOutputFile,
  ProjectDiffResult,
  saveJsPlugins,
  savePluginPacks,
  serializeClPluginPack,
  syncSavedPluginPacksToEngine,
} from '../core/plugins';
import { createStarterWebJsPlugin, WebJsPluginSpec } from '../core/pluginSandbox';
import { downloadTextFile } from '../core/download';
import { PackBuilderModal } from './PackBuilderModal';

interface ExtensionsTabProps {
  state: LanguageProjectState;
  onUpdate: (updater: (prev: LanguageProjectState) => LanguageProjectState, label: string) => void;
  isAdvancedMode?: boolean;
  showTooltips?: boolean;
  onSwitchToAdvanced?: () => void;
}

interface PendingPluginChanges {
  pluginId: string;
  pluginName: string;
  actionId: string;
  actionLabel: string;
  changeSummary: string;
  capabilityWarning?: string;
  diff: ProjectDiffResult;
}

export const ExtensionsTab: React.FC<ExtensionsTabProps> = ({
  state,
  onUpdate,
  isAdvancedMode = true,
  showTooltips = true,
  onSwitchToAdvanced,
}) => {
  const tip = (text: string): string | undefined => (showTooltips ? text : undefined);

  const [packs, setPacks] = useState<ClPluginPack[]>(() => loadSavedPluginPacks());
  const [jsPlugins, setJsPlugins] = useState<WebJsPluginSpec[]>(() => loadSavedJsPlugins());

  useEffect(() => {
    syncSavedPluginPacksToEngine(packs, jsPlugins);
  }, [packs, jsPlugins]);

  const { plugins, actions } = useMemo(
    () => buildPluginCatalog(packs, jsPlugins),
    [packs, jsPlugins]
  );
  const phonoRulesList = getAllPluginPhonoRules();
  const orthModulesList = getAllOrthographyModules();
  const validationRulesList = getCustomPluginValidationRules();
  const pipeline = state.Pipeline ?? DEFAULT_PIPELINE_SELECTION;

  const [selectedPluginId, setSelectedPluginId] = useState<string>(plugins[0]?.id ?? '');
  const [selectedActionId, setSelectedActionId] = useState<string>(actions[0]?.actionId ?? '');
  const [lastResults, setLastResults] = useState<Record<string, string>>({});
  const [runningActionKey, setRunningActionKey] = useState<string | null>(null);
  const [pendingChanges, setPendingChanges] = useState<PendingPluginChanges | null>(null);
  const [logs, setLogs] = useState<string[]>(() => [
    `${new Date().toLocaleTimeString()} Discovered ${plugins.length} plugin(s) (${packs.length} .clplugin.json pack(s), ${jsPlugins.length} Worker JS plugin(s)).`,
  ]);
  const [outputFiles, setOutputFiles] = useState<PluginOutputFile[]>([]);

  // Studio Drawer & Pack Builder Wizard State
  const samplePacks = useMemo(() => getBundledSampleClPluginPacks(), []);
  const [selectedSamplePackId, setSelectedSamplePackId] = useState<string>(samplePacks[0]?.id ?? '');
  const [isPackBuilderOpen, setIsPackBuilderOpen] = useState(false);
  const [studioMode, setStudioMode] = useState<'closed' | 'pack' | 'js'>('closed');
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [packEditorText, setPackEditorText] = useState<string>(() =>
    serializeClPluginPack(createStarterClPluginPack())
  );
  const [editingJsId, setEditingJsId] = useState<string | null>(null);
  const [jsDraft, setJsDraft] = useState<WebJsPluginSpec>(() => createStarterWebJsPlugin());
  const [studioError, setStudioError] = useState<string>('');

  const packFileInputRef = useRef<HTMLInputElement>(null);

  const [argValues, setArgValues] = useState<Record<string, Record<string, string | boolean>>>(() => {
    const init: Record<string, Record<string, string | boolean>> = {};
    for (const act of actions) {
      const map: Record<string, string | boolean> = {};
      for (const arg of act.arguments) {
        map[arg.name] = arg.type === 'bool' ? arg.defaultValue === 'true' : arg.defaultValue;
      }
      init[`${act.pluginId}:${act.actionId}`] = map;
    }
    return init;
  });

  useEffect(() => {
    setArgValues((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const act of actions) {
        const key = `${act.pluginId}:${act.actionId}`;
        if (!next[key]) {
          const map: Record<string, string | boolean> = {};
          for (const arg of act.arguments) {
            map[arg.name] = arg.type === 'bool' ? arg.defaultValue === 'true' : arg.defaultValue;
          }
          next[key] = map;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [actions]);

  const selectedPlugin = plugins.find((p) => p.id === selectedPluginId) ?? plugins[0];
  const selectedAction =
    actions.find((a) => `${a.pluginId}:${a.actionId}` === `${selectedPluginId}:${selectedActionId}`) ??
    actions.find((a) => a.actionId === selectedActionId) ??
    actions[0];

  const appendLog = (msg: string) => {
    const stamp = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev.slice(-199), `${stamp} ${msg}`]);
  };

  const refreshPlugins = () => {
    const reloadedPacks = loadSavedPluginPacks();
    const reloadedJs = loadSavedJsPlugins();
    setPacks(reloadedPacks);
    setJsPlugins(reloadedJs);
    syncSavedPluginPacksToEngine(reloadedPacks, reloadedJs);
    appendLog(
      `Refreshed catalog (${reloadedPacks.length} pack(s), ${reloadedJs.length} JS plugin(s), ${getAllPluginPhonoRules().length} phonology rule(s), ${getAllOrthographyModules().length} orthography renderer(s), ${getCustomPluginValidationRules().length} validator rule(s)).`
    );
  };

  const togglePluginPhonoRule = (ruleId: string) => {
    onUpdate((prev) => {
      const cur = prev.Pipeline ?? DEFAULT_PIPELINE_SELECTION;
      const exists = cur.enabledPhonoPluginRules.includes(ruleId);
      const nextRules = exists
        ? cur.enabledPhonoPluginRules.filter((id) => id !== ruleId)
        : [...cur.enabledPhonoPluginRules, ruleId];
      return {
        ...prev,
        Pipeline: { ...cur, enabledPhonoPluginRules: nextRules },
      };
    }, 'Toggled plugin phonology rule');
  };

  const updateArg = (pluginId: string, actionId: string, argName: string, val: string | boolean) => {
    const key = `${pluginId}:${actionId}`;
    setArgValues((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] ?? {}),
        [argName]: val,
      },
    }));
  };

  const runAction = async (pluginId: string, actionId: string) => {
    const act = actions.find((a) => a.pluginId === pluginId && a.actionId === actionId);
    if (!act) return;
    const key = `${act.pluginId}:${act.actionId}`;
    setSelectedPluginId(act.pluginId);
    setSelectedActionId(act.actionId);
    setRunningActionKey(key);

    try {
      const args = argValues[key] ?? {};
      const result = await act.run(state, args);

      setLastResults((prev) => ({ ...prev, [key]: result.message }));
      appendLog(`[${act.pluginName}] ${result.message}`);

      if (result.success && result.outputFile) {
        setOutputFiles((prev) => [result.outputFile!, ...prev]);
      }

      if (result.success && result.modifiedProject) {
        const diff = computeProjectDiff(state, result.modifiedProject);
        if (diff.hasChanges) {
          const pluginMeta = plugins.find((p) => p.id === act.pluginId);
          const hasWriteCap = pluginMeta?.capabilities.some(
            (c) => c.toLowerCase() === 'unifiedprojectwrite' || c.toLowerCase() === 'projectwrite'
          );
          setPendingChanges({
            pluginId: act.pluginId,
            pluginName: act.pluginName,
            actionId: act.actionId,
            actionLabel: act.label,
            changeSummary: result.changeSummary ? `${result.changeSummary} (${diff.summaryLine})` : diff.summaryLine,
            capabilityWarning: hasWriteCap
              ? undefined
              : 'Notice: plugin manifest does not declare UnifiedProjectWrite capability — inspect changes carefully before applying.',
            diff,
          });
          appendLog(`[Diff Preview Staged] ${act.pluginName} → ${act.label}: ${diff.summaryLine}`);
        } else {
          appendLog(`[No Diff] ${act.pluginName} → ${act.label}: returned identical project.`);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLastResults((prev) => ({ ...prev, [key]: msg }));
      appendLog(`[Error] ${act.pluginName}: ${msg}`);
    } finally {
      setRunningActionKey(null);
    }
  };

  const applyPendingChanges = () => {
    if (!pendingChanges) return;
    const target = pendingChanges;
    onUpdate(() => target.diff.normalizedProject, `Plugin: ${target.actionLabel}`);
    appendLog(`[Applied] ${target.pluginName} (${target.actionLabel}): ${target.diff.summaryLine} (Undo available).`);
    setPendingChanges(null);
  };

  const discardPendingChanges = () => {
    if (!pendingChanges) return;
    appendLog(`[Discarded] ${pendingChanges.pluginName} (${pendingChanges.actionLabel}): ${pendingChanges.diff.summaryLine}`);
    setPendingChanges(null);
  };

  const upsertPack = (pack: ClPluginPack) => {
    setPacks((prev) => {
      const idx = prev.findIndex((p) => p.id.toLowerCase() === pack.id.toLowerCase());
      const next = idx >= 0 ? prev.map((p, i) => (i === idx ? pack : p)) : [...prev, pack];
      savePluginPacks(next);
      syncSavedPluginPacksToEngine(next, jsPlugins);
      return next;
    });
    setSelectedPluginId(pack.id);
    if (pack.actions[0]) setSelectedActionId(pack.actions[0].actionId);
  };

  const installStarterPack = (packId?: string) => {
    const chosen =
      (packId ? samplePacks.find((p) => p.id === packId) : undefined) ?? createStarterClPluginPack();
    upsertPack(chosen);
    appendLog(`[Pack Installed] ${chosen.name} (${chosen.phonoRules.length} pipeline rule(s), ${chosen.actions.length} action(s)).`);
  };

  const handleImportPackFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const pack = parseClPluginPack(text);
      upsertPack(pack);
      appendLog(`[Pack Imported] Loaded ${pack.name} from ${file.name}.`);
    } catch (err) {
      appendLog(`[Pack Import Error] ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const openNewPackEditor = () => {
    setStudioError('');
    setEditingPackId(null);
    setPackEditorText(serializeClPluginPack(createStarterClPluginPack()));
    setStudioMode('pack');
  };

  const openPackEditorFor = (pack: ClPluginPack) => {
    setStudioError('');
    setEditingPackId(pack.id);
    setPackEditorText(serializeClPluginPack(pack));
    setStudioMode('pack');
  };

  const savePackFromEditor = () => {
    try {
      const parsed = parseClPluginPack(packEditorText);
      upsertPack(parsed);
      setStudioError('');
      setStudioMode('closed');
      appendLog(`[Pack Saved] ${parsed.name} (${parsed.id}) updated.`);
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : String(err));
    }
  };

  const removePack = (packId: string) => {
    setPacks((prev) => {
      const next = prev.filter((p) => p.id !== packId);
      savePluginPacks(next);
      syncSavedPluginPacksToEngine(next, jsPlugins);
      return next;
    });
    appendLog(`[Pack Removed] Removed ${packId}.`);
  };

  const openNewJsEditor = () => {
    setStudioError('');
    const starter = createStarterWebJsPlugin();
    setEditingJsId(null);
    setJsDraft(starter);
    setStudioMode('js');
  };

  const openJsEditorFor = (plugin: WebJsPluginSpec) => {
    setStudioError('');
    setEditingJsId(plugin.id);
    setJsDraft({ ...plugin, actions: plugin.actions.map((a) => ({ ...a })) });
    setStudioMode('js');
  };

  const saveJsPluginFromEditor = () => {
    if (!jsDraft.id.trim() || !jsDraft.name.trim()) {
      setStudioError('Plugin ID and Name are required.');
      return;
    }
    if (!jsDraft.script.includes('runAction')) {
      setStudioError('Plugin script must define function runAction(actionId, project, args, helpers).');
      return;
    }
    const clean: WebJsPluginSpec = {
      ...jsDraft,
      id: jsDraft.id.trim(),
      name: jsDraft.name.trim(),
      updatedAt: new Date().toLocaleTimeString(),
    };
    setJsPlugins((prev) => {
      const idx = prev.findIndex((p) => p.id.toLowerCase() === clean.id.toLowerCase());
      const next = idx >= 0 ? prev.map((p, i) => (i === idx ? clean : p)) : [...prev, clean];
      saveJsPlugins(next);
      return next;
    });
    setSelectedPluginId(clean.id);
    if (clean.actions[0]) setSelectedActionId(clean.actions[0].actionId);
    setStudioError('');
    setStudioMode('closed');
    appendLog(`[Worker JS Plugin Saved] ${clean.name} (${clean.id}).`);
  };

  const removeJsPlugin = (pluginId: string) => {
    setJsPlugins((prev) => {
      const next = prev.filter((p) => p.id !== pluginId);
      saveJsPlugins(next);
      return next;
    });
    appendLog(`[Worker JS Plugin Removed] Removed ${pluginId}.`);
  };

  const selectedActionKey = selectedAction ? `${selectedAction.pluginId}:${selectedAction.actionId}` : '';

  return (
    <div className="p-5 space-y-5 text-slate-900 dark:text-slate-100">
      <input
        ref={packFileInputRef}
        type="file"
        accept=".json,.clplugin.json"
        className="hidden"
        onChange={handleImportPackFile}
      />

      {!isAdvancedMode && (
        <div className="border border-indigo-200 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/40 rounded p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 text-xs text-slate-700 dark:text-slate-200">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Extensions &amp; Pipeline Swapper (Basic View)
            </div>
            <p>
              Built-in analysis and mutating actions remain available below. Pipeline stage hot-swapping, custom browser JS authoring, and pack editing are shown in Advanced Mode.
            </p>
          </div>
          {onSwitchToAdvanced && (
            <button
              type="button"
              onClick={onSwitchToAdvanced}
              title={tip('Switch workspace to Advanced Mode to configure pipeline extensions, .clplugin.json packs, and JS sandbox plugins')}
              className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded whitespace-nowrap shrink-0"
            >
              Switch to Advanced Mode
            </button>
          )}
        </div>
      )}

      {/* Pipeline Stage Swapping */}
      {isAdvancedMode && (
        <div className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded p-4 space-y-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Pipeline Stage Swapper
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Swap active syntax, morphology, orthography, and plugin phonology modules used by LangEngine.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">ISyntaxGenerator</span>
              <select
                value={pipeline.syntaxGeneratorId}
                onChange={(e) =>
                  onUpdate(
                    (prev) => ({
                      ...prev,
                      Pipeline: { ...(prev.Pipeline ?? DEFAULT_PIPELINE_SELECTION), syntaxGeneratorId: e.target.value },
                    }),
                    'Swapped syntax generator'
                  )
                }
                className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
              >
                {BUILTIN_SYNTAX_MODULES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">IMorphologyRealizer</span>
              <select
                value={pipeline.morphologyRealizerId}
                onChange={(e) =>
                  onUpdate(
                    (prev) => ({
                      ...prev,
                      Pipeline: {
                        ...(prev.Pipeline ?? DEFAULT_PIPELINE_SELECTION),
                        morphologyRealizerId: e.target.value,
                      },
                    }),
                    'Swapped morphology realizer'
                  )
                }
                className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
              >
                {BUILTIN_MORPHOLOGY_MODULES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">IOrthographyRenderer</span>
              <select
                value={pipeline.orthographyRendererId}
                onChange={(e) =>
                  onUpdate(
                    (prev) => ({
                      ...prev,
                      Pipeline: {
                        ...(prev.Pipeline ?? DEFAULT_PIPELINE_SELECTION),
                        orthographyRendererId: e.target.value,
                      },
                    }),
                    'Swapped orthography renderer'
                  )
                }
                className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
              >
                {orthModulesList.map((m) => (
                  <option key={m.id} value={m.id} title={m.description}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pt-1 space-y-1">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Plugin &amp; Pack IPhonoRule Extensions
            </div>
            <div className="flex flex-wrap gap-4 text-xs">
              {phonoRulesList.map((rule) => (
                <label key={rule.id} className="flex items-center gap-1.5" title={rule.description}>
                  <input
                    type="checkbox"
                    checked={pipeline.enabledPhonoPluginRules.includes(rule.id)}
                    onChange={() => togglePluginPhonoRule(rule.id)}
                  />
                  <span>{rule.name}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Pending Project Changes (Diff Preview & Undo Approval) */}
      {pendingChanges && (
        <div className="border border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/35 rounded p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Pending Project Changes: {pendingChanges.pluginName} — {pendingChanges.actionLabel}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                <span>{pendingChanges.changeSummary}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Diagnostics after apply:{' '}
                  {pendingChanges.diff.validationIssues.filter((i) => i.severity === 'error').length} error(s),{' '}
                  {pendingChanges.diff.validationIssues.filter((i) => i.severity === 'warning').length} warning(s)
                </span>
              </div>
              {pendingChanges.capabilityWarning && (
                <div className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                  {pendingChanges.capabilityWarning}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={applyPendingChanges}
                className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded whitespace-nowrap shrink-0"
              >
                Apply Changes (with Undo)
              </button>
              <button
                type="button"
                onClick={discardPendingChanges}
                className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded whitespace-nowrap shrink-0"
              >
                Discard
              </button>
            </div>
          </div>

          <div className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded overflow-hidden max-h-56 overflow-y-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 sticky top-0">
                <tr>
                  <th className="px-3 py-1.5 font-semibold w-24">Change</th>
                  <th className="px-3 py-1.5 font-semibold w-36">Subsystem</th>
                  <th className="px-3 py-1.5 font-semibold w-56">Item</th>
                  <th className="px-3 py-1.5 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingChanges.diff.entries.map((entry, idx) => (
                  <tr key={`${entry.category}-${entry.target}-${idx}`}>
                    <td
                      className={`px-3 py-1.5 font-medium ${
                        entry.changeType === 'Added'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : entry.changeType === 'Removed'
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {entry.changeType}
                    </td>
                    <td className="px-3 py-1.5 text-slate-700 dark:text-slate-300">{entry.category}</td>
                    <td className="px-3 py-1.5 font-mono text-slate-900 dark:text-slate-100">{entry.target}</td>
                    <td className="px-3 py-1.5 font-mono text-slate-600 dark:text-slate-400">{entry.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Action Plugins & Cross-Platform Authoring Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mr-1">
            Action Plugins &amp; Declarative Packs
          </h3>
          <button
            type="button"
            onClick={refreshPlugins}
            title={tip('Reload available plugins and saved packs')}
            className="px-3 py-1.5 text-xs font-medium bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded whitespace-nowrap shrink-0"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => packFileInputRef.current?.click()}
            title={tip('Import a cross-platform .clplugin.json pack compatible with both Web and Windows Desktop')}
            className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded whitespace-nowrap shrink-0"
          >
            Import .clplugin.json Pack
          </button>
          <div className="inline-flex items-center gap-1 shrink-0">
            <select
              value={selectedSamplePackId}
              onChange={(e) => setSelectedSamplePackId(e.target.value)}
              aria-label="Choose bundled sample pack"
              title={tip('Choose a curated sample .clplugin.json pack to install')}
              className="px-2 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
            >
              {samplePacks.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => installStarterPack(selectedSamplePackId)}
              title={tip('Install the selected sample .clplugin.json pack')}
              className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded whitespace-nowrap shrink-0"
            >
              Install Sample
            </button>
          </div>
          <button
            type="button"
            onClick={() => setIsPackBuilderOpen(true)}
            title={tip('Package selected phonemes, rules, affixes, lexemes, script glyphs, and validators into a portable .clplugin.json pack')}
            className="px-3 py-1.5 text-xs font-medium bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 border border-indigo-300 dark:border-indigo-700 rounded whitespace-nowrap shrink-0"
          >
            Pack Builder Wizard...
          </button>
          {isAdvancedMode && (
            <>
              <button
                type="button"
                onClick={openNewPackEditor}
                className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded whitespace-nowrap shrink-0"
              >
                Author .clplugin.json
              </button>
              <button
                type="button"
                onClick={openNewJsEditor}
                className="px-3 py-1.5 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded whitespace-nowrap shrink-0"
              >
                New Browser JS Plugin
              </button>
            </>
          )}
        </div>
      </div>

      {/* Plugin Authoring Studio Drawer */}
      {isAdvancedMode && studioMode !== 'closed' && (
        <div className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {studioMode === 'pack'
                  ? editingPackId
                    ? `Edit Declarative Pack (${editingPackId})`
                    : 'Author Cross-Platform .clplugin.json Pack'
                  : editingJsId
                  ? `Edit Worker JS Plugin (${editingJsId})`
                  : 'Author Browser JS Plugin (Web Worker Sandbox)'}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {studioMode === 'pack'
                  ? 'Exported .clplugin.json packs load identically in both Web and Windows WPF Desktop.'
                  : 'Scripts run off the main thread in an isolated Web Worker without DOM, storage, or network access.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStudioMode('closed')}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Close Studio
            </button>
          </div>

          {studioError && (
            <div className="text-xs text-rose-700 dark:text-rose-300 font-medium">{studioError}</div>
          )}

          {studioMode === 'pack' ? (
            <div className="space-y-3">
              <textarea
                value={packEditorText}
                onChange={(e) => setPackEditorText(e.target.value)}
                rows={12}
                spellCheck={false}
                className="w-full p-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={savePackFromEditor}
                  className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded whitespace-nowrap shrink-0"
                >
                  Save &amp; Load Pack
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const p = parseClPluginPack(packEditorText);
                      downloadTextFile(`${p.id}.clplugin.json`, serializeClPluginPack(p), 'application/json');
                    } catch (err) {
                      setStudioError(err instanceof Error ? err.message : String(err));
                    }
                  }}
                  className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded whitespace-nowrap shrink-0"
                >
                  Export .clplugin.json
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Plugin ID</span>
                  <input
                    type="text"
                    value={jsDraft.id}
                    onChange={(e) => setJsDraft((d) => ({ ...d, id: e.target.value }))}
                    className="w-full px-2 py-1.5 font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Name</span>
                  <input
                    type="text"
                    value={jsDraft.name}
                    onChange={(e) => setJsDraft((d) => ({ ...d, name: e.target.value }))}
                    className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Version</span>
                  <input
                    type="text"
                    value={jsDraft.version}
                    onChange={(e) => setJsDraft((d) => ({ ...d, version: e.target.value }))}
                    className="w-full px-2 py-1.5 font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Author</span>
                  <input
                    type="text"
                    value={jsDraft.author}
                    onChange={(e) => setJsDraft((d) => ({ ...d, author: e.target.value }))}
                    className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
                  />
                </label>
              </div>
              <textarea
                value={jsDraft.script}
                onChange={(e) => setJsDraft((d) => ({ ...d, script: e.target.value }))}
                rows={12}
                spellCheck={false}
                className="w-full p-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={saveJsPluginFromEditor}
                  className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded whitespace-nowrap shrink-0"
                >
                  Save &amp; Mount JS Plugin
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile(`${jsDraft.id}.js`, jsDraft.script, 'text/javascript;charset=utf-8')}
                  className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded whitespace-nowrap shrink-0"
                >
                  Download .js Script
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Loaded Plugins Table */}
      <div className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded overflow-hidden">
        <table className="w-full text-sm text-left border-collapse">
          <thead className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
            <tr>
              <th className="px-3 py-1.5 font-semibold w-64">Name</th>
              <th className="px-3 py-1.5 font-semibold w-24">Version</th>
              <th className="px-3 py-1.5 font-semibold">Runtime / Source</th>
              <th className="px-3 py-1.5 font-semibold w-44">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {plugins.map((p) => {
              const packMatch = packs.find((pk) => pk.id === p.id);
              const jsMatch = jsPlugins.find((jp) => jp.id === p.id);
              return (
                <tr
                  key={p.id}
                  onClick={() => setSelectedPluginId(p.id)}
                  className={`cursor-pointer ${
                    selectedPlugin?.id === p.id
                      ? 'bg-slate-100 dark:bg-slate-800 font-medium'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <td className="px-3 py-2">{p.name}</td>
                  <td className="px-3 py-2 font-mono text-xs tabular-nums">{p.version}</td>
                  <td className="px-3 py-2 text-xs text-slate-700 dark:text-slate-300">{p.status}</td>
                  <td className="px-3 py-2 text-xs">
                    {packMatch ? (
                      <div className="flex items-center gap-2">
                        {isAdvancedMode && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openPackEditorFor(packMatch);
                            }}
                            className="text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
                          >
                            Edit
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadTextFile(`${packMatch.id}.clplugin.json`, serializeClPluginPack(packMatch), 'application/json');
                          }}
                          className="text-slate-700 dark:text-slate-300 hover:underline whitespace-nowrap"
                        >
                          Export
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removePack(packMatch.id);
                          }}
                          className="text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap"
                        >
                          Remove
                        </button>
                      </div>
                    ) : jsMatch ? (
                      <div className="flex items-center gap-2">
                        {isAdvancedMode && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openJsEditorFor(jsMatch);
                            }}
                            className="text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
                          >
                            Edit
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeJsPlugin(jsMatch.id);
                          }}
                          className="text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">Built-in</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Actions Table */}
      <div className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded overflow-hidden">
        <table className="w-full text-sm text-left border-collapse">
          <thead className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
            <tr>
              <th className="px-3 py-1.5 font-semibold">Plugin</th>
              <th className="px-3 py-1.5 font-semibold">Category</th>
              <th className="px-3 py-1.5 font-semibold">Action</th>
              <th className="px-3 py-1.5 font-semibold">Last Result</th>
              <th className="px-3 py-1.5 font-semibold w-28">Run</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {actions.map((act) => {
              const key = `${act.pluginId}:${act.actionId}`;
              const isRunning = runningActionKey === key;
              return (
                <tr
                  key={key}
                  onClick={() => {
                    setSelectedPluginId(act.pluginId);
                    setSelectedActionId(act.actionId);
                  }}
                  className={`cursor-pointer ${
                    selectedActionKey === key
                      ? 'bg-slate-100 dark:bg-slate-800'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <td className="px-3 py-2">{act.pluginName}</td>
                  <td className="px-3 py-2 text-xs text-slate-600 dark:text-slate-400">{act.category}</td>
                  <td className="px-3 py-2 font-medium">{act.label}</td>
                  <td className="px-3 py-2 text-xs text-slate-600 dark:text-slate-400">
                    {lastResults[key] ?? ''}
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      disabled={runningActionKey !== null}
                      onClick={(e) => {
                        e.stopPropagation();
                        void runAction(act.pluginId, act.actionId);
                      }}
                      className="px-3 py-1 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 rounded hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {isRunning ? 'Running...' : 'Run'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Details + Action Arguments */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded p-3 space-y-1 text-xs text-slate-700 dark:text-slate-300">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">Plugin Details</div>
          {selectedPlugin && (
            <>
              <div><span className="font-medium">Name:</span> {selectedPlugin.name}</div>
              <div><span className="font-medium">Version:</span> <span className="font-mono">{selectedPlugin.version}</span></div>
              <div><span className="font-medium">Isolation:</span> {selectedPlugin.isolationMode}</div>
              <div><span className="font-medium">Author:</span> {selectedPlugin.author || 'Community'}</div>
              <div><span className="font-medium">Description:</span> {selectedPlugin.description}</div>
              <div><span className="font-medium">Capabilities:</span> {selectedPlugin.capabilities.join(' · ') || 'None declared'}</div>
              {selectedPlugin.website && (
                <div><span className="font-medium">Website:</span> {selectedPlugin.website}</div>
              )}
            </>
          )}
        </div>

        <div className="lg:col-span-3 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded p-3">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
            Action Arguments {selectedAction ? `— ${selectedAction.label}` : ''}
          </div>
          {selectedAction && selectedAction.arguments.length === 0 ? (
            <div className="text-xs text-slate-500 dark:text-slate-400 py-3">
              {selectedAction.description || 'This action requires no runtime parameters. Click Run to execute.'}
            </div>
          ) : selectedAction ? (
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                <tr>
                  <th className="px-2 py-1 font-semibold">Name</th>
                  <th className="px-2 py-1 font-semibold">Type</th>
                  <th className="px-2 py-1 font-semibold">Value</th>
                  <th className="px-2 py-1 font-semibold">Required</th>
                  <th className="px-2 py-1 font-semibold">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {selectedAction.arguments.map((arg) => {
                  const val = argValues[selectedActionKey]?.[arg.name] ?? arg.defaultValue;
                  return (
                    <tr key={arg.name}>
                      <td className="px-2 py-1.5 font-medium">{arg.label}</td>
                      <td className="px-2 py-1.5 font-mono">{arg.type}</td>
                      <td className="px-2 py-1.5">
                        {arg.options ? (
                          <select
                            value={String(val)}
                            onChange={(e) =>
                              updateArg(selectedAction.pluginId, selectedAction.actionId, arg.name, e.target.value)
                            }
                            className="w-full px-1.5 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
                          >
                            {arg.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : arg.type === 'bool' ? (
                          <input
                            type="checkbox"
                            checked={Boolean(val === true || val === 'true')}
                            onChange={(e) =>
                              updateArg(selectedAction.pluginId, selectedAction.actionId, arg.name, e.target.checked)
                            }
                          />
                        ) : (
                          <input
                            type="text"
                            value={String(val)}
                            onChange={(e) =>
                              updateArg(selectedAction.pluginId, selectedAction.actionId, arg.name, e.target.value)
                            }
                            className="w-full px-1.5 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded font-mono"
                          />
                        )}
                      </td>
                      <td className="px-2 py-1.5">{arg.required ? 'True' : 'False'}</td>
                      <td className="px-2 py-1.5 text-slate-600 dark:text-slate-400">{arg.description}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : null}
        </div>
      </div>

      {outputFiles.length > 0 && (
        <div className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded p-3 space-y-2">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Generated Plugin Outputs</div>
          <div className="space-y-2">
            {outputFiles.map((file, idx) => (
              <div
                key={`${file.fileName}-${idx}`}
                className="border border-slate-200 dark:border-slate-700 rounded p-2.5 bg-slate-50 dark:bg-slate-800/60"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {file.fileName}{' '}
                    <span className="font-sans font-normal text-slate-500 dark:text-slate-400">
                      ({file.pluginName} at {file.createdAt})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadTextFile(file.fileName, file.content)}
                    className="px-2.5 py-1 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 rounded hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
                  >
                    Download
                  </button>
                </div>
                <pre className="text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded p-2 max-h-32 overflow-auto whitespace-pre-wrap">
                  {file.content}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
        {plugins.length} plugin(s) loaded · {actions.length} action(s) available · {phonoRulesList.length} phonology hook(s) · {orthModulesList.length} orthography renderer(s) · {validationRulesList.length} validation rule(s)
      </div>

      <textarea
        readOnly
        value={logs.join('\n')}
        rows={5}
        className="w-full p-2.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded"
      />

      {isAdvancedMode && (
        <div className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Third-Party .NET Plugin SDK Starter (dotnet new conlanger-plugin)
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Scaffold an external .NET 10 Conlanger.SDK plugin with IPlugin, mutating PluginResult(ModifiedProjectJson), and IPipelineExtensionProvider stages (including GetValidators).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const snippet = [
                  'using Conlanger.SDK;',
                  '',
                  'namespace MyConlangPlugin;',
                  '',
                  'public sealed class Plugin : IPlugin, IPipelineExtensionProvider',
                  '{',
                  '    private ILabContext? _ctx;',
                  '    public string Id => "org.example.myplugin";',
                  '    public string Name => "My Conlang Plugin";',
                  '    public Version Version => new(2, 0, 0);',
                  '    public IReadOnlyList<IPluginAction> Actions => Array.Empty<IPluginAction>();',
                  '    public void Initialize(ILabContext context) => _ctx = context;',
                  '    public IReadOnlyList<ISyntaxGenerator> GetSyntaxGenerators() => Array.Empty<ISyntaxGenerator>();',
                  '    public IReadOnlyList<IMorphologyRealizer> GetMorphologyRealizers() => Array.Empty<IMorphologyRealizer>();',
                  '    public IReadOnlyList<IOrthographyRenderer> GetOrthographyRenderers() => Array.Empty<IOrthographyRenderer>();',
                  '    public IReadOnlyList<IPhonoRule> GetPhonoRules() => Array.Empty<IPhonoRule>();',
                  '    public IReadOnlyList<IProjectValidator> GetValidators() => Array.Empty<IProjectValidator>();',
                  '}',
                ].join('\n');
                downloadTextFile('Plugin.cs', snippet, 'text/plain;charset=utf-8');
              }}
              className="px-3 py-1.5 text-xs font-medium bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-300 dark:border-indigo-700 text-indigo-800 dark:text-indigo-200 rounded whitespace-nowrap shrink-0"
            >
              Download Starter Plugin.cs
            </button>
          </div>
          <pre className="p-2.5 text-xs font-mono bg-slate-900 text-emerald-300 rounded overflow-x-auto">
{`dotnet new install ./dotnet/templates/conlanger-plugin
dotnet new conlanger-plugin -n MyLinguisticsPlugin --Author "Your Name" -o ./dotnet/plugins/MyLinguisticsPlugin`}
          </pre>
        </div>
      )}

      {isPackBuilderOpen && (
        <PackBuilderModal
          project={state}
          onClose={() => setIsPackBuilderOpen(false)}
          onInstallPack={(pack) => {
            upsertPack(pack);
            appendLog(
              `[Pack Built & Installed] ${pack.name} (${pack.phonoRules.length} phonology hook(s), ${pack.orthographyRenderers.length} orthography renderer(s), ${pack.validationRules.length} validator(s)).`
            );
          }}
          onOpenInStudio={(pack) => {
            if (onSwitchToAdvanced && !isAdvancedMode) onSwitchToAdvanced();
            setStudioError('');
            setEditingPackId(pack.id);
            setPackEditorText(serializeClPluginPack(pack));
            setStudioMode('pack');
          }}
        />
      )}
    </div>
  );
};
