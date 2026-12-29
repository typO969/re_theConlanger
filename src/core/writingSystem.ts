import {
  AnchorPoint,
  FeaturicAssemblyRule,
  FlowDirection,
  GlyphDefinition,
  GraphemeToken,
  WritingSystemConfig,
} from './types';

export interface ShapedGlyph {
  index: number;
  token: GraphemeToken;
  x: number;
  y: number;
  svgPath: string;
  extraPaths: string[];
  enteringWorld: AnchorPoint;
  exitingWorld: AnchorPoint;
  variantUsed: 'isolated' | 'initial' | 'medial' | 'final';
  appliedFeatures: string[];
}

export interface ShapingTraceEntry {
  step: number;
  tokenId: string;
  variant: string;
  anchorMode: string;
  position: string;
}

export interface ShapingResult {
  glyphs: ShapedGlyph[];
  trace: ShapingTraceEntry[];
  bounds: { width: number; height: number };
}

function g(
  id: string,
  label: string,
  svgPath: string,
  opts?: Partial<GlyphDefinition>
): GlyphDefinition {
  return {
    id,
    label,
    svgPath,
    enteringAnchor: opts?.enteringAnchor ?? { x: 15, y: 55 },
    exitingAnchor: opts?.exitingAnchor ?? { x: 85, y: 55 },
    advanceWidth: opts?.advanceWidth ?? 72,
    advanceHeight: opts?.advanceHeight ?? 76,
    ...(opts?.initialPath ? { initialPath: opts.initialPath } : {}),
    ...(opts?.medialPath ? { medialPath: opts.medialPath } : {}),
    ...(opts?.finalPath ? { finalPath: opts.finalPath } : {}),
  };
}

// Clean geometric 100x100 glyph paths with natural #entering (left/top) & #exiting (right/bottom) anchors
const DEFAULT_GLYPHS: Record<string, GlyphDefinition> = {
  a: g('a', 'a', 'M 15 55 C 15 30, 55 25, 65 45 L 65 70 C 65 75, 80 75, 85 55', { advanceWidth: 75 }),
  b: g('b', 'b', 'M 15 55 L 30 16 L 30 72 C 68 72, 72 34, 30 44 M 64 58 L 85 55'),
  c: g('c', 'c', 'M 15 55 C 35 30, 70 28, 72 38 M 36 45 C 25 68, 65 72, 85 55', { advanceWidth: 70 }),
  d: g('d', 'd', 'M 15 55 C 22 34, 64 34, 64 56 C 64 74, 24 74, 30 50 M 64 16 L 64 72 L 85 55'),
  e: g('e', 'e', 'M 15 55 L 70 50 C 75 30, 35 25, 30 50 C 25 75, 70 75, 85 55', { advanceWidth: 75 }),
  f: g('f', 'f', 'M 15 55 C 35 35, 50 15, 65 18 L 45 85 M 28 45 L 85 55', { advanceHeight: 80 }),
  g: g('g', 'g', 'M 15 55 C 22 32, 62 32, 62 52 C 62 70, 26 70, 26 52 M 62 38 L 62 82 C 62 92, 32 92, 28 80 L 85 55', { advanceHeight: 82 }),
  h: g('h', 'h', 'M 15 55 L 28 16 L 28 72 M 28 48 C 44 28, 66 32, 66 68 L 85 55'),
  i: g('i', 'i', 'M 15 55 C 35 55, 45 30, 50 25 C 50 45, 55 70, 85 55 M 48 12 A 4 4 0 1 0 56 12 A 4 4 0 1 0 48 12', { advanceWidth: 65 }),
  j: g('j', 'j', 'M 15 55 L 54 34 L 54 80 C 54 92, 28 92, 24 80 M 50 14 A 4 4 0 1 0 58 14 A 4 4 0 1 0 50 14 M 54 56 L 85 55', { advanceWidth: 66, advanceHeight: 82 }),
  k: g('k', 'k', 'M 15 55 L 35 15 L 35 72 M 66 30 L 35 52 L 85 55', { advanceWidth: 75 }),
  l: g('l', 'l', 'M 15 55 C 35 45, 55 12, 48 12 C 40 12, 42 70, 85 55', { advanceWidth: 68 }),
  m: g('m', 'm', 'M 15 55 L 25 32 L 35 65 L 50 32 L 62 65 L 85 55', { advanceWidth: 78 }),
  n: g('n', 'n', 'M 15 55 L 32 30 L 34 68 M 34 45 C 48 25, 65 28, 66 65 L 85 55', { advanceWidth: 75 }),
  o: g('o', 'o', 'M 15 55 C 25 35, 65 30, 65 52 C 65 72, 30 72, 30 52 C 30 42, 60 55, 85 55', { advanceWidth: 75 }),
  p: g('p', 'p', 'M 15 55 L 35 28 L 35 88 M 35 38 C 68 25, 72 60, 35 58 L 85 55', { advanceWidth: 75, advanceHeight: 80 }),
  q: g('q', 'q', 'M 15 55 C 24 32, 64 32, 64 52 C 64 70, 26 70, 26 52 M 64 36 L 64 88 L 85 55', { advanceHeight: 82 }),
  r: g('r', 'r', 'M 15 55 L 35 30 L 35 68 M 35 44 C 48 28, 65 28, 70 40 L 85 55', { advanceWidth: 70 }),
  s: g('s', 's', 'M 15 55 L 42 30 C 65 38, 25 62, 55 70 L 85 55', { advanceWidth: 70 }),
  sh: g('sh', 'sh (ʃ)', 'M 15 55 C 30 22, 48 22, 52 55 C 56 80, 72 80, 85 55 M 32 18 L 68 18', { advanceWidth: 78 }),
  t: g('t', 't', 'M 15 55 L 45 15 L 48 68 C 52 74, 72 70, 85 55 M 28 32 L 66 32', { advanceWidth: 70 }),
  u: g('u', 'u', 'M 15 55 L 32 30 L 35 65 C 40 72, 62 72, 65 30 L 68 65 L 85 55', { advanceWidth: 75 }),
  v: g('v', 'v', 'M 15 55 L 30 32 L 50 70 L 68 32 L 85 55', { advanceWidth: 70 }),
  w: g('w', 'w', 'M 15 55 L 24 32 L 36 70 L 50 40 L 64 70 L 74 32 L 85 55', { advanceWidth: 78 }),
  x: g('x', 'x', 'M 15 55 L 32 30 L 68 70 M 68 30 L 32 70 L 85 55', { advanceWidth: 72 }),
  y: g('y', 'y', 'M 15 55 L 30 32 L 48 62 M 68 32 L 42 88 L 85 55', { advanceHeight: 82 }),
  z: g('z', 'z', 'M 15 55 L 32 32 L 66 32 L 32 68 L 85 55', { advanceWidth: 75 }),
  "'": g("'", "'", 'M 15 55 M 48 16 C 54 24, 52 34, 44 38 M 60 55 L 85 55', { advanceWidth: 42 }),
  '-': g('-', '-', 'M 15 55 L 32 55 M 36 52 L 64 52 M 68 55 L 85 55', { advanceWidth: 48 }),
};

function createLatinPrintGlyphs(): Record<string, GlyphDefinition> {
  const glyphs = structuredClone(DEFAULT_GLYPHS);
  // Crisp, readable print paths (without forced baseline tail connectors when unbonded)
  glyphs.a = g('a', 'a', 'M 32 38 C 46 28, 66 32, 66 52 L 66 72 M 66 50 C 30 48, 28 74, 66 70');
  glyphs.b = g('b', 'b', 'M 30 16 L 30 72 M 30 44 C 72 34, 72 74, 30 70');
  glyphs.c = g('c', 'c', 'M 68 38 C 30 26, 28 76, 68 64');
  glyphs.d = g('d', 'd', 'M 66 16 L 66 72 M 66 44 C 24 34, 24 74, 66 70');
  glyphs.e = g('e', 'e', 'M 30 52 L 68 52 C 70 30, 30 28, 30 52 C 30 74, 62 74, 68 64');
  glyphs.f = g('f', 'f', 'M 64 20 C 48 14, 42 22, 42 74 M 28 42 L 62 42');
  glyphs.g = g('g', 'g', 'M 66 36 C 28 28, 28 70, 66 62 M 66 34 L 66 80 C 66 94, 32 94, 28 80', { advanceHeight: 84 });
  glyphs.h = g('h', 'h', 'M 30 16 L 30 72 M 30 48 C 42 32, 68 32, 68 72');
  glyphs.i = g('i', 'i', 'M 50 34 L 50 72 M 46 16 A 4 4 0 1 0 54 16 A 4 4 0 1 0 46 16', { advanceWidth: 52 });
  glyphs.j = g('j', 'j', 'M 54 34 L 54 80 C 54 94, 30 92, 26 80 M 50 16 A 4 4 0 1 0 58 16 A 4 4 0 1 0 50 16', { advanceWidth: 56, advanceHeight: 84 });
  glyphs.k = g('k', 'k', 'M 32 16 L 32 72 M 68 34 L 32 54 L 68 72');
  glyphs.l = g('l', 'l', 'M 48 16 L 48 68 C 48 74, 58 74, 62 70', { advanceWidth: 52 });
  glyphs.m = g('m', 'm', 'M 22 72 L 22 36 C 34 28, 48 34, 48 72 M 48 44 C 58 28, 74 34, 74 72', { advanceWidth: 78 });
  glyphs.n = g('n', 'n', 'M 30 34 L 30 72 M 30 46 C 44 28, 68 32, 68 72');
  glyphs.o = g('o', 'o', 'M 50 32 C 74 32, 74 72, 50 72 C 26 72, 26 32, 50 32');
  glyphs.p = g('p', 'p', 'M 32 34 L 32 90 M 32 42 C 72 30, 72 72, 32 68', { advanceHeight: 84 });
  glyphs.q = g('q', 'q', 'M 66 36 C 28 28, 28 72, 66 66 M 66 34 L 66 90', { advanceHeight: 84 });
  glyphs.r = g('r', 'r', 'M 34 34 L 34 72 M 34 46 C 44 30, 64 30, 68 38', { advanceWidth: 64 });
  glyphs.s = g('s', 's', 'M 64 38 C 36 26, 26 48, 50 52 C 74 56, 62 78, 30 66', { advanceWidth: 68 });
  glyphs.t = g('t', 't', 'M 46 18 L 46 68 C 46 74, 60 74, 66 68 M 30 34 L 64 34', { advanceWidth: 64 });
  glyphs.u = g('u', 'u', 'M 30 34 L 30 62 C 30 76, 66 76, 66 62 L 66 34');
  glyphs.v = g('v', 'v', 'M 28 34 L 50 72 L 72 34', { advanceWidth: 68 });
  glyphs.w = g('w', 'w', 'M 20 34 L 34 72 L 50 42 L 66 72 L 80 34', { advanceWidth: 78 });
  glyphs.x = g('x', 'x', 'M 28 34 L 70 72 M 70 34 L 28 72', { advanceWidth: 68 });
  glyphs.y = g('y', 'y', 'M 28 34 L 50 66 M 70 34 L 38 90', { advanceHeight: 84 });
  glyphs.z = g('z', 'z', 'M 28 34 L 70 34 L 28 72 L 70 72', { advanceWidth: 68 });
  glyphs["'"] = g("'", "'", 'M 48 16 C 54 24, 52 34, 44 38', { advanceWidth: 34 });
  glyphs['-'] = g('-', '-', 'M 30 52 L 70 52', { advanceWidth: 46 });
  // Digraphs shared across Latin presets
  glyphs.ch = g('ch', 'ch', 'M 44 38 C 18 28, 18 74, 44 66 M 56 18 L 56 72 M 56 48 C 68 34, 84 36, 84 72', { advanceWidth: 82 });
  glyphs.sh = g('sh', 'sh', 'M 44 38 C 20 30, 18 48, 34 52 C 50 56, 42 74, 20 66 M 58 18 L 58 72 M 58 48 C 70 34, 86 36, 86 72', { advanceWidth: 84 });
  glyphs.th = g('th', 'th', 'M 32 20 L 32 70 M 20 36 L 44 36 M 56 18 L 56 72 M 56 48 C 68 34, 84 36, 84 72', { advanceWidth: 82 });
  glyphs.ng = g('ng', 'ng', 'M 20 72 L 20 36 C 32 28, 46 34, 46 72 M 80 38 C 54 30, 54 68, 80 62 M 80 34 L 80 82 C 80 92, 54 92, 52 82', { advanceWidth: 84 });
  glyphs.ee = g('ee', 'ee', 'M 18 52 L 44 52 C 46 34, 18 32, 18 52 C 18 72, 40 72, 44 64 M 56 52 L 82 52 C 84 34, 56 32, 56 52 C 56 72, 78 72, 82 64', { advanceWidth: 84 });
  glyphs.oo = g('oo', 'oo', 'M 32 34 C 48 34, 48 70, 32 70 C 16 70, 16 34, 32 34 M 68 34 C 84 34, 84 70, 68 70 C 52 70, 52 34, 68 34', { advanceWidth: 84 });
  return glyphs;
}

function createSpanishWritingSystem(): WritingSystemConfig {
  const glyphs = structuredClone(DEFAULT_GLYPHS);
  // Add Spanish-specific letters & Romance cursive forms
  glyphs.b = g('b', 'b', 'M 15 55 L 30 16 L 30 70 C 66 70, 68 36, 30 44 L 85 55');
  glyphs.d = g('d', 'd', 'M 15 55 C 24 34, 62 34, 62 56 C 62 72, 24 72, 30 50 M 62 16 L 62 70 L 85 55');
  glyphs.f = g('f', 'f', 'M 15 55 C 35 35, 50 15, 65 18 L 45 85 M 28 45 L 85 55');
  glyphs.g = g('g', 'g', 'M 15 55 C 22 34, 60 34, 60 54 C 60 70, 26 70, 26 52 M 60 36 L 60 82 C 60 92, 32 92, 28 80 L 85 55');
  glyphs.h = g('h', 'h', 'M 15 55 L 28 16 L 28 70 M 28 48 C 44 30, 64 34, 66 68 L 85 55');
  glyphs.ñ = g('ñ', 'ñ', 'M 15 55 L 32 30 L 34 68 M 34 45 C 48 25, 65 28, 66 65 L 85 55 M 28 18 Q 42 10, 50 18 Q 58 26, 72 18', { advanceWidth: 75 });
  glyphs.á = g('á', 'á', `${glyphs.a.svgPath} M 42 20 L 62 10`, { advanceWidth: 75 });
  glyphs.é = g('é', 'é', `${glyphs.e.svgPath} M 42 20 L 62 10`, { advanceWidth: 75 });
  glyphs.í = g('í', 'í', 'M 15 55 C 35 55, 45 30, 50 25 C 50 45, 55 70, 85 55 M 44 18 L 62 8', { advanceWidth: 65 });
  glyphs.ó = g('ó', 'ó', `${glyphs.o.svgPath} M 42 20 L 62 10`, { advanceWidth: 75 });
  glyphs.ú = g('ú', 'ú', `${glyphs.u.svgPath} M 42 20 L 62 10`, { advanceWidth: 75 });
  glyphs.ü = g('ü', 'ü', `${glyphs.u.svgPath} M 36 16 A 3 3 0 1 0 42 16 A 3 3 0 1 0 36 16 M 56 16 A 3 3 0 1 0 62 16 A 3 3 0 1 0 56 16`, { advanceWidth: 75 });
  glyphs.ll = g('ll', 'll', 'M 15 55 C 28 45, 40 14, 34 14 C 28 14, 30 68, 52 55 C 62 45, 72 14, 66 14 C 60 14, 62 68, 85 55', { advanceWidth: 78 });
  glyphs.rr = g('rr', 'rr', 'M 15 55 L 26 32 L 26 68 M 26 44 C 36 30, 48 30, 50 55 L 58 32 L 58 68 M 58 44 C 68 30, 78 30, 85 55', { advanceWidth: 78 });
  glyphs.ch = g('ch', 'ch', 'M 15 55 C 30 34, 48 34, 46 46 C 30 48, 28 70, 52 58 L 58 18 L 58 70 M 58 48 C 68 34, 78 36, 85 55', { advanceWidth: 80 });

  return {
    name: 'Romance Calligraphic Cursive (Español)',
    flowDirection: 'LTR',
    cursiveBonding: true,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 3,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [
      {
        id: 'spanish-final-sweep',
        name: 'Word-Final Romance Flourish',
        targetGlyphId: '*',
        contextPosition: 'final',
        appendSvgPath: 'M 80 50 Q 94 36 90 68',
        offsetX: 0,
        offsetY: 0,
        enabled: true,
      },
    ],
  };
}

function createGermanWritingSystem(): WritingSystemConfig {
  const glyphs = createLatinPrintGlyphs();
  // Angular Fraktur-inspired accents & German letters (ä, ö, ü, ß, sch)
  glyphs.a = g('a', 'a', 'M 32 38 L 50 28 L 66 38 L 66 72 M 66 48 L 32 54 L 32 72 L 66 68');
  glyphs.e = g('e', 'e', 'M 30 52 L 68 48 L 62 32 L 34 32 L 30 52 L 34 72 L 66 66');
  glyphs.h = g('h', 'h', 'M 30 16 L 30 72 M 30 46 L 52 32 L 68 42 L 64 74');
  glyphs.k = g('k', 'k', 'M 32 16 L 32 72 M 68 32 L 32 52 L 68 72 M 26 20 L 40 16');
  glyphs.s = g('s', 's', 'M 64 36 L 38 30 L 32 46 L 64 56 L 58 72 L 30 66', { advanceWidth: 68 });
  glyphs.ä = g('ä', 'ä', `${glyphs.a.svgPath} M 36 16 L 42 20 L 36 24 L 30 20 M 60 16 L 66 20 L 60 24 L 54 20`);
  glyphs.ö = g('ö', 'ö', `${glyphs.o.svgPath} M 36 16 L 42 20 L 36 24 L 30 20 M 60 16 L 66 20 L 60 24 L 54 20`);
  glyphs.ü = g('ü', 'ü', `${glyphs.u.svgPath} M 36 16 L 42 20 L 36 24 L 30 20 M 60 16 L 66 20 L 60 24 L 54 20`);
  glyphs.ß = g('ß', 'ß', 'M 30 82 L 30 26 C 34 14, 68 14, 64 34 L 46 44 C 74 48, 74 74, 42 70', { advanceWidth: 72, advanceHeight: 82 });
  glyphs.sch = g('sch', 'sch', 'M 34 36 L 16 32 L 14 48 L 34 56 L 26 70 M 58 38 L 40 34 L 40 68 L 58 66 M 68 18 L 68 72 M 68 46 L 86 36 L 86 72', { advanceWidth: 88 });
  glyphs.pf = g('pf', 'pf', 'M 20 34 L 20 88 M 20 40 L 46 34 L 46 64 L 20 64 M 78 20 L 62 18 L 62 78 M 50 42 L 78 42', { advanceWidth: 84 });

  return {
    name: 'Geometric Fraktur-Latin (Deutsch)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [
      {
        id: 'fraktur-initial-crest',
        name: 'Initial Blackletter Crest',
        targetGlyphId: '*',
        contextPosition: 'initial',
        appendSvgPath: 'M 14 26 L 26 16 L 34 22',
        offsetX: 0,
        offsetY: 0,
        enabled: true,
      },
    ],
  };
}

function createMandarinWritingSystem(): WritingSystemConfig {
  const glyphs: Record<string, GlyphDefinition> = {};
  const vg = (id: string, label: string, svgPath: string) =>
    g(id, label, svgPath, {
      enteringAnchor: { x: 50, y: 10 },
      exitingAnchor: { x: 50, y: 90 },
      advanceWidth: 76,
      advanceHeight: 80,
    });

  // Square Sinographic / brush-stroke blocks with vertical top-to-bottom anchors
  const baseCons: Array<[string, string]> = [
    ['b', 'M 24 26 L 76 26 L 72 74 L 28 74 L 24 26 M 50 18 L 50 82'],
    ['p', 'M 24 24 L 76 24 M 36 24 L 36 78 M 64 24 L 64 78 M 22 52 L 78 52'],
    ['m', 'M 22 24 L 78 24 M 28 24 L 28 78 M 50 24 L 50 78 M 72 24 L 72 78'],
    ['f', 'M 24 28 L 76 28 M 50 18 L 50 82 M 26 54 L 74 54'],
    ['d', 'M 24 26 L 76 26 M 50 18 L 50 80 L 38 72'],
    ['t', 'M 20 38 L 80 38 M 50 16 L 50 82 M 28 60 L 72 78'],
    ['n', 'M 28 24 L 28 78 M 28 46 L 72 46 L 72 78'],
    ['l', 'M 34 20 L 34 76 M 66 20 L 66 80 L 54 70'],
    ['g', 'M 26 24 L 74 24 M 50 24 L 32 76 M 44 50 L 74 50 L 74 78'],
    ['k', 'M 28 22 L 28 80 M 28 48 L 72 26 M 46 42 L 76 78'],
    ['h', 'M 22 28 L 78 28 M 36 28 L 28 78 M 64 28 L 74 78 M 28 56 L 72 56'],
    ['j', 'M 26 28 L 74 28 M 50 18 L 50 78 C 50 86, 32 84, 28 74'],
    ['q', 'M 24 26 L 76 26 L 70 64 M 50 18 L 50 82 M 26 52 L 74 52'],
    ['x', 'M 26 28 L 74 76 M 74 28 L 26 76 M 24 52 L 76 52'],
    ['zh', 'M 24 24 L 76 24 L 76 52 L 24 52 L 24 78 L 76 78 M 50 16 L 50 84'],
    ['ch', 'M 22 32 L 78 32 M 36 20 L 36 74 M 64 20 L 64 74 M 24 68 L 76 68'],
    ['sh', 'M 24 22 L 24 78 M 50 22 L 50 78 M 76 22 L 76 78 M 22 76 L 78 76'],
    ['r', 'M 28 24 L 72 24 L 72 76 L 28 76 L 28 24 M 28 50 L 72 50'],
    ['z', 'M 26 26 L 74 26 L 26 74 L 74 74'],
    ['c', 'M 26 28 L 74 28 L 70 74 L 26 74'],
    ['s', 'M 32 24 L 72 24 L 50 52 L 74 78 L 28 78'],
    ['w', 'M 22 28 L 40 76 L 50 44 L 60 76 L 78 28'],
    ['y', 'M 26 24 L 50 52 M 74 24 L 50 52 L 50 82'],
  ];
  for (const [id, path] of baseCons) glyphs[id] = vg(id, id, path);

  const toneMarks: Record<string, string> = {
    '': '',
    '1': 'M 30 14 L 70 14',
    '2': 'M 34 18 L 68 10',
    '3': 'M 32 10 L 50 20 L 68 10',
    '4': 'M 32 10 L 68 18',
  };
  const baseVowels: Array<[string, string, Array<[string, string]>]> = [
    ['a', 'M 28 32 L 72 32 M 50 24 L 50 80 M 24 58 L 76 58', [['a', ''], ['ā', '1'], ['á', '2'], ['ǎ', '3'], ['à', '4']]],
    ['o', 'M 30 30 L 70 30 L 70 74 L 30 74 L 30 30', [['o', ''], ['ō', '1'], ['ó', '2'], ['ǒ', '3'], ['ò', '4']]],
    ['e', 'M 26 32 L 74 32 M 26 52 L 70 52 M 26 74 L 74 74 M 36 32 L 36 74', [['e', ''], ['ē', '1'], ['é', '2'], ['ě', '3'], ['è', '4']]],
    ['i', 'M 50 24 L 50 80 M 30 78 L 70 78', [['i', ''], ['ī', '1'], ['í', '2'], ['ǐ', '3'], ['ì', '4']]],
    ['u', 'M 28 32 L 28 74 L 72 74 L 72 32', [['u', ''], ['ū', '1'], ['ú', '2'], ['ǔ', '3'], ['ù', '4']]],
  ];
  for (const [, basePath, forms] of baseVowels) {
    for (const [charId, tone] of forms) {
      const mark = toneMarks[tone];
      glyphs[charId] = vg(charId, charId, mark ? `${basePath} ${mark}` : basePath);
    }
  }
  glyphs.ü = vg('ü', 'ü', 'M 28 32 L 28 74 L 72 74 L 72 32 M 38 20 A 3 3 0 1 0 44 20 A 3 3 0 1 0 38 20 M 56 20 A 3 3 0 1 0 62 20 A 3 3 0 1 0 56 20');
  glyphs.ɤ = vg('ɤ', 'ɤ', 'M 26 32 L 74 32 M 26 52 L 70 52 M 26 74 L 74 74');
  glyphs['-'] = vg('-', '-', 'M 50 28 L 50 72');

  return {
    name: 'Vertical Sinographic Grid (普通话)',
    flowDirection: 'TTB_RTL',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 8,
    lineSpacing: 86,
    wrapLimit: 380,
    glyphs,
    featuricRules: [
      {
        id: 'sinographic-hook',
        name: 'Brush Hook Terminal',
        targetGlyphId: '*',
        contextPosition: 'final',
        appendSvgPath: 'M 72 74 L 84 64',
        offsetX: 0,
        offsetY: 0,
        enabled: true,
      },
    ],
  };
}

