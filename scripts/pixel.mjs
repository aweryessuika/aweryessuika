// Pixel engine for the profile: palette, a hand-made 5x7 bitmap font, sprite -> SVG paths,
// and a tiny PNG encoder. Everything is drawn as hard-edged rectangles: no fonts, no anti-aliasing.

import { deflateSync } from 'node:zlib';

// 24-colour palette. Shadows shift cool (toward blue/purple), highlights shift warm.
export const PAL = {
  o: '#0B0A1A', // outline / deepest
  n: '#141633', // night
  N: '#1F2550', // night 2
  q: '#2A3270', // panel
  Q: '#3A4590', // panel light
  b: '#3D6BFF', // blue
  B: '#2442B8', // blue shadow
  c: '#7FD4FF', // cyan
  w: '#F2EBDD', // bone
  W: '#B8B6CC', // bone shadow
  g: '#8A8FB0', // grey
  G: '#565C85', // grey dark
  r: '#FF4D5A', // red
  R: '#B52A4A', // red dark
  v: '#8DD35F', // green
  V: '#4E9A3A', // green dark
  y: '#FFD45A', // yellow
  Y: '#E09A2A', // yellow dark
  a: '#FF9B3D', // orange
  s: '#B9764F', // skin
  S: '#8A5038', // skin shadow
  l: '#DB9A6C', // skin light
  h: '#1E1628', // hair
  H: '#3E3358', // hair highlight
  p: '#8E5BFF', // purple
  m: '#6B2E3A', // mouth
  // wood + parchment (inventory chest)
  k: '#4A2C1C', // wood dark
  K: '#7A4A2E', // wood
  j: '#B9773F', // wood light
  P: '#EAD7A8', // parchment
  O: '#B8955A', // parchment shadow
  // camo (Kavach, from the retailer app's army green)
  A: '#232B17', // camo darkest
  t: '#3E4C24', // camo dark
  T: '#5F7234', // camo mid
  L: '#9FB462', // camo light / stencil
  // handheld LCD greens
  1: '#16301A',
  2: '#2F5A2C',
  3: '#79A33A',
  4: '#C3DB7E',
  // daytime sky + ground
  u: '#8FDBFF', // sky light
  U: '#3FA6F2', // sky
  d: '#8A5A2E', // dirt
  D: '#5A3820', // dirt dark
  // synthwave dusk
  z: '#24103A', // deep purple
  Z: '#4E1A68', // purple
  x: '#FF4FA3', // magenta
  X: '#A82374', // magenta dark
  i: '#FF7A59', // sunset orange
  I: '#FFC45C', // sunset gold
};

// Map any sprite onto the 4-shade LCD greens by luminance (for the handheld screen look).
export function toLCD(rows) {
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  return rows.map((row) =>
    [...row]
      .map((ch) => {
        if (ch === '.') return '.';
        const l = lum(PAL[ch]);
        return l < 45 ? '1' : l < 110 ? '2' : l < 185 ? '3' : '4';
      })
      .join(''),
  );
}

// ------------------------------------------------------------------ 5x7 bitmap font

