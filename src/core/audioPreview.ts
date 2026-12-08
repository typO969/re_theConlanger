type PhoneManner = 'vowel' | 'nasal' | 'approximant' | 'stop' | 'fricative' | 'affricate';

interface FormantSpec {
  f1: number;
  f2: number;
  f3: number;
  manner: PhoneManner;
  voiced: boolean;
  noiseFreq: number;
  noiseBw: number;
  noiseAmp: number;
  isTrill?: boolean;
}

const IPA_SPECS: Record<string, FormantSpec> = {
  // Vowels
  a: { f1: 760, f2: 1280, f3: 2500, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɑ: { f1: 730, f2: 1090, f3: 2440, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɒ: { f1: 700, f2: 1000, f3: 2400, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɐ: { f1: 650, f2: 1320, f3: 2460, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  æ: { f1: 660, f2: 1720, f3: 2410, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  e: { f1: 440, f2: 2020, f3: 2650, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɛ: { f1: 560, f2: 1820, f3: 2500, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɜ: { f1: 560, f2: 1450, f3: 2450, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ə: { f1: 500, f2: 1480, f3: 2480, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɚ: { f1: 490, f2: 1350, f3: 1690, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  i: { f1: 280, f2: 2290, f3: 3010, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɪ: { f1: 390, f2: 1990, f3: 2550, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɨ: { f1: 320, f2: 1650, f3: 2450, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  o: { f1: 450, f2: 880, f3: 2400, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɔ: { f1: 570, f2: 840, f3: 2410, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɵ: { f1: 440, f2: 1320, f3: 2380, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  u: { f1: 300, f2: 860, f3: 2240, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ʊ: { f1: 440, f2: 1020, f3: 2240, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  y: { f1: 290, f2: 1850, f3: 2200, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ø: { f1: 420, f2: 1650, f3: 2250, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  œ: { f1: 540, f2: 1580, f3: 2320, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɯ: { f1: 320, f2: 1150, f3: 2300, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɤ: { f1: 430, f2: 1120, f3: 2350, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ʌ: { f1: 640, f2: 1190, f3: 2390, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },

  // Nasals & Approximants
  m: { f1: 260, f2: 1050, f3: 2150, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɱ: { f1: 260, f2: 1150, f3: 2200, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  n: { f1: 270, f2: 1550, f3: 2350, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɲ: { f1: 270, f2: 1950, f3: 2600, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ŋ: { f1: 270, f2: 1200, f3: 2100, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɴ: { f1: 290, f2: 1050, f3: 2050, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  l: { f1: 350, f2: 1300, f3: 2550, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɫ: { f1: 370, f2: 950, f3: 2450, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ʎ: { f1: 330, f2: 1950, f3: 2650, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  r: { f1: 420, f2: 1280, f3: 1720, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, isTrill: true },
  ɾ: { f1: 400, f2: 1380, f3: 1820, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɹ: { f1: 430, f2: 1260, f3: 1680, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɻ: { f1: 430, f2: 1240, f3: 1650, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  w: { f1: 300, f2: 740, f3: 2200, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  j: { f1: 275, f2: 2220, f3: 2920, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },

  // Stops
  p: { f1: 300, f2: 850, f3: 2100, manner: 'stop', voiced: false, noiseFreq: 850, noiseBw: 1050, noiseAmp: 0.10 },
  b: { f1: 250, f2: 850, f3: 2100, manner: 'stop', voiced: true, noiseFreq: 800, noiseBw: 950, noiseAmp: 0.06 },
  t: { f1: 300, f2: 1750, f3: 2600, manner: 'stop', voiced: false, noiseFreq: 2450, noiseBw: 1650, noiseAmp: 0.12 },
  ʈ: { f1: 300, f2: 1550, f3: 2300, manner: 'stop', voiced: false, noiseFreq: 2100, noiseBw: 1550, noiseAmp: 0.11 },
  d: { f1: 250, f2: 1750, f3: 2600, manner: 'stop', voiced: true, noiseFreq: 2250, noiseBw: 1450, noiseAmp: 0.06 },
  ɖ: { f1: 250, f2: 1550, f3: 2300, manner: 'stop', voiced: true, noiseFreq: 1950, noiseBw: 1400, noiseAmp: 0.06 },
  c: { f1: 290, f2: 2050, f3: 2800, manner: 'stop', voiced: false, noiseFreq: 2700, noiseBw: 1600, noiseAmp: 0.11 },
  ɟ: { f1: 250, f2: 2050, f3: 2800, manner: 'stop', voiced: true, noiseFreq: 2500, noiseBw: 1450, noiseAmp: 0.06 },
  k: { f1: 300, f2: 1350, f3: 2200, manner: 'stop', voiced: false, noiseFreq: 1550, noiseBw: 1250, noiseAmp: 0.11 },
  ɡ: { f1: 250, f2: 1350, f3: 2200, manner: 'stop', voiced: true, noiseFreq: 1450, noiseBw: 1150, noiseAmp: 0.06 },
  g: { f1: 250, f2: 1350, f3: 2200, manner: 'stop', voiced: true, noiseFreq: 1450, noiseBw: 1150, noiseAmp: 0.06 },
  q: { f1: 320, f2: 1050, f3: 2100, manner: 'stop', voiced: false, noiseFreq: 1100, noiseBw: 1050, noiseAmp: 0.10 },
  ʔ: { f1: 360, f2: 1300, f3: 2300, manner: 'stop', voiced: false, noiseFreq: 1050, noiseBw: 1000, noiseAmp: 0.05 },

  // Affricates
  tʃ: { f1: 330, f2: 1950, f3: 2800, manner: 'affricate', voiced: false, noiseFreq: 2450, noiseBw: 1500, noiseAmp: 0.16 },
  dʒ: { f1: 280, f2: 1950, f3: 2800, manner: 'affricate', voiced: true, noiseFreq: 2350, noiseBw: 1400, noiseAmp: 0.11 },
  ts: { f1: 330, f2: 2150, f3: 3100, manner: 'affricate', voiced: false, noiseFreq: 4000, noiseBw: 1950, noiseAmp: 0.16 },
  dz: { f1: 280, f2: 2150, f3: 3100, manner: 'affricate', voiced: true, noiseFreq: 3800, noiseBw: 1850, noiseAmp: 0.11 },
  tɕ: { f1: 320, f2: 2100, f3: 2950, manner: 'affricate', voiced: false, noiseFreq: 2950, noiseBw: 1600, noiseAmp: 0.15 },
  dʑ: { f1: 280, f2: 2100, f3: 2950, manner: 'affricate', voiced: true, noiseFreq: 2800, noiseBw: 1500, noiseAmp: 0.11 },
  ʈʂ: { f1: 340, f2: 1750, f3: 2450, manner: 'affricate', voiced: false, noiseFreq: 2100, noiseBw: 1400, noiseAmp: 0.15 },
  ɖʐ: { f1: 290, f2: 1750, f3: 2450, manner: 'affricate', voiced: true, noiseFreq: 2000, noiseBw: 1300, noiseAmp: 0.10 },
  pf: { f1: 340, f2: 1120, f3: 2300, manner: 'affricate', voiced: false, noiseFreq: 2850, noiseBw: 2400, noiseAmp: 0.13 },

  // Fricatives
  ɸ: { f1: 340, f2: 1050, f3: 2250, manner: 'fricative', voiced: false, noiseFreq: 2400, noiseBw: 2300, noiseAmp: 0.13 },
  f: { f1: 350, f2: 1150, f3: 2350, manner: 'fricative', voiced: false, noiseFreq: 2900, noiseBw: 2500, noiseAmp: 0.13 },
  v: { f1: 310, f2: 1150, f3: 2350, manner: 'fricative', voiced: true, noiseFreq: 2750, noiseBw: 2300, noiseAmp: 0.09 },
  θ: { f1: 350, f2: 1450, f3: 2450, manner: 'fricative', voiced: false, noiseFreq: 3150, noiseBw: 2500, noiseAmp: 0.13 },
  ð: { f1: 310, f2: 1450, f3: 2450, manner: 'fricative', voiced: true, noiseFreq: 2950, noiseBw: 2300, noiseAmp: 0.09 },
  s: { f1: 340, f2: 2250, f3: 3200, manner: 'fricative', voiced: false, noiseFreq: 4100, noiseBw: 1950, noiseAmp: 0.17 },
  z: { f1: 300, f2: 2250, f3: 3200, manner: 'fricative', voiced: true, noiseFreq: 3900, noiseBw: 1850, noiseAmp: 0.12 },
  ʃ: { f1: 340, f2: 1950, f3: 2800, manner: 'fricative', voiced: false, noiseFreq: 2450, noiseBw: 1500, noiseAmp: 0.17 },
  ʒ: { f1: 300, f2: 1950, f3: 2800, manner: 'fricative', voiced: true, noiseFreq: 2350, noiseBw: 1400, noiseAmp: 0.12 },
  ɕ: { f1: 330, f2: 2100, f3: 2950, manner: 'fricative', voiced: false, noiseFreq: 2950, noiseBw: 1600, noiseAmp: 0.16 },
  ʑ: { f1: 300, f2: 2100, f3: 2950, manner: 'fricative', voiced: true, noiseFreq: 2800, noiseBw: 1500, noiseAmp: 0.11 },
  ʂ: { f1: 350, f2: 1750, f3: 2450, manner: 'fricative', voiced: false, noiseFreq: 2100, noiseBw: 1400, noiseAmp: 0.16 },
  ʐ: { f1: 310, f2: 1750, f3: 2450, manner: 'approximant', voiced: true, noiseFreq: 2000, noiseBw: 1250, noiseAmp: 0.09 },
  ç: { f1: 320, f2: 2050, f3: 2950, manner: 'fricative', voiced: false, noiseFreq: 3100, noiseBw: 1800, noiseAmp: 0.14 },
  x: { f1: 380, f2: 1350, f3: 2250, manner: 'fricative', voiced: false, noiseFreq: 1500, noiseBw: 1150, noiseAmp: 0.15 },
  ɣ: { f1: 320, f2: 1350, f3: 2250, manner: 'fricative', voiced: true, noiseFreq: 1450, noiseBw: 1050, noiseAmp: 0.10 },
  χ: { f1: 420, f2: 1200, f3: 2200, manner: 'fricative', voiced: false, noiseFreq: 1300, noiseBw: 1050, noiseAmp: 0.15 },
  ʁ: { f1: 360, f2: 1220, f3: 2150, manner: 'fricative', voiced: true, noiseFreq: 1250, noiseBw: 1000, noiseAmp: 0.10 },
  ħ: { f1: 540, f2: 1280, f3: 2350, manner: 'fricative', voiced: false, noiseFreq: 1500, noiseBw: 1300, noiseAmp: 0.14 },
  ʕ: { f1: 560, f2: 1300, f3: 2350, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  β: { f1: 310, f2: 950, f3: 2200, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  h: { f1: 500, f2: 1500, f3: 2500, manner: 'fricative', voiced: false, noiseFreq: 1450, noiseBw: 1550, noiseAmp: 0.13 },
};

const MULTI_CHAR_AFFRICATES = new Set(['tʃ', 'dʒ', 'ts', 'dz', 'tɕ', 'dʑ', 'ʈʂ', 'ɖʐ', 'pf']);

const CHAO_LEVELS: Record<string, number> = {
  '˩': 1,
  '˨': 2,
  '˧': 3,
  '˦': 4,
  '˥': 5,
};

export interface IpaPhoneFrame {
  phone: string;
  durationSec: number;
  f0: number;
  gain: number;
  spec: FormantSpec;
  aspirated?: boolean;
  ejective?: boolean;
  nasalized?: boolean;
  toneContour?: number[];
}

class Resonator {
  private y1 = 0;
  private y2 = 0;

  process(x: number, freq: number, bw: number, sampleRate: number): number {
    const f = Math.max(80, Math.min(sampleRate * 0.45, freq));
    const b = Math.max(40, Math.min(3500, bw));
    const r = Math.exp((-Math.PI * b) / sampleRate);
    const c = -(r * r);
    const bCoef = 2 * r * Math.cos((2 * Math.PI * f) / sampleRate);
    const aCoef = 1 - bCoef - c;
    const y = aCoef * x + bCoef * this.y1 + c * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

export type IntonationContour =
  | 'Auto'
  | 'Declarative'
  | 'QuestionRise'
  | 'Imperative'
  | 'ListContinuation'
  | 'Flat';

export function resolveIntonationContour(
  contour: IntonationContour | undefined,
  ipaInput: string,
  fallbackText?: string
): Exclude<IntonationContour, 'Auto'> {
  if (contour && contour !== 'Auto') return contour;
  const probe = `${fallbackText ?? ''} ${ipaInput}`.trim();
  if (probe.includes('?')) return 'QuestionRise';
  if (probe.includes('!')) return 'Imperative';
  return 'Declarative';
}

export function sampleIntonationMultiplier(
  contour: Exclude<IntonationContour, 'Auto'>,
  progress: number,
  hasLexicalTone: boolean
): number {
  const t = Math.max(0, Math.min(1, progress));
  let raw = 1.0;
  switch (contour) {
    case 'Flat':
      raw = 1.0;
      break;
    case 'QuestionRise':
      if (t < 0.62) {
        raw = 1.02 - 0.08 * (t / 0.62);
      } else {
        const u = (t - 0.62) / 0.38;
        raw = 0.94 + 0.44 * (u * u * (3 - 2 * u));
      }
      break;
    case 'Imperative':
      if (t < 0.18) {
        raw = 1.12 + 0.06 * Math.sin((Math.PI * t) / 0.18);
      } else {
        const u = (t - 0.18) / 0.82;
        raw = 1.12 - 0.32 * Math.pow(u, 0.85);
      }
      break;
    case 'ListContinuation':
      if (t < 0.72) {
        raw = 1.02 - 0.05 * (t / 0.72);
      } else {
        const u = (t - 0.72) / 0.28;
        raw = 0.97 + 0.17 * (u * u * (3 - 2 * u));
      }
      break;
    case 'Declarative':
    default:
      raw = 1.04 - 0.20 * t;
      break;
  }
  return hasLexicalTone ? 1 + (raw - 1) * 0.5 : raw;
}

function chaoLevelToMultiplier(level: number): number {
  const clamped = Math.max(1, Math.min(5, level));
  return 0.78 + ((clamped - 1) / 4) * 0.60; // 1 -> 0.78x, 3 -> 1.08x, 5 -> 1.38x
}

function sampleContour(contour: number[] | undefined, u: number): number {
  if (!contour || contour.length === 0) return 1;
  if (contour.length === 1) return chaoLevelToMultiplier(contour[0]);
  const pos = Math.max(0, Math.min(1, u)) * (contour.length - 1);
  const idx = Math.floor(pos);
  const next = Math.min(contour.length - 1, idx + 1);
  const frac = pos - idx;
  const lvl = contour[idx] * (1 - frac) + contour[next] * frac;
  return chaoLevelToMultiplier(lvl);
}

function normalizeDecomposedPreserveCedilla(raw: string): string {
  // Decompose vowels/diacritics so combining marks (\u0300-\u036f) separate cleanly, keeping ç atomic
  return raw.replace(/ç/g, '\uE001').normalize('NFD').replace(/\uE001/g, 'ç');
}

export function buildIpaPlaybackFrames(ipaInput: string): IpaPhoneFrame[] {
  const prepared = normalizeDecomposedPreserveCedilla(ipaInput.trim()).replace(/[͜͡]/g, '');
  const chars = Array.from(prepared);
  const frames: IpaPhoneFrame[] = [];
  let nextStressed = false;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (/\s/.test(ch)) {
      if (frames.length > 0 && frames[frames.length - 1].phone !== ' ') {
        frames.push({ phone: ' ', durationSec: 0.085, f0: 0, gain: 0, spec: IPA_SPECS['ə'] });
      }
      continue;
    }
    if ('/[].?,!-ˤ'.includes(ch)) continue;
    if (ch === 'ˈ' || ch === 'ˌ') {
      nextStressed = true;
      continue;
    }
    if (CHAO_LEVELS[ch] !== undefined) {
      // Orphan tone mark after syllable: propagate back to last vowel/sonorant
      const lvl = CHAO_LEVELS[ch];
      for (let k = frames.length - 1; k >= 0 && frames[k].phone !== ' '; k--) {
        if (frames[k].spec.manner === 'vowel' || k === frames.length - 1) {
          frames[k].toneContour = [...(frames[k].toneContour ?? []), lvl];
          if (frames[k].spec.manner === 'vowel') break;
        }
      }
      continue;
    }
    if (ch === 'ː' || ch === 'ʰ' || ch === 'ʼ' || ch === 'ʲ' || ch === 'ʷ') continue;
    const chCode = ch.charCodeAt(0);
    if (chCode >= 0x0300 && chCode <= 0x036f) continue;

    // Detect 2-char affricate base (e.g. tʃ, dʒ, ts, dz, tɕ, dʑ, ʈʂ, ɖʐ, pf)
    let baseSym = ch;
    if (i + 1 < chars.length && MULTI_CHAR_AFFRICATES.has(ch + chars[i + 1])) {
      baseSym = ch + chars[i + 1];
      i++;
    }

    const baseSpec = IPA_SPECS[baseSym] ?? IPA_SPECS[baseSym.toLowerCase()];
    if (!baseSpec) continue;

    let isLong = false;
    let aspirated = false;
    let ejective = false;
    let nasalized = false;
    let palatalized = false;
    let labialized = false;
    const toneContour: number[] = [];

    while (i + 1 < chars.length) {
      const m = chars[i + 1];
      const mCode = m.charCodeAt(0);
      if (m === 'ː') isLong = true;
      else if (m === 'ʰ') aspirated = true;
      else if (m === 'ʼ') ejective = true;
      else if (m === 'ʲ') palatalized = true;
      else if (m === 'ʷ') labialized = true;
      else if (m === '\u0303') nasalized = true;
      else if (CHAO_LEVELS[m] !== undefined) toneContour.push(CHAO_LEVELS[m]);
      else if (m === '\u0301' || m === '\u030B') toneContour.push(4.8, 5.0);
      else if (m === '\u0300' || m === '\u030F') toneContour.push(1.4, 1.0);
      else if (m === '\u0304') toneContour.push(3.0, 3.0);
      else if (m === '\u030C') toneContour.push(2.1, 1.4, 4.4);
      else if (m === '\u0302') toneContour.push(4.8, 1.4);
      else if (mCode >= 0x0300 && mCode <= 0x036f) {
        // Consume unhandled combining mark cleanly
      } else {
        break;
      }
      i++;
    }

    const spec: FormantSpec =
      palatalized || labialized
        ? {
            ...baseSpec,
            f2: palatalized ? Math.max(baseSpec.f2, 2050) : Math.min(baseSpec.f2, 820),
            f3: labialized ? Math.min(baseSpec.f3, 2150) : baseSpec.f3,
          }
        : baseSpec;

    let durationSec: number;
    if (spec.manner === 'vowel') durationSec = isLong ? 0.24 : 0.145;
    else if (spec.manner === 'affricate') durationSec = aspirated || isLong ? 0.165 : 0.13;
    else if (spec.manner === 'stop') durationSec = aspirated ? 0.125 : isLong ? 0.115 : 0.085;
    else if (spec.manner === 'fricative') durationSec = isLong ? 0.135 : 0.10;
    else durationSec = isLong ? 0.13 : 0.095;

    const f0 = nextStressed ? 144 : 124;
    const gain = nextStressed ? 1.0 : 0.88;
    if (spec.manner === 'vowel') nextStressed = false;

    const modLabel =
      baseSym +
      (nasalized ? '\u0303' : '') +
      (aspirated ? 'ʰ' : '') +
      (ejective ? 'ʼ' : '') +
      (isLong ? 'ː' : '');

    frames.push({
      phone: modLabel,
      durationSec,
      f0,
      gain,
      spec,
      aspirated,
      ejective,
      nasalized,
      toneContour: toneContour.length > 0 ? toneContour : undefined,
    });
  }
  return frames;
}

let sharedCtx: AudioContext | null = null;

export function stopAudioPreview(): void {
  try {
    if (sharedCtx && sharedCtx.state !== 'closed') {
      void sharedCtx.close();
      sharedCtx = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Silent audio cleanup
  }
}

let defaultAudioDeEsser = true;
let defaultIntonationContour: IntonationContour = 'Auto';

export function setAudioDeEsserEnabled(enabled: boolean): void {
  defaultAudioDeEsser = enabled;
}

export function setDefaultIntonationContour(contour: IntonationContour): void {
  defaultIntonationContour = contour;
}

function resolveDefaultContour(contour: IntonationContour): IntonationContour {
  return contour === 'Auto' ? defaultIntonationContour : contour;
}

const WAV_SAMPLE_RATE = 22050;

function synthesizeIpaSamples(
  ipaInput: string,
  sampleRate: number,
  resolvedContour: Exclude<IntonationContour, 'Auto'>,
  enableDeEsser = defaultAudioDeEsser
): Float32Array {
  const frames = buildIpaPlaybackFrames(ipaInput);
  const firstSpeech = frames.find((f) => f.phone !== ' ');
  if (!firstSpeech) return new Float32Array(0);

  const frameCounts = frames.map((f) => Math.max(1, Math.floor(f.durationSec * sampleRate)));
  const totalSamples = frameCounts.reduce((acc, n) => acc + n, 0);
  const rawOut = new Float32Array(totalSamples);

  const rF1 = new Resonator();
  const rF2 = new Resonator();
  const rF3 = new Resonator();
  const rF4 = new Resonator();
  const rNasal = new Resonator();
  const rNoise = new Resonator();

  let phase = 0;
  let prevPulse = 0;
  let prevBreath = 0;
  let curF1 = firstSpeech.spec.f1;
  let curF2 = firstSpeech.spec.f2;
  let curF3 = firstSpeech.spec.f3;
  let smoothVoiced = 0;
  let smoothNoise = 0;
  let smoothF0 = 128;
  let smoothNoiseFreq = 1600;
  let smoothNoiseBw = 1200;
  let deEssLp = 0;
  let deEssEnv = 0;
  let globalIdx = 0;

  // Deterministic pseudo-random breath noise for reproducible WAV + speech output
  let rngState = 0x5f3759df;
  const nextRand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return (rngState / 0xffffffff) * 2 - 1;
  };

  const coartCoeff = 1 - Math.exp(-1 / (sampleRate * 0.011));
  const envSmoothCoeff = 1 - Math.exp(-1 / (sampleRate * 0.0038));
  const lpAlpha = 1 - Math.exp((-2 * Math.PI * 3100) / sampleRate);
  const deEssAtt = 1 - Math.exp(-1 / (sampleRate * 0.002));
  const deEssRel = 1 - Math.exp(-1 / (sampleRate * 0.028));

  for (let fIdx = 0; fIdx < frames.length; fIdx++) {
    const frame = frames[fIdx];
    const len = frameCounts[fIdx];
    const spec = frame.spec;
    const isPause = frame.phone === ' ';
    const hasTone = Boolean(frame.toneContour && frame.toneContour.length > 0);

    for (let n = 0; n < len; n++) {
      const u = n / len;
      const progress = globalIdx / Math.max(1, totalSamples);
      const intonationMul = sampleIntonationMultiplier(resolvedContour, progress, hasTone);
      const toneMul = hasTone ? sampleContour(frame.toneContour, u) : 1;
      const f0Target = frame.f0 * intonationMul * toneMul;

      let tgtVoiced = 0;
      let tgtNoise = 0;
      let tgtNoiseFreq = spec.noiseFreq;
      let tgtNoiseBw = spec.noiseBw;

      if (!isPause) {
        let tgtF1 = spec.f1;
        let tgtF2 = spec.f2;
        let tgtF3 = spec.f3;
        if (u > 0.72 && fIdx + 1 < frames.length && frames[fIdx + 1].phone !== ' ') {
          const nextSpec = frames[fIdx + 1].spec;
          const look = ((u - 0.72) / 0.28) * 0.35;
          tgtF1 = tgtF1 * (1 - look) + nextSpec.f1 * look;
          tgtF2 = tgtF2 * (1 - look) + nextSpec.f2 * look;
          tgtF3 = tgtF3 * (1 - look) + nextSpec.f3 * look;
        }
        curF1 += (tgtF1 - curF1) * coartCoeff;
        curF2 += (tgtF2 - curF2) * coartCoeff;
        curF3 += (tgtF3 - curF3) * coartCoeff;
        smoothF0 += (f0Target - smoothF0) * (hasTone ? 0.012 : 0.004);

        if (spec.manner === 'stop') {
          if (frame.ejective) {
            if (u < 0.50) {
              tgtVoiced = 0;
            } else if (u < 0.68) {
              const s = Math.sin((Math.PI * (u - 0.50)) / 0.18);
              tgtNoise = spec.noiseAmp * 1.15 * s * s;
              tgtVoiced = 0.02;
            } else {
              tgtNoise = 0;
              tgtVoiced = u > 0.86 ? 0.12 : 0;
            }
          } else if (frame.aspirated) {
            if (u < 0.38) {
              tgtVoiced = spec.voiced ? 0.14 : 0;
            } else if (u < 0.54) {
              const s = Math.sin((Math.PI * (u - 0.38)) / 0.16);
              tgtNoise = spec.noiseAmp * 0.92 * s * s;
              tgtVoiced = 0.02;
            } else {
              const aspU = (u - 0.54) / 0.46;
              const votEnv = Math.sin(Math.PI * Math.pow(aspU, 0.75));
              tgtNoise = 0.115 * votEnv;
              tgtNoiseFreq = 1380;
              tgtNoiseBw = 1480;
              tgtVoiced = aspU > 0.72 ? 0.35 * ((aspU - 0.72) / 0.28) : 0.02;
            }
          } else {
            if (u < 0.56) {
              tgtVoiced = spec.voiced ? 0.18 : 0;
            } else if (u < 0.76) {
              const s = Math.sin((Math.PI * (u - 0.56)) / 0.20);
              const burstEnv = s * s;
              tgtNoise = spec.noiseAmp * burstEnv;
              tgtVoiced = spec.voiced ? 0.34 : 0.02;
            } else {
              const votEnv = 1 - (u - 0.76) / 0.24;
              tgtNoise = spec.voiced ? spec.noiseAmp * 0.08 * votEnv : spec.noiseAmp * 0.22 * votEnv;
              tgtVoiced = spec.voiced ? 0.68 * (1 - votEnv * 0.42) : 0.08;
            }
          }
        } else if (spec.manner === 'affricate') {
          if (u < 0.32) {
            tgtVoiced = spec.voiced ? 0.16 : 0;
          } else if (u < 0.46) {
            const s = Math.sin((Math.PI * (u - 0.32)) / 0.14);
            tgtNoise = spec.noiseAmp * 0.85 * s * s;
            tgtVoiced = spec.voiced ? 0.30 : 0.02;
          } else if (frame.aspirated && u >= 0.78) {
            const aspU = (u - 0.78) / 0.22;
            tgtNoise = 0.105 * Math.sin(Math.PI * (1 - aspU * 0.5));
            tgtNoiseFreq = 1420;
            tgtNoiseBw = 1480;
            tgtVoiced = aspU * 0.18;
          } else {
            const fricLen = frame.aspirated ? 0.32 : 0.54;
            const fricU = Math.min(1, (u - 0.46) / fricLen);
            const fricEnv = Math.sin(Math.PI * Math.pow(fricU, 0.85));
            tgtNoise = spec.noiseAmp * fricEnv;
            tgtVoiced = spec.voiced ? 0.44 * fricEnv : 0;
          }
        } else if (spec.manner === 'fricative') {
          const env = Math.sin(Math.PI * Math.pow(u, 0.85));
          tgtNoise = spec.noiseAmp * env;
          tgtVoiced = spec.voiced ? 0.48 * env : 0;
        } else {
          const env = u < 0.10 ? u / 0.10 : u > 0.90 ? (1 - u) / 0.10 : 1;
          const trillMod = spec.isTrill ? 0.68 + 0.32 * Math.cos(2 * Math.PI * 26 * (globalIdx / sampleRate)) : 1;
          tgtVoiced = (spec.manner === 'nasal' ? 0.78 : 1) * env * trillMod * frame.gain;
          tgtNoise = 0.015 * env;
        }

        if (tgtNoiseFreq > 0) {
          smoothNoiseFreq += (tgtNoiseFreq - smoothNoiseFreq) * 0.03;
          smoothNoiseBw += (tgtNoiseBw - smoothNoiseBw) * 0.03;
        }
      }

      smoothVoiced += (tgtVoiced - smoothVoiced) * envSmoothCoeff;
      smoothNoise += (tgtNoise - smoothNoise) * envSmoothCoeff;

      const f0 = smoothF0 * (1 + 0.007 * Math.sin(2 * Math.PI * 5.0 * (globalIdx / sampleRate)));
      phase += f0 / sampleRate;
      if (phase >= 1) phase -= 1;

      const tp = 0.42;
      const tn = 0.16;
      const glottalRaw =
        phase < tp
          ? 0.5 * (1 - Math.cos((Math.PI * phase) / tp))
          : phase < tp + tn
            ? Math.cos((Math.PI * (phase - tp)) / (2 * tn))
            : 0;
      const glottalRad = glottalRaw - 0.96 * prevPulse;
      prevPulse = glottalRaw;

      const rawRand = nextRand();
      const softNoise = 0.65 * rawRand + 0.35 * prevBreath;
      prevBreath = rawRand;

      const vocalExcitation = (glottalRad * 0.96 + softNoise * 0.022) * smoothVoiced;
      const isPureNasal = !isPause && spec.manner === 'nasal';
      const isNasalVowel = !isPause && Boolean(frame.nasalized) && spec.manner === 'vowel';
      const bwScale = isPureNasal ? 1.85 : isNasalVowel ? 1.35 : 1;

      let tract = rF4.process(vocalExcitation, 3550, 260, sampleRate);
      tract = rF3.process(tract, curF3, 170 * bwScale, sampleRate);
      tract = rF2.process(tract, curF2, 115 * bwScale, sampleRate);
      tract = rF1.process(tract, curF1, 82 * bwScale, sampleRate);

      if (isPureNasal) {
        const murmur = rNasal.process(vocalExcitation * 0.85, 255, 65, sampleRate);
        tract = tract * 0.42 + murmur * 0.75;
      } else if (isNasalVowel) {
        const murmur = rNasal.process(vocalExcitation * 0.72, 260, 72, sampleRate);
        tract = tract * 0.70 + murmur * 0.42;
      }

      const fricOut = rNoise.process(softNoise * smoothNoise, smoothNoiseFreq, smoothNoiseBw, sampleRate);

      const mixed = tract * 0.68 + fricOut * 0.32;
      let deEssed = mixed;
      if (enableDeEsser) {
        deEssLp += (mixed - deEssLp) * lpAlpha;
        const hp = mixed - deEssLp;
        const hpAbs = Math.abs(hp);
        deEssEnv += (hpAbs - deEssEnv) * (hpAbs > deEssEnv ? deEssAtt : deEssRel);
        const excess = Math.max(0, deEssEnv - 0.028);
        const deEssGain = Math.min(0.72, excess * 5.2);
        deEssed = mixed - hp * deEssGain;
      }

      const fadeInSamples = Math.floor(sampleRate * 0.008);
      const fadeOutSamples = Math.floor(sampleRate * 0.016);
      let edgeEnv = 1;
      if (globalIdx < fadeInSamples) edgeEnv = globalIdx / Math.max(1, fadeInSamples);
      else if (globalIdx > totalSamples - fadeOutSamples) {
        edgeEnv = (totalSamples - globalIdx) / Math.max(1, fadeOutSamples);
      }

      rawOut[globalIdx++] = deEssed * Math.max(0, Math.min(1, edgeEnv));
    }
  }

  let peak = 1e-6;
  for (let i = 0; i < rawOut.length; i++) {
    const a = Math.abs(rawOut[i]);
    if (a > peak) peak = a;
  }
  const norm = Math.min(3.0, 0.82 / peak);

  const out = new Float32Array(totalSamples);
  for (let i = 0; i < totalSamples; i++) {
    out[i] = Math.tanh(rawOut[i] * norm);
  }
  return out;
}

export function synthesizeIpaWavBytes(
  ipaInput: string,
  fallbackText?: string,
  contour: IntonationContour = 'Auto',
  enableDeEsser = defaultAudioDeEsser
): Uint8Array {
  const resolvedContour = resolveIntonationContour(resolveDefaultContour(contour), ipaInput, fallbackText);
  const samples = synthesizeIpaSamples(ipaInput, WAV_SAMPLE_RATE, resolvedContour, enableDeEsser);
  if (samples.length === 0) return new Uint8Array(0);

  const dataBytes = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);

  const writeAscii = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, WAV_SAMPLE_RATE, true);
  view.setUint32(28, WAV_SAMPLE_RATE * 2, true); // byteRate
  view.setUint16(32, 2, true); // blockAlign
  view.setUint16(34, 16, true); // bitsPerSample
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-0.96, Math.min(0.96, samples[i]));
    view.setInt16(offset, Math.round(clamped * 32767), true);
    offset += 2;
  }
  return new Uint8Array(buf);
}

export function speakIpaSequence(
  ipaInput: string,
  fallbackText?: string,
  contour: IntonationContour = 'Auto',
  enableDeEsser = defaultAudioDeEsser
): void {
  try {
    const resolvedContour = resolveIntonationContour(resolveDefaultContour(contour), ipaInput, fallbackText);
    const frames = buildIpaPlaybackFrames(ipaInput);
    const hasSpeech = frames.some((f) => f.phone !== ' ');
    if (!hasSpeech) {
      if (fallbackText && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(fallbackText));
      }
      return;
    }

    const AudioCtx =
      typeof window !== 'undefined'
        ? (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
        : undefined;

    if (!AudioCtx) {
      if (fallbackText && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(fallbackText));
      }
      return;
    }

    stopAudioPreview();
    const ctx = new AudioCtx();
    sharedCtx = ctx;
    const synthesized = synthesizeIpaSamples(ipaInput, ctx.sampleRate, resolvedContour, enableDeEsser);
    if (synthesized.length === 0) return;

    const buffer = ctx.createBuffer(1, synthesized.length, ctx.sampleRate);
    buffer.getChannelData(0).set(synthesized);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start();
  } catch {
    // Silent fallback on audio failure
  }
}
