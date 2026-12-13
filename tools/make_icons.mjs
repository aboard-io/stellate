// STELLATE 88: build the icon bitmaps from their vector sources.
//   node tools/make_icons.mjs            render tools/icons/src/*.mjs and write them into ui/os/toolkit/icons.js
//   node tools/make_icons.mjs --check    fail if ui/os/toolkit/icons.js is not what the sources make (for the tests)
// Set preferred: true on a drawing to use it on screen even if the imported pack has an icon with that name.
// Each source module exports `icons` ({name: {is, 12: P => ..., 16: ..., fix: {12: [[x, y, ch], ...]}}}) and maybe
// `pointers` ({name: {is, w, h, hot: [x, y], draw: P => ...}}). A size may instead name another icon ('name' or
// 'name@16'). The drawings are vector shapes (tools/icons/pen.mjs) sampled at pixel centres, no antialiasing; then
// the per-pixel fixes. The strings written are the ones icons.js has always read: the run time does not change.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Pen } from './icons/pen.mjs';
import { ROOT, loadG, usage, FAMILIES, familyOf } from './icons/lib.mjs';
import { lint, report } from './icons/lint.mjs';

// ICONS_SRC=dir: draw from a copy of the sources; ICONS_OUT=file: write the icons there (from ui/os/toolkit/icons.js), not into it
const SRC = process.env.ICONS_SRC ? path.resolve(process.env.ICONS_SRC) : path.join(ROOT, 'tools/icons/src');
const OUT = path.join(ROOT, 'ui/os/toolkit/icons.js'), DEST = process.env.ICONS_OUT ? path.resolve(process.env.ICONS_OUT) : OUT;
const BEGIN = '// ======================================================================= BEGIN GENERATED (tools/make_icons.mjs)';
const END = '// ======================================================================= END GENERATED';
// '.', '#', '+', a material (G.MAT, lower case) or a flat colour (icons.js FLAT, upper case)
const VALID = /^[.#+rygbcqosnmdwpekvKWSGRYNTPDALEJFUBHXZOQIVM]*$/;

export async function build() {
  const icons = {}, pointers = {}, is = {};
  for (const f of fs.readdirSync(SRC).filter(f => f.endsWith('.mjs')).sort()) {
    const m = await import(pathToFileURL(path.join(SRC, f)).href);
    for (const [k, v] of Object.entries(m.icons || {})) { if (icons[k]) throw new Error(`${k} twice (${f})`); icons[k] = v; }
    for (const [k, v] of Object.entries(m.pointers || {})) { if (pointers[k]) throw new Error(`pointer ${k} twice (${f})`); pointers[k] = v; }
  }
  const out = {}, errs = [], src = {}, waive = {};
  let issues = null;
  const render = (name, n, seen = new Set()) => {
    const d = icons[name]; if (!d) throw new Error('no icon ' + name);
    const f = d[n];
    if (typeof f === 'string') { const [nm, sz] = f.split('@'); if (seen.has(f)) throw new Error('alias loop ' + f); seen.add(f); return render(nm, sz ? +sz : n, seen); }
    if (Array.isArray(f)) return f.slice();
    const P = Pen(n); issues = P.issues; const r = f(P, n);
    const rows = Array.isArray(r) ? r : (r || P).rows();
    const fx = d.fix && d.fix[n];
    if (fx) { const c = rows.map(s => [...s]); for (const [x, y, ch] of fx) c[y][x] = ch; return c.map(s => s.join('')); }
    return rows;
  };
  for (const [name, d] of Object.entries(icons)) {
    const sizes = Object.keys(d).filter(k => /^\d+$/.test(k)).map(Number);
    if (!sizes.length) errs.push(name + ': no sizes');
    out[name] = {}; src[name] = {}; if (d.lint) waive[name] = d.lint;
    for (const n of sizes) {
      issues = null;
      const rows = render(name, n);
      src[name][n] = { alias: typeof d[n] === 'string', issues: issues || [] };
      if (rows.length !== n || rows.some(r => r.length !== n || !VALID.test(r))) errs.push(`${name}@${n}: not ${n}x${n} of valid characters`);
      out[name][n] = rows;
    }
    is[name] = d.is || '';
  }
  const pout = {};
  for (const [name, d] of Object.entries(pointers)) {
    const P = Pen(d.w, d.h); const r = d.draw(P); const rows = Array.isArray(r) ? r : (r || P).rows();
    if (d.fix) { const c = rows.map(s => [...s]); for (const [x, y, ch] of d.fix) c[y][x] = ch; rows.splice(0, rows.length, ...c.map(s => s.join(''))); }
    pout[name] = { p: rows, h: d.hot }; is['pointer:' + name] = d.is || '';
  }
  // while a family is being redrawn, ICONS_LEGACY=an old icons.js fills in what the sources do not have yet
  if (process.env.ICONS_LEGACY) {
    const { loadG } = await import('./icons/lib.mjs'), L = loadG(path.resolve(process.env.ICONS_LEGACY));
    for (const [k, v] of Object.entries(L.ICONS)) if (!out[k]) { out[k] = Array.isArray(v) ? { [v.length]: v } : Object.fromEntries(Object.entries(v).filter(([, r]) => r)); is[k] = '(old) ' + k; }
    for (const [k, v] of Object.entries(L.POINTERS)) if (!pout[k]) { pout[k] = { p: v.p, h: v.h }; is['pointer:' + k] = '(old) ' + k; }
  }
  // every icon and pointer the screen has ever named is still here
  const req = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/icons/required.json'), 'utf8'));
  for (const k of req.icons) if (!out[k]) errs.push('missing icon ' + k);
  for (const k of req.pointers) if (!pout[k]) errs.push('missing pointer ' + k);
  if (errs.length) throw new Error(errs.join('\n'));
  return { preferred: Object.keys(icons).filter(k => icons[k].preferred), icons: out, pointers: pout, is, src, waive };
}

const q = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
export function emit({ icons, pointers, is, preferred = [] }) {
  const L = [BEGIN, '// The bitmaps, made from tools/icons/src/*.mjs (vector shapes, rasterised at pixel centres, then pixel fixes).',
    '// Edit those and run node tools/make_icons.mjs; never edit these rows by hand.', 'const I = G.ICONS = {'];
  for (const [k, v] of Object.entries(icons)) {
    L.push(`  // ${is[k] || k}`);
    L.push(`  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : q(k)}: { ${Object.entries(v).map(([n, rows]) => `${n}: [${rows.map(q).join(', ')}]`).join(', ')} },`);
  }
  L.push('};', 'const PT = G.POINTERS = {');
  for (const [k, v] of Object.entries(pointers)) { L.push(`  // ${is['pointer:' + k] || k}`); L.push(`  ${k}: { h: [${v.h.join(', ')}], p: [${v.p.map(q).join(', ')}] },`); }
  L.push('};', 'const preferred = new Set([' + preferred.map(q).join(', ') + ']);', END);
  return L.join('\n');
}

// docs/icons/METAPHORS.md: what each icon is a picture of, family by family, and who uses it
function metaphors(b) {
  const G = loadG(), uses = usage(G);
  const L = ['# What each icon is a picture of', '',
    'Generated by `node tools/make_icons.mjs` from the `is:` of each drawing in `tools/icons/src/*.mjs`; edit those.', '',
    'The rule (the early-1990s desktops): every icon is a **thing**, not a squiggle. Before drawing, answer "what is',
    'the thing?" with an object a musician in 1988 would know; a button glyph (12 px) is two or three big shapes; a',
    'black outline round each shape; the material lit from the top left (its highlight there, its shade bottom',
    'right); flat VGA colours. Where a size names another icon, the two share a drawing.', ''];
  const fams = FAMILIES.map(f => [f[0], f[1]]).concat([['other', 'Other']]);
  for (const [key, title] of fams) {
    const names = Object.keys(b.icons).filter(n => familyOf(n) === key); if (!names.length) continue;
    L.push('## ' + title, '', '| icon | sizes | the thing | used by |', '|---|---|---|---|');
    for (const n of names) L.push(`| \`${n}\` | ${Object.keys(b.icons[n]).join(', ')} | ${b.is[n] || ''} | ${(uses.get(n) || []).slice(0, 6).join(', ')}${(uses.get(n) || []).length > 6 ? ', ...' : ''} |`);
    L.push('');
  }
  L.push('## Pointers', '', '| pointer | size | the thing |', '|---|---|---|');
  for (const [n, p] of Object.entries(b.pointers)) L.push(`| \`${n}\` | ${p.p[0].length}x${p.p.length} | ${b.is['pointer:' + n] || ''} |`);
  return L.join('\n') + '\n';
}

// ui/manual/icons.json: the HELP page's glossary of icons, family by family: what each is a picture of
function glossary(b) {
  const fams = FAMILIES.map(f => [f[0], f[1]]).concat([['other', 'Other']]), out = [];
  for (const [key, title] of fams) {
    const names = Object.keys(b.icons).filter(n => familyOf(n) === key && b.is[n]); if (!names.length) continue;
    out.push({ family: key, title, icons: names.map(n => ({ name: n, is: b.is[n] })) });
  }
  return JSON.stringify(out, null, 0).replace(/\},\{"name"/g, '},\n{"name"') + '\n';
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const b = await build();
  const L = lint(b.icons, { src: b.src, waive: process.env.LINT_NOWAIVE ? {} : b.waive }), lines = report(L.findings);
  const text = emit(b), cur = fs.readFileSync(OUT, 'utf8');
  const a = cur.indexOf(BEGIN), z = cur.indexOf(END);
  if (a < 0 || z < 0) throw new Error('ui/os/toolkit/icons.js has no generated block');
  const next = cur.slice(0, a) + text + cur.slice(z + END.length);
  if (lines.length) console.error(`icon lint (tools/icons/lint.mjs): ${lines.length} icon sizes fail\n  ` + lines.join('\n  '));
  if (process.argv.includes('--check')) {
    if (next !== cur) { console.error('ui/os/toolkit/icons.js is stale: run node tools/make_icons.mjs'); process.exit(1); }
    const gp = path.join(ROOT, 'ui/manual/icons.json');
    if (!fs.existsSync(gp) || fs.readFileSync(gp, 'utf8') !== glossary(b)) { console.error('ui/manual/icons.json is stale: run node tools/make_icons.mjs'); process.exit(1); }
    if (lines.length) process.exit(1);
    console.log('icons.js matches its sources; the icon lint passes');
  } else {
    fs.writeFileSync(DEST, next);
    if (DEST !== OUT) { console.log('-> ' + DEST); process.exit(0); }
    fs.writeFileSync(path.join(ROOT, 'docs/icons/METAPHORS.md'), metaphors(b));
    fs.writeFileSync(path.join(ROOT, 'ui/manual/icons.json'), glossary(b));
    console.log(`${Object.keys(b.icons).length} icons, ${Object.keys(b.pointers).length} pointers -> ui/os/toolkit/icons.js, docs/icons/METAPHORS.md`);
  }
}
