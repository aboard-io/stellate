#!/usr/bin/env node
// The products and what each owns (products/products.json; docs/PRODUCTS.md).
//   node tools/products.mjs              each product, its files and lines
//   node tools/products.mjs --check      every tracked file has a home, every pattern finds something; exit 1 if not
//   node tools/products.mjs --homeless   the files with no home
//   node tools/products.mjs --files NAME what NAME owns
//   node tools/products.mjs --reach      what each product's page code uses of another's, and where that is not allowed
//   node tools/products.mjs --reach --write   keep today's list (products/reaches.json); it may only get shorter
// A reach: a file names a global (window.S88X) that another product's file defines, and its product's `uses` does not say
// that product. --check fails on one that is not in products/reaches.json, and on one listed there that has gone.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'products/products.json'), 'utf8'));
// ** any depth, * within a folder
const rx = (/** @type {string} */ g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$');
const rules = map.order.flatMap(name => map.products[name].files.map(g => ({ name, g, rx: rx(g), n: 0 })));

/** the product that owns a file, or null */
export const home = f => { const r = rules.find(q => q.rx.test(f)); if (r) r.n++; return r ? r.name : null; };
export const files = () => [...new Set(execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(Boolean))].filter(f => fs.existsSync(path.join(ROOT, f)));

// comments and strings out, in one pass
const strip = (/** @type {string} */ src) => src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g, (/** @type {string} */ m) => m[0] === '/' ? '' : m[0] + m[0]);
/** the reaches that are not allowed, as 'file -> product Global' */
export function reaches() {
  const src = new Map(), def = new Map();
  for (const f of files()) if (/^ui\/.*\.js$/.test(f) && !/^ui\/(vendor\/|lib\/(?:excalibur|rapier)\/|s88engine|vse88\.js)/.test(f)) src.set(f, strip(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  // Scan ui/os/packages.json in runtime load order first so canonical OS exports (e.g. S88Web in ui/web-backend.js)
  // are not shadowed alphabetically by iframe wrappers (e.g. ui/kernel.js).
  const pkgPath = path.join(ROOT, 'ui/os/packages.json');
  const ordered = [];
  if (fs.existsSync(pkgPath)) {
    const pkgs = JSON.parse(fs.readFileSync(pkgPath, 'utf8')).packages || [];
    for (const p of pkgs) for (const f of p.files || []) {
      const rel = path.posix.normalize('ui/os/' + p.dir + '/' + f);
      if (src.has(rel)) ordered.push(rel);
    }
  }
  const seen = new Set(ordered);
  for (const f of src.keys()) if (!seen.has(f)) ordered.push(f);
  for (const f of ordered) for (const m of src.get(f).matchAll(/\b(?:window|global|globalThis|self|root|W)\.(S88[A-Za-z0-9_]*)\s*=(?!=)/g)) if (!def.has(m[1])) def.set(m[1], f);
  const out = [];
  for (const [f, s] of src) { const a = home(f);
    for (const g of new Set([...s.matchAll(/\bS88[A-Za-z0-9_]*\b/g)].map(m => m[0]))) { const d = def.get(g); if (!d) continue;
      const b = home(d); if (a && b && a !== b && !map.products[a].uses.includes(b)) out.push(`${f} -> ${b} ${g}`); } }
  return out.sort();
}
const KEPT = path.join(ROOT, 'products/reaches.json');

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [flag, arg] = process.argv.slice(2), own = new Map(map.order.map(n => [n, []])), lost = [];
  for (const f of files()) { const h = home(f); if (h) own.get(h).push(f); else lost.push(f); }
  if (flag === '--files') console.log((own.get(arg) || []).join('\n'));
  else if (flag === '--homeless') console.log(lost.join('\n'));
  else if (flag === '--reach') { const r = reaches(); if (arg === '--write') fs.writeFileSync(KEPT, JSON.stringify(r, null, 1) + '\n'); console.log(r.join('\n') + `\n${r.length} reaches that are not allowed`); }
  else {
    const lines = f => /\.(js|mjs|cpp|h|inc|spl|css|html|py|sh)$/.test(f) ? fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').length : 0;
    if (flag !== '--check') for (const n of map.order) console.log(`${n.padEnd(10)} ${String(own.get(n).length).padStart(5)} files ${String(own.get(n).reduce((a, f) => a + lines(f), 0)).padStart(8)} lines  ${map.products[n].does}`);
    const dead = rules.filter(r => r.n === 0);
    if (lost.length) console.log(`${lost.length} files have no home (node tools/products.mjs --homeless)`);
    if (dead.length) console.log(`patterns that find nothing: ${dead.map(r => `${r.name} ${r.g}`).join(', ')}`);
    if (!lost.length && !dead.length) console.log('every file has a home');
    if (flag === '--check') {
      const now = reaches(), kept = JSON.parse(fs.readFileSync(KEPT, 'utf8')), more = now.filter(r => !kept.includes(r)), gone = kept.filter(r => !now.includes(r));
      if (more.length) console.log(`a product reaches into one it does not use:\n  ${more.join('\n  ')}`);
      if (gone.length) console.log(`gone, take them out (node tools/products.mjs --reach --write):\n  ${gone.join('\n  ')}`);
      if (!more.length && !gone.length) console.log(`${now.length} reaches left to undo`);
      process.exit(lost.length || dead.length || more.length || gone.length ? 1 : 0);
    }
  }
}
