import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_ROOT = path.resolve(__dirname, '../public/sprites');
const OUT_1X = path.join(OUT_ROOT, '1x');
const OUT_2X = path.join(OUT_ROOT, '2x');

const W = 71;
const H = 95;

type RGBA = [number, number, number, number];

function hex(h: string, a = 255): RGBA {
  const clean = h.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
    a,
  ];
}

function mix(c1: RGBA, c2: RGBA, t: number): RGBA {
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * t),
    Math.round(c1[1] + (c2[1] - c1[1]) * t),
    Math.round(c1[2] + (c2[2] - c1[2]) * t),
    Math.round(c1[3] + (c2[3] - c1[3]) * t),
  ];
}

interface ColorRamp {
  deep: RGBA;
  dark: RGBA;
  mid: RGBA;
  bright: RGBA;
  rim: RGBA;
  spec: RGBA;
}

function makeRamp(accentHex: string): ColorRamp {
  const base = hex(accentHex);
  const black: RGBA = [8, 8, 14, 255];
  const white: RGBA = [255, 255, 255, 255];
  return {
    deep: mix(base, black, 0.78),
    dark: mix(base, black, 0.52),
    mid: mix(base, black, 0.22),
    bright: base,
    rim: mix(base, white, 0.42),
    spec: mix(base, white, 0.85),
  };
}

// Crisp 3x5 pixel bitmap font (0-9, A-Z, +, -, !, ?)
const FONT_3X5: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '101', '101', '101'],
  N: ['110', '101', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '111', '001'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '101', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '+': ['000', '010', '111', '010', '000'],
  '-': ['000', '000', '111', '000', '000'],
  '!': ['010', '010', '010', '000', '010'],
  '?': ['110', '001', '010', '000', '010'],
  ' ': ['000', '000', '000', '000', '000'],
};

class PixelCanvas {
  public readonly w: number;
  public readonly h: number;
  public readonly data: Uint8Array;

  constructor(w = W, h = H) {
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h * 4);
  }

  set(x: number, y: number, c: RGBA): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const idx = (iy * this.w + ix) * 4;
    if (c[3] === 0) {
      this.data[idx] = 0;
      this.data[idx + 1] = 0;
      this.data[idx + 2] = 0;
      this.data[idx + 3] = 0;
      return;
    }
    this.data[idx] = c[0];
    this.data[idx + 1] = c[1];
    this.data[idx + 2] = c[2];
    this.data[idx + 3] = c[3];
  }

  get(x: number, y: number): RGBA {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return [0, 0, 0, 0];
    const idx = (iy * this.w + ix) * 4;
    return [
      this.data[idx],
      this.data[idx + 1],
      this.data[idx + 2],
      this.data[idx + 3],
    ];
  }

  fillRect(x: number, y: number, w: number, h: number, c: RGBA): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        this.set(xx, yy, c);
      }
    }
  }

  ditherRect(
    x: number,
    y: number,
    w: number,
    h: number,
    c1: RGBA,
    c2: RGBA,
    density = 0.5
  ): void {
    const bayer = [
      [0, 2],
      [3, 1],
    ];
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        const threshold = (bayer[yy & 1][xx & 1] + 0.5) / 4;
        this.set(xx, yy, density > threshold ? c2 : c1);
      }
    }
  }

  strokeRect(x: number, y: number, w: number, h: number, c: RGBA): void {
    for (let xx = x; xx < x + w; xx++) {
      this.set(xx, y, c);
      this.set(xx, y + h - 1, c);
    }
    for (let yy = y; yy < y + h; yy++) {
      this.set(x, yy, c);
      this.set(x + w - 1, yy, c);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: RGBA, thick = 1): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      if (thick <= 1) {
        this.set(ix0, iy0, c);
      } else {
        this.fillRect(ix0 - Math.floor(thick / 2), iy0 - Math.floor(thick / 2), thick, thick, c);
      }
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  fillEllipse(cx: number, cy: number, rx: number, ry: number, c: RGBA): void {
    for (let yy = Math.floor(cy - ry); yy <= Math.ceil(cy + ry); yy++) {
      for (let xx = Math.floor(cx - rx); xx <= Math.ceil(cx + rx); xx++) {
        const nx = (xx - cx) / rx;
        const ny = (yy - cy) / ry;
        if (nx * nx + ny * ny <= 1.0) {
          this.set(xx, yy, c);
        }
      }
    }
  }

  fillCircle(cx: number, cy: number, r: number, c: RGBA): void {
    this.fillEllipse(cx, cy, r, r, c);
  }

  strokeCircle(cx: number, cy: number, r: number, c: RGBA): void {
    for (let yy = Math.floor(cy - r - 1); yy <= Math.ceil(cy + r + 1); yy++) {
      for (let xx = Math.floor(cx - r - 1); xx <= Math.ceil(cx + r + 1); xx++) {
        const d = Math.hypot(xx - cx, yy - cy);
        if (Math.abs(d - r) <= 0.65) {
          this.set(xx, yy, c);
        }
      }
    }
  }

  fillPolygon(pts: Array<[number, number]>, c: RGBA): void {
    const ys = pts.map((p) => p[1]);
    const minY = Math.floor(Math.min(...ys));
    const maxY = Math.ceil(Math.max(...ys));
    for (let y = minY; y <= maxY; y++) {
      const nodes: number[] = [];
      let j = pts.length - 1;
      for (let i = 0; i < pts.length; i++) {
        const yi = pts[i][1];
        const yj = pts[j][1];
        if ((yi < y && yj >= y) || (yj < y && yi >= y)) {
          nodes.push(
            pts[i][0] + ((y - yi) / (yj - yi)) * (pts[j][0] - pts[i][0])
          );
        }
        j = i;
      }
      nodes.sort((a, b) => a - b);
      for (let i = 0; i < nodes.length - 1; i += 2) {
        for (let x = Math.round(nodes[i]); x <= Math.round(nodes[i + 1]); x++) {
          this.set(x, y, c);
        }
      }
    }
  }

  drawText3x5(x: number, y: number, text: string, c: RGBA): void {
    let cx = x;
    for (const ch of text.toUpperCase()) {
      const glyph = FONT_3X5[ch] ?? FONT_3X5[' '];
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 3; col++) {
          if (glyph[row][col] === '1') {
            this.set(cx + col, y + row, c);
          }
        }
      }
      cx += 4;
    }
  }

  autoOutline(
    x0: number,
    y0: number,
    w: number,
    h: number,
    bgColor: RGBA,
    outlineColor: RGBA = [5, 5, 10, 255]
  ): void {
    const toOutline: Array<[number, number]> = [];
    const isBg = (p: RGBA) =>
      p[3] === 0 ||
      (Math.abs(p[0] - bgColor[0]) < 14 &&
        Math.abs(p[1] - bgColor[1]) < 14 &&
        Math.abs(p[2] - bgColor[2]) < 14);

    for (let y = y0 + 1; y < y0 + h - 1; y++) {
      for (let x = x0 + 1; x < x0 + w - 1; x++) {
        if (!isBg(this.get(x, y))) continue;
        const n = [
          this.get(x - 1, y),
          this.get(x + 1, y),
          this.get(x, y - 1),
          this.get(x, y + 1),
        ];
        if (n.some((p) => !isBg(p))) {
          toOutline.push([x, y]);
        }
      }
    }
    for (const [ox, oy] of toOutline) {
      this.set(ox, oy, outlineColor);
    }
  }

  upscale2x(): PixelCanvas {
    const out = new PixelCanvas(this.w * 2, this.h * 2);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.get(x, y);
        out.set(x * 2, y * 2, c);
        out.set(x * 2 + 1, y * 2, c);
        out.set(x * 2, y * 2 + 1, c);
        out.set(x * 2 + 1, y * 2 + 1, c);
      }
    }
    return out;
  }

  toPNG(): Buffer {
    // Standard lossless RGBA PNG encoder using zlib
    const raw = Buffer.alloc((this.w * 4 + 1) * this.h);
    for (let y = 0; y < this.h; y++) {
      const rowStart = y * (this.w * 4 + 1);
      raw[rowStart] = 0; // filter type None
      raw.set(
        this.data.subarray(y * this.w * 4, (y + 1) * this.w * 4),
        rowStart + 1
      );
    }
    const idat = zlib.deflateSync(raw, { level: 9 });

    const makeChunk = (type: string, data: Buffer): Buffer => {
      const len = Buffer.alloc(4);
      len.writeUInt32BE(data.length, 0);
      const tBuf = Buffer.from(type, 'ascii');
      const crcBuf = Buffer.alloc(4);
      crcBuf.writeUInt32BE(crc32(Buffer.concat([tBuf, data])) >>> 0, 0);
      return Buffer.concat([len, tBuf, data, crcBuf]);
    };

    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.w, 0);
    ihdr.writeUInt32BE(this.h, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // RGBA
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    return Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      makeChunk('IHDR', ihdr),
      makeChunk('IDAT', idat),
      makeChunk('IEND', Buffer.alloc(0)),
    ]);
  }
}

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

