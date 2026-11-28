#!/usr/bin/env node
// Builds every animated SVG in assets/ for the aweryessuika profile README.
//
//   node scripts/build.mjs             -> all assets
//   node scripts/build.mjs --live      -> only the data-driven assets/timeline.svg + assets/stats.svg (run daily by .github/workflows/the-edit.yml)
//
// No dependencies. Fonts are subset woff2 files in fonts/ and get embedded as data URIs,
// because GitHub serves README images through a proxy that blocks external font requests.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'assets');
const USER = 'aweryessuika';

// Palette and curves come from the Director's Cut portfolio (Awer_porfolio/tailwind.config.ts).
const C = {
  ink: '#050608',
  ink2: '#0B0D12',
  ink3: '#14171E',
  line: '#232833',
  bone: '#ECE8E1',
  bone2: '#D9D4CB',
  mute: '#8A8F98',
  dim: '#5E636D',
  flare: '#4D8DFF',
  flareSoft: '#8FD3FF',
  rec: '#FF453A',
  army: '#A3B86C',
  saffron: '#E8A25B',
};
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const EASE_IO = 'cubic-bezier(0.77, 0, 0.175, 1)';

const metrics = JSON.parse(readFileSync(join(ROOT, 'fonts', 'metrics.json'), 'utf8'));

// class name -> font file, family, style. Every SVG only embeds the classes it uses.
const FONT_CLASSES = {
  d: { file: 'anton', family: 'Anton', style: 'normal', fallback: 'Impact, sans-serif' },
  s: { file: 'instrument-serif', family: 'Instrument Serif', style: 'normal', fallback: 'Georgia, serif' },
  i: { file: 'instrument-serif-italic', family: 'Instrument Serif', style: 'italic', fallback: 'Georgia, serif' },
  m: { file: 'jetbrains-mono', family: 'JetBrains Mono', style: 'normal', fallback: 'ui-monospace, monospace' },
};
const fontData = new Map();
function fontBase64(file) {
  if (!fontData.has(file)) fontData.set(file, readFileSync(join(ROOT, 'fonts', `${file}.woff2`)).toString('base64'));
  return fontData.get(file);
}

const r = (n) => Math.round(n * 100) / 100;

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function measure(text, file, size, tracking = 0) {
  const m = metrics[file];
  let units = 0;
  let count = 0;
  for (const ch of text) {
    const adv = m.adv[ch] ?? m.adv[' '];
    if (adv === undefined) throw new Error(`Font ${file} has no width for "${ch}"`);
    units += adv;
    count += 1;
  }
  return (units / m.upm) * size + tracking * count;
}

function capHeight(file, size) {
  return (metrics[file].capHeight / metrics[file].upm) * size;
}

const FILE_OF = { d: 'anton', s: 'instrument-serif', i: 'instrument-serif-italic', m: 'jetbrains-mono' };

// One <text>. opts: cls (d|s|i|m), size, fill, anchor, ls (letter-spacing), op, cl (extra classes), style, attrs
function t(x, y, str, o = {}) {
  const cls = [o.cls ?? 'm', o.cl].filter(Boolean).join(' ');
  const a = [
    `x="${r(x)}"`,
    `y="${r(y)}"`,
    `class="${cls}"`,
    `font-size="${o.size ?? 18}"`,
    `fill="${o.fill ?? C.bone}"`,
  ];
  if (o.anchor) a.push(`text-anchor="${o.anchor}"`);
  if (o.ls) a.push(`letter-spacing="${o.ls}"`);
  if (o.op !== undefined) a.push(`opacity="${o.op}"`);
  if (o.style) a.push(`style="${o.style}"`);
  if (o.attrs) a.push(o.attrs);
  return `<text ${a.join(' ')}>${o.raw ?? esc(str)}</text>`;
}

const BASE_CSS = `
.fb{transform-box:fill-box;transform-origin:center}
.blink{animation:blink 1.6s steps(1) infinite}
@keyframes blink{50%{opacity:.18}}
.up{animation:up .9s ${EASE_OUT} both}
@keyframes up{from{opacity:0;transform:translateY(14px)}}
.fade{animation:fade 1.2s ${EASE_OUT} both}
@keyframes fade{from{opacity:0}}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}
`;

