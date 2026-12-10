export type WorkspaceMode = 'Basic' | 'Advanced';
export type VoiceProfile = 'Neutral' | 'Baritone' | 'Tenor' | 'Alto';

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
  voiceProfile: VoiceProfile;
  speechRate: number;
  defaultIntonationStyle: 'Auto' | 'Declarative' | 'Question' | 'Imperative';
  runLiveValidation: boolean;
  preferEmbeddedFontsInSketch: boolean;
  strictCustomFontOnly: boolean;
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
  voiceProfile: 'Neutral',
  speechRate: 1.0,
  defaultIntonationStyle: 'Auto',
  runLiveValidation: true,
  preferEmbeddedFontsInSketch: true,
  strictCustomFontOnly: false,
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
    const rawRate = typeof parsed.speechRate === 'number' && Number.isFinite(parsed.speechRate)
      ? Math.max(0.75, Math.min(1.35, parsed.speechRate))
      : 1.0;
    const voiceProfile: VoiceProfile =
      parsed.voiceProfile === 'Baritone' ||
      parsed.voiceProfile === 'Tenor' ||
      parsed.voiceProfile === 'Alto'
        ? parsed.voiceProfile
        : 'Neutral';
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      workspaceMode: parsed.workspaceMode === 'Basic' ? 'Basic' : 'Advanced',
      voiceProfile,
      speechRate: rawRate,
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
