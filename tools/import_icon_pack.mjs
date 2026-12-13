// The chunky icon pack (tools/icons/chunky: its manifest, the icons at each size, the pointers, the 128x128 masters)
// into ui/os/toolkit/iconpack.js, the bitmaps the screen draws. Every pixel is an index into the pack's palette (255 colours
// and clear), kept as base64: drawn one pixel a dot, never smoothed (G.icon, G.pointer in ui/os/toolkit/icons.js).
//   node tools/import_icon_pack.mjs            write ui/os/toolkit/iconpack.js
//   node tools/import_icon_pack.mjs --check    fail if ui/os/toolkit/iconpack.js is not what the pack makes
// A pixel not in the palette, a size the manifest names and the folder lacks, or an id the screen has no icon for
// stops it: the pack must match the catalogue (ui/os/toolkit/icons.js).
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACK = path.join(ROOT, 'tools/icons/chunky'), OUT = path.join(ROOT, 'ui/os/toolkit/iconpack.js');

// a PNG, decoded (8-bit RGBA, RGB, grey, or a palette of 1 to 8 bits; not interlaced) to RGBA
function readPng(file) {
  const b = fs.readFileSync(file); let o = 8, w = 0, h = 0, depth = 8, ct = 6; const pal = [], idat = []; let trns = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), type = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len); o += 12 + len;
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; ct = d[9]; if (d[12]) throw new Error(file + ': interlaced'); }
    else if (type === 'PLTE') for (let i = 0; i < len; i += 3) pal.push([d[i], d[i + 1], d[i + 2]]);
    else if (type === 'tRNS') trns = [...d];
    else if (type === 'IDAT') idat.push(d);
  }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct], bits = depth * ch, stride = Math.ceil(w * bits / 8), bpp = Math.max(1, bits >> 3);
  const raw = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(h * stride); let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; ++y) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), cur = Buffer.alloc(stride);
    for (let i = 0; i < stride; ++i) {
      const a = i >= bpp ? cur[i - bpp] : 0, up = prev[i], c = i >= bpp ? prev[i - bpp] : 0; let v = line[i];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      cur[i] = v & 255;
    }
    cur.copy(px, y * stride); prev = cur;
  }
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) {
    const q = (y * w + x) * 4;
    if (ct === 3) {
      const per = 8 / depth, byte = px[y * stride + Math.floor(x / per)], idx = depth === 8 ? byte : (byte >> (8 - depth * (x % per + 1))) & ((1 << depth) - 1);
      const c = pal[idx] || [0, 0, 0]; rgba[q] = c[0]; rgba[q + 1] = c[1]; rgba[q + 2] = c[2]; rgba[q + 3] = idx < trns.length ? trns[idx] : 255;
    } else if (depth !== 8) throw new Error(file + ': ' + depth + '-bit samples');
    else if (ct === 6) px.copy(rgba, q, y * stride + x * 4, y * stride + x * 4 + 4);
    else if (ct === 2) { const s = y * stride + x * 3; rgba[q] = px[s]; rgba[q + 1] = px[s + 1]; rgba[q + 2] = px[s + 2]; rgba[q + 3] = 255; }
    else if (ct === 4) { const s = y * stride + x * 2; rgba[q] = rgba[q + 1] = rgba[q + 2] = px[s]; rgba[q + 3] = px[s + 1]; }
    else { rgba[q] = rgba[q + 1] = rgba[q + 2] = px[y * stride + x]; rgba[q + 3] = 255; }
  }
  return { w, h, rgba };
}