const G = (...rows) => rows;
const GLYPHS = {
  A: G('.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'),
  B: G('####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'),
  C: G('.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'),
  D: G('####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'),
  E: G('#####', '#....', '#....', '####.', '#....', '#....', '#####'),
  F: G('#####', '#....', '#....', '####.', '#....', '#....', '#....'),
  G: G('.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'),
  H: G('#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'),
  I: G('###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'),
  J: G('..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'),
  K: G('#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'),
  L: G('#....', '#....', '#....', '#....', '#....', '#....', '#####'),
  M: G('#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'),
  N: G('#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'),
  O: G('.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'),
  P: G('####.', '#...#', '#...#', '####.', '#....', '#....', '#....'),
  Q: G('.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'),
  R: G('####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'),
  S: G('.####', '#....', '#....', '.###.', '....#', '....#', '####.'),
  T: G('#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'),
  U: G('#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'),
  V: G('#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'),
  W: G('#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'),
  X: G('#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'),
  Y: G('#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'),
  Z: G('#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'),
  0: G('.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'),
  1: G('.#.', '##.', '.#.', '.#.', '.#.', '.#.', '###'),
  2: G('.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'),
  3: G('####.', '....#', '....#', '.###.', '....#', '....#', '####.'),
  4: G('...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'),
  5: G('#####', '#....', '####.', '....#', '....#', '#...#', '.###.'),
  6: G('.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'),
  7: G('#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'),
  8: G('.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'),
  9: G('.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'),
  ' ': G('...', '...', '...', '...', '...', '...', '...'),
  '.': G('.', '.', '.', '.', '.', '.', '#'),
  ',': G('..', '..', '..', '..', '..', '.#', '#.'),
  ':': G('.', '.', '#', '.', '.', '#', '.'),
  ';': G('..', '..', '.#', '..', '..', '.#', '#.'),
  '!': G('#', '#', '#', '#', '#', '.', '#'),
  '?': G('.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'),
  "'": G('#', '#', '.', '.', '.', '.', '.'),
  '"': G('#.#', '#.#', '...', '...', '...', '...', '...'),
  '-': G('...', '...', '...', '###', '...', '...', '...'),
  '+': G('.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'),
  '=': G('....', '....', '####', '....', '####', '....', '....'),
  '/': G('....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'),
  '(': G('.#', '#.', '#.', '#.', '#.', '#.', '.#'),
  ')': G('#.', '.#', '.#', '.#', '.#', '.#', '#.'),
  '_': G('.....', '.....', '.....', '.....', '.....', '.....', '#####'),
  '·': G('.', '.', '.', '#', '.', '.', '.'),
  '&': G('.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'),
  '@': G('.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.####'),
  '#': G('.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'),
  '%': G('##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'),
  '*': G('.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'),
  '>': G('#...', '.#..', '..#.', '...#', '..#.', '.#..', '#...'),
  '<': G('...#', '..#.', '.#..', '#...', '.#..', '..#.', '...#'),
  '▶': G('#...', '##..', '###.', '####', '###.', '##..', '#...'),
  '★': G('..#..', '..#..', '#####', '.###.', '.###.', '##.##', '#...#'),
  '♥': G('.#.#.', '#####', '#####', '#####', '.###.', '..#..', '.....'),
  '×': G('.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '.....'),
};

for (const [ch, rows] of Object.entries(GLYPHS)) {
  if (rows.length !== 7 || rows.some((row) => row.length !== rows[0].length)) throw new Error(`Glyph "${ch}" is malformed`);
}

function glyph(ch) {
  const g = GLYPHS[ch] ?? GLYPHS[ch.toUpperCase()];
  if (!g) throw new Error(`Bitmap font has no glyph for "${ch}"`);
  return g;
}

// Width in user units of str at pixel size s (1 empty column between glyphs).
export function textWidth(str, s) {
  let cols = 0;
  for (const ch of str) cols += glyph(ch)[0].length + 1;
  return Math.max(0, cols - 1) * s;
}

export const TEXT_HEIGHT = 7;

// Path data for str, top-left at (x, y). anchor: start | middle | end.
export function textPathData(str, x, y, s, anchor = 'start') {
  let cx = x;
  if (anchor === 'middle') cx = x - textWidth(str, s) / 2;
  if (anchor === 'end') cx = x - textWidth(str, s);
  cx = Math.round(cx);
  let d = '';
  for (const ch of str) {
    const g = glyph(ch);
    g.forEach((row, gy) => {
      let gx = 0;
      while (gx < row.length) {
        if (row[gx] !== '#') {
          gx += 1;
          continue;
        }
        let run = 1;
        while (gx + run < row.length && row[gx + run] === '#') run += 1;
        d += `M${cx + gx * s} ${y + gy * s}h${run * s}v${s}h-${run * s}z`;
        gx += run;
      }
    });
    cx += (g[0].length + 1) * s;
  }
  return d;
}

// <path> for text. Optional drop shadow one pixel down-right, the classic arcade look.
export function text(str, x, y, s, fill, { anchor = 'start', shadow = null, cls = '', style = '' } = {}) {
  const attrs = `${cls ? ` class="${cls}"` : ''}${style ? ` style="${style}"` : ''}`;
  const main = `<path fill="${fill}" d="${textPathData(str, x, y, s, anchor)}"/>`;
  if (!shadow) return attrs ? `<g${attrs}>${main}</g>` : main;
  return `<g${attrs}><path fill="${shadow}" d="${textPathData(str, x + s, y + s, s, anchor)}"/>${main}</g>`;
}

// ------------------------------------------------------------------ sprites

// rows: strings of palette keys, '.' transparent. Returns <path> per colour with merged runs.
export function sprite(rows, x0, y0, px, pal = PAL) {
  const byColour = new Map();
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.') {
        x += 1;
        continue;
      }
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) run += 1;
      const fill = pal[ch];
      if (!fill) throw new Error(`No palette colour for "${ch}" in sprite row ${y}: ${row}`);
      byColour.set(fill, `${byColour.get(fill) ?? ''}M${x0 + x * px} ${y0 + y * px}h${run * px}v${px}h-${run * px}z`);
      x += run;
    }
  });
  return [...byColour].map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('');
}

