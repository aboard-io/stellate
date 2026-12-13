// STELLATE 88: contact sheets of every icon and pointer. Each is shown at 8x (nearest neighbour, on a pixel grid)
// and at 1x as the screen draws it (on a resting button, on a lit one, on a dark title bar) and at 2x, with its name,
// its sizes and the commands that use it, grouped by family, a few families a sheet.
//   node tools/icon_sheet.mjs [outDir=build/review/icons] [icons.js to show=ui/os/toolkit/icons.js]
// Needs Chrome (CHROME=path to override); writes outDir/NN-family.png.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadG, cells, pointerCells, usage, FAMILIES, familyOf, sizesOf, renderPages, fontFace } from './icons/lib.mjs';

const outDir = path.resolve(ROOT, process.argv[2] || 'build/review/icons');
const G = loadG(process.argv[3] ? path.resolve(process.argv[3]) : undefined);
const uses = usage(G);
// what each is a picture of, from the sources (shown only for the bitmaps the sources make now)
const MEANS = await (async () => { try { const { build } = await import('./make_icons.mjs'), b = await build(); return Object.fromEntries(Object.entries(b.is).filter(([k]) => k.startsWith('pointer:') ? JSON.stringify(b.pointers[k.slice(8)].p) === JSON.stringify((G.POINTERS[k.slice(8)] || {}).p) : b.icons[k] && JSON.stringify(b.icons[k]) === JSON.stringify(G.ICONS[k]))); } catch { return {}; } })();