function createArabicWritingSystem(): WritingSystemConfig {
  const glyphs: Record<string, GlyphDefinition> = {};
  const ar = (
    id: string,
    label: string,
    iso: string,
    init?: string,
    med?: string,
    fin?: string
  ) =>
    g(id, label, iso, {
      initialPath: init,
      medialPath: med,
      finalPath: fin,
      enteringAnchor: { x: 15, y: 58 },
      exitingAnchor: { x: 85, y: 58 },
      advanceWidth: 70,
      advanceHeight: 80,
    });

  glyphs.a = ar('a', 'ا (a)', 'M 50 14 L 50 72', 'M 50 14 L 50 72', 'M 50 14 L 50 58 L 85 58', 'M 50 14 L 50 58 L 85 58');
  glyphs.aa = ar('aa', 'آ (aa)', 'M 50 16 L 50 74 M 36 10 Q 50 4 64 10', undefined, 'M 50 16 L 50 58 L 85 58', 'M 50 16 L 50 58 L 85 58');
  glyphs.b = ar(
    'b',
    'ب (b)',
    'M 22 44 C 22 72, 78 72, 78 44 M 48 80 A 3 3 0 1 0 54 80 A 3 3 0 1 0 48 80',
    'M 15 58 L 58 58 L 62 36 M 56 76 A 3 3 0 1 0 62 76 A 3 3 0 1 0 56 76',
    'M 15 58 L 50 58 L 52 38 L 54 58 L 85 58 M 48 76 A 3 3 0 1 0 54 76 A 3 3 0 1 0 48 76',
    'M 20 44 C 22 72, 72 72, 74 58 L 85 58 M 48 80 A 3 3 0 1 0 54 80 A 3 3 0 1 0 48 80'
  );
  glyphs.t = ar(
    't',
    'ت (t)',
    'M 22 44 C 22 72, 78 72, 78 44 M 40 34 A 3 3 0 1 0 46 34 A 3 3 0 1 0 40 34 M 54 34 A 3 3 0 1 0 60 34 A 3 3 0 1 0 54 34',
    'M 15 58 L 58 58 L 62 36 M 52 24 A 3 3 0 1 0 58 24 A 3 3 0 1 0 52 24 M 64 24 A 3 3 0 1 0 70 24 A 3 3 0 1 0 64 24',
    'M 15 58 L 50 58 L 52 38 L 54 58 L 85 58 M 44 26 A 3 3 0 1 0 50 26 A 3 3 0 1 0 44 26 M 56 26 A 3 3 0 1 0 62 26 A 3 3 0 1 0 56 26',
    'M 20 44 C 22 72, 72 72, 74 58 L 85 58 M 40 34 A 3 3 0 1 0 46 34 A 3 3 0 1 0 40 34 M 54 34 A 3 3 0 1 0 60 34 A 3 3 0 1 0 54 34'
  );
  glyphs.th = ar(
    'th',
    'ث (th)',
    'M 22 44 C 22 72, 78 72, 78 44 M 40 36 A 3 3 0 1 0 46 36 A 3 3 0 1 0 40 36 M 54 36 A 3 3 0 1 0 60 36 A 3 3 0 1 0 54 36 M 47 26 A 3 3 0 1 0 53 26 A 3 3 0 1 0 47 26'
  );
  glyphs.j = ar(
    'j',
    'ج (j)',
    'M 34 32 L 72 32 C 30 48, 28 84, 72 78 M 48 56 A 3 3 0 1 0 54 56 A 3 3 0 1 0 48 56',
    'M 15 58 L 48 58 L 68 38 L 40 38 M 48 72 A 3 3 0 1 0 54 72 A 3 3 0 1 0 48 72',
    'M 15 58 L 85 58 M 42 42 L 66 42 L 46 58 M 48 72 A 3 3 0 1 0 54 72 A 3 3 0 1 0 48 72'
  );
  glyphs.h = ar('h', 'ح/ه (h)', 'M 36 32 L 72 32 C 30 48, 28 84, 72 78', 'M 15 58 L 52 58 L 68 38 L 40 38', 'M 15 58 L 85 58 M 42 42 L 66 42 L 46 58');
  glyphs.kh = ar('kh', 'خ (kh)', 'M 36 36 L 72 36 C 30 50, 28 84, 72 78 M 50 20 A 3 3 0 1 0 56 20 A 3 3 0 1 0 50 20', 'M 15 58 L 52 58 L 68 38 L 40 38 M 50 22 A 3 3 0 1 0 56 22 A 3 3 0 1 0 50 22');
  glyphs.d = ar('d', 'د (d)', 'M 42 32 L 66 56 L 34 68', undefined, 'M 44 36 L 66 58 L 85 58', 'M 44 36 L 66 58 L 85 58');
  glyphs.dh = ar('dh', 'ذ (dh)', 'M 42 34 L 66 56 L 34 68 M 48 20 A 3 3 0 1 0 54 20 A 3 3 0 1 0 48 20');
  glyphs.r = ar('r', 'ر (r)', 'M 62 42 C 62 66, 44 82, 26 84', undefined, 'M 85 58 L 64 58 C 56 76, 40 84, 24 84', 'M 85 58 L 64 58 C 56 76, 40 84, 24 84');
  glyphs.z = ar('z', 'ز (z)', 'M 62 42 C 62 66, 44 82, 26 84 M 56 24 A 3 3 0 1 0 62 24 A 3 3 0 1 0 56 24');
  glyphs.s = ar(
    's',
    'س (s)',
    'M 78 42 L 72 56 L 62 42 L 56 56 L 46 42 C 42 74, 20 74, 20 50',
    'M 15 58 L 46 58 L 54 40 L 62 58 L 70 40 L 78 58',
    'M 15 58 L 42 58 L 50 40 L 58 58 L 66 40 L 74 58 L 85 58'
  );
  glyphs.sh = ar(
    'sh',
    'ش (sh)',
    'M 78 42 L 72 56 L 62 42 L 56 56 L 46 42 C 42 74, 20 74, 20 50 M 54 24 A 3 3 0 1 0 60 24 A 3 3 0 1 0 54 24 M 68 24 A 3 3 0 1 0 74 24 A 3 3 0 1 0 68 24 M 61 14 A 3 3 0 1 0 67 14 A 3 3 0 1 0 61 14'
  );
  glyphs.gh = ar('gh', 'غ (gh)', 'M 66 36 C 46 30, 44 48, 66 52 C 30 62, 32 88, 72 82 M 52 20 A 3 3 0 1 0 58 20 A 3 3 0 1 0 52 20');
  glyphs.f = ar('f', 'ف (f)', 'M 68 38 C 52 28, 48 52, 68 50 L 72 64 C 50 72, 24 68, 22 48 M 56 20 A 3 3 0 1 0 62 20 A 3 3 0 1 0 56 20', 'M 15 58 L 68 58 C 72 34, 52 34, 54 58 M 56 22 A 3 3 0 1 0 62 22 A 3 3 0 1 0 56 22');
  glyphs.q = ar('q', 'ق (q)', 'M 68 38 C 52 28, 48 52, 68 50 L 70 68 C 50 88, 22 82, 22 52 M 48 20 A 3 3 0 1 0 54 20 A 3 3 0 1 0 48 20 M 62 20 A 3 3 0 1 0 68 20 A 3 3 0 1 0 62 20');
  glyphs.k = ar('k', 'ك (k)', 'M 68 20 L 68 68 L 24 68 L 24 54 M 44 38 L 54 46 L 44 52', 'M 15 58 L 58 58 L 46 38 L 68 22');
  glyphs.l = ar('l', 'ل (l)', 'M 64 16 L 64 68 C 60 88, 24 88, 24 58', 'M 15 58 L 62 58 L 62 16', 'M 15 58 L 54 58 L 54 16 L 54 58 L 85 58');
  glyphs.m = ar('m', 'م (m)', 'M 54 46 C 72 34, 74 62, 54 58 L 32 60 L 32 88', 'M 15 58 L 52 58 C 68 42, 68 62, 52 58', 'M 15 58 L 52 58 C 66 42, 66 62, 52 58 L 85 58');
  glyphs.n = ar('n', 'ن (n)', 'M 72 44 C 72 82, 26 82, 26 44 M 48 32 A 3 3 0 1 0 54 32 A 3 3 0 1 0 48 32', 'M 15 58 L 58 58 L 62 36 M 56 22 A 3 3 0 1 0 62 22 A 3 3 0 1 0 56 22', 'M 15 58 L 50 58 L 52 38 L 54 58 L 85 58 M 48 24 A 3 3 0 1 0 54 24 A 3 3 0 1 0 48 24');
  glyphs.w = ar('w', 'و (w)', 'M 60 40 C 44 34, 42 56, 62 54 C 62 74, 40 84, 24 80', undefined, 'M 85 58 L 62 58 C 46 42, 46 58, 62 58 C 58 76, 38 84, 24 80');
  glyphs.y = ar('y', 'ي (y)', 'M 66 40 C 46 38, 46 54, 68 58 C 68 82, 24 84, 24 56 M 42 84 A 3 3 0 1 0 48 84 A 3 3 0 1 0 42 84 M 56 84 A 3 3 0 1 0 62 84 A 3 3 0 1 0 56 84');
  glyphs.i = ar('i', 'ي/i', glyphs.y.svgPath, 'M 15 58 L 58 58 L 62 36 M 52 76 A 3 3 0 1 0 58 76 A 3 3 0 1 0 52 76 M 64 76 A 3 3 0 1 0 70 76 A 3 3 0 1 0 64 76');
  glyphs.ii = ar('ii', 'ي (ii)', glyphs.i.svgPath, glyphs.i.initialPath);
  glyphs.u = ar('u', 'و/u', glyphs.w.svgPath, undefined, glyphs.w.medialPath);
  glyphs.uu = ar('uu', 'و (uu)', glyphs.w.svgPath, undefined, glyphs.w.medialPath);
  glyphs.e = ar('e', 'e', 'M 15 58 L 85 58 M 42 32 L 62 24');
  glyphs.o = ar('o', 'o', 'M 15 58 L 85 58 M 50 28 C 60 28, 60 40, 50 40 L 42 46');
  glyphs["'"] = ar("'", "ء/ع (')", 'M 58 34 C 38 30, 38 52, 62 54 C 34 62, 34 86, 68 80');
  glyphs['-'] = ar('-', '-', 'M 15 58 L 85 58', undefined, undefined, 'M 25 58 L 85 58');

  return {
    name: 'Arabic RTL Cursive Abjad (العربية)',
    flowDirection: 'RTL',
    cursiveBonding: true,
    contextualVariants: true,
    glyphScale: 0.72,
    letterSpacing: 2,
    lineSpacing: 90,
    wrapLimit: 680,
    glyphs,
    featuricRules: [
      {
        id: 'arabic-final-tail',
        name: 'Final Calligraphic Sweep',
        targetGlyphId: '*',
        contextPosition: 'final',
        appendSvgPath: 'M 24 58 Q 10 74 30 82',
        offsetX: 0,
        offsetY: 0,
        enabled: true,
      },
    ],
  };
}

function createJapaneseWritingSystem(): WritingSystemConfig {
  const glyphs: Record<string, GlyphDefinition> = {};
  const kana = (id: string, label: string, svgPath: string) =>
    g(id, label, svgPath, {
      enteringAnchor: { x: 50, y: 10 },
      exitingAnchor: { x: 50, y: 90 },
      advanceWidth: 74,
      advanceHeight: 80,
    });

  const dakuten = 'M 74 18 L 82 28 M 84 14 L 92 24';
  const handakuten = 'M 78 20 A 5 5 0 1 0 88 20 A 5 5 0 1 0 78 20';

  glyphs.a = kana('a', 'あ (a)', 'M 24 30 L 74 28 M 50 16 L 46 78 M 68 42 C 68 78, 22 78, 26 56 C 30 40, 74 44, 72 74');
  glyphs.i = kana('i', 'い (i)', 'M 32 24 C 28 54, 34 72, 46 60 M 64 28 C 72 44, 74 62, 68 72');
  glyphs.u = kana('u', 'う (u)', 'M 42 18 L 58 26 M 28 42 C 74 30, 74 68, 40 82');
  glyphs.e = kana('e', 'え (e)', 'M 38 18 L 58 24 M 26 40 L 66 36 L 28 76 L 52 54 L 74 74');
  glyphs.o = kana('o', 'お (o)', 'M 24 32 L 62 30 M 44 18 L 44 76 C 32 76, 22 66, 36 56 C 54 44, 76 58, 64 78 M 70 22 L 80 30');
  glyphs.k = kana('k', 'か (k)', 'M 24 38 C 56 32, 60 66, 44 78 M 46 20 L 34 76 M 68 32 L 80 54');
  glyphs.g = kana('g', 'が (g)', `${glyphs.k.svgPath} ${dakuten}`);
  glyphs.s = kana('s', 'さ (s)', 'M 24 34 L 74 28 M 44 18 L 58 56 M 30 62 C 38 78, 60 78, 70 72');
  glyphs.z = kana('z', 'ざ (z)', `${glyphs.s.svgPath} ${dakuten}`);
  glyphs.sh = kana('sh', 'し (sh)', 'M 38 20 L 38 66 C 38 82, 68 80, 78 60');
  glyphs.j = kana('j', 'じ (j)', `${glyphs.sh.svgPath} ${dakuten}`);
  glyphs.t = kana('t', 'た (t)', 'M 22 32 L 58 28 M 42 18 L 30 78 M 52 46 L 74 44 M 50 68 C 58 76, 72 76, 78 72');
  glyphs.d = kana('d', 'だ (d)', `${glyphs.t.svgPath} ${dakuten}`);
  glyphs.ch = kana('ch', 'ち (ch)', 'M 24 32 L 72 28 M 46 18 L 38 52 C 74 42, 74 76, 40 80');
  glyphs.ts = kana('ts', 'つ (ts)', 'M 22 38 C 78 24, 80 68, 36 78');
  glyphs.n = kana('n', 'な (n)', 'M 22 30 L 54 28 M 38 18 L 28 62 M 66 28 L 78 36 M 60 44 L 60 74 C 48 80, 34 74, 42 64 C 52 56, 72 68, 76 74');
  glyphs.h = kana('h', 'は (h)', 'M 28 22 C 24 48, 26 68, 32 76 M 46 34 L 76 32 M 62 20 L 62 72 C 50 78, 40 72, 46 62 C 56 54, 72 64, 78 72');
  glyphs.b = kana('b', 'ば (b)', `${glyphs.h.svgPath} ${dakuten}`);
  glyphs.p = kana('p', 'ぱ (p)', `${glyphs.h.svgPath} ${handakuten}`);
  glyphs.f = kana('f', 'ふ (f)', 'M 44 18 L 56 26 M 38 42 C 54 46, 58 68, 44 76 M 22 58 L 32 72 M 68 54 L 80 70');
  glyphs.m = kana('m', 'ま (m)', 'M 26 30 L 72 28 M 28 48 L 70 46 M 50 18 L 50 74 C 36 80, 26 70, 36 62 C 48 56, 72 68, 76 74');
  glyphs.y = kana('y', 'や (y)', 'M 24 46 C 72 24, 78 58, 52 62 M 56 20 L 48 34 M 34 26 L 48 80');
  glyphs.r = kana('r', 'ら (r)', 'M 40 18 L 62 26 M 34 36 L 32 58 C 72 44, 74 76, 38 80');
  glyphs.w = kana('w', 'わ (w)', 'M 36 18 L 36 80 M 22 36 L 48 32 L 22 58 C 74 30, 78 68, 48 78');
  glyphs['ɴ'] = kana('ɴ', 'ん (ɴ)', 'M 48 20 L 24 76 M 38 56 C 52 44, 56 76, 76 68');
  glyphs.aa = kana('aa', 'あー', `${glyphs.a.svgPath} M 50 82 L 50 92`);
  glyphs.ii = kana('ii', 'いー', `${glyphs.i.svgPath} M 50 82 L 50 92`);
  glyphs.uu = kana('uu', 'うー', `${glyphs.u.svgPath} M 50 84 L 50 94`);
  glyphs.ee = kana('ee', 'えー', `${glyphs.e.svgPath} M 50 82 L 50 92`);
  glyphs.oo = kana('oo', 'おー', `${glyphs.o.svgPath} M 50 82 L 50 92`);
  glyphs['-'] = kana('-', 'ー', 'M 50 20 L 50 80');

  return {
    name: 'Vertical Kana-Style Tategaki (日本語)',
    flowDirection: 'TTB_RTL',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 8,
    lineSpacing: 86,
    wrapLimit: 380,
    glyphs,
    featuricRules: [
      {
        id: 'japanese-brush-sweep',
        name: 'Vertical Brush Sweep',
        targetGlyphId: '*',
        contextPosition: 'final',
        appendSvgPath: 'M 44 82 Q 62 92 78 76',
        offsetX: 0,
        offsetY: 0,
        enabled: true,
      },
    ],
  };
}

function createTurkishWritingSystem(): WritingSystemConfig {
  const glyphs = createLatinPrintGlyphs();
  // Distinct dotless ı vs dotted i, cedillas on ç/ş, breve on ğ, umlauts ö/ü
  glyphs.ı = g('ı', 'ı (dotless)', 'M 50 34 L 50 72', { advanceWidth: 50 });
  glyphs.ç = g('ç', 'ç', 'M 68 38 C 30 26, 28 74, 68 64 M 50 70 L 46 82 C 56 86, 56 92, 44 90', { advanceHeight: 86 });
  glyphs.ş = g('ş', 'ş', 'M 64 38 C 36 26, 26 48, 50 52 C 74 56, 62 76, 30 66 M 48 72 L 44 84 C 54 88, 54 94, 42 92', { advanceWidth: 68, advanceHeight: 86 });
  glyphs.ğ = g('ğ', 'ğ', 'M 66 36 C 28 28, 28 70, 66 62 M 66 34 L 66 80 C 66 94, 32 94, 28 80 M 34 18 Q 50 28 66 18', { advanceHeight: 86 });
  glyphs.ö = g('ö', 'ö', `${glyphs.o.svgPath} M 36 18 A 3 3 0 1 0 42 18 A 3 3 0 1 0 36 18 M 58 18 A 3 3 0 1 0 64 18 A 3 3 0 1 0 58 18`);
  glyphs.ü = g('ü', 'ü', `${glyphs.u.svgPath} M 36 18 A 3 3 0 1 0 42 18 A 3 3 0 1 0 36 18 M 58 18 A 3 3 0 1 0 64 18 A 3 3 0 1 0 58 18`);
  return {
    name: 'Harmonic Extended Latin (Türkçe)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [],
  };
}

function createSwahiliWritingSystem(): WritingSystemConfig {
  const glyphs = createLatinPrintGlyphs();
  glyphs.ny = g('ny', 'ny', 'M 18 36 L 18 72 M 18 46 C 30 32, 46 34, 46 72 M 58 36 L 72 64 M 86 36 L 62 88', { advanceWidth: 84, advanceHeight: 84 });
  glyphs["ng'"] = g("ng'", "ng'", 'M 16 72 L 16 36 C 28 30, 42 36, 42 72 M 72 38 C 48 32, 48 68, 72 62 M 72 34 L 72 82 C 72 90, 48 90, 46 80 M 84 18 C 88 26, 84 34, 78 38', { advanceWidth: 86 });
  glyphs.dh = g('dh', 'dh', 'M 46 16 L 46 72 M 46 44 C 16 34, 16 74, 46 70 M 58 16 L 58 72 M 58 48 C 70 34, 86 36, 86 72', { advanceWidth: 84 });
  glyphs.mb = g('mb', 'mb', 'M 14 72 L 14 36 C 24 30, 34 36, 34 72 M 34 44 C 42 32, 52 36, 52 72 M 62 18 L 62 72 M 62 46 C 88 38, 88 72, 62 70', { advanceWidth: 86 });
  glyphs.nd = g('nd', 'nd', 'M 18 36 L 18 72 M 18 46 C 32 32, 46 34, 46 72 M 82 18 L 82 72 M 82 46 C 54 36, 54 72, 82 70', { advanceWidth: 84 });
  return {
    name: 'Coastal Bantu Script (Kiswahili)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [],
  };
}

function createRussianWritingSystem(): WritingSystemConfig {
  const glyphs = createLatinPrintGlyphs();
  // Cyrillic-inspired geometric glyphs mapped to Russian orthography tokens!
  glyphs.a = g('a', 'А (a)', 'M 24 72 L 50 22 L 76 72 M 34 54 L 66 54');
  glyphs.b = g('b', 'Б (b)', 'M 28 24 L 72 24 M 28 24 L 28 72 L 66 72 C 74 52, 66 44, 28 46');
  glyphs.v = g('v', 'В (v)', 'M 28 22 L 28 72 M 28 22 C 70 22, 70 46, 28 46 C 74 46, 74 72, 28 72');
  glyphs.g = g('g', 'Г (g)', 'M 32 72 L 32 24 L 72 24');
  glyphs.d = g('d', 'Д (d)', 'M 26 64 L 38 24 L 64 24 L 72 64 M 18 64 L 82 64 M 22 64 L 22 78 M 78 64 L 78 78');
  glyphs.e = g('e', 'Е (e)', 'M 68 24 L 30 24 L 30 72 L 68 72 M 30 48 L 60 48');
  glyphs.zh = g('zh', 'Ж (zh)', 'M 50 22 L 50 74 M 22 24 L 78 72 M 78 24 L 22 72', { advanceWidth: 78 });
  glyphs.z = g('z', 'З (z)', 'M 28 28 C 72 18, 72 46, 40 48 C 74 50, 74 78, 28 68');
  glyphs.i = g('i', 'И (i)', 'M 28 24 L 28 72 L 72 24 L 72 72');
  glyphs.y = g('y', 'Ы/Й (y)', 'M 22 24 L 22 72 L 50 72 C 60 54, 54 46, 22 48 M 74 24 L 74 72', { advanceWidth: 78 });
  glyphs.k = g('k', 'К (k)', 'M 30 22 L 30 72 M 70 24 L 30 48 L 70 72');
  glyphs.l = g('l', 'Л (l)', 'M 22 72 C 30 68, 36 42, 42 24 L 72 24 L 72 72');
  glyphs.m = g('m', 'М (m)', 'M 24 72 L 24 24 L 50 56 L 76 24 L 76 72', { advanceWidth: 78 });
  glyphs.n = g('n', 'Н (n)', 'M 28 24 L 28 72 M 72 24 L 72 72 M 28 48 L 72 48');
  glyphs.o = g('o', 'О (o)', 'M 50 24 C 76 24, 76 72, 50 72 C 24 72, 24 24, 50 24');
  glyphs.p = g('p', 'П (p)', 'M 28 72 L 28 24 L 72 24 L 72 72');
  glyphs.r = g('r', 'Р (r)', 'M 30 24 L 30 74 M 30 24 C 72 24, 72 52, 30 52');
  glyphs.s = g('s', 'С (s)', 'M 70 30 C 26 18, 26 78, 70 66');
  glyphs.t = g('t', 'Т (t)', 'M 22 24 L 78 24 M 50 24 L 50 72');
  glyphs.u = g('u', 'У (u)', 'M 26 24 L 50 54 M 72 24 L 40 78');
  glyphs.f = g('f', 'Ф (f)', 'M 50 16 L 50 80 M 50 28 C 82 28, 82 64, 50 64 C 18 64, 18 28, 50 28', { advanceWidth: 78 });
  glyphs.kh = g('kh', 'Х (kh)', 'M 26 24 L 74 72 M 74 24 L 26 72');
  glyphs.ts = g('ts', 'Ц (ts)', 'M 26 24 L 26 68 L 70 68 L 70 24 M 70 68 L 76 82', { advanceWidth: 76 });
  glyphs.ch = g('ch', 'Ч (ch)', 'M 28 24 L 28 48 C 28 58, 68 58, 68 44 M 68 24 L 68 72');
  glyphs.sh = g('sh', 'Ш (sh)', 'M 22 24 L 22 72 L 78 72 L 78 24 M 50 24 L 50 72', { advanceWidth: 78 });
  glyphs["'"] = g("'", 'Ь (pal)', 'M 34 22 L 34 72 L 64 72 C 74 52, 64 46, 34 48', { advanceWidth: 64 });

  return {
    name: 'Cyrillic-Geometric Script (Русский)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [],
  };
}