const man = JSON.parse(fs.readFileSync(path.join(PACK, 'manifest.json'), 'utf8'));
const pal = man.palette.opaque.map(s => s.toLowerCase()), index = new Map(pal.map((c, i) => [c, i + 1]));
if (pal.length > 255) throw new Error('the palette has ' + pal.length + ' colours (255 at most, with clear)');
const hex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
// a PNG as palette indexes (0 clear): every opaque pixel must be a palette colour, every pixel clear or opaque
function indexes(rel, w, h) {
  const im = readPng(path.join(PACK, rel));
  if (im.w !== w || im.h !== h) throw new Error(rel + ': ' + im.w + 'x' + im.h + ', the manifest says ' + w + 'x' + h);
  const out = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; ++i) {
    const a = im.rgba[i * 4 + 3]; if (a === 0) continue;
    if (a !== 255) throw new Error(rel + ': a pixel ' + a + '/255 opaque (only clear or solid: keep it sharp)');
    const k = index.get(hex(im.rgba[i * 4], im.rgba[i * 4 + 1], im.rgba[i * 4 + 2]));
    if (!k) throw new Error(rel + ': ' + hex(im.rgba[i * 4], im.rgba[i * 4 + 1], im.rgba[i * 4 + 2]) + ' is not in the palette');
    out[i] = k;
  }
  return out;
}
// an accent mask (the singer's shirt): 1 where the track's colour goes
function mask(rel, w, h) {
  const im = readPng(path.join(PACK, rel)), out = Buffer.alloc(w * h);
  if (im.w !== w || im.h !== h) throw new Error(rel + ': the wrong size');
  for (let i = 0; i < w * h; ++i) out[i] = im.rgba[i * 4 + 3] > 0 && (im.rgba[i * 4] + im.rgba[i * 4 + 1] + im.rgba[i * 4 + 2]) > 0 ? 1 : 0;
  return out;
}

// the screen's icons (ui/os/toolkit/icons.js): the pack must name exactly these
const iconsJs = fs.readFileSync(path.join(ROOT, 'ui/os/toolkit/icons.js'), 'utf8');
const ours = new Set([...iconsJs.matchAll(/^ {2}(?:'([^']+)'|([A-Za-z0-9_]+)): \{ ?\d+:/gm)].map(m => m[1] || m[2]));
const icons = {}, accent = {}, pointers = {};
for (const e of man.icons) {
  if (!ours.has(e.id)) throw new Error('the pack has ' + e.id + ', the screen has no such icon');
  icons[e.id] = {};
  for (const f of e.files) {
    if (f.width !== f.height) throw new Error(e.id + ': not square');
    icons[e.id][f.width] = indexes(f.path, f.width, f.height).toString('base64');
    if (f.accentMask) (accent[e.id] = accent[e.id] || {})[f.width] = mask(f.accentMask, f.width, f.height).toString('base64');
  }
}
const missing = [...ours].filter(n => !icons[n]);
if (missing.length) throw new Error('the pack lacks ' + missing.join(', '));
for (const p of man.pointers) pointers[p.id] = { w: p.image.width, h: p.image.height, hot: p.hotspot, d: indexes(p.image.path, p.image.width, p.image.height).toString('base64') };

const js = `// STELLATE 88 system software: the chunky icon pack (tools/icons/chunky, ${man.icons.length} icons and ${man.pointers.length} pointers), made by
// node tools/import_icon_pack.mjs from its manifest; never edit by hand. A bitmap is base64 of one byte a pixel: 0 clear,
// k the palette's colour k - 1. G.icon and G.pointer (ui/os/toolkit/icons.js) draw these first, one pixel a dot, never smoothed;
// accent: where the colour passed in goes (the singer's shirt). Extends window.S88G.
(function () {
'use strict';
window.S88G.PACK = ${JSON.stringify({ pal, icons, accent, pointers })};
})();
`;
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== js) { console.error('ui/os/toolkit/iconpack.js is stale: run node tools/import_icon_pack.mjs'); process.exit(1); }
  console.log('ui/os/toolkit/iconpack.js is current');
} else {
  fs.writeFileSync(OUT, js);
  console.log(`${Object.keys(icons).length} icons, ${Object.values(icons).reduce((a, x) => a + Object.keys(x).length, 0)} bitmaps, ${Object.keys(pointers).length} pointers, ${pal.length} colours -> ui/os/toolkit/iconpack.js (${(js.length / 1024).toFixed(0)} KB)`);
}
