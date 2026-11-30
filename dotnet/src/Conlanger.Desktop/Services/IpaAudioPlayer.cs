using System.IO;
using System.Media;

namespace Conlanger.Desktop.Services;

public static class IpaAudioPlayer
{
    private const int SampleRate = 22050;
    private static readonly object LockObj = new();
    private static SoundPlayer? _activePlayer;

    private enum PhoneManner
    {
        Vowel,
        Nasal,
        Approximant,
        Stop,
        Fricative
    }

    private sealed record FormantSpec(
        double F1,
        double F2,
        double F3,
        PhoneManner Manner,
        bool Voiced,
        double NoiseFreq,
        double NoiseBw,
        double NoiseAmp
    );

    private static readonly Dictionary<string, FormantSpec> Specs = new(StringComparer.Ordinal)
    {
        // Vowels
        ["a"] = new(760, 1280, 2500, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɑ"] = new(730, 1090, 2440, PhoneManner.Vowel, true, 0, 0, 0),
        ["æ"] = new(660, 1720, 2410, PhoneManner.Vowel, true, 0, 0, 0),
        ["e"] = new(440, 2020, 2650, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɛ"] = new(560, 1820, 2500, PhoneManner.Vowel, true, 0, 0, 0),
        ["ə"] = new(500, 1480, 2480, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɚ"] = new(490, 1350, 1690, PhoneManner.Vowel, true, 0, 0, 0),
        ["i"] = new(280, 2290, 3010, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɪ"] = new(390, 1990, 2550, PhoneManner.Vowel, true, 0, 0, 0),
        ["o"] = new(450, 880, 2400, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɔ"] = new(570, 840, 2410, PhoneManner.Vowel, true, 0, 0, 0),
        ["u"] = new(300, 860, 2240, PhoneManner.Vowel, true, 0, 0, 0),
        ["ʊ"] = new(440, 1020, 2240, PhoneManner.Vowel, true, 0, 0, 0),
        ["y"] = new(290, 1850, 2200, PhoneManner.Vowel, true, 0, 0, 0),
        ["ø"] = new(420, 1650, 2250, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɯ"] = new(320, 1150, 2300, PhoneManner.Vowel, true, 0, 0, 0),
        ["ʌ"] = new(640, 1190, 2390, PhoneManner.Vowel, true, 0, 0, 0),

        // Nasals & Approximants
        ["m"] = new(260, 1050, 2150, PhoneManner.Nasal, true, 0, 0, 0),
        ["n"] = new(270, 1550, 2350, PhoneManner.Nasal, true, 0, 0, 0),
        ["ɲ"] = new(270, 1950, 2600, PhoneManner.Nasal, true, 0, 0, 0),
        ["ŋ"] = new(270, 1200, 2100, PhoneManner.Nasal, true, 0, 0, 0),
        ["l"] = new(350, 1300, 2550, PhoneManner.Approximant, true, 0, 0, 0),
        ["ɫ"] = new(370, 950, 2450, PhoneManner.Approximant, true, 0, 0, 0),
        ["ʎ"] = new(330, 1950, 2650, PhoneManner.Approximant, true, 0, 0, 0),
        ["r"] = new(420, 1280, 1720, PhoneManner.Approximant, true, 0, 0, 0),
        ["ɾ"] = new(400, 1380, 1820, PhoneManner.Approximant, true, 0, 0, 0),
        ["ɹ"] = new(430, 1260, 1680, PhoneManner.Approximant, true, 0, 0, 0),
        ["w"] = new(300, 740, 2200, PhoneManner.Approximant, true, 0, 0, 0),
        ["j"] = new(275, 2220, 2920, PhoneManner.Approximant, true, 0, 0, 0),

        // Stops
        ["p"] = new(300, 850, 2100, PhoneManner.Stop, false, 850, 600, 0.50),
        ["b"] = new(250, 850, 2100, PhoneManner.Stop, true, 800, 500, 0.32),
        ["t"] = new(300, 1750, 2600, PhoneManner.Stop, false, 3100, 1100, 0.65),
        ["d"] = new(250, 1750, 2600, PhoneManner.Stop, true, 2700, 900, 0.36),
        ["k"] = new(300, 1350, 2200, PhoneManner.Stop, false, 1650, 700, 0.60),
        ["ɡ"] = new(250, 1350, 2200, PhoneManner.Stop, true, 1550, 650, 0.36),
        ["g"] = new(250, 1350, 2200, PhoneManner.Stop, true, 1550, 650, 0.36),
        ["q"] = new(320, 1050, 2100, PhoneManner.Stop, false, 1150, 550, 0.55),
        ["ʔ"] = new(360, 1300, 2300, PhoneManner.Stop, false, 1100, 700, 0.28),

        // Fricatives
        ["f"] = new(350, 1150, 2350, PhoneManner.Fricative, false, 3400, 2200, 0.36),
        ["v"] = new(310, 1150, 2350, PhoneManner.Fricative, true, 3200, 2000, 0.24),
        ["θ"] = new(350, 1450, 2450, PhoneManner.Fricative, false, 3800, 2400, 0.34),
        ["ð"] = new(310, 1450, 2450, PhoneManner.Fricative, true, 3500, 2100, 0.22),
        ["s"] = new(340, 2250, 3200, PhoneManner.Fricative, false, 5200, 1500, 0.58),
        ["z"] = new(300, 2250, 3200, PhoneManner.Fricative, true, 4900, 1500, 0.38),
        ["ʃ"] = new(340, 1950, 2800, PhoneManner.Fricative, false, 2650, 1100, 0.55),
        ["ʒ"] = new(300, 1950, 2800, PhoneManner.Fricative, true, 2550, 1100, 0.36),
        ["x"] = new(380, 1350, 2250, PhoneManner.Fricative, false, 1550, 900, 0.45),
        ["ɣ"] = new(320, 1350, 2250, PhoneManner.Fricative, true, 1500, 850, 0.26),
        ["β"] = new(310, 950, 2200, PhoneManner.Fricative, true, 1200, 900, 0.22),
        ["h"] = new(500, 1500, 2500, PhoneManner.Fricative, false, 1600, 1400, 0.34),
    };

    private sealed class Resonator
    {
        private double _y1, _y2;

        public double Process(double x, double freq, double bw)
        {
            double f = Math.Clamp(freq, 80.0, SampleRate * 0.46);
            double b = Math.Clamp(bw, 35.0, 3500.0);
            double r = Math.Exp(-Math.PI * b / SampleRate);
            double c = -(r * r);
            double bCoef = 2.0 * r * Math.Cos(2.0 * Math.PI * f / SampleRate);
            double aCoef = 1.0 - bCoef - c;
            double y = aCoef * x + bCoef * _y1 + c * _y2;
            _y2 = _y1;
            _y1 = y;
            return y;
        }
    }

    private sealed record PlannedPhone(FormantSpec Spec, int SampleCount, bool IsPause, bool Stressed);

    public static byte[] SynthesizeIpaWavBytes(string ipaSequence)
    {
        var tokens = TokenizeIpa(ipaSequence);
        if (tokens.Count == 0) return Array.Empty<byte>();

        var plan = new List<PlannedPhone>();
        bool nextStressed = false;

        for (int idx = 0; idx < tokens.Count; idx++)
        {
            var tok = tokens[idx];
            if (tok == "ˈ")
            {
                nextStressed = true;
                continue;
            }
            if (tok == " ")
            {
                plan.Add(new PlannedPhone(Specs["ə"], (int)(SampleRate * 0.08), true, false));
                continue;
            }

            bool isLong = idx + 1 < tokens.Count && tokens[idx + 1] == "ː";
            if (isLong) idx++;

            var clean = tok.Trim('ˈ', 'ː', 'ʰ');
            if (!Specs.TryGetValue(clean, out var spec))
                spec = Specs.TryGetValue(clean.Length > 0 ? clean[0].ToString() : "ə", out var fallback) ? fallback : Specs["ə"];

            double durSec = spec.Manner switch
            {
                PhoneManner.Vowel => isLong ? 0.24 : 0.145,
                PhoneManner.Stop => 0.085,
                PhoneManner.Fricative => isLong ? 0.14 : 0.105,
                PhoneManner.Nasal => isLong ? 0.13 : 0.095,
                _ => isLong ? 0.13 : 0.095
            };
            int len = Math.Max(440, (int)(SampleRate * durSec));
            plan.Add(new PlannedPhone(spec, len, false, nextStressed));
            if (spec.Manner == PhoneManner.Vowel) nextStressed = false;
        }

        if (plan.Count == 0) return Array.Empty<byte>();

        int totalSamples = plan.Sum(p => p.SampleCount);
        var rawOut = new double[totalSamples];
        var rng = new Random(17);

        // Cascade vocal-tract resonators + parallel fricative/nasal resonators
        var rF1 = new Resonator();
        var rF2 = new Resonator();
        var rF3 = new Resonator();
        var rF4 = new Resonator();
        var rNasal = new Resonator();
        var rNoise = new Resonator();

        double phase = 0.0;
        double prevPulse = 0.0;
        double curF1 = plan[0].Spec.F1;
        double curF2 = plan[0].Spec.F2;
        double curF3 = plan[0].Spec.F3;
        int globalIdx = 0;

        const double coartCoeff = 0.0042; // ~11ms smooth formant transition time constant

        for (int pIdx = 0; pIdx < plan.Count; pIdx++)
        {
            var seg = plan[pIdx];
            var spec = seg.Spec;

            if (seg.IsPause)
            {
                for (int n = 0; n < seg.SampleCount; n++)
                {
                    rawOut[globalIdx++] = rF1.Process(0, curF1, 180) * 0.05;
                }
                continue;
            }

            double decl = 1.0 - 0.16 * (globalIdx / (double)Math.Max(1, totalSamples));
            double f0Base = (seg.Stressed ? 148.0 : 124.0) * decl;

            for (int n = 0; n < seg.SampleCount; n++)
            {
                double u = n / (double)seg.SampleCount;

                // Smooth coarticulation toward segment target (and glide toward next vowel if approaching end)
                double tgtF1 = spec.F1;
                double tgtF2 = spec.F2;
                double tgtF3 = spec.F3;
                if (u > 0.72 && pIdx + 1 < plan.Count && !plan[pIdx + 1].IsPause)
                {
                    double look = (u - 0.72) / 0.28 * 0.35;
                    tgtF1 = tgtF1 * (1 - look) + plan[pIdx + 1].Spec.F1 * look;
                    tgtF2 = tgtF2 * (1 - look) + plan[pIdx + 1].Spec.F2 * look;
                    tgtF3 = tgtF3 * (1 - look) + plan[pIdx + 1].Spec.F3 * look;
                }
                curF1 += (tgtF1 - curF1) * coartCoeff;
                curF2 += (tgtF2 - curF2) * coartCoeff;
                curF3 += (tgtF3 - curF3) * coartCoeff;

                // 1. Rosenberg glottal pulse train + lip radiation derivative
                double f0 = f0Base * (1.0 + 0.008 * Math.Sin(2 * Math.PI * 5.2 * (globalIdx / (double)SampleRate)));
                phase += f0 / SampleRate;
                if (phase >= 1.0) phase -= 1.0;

                const double tp = 0.42;
                const double tn = 0.16;
                double glottalRaw = phase < tp
                    ? 0.5 * (1.0 - Math.Cos(Math.PI * phase / tp))
                    : phase < tp + tn
                        ? Math.Cos(Math.PI * (phase - tp) / (2.0 * tn))
                        : 0.0;
                double glottalRad = glottalRaw - 0.96 * prevPulse;
                prevPulse = glottalRaw;

                double breath = (rng.NextDouble() * 2.0 - 1.0);
                double voicedGain = 0.0;
                double noiseGain = 0.0;

                if (spec.Manner == PhoneManner.Stop)
                {
                    if (u < 0.55)
                    {
                        // Closure: silent for voiceless, soft low voice bar for voiced stops
                        voicedGain = spec.Voiced ? 0.20 : 0.0;
                    }
                    else if (u < 0.72)
                    {
                        // Release burst
                        double burstEnv = Math.Sin(Math.PI * (u - 0.55) / 0.17);
                        noiseGain = spec.NoiseAmp * burstEnv * 1.45;
                        voicedGain = spec.Voiced ? 0.35 : 0.05;
                    }
                    else
                    {
                        // Aspiration / voicing onset
                        double votEnv = 1.0 - (u - 0.72) / 0.28;
                        noiseGain = spec.Voiced ? spec.NoiseAmp * 0.18 * votEnv : spec.NoiseAmp * 0.62 * votEnv;
                        voicedGain = spec.Voiced ? 0.65 * (1.0 - votEnv * 0.5) : 0.08;
                    }
                }
                else if (spec.Manner == PhoneManner.Fricative)
                {
                    double env = Math.Sin(Math.PI * Math.Pow(u, 0.85));
                    noiseGain = spec.NoiseAmp * env;
                    voicedGain = spec.Voiced ? 0.48 * env : 0.0;
                }
                else
                {
                    double env = u < 0.12 ? u / 0.12 : (u > 0.88 ? (1.0 - u) / 0.12 : 1.0);
                    voicedGain = (spec.Manner == PhoneManner.Nasal ? 0.75 : 1.0) * env;
                    noiseGain = 0.03 * env; // natural breathiness
                }

                double vocalExcitation = (glottalRad * 0.95 + breath * 0.035) * voicedGain;
                double bwScale = spec.Manner == PhoneManner.Nasal ? 1.85 : 1.0;

                // Cascade vocal tract filter: F4 -> F3 -> F2 -> F1
                double tract = rF4.Process(vocalExcitation, 3550, 260);
                tract = rF3.Process(tract, curF3, 170 * bwScale);
                tract = rF2.Process(tract, curF2, 115 * bwScale);
                tract = rF1.Process(tract, curF1, 82 * bwScale);

                if (spec.Manner == PhoneManner.Nasal)
                {
                    double murmur = rNasal.Process(vocalExcitation * 0.85, 255, 65);
                    tract = tract * 0.42 + murmur * 0.75;
                }

                double fricOut = 0.0;
                if (noiseGain > 0.001 && spec.NoiseFreq > 0)
                {
                    fricOut = rNoise.Process(breath * noiseGain, spec.NoiseFreq, spec.NoiseBw);
                }

                rawOut[globalIdx++] = tract * 0.35 + fricOut * 1.15;
            }
        }

        // Peak-normalize cleanly with gentle soft limiter so all words play clearly without clipping
        double peak = 1e-6;
        for (int i = 0; i < rawOut.Length; i++)
        {
            double a = Math.Abs(rawOut[i]);
            if (a > peak) peak = a;
        }
        double norm = Math.Min(3.2, 0.84 / peak);

        var samples = new short[rawOut.Length];
        for (int i = 0; i < rawOut.Length; i++)
        {
            double v = Math.Tanh(rawOut[i] * norm);
            samples[i] = (short)(Math.Clamp(v, -0.98, 0.98) * short.MaxValue);
        }

        return BuildWavHeaderAndData(samples);
    }

    public static void PlayIpaAsync(string? ipaSequence)
    {
        if (string.IsNullOrWhiteSpace(ipaSequence)) return;
        _ = Task.Run(() =>
        {
            try
            {
                var wav = SynthesizeIpaWavBytes(ipaSequence);
                if (wav.Length == 0) return;
                lock (LockObj)
                {
                    _activePlayer?.Stop();
                    _activePlayer?.Dispose();
                    var ms = new MemoryStream(wav);
                    _activePlayer = new SoundPlayer(ms);
                    _activePlayer.Play();
                }
            }
            catch
            {
                // Silent resilience for audio device errors
            }
        });
    }

    private static List<string> TokenizeIpa(string input)
    {
        var list = new List<string>();
        foreach (var ch in input)
        {
            if (char.IsWhiteSpace(ch))
            {
                if (list.Count == 0 || list[^1] != " ") list.Add(" ");
            }
            else if (ch is '/' or '[' or ']' or '.' or ',' or '?' or '!' or '-' or 'ʰ')
            {
                continue;
            }
            else
            {
                list.Add(ch.ToString());
            }
        }
        return list;
    }

    private static byte[] BuildWavHeaderAndData(IReadOnlyList<short> samples)
    {
        int dataBytes = samples.Count * 2;
        using var ms = new MemoryStream(44 + dataBytes);
        using var bw = new BinaryWriter(ms);
        bw.Write("RIFF"u8);
        bw.Write(36 + dataBytes);
        bw.Write("WAVE"u8);
        bw.Write("fmt "u8);
        bw.Write(16);
        bw.Write((short)1);
        bw.Write((short)1);
        bw.Write(SampleRate);
        bw.Write(SampleRate * 2);
        bw.Write((short)2);
        bw.Write((short)16);
        bw.Write("data"u8);
        bw.Write(dataBytes);
        foreach (var s in samples) bw.Write(s);
        bw.Flush();
        return ms.ToArray();
    }
}
