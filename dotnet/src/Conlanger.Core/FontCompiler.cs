using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Conlanger.SDK;

namespace Conlanger.Core;

public sealed class CompiledGlyphMapping
{
    public required string GlyphId { get; init; }
    public required string Label { get; init; }
    public int CodePoint { get; init; }
    public required string UnicodeHex { get; init; }
    public int GlyphIndex { get; init; }
    public int AdvanceWidth { get; init; }
    public int ContourCount { get; init; }
    public bool IsPua { get; init; }
}

public sealed class CompiledFontResult
{
    public required byte[] Bytes { get; init; }
    public required string FileName { get; init; }
    public required string FamilyName { get; init; }
    public int GlyphCount { get; init; }
    public int MappedCount { get; init; }
    public List<CompiledGlyphMapping> Mappings { get; } = new();
}

public static partial class FontCompiler
{
    private readonly record struct Pt(double X, double Y);
    private readonly record struct IntPt(int X, int Y);
    private sealed record Polyline(List<Pt> Pts, bool Closed);

    private sealed class CompiledGlyph
    {
        public int GlyphIndex { get; init; }
        public int AdvanceWidth { get; init; }
        public int Lsb { get; init; }
        public int XMin { get; init; }
        public int YMin { get; init; }
        public int XMax { get; init; }
        public int YMax { get; init; }
        public required List<List<IntPt>> Contours { get; init; }
        public required byte[] EncodedBytes { get; init; }
    }

    [GeneratedRegex(@"[MmLlHhVvQqTtCcSsAaZz]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?")]
    private static partial Regex SvgTokenRegex();

    private static IntPt SvgToEm(double x, double y) =>
        new((int)Math.Round(x * 10.0), (int)Math.Round((76.0 - y) * 10.0));

    private static Pt QuadPoint(Pt p0, Pt p1, Pt p2, double t)
    {
        double mt = 1.0 - t;
        return new Pt(
            mt * mt * p0.X + 2 * mt * t * p1.X + t * t * p2.X,
            mt * mt * p0.Y + 2 * mt * t * p1.Y + t * t * p2.Y);
    }

    private static Pt CubicPoint(Pt p0, Pt p1, Pt p2, Pt p3, double t)
    {
        double mt = 1.0 - t;
        double mt2 = mt * mt;
        double t2 = t * t;
        return new Pt(
            mt2 * mt * p0.X + 3 * mt2 * t * p1.X + 3 * mt * t2 * p2.X + t2 * t * p3.X,
            mt2 * mt * p0.Y + 3 * mt2 * t * p1.Y + 3 * mt * t2 * p2.Y + t2 * t * p3.Y);
    }

    private static double Hypot(double dx, double dy) => Math.Sqrt(dx * dx + dy * dy);

    private static List<Pt> SampleSvgArc(Pt p0, double rxIn, double ryIn, double rotDeg, bool largeArc, bool sweep, Pt p1)
    {
        var outPts = new List<Pt>();
        if (Hypot(p1.X - p0.X, p1.Y - p0.Y) < 1e-4) return outPts;
        double rx = Math.Abs(rxIn);
        double ry = Math.Abs(ryIn);
        if (rx < 1e-4 || ry < 1e-4) { outPts.Add(p1); return outPts; }

        double phi = rotDeg * Math.PI / 180.0;
        double cosPhi = Math.Cos(phi);
        double sinPhi = Math.Sin(phi);
        double dx2 = (p0.X - p1.X) / 2.0;
        double dy2 = (p0.Y - p1.Y) / 2.0;
        double x1p = cosPhi * dx2 + sinPhi * dy2;
        double y1p = -sinPhi * dx2 + cosPhi * dy2;

        double lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
        if (lambda > 1.0)
        {
            double s = Math.Sqrt(lambda);
            rx *= s;
            ry *= s;
        }

        double rx2 = rx * rx;
        double ry2 = ry * ry;
        double x1p2 = x1p * x1p;
        double y1p2 = y1p * y1p;
        double num = Math.Max(0.0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2);
        double den = rx2 * y1p2 + ry2 * x1p2;
        double coef = (largeArc == sweep ? -1.0 : 1.0) * Math.Sqrt(den > 1e-9 ? num / den : 0.0);

        double cxp = coef * (rx * y1p / ry);
        double cyp = coef * (-ry * x1p / rx);
        double cx = cosPhi * cxp - sinPhi * cyp + (p0.X + p1.X) / 2.0;
        double cy = sinPhi * cxp + cosPhi * cyp + (p0.Y + p1.Y) / 2.0;

        static double AngleVec(double ux, double uy, double vx, double vy)
        {
            double dot = ux * vx + uy * vy;
            double len = Hypot(ux, uy) * Hypot(vx, vy);
            double ratio = Math.Clamp(len > 1e-9 ? dot / len : 1.0, -1.0, 1.0);
            double sign = (ux * vy - uy * vx < 0) ? -1.0 : 1.0;
            return sign * Math.Acos(ratio);
        }

        double v1x = (x1p - cxp) / rx;
        double v1y = (y1p - cyp) / ry;
        double v2x = (-x1p - cxp) / rx;
        double v2y = (-y1p - cyp) / ry;
        double theta1 = AngleVec(1, 0, v1x, v1y);
        double dTheta = AngleVec(v1x, v1y, v2x, v2y);
        if (!sweep && dTheta > 0) dTheta -= 2 * Math.PI;
        if (sweep && dTheta < 0) dTheta += 2 * Math.PI;

        int steps = Math.Max(6, (int)Math.Ceiling(Math.Abs(dTheta) / (Math.PI * 2) * 20));
        for (int i = 1; i <= steps; i++)
        {
            double th = theta1 + dTheta * i / steps;
            double xr = rx * Math.Cos(th);
            double yr = ry * Math.Sin(th);
            outPts.Add(new Pt(cosPhi * xr - sinPhi * yr + cx, sinPhi * xr + cosPhi * yr + cy));
        }
        return outPts;
    }

