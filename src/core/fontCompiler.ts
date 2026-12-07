import { WritingSystemConfig } from './types';

export interface CompiledGlyphMapping {
  glyphId: string;
  label: string;
  codePoint: number;
  unicodeHex: string;
  previewChar: string;
  glyphIndex: number;
  advanceWidth: number;
  contourCount: number;
  pointCount: number;
  isPua: boolean;
}

export interface CompiledFontResult {
  bytes: Uint8Array;
  fileName: string;
  familyName: string;
  glyphCount: number;
  mappedCount: number;
  mappings: CompiledGlyphMapping[];
}

interface Pt {
  x: number;
  y: number;
}

interface Polyline {
  pts: Pt[];
  closed: boolean;
}

interface CompiledGlyph {
  glyphIndex: number;
  advanceWidth: number;
  lsb: number;
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
  contours: Pt[][];
  encodedBytes: Uint8Array;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function svgToEm(x: number, y: number): Pt {
  return {
    x: Math.round(x * 10),
    y: Math.round((76 - y) * 10),
  };
}

function cubicPoint(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
  };
}

function quadPoint(p0: Pt, p1: Pt, p2: Pt, t: number): Pt {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

function sampleSvgArc(
  p0: Pt,
  rxIn: number,
  ryIn: number,
  xAxisRotationDeg: number,
  largeArcFlag: boolean,
  sweepFlag: boolean,
  p1: Pt
): Pt[] {
  if (Math.hypot(p1.x - p0.x, p1.y - p0.y) < 1e-4) return [];
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx < 1e-4 || ry < 1e-4) return [p1];

  const phi = (xAxisRotationDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const dx2 = (p0.x - p1.x) / 2;
  const dy2 = (p0.y - p1.y) / 2;
  const x1p = cosPhi * dx2 + sinPhi * dy2;
  const y1p = -sinPhi * dx2 + cosPhi * dy2;

  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rx *= s;
    ry *= s;
  }

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const x1p2 = x1p * x1p;
  const y1p2 = y1p * y1p;
  const num = Math.max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2);
  const den = rx2 * y1p2 + ry2 * x1p2;
  const coef = (largeArcFlag === sweepFlag ? -1 : 1) * Math.sqrt(den > 1e-9 ? num / den : 0);

  const cxp = coef * ((rx * y1p) / ry);
  const cyp = coef * (-(ry * x1p) / rx);
  const cx = cosPhi * cxp - sinPhi * cyp + (p0.x + p1.x) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (p0.y + p1.y) / 2;

  const angleVec = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    const ratio = clamp(len > 1e-9 ? dot / len : 1, -1, 1);
    const sign = ux * vy - uy * vx < 0 ? -1 : 1;
    return sign * Math.acos(ratio);
  };

  const v1x = (x1p - cxp) / rx;
  const v1y = (y1p - cyp) / ry;
  const v2x = (-x1p - cxp) / rx;
  const v2y = (-y1p - cyp) / ry;

  const theta1 = angleVec(1, 0, v1x, v1y);
  let dTheta = angleVec(v1x, v1y, v2x, v2y);
  if (!sweepFlag && dTheta > 0) dTheta -= 2 * Math.PI;
  if (sweepFlag && dTheta < 0) dTheta += 2 * Math.PI;

  const steps = Math.max(6, Math.ceil((Math.abs(dTheta) / (Math.PI * 2)) * 20));
  const out: Pt[] = [];
  for (let i = 1; i <= steps; i++) {
    const th = theta1 + (dTheta * i) / steps;
    const xr = rx * Math.cos(th);
    const yr = ry * Math.sin(th);
    out.push({
      x: cosPhi * xr - sinPhi * yr + cx,
      y: sinPhi * xr + cosPhi * yr + cy,
    });
  }
  return out;
}

