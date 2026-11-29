interface FormantSpec {
  f1: number;
  f2: number;
  f3: number;
  isVowel: boolean;
  voiced: boolean;
  isFricative: boolean;
  isNasal: boolean;
  isStop: boolean;
  noiseAmp: number;
}

const IPA_SPECS: Record<string, FormantSpec> = {
  a: { f1: 780, f2: 1300, f3: 2550, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  ɑ: { f1: 730, f2: 1090, f3: 2440, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  æ: { f1: 660, f2: 1720, f3: 2410, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  e: { f1: 450, f2: 2000, f3: 2650, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  ɛ: { f1: 560, f2: 1820, f3: 2500, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  ə: { f1: 500, f2: 1500, f3: 2500, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  i: { f1: 280, f2: 2290, f3: 3010, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  ɪ: { f1: 390, f2: 1990, f3: 2550, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  o: { f1: 450, f2: 900, f3: 2400, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  ɔ: { f1: 570, f2: 840, f3: 2410, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  u: { f1: 300, f2: 870, f3: 2240, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  ʊ: { f1: 440, f2: 1020, f3: 2240, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  y: { f1: 290, f2: 1850, f3: 2200, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  ʌ: { f1: 640, f2: 1190, f3: 2390, isVowel: true, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  m: { f1: 260, f2: 1100, f3: 2150, isVowel: false, voiced: true, isFricative: false, isNasal: true, isStop: false, noiseAmp: 0 },
  n: { f1: 270, f2: 1550, f3: 2350, isVowel: false, voiced: true, isFricative: false, isNasal: true, isStop: false, noiseAmp: 0 },
  ŋ: { f1: 270, f2: 1200, f3: 2100, isVowel: false, voiced: true, isFricative: false, isNasal: true, isStop: false, noiseAmp: 0 },
  l: { f1: 360, f2: 1350, f3: 2500, isVowel: false, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  r: { f1: 420, f2: 1300, f3: 1750, isVowel: false, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  ɾ: { f1: 420, f2: 1350, f3: 1800, isVowel: false, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  w: { f1: 310, f2: 760, f3: 2200, isVowel: false, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  j: { f1: 280, f2: 2200, f3: 2900, isVowel: false, voiced: true, isFricative: false, isNasal: false, isStop: false, noiseAmp: 0 },
  p: { f1: 300, f2: 900, f3: 2100, isVowel: false, voiced: false, isFricative: false, isNasal: false, isStop: true, noiseAmp: 0.35 },
  b: { f1: 250, f2: 900, f3: 2100, isVowel: false, voiced: true, isFricative: false, isNasal: false, isStop: true, noiseAmp: 0.25 },
  t: { f1: 300, f2: 1700, f3: 2600, isVowel: false, voiced: false, isFricative: false, isNasal: false, isStop: true, noiseAmp: 0.40 },
  d: { f1: 250, f2: 1700, f3: 2600, isVowel: false, voiced: true, isFricative: false, isNasal: false, isStop: true, noiseAmp: 0.28 },
  k: { f1: 300, f2: 1300, f3: 2200, isVowel: false, voiced: false, isFricative: false, isNasal: false, isStop: true, noiseAmp: 0.42 },
  ɡ: { f1: 250, f2: 1300, f3: 2200, isVowel: false, voiced: true, isFricative: false, isNasal: false, isStop: true, noiseAmp: 0.28 },
  g: { f1: 250, f2: 1300, f3: 2200, isVowel: false, voiced: true, isFricative: false, isNasal: false, isStop: true, noiseAmp: 0.28 },
  ʔ: { f1: 320, f2: 1200, f3: 2300, isVowel: false, voiced: false, isFricative: false, isNasal: false, isStop: true, noiseAmp: 0.20 },
  f: { f1: 350, f2: 1300, f3: 2400, isVowel: false, voiced: false, isFricative: true, isNasal: false, isStop: false, noiseAmp: 0.38 },
  v: { f1: 320, f2: 1300, f3: 2400, isVowel: false, voiced: true, isFricative: true, isNasal: false, isStop: false, noiseAmp: 0.24 },
  θ: { f1: 350, f2: 1500, f3: 2500, isVowel: false, voiced: false, isFricative: true, isNasal: false, isStop: false, noiseAmp: 0.36 },
  ð: { f1: 320, f2: 1500, f3: 2500, isVowel: false, voiced: true, isFricative: true, isNasal: false, isStop: false, noiseAmp: 0.22 },
  s: { f1: 350, f2: 2400, f3: 3600, isVowel: false, voiced: false, isFricative: true, isNasal: false, isStop: false, noiseAmp: 0.48 },
  z: { f1: 320, f2: 2400, f3: 3600, isVowel: false, voiced: true, isFricative: true, isNasal: false, isStop: false, noiseAmp: 0.30 },
  ʃ: { f1: 350, f2: 2000, f3: 2900, isVowel: false, voiced: false, isFricative: true, isNasal: false, isStop: false, noiseAmp: 0.45 },
  ʒ: { f1: 320, f2: 2000, f3: 2900, isVowel: false, voiced: true, isFricative: true, isNasal: false, isStop: false, noiseAmp: 0.28 },
  x: { f1: 350, f2: 1400, f3: 2300, isVowel: false, voiced: false, isFricative: true, isNasal: false, isStop: false, noiseAmp: 0.40 },
  h: { f1: 450, f2: 1500, f3: 2500, isVowel: false, voiced: false, isFricative: true, isNasal: false, isStop: false, noiseAmp: 0.30 },
};

export interface IpaPhoneFrame {
  phone: string;
  durationSec: number;
  f0: number;
  gain: number;
  spec: FormantSpec;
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
    if ('/[].?,!-'.includes(ch)) continue;
    if (ch === 'ˈ') {
      nextStressed = true;
      continue;
    }
    if (ch === 'ː') continue;

    const isLong = chars[i + 1] === 'ː';
    if (isLong) i++;

    const spec = IPA_SPECS[ch] ?? IPA_SPECS[ch.toLowerCase()] ?? IPA_SPECS['ə'];
    const durationSec = spec.isVowel ? (isLong ? 0.23 : 0.145) : spec.isStop ? 0.075 : 0.095;
    const f0 = nextStressed ? 156 : 132;
    const gain = nextStressed ? 0.42 : 0.32;
    if (spec.isVowel) nextStressed = false;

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
    if (frames.length === 0) {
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
    const totalSec = frames.reduce((acc, f) => acc + f.durationSec, 0) + 0.04;
    const totalSamples = Math.max(1, Math.floor(totalSec * sampleRate));
    const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
    const data = buffer.getChannelData(0);

    let offset = 0;
    let prevNoise = 0;
    for (const frame of frames) {
      const len = Math.max(1, Math.floor(frame.durationSec * sampleRate));
      if (frame.phone === ' ') {
        offset += len;
        continue;
      }
      const { spec, f0, gain } = frame;
      for (let n = 0; n < len && offset + n < totalSamples; n++) {
        const t = n / sampleRate;
        const env = Math.sin((Math.PI * n) / len) * (spec.isStop && n > len * 0.45 ? 0.25 : 1);
        let val = 0;
        if (spec.voiced) {
          const pitch = f0 * (1 - 0.06 * (n / len));
          const glottal = Math.sin(2 * Math.PI * pitch * t) + 0.5 * Math.sin(4 * Math.PI * pitch * t);
          const f1 = Math.sin(2 * Math.PI * spec.f1 * t) * 0.65;
          const f2 = Math.sin(2 * Math.PI * spec.f2 * t) * 0.28;
          const f3 = Math.sin(2 * Math.PI * spec.f3 * t) * 0.1;
          const scale = spec.isNasal ? 0.45 : spec.isVowel ? 1.0 : 0.6;
          val += (0.35 * glottal + 0.65 * (f1 + f2 + f3)) * scale;
        }
        if (spec.noiseAmp > 0) {
          const white = Math.random() * 2 - 1;
          const shaped = spec.f2 > 2200 ? white - prevNoise * 0.7 : white * 0.5 + prevNoise * 0.5;
          prevNoise = white;
          val += shaped * spec.noiseAmp * (spec.isStop && n > len * 0.35 ? 1.4 : 1);
        }
        data[offset + n] = Math.max(-0.95, Math.min(0.95, val * env * gain));
      }
      offset += len;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start();
  } catch {
    // Silent fallback on audio failure
  }
}