    private static List<Polyline> ParseSvgPath(string d)
    {
        var matches = SvgTokenRegex().Matches(d ?? "");
        if (matches.Count == 0) return new List<Polyline>();
        var tokens = matches.Select(m => m.Value).ToList();
        var polylines = new List<Polyline>();
        var activePts = new List<Pt>();

        Pt cur = new(0, 0);
        Pt start = new(0, 0);
        Pt? lastCtrl = null;
        string lastCmd = "";
        int i = 0;

        static bool IsCmd(string tok) => tok.Length == 1 && char.IsLetter(tok[0]);
        double NextNum()
        {
            if (i >= tokens.Count || IsCmd(tokens[i])) return 0.0;
            return double.TryParse(tokens[i++], NumberStyles.Float, CultureInfo.InvariantCulture, out double v) ? v : 0.0;
        }
        void Flush(bool closed)
        {
            if (activePts.Count > 0)
            {
                polylines.Add(new Polyline(activePts, closed));
                activePts = new List<Pt>();
            }
        }

        while (i < tokens.Count)
        {
            string cmd = tokens[i];
            if (IsCmd(cmd)) i++;
            else
            {
                cmd = lastCmd == "M" ? "L" : lastCmd == "m" ? "l" : lastCmd;
                if (string.IsNullOrEmpty(cmd)) break;
            }

            switch (cmd)
            {
                case "M":
                case "m":
                {
                    Flush(false);
                    bool rel = cmd == "m";
                    cur = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                    start = cur;
                    activePts = new List<Pt> { cur };
                    lastCtrl = null;
                    while (i < tokens.Count && !IsCmd(tokens[i]))
                    {
                        cur = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                        activePts.Add(cur);
                    }
                    break;
                }
                case "L":
                case "l":
                {
                    bool rel = cmd == "l";
                    do
                    {
                        cur = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                        if (activePts.Count == 0) activePts.Add(start);
                        activePts.Add(cur);
                    } while (i < tokens.Count && !IsCmd(tokens[i]));
                    lastCtrl = null;
                    break;
                }
                case "H":
                case "h":
                {
                    bool rel = cmd == "h";
                    do
                    {
                        cur = new Pt(NextNum() + (rel ? cur.X : 0), cur.Y);
                        if (activePts.Count == 0) activePts.Add(start);
                        activePts.Add(cur);
                    } while (i < tokens.Count && !IsCmd(tokens[i]));
                    lastCtrl = null;
                    break;
                }
                case "V":
                case "v":
                {
                    bool rel = cmd == "v";
                    do
                    {
                        cur = new Pt(cur.X, NextNum() + (rel ? cur.Y : 0));
                        if (activePts.Count == 0) activePts.Add(start);
                        activePts.Add(cur);
                    } while (i < tokens.Count && !IsCmd(tokens[i]));
                    lastCtrl = null;
                    break;
                }
                case "Q":
                case "q":
                {
                    bool rel = cmd == "q";
                    do
                    {
                        var ctrl = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                        var end = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                        if (activePts.Count == 0) activePts.Add(cur);
                        for (int s = 1; s <= 6; s++) activePts.Add(QuadPoint(cur, ctrl, end, s / 6.0));
                        cur = end;
                        lastCtrl = ctrl;
                    } while (i < tokens.Count && !IsCmd(tokens[i]));
                    break;
                }
                case "T":
                case "t":
                {
                    bool rel = cmd == "t";
                    do
                    {
                        var ctrl = (lastCtrl is Pt lc && "QqTt".Contains(lastCmd))
                            ? new Pt(2 * cur.X - lc.X, 2 * cur.Y - lc.Y)
                            : cur;
                        var end = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                        if (activePts.Count == 0) activePts.Add(cur);
                        for (int s = 1; s <= 6; s++) activePts.Add(QuadPoint(cur, ctrl, end, s / 6.0));
                        cur = end;
                        lastCtrl = ctrl;
                    } while (i < tokens.Count && !IsCmd(tokens[i]));
                    break;
                }
                case "C":
                case "c":
                {
                    bool rel = cmd == "c";
                    do
                    {
                        var c1 = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                        var c2 = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                        var end = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                        if (activePts.Count == 0) activePts.Add(cur);
                        for (int s = 1; s <= 8; s++) activePts.Add(CubicPoint(cur, c1, c2, end, s / 8.0));
                        cur = end;
                        lastCtrl = c2;
                    } while (i < tokens.Count && !IsCmd(tokens[i]));
                    break;
                }
                case "S":
                case "s":
                {
                    bool rel = cmd == "s";
                    do
                    {
                        var c1 = (lastCtrl is Pt lc && "CcSs".Contains(lastCmd))
                            ? new Pt(2 * cur.X - lc.X, 2 * cur.Y - lc.Y)
                            : cur;
                        var c2 = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                        var end = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                        if (activePts.Count == 0) activePts.Add(cur);
                        for (int s = 1; s <= 8; s++) activePts.Add(CubicPoint(cur, c1, c2, end, s / 8.0));
                        cur = end;
                        lastCtrl = c2;
                    } while (i < tokens.Count && !IsCmd(tokens[i]));
                    break;
                }
                case "A":
                case "a":
                {
                    bool rel = cmd == "a";
                    do
                    {
                        double rx = NextNum();
                        double ry = NextNum();
                        double rot = NextNum();
                        bool large = NextNum() != 0;
                        bool sweep = NextNum() != 0;
                        var end = new Pt(NextNum() + (rel ? cur.X : 0), NextNum() + (rel ? cur.Y : 0));
                        if (activePts.Count == 0) activePts.Add(cur);
                        activePts.AddRange(SampleSvgArc(cur, rx, ry, rot, large, sweep, end));
                        cur = end;
                    } while (i < tokens.Count && !IsCmd(tokens[i]));
                    lastCtrl = null;
                    break;
                }
                case "Z":
                case "z":
                {
                    cur = start;
                    Flush(true);
                    lastCtrl = null;
                    break;
                }
            }
            lastCmd = cmd;
        }
        Flush(false);
        return polylines;
    }