export function parseSvgPathToPolylines(d: string): Polyline[] {
  const tokens = d.match(/[MmLlHhVvQqTtCcSsAaZz]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens || tokens.length === 0) return [];

  const polylines: Polyline[] = [];
  let cur: Pt = { x: 0, y: 0 };
  let start: Pt = { x: 0, y: 0 };
  let lastCtrl: Pt | null = null;
  let lastCmd = '';
  let activePts: Pt[] = [];
  let i = 0;

  const isCmd = (tok: string | undefined) => Boolean(tok && /^[A-Za-z]$/.test(tok));
  const nextNum = () => {
    if (i >= tokens.length || isCmd(tokens[i])) return 0;
    return Number.parseFloat(tokens[i++]) || 0;
  };
  const flush = (closed: boolean) => {
    if (activePts.length > 0) {
      polylines.push({ pts: activePts, closed });
      activePts = [];
    }
  };

  while (i < tokens.length) {
    let cmd = tokens[i];
    if (isCmd(cmd)) {
      i++;
    } else {
      cmd = lastCmd === 'M' ? 'L' : lastCmd === 'm' ? 'l' : lastCmd;
      if (!cmd) break;
    }

    switch (cmd) {
      case 'M':
      case 'm': {
        flush(false);
        const rel = cmd === 'm';
        const nx = nextNum() + (rel ? cur.x : 0);
        const ny = nextNum() + (rel ? cur.y : 0);
        cur = { x: nx, y: ny };
        start = { ...cur };
        activePts = [cur];
        lastCtrl = null;
        while (i < tokens.length && !isCmd(tokens[i])) {
          const lx = nextNum() + (rel ? cur.x : 0);
          const ly = nextNum() + (rel ? cur.y : 0);
          cur = { x: lx, y: ly };
          activePts.push(cur);
        }
        break;
      }
      case 'L':
      case 'l': {
        const rel = cmd === 'l';
        do {
          const nx = nextNum() + (rel ? cur.x : 0);
          const ny = nextNum() + (rel ? cur.y : 0);
          cur = { x: nx, y: ny };
          if (activePts.length === 0) activePts.push(start);
          activePts.push(cur);
        } while (i < tokens.length && !isCmd(tokens[i]));
        lastCtrl = null;
        break;
      }
      case 'H':
      case 'h': {
        const rel = cmd === 'h';
        do {
          const nx = nextNum() + (rel ? cur.x : 0);
          cur = { x: nx, y: cur.y };
          if (activePts.length === 0) activePts.push(start);
          activePts.push(cur);
        } while (i < tokens.length && !isCmd(tokens[i]));
        lastCtrl = null;
        break;
      }
      case 'V':
      case 'v': {
        const rel = cmd === 'v';
        do {
          const ny = nextNum() + (rel ? cur.y : 0);
          cur = { x: cur.x, y: ny };
          if (activePts.length === 0) activePts.push(start);
          activePts.push(cur);
        } while (i < tokens.length && !isCmd(tokens[i]));
        lastCtrl = null;
        break;
      }
      case 'Q':
      case 'q': {
        const rel = cmd === 'q';
        do {
          const cx = nextNum() + (rel ? cur.x : 0);
          const cy = nextNum() + (rel ? cur.y : 0);
          const ex = nextNum() + (rel ? cur.x : 0);
          const ey = nextNum() + (rel ? cur.y : 0);
          const ctrl = { x: cx, y: cy };
          const end = { x: ex, y: ey };
          if (activePts.length === 0) activePts.push(cur);
          for (let s = 1; s <= 6; s++) activePts.push(quadPoint(cur, ctrl, end, s / 6));
          cur = end;
          lastCtrl = ctrl;
        } while (i < tokens.length && !isCmd(tokens[i]));
        break;
      }
      case 'T':
      case 't': {
        const rel = cmd === 't';
        do {
          const ctrl: Pt =
            lastCtrl && 'QqTt'.includes(lastCmd)
              ? { x: 2 * cur.x - lastCtrl.x, y: 2 * cur.y - lastCtrl.y }
              : { ...cur };
          const ex = nextNum() + (rel ? cur.x : 0);
          const ey = nextNum() + (rel ? cur.y : 0);
          const end = { x: ex, y: ey };
          if (activePts.length === 0) activePts.push(cur);
          for (let s = 1; s <= 6; s++) activePts.push(quadPoint(cur, ctrl, end, s / 6));
          cur = end;
          lastCtrl = ctrl;
        } while (i < tokens.length && !isCmd(tokens[i]));
        break;
      }
      case 'C':
      case 'c': {
        const rel = cmd === 'c';
        do {
          const c1 = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
          const c2 = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
          const end = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
          if (activePts.length === 0) activePts.push(cur);
          for (let s = 1; s <= 8; s++) activePts.push(cubicPoint(cur, c1, c2, end, s / 8));
          cur = end;
          lastCtrl = c2;
        } while (i < tokens.length && !isCmd(tokens[i]));
        break;
      }
      case 'S':
      case 's': {
        const rel = cmd === 's';
        do {
          const c1: Pt =
            lastCtrl && 'CcSs'.includes(lastCmd)
              ? { x: 2 * cur.x - lastCtrl.x, y: 2 * cur.y - lastCtrl.y }
              : { ...cur };
          const c2 = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
          const end = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
          if (activePts.length === 0) activePts.push(cur);
          for (let s = 1; s <= 8; s++) activePts.push(cubicPoint(cur, c1, c2, end, s / 8));
          cur = end;
          lastCtrl = c2;
        } while (i < tokens.length && !isCmd(tokens[i]));
        break;
      }
      case 'A':
      case 'a': {
        const rel = cmd === 'a';
        do {
          const rx = nextNum();
          const ry = nextNum();
          const rot = nextNum();
          const large = nextNum() !== 0;
          const sweep = nextNum() !== 0;
          const ex = nextNum() + (rel ? cur.x : 0);
          const ey = nextNum() + (rel ? cur.y : 0);
          const end = { x: ex, y: ey };
          if (activePts.length === 0) activePts.push(cur);
          activePts.push(...sampleSvgArc(cur, rx, ry, rot, large, sweep, end));
          cur = end;
        } while (i < tokens.length && !isCmd(tokens[i]));
        lastCtrl = null;
        break;
      }
      case 'Z':
      case 'z': {
        cur = { ...start };
        flush(true);
        lastCtrl = null;
        break;
      }
      default:
        break;
    }
    lastCmd = cmd;
  }

  flush(false);
  return polylines;
}

