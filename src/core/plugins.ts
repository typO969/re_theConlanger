import {
  AffixState,
  DiachronicRule,
  DiagnosticIssue,
  GlyphDefinition,
  LanguageProjectState,
  LexemeState,
  OrthRuleState,
  Phoneme,
  PhonologyRuleState,
} from './types';
import {
  applyRuleSpec,
  createPhoneme,
  normalizeLoadedProjectState,
  PluginPhonoRule,
  setCustomPluginPhonoRules,
  validateProject,
  WordGenerator,
} from './languageEngine';
import { runWebJsPluginInSandbox, WebJsPluginSpec } from './pluginSandbox';

export interface PluginArgumentDefinition {
  name: string;
  label: string;
  type: 'int' | 'string' | 'bool';
  defaultValue: string;
  required: boolean;
  description: string;
  options?: string[];
}

export interface PluginOutputFile {
  fileName: string;
  content: string;
  createdAt: string;
  pluginName: string;
}

export interface PluginActionResult {
  success: boolean;
  message: string;
  outputFile?: PluginOutputFile;
  modifiedProject?: LanguageProjectState;
  changeSummary?: string;
}

export interface PluginActionDescriptor {
  pluginId: string;
  pluginName: string;
  actionId: string;
  label: string;
  category: string;
  description?: string;
  arguments: PluginArgumentDefinition[];
  run: (
    project: LanguageProjectState,
    args: Record<string, string | number | boolean>
  ) => PluginActionResult | Promise<PluginActionResult>;
}

export interface PluginDescriptor {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  website: string;
  isolationMode: 'OutOfProcess' | 'InProcess' | 'DeclarativePack';
  capabilities: string[];
  status: string;
  sourceKind?: 'built-in' | 'pack' | 'js';
}

export type ProjectDiffChangeType = 'Added' | 'Modified' | 'Removed';

export interface ProjectDiffEntry {
  category: string;
  changeType: ProjectDiffChangeType;
  target: string;
  detail: string;
}

export interface ProjectDiffResult {
  hasChanges: boolean;
  addedCount: number;
  modifiedCount: number;
  removedCount: number;
  summaryLine: string;
  entries: ProjectDiffEntry[];
  normalizedProject: LanguageProjectState;
  validationIssues: DiagnosticIssue[];
}

export interface ClPluginPhonoRuleSpec {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  steps: PhonologyRuleState[];
}

export interface ClPluginActionSpec {
  actionId: string;
  title: string;
  category: string;
  description: string;
  phonemes?: Phoneme[];
  phonologyRules?: PhonologyRuleState[];
  diachronicRules?: DiachronicRule[];
  orthographyRules?: OrthRuleState[];
  affixes?: AffixState[];
  lexemes?: LexemeState[];
  writingSystemGlyphs?: Record<string, GlyphDefinition>;
  enablePackPhonoRules?: boolean;
  outputFileName?: string;
  outputContent?: string;
}

export interface ClPluginPack {
  schemaVersion: number;
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  website?: string;
  capabilities: string[];
  phonoRules: ClPluginPhonoRuleSpec[];
  actions: ClPluginActionSpec[];
}

const PACKS_STORAGE_KEY = 'conlanger.plugins.packs.v1';
const JS_PLUGINS_STORAGE_KEY = 'conlanger.plugins.customjs.v1';

function strField(obj: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string') return v;
  }
  return '';
}

function boolField(obj: Record<string, unknown>, fallback: boolean, ...keys: string[]): boolean {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'boolean') return v;
  }
  return fallback;
}

function arrField(obj: Record<string, unknown>, ...keys: string[]): unknown[] {
  for (const k of keys) {
    const v = obj[k];
    if (Array.isArray(v)) return v;
  }
  return [];
}

function normalizePhonoRuleSpec(raw: unknown): PhonologyRuleState {
  const o = (raw ?? {}) as Record<string, unknown>;
  return {
    Name: strField(o, 'Name', 'name'),
    Target: strField(o, 'Target', 'target'),
    Replacement: strField(o, 'Replacement', 'replacement'),
    PrevPhone: typeof o.PrevPhone === 'string' ? o.PrevPhone : typeof o.prevPhone === 'string' ? o.prevPhone : null,
    NextPhone: typeof o.NextPhone === 'string' ? o.NextPhone : typeof o.nextPhone === 'string' ? o.nextPhone : null,
    Condition: strField(o, 'Condition', 'condition') || undefined,
    Enabled: boolField(o, true, 'Enabled', 'enabled'),
  };
}

function normalizeDiachronicSpec(raw: unknown): DiachronicRule {
  const o = (raw ?? {}) as Record<string, unknown>;
  return {
    Name: strField(o, 'Name', 'name'),
    Era: strField(o, 'Era', 'era'),
    Target: strField(o, 'Target', 'target'),
    Replacement: strField(o, 'Replacement', 'replacement'),
    PrevPhone: typeof o.PrevPhone === 'string' ? o.PrevPhone : typeof o.prevPhone === 'string' ? o.prevPhone : null,
    NextPhone: typeof o.NextPhone === 'string' ? o.NextPhone : typeof o.nextPhone === 'string' ? o.nextPhone : null,
    Condition: strField(o, 'Condition', 'condition') || undefined,
    Enabled: boolField(o, true, 'Enabled', 'enabled'),
  };
}

