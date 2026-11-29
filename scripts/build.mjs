#!/usr/bin/env node
// Builds every asset for the aweryessuika profile README in an 8-bit pixel style.
//
//   node scripts/build.mjs          -> all assets + avatar/avatar.png
//   node scripts/build.mjs --live   -> only the data-driven assets/stats.svg + assets/map.svg (daily Action)
//
// No dependencies and no fonts: text is a hand-made 5x7 bitmap font and every image is hard-edged
// rectangles on a 4-unit grid (see scripts/pixel.mjs). Animations use steps() so motion snaps
// frame-to-frame like old hardware instead of easing smoothly.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAL, text, textWidth, sprite, mask, panel, spritesToPNG } from './pixel.mjs';
import { PLAYER, RUNNER, TOOL_ART, UI, PHONE, PHONE_HOME, LOCK, CAMERA, POT, STEAM, COIN, HEART } from './sprites.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'assets');
const USER = 'aweryessuika';
const U = 4; // one pixel on the base grid, in SVG user units

const ICON_HEX = JSON.parse(readFileSync(join(ROOT, 'data', 'icons.json'), 'utf8')).icons;
const ICON_MASKS = JSON.parse(readFileSync(join(ROOT, 'data', 'pixel-icons.json'), 'utf8'));

// ------------------------------------------------------------------ helpers

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Seeded RNG so the starfield and skyline are identical on every build.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BASE_CSS = `
.blink{animation:blink 1.1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
.tw{animation:tw 2.4s steps(1) infinite}
@keyframes tw{50%{opacity:.25}}
.rm{opacity:0}
@media (prefers-reduced-motion: reduce){*{animation:none!important}.rm{opacity:1}}
`;