// ==================== MAIN-DECK CARD TEMPLATE (69x93 inside 71x95) ====================
// Inner Art Frame: 33x69 centered at x=19..51, y=13..81
const ART_X = 19;
const ART_Y = 13;
const ART_W = 33;
const ART_H = 69;

interface MainCardDef {
  id: string;
  code: string;
  accent: string;
  draw: (c: PixelCanvas, r: ColorRamp) => void;
}

function drawMainCardBase(c: PixelCanvas, ramp: ColorRamp, code: string): RGBA {
  const cardBg = hex('#101018');
  const innerBg = mix(cardBg, ramp.deep, 0.45);
  const darkBevel = hex('#07070C');

  // 69x93 body at (1,1) with stepped pixel corners (1px transparent padding preserved!)
  c.fillRect(2, 1, 67, 93, ramp.bright);
  c.fillRect(1, 2, 69, 91, ramp.bright);
  // 2px neon stepped border -> inner fill at (3,3) 65x89
  c.fillRect(3, 3, 65, 89, darkBevel);
  c.fillRect(4, 4, 63, 87, cardBg);

  // Corner specular accents
  c.set(2, 2, ramp.spec);
  c.set(68, 2, ramp.spec);
  c.set(2, 92, ramp.spec);
  c.set(68, 92, ramp.spec);

  // Subtle dithered side rails flanking 33x69 inner frame
  c.ditherRect(5, 22, 12, 51, cardBg, ramp.deep, 0.28);
  c.ditherRect(54, 22, 12, 51, cardBg, ramp.deep, 0.28);

  // Inner 33x69 art frame (x=19..51, y=13..81) with 1px dark bevel & neon trim
  c.strokeRect(ART_X - 2, ART_Y - 2, ART_W + 4, ART_H + 4, ramp.dark);
  c.strokeRect(ART_X - 1, ART_Y - 1, ART_W + 2, ART_H + 2, darkBevel);
  c.ditherRect(ART_X, ART_Y, ART_W, ART_H, innerBg, ramp.deep, 0.35);

  // Symmetrical top-left & bottom-right corner indices (code + micro gem)
  c.drawText3x5(6, 7, code, ramp.rim);
  c.fillRect(6, 14, 5, 2, ramp.bright);
  c.set(7, 14, ramp.spec);

  const codeW = code.length * 4 - 1;
  c.drawText3x5(65 - codeW, 83, code, ramp.rim);
  c.fillRect(60, 79, 5, 2, ramp.bright);
  c.set(63, 79, ramp.spec);

  return innerBg;
}