export function normalizeClPluginPack(raw: unknown): ClPluginPack {
  const o = (raw ?? {}) as Record<string, unknown>;
  const id = strField(o, 'id', 'Id') || `pack.${Date.now()}`;
  const name = strField(o, 'name', 'Name') || id;
  const version = strField(o, 'version', 'Version') || '1.0.0';
  const author = strField(o, 'author', 'Author');
  const description = strField(o, 'description', 'Description');
  const website = strField(o, 'website', 'Website');
  const capabilities = arrField(o, 'capabilities', 'Capabilities').map((x) => String(x));

  const phonoRules: ClPluginPhonoRuleSpec[] = arrField(o, 'phonoRules', 'PhonoRules').map((r) => {
    const ro = (r ?? {}) as Record<string, unknown>;
    const rid = strField(ro, 'id', 'Id') || `pack-rule-${Math.random().toString(36).slice(2, 7)}`;
    return {
      id: rid,
      name: strField(ro, 'name', 'Name') || rid,
      description: strField(ro, 'description', 'Description'),
      enabled: boolField(ro, true, 'enabled', 'Enabled'),
      steps: arrField(ro, 'steps', 'Steps').map(normalizePhonoRuleSpec),
    };
  });

  const actions: ClPluginActionSpec[] = arrField(o, 'actions', 'Actions').map((a, idx) => {
    const ao = (a ?? {}) as Record<string, unknown>;
    const rawGlyphs = (ao.writingSystemGlyphs ?? ao.WritingSystemGlyphs) as Record<string, GlyphDefinition> | undefined;
    return {
      actionId: strField(ao, 'actionId', 'ActionId') || `pack-action-${idx + 1}`,
      title: strField(ao, 'title', 'Title') || `Run Pack Action ${idx + 1}`,
      category: strField(ao, 'category', 'Category') || 'Mutate',
      description: strField(ao, 'description', 'Description'),
      phonemes: arrField(ao, 'phonemes', 'Phonemes').map((p) => {
        const po = (p ?? {}) as Record<string, unknown>;
        return createPhoneme(
          strField(po, 'symbol', 'Symbol'),
          (strField(po, 'type', 'Type').toUpperCase() === 'V' ? 'V' : 'C') as 'C' | 'V'
        );
      }),
      phonologyRules: arrField(ao, 'phonologyRules', 'PhonologyRules').map(normalizePhonoRuleSpec),
      diachronicRules: arrField(ao, 'diachronicRules', 'DiachronicRules').map(normalizeDiachronicSpec),
      orthographyRules: arrField(ao, 'orthographyRules', 'OrthographyRules').map((r) => {
        const ro = (r ?? {}) as Record<string, unknown>;
        return {
          Phone: strField(ro, 'Phone', 'phone'),
          Grapheme: strField(ro, 'Grapheme', 'grapheme'),
          PrevContext: typeof ro.PrevContext === 'string' ? ro.PrevContext : typeof ro.prevContext === 'string' ? ro.prevContext : null,
          NextContext: typeof ro.NextContext === 'string' ? ro.NextContext : typeof ro.nextContext === 'string' ? ro.nextContext : null,
          Enabled: boolField(ro, true, 'Enabled', 'enabled'),
        };
      }),
      affixes: arrField(ao, 'affixes', 'Affixes').map((x) => {
        const xo = (x ?? {}) as Record<string, unknown>;
        return {
          Name: strField(xo, 'Name', 'name'),
          Pos: strField(xo, 'Pos', 'pos') || 'N',
          FeatureName: strField(xo, 'FeatureName', 'featureName') || 'Number',
          FeatureValue: strField(xo, 'FeatureValue', 'featureValue') || 'Pl',
          Affix: strField(xo, 'Affix', 'affix'),
          IsPrefix: boolField(xo, false, 'IsPrefix', 'isPrefix'),
          Condition: strField(xo, 'Condition', 'condition') || undefined,
          Enabled: boolField(xo, true, 'Enabled', 'enabled'),
        };
      }),
      lexemes: arrField(ao, 'lexemes', 'Lexemes').map((l) => {
        const lo = (l ?? {}) as Record<string, unknown>;
        return {
          Lemma: strField(lo, 'Lemma', 'lemma'),
          Pos: strField(lo, 'Pos', 'pos') || 'N',
          UR: strField(lo, 'UR', 'ur'),
          Gloss: strField(lo, 'Gloss', 'gloss') || undefined,
          Etymology: strField(lo, 'Etymology', 'etymology') || undefined,
          LexClass: strField(lo, 'LexClass', 'lexClass') || undefined,
          Spelling: strField(lo, 'Spelling', 'spelling') || undefined,
          ProtoUR: strField(lo, 'ProtoUR', 'protoUr', 'ProtoUr') || undefined,
        };
      }),
      writingSystemGlyphs: rawGlyphs && typeof rawGlyphs === 'object' ? rawGlyphs : undefined,
      enablePackPhonoRules: boolField(ao, false, 'enablePackPhonoRules', 'EnablePackPhonoRules'),
      outputFileName: strField(ao, 'outputFileName', 'OutputFileName') || undefined,
      outputContent: strField(ao, 'outputContent', 'OutputContent') || undefined,
    };
  });

  return {
    schemaVersion: Number(o.schemaVersion ?? o.SchemaVersion ?? 1),
    id,
    name,
    version,
    author,
    description,
    website: website || undefined,
    capabilities,
    phonoRules,
    actions,
  };
}

export function parseClPluginPack(json: string): ClPluginPack {
  const parsed = JSON.parse(json) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid .clplugin.json file: expected a JSON object.');
  }
  return normalizeClPluginPack(parsed);
}

export function serializeClPluginPack(pack: ClPluginPack): string {
  return JSON.stringify(pack, null, 2);
}

