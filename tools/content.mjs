// What musicians and designers wrote, from SPL to the files the page loads (docs/SPL-CONTENT.md): each kind below is a folder of
// scripts under ui/spl, a script leaves its data in a name (`let styles = {...}`), and here it is run (the language alone: no
// screen, no commands), looked over, and written as the page reads it. Change the script, then run this.
//   node tools/content.mjs               every kind: write what it makes
//   node tools/content.mjs --check       the same, written nowhere: fails unless each file is what its scripts make
//   node tools/content.mjs KIND [NAME]   one kind's things, or one of them, printed as data
//   node tools/content.mjs --prints      write tests/golden/content.txt again, after a change that was meant (tests/content.test.mjs)
// The words that people read in it are ui/locales/en/content.ftl, made here too: a translator has them by their ids.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

const ROOT = join(import.meta.dirname, '..'), SPL = process.env.S88_CONTENT_SPL || join(ROOT, 'ui/spl'); // (the test makes from a copy)
const read = f => readFileSync(join(ROOT, f), 'utf8'), isMap = v => v && typeof v === 'object' && !Array.isArray(v);
export const PRINTS = join(ROOT, 'tests/golden/content.txt');

// ---------------------------------------------------------------- SPL, headless
const page = vm.createContext({ window: {}, console });
vm.runInContext(read('ui/os/core/spl.js'), page);
const Spl = page.window.S88Spl, HOST = { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '',
  lib: n => { const f = join(ROOT, 'ui/spl/libraries', n + '.spl'); return existsSync(f) ? readFileSync(f, 'utf8') : null; } };
/** a script run: what it leaves in NAME, as plain data @param {string} file under ui/spl @param {string} name */
async function left(file, name) {
  const s = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 }, r = await Spl.run(readFileSync(join(SPL, file), 'utf8'), HOST, s);
  if (!r.ok) throw Error('ui/spl/' + file + ':' + r.line + ': ' + r.error);
  if (!s.vars.has(name)) throw Error('ui/spl/' + file + ' leaves nothing called ' + name + '. Write let ' + name + ' = ...');
  return JSON.parse(JSON.stringify(s.vars.get(name)));
}
/** the line of a script where TEXT first stands, for an error */
const lineOf = (file, text) => { const n = readFileSync(join(SPL, file), 'utf8').split('\n').findIndex(l => l.includes(text)); return 'ui/spl/' + file + (n < 0 ? '' : ':' + (n + 1)); };

/** a generator, to ask it what a style may say: loaded without the styles, which may not be written yet */
const generator = id => { const W = page.window; W.S88Styles ??= new Proxy({}, { get: () => ({ none: {} }) });
  for (const f of ['core', id]) vm.runInContext(read('ui/generators/' + f + '.js'), page); return W['S88' + id[0].toUpperCase() + id.slice(1)]; };