function createIndonesianWritingSystem(): WritingSystemConfig {
  const glyphs = createLatinPrintGlyphs();
  glyphs.ny = g('ny', 'ny', 'M 18 36 L 18 72 M 18 46 C 30 32, 46 34, 46 72 M 58 36 L 72 64 M 86 36 L 62 88', { advanceWidth: 84, advanceHeight: 84 });
  glyphs.sy = g('sy', 'sy', 'M 42 38 C 20 30, 18 48, 34 52 C 50 56, 42 74, 20 66 M 56 36 L 70 64 M 86 36 L 60 88', { advanceWidth: 84, advanceHeight: 84 });
  glyphs.kh = g('kh', 'kh', 'M 22 18 L 22 72 M 48 34 L 22 52 L 48 72 M 60 18 L 60 72 M 60 48 C 72 34, 86 36, 86 72', { advanceWidth: 84 });
  glyphs.ə = g('ə', 'ə', 'M 68 48 L 30 48 C 28 70, 68 72, 68 48 C 68 28, 36 28, 32 36');
  return {
    name: 'Nusantara Latin Script (Bahasa Indonesia)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [],
  };
}

function createSumerianWritingSystem(): WritingSystemConfig {
  // Vector Clay-Tablet Cuneiform: triangular stylus heads + horizontal/vertical/oblique wedge tails
  const w = (id: string, label: string, svgPath: string, advanceWidth = 78) =>
    g(id, label, svgPath, {
      enteringAnchor: { x: 12, y: 50 },
      exitingAnchor: { x: 88, y: 50 },
      advanceWidth,
      advanceHeight: 82,
    });

  const glyphs: Record<string, GlyphDefinition> = {
    // Key Sumerian logograms & common CV/VC/CVC syllabograms (matched first by greedy longest-match)
    lugal: w('lugal', 'LUGAL (king)', 'M 14 26 L 24 32 L 14 38 L 14 26 M 22 32 L 76 32 M 14 54 L 24 60 L 14 66 L 14 54 M 22 60 L 76 60 M 36 16 L 42 28 L 48 16 L 36 16 M 42 24 L 42 82 M 58 16 L 64 28 L 70 16 L 58 16 M 64 24 L 64 82 M 72 40 L 86 50 L 72 60 L 76 50 L 72 40', 86),
    diŋir: w('diŋir', 'DINGIR/AN (god)', 'M 50 14 L 50 86 M 14 50 L 86 50 M 24 24 L 76 76 M 76 24 L 24 76 M 45 14 L 50 24 L 55 14 L 45 14 M 14 45 L 24 50 L 14 55 L 14 45', 84),
    diĝir: w('diĝir', 'DINGIR/AN (god)', 'M 50 14 L 50 86 M 14 50 L 86 50 M 24 24 L 76 76 M 76 24 L 24 76 M 45 14 L 50 24 L 55 14 L 45 14 M 14 45 L 24 50 L 14 55 L 14 45', 84),
    dingir: w('dingir', 'DINGIR/AN (god)', 'M 50 14 L 50 86 M 14 50 L 86 50 M 24 24 L 76 76 M 76 24 L 24 76 M 45 14 L 50 24 L 55 14 L 45 14 M 14 45 L 24 50 L 14 55 L 14 45', 84),
    gal: w('gal', 'GAL (great)', 'M 14 30 L 26 36 L 14 42 L 14 30 M 22 36 L 82 36 M 14 60 L 26 66 L 14 72 L 14 60 M 22 66 L 82 66 M 48 16 L 54 30 L 60 16 L 48 16 M 54 26 L 54 84', 82),
    kur: w('kur', 'KUR (land/mountain)', 'M 18 28 L 42 42 L 18 56 L 26 42 L 18 28 M 44 22 L 68 36 L 44 50 L 52 36 L 44 22 M 44 52 L 68 66 L 44 80 L 52 66 L 44 52', 78),
    dub: w('dub', 'DUB (tablet)', 'M 16 24 L 28 30 L 16 36 L 16 24 M 24 30 L 78 30 M 16 64 L 28 70 L 16 76 L 16 64 M 24 70 L 78 70 M 24 18 L 30 30 L 36 18 L 24 18 M 30 26 L 30 80 M 62 18 L 68 30 L 74 18 L 62 18 M 68 26 L 68 80 M 44 40 L 62 50 L 44 60 L 48 50 L 44 40', 82),
    geš: w('geš', 'GEŠ (60)', 'M 42 14 L 50 32 L 58 14 L 42 14 M 50 26 L 50 86', 68),
    šar: w('šar', 'ŠAR (3600)', 'M 50 16 L 78 50 L 50 84 L 22 50 L 50 16 M 38 42 L 62 50 L 38 58 L 44 50 L 38 42', 80),
    lu: w('lu', 'LU₂ (person)', 'M 16 28 L 26 34 L 16 40 L 16 28 M 24 34 L 78 34 M 16 56 L 26 62 L 16 68 L 16 56 M 24 62 L 78 62 M 50 18 L 56 30 L 62 18 L 50 18 M 56 26 L 56 82', 80),
    ki: w('ki', 'KI (earth)', 'M 22 30 L 44 44 L 22 58 L 30 44 L 22 30 M 18 68 L 28 74 L 18 80 L 18 68 M 26 74 L 78 74 M 58 20 L 64 34 L 70 20 L 58 20 M 64 30 L 64 82', 78),
    mu: w('mu', 'MU (name/year)', 'M 16 44 L 28 50 L 16 56 L 16 44 M 24 50 L 82 50 M 46 22 L 52 34 L 58 22 L 46 22 M 52 30 L 52 78 M 64 26 L 78 36 L 64 46', 78),
    ba: w('ba', 'BA', 'M 16 32 L 28 38 L 16 44 L 16 32 M 24 38 L 78 38 M 16 58 L 28 64 L 16 70 L 16 58 M 24 64 L 78 64 M 62 20 L 68 32 L 74 20 L 62 20 M 68 28 L 68 80', 78),
    na: w('na', 'NA', 'M 16 44 L 28 50 L 16 56 L 16 44 M 24 50 L 76 50 M 32 20 L 38 32 L 44 20 L 32 20 M 38 28 L 38 78 M 62 28 L 78 40 L 62 52 L 66 40 L 62 28', 78),
    ni: w('ni', 'NI', 'M 16 34 L 28 40 L 16 46 L 16 34 M 24 40 L 74 40 M 24 60 L 44 70 L 24 80 M 56 20 L 62 32 L 68 20 L 56 20 M 62 28 L 62 80', 76),
    ra: w('ra', 'RA', 'M 16 28 L 26 34 L 16 40 L 16 28 M 24 34 L 78 34 M 16 58 L 26 64 L 16 70 L 16 58 M 24 64 L 78 64 M 34 18 L 40 30 L 46 18 L 34 18 M 40 26 L 40 80 M 58 18 L 64 30 L 70 18 L 58 18 M 64 26 L 64 80', 80),
    ta: w('ta', 'TA', 'M 20 26 L 26 38 L 32 26 L 20 26 M 26 34 L 26 80 M 16 52 L 28 58 L 16 64 L 16 52 M 24 58 L 78 58 M 54 22 L 74 36 L 54 50 L 60 36 L 54 22', 78),
    da: w('da', 'DA', 'M 16 30 L 26 36 L 16 42 L 16 30 M 24 36 L 62 36 M 16 60 L 26 66 L 16 72 L 16 60 M 24 66 L 62 66 M 62 18 L 68 32 L 74 18 L 62 18 M 68 28 L 68 82', 78),
    ka: w('ka', 'KA', 'M 16 26 L 26 32 L 16 38 L 16 26 M 24 32 L 76 32 M 16 46 L 26 52 L 16 58 L 16 46 M 24 52 L 76 52 M 16 66 L 26 72 L 16 78 L 16 66 M 24 72 L 76 72 M 64 18 L 70 30 L 76 18 L 64 18 M 70 26 L 70 82', 80),
    ga: w('ga', 'GA', 'M 16 34 L 26 40 L 16 46 L 16 34 M 24 40 L 76 40 M 28 20 L 34 32 L 40 20 L 28 20 M 34 28 L 34 78 M 56 20 L 62 32 L 68 20 L 56 20 M 62 28 L 62 78 M 40 62 L 62 72 L 40 82', 78),
    šè: w('šè', 'ŠE₃ (term)', 'M 16 38 L 28 44 L 16 50 L 16 38 M 24 44 L 74 44 M 44 20 L 68 34 L 44 48 L 52 34 L 44 20 M 44 54 L 68 68 L 44 82 L 52 68 L 44 54', 78),
    še: w('še', 'ŠE', 'M 16 38 L 28 44 L 16 50 L 16 38 M 24 44 L 74 44 M 44 20 L 68 34 L 44 48 L 52 34 L 44 20 M 44 54 L 68 68 L 44 82 L 52 68 L 44 54', 78),
    en: w('en', 'EN (lord)', 'M 16 30 L 26 36 L 16 42 L 16 30 M 24 36 L 78 36 M 28 48 L 50 60 L 28 72 L 34 60 L 28 48 M 62 18 L 68 32 L 74 18 L 62 18 M 68 28 L 68 82', 80),
    ur: w('ur', 'UR (dog/hero)', 'M 16 36 L 26 42 L 16 48 L 16 36 M 24 42 L 76 42 M 16 58 L 26 64 L 16 70 L 16 58 M 24 64 L 76 64 M 34 20 L 40 32 L 46 20 L 34 20 M 40 28 L 40 78 M 64 52 L 80 62 L 64 72', 78),
    sar: w('sar', 'SAR (write)', 'M 20 26 L 40 38 L 20 50 L 26 38 L 20 26 M 20 54 L 40 66 L 20 78 L 26 66 L 20 54 M 50 18 L 56 30 L 62 18 L 50 18 M 56 26 L 56 82 M 66 44 L 82 52 L 66 60', 80),
    gin: w('gin', 'DU/GIN (go)', 'M 16 44 L 28 50 L 16 56 L 16 44 M 24 50 L 64 50 M 54 20 L 60 34 L 66 20 L 54 20 M 60 30 L 60 82 M 66 42 L 82 52 L 66 62', 78),
    du: w('du', 'DU (go)', 'M 16 44 L 28 50 L 16 56 L 16 44 M 24 50 L 64 50 M 54 20 L 60 34 L 66 20 L 54 20 M 60 30 L 60 82 M 66 42 L 82 52 L 66 62', 78),
    tur: w('tur', 'TUR (small)', 'M 16 46 L 26 52 L 16 58 L 16 46 M 24 52 L 72 52 M 36 22 L 42 34 L 48 22 L 36 22 M 42 30 L 42 76 M 56 22 L 62 34 L 68 22 L 56 22 M 62 30 L 62 76', 74),

    // Single-phoneme cuneiform wedge glyphs (so every Sumerian token renders cleanly)
    a: w('a', 'A (water)', 'M 30 18 L 36 32 L 42 18 L 30 18 M 36 28 L 36 82 M 58 18 L 64 32 L 70 18 L 58 18 M 64 28 L 64 82', 70),
    e: w('e', 'E (house)', 'M 18 28 L 28 34 L 18 40 L 18 28 M 24 34 L 78 34 M 18 62 L 28 68 L 18 74 L 18 62 M 24 68 L 78 68 M 32 18 L 38 30 L 44 18 L 32 18 M 38 26 L 38 80 M 64 18 L 70 30 L 76 18 L 64 18 M 70 26 L 70 80', 78),
    i: w('i', 'I', 'M 18 26 L 28 32 L 18 38 L 18 26 M 26 32 L 74 32 M 18 44 L 28 50 L 18 56 L 18 44 M 26 50 L 74 50 M 18 62 L 28 68 L 18 74 L 18 62 M 26 68 L 74 68', 72),
    u: w('u', 'U (10)', 'M 28 28 L 68 50 L 28 72 L 42 50 L 28 28', 68),
    p: w('p', 'P-wedge', 'M 20 34 L 30 40 L 20 46 L 20 34 M 28 40 L 74 40 M 44 22 L 50 34 L 56 22 L 44 22 M 50 30 L 50 78', 70),
    b: w('b', 'B-wedge', 'M 20 34 L 30 40 L 20 46 L 20 34 M 28 40 L 74 40 M 20 58 L 30 64 L 20 70 L 20 58 M 28 64 L 74 64 M 54 20 L 60 32 L 66 20 L 54 20 M 60 28 L 60 80', 72),
    t: w('t', 'T-wedge', 'M 22 46 L 32 52 L 22 58 L 22 46 M 30 52 L 74 52 M 44 20 L 50 32 L 56 20 L 44 20 M 50 28 L 50 80', 70),
    d: w('d', 'D-wedge', 'M 20 44 L 30 50 L 20 56 L 20 44 M 28 50 L 70 50 M 54 20 L 60 32 L 66 20 L 54 20 M 60 28 L 60 82 M 24 24 L 40 36 L 24 44', 72),
    k: w('k', 'K-wedge', 'M 20 30 L 30 36 L 20 42 L 20 30 M 28 36 L 72 36 M 20 60 L 30 66 L 20 72 L 20 60 M 28 66 L 72 66 M 60 20 L 66 32 L 72 20 L 60 20 M 66 28 L 66 80', 72),
    g: w('g', 'G-wedge', 'M 24 22 L 30 34 L 36 22 L 24 22 M 30 30 L 30 78 M 56 22 L 62 34 L 68 22 L 56 22 M 62 30 L 62 78 M 20 46 L 30 52 L 20 58 L 20 46 M 28 52 L 74 52', 74),
    s: w('s', 'S-wedge', 'M 22 26 L 44 40 L 22 54 L 30 40 L 22 26 M 50 26 L 72 40 L 50 54 L 58 40 L 50 26 M 22 66 L 76 66', 74),
    z: w('z', 'Z-wedge', 'M 22 28 L 46 42 L 22 56 L 30 42 L 22 28 M 22 56 L 46 70 L 22 84 L 30 70 L 22 56 M 58 20 L 64 32 L 70 20 L 58 20 M 64 28 L 64 80', 74),
    š: w('š', 'Š (sh)', 'M 20 26 L 44 38 L 20 50 L 28 38 L 20 26 M 20 54 L 44 66 L 20 78 L 28 66 L 20 54 M 50 40 L 74 52 L 50 64 L 58 52 L 50 40', 76),
    ʃ: w('ʃ', 'Š (sh)', 'M 20 26 L 44 38 L 20 50 L 28 38 L 20 26 M 20 54 L 44 66 L 20 78 L 28 66 L 20 54 M 50 40 L 74 52 L 50 64 L 58 52 L 50 40', 76),
    ḫ: w('ḫ', 'Ḫ (kh)', 'M 20 24 L 42 36 L 20 48 L 28 36 L 20 24 M 20 52 L 42 64 L 20 76 L 28 64 L 20 52 M 52 24 L 74 36 L 52 48 L 60 36 L 52 24 M 52 52 L 74 64 L 52 76 L 60 64 L 52 52', 78),
    h: w('h', 'Ḫ (h)', 'M 20 24 L 42 36 L 20 48 L 28 36 L 20 24 M 20 52 L 42 64 L 20 76 L 28 64 L 20 52 M 52 24 L 74 36 L 52 48 L 60 36 L 52 24 M 52 52 L 74 64 L 52 76 L 60 64 L 52 52', 78),
    m: w('m', 'M-wedge', 'M 22 22 L 28 34 L 34 22 L 22 22 M 28 30 L 28 80 M 28 46 L 76 46 M 48 34 L 68 46 L 48 58 L 54 46 L 48 34', 74),
    n: w('n', 'N-wedge', 'M 18 44 L 28 50 L 18 56 L 18 44 M 26 50 L 74 50 M 52 20 L 58 32 L 64 20 L 52 20 M 58 28 L 58 80', 72),
    ĝ: w('ĝ', 'Ĝ (ng)', 'M 24 20 L 30 32 L 36 20 L 24 20 M 30 28 L 30 78 M 44 20 L 50 32 L 56 20 L 44 20 M 50 28 L 50 78 M 62 36 L 80 48 L 62 60 L 68 48 L 62 36', 78),
    ŋ: w('ŋ', 'Ĝ (ng)', 'M 24 20 L 30 32 L 36 20 L 24 20 M 30 28 L 30 78 M 44 20 L 50 32 L 56 20 L 44 20 M 50 28 L 50 78 M 62 36 L 80 48 L 62 60 L 68 48 L 62 36', 78),
    l: w('l', 'L-wedge', 'M 32 18 L 38 30 L 44 18 L 32 18 M 38 26 L 38 80 M 18 60 L 28 66 L 18 72 L 18 60 M 26 66 L 74 66', 68),
    r: w('r', 'R-wedge', 'M 18 32 L 28 38 L 18 44 L 18 32 M 26 38 L 76 38 M 32 54 L 54 66 L 32 78 L 40 66 L 32 54 M 58 20 L 64 32 L 70 20 L 58 20 M 64 28 L 64 80', 74),
    '-': w('-', 'hyphen', 'M 26 50 L 74 50', 44),
  };

  return {
    name: 'Clay-Tablet Cuneiform (Sumerian)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [
      {
        id: 'sumerian-tablet-divider',
        name: 'Clay Tablet Word-End Stylus Tick',
        targetGlyphId: '*',
        contextPosition: 'final',
        appendSvgPath: 'M 86 70 L 92 78',
        offsetX: 0,
        offsetY: 0,
        enabled: false,
      },
    ],
  };
}

function createLatinMonumentalWritingSystem(): WritingSystemConfig {
  const cap = (id: string, label: string, svgPath: string, opts?: Partial<GlyphDefinition>) =>
    g(id, label, svgPath, { advanceWidth: 74, advanceHeight: 80, ...opts });

  const glyphs: Record<string, GlyphDefinition> = {
    a: cap('a', 'A', 'M 22 74 L 50 20 L 78 74 M 33 54 L 67 54 M 16 74 L 28 74 M 72 74 L 84 74', { advanceWidth: 76 }),
    b: cap('b', 'B', 'M 28 20 L 28 74 M 22 20 L 54 20 C 70 20, 70 46, 52 46 L 28 46 M 52 46 C 74 46, 74 74, 54 74 L 22 74', { advanceWidth: 72 }),
    c: cap('c', 'C', 'M 72 28 C 62 18, 28 18, 26 47 C 26 76, 62 76, 72 66', { advanceWidth: 70 }),
    d: cap('d', 'D', 'M 28 20 L 28 74 M 22 20 L 50 20 C 78 20, 78 74, 50 74 L 22 74', { advanceWidth: 74 }),
    e: cap('e', 'E', 'M 30 20 L 30 74 M 24 20 L 70 20 M 30 46 L 62 46 M 24 74 L 72 74', { advanceWidth: 68 }),
    f: cap('f', 'F', 'M 30 20 L 30 74 M 24 20 L 70 20 M 30 46 L 60 46 M 24 74 L 38 74', { advanceWidth: 64 }),
    g: cap('g', 'G', 'M 72 28 C 62 18, 28 18, 26 47 C 26 76, 60 76, 72 68 L 72 48 L 54 48', { advanceWidth: 74 }),
    h: cap('h', 'H', 'M 28 20 L 28 74 M 72 20 L 72 74 M 28 46 L 72 46 M 22 20 L 34 20 M 66 20 L 78 20 M 22 74 L 34 74 M 66 74 L 78 74', { advanceWidth: 76 }),
    i: cap('i', 'I', 'M 50 20 L 50 74 M 40 20 L 60 20 M 40 74 L 60 74', { advanceWidth: 46 }),
    j: cap('j', 'I (consonantal)', 'M 50 20 L 50 78 C 50 86, 36 86, 32 80 M 40 20 L 60 20', { advanceWidth: 48, advanceHeight: 86 }),
    k: cap('k', 'K', 'M 28 20 L 28 74 M 22 20 L 34 20 M 22 74 L 34 74 M 70 20 L 28 48 L 72 74', { advanceWidth: 72 }),
    l: cap('l', 'L', 'M 30 20 L 30 74 M 24 20 L 36 20 M 24 74 L 72 74', { advanceWidth: 66 }),
    m: cap('m', 'M', 'M 22 74 L 28 20 L 50 62 L 72 20 L 78 74 M 16 74 L 28 74 M 72 74 L 84 74', { advanceWidth: 82 }),
    n: cap('n', 'N', 'M 28 74 L 28 20 L 72 74 L 72 20 M 22 74 L 34 74 M 66 20 L 78 20', { advanceWidth: 76 }),
    o: cap('o', 'O', 'M 50 20 C 78 20, 78 74, 50 74 C 22 74, 22 20, 50 20', { advanceWidth: 76 }),
    p: cap('p', 'P', 'M 28 20 L 28 74 M 22 20 L 56 20 C 74 20, 74 48, 56 48 L 28 48 M 22 74 L 36 74', { advanceWidth: 68 }),
    q: cap('q', 'Q', 'M 50 20 C 76 20, 76 72, 50 72 C 24 72, 24 20, 50 20 M 54 64 C 66 76, 76 84, 88 82', { advanceWidth: 78, advanceHeight: 86 }),
    r: cap('r', 'R', 'M 28 20 L 28 74 M 22 20 L 54 20 C 72 20, 72 46, 54 46 L 28 46 M 48 46 L 74 74 M 22 74 L 36 74 M 68 74 L 80 74', { advanceWidth: 72 }),
    s: cap('s', 'S', 'M 68 28 C 60 18, 32 18, 32 34 C 32 48, 70 46, 70 62 C 70 76, 36 76, 28 66', { advanceWidth: 68 }),
    t: cap('t', 'T', 'M 20 20 L 80 20 M 20 20 L 20 26 M 80 20 L 80 26 M 50 20 L 50 74 M 40 74 L 60 74', { advanceWidth: 72 }),
    v: cap('v', 'V', 'M 22 20 L 50 74 L 78 20 M 16 20 L 28 20 M 72 20 L 84 20', { advanceWidth: 74 }),
    u: cap('u', 'V / U', 'M 22 20 L 50 74 L 78 20 M 16 20 L 28 20 M 72 20 L 84 20', { advanceWidth: 74 }),
    w: cap('w', 'VV', 'M 16 20 L 34 74 L 50 32 L 66 74 L 84 20', { advanceWidth: 84 }),
    x: cap('x', 'X', 'M 26 20 L 74 74 M 74 20 L 26 74 M 20 20 L 32 20 M 68 20 L 80 20 M 20 74 L 32 74 M 68 74 L 80 74', { advanceWidth: 72 }),
    y: cap('y', 'Y', 'M 24 20 L 50 48 L 76 20 M 50 48 L 50 74 M 40 74 L 60 74', { advanceWidth: 72 }),
    z: cap('z', 'Z', 'M 24 20 L 76 20 L 24 74 L 76 74', { advanceWidth: 70 }),
    '-': cap('-', '-', 'M 30 48 L 70 48', { advanceWidth: 44 }),
    '·': cap('·', '· (interpunct)', 'M 47 48 A 3 3 0 1 0 53 48 A 3 3 0 1 0 47 48', { advanceWidth: 36 }),
    ae: cap('ae', 'Æ', 'M 16 74 L 34 20 L 52 74 M 24 52 L 46 52 M 48 20 L 78 20 M 48 46 L 70 46 M 48 74 L 78 74', { advanceWidth: 84 }),
    oe: cap('oe', 'Œ', 'M 38 20 C 58 20, 58 74, 38 74 C 18 74, 18 20, 38 20 M 52 20 L 80 20 M 52 46 L 72 46 M 52 74 L 80 74', { advanceWidth: 84 }),
    qu: cap('qu', 'QV', 'M 34 22 C 52 22, 52 70, 34 70 C 16 70, 16 22, 34 22 M 38 62 L 50 78 M 54 22 L 70 72 L 86 22', { advanceWidth: 86 }),
    gu: cap('gu', 'GV', 'M 48 28 C 40 18, 20 18, 18 47 C 18 76, 40 76, 48 68 L 48 48 L 34 48 M 54 20 L 70 74 L 86 20', { advanceWidth: 86 }),
    au: cap('au', 'AV', 'M 14 74 L 34 20 L 54 74 M 22 54 L 46 54 M 54 20 L 70 74 L 86 20', { advanceWidth: 86 }),
  };

  glyphs['ā'] = cap('ā', 'Ā', `${glyphs.a.svgPath} M 34 10 L 66 10`, { advanceWidth: 76 });
  glyphs['ē'] = cap('ē', 'Ē', `${glyphs.e.svgPath} M 32 10 L 68 10`, { advanceWidth: 68 });
  glyphs['ī'] = cap('ī', 'Ī', `${glyphs.i.svgPath} M 36 10 L 64 10`, { advanceWidth: 46 });
  glyphs['ō'] = cap('ō', 'Ō', `${glyphs.o.svgPath} M 32 10 L 68 10`, { advanceWidth: 76 });
  glyphs['ū'] = cap('ū', 'Ū', `${glyphs.u.svgPath} M 32 10 L 68 10`, { advanceWidth: 74 });

  return {
    name: 'Roman Imperial Monumental (Lingua Latina)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 5,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [
      {
        id: 'roman-interpunct-dot',
        name: 'Word-Boundary Roman Interpunct Dot',
        targetGlyphId: '*',
        contextPosition: 'final',
        appendSvgPath: 'M 83 48 A 2 2 0 1 0 87 48 A 2 2 0 1 0 83 48',
        offsetX: 0,
        offsetY: 0,
        enabled: true,
      },
    ],
  };
}

