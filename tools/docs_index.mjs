// The manual's own lists, made from its chapters. Run it after a change to a chapter: node tools/docs_index.mjs  (--check: say if they are old)
//   ui/docs/index.json      every chapter in the order of ui/docs/book.json: name, title, first words, part, number, headings
//   ui/docs/search.json     the words of every section, for the reader's search
//   ui/docs/libraries.json  what each SPL library's functions do to a song ("acts" or "reads"), for which cell a cell runs after
//   ui/docs/help.json       each control on the screen by its tip, for help from the screen (ui/doc-help.js): [tip, name, range, about, chapter, section, guide]
//   ui/docs/ref/index-*.md  the index, A to Z, and the index of SPL words
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { splNames, splRead } from './spl_files.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), docs = join(root, 'ui/docs'), require = createRequire(import.meta.url);
globalThis.window = globalThis.window || globalThis; if (!window.S88Spl) require('../ui/os/core/spl.js'); if (!window.S88DocCells) require('../ui/doc-cells.js');
const { S88Spl, S88DocCells: C } = window;
export const book = () => JSON.parse(readFileSync(join(docs, 'book.json'), 'utf8'));
const inRef = n => !existsSync(join(docs, n + '.md')), file = n => join(docs, inRef(n) ? 'ref' : '', n + '.md');
const made = () => (existsSync(join(docs, 'ref')) ? readdirSync(join(docs, 'ref')).filter(f => f.endsWith('.md')).map(f => f.slice(0, -3)) : []);
/** the chapters in the book's order: [{ name, part, partTitle, group, number }]; one that no part names is not in the manual */
export function order() {
  const out = [], ref = made(); book().parts.forEach((p, i) => { let n = 0; for (const g of p.groups || [p]) for (const name of [...(g.chapters || []), ...(g.made ? ref.filter(r => r.startsWith(g.made)).sort() : [])]) if (existsSync(file(name))) out.push({ name, part: p.id, partTitle: p.title, group: g === p ? '' : g.title, number: i ? i + '.' + ++n : '' }); }); return out;
}
const plain = s => s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*]/g, '');
let kept = null;
const all = () => kept || (kept = order().map(o => { const text = readFileSync(file(o.name), 'utf8'); return { ...o, text, doc: C.read(text, o.name) }; }));
export function index() {
  return all().map(({ doc: d, text, ...o }) => ({ name: o.name, title: d.title, about: d.about, part: o.part, group: o.group || o.partTitle, number: o.number, ...(inRef(o.name) ? { path: 'ref/' + o.name } : {}), cells: d.cells.length, heads: d.heads.filter(h => h.level === 2 || (h.level === 3 && !inRef(o.name))).map(h => ({ id: h.id, text: plain(h.text), ...(h.level === 3 ? { sub: 1 } : {}) })) }));
}
/** the text of each section: [chapter's place in index.json, heading's id, heading, words]. Code counts, results do not */
export function search() {
  const out = [];
  all().forEach(({ doc: d, text }, at) => { let id = '', head = d.title, body = [], n = 0, fence = ''; const seen = d.heads.slice(), end = () => { out.push([at, id, plain(head), plain(body.join(' ')).replace(/\s+/g, ' ').trim()]); body = []; };
    for (const l of text.split('\n')) { const f = /^```\s*(\w*)/.exec(l); if (f) { fence = fence ? '' : f[1] || 'text'; continue; } if (!fence && /^#{2,4}\s/.test(l)) { end(); const h = seen[n++]; id = h.id; head = h.text; continue; } if (fence === 'result' || /^# |^<!--|^\|[\s:|-]+\|\s*$/.test(l)) continue; body.push(l.replace(/^\s*(?:[-*>]|\d+\.)\s+/, '').replace(/^Table: /, '').replace(/\|/g, ' ')); } end(); });
  return out;
}
/** the index, A to Z: each chapter, section and glossary term, and a page of SPL's own words */
export function indexes() {
  const put = (name, title, about, list) => { const by = new Map(); for (const [t, to, more] of list.filter(x => x[0]).sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase()) || a[1].localeCompare(b[1]))) { const k = /[a-z]/i.test(t[0]) ? t[0].toUpperCase() : 'Signs and numbers'; if (!by.has(k)) by.set(k, []); by.get(k).push('[' + t + '](' + to + ')' + (more ? ', ' + more : '')); }
    return [name, '# ' + title + '\n\n<!-- appendix -->\n\n' + about + '\n\n' + [...by].map(([k, l]) => '## ' + k + '\n\n' + l.map(x => '- ' + x).join('\n') + '\n').join('\n')]; };
  const to = (n, h) => (inRef(n) ? '' : '../') + n + '.md' + (h ? '#' + h : ''), SKIP = /^(Purpose|Notes|Related topics|In SPL|Before you start|What you make|Where to go next|Areas and controls|[A-Z])$/, subjects = [], words = [];
  for (const { name, doc: d, part } of all()) { if (/^index-/.test(name)) continue; const spl = part === 'library'; subjects.push([d.title, to(name), '']); for (const h of d.heads) if (!SKIP.test(h.text) && h.level < 4) (spl ? words : subjects).push([plain(h.text), to(name, h.id), d.title]); }
  return [put('index-a-z', 'Index', 'This index lists every chapter and section by its title, from A to Z. The [index of SPL words](index-spl.md) lists the functions and commands.', subjects), put('index-spl', 'Index of SPL words', 'This index lists every function, library function, command and block word of SPL. The [general index](index-a-z.md) lists the subjects.', words)];
}
export function libraries() {
  const out = {}, own = n => { if (out[n]) return out[n]; out[n] = {}; const src = splRead('libraries', n), f = C.facts({ lang: 'spl', src }, S88Spl.parse); let known = new Map(); for (const l of f.libs) known = new Map([...known, ...Object.entries(own(l))]); return out[n] = Object.fromEntries([...C.doing(f.defs, known)].sort((a, b) => (a[0] < b[0] ? -1 : 1))); };
  for (const n of splNames('libraries')) own(n); return Object.fromEntries(Object.entries(out).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
}
export function help() {
  const f = join(root, 'tools/manual/data/controls.json'); if (!existsSync(f)) return [];
  return JSON.parse(readFileSync(f, 'utf8')).screens.flatMap(s => s.controls.map(c => [c.tip || '', c.name, c.range || '', c.about, 'ref-controls', C.slug(s.title), [].concat(c.guide || s.guide || '')[0]]));
}
export function lists() {
  const text = [['index.json', JSON.stringify(index(), null, 1)], ['search.json', '[\n' + search().map(s => JSON.stringify(s)).join(',\n') + '\n]'], ['help.json', '[\n' + help().map(h => JSON.stringify(h)).join(',\n') + '\n]'], ['libraries.json', JSON.stringify(libraries())]]; return [...indexes().map(([n, t]) => ['ref/' + n + '.md', t.trimEnd()]), ...text].map(([f, t]) => [f, t + '\n']);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let old = 0; const check = process.argv.includes('--check');
  for (let round = 0; round < (check ? 1 : 2); ++round) { kept = null; for (const [f, text] of lists()) { const at = join(docs, f); if (existsSync(at) && readFileSync(at, 'utf8') === text) continue; if (check) { console.log(f + ' is old: npm run manual'); old = 1; } else { writeFileSync(at, text); console.log('wrote ui/docs/' + f); } } } // (twice: the index is a chapter too)
  process.exit(old);
}