function ensureClockwiseEm(pts: Pt[]): Pt[] {
  if (pts.length < 3) return pts;
  let edgeSum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    edgeSum += (b.x - a.x) * (b.y + a.y);
  }
  return edgeSum >= 0 ? pts : [...pts].reverse();
}

function dedupeSequentialEm(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of pts) {
    const prev = out[out.length - 1];
    if (!prev || prev.x !== p.x || prev.y !== p.y) {
      out.push(p);
    }
  }
  if (out.length > 2 && out[0].x === out[out.length - 1].x && out[0].y === out[out.length - 1].y) {
    out.pop();
  }
  return out;
}

function expandPolylineToContourEm(poly: Polyline, halfWidthSvg = 2.9): Pt[] {
  // Collapse consecutive near-identical SVG points
  const cleaned: Pt[] = [];
  for (const p of poly.pts) {
    const prev = cleaned[cleaned.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.25) {
      cleaned.push(p);
    }
  }

  // Single-dot glyph -> rounded octagon
  if (cleaned.length <= 1) {
    const c = cleaned[0] ?? { x: 50, y: 50 };
    const r = halfWidthSvg * 1.2;
    const dot: Pt[] = [];
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI * 2) / 8;
      dot.push(svgToEm(c.x + r * Math.cos(ang), c.y + r * Math.sin(ang)));
    }
    return ensureClockwiseEm(dedupeSequentialEm(dot));
  }

  const isClosedRing =
    poly.closed ||
    (cleaned.length >= 4 &&
      Math.hypot(cleaned[0].x - cleaned[cleaned.length - 1].x, cleaned[0].y - cleaned[cleaned.length - 1].y) < 1.5);

  if (isClosedRing && cleaned.length >= 6) {
    const em = dedupeSequentialEm(cleaned.map((p) => svgToEm(p.x, p.y)));
    if (em.length >= 3) return ensureClockwiseEm(em);
  }

  const segNormals: Pt[] = [];
  for (let i = 0; i < cleaned.length - 1; i++) {
    const dx = cleaned[i + 1].x - cleaned[i].x;
    const dy = cleaned[i + 1].y - cleaned[i].y;
    const len = Math.hypot(dx, dy) || 1;
    segNormals.push({ x: -dy / len, y: dx / len });
  }

  const leftSide: Pt[] = [];
  const rightSide: Pt[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    let nx: number;
    let ny: number;
    if (i === 0) {
      nx = segNormals[0].x;
      ny = segNormals[0].y;
    } else if (i === cleaned.length - 1) {
      nx = segNormals[segNormals.length - 1].x;
      ny = segNormals[segNormals.length - 1].y;
    } else {
      const n0 = segNormals[i - 1];
      const n1 = segNormals[i];
      const mx = n0.x + n1.x;
      const my = n0.y + n1.y;
      const mlen = Math.hypot(mx, my);
      if (mlen < 0.25) {
        nx = n0.x;
        ny = n0.y;
      } else {
        nx = mx / mlen;
        ny = my / mlen;
        const dot = Math.max(0.45, nx * n0.x + ny * n0.y);
        const miter = Math.min(1.6, 1 / dot);
        nx *= miter;
        ny *= miter;
      }
    }
    leftSide.push({ x: cleaned[i].x + nx * halfWidthSvg, y: cleaned[i].y + ny * halfWidthSvg });
    rightSide.push({ x: cleaned[i].x - nx * halfWidthSvg, y: cleaned[i].y - ny * halfWidthSvg });
  }

  // Round cap at end
  const endPt = cleaned[cleaned.length - 1];
  const endPrev = cleaned[cleaned.length - 2];
  const endAng = Math.atan2(endPt.y - endPrev.y, endPt.x - endPrev.x);
  const endCap: Pt[] = [];
  for (const offset of [Math.PI / 4, 0, -Math.PI / 4]) {
    const a = endAng + offset;
    endCap.push({
      x: endPt.x + Math.cos(a) * halfWidthSvg,
      y: endPt.y + Math.sin(a) * halfWidthSvg,
    });
  }

  // Round cap at start
  const stPt = cleaned[0];
  const stNext = cleaned[1];
  const stAng = Math.atan2(stPt.y - stNext.y, stPt.x - stNext.x);
  const startCap: Pt[] = [];
  for (const offset of [Math.PI / 4, 0, -Math.PI / 4]) {
    const a = stAng + offset;
    startCap.push({
      x: stPt.x + Math.cos(a) * halfWidthSvg,
      y: stPt.y + Math.sin(a) * halfWidthSvg,
    });
  }

  const outlineSvg = [...leftSide, ...endCap, ...rightSide.reverse(), ...startCap];
  const em = dedupeSequentialEm(outlineSvg.map((p) => svgToEm(p.x, p.y)));
  return ensureClockwiseEm(em);
}

