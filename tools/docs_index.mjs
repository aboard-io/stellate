// The documents' shelf: ui/docs/index.json (each document's name, title, first words, group and headings, in order) and
// ui/docs/libraries.json (what each SPL library's functions do to a song: "acts" or "reads", for which cell a cell runs
// after). Run it after adding a document, a heading or a library: node tools/docs_index.mjs   (--check: say if they are old)
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { splNames, splRead } from './spl_files.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), docs = join(root, 'ui/docs'), require = createRequire(import.meta.url);
globalThis.window = globalThis.window || globalThis; require('../ui/os/core/spl.js'); require('../ui/doc-cells.js');
const { S88Spl, S88DocCells: C } = window;

const SHELVES = ['Start here', 'Pieces', 'Writing', 'Sounds', 'Arranging and mixing', 'Pictures', 'Scripting', 'The Studio', 'Follow along'];
export function index() {
  const list = readdirSync(docs).filter(f => f.endsWith('.md')).map(f => { const name = f.slice(0, -3), d = C.read(readFileSync(join(docs, f), 'utf8'), name); return { name, title: d.title, about: d.about, group: d.group, order: d.order, cells: d.cells.length, heads: d.heads.filter(h => h.level === 2).map(h => ({ id: h.id, text: h.text })) }; });
  return list.sort((a, b) => SHELVES.indexOf(a.group) - SHELVES.indexOf(b.group) || a.order - b.order || a.name.localeCompare(b.name));
}
export function libraries() {
  const out = {}, own = n => { if (out[n]) return out[n]; out[n] = {}; const src = splRead('libraries', n), f = C.facts({ lang: 'spl', src }, S88Spl.parse); let known = new Map(); for (const l of f.libs) known = new Map([...known, ...Object.entries(own(l))]); return out[n] = Object.fromEntries([...C.doing(f.defs, known)].sort((a, b) => (a[0] < b[0] ? -1 : 1))); };
  for (const n of splNames('libraries')) own(n); return Object.fromEntries(Object.entries(out).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let old = 0;
  for (const [file, data] of [['index.json', index()], ['libraries.json', libraries()]]) { const at = join(docs, file), text = JSON.stringify(data, null, file === 'index.json' ? 1 : 0) + '\n'; if (existsSync(at) && readFileSync(at, 'utf8') === text) continue; if (process.argv.includes('--check')) { console.log(file + ' is old: node tools/docs_index.mjs'); old = 1; } else { writeFileSync(at, text); console.log('wrote ui/docs/' + file); } }
  process.exit(old);
}