export function createStarterClPluginPack(): ClPluginPack {
  return {
    schemaVersion: 1,
    id: 'community.nasal-lenition-pack',
    name: 'Community Sound & Lexicon Pack',
    version: '1.0.0',
    author: 'Conlang Builder Studio',
    description:
      'Cross-platform .clplugin.json pack adding nasal place assimilation to the pipeline plus a one-click phonology & cognate injector.',
    capabilities: ['PipelinePhonoRule', 'UnifiedProjectWrite', 'OutputFiles'],
    phonoRules: [
      {
        id: 'pack-nasal-place-assimilation',
        name: 'Nasal Place Assimilation (Pack)',
        description: 'Assimilates /n/ to [m] before bilabials and [ŋ] before velars.',
        enabled: true,
        steps: [
          {
            Name: 'Bilabial Assimilation',
            Target: 'n',
            Replacement: 'm',
            NextPhone: '[place=bilabial]',
            Enabled: true,
          },
          {
            Name: 'Velar Assimilation',
            Target: 'n',
            Replacement: 'ŋ',
            NextPhone: '[place=velar]',
            Enabled: true,
          },
        ],
      },
    ],
    actions: [
      {
        actionId: 'install-nasal-pack',
        title: 'Install Assimilation Rule & Cognates',
        category: 'Mutate',
        description:
          'Adds bilabial/velar nasal assimilation rules and 2 test compound stems (staged for Diff Preview & Undo).',
        enablePackPhonoRules: true,
        phonologyRules: [
          {
            Name: 'Pack: n → m / __bilabial',
            Target: 'n',
            Replacement: 'm',
            NextPhone: '[place=bilabial]',
            Enabled: true,
          },
        ],
        lexemes: [
          { Lemma: 'sunfire', Pos: 'N', UR: 's a n p a', Gloss: 'sunfire' },
          { Lemma: 'stonewall', Pos: 'N', UR: 's a n k a', Gloss: 'stonewall' },
        ],
        outputFileName: 'pack-install-notes.md',
        outputContent:
          '# Community Nasal Pack\n\nStaged nasal place assimilation and two test roots (`sunfire`, `stonewall`).',
      },
    ],
  };
}

export function executeClPluginPackAction(
  pack: ClPluginPack,
  action: ClPluginActionSpec,
  project: LanguageProjectState
): PluginActionResult {
  const next = JSON.parse(JSON.stringify(project)) as LanguageProjectState;
  const addedParts: string[] = [];

  let phAdded = 0;
  for (const ph of action.phonemes ?? []) {
    if (!ph.symbol) continue;
    const exists = next.Phonemes.some(
      (x) => x.symbol === ph.symbol && x.type.toLowerCase() === ph.type.toLowerCase()
    );
    if (!exists) {
      next.Phonemes.push(createPhoneme(ph.symbol, ph.type === 'V' ? 'V' : 'C'));
      phAdded++;
    }
  }
  if (phAdded > 0) addedParts.push(`+${phAdded} phoneme(s)`);

  let prAdded = 0;
  for (const pr of action.phonologyRules ?? []) {
    if (!pr.Name && !pr.Target) continue;
    const exists = next.PhonologyRules.some(
      (x) => x.Name.toLowerCase() === pr.Name.toLowerCase() && x.Target === pr.Target && x.Replacement === pr.Replacement
    );
    if (!exists) {
      next.PhonologyRules.push({ ...pr });
      prAdded++;
    }
  }
  if (prAdded > 0) addedParts.push(`+${prAdded} phonology rule(s)`);

  let drAdded = 0;
  const diachronic = next.DiachronicRules ?? [];
  for (const dr of action.diachronicRules ?? []) {
    if (!dr.Name && !dr.Target) continue;
    const exists = diachronic.some((x) => x.Name.toLowerCase() === dr.Name.toLowerCase() && x.Target === dr.Target);
    if (!exists) {
      diachronic.push({ ...dr });
      drAdded++;
    }
  }
  next.DiachronicRules = diachronic;
  if (drAdded > 0) addedParts.push(`+${drAdded} diachronic rule(s)`);

  let orAdded = 0;
  for (const or of action.orthographyRules ?? []) {
    if (!or.Phone) continue;
    const exists = next.OrthographyRules.some(
      (x) => x.Phone === or.Phone && (x.PrevContext ?? '') === (or.PrevContext ?? '') && (x.NextContext ?? '') === (or.NextContext ?? '')
    );
    if (!exists) {
      next.OrthographyRules.push({ ...or });
      orAdded++;
    }
  }
  if (orAdded > 0) addedParts.push(`+${orAdded} orthography rule(s)`);

  let afxAdded = 0;
  for (const afx of action.affixes ?? []) {
    if (!afx.Name) continue;
    const exists = next.Affixes.some(
      (x) => x.Name.toLowerCase() === afx.Name.toLowerCase() && x.Pos.toLowerCase() === afx.Pos.toLowerCase()
    );
    if (!exists) {
      next.Affixes.push({ ...afx });
      afxAdded++;
    }
  }
  if (afxAdded > 0) addedParts.push(`+${afxAdded} affix(es)`);

  let lexAdded = 0;
  for (const lex of action.lexemes ?? []) {
    if (!lex.Lemma) continue;
    const exists = next.Lexemes.some(
      (x) => x.Lemma.toLowerCase() === lex.Lemma.toLowerCase() && x.Pos.toLowerCase() === lex.Pos.toLowerCase()
    );
    if (!exists) {
      next.Lexemes.push({ ...lex });
      lexAdded++;
    }
  }
  if (lexAdded > 0) addedParts.push(`+${lexAdded} lexeme(s)`);

  let glyphAdded = 0;
  if (action.writingSystemGlyphs) {
    for (const [k, glyph] of Object.entries(action.writingSystemGlyphs)) {
      if (!k || !glyph) continue;
      next.WritingSystem.glyphs[k] = glyph;
      glyphAdded++;
    }
  }
  if (glyphAdded > 0) addedParts.push(`+${glyphAdded} glyph(s)`);

  if (action.enablePackPhonoRules) {
    let enabledCount = 0;
    for (const r of pack.phonoRules) {
      if (r.id && !next.Pipeline.enabledPhonoPluginRules.some((x) => x.toLowerCase() === r.id.toLowerCase())) {
        next.Pipeline.enabledPhonoPluginRules.push(r.id);
        enabledCount++;
      }
    }
    if (enabledCount > 0) addedParts.push(`enabled ${enabledCount} pipeline rule(s)`);
  }

  const normalizedNext = normalizeLoadedProjectState(next);
  const summary =
    addedParts.length > 0 ? addedParts.join(', ') : 'All pack entries were already present in this project.';

  const outFile =
    action.outputFileName || addedParts.length > 0
      ? {
          fileName: action.outputFileName || `${pack.id}-summary.md`,
          content: action.outputContent || `# ${pack.name} (${action.title})\n\nSummary: ${summary}`,
          createdAt: new Date().toLocaleTimeString(),
          pluginName: pack.name,
        }
      : undefined;

  return {
    success: true,
    message: `${pack.name}: ${summary}`,
    outputFile: outFile,
    modifiedProject: addedParts.length > 0 ? normalizedNext : undefined,
    changeSummary: addedParts.length > 0 ? summary : undefined,
  };
}