function createOldEnglishWritingSystem(): WritingSystemConfig {
  const ins = (id: string, label: string, svgPath: string, opts?: Partial<GlyphDefinition>) =>
    g(id, label, svgPath, { advanceWidth: 68, advanceHeight: 84, ...opts });

  // Insular Half-Uncial bookhand + Anglo-Saxon Runic extensions (æ, þ, ð, ƿ, ċ, ġ, sc)
  const glyphs: Record<string, GlyphDefinition> = {
    a: ins('a', 'a (uncial)', 'M 32 38 C 48 28, 66 32, 66 52 L 66 72 M 66 48 C 28 46, 26 74, 66 68', { advanceWidth: 70 }),
    b: ins('b', 'b', 'M 24 22 L 32 16 L 32 72 M 32 42 C 72 34, 72 74, 32 70'),
    c: ins('c', 'c', 'M 66 38 C 28 28, 28 74, 66 64', { advanceWidth: 66 }),
    d: ins('d', 'd (insular)', 'M 64 48 C 26 38, 26 74, 64 68 M 64 52 C 62 32, 46 20, 32 22', { advanceWidth: 68 }),
    e: ins('e', 'e (uncial)', 'M 28 50 L 66 48 C 68 28, 30 28, 28 50 C 28 74, 60 74, 66 62', { advanceWidth: 66 }),
    f: ins('f', 'f (insular)', 'M 34 32 L 34 86 M 34 34 L 70 34 M 34 52 L 60 52', { advanceWidth: 66, advanceHeight: 86 }),
    g: ins('g', 'ᵹ (insular g)', 'M 28 34 L 72 34 M 50 34 L 36 52 C 70 50, 74 84, 32 86', { advanceWidth: 70, advanceHeight: 86 }),
    h: ins('h', 'h', 'M 24 22 L 32 16 L 32 72 M 32 46 C 48 30, 68 34, 66 72', { advanceWidth: 70 }),
    i: ins('i', 'i', 'M 50 34 L 50 72 M 44 72 L 56 72', { advanceWidth: 44 }),
    j: ins('j', 'j', 'M 52 34 L 52 80 C 52 92, 30 92, 26 80', { advanceWidth: 50, advanceHeight: 88 }),
    k: ins('k', 'k', 'M 24 22 L 32 16 L 32 72 M 66 34 L 32 54 L 68 72', { advanceWidth: 68 }),
    l: ins('l', 'l', 'M 36 22 L 44 16 L 44 68 C 44 74, 58 74, 64 68', { advanceWidth: 54 }),
    m: ins('m', 'm (uncial)', 'M 20 72 L 20 36 C 34 28, 48 34, 48 72 M 48 44 C 58 28, 76 34, 76 72', { advanceWidth: 78 }),
    n: ins('n', 'n', 'M 28 34 L 28 72 M 28 46 C 44 30, 68 34, 68 72', { advanceWidth: 70 }),
    o: ins('o', 'o', 'M 50 34 C 74 34, 74 72, 50 72 C 26 72, 26 34, 50 34', { advanceWidth: 70 }),
    p: ins('p', 'p', 'M 32 34 L 32 88 M 32 42 C 72 30, 72 70, 32 66', { advanceWidth: 68, advanceHeight: 88 }),
    q: ins('q', 'q', 'M 66 38 C 28 30, 28 70, 66 64 M 66 34 L 66 88', { advanceWidth: 68, advanceHeight: 88 }),
    r: ins('r', 'r (insular)', 'M 32 34 L 32 84 M 32 44 C 46 32, 66 34, 66 56 L 72 60', { advanceWidth: 68, advanceHeight: 86 }),
    s: ins('s', 'ſ (insular s)', 'M 42 82 L 42 26 C 42 14, 66 14, 70 26', { advanceWidth: 56, advanceHeight: 86 }),
    t: ins('t', 't (uncial)', 'M 28 36 L 68 36 M 46 36 C 38 58, 42 74, 68 68', { advanceWidth: 66 }),
    u: ins('u', 'u', 'M 28 34 L 28 62 C 28 76, 66 76, 66 62 L 66 34', { advanceWidth: 70 }),
    v: ins('v', 'v', 'M 26 34 L 50 72 L 74 34', { advanceWidth: 68 }),
    w: ins('w', 'w', 'M 20 34 L 34 72 L 50 42 L 66 72 L 80 34', { advanceWidth: 78 }),
    x: ins('x', 'x', 'M 28 34 L 70 72 M 70 34 L 28 72', { advanceWidth: 68 }),
    y: ins('y', 'y (dotted)', 'M 28 34 L 50 64 M 72 34 L 38 88 M 48 20 A 3 3 0 1 0 54 20 A 3 3 0 1 0 48 20', { advanceWidth: 68, advanceHeight: 88 }),
    z: ins('z', 'z', 'M 28 34 L 70 34 L 28 72 L 70 72', { advanceWidth: 68 }),
    '-': ins('-', '-', 'M 30 52 L 70 52', { advanceWidth: 44 }),
    æ: ins('æ', 'æ (Ash)', 'M 24 40 C 40 30, 52 34, 52 52 L 52 72 M 52 50 C 24 48, 24 74, 52 70 M 52 52 L 82 52 C 84 32, 52 30, 52 52 C 52 72, 76 72, 82 64', { advanceWidth: 84 }),
    þ: ins('þ', 'þ (Thorn)', 'M 26 22 L 32 16 L 32 88 M 32 36 C 72 30, 72 64, 32 62', { advanceWidth: 68, advanceHeight: 88 }),
    ð: ins('ð', 'ð (Eth)', 'M 64 48 C 26 38, 26 74, 64 68 M 64 52 C 62 30, 44 18, 30 22 M 40 24 L 66 16', { advanceWidth: 68 }),
    ƿ: ins('ƿ', 'ƿ (Wynn)', 'M 26 22 L 32 16 L 32 86 M 32 28 C 72 22, 72 56, 32 54', { advanceWidth: 68, advanceHeight: 86 }),
    ċ: ins('ċ', 'ċ [tʃ]', 'M 66 38 C 28 28, 28 74, 66 64 M 46 20 A 3 3 0 1 0 52 20 A 3 3 0 1 0 46 20', { advanceWidth: 66 }),
    ġ: ins('ġ', 'ġ [j]', 'M 28 34 L 72 34 M 50 34 L 36 52 C 70 50, 74 84, 32 86 M 47 18 A 3 3 0 1 0 53 18 A 3 3 0 1 0 47 18', { advanceWidth: 70, advanceHeight: 86 }),
    sc: ins('sc', 'sc [ʃ]', 'M 32 82 L 32 26 C 32 16, 48 16, 52 26 M 82 38 C 54 30, 54 72, 82 64', { advanceWidth: 82, advanceHeight: 86 }),
    cg: ins('cg', 'cg [dʒ]', 'M 42 38 C 18 30, 18 72, 42 64 M 50 34 L 84 34 M 66 34 L 54 52 C 82 50, 84 82, 52 84', { advanceWidth: 84, advanceHeight: 86 }),
    th: ins('th', 'þ', 'M 26 22 L 32 16 L 32 88 M 32 36 C 72 30, 72 64, 32 62', { advanceWidth: 68, advanceHeight: 88 }),
    dh: ins('dh', 'ð', 'M 64 48 C 26 38, 26 74, 64 68 M 64 52 C 62 30, 44 18, 30 22 M 40 24 L 66 16', { advanceWidth: 68 }),
    hw: ins('hw', 'hw', 'M 18 20 L 18 72 M 18 46 C 30 34, 42 38, 42 72 M 52 20 L 52 84 M 52 28 C 82 24, 82 56, 52 54', { advanceWidth: 84, advanceHeight: 86 }),
  };

  glyphs['ā'] = ins('ā', 'ā', `${glyphs.a.svgPath} M 34 20 L 66 20`, { advanceWidth: 70 });
  glyphs['ǣ'] = ins('ǣ', 'ǣ', `${glyphs['æ'].svgPath} M 32 18 L 72 18`, { advanceWidth: 84 });
  glyphs['ē'] = ins('ē', 'ē', `${glyphs.e.svgPath} M 32 20 L 64 20`, { advanceWidth: 66 });
  glyphs['ī'] = ins('ī', 'ī', `${glyphs.i.svgPath} M 36 22 L 64 22`, { advanceWidth: 44 });
  glyphs['ō'] = ins('ō', 'ō', `${glyphs.o.svgPath} M 34 22 L 66 22`, { advanceWidth: 70 });
  glyphs['ū'] = ins('ū', 'ū', `${glyphs.u.svgPath} M 32 22 L 66 22`, { advanceWidth: 70 });
  glyphs['ȳ'] = ins('ȳ', 'ȳ', 'M 28 34 L 50 64 M 72 34 L 38 88 M 34 20 L 66 20', { advanceWidth: 68, advanceHeight: 88 });
  glyphs.ea = ins('ea', 'ea', 'M 18 50 L 46 48 C 48 30, 18 30, 18 50 C 18 72, 42 72, 46 62 M 54 38 C 68 30, 84 34, 84 52 L 84 72 M 84 50 C 52 48, 52 74, 84 68', { advanceWidth: 84 });
  glyphs['ēa'] = ins('ēa', 'ēa', `${glyphs.ea.svgPath} M 18 20 L 46 20`, { advanceWidth: 84 });
  glyphs.eo = ins('eo', 'eo', 'M 18 50 L 46 48 C 48 30, 18 30, 18 50 C 18 72, 42 72, 46 62 M 68 34 C 88 34, 88 72, 68 72 C 48 72, 48 34, 68 34', { advanceWidth: 84 });
  glyphs['ēo'] = ins('ēo', 'ēo', `${glyphs.eo.svgPath} M 18 20 L 46 20`, { advanceWidth: 84 });
  glyphs.ea = ins('ea', 'ea', 'M 18 50 L 46 48 C 48 30, 18 30, 18 50 C 18 72, 42 72, 46 62 M 54 38 C 68 30, 84 34, 84 52 L 84 72 M 84 50 C 52 48, 52 74, 84 68', { advanceWidth: 84 });
  glyphs['ēa'] = ins('ēa', 'ēa', `${glyphs.ea.svgPath} M 18 20 L 46 20`, { advanceWidth: 84 });
  glyphs.eo = ins('eo', 'eo', 'M 18 50 L 46 48 C 48 30, 18 30, 18 50 C 18 72, 42 72, 46 62 M 68 34 C 88 34, 88 72, 68 72 C 48 72, 48 34, 68 34', { advanceWidth: 84 });
  glyphs['ēo'] = ins('ēo', 'ēo', `${glyphs.eo.svgPath} M 18 20 L 46 20`, { advanceWidth: 84 });

  return {
    name: 'Insular & Anglo-Saxon Script (Englisc)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [
      {
        id: 'insular-serif-wedge',
        name: 'Insular Initial Wedge Finial',
        targetGlyphId: '*',
        contextPosition: 'initial',
        appendSvgPath: 'M 20 22 L 30 16 L 30 28',
        offsetX: 0,
        offsetY: 0,
        enabled: true,
      },
    ],
  };
}

function createAncientGreekWritingSystem(): WritingSystemConfig {
  const gr = (id: string, label: string, svgPath: string, opts?: Partial<GlyphDefinition>) =>
    g(id, label, svgPath, { advanceWidth: 72, advanceHeight: 86, ...opts });

  // Harmonized Classical Attic bookhand (α–ω + final ς + rough breathing + polytonic/Roman aliases)
  const alpha = gr('α', 'α (Alpha)', 'M 68 34 C 36 24, 24 44, 28 58 C 32 72, 54 72, 66 52 M 72 34 C 66 50, 66 68, 76 70', { advanceWidth: 74 });
  const beta = gr('β', 'β (Beta)', 'M 32 86 L 32 22 C 62 18, 62 44, 34 46 C 68 46, 68 72, 34 72', { advanceWidth: 68 });
  const gamma = gr('γ', 'γ (Gamma)', 'M 26 34 C 36 32, 46 46, 50 72 M 72 34 L 50 72 L 50 88', { advanceWidth: 70 });
  const delta = gr('δ', 'δ (Delta)', 'M 54 20 C 38 18, 36 32, 52 44 C 72 56, 68 74, 48 74 C 28 74, 26 52, 52 44', { advanceWidth: 72 });
  const epsilon = gr('ε', 'ε (Epsilon)', 'M 66 34 C 34 26, 30 48, 52 50 C 30 50, 30 74, 66 66', { advanceWidth: 66 });
  const zeta = gr('ζ', 'ζ (Zeta)', 'M 32 22 C 52 18, 66 28, 42 46 C 28 58, 36 72, 56 72 C 64 72, 62 86, 46 88', { advanceWidth: 68 });
  const eta = gr('η', 'η (Eta)', 'M 28 34 L 28 72 M 28 46 C 44 30, 68 32, 68 72 L 68 88', { advanceWidth: 72 });
  const theta = gr('θ', 'θ (Theta)', 'M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 28 48 L 72 48', { advanceWidth: 72 });
  const iota = gr('ι', 'ι (Iota)', 'M 48 34 L 48 68 C 48 74, 56 74, 62 70', { advanceWidth: 46 });
  const kappa = gr('κ', 'κ (Kappa)', 'M 30 34 L 30 72 M 66 34 L 32 52 L 68 72', { advanceWidth: 68 });
  const lambda = gr('λ', 'λ (Lambda)', 'M 32 20 C 42 20, 48 36, 72 72 M 48 42 L 26 72', { advanceWidth: 70 });
  const mu = gr('μ', 'μ (Mu)', 'M 24 88 L 24 34 M 24 58 C 30 74, 52 74, 56 34 L 56 70 C 60 74, 70 74, 76 68', { advanceWidth: 74 });
  const nu = gr('ν', 'ν (Nu)', 'M 28 34 L 48 72 C 64 58, 70 44, 68 34', { advanceWidth: 68 });
  const xi = gr('ξ', 'ξ (Xi)', 'M 34 20 L 66 20 M 32 46 C 44 32, 64 42, 40 54 C 28 60, 34 74, 58 74 C 66 74, 62 88, 44 88', { advanceWidth: 68 });
  const omicron = gr('ο', 'ο (Omicron)', 'M 50 34 C 74 34, 74 72, 50 72 C 26 72, 26 34, 50 34', { advanceWidth: 72 });
  const pi = gr('π', 'π (Pi)', 'M 22 34 L 78 34 M 36 34 L 36 72 M 64 34 L 64 68 C 64 74, 72 74, 76 70', { advanceWidth: 76 });
  const rho = gr('ρ', 'ρ (Rho)', 'M 32 88 L 32 48 C 32 30, 70 30, 70 50 C 70 72, 32 72, 32 52', { advanceWidth: 70 });
  const sigma = gr('σ', 'σ (Sigma)', 'M 74 34 L 46 34 C 24 34, 24 72, 48 72 C 70 72, 70 36, 46 34', { advanceWidth: 72 });
  const sigmaFinal = gr('ς', 'ς (Final Sigma)', 'M 68 36 C 40 26, 26 50, 44 68 C 60 78, 66 86, 48 88', { advanceWidth: 66 });
  const tau = gr('τ', 'τ (Tau)', 'M 24 34 L 76 34 M 50 34 L 50 68 C 50 74, 60 74, 66 70', { advanceWidth: 70 });
  const upsilon = gr('υ', 'υ (Upsilon)', 'M 26 34 C 28 72, 68 72, 70 34', { advanceWidth: 70 });
  const phi = gr('φ', 'φ (Phi)', 'M 50 22 L 50 88 M 50 32 C 78 32, 78 72, 50 72 C 22 72, 22 32, 50 32', { advanceWidth: 76 });
  const chi = gr('χ', 'χ (Chi)', 'M 28 32 L 72 82 M 72 32 L 28 82', { advanceWidth: 72 });
  const psi = gr('ψ', 'ψ (Psi)', 'M 50 18 L 50 88 M 24 34 C 24 70, 76 70, 76 34', { advanceWidth: 76 });
  const omega = gr('ω', 'ω (Omega)', 'M 22 36 C 22 74, 48 74, 50 52 C 52 74, 78 74, 78 36', { advanceWidth: 78 });
  const rough = gr('῾', '῾ (Rough Breathing)', 'M 58 18 C 42 18, 42 32, 56 32', { advanceWidth: 34 });

  const glyphs: Record<string, GlyphDefinition> = {
    'α': alpha, 'β': beta, 'γ': gamma, 'δ': delta, 'ε': epsilon, 'ζ': zeta, 'η': eta, 'θ': theta,
    'ι': iota, 'κ': kappa, 'λ': lambda, 'μ': mu, 'ν': nu, 'ξ': xi, 'ο': omicron, 'π': pi,
    'ρ': rho, 'σ': sigma, 'ς': sigmaFinal, 'τ': tau, 'υ': upsilon, 'φ': phi, 'χ': chi, 'ψ': psi, 'ω': omega,
    '῾': rough,
    '-': gr('-', '-', 'M 30 52 L 70 52', { advanceWidth: 44 }),
    // Polytonic & monotonic Greek vowel accents -> clean matching shapes
    'ά': alpha, 'ὰ': alpha, 'ᾶ': alpha, 'ἀ': alpha, 'ἁ': alpha, 'ἄ': alpha, 'ἅ': alpha, 'ᾳ': alpha, 'ῇ': eta, 'ῆ': eta,
    'έ': epsilon, 'ὲ': epsilon, 'ἐ': epsilon, 'ἑ': epsilon, 'ἔ': epsilon, 'ἕ': epsilon,
    'ή': eta, 'ὴ': eta, 'ἠ': eta, 'ἡ': eta, 'ἤ': eta, 'ἥ': eta,
    'ί': iota, 'ὶ': iota, 'ῖ': iota, 'ἰ': iota, 'ἱ': iota, 'ἴ': iota, 'ἵ': iota, 'ϊ': iota, 'ΐ': iota,
    'ό': omicron, 'ὸ': omicron, 'ὀ': omicron, 'ὁ': omicron, 'ὄ': omicron, 'ὅ': omicron,
    'ύ': upsilon, 'ὺ': upsilon, 'ῦ': upsilon, 'ὐ': upsilon, 'ὑ': upsilon, 'ὔ': upsilon, 'ὕ': upsilon, 'ϋ': upsilon,
    'ώ': omega, 'ὼ': omega, 'ῶ': omega, 'ὠ': omega, 'ὡ': omega, 'ὤ': omega, 'ὥ': omega, 'ῳ': omega, 'ῷ': omega,
    'ῥ': rho,
    // Romanized Greek & digraph keys (matched cleanly by longest-match tokenizer)
    a: alpha, b: beta, g: gamma, d: delta, e: epsilon, z: zeta,
    ē: eta, ee: eta, eta: eta,
    th: theta, i: iota, k: kappa, c: kappa, l: lambda, m: mu, n: nu,
    x: xi, ks: xi, o: omicron, p: pi, r: rho, s: sigma, t: tau,
    u: upsilon, y: upsilon, ph: phi, f: phi,
    ch: chi, kh: chi, ps: psi,
    w: omega, ō: omega, oo: omega,
    h: rough,
    // Attic diphthong ligature glyphs (clean multi-char matches without fallback strokes)
    'αι': gr('αι', 'αι', 'M 52 34 C 24 24, 16 44, 20 58 C 24 72, 42 72, 50 52 M 54 34 C 50 50, 50 68, 58 70 M 74 34 L 74 68 C 74 74, 82 74, 86 70', { advanceWidth: 86 }),
    'ει': gr('ει', 'ει', 'M 52 34 C 22 26, 20 48, 40 50 C 20 50, 20 74, 52 66 M 72 34 L 72 68 C 72 74, 80 74, 86 70', { advanceWidth: 86 }),
    'οι': gr('οι', 'οι', 'M 38 34 C 56 34, 56 72, 38 72 C 20 72, 20 34, 38 34 M 72 34 L 72 68 C 72 74, 80 74, 86 70', { advanceWidth: 86 }),
    'αυ': gr('αυ', 'αυ', 'M 50 34 C 24 24, 16 44, 20 58 C 24 72, 40 72, 48 52 M 50 34 C 46 50, 46 68, 54 70 M 58 34 C 60 72, 84 72, 86 34', { advanceWidth: 88 }),
    'ευ': gr('ευ', 'ευ', 'M 50 34 C 22 26, 20 48, 38 50 C 20 50, 20 74, 50 66 M 58 34 C 60 72, 84 72, 86 34', { advanceWidth: 86 }),
    'ου': gr('ου', 'ου', 'M 34 34 C 52 34, 52 72, 34 72 C 16 72, 16 34, 34 34 M 58 34 C 60 72, 84 72, 86 34', { advanceWidth: 86 }),
  };

  return {
    name: 'Classical Greek Script (Ἑλληνική)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [],
  };
}

function createProtoIndoEuropeanWritingSystem(): WritingSystemConfig {
  const glyphs = createLatinPrintGlyphs();
  // PIE Comparative Transcription symbols: h₁, h₂, h₃, kʷ, gʷ, bʰ, dʰ, gʰ
  glyphs.h = g('h', 'h (laryngeal)', 'M 30 18 L 30 72 M 30 48 C 42 32, 68 32, 68 72');
  glyphs.kw = g('kw', 'kʷ', 'M 28 18 L 28 72 M 54 34 L 28 54 L 54 72 M 62 38 L 70 60 L 78 44 L 86 60 L 92 38', { advanceWidth: 94 });
  glyphs.gw = g('gw', 'gʷ', 'M 54 36 C 24 28, 24 70, 54 62 M 54 34 L 54 80 M 62 38 L 70 60 L 78 44 L 86 60 L 92 38', { advanceWidth: 94, advanceHeight: 84 });
  glyphs.bh = g('bh', 'bʰ', 'M 30 16 L 30 72 M 30 44 C 66 34, 66 74, 30 70 M 68 32 L 68 56 M 68 42 C 76 36, 84 36, 84 56', { advanceWidth: 88 });
  glyphs.dh = g('dh', 'dʰ', 'M 56 16 L 56 72 M 56 44 C 22 34, 22 74, 56 70 M 68 32 L 68 56 M 68 42 C 76 36, 84 36, 84 56', { advanceWidth: 88 });
  glyphs.gh = g('gh', 'gʰ', 'M 54 36 C 24 28, 24 70, 54 62 M 54 34 L 54 80 M 68 32 L 68 56 M 68 42 C 76 36, 84 36, 84 56', { advanceWidth: 88, advanceHeight: 84 });

  return {
    name: 'Comparative Indo-European Script (*PIE)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [],
  };
}