const MAIN_CARDS: MainCardDef[] = [
  {
    id: 'BOMB',
    code: 'BM',
    accent: '#FF2A55',
    draw: (c, r) => {
      const cx = 35;
      const cy = 54;
      // Glow halo
      c.fillCircle(cx, cy, 14, r.deep);
      // Iron sphere shaded 4-tone
      c.fillCircle(cx, cy, 12, hex('#1C1E2C'));
      c.fillCircle(cx - 1, cy - 1, 10, hex('#2B3046'));
      c.fillCircle(cx - 3, cy - 3, 6, hex('#475569'));
      c.fillCircle(cx - 4, cy - 4, 2, hex('#E2E8F0'));
      c.strokeCircle(cx, cy, 12, r.bright);
      // Danger skull/X emblem
      c.line(cx - 4, cy + 1, cx + 4, cy + 7, r.bright, 2);
      c.line(cx + 4, cy + 1, cx - 4, cy + 7, r.bright, 2);
      // Cap + curved fuse
      c.fillRect(cx - 4, cy - 15, 8, 4, hex('#64748B'));
      c.fillRect(cx - 3, cy - 15, 6, 1, hex('#CBD5E1'));
      c.line(cx, cy - 16, cx + 6, cy - 24, hex('#CBD5E1'), 2);
      c.line(cx + 6, cy - 24, cx + 10, cy - 27, hex('#FF9900'), 2);
      // Multi-pixel spark burst
      c.fillCircle(cx + 10, cy - 28, 4, hex('#FF9900'));
      c.fillCircle(cx + 10, cy - 28, 2, hex('#FFF066'));
      c.set(cx + 10, cy - 28, hex('#FFFFFF'));
      c.set(cx + 14, cy - 31, hex('#FFF066'));
      c.set(cx + 6, cy - 32, hex('#FF2A55'));
      c.set(cx + 14, cy - 24, hex('#FF2A55'));
    },
  },
  {
    id: 'DEFUSE',
    code: 'DF',
    accent: '#00F0FF',
    draw: (c, r) => {
      // Snipped red & blue wires
      c.line(21, 30, 32, 30, hex('#FF2A55'), 2);
      c.line(39, 30, 49, 30, hex('#FF2A55'), 2);
      c.line(21, 37, 31, 37, hex('#39FF14'), 2);
      c.line(40, 37, 49, 37, hex('#39FF14'), 2);
      // Spark at snip
      c.fillCircle(35, 30, 3, hex('#FFF066'));
      c.set(35, 30, hex('#FFFFFF'));
      // Steel jaws
      c.fillPolygon([[30, 22], [35, 34], [32, 39], [27, 29]], hex('#94A3B8'));
      c.fillPolygon([[40, 22], [35, 34], [38, 39], [43, 29]], hex('#CBD5E1'));
      c.fillCircle(35, 39, 4, hex('#64748B'));
      c.fillCircle(35, 39, 2, r.spec);
      // Insulated neon cyan handles
      c.line(33, 42, 24, 72, r.bright, 4);
      c.line(37, 42, 46, 72, r.bright, 4);
      c.line(33, 44, 25, 70, r.rim, 1);
      c.line(37, 44, 45, 70, r.rim, 1);
    },
  },
  {
    id: 'MIRROR',
    code: 'MR',
    accent: '#00F0FF',
    draw: (c, r) => {
      // Faceted hexagonal prism shield
      const pts: Array<[number, number]> = [
        [35, 18],
        [48, 28],
        [48, 56],
        [35, 74],
        [22, 56],
        [22, 28],
      ];
      c.fillPolygon(pts, r.dark);
      c.fillPolygon(
        [[35, 22], [45, 30], [45, 54], [35, 70], [25, 54], [25, 30]],
        hex('#0B4A5A')
      );
      // Diagonal prism sheen bands
      c.line(25, 38, 43, 28, r.rim, 3);
      c.line(25, 50, 45, 38, r.spec, 2);
      c.line(27, 60, 44, 50, r.bright, 2);
      // Bright rim outline
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        c.line(a[0], a[1], b[0], b[1], r.bright, 2);
      }
    },
  },
  {
    id: 'DISABLE',
    code: 'DS',
    accent: '#00F0FF',
    draw: (c, r) => {
      // Circuit nodes left & right
      c.fillRect(21, 43, 6, 8, hex('#475569'));
      c.fillRect(44, 43, 6, 8, hex('#475569'));
      c.fillRect(21, 45, 4, 4, r.bright);
      c.fillRect(46, 45, 4, 4, r.bright);
      // Lightning bolt split in two
      c.fillPolygon([[39, 18], [29, 41], [37, 41], [33, 48], [41, 36], [35, 36]], r.bright);
      c.fillPolygon([[32, 52], [40, 52], [31, 76], [36, 56], [29, 56]], r.rim);
      // Crimson breaker slash
      c.line(22, 62, 48, 32, hex('#FF2A55'), 3);
      c.line(23, 62, 48, 33, hex('#FFF066'), 1);
    },
  },
  {
    id: 'SKIP',
    code: 'SK',
    accent: '#FF9900',
    draw: (c, r) => {
      // Twin fast-forward neon chevrons + stop bar
      c.fillPolygon([[21, 30], [32, 47], [21, 64], [25, 64], [36, 47], [25, 30]], r.bright);
      c.fillPolygon([[33, 30], [44, 47], [33, 64], [37, 64], [48, 47], [37, 30]], r.rim);
      c.fillRect(46, 26, 4, 42, hex('#FFFFFF'));
      c.fillRect(47, 28, 2, 38, r.bright);
    },
  },
  {
    id: 'BLOCK',
    code: 'BL',
    accent: '#FF9900',
    draw: (c, r) => {
      // Heavy riveted padlock
      c.strokeCircle(35, 36, 9, hex('#CBD5E1'));
      c.strokeCircle(35, 36, 8, hex('#94A3B8'));
      c.fillRect(23, 40, 25, 28, r.dark);
      c.fillRect(25, 42, 21, 24, r.bright);
      c.fillRect(27, 44, 17, 20, hex('#3A1E00'));
      // Rivets
      c.fillRect(26, 43, 2, 2, r.spec);
      c.fillRect(43, 43, 2, 2, r.spec);
      c.fillRect(26, 63, 2, 2, r.spec);
      c.fillRect(43, 63, 2, 2, r.spec);
      // Glowing keyhole
      c.fillCircle(35, 51, 3, hex('#FFF066'));
      c.fillPolygon([[33, 53], [37, 53], [38, 61], [32, 61]], hex('#FFF066'));
    },
  },
  {
    id: 'GRAB',
    code: 'GR',
    accent: '#FF9900',
    draw: (c, r) => {
      // Mechanical claw descending onto card
      c.fillRect(33, 15, 5, 16, hex('#94A3B8'));
      c.fillRect(27, 29, 17, 6, r.bright);
      // Pincers
      c.line(28, 35, 22, 48, r.bright, 3);
      c.line(22, 48, 28, 58, r.rim, 3);
      c.line(42, 35, 48, 48, r.bright, 3);
      c.line(48, 48, 42, 58, r.rim, 3);
      // Captured hidden card
      c.fillRect(28, 52, 15, 22, hex('#1E293B'));
      c.strokeRect(28, 52, 15, 22, hex('#FFFFFF'));
      c.drawText3x5(34, 60, '?', hex('#FF2A55'));
    },
  },
  {
    id: 'DONATION',
    code: 'DN',
    accent: '#FF9900',
    draw: (c, r) => {
      // Offered glowing card
      c.fillRect(28, 20, 16, 22, hex('#FFFFFF'));
      c.fillRect(30, 22, 12, 18, r.bright);
      c.fillRect(33, 27, 6, 8, hex('#FFF066'));
      // Outstretched cyber-gloved hand
      c.fillRect(20, 54, 10, 10, r.dark);
      c.fillRect(28, 52, 18, 9, r.rim);
      c.fillRect(42, 50, 7, 4, r.spec);
      c.fillRect(30, 61, 14, 3, r.bright);
    },
  },
  {
    id: 'REVEAL',
    code: 'RV',
    accent: '#D946EF',
    draw: (c, r) => {
      // Cybernetic eye with scan beams
      c.line(35, 18, 35, 28, r.rim, 2);
      c.line(35, 66, 35, 76, r.rim, 2);
      c.fillEllipse(35, 47, 14, 9, r.bright);
      c.fillEllipse(35, 47, 12, 7, hex('#20052B'));
      c.fillCircle(35, 47, 6, r.bright);
      c.fillCircle(35, 47, 3, hex('#09090D'));
      c.fillRect(33, 44, 2, 2, hex('#FFFFFF'));
      c.set(37, 49, r.spec);
    },
  },
  {
    id: 'SHUFFLE',
    code: 'SH',
    accent: '#D946EF',
    draw: (c, r) => {
      // Cascading deck fan
      for (let i = 0; i < 4; i++) {
        const x = 22 + i * 4;
        const y = 24 + i * 7;
        c.fillRect(x, y, 14, 20, i % 2 === 0 ? r.dark : hex('#1E1B4B'));
        c.strokeRect(x, y, 14, 20, i === 3 ? hex('#FFFFFF') : r.bright);
      }
      // Swirl arrows
      c.line(22, 62, 48, 34, r.spec, 2);
      c.line(22, 34, 48, 62, r.rim, 2);
    },
  },
  {
    id: 'REVERSE',
    code: 'RE',
    accent: '#D946EF',
    draw: (c, r) => {
      // Dual interlocking 3D pixel arrows
      c.fillRect(22, 34, 20, 6, r.bright);
      c.fillPolygon([[40, 26], [50, 37], [40, 48]], r.rim);
      c.fillRect(29, 54, 20, 6, r.bright);
      c.fillPolygon([[31, 46], [21, 57], [31, 68]], r.rim);
      c.fillRect(24, 35, 16, 2, r.spec);
      c.fillRect(31, 55, 16, 2, r.spec);
    },
  },
  {
    id: 'SEARCH',
    code: 'SR',
    accent: '#D946EF',
    draw: (c, r) => {
      // Mini deck stack behind
      c.fillRect(22, 24, 15, 22, hex('#1E293B'));
      c.strokeRect(22, 24, 15, 22, hex('#94A3B8'));
      // Magnifying glass lens
      c.fillCircle(37, 44, 10, r.bright);
      c.fillCircle(37, 44, 7, hex('#1F093D'));
      c.line(33, 40, 36, 40, hex('#FFFFFF'), 2);
      // Handle
      c.line(43, 52, 49, 70, r.rim, 4);
      c.line(43, 52, 49, 70, hex('#FFFFFF'), 1);
    },
  },
  {
    id: 'JUNKYARD',
    code: 'JK',
    accent: '#D946EF',
    draw: (c, r) => {
      // Crane hook + scrap cards
      c.line(35, 15, 35, 30, hex('#94A3B8'), 2);
      c.fillRect(31, 29, 9, 5, r.bright);
      c.line(39, 34, 39, 44, r.rim, 3);
      c.line(39, 44, 32, 48, r.spec, 3);
      c.line(32, 48, 29, 43, r.bright, 2);
      // Scrap pile at bottom
      c.fillRect(21, 64, 29, 12, hex('#334155'));
      c.fillRect(23, 58, 12, 10, r.dark);
      c.strokeRect(23, 58, 12, 10, r.bright);
      c.fillRect(36, 56, 12, 12, hex('#1E293B'));
      c.strokeRect(36, 56, 12, 12, hex('#FFFFFF'));
    },
  },
  {
    id: 'TIME_BOMB',
    code: 'TB',
    accent: '#FF5500',
    draw: (c, r) => {
      // Digital C4 satchel with 3-2-1 LED timer
      c.fillRect(23, 28, 25, 36, hex('#1E293B'));
      c.strokeRect(23, 28, 25, 36, r.bright);
      // Straps
      c.fillRect(23, 34, 25, 3, r.dark);
      c.fillRect(23, 55, 25, 3, r.dark);
      // Digital LED screen
      c.fillRect(26, 39, 19, 13, hex('#0A0810'));
      c.strokeRect(26, 39, 19, 13, r.rim);
      c.drawText3x5(29, 43, '0:03', hex('#FF2A55'));
      // Blinking antenna & wires
      c.line(35, 19, 35, 28, hex('#94A3B8'), 2);
      c.fillCircle(35, 18, 3, hex('#FF2A55'));
      c.set(34, 17, hex('#FFFFFF'));
      c.line(25, 64, 29, 71, hex('#00F0FF'), 2);
      c.line(45, 64, 41, 71, hex('#FFD700'), 2);
    },
  },
  {
    id: 'BURN',
    code: 'BN',
    accent: '#FF9900',
    draw: (c, r) => {
      // Scorching twin flames consuming a card
      c.fillRect(27, 46, 17, 24, hex('#1E1B2E'));
      c.strokeRect(27, 46, 17, 24, hex('#94A3B8'));
      // Outer flame
      c.fillPolygon([[35, 18], [47, 42], [44, 62], [35, 68], [26, 62], [23, 42]], hex('#FF5500'));
      // Mid flame
      c.fillPolygon([[35, 26], [43, 45], [40, 59], [35, 63], [30, 59], [27, 45]], r.bright);
      // Hot core
      c.fillPolygon([[35, 37], [39, 50], [35, 58], [31, 50]], hex('#FFF066'));
      // Embers
      c.fillRect(23, 24, 2, 2, hex('#FFF066'));
      c.fillRect(46, 28, 2, 2, hex('#FF9900'));
      c.fillRect(25, 34, 2, 2, hex('#FF2A55'));
    },
  },
  {
    id: 'SALVAGE',
    code: 'SV',
    accent: '#D946EF',
    draw: (c, r) => {
      // Glowing magnet pulling top fresh card from discard stack
      c.fillRect(24, 54, 23, 16, hex('#1E293B'));
      c.strokeRect(24, 54, 23, 16, hex('#64748B'));
      // Rising glowing card
      c.fillRect(28, 36, 15, 20, r.dark);
      c.strokeRect(28, 36, 15, 20, hex('#FFFFFF'));
      c.fillRect(32, 42, 7, 8, r.bright);
      // Upward retrieval beams
      c.fillPolygon([[35, 19], [43, 30], [27, 30]], r.rim);
      c.fillRect(33, 28, 5, 8, r.spec);
    },
  },
  {
    id: 'DRAW',
    code: '+1',
    accent: '#39FF14',
    draw: (c, r) => {
      c.fillRect(25, 28, 21, 34, r.dark);
      c.strokeRect(25, 28, 21, 34, r.bright);
      c.strokeRect(27, 30, 17, 30, r.rim);
      c.drawText3x5(32, 42, '+1', hex('#FFFFFF'));
    },
  },
  {
    id: 'DOUBLE_DRAW',
    code: '+2',
    accent: '#39FF14',
    draw: (c, r) => {
      c.fillRect(22, 23, 18, 28, r.deep);
      c.strokeRect(22, 23, 18, 28, r.bright);
      c.fillRect(30, 35, 19, 30, r.dark);
      c.strokeRect(30, 35, 19, 30, r.rim);
      c.drawText3x5(36, 48, '+2', hex('#FFFFFF'));
    },
  },
  {
    id: 'TRIPLE_DRAW',
    code: '+3',
    accent: '#39FF14',
    draw: (c, r) => {
      for (let i = 0; i < 3; i++) {
        const x = 21 + i * 5;
        const y = 21 + i * 9;
        c.fillRect(x, y, 17, 26, i === 2 ? r.dark : r.deep);
        c.strokeRect(x, y, 17, 26, i === 2 ? r.spec : r.bright);
      }
      c.drawText3x5(36, 50, '+3', hex('#FFFFFF'));
    },
  },
  {
    id: 'ULTRA_DRAW',
    code: '+4',
    accent: '#39FF14',
    draw: (c, r) => {
      for (let i = 0; i < 4; i++) {
        const x = 20 + i * 4;
        const y = 18 + i * 8;
        c.fillRect(x, y, 16, 24, i === 3 ? r.mid : r.deep);
        c.strokeRect(x, y, 16, 24, i === 3 ? hex('#FFF066') : r.bright);
      }
      c.drawText3x5(36, 52, '+4', hex('#FFFFFF'));
    },
  },
  {
    id: 'UNIVERSAL_DRAW',
    code: 'AL',
    accent: '#39FF14',
    draw: (c, r) => {
      c.strokeCircle(35, 47, 12, r.bright);
      c.fillCircle(35, 47, 7, r.dark);
      c.fillCircle(35, 47, 3, hex('#FFFFFF'));
      // 4 radiating mini cards
      const coords: Array<[number, number]> = [
        [32, 22],
        [32, 64],
        [20, 43],
        [45, 43],
      ];
      for (const [x, y] of coords) {
        c.fillRect(x, y, 6, 8, r.bright);
        c.strokeRect(x, y, 6, 8, hex('#FFFFFF'));
      }
    },
  },
  {
    id: 'RESET',
    code: 'RS',
    accent: '#F8FAFC',
    draw: (c, r) => {
      // Swirling vortex tornado
      c.strokeCircle(35, 47, 13, r.bright);
      c.strokeCircle(35, 47, 9, hex('#00F0FF'));
      c.strokeCircle(35, 47, 5, hex('#D946EF'));
      c.fillCircle(35, 47, 3, hex('#FF2A55'));
      c.fillPolygon([[23, 36], [31, 34], [27, 42]], hex('#00F0FF'));
      c.fillPolygon([[47, 58], [39, 60], [43, 52]], hex('#00F0FF'));
    },
  },
  {
    id: 'POWER_UP',
    code: 'PU',
    accent: '#FFD700',
    draw: (c, r) => {
      // Gold foil booster pack
      c.fillRect(24, 22, 23, 50, r.dark);
      c.fillRect(24, 22, 23, 6, r.bright);
      c.fillRect(24, 66, 23, 6, r.bright);
      c.strokeRect(24, 22, 23, 50, r.rim);
      // Star emblem
      c.fillPolygon([[35, 32], [38, 44], [44, 47], [38, 50], [35, 62], [32, 50], [26, 47], [32, 44]], hex('#FFF066'));
      c.fillCircle(35, 47, 3, hex('#FFFFFF'));
    },
  },
  {
    id: 'MEGA_PACK',
    code: 'MP',
    accent: '#FFD700',
    draw: (c, r) => {
      // Crowned polychrome mega pack
      c.fillPolygon([[23, 26], [27, 18], [31, 24], [35, 16], [39, 24], [43, 18], [47, 26]], hex('#FFFFFF'));
      c.fillRect(23, 26, 25, 48, hex('#3A1245'));
      c.ditherRect(25, 28, 21, 44, hex('#3A1245'), r.dark, 0.5);
      c.strokeRect(23, 26, 25, 48, r.bright);
      c.fillPolygon([[35, 34], [44, 50], [35, 66], [26, 50]], hex('#00F0FF'));
      c.fillPolygon([[35, 39], [40, 50], [35, 61], [30, 50]], hex('#FFFFFF'));
    },
  },
  {
    id: 'SUPPLY_DROP',
    code: 'SD',
    accent: '#FFD700',
    draw: (c, r) => {
      // Parachute + tactical gold crate
      c.fillEllipse(35, 28, 13, 7, r.bright);
      c.fillRect(22, 28, 27, 7, hex('#101018'));
      c.line(24, 29, 28, 48, hex('#CBD5E1'), 1);
      c.line(46, 29, 42, 48, hex('#CBD5E1'), 1);
      c.line(35, 29, 35, 48, hex('#CBD5E1'), 1);
      c.fillRect(24, 48, 23, 22, r.dark);
      c.strokeRect(24, 48, 23, 22, r.bright);
      c.fillRect(33, 52, 5, 14, hex('#39FF14'));
      c.fillRect(28, 57, 15, 4, hex('#39FF14'));
    },
  },
  {
    id: 'POWER_SIPHON',
    code: 'PS',
    accent: '#FFD700',
    draw: (c, r) => {
      // Siphon orb + energy stream + claw
      c.fillCircle(27, 28, 6, hex('#D946EF'));
      c.fillCircle(27, 28, 3, hex('#FFFFFF'));
      c.line(31, 33, 41, 56, r.bright, 3);
      c.line(31, 33, 41, 56, hex('#FF2A55'), 1);
      c.fillRect(35, 56, 14, 16, r.dark);
      c.strokeRect(35, 56, 14, 16, r.bright);
      c.fillCircle(42, 64, 4, hex('#FFF066'));
    },
  },
];