    private static List<IntPt> EnsureClockwiseEm(List<IntPt> pts)
    {
        if (pts.Count < 3) return pts;
        long edgeSum = 0;
        for (int i = 0; i < pts.Count; i++)
        {
            var a = pts[i];
            var b = pts[(i + 1) % pts.Count];
            edgeSum += (long)(b.X - a.X) * (b.Y + a.Y);
        }
        if (edgeSum >= 0) return pts;
        var rev = new List<IntPt>(pts);
        rev.Reverse();
        return rev;
    }

    private static List<IntPt> DedupeEm(List<IntPt> pts)
    {
        var outPts = new List<IntPt>();
        foreach (var p in pts)
        {
            if (outPts.Count == 0 || outPts[^1] != p) outPts.Add(p);
        }
        if (outPts.Count > 2 && outPts[0] == outPts[^1]) outPts.RemoveAt(outPts.Count - 1);
        return outPts;
    }

    private static List<IntPt> ExpandPolylineToContourEm(Polyline poly, double halfWidthSvg = 2.9)
    {
        var cleaned = new List<Pt>();
        foreach (var p in poly.Pts)
        {
            if (cleaned.Count == 0 || Hypot(p.X - cleaned[^1].X, p.Y - cleaned[^1].Y) > 0.25)
                cleaned.Add(p);
        }

        if (cleaned.Count <= 1)
        {
            var c = cleaned.Count == 1 ? cleaned[0] : new Pt(50, 50);
            double r = halfWidthSvg * 1.2;
            var dot = new List<IntPt>(8);
            for (int k = 0; k < 8; k++)
            {
                double ang = k * Math.PI * 2 / 8.0;
                dot.Add(SvgToEm(c.X + r * Math.Cos(ang), c.Y + r * Math.Sin(ang)));
            }
            return EnsureClockwiseEm(DedupeEm(dot));
        }

        bool isClosed = poly.Closed ||
            (cleaned.Count >= 4 && Hypot(cleaned[0].X - cleaned[^1].X, cleaned[0].Y - cleaned[^1].Y) < 1.5);
        if (isClosed && cleaned.Count >= 6)
        {
            var ring = DedupeEm(cleaned.Select(p => SvgToEm(p.X, p.Y)).ToList());
            if (ring.Count >= 3) return EnsureClockwiseEm(ring);
        }

        var normals = new List<Pt>(cleaned.Count - 1);
        for (int i = 0; i < cleaned.Count - 1; i++)
        {
            double dx = cleaned[i + 1].X - cleaned[i].X;
            double dy = cleaned[i + 1].Y - cleaned[i].Y;
            double len = Hypot(dx, dy);
            if (len < 1e-6) len = 1.0;
            normals.Add(new Pt(-dy / len, dx / len));
        }

        var left = new List<Pt>(cleaned.Count);
        var right = new List<Pt>(cleaned.Count);

        for (int i = 0; i < cleaned.Count; i++)
        {
            double nx, ny;
            if (i == 0) { nx = normals[0].X; ny = normals[0].Y; }
            else if (i == cleaned.Count - 1) { nx = normals[^1].X; ny = normals[^1].Y; }
            else
            {
                var n0 = normals[i - 1];
                var n1 = normals[i];
                double mx = n0.X + n1.X;
                double my = n0.Y + n1.Y;
                double mlen = Hypot(mx, my);
                if (mlen < 0.25) { nx = n0.X; ny = n0.Y; }
                else
                {
                    nx = mx / mlen;
                    ny = my / mlen;
                    double dot = Math.Max(0.45, nx * n0.X + ny * n0.Y);
                    double miter = Math.Min(1.6, 1.0 / dot);
                    nx *= miter;
                    ny *= miter;
                }
            }
            left.Add(new Pt(cleaned[i].X + nx * halfWidthSvg, cleaned[i].Y + ny * halfWidthSvg));
            right.Add(new Pt(cleaned[i].X - nx * halfWidthSvg, cleaned[i].Y - ny * halfWidthSvg));
        }

        var outline = new List<Pt>(left);
        var endPt = cleaned[^1];
        var endPrev = cleaned[^2];
        double endAng = Math.Atan2(endPt.Y - endPrev.Y, endPt.X - endPrev.X);
        foreach (double off in new[] { Math.PI / 4, 0, -Math.PI / 4 })
        {
            double a = endAng + off;
            outline.Add(new Pt(endPt.X + Math.Cos(a) * halfWidthSvg, endPt.Y + Math.Sin(a) * halfWidthSvg));
        }
        right.Reverse();
        outline.AddRange(right);

        var stPt = cleaned[0];
        var stNext = cleaned[1];
        double stAng = Math.Atan2(stPt.Y - stNext.Y, stPt.X - stNext.X);
        foreach (double off in new[] { Math.PI / 4, 0, -Math.PI / 4 })
        {
            double a = stAng + off;
            outline.Add(new Pt(stPt.X + Math.Cos(a) * halfWidthSvg, stPt.Y + Math.Sin(a) * halfWidthSvg));
        }

        return EnsureClockwiseEm(DedupeEm(outline.Select(p => SvgToEm(p.X, p.Y)).ToList()));
    }

