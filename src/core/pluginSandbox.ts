import { DiagnosticIssue, LanguageProjectState } from './types';
import { PluginValidationRuleSpec, WordGenerator } from './languageEngine';
import type {
  ClPluginOrthographyRendererSpec,
  PluginArgumentDefinition,
  PluginOutputFile,
} from './plugins';

export interface WebJsPluginActionSpec {
  actionId: string;
  title: string;
  category: string;
  description: string;
  arguments: PluginArgumentDefinition[];
}

export interface WebJsPluginSpec {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  capabilities: string[];
  actions: WebJsPluginActionSpec[];
  orthographyRenderers?: ClPluginOrthographyRendererSpec[];
  validationRules?: PluginValidationRuleSpec[];
  script: string;
  updatedAt?: string;
}

export interface SandboxExecutionResult {
  success: boolean;
  message: string;
  outputFile?: PluginOutputFile;
  modifiedProject?: LanguageProjectState;
  changeSummary?: string;
}

export const DEFAULT_STARTER_JS_PLUGIN_SCRIPT = `// Conlang Builder Browser JS Plugin (runs inside an isolated Web Worker)
// Exported entry: async function runAction(actionId, project, args, helpers)
// Optional live validator: function validateProject(project, helpers) -> [{ severity, subsystem, message }]
// Return { success, message, outputFile?, modifiedProject?, changeSummary? }

function runAction(actionId, project, args, helpers) {
  if (actionId === 'lexicon-stats-report') {
    const posCounts = {};
    for (const lex of project.Lexemes || []) {
      posCounts[lex.Pos] = (posCounts[lex.Pos] || 0) + 1;
    }
    const lines = [
      '# ' + project.Name + ' — Custom JS Plugin Report',
      'Word Order: ' + project.WordOrder,
      'Phonemes: ' + (project.Phonemes || []).length,
      'Lexemes: ' + (project.Lexemes || []).length,
      'POS Breakdown: ' + JSON.stringify(posCounts),
      '',
      'Sample Generated Words:',
      ...(helpers.sampleWords || []).slice(0, 8).map((w) => '  - ' + w),
    ];
    return {
      success: true,
      message: 'Generated custom lexicon & phoneme report.',
      outputFile: {
        fileName: String(args.fileName || 'js-plugin-report.txt'),
        content: lines.join('\\n'),
      },
    };
  }

  if (actionId === 'tag-unmarked-proto') {
    const tag = String(args.eraLabel || 'Proto-Root');
    const next = structuredClone(project);
    let updated = 0;
    for (const lex of next.Lexemes || []) {
      if (!lex.ProtoUR || !lex.ProtoUR.trim()) {
        lex.ProtoUR = lex.UR;
        if (!lex.Etymology || !lex.Etymology.trim()) {
          lex.Etymology = tag;
        }
        updated++;
      }
    }
    return {
      success: true,
      message: updated > 0
        ? 'Backfilled ProtoUR on ' + updated + ' lexeme(s) for Diff Preview.'
        : 'All lexemes already have ProtoUR.',
      modifiedProject: updated > 0 ? next : undefined,
      changeSummary: updated > 0 ? 'Backfilled ProtoUR on ' + updated + ' lexeme(s)' : undefined,
    };
  }

  return { success: false, message: 'Unknown action: ' + actionId };
}

function validateProject(project) {
  const issues = [];
  const missingGloss = (project.Lexemes || []).filter((l) => !l.Gloss || !l.Gloss.trim());
  if (missingGloss.length > 0) {
    issues.push({
      severity: 'warning',
      subsystem: 'Plugin',
      message: missingGloss.length + ' lexeme(s) lack a gloss (checked by Etymology & Report JS Plugin).',
    });
  }
  return issues;
}
`;

export function createStarterWebJsPlugin(): WebJsPluginSpec {
  return {
    id: 'custom.js.etymology-helper',
    name: 'Etymology & Report Script (JS)',
    version: '1.0.0',
    author: 'Browser Studio',
    description:
      'Custom JavaScript plugin executed inside an isolated Web Worker with Diff Preview, Undo, and live Diagnostics Bar validation.',
    capabilities: ['OutputFiles', 'UnifiedProjectRead', 'UnifiedProjectWrite', 'ProjectValidator'],
    actions: [
      {
        actionId: 'lexicon-stats-report',
        title: 'Generate Custom Lexicon Report',
        category: 'Analyze',
        description: 'Writes a Markdown summary of lexicon POS counts and sample stems.',
        arguments: [
          {
            name: 'fileName',
            label: 'File name',
            type: 'string',
            defaultValue: 'js-plugin-report.txt',
            required: true,
            description: 'Report output filename.',
          },
        ],
      },
      {
        actionId: 'tag-unmarked-proto',
        title: 'Backfill Missing ProtoUR Forms',
        category: 'Mutate',
        description: 'Copies current UR to ProtoUR on lexemes lacking historical roots (staged for Diff Preview).',
        arguments: [
          {
            name: 'eraLabel',
            label: 'Etymology Label',
            type: 'string',
            defaultValue: 'Proto-Stage',
            required: true,
            description: 'Default etymology tag when empty.',
          },
        ],
      },
    ],
    script: DEFAULT_STARTER_JS_PLUGIN_SCRIPT,
    updatedAt: new Date().toLocaleTimeString(),
  };
}

