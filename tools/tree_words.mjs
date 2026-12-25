// The names in the menu tree (ui/os/core/menu.js) as messages for a translator: ui/locales/en/tree.ftl, each name once, with
// the place it stands. The tree makes its names from the song's schema and the commands, so this file is made from the tree.
//   node tools/tree_words.mjs            write it, then run node tools/l10n-build.mjs
//   node tools/tree_words.mjs --check    say if it is old
// What a person named (a rack's knobs, a track, a drum) is not here: it is in the song. The choices of a list are not here yet.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const file = new URL('../ui/locales/en/tree.ftl', import.meta.url);
const HEAD = `### The menu tree: every place, setting and action, as knobs, pads and menus name them
### Made by tools/tree_words.mjs from ui/os/core/menu.js. Change a name there, not here.
### Above each name is where it stands. A name that stands in many places has the first of them.
### On a small screen a name is cut to 8 letters, so short words are better than exact ones.
`;

/** every name a surface can show, and where it stands @param {any} window the program, in node @returns {Map<string, string>} */
export function names(window) {
  const { S88Menu: Menu, S88: M, S88D: D, S88Settings: T } = window, out = new Map();
  const shown = new Set(['turned', 'chosen', 'switched', 'pressed', 'played', 'steps', 'pad']);
  const add = (name, where) => { if (name && /[a-z]/i.test(name) && !out.has(name)) out.set(name, where); };
  const { places } = Menu.whole();
  for (const p of places) add(p.name, p.path.split(' > ').slice(0, -1).join(' > ') || 'The top of the tree');
  for (const p of places) for (const l of p.leaves) if (shown.has(l.control)) add(l.name.replace(/(\S) \d+$/, '$1'), p.path);
  // what a layer, an effect and a bus call their own settings
  for (const [type, kind] of Object.entries(M.KINDS)) for (const f of kind.fields) add(T.nice(f[1]), 'A layer of the kind ' + T.nice(type));
  for (const label of Object.values(T.OPS)) add(label, 'Track > Sound > Layer');
  for (const d of D.INSERT_DEFS) for (const q of d.params || []) add(T.nice(q.label).replace(/(\S) \d+$/, '$1'), 'The effect ' + T.nice(d.name));
  for (const [type, list] of Object.entries(D.FX_PARAMS)) for (const n of list) add(T.nice(n).replace(/(\S) \d+$/, '$1'), 'The effect ' + T.nice(type));
  return out;
}

/** @param {any} window */
export function source(window) {
  const { slug } = window.S88Menu, ids = new Map();
  for (const [name, where] of names(window)) if (!ids.has(slug(name))) ids.set(slug(name), { name, where });
  const list = [...ids].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  // (a brace is Fluent's own mark)
  return HEAD + list.map(([id, x]) => `\n# ${x.where}\n${id} = ${x.name.replace(/[{}]/g, c => `{ "${c}" }`)}\n`).join('');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const H = createRequire(import.meta.url)('../tests/headless.js').boot(); await H.ready;
  const text = source(globalThis.window), old = existsSync(file) ? readFileSync(file, 'utf8') : '';
  if (process.argv.includes('--check')) { if (old !== text) { console.error('ui/locales/en/tree.ftl is old: node tools/tree_words.mjs, then node tools/l10n-build.mjs'); process.exit(1); } }
  else { writeFileSync(file, text); console.log(text.split('\n').filter(l => /^tree-/.test(l)).length + ' names'); }
  process.exit(0);
}