function createKoreanWritingSystem(): WritingSystemConfig {
  const hg = (id: string, label: string, svgPath: string, advanceWidth = 78) =>
    g(id, label, svgPath, {
      enteringAnchor: { x: 14, y: 50 },
      exitingAnchor: { x: 86, y: 50 },
      advanceWidth,
      advanceHeight: 82,
    });

  const glyphs: Record<string, GlyphDefinition> = {};
  const addSyl = (keys: string[], label: string, svgPath: string) => {
    for (const k of keys) glyphs[k] = hg(k, label, svgPath);
  };

  // Authentic Hangul Featural Syllable Blocks (matched by both Unicode Hangul & Romanized Korean)
  addSyl(['한', 'han'], '한 (han)', 'M 26 20 L 42 20 M 22 28 L 48 28 M 35 34 C 46 34, 46 50, 35 50 C 24 50, 24 34, 35 34 M 64 16 L 64 54 M 64 34 L 78 34 M 32 62 L 32 82 L 72 82');
  addSyl(['글', 'geul'], '글 (geul)', 'M 24 22 L 72 22 L 72 44 M 20 52 L 78 52 M 30 60 L 70 60 L 70 70 L 30 70 L 30 82 L 72 82');
  addSyl(['사', 'sa'], '사 (sa)', 'M 42 20 L 22 72 M 36 44 L 54 70 M 68 18 L 68 78 M 68 46 L 82 46');
  addSyl(['람', 'ram'], '람 (ram)', 'M 22 20 L 46 20 L 46 36 L 22 36 L 22 52 L 48 52 M 68 16 L 68 54 M 68 34 L 82 34 M 28 62 L 72 62 L 72 82 L 28 82 L 28 62');
  addSyl(['물', 'mul'], '물 (mul)', 'M 26 18 L 74 18 L 74 42 L 26 42 L 26 18 M 20 50 L 80 50 M 36 50 L 36 62 M 64 50 L 64 62 M 30 64 L 70 64 L 70 73 L 30 73 L 30 84 L 72 84');
  addSyl(['불', 'bul'], '불 (bul)', 'M 30 16 L 30 42 L 70 42 L 70 16 M 30 28 L 70 28 M 20 50 L 80 50 M 50 50 L 50 62 M 30 64 L 70 64 L 70 73 L 30 73 L 30 84 L 72 84');
  addSyl(['집', 'jip', 'jib'], '집 (jip)', 'M 22 24 L 50 24 L 22 52 M 36 38 L 54 52 M 68 16 L 68 56 M 30 62 L 30 82 L 70 82 L 70 62 M 30 72 L 70 72');
  addSyl(['보', 'bo'], '보 (bo)', 'M 28 18 L 28 48 L 72 48 L 72 18 M 28 32 L 72 32 M 50 52 L 50 72 M 20 72 L 80 72');
  addSyl(['다', 'da'], '다 (da)', 'M 48 24 L 24 24 L 24 68 L 50 68 M 68 18 L 68 78 M 68 46 L 82 46');
  addSyl(['개', 'gae'], '개 (gae)', 'M 22 24 L 46 24 L 42 66 M 60 18 L 60 76 M 60 46 L 72 46 M 76 18 L 76 76');
  addSyl(['고', 'go'], '고 (go)', 'M 26 22 L 72 22 L 66 56 M 50 56 L 50 74 M 20 74 L 80 74');
  addSyl(['이', 'i'], '이 (i)', 'M 36 32 C 50 32, 50 62, 36 62 C 22 62, 22 32, 36 32 M 68 18 L 68 78');
  addSyl(['가', 'ga'], '가 (ga)', 'M 22 26 L 50 26 L 42 68 M 68 18 L 68 78 M 68 46 L 82 46');
  addSyl(['나', 'na'], '나 (na)', 'M 26 24 L 26 68 L 52 64 M 68 18 L 68 78 M 68 46 L 82 46');
  addSyl(['너', 'neo'], '너 (neo)', 'M 26 24 L 26 68 L 52 64 M 56 46 L 70 46 M 70 18 L 70 78');
  addSyl(['큰', 'keun'], '큰 (keun)', 'M 24 22 L 72 22 L 66 48 M 24 36 L 68 36 M 20 56 L 80 56 M 32 64 L 32 82 L 72 82');
  addSyl(['는', 'neun'], '는 (neun)', 'M 26 22 L 26 44 L 72 44 M 20 54 L 80 54 M 32 64 L 32 82 L 72 82');
  addSyl(['을', 'eul'], '을 (eul)', 'M 50 18 C 64 18, 64 42, 50 42 C 36 42, 36 18, 50 18 M 20 50 L 80 50 M 30 58 L 70 58 L 70 69 L 30 69 L 30 82 L 72 82');
  addSyl(['를', 'reul'], '를 (reul)', 'M 28 20 L 72 20 L 72 30 L 28 30 L 28 42 L 74 42 M 20 50 L 80 50 M 30 58 L 70 58 L 70 69 L 30 69 L 30 82 L 72 82');
  addSyl(['하', 'ha'], '하 (ha)', 'M 36 18 L 36 24 M 22 28 L 50 28 M 36 36 C 48 36, 48 62, 36 62 C 24 62, 24 36, 36 36 M 68 18 L 68 78 M 68 46 L 82 46');
  addSyl(['라', 'ra'], '라 (ra)', 'M 24 24 L 48 24 L 48 44 L 24 44 L 24 66 L 50 66 M 68 18 L 68 78 M 68 46 L 82 46');
  addSyl(['마', 'ma'], '마 (ma)', 'M 24 26 L 48 26 L 48 66 L 24 66 L 24 26 M 68 18 L 68 78 M 68 46 L 82 46');
  addSyl(['바', 'ba'], '바 (ba)', 'M 24 24 L 24 66 L 48 66 L 48 24 M 24 44 L 48 44 M 68 18 L 68 78 M 68 46 L 82 46');
  addSyl(['자', 'ja'], '자 (ja)', 'M 22 26 L 50 26 L 22 66 M 36 46 L 54 66 M 68 18 L 68 78 M 68 46 L 82 46');
  addSyl(['서', 'seo'], '서 (seo)', 'M 36 22 L 20 68 M 30 44 L 48 68 M 54 46 L 70 46 M 70 18 L 70 78');
  addSyl(['먹', 'meok'], '먹 (meok)', 'M 22 24 L 46 24 L 46 54 L 22 54 L 22 24 M 52 38 L 68 38 M 68 18 L 68 58 M 32 64 L 70 64 L 70 84');
  addSyl(['시', 'si', 'shi'], '시 (si)', 'M 40 22 L 22 68 M 34 44 L 52 68 M 68 18 L 68 78');
  addSyl(['양', 'yang'], '양 (yang)', 'M 36 22 C 50 22, 50 52, 36 52 C 22 52, 22 22, 36 22 M 54 30 L 68 30 M 54 44 L 68 44 M 68 16 L 68 56 M 50 62 C 66 62, 66 84, 50 84 C 34 84, 34 62, 50 62');
  addSyl(['은', 'eun'], '은 (eun)', 'M 50 18 C 64 18, 64 42, 50 42 C 36 42, 36 18, 50 18 M 20 52 L 80 52 M 32 62 L 32 82 L 72 82');
  addSyl(['에', 'e'], '에 (e)', 'M 34 32 C 48 32, 48 62, 34 62 C 20 62, 20 32, 34 32 M 50 46 L 62 46 M 62 18 L 62 78 M 76 18 L 76 78');
  addSyl(['와', 'wa'], '와 (wa)', 'M 36 24 C 50 24, 50 48, 36 48 C 22 48, 22 24, 36 24 M 36 48 L 36 66 M 20 66 L 54 66 M 70 18 L 70 78 M 70 46 L 84 46');
  addSyl(['사랑', 'sarang'], '사랑', 'M 24 22 L 14 50 M 20 36 L 30 50 M 36 18 L 36 52 M 36 34 L 44 34 M 52 22 L 66 22 L 66 36 L 52 36 L 52 50 L 68 50 M 78 18 L 78 52 M 78 34 L 88 34 M 66 62 C 78 62, 78 82, 66 82 C 54 82, 54 62, 66 62');

  // Individual Jamo & Romanization digraphs (full fallback-free coverage for arbitrary words!)
  const jamo: Array<[string, string, string]> = [
    ['g', 'ㄱ (g)', 'M 26 24 L 74 24 L 68 74'],
    ['k', 'ㅋ (k)', 'M 26 24 L 74 24 L 68 74 M 26 48 L 70 48'],
    ['kk', 'ㄲ (kk)', 'M 20 26 L 46 26 L 42 72 M 54 26 L 80 26 L 76 72'],
    ['n', 'ㄴ (n)', 'M 28 22 L 28 72 L 76 72'],
    ['d', 'ㄷ (d)', 'M 72 24 L 28 24 L 28 72 L 74 72'],
    ['t', 'ㅌ (t)', 'M 72 24 L 28 24 L 28 72 L 74 72 M 28 48 L 66 48'],
    ['tt', 'ㄸ (tt)', 'M 46 24 L 22 24 L 22 72 L 46 72 M 78 24 L 54 24 L 54 72 L 78 72'],
    ['r', 'ㄹ (r/l)', 'M 26 22 L 74 22 L 74 44 L 26 44 L 26 74 L 76 74'],
    ['l', 'ㄹ (l)', 'M 26 22 L 74 22 L 74 44 L 26 44 L 26 74 L 76 74'],
    ['m', 'ㅁ (m)', 'M 26 24 L 74 24 L 74 72 L 26 72 L 26 24'],
    ['b', 'ㅂ (b)', 'M 28 20 L 28 74 L 72 74 L 72 20 M 28 48 L 72 48'],
    ['p', 'ㅍ (p)', 'M 22 24 L 78 24 M 36 24 L 36 72 M 64 24 L 64 72 M 22 72 L 78 72'],
    ['pp', 'ㅃ (pp)', 'M 20 24 L 20 72 L 44 72 L 44 24 M 20 48 L 44 48 M 56 24 L 56 72 L 80 72 L 80 24 M 56 48 L 80 48'],
    ['s', 'ㅅ (s)', 'M 50 20 L 24 74 M 44 44 L 76 74'],
    ['ss', 'ㅆ (ss)', 'M 34 22 L 16 72 M 30 46 L 46 72 M 66 22 L 48 72 M 62 46 L 82 72'],
    ['ng', 'ㅇ (ng)', 'M 50 24 C 78 24, 78 74, 50 74 C 22 74, 22 24, 50 24'],
    ['j', 'ㅈ (j)', 'M 24 26 L 76 26 M 50 26 L 24 74 M 46 46 L 76 74'],
    ['ch', 'ㅊ (ch)', 'M 44 14 L 56 20 M 24 28 L 76 28 M 50 28 L 24 74 M 46 48 L 76 74'],
    ['jj', 'ㅉ (jj)', 'M 18 26 L 46 26 L 18 72 M 32 48 L 48 72 M 54 26 L 82 26 L 54 72 M 68 48 L 84 72'],
    ['h', 'ㅎ (h)', 'M 44 14 L 56 18 M 24 28 L 76 28 M 50 38 C 72 38, 72 74, 50 74 C 28 74, 28 38, 50 38'],
    ['a', 'ㅏ (a)', 'M 42 18 L 42 80 M 42 48 L 68 48'],
    ['ya', 'ㅑ (ya)', 'M 42 18 L 42 80 M 42 38 L 68 38 M 42 58 L 68 58'],
    ['eo', 'ㅓ (eo)', 'M 32 48 L 58 48 M 58 18 L 58 80'],
    ['yeo', 'ㅕ (yeo)', 'M 32 38 L 58 38 M 32 58 L 58 58 M 58 18 L 58 80'],
    ['o', 'ㅗ (o)', 'M 50 34 L 50 64 M 20 64 L 80 64'],
    ['yo', 'ㅛ (yo)', 'M 38 34 L 38 64 M 62 34 L 62 64 M 20 64 L 80 64'],
    ['u', 'ㅜ (u)', 'M 20 38 L 80 38 M 50 38 L 50 68'],
    ['yu', 'ㅠ (yu)', 'M 20 38 L 80 38 M 38 38 L 38 68 M 62 38 L 62 68'],
    ['eu', 'ㅡ (eu)', 'M 18 50 L 82 50'],
    ['ae', 'ㅐ (ae)', 'M 38 18 L 38 80 M 38 48 L 54 48 M 62 18 L 62 80'],
    ['y', 'ㅣ/y', 'M 42 18 L 42 80 M 42 38 L 66 38 M 42 58 L 66 58'],
    ['w', 'ㅗ/w', 'M 50 34 L 50 64 M 20 64 L 80 64'],
    ['-', '-', 'M 28 50 L 72 50'],
  ];
  for (const [id, lbl, path] of jamo) {
    if (!glyphs[id]) glyphs[id] = hg(id, lbl, path, id === '-' ? 44 : 74);
  }

  return {
    name: 'Hangul Featural Syllable Blocks (한글)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.70,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [
      {
        id: 'hangul-syllable-border',
        name: 'Syllable Block Final Tick',
        targetGlyphId: '*',
        contextPosition: 'final',
        appendSvgPath: 'M 78 78 L 86 78',
        offsetX: 0,
        offsetY: 0,
        enabled: false,
      },
    ],
  };
}

function createWelshWritingSystem(): WritingSystemConfig {
  const cw = (id: string, label: string, svgPath: string, opts?: Partial<GlyphDefinition>) =>
    g(id, label, svgPath, { advanceWidth: 70, advanceHeight: 84, ...opts });

  // Coelbren & Insular-Celtic script with full coverage for Welsh digraphs & circumflex vowels
  const glyphs: Record<string, GlyphDefinition> = {
    a: cw('a', 'a', 'M 28 72 L 48 24 L 68 72 M 34 52 L 62 52'),
    b: cw('b', 'b', 'M 30 18 L 30 72 M 30 28 L 64 42 L 30 50 L 66 64 L 30 72'),
    c: cw('c', 'c [k]', 'M 64 32 L 34 32 L 26 52 L 34 70 L 64 70'),
    d: cw('d', 'd', 'M 62 18 L 62 72 M 62 42 C 26 32, 26 72, 62 68'),
    e: cw('e', 'e', 'M 64 32 L 30 32 L 30 70 L 64 70 M 30 50 L 58 50'),
    f: cw('f', 'f [v]', 'M 42 20 L 42 78 M 42 22 L 70 30 M 30 48 L 62 48'),
    g: cw('g', 'g', 'M 28 32 L 68 32 M 48 32 L 34 52 C 68 50, 70 84, 32 84', { advanceHeight: 86 }),
    h: cw('h', 'h', 'M 30 18 L 30 72 M 30 46 L 64 34 L 64 72'),
    i: cw('i', 'i', 'M 50 26 L 50 72 M 42 26 L 58 26 M 42 72 L 58 72', { advanceWidth: 48 }),
    j: cw('j', 'j', 'M 52 28 L 52 80 L 34 86', { advanceWidth: 52, advanceHeight: 88 }),
    k: cw('k', 'k', 'M 30 18 L 30 72 M 66 28 L 30 50 L 68 72'),
    l: cw('l', 'l', 'M 38 18 L 38 72 M 38 38 L 64 26'),
    m: cw('m', 'm', 'M 22 72 L 22 26 L 50 52 L 78 26 L 78 72', { advanceWidth: 80 }),
    n: cw('n', 'n', 'M 30 72 L 30 28 L 70 72 L 70 28'),
    o: cw('o', 'o', 'M 50 28 L 72 50 L 50 72 L 28 50 L 50 28'),
    p: cw('p', 'p', 'M 30 28 L 30 84 M 30 28 L 68 42 L 30 58', { advanceHeight: 86 }),
    q: cw('q', 'q', 'M 50 28 L 70 48 L 50 68 L 30 48 L 50 28 M 52 60 L 72 82'),
    r: cw('r', 'r', 'M 32 22 L 32 72 M 32 34 L 66 24 M 32 48 L 68 72'),
    s: cw('s', 's', 'M 64 28 L 32 42 L 66 56 L 32 72'),
    t: cw('t', 't', 'M 24 28 L 76 28 M 50 28 L 50 72'),
    u: cw('u', 'u [ɨ]', 'M 28 28 L 28 62 L 50 72 L 72 62 L 72 28'),
    v: cw('v', 'v', 'M 26 28 L 50 72 L 74 28'),
    w: cw('w', 'w', 'M 20 28 L 36 72 L 50 42 L 64 72 L 80 28', { advanceWidth: 80 }),
    x: cw('x', 'x', 'M 28 28 L 72 72 M 72 28 L 28 72'),
    y: cw('y', 'y [ə/ɨ]', 'M 28 28 L 50 54 L 72 28 M 50 54 L 50 84', { advanceHeight: 86 }),
    z: cw('z', 'z', 'M 28 28 L 72 28 L 28 72 L 72 72'),
    '-': cw('-', '-', 'M 30 50 L 70 50', { advanceWidth: 44 }),
    // Signature Welsh Digraphs
    ll: cw('ll', 'll [ɬ]', 'M 34 16 L 34 74 M 62 16 L 62 74 M 22 46 L 76 34 M 22 58 L 76 46', { advanceWidth: 78 }),
    dd: cw('dd', 'dd [ð]', 'M 66 18 L 66 72 M 66 44 C 24 34, 24 72, 66 68 M 48 24 L 78 16', { advanceWidth: 74 }),
    ch: cw('ch', 'ch [x]', 'M 26 24 L 74 72 M 74 24 L 26 72 M 50 16 L 50 82', { advanceWidth: 76, advanceHeight: 84 }),
    th: cw('th', 'th [θ]', 'M 30 18 L 30 74 M 18 36 L 44 36 M 56 18 L 56 74 M 56 44 L 82 32 L 82 74', { advanceWidth: 82 }),
    ph: cw('ph', 'ph [f]', 'M 24 28 L 24 84 M 24 28 L 50 42 L 24 56 M 60 18 L 60 72 M 60 44 L 82 34 L 82 72', { advanceWidth: 82, advanceHeight: 86 }),
    ff: cw('ff', 'ff [f]', 'M 32 18 L 32 76 M 32 22 L 56 28 M 62 18 L 62 76 M 62 22 L 86 28 M 22 48 L 80 48', { advanceWidth: 80 }),
    ng: cw('ng', 'ng [ŋ]', 'M 20 72 L 20 30 L 46 72 L 46 30 M 54 32 L 84 32 M 68 32 L 56 52 C 84 50, 84 84, 54 84', { advanceWidth: 84, advanceHeight: 86 }),
    rh: cw('rh', 'rh [r̥]', 'M 28 22 L 28 74 M 28 34 L 56 24 M 28 48 L 56 72 M 68 18 L 68 74 M 68 44 L 86 36 L 86 74', { advanceWidth: 84 }),
    ts: cw('ts', 'ts [tʃ]', 'M 18 28 L 52 28 M 34 28 L 34 72 M 82 30 L 56 44 L 82 58 L 56 72', { advanceWidth: 82 }),
    si: cw('si', 'si [ʃ]', 'M 54 28 L 24 42 L 56 56 L 24 72 M 74 28 L 74 72', { advanceWidth: 78 }),
  };

  // Welsh circumflex & diaeresis vowels
  const circum = 'M 34 18 L 50 8 L 66 18';
  glyphs['â'] = cw('â', 'â', `${glyphs.a.svgPath} ${circum}`);
  glyphs['ê'] = cw('ê', 'ê', `${glyphs.e.svgPath} ${circum}`);
  glyphs['î'] = cw('î', 'î', `${glyphs.i.svgPath} ${circum}`, { advanceWidth: 48 });
  glyphs['ô'] = cw('ô', 'ô', `${glyphs.o.svgPath} ${circum}`);
  glyphs['û'] = cw('û', 'û', `${glyphs.u.svgPath} ${circum}`);
  glyphs['ŵ'] = cw('ŵ', 'ŵ', `${glyphs.w.svgPath} ${circum}`, { advanceWidth: 80 });
  glyphs['ŷ'] = cw('ŷ', 'ŷ', `${glyphs.y.svgPath} ${circum}`, { advanceHeight: 86 });
  glyphs['á'] = glyphs['â'];
  glyphs['é'] = glyphs['ê'];
  glyphs['í'] = glyphs['î'];
  glyphs['ó'] = glyphs['ô'];
  glyphs['ú'] = glyphs['û'];
  glyphs['ẅ'] = glyphs['ŵ'];
  glyphs['ÿ'] = glyphs['ŷ'];

  return {
    name: 'Coelbren & Insular Celtic (Cymraeg)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [
      {
        id: 'coelbren-bardic-notch',
        name: 'Coelbren Bardic Notch Tick',
        targetGlyphId: '*',
        contextPosition: 'initial',
        appendSvgPath: 'M 14 26 L 24 18 L 24 34',
        offsetX: 0,
        offsetY: 0,
        enabled: true,
      },
    ],
  };
}

function createAramaicWritingSystem(): WritingSystemConfig {
  const abj = (id: string, label: string, svgPath: string, opts?: Partial<GlyphDefinition>) =>
    g(id, label, svgPath, {
      enteringAnchor: { x: 14, y: 58 },
      exitingAnchor: { x: 86, y: 58 },
      advanceWidth: 68,
      advanceHeight: 82,
      ...opts,
    });

  // Imperial & Estrangelo Aramaic RTL Abjad (matching both Romanized keys and Aramaic/Hebrew/Syriac Unicode)
  const alaph = abj("'", "ܐ/א (Alaph)", 'M 66 20 L 34 74 M 34 26 L 64 58 L 28 58 L 86 58', { initialPath: 'M 66 20 L 34 74 M 34 26 L 56 58 L 14 58' });
  const beth = abj('b', 'ܒ/ב (Beth)', 'M 28 24 L 68 24 L 68 58 L 20 58 L 86 58', { medialPath: 'M 14 58 L 68 58 L 68 26 L 34 26 L 86 58' });
  const gamal = abj('g', 'ܓ/ג (Gamal)', 'M 68 22 L 42 58 L 22 78 M 42 58 L 86 58');
  const dalath = abj('d', 'ܕ/ד (Dalath)', 'M 26 26 L 66 26 L 66 74 M 44 76 A 3 3 0 1 0 50 76 A 3 3 0 1 0 44 76');
  const he = abj('h', 'ܗ/ה (He)', 'M 28 24 L 72 24 L 72 68 M 34 38 L 34 68 M 14 58 L 86 58');
  const waw = abj('w', 'ܘ/ו (Waw)', 'M 50 28 C 66 28, 66 56, 50 56 C 34 56, 34 28, 50 28 M 62 46 L 86 58');
  const zayn = abj('z', 'ܙ/ז (Zayn)', 'M 40 22 L 58 22 L 48 22 L 48 74');
  const heth = abj('hh', 'ܚ/ח (Heth)', 'M 28 68 L 28 26 L 70 26 L 70 58 L 86 58 M 14 58 L 28 58');
  const teth = abj('tt', 'ܛ/ט (Teth)', 'M 28 22 L 28 64 C 28 74, 72 74, 72 34 L 46 34 C 38 44, 46 56, 60 56 M 14 58 L 86 58');
  const yodh = abj('y', 'ܝ/י (Yodh)', 'M 56 32 C 40 32, 38 56, 58 58 L 86 58 M 14 58 L 58 58');
  const kaph = abj('k', 'ܟ/כ (Kaph)', 'M 24 26 L 68 26 L 68 58 L 20 58 L 86 58 M 14 58 L 24 58');
  const lamadh = abj('l', 'ܠ/ל (Lamadh)', 'M 40 16 L 56 58 L 86 58 M 14 58 L 56 58');
  const mim = abj('m', 'ܡ/מ (Mim)', 'M 28 30 C 28 20, 72 20, 72 58 L 24 58 L 24 78 M 14 58 L 86 58');
  const nun = abj('n', 'ܢ/נ (Nun)', 'M 62 32 L 62 58 L 24 78 M 14 58 L 62 58 L 86 58');
  const semkath = abj('s', 'ܣ/ס (Semkath)', 'M 36 26 C 64 26, 64 56, 36 56 C 18 56, 18 26, 36 26 M 62 26 C 78 26, 78 58, 62 58 L 86 58 M 14 58 L 36 58');
  const ayin = abj('aa', 'ܥ/ע (Ayin)', 'M 30 24 L 54 58 L 74 24 M 54 58 L 36 78 M 14 58 L 86 58');
  const pe = abj('p', 'ܦ/פ (Pe)', 'M 24 58 L 24 34 C 24 20, 74 20, 74 58 L 86 58 M 14 58 L 24 58');
  const sadhe = abj('ss', 'ܨ/צ (Sadhe)', 'M 30 24 L 56 58 L 74 24 M 56 58 L 56 78 L 26 78');
  const qoph = abj('q', 'ܩ/ק (Qoph)', 'M 28 24 L 72 24 L 72 58 M 38 38 L 38 82 M 14 58 L 86 58');
  const resh = abj('r', 'ܪ/ר (Resh)', 'M 26 26 L 66 26 L 66 74 M 44 14 A 3 3 0 1 0 50 14 A 3 3 0 1 0 44 14');
  const shin = abj('sh', 'ܫ/ש (Shin)', 'M 24 28 L 24 58 L 76 58 L 76 28 M 50 28 L 50 58 M 14 58 L 86 58');
  const taw = abj('t', 'ܬ/ת (Taw)', 'M 30 72 L 30 24 L 70 24 L 70 72 M 20 72 L 36 72 M 14 58 L 86 58');

  const glyphs: Record<string, GlyphDefinition> = {
    "'": alaph, 'ʔ': alaph, a: alaph, 'ā': alaph,
    b: beth, v: beth, g: gamal, gh: gamal, d: dalath, dh: dalath,
    h: he, w: waw, u: waw, 'ū': waw, o: waw, 'ō': waw,
    z: zayn, hh: heth, 'ħ': heth, tt: teth, 'tˤ': teth,
    y: yodh, i: yodh, 'ī': yodh, e: yodh, 'ē': yodh,
    k: kaph, kh: kaph, l: lamadh, m: mim, n: nun,
    s: semkath, aa: ayin, 'ʕ': ayin, p: pe, f: pe,
    ss: sadhe, 'sˤ': sadhe, q: qoph, r: resh, sh: shin, 'ʃ': shin,
    t: taw, th: taw,
    '-': abj('-', '-', 'M 14 58 L 86 58', { advanceWidth: 46 }),
    // Aramaic Hebrew-square & Syriac Unicode keys
    'א': alaph, 'ܐ': alaph, 'ב': beth, 'ܒ': beth, 'ג': gamal, 'ܓ': gamal,
    'ד': dalath, 'ܕ': dalath, 'ה': he, 'ܗ': he, 'ו': waw, 'ܘ': waw,
    'ז': zayn, 'ܙ': zayn, 'ח': heth, 'ܚ': heth, 'ט': teth, 'ܛ': teth,
    'י': yodh, 'ܝ': yodh, 'כ': kaph, 'ך': kaph, 'ܟ': kaph,
    'ל': lamadh, 'ܠ': lamadh, 'מ': mim, 'ם': mim, 'ܡ': mim,
    'נ': nun, 'ן': nun, 'ܢ': nun, 'ס': semkath, 'ܣ': semkath,
    'ע': ayin, 'ܥ': ayin, 'פ': pe, 'ף': pe, 'ܦ': pe,
    'צ': sadhe, 'ץ': sadhe, 'ܨ': sadhe, 'ק': qoph, 'ܩ': qoph,
    'ר': resh, 'ܪ': resh, 'ש': shin, 'ܫ': shin, 'ת': taw, 'ܬ': taw,
  };

  return {
    name: 'Estrangelo Aramaic Abjad (ܐܪܡܝܐ)',
    flowDirection: 'RTL',
    cursiveBonding: true,
    contextualVariants: true,
    glyphScale: 0.70,
    letterSpacing: 2,
    lineSpacing: 88,
    wrapLimit: 680,
    glyphs,
    featuricRules: [
      {
        id: 'aramaic-siyame',
        name: 'Estrangelo Final Flourish',
        targetGlyphId: '*',
        contextPosition: 'final',
        appendSvgPath: 'M 22 58 Q 10 72 28 80',
        offsetX: 0,
        offsetY: 0,
        enabled: true,
      },
    ],
  };
}