// One-bit mask ('#' on) drawn in a single colour.
export function mask(rows, x0, y0, px, fill) {
  return sprite(rows.map((row) => row.replace(/#/g, 'X')), x0, y0, px, { X: fill });
}

export function checkSprite(name, rows, width, height) {
  if (rows.length !== height) throw new Error(`Sprite ${name} has ${rows.length} rows, expected ${height}`);
  rows.forEach((row, k) => {
    if (row.length !== width) throw new Error(`Sprite ${name} row ${k} is ${row.length} wide, expected ${width}: "${row}"`);
  });
}

// Pixel-art panel: 1-pixel outline, bevel light on top-left, shadow bottom-right.
export function panel(x, y, w, h, px, { fill = PAL.q, light = PAL.Q, dark = PAL.N, outline = PAL.o } = {}) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${outline}"/>
<rect x="${x + px}" y="${y + px}" width="${w - 2 * px}" height="${h - 2 * px}" fill="${dark}"/>
<rect x="${x + px}" y="${y + px}" width="${w - 3 * px}" height="${h - 3 * px}" fill="${light}"/>
<rect x="${x + 2 * px}" y="${y + 2 * px}" width="${w - 4 * px}" height="${h - 4 * px}" fill="${fill}"/>`;
}

// ------------------------------------------------------------------ PNG encoder

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// rgba: Buffer of width*height*4 bytes.
export function encodePNG(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Rasterise layered sprites into an upscaled PNG (nearest neighbour, so pixels stay square).
// layers: [{ rows, x, y }] in sprite-pixel coordinates over a grid of gw x gh, background colour bg.
export function spritesToPNG(gw, gh, scale, layers, bg, pal = PAL) {
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const grid = Array.from({ length: gh }, () => Array(gw).fill(bg));
  for (const { rows, x, y } of layers) {
    rows.forEach((row, ry) => {
      [...row].forEach((ch, rx) => {
        if (ch === '.') return;
        const gy = y + ry;
        const gx = x + rx;
        if (gy >= 0 && gy < gh && gx >= 0 && gx < gw) grid[gy][gx] = pal[ch];
      });
    });
  }
  const W = gw * scale;
  const H = gh * scale;
  const buf = Buffer.alloc(W * H * 4);
  for (let py = 0; py < H; py++) {
    for (let pxl = 0; pxl < W; pxl++) {
      const [r, g, b] = hex(grid[Math.floor(py / scale)][Math.floor(pxl / scale)]);
      const i = (py * W + pxl) * 4;
      buf[i] = r;
      buf[i + 1] = g;
      buf[i + 2] = b;
      buf[i + 3] = 255;
    }
  }
  return encodePNG(W, H, buf);
}