export function createPackPhonoRules(packs: readonly ClPluginPack[]): PluginPhonoRule[] {
  const rules: PluginPhonoRule[] = [];
  for (const pack of packs) {
    for (const spec of pack.phonoRules) {
      if (!spec.id || !spec.enabled) continue;
      rules.push({
        id: spec.id,
        name: spec.name || spec.id,
        description: spec.description || '',
        apply: (phones, inventory, stressed) => {
          let cur = [...phones];
          for (const step of spec.steps) {
            cur = applyRuleSpec(
              {
                name: step.Name,
                target: step.Target,
                replacement: step.Replacement,
                prevPhone: step.PrevPhone ?? null,
                nextPhone: step.NextPhone ?? null,
                condition: step.Condition ?? '',
                enabled: step.Enabled,
              },
              cur,
              inventory,
              stressed
            );
          }
          return cur;
        },
      });
    }
  }
  return rules;
}

export function loadSavedPluginPacks(): ClPluginPack[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(PACKS_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown;
    return Array.isArray(arr) ? arr.map(normalizeClPluginPack) : [];
  } catch {
    return [];
  }
}

export function savePluginPacks(packs: readonly ClPluginPack[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PACKS_STORAGE_KEY, JSON.stringify(packs));
  } catch {
    // ignore storage errors
  }
}

export function loadSavedJsPlugins(): WebJsPluginSpec[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(JS_PLUGINS_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown;
    return Array.isArray(arr) ? (arr as WebJsPluginSpec[]) : [];
  } catch {
    return [];
  }
}

export function saveJsPlugins(plugins: readonly WebJsPluginSpec[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(JS_PLUGINS_STORAGE_KEY, JSON.stringify(plugins));
  } catch {
    // ignore storage errors
  }
}

export function syncSavedPluginPacksToEngine(packs?: readonly ClPluginPack[]): ClPluginPack[] {
  const activePacks = packs ? [...packs] : loadSavedPluginPacks();
  setCustomPluginPhonoRules(createPackPhonoRules(activePacks));
  return activePacks;
}

