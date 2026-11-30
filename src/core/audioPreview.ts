type PhoneManner = 'vowel' | 'nasal' | 'approximant' | 'stop' | 'fricative';

interface FormantSpec {
  f1: number;
  f2: number;
  f3: number;
  manner: PhoneManner;
  voiced: boolean;
  noiseFreq: number;
  noiseBw: number;
  noiseAmp: number;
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
  ɯ: { f1: 320, f2: 1150, f3: 2300, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ʌ: { f1: 640, f2: 1190, f3: 2390, manner: 'vowel', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },

  // Nasals & Approximants
  m: { f1: 260, f2: 1050, f3: 2150, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  n: { f1: 270, f2: 1550, f3: 2350, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɲ: { f1: 270, f2: 1950, f3: 2600, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ŋ: { f1: 270, f2: 1200, f3: 2100, manner: 'nasal', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  l: { f1: 350, f2: 1300, f3: 2550, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɫ: { f1: 370, f2: 950, f3: 2450, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ʎ: { f1: 330, f2: 1950, f3: 2650, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  r: { f1: 420, f2: 1280, f3: 1720, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɾ: { f1: 400, f2: 1380, f3: 1820, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  ɹ: { f1: 430, f2: 1260, f3: 1680, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  w: { f1: 300, f2: 740, f3: 2200, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  j: { f1: 275, f2: 2220, f3: 2920, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },

  // Stops
  p: { f1: 300, f2: 850, f3: 2100, manner: 'stop', voiced: false, noiseFreq: 850, noiseBw: 1050, noiseAmp: 0.10 },
  b: { f1: 250, f2: 850, f3: 2100, manner: 'stop', voiced: true, noiseFreq: 800, noiseBw: 950, noiseAmp: 0.06 },
  t: { f1: 300, f2: 1750, f3: 2600, manner: 'stop', voiced: false, noiseFreq: 2450, noiseBw: 1650, noiseAmp: 0.12 },
  ʈ: { f1: 300, f2: 1550, f3: 2300, manner: 'stop', voiced: false, noiseFreq: 2100, noiseBw: 1550, noiseAmp: 0.11 },
  d: { f1: 250, f2: 1750, f3: 2600, manner: 'stop', voiced: true, noiseFreq: 2250, noiseBw: 1450, noiseAmp: 0.06 },
  ɖ: { f1: 250, f2: 1550, f3: 2300, manner: 'stop', voiced: true, noiseFreq: 1950, noiseBw: 1400, noiseAmp: 0.06 },
  k: { f1: 300, f2: 1350, f3: 2200, manner: 'stop', voiced: false, noiseFreq: 1550, noiseBw: 1250, noiseAmp: 0.11 },
  ɡ: { f1: 250, f2: 1350, f3: 2200, manner: 'stop', voiced: true, noiseFreq: 1450, noiseBw: 1150, noiseAmp: 0.06 },
  g: { f1: 250, f2: 1350, f3: 2200, manner: 'stop', voiced: true, noiseFreq: 1450, noiseBw: 1150, noiseAmp: 0.06 },
  q: { f1: 320, f2: 1050, f3: 2100, manner: 'stop', voiced: false, noiseFreq: 1100, noiseBw: 1050, noiseAmp: 0.10 },
  ʔ: { f1: 360, f2: 1300, f3: 2300, manner: 'stop', voiced: false, noiseFreq: 1050, noiseBw: 1000, noiseAmp: 0.05 },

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
  x: { f1: 380, f2: 1350, f3: 2250, manner: 'fricative', voiced: false, noiseFreq: 1500, noiseBw: 1150, noiseAmp: 0.15 },
  ɣ: { f1: 320, f2: 1350, f3: 2250, manner: 'fricative', voiced: true, noiseFreq: 1450, noiseBw: 1050, noiseAmp: 0.10 },
  χ: { f1: 420, f2: 1200, f3: 2200, manner: 'fricative', voiced: false, noiseFreq: 1300, noiseBw: 1050, noiseAmp: 0.15 },
  ʁ: { f1: 360, f2: 1220, f3: 2150, manner: 'fricative', voiced: true, noiseFreq: 1250, noiseBw: 1000, noiseAmp: 0.10 },
  ħ: { f1: 540, f2: 1280, f3: 2350, manner: 'fricative', voiced: false, noiseFreq: 1500, noiseBw: 1300, noiseAmp: 0.14 },
  ʕ: { f1: 560, f2: 1300, f3: 2350, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  β: { f1: 310, f2: 950, f3: 2200, manner: 'approximant', voiced: true, noiseFreq: 0, noiseBw: 0, noiseAmp: 0 },
  h: { f1: 500, f2: 1500, f3: 2500, manner: 'fricative', voiced: false, noiseFreq: 1450, noiseBw: 1550, noiseAmp: 0.13 },
};

export interface IpaPhoneFrame {
  phone: string;
  durationSec: number;
  f0: number;
  gain: number;
  spec: FormantSpec;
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

export function buildIpaPlaybackFrames(ipaInput: string): IpaPhoneFrame[] {
  const chars = Array.from(ipaInput.trim());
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
    const code = ch.charCodeAt(0);
    if (
      '/[].?,!-ʰˤʲʷʼ͜͡'.includes(ch) ||
      (code >= 0x02e5 && code <= 0x02e9) ||
      (code >= 0x0300 && code <= 0x036f)
    ) {
      continue;
    }
    if (ch === 'ˈ' || ch === 'ˌ') {
      nextStressed = true;
      continue;
    }
    if (ch === 'ː') continue;

    const isLong = chars[i + 1] === 'ː';
    if (isLong) i++;

    const spec = IPA_SPECS[ch] ?? IPA_SPECS[ch.toLowerCase()];
    if (!spec) continue;

    const durationSec =
      spec.manner === 'vowel'
        ? isLong
          ? 0.24
          : 0.145
        : spec.manner === 'stop'
          ? 0.085
          : spec.manner === 'fricative'
            ? isLong
              ? 0.135
              : 0.10
            : isLong
              ? 0.13
              : 0.095;
    const f0 = nextStressed ? 146 : 124;
    const gain = nextStressed ? 1.0 : 0.88;
    if (spec.manner === 'vowel') nextStressed = false;

    frames.push({ phone: ch, durationSec, f0, gain, spec });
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

export function speakIpaSequence(ipaInput: string, fallbackText?: string): void {
  try {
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
    const sampleRate = ctx.sampleRate;
    const frameCounts = frames.map((f) => Math.max(1, Math.floor(f.durationSec * sampleRate)));
    const totalSamples = frameCounts.reduce((acc, n) => acc + n, 0);
    const rawOut = new Float32Array(totalSamples);

    const rF1 = new Resonator();
    const rF2 = new Resonator();
    const rF3 = new Resonator();
    const rF4 = new Resonator();
    const rNasal = new Resonator();
    const rNoise = new Resonator();

    const firstSpeech = frames.find((f) => f.phone !== ' ')!;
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

      const decl = 1 - 0.16 * (globalIdx / Math.max(1, totalSamples));
      const f0Target = frame.f0 * decl;

      for (let n = 0; n < len; n++) {
        const u = n / len;
        let tgtVoiced = 0;
        let tgtNoise = 0;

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
          smoothF0 += (f0Target - smoothF0) * 0.004;

          if (spec.noiseFreq > 0) {
            smoothNoiseFreq += (spec.noiseFreq - smoothNoiseFreq) * 0.025;
            smoothNoiseBw += (spec.noiseBw - smoothNoiseBw) * 0.025;
          }

          if (spec.manner === 'stop') {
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
          } else if (spec.manner === 'fricative') {
            const env = Math.sin(Math.PI * Math.pow(u, 0.85));
            tgtNoise = spec.noiseAmp * env;
            tgtVoiced = spec.voiced ? 0.48 * env : 0;
          } else {
            const env = u < 0.10 ? u / 0.10 : u > 0.90 ? (1 - u) / 0.10 : 1;
            tgtVoiced = (spec.manner === 'nasal' ? 0.78 : 1) * env * frame.gain;
            tgtNoise = 0.015 * env;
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

        const rawRand = Math.random() * 2 - 1;
        const softNoise = 0.65 * rawRand + 0.35 * prevBreath;
        prevBreath = rawRand;

        const vocalExcitation = (glottalRad * 0.96 + softNoise * 0.022) * smoothVoiced;
        const bwScale = !isPause && spec.manner === 'nasal' ? 1.85 : 1;

        let tract = rF4.process(vocalExcitation, 3550, 260, sampleRate);
        tract = rF3.process(tract, curF3, 170 * bwScale, sampleRate);
        tract = rF2.process(tract, curF2, 115 * bwScale, sampleRate);
        tract = rF1.process(tract, curF1, 82 * bwScale, sampleRate);

        if (!isPause && spec.manner === 'nasal') {
          const murmur = rNasal.process(vocalExcitation * 0.85, 255, 65, sampleRate);
          tract = tract * 0.42 + murmur * 0.75;
        }

        const fricOut = rNoise.process(softNoise * smoothNoise, smoothNoiseFreq, smoothNoiseBw, sampleRate);

        const mixed = tract * 0.68 + fricOut * 0.32;
        deEssLp += (mixed - deEssLp) * lpAlpha;
        const hp = mixed - deEssLp;
        const hpAbs = Math.abs(hp);
        deEssEnv += (hpAbs - deEssEnv) * (hpAbs > deEssEnv ? deEssAtt : deEssRel);
        const excess = Math.max(0, deEssEnv - 0.028);
        const deEssGain = Math.min(0.72, excess * 5.2);
        const deEssed = mixed - hp * deEssGain;

        const fadeInSamples = Math.floor(sampleRate * 0.008);
        const fadeOutSamples = Math.floor(sampleRate * 0.016);
        let edgeEnv = 1;
        if (globalIdx < fadeInSamples) edgeEnv = globalIdx / Math.max(1, fadeInSamples);
        else if (globalIdx > totalSamples - fadeOutSamples) edgeEnv = (totalSamples - globalIdx) / Math.max(1, fadeOutSamples);

        rawOut[globalIdx++] = deEssed * Math.max(0, Math.min(1, edgeEnv));
      }
    }

    let peak = 1e-6;
    for (let i = 0; i < rawOut.length; i++) {
      const a = Math.abs(rawOut[i]);
      if (a > peak) peak = a;
    }
    const norm = Math.min(3.0, 0.82 / peak);

    const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < totalSamples; i++) {
      data[i] = Math.tanh(rawOut[i] * norm);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start();
  } catch {
    // Silent fallback on audio failure
  }
}