    private sealed class BigEndianWriter
    {
        private readonly List<byte> _buf = new();
        public int Length => _buf.Count;
        public void U8(byte v) => _buf.Add(v);
        public void U16(int v) { _buf.Add((byte)((v >> 8) & 0xFF)); _buf.Add((byte)(v & 0xFF)); }
        public void I16(int v) => U16(v & 0xFFFF);
        public void U32(uint v)
        {
            _buf.Add((byte)((v >> 24) & 0xFF));
            _buf.Add((byte)((v >> 16) & 0xFF));
            _buf.Add((byte)((v >> 8) & 0xFF));
            _buf.Add((byte)(v & 0xFF));
        }
        public void Ascii(string s) { foreach (char c in s) _buf.Add((byte)(c & 0x7F)); }
        public void Bytes(byte[] b) => _buf.AddRange(b);
        public void Zeros(int n) { for (int i = 0; i < n; i++) _buf.Add(0); }
        public void Pad4() { while (_buf.Count % 4 != 0) _buf.Add(0); }
        public byte[] ToArray() => _buf.ToArray();
    }

    private static (byte[] Bytes, int XMin, int YMin, int XMax, int YMax) EncodeSimpleGlyph(List<List<IntPt>> contours)
    {
        if (contours.Count == 0) return (Array.Empty<byte>(), 0, 0, 0, 0);
        int xMin = int.MaxValue, yMin = int.MaxValue, xMax = int.MinValue, yMax = int.MinValue;
        foreach (var c in contours)
        {
            foreach (var p in c)
            {
                if (p.X < xMin) xMin = p.X;
                if (p.Y < yMin) yMin = p.Y;
                if (p.X > xMax) xMax = p.X;
                if (p.Y > yMax) yMax = p.Y;
            }
        }

        var w = new BigEndianWriter();
        w.I16(contours.Count);
        w.I16(xMin); w.I16(yMin); w.I16(xMax); w.I16(yMax);

        int count = 0;
        foreach (var c in contours) { count += c.Count; w.U16(count - 1); }
        w.U16(0);

        var flat = contours.SelectMany(c => c).ToList();
        var flags = new List<byte>(flat.Count);
        var dxs = new List<int>(flat.Count);
        var dys = new List<int>(flat.Count);
        int px = 0, py = 0;
        foreach (var p in flat)
        {
            int dx = p.X - px;
            int dy = p.Y - py;
            px = p.X; py = p.Y;
            dxs.Add(dx); dys.Add(dy);
            byte f = 0x01;
            if (dx == 0) f |= 0x10;
            else if (dx is >= -255 and <= 255) { f |= 0x02; if (dx > 0) f |= 0x10; }
            if (dy == 0) f |= 0x20;
            else if (dy is >= -255 and <= 255) { f |= 0x04; if (dy > 0) f |= 0x20; }
            flags.Add(f);
        }

        foreach (byte f in flags) w.U8(f);
        foreach (int dx in dxs)
        {
            if (dx == 0) continue;
            if (dx is >= -255 and <= 255) w.U8((byte)Math.Abs(dx));
            else w.I16(dx);
        }
        foreach (int dy in dys)
        {
            if (dy == 0) continue;
            if (dy is >= -255 and <= 255) w.U8((byte)Math.Abs(dy));
            else w.I16(dy);
        }
        w.Pad4();
        return (w.ToArray(), xMin, yMin, xMax, yMax);
    }

