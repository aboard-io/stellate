// SPDX-License-Identifier: MIT
// node tools/l10n.mjs extract | check | coverage | pseudo
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse, serialize, Visitor } from '@fluent/syntax';
import { inventory, unread } from './l10n-scan.mjs';
import { build, resources } from './l10n-build.mjs';

const baseline = new URL('l10n-known.txt', import.meta.url);
// text that looks like words and is not to be translated: names, marks kept in a song, keys
const data = new URL('l10n-data.txt', import.meta.url);
const lines = (/** @type {string} */ text) => text.split('\n').filter(Boolean);
const problem = (/** @type {unknown} */ reason) => {
  console.error(reason);
  process.exitCode = 1;
};

/** @param {{file:string, text:string}[]} found */
export function known(found) {
  return found.map(x => x.file + '\t' + JSON.stringify(x.text)).sort();
}

/** Compare multisets so a duplicate occurrence is new, but moving down a line costs nothing.
 * @param {string[]} old @param {string[]} now */
export function compare(old, now) {
  const delta = new Map();
  for (const key of old) delta.set(key, (delta.get(key) || 0) - 1);
  for (const key of now) delta.set(key, (delta.get(key) || 0) + 1);
  return [...delta].filter(([, count]) => count !== 0);
}

// Hard caps on both exception lists so neither can grow.
const MAX_KNOWN = 0;
const MAX_DATA = 408;

/** In a checkout, prevent adding raw text to either exception list along with the source.
 * A source archive or a first checkout may have no committed list.
 * @param {string[]} current @param {'l10n-known.txt' | 'l10n-data.txt'} file @param {number} cap */
function checkGrowth(current, file, cap) {
  if (current.length > cap) problem(file + ' exceeds cap (' + current.length + ' > ' + cap + ')');
  const previous = spawnSync('git', ['show', 'HEAD:tools/' + file], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8'
  });
  if (previous.status !== 0) return;
  /** @param {string[]} list */
  const norm = list => list.filter(l => !l.startsWith('#')).map(l => l.replace(/\bSTELLATE 88\b|\bStellate 88\b/g, 'Stellate'));
  const prev = norm(lines(previous.stdout)), cur = norm(current);
  if (cur.length > prev.length) problem('Cannot grow ' + file + ' (' + cur.length + ' > ' + prev.length + ')');
  for (const [key, n] of compare(prev, cur)) {
    if (n > 0) problem('Cannot add to ' + file + ' ' + key);
  }
}

const categories = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);
/** the text of a message, without what is put into it */
const words = entry => (entry.value?.elements || []).map(x => x.type === 'TextElement' ? x.value : '').join(' ').trim();
// A word or two with one of these in it can be read two ways ("Key", "Its parts"), so it has a comment for the translator.
// A count ("4 bars") and "take" as a verb are clear.
const twoWays = /\b(?:notes?|keys?|bars?|voices?|tracks?|scales?|parts?|rests?|takes?|heads?|pads?)\b/i;
const clear = /\d|\btakes? (?:it|one|away|back|out|off|from|the)\b/i;
/** @param {Map} entries */
export function uncommented(entries) {
  return [...entries].filter(([, e]) => !e.comment && twoWays.test(e.words) && !clear.test(e.words) && e.words.split(/\s+/).length <= 2).map(([id]) => id);
}

/** What is wrong with a translation: ids, arguments and attributes as in English, and every plural the language has.
 * @param {string} code @param {Map} en @param {Map} entries */
export function translation(code, en, entries) {
  const errors = [];
  // (those that whole numbers under 200 ask for: French has one more, for millions)
  const rules = new Intl.PluralRules(code), needed = [...new Set(Array.from({ length: 200 }, (_, n) => rules.select(n)))];
  const same = (/** @type {Iterable<string>} */ a, /** @type {Iterable<string>} */ b) => [...a].sort().join() === [...b].sort().join();
  for (const [id, entry] of entries) {
    const src = en.get(id);
    if (!src || !same(src.keys, entry.keys)) errors.push(code + ' unknown id or wrong arguments for ' + id);
    else if (!same(src.attrs, entry.attrs) || src.value !== entry.value) errors.push(code + ' other attributes than English in ' + id);
    for (const names of entry.plurals) {
      const missing = needed.filter(k => !names.includes(k));
      if (missing.length) errors.push(code + ' plural ' + missing.join(', ') + ' missing in ' + id);
    }
  }
  return errors;
}