function createCherokeeWritingSystem(): WritingSystemConfig {
  const ch = (id: string, label: string, svgPath: string, advanceWidth = 76) =>
    g(id, label, svgPath, {
      enteringAnchor: { x: 14, y: 50 },
      exitingAnchor: { x: 86, y: 50 },
      advanceWidth,
      advanceHeight: 84,
    });

  const glyphs: Record<string, GlyphDefinition> = {};
  const addSyl = (keys: string[], label: string, svgPath: string, adv = 76) => {
    const def = ch(keys[0], label, svgPath, adv);
    for (const k of keys) {
      glyphs[k] = def;
      glyphs[k.toLowerCase()] = def;
    }
  };

  // Sequoyah Cherokee Syllabary: vowels + core syllabic blocks (mapped to both Romanized syllables & Unicode Cherokee!)
  addSyl(['a', 'Ꭰ'], 'Ꭰ (a)', 'M 28 22 L 28 74 M 28 22 C 74 22, 74 74, 28 74 M 18 22 L 36 22 M 18 74 L 36 74');
  addSyl(['e', 'Ꭱ'], 'Ꭱ (e)', 'M 28 22 L 28 74 M 28 22 L 62 22 C 74 22, 74 48, 52 48 L 28 48 L 68 74');
  addSyl(['i', 'Ꭲ'], 'Ꭲ (i)', 'M 24 22 L 76 22 M 50 22 L 50 74 M 38 74 L 62 74');
  addSyl(['o', 'Ꭳ'], 'Ꭳ (o)', 'M 54 20 C 32 20, 32 46, 54 46 C 72 46, 72 74, 48 74 C 30 74, 28 58, 34 52');
  addSyl(['u', 'Ꭴ'], 'Ꭴ (u)', 'M 52 20 C 76 20, 76 74, 50 74 C 24 74, 24 20, 52 20 M 44 48 L 80 48');
  addSyl(['v', 'Ꭵ'], 'Ꭵ (v)', 'M 50 24 L 50 74 M 26 24 C 34 44, 66 44, 74 24');

  addSyl(['ga', 'Ꭶ'], 'Ꭶ (ga)', 'M 66 28 C 40 16, 26 36, 48 48 C 72 58, 60 76, 30 70 M 22 48 L 76 48');
  addSyl(['ka', 'Ꭷ'], 'Ꭷ (ka)', 'M 26 24 L 26 74 M 68 24 L 26 48 L 68 74 M 60 22 L 76 22');
  addSyl(['ge', 'Ꭸ'], 'Ꭸ (ge)', 'M 24 44 C 24 22, 72 22, 72 46 L 40 46 M 32 46 L 32 74 M 50 46 L 68 74');
  addSyl(['gi', 'Ꭹ'], 'Ꭹ (gi)', 'M 28 24 L 50 56 L 72 24 M 50 56 L 50 78 M 24 52 C 36 38, 64 38, 76 52');
  addSyl(['go', 'Ꭺ'], 'Ꭺ (go)', 'M 28 74 L 50 22 L 72 74 M 36 54 L 64 54 M 66 22 C 78 36, 78 60, 66 72');
  addSyl(['gu', 'Ꭻ'], 'Ꭻ (gu)', 'M 28 22 L 62 22 L 32 74 L 68 74 M 24 48 L 56 48');
  addSyl(['gv', 'Ꭼ'], 'Ꭼ (gv)', 'M 64 24 L 30 24 L 30 72 L 66 72 M 30 48 L 62 48 M 74 34 L 74 64');

  addSyl(['ha', 'Ꭽ'], 'Ꭽ (ha)', 'M 28 74 L 28 24 M 48 24 L 48 74 M 28 48 L 68 48 M 58 24 C 76 24, 76 74, 58 74');
  addSyl(['he', 'Ꭾ'], 'Ꭾ (he)', 'M 26 24 L 74 24 M 50 24 L 28 72 L 74 72');
  addSyl(['hi', 'Ꭿ'], 'Ꭿ (hi)', 'M 28 74 L 28 22 M 66 22 L 66 74 M 28 48 L 66 48 M 36 22 C 44 36, 56 36, 64 22');
  addSyl(['ho', 'Ꮀ'], 'Ꮀ (ho)', 'M 28 74 L 28 22 M 28 48 L 66 48 M 66 22 C 80 34, 80 62, 66 74');
  addSyl(['hu', 'Ꮁ'], 'Ꮁ (hu)', 'M 30 22 L 30 74 M 68 22 L 68 74 M 30 48 L 68 48 M 20 22 L 40 22');
  addSyl(['hv', 'Ꮂ'], 'Ꮂ (hv)', 'M 28 74 L 50 22 L 72 74 M 20 50 L 80 50');

  addSyl(['la', 'Ꮃ'], 'Ꮃ (la)', 'M 20 24 L 36 74 L 50 38 L 64 74 L 80 24', 82);
  addSyl(['le', 'Ꮄ'], 'Ꮄ (le)', 'M 30 22 L 30 74 M 20 74 L 72 74 M 52 22 L 52 54');
  addSyl(['li', 'Ꮅ'], 'Ꮅ (li)', 'M 32 22 L 32 74 M 24 22 L 58 22 C 74 22, 74 50, 56 50 L 32 50');
  addSyl(['lo', 'Ꮆ'], 'Ꮆ (lo)', 'M 68 30 C 32 18, 28 74, 68 68 M 48 50 L 74 50 L 74 74');
  addSyl(['lu', 'Ꮇ'], 'Ꮇ (lu)', 'M 26 74 L 26 24 L 50 56 L 74 24 L 74 74 M 20 74 L 34 74');
  addSyl(['lv', 'Ꮈ'], 'Ꮈ (lv)', 'M 32 22 L 32 74 M 32 48 L 68 48 M 68 22 L 68 62');

  addSyl(['ma', 'Ꮉ'], 'Ꮉ (ma)', 'M 26 74 L 26 24 L 50 52 L 74 24 L 74 74 M 44 14 L 56 20');
  addSyl(['me', 'Ꮊ'], 'Ꮊ (me)', 'M 54 22 C 74 22, 74 74, 50 74 C 26 74, 26 42, 48 42');
  addSyl(['mi', 'Ꮋ'], 'Ꮋ (mi)', 'M 28 22 L 28 74 M 70 22 L 70 74 M 28 48 L 70 48 M 42 74 L 56 74');
  addSyl(['mo', 'Ꮌ'], 'Ꮌ (mo)', 'M 26 74 L 40 24 L 54 60 L 74 24 M 24 52 L 64 52');
  addSyl(['mu', 'Ꮍ'], 'Ꮍ (mu)', 'M 26 24 L 50 58 L 74 24 M 50 58 L 50 82');

  addSyl(['na', 'hna', 'nah', 'Ꮎ', 'Ꮏ', 'Ꮐ'], 'Ꮎ (na)', 'M 26 74 L 26 24 M 72 24 L 72 74 M 26 48 L 72 48 M 36 74 L 62 74');
  addSyl(['ne', 'Ꮑ'], 'Ꮑ (ne)', 'M 28 74 L 28 22 L 72 74 L 72 22 M 22 48 L 46 48');
  addSyl(['ni', 'Ꮒ'], 'Ꮒ (ni)', 'M 28 22 L 28 74 M 28 44 C 46 30, 68 34, 68 74');
  addSyl(['no', 'Ꮓ'], 'Ꮓ (no)', 'M 26 24 L 74 24 L 26 74 L 74 74');
  addSyl(['nu', 'Ꮔ'], 'Ꮔ (nu)', 'M 30 22 L 30 74 M 58 22 L 58 74 M 18 48 L 78 48');
  addSyl(['nv', 'Ꮕ'], 'Ꮕ (nv)', 'M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 50 22 L 50 74');

  addSyl(['qua', 'kwa', 'Ꮖ'], 'Ꮖ (qua)', 'M 22 24 L 78 24 M 50 24 L 50 74 M 26 48 C 26 72, 74 72, 74 48');
  addSyl(['que', 'kwe', 'Ꮗ'], 'Ꮗ (que)', 'M 24 24 L 72 24 M 36 24 L 36 74 M 36 52 C 74 38, 74 74, 36 74');
  addSyl(['qui', 'kwi', 'Ꮘ'], 'Ꮘ (qui)', 'M 32 24 C 58 18, 64 46, 36 50 C 66 52, 68 78, 34 72 M 50 16 L 50 82');
  addSyl(['quo', 'kwo', 'Ꮙ'], 'Ꮙ (quo)', 'M 28 22 L 50 74 L 72 22 M 36 42 L 64 42');
  addSyl(['quu', 'kwu', 'Ꮚ'], 'Ꮚ (quu)', 'M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 22 48 L 78 48');
  addSyl(['quv', 'kwv', 'Ꮛ'], 'Ꮛ (quv)', 'M 64 26 C 32 18, 28 48, 52 50 C 28 50, 28 78, 66 68 M 20 50 L 76 50');

  addSyl(['sa', 'Ꮜ'], 'Ꮜ (sa)', 'M 32 22 L 68 22 L 68 48 L 32 48 L 32 74 L 72 74');
  addSyl(['s', 'Ꮝ'], 'Ꮝ (s)', 'M 50 22 C 70 22, 70 46, 50 48 C 30 50, 30 74, 50 74 C 70 74, 70 50, 50 48 C 30 46, 30 22, 50 22');
  addSyl(['se', 'Ꮞ'], 'Ꮞ (se)', 'M 42 22 L 42 74 M 42 22 C 74 22, 74 52, 42 52 M 26 44 L 42 44');
  addSyl(['si', 'Ꮟ'], 'Ꮟ (si)', 'M 28 74 L 28 24 L 68 24 M 28 48 L 62 48 M 62 48 L 62 74');
  addSyl(['so', 'Ꮠ'], 'Ꮠ (so)', 'M 66 26 C 32 16, 26 74, 66 66 M 66 24 L 66 74');
  addSyl(['su', 'Ꮡ'], 'Ꮡ (su)', 'M 28 22 L 28 62 C 28 76, 70 76, 70 62 L 70 22 M 20 48 L 80 48');
  addSyl(['sv', 'Ꮢ'], 'Ꮢ (sv)', 'M 28 22 L 28 74 M 28 22 L 58 22 C 74 22, 74 48, 56 48 L 28 48 L 70 74');

  addSyl(['da', 'ta', 'Ꮣ', 'Ꮤ'], 'Ꮣ (da)', 'M 32 74 L 32 24 M 22 24 L 72 24 C 72 52, 58 74, 32 74');
  addSyl(['de', 'te', 'Ꮥ', 'Ꮦ'], 'Ꮥ (de)', 'M 66 28 C 34 16, 28 46, 52 50 C 76 54, 64 78, 28 68 M 20 48 L 76 48');
  addSyl(['di', 'ti', 'Ꮧ', 'Ꮨ'], 'Ꮧ (di)', 'M 26 22 L 26 74 M 46 22 L 46 74 M 20 22 L 76 22');
  addSyl(['do', 'to', 'Ꮩ'], 'Ꮩ (do)', 'M 26 22 L 50 74 L 74 22 M 20 22 L 80 22');
  addSyl(['du', 'tu', 'Ꮪ'], 'Ꮪ (du)', 'M 50 20 L 26 52 L 50 74 L 74 52 L 50 20');
  addSyl(['dv', 'tv', 'Ꮫ'], 'Ꮫ (dv)', 'M 64 26 C 34 18, 28 48, 52 50 C 74 52, 68 78, 32 70 M 50 18 L 50 82');

  addSyl(['dla', 'tla', 'Ꮬ', 'Ꮭ'], 'Ꮭ (tla)', 'M 26 24 C 26 52, 54 52, 54 24 L 54 74 L 76 74');
  addSyl(['dle', 'tle', 'Ꮮ'], 'Ꮮ (tle)', 'M 32 22 L 32 74 L 70 74 M 24 46 L 56 46');
  addSyl(['dli', 'tli', 'Ꮯ'], 'Ꮯ (tli)', 'M 66 32 C 28 22, 28 74, 66 64 M 44 20 L 44 78');
  addSyl(['dlo', 'tlo', 'Ꮰ'], 'Ꮰ (tlo)', 'M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 28 64 L 72 34');
  addSyl(['dlu', 'tlu', 'Ꮱ'], 'Ꮱ (tlu)', 'M 28 24 L 28 74 M 72 24 L 72 74 M 28 48 L 72 48 L 50 22 L 28 48');
  addSyl(['dlv', 'tlv', 'Ꮲ'], 'Ꮲ (tlv)', 'M 30 74 L 30 22 L 62 22 C 76 22, 76 50, 56 50 L 30 50');

  addSyl(['tsa', 'Ꮳ'], 'Ꮳ (tsa)', 'M 22 24 L 78 24 M 50 24 L 50 74 M 32 50 C 32 74, 68 74, 68 50');
  addSyl(['tse', 'Ꮴ'], 'Ꮴ (tse)', 'M 26 24 L 26 74 M 56 24 L 56 74 M 26 48 L 76 48 M 56 74 L 78 74');
  addSyl(['tsi', 'Ꮵ'], 'Ꮵ (tsi)', 'M 30 24 L 70 24 M 50 24 L 50 64 C 50 76, 28 76, 26 62 M 72 36 L 72 74');
  addSyl(['tso', 'Ꮶ'], 'Ꮶ (tso)', 'M 26 24 L 74 24 L 74 74 L 26 74 L 26 24 M 26 48 L 74 48');
  addSyl(['tsu', 'Ꮷ'], 'Ꮷ (tsu)', 'M 26 24 L 26 64 C 26 76, 74 76, 74 64 L 74 24 M 26 46 L 74 46');
  addSyl(['tsv', 'Ꮸ'], 'Ꮸ (tsv)', 'M 24 24 L 44 74 M 64 24 L 44 74 M 74 24 L 74 74');

  addSyl(['wa', 'Ꮹ'], 'Ꮹ (wa)', 'M 24 74 L 42 22 L 58 74 M 30 54 L 52 54 M 62 22 L 78 74');
  addSyl(['we', 'Ꮺ'], 'Ꮺ (we)', 'M 22 26 L 36 74 L 50 40 L 64 74 L 78 26 M 20 50 L 80 50', 82);
  addSyl(['wi', 'Ꮻ'], 'Ꮻ (wi)', 'M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 26 26 C 36 44, 64 44, 74 26');
  addSyl(['wo', 'Ꮼ'], 'Ꮼ (wo)', 'M 66 28 C 28 18, 26 74, 68 68 M 20 50 L 58 50');
  addSyl(['wu', 'Ꮽ'], 'Ꮽ (wu)', 'M 28 24 L 28 62 C 28 76, 70 76, 70 62 L 70 24 M 50 24 L 50 74');
  addSyl(['wv', 'Ꮾ'], 'Ꮾ (wv)', 'M 28 24 L 50 74 L 72 24 M 50 24 L 50 74');

  addSyl(['ya', 'Ꮿ'], 'Ꮿ (ya)', 'M 50 22 L 50 74 M 26 24 C 36 46, 64 46, 74 24 M 26 72 C 36 52, 64 52, 74 72');
  addSyl(['ye', 'Ᏸ'], 'Ᏸ (ye)', 'M 30 22 L 66 22 C 76 22, 76 46, 54 46 C 78 46, 78 74, 54 74 L 30 74 M 30 22 L 30 74');
  addSyl(['yi', 'Ᏹ'], 'Ᏹ (yi)', 'M 34 22 L 34 74 M 34 48 L 68 22 M 46 40 L 72 74');
  addSyl(['yo', 'Ᏺ'], 'Ᏺ (yo)', 'M 50 20 L 28 74 M 50 20 L 72 74 M 22 48 L 78 48');
  addSyl(['yu', 'Ᏻ'], 'Ᏻ (yu)', 'M 28 32 C 50 18, 72 32, 72 52 C 72 74, 28 74, 28 52 M 28 32 L 28 74');
  addSyl(['yv', 'Ᏼ'], 'Ᏼ (yv)', 'M 28 22 L 28 74 M 28 22 L 58 22 C 74 22, 74 46, 56 46 L 28 46 C 76 46, 76 74, 54 74 L 28 74');

  // Single-character consonantal/punctuation safety fallbacks (zero SynthesizeFallback on arbitrary clusters)
  glyphs.g = glyphs.ga;
  glyphs.k = glyphs.ka;
  glyphs.d = glyphs.da;
  glyphs.t = glyphs.ta;
  glyphs.h = glyphs.ha;
  glyphs.l = glyphs.la;
  glyphs.m = glyphs.ma;
  glyphs.n = glyphs.na;
  glyphs.w = glyphs.wa;
  glyphs.y = glyphs.ya;
  glyphs.q = glyphs.qua;
  glyphs.qu = glyphs.qua;
  glyphs.tl = glyphs.tla;
  glyphs.ts = glyphs.tsa;
  glyphs["'"] = ch("'", "' (glottal)", 'M 48 18 C 54 26, 52 36, 44 40', 36);
  glyphs['-'] = ch('-', '-', 'M 28 50 L 72 50', 44);

  return {
    name: 'Cherokee Syllabary (ᏣᎳᎩ)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: true,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [],
  };
}

function createMongolianWritingSystem(): WritingSystemConfig {
  // Traditional Vertical Mongolian Script (Монгол бичиг / ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ):
  // Top-to-Bottom words connected along a vertical x=50 spine, columns flowing Left-to-Right (TTB_LTR).
  const vm = (
    id: string,
    label: string,
    svgPath: string,
    opts?: { initialPath?: string; medialPath?: string; finalPath?: string; advanceHeight?: number }
  ): GlyphDefinition =>
    g(id, label, svgPath, {
      enteringAnchor: { x: 50, y: 10 },
      exitingAnchor: { x: 50, y: 90 },
      advanceWidth: 74,
      advanceHeight: opts?.advanceHeight ?? 78,
      initialPath: opts?.initialPath,
      medialPath: opts?.medialPath,
      finalPath: opts?.finalPath,
    });

  // Crown (titem) / Tooth (shud) / Shin (shilbe) / Belly (gedes) / Bow (num) / Tail (suul) geometry
  const aDef = vm('a', 'ᠠ (a)', 'M 50 10 L 50 90 M 50 42 L 74 48 L 50 56', {
    initialPath: 'M 32 16 C 44 12, 66 20, 50 32 L 50 90 M 50 50 L 74 56 L 50 64',
    finalPath: 'M 50 10 L 50 66 Q 66 86 86 72',
  });
  const eDef = vm('e', 'ᠡ (e)', 'M 50 10 L 50 90 M 50 44 L 72 52 L 50 58', {
    initialPath: 'M 50 14 L 50 90 M 50 42 L 74 48 L 50 56',
    finalPath: 'M 50 10 L 50 68 Q 34 86 18 72',
  });
  const iDef = vm('i', 'ᠢ (i)', 'M 50 10 L 50 90 M 50 32 C 74 36, 74 62, 50 66', {
    initialPath: 'M 34 16 L 50 28 L 50 90 M 50 42 L 74 50 L 50 58',
    finalPath: 'M 50 10 L 50 54 C 76 58, 76 80, 50 86 L 26 78',
  });
  const oDef = vm('o', 'ᠣ (o/u)', 'M 50 10 L 50 34 C 78 38, 78 72, 50 74 L 50 90', {
    initialPath: 'M 32 16 L 50 30 C 78 34, 78 68, 50 70 L 50 90',
    finalPath: 'M 50 10 L 50 44 C 78 48, 78 78, 50 80 Q 62 92 84 82',
  });
  const oeDef = vm('ö', 'ᠥ (ö/ü)', 'M 50 10 L 50 30 C 78 34, 78 66, 50 68 L 50 90 M 50 68 L 76 76 L 50 82', {
    initialPath: 'M 32 16 L 50 28 C 78 32, 78 64, 50 66 L 50 90 M 50 66 L 76 74',
    finalPath: 'M 50 10 L 50 42 C 78 46, 78 74, 50 76 L 24 84',
  });
  const nDef = vm('n', 'ᠨ (n)', 'M 50 10 L 50 90 M 50 42 L 72 48 L 50 54 M 24 44 A 4 4 0 1 0 32 44 A 4 4 0 1 0 24 44', {
    finalPath: 'M 50 10 L 50 62 Q 68 84 86 70',
  });
  const ngDef = vm('ng', 'ᠩ (ng)', 'M 50 10 L 50 90 M 50 36 L 72 42 L 50 50 M 50 56 C 72 60, 72 78, 50 82');
  const bDef = vm('b', 'ᠪ (b/p)', 'M 50 10 L 50 28 C 22 32, 22 68, 50 72 L 50 90', {
    finalPath: 'M 50 10 L 50 44 C 24 48, 24 78, 50 80 L 76 76',
  });
  const pDef = vm('p', 'ᠫ (p)', 'M 50 10 L 50 28 C 22 32, 22 68, 50 72 L 50 90 M 20 26 L 34 32');
  const khDef = vm('kh', 'ᠬ (kh/q)', 'M 50 10 L 50 30 L 74 38 L 50 48 L 74 58 L 50 68 L 50 90 M 22 36 A 4 4 0 1 0 30 36 A 4 4 0 1 0 22 36');
  const ghDef = vm('gh', 'ᠭ (gh)', 'M 50 10 L 50 30 L 74 38 L 50 48 L 74 58 L 50 68 L 50 90 M 22 34 A 4 4 0 1 0 30 34 M 22 52 A 4 4 0 1 0 30 52');
  const gDef = vm('g', 'ᠺ (k/g)', 'M 50 10 L 50 28 C 22 32, 22 58, 50 62 L 50 90 M 50 44 L 74 52');
  const mDef = vm('m', 'ᠮ (m)', 'M 50 10 L 50 34 L 22 46 L 50 58 L 50 90 M 50 46 L 74 54', {
    finalPath: 'M 50 10 L 50 44 L 24 54 L 50 66 Q 68 88 86 72',
  });
  const lDef = vm('l', 'ᠯ (l)', 'M 50 10 L 50 44 L 76 34 L 50 64 L 50 90', {
    finalPath: 'M 50 10 L 50 50 L 78 38 L 50 72 Q 70 90 86 76',
  });
  const sDef = vm('s', 'ᠰ (s)', 'M 50 10 L 50 28 L 76 36 L 56 54 L 76 62 L 50 70 L 50 90');
  const shDef = vm('sh', 'ᠱ (sh)', 'M 50 10 L 50 28 L 76 36 L 56 54 L 76 62 L 50 70 L 50 90 M 22 36 A 4 4 0 1 0 30 36 M 22 54 A 4 4 0 1 0 30 54');
  const tDef = vm('t', 'ᠲ (t/d)', 'M 50 10 L 50 34 L 26 26 L 26 58 L 50 50 L 50 90 M 50 44 L 74 52');
  const dDef = vm('d', 'ᠳ (d)', 'M 50 10 L 50 34 C 24 38, 24 62, 50 66 L 50 90 M 50 48 L 76 54');
  const chDef = vm('ch', 'ᠴ (ch)', 'M 50 10 L 50 32 L 26 42 L 74 42 L 50 56 L 50 90');
  const jDef = vm('j', 'ᠵ (j)', 'M 50 10 L 50 32 L 76 48 L 50 64 L 50 90');
  const yDef = vm('y', 'ᠶ (y)', 'M 50 10 L 50 34 L 24 52 L 50 62 L 50 90');
  const rDef = vm('r', 'ᠷ (r)', 'M 50 10 L 50 36 L 76 46 L 50 54 L 30 66 L 50 72 L 50 90');
  const wDef = vm('w', 'ᠸ (w)', 'M 50 10 L 50 32 L 74 44 L 56 64 L 50 64 L 50 90');
  const tsDef = vm('ts', 'ᠼ (ts)', 'M 50 10 L 50 30 L 24 44 L 76 44 L 50 60 L 72 72 L 50 90');
  const lhDef = vm('lh', 'ᡀ (lh)', 'M 50 10 L 50 38 L 76 28 L 50 56 L 76 66 L 50 74 L 50 90');

  const glyphs: Record<string, GlyphDefinition> = {
    a: aDef, e: eDef, i: iDef, o: oDef, u: oDef, ö: oeDef, ü: oeDef,
    aa: aDef, ee: eDef, ii: iDef, oo: oDef, uu: oDef, öö: oeDef, üü: oeDef,
    ā: aDef, ē: eDef, ī: iDef, ō: oDef, ū: oDef, ɵ: oeDef, ʊ: oDef,
    n: nDef, ng: ngDef, b: bDef, p: pDef, kh: khDef, q: khDef, gh: ghDef, x: khDef,
    k: gDef, g: gDef, m: mDef, l: lDef, s: sDef, sh: shDef, t: tDef, d: dDef,
    ch: chDef, j: jDef, y: yDef, r: rDef, w: wDef, ts: tsDef, dz: tsDef, lh: lhDef,
    '-': vm('-', '-', 'M 50 10 L 50 90', { advanceHeight: 42 }),
    // Mongolian Unicode (U+1820..U+1842)
    'ᠠ': aDef, 'ᠡ': eDef, 'ᠢ': iDef, 'ᠣ': oDef, 'ᠤ': oDef, 'ᠥ': oeDef, 'ᠦ': oeDef, 'ᠧ': eDef,
    'ᠨ': nDef, 'ᠩ': ngDef, 'ᠪ': bDef, 'ᠫ': pDef, 'ᠬ': khDef, 'ᠭ': ghDef,
    'ᠮ': mDef, 'ᠯ': lDef, 'ᠰ': sDef, 'ᠱ': shDef, 'ᠲ': tDef, 'ᠳ': dDef,
    'ᠴ': chDef, 'ᠵ': jDef, 'ᠶ': yDef, 'ᠷ': rDef, 'ᠸ': wDef, 'ᠺ': gDef, 'ᠼ': tsDef, 'ᡀ': lhDef,
    // Cyrillic Mongolian keys
    'а': aDef, 'э': eDef, 'и': iDef, 'о': oDef, 'у': oDef, 'ө': oeDef, 'ү': oeDef,
    'н': nDef, 'б': bDef, 'п': pDef, 'х': khDef, 'г': ghDef, 'к': gDef,
    'м': mDef, 'л': lDef, 'с': sDef, 'ш': shDef, 'т': tDef, 'д': dDef,
    'ч': chDef, 'ж': jDef, 'й': yDef, 'р': rDef, 'в': wDef, 'ц': tsDef, 'з': tsDef, 'я': aDef, 'е': eDef, 'ё': oDef, 'ю': oDef,
  };

  return {
    name: 'Traditional Vertical Mongolian (ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ)',
    flowDirection: 'TTB_LTR',
    cursiveBonding: true,
    contextualVariants: true,
    glyphScale: 0.72,
    letterSpacing: 0,
    lineSpacing: 84,
    wrapLimit: 360,
    glyphs,
    featuricRules: [
      {
        id: 'mongolian-suul',
        name: 'Final Spine Sweep (Suul)',
        targetGlyphId: '*',
        contextPosition: 'final',
        appendSvgPath: 'M 50 84 Q 70 96 86 78',
        offsetX: 0,
        offsetY: 0,
        enabled: true,
      },
    ],
  };
}