function svgDoc({ w, h, title, desc, defs = '', css = '', body }) {
  const used = new Set();
  for (const m of body.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) if (FONT_CLASSES[c]) used.add(c);
  let fontCss = '';
  for (const c of used) {
    const f = FONT_CLASSES[c];
    fontCss += `@font-face{font-family:'${f.family}';font-style:${f.style};font-weight:400;src:url(data:font/woff2;base64,${fontBase64(f.file)}) format('woff2')}\n`;
    fontCss += `.${c}{font-family:'${f.family}',${f.fallback};font-style:${f.style};font-weight:400}\n`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title desc">
<title id="title">${esc(title)}</title>
<desc id="desc">${esc(desc)}</desc>
<defs>
<style>
${fontCss}${BASE_CSS}${css}
</style>
${defs}
</defs>
${body}
</svg>
`;
}

// Rounded dark frame with grain + vignette. Returns { defs, open, overlay, end, close }.
function frame(w, h, { fill = C.ink2, grain = 0.07, vignette = 0.55, radius = 24 } = {}) {
  const defs = `
<clipPath id="frame"><rect width="${w}" height="${h}" rx="${radius}"/></clipPath>
<filter id="grain" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" seed="7"/>
  <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.4 0 0 0 -0.62"/>
</filter>
<radialGradient id="vignette" cx="50%" cy="50%" r="75%">
  <stop offset="55%" stop-color="${C.ink}" stop-opacity="0"/>
  <stop offset="100%" stop-color="${C.ink}" stop-opacity="${vignette}"/>
</radialGradient>`;
  const open = `<g clip-path="url(#frame)">
<rect width="${w}" height="${h}" fill="${fill}"/>`;
  const overlay = `<rect width="${w}" height="${h}" fill="url(#vignette)"/>
<rect width="${w}" height="${h}" filter="url(#grain)" opacity="${grain}"/>`;
  const end = `</g>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${radius}" fill="none" stroke="${C.line}"/>`;
  return { defs, open, overlay, end, close: `${overlay}\n${end}` };
}

function brackets(x, y, w, h, len, stroke, op, sw = 2) {
  const d = [
    `M${x} ${y + len}V${y}H${x + len}`,
    `M${x + w - len} ${y}H${x + w}V${y + len}`,
    `M${x + w} ${y + h - len}V${y + h}H${x + w - len}`,
    `M${x + len} ${y + h}H${x}V${y + h - len}`,
  ].join('');
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="${op}" stroke-width="${sw}"/>`;
}

function chip(x, cy, label, color, { anchor = 'start', blink = false } = {}) {
  const size = 16;
  const ls = 1.6;
  const padX = 16;
  const dot = 8;
  const gap = 10;
  const tw = measure(label, 'jetbrains-mono', size, ls) - ls;
  const w = padX + dot + gap + tw + padX;
  const h = 34;
  const x0 = anchor === 'end' ? x - w : x;
  return `<g>
<rect x="${r(x0)}" y="${r(cy - h / 2)}" width="${r(w)}" height="${h}" rx="${h / 2}" fill="${color}" fill-opacity=".08" stroke="${color}" stroke-opacity=".38"/>
<circle cx="${r(x0 + padX + dot / 2)}" cy="${r(cy)}" r="${dot / 2}" fill="${color}"${blink ? ' class="blink"' : ''}/>
${t(x0 + padX + dot + gap, cy + size * 0.36, label, { size, ls, fill: color })}
</g>`;
}

// Running SMPTE-style timecode HH:MM:SS:FF at 24 fps. Each digit column is a strip of glyphs
// moved with steps() so it ticks like a real counter. Starts at 00:00:00:00 when the image loads.
function timecode(id, x, y, size, fill) {
  const cw = size * 0.6;
  const lh = size * 1.3;
  const columns = [
    { chars: 0, values: ['00'], dur: 0 },
    { chars: 3, values: ['0', '1', '2', '3', '4', '5'], dur: 3600 },
    { chars: 4, values: [...'0123456789'], dur: 600 },
    { chars: 6, values: ['0', '1', '2', '3', '4', '5'], dur: 60 },
    { chars: 7, values: [...'0123456789'], dur: 10 },
    { chars: 9, values: Array.from({ length: 24 }, (_, k) => String(k).padStart(2, '0')), dur: 1 },
  ];
  let css = '';
  let body = `<clipPath id="${id}-win"><rect x="${r(x - 2)}" y="${r(y - size * 0.92)}" width="${r(cw * 11 + 4)}" height="${r(size * 1.18)}"/></clipPath>`;
  body += t(x + cw * 2, y, ':', { size, fill, cls: 'm' });
  body += t(x + cw * 5, y, ':', { size, fill, cls: 'm' });
  body += t(x + cw * 8, y, ':', { size, fill, cls: 'm' });
  body += `<g clip-path="url(#${id}-win)">`;
  columns.forEach((col, k) => {
    const cx = x + col.chars * cw;
    const glyphs = col.values.map((v, n) => t(cx, y + n * lh, v, { size, fill, cls: 'm' })).join('');
    if (!col.dur) {
      body += glyphs;
      return;
    }
    const name = `${id}-c${k}`;
    css += `.${name}{animation:${name} ${col.dur}s steps(${col.values.length}) infinite}@keyframes ${name}{to{transform:translateY(-${r(col.values.length * lh)}px)}}\n`;
    body += `<g class="${name}">${glyphs}</g>`;
  });
  body += '</g>';
  return { body, css, width: cw * 11 };
}

// ---------------------------------------------------------------- hero

function buildHero() {
  const W = 1280;
  const H = 640;
  const BAR = 56;
  const f = frame(W, H, { fill: C.ink, grain: 0.08, vignette: 0.7 });

  const name1 = 'PRANJAY';
  const name2 = 'RATHORE';
  const avail = W - 96 * 2;
  const size = Math.min(176, Math.floor(avail / measure(`${name1} ${name2}`, 'anton', 1)));
  const cap = capHeight('anton', size);
  const baseline = 352;
  const x2 = 96 + measure(`${name1} `, 'anton', size);

  const tcX = W - 48 - 19 * 0.6 * 11;
  const tcPlaced = timecode('tc', tcX, 36, 19, C.bone);

  const scrubX0 = 300;
  const scrubX1 = 1100;
  let ticks = '';
  for (let x = scrubX0; x <= scrubX1; x += 20) {
    const major = (x - scrubX0) % 100 === 0;
    ticks += `<line x1="${x}" x2="${x}" y1="${major ? 604 : 608}" y2="616" stroke="${C.mute}" stroke-opacity="${major ? 0.7 : 0.35}"/>`;
  }

  const css = `
.barT{transform:translateY(-${H / 2 - BAR}px);animation:barT 1.3s ${EASE_IO} .15s both}
@keyframes barT{from{transform:translateY(0)}}
.barB{transform:translateY(${H / 2 - BAR}px);animation:barB 1.3s ${EASE_IO} .15s both}
@keyframes barB{from{transform:translateY(0)}}
.rise{animation:rise 1.1s ${EASE_OUT} both}
@keyframes rise{from{transform:translateY(${r(cap + 48)}px)}}
.drift{animation:drift 11s ease-in-out infinite alternate}
@keyframes drift{from{transform:translateX(-70px)}to{transform:translateX(70px)}}
.breathe{animation:breathe 4.5s ease-in-out infinite alternate}
@keyframes breathe{from{opacity:.16}to{opacity:.32}}
.streak{animation:streak 1.9s ${EASE_OUT} .55s both}
@keyframes streak{from{transform:scaleX(.04);opacity:0}}
.ph{animation:ph 30s linear infinite}
@keyframes ph{to{transform:translateX(${scrubX1 - scrubX0}px)}}
${tcPlaced.css}`;

  const defs = `${f.defs}
<filter id="blurL" x="-30%" y="-400%" width="160%" height="900%"><feGaussianBlur stdDeviation="22"/></filter>
<filter id="blurS" x="-20%" y="-400%" width="140%" height="900%"><feGaussianBlur stdDeviation="1.6"/></filter>
<filter id="blurM" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="26"/></filter>
<clipPath id="nameWin"><rect x="0" y="${r(baseline - cap - 12)}" width="${W}" height="${r(cap + 30)}"/></clipPath>`;

  const body = `${f.open}
<g class="drift">
  <ellipse cx="640" cy="${r(baseline - cap * 0.48)}" rx="600" ry="46" fill="${C.flare}" filter="url(#blurL)" class="breathe"/>
  <circle cx="842" cy="${r(baseline - cap * 0.48)}" r="54" fill="${C.flareSoft}" filter="url(#blurM)" opacity=".35"/>
  <ellipse cx="640" cy="${r(baseline - cap * 0.48)}" rx="780" ry="2.6" fill="${C.flareSoft}" filter="url(#blurS)" opacity=".85" class="streak fb"/>
</g>
${brackets(40, BAR + 30, W - 80, H - BAR * 2 - 60, 30, C.bone, 0.45)}
${t(96, 196, "AWER  —  A DIRECTOR'S CUT", { size: 19, ls: 4, fill: C.mute, cl: 'up', style: 'animation-delay:.75s' })}
<g clip-path="url(#nameWin)">
  ${t(96, baseline, name1, { cls: 'd', size, fill: C.bone, cl: 'rise', style: 'animation-delay:.85s' })}
  ${t(x2, baseline, name2, { cls: 'd', size, fill: C.bone, cl: 'rise', style: 'animation-delay:.95s' })}
</g>
${t(96, 428, '', {
  cls: 's',
  size: 42,
  fill: C.bone2,
  cl: 'up',
  style: 'animation-delay:1.25s',
  raw: `I direct <tspan class="i" fill="${C.bone}">generative video</tspan>, and build the web it lives on.`,
})}
<g class="up" style="animation-delay:1.4s">
  ${t(96, 500, 'DIRECTOR  ·  EDITOR  ·  ENGINEER', { size: 19, ls: 3, fill: C.mute })}
  ${t(W - 96, 500, 'BHOPAL — BANGALORE', { size: 19, ls: 3, fill: C.mute, anchor: 'end' })}
</g>
${f.overlay}
<rect class="barT" x="0" y="0" width="${W}" height="${H / 2}" fill="#000"/>
<rect class="barB" x="0" y="${H / 2}" width="${W}" height="${H / 2}" fill="#000"/>
<g class="fade" style="animation-delay:1.1s">
  <circle cx="54" cy="30" r="7" fill="${C.rec}" class="blink"/>
  ${t(72, 36, 'REC', { size: 19, ls: 2, fill: C.bone })}
  ${t(132, 36, 'CAM A  ·  24 FPS  ·  2.39:1', { size: 19, ls: 1.5, fill: C.mute })}
  ${t(tcX - 18, 36, 'TC', { size: 19, ls: 1.5, fill: C.mute, anchor: 'end' })}
  ${tcPlaced.body}
  ${t(48, 618, 'SC.00  OPENING TITLES', { size: 17, ls: 1.5, fill: C.mute })}
  ${t(W - 48, 618, "REEL '26", { size: 17, ls: 1.5, fill: C.mute, anchor: 'end' })}
  ${ticks}
  <line x1="${scrubX0}" x2="${scrubX1}" y1="616" y2="616" stroke="${C.mute}" stroke-opacity=".5"/>
  <g class="ph">
    <line x1="${scrubX0}" x2="${scrubX0}" y1="596" y2="622" stroke="${C.flare}" stroke-width="2"/>
    <path d="M${scrubX0 - 6} 594h12l-6 7z" fill="${C.flare}"/>
  </g>
</g>
${f.end}`;

  return svgDoc({
    w: W,
    h: H,
    title: 'Pranjay Rathore',
    desc: 'Opening title card: Pranjay Rathore. I direct generative video, and build the web it lives on. Director, editor, engineer. Bhopal to Bangalore.',
    defs,
    css,
    body,
  });
}

// ---------------------------------------------------------------- scene 01: Kavach (featured)

function buildKavach() {
  const W = 1280;
  const H = 590;
  const f = frame(W, H);
  const A = C.army;

  // Phone
  const px = 968;
  const py = 92;
  const pw = 200;
  const ph = 396;
  const sx = px + 11;
  const sy = py + 11;
  const sw = pw - 22;
  const sh = ph - 22;
  let apps = '';
  const appSize = 30;
  const appGap = (sw - 4 * appSize) / 5;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const ax = sx + appGap + col * (appSize + appGap);
      const ay = sy + 78 + row * (appSize + 22);
      const tone = ['#1F2633', '#252D3B', '#1B212C', '#2A3242'][(row + col * 3) % 4];
      apps += `<rect x="${r(ax)}" y="${r(ay)}" width="${appSize}" height="${appSize}" rx="9" fill="${tone}"/>`;
    }
  }
  let dock = '';
  for (let col = 0; col < 4; col++) {
    const ax = sx + appGap + col * (appSize + appGap);
    dock += `<rect x="${r(ax)}" y="${r(sy + sh - 52)}" width="${appSize}" height="${appSize}" rx="9" fill="#2A3242"/>`;
  }
  const lockCx = sx + sw / 2;
  const lockCy = sy + sh / 2 - 24;

  // 6 s loop: unlocked, then a 350 ms lock, hold, then a 350 ms unlock. 350 ms = 5.83% of 6 s.
  const css = `
.lk{animation:lk 6s ${EASE_OUT} infinite}
@keyframes lk{0%,40%{opacity:0}45.83%,90%{opacity:1}95.83%,100%{opacity:0}}
.ul{animation:ul 6s ${EASE_OUT} infinite}
@keyframes ul{0%,40%{opacity:1}45.83%,90%{opacity:0}95.83%,100%{opacity:1}}
.shackle{animation:shackle 6s ${EASE_OUT} infinite}
@keyframes shackle{0%,40%{transform:translateY(-9px)}45.83%,90%{transform:translateY(0)}95.83%,100%{transform:translateY(-9px)}}
.scan{animation:scan 6s linear infinite}
@keyframes scan{0%,40%{transform:translateY(0);opacity:0}41%{opacity:.6}45.83%{transform:translateY(${sh}px);opacity:0}100%{transform:translateY(${sh}px);opacity:0}}`;

  const phone = `
<g>
  <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="34" fill="#0A0C10" stroke="${C.bone2}" stroke-opacity=".35" stroke-width="2"/>
  <clipPath id="screen"><rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="25"/></clipPath>
  <g clip-path="url(#screen)">
    <rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="${C.ink3}"/>
    ${t(sx + 18, sy + 30, '10:24', { size: 13, fill: C.bone2 })}
    <rect x="${sx + sw - 44}" y="${sy + 21}" width="24" height="11" rx="3" fill="none" stroke="${C.bone2}" stroke-opacity=".7"/>
    <rect x="${sx + sw - 42}" y="${sy + 23}" width="16" height="7" rx="1.5" fill="${C.bone2}" fill-opacity=".7"/>
    ${apps}${dock}
    <g class="lk">
      <rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="#0B0E08"/>
      <rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="${A}" fill-opacity=".06"/>
      <path class="shackle" d="M${lockCx - 15} ${lockCy}v-12a15 15 0 0 1 30 0v12" fill="none" stroke="${A}" stroke-width="5" stroke-linecap="round"/>
      <rect x="${lockCx - 24}" y="${lockCy}" width="48" height="38" rx="8" fill="${A}"/>
      <circle cx="${lockCx}" cy="${lockCy + 17}" r="4.5" fill="#0B0E08"/>
      <rect x="${lockCx - 1.5}" y="${lockCy + 19}" width="3" height="9" rx="1.5" fill="#0B0E08"/>
      ${t(lockCx, lockCy + 82, 'LOCKED BY', { size: 13, ls: 2, fill: A, anchor: 'middle' })}
      ${t(lockCx, lockCy + 102, 'YOUR RETAILER', { size: 13, ls: 2, fill: A, anchor: 'middle' })}
      ${t(lockCx, lockCy + 138, 'Pay your EMI to unlock', { cls: 'i', size: 17, fill: C.bone2, anchor: 'middle' })}
    </g>
    <rect class="scan" x="${sx}" y="${sy - 3}" width="${sw}" height="3" fill="${A}"/>
  </g>
  <rect x="${px + pw / 2 - 28}" y="${py + 17}" width="56" height="15" rx="7.5" fill="#000"/>
</g>
<g>
  ${t(px + pw / 2, py + ph + 44, 'UNLOCKED', { size: 17, ls: 3, fill: C.mute, anchor: 'middle', cl: 'ul' })}
  ${t(px + pw / 2, py + ph + 44, 'LOCKED', { size: 17, ls: 3, fill: A, anchor: 'middle', cl: 'lk' })}
</g>`;

  const kick = 'SC.01';
  const body = `${f.open}
<ellipse cx="${px + pw / 2}" cy="${py + ph / 2}" rx="260" ry="240" fill="${A}" opacity=".07" filter="url(#soft)"/>
${t(64, 64, kick, { size: 18, ls: 2, fill: C.bone })}
${t(64 + measure(kick, 'jetbrains-mono', 18, 2) + 22, 64, 'KAVACH  ·  EMI PHONE SECURITY', { size: 18, ls: 2, fill: C.mute })}
${chip(W - 56, 58, 'LAUNCHING · MADHYA PRADESH', A, { anchor: 'end', blink: true })}
${t(60, 254, 'KAVACH', { cls: 'd', size: 156, fill: C.bone })}
${t(64, 318, 'Missed an EMI? The shop can lock the phone.', { cls: 'i', size: 40, fill: C.bone })}
${t(64, 366, 'An Android Device Owner app, a retailer app and a cloud backend.', { cls: 's', size: 25, fill: C.bone2, op: 0.72 })}
${t(64, 400, 'Every lock and unlock is the retailer’s call, online or offline.', { cls: 's', size: 25, fill: C.bone2, op: 0.72 })}
${t(64, 478, '350 MS', { cls: 'd', size: 56, fill: A })}
${t(64, 508, 'LOCK TO UNLOCK', { size: 15, ls: 2, fill: C.mute })}
${t(330, 478, '0', { cls: 'd', size: 56, fill: C.bone })}
${t(330, 508, 'AUTO-LOCKS. THE SHOP DECIDES.', { size: 15, ls: 2, fill: C.mute })}
<line x1="64" x2="${px - 72}" y1="538" y2="538" stroke="${C.line}"/>
${t(64, 566, 'KOTLIN · ANDROID DPC · NEXT.JS · NODE · SQLITE · WEBSOCKETS · APPWRITE · AWS', { size: 14, ls: 0.6, fill: C.dim })}
${phone}
${f.close}`;

  return svgDoc({
    w: W,
    h: H,
    title: 'Scene 01: Kavach',
    desc: 'Kavach, EMI phone security, launching in Madhya Pradesh. Missed an EMI? The shop can lock the phone. An Android Device Owner app, a retailer app and a cloud backend; every lock and unlock is the retailer’s call. Lock to unlock in 350 ms, zero auto-locks. Built with Kotlin, Android DPC, Next.js, Node, SQLite, WebSockets, Appwrite and AWS.',
    defs: `${f.defs}<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>`,
    css,
    body,
  });
}

// ---------------------------------------------------------------- half-width scene cards

function halfCard({ num, title, tagline, stack, status, accent, motif, motifCss = '', motifDefs = '', desc }) {
  const W = 640;
  const H = 520;
  const f = frame(W, H);
  const mx = 40;
  const my = 84;
  const mw = 560;
  const mh = 240;
  const body = `${f.open}
${t(40, 58, num, { size: 17, ls: 2, fill: C.bone })}
${chip(W - 40, 52, status, accent, { anchor: 'end' })}
<clipPath id="motif"><rect x="${mx}" y="${my}" width="${mw}" height="${mh}" rx="14"/></clipPath>
<g clip-path="url(#motif)">
  <rect x="${mx}" y="${my}" width="${mw}" height="${mh}" fill="${C.ink}"/>
  ${motif({ x: mx, y: my, w: mw, h: mh })}
</g>
<rect x="${mx + 0.5}" y="${my + 0.5}" width="${mw - 1}" height="${mh - 1}" rx="14" fill="none" stroke="${C.line}"/>
${brackets(mx + 16, my + 16, mw - 32, mh - 32, 18, C.bone, 0.35, 1.5)}
${t(38, 410, title, { cls: 'd', size: 62, fill: C.bone })}
${t(40, 452, tagline, { cls: 'i', size: 29, fill: C.bone2 })}
${t(40, 494, stack, { size: 14, ls: 0.8, fill: C.dim })}
${f.close}`;
  return svgDoc({
    w: W,
    h: H,
    title: `Scene ${num.replace('SC.', '')}: ${title}`,
    desc,
    defs: `${f.defs}${motifDefs}`,
    css: motifCss,
    body,
  });
}

function buildDirectorsCut() {
  return halfCard({
    num: 'SC.02',
    title: "DIRECTOR'S CUT",
    tagline: 'My portfolio, cut like a film.',
    stack: 'NEXT.JS · GSAP · SCROLLTRIGGER · LENIS · WEBGL',
    status: 'PORTFOLIO',
    accent: C.flare,
    desc: "Director's Cut, my portfolio, cut like a film. Featuring the Gully Labs campaign and a Ben 10 reel from 2025. Built with Next.js, GSAP, ScrollTrigger, Lenis and WebGL.",
    motifDefs: `
<filter id="g1" x="-30%" y="-600%" width="160%" height="1300%"><feGaussianBlur stdDeviation="16"/></filter>
<filter id="g2" x="-20%" y="-600%" width="140%" height="1300%"><feGaussianBlur stdDeviation="1.4"/></filter>
<filter id="g3" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="18"/></filter>`,
    motifCss: `
.sweep{animation:sweep 7s ${EASE_IO} infinite alternate}
@keyframes sweep{from{transform:translateX(-190px)}to{transform:translateX(190px)}}
.pulse{animation:pulse 3.5s ease-in-out infinite alternate}
@keyframes pulse{from{opacity:.3}to{opacity:.65}}`,
    motif: ({ x, y, w, h }) => {
      const cy = y + h / 2 - 4;
      return `
<g class="sweep">
  <ellipse cx="${x + w / 2}" cy="${cy}" rx="300" ry="26" fill="${C.flare}" filter="url(#g1)" class="pulse"/>
  <ellipse cx="${x + w / 2}" cy="${cy}" rx="560" ry="1.8" fill="${C.flareSoft}" filter="url(#g2)"/>
  <circle cx="${x + w / 2}" cy="${cy}" r="30" fill="${C.flareSoft}" filter="url(#g3)" opacity=".55"/>
  <circle cx="${x + w / 2}" cy="${cy}" r="5" fill="#FFFFFF" opacity=".9"/>
  <circle cx="${x + w / 2 - 120}" cy="${cy}" r="9" fill="none" stroke="${C.flareSoft}" stroke-opacity=".35"/>
  <circle cx="${x + w / 2 + 150}" cy="${cy}" r="14" fill="${C.flare}" fill-opacity=".12"/>
</g>
<rect x="${x}" y="${y}" width="${w}" height="34" fill="#000"/>
<rect x="${x}" y="${y + h - 34}" width="${w}" height="34" fill="#000"/>
${t(x + w / 2, y + h - 12, "GULLY LABS '25  ·  BEN 10 REEL '25", { size: 13, ls: 2.5, fill: C.mute, anchor: 'middle' })}`;
    },
  });
}

function buildRajat() {
  const word = 'Rajat';
  const size = 150;
  return halfCard({
    num: 'SC.03',
    title: 'RAJAT CATERERS',
    tagline: 'A caterer’s site with kinetic type.',
    stack: 'NEXT.JS 16 · TAILWIND 4 · FRAMER MOTION · LENIS',
    status: 'CLIENT WORK',
    accent: C.saffron,
    desc: 'Rajat Caterers, client work: a caterer’s site with kinetic type. Built with Next.js 16, Tailwind 4, Framer Motion and Lenis.',
    motifDefs: `
<linearGradient id="warm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.bone}"/><stop offset="1" stop-color="${C.saffron}"/></linearGradient>
<filter id="w1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>`,
    motifCss: `
.kin{animation:kin 3.4s ease-in-out infinite}
@keyframes kin{0%,100%{transform:translateY(6px)}50%{transform:translateY(-8px)}}
.glow{animation:glow 5s ease-in-out infinite alternate}
@keyframes glow{from{opacity:.12}to{opacity:.24}}`,
    motif: ({ x, y, w, h }) => {
      const total = measure(word, 'instrument-serif-italic', size);
      let lx = x + (w - total) / 2;
      const base = y + h / 2 + capHeight('instrument-serif-italic', size) / 2 - 6;
      let letters = '';
      [...word].forEach((ch, k) => {
        letters += t(lx, base, ch, { cls: 'i', size, fill: 'url(#warm)', cl: 'kin', style: `animation-delay:-${(k * 0.16).toFixed(2)}s` });
        lx += measure(ch, 'instrument-serif-italic', size);
      });
      return `
<ellipse cx="${x + w / 2}" cy="${y + h / 2 + 10}" rx="220" ry="110" fill="${C.saffron}" filter="url(#w1)" class="glow"/>
${letters}
<line x1="${x + w / 2 - 70}" x2="${x + w / 2 + 70}" y1="${y + h - 40}" y2="${y + h - 40}" stroke="${C.saffron}" stroke-opacity=".5"/>
${t(x + w / 2, y + h - 18, 'KINETIC TYPE  ·  CLIENT SITE', { size: 12, ls: 2.5, fill: C.mute, anchor: 'middle' })}`;
    },
  });
}