// ==================== 24 FULL-BLEED POWER-UP ("JOKER") CARDS (69x93 inside 71x95) ====================
interface PowerUpDef {
  id: string;
  rarity: 'COMMON' | 'UNCOMMON' | 'RARE';
  accent: string;
  badge: string;
  draw: (c: PixelCanvas, r: ColorRamp) => void;
}

const RARITY_FRAME: Record<'COMMON' | 'UNCOMMON' | 'RARE', { border: string; bg: string; gem: string }> = {
  COMMON: { border: '#38BDF8', bg: '#0E1C28', gem: '#00F0FF' },
  UNCOMMON: { border: '#D946EF', bg: '#1D0E2B', gem: '#39FF14' },
  RARE: { border: '#FFD700', bg: '#271706', gem: '#FF2A55' },
};

function drawPowerUpBase(c: PixelCanvas, rarity: 'COMMON' | 'UNCOMMON' | 'RARE', badge: string): RGBA {
  const rf = RARITY_FRAME[rarity];
  const border = hex(rf.border);
  const bg = hex(rf.bg);
  const dark = mix(bg, hex('#05050A'), 0.55);
  const gem = hex(rf.gem);

  // Full-bleed 69x93 body inside 71x95
  c.fillRect(2, 1, 67, 93, border);
  c.fillRect(1, 2, 69, 91, border);
  c.fillRect(3, 3, 65, 89, hex('#06060B'));
  c.ditherRect(4, 4, 63, 87, bg, dark, 0.45);

  // Ornate inner filigree corners + rarity gems
  c.strokeRect(6, 6, 59, 83, mix(border, hex('#000000'), 0.4));
  const corners: Array<[number, number]> = [
    [6, 6],
    [61, 6],
    [6, 85],
    [61, 85],
  ];
  for (const [gx, gy] of corners) {
    c.fillRect(gx, gy, 4, 4, gem);
    c.set(gx + 1, gy + 1, hex('#FFFFFF'));
  }

  // Bottom title plate
  c.fillRect(9, 77, 53, 9, hex('#09090E'));
  c.strokeRect(9, 77, 53, 9, border);
  const tx = Math.floor(35 - (badge.length * 4 - 1) / 2);
  c.drawText3x5(tx, 79, badge, hex('#FFFFFF'));

  return bg;
}