/** @param {string[]} files */
export function messages(files) {
  const entries = new Map();
  for (const file of files) {
    for (const entry of parse(file).body) {
      if (entry.type === 'Junk') throw Error('Invalid Fluent: ' + entry.content.slice(0, 120));
      if (!entry.id) continue;
      const id = (entry.type === 'Term' ? '-' : '') + entry.id.name;
      if (entries.has(id)) throw Error('Duplicate ' + id);
      const attrs = entry.attributes.map(a => a.id.name);
      if (new Set(attrs).size !== attrs.length) throw Error('Duplicate attribute in ' + id);
      const keys = new Set();
      const refs = [];
      const plurals = [];
      class Collect extends Visitor {
        visitVariableReference(n) { keys.add(n.id.name); }
        visitMessageReference(n) { refs.push(n.id.name); }
        visitTermReference(n) { refs.push('-' + n.id.name); }
        visitSelectExpression(n) {
          const names = n.variants.map(v => v.key.name).filter(Boolean);
          if (names.some(k => categories.has(k) && k !== 'other')) plurals.push(names);
          this.genericVisit(n);
        }
      }
      new Collect().visit(entry);
      entries.set(id, { keys, refs, attrs, plurals, value: !!entry.value, comment: !!entry.comment, words: words(entry) });
    }
  }
  return entries;
}

/** @param {Map} entries @param {object[]} uses */
export function validate(entries, uses) {
  const errors = [];
  const used = new Set();
  function resolve(id, stack, keys) {
    if (stack.includes(id)) throw Error('Circular Fluent reference to ' + id);
    const entry = entries.get(id);
    if (!entry) throw Error('Missing ' + id);
    used.add(id);
    for (const key of entry.keys) keys.add(key);
    for (const ref of entry.refs) resolve(ref, [...stack, id], keys);
  }
  for (const { file, line, id, keys, fn } of uses) {
    const where = file + ':' + line;
    try {
      if (!id) throw Error('Use a literal message id');
      const need = new Set();
      resolve(id, [], need);
      const entry = entries.get(id);
      if (fn !== 'el' && !entry.value) throw Error(id + ' needs el()');
      if ([...need].sort().join() !== keys.slice().sort().join()) {
        throw Error(id + ' expects [' + [...need] + '], got [' + keys + ']');
      }
    } catch (error) {
      errors.push(where + ' ' + error.message);
    }
  }
  for (const id of entries.keys()) if (!used.has(id)) errors.push('Unused ' + id);
  return errors;
}

function pseudo(catalog, stretch) {
  const out = new URL('../build/l10n/', import.meta.url);
  fs.mkdirSync(out, { recursive: true });
  const tree = parse(catalog.en.files.join('\n'));
  for (const code of ['en-XA', 'ar-XB']) {
    const demo = tree.clone();
    class Expand extends Visitor {
      visitTextElement(n) { n.value = stretch(n.value, code === 'ar-XB'); }
    }
    new Expand().visit(demo);
    const text = serialize(demo);
    messages([text]);
    fs.writeFileSync(new URL(code + '.ftl', out), text);
    console.log('build/l10n/' + code + '.ftl   Preview with ?lang=' + code);
  }
}

/** The ids that are not said at a call the scan can read: those the commands and the older controls use (ui/os and most of
 * ui/kit are not scanned, since most of their text is the program's own), and the names of the menu tree, which are looked up as the page runs (tools/tree_words.mjs).
 * Library card descriptions also use runtime IDs, checked by tools/site-find.mjs and tools/site-racks.mjs.
 * @param {Map} entries */
