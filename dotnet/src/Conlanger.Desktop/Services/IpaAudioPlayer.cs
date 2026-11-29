using System.IO;
using System.Media;

namespace Conlanger.Desktop.Services;

public static class IpaAudioPlayer
{
    private const int SampleRate = 22050;
    private static readonly object LockObj = new();
    private static SoundPlayer? _activePlayer;

    private sealed record FormantSpec(double F1, double F2, double F3, bool IsVowel, bool Voiced, bool IsFricative, bool IsNasal, bool IsStop, double NoiseAmp);

    private static readonly Dictionary<string, FormantSpec> Specs = new(StringComparer.Ordinal)
    {
        ["a"] = new(780, 1300, 2550, true, true, false, false, false, 0),
        ["ɑ"] = new(730, 1090, 2440, true, true, false, false, false, 0),
        ["æ"] = new(660, 1720, 2410, true, true, false, false, false, 0),
        ["e"] = new(450, 2000, 2650, true, true, false, false, false, 0),
        ["ɛ"] = new(560, 1820, 2500, true, true, false, false, false, 0),
        ["ə"] = new(500, 1500, 2500, true, true, false, false, false, 0),
        ["i"] = new(280, 2290, 3010, true, true, false, false, false, 0),
        ["ɪ"] = new(390, 1990, 2550, true, true, false, false, false, 0),
        ["o"] = new(450, 900, 2400, true, true, false, false, false, 0),
        ["ɔ"] = new(570, 840, 2410, true, true, false, false, false, 0),
        ["u"] = new(300, 870, 2240, true, true, false, false, false, 0),
        ["ʊ"] = new(440, 1020, 2240, true, true, false, false, false, 0),
        ["y"] = new(290, 1850, 2200, true, true, false, false, false, 0),
        ["ʌ"] = new(640, 1190, 2390, true, true, false, false, false, 0),

        ["m"] = new(260, 1100, 2150, false, true, false, true, false, 0),
        ["n"] = new(270, 1550, 2350, false, true, false, true, false, 0),
        ["ŋ"] = new(270, 1200, 2100, false, true, false, true, false, 0),
        ["l"] = new(360, 1350, 2500, false, true, false, false, false, 0),
        ["r"] = new(420, 1300, 1750, false, true, false, false, false, 0),
        ["ɾ"] = new(420, 1350, 1800, false, true, false, false, false, 0),
        ["w"] = new(310, 760, 2200, false, true, false, false, false, 0),
        ["j"] = new(280, 2200, 2900, false, true, false, false, false, 0),

        ["p"] = new(300, 900, 2100, false, false, false, false, true, 0.35),
        ["b"] = new(250, 900, 2100, false, true, false, false, true, 0.25),
        ["t"] = new(300, 1700, 2600, false, false, false, false, true, 0.40),
        ["d"] = new(250, 1700, 2600, false, true, false, false, true, 0.28),
        ["k"] = new(300, 1300, 2200, false, false, false, false, true, 0.42),
        ["ɡ"] = new(250, 1300, 2200, false, true, false, false, true, 0.28),
        ["g"] = new(250, 1300, 2200, false, true, false, false, true, 0.28),
        ["ʔ"] = new(320, 1200, 2300, false, false, false, false, true, 0.20),

        ["f"] = new(350, 1300, 2400, false, false, true, false, false, 0.38),
        ["v"] = new(320, 1300, 2400, false, true, true, false, false, 0.24),
        ["θ"] = new(350, 1500, 2500, false, false, true, false, false, 0.36),
        ["ð"] = new(320, 1500, 2500, false, true, true, false, false, 0.22),
        ["s"] = new(350, 2400, 3600, false, false, true, false, false, 0.48),
        ["z"] = new(320, 2400, 3600, false, true, true, false, false, 0.30),
        ["ʃ"] = new(350, 2000, 2900, false, false, true, false, false, 0.45),
        ["ʒ"] = new(320, 2000, 2900, false, true, true, false, false, 0.28),
        ["x"] = new(350, 1400, 2300, false, false, true, false, false, 0.40),
        ["h"] = new(450, 1500, 2500, false, false, true, false, false, 0.30),
    };

    public static byte[] SynthesizeIpaWavBytes(string ipaSequence)
    {
        var tokens = TokenizeIpa(ipaSequence);
        if (tokens.Count == 0) return Array.Empty<byte>();

        var samples = new List<short>(SampleRate * 2);
        var rng = new Random(17);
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
                int pauseLen = (int)(SampleRate * 0.085);
                for (int i = 0; i < pauseLen; i++) samples.Add(0);
                continue;
            }

            bool isLong = idx + 1 < tokens.Count && tokens[idx + 1] == "ː";
            if (isLong) idx++;

            var clean = tok.Trim('ˈ', 'ː');
            if (!Specs.TryGetValue(clean, out var spec))
                spec = Specs.TryGetValue(clean.Length > 0 ? clean[0].ToString() : "ə", out var fallback) ? fallback : Specs["ə"];

            double durSec = spec.IsVowel
                ? (isLong ? 0.23 : 0.145)
                : spec.IsStop ? 0.075 : 0.095;
            int len = Math.Max(400, (int)(SampleRate * durSec));
            double f0 = nextStressed ? 156.0 : 132.0;
            double gain = nextStressed ? 0.44 : 0.34;
            if (spec.IsVowel) nextStressed = false;

            double prevNoise = 0;
            for (int n = 0; n < len; n++)
            {
                double t = (double)n / SampleRate;
                double env = Math.Sin(Math.PI * n / len);
                if (spec.IsStop && n > len * 0.45) env *= 0.25;

                double val = 0;
                if (spec.Voiced)
                {
                    double pitch = f0 * (1.0 - 0.06 * (n / (double)len));
                    double glottal = Math.Sin(2 * Math.PI * pitch * t) + 0.5 * Math.Sin(4 * Math.PI * pitch * t);
                    double f1 = Math.Sin(2 * Math.PI * spec.F1 * t) * 0.65;
                    double f2 = Math.Sin(2 * Math.PI * spec.F2 * t) * 0.28;
                    double f3 = Math.Sin(2 * Math.PI * spec.F3 * t) * 0.10;
                    double scale = spec.IsNasal ? 0.45 : spec.IsVowel ? 1.0 : 0.6;
                    val += (0.35 * glottal + 0.65 * (f1 + f2 + f3)) * scale;
                }

                if (spec.NoiseAmp > 0)
                {
                    double white = rng.NextDouble() * 2.0 - 1.0;
                    double shaped = spec.F2 > 2200 ? (white - prevNoise * 0.7) : (white * 0.5 + prevNoise * 0.5);
                    prevNoise = white;
                    val += shaped * spec.NoiseAmp * (spec.IsStop && n > len * 0.35 ? 1.4 : 1.0);
                }

                double clamped = Math.Clamp(val * env * gain, -0.95, 0.95);
                samples.Add((short)(clamped * short.MaxValue));
            }
        }

        if (samples.Count == 0) return Array.Empty<byte>();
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
            else if (ch is '/' or '[' or ']' or '.' or ',' or '?' or '!' or '-')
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
