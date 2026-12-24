// SPDX-License-Identifier: MIT
// node tools/l10n.mjs extract | check | coverage | pseudo
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse, serialize, Visitor } from '@fluent/syntax';
import { inventory } from './l10n-scan.mjs';
import { build, resources } from './l10n-build.mjs';

const baseline = new URL('l10n-known.txt', import.meta.url);
// text that looks like words and is not to be translated: names, marks kept in a song, keys
const data = new URL('l10n-data.txt', import.meta.url);
const lines = text => text.split('\n').filter(Boolean);
const problem = reason => {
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

/** In a checkout, prevent adding raw text to the exception file along with the source.
 * A source archive or a first checkout may have no committed list.
 * @param {string[]} current */
function checkGrowth(current) {
  const previous = spawnSync('git', ['show', 'HEAD:tools/l10n-known.txt'], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8'
  });
  if (previous.status !== 0) return;
  for (const [key, n] of compare(lines(previous.stdout), current)) {
    if (n > 0) problem('Cannot add to known list ' + key);
  }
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
      class Collect extends Visitor {
        visitVariableReference(n) { keys.add(n.id.name); }
        visitMessageReference(n) { refs.push(n.id.name); }
        visitTermReference(n) { refs.push('-' + n.id.name); }
      }
      new Collect().visit(entry);
      entries.set(id, { keys, refs, attrs, value: !!entry.value });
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
  for (const error of validate(en, uses)) problem(error);
  for (const [code, lang] of Object.entries(catalogs)) {
    if (code === 'en') continue;
    for (const [id, entry] of messages(lang.files)) {
      const src = en.get(id);
      if (!src || [...src.keys].sort().join() !== [...entry.keys].sort().join()) {
        problem(code + ' unknown id or wrong arguments for ' + id);
      }
    }
  }
  const old = lines(fs.readFileSync(baseline, 'utf8'));
  checkGrowth(old);
  const kept = new Set(lines(fs.readFileSync(data, 'utf8')).filter(l => !l.startsWith('#')));
  const now = known(found);
  for (const key of kept) if (!now.includes(key)) problem('Remove from data list ' + key);
  for (const [key, n] of compare(old, now.filter(key => !kept.has(key)))) {
    problem((n > 0 ? 'New text ' : 'Remove from known list ') + key);
  }
  build(true);
  if (!process.exitCode) console.log(uses.length + ' Fluent calls, ' + found.length + ' raw strings');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await run(process.argv[2]);