export function computeProjectDiff(
  before: LanguageProjectState,
  after: LanguageProjectState
): ProjectDiffResult {
  const normalizedAfter = normalizeLoadedProjectState(after);
  const entries: ProjectDiffEntry[] = [];

  const compareScalar = (target: string, oldVal: string, newVal: string) => {
    if (oldVal !== newVal) {
      entries.push({ category: 'Project', changeType: 'Modified', target, detail: `${oldVal} -> ${newVal}` });
    }
  };

  compareScalar('Name', before.Name, normalizedAfter.Name);
  compareScalar('WordOrder', before.WordOrder, normalizedAfter.WordOrder);
  compareScalar('ClauseTemplate', before.ClauseTemplate, normalizedAfter.ClauseTemplate);
  compareScalar('StressPattern', before.StressPattern, normalizedAfter.StressPattern);
  compareScalar('Capitalization', before.Capitalization, normalizedAfter.Capitalization);

  function diffKeyed<T>(
    category: string,
    beforeItems: readonly T[],
    afterItems: readonly T[],
    keyOf: (item: T) => string,
    labelOf: (item: T) => string,
    sigOf: (item: T) => string
  ) {
    const oldMap = new Map<string, T>();
    for (const item of beforeItems) {
      const k = keyOf(item).toLowerCase();
      if (!oldMap.has(k)) oldMap.set(k, item);
    }
    const newMap = new Map<string, T>();
    for (const item of afterItems) {
      const k = keyOf(item).toLowerCase();
      if (!newMap.has(k)) newMap.set(k, item);
    }

    for (const [k, newItem] of newMap.entries()) {
      const oldItem = oldMap.get(k);
      if (!oldItem) {
        entries.push({ category, changeType: 'Added', target: labelOf(newItem), detail: 'Added' });
      } else {
        const oldSig = sigOf(oldItem);
        const newSig = sigOf(newItem);
        if (oldSig !== newSig) {
          entries.push({ category, changeType: 'Modified', target: labelOf(newItem), detail: `${oldSig} -> ${newSig}` });
        }
      }
    }

    for (const [k, oldItem] of oldMap.entries()) {
      if (!newMap.has(k)) {
        entries.push({ category, changeType: 'Removed', target: labelOf(oldItem), detail: 'Removed' });
      }
    }
  }

  diffKeyed(
    'Phoneme',
    before.Phonemes,
    normalizedAfter.Phonemes,
    (p) => `${p.type}:${p.symbol}`,
    (p) => `${p.symbol} (${p.type})`,
    (p) =>
      `${p.weight}|${p.allowOnset}|${p.allowCoda}|${p.features.voicing}|${p.features.manner}|${p.features.place}|${p.features.height}|${p.features.backness}|${p.features.roundness}|${p.features.custom}`
  );

  diffKeyed(
    'Phonology Rule',
    before.PhonologyRules,
    normalizedAfter.PhonologyRules,
    (r) => `${r.Name}|${r.Target}|${r.Replacement}|${r.PrevPhone ?? ''}|${r.NextPhone ?? ''}|${r.Condition ?? ''}`,
    (r) => `${r.Name} (${r.Target || '∅'}→${r.Replacement || '∅'})`,
    (r) => (r.Enabled ? 'enabled' : 'disabled')
  );

  diffKeyed(
    'Diachronic Rule',
    before.DiachronicRules ?? [],
    normalizedAfter.DiachronicRules ?? [],
    (r) => `${r.Era ?? ''}|${r.Name}|${r.Target}|${r.Replacement}|${r.PrevPhone ?? ''}|${r.NextPhone ?? ''}|${r.Condition ?? ''}`,
    (r) => `${r.Name} (${r.Target || '∅'}→${r.Replacement || '∅'})`,
    (r) => (r.Enabled ? 'enabled' : 'disabled')
  );

  diffKeyed(
    'Lexeme',
    before.Lexemes,
    normalizedAfter.Lexemes,
    (l) => `${l.Pos}:${l.Lemma}`,
    (l) => `${l.Lemma} (${l.Pos}) /${l.UR}/`,
    (l) => `${l.UR}|${l.Gloss ?? ''}|${l.Spelling ?? ''}|${l.ProtoUR ?? ''}|${l.Etymology ?? ''}|${l.LexClass ?? ''}`
  );

  diffKeyed(
    'Affix',
    before.Affixes,
    normalizedAfter.Affixes,
    (a) => `${a.Pos}:${a.Name}:${a.FeatureName}=${a.FeatureValue}`,
    (a) => `${a.Name} (${a.Pos} [${a.FeatureName}=${a.FeatureValue}]: ${a.Affix})`,
    (a) => `${a.Affix}|${a.IsPrefix}|${a.AffixType ?? ''}|${a.Condition ?? ''}|${a.Enabled}`
  );

  diffKeyed(
    'Orthography Rule',
    before.OrthographyRules,
    normalizedAfter.OrthographyRules,
    (o) => `${o.Phone}|${o.PrevContext ?? ''}|${o.NextContext ?? ''}`,
    (o) => `${o.Phone} → ${o.Grapheme}`,
    (o) => `${o.Grapheme}|${o.Enabled}`
  );

  diffKeyed(
    'Orthography Exception',
    before.OrthographyExceptions,
    normalizedAfter.OrthographyExceptions,
    (e) => e.Input,
    (e) => `${e.Input} → ${e.Output}`,
    (e) => e.Output
  );

  if (before.WritingSystem.name !== normalizedAfter.WritingSystem.name) {
    entries.push({
      category: 'Writing System',
      changeType: 'Modified',
      target: 'Name',
      detail: `${before.WritingSystem.name} -> ${normalizedAfter.WritingSystem.name}`,
    });
  }
  if (before.WritingSystem.flowDirection !== normalizedAfter.WritingSystem.flowDirection) {
    entries.push({
      category: 'Writing System',
      changeType: 'Modified',
      target: 'FlowDirection',
      detail: `${before.WritingSystem.flowDirection} -> ${normalizedAfter.WritingSystem.flowDirection}`,
    });
  }

  diffKeyed(
    'Glyph',
    Object.values(before.WritingSystem.glyphs),
    Object.values(normalizedAfter.WritingSystem.glyphs),
    (g) => g.id,
    (g) => g.id,
    (g) => `${g.label}|${g.svgPath}|${g.initialPath ?? ''}|${g.medialPath ?? ''}|${g.finalPath ?? ''}|${g.advanceWidth}`
  );

  compareScalar('Pipeline Syntax', before.Pipeline.syntaxGeneratorId, normalizedAfter.Pipeline.syntaxGeneratorId);
  compareScalar('Pipeline Morphology', before.Pipeline.morphologyRealizerId, normalizedAfter.Pipeline.morphologyRealizerId);
  compareScalar('Pipeline Orthography', before.Pipeline.orthographyRendererId, normalizedAfter.Pipeline.orthographyRendererId);

  const oldRules = new Set(before.Pipeline.enabledPhonoPluginRules.map((x) => x.toLowerCase()));
  const newRules = new Set(normalizedAfter.Pipeline.enabledPhonoPluginRules.map((x) => x.toLowerCase()));
  for (const id of normalizedAfter.Pipeline.enabledPhonoPluginRules) {
    if (!oldRules.has(id.toLowerCase())) {
      entries.push({ category: 'Pipeline Phono Rule', changeType: 'Added', target: id, detail: 'Enabled in pipeline' });
    }
  }
  for (const id of before.Pipeline.enabledPhonoPluginRules) {
    if (!newRules.has(id.toLowerCase())) {
      entries.push({ category: 'Pipeline Phono Rule', changeType: 'Removed', target: id, detail: 'Disabled in pipeline' });
    }
  }

  const addedCount = entries.filter((e) => e.changeType === 'Added').length;
  const modifiedCount = entries.filter((e) => e.changeType === 'Modified').length;
  const removedCount = entries.filter((e) => e.changeType === 'Removed').length;
  const hasChanges = entries.length > 0;
  const summaryLine = hasChanges
    ? `+${addedCount} added, ~${modifiedCount} modified, -${removedCount} removed`
    : 'No project mutations detected';

  return {
    hasChanges,
    addedCount,
    modifiedCount,
    removedCount,
    summaryLine,
    entries,
    normalizedProject: normalizedAfter,
    validationIssues: validateProject(normalizedAfter),
  };
}