function createEgyptianWritingSystem(): WritingSystemConfig {
  const hg = (id: string, label: string, svgPath: string, adv = 78): GlyphDefinition =>
    g(id, label, svgPath, {
      enteringAnchor: { x: 12, y: 52 },
      exitingAnchor: { x: 88, y: 52 },
      advanceWidth: adv,
      advanceHeight: 84,
    });

  // Iconic Middle Egyptian Uniliterals + Biliterals/Triliterals & Determinatives
  const aleph = hg("'", '𓄿 (ꜣ Vulture)', 'M 54 22 C 66 20, 72 30, 58 34 C 66 48, 56 68, 38 74 M 50 48 L 28 66 M 48 74 L 66 74');
  const reed = hg('i', '𓇋 (j Reed)', 'M 42 78 L 42 20 C 58 18, 62 42, 42 46 M 32 78 L 54 78');
  const ayin = hg('aa', '𓂝 (ꜥ Forearm)', 'M 22 48 L 56 58 L 76 58 M 76 58 C 82 54, 82 64, 72 64 M 22 48 L 28 36 L 34 48');
  const chick = hg('w', '𓅱 (w Quail Chick)', 'M 60 28 C 72 28, 72 42, 58 42 C 64 56, 48 68, 34 62 L 26 68 M 48 66 L 46 78 M 58 64 L 62 78');
  const foot = hg('b', '𓃀 (b Foot)', 'M 44 20 L 44 62 L 22 72 L 72 72 L 72 64 L 54 60 L 54 20 Z');
  const stool = hg('p', '𓊪 (p Stool)', 'M 24 30 L 76 30 L 76 72 L 24 72 Z M 36 42 L 64 42 M 36 58 L 64 58');
  const viper = hg('f', '𓆑 (f Horned Viper)', 'M 22 64 C 36 48, 54 74, 76 56 M 72 52 L 68 38 M 78 52 L 82 38');
  const owl = hg('m', '𓅓 (m Owl)', 'M 36 28 C 36 18, 62 18, 62 28 C 66 52, 58 72, 40 74 M 38 30 A 3 3 0 1 0 44 30 M 54 30 A 3 3 0 1 0 60 30 M 46 74 L 46 80 M 54 74 L 54 80');
  const water = hg('n', '𓈖 (n Water Ripple)', 'M 18 54 L 30 42 L 42 54 L 54 42 L 66 54 L 78 42 L 84 48');
  const mouth = hg('r', '𓂋 (r Mouth)', 'M 20 50 Q 50 30 80 50 Q 50 70 20 50 Z');
  const shelter = hg('h', '𓉔 (h Reed Shelter)', 'M 28 74 L 28 24 L 72 24 L 72 56 L 44 56 L 44 74');
  const flax = hg('hh', '𓎛 (ḥ Twisted Flax)', 'M 50 18 C 34 26, 66 38, 50 48 C 34 58, 66 70, 50 78 C 38 78, 38 66, 50 64');
  const placenta = hg('kh', '𓐍 (ḫ Sieve)', 'M 50 22 A 26 26 0 1 0 50 74 A 26 26 0 1 0 50 22 M 26 38 L 74 38 M 24 48 L 76 48 M 26 58 L 74 58');
  const belly = hg('xh', '𓄡 (ẖ Belly/Tail)', 'M 24 42 C 42 26, 64 26, 74 44 C 78 58, 66 72, 48 64 M 24 42 L 18 68');
  const cloth = hg('s', '𓋴 (s Folded Cloth)', 'M 38 76 L 38 24 C 38 14, 62 14, 62 28 L 62 56 L 38 56');
  const bolt = hg('z', '𓊃 (z Door Bolt)', 'M 18 50 L 82 50 M 36 40 L 36 60 M 64 40 L 64 60');
  const pool = hg('sh', '𓈙 (š Pool)', 'M 20 36 L 80 36 L 80 64 L 20 64 Z M 28 46 L 72 46 M 28 54 L 72 54');
  const hill = hg('q', '𓈎 (q Hill Slope)', 'M 22 70 L 74 70 L 74 26 C 54 32, 36 48, 22 70 Z');
  const basket = hg('k', '𓎡 (k Basket w/ Handle)', 'M 28 44 L 74 44 C 74 72, 28 72, 28 44 Z M 28 50 C 16 48, 16 62, 28 60');
  const stand = hg('g', '𓎼 (g Jar Stand)', 'M 26 28 L 74 28 L 66 74 L 34 74 Z M 42 54 L 58 54');
  const loaf = hg('t', '𓏏 (t Bread Loaf)', 'M 22 64 C 22 32, 78 32, 78 64 Z');
  const tether = hg('th', '𓍿 (ṯ Tethering Rope)', 'M 24 50 C 32 34, 68 34, 76 50 M 34 40 L 34 70 M 66 40 L 66 70 M 22 50 A 4 4 0 1 0 22 51 M 78 50 A 4 4 0 1 0 78 51');
  const hand = hg('d', '𓂧 (d Hand)', 'M 20 56 L 64 56 C 78 56, 78 44, 64 44 L 40 44 L 34 32 L 24 44');
  const cobra = hg('dj', '𓆓 (ḏ Cobra)', 'M 32 76 L 68 76 C 58 64, 48 56, 56 34 C 60 22, 44 18, 40 28 C 36 38, 48 48, 44 76');

  // Famous Biliterals / Triliterals / Logograms
  const ankh = hg('ankh', '𓋹 (ꜥnḫ Life)', 'M 50 42 C 36 42, 36 18, 50 18 C 64 18, 64 42, 50 42 M 50 42 L 50 82 M 28 48 L 72 48');
  const nefer = hg('nfr', '𓄤 (nfr Good/Beauty)', 'M 50 18 L 50 54 M 36 30 L 64 30 M 36 40 L 64 40 M 50 54 C 30 56, 30 82, 50 82 C 70 82, 70 56, 50 54');
  const house = hg('pr', '𓉐 (pr House)', 'M 24 24 L 76 24 L 76 74 L 58 74 M 42 74 L 24 74 L 24 24');
  const sun = hg('ra', '𓇳 (rꜥ Sun Disk)', 'M 50 22 A 28 28 0 1 0 50 78 A 28 28 0 1 0 50 22 M 46 50 A 4 4 0 1 0 54 50 A 4 4 0 1 0 46 50');
  const god = hg('ntr', '𓊹 (nṯr God/Standard)', 'M 36 20 L 36 80 M 36 22 L 72 22 L 72 42 L 36 42 M 36 30 L 66 30');
  const eye = hg('ir', '𓁹 (jr Eye)', 'M 18 50 Q 50 28 82 50 Q 50 72 18 50 Z M 44 50 A 6 6 0 1 0 56 50 A 6 6 0 1 0 44 50');
  const waters = hg('mw', '𓈗 (mw Waters)', 'M 18 34 L 30 24 L 42 34 L 54 24 L 66 34 L 78 24 M 18 52 L 30 42 L 42 52 L 54 42 L 66 52 L 78 42 M 18 70 L 30 60 L 42 70 L 54 60 L 66 70 L 78 60');
  const swallow = hg('wr', '𓅨 (wr Great)', 'M 24 58 L 54 46 C 68 38, 72 22, 58 24 C 48 26, 46 40, 32 48 L 18 52 M 44 54 L 42 74 M 54 52 L 58 74');
  const town = hg('kmt', '𓊖 (niwt/kmt Town)', 'M 50 22 A 28 28 0 1 0 50 78 A 28 28 0 1 0 50 22 M 30 30 L 70 70 M 70 30 L 30 70');

  const glyphs: Record<string, GlyphDefinition> = {
    "'": aleph, '3': aleph, 'ʔ': aleph, 'ꜣ': aleph, a: aleph, ā: aleph,
    i: reed, j: reed, y: reed, ī: reed,
    aa: ayin, 'ʕ': ayin, 'ꜥ': ayin,
    w: chick, u: chick, ū: chick, o: chick,
    b: foot, p: stool, f: viper, m: owl, n: water, r: mouth,
    h: shelter, hh: flax, 'ħ': flax, kh: placenta, x: placenta, 'ḫ': placenta,
    xh: belly, 'ç': belly, 'ẖ': belly,
    s: cloth, z: bolt, sh: pool, 'ʃ': pool, 'š': pool,
    q: hill, k: basket, g: stand,
    t: loaf, e: loaf, th: tether, tj: tether, c: tether, 'ṯ': tether,
    d: hand, dj: cobra, 'ɟ': cobra, 'ḏ': cobra,
    '-': hg('-', '-', 'M 28 50 L 72 50', 44),
    ankh, '☥': ankh, nfr: nefer, pr: house, ra: sun, ntr: god, ir: eye, mw: waters, wr: swallow, kmt: town,
    // Gardiner / Unicode Egyptian Hieroglyphs
    '𓄿': aleph, '𓇋': reed, '𓂝': ayin, '𓅱': chick, '𓃀': foot, '𓊪': stool, '𓆑': viper,
    '𓅓': owl, '𓈖': water, '𓂋': mouth, '𓉔': shelter, '𓎛': flax, '𓐍': placenta, '𓄡': belly,
    '𓋴': cloth, '𓊃': bolt, '𓈙': pool, '𓈎': hill, '𓎡': basket, '𓎼': stand, '𓏏': loaf,
    '𓍿': tether, '𓂧': hand, '𓆓': cobra,
    '𓋹': ankh, '𓄤': nefer, '𓉐': house, '𓇳': sun, '𓊹': god, '𓁹': eye, '𓈗': waters, '𓅨': swallow, '𓊖': town, '𓆎': town,
    '𓀀': hg('𓀀', '𓀀 (Man det.)', 'M 50 22 A 8 8 0 1 0 50 38 A 8 8 0 1 0 50 22 M 46 38 L 46 60 L 30 76 L 56 76 L 56 58'),
    '𓊮': hg('𓊮', '𓊮 (Fire det.)', 'M 26 72 L 74 72 M 50 72 C 36 52, 46 34, 52 22 C 62 38, 66 54, 50 72'),
    '𓇯': hg('𓇯', '𓇯 (Sky det.)', 'M 20 32 L 80 32 L 72 44 L 28 44 Z M 22 44 L 22 56 M 78 44 L 78 56'),
    '𓏤': hg('𓏤', '𓏤 (One stroke)', 'M 50 24 L 50 76', 40),
  };

  return {
    name: 'Egyptian Hieroglyphs (𓂋𓈖 𓆎𓅓𓏏𓊖)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: false,
    glyphScale: 0.72,
    letterSpacing: 6,
    lineSpacing: 90,
    wrapLimit: 680,
    glyphs,
    featuricRules: [
      {
        id: 'egyptian-cartouche',
        name: 'Royal Cartouche Frame (Initial)',
        targetGlyphId: '*',
        contextPosition: 'initial',
        appendSvgPath: 'M 14 14 L 88 14 M 14 86 L 88 86 M 14 14 C 4 30, 4 70, 14 86',
        offsetX: 0,
        offsetY: 0,
        enabled: false,
      },
    ],
  };
}

function createCopticWritingSystem(): WritingSystemConfig {
  const cp = (id: string, label: string, svgPath: string, advanceWidth = 74): GlyphDefinition =>
    g(id, label, svgPath, {
      enteringAnchor: { x: 14, y: 52 },
      exitingAnchor: { x: 86, y: 52 },
      advanceWidth,
      advanceHeight: 82,
    });

  const glyphs: Record<string, GlyphDefinition> = {};
  const addCopt = (keys: string[], label: string, svgPath: string, adv = 74) => {
    const def = cp(keys[0], label, svgPath, adv);
    for (const k of keys) {
      glyphs[k] = def;
      glyphs[k.toLowerCase()] = def;
    }
  };

  // 24 Greek-derived Coptic letters + 7 Demotic-derived letters (with uppercase, lowercase & Romanized keys)
  addCopt(['a', 'Ⲁ', 'ⲁ'], 'Ⲁ/ⲁ (Alpha)', 'M 26 74 L 50 22 L 74 74 M 34 54 L 66 54');
  addCopt(['b', 'v', 'Ⲃ', 'ⲃ'], 'Ⲃ/ⲃ (Vida)', 'M 30 22 L 30 74 M 30 22 L 56 22 C 70 22, 70 46, 54 46 L 30 46 C 72 46, 72 74, 54 74 L 30 74');
  addCopt(['g', 'Ⲅ', 'ⲅ'], 'Ⲅ/ⲅ (Gamma)', 'M 32 74 L 32 24 L 72 24 L 72 34');
  addCopt(['d', 'Ⲇ', 'ⲇ'], 'Ⲇ/ⲇ (Dalda)', 'M 26 74 L 50 22 L 74 74 Z M 20 74 L 80 74');
  addCopt(['e', 'Ⲉ', 'ⲉ'], 'Ⲉ/ⲉ (Eie)', 'M 68 28 C 28 18, 28 78, 68 68 M 28 48 L 62 48');
  addCopt(['z', 'Ⲍ', 'ⲍ'], 'Ⲍ/ⲍ (Zeta)', 'M 26 24 L 72 24 L 26 74 L 74 74');
  addCopt(['ē', 'ee', 'Ⲏ', 'ⲏ'], 'Ⲏ/ⲏ (Hate)', 'M 28 22 L 28 74 M 70 22 L 70 74 M 28 48 L 70 48');
  addCopt(['th', 'Ⲑ', 'ⲑ'], 'Ⲑ/ⲑ (Thethe)', 'M 50 22 C 74 22, 74 74, 50 74 C 26 74, 26 22, 50 22 M 24 48 L 76 48');
  addCopt(['i', 'y', 'Ⲓ', 'ⲓ'], 'Ⲓ/ⲓ (Iauda)', 'M 50 22 L 50 74 M 38 22 L 62 22 M 38 74 L 62 74', 52);
  addCopt(['k', 'Ⲕ', 'ⲕ'], 'Ⲕ/ⲕ (Kapa)', 'M 30 22 L 30 74 M 68 22 L 32 48 L 70 74');
  addCopt(['l', 'Ⲗ', 'ⲗ'], 'Ⲗ/ⲗ (Laula)', 'M 26 74 L 50 22 L 74 74 M 20 74 L 34 74');
  addCopt(['m', 'Ⲙ', 'ⲙ'], 'Ⲙ/ⲙ (Mi)', 'M 24 74 L 24 24 C 34 52, 66 52, 76 24 L 76 74');
  addCopt(['n', 'Ⲛ', 'ⲛ'], 'Ⲛ/ⲛ (Ni)', 'M 28 74 L 28 24 L 72 74 L 72 24');
  addCopt(['ks', 'Ⲝ', 'ⲝ'], 'Ⲝ/ⲝ (Ksi)', 'M 30 24 L 70 24 M 26 48 L 74 48 M 30 74 L 70 74 M 50 24 L 50 74');
  addCopt(['o', 'Ⲟ', 'ⲟ'], 'Ⲟ/ⲟ (O)', 'M 50 24 C 74 24, 74 74, 50 74 C 26 74, 26 24, 50 24');
  addCopt(['p', 'Ⲡ', 'ⲡ'], 'Ⲡ/ⲡ (Pi)', 'M 28 74 L 28 24 L 72 24 L 72 74');
  addCopt(['r', 'Ⲣ', 'ⲣ'], 'Ⲣ/ⲣ (Ro)', 'M 32 74 L 32 24 L 58 24 C 74 24, 74 52, 56 52 L 32 52');
  addCopt(['s', 'Ⲥ', 'ⲥ'], 'Ⲥ/ⲥ (Sima)', 'M 68 28 C 28 18, 28 78, 68 68');
  addCopt(['t', 'Ⲧ', 'ⲧ'], 'Ⲧ/ⲧ (Tau)', 'M 24 24 L 76 24 M 50 24 L 50 74');
  addCopt(['u', 'w', 'Ⲩ', 'ⲩ'], 'Ⲩ/ⲩ (Ua)', 'M 26 24 L 50 52 L 74 24 M 50 52 L 50 76');
  addCopt(['ph', 'Ⲫ', 'ⲫ'], 'Ⲫ/ⲫ (Phi)', 'M 50 18 L 50 80 M 50 32 C 74 32, 74 64, 50 64 C 26 64, 26 32, 50 32');
  addCopt(['kh', 'x', 'Ⲭ', 'ⲭ'], 'Ⲭ/ⲭ (Khi)', 'M 28 24 L 72 74 M 72 24 L 28 74');
  addCopt(['ps', 'Ⲯ', 'ⲯ'], 'Ⲯ/ⲯ (Psi)', 'M 50 20 L 50 76 M 24 30 C 24 58, 76 58, 76 30');
  addCopt(['ō', 'oo', 'Ⲱ', 'ⲱ'], 'Ⲱ/ⲱ (Ou)', 'M 24 28 L 24 62 C 24 74, 48 74, 50 50 C 52 74, 76 74, 76 62 L 76 28');
  // 7 Demotic-derived Coptic letters
  addCopt(['sh', 'ʃ', 'Ϣ', 'ϣ'], 'Ϣ/ϣ (Shai)', 'M 24 28 L 24 64 L 76 64 L 76 28 M 50 28 L 50 64 M 50 64 L 50 80');
  addCopt(['f', 'Ϥ', 'ϥ'], 'Ϥ/ϥ (Fai)', 'M 48 20 C 32 28, 32 52, 52 54 L 74 54 M 52 40 L 52 78');
  addCopt(['hh', 'ⳉ', 'Ϧ', 'ϧ'], 'Ϧ/ϧ (Khai)', 'M 28 26 L 28 62 C 28 76, 68 76, 68 58 C 68 42, 42 42, 42 54 M 22 40 L 42 40');
  addCopt(['h', 'Ϩ', 'ϩ'], 'Ϩ/ϩ (Hori)', 'M 32 22 L 32 74 M 32 48 C 52 38, 70 46, 70 74');
  addCopt(['j', 'tʃ', 'Ϫ', 'ϫ'], 'Ϫ/ϫ (Janja)', 'M 26 42 L 66 24 L 46 50 L 72 50 C 72 74, 34 74, 32 58');
  addCopt(['c', 'ch', 'Ϭ', 'ϭ'], 'Ϭ/ϭ (Chima)', 'M 54 22 C 30 22, 28 74, 56 74 C 74 74, 74 52, 54 52 L 40 52');
  addCopt(['ti', 'ϯ', 'Ϯ'], 'Ϯ/ϯ (Ti)', 'M 24 24 L 76 24 M 50 24 L 50 76 M 40 52 L 60 52');
  addCopt(['ə', "'", 'ʔ'], "' (ə)", 'M 48 18 C 54 24, 52 32, 46 36', 40);
  addCopt(['-'], '-', 'M 28 50 L 72 50', 44);
  glyphs['̀'] = cp('̀', '̀', 'M 34 16 L 66 16', 24);

  return {
    name: 'Coptic Alphabet (Ⲙⲉⲧⲣⲉⲙⲛ̀ⲭⲏⲙⲓ)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: false,
    glyphScale: 0.70,
    letterSpacing: 4,
    lineSpacing: 86,
    wrapLimit: 680,
    glyphs,
    featuricRules: [
      {
        id: 'coptic-supralinear',
        name: 'Syllabic Supralinear Stroke',
        targetGlyphId: '*',
        contextPosition: 'initial',
        appendSvgPath: 'M 28 12 L 72 12',
        offsetX: 0,
        offsetY: 0,
        enabled: false,
      },
    ],
  };
}