class BinaryWriter {
  private buf: number[] = [];

  get length(): number {
    return this.buf.length;
  }

  u8(v: number): void {
    this.buf.push(v & 0xff);
  }

  i8(v: number): void {
    this.buf.push((v << 24) >> 24 & 0xff);
  }

  u16(v: number): void {
    this.buf.push((v >>> 8) & 0xff, v & 0xff);
  }

  i16(v: number): void {
    this.u16(v & 0xffff);
  }

  u32(v: number): void {
    this.buf.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
  }

  i32(v: number): void {
    this.u32(v >>> 0);
  }

  ascii(s: string): void {
    for (let i = 0; i < s.length; i++) {
      this.u8(s.charCodeAt(i) & 0x7f);
    }
  }

  bytes(arr: Uint8Array): void {
    for (let i = 0; i < arr.length; i++) this.buf.push(arr[i]);
  }

  zeros(count: number): void {
    for (let i = 0; i < count; i++) this.buf.push(0);
  }

  pad4(): void {
    while (this.buf.length % 4 !== 0) this.buf.push(0);
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.buf);
  }
}

function encodeSimpleGlyph(contours: Pt[][]): {
  bytes: Uint8Array;
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
} {
  if (contours.length === 0) {
    return { bytes: new Uint8Array(0), xMin: 0, yMin: 0, xMax: 0, yMax: 0 };
  }

  let xMin = Infinity;
  let yMin = Infinity;
  let xMax = -Infinity;
  let yMax = -Infinity;
  for (const c of contours) {
    for (const p of c) {
      if (p.x < xMin) xMin = p.x;
      if (p.y < yMin) yMin = p.y;
      if (p.x > xMax) xMax = p.x;
      if (p.y > yMax) yMax = p.y;
    }
  }

  const w = new BinaryWriter();
  w.i16(contours.length);
  w.i16(xMin);
  w.i16(yMin);
  w.i16(xMax);
  w.i16(yMax);

  let ptCount = 0;
  for (const c of contours) {
    ptCount += c.length;
    w.u16(ptCount - 1);
  }

  w.u16(0); // instructionLength

  const flatPts: Pt[] = contours.flat();
  const flags: number[] = [];
  const dxList: number[] = [];
  const dyList: number[] = [];

  let prevX = 0;
  let prevY = 0;
  for (const p of flatPts) {
    const dx = p.x - prevX;
    const dy = p.y - prevY;
    prevX = p.x;
    prevY = p.y;
    dxList.push(dx);
    dyList.push(dy);

    let flag = 0x01; // ON_CURVE_POINT
    if (dx === 0) flag |= 0x10;
    else if (dx >= -255 && dx <= 255) {
      flag |= 0x02;
      if (dx > 0) flag |= 0x10;
    }
    if (dy === 0) flag |= 0x20;
    else if (dy >= -255 && dy <= 255) {
      flag |= 0x04;
      if (dy > 0) flag |= 0x20;
    }
    flags.push(flag);
  }

  for (const f of flags) w.u8(f);
  for (let i = 0; i < flatPts.length; i++) {
    const dx = dxList[i];
    if (dx !== 0) {
      if (dx >= -255 && dx <= 255) w.u8(Math.abs(dx));
      else w.i16(dx);
    }
  }
  for (let i = 0; i < flatPts.length; i++) {
    const dy = dyList[i];
    if (dy !== 0) {
      if (dy >= -255 && dy <= 255) w.u8(Math.abs(dy));
      else w.i16(dy);
    }
  }

  w.pad4();
  return { bytes: w.toUint8Array(), xMin, yMin, xMax, yMax };
}

function buildNotdefGlyph(index: number): CompiledGlyph {
  const outer: Pt[] = [
    { x: 100, y: 0 },
    { x: 100, y: 680 },
    { x: 520, y: 680 },
    { x: 520, y: 0 },
  ];
  const inner: Pt[] = [
    { x: 165, y: 65 },
    { x: 455, y: 65 },
    { x: 455, y: 615 },
    { x: 165, y: 615 },
  ];
  const enc = encodeSimpleGlyph([outer, inner]);
  return {
    glyphIndex: index,
    advanceWidth: 620,
    lsb: enc.xMin,
    xMin: enc.xMin,
    yMin: enc.yMin,
    xMax: enc.xMax,
    yMax: enc.yMax,
    contours: [outer, inner],
    encodedBytes: enc.bytes,
  };
}