export function toGraphvizDot(project: LanguageProjectState): string {
  const lines: string[] = [
    'digraph Rules { rankdir=LR; node [shape=box];',
    'INPUT [shape=oval];',
  ];
  let prev = 'INPUT';
  project.PhonologyRules.forEach((r, idx) => {
    const id = `R${idx}`;
    const env = `${r.PrevPhone?.trim() || ''}_${r.NextPhone?.trim() || ''}`;
    const cond = r.Condition?.trim() || '';
    const lbl = `${r.Target || '∅'}→${r.Replacement || '∅'}\\n/${env === '_' ? '' : env}\\n${cond}`.trim();
    lines.push(`${id} [label="${lbl}"${r.Enabled ? '' : ', style=dashed'}]; ${prev} -> ${id};`);
    prev = id;
  });
  lines.push(`${prev} -> OUTPUT; OUTPUT [shape=oval];`);
  lines.push('}');
  return lines.join('\n');
}

export function toFeaturesCsv(project: LanguageProjectState): string {
  const q = (s: string) => `"${(s ?? '').replace(/"/g, '""')}"`;
  const lines = [
    'Symbol,Type,Weight,AllowOnset,AllowCoda,Voicing,Manner,Place,Height,Backness,Roundness,Custom',
  ];
  for (const p of project.Phonemes) {
    const f = p.features;
    lines.push(
      [
        q(p.symbol),
        q(p.type),
        p.weight,
        p.allowOnset,
        p.allowCoda,
        q(f.voicing),
        q(f.manner),
        q(f.place),
        q(f.height),
        q(f.backness),
        q(f.roundness),
        q(f.custom),
      ].join(',')
    );
  }
  return lines.join('\n');
}

function segmentWordToPhones(word: string, symbolsDesc: readonly string[]): string {
  const out: string[] = [];
  let i = 0;
  while (i < word.length) {
    const matched = symbolsDesc.find((sym) => word.startsWith(sym, i));
    if (matched) {
      out.push(matched);
      i += matched.length;
    } else {
      const ch = word[i];
      if (!/\s/.test(ch)) out.push(ch);
      i++;
    }
  }
  return out.join(' ');
}