function createNavajoWritingSystem(): WritingSystemConfig {
  const nv = (id: string, label: string, svgPath: string, advanceWidth = 72): GlyphDefinition =>
    g(id, label, svgPath, {
      enteringAnchor: { x: 14, y: 52 },
      exitingAnchor: { x: 86, y: 52 },
      advanceWidth,
      advanceHeight: 82,
    });

  const base = createLatinPrintGlyphs();
  const glyphs: Record<string, GlyphDefinition> = { ...base };

  // Navajo-specific barred L, glottal mark, digraphs/trigraphs, nasal & high-tone vowels
  const glottal = nv('ʼ', 'ʼ (glottal)', 'M 48 16 C 56 22, 54 34, 44 40', 36);
  const barredL = nv('ł', 'ł (voiceless lateral)', 'M 46 18 L 46 74 L 60 74 M 28 52 L 66 38', 58);
  const tl = nv('tł', 'tł', 'M 34 22 L 34 74 M 22 36 L 46 36 M 60 18 L 60 74 L 74 74 M 48 52 L 80 38', 80);
  const tlej = nv('tłʼ', 'tłʼ', 'M 28 22 L 28 74 M 18 36 L 38 36 M 52 18 L 52 74 L 66 74 M 42 52 L 72 38 M 80 18 C 86 24, 84 34, 76 38', 84);
  const ch = nv('ch', 'ch', 'M 48 40 C 26 32, 22 68, 48 64 M 56 20 L 56 74 M 56 48 C 68 38, 78 44, 78 74', 80);
  const chej = nv('chʼ', 'chʼ', 'M 44 40 C 24 32, 20 68, 44 64 M 52 20 L 52 74 M 52 48 C 64 38, 72 44, 72 74 M 80 18 C 86 24, 84 34, 76 38', 84);
  const ts = nv('ts', 'ts', 'M 34 22 L 34 74 M 22 36 L 46 36 M 74 42 C 52 34, 52 50, 66 54 C 80 58, 76 74, 52 68', 78);
  const tsej = nv('tsʼ', 'tsʼ', 'M 28 22 L 28 74 M 18 36 L 38 36 M 68 42 C 48 34, 48 50, 60 54 C 72 58, 70 74, 48 68 M 80 18 C 86 24, 84 34, 76 38', 84);
  const tej = nv('tʼ', 'tʼ', 'M 40 22 L 40 74 M 24 36 L 56 36 M 72 18 C 78 24, 76 34, 68 38', 74);
  const kej = nv('kʼ', 'kʼ', 'M 32 18 L 32 74 M 62 36 L 34 54 L 64 74 M 76 18 C 82 24, 80 34, 72 38', 76);
  const gh = nv('gh', 'gh', 'M 44 42 C 26 36, 26 68, 46 64 L 46 78 C 46 86, 26 86, 24 76 M 56 20 L 56 74 M 56 48 C 68 38, 78 44, 78 74', 82);
  const zh = nv('zh', 'zh', 'M 22 40 L 48 40 L 22 72 L 48 72 M 58 20 L 58 74 M 58 48 C 70 38, 80 44, 80 74', 82);
  const kw = nv('kw', 'kw', 'M 24 20 L 24 74 M 46 38 L 26 54 L 48 74 M 52 40 L 60 74 L 68 50 L 76 74 L 84 40', 86);
  const hw = nv('hw', 'hw', 'M 24 20 L 24 74 M 24 48 C 36 38, 46 44, 46 74 M 52 40 L 60 74 L 68 50 L 76 74 L 84 40', 86);

  glyphs['ʼ'] = glottal;
  glyphs["'"] = glottal;
  glyphs['ʔ'] = glottal;
  glyphs['ł'] = barredL;
  glyphs['ɬ'] = barredL;
  glyphs['tł'] = tl;
  glyphs['tɬ'] = tl;
  glyphs['tłʼ'] = tlej;
  glyphs['tɬʼ'] = tlej;
  glyphs['tɬʰ'] = tl;
  glyphs['ch'] = ch;
  glyphs['chʼ'] = chej;
  glyphs['tʃ'] = ch;
  glyphs['tʃʰ'] = ch;
  glyphs['tʃʼ'] = chej;
  glyphs['ts'] = ts;
  glyphs['tsʰ'] = ts;
  glyphs['tsʼ'] = tsej;
  glyphs['tʼ'] = tej;
  glyphs['kʼ'] = kej;
  glyphs['gh'] = gh;
  glyphs['ɣ'] = gh;
  glyphs['zh'] = zh;
  glyphs['ʒ'] = zh;
  glyphs['kw'] = kw;
  glyphs['kʷ'] = kw;
  glyphs['hw'] = hw;
  glyphs['dl'] = nv('dl', 'dl', 'M 48 20 L 48 74 M 48 44 C 24 38, 24 72, 48 68 M 66 20 L 66 74', 76);
  glyphs['dz'] = nv('dz', 'dz', 'M 44 20 L 44 74 M 44 44 C 22 38, 22 72, 44 68 M 54 40 L 80 40 L 54 72 L 80 72', 82);

  // Navajo High-Tone & Nasalized Ogonek Vowels
  const aPath = base.a.svgPath;
  const ePath = base.e.svgPath;
  const iPath = base.i.svgPath;
  const oPath = base.o.svgPath;
  const acute = ' M 46 28 L 58 14';
  const ogonek = ' M 54 74 C 50 84, 62 88, 66 80';

  glyphs['á'] = nv('á', 'á (high tone)', `${aPath}${acute}`, 66);
  glyphs['é'] = nv('é', 'é (high tone)', `${ePath}${acute}`, 66);
  glyphs['í'] = nv('í', 'í (high tone)', `${iPath}${acute}`, 48);
  glyphs['ó'] = nv('ó', 'ó (high tone)', `${oPath}${acute}`, 66);
  glyphs['ą'] = nv('ą', 'ą (nasal)', `${aPath}${ogonek}`, 66);
  glyphs['ę'] = nv('ę', 'ę (nasal)', `${ePath}${ogonek}`, 66);
  glyphs['į'] = nv('į', 'į (nasal)', `${iPath}${ogonek}`, 48);
  glyphs['ǫ'] = nv('ǫ', 'ǫ (nasal)', `${oPath}${ogonek}`, 66);
  glyphs['ą́'] = nv('ą́', 'ą́ (nasal high)', `${aPath}${acute}${ogonek}`, 66);
  glyphs['ę́'] = nv('ę́', 'ę́ (nasal high)', `${ePath}${acute}${ogonek}`, 66);
  glyphs['į́'] = nv('į́', 'į́ (nasal high)', `${iPath}${acute}${ogonek}`, 48);
  glyphs['ǫ́'] = nv('ǫ́', 'ǫ́ (nasal high)', `${oPath}${acute}${ogonek}`, 66);
  glyphs['ã'] = glyphs['ą'];
  glyphs['ẽ'] = glyphs['ę'];
  glyphs['ĩ'] = glyphs['į'];
  glyphs['õ'] = glyphs['ǫ'];
  glyphs['aa'] = base.a;
  glyphs['ee'] = base.e;
  glyphs['ii'] = base.i;
  glyphs['oo'] = base.o;
  glyphs['ąą'] = glyphs['ą'];
  glyphs['ęę'] = glyphs['ę'];
  glyphs['įį'] = glyphs['į'];
  glyphs['ǫǫ'] = glyphs['ǫ'];

  return {
    name: 'Diné Bizaad Orthography (Navajo)',
    flowDirection: 'LTR',
    cursiveBonding: false,
    contextualVariants: false,
    glyphScale: 0.68,
    letterSpacing: 4,
    lineSpacing: 84,
    wrapLimit: 680,
    glyphs,
    featuricRules: [],
  };
}

export function createLanguageWritingSystem(langId: string): WritingSystemConfig {
  switch (langId.toLowerCase()) {
    case 'english':
      return {
        name: 'Latin Print & Digraphs (English)',
        flowDirection: 'LTR',
        cursiveBonding: false,
        contextualVariants: true,
        glyphScale: 0.66,
        letterSpacing: 4,
        lineSpacing: 84,
        wrapLimit: 680,
        glyphs: createLatinPrintGlyphs(),
        featuricRules: [
          {
            id: 'english-serif-tick',
            name: 'Word-Final Serif Tick',
            targetGlyphId: '*',
            contextPosition: 'final',
            appendSvgPath: 'M 70 72 L 80 68',
            offsetX: 0,
            offsetY: 0,
            enabled: false,
          },
        ],
      };
    case 'spanish':
      return createSpanishWritingSystem();
    case 'german':
      return createGermanWritingSystem();
    case 'mandarin':
      return createMandarinWritingSystem();
    case 'arabic':
      return createArabicWritingSystem();
    case 'japanese':
      return createJapaneseWritingSystem();
    case 'turkish':
      return createTurkishWritingSystem();
    case 'swahili':
      return createSwahiliWritingSystem();
    case 'russian':
      return createRussianWritingSystem();
    case 'indonesian':
      return createIndonesianWritingSystem();
    case 'sumerian':
      return createSumerianWritingSystem();
    case 'latin':
      return createLatinMonumentalWritingSystem();
    case 'old-english':
      return createOldEnglishWritingSystem();
    case 'ancient-greek':
      return createAncientGreekWritingSystem();
    case 'proto-indo-european':
      return createProtoIndoEuropeanWritingSystem();
    case 'korean':
      return createKoreanWritingSystem();
    case 'welsh':
      return createWelshWritingSystem();
    case 'aramaic':
      return createAramaicWritingSystem();
    case 'cherokee':
      return createCherokeeWritingSystem();
    case 'mongolian':
      return createMongolianWritingSystem();
    case 'egyptian':
      return createEgyptianWritingSystem();
    case 'coptic':
      return createCopticWritingSystem();
    case 'navajo':
      return createNavajoWritingSystem();
    default:
      return createDefaultWritingSystem();
  }
}

export function getWritingSystemSampleInput(langId: string): string {
  switch (langId.toLowerCase()) {
    case 'english':
      return 'the quick fox saw a mouse';
    case 'spanish':
      return 'el perro pequeño vio la casa';
    case 'german':
      return 'der große hund sah das buch';
    case 'mandarin':
      return 'rén kàn xiǎo māo hé shū';
    case 'arabic':
      return 'kataba al-rajul kitaab fii bayt';
    case 'japanese':
      return 'watashi wa inu to neko o miru';
    case 'turkish':
      return 'küçük köpek güzel ev gördü';
    case 'swahili':
      return 'mtu mdogo aliona nyumba kubwa';
    case 'russian':
      return 'bolshoy chelovek videt dom';
    case 'indonesian':
      return 'anak kecil melihat rumah besar';
    case 'sumerian':
      return 'lugal gal diĝir dub sar';
    case 'latin':
      return 'senātus populusque rōmānus concordia';
    case 'old-english':
      return 'hwæt wē gārdena in geārdagum';
    case 'ancient-greek':
      return 'ὁ ἄνθρωπος καὶ ὁ ἵππος ἐν οἴκῳ';
    case 'proto-indo-european':
      return 'h₁n̥dʰo wódr̥ ph₂tḗr meh₂tḗr';
    case 'korean':
      return '한글 사람 물 집 보다';
    case 'welsh':
      return 'mae ci bach a cath fawr yn y tŷ';
    case 'aramaic':
      return 'malka rabba katav sefra bayta';
    case 'cherokee':
      return 'ᏣᎳᎩ ᎠᎹ ᎩᎵ ᏪᏌ';
    case 'mongolian':
      return 'ᠮᠣᠩᠭᠣᠯ khümüün noqai usun gal ger';
    case 'egyptian':
      return '𓉐 𓄤 𓊹 𓇳 𓈗 𓋹';
    case 'coptic':
      return 'ⲡⲓ ⲣⲱⲙⲓ ⲛⲁⲩ ⲙⲱⲟⲩ ϧⲉⲛ ⲏⲓ';
    case 'navajo':
      return 'diné bizaad tó hooghan shash yáʼátʼééh';
    default:
      return 'shika taka person';
  }
}

export function createDefaultWritingSystem(): WritingSystemConfig {
  return {
    name: 'Agnostic Cursive Matrix',
    flowDirection: 'RTL',
    cursiveBonding: true,
    contextualVariants: true,
    glyphScale: 0.72,
    letterSpacing: 6,
    lineSpacing: 88,
    wrapLimit: 680,
    glyphs: structuredClone(DEFAULT_GLYPHS),
    featuricRules: [
      {
        id: 'voicing-tick',
        name: 'Word-Final Flourish Tick',
        targetGlyphId: '*',
        contextPosition: 'final',
        appendSvgPath: 'M 80 48 Q 94 35 90 66',
        offsetX: 0,
        offsetY: 0,
        enabled: true,
      },
      {
        id: 'initial-crest',
        name: 'Word-Initial Crest Loop',
        targetGlyphId: '*',
        contextPosition: 'initial',
        appendSvgPath: 'M 10 40 C 2 22, 24 22, 16 48',
        offsetX: 0,
        offsetY: 0,
        enabled: false,
      },
    ],
  };
}

export function createPresetWritingSystem(
  preset: 'rtl-western' | 'vertical-mongolian' | 'boustrophedon'
): WritingSystemConfig {
  const base = createDefaultWritingSystem();

  if (preset === 'vertical-mongolian') {
    const verticalGlyphs: Record<string, GlyphDefinition> = {};
    for (const [k, gDef] of Object.entries(base.glyphs)) {
      verticalGlyphs[k] = {
        ...gDef,
        svgPath:
          k === 'a' || k === 'e' || k === 'i' || k === 'o' || k === 'u'
            ? 'M 50 10 L 50 38 C 72 45, 72 65, 50 70 L 50 90'
            : k === 's' || k === 'sh' || k === 'z'
              ? 'M 50 10 L 50 30 L 28 45 L 72 60 L 50 75 L 50 90'
              : 'M 50 10 L 50 32 L 74 48 L 50 55 L 50 90',
        initialPath: 'M 50 12 C 30 12, 30 32, 50 35 L 50 90',
        finalPath: 'M 50 10 L 50 65 C 50 85, 80 85, 88 70',
        enteringAnchor: { x: 50, y: 10 },
        exitingAnchor: { x: 50, y: 90 },
        advanceWidth: 72,
        advanceHeight: 80,
      };
    }
    return {
      ...base,
      name: 'Traditional Vertical Spine (Mongolian-style)',
      flowDirection: 'TTB_LTR',
      cursiveBonding: true,
      contextualVariants: true,
      glyphScale: 0.72,
      letterSpacing: 0,
      lineSpacing: 84,
      wrapLimit: 360,
      glyphs: verticalGlyphs,
      featuricRules: [
        {
          id: 'vertical-tail',
          name: 'Final Spine Sweep',
          targetGlyphId: '*',
          contextPosition: 'final',
          appendSvgPath: 'M 50 86 Q 72 95 85 80',
          offsetX: 0,
          offsetY: 0,
          enabled: true,
        },
      ],
    };
  }

  if (preset === 'boustrophedon') {
    return {
      ...base,
      name: 'Boustrophedon Alternating Matrix',
      flowDirection: 'Boustrophedon',
      cursiveBonding: false,
      contextualVariants: true,
      wrapLimit: 420,
    };
  }

  return base;
}

export function synthesizeFallbackGlyph(id: string, flow: FlowDirection): GlyphDefinition {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  const h = Math.abs(hash);
  const loopY = 25 + (h % 30);
  const midX = 35 + ((h >> 3) % 30);

  if (flow === 'TTB_LTR' || flow === 'TTB_RTL') {
    return {
      id,
      label: id,
      svgPath: `M 50 10 L 50 32 Q ${midX} ${loopY} 50 65 L 50 90`,
      enteringAnchor: { x: 50, y: 10 },
      exitingAnchor: { x: 50, y: 90 },
      advanceWidth: 72,
      advanceHeight: 80,
    };
  }

  return {
    id,
    label: id,
    svgPath: `M 15 55 Q ${midX} ${loopY} 65 45 T 85 55`,
    enteringAnchor: { x: 15, y: 55 },
    exitingAnchor: { x: 85, y: 55 },
    advanceWidth: 74,
    advanceHeight: 75,
  };
}

export function ensureMissingGlyphs(
  ws: WritingSystemConfig,
  orthRules: Array<{ Phone: string; Grapheme: string; Enabled: boolean }>,
  phonemes: Array<{ symbol: string }>
): { config: WritingSystemConfig; added: number } {
  const nextGlyphs = { ...ws.glyphs };
  const existingLower = new Set(Object.keys(nextGlyphs).map((k) => k.toLowerCase()));
  const mappedPhones = new Set<string>();
  const candidates = new Set<string>();

  for (const r of orthRules) {
    if (!r.Enabled) continue;
    if (r.Phone.trim()) mappedPhones.add(r.Phone.trim());
    const g = r.Grapheme.trim().toLowerCase();
    if (g && g.length <= 4) candidates.add(g);
  }
  for (const p of phonemes) {
    const sym = p.symbol.trim();
    if (sym && !mappedPhones.has(sym)) {
      candidates.add(sym.toLowerCase());
    }
  }

  let added = 0;
  for (const id of candidates) {
    if (!existingLower.has(id)) {
      nextGlyphs[id] = synthesizeFallbackGlyph(id, ws.flowDirection);
      existingLower.add(id);
      added++;
    }
  }
  return {
    config: { ...ws, glyphs: nextGlyphs },
    added,
  };
}

export function tokenizeRawInput(input: string, knownGlyphIds: string[]): GraphemeToken[] {
  const words = input.trim().split(/\s+/).filter(Boolean);
  const sortedIds = [...knownGlyphIds].sort((a, b) => b.length - a.length);
  const tokens: GraphemeToken[] = [];

  words.forEach((word, wordIndex) => {
    const lower = word.toLowerCase();
    const wordTokens: string[] = [];
    for (let i = 0; i < lower.length; ) {
      const match = sortedIds.find((gid) => gid.length > 1 && lower.startsWith(gid.toLowerCase(), i));
      if (match) {
        wordTokens.push(match);
        i += match.length;
      } else {
        wordTokens.push(lower[i]);
        i++;
      }
    }

    wordTokens.forEach((gTok, idx) => {
      let positionInWord: GraphemeToken['positionInWord'] = 'medial';
      if (wordTokens.length === 1) positionInWord = 'isolated';
      else if (idx === 0) positionInWord = 'initial';
      else if (idx === wordTokens.length - 1) positionInWord = 'final';

      tokens.push({
        id: gTok,
        grapheme: gTok,
        wordIndex,
        positionInWord,
      });
    });
  });

  return tokens;
}

function matchesFeaturicRule(
  rule: FeaturicAssemblyRule,
  tokens: readonly GraphemeToken[],
  idx: number
): boolean {
  if (!rule.enabled) return false;
  const tok = tokens[idx];
  if (rule.targetGlyphId !== '*' && rule.targetGlyphId.toLowerCase() !== tok.id.toLowerCase()) {
    return false;
  }

  switch (rule.contextPosition) {
    case 'any':
      return true;
    case 'initial':
      return tok.positionInWord === 'initial' || tok.positionInWord === 'isolated';
    case 'medial':
      return tok.positionInWord === 'medial';
    case 'final':
      return tok.positionInWord === 'final' || tok.positionInWord === 'isolated';
    case 'after':
      return (
        idx > 0 &&
        tokens[idx - 1].wordIndex === tok.wordIndex &&
        (!rule.contextGlyphId ||
          tokens[idx - 1].id.toLowerCase() === rule.contextGlyphId.toLowerCase())
      );
    case 'before':
      return (
        idx < tokens.length - 1 &&
        tokens[idx + 1].wordIndex === tok.wordIndex &&
        (!rule.contextGlyphId ||
          tokens[idx + 1].id.toLowerCase() === rule.contextGlyphId.toLowerCase())
      );
    default:
      return false;
  }
}

export function runShapingGraph(
  tokens: readonly GraphemeToken[],
  config: WritingSystemConfig
): ShapingResult {
  const scale = config.glyphScale || 0.72;
  const padding = 48;
  const isVertical = config.flowDirection === 'TTB_LTR' || config.flowDirection === 'TTB_RTL';
  const wordGap = 28 * scale;

  const glyphs: ShapedGlyph[] = [];
  const trace: ShapingTraceEntry[] = [];

  let lineIndex = 0;
  let primaryCursor = 0;
  let prevWordIndex = tokens[0]?.wordIndex ?? 0;
  let prevExit: AnchorPoint | null = null;

  const wrap = Math.max(200, config.wrapLimit);

  interface PlacedDraft {
    idx: number;
    token: GraphemeToken;
    def: GlyphDefinition;
    variant: GraphemeToken['positionInWord'];
    svgPath: string;
    extraPaths: string[];
    appliedFeatures: string[];
    line: number;
    isNewWord: boolean;
  }

  const drafts: PlacedDraft[] = [];
  let logicalSpan = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const lookupKey = token.id.toLowerCase();
    const def =
      config.glyphs[token.id] ??
      config.glyphs[lookupKey] ??
      synthesizeFallbackGlyph(token.id, config.flowDirection);

    const isNewWord = i > 0 && token.wordIndex !== prevWordIndex;
    const stepSpan =
      (isVertical ? def.advanceHeight : def.advanceWidth) * scale +
      config.letterSpacing +
      (isNewWord ? wordGap : 0);

    if (i > 0 && logicalSpan + stepSpan > wrap && isNewWord) {
      lineIndex++;
      logicalSpan = 0;
    }

    let variant: GraphemeToken['positionInWord'] = token.positionInWord;
    let chosenPath = def.svgPath;
    if (config.contextualVariants) {
      if (variant === 'initial' && def.initialPath) chosenPath = def.initialPath;
      else if (variant === 'medial' && def.medialPath) chosenPath = def.medialPath;
      else if (variant === 'final' && def.finalPath) chosenPath = def.finalPath;
    } else {
      variant = 'isolated';
    }

    const extraPaths: string[] = [];
    const appliedFeatures: string[] = [];
    for (const rule of config.featuricRules) {
      if (matchesFeaturicRule(rule, tokens, i) && rule.appendSvgPath.trim()) {
        extraPaths.push(rule.appendSvgPath.trim());
        appliedFeatures.push(rule.name);
      }
    }

    drafts.push({
      idx: i,
      token,
      def,
      variant,
      svgPath: chosenPath,
      extraPaths,
      appliedFeatures,
      line: lineIndex,
      isNewWord,
    });

    logicalSpan += stepSpan;
    prevWordIndex = token.wordIndex;
  }

  const totalLines = lineIndex + 1;
  let maxX = padding * 2 + 240;
  let maxY = padding * 2 + 180;

  for (let l = 0; l < totalLines; l++) {
    const lineDrafts = drafts.filter((d) => d.line === l);
    const lineFlow: 'LTR' | 'RTL' | 'TTB' = isVertical
      ? 'TTB'
      : config.flowDirection === 'RTL' ||
          (config.flowDirection === 'Boustrophedon' && l % 2 === 1)
        ? 'RTL'
        : 'LTR';

    prevExit = null;
    if (lineFlow === 'LTR') {
      primaryCursor = padding;
    } else if (lineFlow === 'RTL') {
      primaryCursor = wrap + padding;
    } else {
      primaryCursor = padding;
    }

    const secondaryCoord =
      config.flowDirection === 'TTB_RTL'
        ? padding + (totalLines - 1 - l) * config.lineSpacing
        : padding + l * config.lineSpacing;

    for (let k = 0; k < lineDrafts.length; k++) {
      const d = lineDrafts[k];
      const { def } = d;
      const newWordOnLine = k > 0 && d.isNewWord;

      let gx = 0;
      let gy = 0;
      let anchorMode = 'GridAdvance';

      if (lineFlow === 'LTR') {
        if (config.cursiveBonding && prevExit && !newWordOnLine) {
          gx = prevExit.x - def.enteringAnchor.x * scale + config.letterSpacing * 0.25;
          gy = prevExit.y - def.enteringAnchor.y * scale;
          anchorMode = 'Bond(#exiting -> #entering)';
        } else {
          if (newWordOnLine) primaryCursor += wordGap;
          gx = primaryCursor;
          gy = secondaryCoord;
        }
        primaryCursor = gx + def.advanceWidth * scale + config.letterSpacing;
      } else if (lineFlow === 'RTL') {
        if (config.cursiveBonding && prevExit && !newWordOnLine) {
          gx = prevExit.x - def.exitingAnchor.x * scale - config.letterSpacing * 0.25;
          gy = prevExit.y - def.exitingAnchor.y * scale;
          anchorMode = 'RTL-Bond(#entering <- #exiting)';
        } else {
          if (newWordOnLine) primaryCursor -= wordGap;
          gx = primaryCursor - def.advanceWidth * scale;
          gy = secondaryCoord;
        }
        primaryCursor = gx - config.letterSpacing;
      } else {
        if (config.cursiveBonding && prevExit && !newWordOnLine) {
          gx = prevExit.x - def.enteringAnchor.x * scale;
          gy = prevExit.y - def.enteringAnchor.y * scale + config.letterSpacing * 0.25;
          anchorMode = 'VerticalBond(#exiting -> #entering)';
        } else {
          if (newWordOnLine) primaryCursor += wordGap;
          gx = secondaryCoord;
          gy = primaryCursor;
        }
        primaryCursor = gy + def.advanceHeight * scale + config.letterSpacing;
      }

      const enteringWorld: AnchorPoint = {
        x: gx + def.enteringAnchor.x * scale,
        y: gy + def.enteringAnchor.y * scale,
      };
      const exitingWorld: AnchorPoint = {
        x: gx + def.exitingAnchor.x * scale,
        y: gy + def.exitingAnchor.y * scale,
      };

      prevExit = lineFlow === 'RTL' ? enteringWorld : exitingWorld;

      maxX = Math.max(maxX, gx + 100 * scale + padding);
      maxY = Math.max(maxY, gy + 100 * scale + padding);

      glyphs.push({
        index: d.idx,
        token: d.token,
        x: gx,
        y: gy,
        svgPath: d.svgPath,
        extraPaths: d.extraPaths,
        enteringWorld,
        exitingWorld,
        variantUsed: d.variant,
        appliedFeatures: d.appliedFeatures,
      });

      trace.push({
        step: d.idx + 1,
        tokenId: d.token.id,
        variant: d.variant,
        anchorMode,
        position: `(${Math.round(gx)}, ${Math.round(gy)})`,
      });
    }
  }

  return {
    glyphs,
    trace,
    bounds: { width: Math.ceil(maxX), height: Math.ceil(maxY) },
  };
}

export function exportShapedSvg(
  result: ShapingResult,
  config: WritingSystemConfig
): string {
  const scale = config.glyphScale || 0.72;
  const paths = result.glyphs
    .map((gItem) => {
      const extras = gItem.extraPaths
        .map(
          (ep) =>
            `<path d="${ep}" fill="none" stroke="#1e293b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />`
        )
        .join('');
      return `<g transform="translate(${gItem.x.toFixed(1)}, ${gItem.y.toFixed(1)}) scale(${scale})">
        <path d="${gItem.svgPath}" fill="none" stroke="#0f172a" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />
        ${extras}
      </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${result.bounds.width} ${result.bounds.height}" width="${result.bounds.width}" height="${result.bounds.height}">
  <rect width="100%" height="100%" fill="#ffffff" />
  ${paths}
</svg>`;
}