function buildCmapFormat4(bmpMap: Array<{ cp: number; glyphIndex: number }>): Uint8Array {
  const sorted = [...bmpMap].sort((a, b) => a.cp - b.cp);
  const segs: Array<{ start: number; end: number; delta: number }> = [];

  for (const item of sorted) {
    const last = segs[segs.length - 1];
    if (last && item.cp === last.end + 1 && item.glyphIndex - item.cp === last.delta) {
      last.end = item.cp;
    } else {
      segs.push({ start: item.cp, end: item.cp, delta: (item.glyphIndex - item.cp) & 0xffff });
    }
  }
  segs.push({ start: 0xffff, end: 0xffff, delta: 1 });

  const segCount = segs.length;
  const maxPow2 = Math.pow(2, Math.floor(Math.log2(segCount)));
  const searchRange = 2 * maxPow2;
  const entrySelector = Math.floor(Math.log2(maxPow2));
  const rangeShift = 2 * segCount - searchRange;
  const subtableLength = 16 + segCount * 8;

  const w = new BinaryWriter();
  w.u16(4); // format
  w.u16(subtableLength);
  w.u16(0); // language
  w.u16(segCount * 2);
  w.u16(searchRange);
  w.u16(entrySelector);
  w.u16(rangeShift);

  for (const s of segs) w.u16(s.end);
  w.u16(0); // reservedPad
  for (const s of segs) w.u16(s.start);
  for (const s of segs) w.u16(s.delta);
  for (let i = 0; i < segCount; i++) w.u16(0); // idRangeOffset

  return w.toUint8Array();
}

function buildCmapFormat12(allMap: Array<{ cp: number; glyphIndex: number }>): Uint8Array {
  const sorted = [...allMap].sort((a, b) => a.cp - b.cp);
  const groups: Array<{ start: number; end: number; startGlyph: number }> = [];
  for (const item of sorted) {
    const last = groups[groups.length - 1];
    if (last && item.cp === last.end + 1 && item.glyphIndex === last.startGlyph + (last.end - last.start + 1)) {
      last.end = item.cp;
    } else {
      groups.push({ start: item.cp, end: item.cp, startGlyph: item.glyphIndex });
    }
  }

  const length = 16 + groups.length * 12;
  const w = new BinaryWriter();
  w.u16(12); // format
  w.u16(0); // reserved
  w.u32(length);
  w.u32(0); // language
  w.u32(groups.length);
  for (const g of groups) {
    w.u32(g.start);
    w.u32(g.end);
    w.u32(g.startGlyph);
  }
  return w.toUint8Array();
}

function buildCmapTable(mappings: Array<{ cp: number; glyphIndex: number }>): Uint8Array {
  const bmpOnly = mappings.filter((m) => m.cp <= 0xffff);
  const f4 = buildCmapFormat4(bmpOnly);
  const hasNonBmp = mappings.some((m) => m.cp > 0xffff);
  const f12 = hasNonBmp ? buildCmapFormat12(mappings) : null;

  const records: Array<{ platformId: number; encodingId: number; bytes: Uint8Array }> = [
    { platformId: 0, encodingId: 3, bytes: f4 }, // Unicode BMP
    { platformId: 3, encodingId: 1, bytes: f4 }, // Windows BMP
  ];
  if (f12) {
    records.push({ platformId: 3, encodingId: 10, bytes: f12 }); // Windows full Unicode
  }

  const headerSize = 4 + records.length * 8;
  const w = new BinaryWriter();
  w.u16(0); // version
  w.u16(records.length);

  let offset = headerSize;
  for (const r of records) {
    w.u16(r.platformId);
    w.u16(r.encodingId);
    w.u32(offset);
    offset += r.bytes.length;
  }
  for (const r of records) w.bytes(r.bytes);
  return w.toUint8Array();
}

function encodeUtf16Be(str: string): Uint8Array {
  const out = new Uint8Array(str.length * 2);
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    out[i * 2] = (code >> 8) & 0xff;
    out[i * 2 + 1] = code & 0xff;
  }
  return out;
}

function encodeMacRoman(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    out[i] = c < 128 ? c : 0x3f;
  }
  return out;
}