const POWER_UPS: PowerUpDef[] = [
  {
    id: 'BLAST_VEST', rarity: 'RARE', accent: '#FF2A55', badge: 'VEST',
    draw: (c, r) => {
      c.fillRect(20, 20, 10, 12, r.bright);
      c.fillRect(41, 20, 10, 12, r.bright);
      c.fillRect(17, 30, 37, 38, hex('#334155'));
      c.fillRect(20, 33, 31, 32, r.bright);
      c.fillRect(26, 38, 19, 22, hex('#1E293B'));
      c.fillPolygon([[35, 41], [41, 49], [35, 57], [29, 49]], hex('#FFF066'));
    },
  },
  {
    id: 'BOMB_RADAR', rarity: 'RARE', accent: '#FF2A55', badge: 'RADAR',
    draw: (c, r) => {
      c.fillCircle(35, 44, 21, hex('#1E0710'));
      c.strokeCircle(35, 44, 21, r.bright);
      c.strokeCircle(35, 44, 14, r.dark);
      c.strokeCircle(35, 44, 7, r.dark);
      c.line(15, 44, 55, 44, r.dark, 1);
      c.line(35, 24, 35, 64, r.dark, 1);
      c.line(35, 44, 49, 32, hex('#39FF14'), 2);
      c.fillCircle(45, 36, 4, hex('#FF2A55'));
      c.fillCircle(45, 36, 2, hex('#FFF066'));
    },
  },
  {
    id: 'KEVLAR_POCKET', rarity: 'COMMON', accent: '#00F0FF', badge: 'KEVLAR',
    draw: (c, r) => {
      c.fillRect(18, 22, 35, 44, hex('#0E2E3B'));
      c.strokeRect(18, 22, 35, 44, r.bright);
      c.fillRect(18, 22, 35, 9, r.bright);
      c.fillPolygon([[35, 36], [46, 44], [42, 58], [35, 62], [28, 58], [24, 44]], hex('#FFFFFF'));
      c.fillPolygon([[35, 40], [42, 46], [39, 55], [35, 58], [31, 55], [28, 46]], r.bright);
    },
  },
  {
    id: 'AUTO_DEFLECTOR', rarity: 'UNCOMMON', accent: '#00F0FF', badge: 'DEFLECT',
    draw: (c, r) => {
      c.line(14, 44, 32, 44, hex('#FF9900'), 4);
      c.fillRect(33, 18, 6, 52, r.bright);
      c.fillRect(35, 20, 2, 48, hex('#FFFFFF'));
      c.line(39, 44, 56, 30, hex('#39FF14'), 4);
      c.fillPolygon([[52, 24], [60, 27], [56, 36]], hex('#39FF14'));
    },
  },
  {
    id: 'CARD_SHARK', rarity: 'COMMON', accent: '#D946EF', badge: 'SHARK',
    draw: (c, r) => {
      c.fillPolygon([[35, 16], [52, 52], [18, 52]], r.bright);
      c.fillPolygon([[35, 22], [47, 50], [23, 50]], r.dark);
      c.fillRect(14, 52, 43, 8, hex('#00F0FF'));
      c.fillCircle(41, 39, 3, hex('#FFFFFF'));
      c.set(42, 39, hex('#09090D'));
    },
  },
  {
    id: 'SCAVENGER', rarity: 'COMMON', accent: '#39FF14', badge: 'SCAV',
    draw: (c, r) => {
      c.fillRect(18, 22, 18, 26, r.dark);
      c.strokeRect(18, 22, 18, 26, r.bright);
      c.fillRect(34, 30, 19, 28, hex('#0C2E12'));
      c.strokeRect(34, 30, 19, 28, hex('#FFFFFF'));
      c.fillCircle(35, 58, 9, r.bright);
      c.fillCircle(35, 58, 4, hex('#FFF066'));
    },
  },
  {
    id: 'RESET_ANCHOR', rarity: 'UNCOMMON', accent: '#F8FAFC', badge: 'ANCHOR',
    draw: (c, r) => {
      c.strokeCircle(35, 24, 5, r.bright);
      c.fillRect(33, 29, 5, 34, r.bright);
      c.fillRect(21, 35, 29, 5, hex('#00F0FF'));
      c.line(18, 52, 35, 65, r.bright, 4);
      c.line(52, 52, 35, 65, r.bright, 4);
    },
  },
  {
    id: 'QUICK_DRAW', rarity: 'UNCOMMON', accent: '#39FF14', badge: 'Q-DRAW',
    draw: (c, r) => {
      // Speed-fanned dual neon cards with lightning trail
      c.fillRect(16, 26, 18, 28, r.dark);
      c.strokeRect(16, 26, 18, 28, r.bright);
      c.fillRect(34, 22, 20, 32, hex('#0E3A12'));
      c.strokeRect(34, 22, 20, 32, hex('#FFFFFF'));
      c.fillPolygon([[28, 56], [42, 34], [38, 44], [49, 44], [33, 66], [37, 56]], hex('#FFF066'));
    },
  },
  {
    id: 'CHAIN_REACTION', rarity: 'RARE', accent: '#FF9900', badge: 'CHAIN',
    draw: (c, r) => {
      c.strokeRect(14, 34, 18, 20, r.bright);
      c.strokeRect(15, 35, 16, 18, r.rim);
      c.strokeRect(39, 34, 18, 20, r.bright);
      c.strokeRect(40, 35, 16, 18, r.rim);
      c.fillRect(28, 41, 15, 6, hex('#FFF066'));
    },
  },
  {
    id: 'UNBREAKABLE_PRISM', rarity: 'UNCOMMON', accent: '#00F0FF', badge: 'PRISM',
    draw: (c, r) => {
      c.fillPolygon([[35, 16], [54, 44], [35, 70], [16, 44]], r.bright);
      c.fillPolygon([[35, 24], [46, 44], [35, 62], [24, 44]], hex('#FFFFFF'));
      c.fillPolygon([[35, 32], [41, 44], [35, 54], [29, 44]], hex('#D946EF'));
    },
  },
  {
    id: 'SHORT_FUSE', rarity: 'UNCOMMON', accent: '#FF9900', badge: 'S-FUSE',
    draw: (c, r) => {
      // Short sizzling fuse bomb with dramatic spark flare
      c.fillCircle(35, 50, 15, hex('#1E293B'));
      c.strokeCircle(35, 50, 15, hex('#FF2A55'));
      c.fillCircle(31, 46, 4, hex('#64748B'));
      c.fillRect(31, 32, 9, 4, hex('#94A3B8'));
      c.line(35, 32, 39, 24, hex('#FFF066'), 2);
      c.fillCircle(41, 22, 7, r.bright);
      c.fillCircle(41, 22, 4, hex('#FFF066'));
      c.fillCircle(41, 22, 2, hex('#FFFFFF'));
    },
  },
  {
    id: 'REVERSE_ENGINE', rarity: 'COMMON', accent: '#D946EF', badge: 'REV-ENG',
    draw: (c, r) => {
      c.fillCircle(35, 44, 18, r.dark);
      c.strokeCircle(35, 44, 18, r.bright);
      c.fillCircle(35, 44, 9, hex('#09090D'));
      c.fillCircle(35, 44, 5, hex('#00F0FF'));
      c.fillRect(32, 20, 7, 8, hex('#FFFFFF'));
      c.fillRect(32, 60, 7, 8, hex('#FFFFFF'));
      c.fillRect(12, 41, 8, 7, hex('#FFFFFF'));
      c.fillRect(51, 41, 8, 7, hex('#FFFFFF'));
    },
  },
  {
    id: 'OVERCLOCK', rarity: 'RARE', accent: '#FFD700', badge: 'OCLOCK',
    draw: (c, r) => {
      c.fillCircle(35, 44, 20, hex('#1F1603'));
      c.strokeCircle(35, 44, 20, r.bright);
      c.strokeCircle(35, 44, 18, r.rim);
      c.line(35, 44, 35, 29, hex('#FF2A55'), 3);
      c.line(35, 44, 48, 44, hex('#FFFFFF'), 3);
      c.fillCircle(35, 44, 3, r.spec);
    },
  },
  {
    id: 'MIMIC', rarity: 'RARE', accent: '#FFD700', badge: 'MIMIC',
    draw: (c, r) => {
      // Balatro Blueprint style twin cards
      c.fillRect(14, 22, 20, 44, hex('#0A2A3B'));
      c.strokeRect(14, 22, 20, 44, hex('#00F0FF'));
      c.fillRect(37, 22, 20, 44, r.dark);
      c.strokeRect(37, 22, 20, 44, r.bright);
      c.fillPolygon([[28, 44], [38, 36], [38, 52]], hex('#FFFFFF'));
      c.fillCircle(24, 36, 4, hex('#00F0FF'));
      c.fillCircle(47, 36, 4, r.bright);
    },
  },
  {
    id: 'GLASS_CANNON', rarity: 'RARE', accent: '#FF9900', badge: 'CANNON',
    draw: (c, r) => {
      c.fillRect(14, 34, 32, 16, hex('#B8FBFF'));
      c.fillRect(16, 37, 28, 10, r.bright);
      c.fillCircle(51, 42, 9, hex('#FF2A55'));
      c.fillCircle(53, 42, 5, hex('#FFF066'));
      c.fillCircle(26, 56, 7, hex('#CBD5E1'));
    },
  },
  {
    id: 'BOMB_MAGNET', rarity: 'UNCOMMON', accent: '#FF2A55', badge: 'MAGNET',
    draw: (c, r) => {
      c.fillRect(18, 22, 10, 34, r.bright);
      c.fillRect(43, 22, 10, 34, r.bright);
      c.fillRect(18, 50, 35, 12, r.bright);
      c.fillRect(18, 22, 10, 8, hex('#FFFFFF'));
      c.fillRect(43, 22, 10, 8, hex('#FFFFFF'));
      c.fillCircle(35, 32, 5, hex('#FFF066'));
    },
  },
  {
    id: 'POCKET_SAND', rarity: 'COMMON', accent: '#FF9900', badge: 'SAND',
    draw: (c, r) => {
      c.fillPolygon([[14, 64], [35, 42], [57, 64]], r.bright);
      c.fillPolygon([[22, 64], [35, 48], [49, 64]], hex('#FDE047'));
      const grains: Array<[number, number]> = [
        [24, 34], [32, 26], [42, 32], [28, 40], [46, 24], [36, 18], [50, 38],
      ];
      for (const [gx, gy] of grains) {
        c.fillRect(gx, gy, 4, 4, hex('#FFF066'));
      }
    },
  },
  {
    id: 'SECOND_WIND', rarity: 'RARE', accent: '#39FF14', badge: '2NDWND',
    draw: (c, r) => {
      c.fillRect(14, 28, 34, 6, r.bright);
      c.fillCircle(48, 26, 5, hex('#FFFFFF'));
      c.fillRect(20, 42, 36, 6, r.rim);
      c.fillCircle(56, 40, 4, hex('#FFFFFF'));
      c.fillRect(16, 56, 30, 6, hex('#00F0FF'));
    },
  },
  {
    id: 'TAX_COLLECTOR', rarity: 'UNCOMMON', accent: '#FFD700', badge: 'TAX',
    draw: (c, r) => {
      c.fillCircle(35, 44, 19, r.bright);
      c.fillCircle(35, 44, 14, r.dark);
      c.fillRect(33, 28, 5, 32, hex('#FFF066'));
      c.fillRect(26, 35, 19, 4, hex('#FFF066'));
      c.fillRect(26, 48, 19, 4, hex('#FFF066'));
    },
  },
  {
    id: 'SILENCER', rarity: 'RARE', accent: '#00F0FF', badge: 'SILENCE',
    draw: (c, r) => {
      c.fillRect(14, 36, 43, 16, hex('#1E293B'));
      c.strokeRect(14, 36, 43, 16, r.bright);
      for (let i = 0; i < 4; i++) {
        c.fillRect(20 + i * 9, 40, 4, 8, hex('#FFFFFF'));
      }
      c.line(18, 60, 52, 26, hex('#FF2A55'), 3);
    },
  },
  {
    id: 'PHANTOM_SHROUD', rarity: 'COMMON', accent: '#D946EF', badge: 'SHROUD',
    draw: (c, r) => {
      c.fillCircle(35, 36, 16, r.dark);
      c.fillRect(19, 36, 33, 28, r.dark);
      c.strokeCircle(35, 36, 16, r.bright);
      c.fillRect(26, 34, 5, 6, hex('#FFFFFF'));
      c.fillRect(40, 34, 5, 6, hex('#FFFFFF'));
      c.fillRect(19, 60, 6, 8, r.bright);
      c.fillRect(32, 60, 7, 8, r.bright);
      c.fillRect(46, 60, 6, 8, r.bright);
    },
  },
  {
    id: 'VAMPIRE_DECK', rarity: 'UNCOMMON', accent: '#FF2A55', badge: 'VAMPIRE',
    draw: (c, r) => {
      c.fillRect(18, 20, 35, 48, hex('#1F0710'));
      c.strokeRect(18, 20, 35, 48, r.bright);
      c.fillPolygon([[24, 30], [32, 30], [28, 54]], hex('#FFFFFF'));
      c.fillPolygon([[39, 30], [47, 30], [43, 54]], hex('#FFFFFF'));
      c.fillCircle(28, 56, 3, r.bright);
      c.fillCircle(43, 56, 3, r.bright);
    },
  },
  {
    id: 'BYPASS_CHIP', rarity: 'COMMON', accent: '#00F0FF', badge: 'BYPASS',
    draw: (c, r) => {
      c.fillRect(22, 28, 27, 32, hex('#0B2D3A'));
      c.strokeRect(22, 28, 27, 32, r.bright);
      for (let i = 0; i < 3; i++) {
        c.fillRect(26 + i * 8, 21, 3, 7, hex('#FFD700'));
        c.fillRect(26 + i * 8, 60, 3, 7, hex('#FFD700'));
        c.fillRect(15, 33 + i * 9, 7, 3, hex('#FFD700'));
        c.fillRect(49, 33 + i * 9, 7, 3, hex('#FFD700'));
      }
      c.fillRect(31, 39, 9, 10, hex('#39FF14'));
    },
  },
  {
    id: 'CHAOS_CORE', rarity: 'RARE', accent: '#FFD700', badge: 'CORE',
    draw: (c, r) => {
      c.strokeCircle(35, 44, 20, hex('#D946EF'));
      c.strokeCircle(35, 44, 14, hex('#00F0FF'));
      c.fillCircle(35, 44, 9, r.bright);
      c.fillCircle(35, 44, 4, hex('#FFFFFF'));
      c.fillRect(33, 16, 5, 8, r.bright);
      c.fillRect(33, 64, 5, 8, r.bright);
      c.fillRect(10, 42, 8, 5, r.bright);
      c.fillRect(53, 42, 8, 5, r.bright);
    },
  },
  // ==================== 25 NEW v4.0 POWER-UPS (#25-#49) ====================
  {
    id: 'CHRONO_LOCK', rarity: 'RARE', accent: '#00F0FF', badge: 'CHRN',
    draw: (c, r) => {
      c.fillCircle(35, 44, 18, r.dark);
      c.strokeCircle(35, 44, 18, r.bright);
      c.strokeCircle(35, 44, 14, hex('#FFFFFF'));
      c.line(35, 44, 35, 32, r.spec, 3);
      c.line(35, 44, 45, 44, hex('#FFD700'), 2);
      c.fillRect(31, 20, 9, 5, r.bright);
    },
  },
  {
    id: 'SHORT_WICK', rarity: 'UNCOMMON', accent: '#FF5500', badge: 'WICK',
    draw: (c, r) => {
      c.fillCircle(35, 50, 14, hex('#1E293B'));
      c.strokeCircle(35, 50, 14, r.bright);
      c.line(35, 36, 42, 24, hex('#F8FAFC'), 3);
      c.fillCircle(44, 22, 6, hex('#FF2A55'));
      c.fillCircle(44, 22, 3, hex('#FFF066'));
      c.drawText3x5(31, 48, '02', hex('#FF5500'));
    },
  },
  {
    id: 'STASIS_FIELD', rarity: 'RARE', accent: '#38BDF8', badge: 'STAS',
    draw: (c, r) => {
      c.fillPolygon([[35, 18], [54, 32], [54, 56], [35, 70], [16, 56], [16, 32]], r.deep);
      c.strokeCircle(35, 44, 16, r.bright);
      c.line(23, 44, 47, 44, hex('#FFFFFF'), 2);
      c.line(35, 32, 35, 56, hex('#FFFFFF'), 2);
      c.fillCircle(35, 44, 5, r.spec);
    },
  },
  {
    id: 'TIME_THIEF', rarity: 'RARE', accent: '#D946EF', badge: 'THIF',
    draw: (c, r) => {
      c.fillPolygon([[20, 22], [50, 22], [35, 44]], r.bright);
      c.fillPolygon([[20, 66], [50, 66], [35, 44]], r.dark);
      c.fillRect(18, 20, 34, 4, hex('#FFFFFF'));
      c.fillRect(18, 64, 34, 4, hex('#FFFFFF'));
      c.fillCircle(35, 44, 4, hex('#FF5500'));
    },
  },
  {
    id: 'ADRENALINE', rarity: 'COMMON', accent: '#39FF14', badge: 'ADRN',
    draw: (c, r) => {
      c.line(18, 56, 52, 24, r.bright, 6);
      c.line(22, 52, 48, 28, hex('#FFFFFF'), 2);
      c.fillRect(46, 20, 10, 6, hex('#FF2A55'));
      c.line(14, 60, 22, 52, hex('#94A3B8'), 2);
    },
  },
  {
    id: 'PARADOX', rarity: 'UNCOMMON', accent: '#A855F7', badge: 'PRDX',
    draw: (c, r) => {
      c.strokeCircle(27, 44, 11, r.bright);
      c.strokeCircle(43, 44, 11, hex('#00F0FF'));
      c.fillCircle(35, 44, 5, hex('#FFFFFF'));
    },
  },
  {
    id: 'BOMB_FACTORY', rarity: 'RARE', accent: '#FF2A55', badge: 'FACT',
    draw: (c, r) => {
      c.fillRect(16, 40, 38, 24, hex('#334155'));
      c.strokeRect(16, 40, 38, 24, r.bright);
      c.fillRect(20, 22, 9, 18, hex('#475569'));
      c.fillRect(33, 26, 9, 14, hex('#475569'));
      c.fillCircle(24, 18, 4, r.bright);
      c.fillCircle(35, 52, 7, hex('#FF2A55'));
      c.fillCircle(35, 52, 3, hex('#FFF066'));
    },
  },
  {
    id: 'DEMOLITIONIST', rarity: 'RARE', accent: '#FF5500', badge: 'DEMO',
    draw: (c, r) => {
      c.fillCircle(35, 46, 16, r.dark);
      c.strokeCircle(35, 46, 16, r.bright);
      c.line(23, 34, 47, 58, hex('#FF2A55'), 4);
      c.line(47, 34, 23, 58, hex('#FF2A55'), 4);
      c.fillCircle(35, 46, 5, hex('#FFF066'));
    },
  },
  {
    id: 'BLAST_SHIELD', rarity: 'UNCOMMON', accent: '#00F0FF', badge: 'BSHD',
    draw: (c, r) => {
      c.fillPolygon([[18, 22], [52, 22], [50, 50], [35, 68], [20, 50]], r.dark);
      c.fillPolygon([[23, 27], [47, 27], [45, 48], [35, 61], [25, 48]], r.bright);
      c.fillCircle(35, 43, 6, hex('#FFFFFF'));
    },
  },
  {
    id: 'DOUBLE_BARREL', rarity: 'RARE', accent: '#FF2A55', badge: '2BRL',
    draw: (c, r) => {
      c.fillCircle(25, 46, 11, hex('#1E293B'));
      c.strokeCircle(25, 46, 11, r.bright);
      c.fillCircle(45, 46, 11, hex('#1E293B'));
      c.strokeCircle(45, 46, 11, r.bright);
      c.fillCircle(25, 46, 5, hex('#FF5500'));
      c.fillCircle(45, 46, 5, hex('#FF5500'));
      c.fillRect(20, 26, 30, 6, hex('#94A3B8'));
    },
  },
  {
    id: 'VOLATILE_CORE', rarity: 'UNCOMMON', accent: '#FF9900', badge: 'VOLT',
    draw: (c, r) => {
      c.fillCircle(35, 44, 15, r.dark);
      c.strokeCircle(35, 44, 18, r.bright);
      c.fillCircle(35, 44, 8, hex('#FFF066'));
      c.fillRect(33, 18, 4, 8, hex('#FF2A55'));
      c.fillRect(33, 62, 4, 8, hex('#FF2A55'));
      c.fillRect(10, 42, 8, 4, hex('#FF2A55'));
      c.fillRect(52, 42, 8, 4, hex('#FF2A55'));
    },
  },
  {
    id: 'WIRE_CUTTER', rarity: 'UNCOMMON', accent: '#39FF14', badge: 'WIRE',
    draw: (c, r) => {
      c.line(22, 62, 44, 24, r.bright, 4);
      c.line(48, 62, 26, 24, r.rim, 4);
      c.fillCircle(35, 44, 5, hex('#FFFFFF'));
      c.line(18, 28, 52, 28, hex('#FF2A55'), 2);
    },
  },
  {
    id: 'INSURANCE', rarity: 'COMMON', accent: '#38BDF8', badge: 'INSR',
    draw: (c, r) => {
      c.fillRect(21, 22, 29, 44, hex('#1E293B'));
      c.strokeRect(21, 22, 29, 44, r.bright);
      c.fillRect(26, 30, 19, 4, r.spec);
      c.fillRect(26, 38, 19, 4, r.rim);
      c.fillCircle(42, 54, 7, hex('#FFD700'));
    },
  },
  {
    id: 'BOUNTY_HUNTER', rarity: 'UNCOMMON', accent: '#FFD700', badge: 'BNTY',
    draw: (c, r) => {
      c.strokeCircle(35, 44, 16, r.bright);
      c.strokeCircle(35, 44, 9, hex('#FF2A55'));
      c.line(35, 22, 35, 66, r.rim, 2);
      c.line(13, 44, 57, 44, r.rim, 2);
      c.fillCircle(35, 44, 3, hex('#FFFFFF'));
    },
  },
  {
    id: 'MAGNETIC_GLOVES', rarity: 'UNCOMMON', accent: '#FF2A55', badge: 'MGLV',
    draw: (c, r) => {
      c.fillRect(20, 26, 8, 28, r.bright);
      c.fillRect(42, 26, 8, 28, hex('#00F0FF'));
      c.fillRect(20, 50, 30, 10, hex('#475569'));
      c.fillRect(20, 22, 8, 6, hex('#FFFFFF'));
      c.fillRect(42, 22, 8, 6, hex('#FFFFFF'));
    },
  },
  {
    id: 'SABOTEUR', rarity: 'COMMON', accent: '#FF9900', badge: 'SABO',
    draw: (c, r) => {
      c.line(20, 60, 50, 26, r.bright, 6);
      c.fillCircle(49, 27, 8, r.rim);
      c.fillCircle(49, 27, 4, hex('#0D0D14'));
      c.fillRect(16, 56, 10, 8, hex('#94A3B8'));
    },
  },
  {
    id: 'SMOKE_SCREEN', rarity: 'COMMON', accent: '#94A3B8', badge: 'SMOK',
    draw: (c, r) => {
      c.fillCircle(26, 48, 11, r.dark);
      c.fillCircle(44, 48, 11, r.dark);
      c.fillCircle(35, 38, 13, r.bright);
      c.fillCircle(35, 46, 9, hex('#E2E8F0'));
    },
  },
  {
    id: 'HASTE_BOOTS', rarity: 'COMMON', accent: '#39FF14', badge: 'HAST',
    draw: (c, r) => {
      c.fillRect(22, 28, 16, 26, r.dark);
      c.fillRect(22, 48, 28, 12, r.bright);
      c.strokeRect(22, 28, 16, 26, r.spec);
      c.fillPolygon([[14, 34], [22, 30], [22, 42]], hex('#FFF066'));
    },
  },
  {
    id: 'LUCKY_SEVEN', rarity: 'COMMON', accent: '#FFD700', badge: 'LKY7',
    draw: (c, r) => {
      c.fillRect(19, 22, 33, 44, hex('#1E1B2E'));
      c.strokeRect(19, 22, 33, 44, r.bright);
      c.fillRect(25, 29, 21, 6, hex('#FFF066'));
      c.line(43, 33, 30, 58, hex('#FFF066'), 5);
    },
  },
  {
    id: 'MINIMALIST', rarity: 'RARE', accent: '#F8FAFC', badge: 'MINI',
    draw: (c, r) => {
      c.strokeRect(22, 24, 27, 40, hex('#FFFFFF'));
      c.fillPolygon([[35, 30], [45, 44], [35, 58], [25, 44]], hex('#00F0FF'));
      c.fillCircle(35, 44, 4, hex('#FFFFFF'));
    },
  },
  {
    id: 'CARD_COUNTER', rarity: 'UNCOMMON', accent: '#00F0FF', badge: 'CCNT',
    draw: (c, r) => {
      c.fillRect(16, 34, 17, 14, r.dark);
      c.fillRect(38, 34, 17, 14, r.dark);
      c.strokeRect(16, 34, 17, 14, r.bright);
      c.strokeRect(38, 34, 17, 14, r.bright);
      c.fillRect(33, 39, 5, 4, hex('#FFFFFF'));
      c.fillRect(21, 39, 7, 4, hex('#39FF14'));
      c.fillRect(43, 39, 7, 4, hex('#FF2A55'));
    },
  },
  {
    id: 'SLEIGHT_OF_HAND', rarity: 'UNCOMMON', accent: '#D946EF', badge: 'SLGT',
    draw: (c, r) => {
      c.fillRect(18, 24, 16, 24, r.dark);
      c.strokeRect(18, 24, 16, 24, r.bright);
      c.fillRect(36, 40, 16, 24, hex('#1E293B'));
      c.strokeRect(36, 40, 16, 24, hex('#FFFFFF'));
      c.line(35, 28, 48, 36, hex('#FFF066'), 2);
      c.line(22, 52, 35, 60, hex('#00F0FF'), 2);
    },
  },
  {
    id: 'ECHO_CHAMBER', rarity: 'RARE', accent: '#38BDF8', badge: 'ECHO',
    draw: (c, r) => {
      c.strokeCircle(35, 44, 20, r.dark);
      c.strokeCircle(35, 44, 14, r.bright);
      c.strokeCircle(35, 44, 8, hex('#FFFFFF'));
      c.fillCircle(35, 44, 4, hex('#D946EF'));
    },
  },
  {
    id: 'RECYCLER', rarity: 'COMMON', accent: '#39FF14', badge: 'RECY',
    draw: (c, r) => {
      c.strokeCircle(35, 44, 15, r.bright);
      c.fillPolygon([[35, 22], [43, 32], [27, 32]], r.spec);
      c.fillPolygon([[50, 52], [40, 58], [40, 44]], r.rim);
      c.fillPolygon([[20, 52], [30, 58], [30, 44]], r.rim);
    },
  },
  {
    id: 'FORTIFY', rarity: 'RARE', accent: '#FFD700', badge: 'FORT',
    draw: (c, r) => {
      // Reinforced glowing pixel fortress bunker shield
      c.fillPolygon([[15, 22], [55, 22], [53, 52], [35, 68], [17, 52]], hex('#1E293B'));
      c.fillPolygon([[19, 26], [51, 26], [49, 49], [35, 63], [21, 49]], r.dark);
      // Battlement turrets along top rim
      c.fillRect(16, 18, 9, 7, r.bright);
      c.fillRect(31, 18, 9, 7, r.bright);
      c.fillRect(46, 18, 9, 7, r.bright);
      // Glowing cyan energy core & armored crossbars
      c.fillRect(22, 41, 27, 5, r.bright);
      c.fillRect(33, 28, 5, 31, r.bright);
      c.fillCircle(35, 43, 7, hex('#00F0FF'));
      c.fillCircle(35, 43, 3, hex('#FFFFFF'));
    },
  },
];