function elsewhere(entries) {
  const ui = new URL('../ui/', import.meta.url);
  const files = fs.readdirSync(ui, { recursive: true }).map(String).filter(f => /^os\/.*\.js$/.test(f) || unread(f));
  const text = files.map(f => fs.readFileSync(new URL(f, ui), 'utf8')).join('\n');
  const said = new Set(Array.from(text.matchAll(/['"]([a-z][a-zA-Z0-9]*(?:-[a-zA-Z0-9]+)+)['"]/g), m => m[1]));
  // Generated M.LABS catalog keys in ui/model.js ("key":"fuzzlab-about", ...).
  const model = fs.readFileSync(new URL('model.js', ui), 'utf8');
  for (const m of model.matchAll(/"key":"([a-z][a-z0-9-]+-about)"/g)) said.add(m[1]);
  // Generated FTL catalogs (tree_words.mjs, table-things.mjs, spl_catalog.mjs, spl_labs.mjs) and dynamic lookups inside ui/os & unread ui/kit.
  const prefixes = new Set(['tree-', 'tablething-', 'labs-', 'catalog-card-']);
  for (const m of text.matchAll(/(?:\b(?:msg|t|fromSource|el|of|chosen)\s*\([^()]*?)['"]([a-z][a-z0-9]*(?:-[a-z0-9]+)*-)['"]\s*\+/g)) prefixes.add(m[1]);
  for (const m of text.matchAll(/(?:\b(?:msg|t|fromSource|el|of|chosen)\s*\([^()]*?)`([a-z][a-z0-9]*(?:-[a-z0-9]+)*-)\$\{/g)) prefixes.add(m[1]);
  for (const p of ['chord-why-', 'chord-turn-', 'chord-help-']) if (text.includes("'" + p + "'") || text.includes('"' + p + '"')) prefixes.add(p);
  return new Set([...entries.keys()].filter(id =>
    said.has(id)
    || (id.endsWith('-about') && said.has(id.slice(0, -6)))
    || [...prefixes].some(p => id.startsWith(p))
  ));
}

// The workstation reads these keys from SPL declarations and from the
// bindings chosen for each native sound. Check them as calls with no variables.
async function instrumentUses() {
  const { instrumentRegistry, instrumentPanel } = await import('../kits/instrument-kit/index.mjs');
  /** @type {Set<string>} */
  const ids = new Set();
  for (const { spec, panel } of Object.values(instrumentRegistry)) {
    for (const page of [spec, panel]) {
      if (page.title) ids.add(page.title);
      for (const { label, about } of page.groups || []) ids.add(label).add(about);
      for (const { label, low, high } of page.controls) {
        for (const id of [label, low, high]) if (id) ids.add(id);
      }
    }
  }
  const bank = new URL('../ui/presets/patches.json', import.meta.url);
  for (const { patch } of JSON.parse(fs.readFileSync(bank, 'utf8'))) {
    for (const { label } of instrumentPanel(patch)) ids.add(label);
  }
  return [...ids].map(id => ({ file: 'kit/instrument-specs.js', line: 1, id, keys: [], fn: 'fromKey' }));
}

/** @param {string} command */
async function run(command) {
  if (command === 'pseudo') {
    const { stretch } = (await import('../ui/lib/l10n/index.js')).default;
    return pseudo(resources(), stretch);
  }
  const { found, uses } = inventory();
  if (command === 'extract') {
    for (const x of found) console.log('ui/' + x.file + ':' + x.line, x.id, JSON.stringify(x.text));
    return;
  }
  if (command === 'coverage') {
    const files = [...new Set([...uses, ...found].map(x => x.file))].sort();
    console.log('File\tFound\tFluent\tRaw');
    for (const f of files) {
      const done = uses.filter(x => x.file === f).length;
      const left = found.filter(x => x.file === f).length;
      console.log([f, done + left, done, left].join('\t'));
    }
    console.log(['Total', uses.length + found.length, uses.length, found.length].join('\t'));
    return;
  }
  if (command !== 'check') throw Error('Choose extract, check, coverage or pseudo');
  const catalogs = resources();
  const en = messages(catalogs.en.files);
  const apart = elsewhere(en);
  for (const error of validate(en, [...uses, ...await instrumentUses()])) if (!apart.has(error.replace('Unused ', ''))) problem(error);
  for (const id of uncommented(en)) problem('Needs a comment for the translator: ' + id);
  // The theory room gets its English directly from SPL. Check translations
  // against the same ids without shipping another English copy to every page.
  const { worldWords } = await import('./spl_world.mjs');
  const originals = new Map([...en, ...messages([await worldWords()])]);
  for (const [code, lang] of Object.entries(catalogs)) {
    if (code !== 'en') translation(code, originals, messages(lang.files)).forEach(problem);
  }
  const old = lines(fs.readFileSync(baseline, 'utf8')).filter(l => !l.startsWith('#'));
  checkGrowth(old, 'l10n-known.txt', MAX_KNOWN);
  const keptLines = lines(fs.readFileSync(data, 'utf8')).filter(l => !l.startsWith('#'));
  checkGrowth(keptLines, 'l10n-data.txt', MAX_DATA);
  const kept = new Set(keptLines);
  const now = known(found);
  for (const key of kept) if (!now.includes(key)) problem('Remove from data list ' + key);
  for (const [key, n] of compare(old, now.filter(key => !kept.has(key)))) {
    problem((n > 0 ? 'New text ' : 'Remove from known list ') + key);
  }
  build(true);
  if (!process.exitCode) console.log(uses.length + ' Fluent calls, ' + found.length + ' raw strings');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await run(process.argv[2]);
