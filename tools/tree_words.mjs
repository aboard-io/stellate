// The names in the menu tree (ui/os/core/menu.js) as messages for a translator: ui/locales/en/tree.ftl, each name once, with
// the place it stands. The tree makes its names from the song's schema and the commands, so this file is made from the tree.
//   node tools/tree_words.mjs            write it, then run node tools/l10n-build.mjs
//   node tools/tree_words.mjs --check    say if it is old
// What a person named (a rack's knobs, a track, a drum) is not here: it is in the song. Fixed choices inside lists are here.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const file = new URL('../ui/locales/en/tree.ftl', import.meta.url);
const HEAD = `### The menu tree: every place, setting and action, as knobs, pads and menus name them
### Edit captions here. tools/tree_words.mjs adds new names and keeps existing translations.
### @path records a script address. Keep it unchanged when editing the caption.
### Above each name is where it stands. A name that stands in many places has the first of them.
### On a small screen a name is cut to 8 letters, so short words are better than exact ones.
`;

/** every name a surface can show, and where it stands @param {any} window the program, in node @returns {Map<string, string>} */
export function names(window) {
  const { S88Menu: Menu, S88: M, S88D: D, S88Settings: T, S88Schema: Sch } = window, out = new Map();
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
  // choices inside lists: track modes, filter/LFO/layer/effect lists, scales, schema enums, and static command choices
  for (const m of ['Poly', 'Mono', 'Drums', 'Audio']) add(m, 'Choice for Track > Mode');
  for (const [k, fn] of Object.entries(T.LISTS)) { const list = fn(); if (Array.isArray(list)) for (const x of list) add(T.nice(x) || 'None', 'Choice for ' + T.word(k)); }
  for (const [k, fn] of Object.entries(T.OPL)) { const list = fn(); if (Array.isArray(list)) for (const x of list) add(T.nice(x) || 'None', 'Choice for layer ' + T.word(k)); }
  for (const w of M.WAVES || []) add(T.nice(w) || 'None', 'Choice for oscillator waveform');
  for (const [type, kind] of Object.entries(M.KINDS)) for (const m of kind.models || []) add(T.nice(m), 'Choice for ' + T.nice(type) + ' model');
  for (const s of Object.keys(M.SCALES || {})) add(T.nice(s), 'Choice for Song > Scale');
  for (const d of D.INSERT_DEFS) for (const q of d.params || []) if (Array.isArray(q.list)) for (const x of q.list) add(T.nice(x), 'Choice for ' + T.nice(d.name) + ' ' + T.nice(q.label));
  const walkSch = (s, at) => {
    if (!s) return;
    if (s.t === 'or') { s.alts.forEach(a => walkSch(a, at)); return; }
    if ((s.t === 'enum' || s.t === 'kind') && Array.isArray(s.list)) for (const x of s.list) if (typeof x === 'string') add(T.nice(x), 'Choice for ' + at);
    if (s.t === 'obj') for (const [k, v] of Object.entries(s.fields)) walkSch(v, at ? at + '.' + k : k);
    if (s.t === 'arr') walkSch(s.item, at + '.#');
  };
  walkSch(Sch.song, '');
  return out;
}

/** @param {any} window */
export function source(window) {
  const { slug } = window.S88Menu, ids = new Map();
  for (const [name, where] of names(window)) if (!ids.has(slug(name))) ids.set(slug(name), { name, where });
  const list = [...ids].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  // Keep the script's original address even after an English edit.
  const previous = existsSync(file) ? readFileSync(file,'utf8') : '';
  const paths = new Map(Array.from(previous.matchAll(/^# @path (\S+) (.+)$/gm),m=>[m[1],m[2]]));
  const aliases = new Map();
  for (const place of window.S88Menu.whole().places) for (const l of place.leaves) {
    if (!l.id) continue;
    const c=window.S88C.get(l.id);
    if(typeof c?.label!=='string')continue;
    const value=c.label.replace(/…$/,'');
    if(!paths.has(l.id)&&l.name.replace(/ \d+$/,'')===value.replace(/ \d+$/,''))paths.set(l.id,value);
    if(c.copyKeys?.includes('l')&&value===l.name&&value===c.label){
      const id=slug(value);
      const target='command-'+c.id.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-label';
      aliases.set(id,aliases.has(id)?null:target);
    }
  }
  const old = new Map(Array.from(previous.matchAll(/^(tree-[\w-]+) = (.+(?:\n +[^\n]+)*)$/gm),m=>[m[1],m[2]]));
  const address=[...paths].sort().map(([id,x])=>'# @path '+id+' '+x+'\n').join('');
  return HEAD+'\n'+address+list.map(([id,x])=>{
    const raw=x.name.replace(/[{}]/g,c=>'{ "'+c+'" }');
    const ref=aliases.get(id);
    const value=ref&&(!old.has(id)||old.get(id)===raw)?'{ '+ref+' }':old.get(id)||raw;
    return '\n# '+x.where+'\n'+id+' = '+value+'\n';
  }).join('');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const H = createRequire(import.meta.url)('../tests/headless.js').boot(); await H.ready;
  const text = source(globalThis.window), old = existsSync(file) ? readFileSync(file, 'utf8') : '';
  if (process.argv.includes('--check')) { if (old !== text) { console.error('ui/locales/en/tree.ftl is old: node tools/tree_words.mjs, then node tools/l10n-build.mjs'); process.exit(1); } }
  else { writeFileSync(file, text); console.log(text.split('\n').filter(l => /^tree-/.test(l)).length + ' names'); }
  process.exit(0);
}