// ==================== CARD BACKS & BOOSTER WRAPPERS ====================
function drawCardBackMain(): PixelCanvas {
  const c = new PixelCanvas();
  const r = makeRamp('#FF2A55');
  c.fillRect(2, 1, 67, 93, r.bright);
  c.fillRect(1, 2, 69, 91, r.bright);
  c.fillRect(3, 3, 65, 89, hex('#08080D'));
  c.ditherRect(5, 5, 61, 85, hex('#120A12'), hex('#1E0B14'), 0.45);
  c.strokeRect(7, 7, 57, 81, r.dark);
  // Circuit lines
  c.line(12, 18, 58, 18, r.dark, 1);
  c.line(12, 76, 58, 76, r.dark, 1);
  c.strokeCircle(35, 47, 16, r.bright);
  c.fillCircle(35, 47, 11, hex('#14080E'));
  c.drawText3x5(26, 45, 'BOMB!', hex('#FF2A55'));
  return c;
}

function drawBoosterWrapper(
  kind: 'STANDARD' | 'MEGA' | 'SUPPLY',
  part: 'FULL' | 'TOP' | 'BOTTOM'
): PixelCanvas {
  const c = new PixelCanvas();
  const accent =
    kind === 'MEGA' ? '#D946EF' : kind === 'SUPPLY' ? '#39FF14' : '#FFD700';
  const r = makeRamp(accent);

  const drawTop = part === 'FULL' || part === 'TOP';
  const drawBot = part === 'FULL' || part === 'BOTTOM';

  if (drawTop) {
    c.fillRect(2, 1, 67, 22, r.bright);
    c.fillRect(4, 3, 63, 18, r.dark);
    for (let x = 5; x < 66; x += 4) {
      c.fillRect(x, 4, 2, 16, r.mid);
    }
    c.drawText3x5(19, 10, kind === 'MEGA' ? 'MEGA' : kind === 'SUPPLY' ? 'DROP' : 'PACK', hex('#FFFFFF'));
    // Tear perforation line
    for (let x = 3; x < 68; x += 3) {
      c.fillRect(x, 22, 2, 1, hex('#FFFFFF'));
    }
  }

  if (drawBot) {
    c.fillRect(2, 23, 67, 71, r.bright);
    c.fillRect(4, 25, 63, 67, hex('#12101A'));
    c.ditherRect(6, 27, 59, 63, hex('#12101A'), r.deep, 0.5);
    c.strokeRect(8, 29, 55, 59, r.bright);
    c.fillPolygon(
      [[35, 38], [48, 56], [35, 74], [22, 56]],
      r.bright
    );
    c.fillPolygon(
      [[35, 44], [43, 56], [35, 68], [27, 56]],
      hex('#FFFFFF')
    );
  }

  return c;
}