    private static uint CalcChecksum(byte[] bytes)
    {
        uint sum = 0;
        int padded = (bytes.Length + 3) & ~3;
        for (int i = 0; i < padded; i += 4)
        {
            uint b0 = i < bytes.Length ? bytes[i] : 0u;
            uint b1 = i + 1 < bytes.Length ? bytes[i + 1] : 0u;
            uint b2 = i + 2 < bytes.Length ? bytes[i + 2] : 0u;
            uint b3 = i + 3 < bytes.Length ? bytes[i + 3] : 0u;
            sum += (b0 << 24) | (b1 << 16) | (b2 << 8) | b3;
        }
        return sum;
    }

    private static byte[] BuildCmapFormat4(List<(int Cp, int GlyphIndex)> pairs)
    {
        var sorted = pairs.Where(p => p.Cp <= 0xFFFF).OrderBy(p => p.Cp).ToList();
        var segs = new List<(int Start, int End, int Delta)>();
        foreach (var item in sorted)
        {
            if (segs.Count > 0 && item.Cp == segs[^1].End + 1 && ((item.GlyphIndex - item.Cp) & 0xFFFF) == segs[^1].Delta)
            {
                segs[^1] = (segs[^1].Start, item.Cp, segs[^1].Delta);
            }
            else
            {
                segs.Add((item.Cp, item.Cp, (item.GlyphIndex - item.Cp) & 0xFFFF));
            }
        }
        segs.Add((0xFFFF, 0xFFFF, 1));

        int segCount = segs.Count;
        int maxPow2 = 1 << (int)Math.Floor(Math.Log2(segCount));
        int searchRange = 2 * maxPow2;
        int entrySelector = (int)Math.Floor(Math.Log2(maxPow2));
        int rangeShift = 2 * segCount - searchRange;

        var w = new BigEndianWriter();
        w.U16(4);
        w.U16(16 + segCount * 8);
        w.U16(0);
        w.U16(segCount * 2);
        w.U16(searchRange);
        w.U16(entrySelector);
        w.U16(rangeShift);
        foreach (var s in segs) w.U16(s.End);
        w.U16(0);
        foreach (var s in segs) w.U16(s.Start);
        foreach (var s in segs) w.U16(s.Delta);
        for (int i = 0; i < segCount; i++) w.U16(0);
        return w.ToArray();
    }

