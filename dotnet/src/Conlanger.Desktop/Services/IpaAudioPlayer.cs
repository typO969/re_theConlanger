using System.IO;
using System.Media;
using System.Text;

namespace Conlanger.Desktop.Services;

public static class IpaAudioPlayer
{
    private const int SampleRate = 22050;
    private static readonly object LockObj = new();
    private static SoundPlayer? _activePlayer;

    public static bool EnableDeEsser { get; set; } = true;

    private enum PhoneManner
    {
        Vowel,
        Nasal,
        Approximant,
        Stop,
        Fricative,
        Affricate
    }

    private sealed record FormantSpec(
        double F1,
        double F2,
        double F3,
        PhoneManner Manner,
        bool Voiced,
        double NoiseFreq,
        double NoiseBw,
        double NoiseAmp,
        bool IsTrill = false
    );

    private static readonly Dictionary<string, FormantSpec> Specs = new(StringComparer.Ordinal)
    {
        // Vowels
        ["a"] = new(760, 1280, 2500, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɑ"] = new(730, 1090, 2440, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɒ"] = new(700, 1000, 2400, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɐ"] = new(650, 1320, 2460, PhoneManner.Vowel, true, 0, 0, 0),
        ["æ"] = new(660, 1720, 2410, PhoneManner.Vowel, true, 0, 0, 0),
        ["e"] = new(440, 2020, 2650, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɛ"] = new(560, 1820, 2500, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɜ"] = new(560, 1450, 2450, PhoneManner.Vowel, true, 0, 0, 0),
        ["ə"] = new(500, 1480, 2480, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɚ"] = new(490, 1350, 1690, PhoneManner.Vowel, true, 0, 0, 0),
        ["i"] = new(280, 2290, 3010, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɪ"] = new(390, 1990, 2550, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɨ"] = new(320, 1650, 2450, PhoneManner.Vowel, true, 0, 0, 0),
        ["o"] = new(450, 880, 2400, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɔ"] = new(570, 840, 2410, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɵ"] = new(440, 1320, 2380, PhoneManner.Vowel, true, 0, 0, 0),
        ["u"] = new(300, 860, 2240, PhoneManner.Vowel, true, 0, 0, 0),
        ["ʊ"] = new(440, 1020, 2240, PhoneManner.Vowel, true, 0, 0, 0),
        ["y"] = new(290, 1850, 2200, PhoneManner.Vowel, true, 0, 0, 0),
        ["ø"] = new(420, 1650, 2250, PhoneManner.Vowel, true, 0, 0, 0),
        ["œ"] = new(540, 1580, 2320, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɯ"] = new(320, 1150, 2300, PhoneManner.Vowel, true, 0, 0, 0),
        ["ɤ"] = new(430, 1120, 2350, PhoneManner.Vowel, true, 0, 0, 0),
        ["ʌ"] = new(640, 1190, 2390, PhoneManner.Vowel, true, 0, 0, 0),

        // Nasals & Approximants
        ["m"] = new(260, 1050, 2150, PhoneManner.Nasal, true, 0, 0, 0),
        ["ɱ"] = new(260, 1150, 2200, PhoneManner.Nasal, true, 0, 0, 0),
        ["n"] = new(270, 1550, 2350, PhoneManner.Nasal, true, 0, 0, 0),
        ["ɲ"] = new(270, 1950, 2600, PhoneManner.Nasal, true, 0, 0, 0),
        ["ŋ"] = new(270, 1200, 2100, PhoneManner.Nasal, true, 0, 0, 0),
        ["ɴ"] = new(290, 1050, 2050, PhoneManner.Nasal, true, 0, 0, 0),
        ["l"] = new(350, 1300, 2550, PhoneManner.Approximant, true, 0, 0, 0),
        ["ɫ"] = new(370, 950, 2450, PhoneManner.Approximant, true, 0, 0, 0),
        ["ʎ"] = new(330, 1950, 2650, PhoneManner.Approximant, true, 0, 0, 0),
        ["r"] = new(420, 1280, 1720, PhoneManner.Approximant, true, 0, 0, 0, IsTrill: true),
        ["ɾ"] = new(400, 1380, 1820, PhoneManner.Approximant, true, 0, 0, 0),
        ["ɹ"] = new(430, 1260, 1680, PhoneManner.Approximant, true, 0, 0, 0),
        ["ɻ"] = new(430, 1240, 1650, PhoneManner.Approximant, true, 0, 0, 0),
        ["w"] = new(300, 740, 2200, PhoneManner.Approximant, true, 0, 0, 0),
        ["j"] = new(275, 2220, 2920, PhoneManner.Approximant, true, 0, 0, 0),

        // Stops
        ["p"] = new(300, 850, 2100, PhoneManner.Stop, false, 850, 1050, 0.10),
        ["b"] = new(250, 850, 2100, PhoneManner.Stop, true, 800, 950, 0.06),
        ["t"] = new(300, 1750, 2600, PhoneManner.Stop, false, 2450, 1650, 0.12),
        ["ʈ"] = new(300, 1550, 2300, PhoneManner.Stop, false, 2100, 1550, 0.11),
        ["d"] = new(250, 1750, 2600, PhoneManner.Stop, true, 2250, 1450, 0.06),
        ["ɖ"] = new(250, 1550, 2300, PhoneManner.Stop, true, 1950, 1400, 0.06),
        ["c"] = new(290, 2050, 2800, PhoneManner.Stop, false, 2700, 1600, 0.11),
        ["ɟ"] = new(250, 2050, 2800, PhoneManner.Stop, true, 2500, 1450, 0.06),
        ["k"] = new(300, 1350, 2200, PhoneManner.Stop, false, 1550, 1250, 0.11),
        ["ɡ"] = new(250, 1350, 2200, PhoneManner.Stop, true, 1450, 1150, 0.06),
        ["g"] = new(250, 1350, 2200, PhoneManner.Stop, true, 1450, 1150, 0.06),
        ["q"] = new(320, 1050, 2100, PhoneManner.Stop, false, 1100, 1050, 0.10),
        ["ʔ"] = new(360, 1300, 2300, PhoneManner.Stop, false, 1050, 1000, 0.05),

        // Affricates
        ["tʃ"] = new(330, 1950, 2800, PhoneManner.Affricate, false, 2450, 1500, 0.16),
        ["dʒ"] = new(280, 1950, 2800, PhoneManner.Affricate, true, 2350, 1400, 0.11),
        ["ts"] = new(330, 2150, 3100, PhoneManner.Affricate, false, 4000, 1950, 0.16),
        ["dz"] = new(280, 2150, 3100, PhoneManner.Affricate, true, 3800, 1850, 0.11),
        ["tɕ"] = new(320, 2100, 2950, PhoneManner.Affricate, false, 2950, 1600, 0.15),
        ["dʑ"] = new(280, 2100, 2950, PhoneManner.Affricate, true, 2800, 1500, 0.11),
        ["ʈʂ"] = new(340, 1750, 2450, PhoneManner.Affricate, false, 2100, 1400, 0.15),
        ["ɖʐ"] = new(290, 1750, 2450, PhoneManner.Affricate, true, 2000, 1300, 0.10),
        ["pf"] = new(340, 1120, 2300, PhoneManner.Affricate, false, 2850, 2400, 0.13),

        // Fricatives
        ["ɸ"] = new(340, 1050, 2250, PhoneManner.Fricative, false, 2400, 2300, 0.13),
        ["f"] = new(350, 1150, 2350, PhoneManner.Fricative, false, 2900, 2500, 0.13),
        ["v"] = new(310, 1150, 2350, PhoneManner.Fricative, true, 2750, 2300, 0.09),
        ["θ"] = new(350, 1450, 2450, PhoneManner.Fricative, false, 3150, 2500, 0.13),
        ["ð"] = new(310, 1450, 2450, PhoneManner.Fricative, true, 2950, 2300, 0.09),
        ["s"] = new(340, 2250, 3200, PhoneManner.Fricative, false, 4100, 1950, 0.17),
        ["z"] = new(300, 2250, 3200, PhoneManner.Fricative, true, 3900, 1850, 0.12),
        ["ʃ"] = new(340, 1950, 2800, PhoneManner.Fricative, false, 2450, 1500, 0.17),
        ["ʒ"] = new(300, 1950, 2800, PhoneManner.Fricative, true, 2350, 1400, 0.12),
        ["ɕ"] = new(330, 2100, 2950, PhoneManner.Fricative, false, 2950, 1600, 0.16),
        ["ʑ"] = new(300, 2100, 2950, PhoneManner.Fricative, true, 2800, 1500, 0.11),
        ["ʂ"] = new(350, 1750, 2450, PhoneManner.Fricative, false, 2100, 1400, 0.16),
        ["ʐ"] = new(310, 1750, 2450, PhoneManner.Approximant, true, 2000, 1250, 0.09),
        ["ç"] = new(320, 2050, 2950, PhoneManner.Fricative, false, 3100, 1800, 0.14),
        ["x"] = new(380, 1350, 2250, PhoneManner.Fricative, false, 1500, 1150, 0.15),
        ["ɣ"] = new(320, 1350, 2250, PhoneManner.Fricative, true, 1450, 1050, 0.10),
        ["χ"] = new(420, 1200, 2200, PhoneManner.Fricative, false, 1300, 1050, 0.15),
        ["ʁ"] = new(360, 1220, 2150, PhoneManner.Fricative, true, 1250, 1000, 0.10),
        ["ħ"] = new(540, 1280, 2350, PhoneManner.Fricative, false, 1500, 1300, 0.14),
        ["ʕ"] = new(560, 1300, 2350, PhoneManner.Approximant, true, 0, 0, 0),
        ["β"] = new(310, 950, 2200, PhoneManner.Approximant, true, 0, 0, 0),
        ["h"] = new(500, 1500, 2500, PhoneManner.Fricative, false, 1450, 1550, 0.13),
    };

    private static readonly HashSet<string> MultiCharAffricates = new(StringComparer.Ordinal)
    {
        "tʃ", "dʒ", "ts", "dz", "tɕ", "dʑ", "ʈʂ", "ɖʐ", "pf"
    };

    private sealed class Resonator
    {
        private double _y1, _y2;

        public double Process(double x, double freq, double bw)
        {
            double f = Math.Clamp(freq, 80.0, SampleRate * 0.45);
            double b = Math.Clamp(bw, 40.0, 3500.0);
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

    private sealed class PlannedPhone
    {
        public required FormantSpec Spec { get; init; }
        public required int SampleCount { get; init; }
        public bool IsPause { get; init; }
        public bool Stressed { get; init; }
        public bool Aspirated { get; init; }
        public bool Ejective { get; init; }
        public bool Nasalized { get; init; }
        public List<double> ToneContour { get; } = new();
    }

    public enum IntonationContour
    {
        Auto,
        Declarative,
        QuestionRise,
        Imperative,
        ListContinuation,
        Flat
    }

    public static IntonationContour ResolveIntonationContour(IntonationContour contour, string? ipaSequence, string? contextText = null)
    {
        if (contour != IntonationContour.Auto) return contour;
        var probe = $"{contextText} {ipaSequence}";
        if (probe.Contains('?')) return IntonationContour.QuestionRise;
        if (probe.Contains('!')) return IntonationContour.Imperative;
        return IntonationContour.Declarative;
    }

    public static double SampleIntonationMultiplier(IntonationContour resolvedContour, double progress, bool hasLexicalTone)
    {
        double t = Math.Clamp(progress, 0.0, 1.0);
        double raw = resolvedContour switch
        {
            IntonationContour.Flat => 1.0,
            IntonationContour.QuestionRise => t < 0.62
                ? 1.02 - 0.08 * (t / 0.62)
                : 0.94 + 0.44 * SmoothStep((t - 0.62) / 0.38),
            IntonationContour.Imperative => t < 0.18
                ? 1.12 + 0.06 * Math.Sin(Math.PI * t / 0.18)
                : 1.12 - 0.32 * Math.Pow((t - 0.18) / 0.82, 0.85),
            IntonationContour.ListContinuation => t < 0.72
                ? 1.02 - 0.05 * (t / 0.72)
                : 0.97 + 0.17 * SmoothStep((t - 0.72) / 0.28),
            _ => 1.04 - 0.20 * t,
        };
        return hasLexicalTone ? 1.0 + (raw - 1.0) * 0.5 : raw;
    }

    private static double SmoothStep(double u)
    {
        double c = Math.Clamp(u, 0.0, 1.0);
        return c * c * (3.0 - 2.0 * c);
    }

    private static double ChaoLevelToMultiplier(double level)
    {
        double clamped = Math.Clamp(level, 1.0, 5.0);
        return 0.78 + ((clamped - 1.0) / 4.0) * 0.60;
    }

    private static double SampleContour(IReadOnlyList<double> contour, double u)
    {
        if (contour.Count == 0) return 1.0;
        if (contour.Count == 1) return ChaoLevelToMultiplier(contour[0]);
        double pos = Math.Clamp(u, 0.0, 1.0) * (contour.Count - 1);
        int idx = (int)Math.Floor(pos);
        int next = Math.Min(contour.Count - 1, idx + 1);
        double frac = pos - idx;
        return ChaoLevelToMultiplier(contour[idx] * (1.0 - frac) + contour[next] * frac);
    }

    private static int TryChaoLevel(char ch) => ch switch
    {
        '˩' => 1,
        '˨' => 2,
        '˧' => 3,
        '˦' => 4,
        '˥' => 5,
        _ => 0
    };

    private static List<PlannedPhone> BuildPlan(string ipaSequence)
    {
        var prepared = (ipaSequence ?? "")
            .Trim()
            .Replace("ç", "\uE001", StringComparison.Ordinal)
            .Normalize(NormalizationForm.FormD)
            .Replace("\uE001", "ç", StringComparison.Ordinal)
            .Replace("͡", "", StringComparison.Ordinal)
            .Replace("͜", "", StringComparison.Ordinal);

        var plan = new List<PlannedPhone>();
        bool nextStressed = false;

        for (int i = 0; i < prepared.Length; i++)
        {
            char ch = prepared[i];
            if (char.IsWhiteSpace(ch))
            {
                if (plan.Count > 0 && !plan[^1].IsPause)
                {
                    plan.Add(new PlannedPhone { Spec = Specs["ə"], SampleCount = (int)(SampleRate * 0.085), IsPause = true });
                }
                continue;
            }

            if (ch is '/' or '[' or ']' or '.' or ',' or '?' or '!' or '-' or 'ˤ')
                continue;

            if (ch is 'ˈ' or 'ˌ')
            {
                nextStressed = true;
                continue;
            }

            int orphanTone = TryChaoLevel(ch);
            if (orphanTone > 0)
            {
                for (int k = plan.Count - 1; k >= 0 && !plan[k].IsPause; k--)
                {
                    if (plan[k].Spec.Manner == PhoneManner.Vowel || k == plan.Count - 1)
                    {
                        plan[k].ToneContour.Add(orphanTone);
                        if (plan[k].Spec.Manner == PhoneManner.Vowel) break;
                    }
                }
                continue;
            }

            if (ch is 'ː' or 'ʰ' or 'ʼ' or 'ʲ' or 'ʷ' || (ch >= '\u0300' && ch <= '\u036F'))
                continue;

            string baseSym = ch.ToString();
            if (i + 1 < prepared.Length && MultiCharAffricates.Contains(baseSym + prepared[i + 1]))
            {
                baseSym += prepared[++i];
            }

            if (!Specs.TryGetValue(baseSym, out var baseSpec) && !Specs.TryGetValue(baseSym.ToLowerInvariant(), out baseSpec))
                continue;

            bool isLong = false;
            bool aspirated = false;
            bool ejective = false;
            bool nasalized = false;
            bool palatalized = false;
            bool labialized = false;
            var tones = new List<double>();

            while (i + 1 < prepared.Length)
            {
                char m = prepared[i + 1];
                int lvl = TryChaoLevel(m);
                if (m == 'ː') isLong = true;
                else if (m == 'ʰ') aspirated = true;
                else if (m == 'ʼ') ejective = true;
                else if (m == 'ʲ') palatalized = true;
                else if (m == 'ʷ') labialized = true;
                else if (m == '\u0303') nasalized = true;
                else if (lvl > 0) tones.Add(lvl);
                else if (m is '\u0301' or '\u030B') { tones.Add(4.8); tones.Add(5.0); }
                else if (m is '\u0300' or '\u030F') { tones.Add(1.4); tones.Add(1.0); }
                else if (m == '\u0304') { tones.Add(3.0); tones.Add(3.0); }
                else if (m == '\u030C') { tones.Add(2.1); tones.Add(1.4); tones.Add(4.4); }
                else if (m == '\u0302') { tones.Add(4.8); tones.Add(1.4); }
                else if (m is >= '\u0300' and <= '\u036F') { }
                else break;
                i++;
            }

            var spec = (palatalized || labialized)
                ? baseSpec with
                {
                    F2 = palatalized ? Math.Max(baseSpec.F2, 2050) : Math.Min(baseSpec.F2, 820),
                    F3 = labialized ? Math.Min(baseSpec.F3, 2150) : baseSpec.F3
                }
                : baseSpec;

            double durSec = spec.Manner switch
            {
                PhoneManner.Vowel => isLong ? 0.24 : 0.145,
                PhoneManner.Affricate => (aspirated || isLong) ? 0.165 : 0.13,
                PhoneManner.Stop => aspirated ? 0.125 : (isLong ? 0.115 : 0.085),
                PhoneManner.Fricative => isLong ? 0.135 : 0.10,
                _ => isLong ? 0.13 : 0.095
            };
            int len = Math.Max(440, (int)(SampleRate * durSec));
            var entry = new PlannedPhone
            {
                Spec = spec,
                SampleCount = len,
                IsPause = false,
                Stressed = nextStressed,
                Aspirated = aspirated,
                Ejective = ejective,
                Nasalized = nasalized
            };
            entry.ToneContour.AddRange(tones);
            plan.Add(entry);
            if (spec.Manner == PhoneManner.Vowel) nextStressed = false;
        }

        return plan;
    }

    public static byte[] SynthesizeIpaWavBytes(
        string ipaSequence,
        IntonationContour contour = IntonationContour.Auto,
        string? contextText = null,
        bool? enableDeEsser = null)
    {
        bool useDeEsser = enableDeEsser ?? EnableDeEsser;
        var resolvedContour = ResolveIntonationContour(contour, ipaSequence, contextText);
        var plan = BuildPlan(ipaSequence);
        if (plan.Count == 0 || plan.All(p => p.IsPause)) return Array.Empty<byte>();

        int totalSamples = plan.Sum(p => p.SampleCount);
        var rawOut = new double[totalSamples];
        var rng = new Random(17);

        var rF1 = new Resonator();
        var rF2 = new Resonator();
        var rF3 = new Resonator();
        var rF4 = new Resonator();
        var rNasal = new Resonator();
        var rNoise = new Resonator();

        double phase = 0.0;
        double prevPulse = 0.0;
        double prevBreath = 0.0;
        var firstSpeech = plan.First(p => !p.IsPause);
        double curF1 = firstSpeech.Spec.F1;
        double curF2 = firstSpeech.Spec.F2;
        double curF3 = firstSpeech.Spec.F3;
        double smoothVoiced = 0.0;
        double smoothNoise = 0.0;
        double smoothF0 = 128.0;
        double smoothNoiseFreq = 1600.0;
        double smoothNoiseBw = 1200.0;
        double deEssLp = 0.0;
        double deEssEnv = 0.0;
        int globalIdx = 0;

        const double coartCoeff = 0.0042;
        const double envSmoothCoeff = 0.012;
        double lpAlpha = 1.0 - Math.Exp(-2.0 * Math.PI * 3100.0 / SampleRate);
        double deEssAtt = 1.0 - Math.Exp(-1.0 / (SampleRate * 0.002));
        double deEssRel = 1.0 - Math.Exp(-1.0 / (SampleRate * 0.028));

        for (int pIdx = 0; pIdx < plan.Count; pIdx++)
        {
            var seg = plan[pIdx];
            var spec = seg.Spec;
            bool hasTone = seg.ToneContour.Count > 0;
            double baseF0 = seg.Stressed ? 144.0 : 124.0;

            for (int n = 0; n < seg.SampleCount; n++)
            {
                double u = n / (double)seg.SampleCount;
                double progress = globalIdx / (double)Math.Max(1, totalSamples);
                double intonationMul = SampleIntonationMultiplier(resolvedContour, progress, hasTone);
                double toneMul = hasTone ? SampleContour(seg.ToneContour, u) : 1.0;
                double f0Target = baseF0 * intonationMul * toneMul;

                double tgtVoiced = 0.0;
                double tgtNoise = 0.0;
                double tgtNoiseFreq = spec.NoiseFreq;
                double tgtNoiseBw = spec.NoiseBw;

                if (!seg.IsPause)
                {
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
                    smoothF0 += (f0Target - smoothF0) * (hasTone ? 0.012 : 0.004);

                    if (spec.Manner == PhoneManner.Stop)
                    {
                        if (seg.Ejective)
                        {
                            if (u < 0.50)
                            {
                                tgtVoiced = 0.0;
                            }
                            else if (u < 0.68)
                            {
                                double s = Math.Sin(Math.PI * (u - 0.50) / 0.18);
                                tgtNoise = spec.NoiseAmp * 1.15 * s * s;
                                tgtVoiced = 0.02;
                            }
                            else
                            {
                                tgtNoise = 0.0;
                                tgtVoiced = u > 0.86 ? 0.12 : 0.0;
                            }
                        }
                        else if (seg.Aspirated)
                        {
                            if (u < 0.38)
                            {
                                tgtVoiced = spec.Voiced ? 0.14 : 0.0;
                            }
                            else if (u < 0.54)
                            {
                                double s = Math.Sin(Math.PI * (u - 0.38) / 0.16);
                                tgtNoise = spec.NoiseAmp * 0.92 * s * s;
                                tgtVoiced = 0.02;
                            }
                            else
                            {
                                double aspU = (u - 0.54) / 0.46;
                                double votEnv = Math.Sin(Math.PI * Math.Pow(aspU, 0.75));
                                tgtNoise = 0.115 * votEnv;
                                tgtNoiseFreq = 1380.0;
                                tgtNoiseBw = 1480.0;
                                tgtVoiced = aspU > 0.72 ? 0.35 * ((aspU - 0.72) / 0.28) : 0.02;
                            }
                        }
                        else
                        {
                            if (u < 0.56)
                            {
                                tgtVoiced = spec.Voiced ? 0.18 : 0.0;
                            }
                            else if (u < 0.76)
                            {
                                double s = Math.Sin(Math.PI * (u - 0.56) / 0.20);
                                double burstEnv = s * s;
                                tgtNoise = spec.NoiseAmp * burstEnv;
                                tgtVoiced = spec.Voiced ? 0.34 : 0.02;
                            }
                            else
                            {
                                double votEnv = 1.0 - (u - 0.76) / 0.24;
                                tgtNoise = spec.Voiced ? spec.NoiseAmp * 0.08 * votEnv : spec.NoiseAmp * 0.22 * votEnv;
                                tgtVoiced = spec.Voiced ? 0.68 * (1.0 - votEnv * 0.42) : 0.08;
                            }
                        }
                    }
                    else if (spec.Manner == PhoneManner.Affricate)
                    {
                        if (u < 0.32)
                        {
                            tgtVoiced = spec.Voiced ? 0.16 : 0.0;
                        }
                        else if (u < 0.46)
                        {
                            double s = Math.Sin(Math.PI * (u - 0.32) / 0.14);
                            tgtNoise = spec.NoiseAmp * 0.85 * s * s;
                            tgtVoiced = spec.Voiced ? 0.30 : 0.02;
                        }
                        else if (seg.Aspirated && u >= 0.78)
                        {
                            double aspU = (u - 0.78) / 0.22;
                            tgtNoise = 0.105 * Math.Sin(Math.PI * (1.0 - aspU * 0.5));
                            tgtNoiseFreq = 1420.0;
                            tgtNoiseBw = 1480.0;
                            tgtVoiced = aspU * 0.18;
                        }
                        else
                        {
                            double fricLen = seg.Aspirated ? 0.32 : 0.54;
                            double fricU = Math.Min(1.0, (u - 0.46) / fricLen);
                            double fricEnv = Math.Sin(Math.PI * Math.Pow(fricU, 0.85));
                            tgtNoise = spec.NoiseAmp * fricEnv;
                            tgtVoiced = spec.Voiced ? 0.44 * fricEnv : 0.0;
                        }
                    }
                    else if (spec.Manner == PhoneManner.Fricative)
                    {
                        double env = Math.Sin(Math.PI * Math.Pow(u, 0.85));
                        tgtNoise = spec.NoiseAmp * env;
                        tgtVoiced = spec.Voiced ? 0.48 * env : 0.0;
                    }
                    else
                    {
                        double env = u < 0.10 ? u / 0.10 : (u > 0.90 ? (1.0 - u) / 0.10 : 1.0);
                        double trillMod = spec.IsTrill ? 0.68 + 0.32 * Math.Cos(2.0 * Math.PI * 26.0 * (globalIdx / (double)SampleRate)) : 1.0;
                        tgtVoiced = (spec.Manner == PhoneManner.Nasal ? 0.78 : 1.0) * env * trillMod;
                        tgtNoise = 0.015 * env;
                    }

                    if (tgtNoiseFreq > 0)
                    {
                        smoothNoiseFreq += (tgtNoiseFreq - smoothNoiseFreq) * 0.03;
                        smoothNoiseBw += (tgtNoiseBw - smoothNoiseBw) * 0.03;
                    }
                }

                smoothVoiced += (tgtVoiced - smoothVoiced) * envSmoothCoeff;
                smoothNoise += (tgtNoise - smoothNoise) * envSmoothCoeff;

                double f0 = smoothF0 * (1.0 + 0.007 * Math.Sin(2 * Math.PI * 5.0 * (globalIdx / (double)SampleRate)));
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

                double rawRand = rng.NextDouble() * 2.0 - 1.0;
                double softNoise = 0.65 * rawRand + 0.35 * prevBreath;
                prevBreath = rawRand;

                double vocalExcitation = (glottalRad * 0.96 + softNoise * 0.022) * smoothVoiced;
                bool isPureNasal = !seg.IsPause && spec.Manner == PhoneManner.Nasal;
                bool isNasalVowel = !seg.IsPause && seg.Nasalized && spec.Manner == PhoneManner.Vowel;
                double bwScale = isPureNasal ? 1.85 : (isNasalVowel ? 1.35 : 1.0);

                double tract = rF4.Process(vocalExcitation, 3550, 260);
                tract = rF3.Process(tract, curF3, 170 * bwScale);
                tract = rF2.Process(tract, curF2, 115 * bwScale);
                tract = rF1.Process(tract, curF1, 82 * bwScale);

                if (isPureNasal)
                {
                    double murmur = rNasal.Process(vocalExcitation * 0.85, 255, 65);
                    tract = tract * 0.42 + murmur * 0.75;
                }
                else if (isNasalVowel)
                {
                    double murmur = rNasal.Process(vocalExcitation * 0.72, 260, 72);
                    tract = tract * 0.70 + murmur * 0.42;
                }

                double fricOut = rNoise.Process(softNoise * smoothNoise, smoothNoiseFreq, smoothNoiseBw);

                double mixed = tract * 0.68 + fricOut * 0.32;
                double deEssed = mixed;
                if (useDeEsser)
                {
                    deEssLp += (mixed - deEssLp) * lpAlpha;
                    double hp = mixed - deEssLp;
                    double hpAbs = Math.Abs(hp);
                    deEssEnv += (hpAbs - deEssEnv) * (hpAbs > deEssEnv ? deEssAtt : deEssRel);
                    double excess = Math.Max(0.0, deEssEnv - 0.028);
                    double deEssGain = Math.Min(0.72, excess * 5.2);
                    deEssed = mixed - hp * deEssGain;
                }

                double edgeEnv = 1.0;
                if (globalIdx < 180) edgeEnv = globalIdx / 180.0;
                else if (globalIdx > totalSamples - 360) edgeEnv = (totalSamples - globalIdx) / 360.0;

                rawOut[globalIdx++] = deEssed * Math.Clamp(edgeEnv, 0.0, 1.0);
            }
        }

        double peak = 1e-6;
        for (int i = 0; i < rawOut.Length; i++)
        {
            double a = Math.Abs(rawOut[i]);
            if (a > peak) peak = a;
        }
        double norm = Math.Min(3.0, 0.82 / peak);

        var samples = new short[rawOut.Length];
        for (int i = 0; i < rawOut.Length; i++)
        {
            double v = Math.Tanh(rawOut[i] * norm);
            samples[i] = (short)(Math.Clamp(v, -0.96, 0.96) * short.MaxValue);
        }

        return BuildWavHeaderAndData(samples);
    }

    public static void PlayIpaAsync(
        string? ipaSequence,
        IntonationContour contour = IntonationContour.Auto,
        string? contextText = null,
        bool? enableDeEsser = null)
    {
        if (string.IsNullOrWhiteSpace(ipaSequence)) return;
        _ = Task.Run(() =>
        {
            try
            {
                var wav = SynthesizeIpaWavBytes(ipaSequence, contour, contextText, enableDeEsser);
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