function saveSprite(name: string, canvas1x: PixelCanvas): void {
  fs.writeFileSync(path.join(OUT_1X, `${name}.png`), canvas1x.toPNG());
  fs.writeFileSync(
    path.join(OUT_2X, `${name}.png`),
    canvas1x.upscale2x().toPNG()
  );
}

function readPngDims(filePath: string): { w: number; h: number } {
  const buf = fs.readFileSync(filePath);
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  return { w, h };
}

function main() {
  fs.mkdirSync(OUT_1X, { recursive: true });
  fs.mkdirSync(OUT_2X, { recursive: true });

  const expectedNames: string[] = [];

  // 1. All 23 Main-Deck Cards
  for (const def of MAIN_CARDS) {
    const c = new PixelCanvas();
    const ramp = makeRamp(def.accent);
    const innerBg = drawMainCardBase(c, ramp, def.code);
    def.draw(c, ramp);
    c.autoOutline(ART_X, ART_Y, ART_W, ART_H, innerBg);
    const name = `card_${def.id}`;
    saveSprite(name, c);
    expectedNames.push(name);
  }

  // 2. All 24 Power-Up ("Joker") Cards
  for (const def of POWER_UPS) {
    const c = new PixelCanvas();
    const ramp = makeRamp(def.accent);
    const bg = drawPowerUpBase(c, def.rarity, def.badge);
    def.draw(c, ramp);
    c.autoOutline(7, 7, 57, 68, bg);
    const name = `powerup_${def.id}`;
    saveSprite(name, c);
    expectedNames.push(name);
  }

  // 3. Card Back & Booster Wrappers
  const extras: Array<[string, PixelCanvas]> = [
    ['BACK_MAIN', drawCardBackMain()],
    ['PACK_STANDARD', drawBoosterWrapper('STANDARD', 'FULL')],
    ['PACK_STANDARD_TOP', drawBoosterWrapper('STANDARD', 'TOP')],
    ['PACK_STANDARD_BOTTOM', drawBoosterWrapper('STANDARD', 'BOTTOM')],
    ['PACK_MEGA', drawBoosterWrapper('MEGA', 'FULL')],
    ['PACK_MEGA_TOP', drawBoosterWrapper('MEGA', 'TOP')],
    ['PACK_MEGA_BOTTOM', drawBoosterWrapper('MEGA', 'BOTTOM')],
    ['PACK_SUPPLY', drawBoosterWrapper('SUPPLY', 'FULL')],
    ['PACK_SUPPLY_TOP', drawBoosterWrapper('SUPPLY', 'TOP')],
    ['PACK_SUPPLY_BOTTOM', drawBoosterWrapper('SUPPLY', 'BOTTOM')],
  ];
  for (const [name, canvas] of extras) {
    saveSprite(name, canvas);
    expectedNames.push(name);
  }

  // Automated dimension & completeness verification
  let verified = 0;
  for (const name of expectedNames) {
    const p1 = path.join(OUT_1X, `${name}.png`);
    const p2 = path.join(OUT_2X, `${name}.png`);
    const d1 = readPngDims(p1);
    const d2 = readPngDims(p2);
    if (d1.w !== 71 || d1.h !== 95) {
      throw new Error(`Sprite ${name} 1x invalid size: ${d1.w}x${d1.h}`);
    }
    if (d2.w !== 142 || d2.h !== 190) {
      throw new Error(`Sprite ${name} 2x invalid size: ${d2.w}x${d2.h}`);
    }
    verified++;
  }

  console.log(
    `[OK] Generated & verified ${verified} sprites (${MAIN_CARDS.length} main cards, ${POWER_UPS.length} Power-Ups, ${extras.length} backs/packs) at 71x95 (1x) and 142x190 (2x) [inner frame 33x69].`
  );
}

main();