    private static byte[] BuildCmapFormat12(List<(int Cp, int GlyphIndex)> pairs)
    {
        var sorted = pairs.OrderBy(p => p.Cp).ToList();
        var groups = new List<(int Start, int End, int StartGlyph)>();
        foreach (var item in sorted)
        {
            if (groups.Count > 0 && item.Cp == groups[^1].End + 1 && item.GlyphIndex == groups[^1].StartGlyph + (groups[^1].End - groups[^1].Start + 1))
            {
                groups[^1] = (groups[^1].Start, item.Cp, groups[^1].StartGlyph);
            }
            else
            {
                groups.Add((item.Cp, item.Cp, item.GlyphIndex));
            }
        }
        var w = new BigEndianWriter();
        w.U16(12);
        w.U16(0);
        w.U32((uint)(16 + groups.Count * 12));
        w.U32(0);
        w.U32((uint)groups.Count);
        foreach (var g in groups)
        {
            w.U32((uint)g.Start);
            w.U32((uint)g.End);
            w.U32((uint)g.StartGlyph);
        }
        return w.ToArray();
    }

    private static byte[] BuildNameTable(string family)
    {
        string clean = new(family.Where(c => c >= ' ' && c <= '~').ToArray());
        if (string.IsNullOrWhiteSpace(clean)) clean = "ConlangerScript";
        string psName = new(clean.Where(c => char.IsLetterOrDigit(c) || c == '-').ToArray());
        if (string.IsNullOrWhiteSpace(psName)) psName = "ConlangerScript";

        var items = new (int Id, string Text)[]
        {
            (0, "Generated by Conlanger Studio"),
            (1, clean),
            (2, "Regular"),
            (3, $"1.000;CNLG;{psName}-Regular"),
            (4, $"{clean} Regular"),
            (5, "Version 1.000"),
            (6, $"{psName}-Regular")
        };

        var entries = new List<(int Plat, int Enc, int Lang, int Id, byte[] Bytes)>();
        foreach (var it in items) entries.Add((1, 0, 0, it.Id, Encoding.ASCII.GetBytes(it.Text)));
        foreach (var it in items) entries.Add((3, 1, 0x0409, it.Id, Encoding.BigEndianUnicode.GetBytes(it.Text)));

        var w = new BigEndianWriter();
        w.U16(0);
        w.U16(entries.Count);
        w.U16(6 + entries.Count * 12);
        int off = 0;
        foreach (var e in entries)
        {
            w.U16(e.Plat); w.U16(e.Enc); w.U16(e.Lang); w.U16(e.Id);
            w.U16(e.Bytes.Length); w.U16(off);
            off += e.Bytes.Length;
        }
        foreach (var e in entries) w.Bytes(e.Bytes);
        return w.ToArray();
    }