// ---------------------------------------------------------------- timeline ("The edit")

async function fetchContributions() {
  const res = await fetch(`https://github.com/users/${USER}/contributions`, {
    headers: { 'User-Agent': 'profile-readme-timeline', Accept: 'text/html' },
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

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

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

function buildTimeline(days, now = new Date()) {
  const W = 1280;
  const H = 480;
  const f = frame(W, H);
  const X0 = 168;
  const X1 = 1236;
  const AW = X1 - X0;
  const dow0 = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const placed = days.map((d, k) => ({ ...d, week: Math.floor((k + dow0) / 7), dow: (k + dow0) % 7 }));
  const nWeeks = placed[placed.length - 1].week + 1;
  const colW = AW / nWeeks;
  const weeks = Array.from({ length: nWeeks }, () => 0);
  for (const d of placed) weeks[d.week] += d.count;
  const maxWeek = Math.max(1, ...weeks);
  const maxDay = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((s, d) => s + d.count, 0);
  const active = days.filter((d) => d.count > 0).length;
  const { longest, current } = streaks(days);

  // Ruler
  let ruler = `<line x1="${X0}" x2="${X1}" y1="128" y2="128" stroke="${C.line}"/>`;
  for (let w = 0; w <= nWeeks; w++) {
    const x = r(X0 + w * colW);
    ruler += `<line x1="${x}" x2="${x}" y1="122" y2="128" stroke="${C.mute}" stroke-opacity=".3"/>`;
  }
  let lastLabelX = -Infinity;
  for (const d of placed) {
    if (!d.date.endsWith('-01')) continue;
    const x = X0 + d.week * colW;
    if (x - lastLabelX < 56 || x > X1 - 30) continue;
    lastLabelX = x;
    ruler += `<line x1="${r(x)}" x2="${r(x)}" y1="104" y2="128" stroke="${C.mute}" stroke-opacity=".7"/>`;
    ruler += t(x + 6, 116, MONTHS[Number(d.date.slice(5, 7)) - 1], { size: 13, ls: 1.5, fill: C.mute });
  }

  // V1: each run of consecutive active weeks is one clip.
  const V1Y = 142;
  const V1H = 84;
  let clips = '';
  let w = 0;
  while (w < nWeeks) {
    if (weeks[w] === 0) {
      w += 1;
      continue;
    }
    const start = w;
    while (w < nWeeks && weeks[w] > 0) w += 1;
    const end = w - 1;
    const cx = X0 + start * colW + 1;
    const cw = (end - start + 1) * colW - 2;
    const sum = weeks.slice(start, end + 1).reduce((s, n) => s + n, 0);
    let bars = '';
    for (let k = start; k <= end; k++) {
      const op = 0.22 + 0.68 * Math.sqrt(weeks[k] / maxWeek);
      bars += `<rect x="${r(X0 + k * colW + 1)}" y="${V1Y + 20}" width="${r(colW - 2)}" height="${V1H - 20}" fill="${C.flare}" fill-opacity="${r(op)}"/>`;
    }
    const label = String(sum);
    const labelFits = measure(label, 'jetbrains-mono', 11) + 8 < cw;
    clips += `<g>
<clipPath id="clip${start}"><rect x="${r(cx)}" y="${V1Y}" width="${r(cw)}" height="${V1H}" rx="5"/></clipPath>
<g clip-path="url(#clip${start})">
<rect x="${r(cx)}" y="${V1Y}" width="${r(cw)}" height="${V1H}" fill="${C.flare}" fill-opacity=".14"/>
${bars}
<rect x="${r(cx)}" y="${V1Y}" width="${r(cw)}" height="20" fill="#1D3F7A"/>
${labelFits ? t(cx + 4, V1Y + 14, label, { size: 11, fill: C.bone }) : ''}
</g>
<rect x="${r(cx)}" y="${V1Y}" width="${r(cw)}" height="${V1H}" rx="5" fill="none" stroke="${C.flareSoft}" stroke-opacity=".55"/>
</g>`;
  }

  // A1: daily waveform
  const A1Y = 242;
  const A1H = 76;
  const mid = A1Y + A1H / 2;
  let wave = `<line x1="${X0}" x2="${X1}" y1="${mid}" y2="${mid}" stroke="${C.army}" stroke-opacity=".25"/>`;
  const barW = Math.max(1.4, colW / 7 - 0.9);
  for (const d of placed) {
    if (d.count === 0) continue;
    const half = 4 + 30 * Math.sqrt(d.count / maxDay);
    const x = X0 + (d.week + d.dow / 7) * colW;
    wave += `<rect x="${r(x)}" y="${r(mid - half)}" width="${r(barW)}" height="${r(half * 2)}" rx="${r(barW / 2)}" fill="${C.army}" fill-opacity=".85"/>`;
  }

  const trackHead = (y, h, label, sub, color) => `
<rect x="40" y="${y}" width="112" height="${h}" rx="8" fill="${C.ink3}"/>
<rect x="40" y="${y}" width="4" height="${h}" rx="2" fill="${color}"/>
${t(58, y + 30, label, { size: 17, ls: 1, fill: C.bone })}
${t(58, y + 52, sub, { size: 11, ls: 1.5, fill: C.mute })}`;

  const stamp = `${String(now.getUTCDate()).padStart(2, '0')} ${MONTHS[now.getUTCMonth()]} ${now.getUTCFullYear()}`;
  const stat = (x, value, label) => `${t(x, 418, String(value), { cls: 'd', size: 50, fill: C.bone })}${t(x, 448, label, { size: 13, ls: 2, fill: C.mute })}`;

  const css = `
.ph{animation:ph 18s linear infinite}
@keyframes ph{to{transform:translateX(${AW}px)}}`;

  const body = `${f.open}
${t(40, 62, 'REEL 03', { size: 17, ls: 2, fill: C.flare })}
${t(40 + measure('REEL 03', 'jetbrains-mono', 17, 2) + 18, 64, 'The edit', { cls: 'i', size: 40, fill: C.bone })}
${t(W - 40, 62, `LAST 12 MONTHS OF CONTRIBUTIONS · RENDERED ${stamp}`, { size: 13, ls: 1.5, fill: C.mute, anchor: 'end' })}
${ruler}
${trackHead(V1Y, V1H, 'V1', 'WEEKLY', C.flare)}
${trackHead(A1Y, A1H, 'A1', 'DAILY', C.army)}
<rect x="${X0}" y="${V1Y}" width="${AW}" height="${V1H}" fill="${C.ink}" fill-opacity=".55" rx="5"/>
<rect x="${X0}" y="${A1Y}" width="${AW}" height="${A1H}" fill="${C.ink}" fill-opacity=".55" rx="5"/>
${clips}
${wave}
<g class="ph">
  <line x1="${X0}" x2="${X0}" y1="98" y2="${A1Y + A1H + 6}" stroke="${C.rec}" stroke-width="2"/>
  <path d="M${X0 - 8} 92h16v8l-8 8l-8-8z" fill="${C.rec}"/>
</g>
<line x1="40" x2="${W - 40}" y1="350" y2="350" stroke="${C.line}"/>
${stat(40, total, 'CONTRIBUTIONS')}
${stat(340, active, 'DAYS ON SET')}
${stat(640, `${longest}D`, 'LONGEST TAKE')}
${stat(940, `${current}D`, 'CURRENT TAKE')}
${f.close}`;

  return svgDoc({
    w: W,
    h: H,
    title: 'Reel 03: The edit',
    desc: `My GitHub activity drawn as an editing timeline. ${total} contributions in the last 12 months across ${active} active days. Longest streak ${longest} days, current streak ${current} days. Rendered ${stamp}.`,
    defs: f.defs,
    css,
    body,
  });
}

// ---------------------------------------------------------------- shared section header

function reelHeader(W, label, title, right) {
  return `${t(40, 62, label, { size: 17, ls: 2, fill: C.flare })}
${t(40 + measure(label, 'jetbrains-mono', 17, 2) + 18, 64, title, { cls: 'i', size: 40, fill: C.bone })}
${t(W - 40, 62, right, { size: 13, ls: 1.5, fill: C.mute, anchor: 'end' })}
<line x1="40" x2="${W - 40}" y1="88" y2="88" stroke="${C.line}"/>`;
}

function renderStamp(now) {
  return `${String(now.getUTCDate()).padStart(2, '0')} ${MONTHS[now.getUTCMonth()]} ${now.getUTCFullYear()}`;
}

// ---------------------------------------------------------------- languages & tools

const ICONS = JSON.parse(readFileSync(join(ROOT, 'data', 'icons.json'), 'utf8')).icons;

// key = Simple Icons slug, or a custom wordmark tile when the brand has no Simple Icons entry.
const TOOLS = [
  { key: 'typescript' },
  { key: 'javascript' },
  { key: 'react' },
  { key: 'nextdotjs', label: 'NEXT.JS' },
  { key: 'nodedotjs', label: 'NODE.JS' },
  { key: 'tailwindcss', label: 'TAILWIND' },
  { key: 'html5', label: 'HTML' },
  { key: 'css' },
  { key: 'python' },
  { key: 'kotlin' },
  { key: 'android' },
  { key: 'gsap' },
  { key: 'threedotjs', label: 'THREE.JS' },
  { key: 'webgl' },
  { key: 'ffmpeg' },
  { key: 'sqlite' },
  { key: 'appwrite' },
  { key: 'nginx' },
  { key: 'pm2' },
  { mark: 'AWS', label: 'AWS', hex: 'FF9900' },
  { key: 'vercel' },
  { key: 'git' },
  { key: 'githubactions', label: 'GH ACTIONS' },
  { key: 'davinciresolve', label: 'RESOLVE' },
  { mark: 'HF', label: 'HIGGSFIELD', hex: 'D6F84C' },
  { key: 'claude' },
  { key: 'googlegemini', label: 'GEMINI' },
];

function luminance(hex) {
  const [r8, g8, b8] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r8) + 0.7152 * lin(g8) + 0.0722 * lin(b8);
}

// Brand colour for the scan highlight; near-black brands (Next.js, Vercel...) fall back to bone.
function brandColour(hex) {
  return luminance(hex) < 0.06 ? C.bone : `#${hex}`;
}

function buildTools() {
  const W = 1280;
  const cols = 9;
  const tw = 116;
  const th = 112;
  const gap = 14;
  const rows = Math.ceil(TOOLS.length / cols);
  const gx = (W - (cols * tw + (cols - 1) * gap)) / 2;
  const gy = 112;
  const H = gy + rows * th + (rows - 1) * gap + 40;
  const f = frame(W, H);
  const iconSize = 42;
  const cycle = 11;

  let tiles = '';
  let iconDefs = '';
  TOOLS.forEach((tool, k) => {
    const col = k % cols;
    const row = Math.floor(k / cols);
    const x = gx + col * (tw + gap);
    const y = gy + row * (th + gap);
    const info = tool.key ? ICONS[tool.key] : null;
    if (tool.key && !info) throw new Error(`Icon ${tool.key} missing from data/icons.json`);
    const hex = info ? info.hex : tool.hex;
    const brand = brandColour(hex);
    const label = tool.label ?? info.title.toUpperCase();
    const ix = x + (tw - iconSize) / 2;
    const iy = y + 18;
    if (info) iconDefs += `<path id="ic${k}" d="${info.path}"/>`;
    const glyph = (fill) =>
      info
        ? `<use href="#ic${k}" transform="translate(${r(ix)} ${r(iy)}) scale(${r(iconSize / 24)})" fill="${fill}"/>`
        : t(x + tw / 2, iy + iconSize * 0.82, tool.mark, { cls: 'd', size: 36, fill, anchor: 'middle' });
    const scanDelay = r(1.4 + col * 0.11 + row * 0.33);
    tiles += `<g class="up" style="animation-delay:${r(0.15 + k * 0.035)}s">
<rect x="${r(x)}" y="${r(y)}" width="${tw}" height="${th}" rx="16" fill="${C.ink3}" stroke="${C.line}"/>
<g class="scan" style="animation-delay:${scanDelay}s">
  <rect x="${r(x)}" y="${r(y)}" width="${tw}" height="${th}" rx="16" fill="${brand}" fill-opacity=".07" stroke="${brand}" stroke-opacity=".7"/>
</g>
${glyph(C.bone2)}
<g class="scan" style="animation-delay:${scanDelay}s">${glyph(brand)}</g>
${t(x + tw / 2, y + th - 16, label, { size: 11, ls: 1, fill: C.mute, anchor: 'middle' })}
</g>`;
  });

  // Each tile lights up in its brand colour as a scan line passes over the grid.
  const css = `
.scan{opacity:0;animation:scan ${cycle}s ${EASE_OUT} infinite}
@keyframes scan{0%{opacity:0}2.5%{opacity:1}13%{opacity:0}100%{opacity:0}}`;

  const body = `${f.open}
${reelHeader(W, 'REEL 01', 'Languages & tools', `${TOOLS.length} ON SET  ·  CODE · MOTION · CLOUD · AI`)}
${tiles}
${f.close}`;

  return svgDoc({
    w: W,
    h: H,
    title: 'Reel 01: Languages and tools',
    desc: `Languages and tools I use: ${TOOLS.map((tool) => tool.label ?? ICONS[tool.key].title).join(', ')}.`,
    defs: `${f.defs}${iconDefs}`,
    css,
    body,
  });
}

// ---------------------------------------------------------------- GitHub stats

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
  const stars = repos.reduce((sum, repo) => sum + repo.stargazers_count, 0);
  const bytes = new Map();
  for (const repo of repos) {
    if (repo.name === USER) continue; // the profile repo's own build script would skew the mix
    const langs = await gh(`/repos/${USER}/${repo.name}/languages`);
    for (const [lang, n] of Object.entries(langs)) bytes.set(lang, (bytes.get(lang) ?? 0) + n);
  }
  return {
    repos: user.public_repos,
    stars,
    langs: [...bytes].sort((a, b) => b[1] - a[1]),
  };
}

// GitHub linguist colours for the languages these repos actually contain.
const LANG_COLOURS = {
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  CSS: '#663399',
  HTML: '#E34C26',
  Python: '#3572A5',
  Kotlin: '#A97BFF',
  Shell: '#89E051',
  GLSL: '#5686A5',
  MDX: '#FCB32C',
  SCSS: '#C6538C',
  PowerShell: '#012456',
  Java: '#B07219',
};

function buildStats(stats, days, now = new Date()) {
  const W = 1280;
  const H = 440;
  const f = frame(W, H);
  const total = days.reduce((s, d) => s + d.count, 0);
  const active = days.filter((d) => d.count > 0).length;

  // Left card: production report
  const L = { x: 40, y: 108, w: 588, h: 292 };
  const cells = [
    [total, 'CONTRIBUTIONS'],
    [active, 'DAYS ON SET'],
    [`${streaks(days).longest}D`, 'LONGEST STREAK'],
    [stats.repos, 'PUBLIC REPOS'],
    [stats.stars, 'STARS EARNED'],
    [stats.langs.length, 'LANGUAGES'],
  ];
  let report = `<rect x="${L.x}" y="${L.y}" width="${L.w}" height="${L.h}" rx="18" fill="${C.ink3}" stroke="${C.line}"/>
${t(L.x + 28, L.y + 42, 'PRODUCTION REPORT', { size: 14, ls: 2.5, fill: C.mute })}`;
  cells.forEach(([value, label], k) => {
    const cx = L.x + 28 + (k % 3) * 186;
    const cy = L.y + 128 + Math.floor(k / 3) * 112;
    report += `<g class="up" style="animation-delay:${r(0.2 + k * 0.06)}s">
${t(cx, cy, String(value), { cls: 'd', size: 56, fill: k < 2 ? C.flareSoft : C.bone })}
${t(cx, cy + 28, label, { size: 12, ls: 1.5, fill: C.mute })}
</g>`;
  });

  // Right card: most used languages
  const R = { x: 652, y: 108, w: 588, h: 292 };
  const sum = stats.langs.reduce((s, [, n]) => s + n, 0);
  const top = stats.langs.slice(0, 5);
  const rest = stats.langs.slice(5).reduce((s, [, n]) => s + n, 0);
  if (rest > 0) top.push(['Other', rest]);
  const barX = R.x + 28;
  const barW = R.w - 56;
  const barY = R.y + 74;
  let bar = '';
  let legend = '';
  let bx = barX;
  top.forEach(([lang, n], k) => {
    const share = sum ? n / sum : 0;
    const w = Math.max(share * barW, 3);
    const colour = LANG_COLOURS[lang] ?? C.mute;
    bar += `<rect class="grow" style="animation-delay:${r(0.35 + k * 0.08)}s" x="${r(bx)}" y="${barY}" width="${r(w)}" height="14" fill="${colour}"/>`;
    bx += share * barW;
    const lx = R.x + 28 + (k % 2) * 276;
    const ly = R.y + 140 + Math.floor(k / 2) * 46;
    legend += `<g class="up" style="animation-delay:${r(0.5 + k * 0.06)}s">
<circle cx="${lx + 7}" cy="${ly - 6}" r="7" fill="${colour}"/>
${t(lx + 26, ly, lang, { cls: 's', size: 26, fill: C.bone })}
${t(lx + 26 + measure(lang, 'instrument-serif', 26) + 12, ly, `${(share * 100).toFixed(1)}%`, { size: 15, fill: C.mute })}
</g>`;
  });
  const langs = `<rect x="${R.x}" y="${R.y}" width="${R.w}" height="${R.h}" rx="18" fill="${C.ink3}" stroke="${C.line}"/>
${t(R.x + 28, R.y + 42, 'MOST USED LANGUAGES', { size: 14, ls: 2.5, fill: C.mute })}
<clipPath id="bar"><rect x="${barX}" y="${barY}" width="${barW}" height="14" rx="7"/></clipPath>
<rect x="${barX}" y="${barY}" width="${barW}" height="14" rx="7" fill="${C.ink}"/>
<g clip-path="url(#bar)">${bar}</g>
${legend}
${sum === 0 ? t(R.x + 28, R.y + 150, 'No public code yet.', { cls: 'i', size: 26, fill: C.mute }) : ''}`;

  const css = `
.grow{transform-box:fill-box;transform-origin:left center;animation:grow 1.1s ${EASE_OUT} both}
@keyframes grow{from{transform:scaleX(0)}}`;

  const body = `${f.open}
${reelHeader(W, 'REEL 02', 'GitHub stats', `PUBLIC REPOS ONLY · RENDERED ${renderStamp(now)}`)}
${report}
${langs}
${f.close}`;

  const langText = top.map(([lang, n]) => `${lang} ${sum ? ((n / sum) * 100).toFixed(1) : 0}%`).join(', ');
  return svgDoc({
    w: W,
    h: H,
    title: 'Reel 02: GitHub stats',
    desc: `${total} contributions in the last 12 months over ${active} days, longest streak ${streaks(days).longest} days, ${stats.repos} public repos, ${stats.stars} stars, ${stats.langs.length} languages. Most used languages: ${langText}.`,
    defs: f.defs,
    css,
    body,
  });
}

// ---------------------------------------------------------------- connect buttons

const BUTTONS = [
  {
    file: 'btn-linkedin.svg',
    label: 'LINKEDIN',
    accent: '#0A66C2',
    icon: (x, y) => `<rect x="${x}" y="${y}" width="24" height="24" rx="5" fill="#0A66C2"/>
${t(x + 12, y + 19, 'in', { cls: 'd', size: 18, fill: '#FFFFFF', anchor: 'middle' })}`,
  },
  {
    file: 'btn-email.svg',
    label: 'EMAIL',
    accent: C.flareSoft,
    icon: (x, y) => `<rect x="${x + 1}" y="${y + 4}" width="22" height="16" rx="3" fill="none" stroke="${C.flareSoft}" stroke-width="2"/>
<path d="M${x + 2} ${y + 6}l10 7l10 -7" fill="none" stroke="${C.flareSoft}" stroke-width="2" stroke-linejoin="round"/>`,
  },
  {
    file: 'btn-kavach.svg',
    label: 'KAVACH',
    accent: C.army,
    icon: (x, y) => `<path d="M${x + 12} ${y + 1}l10 4v7c0 6-4.5 10-10 12c-5.5-2-10-6-10-12v-7z" fill="none" stroke="${C.army}" stroke-width="2" stroke-linejoin="round"/>
<path d="M${x + 7.5} ${y + 12.5}l3 3l6-6" fill="none" stroke="${C.army}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
];

function buildButton({ label, accent, icon }, index) {
  const H = 64;
  const padX = 22;
  const size = 16;
  const ls = 2.4;
  const textW = measure(label, 'jetbrains-mono', size, ls) - ls;
  const W = Math.round(padX + 24 + 14 + textW + 18 + 12 + padX);
  const arrowX = W - padX - 12;
  const css = `
.shine{animation:shine 7s ${EASE_IO} infinite;animation-delay:${r(1.2 + index * 0.35)}s;transform:translateX(-140px)}
@keyframes shine{0%{transform:translateX(-140px)}18%,100%{transform:translateX(${W + 40}px)}}`;
  const defs = `
<clipPath id="pill"><rect width="${W}" height="${H}" rx="14"/></clipPath>
<linearGradient id="shineG" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#fff" stop-opacity="0"/>
  <stop offset=".5" stop-color="#fff" stop-opacity=".14"/>
  <stop offset="1" stop-color="#fff" stop-opacity="0"/>
</linearGradient>`;
  const body = `<g clip-path="url(#pill)">
<rect width="${W}" height="${H}" fill="${C.ink2}"/>
<rect width="4" height="${H}" fill="${accent}"/>
${icon(padX, (H - 24) / 2)}
${t(padX + 24 + 14, H / 2 + size * 0.36, label, { size, ls, fill: C.bone })}
<path d="M${arrowX} ${H / 2 + 6}l12 -12M${arrowX + 3} ${H / 2 - 6}h9v9" fill="none" stroke="${C.mute}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
<rect class="shine" x="0" y="0" width="100" height="${H}" fill="url(#shineG)"/>
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="none" stroke="${C.line}"/>`;
  return svgDoc({ w: W, h: H, title: label.toLowerCase(), desc: `${label.toLowerCase()} link`, defs, css, body });
}

// ---------------------------------------------------------------- end card

function buildEnd() {
  const W = 1280;
  const H = 400;
  const f = frame(W, H, { fill: C.ink, vignette: 0.75 });
  const css = `
.breathe{animation:breathe 5s ease-in-out infinite alternate}
@keyframes breathe{from{opacity:.14}to{opacity:.3}}
.drift{animation:drift 12s ease-in-out infinite alternate}
@keyframes drift{from{transform:translateX(-80px)}to{transform:translateX(80px)}}`;
  const defs = `${f.defs}
<filter id="blurL" x="-30%" y="-500%" width="160%" height="1100%"><feGaussianBlur stdDeviation="20"/></filter>
<filter id="blurS" x="-10%" y="-500%" width="120%" height="1100%"><feGaussianBlur stdDeviation="1.4"/></filter>`;
  const body = `${f.open}
<g class="drift">
  <ellipse cx="640" cy="196" rx="520" ry="34" fill="${C.flare}" filter="url(#blurL)" class="breathe"/>
  <ellipse cx="640" cy="196" rx="760" ry="2" fill="${C.flareSoft}" filter="url(#blurS)" opacity=".7"/>
</g>
${brackets(40, 40, W - 80, H - 80, 26, C.bone, 0.4)}
${t(640, 108, 'END OF REEL', { size: 17, ls: 5, fill: C.mute, anchor: 'middle' })}
${t(640, 222, '', {
  cls: 's',
  size: 80,
  fill: C.bone,
  anchor: 'middle',
  raw: `Let’s make <tspan class="i">the next one.</tspan>`,
})}
${t(640, 290, 'awer.mov@gmail.com', { size: 24, ls: 1, fill: C.flareSoft, anchor: 'middle' })}
${t(640, 330, 'KAVACHLOCK.TECH  ·  BHOPAL — BANGALORE', { size: 14, ls: 2.5, fill: C.mute, anchor: 'middle' })}
${f.close}`;
  return svgDoc({
    w: W,
    h: H,
    title: 'End of reel',
    desc: 'End of reel. Let’s make the next one. Email awer.mov@gmail.com. kavachlock.tech. Bhopal to Bangalore.',
    defs,
    css,
    body,
  });
}

// ---------------------------------------------------------------- main

function write(name, svg) {
  writeFileSync(join(ASSETS, name), svg);
  console.log(`${name.padEnd(30)} ${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB`);
}

async function main() {
  mkdirSync(ASSETS, { recursive: true });
  // --live re-renders only the data-driven assets (run daily by the Action).
  const liveOnly = process.argv.includes('--live');
  if (!liveOnly) {
    write('hero.svg', buildHero());
    BUTTONS.forEach((button, k) => write(button.file, buildButton(button, k)));
    write('tools.svg', buildTools());
    write('scene-01-kavach.svg', buildKavach());
    write('scene-02-directors-cut.svg', buildDirectorsCut());
    write('scene-03-rajat-caterers.svg', buildRajat());
    write('end.svg', buildEnd());
  }
  const days = await fetchContributions();
  const stats = await fetchStats();
  write('timeline.svg', buildTimeline(days));
  write('stats.svg', buildStats(stats, days));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