const items = [];
for (const name of Object.keys(G.ICONS)) for (const n of sizesOf(G, name)) {
  items.push({ kind: 'icon', name, n, w: n, h: n, fam: familyOf(name), ink: cells(G, name, n, 'ink'), white: cells(G, name, n, 'white'), dim: cells(G, name, n, 'g8'),
    uses: uses.get(name) || [], means: MEANS[name] || '' });
}
for (const name of Object.keys(G.POINTERS)) { const p = pointerCells(G, name); items.push({ kind: 'pointer', name, n: p.cells[0].length, w: p.cells[0].length, h: p.cells.length, fam: 'pointers', ink: p.cells, hot: p.hot, uses: [], means: MEANS['pointer:' + name] || '' }); }
const fams = FAMILIES.map(f => [f[0], f[1]]).concat([['other', 'Other'], ['pointers', 'Pointers (one logical pixel a dot on screen)']]);
const C = { face: G.col('g12'), sel: G.col('select'), dark: G.col('g3'), ink: G.col('ink'), well: G.col('well') };

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fontFace('Departure Mono', 'DepartureMono-Regular.woff2', 'woff2')}${fontFace('Silkscreen', 'Silkscreen-Regular.ttf', 'truetype')}</style></head>
<body><canvas id="c"></canvas><script>
const ITEMS = ${JSON.stringify(items)}, FAMS = ${JSON.stringify(fams)}, COL = ${JSON.stringify(C)};
const SW = 1500, MAXH = 1900, Z = 8, F = '12px "Departure Mono"', FS = '11px "Departure Mono"';
const cv = document.getElementById('c'), g = cv.getContext('2d');
const bitmap = (cs, x, y, s) => { cs.forEach((r, j) => r.forEach((c, i) => { if (c) { g.fillStyle = c; g.fillRect(x + i * s, y + j * s, s, s); } })); };
const wrap = (s, w) => { g.font = FS; const out = []; let line = ''; for (const word of s.split(' ')) { const t = line ? line + ' ' + word : word; if (g.measureText(t).width > w && line) { out.push(line); line = word; } else line = t; } if (line) out.push(line); return out; };
// a cell's size and its drawing
function measure(it) {
  const zw = it.w * Z, zh = it.h * Z, cw = Math.max(zw, 4 * Math.max(it.w, 12) + 3 * 8 + 2 * it.w + 30, 170) + 16;
  const lines = [it.means ? wrap(it.means, cw - 16) : [], wrap(it.uses.length ? 'used by: ' + it.uses.join(', ') : (it.kind === 'pointer' ? '' : 'used by: nothing'), cw - 16)];
  return { cw, ch: 8 + zh + 10 + Math.max(it.h * 2, it.h + 8) + 10 + 16 + 14 * (Math.min(lines[0].length, 3) + Math.min(lines[1].length, 4)) + 8, lines };
}
function drawCell(it, m, x, y) {
  g.fillStyle = '#c4c4cc'; g.fillRect(x, y, m.cw - 8, m.ch - 8);
  const zx = x + 8, zy = y + 8;
  g.fillStyle = COL.face; g.fillRect(zx, zy, it.w * Z, it.h * Z);
  bitmap(it.ink, zx, zy, Z);
  g.fillStyle = 'rgba(0,0,0,0.10)';
  for (let i = 0; i <= it.w; ++i) g.fillRect(zx + i * Z, zy, 1, it.h * Z);
  for (let j = 0; j <= it.h; ++j) g.fillRect(zx, zy + j * Z, it.w * Z, 1);
  if (it.hot) { g.strokeStyle = '#f0f'; g.lineWidth = 2; g.strokeRect(zx + it.hot[0] * Z + 1, zy + it.hot[1] * Z + 1, Z - 2, Z - 2); }
  let sx = zx, sy = zy + it.h * Z + 10;
  const pad = 4, box = (bg, cs, s = 1) => { const bw = it.w * s + 2 * pad, bh = it.h * s + 2 * pad; g.fillStyle = '#000'; g.fillRect(sx - 1, sy - 1, bw + 2, bh + 2); g.fillStyle = bg; g.fillRect(sx, sy, bw, bh);
    if (bg === COL.face) { g.fillStyle = '#fff'; g.fillRect(sx, sy, bw - 1, 1); g.fillRect(sx, sy, 1, bh - 1); g.fillStyle = '#777'; g.fillRect(sx, sy + bh - 1, bw, 1); g.fillRect(sx + bw - 1, sy, 1, bh); }
    bitmap(cs, sx + pad, sy + pad, s); sx += bw + 8; };
  box(COL.face, it.ink);
  if (it.kind === 'icon') { box(COL.sel, it.white); box(COL.dark, it.white); box(COL.face, it.dim); }
  box(COL.face, it.ink, 2);
  let ty = zy + it.h * Z + 10 + Math.max(it.h * 2, it.h + 8) + 10 + 12;
  g.fillStyle = '#000'; g.font = F; g.fillText((it.kind === 'pointer' ? 'pointer ' : '') + it.name + '  ' + it.w + (it.w !== it.h ? 'x' + it.h : '') + 'px', x + 8, ty); ty += 16;
  g.font = FS; g.fillStyle = '#226';
  for (const l of m.lines[0].slice(0, 3)) { g.fillText(l, x + 8, ty); ty += 14; }
  g.fillStyle = '#444';
  m.lines[1].slice(0, 4).forEach((l, i) => { g.fillText(l + (i === 3 && m.lines[1].length > 4 ? ' …' : ''), x + 8, ty); ty += 14; });
}
// pack families into sheets
function layout() {
  const sheets = []; let cur = null;
  const newSheet = () => { cur = { blocks: [], h: 40, names: [] }; sheets.push(cur); };
  newSheet();
  for (const [key, title] of FAMS) {
    const its = ITEMS.filter(i => i.fam === key); if (!its.length) continue;
    let x = 0, rowH = 0, y = 26, cells = [];
    const block = { title, cells, h: 0 };
    for (const it of its) { const m = measure(it); if (x + m.cw > SW - 20) { x = 0; y += rowH; rowH = 0; } cells.push({ it, m, x, y }); x += m.cw; rowH = Math.max(rowH, m.ch); }
    block.h = y + rowH + 10;
    if (cur.blocks.length && cur.h + block.h > MAXH) newSheet();
    if (block.h > MAXH) { // a family too big for one sheet: split it by rows
      let part = { title, cells: [], h: 0 }, base = 0;
      for (const c of cells) { if (c.y - base + c.m.ch + 26 > MAXH - 60) { part.h = Math.max(...part.cells.map(k => k.y + k.m.ch)) + 10; cur.blocks.push(part); cur.names.push(key); cur.h += part.h; newSheet(); base = c.y - 26; part = { title: title + ' (cont.)', cells: [], h: 0 }; }
        part.cells.push(Object.assign({}, c, { y: c.y - base })); }
      part.h = Math.max(...part.cells.map(k => k.y + k.m.ch)) + 10; cur.blocks.push(part); cur.names.push(key); cur.h += part.h; continue;
    }
    cur.blocks.push(block); cur.names.push(key); cur.h += block.h;
  }
  return sheets;
}
let SHEETS = [];
window.draw = k => {
  const s = SHEETS[k]; cv.width = SW; cv.height = s.h + 10;
  g.fillStyle = '#e8e8ec'; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#000'; g.font = '16px "Silkscreen"'; g.fillText('STELLATE 88 ICONS  ' + (k + 1) + '/' + SHEETS.length + '   8X, THEN 1X ON A BUTTON, LIT, DARK, DISABLED, AND 2X', 10, 24);
  let y = 40;
  for (const b of s.blocks) {
    g.fillStyle = '#336'; g.font = '16px "Silkscreen"'; g.fillText(b.title.toUpperCase(), 10, y + 16);
    for (const c of b.cells) drawCell(c.it, c.m, 10 + c.x, y + c.y);
    y += b.h;
  }
  return cv.toDataURL('image/png');
};
document.fonts.load(F).then(() => document.fonts.load('16px "Silkscreen"')).then(() => document.fonts.load(FS)).then(() => { SHEETS = layout(); window.NAMES = SHEETS.map(s => [...new Set(s.names)].join('-')); window.READY = true; });
</script></body></html>`;

fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(outDir)) if (/^\d\d-.*\.png$/.test(f)) fs.unlinkSync(path.join(outDir, f));
const MAX = 30;
const [names, ...pngs] = await renderPages(html, ['"data:," + btoa(JSON.stringify(window.NAMES))'].concat(Array.from({ length: MAX }, (_, k) => `(${k} < SHEETS.length ? draw(${k}) : 'data:,')`)));
const NAMES = JSON.parse(names.toString());
pngs.forEach((b, k) => { if (k >= NAMES.length) return; const f = path.join(outDir, String(k + 1).padStart(2, '0') + '-' + NAMES[k].replace(/[^a-z-]/g, '') + '.png'); fs.writeFileSync(f, b); console.log(path.relative(ROOT, f)); });
