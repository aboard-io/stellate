// STELLATE 88: the drawn icons. Every icon and pointer the screen has is also an SVG in tools/icons/svg (the icon
// library: one file an icon, drawn by hand on a 24 x 24 grid, a 2-unit round stroke in currentColor and at most one
// accent colour, var(--accent, #rrggbb)). This reads them, holds them to that style, and writes the one module the screen
// loads, ui/os/toolkit/iconsvg.js: each icon as Path2D path data. G.icon draws it under SMOOTH (G.look); PIXEL draws
// the bitmaps as before. docs/HIG.md 15 says how to add one.
//   node tools/make_icon_svgs.mjs            write ui/os/toolkit/iconsvg.js
//   node tools/make_icon_svgs.mjs --check    fail if it is stale, if an icon or pointer has no SVG, if an SVG names
//                                            no icon, or if a file breaks the style
// A file's name is the icon's, ':' written '.' and ' ' written '+' (fx:TAPE ECHO is fx.TAPE+ECHO.svg); pointers are
// in svg/pointers, each with data-hot="x y", its hotspot on the grid.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadG } from './icons/lib.mjs';

const DIR = path.join(ROOT, 'tools/icons/svg'), PDIR = path.join(DIR, 'pointers'), OUT = path.join(ROOT, 'ui/os/toolkit/iconsvg.js');
export const fileOf = name => name.replace(/:/g, '.').replace(/ /g, '+') + '.svg';
export const nameOf = file => file.replace(/\.svg$/, '').replace(/\./g, ':').replace(/\+/g, ' ');
const ROOT_ATTRS = { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const SHAPES = { path: ['d'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], rect: ['x', 'y', 'width', 'height', 'rx'], line: ['x1', 'y1', 'x2', 'y2'], polyline: ['points'], polygon: ['points'] };
const PAINT = ['fill', 'stroke', 'stroke-width', 'opacity', 'fill-rule', 'style'];
const attrs = s => { const a = {}; for (const m of s.matchAll(/([a-zA-Z][a-zA-Z0-9:-]*)="([^"]*)"/g)) a[m[1]] = m[2]; return a; };
const n = v => +(+v).toFixed(3);
const pts = s => s.trim().split(/[\s,]+/).map(Number);
// a shape as path data (so the screen needs only Path2D)
const dOf = (tag, a) => {
  if (tag === 'path') return a.d.trim().replace(/\s+/g, ' ');
  if (tag === 'line') return `M${n(a.x1)} ${n(a.y1)}L${n(a.x2)} ${n(a.y2)}`;
  if (tag === 'polyline' || tag === 'polygon') { const p = pts(a.points), out = []; for (let i = 0; i < p.length; i += 2) out.push((i ? 'L' : 'M') + n(p[i]) + ' ' + n(p[i + 1])); return out.join('') + (tag === 'polygon' ? 'Z' : ''); }
  if (tag === 'circle' || tag === 'ellipse') { const cx = +a.cx, cy = +a.cy, rx = +(a.r || a.rx), ry = +(a.r || a.ry);
    return `M${n(cx - rx)} ${n(cy)}A${n(rx)} ${n(ry)} 0 1 0 ${n(cx + rx)} ${n(cy)}A${n(rx)} ${n(ry)} 0 1 0 ${n(cx - rx)} ${n(cy)}Z`; }
  if (tag === 'rect') { const x = +a.x || 0, y = +a.y || 0, w = +a.width, h = +a.height, r = Math.min(+a.rx || 0, w / 2, h / 2);
    if (!r) return `M${n(x)} ${n(y)}H${n(x + w)}V${n(y + h)}H${n(x)}Z`;
    return `M${n(x + r)} ${n(y)}H${n(x + w - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w - r)} ${n(y + h)}H${n(x + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + h - r)}V${n(y + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Z`; }
  throw new Error('no shape ' + tag);
};
// one file: its ops [d, fill, stroke, width, opacity, evenodd] (fill and stroke: 0 none, 1 ink, 2 accent, 3+ palette c[i-3]), its accent, its extra palette
export function parse(src, where) {
  const errs = [], ops = [], pal = []; let acc = null;
  const m = src.match(/^\s*<svg\s([^>]*)>([\s\S]*)<\/svg>\s*$/); if (!m) return { errs: [where + ': not one <svg> element'] };
  const ra = attrs(m[1]);
  for (const [k, v] of Object.entries(ROOT_ATTRS)) if (ra[k] !== v) errs.push(where + `: the <svg> needs ${k}="${v}"`);
  for (const k of Object.keys(ra)) if (!(k in ROOT_ATTRS) && k !== 'data-hot') errs.push(where + ': <svg> ' + k + ' is not in the style');
  const body = m[2].replace(/<!--[\s\S]*?-->/g, '').replace(/<title>[^<]*<\/title>/, '');
  const els = [...body.matchAll(/<([a-z]+)\s([^>]*?)\/>/g)];
  if (body.replace(/<([a-z]+)\s([^>]*?)\/>/g, '').trim()) errs.push(where + ': only self-closed shapes (path, circle, ellipse, rect, line, polyline, polygon) and one <title>');
  if (!els.length) errs.push(where + ': draws nothing');
  const hex6 = h => h.toLowerCase().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');
  const paint = (v, k) => { if (v == null) return null; if (v === 'none') return 0; if (v === 'currentColor') return 1; errs.push(where + `: ${k}="${v}": currentColor, none, or a palette var in style`); return 0; };
  for (const [, tag, s] of els) {
    if (!SHAPES[tag]) { errs.push(where + ': <' + tag + '> is not a shape of the style'); continue; }
    const a = attrs(s);
    for (const k of Object.keys(a)) if (!SHAPES[tag].includes(k) && !PAINT.includes(k)) errs.push(where + ': <' + tag + '> ' + k + ' is not in the style');
    let f = paint(a.fill, 'fill'), st = paint(a.stroke, 'stroke');
    if (a.style) for (const decl of a.style.split(';').map(x => x.trim()).filter(Boolean)) {
      const d = decl.match(/^(fill|stroke)\s*:\s*var\(--(accent|hi|shade|c2|c3|c4)\s*,\s*(#[0-9a-f]{3}|#[0-9a-f]{6})\)$/i);
      if (!d) { errs.push(where + ': style "' + decl + '": only fill or stroke as var(--accent|--hi|--shade|--c2..c4, #rgb)'); continue; }
      const ch = d[2].toLowerCase(), hx = hex6(d[3]);
      let slot = 2;
      if (ch === 'accent') {
        if (acc && acc !== hx) errs.push(where + ': two accent colours (' + acc + ', ' + d[3] + '): one an icon');
        acc = hx; slot = 2;
      } else {
        let idx = pal.indexOf(hx); if (idx < 0) { idx = pal.length; pal.push(hx); }
        slot = 3 + idx;
      }
      if (d[1] === 'fill') f = slot; else st = slot;
    }
    const w = a['stroke-width'] != null ? +a['stroke-width'] : 2;
    if (![0.75, 1, 1.25, 1.5, 2, 2.5, 3].includes(w)) errs.push(where + ': stroke-width ' + w + ': 2, or 0.75..3 for a detail');
    const o = a.opacity != null ? +a.opacity : 1;
    if (!(o > 0 && o <= 1)) errs.push(where + ': opacity ' + a.opacity + ': above 0, at most 1');
    let d; try { d = dOf(tag, a); } catch (e) { errs.push(where + ': ' + e.message); continue; }
    if (/NaN|undefined/.test(d)) { errs.push(where + ': <' + tag + '> is missing a coordinate'); continue; }
    ops.push([d, f == null ? 0 : f, st == null ? 1 : st, w, o, a['fill-rule'] === 'evenodd' ? 1 : 0]);
  }
  const hot = ra['data-hot'] ? pts(ra['data-hot']) : null;
  return { errs, ops, acc, pal, hot };
}
const read = dir => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.svg')).sort() : [];
export function build() {
  const G = loadG(), want = Object.keys(G.ICONS), wantP = Object.keys(G.POINTERS);
  const errs = [], icons = {}, pointers = {};
  const files = read(DIR), pfiles = read(PDIR);
  const seen = new Map(); for (const f of files) { const k = f.toLowerCase(); if (seen.has(k)) errs.push(f + ' and ' + seen.get(k) + ' differ only in case'); seen.set(k, f); }
  for (const f of files) {
    const name = nameOf(f), r = parse(fs.readFileSync(path.join(DIR, f), 'utf8'), 'tools/icons/svg/' + f);
    errs.push(...r.errs); if (!G.ICONS[name]) errs.push('tools/icons/svg/' + f + ': names no icon (' + name + ')');
    if (r.hot) errs.push('tools/icons/svg/' + f + ': an icon has no hotspot');
    if (r.ops) {
      const ent = {};
      if (r.acc) ent.a = r.acc;
      if (r.pal && r.pal.length) ent.c = r.pal;
      ent.p = r.ops;
      icons[name] = ent;
    }
  }
  for (const f of pfiles) {
    const name = nameOf(f), r = parse(fs.readFileSync(path.join(PDIR, f), 'utf8'), 'tools/icons/svg/pointers/' + f);
    errs.push(...r.errs); if (!G.POINTERS[name]) errs.push('tools/icons/svg/pointers/' + f + ': names no pointer');
    if (!r.hot || r.hot.length !== 2) errs.push('tools/icons/svg/pointers/' + f + ': a pointer needs data-hot="x y"');
    if (r.ops) pointers[name] = r.pal && r.pal.length ? { h: r.hot || [0, 0], a: r.acc || '#fff', c: r.pal, p: r.ops } : { h: r.hot || [0, 0], a: r.acc || '#fff', p: r.ops };
  }
  const missing = want.filter(k => !icons[k]), missingP = wantP.filter(k => !pointers[k]);
  for (const k of missing) errs.push('icon ' + k + ' has no SVG: draw tools/icons/svg/' + fileOf(k));
  for (const k of missingP) errs.push('pointer ' + k + ' has no SVG: draw tools/icons/svg/pointers/' + fileOf(k));
  const ordered = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
  const js = `// STELLATE 88 system software: the drawn icons (tools/icons/svg, ${Object.keys(icons).length} icons and ${Object.keys(pointers).length} pointers), made by
// node tools/make_icon_svgs.mjs from the SVG files; never edit by hand. Each icon is on a ${24} x ${24} grid: ops of
// [path data, fill, stroke, stroke width, opacity, even-odd], fill and stroke 0 none, 1 ink, 2 accent (a), 3+ palette (c).
// G.icon and G.pointer (ui/os/toolkit/icons.js) draw these under SMOOTH. Extends window.S88G.
(function () {
'use strict';
window.S88G.SVG = { v: 24, icons: ${JSON.stringify(ordered(icons))}, pointers: ${JSON.stringify(ordered(pointers))} };
})();
`;
  return { errs, js, icons, pointers, missing, missingP };
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const b = build();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (cur !== b.js) b.errs.push('ui/os/toolkit/iconsvg.js is stale: run node tools/make_icon_svgs.mjs');
    if (b.errs.length) { console.error(b.errs.slice(0, 60).join('\n') + (b.errs.length > 60 ? '\n... ' + (b.errs.length - 60) + ' more' : '')); process.exit(1); }
    console.log(`ui/os/toolkit/iconsvg.js is current: ${Object.keys(b.icons).length} icons, ${Object.keys(b.pointers).length} pointers, every one drawn`);
  } else {
    fs.writeFileSync(OUT, b.js);
    if (b.errs.length) console.error(b.errs.slice(0, 60).join('\n') + (b.errs.length > 60 ? '\n... ' + (b.errs.length - 60) + ' more' : ''));
    console.log(`${Object.keys(b.icons).length} icons, ${Object.keys(b.pointers).length} pointers -> ui/os/toolkit/iconsvg.js (${(b.js.length / 1024).toFixed(0)} KB)` + (b.errs.length ? `; ${b.errs.length} problems` : ''));
    if (b.errs.length) process.exitCode = 1;
  }
}