function svgDoc({ w, h, title, desc, defs = '', css = '', body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" role="img" aria-labelledby="title desc">
<title id="title">${esc(title)}</title>
<desc id="desc">${esc(desc)}</desc>
<defs>
<style>${BASE_CSS}${css}</style>
<pattern id="scan" width="8" height="8" patternUnits="userSpaceOnUse"><rect y="4" width="8" height="4" fill="#000" fill-opacity=".14"/></pattern>
${defs}
</defs>
${body}
</svg>
`;
}

// Card outline with stepped (notched) pixel corners.
function notched(w, h, n = 8) {
  return `M${n} 0H${w - n}V${n / 2}H${w - n / 2}V${n}H${w}V${h - n}H${w - n / 2}V${h - n / 2}H${w - n}V${h}H${n}V${h - n / 2}H${n / 2}V${h - n}H0V${n}H${n / 2}V${n / 2}H${n}Z`;
}

// Standard card: notched outline, 4-unit border, night background, CRT scanlines on top.
function card(w, h, inner, { bg = PAL.n, border = PAL.q } = {}) {
  return `<clipPath id="cardClip"><path d="${notched(w, h)}"/></clipPath>
<g clip-path="url(#cardClip)">
<rect width="${w}" height="${h}" fill="${border}"/>
<rect x="${U}" y="${U}" width="${w - 2 * U}" height="${h - 2 * U}" fill="${PAL.o}"/>
<rect x="${2 * U}" y="${2 * U}" width="${w - 4 * U}" height="${h - 4 * U}" fill="${bg}"/>
${inner}
<rect width="${w}" height="${h}" fill="url(#scan)"/>
</g>`;
}

function header(w, title, right) {
  return `${text(title, 32, 32, 8, PAL.y, { shadow: PAL.o })}
${right ? text(right, w - 32, 44, U, PAL.g, { anchor: 'end' }) : ''}
<rect x="32" y="${32 + 8 * 7 + 16}" width="${w - 64}" height="${U}" fill="${PAL.N}"/>`;
}

// Text that must fit a box; throws instead of silently overflowing.
function fitText(str, x, y, s, fill, maxWidth, opts = {}) {
  const w = textWidth(str, s);
  if (w > maxWidth) throw new Error(`"${str}" is ${w} wide, only ${maxWidth} available`);
  return text(str, x, y, s, fill, opts);
}

// Two-tone arcade title: top 4 font rows in one colour, bottom 3 in another, hard shadow.
let twoToneId = 0;
function twoTone(str, x, y, s, top, bottom, shadow = PAL.o) {
  twoToneId += 1;
  const id = `tt${twoToneId}`;
  const w = textWidth(str, s) + s;
  return `<clipPath id="${id}a"><rect x="${x - s}" y="${y - s}" width="${w + 2 * s}" height="${5 * s}"/></clipPath>
<clipPath id="${id}b"><rect x="${x - s}" y="${y + 4 * s}" width="${w + 2 * s}" height="${4 * s}"/></clipPath>
${text(str, x + s, y + s, s, shadow)}
<g clip-path="url(#${id}a)">${text(str, x, y, s, top)}</g>
<g clip-path="url(#${id}b)">${text(str, x, y, s, bottom)}</g>`;
}

function chip(xRight, y, label, colour, { blink = false } = {}) {
  const w = textWidth(label, U) + 7 * U;
  const x = xRight - w;
  return `<g>
<rect x="${x}" y="${y}" width="${w}" height="${11 * U}" fill="${PAL.o}"/>
<rect x="${x + U}" y="${y + U}" width="${w - 2 * U}" height="${9 * U}" fill="${colour}" fill-opacity=".18"/>
<rect x="${x + 2 * U}" y="${y + 4 * U}" width="${U}" height="${3 * U}" fill="${colour}"${blink ? ' class="blink"' : ''}/>
${text(label, x + 5 * U, y + 2 * U, U, colour)}
</g>`;
}

function luminance(hex) {
  const [r8, g8, b8] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r8) + 0.7152 * lin(g8) + 0.0722 * lin(b8);
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const stamp = (now) => `${String(now.getUTCDate()).padStart(2, '0')} ${MONTHS[now.getUTCMonth()]} ${now.getUTCFullYear()}`;

// Night sky: banded gradient with ordered (checkerboard) dithering between bands, plus stars.
function sky(w, h, seed, { stars = 60, bands = [[PAL.n, 0.55], [PAL.N, 0.85], [PAL.q, 1]] } = {}) {
  let out = '';
  let y0 = 0;
  bands.forEach(([colour, end], k) => {
    const y1 = Math.round((h * end) / 8) * 8;
    out += `<rect x="0" y="${y0}" width="${w}" height="${y1 - y0}" fill="${colour}"/>`;
    if (k < bands.length - 1) out += `<rect x="0" y="${y1 - 16}" width="${w}" height="16" fill="url(#dither${k})"/>`;
    y0 = y1;
  });
  const rand = rng(seed);
  for (let k = 0; k < stars; k++) {
    const x = Math.floor(rand() * (w / U)) * U;
    const y = Math.floor(rand() * ((h * 0.6) / U)) * U;
    const colour = [PAL.w, PAL.c, PAL.W][Math.floor(rand() * 3)];
    const twinkle = rand() < 0.4;
    const delay = (rand() * 2.4).toFixed(2);
    const big = rand() < 0.15;
    const shape = big
      ? `<path fill="${colour}" d="M${x} ${y - U}h${U}v${3 * U}h-${U}zM${x - U} ${y}h${3 * U}v${U}h-${3 * U}z"/>`
      : `<rect x="${x}" y="${y}" width="${U}" height="${U}" fill="${colour}"/>`;
    out += twinkle ? `<g class="tw" style="animation-delay:-${delay}s">${shape}</g>` : shape;
  }
  return out;
}

function ditherDefs(bands = [[PAL.n, PAL.N], [PAL.N, PAL.q]]) {
  return bands
    .map(
      ([a, b], k) =>
        `<pattern id="dither${k}" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="${a}"/><rect width="4" height="4" fill="${b}"/><rect x="4" y="4" width="4" height="4" fill="${b}"/></pattern>`,
    )
    .join('');
}

// ------------------------------------------------------------------ hero: title screen

function buildHero() {
  const W = 1280;
  const H = 640;
  const rand = rng(26);
  const SP = 8; // sprite pixel size in the hero (2x the base grid)

  // Skyline: low on the left so the title stays clear, taller on the right.
  let city = '';
  let x = 0;
  const roofY = 472;
  const heroX = 1000;
  while (x < W) {
    const bw = (6 + Math.floor(rand() * 9)) * 8;
    const maxH = x < 760 ? 112 : 176;
    const bh = (8 + Math.floor(rand() * ((maxH - 64) / 8))) * 8;
    if (x + bw > heroX - 16 && x < heroX + 224) {
      x = heroX + 224;
      continue;
    }
    const top = H - 24 - bh;
    city += `<rect x="${x}" y="${top}" width="${bw}" height="${bh}" fill="${PAL.o}"/><rect x="${x}" y="${top}" width="${bw}" height="${U}" fill="${PAL.N}"/>`;
    for (let wy = top + 16; wy < H - 48; wy += 16) {
      for (let wx = x + 8; wx < x + bw - 8; wx += 16) {
        const r = rand();
        if (r < 0.3) {
          const colour = r < 0.22 ? PAL.y : PAL.c;
          const flicker = rand() < 0.08;
          city += `<rect${flicker ? ` class="tw" style="animation-delay:-${(rand() * 2).toFixed(2)}s"` : ''} x="${wx}" y="${wy}" width="${U * 2}" height="${U * 2}" fill="${colour}" fill-opacity="${r < 0.22 ? 0.9 : 0.7}"/>`;
        }
      }
    }
    x += bw + 8;
  }
  // The hero's own building, with a water tank and antenna.
  city += `<rect x="${heroX - 16}" y="${roofY}" width="256" height="${H - roofY}" fill="${PAL.o}"/>
<rect x="${heroX - 16}" y="${roofY}" width="256" height="${U}" fill="${PAL.Q}"/>
<rect x="${heroX + 200}" y="${roofY - 40}" width="8" height="40" fill="${PAL.G}"/>
<rect x="${heroX + 196}" y="${roofY - 48}" width="16" height="8" fill="${PAL.r}" class="blink"/>`;
  for (let wy = roofY + 24; wy < H - 48; wy += 24) {
    for (let wx = heroX; wx < heroX + 224; wx += 32) city += `<rect x="${wx}" y="${wy}" width="16" height="8" fill="${PAL.N}"/>`;
  }

  const moon = [
    '....wwww....',
    '..wwwwww....',
    '.wwwwWw.....',
    '.wwwww......',
    'wwwWw.......',
    'wwwww.......',
    'wwwww.......',
    'wwWww.......',
    '.wwwww......',
    '.wwwwww.....',
    '..wwwwww....',
    '....wwww....',
  ];

  // Character: idle with a 2-frame bob, a blink, and a thumbs-up every 8 s.
  const cx = heroX + 16;
  const cy = roofY - 31 * SP;
  const eyeRows = PLAYER.blink.slice(13, 16);
  const character = `<g class="bob">
<g class="idle">${sprite(PLAYER.idle, cx, cy, SP)}</g>
<g class="thumbs">${sprite(PLAYER.thumbs, cx, cy, SP)}</g>
<g class="eyes">${sprite(eyeRows, cx, cy + 13 * SP, SP)}</g>
</g>`;

  // Speech bubble above the character.
  const bx = 880;
  const by = 128;
  const bw = 352;
  const bh = 104;
  const bubble = `<g class="pop">
<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${PAL.o}"/>
<rect x="${bx + U}" y="${by + U}" width="${bw - 2 * U}" height="${bh - 2 * U}" fill="${PAL.w}"/>
<path fill="${PAL.o}" d="M${bx + 200} ${by + bh}h24v8h-8v8h-8v8h-8z"/>
<path fill="${PAL.w}" d="M${bx + 204} ${by + bh - U}h16v8h-8v8h-8z"/>
${text("HI, I'M AWER!", bx + 20, by + 24, U, PAL.o)}
${text('FILMS + CODE.', bx + 20, by + 60, U, PAL.B)}
</g>`;

  const css = `
.drop1{animation:drop .5s steps(5) .2s both}
.drop2{animation:drop .5s steps(5) .45s both}
@keyframes drop{from{transform:translateY(-200px)}}
.pop{animation:pop .3s steps(1) 1.4s both}
@keyframes pop{from{opacity:0}}
.bob{animation:bob 1s steps(1) infinite}
@keyframes bob{50%{transform:translateY(${SP}px)}}
.idle{animation:idle 8s steps(1) infinite}
@keyframes idle{55%{opacity:0}85%{opacity:1}}
.thumbs{opacity:0;animation:thumbs 8s steps(1) infinite}
@keyframes thumbs{55%{opacity:1}85%{opacity:0}}
.eyes{opacity:0;animation:eyes 4.3s steps(1) infinite}
@keyframes eyes{0%{opacity:1}4%{opacity:0}}`;

  const body = `${card(
    W,
    H,
    `${sky(W, H, 7, { stars: 70 })}
${sprite(moon, 776, 80, SP)}
${city}
<rect x="0" y="${H - 24}" width="${W}" height="24" fill="${PAL.o}"/>
${character}
${bubble}
${text('1UP', 32, 24, U, PAL.r)}${text('AWER', 32 + textWidth('1UP ', U), 24, U, PAL.w)}
${text('HI-SCORE', 520, 24, U, PAL.y)}${text('350MS', 520 + textWidth('HI-SCORE ', U), 24, U, PAL.w)}
${text('CREDIT 01', W - 32, 24, U, PAL.g, { anchor: 'end' })}
<g class="drop1">${twoTone('PRANJAY', 64, 104, 16, PAL.y, PAL.a)}</g>
<g class="drop2">${twoTone('RATHORE', 64, 232, 16, PAL.c, PAL.b)}</g>
${text('AI FILMMAKER · CREATIVE DEVELOPER', 64, 368, U, PAL.w)}
${text('BHOPAL > BANGALORE', 64, 404, U, PAL.g)}
<g class="blink">${text('▶ PRESS START', 64, 448, U, PAL.y)}</g>`,
  )}`;

  return svgDoc({
    w: W,
    h: H,
    title: 'Pranjay Rathore: title screen',
    desc: "8-bit title screen. Pranjay Rathore, AI filmmaker and creative developer, Bhopal to Bangalore. A pixel character on a rooftop says: Hi, I'm Awer! Films + code. Press start.",
    defs: ditherDefs(),
    css,
    body,
  });
}

// ------------------------------------------------------------------ connect buttons

const BUTTONS = [
  { file: 'btn-linkedin.svg', label: 'LINKEDIN', icon: UI.linkedin, colour: PAL.b },
  { file: 'btn-email.svg', label: 'EMAIL', icon: UI.mail, colour: PAL.c },
  { file: 'btn-kavach.svg', label: 'KAVACH', icon: UI.shield, colour: PAL.v },
];

// A chunky arcade button that presses itself once per cycle (each button offset in time).
function buildButton({ label, icon, colour }, index) {
  const H = 64;
  const W = 12 * U + 12 * U + 4 * U + textWidth(label, U) + 8 * U;
  const face = (dy, light, dark) => `<rect x="${U}" y="${U + dy}" width="${W - 2 * U}" height="${H - 3 * U}" fill="${dark}"/>
<rect x="${U}" y="${U + dy}" width="${W - 3 * U}" height="${H - 4 * U}" fill="${light}"/>
<rect x="${2 * U}" y="${2 * U + dy}" width="${W - 4 * U}" height="${H - 6 * U}" fill="${PAL.q}"/>
${sprite(icon, 6 * U, 4 * U + dy, U)}
${text(label, 6 * U + 12 * U + 4 * U, (H - 7 * U) / 2 - U + dy, U, PAL.w)}`;
  const css = `
.up{animation:up 6s steps(1) infinite;animation-delay:${1 + index * 0.4}s}
@keyframes up{0%{opacity:0}4%{opacity:1}}
.dn{opacity:0;animation:dn 6s steps(1) infinite;animation-delay:${1 + index * 0.4}s}
@keyframes dn{0%{opacity:1}4%{opacity:0}}`;
  const body = `<rect width="${W}" height="${H}" fill="${PAL.o}"/>
<rect x="0" y="${H - U}" width="${W}" height="${U}" fill="${colour}"/>
<g class="up">${face(0, PAL.Q, PAL.N)}</g>
<g class="dn">${face(U, PAL.N, PAL.Q)}</g>`;
  return svgDoc({ w: W, h: H, title: label.toLowerCase(), desc: `${label.toLowerCase()} link`, css, body });
}

// ------------------------------------------------------------------ inventory (languages & tools)

const TOOLS = [
  { key: 'typescript', name: 'TYPESCRIPT', note: 'MAIN WEAPON. TYPES EVERYTHING.' },
  { key: 'javascript', name: 'JAVASCRIPT', note: 'THE OLD RELIABLE.' },
  { key: 'react', name: 'REACT', note: 'BUILDS UIS FROM TINY BLOCKS.' },
  { key: 'nextdotjs', name: 'NEXT.JS', note: 'SHIPS SITES AT LIGHT SPEED.' },
  { key: 'nodedotjs', name: 'NODE.JS', note: 'POWERS THE KAVACH SERVER.' },
  { key: 'tailwindcss', name: 'TAILWIND', note: 'STYLE WITHOUT LEAVING HTML.' },
  { key: 'html5', name: 'HTML', note: 'THE BONES OF EVERY PAGE.' },
  { key: 'css', name: 'CSS', note: 'MAKES THE BONES LOOK GOOD.' },
  { key: 'python', name: 'PYTHON', note: 'SCRIPTS FOR AI MEDIA TOOLS.' },
  { key: 'kotlin', name: 'KOTLIN', note: 'WRITES THE KAVACH ANDROID APP.' },
  { key: 'android', name: 'ANDROID', note: 'DEVICE OWNER POWERS UNLOCKED.' },
  { key: 'gsap', name: 'GSAP', note: 'SCROLL MAGIC FOR THE PORTFOLIO.' },
  { key: 'threedotjs', name: 'THREE.JS', note: '3D ON THE WEB.' },
  { key: 'webgl', name: 'WEBGL', note: 'SHADERS AND LENS FLARES.' },
  { key: 'ffmpeg', name: 'FFMPEG', note: 'CUTS VIDEO FROM THE TERMINAL.' },
  { key: 'sqlite', name: 'SQLITE', note: "KAVACH'S MEMORY." },
  { key: 'appwrite', name: 'APPWRITE', note: 'GUARDS THE RETAILER LOGIN.' },
  { key: 'nginx', name: 'NGINX', note: 'GATEKEEPER OF THE SERVER.' },
  { key: 'pm2', name: 'PM2', note: 'KEEPS THE SERVER ALIVE.' },
  { key: 'aws', name: 'AWS', note: 'WHERE KAVACH LIVES.' },
  { key: 'vercel', name: 'VERCEL', note: 'ONE PUSH AND THE SITE IS LIVE.' },
  { key: 'git', name: 'GIT', note: 'SAVE POINTS FOR CODE.' },
  { key: 'githubactions', name: 'GH ACTIONS', note: 'REDRAWS THIS PAGE EVERY DAY.' },
  { key: 'davinciresolve', name: 'DAVINCI RESOLVE', note: 'COLOUR GRADE +10.' },
  { key: 'higgsfield', name: 'HIGGSFIELD', note: 'SUMMONS AI CAMERAS.' },
  { key: 'claude', name: 'CLAUDE', note: 'PARTY MEMBER. PAIR PROGRAMMER.' },
  { key: 'googlegemini', name: 'GEMINI', note: 'SEES IMAGES AND VIDEO.' },
];

function toolIcon(key, x, y) {
  if (TOOL_ART[key]) return sprite(TOOL_ART[key], x, y, U);
  const m = ICON_MASKS[key];
  const info = ICON_HEX[key];
  if (!m || !info) throw new Error(`No pixel icon for ${key}`);
  const hex = `#${info.hex}`;
  const colour = luminance(hex) < 0.06 ? PAL.w : hex;
  return mask(m, x, y, U, colour);
}

function buildTools() {
  const W = 1280;
  const H = 664;
  const cols = 9;
  const slot = 112;
  const gap = 16;
  const x0 = (W - (cols * slot + (cols - 1) * gap)) / 2;
  const y0 = 120;
  const step = 0.9;
  const cycle = TOOLS.length * step;
  const boxY = y0 + 3 * slot + 2 * gap + 32;

  let slots = '';
  let notes = '';
  let cursorFrames = '';
  TOOLS.forEach((tool, k) => {
    const sx = x0 + (k % cols) * (slot + gap);
    const sy = y0 + Math.floor(k / cols) * (slot + gap);
    slots += `${panel(sx, sy, slot, slot, U, { fill: PAL.N, light: PAL.q, dark: PAL.o })}
<g class="it" style="animation-delay:${(k * step).toFixed(2)}s">${toolIcon(tool.key, sx + 24, sy + 24)}</g>`;
    notes += `<g class="note" style="animation-delay:${(k * step).toFixed(2)}s">
${fitText(`▶ ${tool.name}`, x0 + 32, boxY + 24, U, PAL.y, 1000)}
${fitText(tool.note, x0 + 32, boxY + 64, U, PAL.w, 1000)}
</g>`;
    const dx = sx - x0;
    const dy = sy - y0;
    cursorFrames += `${((k / TOOLS.length) * 100).toFixed(4)}%{transform:translate(${dx}px,${dy}px)}`;
  });

  // Yellow corner brackets that hop from slot to slot like an inventory cursor.
  const c = 16;
  const o = 8;
  const cursor = `<g class="cur"><path fill="${PAL.y}" d="M${x0 - o} ${y0 - o}h${c}v${U}h-${c - U}v${c - U}h-${U}zM${x0 + slot + o} ${y0 - o}h-${c}v${U}h${c - U}v${c - U}h${U}zM${x0 - o} ${y0 + slot + o}h${c}v-${U}h-${c - U}v-${c - U}h-${U}zM${x0 + slot + o} ${y0 + slot + o}h-${c}v-${U}h${c - U}v-${c - U}h${U}z"/></g>`;

  const css = `
.cur{animation:cur ${cycle.toFixed(2)}s steps(1,end) infinite}
@keyframes cur{${cursorFrames}}
.it{animation:it ${cycle.toFixed(2)}s steps(1,end) infinite}
@keyframes it{0%{transform:translateY(-8px)}${((1 / TOOLS.length) * 100).toFixed(4)}%{transform:translateY(0)}}
.note{opacity:0;animation:note ${cycle.toFixed(2)}s steps(1,end) infinite}
@keyframes note{0%{opacity:1}${((1 / TOOLS.length) * 100).toFixed(4)}%{opacity:0}}`;

  const body = card(
    W,
    H,
    `${header(W, 'INVENTORY', `${TOOLS.length} ITEMS · LANGUAGES & TOOLS`)}
${slots}
${cursor}
${panel(x0, boxY, W - 2 * x0, 104, U, { fill: PAL.N, light: PAL.q, dark: PAL.o })}
${notes}
<g class="rm">${text(`${TOOLS.length} ITEMS IN THE BAG.`, x0 + 32, boxY + 44, U, PAL.w)}</g>`,
  );

  return svgDoc({
    w: W,
    h: H,
    title: 'Inventory: languages and tools',
    desc: `Inventory of ${TOOLS.length} items: ${TOOLS.map((t) => `${t.name.toLowerCase()} (${t.note.toLowerCase()})`).join(', ')}`,
    css,
    body,
  });
}

// ------------------------------------------------------------------ live data

async function fetchContributions() {
  const res = await fetch(`https://github.com/users/${USER}/contributions`, {
    headers: { 'User-Agent': 'profile-readme-builder', Accept: 'text/html' },
  });
  if (!res.ok) throw new Error(`GitHub contributions page returned HTTP ${res.status}`);
  const html = await res.text();
  const tips = new Map();
  for (const m of html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) tips.set(m[1], m[2].trim());
  const days = [];
  for (const m of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const tag = m[0];
    const date = /data-date="([^"]+)"/.exec(tag)[1];
    const id = /\bid="([^"]+)"/.exec(tag)?.[1];
    const tip = id ? tips.get(id) : undefined;
    if (tip === undefined) throw new Error(`No tooltip found for ${date}; GitHub markup may have changed`);
    const n = /^([\d,]+) contributions?\b/.exec(tip);
    if (!n && !/^No contributions\b/.test(tip)) throw new Error(`Unexpected tooltip for ${date}: "${tip}"`);
    days.push({ date, count: n ? Number(n[1].replace(/,/g, '')) : 0 });
  }
  if (days.length < 300) throw new Error(`Parsed only ${days.length} days; GitHub markup may have changed`);
  days.sort((a, b) => a.date.localeCompare(b.date));
  return days;
}