function buildWorkerBootstrapSource(): string {
  return `
    self.onmessage = async function (event) {
      const { mode, script, actionId, project, args, sampleWords, pluginName } = event.data;
      try {
        const forbidden = 'const fetch = undefined, XMLHttpRequest = undefined, WebSocket = undefined, EventSource = undefined, importScripts = undefined, indexedDB = undefined;\\n';
        if (mode === 'validate') {
          const vRunner = new Function(
            'project',
            'helpers',
            '"use strict";\\n' +
            forbidden +
            script +
            '\\nif (typeof validateProject !== "function") { return []; }\\n' +
            'return validateProject(project, helpers);'
          );
          const rawIssues = await vRunner(project, { sampleWords: Array.isArray(sampleWords) ? sampleWords : [] });
          self.postMessage({ success: true, issues: Array.isArray(rawIssues) ? rawIssues : [] });
          return;
        }

        const runner = new Function(
          'actionId',
          'project',
          'args',
          'helpers',
          '"use strict";\\n' +
          forbidden +
          script +
          '\\nif (typeof runAction !== "function") { throw new Error("Plugin script must define function runAction(actionId, project, args, helpers)."); }\\n' +
          'return runAction(actionId, project, args, helpers);'
        );
        const helpers = {
          sampleWords: Array.isArray(sampleWords) ? sampleWords : [],
        };
        const raw = await runner(actionId, project, args || {}, helpers);
        if (!raw || typeof raw !== 'object') {
          self.postMessage({ success: false, message: 'Plugin must return an object { success, message, ... }.' });
          return;
        }
        const out = {
          success: Boolean(raw.success),
          message: String(raw.message || (raw.success ? 'Completed' : 'Failed')),
        };
        if (raw.outputFile && typeof raw.outputFile.content === 'string') {
          out.outputFile = {
            fileName: String(raw.outputFile.fileName || 'plugin-output.txt'),
            content: raw.outputFile.content,
            createdAt: new Date().toLocaleTimeString(),
            pluginName: pluginName || 'Custom JS Plugin',
          };
        }
        if (raw.modifiedProject && typeof raw.modifiedProject === 'object') {
          out.modifiedProject = raw.modifiedProject;
          if (typeof raw.changeSummary === 'string') {
            out.changeSummary = raw.changeSummary;
          }
        }
        self.postMessage(out);
      } catch (err) {
        self.postMessage({
          success: false,
          message: 'Worker script error: ' + (err && err.message ? err.message : String(err)),
          issues: [],
        });
      }
    };
  `;
}

export async function runWebJsPluginInSandbox(
  plugin: WebJsPluginSpec,
  actionId: string,
  project: LanguageProjectState,
  args: Record<string, string | number | boolean>,
  timeoutMs = 5000
): Promise<SandboxExecutionResult> {
  const clonedProject = JSON.parse(JSON.stringify(project)) as LanguageProjectState;
  const sampleWords =
    clonedProject.Phonemes.some((p) => p.type === 'C') &&
    clonedProject.Phonemes.some((p) => p.type === 'V')
      ? new WordGenerator(clonedProject).generateWords(25, 2)
      : [];

  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return runWebJsPluginDirectFallback(plugin, actionId, clonedProject, args, sampleWords);
  }

  return new Promise<SandboxExecutionResult>((resolve) => {
    const blob = new Blob([buildWorkerBootstrapSource()], { type: 'application/javascript' });
    const blobUrl = URL.createObjectURL(blob);
    const worker = new Worker(blobUrl);
    let settled = false;

    const cleanup = () => {
      try {
        worker.terminate();
      } catch {
        // ignore termination errors
      }
      URL.revokeObjectURL(blobUrl);
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        success: false,
        message: `Sandbox timed out after ${timeoutMs}ms (infinite loop protection).`,
      });
    }, timeoutMs);

    worker.onmessage = (ev: MessageEvent<SandboxExecutionResult>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(ev.data);
    };

    worker.onerror = (ev) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve({
        success: false,
        message: `Sandbox runtime error: ${ev.message || 'Unknown worker error'}`,
      });
    };

    worker.postMessage({
      mode: 'action',
      script: plugin.script,
      actionId,
      project: clonedProject,
      args,
      sampleWords,
      pluginName: plugin.name,
    });
  });
}