export function getBuiltInPlugins(): {
  plugins: PluginDescriptor[];
  actions: PluginActionDescriptor[];
} {
  const plugins: PluginDescriptor[] = [
    {
      id: 'evolution-sim',
      name: 'Evolution Simulator',
      version: '2.0.0',
      author: 'Conlang Builder',
      description: 'Generates sample lexicon candidates and simulates diachronic sound change directly from LanguageProject.',
      website: 'https://github.com/typO969/theConlanger',
      isolationMode: 'OutOfProcess',
      capabilities: ['OutputFiles', 'UnifiedProjectRead', 'UnifiedProjectWrite'],
      status: 'Loaded (Unified SDK)',
      sourceKind: 'built-in',
    },
    {
      id: 'graphviz',
      name: 'Graphviz & Feature Exporter',
      version: '2.0.0',
      author: 'Conlang Builder',
      description: 'Exports phonological rule pipelines (DOT) and phoneme feature matrices (CSV).',
      website: 'https://github.com/typO969/theConlanger',
      isolationMode: 'InProcess',
      capabilities: ['OutputFiles', 'UnifiedProjectRead'],
      status: 'Loaded (Unified SDK)',
      sourceKind: 'built-in',
    },
  ];

  const actions: PluginActionDescriptor[] = [
    {
      pluginId: 'evolution-sim',
      pluginName: 'Evolution Simulator',
      actionId: 'generate-samples',
      label: 'Generate sample words',
      category: 'Generate',
      description: 'Generates phonotactically legal sample words from the unified LanguageProject.',
      arguments: [
        {
          name: 'count',
          label: 'Count',
          type: 'int',
          defaultValue: '10',
          required: true,
          description: 'Number of samples to generate.',
        },
        {
          name: 'syllables',
          label: 'Syllables',
          type: 'int',
          defaultValue: '2',
          required: true,
          description: 'Syllables per word.',
        },
        {
          name: 'fileName',
          label: 'File name',
          type: 'string',
          defaultValue: 'samples.txt',
          required: true,
          description: 'Output file name for the samples.',
        },
        {
          name: 'format',
          label: 'Format',
          type: 'string',
          defaultValue: 'txt',
          required: false,
          description: 'Output format.',
          options: ['txt', 'csv'],
        },
      ],
      run: (project, args) => {
        const hasC = project.Phonemes.some((p) => p.type === 'C');
        const hasV = project.Phonemes.some((p) => p.type === 'V');
        if (!hasC && !hasV) {
          return { success: false, message: 'Inventory has no phonemes to generate words.' };
        }
        const count = Math.max(1, Math.min(500, Number(args.count) || 10));
        const syllables = Math.max(1, Math.min(8, Number(args.syllables) || 2));
        const fileName = String(args.fileName || 'samples.txt');
        const format = String(args.format || 'txt').toLowerCase();

        const gen = new WordGenerator(project);
        const words = gen.generateWords(count, syllables);
        const content = format === 'csv' ? words.join(',') : words.join('\n');

        return {
          success: true,
          message: `Generated ${words.length} samples to ${fileName}`,
          outputFile: {
            fileName,
            content,
            createdAt: new Date().toLocaleTimeString(),
            pluginName: 'Evolution Simulator',
          },
        };
      },
    },
    {
      pluginId: 'evolution-sim',
      pluginName: 'Evolution Simulator',
      actionId: 'simulate-drift',
      label: 'Simulate diachronic drift',
      category: 'Simulate',
      description:
        'Evolves lexicon URs through N generations of enabled phonology rules (optionally staging updated URs for Diff Preview).',
      arguments: [
        {
          name: 'generations',
          label: 'Generations',
          type: 'int',
          defaultValue: '2',
          required: true,
          description: 'Number of sound-change passes.',
        },
        {
          name: 'sampleCount',
          label: 'Sample Stems',
          type: 'int',
          defaultValue: '15',
          required: false,
          description: 'Sample generated roots to include.',
        },
        {
          name: 'applyToProject',
          label: 'Apply evolved URs to Lexicon',
          type: 'bool',
          defaultValue: 'false',
          required: false,
          description: 'Stage updated URs for Diff Preview & Undo.',
        },
      ],
      run: (project, args) => {
        const generations = Math.max(1, Math.min(20, Number(args.generations) || 2));
        const sampleCount = Math.max(1, Math.min(100, Number(args.sampleCount) || 15));
        const applyToProject = Boolean(args.applyToProject === true || args.applyToProject === 'true');

        const clone = JSON.parse(JSON.stringify(project)) as LanguageProjectState;
        const lines: string[] = [
          `Diachronic Evolution Report for ${project.Name} (${generations} generations)`,
          '='.repeat(60),
        ];

        let changedCount = 0;
        for (const lex of clone.Lexemes) {
          let phones = lex.UR.split(/\s+/).filter(Boolean);
          const initialJoined = phones.join(' ');
          const stages = [phones.join('')];
          for (let gen = 0; gen < generations; gen++) {
            for (const rule of project.PhonologyRules.filter((r) => r.Enabled)) {
              phones = phones
                .map((p) => (p === rule.Target ? (rule.Replacement === '∅' || rule.Replacement === '' ? '' : rule.Replacement) : p))
                .filter(Boolean);
            }
            stages.push(phones.join(''));
          }
          const evolvedJoined = phones.join(' ');
          if (initialJoined !== evolvedJoined) {
            changedCount++;
            if (applyToProject) {
              if (!lex.ProtoUR?.trim()) lex.ProtoUR = initialJoined;
              lex.UR = evolvedJoined;
            }
          }
          lines.push(`${lex.Lemma} (${lex.Pos}): ${stages.join(' -> ')}`);
        }

        const gen = new WordGenerator(project);
        const generated = gen.generateWords(sampleCount, 2);
        lines.push('', 'Generated Sample Roots:');
        for (const w of generated) lines.push(`  * ${w}`);

        const msg = applyToProject
          ? `Simulated ${generations} generations (${changedCount} lexeme URs staged for review).`
          : `Simulated ${generations} generations for ${project.Lexemes.length} lexemes and ${generated.length} roots.`;

        return {
          success: true,
          message: msg,
          outputFile: {
            fileName: `${project.Name}-evolution.txt`,
            content: lines.join('\n'),
            createdAt: new Date().toLocaleTimeString(),
            pluginName: 'Evolution Simulator',
          },
          modifiedProject: applyToProject && changedCount > 0 ? clone : undefined,
          changeSummary:
            applyToProject && changedCount > 0
              ? `Evolved ${changedCount} lexeme UR(s) across ${generations} generation(s)`
              : undefined,
        };
      },
    },
    {
      pluginId: 'evolution-sim',
      pluginName: 'Evolution Simulator',
      actionId: 'seed-generated-roots',
      label: 'Seed generated roots into lexicon',
      category: 'Mutate',
      description: 'Generates phonotactically legal words and stages them as new lexicon entries for Diff Preview & Undo.',
      arguments: [
        {
          name: 'count',
          label: 'Count',
          type: 'int',
          defaultValue: '6',
          required: true,
          description: 'Number of candidate stems to add.',
        },
        {
          name: 'syllables',
          label: 'Syllables',
          type: 'int',
          defaultValue: '2',
          required: true,
          description: 'Syllables per generated root.',
        },
        {
          name: 'pos',
          label: 'Part of Speech',
          type: 'string',
          defaultValue: 'N',
          required: true,
          description: 'POS assigned to seeded roots.',
          options: ['N', 'V', 'ADJ', 'ADV'],
        },
      ],
      run: (project, args) => {
        const count = Math.max(1, Math.min(50, Number(args.count) || 6));
        const syllables = Math.max(1, Math.min(5, Number(args.syllables) || 2));
        const pos = String(args.pos || 'N');

        const gen = new WordGenerator(project, project.Lexemes.length * 31 + 42);
        const words = gen.generateWords(count, syllables);
        if (words.length === 0) {
          return { success: false, message: 'Inventory has no phonemes to generate candidate stems.' };
        }

        const clone = JSON.parse(JSON.stringify(project)) as LanguageProjectState;
        const symbolsDesc = [...clone.Phonemes.map((p) => p.symbol).filter(Boolean)].sort(
          (a, b) => b.length - a.length
        );
        const existingLemmas = new Set(clone.Lexemes.map((l) => l.Lemma.toLowerCase()));
        const added: LexemeState[] = [];
        let idx = 1;

        for (const word of words) {
          let lemma = `coin_${pos.toLowerCase()}_${idx}`;
          while (existingLemmas.has(lemma.toLowerCase())) {
            idx++;
            lemma = `coin_${pos.toLowerCase()}_${idx}`;
          }
          existingLemmas.add(lemma);
          idx++;

          const entry: LexemeState = {
            Lemma: lemma,
            Pos: pos,
            UR: segmentWordToPhones(word, symbolsDesc),
            Gloss: `${word} (coined)`,
            Etymology: 'Plugin: Evolution Simulator',
          };
          clone.Lexemes.push(entry);
          added.push(entry);
        }

        return {
          success: true,
          message: `Prepared ${added.length} generated ${pos} root(s) for review.`,
          outputFile: {
            fileName: 'seeded-roots.txt',
            content: added.map((e) => `${e.Lemma}\t${e.Pos}\t/${e.UR}/`).join('\n'),
            createdAt: new Date().toLocaleTimeString(),
            pluginName: 'Evolution Simulator',
          },
          modifiedProject: clone,
          changeSummary: `+${added.length} generated ${pos} lexeme(s)`,
        };
      },
    },
    {
      pluginId: 'graphviz',
      pluginName: 'Graphviz & Feature Exporter',
      actionId: 'export-dot',
      label: 'Export sound rules as Graphviz',
      category: 'Export',
      arguments: [
        {
          name: 'fileName',
          label: 'File name',
          type: 'string',
          defaultValue: 'sound-rules.dot',
          required: true,
          description: 'Output file name for the DOT graph.',
        },
      ],
      run: (project, args) => {
        const fileName = String(args.fileName || 'sound-rules.dot');
        const dot = toGraphvizDot(project);
        return {
          success: true,
          message: `Exported ${fileName}`,
          outputFile: {
            fileName,
            content: dot,
            createdAt: new Date().toLocaleTimeString(),
            pluginName: 'Graphviz & Feature Exporter',
          },
        };
      },
    },
    {
      pluginId: 'graphviz',
      pluginName: 'Graphviz & Feature Exporter',
      actionId: 'export-features-csv',
      label: 'Export phoneme features as CSV',
      category: 'Export',
      arguments: [
        {
          name: 'fileName',
          label: 'File name',
          type: 'string',
          defaultValue: 'phoneme-features.csv',
          required: true,
          description: 'Output file name for the feature matrix CSV.',
        },
      ],
      run: (project, args) => {
        const fileName = String(args.fileName || 'phoneme-features.csv');
        const csv = toFeaturesCsv(project);
        return {
          success: true,
          message: `Exported ${fileName}`,
          outputFile: {
            fileName,
            content: csv,
            createdAt: new Date().toLocaleTimeString(),
            pluginName: 'Graphviz & Feature Exporter',
          },
        };
      },
    },
  ];

  return { plugins, actions };
}