async function gh(path) {
  const headers = { 'User-Agent': 'profile-readme-builder', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`GitHub API ${path} returned HTTP ${res.status}`);
  return res.json();
}

async function fetchStats() {
  const user = await gh(`/users/${USER}`);
  const repos = (await gh(`/users/${USER}/repos?per_page=100&type=owner`)).filter((repo) => !repo.fork);
  const bytes = new Map();
  for (const repo of repos) {
    if (repo.name === USER) continue; // the profile repo's own build script would skew the mix
    const langs = await gh(`/repos/${USER}/${repo.name}/languages`);
    for (const [lang, n] of Object.entries(langs)) bytes.set(lang, (bytes.get(lang) ?? 0) + n);
  }
  return {
    repos: user.public_repos,
    stars: repos.reduce((sum, repo) => sum + repo.stargazers_count, 0),
    langs: [...bytes].sort((a, b) => b[1] - a[1]),
  };
}

function streaks(days) {
  let longest = 0;
  let run = 0;
  for (const d of days) {
    run = d.count > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let current = 0;
  let k = days.length - 1;
  if (k >= 0 && days[k].count === 0) k -= 1; // today may not have activity yet
  for (; k >= 0 && days[k].count > 0; k--) current += 1;
  return { longest, current };
}

// ------------------------------------------------------------------ player stats

const LANG_COLOURS = {
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  CSS: '#8E5BFF',
  HTML: '#E34C26',
  Python: '#3572A5',
  Kotlin: '#A97BFF',
  Shell: '#89E051',
  GLSL: '#5686A5',
  MDX: '#FCB32C',
  SCSS: '#C6538C',
  Java: '#B07219',
};

const XP_PER_LEVEL = 50;

function buildStats(stats, days, now = new Date()) {
  const W = 1280;
  const H = 600;
  const total = days.reduce((s, d) => s + d.count, 0);
  const active = days.filter((d) => d.count > 0).length;
  const { longest, current } = streaks(days);
  const level = Math.floor(total / XP_PER_LEVEL) + 1;
  const xp = total % XP_PER_LEVEL;

  // Panel A: portrait
  const A = { x: 32, y: 112, w: 368, h: 456 };
  const portrait = `${panel(A.x, A.y, A.w, A.h, U, { fill: PAL.N, light: PAL.q, dark: PAL.o })}
<rect x="${A.x + 24}" y="${A.y + 24}" width="${A.w - 48}" height="280" fill="${PAL.n}"/>
<rect x="${A.x + 24}" y="${A.y + 248}" width="${A.w - 48}" height="56" fill="${PAL.q}"/>
${sprite(PLAYER.thumbs, A.x + (A.w - 24 * 8) / 2, A.y + 48, 8)}
${fitText('AWER', A.x + A.w / 2, A.y + 320, 8, PAL.y, A.w - 48, { anchor: 'middle', shadow: PAL.o })}
${fitText('FILM + CODE', A.x + A.w / 2, A.y + 388, U, PAL.g, A.w - 48, { anchor: 'middle' })}
${[0, 1, 2].map((k) => sprite(HEART, A.x + A.w / 2 - 52 + k * 36, A.y + 416, U)).join('')}`;

  // Panel B: level, XP bar, stat lines
  const B = { x: 424, y: 112, w: 392, h: 456 };
  const cells = 20;
  const filled = Math.round((xp / XP_PER_LEVEL) * cells);
  const cellW = (B.w - 48 - (cells - 1) * U) / cells;
  let bar = '';
  for (let k = 0; k < cells; k++) {
    const cx = B.x + 24 + k * (cellW + U);
    bar += `<rect x="${cx}" y="${B.y + 96}" width="${cellW}" height="24" fill="${PAL.o}"/>`;
    if (k < filled) bar += `<rect class="pop" style="animation-delay:${(0.3 + k * 0.08).toFixed(2)}s" x="${cx}" y="${B.y + 96}" width="${cellW}" height="24" fill="${PAL.c}"/>`;
  }
  const lines = [
    ['TOTAL XP', String(total)],
    ['DAYS ON SET', String(active)],
    ['BEST STREAK', `${longest}D`],
    ['NOW STREAK', `${current}D`],
    ['PUBLIC REPOS', String(stats.repos)],
    ['STARS', String(stats.stars)],
    ['LANGUAGES', String(stats.langs.length)],
  ];
  let statLines = '';
  lines.forEach(([label, value], k) => {
    const ly = B.y + 184 + k * 36;
    const labelMax = B.w - 48 - textWidth(value, U) - 24;
    statLines += `${fitText(label, B.x + 24, ly, U, PAL.g, labelMax)}${text(value, B.x + B.w - 24, ly, U, PAL.w, { anchor: 'end' })}`;
  });
  const statsPanel = `${panel(B.x, B.y, B.w, B.h, U, { fill: PAL.N, light: PAL.q, dark: PAL.o })}
${fitText(`LV ${String(level).padStart(2, '0')}`, B.x + 24, B.y + 24, 8, PAL.y, B.w - 48, { shadow: PAL.o })}
${text(`NEXT LV IN ${XP_PER_LEVEL - xp} XP`, B.x + 24, B.y + 136, U, PAL.c)}
${bar}
${statLines}`;

  // Panel C: skill tree (language mix)
  const C = { x: 840, y: 112, w: 408, h: 456 };
  const sum = stats.langs.reduce((s, [, n]) => s + n, 0);
  const top = stats.langs.slice(0, 5);
  const rest = stats.langs.slice(5).reduce((s, [, n]) => s + n, 0);
  if (rest > 0) top.push(['Other', rest]);
  let tree = '';
  top.forEach(([lang, n], k) => {
    const share = sum ? n / sum : 0;
    const ty = C.y + 88 + k * 60;
    const colour = LANG_COLOURS[lang] ?? PAL.g;
    const segs = 16;
    const on = Math.max(1, Math.round(share * segs));
    const segW = (C.w - 48 - (segs - 1) * U) / segs;
    tree += `${fitText(lang.toUpperCase(), C.x + 24, ty, U, PAL.w, 240)}${text(`${(share * 100).toFixed(1)}%`, C.x + C.w - 24, ty, U, PAL.g, { anchor: 'end' })}`;
    for (let s = 0; s < segs; s++) {
      tree += `<rect${s < on ? ` class="pop" style="animation-delay:${(0.5 + k * 0.15 + s * 0.03).toFixed(2)}s"` : ''} x="${C.x + 24 + s * (segW + U)}" y="${ty + 36}" width="${segW}" height="12" fill="${s < on ? colour : PAL.o}"/>`;
    }
  });
  const skills = `${panel(C.x, C.y, C.w, C.h, U, { fill: PAL.N, light: PAL.q, dark: PAL.o })}
${text('SKILL TREE', C.x + 24, C.y + 32, U, PAL.y)}
${tree}
${sum === 0 ? text('NO PUBLIC CODE YET.', C.x + 24, C.y + 100, U, PAL.g) : ''}`;

  const css = `
.pop{animation:pop .1s steps(1) both}
@keyframes pop{from{opacity:0}}`;

  const body = card(W, H, `${header(W, 'PLAYER STATS', `PUBLIC DATA · ${stamp(now)}`)}${portrait}${statsPanel}${skills}`);
  const langText = top.map(([lang, n]) => `${lang} ${sum ? ((n / sum) * 100).toFixed(1) : 0}%`).join(', ');
  return svgDoc({
    w: W,
    h: H,
    title: 'Player stats',
    desc: `Level ${level}, ${xp} of ${XP_PER_LEVEL} XP. ${total} contributions in the last 12 months over ${active} days, best streak ${longest} days, current streak ${current} days, ${stats.repos} public repos, ${stats.stars} stars. Languages: ${langText}.`,
    css,
    body,
  });
}

// ------------------------------------------------------------------ level select: Kavach (1-1)

function buildKavach() {
  const W = 1280;
  const H = 560;
  const SP = 8;
  const px = 1024;
  const py = 120;
  const sx = px + 2 * SP;
  const sy = py + 4 * SP;
  const sw = 12 * SP;
  const sh = 21 * SP;

  // 6 s loop: unlocked, a scan line sweeps the screen in 350 ms (7 steps of 50 ms), locked, unlocked.
  const css = `
.lk{opacity:0;animation:lk 6s steps(1) infinite}
@keyframes lk{45.83%{opacity:1}90%{opacity:0}}
.ul{animation:ul 6s steps(1) infinite}
@keyframes ul{45.83%{opacity:0}90%{opacity:1}}
.scan{opacity:0;animation:scan 6s steps(1) infinite}
@keyframes scan{40%{opacity:1}45.83%{opacity:0}}
.scanMove{animation:scanMove 6s infinite}
@keyframes scanMove{0%,40%{transform:translateY(0)}45.83%,100%{transform:translateY(${sh - SP}px)}}
.scanMove{animation-timing-function:steps(7,end)}`;

  const lockX = sx + (sw - 12 * SP) / 2;
  const lockY = sy + 40;
  const phone = `${sprite(PHONE, px, py, SP)}
<g class="ul">${sprite(PHONE_HOME, sx, sy, SP)}</g>
<g class="lk">
<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="${PAL.o}"/>
${sprite(LOCK.shackleShut, lockX, lockY, SP)}
${sprite(LOCK.body, lockX, lockY + 4 * SP, SP)}
</g>
<g class="scan"><g class="scanMove"><rect x="${sx}" y="${sy}" width="${sw}" height="${SP}" fill="${PAL.v}"/></g></g>
<g class="ul">${text('UNLOCKED', px + 64, py + 28 * SP + 24, U, PAL.g, { anchor: 'middle' })}</g>
<g class="lk">${text('LOCKED', px + 64, py + 28 * SP + 24, U, PAL.v, { anchor: 'middle' })}</g>`;

  const left = 48;
  const maxW = px - left - 64;
  const body = card(
    W,
    H,
    `${text('WORLD 1-1', 32, 32, U, PAL.g)}
${chip(W - 32, 24, 'IN PROGRESS', PAL.v, { blink: true })}
${twoTone('KAVACH', left, 88, 16, PAL.w, PAL.W)}
${fitText('BOSS: THE MISSED EMI.', left, 224, U, PAL.r, maxW)}
${fitText('ANDROID DEVICE OWNER APP, RETAILER APP', left, 264, U, PAL.w, maxW)}
${fitText('AND A CLOUD BACKEND. THE SHOP CALLS', left, 300, U, PAL.w, maxW)}
${fitText('EVERY LOCK AND UNLOCK.', left, 336, U, PAL.w, maxW)}
${panel(left, 376, 280, 104, U, { fill: PAL.N, light: PAL.q, dark: PAL.o })}
${text('LOCK SPEED', left + 24, 396, U, PAL.g)}
${text('350MS', left + 24, 428, 8, PAL.v, { shadow: PAL.o })}
${panel(left + 304, 376, 280, 104, U, { fill: PAL.N, light: PAL.q, dark: PAL.o })}
${text('AUTO-LOCKS', left + 328, 396, U, PAL.g)}
${text('ZERO', left + 328, 428, 8, PAL.w, { shadow: PAL.o })}
${fitText('KOTLIN · NODE · NEXT.JS · SQLITE · AWS', left, 504, U, PAL.G, maxW)}
${phone}`,
  );

  return svgDoc({
    w: W,
    h: H,
    title: 'World 1-1: Kavach',
    desc: 'World 1-1, Kavach, in progress. Boss: the missed EMI. An Android Device Owner app, a retailer app and a cloud backend; the shop calls every lock and unlock. Lock speed 350 ms, zero auto-locks. Kotlin, Node, Next.js, SQLite, AWS. A pixel phone locks and unlocks on loop.',
    css,
    body,
  });
}

// ------------------------------------------------------------------ level select: half cards

function halfCard({ world, title, lines, stack, status, colour, scene, css = '', desc }) {
  const W = 640;
  const maxW = W - 96;
  const titleY = 352;
  const titleStep = 72;
  const descY = titleY + title.length * titleStep + 8;
  const descStep = 36;
  const stackY = descY + lines.length * descStep + 20;
  const H = stackY + 7 * U + 40;
  const body = card(
    W,
    H,
    `${text(world, 32, 32, U, PAL.g)}
${chip(W - 32, 24, status, colour)}
<rect x="32" y="88" width="${W - 64}" height="232" fill="${PAL.o}"/>
<rect x="${32 + U}" y="${88 + U}" width="${W - 64 - 2 * U}" height="${232 - 2 * U}" fill="${PAL.N}"/>
${scene({ x: 32 + U, y: 88 + U, w: W - 64 - 2 * U, h: 232 - 2 * U })}
${title.map((line, k) => twoTone(line, 48, titleY + k * titleStep, 8, PAL.w, PAL.W)).join('')}
${lines.map((line, k) => fitText(line, 48, descY + k * descStep, U, PAL.w, maxW)).join('')}
${fitText(stack, 48, stackY, U, PAL.G, maxW)}`,
  );
  return svgDoc({ w: W, h: H, title: `${world}: ${title.join(' ')}`, desc, css, body });
}

function buildDirectorsCut() {
  return halfCard({
    world: 'WORLD 1-2',
    title: ["DIRECTOR'S", 'CUT'],
    lines: ['MY PORTFOLIO,', 'CUT LIKE A FILM.'],
    stack: 'NEXT.JS · GSAP · WEBGL',
    status: 'CLEARED ★★★',
    colour: PAL.y,
    desc: "World 1-2, Director's Cut, cleared with three stars: my portfolio, cut like a film. Next.js, GSAP, WebGL. A pixel film camera throws a flickering blue lens flare.",
    css: `
.beam{animation:beam .5s steps(1) infinite}
@keyframes beam{50%{transform:translateX(16px)}}`,
    scene: ({ x, y, w, h }) => {
      const SP = 8;
      const camX = x + 40;
      const camY = y + (h - 16 * SP) / 2;
      const lensY = camY + 8 * SP;
      let beam = '';
      for (let bx = camX + 20 * SP; bx < x + w; bx += 32) {
        beam += `<rect x="${bx}" y="${lensY - 8}" width="16" height="8" fill="${PAL.c}"/><rect x="${bx + 8}" y="${lensY}" width="16" height="8" fill="${PAL.b}"/>`;
      }
      return `<rect x="${x}" y="${y}" width="${w}" height="24" fill="${PAL.o}"/>
<rect x="${x}" y="${y + h - 24}" width="${w}" height="24" fill="${PAL.o}"/>
<g class="beam">${beam}</g>
${sprite(CAMERA, camX, camY, SP)}`;
    },
  });
}

function buildRajat() {
  return halfCard({
    world: 'WORLD 1-3',
    title: ['RAJAT', 'CATERERS'],
    lines: ['CLIENT SITE FOR A', 'CATERING BUSINESS.'],
    stack: 'NEXT.JS · TAILWIND · LENIS',
    status: 'CLEARED',
    colour: PAL.a,
    desc: 'World 1-3, Rajat Caterers, cleared: a client site for a catering business. Next.js, Tailwind, Lenis. A pixel cooking pot steams over a flame.',
    css: `
.st1{animation:st 1s steps(1) infinite}
.st2{opacity:0;animation:st2 1s steps(1) infinite}
@keyframes st{50%{opacity:0}}
@keyframes st2{50%{opacity:1}}
.flame{animation:flame .4s steps(1) infinite}
@keyframes flame{50%{transform:translateY(-4px)}}`,
    scene: ({ x, y, w, h }) => {
      const SP = 8;
      const potX = x + (w - 20 * SP) / 2;
      const potY = y + h - 14 * SP - 16;
      return `<g class="st1">${sprite(STEAM[0], potX + 2 * SP, potY - 5 * SP, SP)}</g>
<g class="st2">${sprite(STEAM[1], potX + 2 * SP, potY - 5 * SP, SP)}</g>
${sprite(POT.slice(0, 12), potX, potY, SP)}
<g class="flame">${sprite(POT.slice(12), potX, potY + 12 * SP, SP)}</g>`;
    },
  });
}

// ------------------------------------------------------------------ level map (contribution platforms)

function buildMap(days, now = new Date()) {
  const W = 1280;
  const H = 536;
  const dow0 = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const placed = days.map((d, k) => ({ ...d, week: Math.floor((k + dow0) / 7) }));
  const nWeeks = placed[placed.length - 1].week + 1;
  const weeks = Array.from({ length: nWeeks }, () => 0);
  for (const d of placed) weeks[d.week] += d.count;
  const maxWeek = Math.max(1, ...weeks);
  const col = 20;
  const x0 = Math.round((W - nWeeks * col) / 2 / U) * U;
  const ground = 400;
  const total = days.reduce((s, d) => s + d.count, 0);
  const active = days.filter((d) => d.count > 0).length;
  const { longest, current } = streaks(days);

  let blocks = '';
  let coins = '';
  weeks.forEach((n, w) => {
    if (n === 0) return;
    const stack = Math.max(1, Math.round((n / maxWeek) * 8));
    const bx = x0 + w * col;
    for (let k = 0; k < stack; k++) {
      const by = ground - (k + 1) * col;
      blocks += `<rect x="${bx}" y="${by}" width="${col}" height="${col}" fill="${PAL.o}"/><rect x="${bx + U}" y="${by + U}" width="${col - 2 * U}" height="${col - 2 * U}" fill="${PAL.b}"/><rect x="${bx + U}" y="${by + U}" width="${U}" height="${U}" fill="${PAL.c}"/>`;
    }
    const coinY = ground - (stack + 1) * col - 24;
    const delay = `animation-delay:-${((w % 4) * 0.15).toFixed(2)}s`;
    coins += `<g class="c1" style="${delay}">${sprite(COIN[0], bx - 6, coinY, U)}</g><g class="c2" style="${delay}">${sprite(COIN[1], bx - 6, coinY, U)}</g>`;
  });

  let months = '';
  let lastX = -Infinity;
  for (const d of placed) {
    if (!d.date.endsWith('-01')) continue;
    const mx = x0 + d.week * col;
    if (mx - lastX < 88 || mx > W - 96) continue;
    lastX = mx;
    months += `<rect x="${mx}" y="${ground + 40}" width="${U}" height="12" fill="${PAL.G}"/>${text(MONTHS[Number(d.date.slice(5, 7)) - 1], mx + 8, ground + 44, U, PAL.g)}`;
  }

  let groundTiles = '';
  for (let gx = 16; gx < W - 16; gx += 32) {
    groundTiles += `<rect x="${gx}" y="${ground}" width="32" height="32" fill="${PAL.Y}"/><rect x="${gx}" y="${ground}" width="32" height="${U}" fill="${PAL.y}"/><rect x="${gx + 28}" y="${ground}" width="${U}" height="32" fill="${PAL.o}"/><rect x="${gx}" y="${ground + 16}" width="32" height="${U}" fill="${PAL.o}"/>`;
  }

  const runY = ground - 16 * U;
  const runDur = (nWeeks * 0.3).toFixed(1);
  const css = `
.run{animation:run ${runDur}s steps(${nWeeks},end) infinite}
@keyframes run{from{transform:translateX(${x0 - 24}px)}to{transform:translateX(${x0 - 24 + nWeeks * col}px)}}
.ra{animation:fa .3s steps(1) infinite}
.rb{opacity:0;animation:fb .3s steps(1) infinite}
@keyframes fa{50%{opacity:0}}
@keyframes fb{50%{opacity:1}}
.c1{animation:fa .6s steps(1) infinite}
.c2{opacity:0;animation:fb .6s steps(1) infinite}`;

  const body = card(
    W,
    H,
    `${sky(W, H, 3, { stars: 30, bands: [[PAL.n, 0.5], [PAL.N, 1]] })}
${header(W, 'LEVEL MAP', 'LAST 52 WEEKS OF COMMITS')}
${blocks}
${coins}
${groundTiles}
<g class="run"><g class="ra">${sprite(RUNNER.a, 0, runY, U)}</g><g class="rb">${sprite(RUNNER.b, 0, runY, U)}</g></g>
${months}
${text(`COINS ${total}`, 32, H - 52, U, PAL.y)}
${text(`DAYS ${active}`, 272, H - 52, U, PAL.w)}
${text(`BEST ${longest}D`, 472, H - 52, U, PAL.w)}
${text(`NOW ${current}D`, 680, H - 52, U, PAL.w)}
${text(stamp(now), W - 32, H - 52, U, PAL.g, { anchor: 'end' })}`,
  );

  return svgDoc({
    w: W,
    h: H,
    title: 'Level map',
    desc: `My last 52 weeks of GitHub activity as a platformer level: each week with commits is a stack of blocks with a coin on top. ${total} contributions (coins) over ${active} days, best streak ${longest} days, current streak ${current} days. Rendered ${stamp(now)}.`,
    defs: ditherDefs([[PAL.n, PAL.N]]),
    css,
    body,
  });
}

// ------------------------------------------------------------------ end screen

function buildEnd() {
  const W = 1280;
  const H = 400;
  const s = 8;
  const digitX = W / 2 + textWidth('CONTINUE? ', s) / 2 - textWidth('0', s) / 2;
  const lineY = 152;
  let digits = '';
  for (let k = 0; k < 10; k++) digits += text(String(9 - k), digitX, lineY + k * 80, s, PAL.r, { shadow: PAL.o });
  const css = `
.count{animation:count 10s steps(10,end) infinite}
@keyframes count{to{transform:translateY(-800px)}}`;
  const label = 'CONTINUE? ';
  const labelX = W / 2 - textWidth(`${label}0`, s) / 2;
  const body = card(
    W,
    H,
    `${sky(W, H, 11, { stars: 40, bands: [[PAL.n, 0.6], [PAL.N, 1]] })}
${twoTone('THANKS FOR PLAYING!', W / 2 - textWidth('THANKS FOR PLAYING!', s) / 2, 56, s, PAL.y, PAL.a)}
${text(label, labelX, lineY, s, PAL.w, { shadow: PAL.o })}
<clipPath id="digit"><rect x="${digitX - 4}" y="${lineY - 4}" width="${textWidth('0', s) + 16}" height="${7 * s + 16}"/></clipPath>
<g clip-path="url(#digit)"><g class="count">${digits}</g></g>
${text('▶ AWER.MOV@GMAIL.COM', W / 2, 264, U, PAL.c, { anchor: 'middle' })}
${text('KAVACHLOCK.TECH · BHOPAL > BANGALORE', W / 2, 304, U, PAL.g, { anchor: 'middle' })}
<g class="blink">${text('INSERT COIN TO COLLABORATE', W / 2, 344, U, PAL.y, { anchor: 'middle' })}</g>`,
  );
  return svgDoc({
    w: W,
    h: H,
    title: 'Thanks for playing',
    desc: 'Thanks for playing! Continue? Countdown from 9. Email awer.mov@gmail.com. kavachlock.tech. Bhopal to Bangalore. Insert coin to collaborate.',
    css,
    body,
  });
}

// ------------------------------------------------------------------ avatar (32 x 32 pixel portrait -> 1024 px PNG)

function buildAvatar() {
  const G = 32;
  const rand = rng(64);
  const bg = Array.from({ length: G }, (_, y) => {
    let row = '';
    for (let x = 0; x < G; x++) {
      let ch = y < 14 ? 'n' : y < 22 ? ((x + y) % 2 === 0 && y < 16 ? 'N' : y < 16 ? 'n' : 'N') : 'q';
      if (y >= 20 && y < 22) ch = (x + y) % 2 === 0 ? 'q' : 'N';
      row += ch;
    }
    return row;
  });
  // stars
  for (let k = 0; k < 14; k++) {
    const x = Math.floor(rand() * G);
    const y = Math.floor(rand() * 12);
    bg[y] = `${bg[y].slice(0, x)}${rand() < 0.5 ? 'w' : 'c'}${bg[y].slice(x + 1)}`;
  }
  // anamorphic blue streak behind the character, a nod to the portfolio flare
  bg[17] = 'b'.repeat(G);
  bg[18] = `${'B'.repeat(6)}${'c'.repeat(20)}${'B'.repeat(6)}`;
  bg[19] = 'b'.repeat(G);
  return spritesToPNG(G, G, 32, [
    { rows: bg, x: 0, y: 0 },
    { rows: PLAYER.thumbs, x: 4, y: 3 },
  ], PAL.n);
}

// ------------------------------------------------------------------ main

function write(name, svg) {
  writeFileSync(join(ASSETS, name), svg);
  console.log(`${name.padEnd(30)} ${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB`);
}

async function main() {
  mkdirSync(ASSETS, { recursive: true });
  const liveOnly = process.argv.includes('--live');
  if (!liveOnly) {
    write('hero.svg', buildHero());
    BUTTONS.forEach((button, k) => write(button.file, buildButton(button, k)));
    write('tools.svg', buildTools());
    write('level-1-1-kavach.svg', buildKavach());
    write('level-1-2-directors-cut.svg', buildDirectorsCut());
    write('level-1-3-rajat-caterers.svg', buildRajat());
    write('end.svg', buildEnd());
    mkdirSync(join(ROOT, 'avatar'), { recursive: true });
    const png = buildAvatar();
    writeFileSync(join(ROOT, 'avatar', 'avatar.png'), png);
    console.log(`${'avatar/avatar.png'.padEnd(30)} ${(png.length / 1024).toFixed(1)} KB`);
  }
  const days = await fetchContributions();
  const stats = await fetchStats();
  write('stats.svg', buildStats(stats, days));
  write('map.svg', buildMap(days));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