function normalizeWorkerIssues(rawIssues: unknown, pluginName: string): DiagnosticIssue[] {
  if (!Array.isArray(rawIssues)) return [];
  const validSubsystems = new Set<DiagnosticIssue['subsystem']>([
    'Phonology',
    'Morphology',
    'Syntax',
    'Orthography',
    'Phonotactics',
    'WritingSystem',
    'Plugin',
  ]);
  const out: DiagnosticIssue[] = [];
  for (const item of rawIssues) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const msg = typeof rec.message === 'string' ? rec.message.trim() : '';
    if (!msg) continue;
    const sevRaw = typeof rec.severity === 'string' ? rec.severity.toLowerCase() : 'warning';
    const severity: 'error' | 'warning' = sevRaw === 'error' ? 'error' : 'warning';
    const subRaw = typeof rec.subsystem === 'string' ? (rec.subsystem as DiagnosticIssue['subsystem']) : 'Plugin';
    const subsystem = validSubsystems.has(subRaw) ? subRaw : 'Plugin';
    out.push({
      severity,
      subsystem,
      message: msg.includes(pluginName) ? msg : `${msg}`,
    });
  }
  return out;
}

export async function runWebJsValidatorInSandbox(
  plugin: WebJsPluginSpec,
  project: LanguageProjectState,
  timeoutMs = 2000
): Promise<DiagnosticIssue[]> {
  if (!/\bvalidateProject\b/.test(plugin.script)) {
    return [];
  }
  const clonedProject = JSON.parse(JSON.stringify(project)) as LanguageProjectState;

  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    try {
      const fn = new Function(
        'project',
        'helpers',
        `"use strict";\n${plugin.script}\nif (typeof validateProject !== "function") { return []; }\nreturn validateProject(project, helpers);`
      );
      const raw = await fn(clonedProject, { sampleWords: [] });
      return normalizeWorkerIssues(raw, plugin.name);
    } catch (err) {
      return [
        {
          severity: 'warning',
          subsystem: 'Plugin',
          message: `${plugin.name} validator error: ${err instanceof Error ? err.message : String(err)}`,
        },
      ];
    }
  }

  return new Promise<DiagnosticIssue[]>((resolve) => {
    const blob = new Blob([buildWorkerBootstrapSource()], { type: 'application/javascript' });
    const blobUrl = URL.createObjectURL(blob);
    const worker = new Worker(blobUrl);
    let settled = false;

    const cleanup = () => {
      try {
        worker.terminate();
      } catch {
        // ignore termination errors
      }
      URL.revokeObjectURL(blobUrl);
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve([
        {
          severity: 'warning',
          subsystem: 'Plugin',
          message: `${plugin.name} live validator timed out after ${timeoutMs}ms.`,
        },
      ]);
    }, timeoutMs);

    worker.onmessage = (ev: MessageEvent<{ success?: boolean; issues?: unknown; message?: string }>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      if (ev.data?.success === false && ev.data?.message) {
        resolve([
          {
            severity: 'warning',
            subsystem: 'Plugin',
            message: `${plugin.name} validator error: ${ev.data.message}`,
          },
        ]);
        return;
      }
      resolve(normalizeWorkerIssues(ev.data?.issues, plugin.name));
    };

    worker.onerror = (ev) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve([
        {
          severity: 'warning',
          subsystem: 'Plugin',
          message: `${plugin.name} validator error: ${ev.message || 'Worker error'}`,
        },
      ]);
    };

    worker.postMessage({
      mode: 'validate',
      script: plugin.script,
      project: clonedProject,
      sampleWords: [],
      pluginName: plugin.name,
    });
  });
}

async function runWebJsPluginDirectFallback(
  plugin: WebJsPluginSpec,
  actionId: string,
  project: LanguageProjectState,
  args: Record<string, string | number | boolean>,
  sampleWords: string[]
): Promise<SandboxExecutionResult> {
  try {
    const fn = new Function(
      'actionId',
      'project',
      'args',
      'helpers',
      `"use strict";\n${plugin.script}\nif (typeof runAction !== "function") { throw new Error("Plugin script must define function runAction(actionId, project, args, helpers)."); }\nreturn runAction(actionId, project, args, helpers);`
    );
    const raw = (await fn(actionId, project, args, { sampleWords })) as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') {
      return { success: false, message: 'Plugin must return an object { success, message, ... }.' };
    }
    const outFileRaw = raw.outputFile as { fileName?: unknown; content?: unknown } | undefined;
    return {
      success: Boolean(raw.success),
      message: String(raw.message ?? (raw.success ? 'Completed' : 'Failed')),
      outputFile:
        outFileRaw && typeof outFileRaw.content === 'string'
          ? {
              fileName: String(outFileRaw.fileName ?? 'plugin-output.txt'),
              content: outFileRaw.content,
              createdAt: new Date().toLocaleTimeString(),
              pluginName: plugin.name,
            }
          : undefined,
      modifiedProject:
        raw.modifiedProject && typeof raw.modifiedProject === 'object'
          ? (raw.modifiedProject as LanguageProjectState)
          : undefined,
      changeSummary: typeof raw.changeSummary === 'string' ? raw.changeSummary : undefined,
    };
  } catch (err) {
    return {
      success: false,
      message: `Script error: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