export function buildPluginCatalog(
  packs: readonly ClPluginPack[] = [],
  jsPlugins: readonly WebJsPluginSpec[] = []
): {
  plugins: PluginDescriptor[];
  actions: PluginActionDescriptor[];
} {
  const base = getBuiltInPlugins();
  const plugins = [...base.plugins];
  const actions = [...base.actions];

  for (const pack of packs) {
    plugins.push({
      id: pack.id,
      name: pack.name,
      version: pack.version,
      author: pack.author || 'Community',
      description: pack.description || 'Declarative cross-platform .clplugin.json pack.',
      website: pack.website || '',
      isolationMode: 'DeclarativePack',
      capabilities: pack.capabilities,
      status: 'Loaded (.clplugin.json)',
      sourceKind: 'pack',
    });

    for (const act of pack.actions) {
      actions.push({
        pluginId: pack.id,
        pluginName: pack.name,
        actionId: act.actionId,
        label: act.title,
        category: act.category || 'Mutate',
        description: act.description,
        arguments: [],
        run: (project) => executeClPluginPackAction(pack, act, project),
      });
    }
  }

  for (const js of jsPlugins) {
    plugins.push({
      id: js.id,
      name: js.name,
      version: js.version,
      author: js.author || 'Browser Studio',
      description: js.description || 'Sandboxed Web Worker JavaScript plugin.',
      website: '',
      isolationMode: 'OutOfProcess',
      capabilities: js.capabilities,
      status: 'Loaded (Web Worker Sandbox)',
      sourceKind: 'js',
    });

    for (const act of js.actions) {
      actions.push({
        pluginId: js.id,
        pluginName: js.name,
        actionId: act.actionId,
        label: act.title,
        category: act.category || 'Run',
        description: act.description,
        arguments: act.arguments ?? [],
        run: (project, args) => runWebJsPluginInSandbox(js, act.actionId, project, args),
      });
    }
  }

  return { plugins, actions };
}