function buildNameTable(familyName: string): Uint8Array {
  const cleanFamily = (familyName || 'ConlangerScript').replace(/[^\x20-\x7e]/g, '').trim() || 'ConlangerScript';
  const recordsInput: Array<{ id: number; text: string }> = [
    { id: 0, text: `Generated by Conlanger Studio` },
    { id: 1, text: cleanFamily },
    { id: 2, text: 'Regular' },
    { id: 3, text: `1.000;CNLG;${cleanFamily}-Regular` },
    { id: 4, text: `${cleanFamily} Regular` },
    { id: 5, text: 'Version 1.000' },
    { id: 6, text: `${cleanFamily.replace(/[^A-Za-z0-9-]/g, '') || 'ConlangerScript'}-Regular` },
  ];

  const entries: Array<{
    platformId: number;
    encodingId: number;
    languageId: number;
    nameId: number;
    bytes: Uint8Array;
  }> = [];

  for (const r of recordsInput) {
    entries.push({ platformId: 1, encodingId: 0, languageId: 0, nameId: r.id, bytes: encodeMacRoman(r.text) });
  }
  for (const r of recordsInput) {
    entries.push({ platformId: 3, encodingId: 1, languageId: 0x0409, nameId: r.id, bytes: encodeUtf16Be(r.text) });
  }

  const w = new BinaryWriter();
  const storageOffset = 6 + entries.length * 12;
  w.u16(0); // format
  w.u16(entries.length);
  w.u16(storageOffset);

  let strOffset = 0;
  for (const e of entries) {
    w.u16(e.platformId);
    w.u16(e.encodingId);
    w.u16(e.languageId);
    w.u16(e.nameId);
    w.u16(e.bytes.length);
    w.u16(strOffset);
    strOffset += e.bytes.length;
  }
  for (const e of entries) w.bytes(e.bytes);
  return w.toUint8Array();
}

function calcTableChecksum(bytes: Uint8Array): number {
  let sum = 0;
  const paddedLen = Math.ceil(bytes.length / 4) * 4;
  for (let i = 0; i < paddedLen; i += 4) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1] ?? 0;
    const b2 = bytes[i + 2] ?? 0;
    const b3 = bytes[i + 3] ?? 0;
    sum = (sum + (((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0)) >>> 0;
  }
  return sum >>> 0;
}

