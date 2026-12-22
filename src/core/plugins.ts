import {
  AffixState,
  DiachronicRule,
  DiagnosticIssue,
  FeaturicAssemblyRule,
  FlowDirection,
  GlyphDefinition,
  LanguageProjectState,
  LexemeState,
  OrthExceptionState,
  OrthRuleState,
  Phoneme,
  PhonologyRuleState,
} from './types';
import {
  applyRuleSpec,
  createPhoneme,
  IOrthographyRendererModule,
  normalizeLoadedProjectState,
  PluginOverlayOrthography,
  PluginPhonoRule,
  PluginValidationRuleSpec,
  setCustomPluginOrthographyModules,
  setCustomPluginPhonoRules,
  setCustomPluginValidationRules,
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

export interface ClPluginOrthographyRendererSpec {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  fallbackToProjectRules: boolean;
  prefix?: string;
  suffix?: string;
  mappings: OrthRuleState[];
  exceptions?: OrthExceptionState[];
}

export type ClPluginValidationRuleSpec = PluginValidationRuleSpec;

export interface ClPluginWritingSystemOverlaySpec {
  name?: string;
  flowDirection?: FlowDirection;
  cursiveBonding?: boolean;
  contextualVariants?: boolean;
  glyphScale?: number;
  featuricRules?: FeaturicAssemblyRule[];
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
  writingSystemSettings?: ClPluginWritingSystemOverlaySpec;
  enablePackPhonoRules?: boolean;
  activateOrthographyRendererId?: string;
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
  orthographyRenderers: ClPluginOrthographyRendererSpec[];
  validationRules: ClPluginValidationRuleSpec[];
  actions: ClPluginActionSpec[];
}

export interface PackBuilderSelection {
  packId: string;
  packName: string;
  version: string;
  author: string;
  description: string;
  actionTitle: string;
  phonemeKeys: string[]; // `${type}:${symbol}`
  phonologyRuleIndices: number[];
  diachronicRuleIndices: number[];
  orthographyRuleIndices: number[];
  affixIndices: number[];
  lexemeKeys: string[]; // `${Pos}:${Lemma}`
  glyphIds: string[];
  includeWritingSystemSettings: boolean;
  includeFeaturicRules: boolean;
  forbiddenPatternIndices: number[];
  exportPhonoRulesAsPipelineHook: boolean;
  exportOrthographyAsRenderer: boolean;
  orthographyFallbackToProjectRules: boolean;
  enablePackPhonoRulesOnInstall: boolean;
  activateOrthographyOnInstall: boolean;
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

function normalizeOrthRuleSpec(raw: unknown): OrthRuleState {
  const ro = (raw ?? {}) as Record<string, unknown>;
  return {
    Phone: strField(ro, 'Phone', 'phone'),
    Grapheme: strField(ro, 'Grapheme', 'grapheme'),
    PrevContext: typeof ro.PrevContext === 'string' ? ro.PrevContext : typeof ro.prevContext === 'string' ? ro.prevContext : null,
    NextContext: typeof ro.NextContext === 'string' ? ro.NextContext : typeof ro.nextContext === 'string' ? ro.nextContext : null,
    Enabled: boolField(ro, true, 'Enabled', 'enabled'),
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

  const orthographyRenderers: ClPluginOrthographyRendererSpec[] = arrField(
    o,
    'orthographyRenderers',
    'OrthographyRenderers'
  ).map((r, idx) => {
    const ro = (r ?? {}) as Record<string, unknown>;
    const rid = strField(ro, 'id', 'Id') || `pack-orth-${idx + 1}`;
    return {
      id: rid,
      name: strField(ro, 'name', 'Name') || rid,
      description: strField(ro, 'description', 'Description'),
      enabled: boolField(ro, true, 'enabled', 'Enabled'),
      fallbackToProjectRules: boolField(ro, true, 'fallbackToProjectRules', 'FallbackToProjectRules'),
      prefix: strField(ro, 'prefix', 'Prefix') || undefined,
      suffix: strField(ro, 'suffix', 'Suffix') || undefined,
      mappings: arrField(ro, 'mappings', 'Mappings').map(normalizeOrthRuleSpec),
      exceptions: arrField(ro, 'exceptions', 'Exceptions').map((ex) => {
        const eo = (ex ?? {}) as Record<string, unknown>;
        return {
          Input: strField(eo, 'Input', 'input'),
          Output: strField(eo, 'Output', 'output'),
        };
      }),
    };
  });

  const validationRules: ClPluginValidationRuleSpec[] = arrField(
    o,
    'validationRules',
    'ValidationRules'
  ).map((v, idx) => {
    const vo = (v ?? {}) as Record<string, unknown>;
    const vid = strField(vo, 'id', 'Id') || `pack-val-${idx + 1}`;
    const sevRaw = strField(vo, 'severity', 'Severity').toLowerCase();
    const subRaw = strField(vo, 'subsystem', 'Subsystem') || 'Plugin';
    const scopeRaw = strField(vo, 'scope', 'Scope').toLowerCase();
    const validScopes = new Set(['lexemes', 'phonemes', 'orthography', 'writingSystem', 'writingsystem', 'project']);
    const normalizedScope =
      scopeRaw === 'writingsystem'
        ? 'writingSystem'
        : validScopes.has(scopeRaw)
        ? (scopeRaw as ClPluginValidationRuleSpec['scope'])
        : 'lexemes';
    return {
      id: vid,
      name: strField(vo, 'name', 'Name') || vid,
      description: strField(vo, 'description', 'Description'),
      severity: sevRaw === 'error' ? 'error' : 'warning',
      subsystem: (subRaw as DiagnosticIssue['subsystem']) || 'Plugin',
      enabled: boolField(vo, true, 'enabled', 'Enabled'),
      scope: normalizedScope,
      targetField: strField(vo, 'targetField', 'TargetField') || 'ur',
      matchRegex: strField(vo, 'matchRegex', 'MatchRegex') || undefined,
      mustMatch: boolField(vo, false, 'mustMatch', 'MustMatch'),
      minCount: typeof (vo.minCount ?? vo.MinCount) === 'number' ? Number(vo.minCount ?? vo.MinCount) : null,
      maxCount: typeof (vo.maxCount ?? vo.MaxCount) === 'number' ? Number(vo.maxCount ?? vo.MaxCount) : null,
      messageTemplate: strField(vo, 'messageTemplate', 'MessageTemplate'),
    };
  });

  const actions: ClPluginActionSpec[] = arrField(o, 'actions', 'Actions').map((a, idx) => {
    const ao = (a ?? {}) as Record<string, unknown>;
    const rawGlyphs = (ao.writingSystemGlyphs ?? ao.WritingSystemGlyphs) as Record<string, GlyphDefinition> | undefined;
    const rawWsSettings = (ao.writingSystemSettings ?? ao.WritingSystemSettings) as Record<string, unknown> | undefined;
    const wsSettings: ClPluginWritingSystemOverlaySpec | undefined =
      rawWsSettings && typeof rawWsSettings === 'object'
        ? {
            name: strField(rawWsSettings, 'name', 'Name') || undefined,
            flowDirection: (strField(rawWsSettings, 'flowDirection', 'FlowDirection') as FlowDirection) || undefined,
            cursiveBonding:
              typeof (rawWsSettings.cursiveBonding ?? rawWsSettings.CursiveBonding) === 'boolean'
                ? Boolean(rawWsSettings.cursiveBonding ?? rawWsSettings.CursiveBonding)
                : undefined,
            contextualVariants:
              typeof (rawWsSettings.contextualVariants ?? rawWsSettings.ContextualVariants) === 'boolean'
                ? Boolean(rawWsSettings.contextualVariants ?? rawWsSettings.ContextualVariants)
                : undefined,
            glyphScale:
              typeof (rawWsSettings.glyphScale ?? rawWsSettings.GlyphScale) === 'number'
                ? Number(rawWsSettings.glyphScale ?? rawWsSettings.GlyphScale)
                : undefined,
            featuricRules: arrField(rawWsSettings, 'featuricRules', 'FeaturicRules') as FeaturicAssemblyRule[],
          }
        : undefined;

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
      orthographyRules: arrField(ao, 'orthographyRules', 'OrthographyRules').map(normalizeOrthRuleSpec),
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
      writingSystemSettings: wsSettings,
      enablePackPhonoRules: boolField(ao, false, 'enablePackPhonoRules', 'EnablePackPhonoRules'),
      activateOrthographyRendererId:
        strField(ao, 'activateOrthographyRendererId', 'ActivateOrthographyRendererId') || undefined,
      outputFileName: strField(ao, 'outputFileName', 'OutputFileName') || undefined,
      outputContent: strField(ao, 'outputContent', 'OutputContent') || undefined,
    };
  });

  return {
    schemaVersion: Number(o.schemaVersion ?? o.SchemaVersion ?? 2),
    id,
    name,
    version,
    author,
    description,
    website: website || undefined,
    capabilities,
    phonoRules,
    orthographyRenderers,
    validationRules,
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
    schemaVersion: 2,
    id: 'community.nasal-lenition-pack',
    name: 'Community Sound & Lexicon Pack',
    version: '1.1.0',
    author: 'Conlang Builder Studio',
    description:
      'Cross-platform .clplugin.json pack adding a pipeline phonology rule, scientific romanization renderer, custom Diagnostics Bar validator, and one-click cognate injector.',
    capabilities: ['PipelinePhonoRule', 'PipelineOrthography', 'ProjectValidator', 'UnifiedProjectWrite', 'OutputFiles'],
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
    orthographyRenderers: [
      {
        id: 'pack-americanist-orth',
        name: 'Americanist / Academic Romanization (Pack)',
        description: 'Renders postalveolars and velar nasals as š, ž, č, ñ/ŋ̃ with project rule fallback.',
        enabled: true,
        fallbackToProjectRules: true,
        mappings: [
          { Phone: 'ʃ', Grapheme: 'š', Enabled: true },
          { Phone: 'ʒ', Grapheme: 'ž', Enabled: true },
          { Phone: 'tʃ', Grapheme: 'č', Enabled: true },
          { Phone: 'ŋ', Grapheme: 'ñ', Enabled: true },
          { Phone: 'ɲ', Grapheme: 'ñ', Enabled: true },
        ],
      },
    ],
    validationRules: [
      {
        id: 'pack-no-double-spaces-ur',
        name: 'Disallow Double Spaces / Empty Tokens in UR',
        description: 'Flags lexemes whose UR contains accidental multi-space gaps.',
        severity: 'warning',
        subsystem: 'Phonology',
        enabled: true,
        scope: 'lexemes',
        targetField: 'ur',
        matchRegex: '  +',
        mustMatch: false,
        messageTemplate: 'Lexeme "{lemma}" UR contains extra consecutive whitespace.',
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

export function getBundledSampleClPluginPacks(): ClPluginPack[] {
  return [
    createStarterClPluginPack(),
    {
      schemaVersion: 2,
      id: 'community.romance-lenition-pack',
      name: 'Romance Lenition Pack',
      version: '1.0.0',
      author: 'the.Conlanger Sample Library',
      description:
        'Intervocalic stop voicing and spirantization rules inspired by Western Romance lenition (p/t/k -> b/d/g and b/d -> v/ð between vowels).',
      capabilities: ['PipelinePhonoRule', 'ProjectValidator', 'UnifiedProjectWrite', 'OutputFiles'],
      phonoRules: [
        {
          id: 'pack-romance-intervocalic-lenition',
          name: 'Intervocalic Voicing & Spirantization (Pack)',
          description: 'Applies Western Romance lenition (p/t/k -> b/d/g, b -> v, d -> ð) between vowels.',
          enabled: true,
          steps: [
            { Name: 'Intervocalic b -> v', Target: 'b', Replacement: 'v', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
            { Name: 'Intervocalic d -> ð', Target: 'd', Replacement: 'ð', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
            { Name: 'Intervocalic p -> b', Target: 'p', Replacement: 'b', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
            { Name: 'Intervocalic t -> d', Target: 't', Replacement: 'd', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
            { Name: 'Intervocalic k -> g', Target: 'k', Replacement: 'g', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
          ],
        },
      ],
      orthographyRenderers: [],
      validationRules: [
        {
          id: 'pack-romance-voiceless-vv',
          name: 'Check Unlenited Intervocalic Stops',
          description: 'Notes lexemes containing voiceless stops p, t, or k between vowels.',
          severity: 'warning',
          subsystem: 'Phonology',
          enabled: true,
          scope: 'lexemes',
          targetField: 'ur',
          matchRegex: '[aeiou][ptk][aeiou]',
          mustMatch: false,
          messageTemplate: 'Lexeme "{lemma}" contains an intervocalic voiceless stop candidate for lenition.',
        },
      ],
      actions: [
        {
          actionId: 'install-romance-lenition',
          title: 'Stage Lenition Rules & Latinate Roots',
          category: 'Mutate',
          description: 'Stages Romance lenition diachronic rules and two sample roots (vita, lupa) for Diff Preview & Undo.',
          enablePackPhonoRules: true,
          diachronicRules: [
            { Name: 'Western Romance: p -> b / V__V', Era: 'Late Latin Lenition', Target: 'p', Replacement: 'b', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
            { Name: 'Western Romance: t -> d / V__V', Era: 'Late Latin Lenition', Target: 't', Replacement: 'd', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
            { Name: 'Western Romance: k -> g / V__V', Era: 'Late Latin Lenition', Target: 'k', Replacement: 'g', PrevPhone: 'V', NextPhone: 'V', Enabled: true },
          ],
          lexemes: [
            { Lemma: 'life', Pos: 'N', UR: 'w i t a', ProtoUR: 'w i t a', Gloss: 'life', Etymology: 'Sample Latinate root' },
            { Lemma: 'wolf', Pos: 'N', UR: 'l u p a', ProtoUR: 'l u p a', Gloss: 'she-wolf', Etymology: 'Sample Latinate root' },
          ],
          outputFileName: 'romance-lenition-notes.md',
          outputContent: '# Romance Lenition Pack\n\nStaged intervocalic lenition rules and two sample Latinate roots (`life`, `wolf`).',
        },
      ],
    },
    {
      schemaVersion: 2,
      id: 'community.vowel-harmony-pack',
      name: 'Front/Back Vowel Harmony Pack',
      version: '1.0.0',
      author: 'the.Conlanger Sample Library',
      description:
        'Adds front/back vowel harmony pipeline rules assimilating suffix vowels to the preceding vowel class (Finnish/Turkish style).',
      capabilities: ['PipelinePhonoRule', 'UnifiedProjectWrite', 'OutputFiles'],
      phonoRules: [
        {
          id: 'pack-front-back-harmony',
          name: 'Front/Back Vowel Harmony (Pack)',
          description: 'Harmonizes /a/ -> [e] after front vowels and /e/ -> [a] after back vowels.',
          enabled: true,
          steps: [
            { Name: 'Front Harmony: a -> e / V[front]C*__', Target: 'a', Replacement: 'e', PrevPhone: '[backness=front]', Enabled: true },
            { Name: 'Back Harmony: e -> a / V[back]C*__', Target: 'e', Replacement: 'a', PrevPhone: '[backness=back]', Enabled: true },
          ],
        },
      ],
      orthographyRenderers: [],
      validationRules: [],
      actions: [
        {
          actionId: 'install-vowel-harmony',
          title: 'Stage Vowel Harmony Rules & Harmonic Stems',
          category: 'Mutate',
          description: 'Adds front/back harmony phonology rules and two sample harmonic roots (house, language) for Diff Preview & Undo.',
          enablePackPhonoRules: true,
          phonologyRules: [
            { Name: 'Harmony: a -> e / [backness=front]__', Target: 'a', Replacement: 'e', PrevPhone: '[backness=front]', Enabled: true },
            { Name: 'Harmony: e -> a / [backness=back]__', Target: 'e', Replacement: 'a', PrevPhone: '[backness=back]', Enabled: true },
          ],
          lexemes: [
            { Lemma: 'house', Pos: 'N', UR: 't a l o', Gloss: 'house (back harmonic stem)' },
            { Lemma: 'tongue', Pos: 'N', UR: 'k e l i', Gloss: 'tongue (front harmonic stem)' },
          ],
          outputFileName: 'vowel-harmony-notes.md',
          outputContent: '# Vowel Harmony Pack\n\nStaged front/back harmony rules and two test stems (`house`, `tongue`).',
        },
      ],
    },
    {
      schemaVersion: 2,
      id: 'community.semitic-template-pack',
      name: 'Semitic Triconsonantal Template Pack',
      version: '1.0.0',
      author: 'the.Conlanger Sample Library',
      description:
        'Adds non-linear C1-C2-C3 root-and-pattern verbal templates (Past, Present, Passive) with two triconsonantal sample roots.',
      capabilities: ['ProjectValidator', 'UnifiedProjectWrite', 'OutputFiles'],
      phonoRules: [],
      orthographyRenderers: [],
      validationRules: [
        {
          id: 'pack-require-gloss',
          name: 'Encourage Lexeme Glosses',
          description: 'Flags dictionary entries that do not yet have an English gloss.',
          severity: 'warning',
          subsystem: 'Morphology',
          enabled: true,
          scope: 'lexemes',
          targetField: 'gloss',
          matchRegex: '\\S+',
          mustMatch: true,
          messageTemplate: 'Lexeme "{lemma}" is missing a dictionary gloss.',
        },
      ],
      actions: [
        {
          actionId: 'install-semitic-templates',
          title: 'Stage C1-C2-C3 Verbal Templates & Roots',
          category: 'Mutate',
          description: 'Stages Past, Present, and Passive root-and-pattern templates plus sample roots (k-t-b, d-r-s).',
          affixes: [
            { Name: 'Template Past (CaCaCa)', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Past', Affix: 'C1 a C2 a C3 a', IsPrefix: false, AffixType: 'Template', Enabled: true },
            { Name: 'Template Present (jaCCuC)', Pos: 'V', FeatureName: 'Tense', FeatureValue: 'Pres', Affix: 'j a C1 C2 u C3', IsPrefix: false, AffixType: 'Template', Enabled: true },
            { Name: 'Template Passive (CuCiCa)', Pos: 'V', FeatureName: 'Voice', FeatureValue: 'Pass', Affix: 'C1 u C2 i C3 a', IsPrefix: false, AffixType: 'Template', Enabled: true },
          ],
          lexemes: [
            { Lemma: 'write', Pos: 'V', UR: 'k t b', Gloss: 'write (triconsonantal root)' },
            { Lemma: 'study', Pos: 'V', UR: 'd r s', Gloss: 'study (triconsonantal root)' },
          ],
          outputFileName: 'semitic-template-notes.md',
          outputContent: '# Semitic Triconsonantal Template Pack\n\nStaged CaCaCa / jaCCuC / CuCiCa templates and sample roots (`k-t-b`, `d-r-s`).',
        },
      ],
    },
  ];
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

  let wsUpdated = 0;
  if (action.writingSystemSettings) {
    const ws = action.writingSystemSettings;
    if (ws.name && ws.name.trim() && ws.name !== next.WritingSystem.name) {
      next.WritingSystem.name = ws.name.trim();
      wsUpdated++;
    }
    if (ws.flowDirection && ws.flowDirection !== next.WritingSystem.flowDirection) {
      next.WritingSystem.flowDirection = ws.flowDirection;
      wsUpdated++;
    }
    if (typeof ws.cursiveBonding === 'boolean' && ws.cursiveBonding !== next.WritingSystem.cursiveBonding) {
      next.WritingSystem.cursiveBonding = ws.cursiveBonding;
      wsUpdated++;
    }
    if (typeof ws.contextualVariants === 'boolean' && ws.contextualVariants !== next.WritingSystem.contextualVariants) {
      next.WritingSystem.contextualVariants = ws.contextualVariants;
      wsUpdated++;
    }
    if (typeof ws.glyphScale === 'number' && ws.glyphScale > 0 && ws.glyphScale !== next.WritingSystem.glyphScale) {
      next.WritingSystem.glyphScale = ws.glyphScale;
      wsUpdated++;
    }
    for (const fr of ws.featuricRules ?? []) {
      if (!fr.name && !fr.id) continue;
      const exists = next.WritingSystem.featuricRules.some(
        (x) => x.id.toLowerCase() === fr.id.toLowerCase()
      );
      if (!exists) {
        next.WritingSystem.featuricRules.push({ ...fr });
        wsUpdated++;
      }
    }
  }
  if (wsUpdated > 0) addedParts.push(`updated ${wsUpdated} writing system setting(s)`);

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

  if (
    action.activateOrthographyRendererId &&
    action.activateOrthographyRendererId.toLowerCase() !== next.Pipeline.orthographyRendererId.toLowerCase()
  ) {
    next.Pipeline.orthographyRendererId = action.activateOrthographyRendererId;
    addedParts.push(`selected orthography "${action.activateOrthographyRendererId}"`);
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

export function createPackOrthographyModules(
  packs: readonly ClPluginPack[],
  jsPlugins: readonly WebJsPluginSpec[] = []
): IOrthographyRendererModule[] {
  const modules: IOrthographyRendererModule[] = [];
  const specs: ClPluginOrthographyRendererSpec[] = [];
  for (const pack of packs) {
    for (const spec of pack.orthographyRenderers ?? []) {
      specs.push(spec);
    }
  }
  for (const js of jsPlugins) {
    for (const spec of js.orthographyRenderers ?? []) {
      specs.push(spec);
    }
  }

  for (const spec of specs) {
    if (!spec.id || !spec.enabled) continue;
    const packRules = spec.mappings.map((r) => ({
      phone: r.Phone,
      grapheme: r.Grapheme,
      prevContext: r.PrevContext ?? null,
      nextContext: r.NextContext ?? null,
      enabled: r.Enabled,
    }));
    const packExceptions = (spec.exceptions ?? []).map((e) => ({
      input: e.Input,
      output: e.Output,
    }));
    modules.push({
      id: spec.id,
      name: spec.name || spec.id,
      description: spec.description || 'Custom orthography renderer supplied by plugin pack.',
      create: (projectRules, projectExceptions, capitalization) =>
        new PluginOverlayOrthography(
          spec.fallbackToProjectRules ? [...packRules, ...projectRules] : packRules,
          spec.fallbackToProjectRules ? [...packExceptions, ...projectExceptions] : packExceptions,
          capitalization,
          spec.prefix ?? '',
          spec.suffix ?? ''
        ),
    });
  }
  return modules;
}

export function createPackValidationRules(
  packs: readonly ClPluginPack[],
  jsPlugins: readonly WebJsPluginSpec[] = []
): PluginValidationRuleSpec[] {
  const rules: PluginValidationRuleSpec[] = [];
  for (const pack of packs) {
    for (const vr of pack.validationRules ?? []) {
      rules.push(vr);
    }
  }
  for (const js of jsPlugins) {
    for (const vr of js.validationRules ?? []) {
      rules.push(vr);
    }
  }
  return rules;
}

export function buildClPluginPackFromProject(
  project: LanguageProjectState,
  selection: PackBuilderSelection
): ClPluginPack {
  const cleanId =
    selection.packId.trim() ||
    `pack.${(project.Name || 'custom').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const cleanName = selection.packName.trim() || `${project.Name} Sound & Script Pack`;
  const slug = cleanId.replace(/[^a-z0-9-]+/gi, '-').toLowerCase();

  const phonemeSet = new Set(selection.phonemeKeys);
  const phonemes = project.Phonemes.filter((p) => phonemeSet.has(`${p.type}:${p.symbol}`)).map((p) => ({
    ...p,
    features: { ...p.features },
  }));

  const phonologyRules = selection.phonologyRuleIndices
    .map((idx) => project.PhonologyRules[idx])
    .filter((r): r is PhonologyRuleState => Boolean(r))
    .map((r) => ({ ...r }));

  const diachronicList = project.DiachronicRules ?? [];
  const diachronicRules = selection.diachronicRuleIndices
    .map((idx) => diachronicList[idx])
    .filter((r): r is DiachronicRule => Boolean(r))
    .map((r) => ({ ...r }));

  const orthographyRules = selection.orthographyRuleIndices
    .map((idx) => project.OrthographyRules[idx])
    .filter((r): r is OrthRuleState => Boolean(r))
    .map((r) => ({ ...r }));

  const affixes = selection.affixIndices
    .map((idx) => project.Affixes[idx])
    .filter((a): a is AffixState => Boolean(a))
    .map((a) => ({ ...a }));

  const lexemeSet = new Set(selection.lexemeKeys);
  const lexemes = project.Lexemes.filter((l) => lexemeSet.has(`${l.Pos}:${l.Lemma}`)).map((l) => ({ ...l }));

  const writingSystemGlyphs: Record<string, GlyphDefinition> = {};
  for (const gid of selection.glyphIds) {
    const g = project.WritingSystem.glyphs[gid];
    if (g) writingSystemGlyphs[gid] = JSON.parse(JSON.stringify(g)) as GlyphDefinition;
  }

  const writingSystemSettings: ClPluginWritingSystemOverlaySpec | undefined =
    selection.includeWritingSystemSettings || selection.includeFeaturicRules
      ? {
          ...(selection.includeWritingSystemSettings
            ? {
                name: project.WritingSystem.name,
                flowDirection: project.WritingSystem.flowDirection,
                cursiveBonding: project.WritingSystem.cursiveBonding,
                contextualVariants: project.WritingSystem.contextualVariants,
                glyphScale: project.WritingSystem.glyphScale,
              }
            : {}),
          ...(selection.includeFeaturicRules && project.WritingSystem.featuricRules.length > 0
            ? {
                featuricRules: project.WritingSystem.featuricRules.map((fr) => ({ ...fr })),
              }
            : {}),
        }
      : undefined;

  const phonoRules: ClPluginPhonoRuleSpec[] =
    selection.exportPhonoRulesAsPipelineHook && phonologyRules.length > 0
      ? [
          {
            id: `${slug}-phono-pipeline`,
            name: `${cleanName} Phonology`,
            description: `${phonologyRules.length} rule(s) packaged from ${project.Name}.`,
            enabled: true,
            steps: phonologyRules.map((r) => ({ ...r, Enabled: true })),
          },
        ]
      : [];

  const orthographyRenderers: ClPluginOrthographyRendererSpec[] =
    selection.exportOrthographyAsRenderer && orthographyRules.length > 0
      ? [
          {
            id: `${slug}-orth-renderer`,
            name: `${cleanName} Romanization`,
            description: `${orthographyRules.length} grapheme mapping(s) packaged from ${project.Name}.`,
            enabled: true,
            fallbackToProjectRules: selection.orthographyFallbackToProjectRules,
            mappings: orthographyRules.map((r) => ({ ...r, Enabled: true })),
          },
        ]
      : [];

  const validationRules: ClPluginValidationRuleSpec[] = selection.forbiddenPatternIndices
    .map((idx) => project.Phonotactics.forbiddenPatterns[idx])
    .filter((pat): pat is string => Boolean(pat && pat.trim()))
    .map((pat, i) => ({
      id: `${slug}-forbid-${i + 1}`,
      name: `Forbid "${pat}" (${project.Name})`,
      description: `Exported forbidden phonotactic pattern /${pat}/ from ${project.Name}.`,
      severity: 'warning',
      subsystem: 'Phonotactics',
      enabled: true,
      scope: 'lexemes',
      targetField: 'ur',
      matchRegex: pat,
      mustMatch: false,
      messageTemplate: `Lexeme "{lemma}" (/{ur}/) matches forbidden pattern "${pat}".`,
    }));

  const capabilities = ['UnifiedProjectWrite', 'OutputFiles'];
  if (phonoRules.length > 0) capabilities.push('PipelinePhonoRule');
  if (orthographyRenderers.length > 0) capabilities.push('PipelineOrthography');
  if (validationRules.length > 0) capabilities.push('ProjectValidator');

  const summaryParts = [
    phonemes.length ? `${phonemes.length} phoneme(s)` : '',
    phonologyRules.length ? `${phonologyRules.length} phonology rule(s)` : '',
    diachronicRules.length ? `${diachronicRules.length} diachronic rule(s)` : '',
    orthographyRules.length ? `${orthographyRules.length} orthography rule(s)` : '',
    affixes.length ? `${affixes.length} affix(es)` : '',
    lexemes.length ? `${lexemes.length} lexeme(s)` : '',
    Object.keys(writingSystemGlyphs).length ? `${Object.keys(writingSystemGlyphs).length} glyph(s)` : '',
    validationRules.length ? `${validationRules.length} validation rule(s)` : '',
  ].filter(Boolean);

  return {
    schemaVersion: 2,
    id: cleanId,
    name: cleanName,
    version: selection.version.trim() || '1.0.0',
    author: selection.author.trim() || 'Conlang Builder User',
    description:
      selection.description.trim() ||
      `Packaged from ${project.Name}${summaryParts.length ? ` (${summaryParts.join(', ')})` : ''}.`,
    capabilities,
    phonoRules,
    orthographyRenderers,
    validationRules,
    actions: [
      {
        actionId: `install-${slug}`,
        title: selection.actionTitle.trim() || `Install ${cleanName}`,
        category: 'Mutate',
        description: `Applies packaged components from ${project.Name} via Diff Preview & Undo.`,
        phonemes,
        phonologyRules,
        diachronicRules,
        orthographyRules,
        affixes,
        lexemes,
        writingSystemGlyphs: Object.keys(writingSystemGlyphs).length > 0 ? writingSystemGlyphs : undefined,
        writingSystemSettings,
        enablePackPhonoRules: selection.enablePackPhonoRulesOnInstall && phonoRules.length > 0,
        activateOrthographyRendererId:
          selection.activateOrthographyOnInstall && orthographyRenderers[0]
            ? orthographyRenderers[0].id
            : undefined,
        outputFileName: `${slug}-manifest.md`,
        outputContent: `# ${cleanName}\n\nSource Language: **${project.Name}**\n\nContents: ${summaryParts.join(', ') || 'Pipeline hooks only'}`,
      },
    ],
  };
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

export function syncSavedPluginPacksToEngine(
  packs?: readonly ClPluginPack[],
  jsPlugins?: readonly WebJsPluginSpec[]
): ClPluginPack[] {
  const activePacks = packs ? [...packs] : loadSavedPluginPacks();
  const activeJs = jsPlugins ? [...jsPlugins] : loadSavedJsPlugins();
  setCustomPluginPhonoRules(createPackPhonoRules(activePacks));
  setCustomPluginOrthographyModules(createPackOrthographyModules(activePacks, activeJs));
  setCustomPluginValidationRules(createPackValidationRules(activePacks, activeJs));
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('conlanger:plugins-changed'));
  }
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
  if (before.WritingSystem.cursiveBonding !== normalizedAfter.WritingSystem.cursiveBonding) {
    entries.push({
      category: 'Writing System',
      changeType: 'Modified',
      target: 'CursiveBonding',
      detail: `${before.WritingSystem.cursiveBonding} -> ${normalizedAfter.WritingSystem.cursiveBonding}`,
    });
  }
  if (before.WritingSystem.contextualVariants !== normalizedAfter.WritingSystem.contextualVariants) {
    entries.push({
      category: 'Writing System',
      changeType: 'Modified',
      target: 'ContextualVariants',
      detail: `${before.WritingSystem.contextualVariants} -> ${normalizedAfter.WritingSystem.contextualVariants}`,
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

  diffKeyed(
    'Featuric Rule',
    before.WritingSystem.featuricRules ?? [],
    normalizedAfter.WritingSystem.featuricRules ?? [],
    (fr) => fr.id,
    (fr) => fr.name || fr.id,
    (fr) => `${fr.targetGlyphId}|${fr.contextPosition}|${fr.appendSvgPath}|${fr.enabled}`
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
