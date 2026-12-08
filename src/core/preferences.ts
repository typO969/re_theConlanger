export type WorkspaceMode = 'Basic' | 'Advanced';

export interface AppPreferences {
  workspaceMode: WorkspaceMode;
  showQuickToolbar: boolean;
  showToolbarLabels: boolean;
  showBottomStepper: boolean;
  showDiagnosticsBar: boolean;
  persistWindowAndSplitLayouts: boolean;
  showDetailedTooltips: boolean;
  enableAutosave: boolean;
  autoBackupOnSaveAndReset: boolean;
  confirmDestructiveResets: boolean;
  enableAudioDeEsser: boolean;
  defaultIntonationStyle: 'Auto' | 'Declarative' | 'Question' | 'Imperative';
  runLiveValidation: boolean;
  preferEmbeddedFontsInSketch: boolean;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  workspaceMode: 'Advanced',
  showQuickToolbar: true,
  showToolbarLabels: false,
  showBottomStepper: false,
  showDiagnosticsBar: true,
  persistWindowAndSplitLayouts: true,
  showDetailedTooltips: true,
  enableAutosave: true,
  autoBackupOnSaveAndReset: true,
  confirmDestructiveResets: true,
  enableAudioDeEsser: true,
  defaultIntonationStyle: 'Auto',
  runLiveValidation: true,
  preferEmbeddedFontsInSketch: true,
};

const PREFERENCES_STORAGE_KEY = 'conlanger.preferences.v1';

export function loadPreferences(): AppPreferences {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_PREFERENCES };
    }
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      workspaceMode: parsed.workspaceMode === 'Basic' ? 'Basic' : 'Advanced',
      defaultIntonationStyle:
        parsed.defaultIntonationStyle === 'Declarative' ||
        parsed.defaultIntonationStyle === 'Question' ||
        parsed.defaultIntonationStyle === 'Imperative'
          ? parsed.defaultIntonationStyle
          : 'Auto',
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / sandbox restrictions
  }
}
