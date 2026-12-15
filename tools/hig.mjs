// The interface rules (docs/HIG.md), counted. Each rule below counts its breaches in every HI-RES source file; the
// counts are kept in tools/hig-baseline.json, and this fails when a file's count is not the one recorded. A count that
// fell is good news: record it. A count that rose is a new breach: fix it.
//   node tools/hig.mjs           the check
//   node tools/hig.mjs --write   record the counts as they are now
//   node tools/hig.mjs --list    every breach, file:line
// The rules it can see (the kit's lints see the rest while a page draws):
//   height   a control whose height is a number off the scale: 14, 18 (K.H), 24 or 44            (HIG 2)
//   offset   a position that is a number added to the page's r.x                              (HIG 2, 5)
//   colour   col: 'select' written out (a control takes its panel's colour), or a hex colour  (HIG 4)
//   font     the old font names 'head' and 'label'                                            (HIG 3)
//   text     text drawn raw (G.text, G.ctext) where K.label or K.elide would check that it fits (HIG 1)
//   tabs     a page that does not start with V.header                                         (HIG 5)
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname, OS = join(ROOT, 'ui/os'), BASE = join(ROOT, 'tools/hig-baseline.json');
const DIRS = ['hires', 'shell']; // (LO-RES has a finger's sizes, its own scale: lo-kit.js)
const SCALE = new Set([14, 18, 24, 44]);
const CONTROLS = /\bK\.(button|field|pick|slider|bar|seg|menuButton|toggle|textField|tabs)\(/g;
const files = [];
for (const d of DIRS) (function walk(dir) { for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) walk(p); else if (n.endsWith('.js')) files.push(p); } })(join(OS, d));

// the arguments of a call that starts at `from` (just past its open bracket), split at the top level
const args = (src, from) => {
  const out = []; let depth = 0, start = from, q = '';
  for (let i = from; i < src.length; ++i) {
    const c = src[i];
    if (q) { if (c === '\\') ++i; else if (c === q) q = ''; continue; }
    if (c === '\'' || c === '"' || c === '`') { q = c; continue; }
    if (c === '(' || c === '[' || c === '{') ++depth;
    else if (c === ')' || c === ']' || c === '}') { if (!depth) { out.push(src.slice(start, i).trim()); return out; } --depth; }
    else if (c === ',' && !depth) { out.push(src.slice(start, i).trim()); start = i + 1; if (out.length > 5) return out; }
  }
  return out;
};
const lineOf = (src, i) => src.slice(0, i).split('\n').length;
const strip = src => src.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"`\\])\/\/[^\n]*/g, (m, p) => (p || '') + m.slice((p || '').length).replace(/[^\n]/g, ' '));

const found = {}; // file -> { rule: [line, ...] }
for (const f of files.sort()) {
  const rel = relative(join(ROOT, 'ui'), f), src = strip(readFileSync(f, 'utf8')), hit = { height: [], offset: [], colour: [], font: [], text: [], tabs: [] };
  for (const m of src.matchAll(CONTROLS)) { const a = args(src, m.index + m[0].length), h = a[4]; if (h && /^\d+$/.test(h) && !SCALE.has(+h)) hit.height.push(lineOf(src, m.index)); }
  for (const m of src.matchAll(/\br\.x \+ \d{2,3}\b/g)) hit.offset.push(lineOf(src, m.index));
  for (const m of src.matchAll(/\bcol: 'select'|'#[0-9a-fA-F]{3,8}'/g)) hit.colour.push(lineOf(src, m.index));
  for (const m of src.matchAll(/'head'|, 'label'\)/g)) hit.font.push(lineOf(src, m.index));
  for (const m of src.matchAll(/\bG\.c?text\(/g)) hit.text.push(lineOf(src, m.index));
  if (/\bV\.add\(\{/.test(src) && !/\bV\.header\(/.test(src)) hit.tabs.push(1);
  if (Object.values(hit).some(l => l.length)) found[rel] = hit;
}
const counts = Object.fromEntries(Object.entries(found).map(([f, h]) => [f, Object.fromEntries(Object.entries(h).filter(([, l]) => l.length).map(([k, l]) => [k, l.length]))]));
const total = c => { const t = {}; for (const h of Object.values(c)) for (const [k, n] of Object.entries(h)) t[k] = (t[k] || 0) + n; return t; };
const say = t => Object.entries(t).map(([k, n]) => k + ' ' + n).join(', ') || 'none';

if (process.argv.includes('--list')) { for (const [f, h] of Object.entries(found)) for (const [k, l] of Object.entries(h)) for (const n of l) console.log('ui/' + f + ':' + n + '  ' + k); process.exit(0); }
if (process.argv.includes('--write')) { writeFileSync(BASE, JSON.stringify(counts, null, 1) + '\n'); console.log('hig: recorded. ' + say(total(counts))); process.exit(0); }
const base = existsSync(BASE) ? JSON.parse(readFileSync(BASE, 'utf8')) : {};
const up = [], down = [];
for (const f of new Set([...Object.keys(base), ...Object.keys(counts)])) for (const k of new Set([...Object.keys(base[f] || {}), ...Object.keys(counts[f] || {})])) {
  const was = (base[f] || {})[k] || 0, now = (counts[f] || {})[k] || 0;
  if (now > was) up.push('  ui/' + f + ': ' + k + ' ' + was + ' -> ' + now + (found[f] ? '  (lines ' + found[f][k].slice(-Math.min(6, now)).join(', ') + ')' : ''));
  else if (now < was) down.push('  ui/' + f + ': ' + k + ' ' + was + ' -> ' + now);
}
if (up.length) { console.error('hig: new breaches of docs/HIG.md:\n' + up.join('\n')); process.exit(1); }
if (down.length) { console.error('hig: fewer breaches than recorded (good): node tools/hig.mjs --write\n' + down.join('\n')); process.exit(1); }
console.log('hig: as recorded. ' + say(total(counts)));
