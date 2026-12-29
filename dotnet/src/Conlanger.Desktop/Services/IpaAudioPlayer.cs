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
    public static VoiceProfileKind VoiceProfile { get; set; } = VoiceProfileKind.Neutral;
    public static double SpeechRate { get; set; } = 1.0;

    public enum VoiceProfileKind
    {
        Neutral,
        Baritone,
        Tenor,
        Alto
    }

    private enum PhoneManner
    {
        Vowel,
        Nasal,
        Approximant,
        Stop,
        Fricative,
        Affricate,
        Click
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
        bool IsTrill = false,
        bool IsImplosive = false,
        double LocusF2 = 0,
        double AntiFreq = 0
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

        // Nasals & Approximants (with spectral antiformant zeros)
        ["m"] = new(260, 1020, 2150, PhoneManner.Nasal, true, 0, 0, 0, LocusF2: 800, AntiFreq: 950),
        ["ɱ"] = new(260, 1120, 2200, PhoneManner.Nasal, true, 0, 0, 0, LocusF2: 920, AntiFreq: 1020),
        ["n"] = new(270, 1580, 2350, PhoneManner.Nasal, true, 0, 0, 0, LocusF2: 1780, AntiFreq: 1250),
        ["ɲ"] = new(270, 1980, 2600, PhoneManner.Nasal, true, 0, 0, 0, LocusF2: 2050, AntiFreq: 1450),
        ["ŋ"] = new(270, 1220, 2100, PhoneManner.Nasal, true, 0, 0, 0, LocusF2: 1350, AntiFreq: 1400),
        ["ɴ"] = new(290, 1050, 2050, PhoneManner.Nasal, true, 0, 0, 0, LocusF2: 1100, AntiFreq: 1350),
        ["l"] = new(350, 1300, 2550, PhoneManner.Approximant, true, 0, 0, 0, LocusF2: 1650),
        ["ɫ"] = new(370, 950, 2450, PhoneManner.Approximant, true, 0, 0, 0, LocusF2: 1050),
        ["ʎ"] = new(330, 1950, 2650, PhoneManner.Approximant, true, 0, 0, 0, LocusF2: 2050),
        ["r"] = new(420, 1350, 1780, PhoneManner.Approximant, true, 1400, 1000, 0.025, IsTrill: true, LocusF2: 1620),
        ["ʀ"] = new(450, 1050, 1950, PhoneManner.Approximant, true, 1150, 950, 0.045, IsTrill: true, LocusF2: 1120),
        ["ɾ"] = new(400, 1380, 1820, PhoneManner.Approximant, true, 0, 0, 0, LocusF2: 1680),
        ["ɹ"] = new(430, 1260, 1680, PhoneManner.Approximant, true, 0, 0, 0, LocusF2: 1450),
        ["ɻ"] = new(430, 1240, 1650, PhoneManner.Approximant, true, 0, 0, 0, LocusF2: 1400),
        ["w"] = new(300, 740, 2200, PhoneManner.Approximant, true, 0, 0, 0, LocusF2: 740),
        ["j"] = new(275, 2220, 2920, PhoneManner.Approximant, true, 0, 0, 0, LocusF2: 2220),

        // Stops & Implosives
        ["p"] = new(300, 850, 2100, PhoneManner.Stop, false, 850, 1050, 0.10, LocusF2: 800),
        ["b"] = new(250, 850, 2100, PhoneManner.Stop, true, 800, 950, 0.06, LocusF2: 800),
        ["ɓ"] = new(230, 840, 2050, PhoneManner.Stop, true, 700, 850, 0.04, IsImplosive: true, LocusF2: 780),
        ["t"] = new(300, 1750, 2600, PhoneManner.Stop, false, 2450, 1650, 0.12, LocusF2: 1800),
        ["ʈ"] = new(300, 1550, 2300, PhoneManner.Stop, false, 2100, 1550, 0.11, LocusF2: 1600),
        ["d"] = new(250, 1750, 2600, PhoneManner.Stop, true, 2250, 1450, 0.06, LocusF2: 1800),
        ["ɗ"] = new(230, 1750, 2550, PhoneManner.Stop, true, 1850, 1200, 0.045, IsImplosive: true, LocusF2: 1780),
        ["ɖ"] = new(250, 1550, 2300, PhoneManner.Stop, true, 1950, 1400, 0.06, LocusF2: 1600),
        ["c"] = new(290, 2050, 2800, PhoneManner.Stop, false, 2700, 1600, 0.11, LocusF2: 2050),
        ["ɟ"] = new(250, 2050, 2800, PhoneManner.Stop, true, 2500, 1450, 0.06, LocusF2: 2050),
        ["k"] = new(300, 1350, 2200, PhoneManner.Stop, false, 1550, 1250, 0.11, LocusF2: 1350),
        ["ɡ"] = new(250, 1350, 2200, PhoneManner.Stop, true, 1450, 1150, 0.06, LocusF2: 1350),
        ["g"] = new(250, 1350, 2200, PhoneManner.Stop, true, 1450, 1150, 0.06, LocusF2: 1350),
        ["ɠ"] = new(230, 1350, 2150, PhoneManner.Stop, true, 1250, 1000, 0.04, IsImplosive: true, LocusF2: 1350),
        ["q"] = new(320, 1050, 2100, PhoneManner.Stop, false, 1100, 1050, 0.10, LocusF2: 1080),
        ["ɢ"] = new(265, 1050, 2050, PhoneManner.Stop, true, 1050, 950, 0.06, LocusF2: 1080),
        ["ʔ"] = new(360, 1300, 2300, PhoneManner.Stop, false, 1050, 1000, 0.05),

        // Clicks
        ["ʘ"] = new(280, 820, 2050, PhoneManner.Click, false, 950, 750, 0.24, LocusF2: 800),
        ["ǀ"] = new(310, 1750, 2600, PhoneManner.Click, false, 3200, 1400, 0.26, LocusF2: 1750),
        ["ǃ"] = new(310, 1600, 2450, PhoneManner.Click, false, 1950, 1100, 0.28, LocusF2: 1650),
        ["ǂ"] = new(290, 2050, 2800, PhoneManner.Click, false, 2700, 1300, 0.26, LocusF2: 2050),
        ["ǁ"] = new(320, 1450, 2400, PhoneManner.Click, false, 2350, 1350, 0.25, LocusF2: 1550),

        // Affricates
        ["tʃ"] = new(330, 1950, 2800, PhoneManner.Affricate, false, 2450, 1500, 0.16, LocusF2: 1950),
        ["dʒ"] = new(280, 1950, 2800, PhoneManner.Affricate, true, 2350, 1400, 0.11, LocusF2: 1950),
        ["ts"] = new(330, 2150, 3100, PhoneManner.Affricate, false, 4000, 1950, 0.16, LocusF2: 1820),
        ["dz"] = new(280, 2150, 3100, PhoneManner.Affricate, true, 3800, 1850, 0.11, LocusF2: 1820),
        ["tɕ"] = new(320, 2100, 2950, PhoneManner.Affricate, false, 2950, 1600, 0.15, LocusF2: 2050),
        ["dʑ"] = new(280, 2100, 2950, PhoneManner.Affricate, true, 2800, 1500, 0.11, LocusF2: 2050),
        ["ʈʂ"] = new(340, 1750, 2450, PhoneManner.Affricate, false, 2100, 1400, 0.15, LocusF2: 1680),
        ["ɖʐ"] = new(290, 1750, 2450, PhoneManner.Affricate, true, 2000, 1300, 0.10, LocusF2: 1680),
        ["tɬ"] = new(330, 1600, 2550, PhoneManner.Affricate, false, 2700, 1700, 0.15, LocusF2: 1720),
        ["pf"] = new(340, 1120, 2300, PhoneManner.Affricate, false, 2850, 2400, 0.13, LocusF2: 880),

        // Fricatives
        ["ɸ"] = new(340, 1050, 2250, PhoneManner.Fricative, false, 2400, 2300, 0.13, LocusF2: 850),
        ["f"] = new(350, 1150, 2350, PhoneManner.Fricative, false, 2900, 2500, 0.13, LocusF2: 950),
        ["v"] = new(310, 1150, 2350, PhoneManner.Fricative, true, 2750, 2300, 0.09, LocusF2: 950),
        ["θ"] = new(350, 1450, 2450, PhoneManner.Fricative, false, 3150, 2500, 0.13, LocusF2: 1650),
        ["ð"] = new(310, 1450, 2450, PhoneManner.Fricative, true, 2950, 2300, 0.09, LocusF2: 1650),
        ["s"] = new(340, 2250, 3200, PhoneManner.Fricative, false, 4100, 1950, 0.17, LocusF2: 1820),
        ["z"] = new(300, 2250, 3200, PhoneManner.Fricative, true, 3900, 1850, 0.12, LocusF2: 1820),
        ["ɬ"] = new(350, 1550, 2550, PhoneManner.Fricative, false, 2750, 1750, 0.14, LocusF2: 1700),
        ["ɮ"] = new(310, 1550, 2550, PhoneManner.Fricative, true, 2600, 1650, 0.10, LocusF2: 1700),
        ["ʃ"] = new(340, 1950, 2800, PhoneManner.Fricative, false, 2450, 1500, 0.17, LocusF2: 1950),
        ["ʒ"] = new(300, 1950, 2800, PhoneManner.Fricative, true, 2350, 1400, 0.12, LocusF2: 1950),
        ["ɕ"] = new(330, 2100, 2950, PhoneManner.Fricative, false, 2950, 1600, 0.16, LocusF2: 2050),
        ["ʑ"] = new(300, 2100, 2950, PhoneManner.Fricative, true, 2800, 1500, 0.11, LocusF2: 2050),
        ["ʂ"] = new(350, 1750, 2450, PhoneManner.Fricative, false, 2100, 1400, 0.16, LocusF2: 1680),
        ["ʐ"] = new(310, 1750, 2450, PhoneManner.Approximant, true, 2000, 1250, 0.09, LocusF2: 1680),
        ["ç"] = new(320, 2050, 2950, PhoneManner.Fricative, false, 3100, 1800, 0.14, LocusF2: 2050),
        ["x"] = new(380, 1350, 2250, PhoneManner.Fricative, false, 1500, 1150, 0.15, LocusF2: 1350),
        ["ɣ"] = new(320, 1350, 2250, PhoneManner.Fricative, true, 1450, 1050, 0.10, LocusF2: 1350),
        ["χ"] = new(420, 1200, 2200, PhoneManner.Fricative, false, 1300, 1050, 0.15, LocusF2: 1150),
        ["ʁ"] = new(360, 1220, 2150, PhoneManner.Fricative, true, 1250, 1000, 0.10, LocusF2: 1150),
        ["ħ"] = new(540, 1280, 2350, PhoneManner.Fricative, false, 1500, 1300, 0.14),
        ["ʕ"] = new(560, 1300, 2350, PhoneManner.Approximant, true, 0, 0, 0),
        ["β"] = new(310, 950, 2200, PhoneManner.Approximant, true, 0, 0, 0, LocusF2: 820),
        ["h"] = new(500, 1500, 2500, PhoneManner.Fricative, false, 1450, 1550, 0.13),
    };

    private static readonly HashSet<string> MultiCharAffricates = new(StringComparer.Ordinal)
    {
        "tʃ", "dʒ", "ts", "dz", "tɕ", "dʑ", "ʈʂ", "ɖʐ", "tɬ", "pf"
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

    private sealed class NotchFilter
    {
        private double _x1, _x2;

        public double Process(double x, double freq, double bw)
        {
            double f = Math.Clamp(freq, 200.0, SampleRate * 0.42);
            double b = Math.Clamp(bw, 80.0, 2000.0);
            double r = Math.Exp(-Math.PI * b / SampleRate);
            double w = 2.0 * Math.PI * f / SampleRate;
            double cosW = Math.Cos(w);
            double dc = Math.Max(0.05, 1.0 - 2.0 * r * cosW + r * r);
            double y = (x - 2.0 * r * cosW * _x1 + r * r * _x2) / dc;
            _x2 = _x1;
            _x1 = x;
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

    private static List<PlannedPhone> BuildPlan(string ipaSequence, double speechRate)
    {
        double clampedRate = Math.Clamp(speechRate, 0.75, 1.35);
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
                    int pauseSamples = Math.Max(180, (int)(SampleRate * (0.048 / clampedRate)));
                    plan.Add(new PlannedPhone { Spec = Specs["ə"], SampleCount = pauseSamples, IsPause = true });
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
                PhoneManner.Vowel => isLong ? 0.19 : 0.115,
                PhoneManner.Affricate => (aspirated || isLong) ? 0.135 : 0.105,
                PhoneManner.Stop => aspirated ? 0.098 : (isLong ? 0.092 : 0.068),
                PhoneManner.Click => aspirated ? 0.095 : 0.072,
                PhoneManner.Fricative => isLong ? 0.115 : 0.084,
                _ => isLong ? 0.108 : 0.076
            };
            int len = Math.Max(360, (int)(SampleRate * (durSec / clampedRate)));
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

    private static (double F0Scale, double TractScale) GetVoiceProfileScaling(VoiceProfileKind profile) => profile switch
    {
        VoiceProfileKind.Baritone => (0.78, 0.90),
        VoiceProfileKind.Tenor => (1.06, 1.0),
        VoiceProfileKind.Alto => (1.48, 1.15),
        _ => (1.0, 1.0)
    };

    public static byte[] SynthesizeIpaWavBytes(
        string ipaSequence,
        IntonationContour contour = IntonationContour.Auto,
        string? contextText = null,
        bool? enableDeEsser = null,
        VoiceProfileKind? voiceProfile = null,
        double? speechRate = null)
    {
        bool useDeEsser = enableDeEsser ?? EnableDeEsser;
        var profile = voiceProfile ?? VoiceProfile;
        double rate = speechRate ?? SpeechRate;
        var (f0Scale, tractScale) = GetVoiceProfileScaling(profile);
        var resolvedContour = ResolveIntonationContour(contour, ipaSequence, contextText);
        var plan = BuildPlan(ipaSequence, rate);
        if (plan.Count == 0 || plan.All(p => p.IsPause)) return Array.Empty<byte>();

        int totalSamples = plan.Sum(p => p.SampleCount);
        var rawOut = new double[totalSamples];
        var rng = new Random(17);

        var rF1 = new Resonator();
        var rF2 = new Resonator();
        var rF3 = new Resonator();
        var rF4 = new Resonator();
        var rNasal = new Resonator();
        var rAntiNasal = new NotchFilter();
        var rNoise = new Resonator();

        double phase = 0.0;
        double prevPulse = 0.0;
        double prevBreath = 0.0;
        var firstSpeech = plan.First(p => !p.IsPause);
        double curF1 = firstSpeech.Spec.F1 * tractScale;
        double curF2 = firstSpeech.Spec.F2 * tractScale;
        double curF3 = Math.Min(SampleRate * 0.43, firstSpeech.Spec.F3 * tractScale);
        double smoothVoiced = 0.0;
        double smoothNoise = 0.0;
        double smoothF0 = 128.0 * f0Scale;
        double smoothNoiseFreq = 1600.0;
        double smoothNoiseBw = 1200.0;
        double deEssLp = 0.0;
        double deEssEnv = 0.0;
        int globalIdx = 0;
        double cycleJitter = 1.0;
        double cycleShimmer = 1.0;

        const double coartCoeff = 0.0046;
        const double envSmoothCoeff = 0.0125;
        double lpAlpha = 1.0 - Math.Exp(-2.0 * Math.PI * 3100.0 / SampleRate);
        double deEssAtt = 1.0 - Math.Exp(-1.0 / (SampleRate * 0.002));
        double deEssRel = 1.0 - Math.Exp(-1.0 / (SampleRate * 0.028));

        for (int pIdx = 0; pIdx < plan.Count; pIdx++)
        {
            var seg = plan[pIdx];
            var spec = seg.Spec;
            bool hasTone = seg.ToneContour.Count > 0;
            double baseF0 = (seg.Stressed ? 144.0 : 124.0) * f0Scale;
            var prevSeg = pIdx > 0 && !plan[pIdx - 1].IsPause ? plan[pIdx - 1] : null;
            var nextSeg = pIdx + 1 < plan.Count && !plan[pIdx + 1].IsPause ? plan[pIdx + 1] : null;

            for (int n = 0; n < seg.SampleCount; n++)
            {
                double u = n / (double)seg.SampleCount;
                double progress = globalIdx / (double)Math.Max(1, totalSamples);
                double intonationMul = SampleIntonationMultiplier(resolvedContour, progress, hasTone);
                double toneMul = hasTone ? SampleContour(seg.ToneContour, u) : 1.0;
                double implosiveDip = spec.IsImplosive && u < 0.62 ? 1.0 - 0.12 * (u / 0.62) : 1.0;
                double f0Target = baseF0 * intonationMul * toneMul * implosiveDip;

                double tgtVoiced = 0.0;
                double tgtNoise = 0.0;
                double tgtNoiseFreq = spec.NoiseFreq;
                double tgtNoiseBw = spec.NoiseBw;

                if (!seg.IsPause)
                {
                    double tgtF1 = spec.F1;
                    double tgtF2 = spec.F2;
                    double tgtF3 = spec.F3;

                    if (spec.Manner == PhoneManner.Vowel && u < 0.34 && prevSeg is not null && prevSeg.Spec.Manner != PhoneManner.Vowel)
                    {
                        double prevLocusF2 = prevSeg.Spec.LocusF2 > 0 ? prevSeg.Spec.LocusF2 : prevSeg.Spec.F2;
                        double wOn = Math.Pow(1.0 - u / 0.34, 1.35) * 0.56;
                        tgtF2 = tgtF2 * (1.0 - wOn) + prevLocusF2 * wOn;
                        tgtF1 = tgtF1 * (1.0 - wOn * 0.35) + prevSeg.Spec.F1 * (wOn * 0.35);
                    }

                    if (spec.Manner is PhoneManner.Stop or PhoneManner.Affricate or PhoneManner.Click && u >= 0.54 && nextSeg is not null)
                    {
                        double look = (u - 0.54) / 0.46 * 0.45;
                        tgtF1 = tgtF1 * (1.0 - look) + nextSeg.Spec.F1 * look;
                        tgtF2 = tgtF2 * (1.0 - look) + nextSeg.Spec.F2 * look;
                        tgtF3 = tgtF3 * (1.0 - look) + nextSeg.Spec.F3 * look;
                    }
                    else if (u > 0.72 && nextSeg is not null)
                    {
                        double nextTargetF2 = nextSeg.Spec.Manner == PhoneManner.Vowel
                            ? nextSeg.Spec.F2
                            : (nextSeg.Spec.LocusF2 > 0 ? nextSeg.Spec.LocusF2 : nextSeg.Spec.F2);
                        double look = (u - 0.72) / 0.28 * 0.38;
                        tgtF1 = tgtF1 * (1.0 - look) + nextSeg.Spec.F1 * look;
                        tgtF2 = tgtF2 * (1.0 - look) + nextTargetF2 * look;
                        tgtF3 = tgtF3 * (1.0 - look) + nextSeg.Spec.F3 * look;
                    }

                    tgtF1 *= tractScale;
                    tgtF2 *= tractScale;
                    tgtF3 = Math.Min(SampleRate * 0.43, tgtF3 * tractScale);

                    if (spec.IsTrill)
                    {
                        double trillCycle = Math.Cos(2.0 * Math.PI * 27.0 * (globalIdx / (double)SampleRate));
                        double tap = Math.Max(0.0, trillCycle);
                        tgtF1 *= 0.74 + 0.26 * tap;
                    }

                    curF1 += (tgtF1 - curF1) * coartCoeff;
                    curF2 += (tgtF2 - curF2) * coartCoeff;
                    curF3 += (tgtF3 - curF3) * coartCoeff;
                    smoothF0 += (f0Target - smoothF0) * (hasTone ? 0.012 : 0.0045);

                    if (spec.Manner == PhoneManner.Click)
                    {
                        double closureEnd = prevSeg is not null ? 0.20 : 0.08;
                        double burstEnd = prevSeg is not null ? 0.44 : 0.34;
                        if (u < closureEnd)
                        {
                            tgtVoiced = 0.0;
                            tgtNoise = 0.0;
                        }
                        else if (u < burstEnd)
                        {
                            double clickU = (u - closureEnd) / (burstEnd - closureEnd);
                            double s = Math.Sin(Math.PI * clickU);
                            tgtNoise = spec.NoiseAmp * 1.45 * Math.Pow(s, 3.0);
                            tgtNoiseFreq = spec.NoiseFreq * (1.25 - 0.35 * clickU);
                            tgtNoiseBw = spec.NoiseBw * 0.75;
                            tgtVoiced = 0.015;
                        }
                        else if (seg.Aspirated && u >= burstEnd + 0.04)
                        {
                            double aspU = (u - (burstEnd + 0.04)) / (1.0 - (burstEnd + 0.04));
                            tgtNoise = 0.095 * Math.Sin(Math.PI * (1.0 - aspU * 0.6));
                            tgtNoiseFreq = 1380.0;
                            tgtNoiseBw = 1480.0;
                            tgtVoiced = nextSeg is not null ? 0.04 + 0.18 * aspU : 0.02;
                        }
                        else
                        {
                            double decay = 1.0 - (u - burstEnd) / (1.0 - burstEnd);
                            tgtNoise = spec.NoiseAmp * 0.24 * decay * decay;
                            tgtVoiced = nextSeg is not null ? 0.05 * (1.0 - decay) : 0.0;
                        }
                    }
                    else if (spec.Manner == PhoneManner.Stop)
                    {
                        if (spec.IsImplosive)
                        {
                            double closureEnd = prevSeg is not null ? 0.40 : 0.26;
                            double burstEnd = prevSeg is not null ? 0.62 : 0.50;
                            if (u < closureEnd)
                            {
                                tgtVoiced = 0.46 * (0.68 + 0.32 * (u / closureEnd));
                            }
                            else if (u < burstEnd)
                            {
                                double s = Math.Sin(Math.PI * (u - closureEnd) / (burstEnd - closureEnd));
                                tgtNoise = spec.NoiseAmp * s * s;
                                tgtVoiced = 0.58;
                            }
                            else
                            {
                                tgtVoiced = 0.80;
                            }
                        }
                        else if (seg.Ejective)
                        {
                            double closureEnd = prevSeg is not null ? 0.28 : 0.12;
                            double burstEnd = prevSeg is not null ? 0.54 : 0.42;
                            if (u < closureEnd)
                            {
                                tgtVoiced = 0.0;
                            }
                            else if (u < burstEnd)
                            {
                                double s = Math.Sin(Math.PI * (u - closureEnd) / (burstEnd - closureEnd));
                                tgtNoise = spec.NoiseAmp * 1.25 * s * s;
                                tgtVoiced = 0.02;
                            }
                            else
                            {
                                double tailU = (u - burstEnd) / (1.0 - burstEnd);
                                tgtNoise = spec.NoiseAmp * 0.22 * (1.0 - tailU) * (1.0 - tailU);
                                tgtVoiced = nextSeg is not null ? 0.04 + 0.14 * tailU : 0.03 * (1.0 - tailU);
                            }
                        }
                        else if (seg.Aspirated)
                        {
                            double closureEnd = prevSeg is not null ? 0.28 : 0.12;
                            double burstEnd = prevSeg is not null ? 0.46 : 0.32;
                            if (u < closureEnd)
                            {
                                tgtVoiced = spec.Voiced ? 0.16 : 0.0;
                            }
                            else if (u < burstEnd)
                            {
                                double s = Math.Sin(Math.PI * (u - closureEnd) / (burstEnd - closureEnd));
                                tgtNoise = spec.NoiseAmp * 0.92 * s * s;
                                tgtVoiced = 0.03;
                            }
                            else
                            {
                                double aspU = (u - burstEnd) / (1.0 - burstEnd);
                                double votEnv = Math.Sin(Math.PI * Math.Pow(aspU, 0.72));
                                tgtNoise = 0.115 * votEnv;
                                tgtNoiseFreq = 1380.0;
                                tgtNoiseBw = 1480.0;
                                tgtVoiced = aspU > 0.65 ? 0.42 * ((aspU - 0.65) / 0.35) : 0.03;
                            }
                        }
                        else
                        {
                            double closureEnd = prevSeg is not null ? 0.34 : 0.14;
                            double burstEnd = prevSeg is not null ? 0.58 : 0.44;
                            if (u < closureEnd)
                            {
                                tgtVoiced = spec.Voiced ? 0.22 : 0.0;
                            }
                            else if (u < burstEnd)
                            {
                                double s = Math.Sin(Math.PI * (u - closureEnd) / (burstEnd - closureEnd));
                                double burstEnv = s * s;
                                tgtNoise = spec.NoiseAmp * burstEnv;
                                tgtVoiced = spec.Voiced ? 0.38 : 0.03;
                            }
                            else
                            {
                                double votEnv = 1.0 - (u - burstEnd) / (1.0 - burstEnd);
                                tgtNoise = spec.Voiced ? spec.NoiseAmp * 0.08 * votEnv : spec.NoiseAmp * 0.24 * votEnv;
                                tgtVoiced = spec.Voiced ? 0.72 * (1.0 - votEnv * 0.38) : (nextSeg is not null ? 0.18 * (1.0 - votEnv) : 0.08);
                            }
                        }
                    }
                    else if (spec.Manner == PhoneManner.Affricate)
                    {
                        double closureEnd = prevSeg is not null ? 0.24 : 0.10;
                        double burstEnd = prevSeg is not null ? 0.40 : 0.28;
                        if (seg.Ejective)
                        {
                            if (u < closureEnd)
                            {
                                tgtVoiced = 0.0;
                            }
                            else if (u < burstEnd)
                            {
                                double s = Math.Sin(Math.PI * (u - closureEnd) / (burstEnd - closureEnd));
                                tgtNoise = spec.NoiseAmp * 1.15 * s * s;
                                tgtVoiced = 0.0;
                            }
                            else
                            {
                                double fricU = (u - burstEnd) / (1.0 - burstEnd);
                                tgtNoise = spec.NoiseAmp * 1.10 * Math.Sin(Math.PI * Math.Pow(fricU, 0.75));
                                tgtVoiced = nextSeg is not null && fricU > 0.75 ? 0.12 * ((fricU - 0.75) / 0.25) : 0.0;
                            }
                        }
                        else if (u < closureEnd)
                        {
                            tgtVoiced = spec.Voiced ? 0.18 : 0.0;
                        }
                        else if (u < burstEnd)
                        {
                            double s = Math.Sin(Math.PI * (u - closureEnd) / (burstEnd - closureEnd));
                            tgtNoise = spec.NoiseAmp * 0.85 * s * s;
                            tgtVoiced = spec.Voiced ? 0.32 : 0.02;
                        }
                        else if (seg.Aspirated && u >= 0.76)
                        {
                            double aspU = (u - 0.76) / 0.24;
                            tgtNoise = 0.105 * Math.Sin(Math.PI * (1.0 - aspU * 0.5));
                            tgtNoiseFreq = 1420.0;
                            tgtNoiseBw = 1480.0;
                            tgtVoiced = aspU * 0.22;
                        }
                        else
                        {
                            double fricLen = seg.Aspirated ? 0.76 - burstEnd : 1.0 - burstEnd;
                            double fricU = Math.Min(1.0, (u - burstEnd) / fricLen);
                            double fricEnv = Math.Sin(Math.PI * Math.Pow(fricU, 0.85));
                            tgtNoise = spec.NoiseAmp * fricEnv;
                            tgtVoiced = spec.Voiced ? 0.46 * fricEnv : 0.0;
                        }
                    }
                    else if (spec.Manner == PhoneManner.Fricative)
                    {
                        if (seg.Ejective)
                        {
                            const double fricEnd = 0.86;
                            if (u < fricEnd)
                            {
                                double env = Math.Sin(Math.PI * Math.Pow(u / fricEnd, 0.85));
                                tgtNoise = spec.NoiseAmp * 1.18 * env;
                            }
                            else
                            {
                                tgtNoise = nextSeg is not null ? 0.02 : 0.0;
                            }
                            tgtVoiced = 0.0;
                        }
                        else
                        {
                            double edgeFadeIn = prevSeg is not null && prevSeg.Spec.Voiced ? 0.35 + 0.65 * Math.Min(1.0, u / 0.12) : Math.Sin(Math.PI * Math.Min(0.5, u));
                            double edgeFadeOut = nextSeg is not null && nextSeg.Spec.Voiced ? 0.35 + 0.65 * Math.Min(1.0, (1.0 - u) / 0.12) : Math.Sin(Math.PI * Math.Min(0.5, 1.0 - u));
                            double env = Math.Min(edgeFadeIn, Math.Min(edgeFadeOut, Math.Max(0.45, Math.Sin(Math.PI * Math.Pow(u, 0.85)))));
                            tgtNoise = spec.NoiseAmp * env;
                            tgtVoiced = spec.Voiced ? 0.48 * env : 0.0;
                        }
                    }
                    else
                    {
                        bool prevVoicedConnected = prevSeg is not null && prevSeg.Spec.Manner is not (PhoneManner.Stop or PhoneManner.Click) && prevSeg.Spec.Voiced;
                        bool nextVoicedConnected = nextSeg is not null && nextSeg.Spec.Manner is not (PhoneManner.Stop or PhoneManner.Click) && nextSeg.Spec.Voiced;
                        double fadeIn = prevVoicedConnected ? 1.0 : (u < 0.08 ? u / 0.08 : 1.0);
                        double fadeOut = nextVoicedConnected ? 1.0 : (u > 0.92 ? (1.0 - u) / 0.08 : 1.0);
                        double env = Math.Min(fadeIn, fadeOut);
                        double trillCycle = spec.IsTrill ? Math.Cos(2.0 * Math.PI * 27.0 * (globalIdx / (double)SampleRate)) : 1.0;
                        double trillMod = spec.IsTrill ? 0.54 + 0.46 * Math.Max(0.0, trillCycle) : 1.0;
                        tgtVoiced = (spec.Manner == PhoneManner.Nasal ? 0.78 : 1.0) * env * trillMod;
                        tgtNoise = spec.IsTrill
                            ? (spec.NoiseAmp > 0 ? spec.NoiseAmp : 0.03) * env * (0.4 + 0.6 * (1.0 - trillMod))
                            : 0.015 * env;
                    }

                    if (tgtNoiseFreq > 0)
                    {
                        smoothNoiseFreq += (tgtNoiseFreq - smoothNoiseFreq) * 0.035;
                        smoothNoiseBw += (tgtNoiseBw - smoothNoiseBw) * 0.035;
                    }
                }

                smoothVoiced += (tgtVoiced - smoothVoiced) * envSmoothCoeff;
                smoothNoise += (tgtNoise - smoothNoise) * envSmoothCoeff;

                double f0 = smoothF0 * cycleJitter * (1.0 + 0.007 * Math.Sin(2 * Math.PI * 5.0 * (globalIdx / (double)SampleRate)));
                phase += f0 / SampleRate;
                if (phase >= 1.0)
                {
                    phase -= 1.0;
                    cycleJitter = 1.0 + (rng.NextDouble() * 2.0 - 1.0) * 0.005;
                    cycleShimmer = 1.0 + (rng.NextDouble() * 2.0 - 1.0) * 0.025;
                }

                const double tp = 0.42;
                const double tn = 0.16;
                double glottalRaw = phase < tp
                    ? 0.5 * (1.0 - Math.Cos(Math.PI * phase / tp))
                    : phase < tp + tn
                        ? Math.Cos(Math.PI * (phase - tp) / (2.0 * tn))
                        : 0.0;
                double glottalRad = (glottalRaw - 0.96 * prevPulse) * cycleShimmer;
                prevPulse = glottalRaw;

                double rawRand = rng.NextDouble() * 2.0 - 1.0;
                double softNoise = 0.65 * rawRand + 0.35 * prevBreath;
                prevBreath = rawRand;

                double vocalExcitation = (glottalRad * 0.96 + softNoise * 0.024) * smoothVoiced;
                bool isPureNasal = !seg.IsPause && spec.Manner == PhoneManner.Nasal;
                bool isNasalVowel = !seg.IsPause && seg.Nasalized && spec.Manner == PhoneManner.Vowel;
                double bwScale = isPureNasal ? 1.85 : (isNasalVowel ? 1.35 : 1.0);

                double tract = rF4.Process(vocalExcitation, Math.Min(SampleRate * 0.44, 3550 * tractScale), 260);
                tract = rF3.Process(tract, curF3, 170 * bwScale);
                tract = rF2.Process(tract, curF2, 115 * bwScale);
                tract = rF1.Process(tract, curF1, 82 * bwScale);

                if (isPureNasal)
                {
                    double notched = rAntiNasal.Process(tract, spec.AntiFreq > 0 ? spec.AntiFreq : 1150, 290);
                    double murmur = rNasal.Process(vocalExcitation * 0.88, 255 * Math.Min(1.12, tractScale), 65);
                    tract = notched * 0.42 + murmur * 0.78;
                }
                else if (isNasalVowel)
                {
                    double notched = rAntiNasal.Process(tract, 1400, 320);
                    double murmur = rNasal.Process(vocalExcitation * 0.72, 260 * Math.Min(1.12, tractScale), 72);
                    tract = notched * 0.72 + murmur * 0.42;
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
        bool? enableDeEsser = null,
        VoiceProfileKind? voiceProfile = null,
        double? speechRate = null)
    {
        if (string.IsNullOrWhiteSpace(ipaSequence)) return;
        _ = Task.Run(() =>
        {
            try
            {
                var wav = SynthesizeIpaWavBytes(ipaSequence, contour, contextText, enableDeEsser, voiceProfile, speechRate);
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