    public static CompiledFontResult CompileToTrueType(WritingSystemConfig ws, string projectName = "Conlang")
    {
        string familyName = string.IsNullOrWhiteSpace(ws.Name) ? projectName : ws.Name.Trim();
        var compiledGlyphs = new List<CompiledGlyph>();

        // 0: .notdef
        var notdefOuter = new List<IntPt> { new(100, 0), new(100, 680), new(520, 680), new(520, 0) };
        var notdefInner = new List<IntPt> { new(165, 65), new(455, 65), new(455, 615), new(165, 615) };
        var ndEnc = EncodeSimpleGlyph(new List<List<IntPt>> { notdefOuter, notdefInner });
        compiledGlyphs.Add(new CompiledGlyph
        {
            GlyphIndex = 0,
            AdvanceWidth = 620,
            Lsb = ndEnc.XMin,
            XMin = ndEnc.XMin,
            YMin = ndEnc.YMin,
            XMax = ndEnc.XMax,
            YMax = ndEnc.YMax,
            Contours = new List<List<IntPt>> { notdefOuter, notdefInner },
            EncodedBytes = ndEnc.Bytes
        });

        // 1: space
        int spaceAdv = Math.Max(240, (ws.Glyphs.TryGetValue(" ", out var sp) ? (int)Math.Round(sp.AdvanceWidth * 10) : 360));
        compiledGlyphs.Add(new CompiledGlyph
        {
            GlyphIndex = 1,
            AdvanceWidth = spaceAdv,
            Lsb = 0,
            XMin = 0,
            YMin = 0,
            XMax = 0,
            YMax = 0,
            Contours = new List<List<IntPt>>(),
            EncodedBytes = Array.Empty<byte>()
        });

        var cmapPairs = new List<(int Cp, int GlyphIndex)> { (0x0020, 1) };
        var usedCps = new HashSet<int> { 0x0020 };
        var uiMappings = new List<CompiledGlyphMapping>();
        var keyToIdx = new Dictionary<string, int>(StringComparer.Ordinal);
        int nextPua = 0xE000;

        foreach (var key in ws.Glyphs.Keys.OrderBy(k => k, StringComparer.Ordinal))
        {
            if (key == " ") continue;
            var def = ws.Glyphs[key];
            var polys = ParseSvgPath(def.SvgPath);
            var contours = polys.Select(pl => ExpandPolylineToContourEm(pl, 2.9)).Where(c => c.Count >= 3).ToList();
            var enc = EncodeSimpleGlyph(contours);
            int idx = compiledGlyphs.Count;
            int adv = Math.Max(260, (int)Math.Round((def.AdvanceWidth > 0 ? def.AdvanceWidth : 72) * 10));

            compiledGlyphs.Add(new CompiledGlyph
            {
                GlyphIndex = idx,
                AdvanceWidth = adv,
                Lsb = contours.Count > 0 ? enc.XMin : 0,
                XMin = enc.XMin,
                YMin = enc.YMin,
                XMax = enc.XMax,
                YMax = enc.YMax,
                Contours = contours,
                EncodedBytes = enc.Bytes
            });
            keyToIdx[key] = idx;

            var runes = key.EnumerateRunes().ToList();
            int cp;
            bool isPua = false;
            if (runes.Count == 1 && !usedCps.Contains(runes[0].Value))
            {
                cp = runes[0].Value;
            }
            else
            {
                while (usedCps.Contains(nextPua)) nextPua++;
                cp = nextPua++;
                isPua = true;
            }
            usedCps.Add(cp);
            cmapPairs.Add((cp, idx));

            uiMappings.Add(new CompiledGlyphMapping
            {
                GlyphId = key,
                Label = string.IsNullOrWhiteSpace(def.Label) ? key : def.Label,
                CodePoint = cp,
                UnicodeHex = $"U+{cp:X4}",
                GlyphIndex = idx,
                AdvanceWidth = adv,
                ContourCount = contours.Count,
                IsPua = isPua
            });
        }

        for (int upper = 'A'; upper <= 'Z'; upper++)
        {
            if (usedCps.Contains(upper)) continue;
            string low = ((char)(upper + 32)).ToString();
            if (keyToIdx.TryGetValue(low, out int gIdx))
            {
                usedCps.Add(upper);
                cmapPairs.Add((upper, gIdx));
            }
        }

        int numGlyphs = compiledGlyphs.Count;
        int gxMin = 0, gyMin = -240, gxMax = 760, gyMax = 760, maxPts = 8, maxCnt = 2, maxAdv = 620;
        foreach (var g in compiledGlyphs)
        {
            maxAdv = Math.Max(maxAdv, g.AdvanceWidth);
            if (g.Contours.Count > 0)
            {
                gxMin = Math.Min(gxMin, g.XMin);
                gyMin = Math.Min(gyMin, g.YMin);
                gxMax = Math.Max(gxMax, g.XMax);
                gyMax = Math.Max(gyMax, g.YMax);
                maxCnt = Math.Max(maxCnt, g.Contours.Count);
                maxPts = Math.Max(maxPts, g.Contours.Sum(c => c.Count));
            }
        }

        var glyf = new BigEndianWriter();
        var loca = new BigEndianWriter();
        foreach (var g in compiledGlyphs)
        {
            loca.U32((uint)glyf.Length);
            glyf.Bytes(g.EncodedBytes);
        }
        loca.U32((uint)glyf.Length);
        if (glyf.Length == 0) glyf.Zeros(4);

        var hmtx = new BigEndianWriter();
        foreach (var g in compiledGlyphs) { hmtx.U16(g.AdvanceWidth); hmtx.I16(g.Lsb); }

        var head = new BigEndianWriter();
        head.U32(0x00010000); head.U32(0x00010000); head.U32(0); head.U32(0x5F0F3CF5);
        head.U16(0x000B); head.U16(1000);
        head.U32(0); head.U32(0xE2C75E00); head.U32(0); head.U32(0xE2C75E00);
        head.I16(gxMin); head.I16(gyMin); head.I16(gxMax); head.I16(gyMax);
        head.U16(0); head.U16(8); head.I16(2); head.I16(1); head.I16(0);

        var hhea = new BigEndianWriter();
        hhea.U32(0x00010000); hhea.I16(760); hhea.I16(-240); hhea.I16(120);
        hhea.U16(maxAdv); hhea.I16(gxMin); hhea.I16(0); hhea.I16(gxMax);
        hhea.I16(1); hhea.I16(0); hhea.I16(0); hhea.Zeros(8); hhea.I16(0); hhea.U16(numGlyphs);

        var maxp = new BigEndianWriter();
        maxp.U32(0x00010000); maxp.U16(numGlyphs); maxp.U16(maxPts); maxp.U16(maxCnt);
        maxp.U16(0); maxp.U16(0); maxp.U16(2); maxp.Zeros(16);

        int firstCp = cmapPairs.Min(p => p.Cp);
        int lastCp = Math.Min(0xFFFF, cmapPairs.Max(p => p.Cp));
        var os2 = new BigEndianWriter();
        os2.U16(1); os2.I16((int)Math.Round(maxAdv * 0.72)); os2.U16(400); os2.U16(5); os2.U16(0);
        os2.I16(650); os2.I16(600); os2.I16(0); os2.I16(140);
        os2.I16(650); os2.I16(600); os2.I16(0); os2.I16(480);
        os2.I16(50); os2.I16(260); os2.I16(0);
        os2.Zeros(10);
        os2.U32(1); os2.U32(0); os2.U32(0); os2.U32(0);
        os2.Ascii("CNLG");
        os2.U16(0x0040); os2.U16(firstCp); os2.U16(lastCp);
        os2.I16(760); os2.I16(-240); os2.I16(120); os2.U16(820); os2.U16(260);
        os2.U32(1); os2.U32(0);

        var post = new BigEndianWriter();
        post.U32(0x00030000); post.U32(0); post.I16(-100); post.I16(50); post.Zeros(16);

        byte[] f4 = BuildCmapFormat4(cmapPairs);
        bool hasNonBmp = cmapPairs.Any(p => p.Cp > 0xFFFF);
        var subtables = new List<(int Plat, int Enc, byte[] Data)>
        {
            (0, 3, f4),
            (3, 1, f4)
        };
        if (hasNonBmp) subtables.Add((3, 10, BuildCmapFormat12(cmapPairs)));
        var cmapW = new BigEndianWriter();
        cmapW.U16(0); cmapW.U16(subtables.Count);
        int subOff = 4 + subtables.Count * 8;
        foreach (var s in subtables) { cmapW.U16(s.Plat); cmapW.U16(s.Enc); cmapW.U32((uint)subOff); subOff += s.Data.Length; }
        foreach (var s in subtables) cmapW.Bytes(s.Data);

        var tables = new (string Tag, byte[] Data)[]
        {
            ("OS/2", os2.ToArray()),
            ("cmap", cmapW.ToArray()),
            ("glyf", glyf.ToArray()),
            ("head", head.ToArray()),
            ("hhea", hhea.ToArray()),
            ("hmtx", hmtx.ToArray()),
            ("loca", loca.ToArray()),
            ("maxp", maxp.ToArray()),
            ("name", BuildNameTable(familyName)),
            ("post", post.ToArray())
        }.OrderBy(t => t.Tag, StringComparer.Ordinal).ToArray();

        int numTables = tables.Length;
        int maxP2 = 1 << (int)Math.Floor(Math.Log2(numTables));
        var sfnt = new BigEndianWriter();
        sfnt.U32(0x00010000); sfnt.U16(numTables); sfnt.U16(maxP2 * 16);
        sfnt.U16((int)Math.Floor(Math.Log2(maxP2))); sfnt.U16(numTables * 16 - maxP2 * 16);

        int dataOff = 12 + numTables * 16;
        int headFileOff = 0;
        foreach (var t in tables)
        {
            if (t.Tag == "head") headFileOff = dataOff;
            sfnt.Ascii(t.Tag);
            sfnt.U32(CalcChecksum(t.Data));
            sfnt.U32((uint)dataOff);
            sfnt.U32((uint)t.Data.Length);
            dataOff += (t.Data.Length + 3) & ~3;
        }
        foreach (var t in tables) { sfnt.Bytes(t.Data); sfnt.Pad4(); }

        byte[] outBytes = sfnt.ToArray();
        uint adj = 0xB1B0AFBAu - CalcChecksum(outBytes);
        int p = headFileOff + 8;
        outBytes[p] = (byte)((adj >> 24) & 0xFF);
        outBytes[p + 1] = (byte)((adj >> 16) & 0xFF);
        outBytes[p + 2] = (byte)((adj >> 8) & 0xFF);
        outBytes[p + 3] = (byte)(adj & 0xFF);

        string slug = Regex.Replace(familyName.ToLowerInvariant(), @"[^a-z0-9]+", "-").Trim('-');
        if (string.IsNullOrEmpty(slug)) slug = "conlang-script";
        var res = new CompiledFontResult
        {
            Bytes = outBytes,
            FileName = $"{slug}.ttf",
            FamilyName = familyName,
            GlyphCount = numGlyphs,
            MappedCount = uiMappings.Count
        };
        res.Mappings.AddRange(uiMappings);
        return res;
    }
}
