// CLIP ART DISK 1 (docs/STELLATE88.md 43.37): the STELLATE 88's own icons, drawn here by hand as letter maps, 16 x 16,
// in PAINT's palette (os/app/paint.js PT.defPal). Each tools/clipart/*.txt holds icons as
//   == NAME / CATEGORY
// then 16 rows of 16 letters, a letter a pixel (the key below; '.' the key colour 0, which a sprite and a brush leave
// out). This writes ui/clipart/icons.json: each icon's id, name, category and its 256 palette indexes in base64.
//   node tools/make_clipart.mjs                  (writes ui/clipart/icons.json)
//   node tools/make_clipart.mjs --sheet out.png  (and a contact sheet, 4x, 8 a row, file by file, to look at)
//   node tools/make_clipart.mjs --only f.txt --sheet out.png  (one file's sheet alone; icons.json left as it is)
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, crc32 } from 'node:zlib';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), src = join(root, 'tools', 'clipart'), out = join(root, 'ui', 'clipart');
const S = 16, ART_TOP = 192;
// PAINT's palette, as a new picture has it (the same code, run here)
const pal = (() => {
  const HUES = [[15, 0, 0], [15, 5, 0], [15, 9, 0], [15, 13, 0], [12, 15, 0], [5, 15, 0], [0, 15, 4], [0, 15, 11], [0, 12, 15], [0, 6, 15], [3, 0, 15], [9, 0, 15], [15, 0, 15], [15, 0, 8]];
  const p = [0x000, 0xFFF, 0xF00, 0x0F0, 0x00F, 0xFF0, 0x0FF, 0xF0F, 0xF80, 0x8F0, 0x08F, 0xF08, 0x80F, 0x0F8, 0x964, 0x888];
  for (let k = 0; k < 16; ++k) p.push(k * 0x111);
  for (const h of HUES) for (let k = 0; k < 16; ++k) { const g = h.map(v => k < 10 ? Math.round(v * (k + 1) / 10) : Math.round(v + (15 - v) * (k - 9) / 8)); p.push((g[0] << 8) | (g[1] << 4) | g[2]); }
  return p;
})();
// the letters: each a 12-bit colour, given the nearest entry of the palette from 1 up (never the key)
const KEY = {
  k: 0x000, d: 0x444, e: 0x888, a: 0xBBB, w: 0xFFF,
  r: 0xF00, R: 0x900, o: 0xF80, y: 0xFF0, Y: 0xCA0, L: 0xFFB,
  g: 0x0C0, G: 0x060, l: 0x8F0, t: 0x0F8, c: 0x0FF, C: 0x9DF, s: 0x08F, b: 0x00F, B: 0x008,
  v: 0x80F, m: 0xF0F, p: 0xF08, P: 0xFAC, n: 0x964, N: 0x532, S: 0xFB9,
};
const dist = (a, b) => { const r = ((a >> 8) & 15) - ((b >> 8) & 15), g = ((a >> 4) & 15) - ((b >> 4) & 15), u = (a & 15) - (b & 15); return 3 * r * r + 4 * g * g + 2 * u * u; };
const IDX = { '.': 0 };
// (from entries 1 to 191: a photo of the photo disk keeps those, its own colours in 192 up, so an icon looks itself on one)
for (const [ch, c] of Object.entries(KEY)) { let best = 1, bd = 1e9; for (let k = 1; k < ART_TOP; ++k) { const d = dist(c, pal[k]); if (d < bd) { bd = d; best = k; } } IDX[ch] = best; }
// a black that is not the key: the grey ramp's first (16)
IDX.k = 16;
const only = process.argv.indexOf('--only') > 0 ? process.argv[process.argv.indexOf('--only') + 1] : '';
const files = readdirSync(src).filter(f => f.endsWith('.txt') && (!only || f === only)).sort();
const icons = [], errors = [], byFile = [];
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
for (const f of files) {
  const lines = readFileSync(join(src, f), 'utf8').split('\n').map(l => l.replace(/\s+$/, ''));
  const mine = [];
  for (let i = 0; i < lines.length; ++i) {
    const m = /^==\s*(.+?)\s*\/\s*(.+?)\s*$/.exec(lines[i]); if (!m) continue;
    const name = m[1].toUpperCase(), cat = m[2].toUpperCase(), rows = lines.slice(i + 1, i + 1 + S), px = new Uint8Array(S * S);
    rows.forEach((r, y) => {
      if (r.length !== S) errors.push(`${f}: ${name}: row ${y + 1} is ${r.length} long`);
      for (let x = 0; x < S; ++x) { const ch = r[x] || '.'; if (!(ch in IDX)) errors.push(`${f}: ${name}: '${ch}' at ${x + 1},${y + 1} is no colour`); px[y * S + x] = IDX[ch] || 0; }
    });
    if (rows.length < S) errors.push(`${f}: ${name}: ${rows.length} rows`);
    if (px.every(v => !v)) errors.push(`${f}: ${name}: empty`);
    let id = slug(name); while (icons.some(q => q.id === id)) id += '-2';
    const ic = { id, name, cat, w: S, h: S, px: Buffer.from(px).toString('base64') };
    icons.push(ic); mine.push({ ic, px });
  }
  byFile.push(mine);
}
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
const cats = [...new Set(icons.map(q => q.cat))];
mkdirSync(out, { recursive: true });
if (!only) writeFileSync(join(out, 'icons.json'), JSON.stringify({ disk: 'CLIP ART DISK 1', licence: 'Ours', size: S, palette: 'PAINT', cats, icons }, null, 0).replace(/\},\{/g, '},\n{') + '\n');
console.log(icons.length + ' icons in ' + cats.length + ' categories: ' + cats.map(c => c + ' ' + icons.filter(q => q.cat === c).length).join(', '));
// the contact sheet: file by file, 8 a row, 4x, the key a checker
const at = process.argv.indexOf('--sheet');
if (at > 0) {
  const Z = 4, COLS = 8, cell = S * Z + 8, rows = byFile.reduce((n, l) => n + Math.ceil(l.length / COLS), 0) + byFile.length;
  const W = COLS * cell + 8, H = rows * cell + 8, img = Buffer.alloc(W * H * 3, 60);
  let row = 0;
  for (const l of byFile) {
    l.forEach(({ px }, k) => {
      const ox = 8 + (k % COLS) * cell, oy = 8 + (row + Math.floor(k / COLS)) * cell;
      for (let y = 0; y < S * Z; ++y) for (let x = 0; x < S * Z; ++x) {
        const v = px[Math.floor(y / Z) * S + Math.floor(x / Z)], c = pal[v], o = ((oy + y) * W + ox + x) * 3;
        if (!v) { const t = ((x >> 3) + (y >> 3)) & 1 ? 200 : 170; img[o] = img[o + 1] = img[o + 2] = t; } else { img[o] = ((c >> 8) & 15) * 17; img[o + 1] = ((c >> 4) & 15) * 17; img[o + 2] = (c & 15) * 17; }
      }
    });
    row += Math.ceil(l.length / COLS) + 1;
  }
  writeFileSync(process.argv[at + 1], png(W, H, img));
  console.log('sheet', process.argv[at + 1]);
}
function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; ++y) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'ascii'); d.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