// ---------------------------------------------------------------- data as JavaScript
const word = k => /^[A-Za-z_$][\w$]*$/.test(k) ? k : quoted(k), quoted = s => "'" + s.replace(/[\\']/g, '\\$&').replace(/\n/g, '\\n') + "'";
/** a value in one line */
export const js = v => Array.isArray(v) ? '[' + v.map(js).join(', ') + ']' : isMap(v) ? '{ ' + Object.entries(v).map(([k, x]) => word(k) + ': ' + js(x)).join(', ') + ' }' : typeof v === 'string' ? quoted(v) : JSON.stringify(v);
const L10N = "const msg = (root.S88L10n || require('../lib/l10n/' + 'index.js')).t; // (in two parts so that the type check of stellate.js does not follow it)\n";
/** a script of the page that puts BODY's `name` on the page as S88... */
const script = (about, global, name, body) => `// @ts-nocheck\n// ${about}\n(function (root) {\n'use strict';\n${body}root.${global} = ${name};\nif (typeof module !== 'undefined') module.exports = root.${global};\n})(typeof window !== 'undefined' ? window : globalThis);\n`;
/** a name as a part of an id: "ab c" is ab-c */
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

// ---------------------------------------------------------------- the kinds
// each: { id, about, make() } where make gives { files: {path: text}, items: {name: data}, words: [[id, text, note]] }
const KINDS = [{
  id: 'styles', about: 'The ways a genre\'s players know by name (ui/spl/styles, a file to a player)',
  async make() {
    // each player's words: what an id begins with, and what a translator is told
    const SAY = { bassline: ['bass-style-', 'What a way to play the bass is'], comping: ['chord-style-', 'What a way to play chords is'], melody: ['tune-style-', 'What a kind of tune is'],
      beat: ['beat-style-', 'What a drummer is'], flow: ['rap-style-', 'What a way to rap is'] };
    const items = {}, words = [], parts = [];
    for (const [id, [start, note]] of Object.entries(SAY)) {
      const file = 'styles/' + id + '.spl', styles = await left(file, 'styles'), { FIELDS, check } = generator(id), rows = [];
      for (const [name, { about, ...rest }] of Object.entries(styles)) {
        const fail = say => { throw Error(lineOf(file, name) + ': ' + name + ' ' + say); };
        if (name !== name.toLowerCase()) fail('is written in small letters'); if (typeof about !== 'string' || !about) fail('says nothing of itself: give it an about');
        for (const [k, v] of Object.entries(rest)) if (k !== 'bar') { if (!FIELDS[k] || k === 'style') fail('has ' + k + ', which is not one of ' + Object.keys(FIELDS).slice(1).join(', ')); const bad = check(k, v, rest.bar || 16); if (bad) fail(k + ' ' + bad); }
        items[id + ' ' + name] = { about, ...rest }; words.push([start + slug(name), about, note + ': ' + name]);
        rows.push('  ' + word(name) + ': { get about() { return msg(' + quoted(start + slug(name)) + '); }' + Object.entries(rest).map(([k, v]) => ', ' + word(k) + ': ' + js(v)).join('') + ' },\n');
      }
      parts.push(id + ': {\n' + rows.join('') + '},\n');
    }
    const top = 'STELLATE 88: the ways the generators know by name. Made by tools/content.mjs from ui/spl/styles: change them there.';
    return { items, words, files: { 'ui/generators/styles.js': script(top, 'S88Styles', 'STYLES', L10N + 'const STYLES = {\n' + parts.join('') + '};\n') } };
  },
}];

// ---------------------------------------------------------------- all of it
/** every kind made: { files, items: {'KIND NAME': data} } @param {string} [only] */
export async function build(only) {
  const files = {}, items = {}, words = new Map();
  for (const kind of KINDS) {
    if (only && kind.id !== only) continue;
    const made = await kind.make(); Object.assign(files, made.files);
    for (const [k, v] of Object.entries(made.items)) items[kind.id + ' ' + k] = v;
    for (const [id, text, note] of made.words || []) { if (words.has(id)) throw Error(kind.id + ': two texts are called ' + id); words.set(id, [text, note]); }
  }
  if (!only) files['ui/locales/en/content.ftl'] = '### What is written in SPL: made by tools/content.mjs. Change the words in the scripts under ui/spl.\n\n' +
    [...words].map(([id, [text, note]]) => '# ' + note + '.\n' + id + ' = ' + text.replace(/[{}]/g, '{"$&"}') + '\n').join('');
  return { files, items };
}
/** a print of each thing, a line each: its kind, its name and what it says @param {Record<string, any>} items */
export const prints = items => Object.entries(items).map(([k, v]) => k + '\t' + createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16) + '\n').join('');

async function main() {
  const argv = process.argv.slice(2), rest = argv.filter(a => !a.startsWith('--'));
  if (rest[0]) {
    if (!KINDS.some(k => k.id === rest[0])) throw Error('no kind ' + rest[0] + ' (' + KINDS.map(k => k.id).join(', ') + ')');
    const { items } = await build(rest[0]), all = Object.fromEntries(Object.entries(items).map(([k, v]) => [k.slice(rest[0].length + 1), v])), one = rest.slice(1).join(' ');
    if (one && !all[one]) throw Error('no ' + one + ' in ' + rest[0]); console.log(JSON.stringify(one ? all[one] : all, null, 1)); return;
  }
  const { files, items } = await build(), stale = [];
  for (const [f, text] of Object.entries(files)) { const at = join(ROOT, f); if (existsSync(at) && readFileSync(at, 'utf8') === text) continue; stale.push(f); if (!argv.includes('--check')) writeFileSync(at, text); }
  if (argv.includes('--prints')) writeFileSync(PRINTS, prints(items));
  if (argv.includes('--check') && stale.length) throw Error(stale.join(', ') + ': not what the scripts make. Run node tools/content.mjs');
  if (stale.length) console.log('wrote ' + stale.join(', '));
  console.log(Object.keys(items).length + ' things of ' + KINDS.map(k => k.id).join(', ') + ', in ' + Object.keys(files).length + ' files' + (argv.includes('--check') ? ': up to date' : ''));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main().catch(e => { console.error(e.message); process.exit(1); });
