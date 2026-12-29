import type { VoiceProfile } from './preferences';

export type { VoiceProfile };

type PhoneManner = 'vowel' | 'nasal' | 'approximant' | 'stop' | 'fricative' | 'affricate' | 'click';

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
  isImplosive?: boolean;
  locusF2?: number;
  antiFreq?: number;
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

  // Nasals & Approximants (with spectral antiformant zeros)
  m: { f1: 260, f2: 1020, f3: 2150, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 800, antiFreq: 950 },
  ɱ: { f1: 260, f2: 1120, f3: 2200, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 920, antiFreq: 1020 },
  n: { f1: 270, f2: 1580, f3: 2350, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 1780, antiFreq: 1250 },
  ɲ: { f1: 270, f2: 1980, f3: 2600, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 2050, antiFreq: 1450 },
  ŋ: { f1: 270, f2: 1220, f3: 2100, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 1350, antiFreq: 1400 },
  ɴ: { f1: 290, f2: 1050, f3: 2050, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 1100, antiFreq: 1350 },
  l: { f1: 350, f2: 1300, f3: 2550, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 1650 },
  ɫ: { f1: 370, f2: 950, f3: 2450, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 1050 },
  ʎ: { f1: 330, f2: 1950, f3: 2650, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 2050 },
  r: { f1: 420, f2: 1350, f3: 1780, manner: 'approximant', voiced: true, noiseFreq: 1400, noiseBw: 1000, noiseAmp: 0.025, isTrill: true, locusF2: 1620 },
  ʀ: { f1: 450, f2: 1050, f3: 1950, manner: 'approximant', voiced: true, noiseFreq: 1150, noiseBw: 950, noiseAmp: 0.045, isTrill: true, locusF2: 1120 },
  ɾ: { f1: 400, f2: 1380, f3: 1820, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 1680 },
  ɹ: { f1: 430, f2: 1260, f3: 1680, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 1450 },
  ɻ: { f1: 430, f2: 1240, f3: 1650, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 1400 },
  w: { f1: 300, f2: 740, f3: 2200, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 740 },
  j: { f1: 275, f2: 2220, f3: 2920, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 2220 },

  // Stops & Implosives
  p: { f1: 300, f2: 850, f3: 2100, manner: 'stop', voiced: false, noiseFreq: 850, noiseBw: 1050, noiseAmp: 0.10, locusF2: 800 },
  b: { f1: 250, f2: 850, f3: 2100, manner: 'stop', voiced: true, noiseFreq: 800, noiseBw: 950, noiseAmp: 0.06, locusF2: 800 },
  ɓ: { f1: 230, f2: 840, f3: 2050, manner: 'stop', voiced: true, noiseFreq: 700, noiseBw: 850, noiseAmp: 0.04, isImplosive: true, locusF2: 780 },
  t: { f1: 300, f2: 1750, f3: 2600, manner: 'stop', voiced: false, noiseFreq: 2450, noiseBw: 1650, noiseAmp: 0.12, locusF2: 1800 },
  ʈ: { f1: 300, f2: 1550, f3: 2300, manner: 'stop', voiced: false, noiseFreq: 2100, noiseBw: 1550, noiseAmp: 0.11, locusF2: 1600 },
  d: { f1: 250, f2: 1750, f3: 2600, manner: 'stop', voiced: true, noiseFreq: 2250, noiseBw: 1450, noiseAmp: 0.06, locusF2: 1800 },
  ɗ: { f1: 230, f2: 1750, f3: 2550, manner: 'stop', voiced: true, noiseFreq: 1850, noiseBw: 1200, noiseAmp: 0.045, isImplosive: true, locusF2: 1780 },
  ɖ: { f1: 250, f2: 1550, f3: 2300, manner: 'stop', voiced: true, noiseFreq: 1950, noiseBw: 1400, noiseAmp: 0.06, locusF2: 1600 },
  c: { f1: 290, f2: 2050, f3: 2800, manner: 'stop', voiced: false, noiseFreq: 2700, noiseBw: 1600, noiseAmp: 0.11, locusF2: 2050 },
  ɟ: { f1: 250, f2: 2050, f3: 2800, manner: 'stop', voiced: true, noiseFreq: 2500, noiseBw: 1450, noiseAmp: 0.06, locusF2: 2050 },
  k: { f1: 300, f2: 1350, f3: 2200, manner: 'stop', voiced: false, noiseFreq: 1550, noiseBw: 1250, noiseAmp: 0.11, locusF2: 1350 },
  ɡ: { f1: 250, f2: 1350, f3: 2200, manner: 'stop', voiced: true, noiseFreq: 1450, noiseBw: 1150, noiseAmp: 0.06, locusF2: 1350 },
  g: { f1: 250, f2: 1350, f3: 2200, manner: 'stop', voiced: true, noiseFreq: 1450, noiseBw: 1150, noiseAmp: 0.06, locusF2: 1350 },
  ɠ: { f1: 230, f2: 1350, f3: 2150, manner: 'stop', voiced: true, noiseFreq: 1250, noiseBw: 1000, noiseAmp: 0.04, isImplosive: true, locusF2: 1350 },
  q: { f1: 320, f2: 1050, f3: 2100, manner: 'stop', voiced: false, noiseFreq: 1100, noiseBw: 1050, noiseAmp: 0.10, locusF2: 1080 },
  ɢ: { f1: 265, f2: 1050, f3: 2050, manner: 'stop', voiced: true, noiseFreq: 1050, noiseBw: 950, noiseAmp: 0.06, locusF2: 1080 },
  ʔ: { f1: 360, f2: 1300, f3: 2300, manner: 'stop', voiced: false, noiseFreq: 1050, noiseBw: 1000, noiseAmp: 0.05 },

  // Clicks
  ʘ: { f1: 280, f2: 820, f3: 2050, manner: 'click', voiced: false, noiseFreq: 950, noiseBw: 750, noiseAmp: 0.24, locusF2: 800 },
  ǀ: { f1: 310, f2: 1750, f3: 2600, manner: 'click', voiced: false, noiseFreq: 3200, noiseBw: 1400, noiseAmp: 0.26, locusF2: 1750 },
  ǃ: { f1: 310, f2: 1600, f3: 2450, manner: 'click', voiced: false, noiseFreq: 1950, noiseBw: 1100, noiseAmp: 0.28, locusF2: 1650 },
  ǂ: { f1: 290, f2: 2050, f3: 2800, manner: 'click', voiced: false, noiseFreq: 2700, noiseBw: 1300, noiseAmp: 0.26, locusF2: 2050 },
  ǁ: { f1: 320, f2: 1450, f3: 2400, manner: 'click', voiced: false, noiseFreq: 2350, noiseBw: 1350, noiseAmp: 0.25, locusF2: 1550 },

  // Affricates
  tʃ: { f1: 330, f2: 1950, f3: 2800, manner: 'affricate', voiced: false, noiseFreq: 2450, noiseBw: 1500, noiseAmp: 0.16, locusF2: 1950 },
  dʒ: { f1: 280, f2: 1950, f3: 2800, manner: 'affricate', voiced: true, noiseFreq: 2350, noiseBw: 1400, noiseAmp: 0.11, locusF2: 1950 },
  ts: { f1: 330, f2: 2150, f3: 3100, manner: 'affricate', voiced: false, noiseFreq: 4000, noiseBw: 1950, noiseAmp: 0.16, locusF2: 1820 },
  dz: { f1: 280, f2: 2150, f3: 3100, manner: 'affricate', voiced: true, noiseFreq: 3800, noiseBw: 1850, noiseAmp: 0.11, locusF2: 1820 },
  tɕ: { f1: 320, f2: 2100, f3: 2950, manner: 'affricate', voiced: false, noiseFreq: 2950, noiseBw: 1600, noiseAmp: 0.15, locusF2: 2050 },
  dʑ: { f1: 280, f2: 2100, f3: 2950, manner: 'affricate', voiced: true, noiseFreq: 2800, noiseBw: 1500, noiseAmp: 0.11, locusF2: 2050 },
  ʈʂ: { f1: 340, f2: 1750, f3: 2450, manner: 'affricate', voiced: false, noiseFreq: 2100, noiseBw: 1400, noiseAmp: 0.15, locusF2: 1680 },
  ɖʐ: { f1: 290, f2: 1750, f3: 2450, manner: 'affricate', voiced: true, noiseFreq: 2000, noiseBw: 1300, noiseAmp: 0.10, locusF2: 1680 },
  tɬ: { f1: 330, f2: 1600, f3: 2550, manner: 'affricate', voiced: false, noiseFreq: 2700, noiseBw: 1700, noiseAmp: 0.15, locusF2: 1720 },
  pf: { f1: 340, f2: 1120, f3: 2300, manner: 'affricate', voiced: false, noiseFreq: 2850, noiseBw: 2400, noiseAmp: 0.13, locusF2: 880 },

  // Fricatives
  ɸ: { f1: 340, f2: 1050, f3: 2250, manner: 'fricative', voiced: false, noiseFreq: 2400, noiseBw: 2300, noiseAmp: 0.13, locusF2: 850 },
  f: { f1: 350, f2: 1150, f3: 2350, manner: 'fricative', voiced: false, noiseFreq: 2900, noiseBw: 2500, noiseAmp: 0.13, locusF2: 950 },
  v: { f1: 310, f2: 1150, f3: 2350, manner: 'fricative', voiced: true, noiseFreq: 2750, noiseBw: 2300, noiseAmp: 0.09, locusF2: 950 },
  θ: { f1: 350, f2: 1450, f3: 2450, manner: 'fricative', voiced: false, noiseFreq: 3150, noiseBw: 2500, noiseAmp: 0.13, locusF2: 1650 },
  ð: { f1: 310, f2: 1450, f3: 2450, manner: 'fricative', voiced: true, noiseFreq: 2950, noiseBw: 2300, noiseAmp: 0.09, locusF2: 1650 },
  s: { f1: 340, f2: 2250, f3: 3200, manner: 'fricative', voiced: false, noiseFreq: 4100, noiseBw: 1950, noiseAmp: 0.17, locusF2: 1820 },
  z: { f1: 300, f2: 2250, f3: 3200, manner: 'fricative', voiced: true, noiseFreq: 3900, noiseBw: 1850, noiseAmp: 0.12, locusF2: 1820 },
  ɬ: { f1: 350, f2: 1550, f3: 2550, manner: 'fricative', voiced: false, noiseFreq: 2750, noiseBw: 1750, noiseAmp: 0.14, locusF2: 1700 },
  ɮ: { f1: 310, f2: 1550, f3: 2550, manner: 'fricative', voiced: true, noiseFreq: 2600, noiseBw: 1650, noiseAmp: 0.10, locusF2: 1700 },
  ʃ: { f1: 340, f2: 1950, f3: 2800, manner: 'fricative', voiced: false, noiseFreq: 2450, noiseBw: 1500, noiseAmp: 0.17, locusF2: 1950 },
  ʒ: { f1: 300, f2: 1950, f3: 2800, manner: 'fricative', voiced: true, noiseFreq: 2350, noiseBw: 1400, noiseAmp: 0.12, locusF2: 1950 },
  ɕ: { f1: 330, f2: 2100, f3: 2950, manner: 'fricative', voiced: false, noiseFreq: 2950, noiseBw: 1600, noiseAmp: 0.16, locusF2: 2050 },
  ʑ: { f1: 300, f2: 2100, f3: 2950, manner: 'fricative', voiced: true, noiseFreq: 2800, noiseBw: 1500, noiseAmp: 0.11, locusF2: 2050 },
  ʂ: { f1: 350, f2: 1750, f3: 2450, manner: 'fricative', voiced: false, noiseFreq: 2100, noiseBw: 1400, noiseAmp: 0.16, locusF2: 1680 },
  ʐ: { f1: 310, f2: 1750, f3: 2450, manner: 'approximant', voiced: true, noiseFreq: 2000, noiseBw: 1250, noiseAmp: 0.09, locusF2: 1680 },
  ç: { f1: 320, f2: 2050, f3: 2950, manner: 'fricative', voiced: false, noiseFreq: 3100, noiseBw: 1800, noiseAmp: 0.14, locusF2: 2050 },
  x: { f1: 380, f2: 1350, f3: 2250, manner: 'fricative', voiced: false, noiseFreq: 1500, noiseBw: 1150, noiseAmp: 0.15, locusF2: 1350 },
  ɣ: { f1: 320, f2: 1350, f3: 2250, manner: 'fricative', voiced: true, noiseFreq: 1450, noiseBw: 1050, noiseAmp: 0.10, locusF2: 1350 },
  χ: { f1: 420, f2: 1200, f3: 2200, manner: 'fricative', voiced: false, noiseFreq: 1300, noiseBw: 1050, noiseAmp: 0.15, locusF2: 1150 },
  ʁ: { f1: 360, f2: 1220, f3: 2150, manner: 'fricative', voiced: true, noiseFreq: 1250, noiseBw: 1000, noiseAmp: 0.10, locusF2: 1150 },
  ħ: { f1: 540, f2: 1280, f3: 2350, manner: 'fricative', voiced: false, noiseFreq: 1500, noiseBw: 1300, noiseAmp: 0.14 },
  ʕ: { f1: 560, f2: 1300, f3: 2350, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  β: { f1: 310, f2: 950, f3: 2200, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0, locusF2: 820 },
  h: { f1: 500, f2: 1500, f3: 2500, manner: 'fricative', voiced: false, noiseFreq: 1450, noiseBw: 1550, noiseAmp: 0.13 },
};

