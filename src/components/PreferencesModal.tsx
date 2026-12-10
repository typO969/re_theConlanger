import React, { useEffect, useState } from 'react';
import { AppPreferences, DEFAULT_PREFERENCES, VoiceProfile } from '../core/preferences';

interface PreferencesModalProps {
  open: boolean;
  preferences: AppPreferences;
  theme: 'light' | 'dark';
  onThemeChange: (next: 'light' | 'dark') => void;
  onSave: (next: AppPreferences) => void;
  onClose: () => void;
}

type PrefTab = 'interface' | 'files' | 'audio' | 'validation';

export const PreferencesModal: React.FC<PreferencesModalProps> = ({
  open,
  preferences,
  theme,
  onThemeChange,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<AppPreferences>({ ...preferences });
  const [tab, setTab] = useState<PrefTab>('interface');

  useEffect(() => {
    if (open) {
      setDraft({ ...preferences });
    }
  }, [open, preferences]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const setField = <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preferences-dialog-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl overflow-hidden text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 id="preferences-dialog-title" className="text-base font-semibold">
              Studio Preferences
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure workspace complexity, navigation aids, safety prompts, audio synthesis, and export options.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close preferences"
          >
            Close
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-700 px-5 pt-2 gap-1 bg-slate-50 dark:bg-slate-950/50 text-xs font-medium">
          {(
            [
              ['interface', 'Workspace & Interface'],
              ['files', 'Files & Safety'],
              ['audio', 'Audio & Speech'],
              ['validation', 'Validation & Export'],
            ] as Array<[PrefTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-2 border-b-2 transition-colors whitespace-nowrap ${
                tab === id
                  ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-900'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4 max-h-[60vh] overflow-y-auto text-sm">
          {tab === 'interface' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Workspace Mode
                  </span>
                  <select
                    value={draft.workspaceMode}
                    onChange={(e) => setField('workspaceMode', e.target.value as AppPreferences['workspaceMode'])}
                    className="w-full px-2.5 py-1.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                  >
                    <option value="Basic">Basic (Guided &amp; Plain-English)</option>
                    <option value="Advanced">Advanced (Full Linguistic Suite)</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Color Theme
                  </span>
                  <select
                    value={theme}
                    onChange={(e) => onThemeChange(e.target.value as 'light' | 'dark')}
                    className="w-full px-2.5 py-1.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                  >
                    <option value="light">Light Daylight Studio</option>
                    <option value="dark">Dark Slate Studio</option>
                  </select>
                </label>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showQuickToolbar}
                    onChange={(e) => setField('showQuickToolbar', e.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    <span className="block font-medium">Show quick icon toolbar</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Displays project name and the Open, Save, Undo, and Settings shortcut icons below the menu bar.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showToolbarLabels}
                    onChange={(e) => setField('showToolbarLabels', e.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    <span className="block font-medium">Show text labels beside toolbar icons</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Helpful while learning icon shortcuts; disable for the slimmest header strip.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showBottomStepper}
                    onChange={(e) => setField('showBottomStepper', e.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    <span className="block font-medium">Show bottom Previous / Next Stepper bar</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Provides sequential step-by-step navigation across all 9 design stages.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showDiagnosticsBar}
                    onChange={(e) => setField('showDiagnosticsBar', e.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    <span className="block font-medium">Show bottom diagnostics status drawer</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Shows real-time linguistic rule warnings and schema checks along the bottom edge.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showDetailedTooltips}
                    onChange={(e) => setField('showDetailedTooltips', e.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    <span className="block font-medium">Show explanatory tooltips across controls</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Explains linguistic fields, rules, and toolbar buttons when hovering with your pointer.
                    </span>
                  </span>
                </label>
              </div>
            </div>
          )}

          {tab === 'files' && (
            <div className="space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enableAutosave}
                  onChange={(e) => setField('enableAutosave', e.target.checked)}
                  className="mt-1"
                />
                <span>
                  <span className="block font-medium">Enable automatic session autosave</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Continuously preserves unsaved changes in browser storage so refreshing restores your language.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.autoBackupOnSaveAndReset}
                  onChange={(e) => setField('autoBackupOnSaveAndReset', e.target.checked)}
                  className="mt-1"
                />
                <span>
                  <span className="block font-medium">Create timestamped recovery snapshots before resets and saves</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Keeps rollback checkpoints accessible from File → Restore Backup Snapshot.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.confirmDestructiveResets}
                  onChange={(e) => setField('confirmDestructiveResets', e.target.checked)}
                  className="mt-1"
                />
                <span>
                  <span className="block font-medium">Confirm before resetting workspace or replacing the project</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Prevents accidental loss when choosing New Blank / Reset Project.
                  </span>
                </span>
              </label>
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-4">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enableAudioDeEsser}
                  onChange={(e) => setField('enableAudioDeEsser', e.target.checked)}
                  className="mt-1"
                />
                <span>
                  <span className="block font-medium">Enable warm sibilant de-esser filter</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Softens harsh high-frequency friction on synthesized sounds like s, sh, and f during playback and .wav export.
                  </span>
                </span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Voice Timbre &amp; Pitch Profile
                  </span>
                  <select
                    value={draft.voiceProfile}
                    onChange={(e) => setField('voiceProfile', e.target.value as VoiceProfile)}
                    className="w-full px-2.5 py-1.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                  >
                    <option value="Neutral">Neutral Studio (~124 Hz)</option>
                    <option value="Baritone">Baritone (~96 Hz, deeper tract)</option>
                    <option value="Tenor">Tenor (~132 Hz)</option>
                    <option value="Alto">Alto (~184 Hz, brighter tract)</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Speech Articulation Rate ({draft.speechRate.toFixed(2)}x)
                  </span>
                  <div className="flex items-center gap-2 pt-1.5">
                    <span className="text-[11px] font-mono text-slate-500">0.75x</span>
                    <input
                      type="range"
                      min={0.75}
                      max={1.35}
                      step={0.05}
                      value={draft.speechRate}
                      onChange={(e) => setField('speechRate', Number(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-[11px] font-mono text-slate-500">1.35x</span>
                  </div>
                </label>
              </div>

              <label className="block space-y-1 max-w-sm">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Default Sentence Intonation Style
                </span>
                <select
                  value={draft.defaultIntonationStyle}
                  onChange={(e) =>
                    setField('defaultIntonationStyle', e.target.value as AppPreferences['defaultIntonationStyle'])
                  }
                  className="w-full px-2.5 py-1.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                >
                  <option value="Auto">Auto (Detect punctuation)</option>
                  <option value="Declarative">Declarative (Gentle fall)</option>
                  <option value="Question">Question (Rising pitch)</option>
                  <option value="Imperative">Imperative (Command emphasis)</option>
                </select>
              </label>
            </div>
          )}

          {tab === 'validation' && (
            <div className="space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.runLiveValidation}
                  onChange={(e) => setField('runLiveValidation', e.target.checked)}
                  className="mt-1"
                />
                <span>
                  <span className="block font-medium">Run live linguistic diagnostics automatically</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Flags unmapped phones, unused phonemes, and phonotactic mismatches as you edit.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.preferEmbeddedFontsInSketch}
                  onChange={(e) => setField('preferEmbeddedFontsInSketch', e.target.checked)}
                  className="mt-1"
                />
                <span>
                  <span className="block font-medium">Embed compiled TrueType script font in printable HTML sketches</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Includes an inline @font-face binary specimen compiled directly from your drawn glyphs when exporting Grammar Sketches.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.strictCustomFontOnly}
                  onChange={(e) => setField('strictCustomFontOnly', e.target.checked)}
                  className="mt-1"
                />
                <span>
                  <span className="block font-medium">Strict custom glyphs only when compiling TrueType (.ttf) fonts</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Omits synthesized A–Z fallback letters and unauthored ligature halves so only your drawn conscript glyphs appear in exported fonts.
                  </span>
                </span>
              </label>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={() => setDraft({ ...DEFAULT_PREFERENCES })}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Restore Defaults
          </button>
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
                onSave(draft);
                onClose();
              }}
              className="px-4 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded"
            >
              Apply &amp; Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
