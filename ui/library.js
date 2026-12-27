// THE LIBRARY: one index of every sound, kit, effect, phrase and part the app has (docs/PRESET-LIBRARY.md), and one way
// to look any of them up. The index is ui/presets/library.json, made by node tools/presets.js; the sounds stay in the
// files they were in. No screen is drawn here: a picker is drawn from what search() and tree() give.
//
//   S88Library.pad(id, kits)           a drum of a kit by its id, pad:KIT/NUMBER: { name, kit, patch }
//   S88Library.named(list, name)       the preset of that name in a loaded list, in any case
//   await S88Library.ready()           the index, loaded once
//   S88Library.find(name, kind?)       an item by its name, in any case
//   S88Library.search(words, filters)  items, best first; filters: {shelf, kind, family, group, tags: []}
//   S88Library.tree(filters?)          [{shelf, families: [{name, icon, glyph, count, groups: [{name, items}]}]}]
//   S88Library.tags(items?)            [[tag, how many]], most used first: the filters worth showing for a result
//   S88Library.similar(id, n?)         items that measure alike, nearest first
//   S88Library.phrase(item)            what to play to hear it: {notes: [[step, note, length, velocity]]} or {drums}
//   await S88Library.load(item)        the preset itself, for the kinds kept in ui/presets; else null (item.ref names it)
//
// An item: {id, kind, name, family, group, tags, about, icon, glyph, phrase, home}, and where there is one: ref (its
// name or number where it is kept), cost (percent of a core, one note), similar.
(function (root) {
'use strict';
const fold = s => String(s == null ? '' : s).trim().toLowerCase();

// The same families in the shelf, NEURON and the rack. A row belongs with the
// other waves of its instrument, whatever the number of directions.
function waveGroup(name, cat) {
  if (!cat) return 'Song';
  if (/^LFO /.test(name)) return 'LFO';
  if (/DRAWBARS|ORGAN/.test(name)) return 'Organ';
  if (/VOWEL|FORMANT|CHOIR|VOICE/.test(name)) return 'Vowels';
  if (/^FM /.test(name)) return 'FM';
  if (/PIANO|^EP$|HARPSI/.test(name)) return 'Piano';
  if (/BASS|FRETLESS/.test(name)) return 'Bass';
  if (/BELL/.test(name)) return 'Bells';
  if (/STRING/.test(name)) return 'Strings';
  if (/^BRASS/.test(name)) return 'Brass';
  if (/^(FLUTE|REED$|ACCORDION)/.test(name)) return 'Winds';
  if (/GUITAR/.test(name)) return 'Guitar';
  if (name === 'NOISE') return 'Noise';
  if (/^DIGITAL|^PD$/.test(name)) return 'Digital';
  if (/^(ANALOG|SYNC|SYNTH)/.test(name)) return 'Analog';
  return ({ BASIC: 'Analog', OSC: 'Analog', SYNC: 'Analog', PWM: 'Analog', ADDITIVE: 'Harmonics',
    DIGITAL: 'Digital', NOISE: 'Noise', PIANO: 'Piano', GUITARS: 'Guitar', WINDS: 'Winds',
    BRASS: 'Brass', STRINGS: 'Strings', SAMPLED: 'Recordings', CUBE: 'Recordings' })[cat] || 'Song';
}
const keywords = it => it.family === 'Wave cubes' || it.tags?.includes('cube') ? 'wave cube wavetable' : '';

// ---- names in a list of presets
const seen = new WeakMap();
function names(list) {
  let c = seen.get(list);
  if (c && c.n === list.length && c.last === list[list.length - 1]) return c.map;
  const map = new Map();
  for (const p of list) if (p && !map.has(fold(p.name))) map.set(fold(p.name), p);
  seen.set(list, { n: list.length, last: list[list.length - 1], map });
  return map;
}
/** a drum of a kit, as pad:KIT/NUMBER. KITS: the loaded list of them */
function pad(id, kits) {
  const [, kit, n] = /^pad:([^/]+)\/(\d+)$/.exec(id) || [], of = kit && byId.get('kits:' + kit);
  const patch = of && named(kits, of.name)?.kit[n];
  return patch ? { id, name: sentence(patch.name), kit: of.name, patch } : null;
}
const sentence = s => { s = String(s || ''); return s === s.toUpperCase() ? s.slice(0, 1) + s.slice(1).toLowerCase() : s; };
function named(list, name) {
  if (!Array.isArray(list)) return undefined;
  const p = names(list).get(fold(name));
  if (p && fold(p.name) === fold(name)) return p;
  // (a preset renamed in place, as a user's own may be)
  return list.find(q => q && fold(q.name) === fold(name));
}

// ---- the index
let lib = null, coming = null;
const lists = Object.create(null), byKind = Object.create(null);
let byId = new Map(), family = new Map(), text = new WeakMap(); // (text: what the search reads of an item, made when it is first searched)
function use(data) {
  lib = data; byId = new Map(); family = new Map();
  for (const k of Object.keys(byKind)) delete byKind[k];
  for (const s of data.tree) for (const f of s.families) for (const k of s.kinds) family.set(k + '/' + f.name, { shelf: s.shelf, family: f });
  for (const it of data.items) {
    const at = family.get(it.kind + '/' + it.family) || {};
    if (at.family) { it.shelf = at.shelf; it.icon = it.icon || at.family.icon; it.glyph = it.glyph || at.family.glyph; it.phrase = it.phrase || at.family.phrase; if (it.home == null) it.home = at.family.home; }
    byId.set(it.id, it); (byKind[it.kind] = byKind[it.kind] || []).push(it);
  }
  return data;
}
const getJson = f => root.fetch(f).then(r => { if (!r.ok) throw new Error(f + ': ' + r.status); return r.json(); });
function ready() {
  if (lib) return Promise.resolve(lib);
  if (!coming) coming = getJson('presets/library.json').then(use).catch(e => { coming = null; throw e; });
  return coming;
}
const items = () => lib ? lib.items : [];
/** the index read now, for a command that asks before a page has: is this name taken? */
function now() {
  if (lib || typeof XMLHttpRequest === 'undefined') return;
  const x = new XMLHttpRequest();
  try { x.open('GET', 'presets/library.json', false); x.send(); if (x.status === 200) use(JSON.parse(x.responseText)); } catch { ready().catch(() => {}); }
}
function find(name, kind) {
  now();
  for (const k of kind ? [kind] : lib ? Object.keys(byKind) : []) { const it = named(byKind[k], name); if (it) return it; }
  return null;
}
const passes = (it, f) => (!f.shelf || it.shelf === f.shelf)
  && (!f.kind || (Array.isArray(f.kind) ? f.kind.includes(it.kind) : it.kind === f.kind))
  && (!f.family || it.family === f.family) && (!f.group || it.group === f.group) && (f.tags || []).every(t => it.tags.includes(t));
// every word must be found: in the name counts most, then where it stands, its tags, what is said of it
const WORTH = [8, 4, 3, 1];
function score(it, words) {
  let at = text.get(it), sum = 0;
  if (!at) text.set(it, at = [fold(it.name), fold([it.group, it.family].join(' ')), fold(it.tags.join(' ') + ' ' + keywords(it)), fold(it.about)]);
  for (const w of words) {
    let best = 0;
    at.forEach((t, i) => { const p = t.indexOf(w); if (p >= 0) best = Math.max(best, WORTH[i] * (p === 0 || /[^a-z0-9]/.test(t[p - 1]) ? 2 : 1)); });
    if (!best) return 0;
    sum += best;
  }
  return sum + (at[0] === words.join(' ') ? 100 : 0);
}
function search(words, filters) {
  const w = fold(words).split(/[\s,]+/).filter(Boolean), f = filters || {}, out = [];
  items().forEach((it, i) => { if (passes(it, f)) { const s = w.length ? score(it, w) : 1; if (s) out.push([s, i, it]); } });
  return out.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]);
}
function tree(filters) {
  const got = search('', filters), out = [];
  for (const s of lib ? lib.tree : []) {
    const fams = [];
    for (const f of s.families) {
      const mine = got.filter(it => it.shelf === s.shelf && it.family === f.name);
      if (mine.length) fams.push({ name: f.name, icon: f.icon, glyph: f.glyph, count: mine.length,
        groups: f.groups.map(g => ({ name: g, items: mine.filter(it => it.group === g) })).filter(g => g.items.length) });
    }
    if (fams.length) out.push({ shelf: s.shelf, families: fams });
  }
  return out;
}
function tags(of) {
  const n = new Map();
  for (const it of of || items()) for (const t of it.tags) n.set(t, (n.get(t) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}
const similar = (id, n) => ((byId.get(id) || {}).similar || []).slice(0, n || 6).map(x => byId.get(x)).filter(Boolean);
function phrase(it) {
  const p = lib && lib.phrases[it.phrase]; if (!p) return null;
  return p.notes ? { about: p.about, notes: p.notes.map(([s, n, l, v]) => [s, Math.max(0, Math.min(127, it.home + n)), l, v]) } : p;
}
async function load(it) {
  if (!lib.files.includes(it.kind)) return null;
  const D = root.S88Drawers; if (D && D.NAMES.includes(it.kind)) return D.whole(named(await D.ready(it.kind), it.name)) || null;
  lists[it.kind] = lists[it.kind] || getJson('presets/' + it.kind + '.json');
  return named(await lists[it.kind], it.name) || null;
}
const API = { waveGroup, keywords, fold, named, pad, ready, use, find, get: id => byId.get(id) || null, items, search, tree, tags, similar, phrase, load };
root.S88Library = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