const MULTI_CHAR_AFFRICATES = new Set(['tʃ', 'dʒ', 'ts', 'dz', 'tɕ', 'dʑ', 'ʈʂ', 'ɖʐ', 'tɬ', 'pf']);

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

class NotchFilter {
  private x1 = 0;
  private x2 = 0;

  process(x: number, freq: number, bw: number, sampleRate: number): number {
    const f = Math.max(200, Math.min(sampleRate * 0.42, freq));
    const b = Math.max(80, Math.min(2000, bw));
    const r = Math.exp((-Math.PI * b) / sampleRate);
    const w = (2 * Math.PI * f) / sampleRate;
    const cosW = Math.cos(w);
    const dc = Math.max(0.05, 1 - 2 * r * cosW + r * r);
    const y = (x - 2 * r * cosW * this.x1 + r * r * this.x2) / dc;
    this.x2 = this.x1;
    this.x1 = x;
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
        frames.push({ phone: ' ', durationSec: 0.048, f0: 0, gain: 0, spec: IPA_SPECS['ə'] });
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
    if (spec.manner === 'vowel') durationSec = isLong ? 0.19 : 0.115;
    else if (spec.manner === 'affricate') durationSec = aspirated || isLong ? 0.135 : 0.105;
    else if (spec.manner === 'stop') durationSec = aspirated ? 0.098 : isLong ? 0.092 : 0.068;
    else if (spec.manner === 'click') durationSec = aspirated ? 0.095 : 0.072;
    else if (spec.manner === 'fricative') durationSec = isLong ? 0.115 : 0.084;
    else durationSec = isLong ? 0.108 : 0.076;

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
let defaultVoiceProfile: VoiceProfile = 'Neutral';
let defaultSpeechRate = 1.0;

export function setAudioDeEsserEnabled(enabled: boolean): void {
  defaultAudioDeEsser = enabled;
}

export function setDefaultIntonationContour(contour: IntonationContour): void {
  defaultIntonationContour = contour;
}

export function setAudioVoiceProfile(profile: VoiceProfile): void {
  defaultVoiceProfile = profile;
}

export function setAudioSpeechRate(rate: number): void {
  defaultSpeechRate = Math.max(0.75, Math.min(1.35, Number.isFinite(rate) ? rate : 1.0));
}

function getVoiceProfileScaling(profile: VoiceProfile): { f0Scale: number; tractScale: number } {
  switch (profile) {
    case 'Baritone':
      return { f0Scale: 0.78, tractScale: 0.90 };
    case 'Tenor':
      return { f0Scale: 1.06, tractScale: 1.0 };
    case 'Alto':
      return { f0Scale: 1.48, tractScale: 1.15 };
    case 'Neutral':
    default:
      return { f0Scale: 1.0, tractScale: 1.0 };
  }
}

function resolveDefaultContour(contour: IntonationContour): IntonationContour {
  return contour === 'Auto' ? defaultIntonationContour : contour;
}

const WAV_SAMPLE_RATE = 22050;

function synthesizeIpaSamples(
  ipaInput: string,
  sampleRate: number,
  resolvedContour: Exclude<IntonationContour, 'Auto'>,
  enableDeEsser = defaultAudioDeEsser,
  voiceProfile: VoiceProfile = defaultVoiceProfile,
  speechRate = defaultSpeechRate
): Float32Array {
  const frames = buildIpaPlaybackFrames(ipaInput);
  const firstSpeech = frames.find((f) => f.phone !== ' ');
  if (!firstSpeech) return new Float32Array(0);

  const clampedRate = Math.max(0.75, Math.min(1.35, Number.isFinite(speechRate) ? speechRate : 1.0));
  const { f0Scale, tractScale } = getVoiceProfileScaling(voiceProfile);

  const frameCounts = frames.map((f) =>
    Math.max(1, Math.floor((f.durationSec / clampedRate) * sampleRate))
  );
  const totalSamples = frameCounts.reduce((acc, n) => acc + n, 0);
  const rawOut = new Float32Array(totalSamples);

  const rF1 = new Resonator();
  const rF2 = new Resonator();
  const rF3 = new Resonator();
  const rF4 = new Resonator();
  const rNasal = new Resonator();
  const rAntiNasal = new NotchFilter();
  const rNoise = new Resonator();

  let phase = 0;
  let prevPulse = 0;
  let prevBreath = 0;
  let curF1 = firstSpeech.spec.f1 * tractScale;
  let curF2 = firstSpeech.spec.f2 * tractScale;
  let curF3 = Math.min(sampleRate * 0.43, firstSpeech.spec.f3 * tractScale);
  let smoothVoiced = 0;
  let smoothNoise = 0;
  let smoothF0 = 128 * f0Scale;
  let smoothNoiseFreq = 1600;
  let smoothNoiseBw = 1200;
  let deEssLp = 0;
  let deEssEnv = 0;
  let globalIdx = 0;
  let cycleJitter = 1.0;
  let cycleShimmer = 1.0;

  // Deterministic pseudo-random generator for reproducible WAV + speech output
  let rngState = 0x5f3759df;
  const nextRand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return (rngState / 0xffffffff) * 2 - 1;
  };

  const coartCoeff = 1 - Math.exp(-1 / (sampleRate * 0.010));
  const envSmoothCoeff = 1 - Math.exp(-1 / (sampleRate * 0.0036));
  const lpAlpha = 1 - Math.exp((-2 * Math.PI * 3100) / sampleRate);
  const deEssAtt = 1 - Math.exp(-1 / (sampleRate * 0.002));
  const deEssRel = 1 - Math.exp(-1 / (sampleRate * 0.028));

  for (let fIdx = 0; fIdx < frames.length; fIdx++) {
    const frame = frames[fIdx];
    const len = frameCounts[fIdx];
    const spec = frame.spec;
    const isPause = frame.phone === ' ';
    const hasTone = Boolean(frame.toneContour && frame.toneContour.length > 0);
    const prevFrame = fIdx > 0 && frames[fIdx - 1].phone !== ' ' ? frames[fIdx - 1] : undefined;
    const nextFrame = fIdx + 1 < frames.length && frames[fIdx + 1].phone !== ' ' ? frames[fIdx + 1] : undefined;

    for (let n = 0; n < len; n++) {
      const u = n / len;
      const progress = globalIdx / Math.max(1, totalSamples);
      const intonationMul = sampleIntonationMultiplier(resolvedContour, progress, hasTone);
      const toneMul = hasTone ? sampleContour(frame.toneContour, u) : 1;
      const implosiveDip =
        spec.isImplosive && u < 0.62 ? 1.0 - 0.12 * (u / 0.62) : 1.0;
      const f0Target = frame.f0 * f0Scale * intonationMul * toneMul * implosiveDip;

      let tgtVoiced = 0;
      let tgtNoise = 0;
      let tgtNoiseFreq = spec.noiseFreq;
      let tgtNoiseBw = spec.noiseBw;

      if (!isPause) {
        let tgtF1 = spec.f1;
        let tgtF2 = spec.f2;
        let tgtF3 = spec.f3;

        // CV onset formant locus transition on vowels following consonants
        if (spec.manner === 'vowel' && u < 0.34 && prevFrame && prevFrame.spec.manner !== 'vowel') {
          const prevLocusF2 = prevFrame.spec.locusF2 ?? prevFrame.spec.f2;
          const wOn = Math.pow(1 - u / 0.34, 1.35) * 0.56;
          tgtF2 = tgtF2 * (1 - wOn) + prevLocusF2 * wOn;
          tgtF1 = tgtF1 * (1 - wOn * 0.35) + prevFrame.spec.f1 * (wOn * 0.35);
        }

        // Release / VC lookahead coarticulation
        if (
          (spec.manner === 'stop' || spec.manner === 'affricate' || spec.manner === 'click') &&
          u >= 0.54 &&
          nextFrame
        ) {
          const look = ((u - 0.54) / 0.46) * 0.45;
          tgtF1 = tgtF1 * (1 - look) + nextFrame.spec.f1 * look;
          tgtF2 = tgtF2 * (1 - look) + nextFrame.spec.f2 * look;
          tgtF3 = tgtF3 * (1 - look) + nextFrame.spec.f3 * look;
        } else if (u > 0.72 && nextFrame) {
          const nextTargetF2 = nextFrame.spec.manner === 'vowel'
            ? nextFrame.spec.f2
            : (nextFrame.spec.locusF2 ?? nextFrame.spec.f2);
          const look = ((u - 0.72) / 0.28) * 0.38;
          tgtF1 = tgtF1 * (1 - look) + nextFrame.spec.f1 * look;
          tgtF2 = tgtF2 * (1 - look) + nextTargetF2 * look;
          tgtF3 = tgtF3 * (1 - look) + nextFrame.spec.f3 * look;
        }

        tgtF1 *= tractScale;
        tgtF2 *= tractScale;
        tgtF3 = Math.min(sampleRate * 0.43, tgtF3 * tractScale);

        if (spec.isTrill) {
          const trillCycle = Math.cos(2 * Math.PI * 27 * (globalIdx / sampleRate));
          const tap = Math.max(0, trillCycle);
          tgtF1 *= 0.74 + 0.26 * tap;
        }

        curF1 += (tgtF1 - curF1) * coartCoeff;
        curF2 += (tgtF2 - curF2) * coartCoeff;
        curF3 += (tgtF3 - curF3) * coartCoeff;
        smoothF0 += (f0Target - smoothF0) * (hasTone ? 0.012 : 0.0045);

        if (spec.manner === 'click') {
          const closureEnd = prevFrame ? 0.20 : 0.08;
          const burstEnd = prevFrame ? 0.44 : 0.34;
          if (u < closureEnd) {
            tgtVoiced = 0;
            tgtNoise = 0;
          } else if (u < burstEnd) {
            const clickU = (u - closureEnd) / (burstEnd - closureEnd);
            const s = Math.sin(Math.PI * clickU);
            tgtNoise = spec.noiseAmp * 1.45 * Math.pow(s, 3);
            tgtNoiseFreq = spec.noiseFreq * (1.25 - 0.35 * clickU);
            tgtNoiseBw = spec.noiseBw * 0.75;
            tgtVoiced = 0.015;
          } else if (frame.aspirated && u >= burstEnd + 0.04) {
            const aspU = (u - (burstEnd + 0.04)) / (1 - (burstEnd + 0.04));
            tgtNoise = 0.095 * Math.sin(Math.PI * (1 - aspU * 0.6));
            tgtNoiseFreq = 1380;
            tgtNoiseBw = 1480;
            tgtVoiced = nextFrame ? 0.04 + 0.18 * aspU : 0.02;
          } else {
            const decay = 1 - (u - burstEnd) / (1 - burstEnd);
            tgtNoise = spec.noiseAmp * 0.24 * decay * decay;
            tgtVoiced = nextFrame ? 0.05 * (1 - decay) : 0;
          }
        } else if (spec.manner === 'stop') {
          if (spec.isImplosive) {
            const closureEnd = prevFrame ? 0.40 : 0.26;
            const burstEnd = prevFrame ? 0.62 : 0.50;
            if (u < closureEnd) {
              tgtVoiced = 0.46 * (0.68 + 0.32 * (u / closureEnd));
            } else if (u < burstEnd) {
              const s = Math.sin((Math.PI * (u - closureEnd)) / (burstEnd - closureEnd));
              tgtNoise = spec.noiseAmp * s * s;
              tgtVoiced = 0.58;
            } else {
              tgtVoiced = 0.80;
            }
          } else if (frame.ejective) {
            const closureEnd = prevFrame ? 0.28 : 0.12;
            const burstEnd = prevFrame ? 0.54 : 0.42;
            if (u < closureEnd) {
              tgtVoiced = 0;
            } else if (u < burstEnd) {
              const s = Math.sin((Math.PI * (u - closureEnd)) / (burstEnd - closureEnd));
              tgtNoise = spec.noiseAmp * 1.25 * s * s;
              tgtVoiced = 0.02;
            } else {
              const tailU = (u - burstEnd) / (1 - burstEnd);
              tgtNoise = spec.noiseAmp * 0.22 * (1 - tailU) * (1 - tailU);
              tgtVoiced = nextFrame ? 0.04 + 0.14 * tailU : 0.03 * (1 - tailU);
            }
          } else if (frame.aspirated) {
            const closureEnd = prevFrame ? 0.28 : 0.12;
            const burstEnd = prevFrame ? 0.46 : 0.32;
            if (u < closureEnd) {
              tgtVoiced = spec.voiced ? 0.16 : 0;
            } else if (u < burstEnd) {
              const s = Math.sin((Math.PI * (u - closureEnd)) / (burstEnd - closureEnd));
              tgtNoise = spec.noiseAmp * 0.92 * s * s;
              tgtVoiced = 0.03;
            } else {
              const aspU = (u - burstEnd) / (1 - burstEnd);
              const votEnv = Math.sin(Math.PI * Math.pow(aspU, 0.72));
              tgtNoise = 0.115 * votEnv;
              tgtNoiseFreq = 1380;
              tgtNoiseBw = 1480;
              tgtVoiced = aspU > 0.65 ? 0.42 * ((aspU - 0.65) / 0.35) : 0.03;
            }
          } else {
            const closureEnd = prevFrame ? 0.34 : 0.14;
            const burstEnd = prevFrame ? 0.58 : 0.44;
            if (u < closureEnd) {
              tgtVoiced = spec.voiced ? 0.22 : 0;
            } else if (u < burstEnd) {
              const s = Math.sin((Math.PI * (u - closureEnd)) / (burstEnd - closureEnd));
              const burstEnv = s * s;
              tgtNoise = spec.noiseAmp * burstEnv;
              tgtVoiced = spec.voiced ? 0.38 : 0.03;
            } else {
              const votEnv = 1 - (u - burstEnd) / (1 - burstEnd);
              tgtNoise = spec.voiced ? spec.noiseAmp * 0.08 * votEnv : spec.noiseAmp * 0.24 * votEnv;
              tgtVoiced = spec.voiced ? 0.72 * (1 - votEnv * 0.38) : (nextFrame ? 0.18 * (1 - votEnv) : 0.08);
            }
          }
        } else if (spec.manner === 'affricate') {
          const closureEnd = prevFrame ? 0.24 : 0.10;
          const burstEnd = prevFrame ? 0.40 : 0.28;
          if (frame.ejective) {
            if (u < closureEnd) {
              tgtVoiced = 0;
            } else if (u < burstEnd) {
              const s = Math.sin((Math.PI * (u - closureEnd)) / (burstEnd - closureEnd));
              tgtNoise = spec.noiseAmp * 1.15 * s * s;
              tgtVoiced = 0;
            } else {
              const fricU = (u - burstEnd) / (1 - burstEnd);
              tgtNoise = spec.noiseAmp * 1.10 * Math.sin(Math.PI * Math.pow(fricU, 0.75));
              tgtVoiced = nextFrame && fricU > 0.75 ? 0.12 * ((fricU - 0.75) / 0.25) : 0;
            }
          } else if (u < closureEnd) {
            tgtVoiced = spec.voiced ? 0.18 : 0;
          } else if (u < burstEnd) {
            const s = Math.sin((Math.PI * (u - closureEnd)) / (burstEnd - closureEnd));
            tgtNoise = spec.noiseAmp * 0.85 * s * s;
            tgtVoiced = spec.voiced ? 0.32 : 0.02;
          } else if (frame.aspirated && u >= 0.76) {
            const aspU = (u - 0.76) / 0.24;
            tgtNoise = 0.105 * Math.sin(Math.PI * (1 - aspU * 0.5));
            tgtNoiseFreq = 1420;
            tgtNoiseBw = 1480;
            tgtVoiced = aspU * 0.22;
          } else {
            const fricLen = frame.aspirated ? 0.76 - burstEnd : 1 - burstEnd;
            const fricU = Math.min(1, (u - burstEnd) / fricLen);
            const fricEnv = Math.sin(Math.PI * Math.pow(fricU, 0.85));
            tgtNoise = spec.noiseAmp * fricEnv;
            tgtVoiced = spec.voiced ? 0.46 * fricEnv : 0;
          }
        } else if (spec.manner === 'fricative') {
          if (frame.ejective) {
            const fricEnd = 0.86;
            if (u < fricEnd) {
              const env = Math.sin(Math.PI * Math.pow(u / fricEnd, 0.85));
              tgtNoise = spec.noiseAmp * 1.18 * env;
            } else {
              tgtNoise = nextFrame ? 0.02 : 0;
            }
            tgtVoiced = 0;
          } else {
            const edgeFadeIn = prevFrame && prevFrame.spec.voiced ? 0.35 + 0.65 * Math.min(1, u / 0.12) : Math.sin((Math.PI * Math.min(0.5, u)) / 1);
            const edgeFadeOut = nextFrame && nextFrame.spec.voiced ? 0.35 + 0.65 * Math.min(1, (1 - u) / 0.12) : Math.sin((Math.PI * Math.min(0.5, 1 - u)) / 1);
            const env = Math.min(edgeFadeIn, edgeFadeOut, Math.max(0.45, Math.sin(Math.PI * Math.pow(u, 0.85))));
            tgtNoise = spec.noiseAmp * env;
            tgtVoiced = spec.voiced ? 0.48 * env : 0;
          }
        } else {
          const prevVoicedConnected = Boolean(
            prevFrame &&
              prevFrame.spec.manner !== 'stop' &&
              prevFrame.spec.manner !== 'click' &&
              prevFrame.spec.voiced
          );
          const nextVoicedConnected = Boolean(
            nextFrame &&
              nextFrame.spec.manner !== 'stop' &&
              nextFrame.spec.manner !== 'click' &&
              nextFrame.spec.voiced
          );
          const fadeIn = prevVoicedConnected ? 1 : u < 0.08 ? u / 0.08 : 1;
          const fadeOut = nextVoicedConnected ? 1 : u > 0.92 ? (1 - u) / 0.08 : 1;
          const env = Math.min(fadeIn, fadeOut);
          const trillCycle = spec.isTrill ? Math.cos(2 * Math.PI * 27 * (globalIdx / sampleRate)) : 1;
          const trillMod = spec.isTrill ? 0.54 + 0.46 * Math.max(0, trillCycle) : 1;
          tgtVoiced = (spec.manner === 'nasal' ? 0.78 : 1) * env * trillMod * frame.gain;
          tgtNoise = spec.isTrill
            ? (spec.noiseAmp || 0.03) * env * (0.4 + 0.6 * (1 - trillMod))
            : 0.015 * env;
        }

        if (tgtNoiseFreq > 0) {
          smoothNoiseFreq += (tgtNoiseFreq - smoothNoiseFreq) * 0.035;
          smoothNoiseBw += (tgtNoiseBw - smoothNoiseBw) * 0.035;
        }
      }

      smoothVoiced += (tgtVoiced - smoothVoiced) * envSmoothCoeff;
      smoothNoise += (tgtNoise - smoothNoise) * envSmoothCoeff;

      const f0 =
        smoothF0 *
        cycleJitter *
        (1 + 0.007 * Math.sin(2 * Math.PI * 5.0 * (globalIdx / sampleRate)));
      phase += f0 / sampleRate;
      if (phase >= 1) {
        phase -= 1;
        cycleJitter = 1.0 + nextRand() * 0.005;
        cycleShimmer = 1.0 + nextRand() * 0.025;
      }

      const tp = 0.42;
      const tn = 0.16;
      const glottalRaw =
        phase < tp
          ? 0.5 * (1 - Math.cos((Math.PI * phase) / tp))
          : phase < tp + tn
            ? Math.cos((Math.PI * (phase - tp)) / (2 * tn))
            : 0;
      const glottalRad = (glottalRaw - 0.96 * prevPulse) * cycleShimmer;
      prevPulse = glottalRaw;

      const rawRand = nextRand();
      const softNoise = 0.65 * rawRand + 0.35 * prevBreath;
      prevBreath = rawRand;

      const vocalExcitation = (glottalRad * 0.96 + softNoise * 0.024) * smoothVoiced;
      const isPureNasal = !isPause && spec.manner === 'nasal';
      const isNasalVowel = !isPause && Boolean(frame.nasalized) && spec.manner === 'vowel';
      const bwScale = isPureNasal ? 1.85 : isNasalVowel ? 1.35 : 1;

      let tract = rF4.process(vocalExcitation, Math.min(sampleRate * 0.44, 3550 * tractScale), 260, sampleRate);
      tract = rF3.process(tract, curF3, 170 * bwScale, sampleRate);
      tract = rF2.process(tract, curF2, 115 * bwScale, sampleRate);
      tract = rF1.process(tract, curF1, 82 * bwScale, sampleRate);

      if (isPureNasal) {
        const notched = rAntiNasal.process(tract, spec.antiFreq ?? 1150, 290, sampleRate);
        const murmur = rNasal.process(vocalExcitation * 0.88, 255 * Math.min(1.12, tractScale), 65, sampleRate);
        tract = notched * 0.42 + murmur * 0.78;
      } else if (isNasalVowel) {
        const notched = rAntiNasal.process(tract, 1400, 320, sampleRate);
        const murmur = rNasal.process(vocalExcitation * 0.72, 260 * Math.min(1.12, tractScale), 72, sampleRate);
        tract = notched * 0.72 + murmur * 0.42;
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
  enableDeEsser = defaultAudioDeEsser,
  voiceProfile: VoiceProfile = defaultVoiceProfile,
  speechRate = defaultSpeechRate
): Uint8Array {
  const resolvedContour = resolveIntonationContour(resolveDefaultContour(contour), ipaInput, fallbackText);
  const samples = synthesizeIpaSamples(ipaInput, WAV_SAMPLE_RATE, resolvedContour, enableDeEsser, voiceProfile, speechRate);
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
  enableDeEsser = defaultAudioDeEsser,
  voiceProfile: VoiceProfile = defaultVoiceProfile,
  speechRate = defaultSpeechRate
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
    const synthesized = synthesizeIpaSamples(ipaInput, ctx.sampleRate, resolvedContour, enableDeEsser, voiceProfile, speechRate);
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