export function compileWritingSystemToTtf(
  ws: WritingSystemConfig,
  projectName = 'Conlang'
): CompiledFontResult {
  const familyName = (ws.name || projectName || 'ConlangerScript').trim();
  const sortedKeys = Object.keys(ws.glyphs).sort((a, b) => a.localeCompare(b));

  const compiledGlyphs: CompiledGlyph[] = [];
  compiledGlyphs.push(buildNotdefGlyph(0));

  // Glyph 1: ASCII space U+0020 (or overridden if ' ' glyph exists)
  const spaceDef = ws.glyphs[' '];
  const spaceWidth = Math.max(240, Math.round((spaceDef?.advanceWidth ?? 36) * 10));
  compiledGlyphs.push({
    glyphIndex: 1,
    advanceWidth: spaceWidth,
    lsb: 0,
    xMin: 0,
    yMin: 0,
    xMax: 0,
    yMax: 0,
    contours: [],
    encodedBytes: new Uint8Array(0),
  });

  const cmapPairs: Array<{ cp: number; glyphIndex: number }> = [{ cp: 0x0020, glyphIndex: 1 }];
  const usedCodePoints = new Set<number>([0x0020]);
  const uiMappings: CompiledGlyphMapping[] = [];
  let nextPua = 0xe000;

  // Allocate glyphs
  const keyToGlyphIdx = new Map<string, number>();

  for (const key of sortedKeys) {
    if (key === ' ') continue;
    const def = ws.glyphs[key];
    const polylines = parseSvgPathToPolylines(def.svgPath || '');
    const contours = polylines
      .map((pl) => expandPolylineToContourEm(pl, 2.9))
      .filter((c) => c.length >= 3);

    const enc = encodeSimpleGlyph(contours);
    const glyphIndex = compiledGlyphs.length;
    const advWidth = Math.max(260, Math.round((def.advanceWidth || 72) * 10));

    compiledGlyphs.push({
      glyphIndex,
      advanceWidth: advWidth,
      lsb: contours.length > 0 ? enc.xMin : 0,
      xMin: enc.xMin,
      yMin: enc.yMin,
      xMax: enc.xMax,
      yMax: enc.yMax,
      contours,
      encodedBytes: enc.bytes,
    });
    keyToGlyphIdx.set(key, glyphIndex);

    const codeUnits = Array.from(key);
    let cp: number;
    let isPua = false;
    if (codeUnits.length === 1) {
      const singleCp = codeUnits[0].codePointAt(0)!;
      if (!usedCodePoints.has(singleCp)) {
        cp = singleCp;
      } else {
        while (usedCodePoints.has(nextPua)) nextPua++;
        cp = nextPua++;
        isPua = true;
      }
    } else {
      while (usedCodePoints.has(nextPua)) nextPua++;
      cp = nextPua++;
      isPua = true;
    }
    usedCodePoints.add(cp);
    cmapPairs.push({ cp, glyphIndex });

    uiMappings.push({
      glyphId: key,
      label: def.label || key,
      codePoint: cp,
      unicodeHex: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
      previewChar: String.fromCodePoint(cp),
      glyphIndex,
      advanceWidth: advWidth,
      contourCount: contours.length,
      pointCount: contours.reduce((s, c) => s + c.length, 0),
      isPua,
    });
  }

  // Fallback mapping for uppercase ASCII A-Z when lowercase a-z glyph exists without explicit uppercase key
  for (let upper = 65; upper <= 90; upper++) {
    if (usedCodePoints.has(upper)) continue;
    const lowerChar = String.fromCharCode(upper + 32);
    const gIdx = keyToGlyphIdx.get(lowerChar);
    if (gIdx !== undefined) {
      usedCodePoints.add(upper);
      cmapPairs.push({ cp: upper, glyphIndex: gIdx });
    }
  }

  const numGlyphs = compiledGlyphs.length;
  let globalXMin = 0;
  let globalYMin = -240;
  let globalXMax = 760;
  let globalYMax = 760;
  let maxPoints = 8;
  let maxContours = 2;
  let maxAdvWidth = 620;

  for (const g of compiledGlyphs) {
    maxAdvWidth = Math.max(maxAdvWidth, g.advanceWidth);
    if (g.contours.length > 0) {
      globalXMin = Math.min(globalXMin, g.xMin);
      globalYMin = Math.min(globalYMin, g.yMin);
      globalXMax = Math.max(globalXMax, g.xMax);
      globalYMax = Math.max(globalYMax, g.yMax);
      maxContours = Math.max(maxContours, g.contours.length);
      maxPoints = Math.max(
        maxPoints,
        g.contours.reduce((s, c) => s + c.length, 0)
      );
    }
  }

  // Build glyf + loca (format 1: uint32 offsets)
  const glyfWriter = new BinaryWriter();
  const locaWriter = new BinaryWriter();
  for (const g of compiledGlyphs) {
    locaWriter.u32(glyfWriter.length);
    glyfWriter.bytes(g.encodedBytes);
  }
  locaWriter.u32(glyfWriter.length);

  // Ensure glyf non-empty
  if (glyfWriter.length === 0) glyfWriter.zeros(4);

  // Build hmtx
  const hmtxWriter = new BinaryWriter();
  for (const g of compiledGlyphs) {
    hmtxWriter.u16(g.advanceWidth);
    hmtxWriter.i16(g.lsb);
  }

  // Build head (checkSumAdjustment filled after assembling full sfnt)
  const headWriter = new BinaryWriter();
  headWriter.u32(0x00010000); // major.minor
  headWriter.u32(0x00010000); // fontRevision 1.0
  headWriter.u32(0); // checkSumAdjustment placeholder
  headWriter.u32(0x5f0f3cf5); // magicNumber
  headWriter.u16(0x000b); // flags
  headWriter.u16(1000); // unitsPerEm
  headWriter.u32(0);
  headWriter.u32(0xe2c75e00); // created
  headWriter.u32(0);
  headWriter.u32(0xe2c75e00); // modified
  headWriter.i16(globalXMin);
  headWriter.i16(globalYMin);
  headWriter.i16(globalXMax);
  headWriter.i16(globalYMax);
  headWriter.u16(0); // macStyle
  headWriter.u16(8); // lowestRecPPEM
  headWriter.i16(2); // fontDirectionHint
  headWriter.i16(1); // indexToLocFormat = 1 (long offsets)
  headWriter.i16(0); // glyphDataFormat

  // Build hhea (36 bytes)
  const hheaWriter = new BinaryWriter();
  hheaWriter.u32(0x00010000);
  hheaWriter.i16(760); // ascent
  hheaWriter.i16(-240); // descent
  hheaWriter.i16(120); // lineGap
  hheaWriter.u16(maxAdvWidth);
  hheaWriter.i16(globalXMin);
  hheaWriter.i16(0); // minRightSideBearing
  hheaWriter.i16(globalXMax);
  hheaWriter.i16(1); // caretSlopeRise
  hheaWriter.i16(0); // caretSlopeRun
  hheaWriter.i16(0); // caretOffset
  hheaWriter.i16(0);
  hheaWriter.i16(0);
  hheaWriter.i16(0);
  hheaWriter.i16(0);
  hheaWriter.i16(0); // metricDataFormat
  hheaWriter.u16(numGlyphs);

  // Build maxp (32 bytes, version 1.0)
  const maxpWriter = new BinaryWriter();
  maxpWriter.u32(0x00010000);
  maxpWriter.u16(numGlyphs);
  maxpWriter.u16(maxPoints);
  maxpWriter.u16(maxContours);
  maxpWriter.u16(0);
  maxpWriter.u16(0);
  maxpWriter.u16(2);
  maxpWriter.u16(0);
  maxpWriter.u16(0);
  maxpWriter.u16(0);
  maxpWriter.u16(0);
  maxpWriter.u16(0);
  maxpWriter.u16(0);
  maxpWriter.u16(0);
  maxpWriter.u16(0);

  // Build OS/2 (version 1, 86 bytes)
  const validCps = cmapPairs.map((p) => p.cp);
  const firstCharIndex = Math.min(...validCps);
  const lastCharIndex = Math.min(0xffff, Math.max(...validCps));
  const os2Writer = new BinaryWriter();
  os2Writer.u16(1); // version 1
  os2Writer.i16(Math.round(maxAdvWidth * 0.72)); // xAvgCharWidth
  os2Writer.u16(400); // usWeightClass
  os2Writer.u16(5); // usWidthClass
  os2Writer.u16(0); // fsType = installable
  os2Writer.i16(650);
  os2Writer.i16(600);
  os2Writer.i16(0);
  os2Writer.i16(140);
  os2Writer.i16(650);
  os2Writer.i16(600);
  os2Writer.i16(0);
  os2Writer.i16(480);
  os2Writer.i16(50);
  os2Writer.i16(260);
  os2Writer.i16(0);
  for (let i = 0; i < 10; i++) os2Writer.u8(0); // PANOSE
  os2Writer.u32(0x00000001); // ulUnicodeRange1 Basic Latin
  os2Writer.u32(0);
  os2Writer.u32(0);
  os2Writer.u32(0);
  os2Writer.ascii('CNLG');
  os2Writer.u16(0x0040); // fsSelection REGULAR
  os2Writer.u16(firstCharIndex);
  os2Writer.u16(lastCharIndex);
  os2Writer.i16(760); // sTypoAscender
  os2Writer.i16(-240); // sTypoDescender
  os2Writer.i16(120); // sTypoLineGap
  os2Writer.u16(820); // usWinAscent
  os2Writer.u16(260); // usWinDescent
  os2Writer.u32(0x00000001); // ulCodePageRange1
  os2Writer.u32(0);

  // Build post (version 3.0, 32 bytes)
  const postWriter = new BinaryWriter();
  postWriter.u32(0x00030000);
  postWriter.u32(0); // italicAngle
  postWriter.i16(-100); // underlinePosition
  postWriter.i16(50); // underlineThickness
  postWriter.u32(0); // isFixedPitch
  postWriter.u32(0);
  postWriter.u32(0);
  postWriter.u32(0);
  postWriter.u32(0);

  const tables: Array<{ tag: string; data: Uint8Array }> = [
    { tag: 'OS/2', data: os2Writer.toUint8Array() },
    { tag: 'cmap', data: buildCmapTable(cmapPairs) },
    { tag: 'glyf', data: glyfWriter.toUint8Array() },
    { tag: 'head', data: headWriter.toUint8Array() },
    { tag: 'hhea', data: hheaWriter.toUint8Array() },
    { tag: 'hmtx', data: hmtxWriter.toUint8Array() },
    { tag: 'loca', data: locaWriter.toUint8Array() },
    { tag: 'maxp', data: maxpWriter.toUint8Array() },
    { tag: 'name', data: buildNameTable(familyName) },
    { tag: 'post', data: postWriter.toUint8Array() },
  ].sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));

  const numTables = tables.length;
  const maxPow2 = Math.pow(2, Math.floor(Math.log2(numTables)));
  const searchRange = maxPow2 * 16;
  const entrySelector = Math.floor(Math.log2(maxPow2));
  const rangeShift = numTables * 16 - searchRange;

  const sfnt = new BinaryWriter();
  sfnt.u32(0x00010000);
  sfnt.u16(numTables);
  sfnt.u16(searchRange);
  sfnt.u16(entrySelector);
  sfnt.u16(rangeShift);

  let dataOffset = 12 + numTables * 16;
  let headOffsetInFile = 0;

  for (const t of tables) {
    if (t.tag === 'head') headOffsetInFile = dataOffset;
    sfnt.ascii(t.tag);
    sfnt.u32(calcTableChecksum(t.data));
    sfnt.u32(dataOffset);
    sfnt.u32(t.data.length);
    dataOffset += Math.ceil(t.data.length / 4) * 4;
  }

  for (const t of tables) {
    sfnt.bytes(t.data);
    sfnt.pad4();
  }

  const outBytes = sfnt.toUint8Array();
  const totalSum = calcTableChecksum(outBytes);
  const checkSumAdjustment = (0xb1b0afba - totalSum) >>> 0;
  const adjPos = headOffsetInFile + 8;
  outBytes[adjPos] = (checkSumAdjustment >>> 24) & 0xff;
  outBytes[adjPos + 1] = (checkSumAdjustment >>> 16) & 0xff;
  outBytes[adjPos + 2] = (checkSumAdjustment >>> 8) & 0xff;
  outBytes[adjPos + 3] = checkSumAdjustment & 0xff;

  const slug = (familyName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'conlang-script');
  return {
    bytes: outBytes,
    fileName: `${slug}.ttf`,
    familyName,
    glyphCount: numGlyphs,
    mappedCount: uiMappings.length,
    mappings: uiMappings,
  };
}
