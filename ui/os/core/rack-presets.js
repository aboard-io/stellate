// STELLATE 88 core: THE PRESETS OF AN INSTRUMENT WITH A PAGE OF ITS OWN (docs/RACKS.md, A rack as an instrument), as a plug-in has them.
// Every rack, drawn synth and drum machine has a list of its own: what came with the app (ui/spl/racks.json, by its cabinet; a machine's
// kits), then what you kept under it (S88Hosts.saved, by its word `of`). A track says which it began from, in tracks.T.preset:
//   { for: the design it was said of, of: whose list it is in, id: which of them, name, sum: what all its settings came to then }
// so whether a knob has been turned since is a sum done again and compared, and a copy of the track says the same of itself.
//   S88RackPresets.ready()            the book of racks, fetched once
//   .of(song, t)                      { of, title, id, name, changed, mine } of track T's instrument, or null
//   .list(of)                         [{ id, name, about, mine }], in order
//   .stamp(was, song)                 the rule that keeps tracks.T.preset true, whatever put the instrument there (os/app/wakes.js)
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
const O = () => root.S88Ops, H = () => root.S88Hosts, W = () => root.S88Wholes, DM = () => root.S88DrumMachines, L = () => root.S88L;
/** @typedef {{ id: string, title: string, design: string, about?: string, cabinet?: string }} Shelved
 * @typedef {{ kind: string, id?: string, name?: string, design: number }} HostAt
 * @typedef {{ a: HostAt, name: string, machine: string }} OnTrack */
/** @type {Shelved[]} */ let racks = [];
/** @type {Promise<void> | null} */ let coming = null;
const ready = () => coming ||= Promise.all([L().fetchText('spl/racks.json'), L().presetsReady?.('kits')]).then(([text]) => {
  if (typeof text !== 'string') { coming = null; return; }
  const parsed = JSON.parse(text);
  if (parsed && Array.isArray(parsed.racks)) racks = parsed.racks;
}, () => { coming = null; });
const keyOf = (/** @type {Shelved} */ r) => r.cabinet || r.id;
const byId = (/** @type {string} */ id) => racks.find(r => r.id === id);
const same = (/** @type {string} */ a, /** @type {string} */ b) => String(a || '').toUpperCase() === String(b || '').toUpperCase();
/** what track T is played by, when it has presets here: { a, name }. A plain kit has none: it is no machine @param {Song} song @param {number} t @returns {OnTrack | null} */
const on = (song, t) => {
  const tr = song && song.tracks[t], a = tr && H() ? H().at(song, t) : null; if (!tr || !a) return null;
  if (a.kind !== 'drums') return { a, name: String(a.name || ''), machine: '' };
  const m = DM()?.of(tr); return m ? { a, name: m.name, machine: m.id } : null;
};
/** a text as a few letters: two texts that are not the same almost never have the same */
const short = (/** @type {string} */ s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; ++i) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
/** @type {WeakMap<object, { from: unknown, sum: string }>} */ const sums = new WeakMap();
/** what every setting of track T's instrument comes to: its knobs, cords, modules and what moves it. Not its name, and not the track's effects
 * @param {Song} song @param {number} t */
const sumOf = (song, t) => {
  const x = on(song, t); if (!x) return '';
  const tr = song.tracks[t]; if (!tr) return '';
  const own = x.machine ? tr.kit : x.a.kind === 'studio' ? tr.host : tr.patch;
  const from = x.a.kind === 'rack' ? song.micro?.[x.a.design] : own;
  const had = own && typeof own === 'object' ? sums.get(own) : undefined;
  if (had && had.from === from) return had.sum;
  const { name, about, inserts, joins, plays, ...rest } = H().dataOf(song, t); void name; void about; void inserts; void joins;
  // (a rack that does not say how it is played plays as its track does)
  const sum = short(JSON.stringify(x.a.kind === 'rack' ? { ...rest, plays: plays || 0 } : rest));
  if (own && typeof own === 'object') sums.set(own, { from, sum });
  return sum;
};
/** whose list track T's instrument is in: said by the track, else by the drawn instrument in its rack, else by the design's name
 * @param {Song} song @param {number} t @param {OnTrack} x @returns {string} */
const ownerOf = (song, t, x) => {
  const p = song.tracks[t]?.preset; if (p && p.for === x.name && p.of) return p.of; if (x.machine) return x.machine; if (x.a.kind === 'studio') return 'studio:' + x.a.id;
  const w = W()?.list(song.micro?.[x.a.design]?.graph)[0]?.whole, r = (w && w.rack && byId(w.rack)) || racks.find(q => same(q.design, x.name)); if (r) return keyOf(r); if (w) return w.id;
  const mine = H().kept(x.name); return (mine && mine.of) || '';
};
const MINE = 'mine:instruments/';
/** the presets of list OF: what came with the app, then your own @param {string} of @returns {{ id: string, name: string, about: string, mine: boolean }[]} */
const list = of => {
  if (!of) return []; const first = racks.find(r => r.id === of), head = first ? first.title + ' ' : '';
  /** @type {{ id: string, name: string, about: string, mine: boolean }[]} */
  const shipped = DM()?.defs[of] ? (L().loadPresets?.('kits') || []).filter(k => k && k.kit && DM().of({ mode: 3, kit: k.kit })?.id === of).map(k => ({ id: 'kit:' + k.name, name: said(k.name), about: '', mine: false }))
    : racks.filter(r => keyOf(r) === of).map(r => ({ id: 'rack:' + r.id, name: head && r.title.startsWith(head) ? r.title.slice(head.length) : r.title, about: r.about || '', mine: false }));
  /** @type {{ of?: string, name: string }[]} */
  const saved = H().saved();
  return shipped.concat(saved.filter(q => q.of === of).map(q => ({ id: MINE + q.name, name: q.name, about: '', mine: true })));
};
const said = (/** @type {string} */ s) => (s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s);
/** what list OF is called: the synth's own name */
const titleOf = (/** @type {string} */ of) => { const r = byId(of), m = DM()?.defs[of]; return r ? r.title : m ? said(m.name) : of.startsWith('studio:') && H().get(of.slice(7)) ? said(H().get(of.slice(7)).title) : ''; };
/** track T's instrument, its list, and which of them it is @param {Song} song @param {number} t */
const of = (song, t) => {
  const x = on(song, t); if (!x) return null; const p = song.tracks[t]?.preset, its = p && p.for === x.name ? p : null, key = ownerOf(song, t, x), all = list(key), only = all.length === 1 ? all[0] : null;
  const r = its && its.id ? all.find(q => q.id === its.id) : all.find(q => q.mine && same(q.name, x.name)) || all.find(q => q.id === 'rack:' + racks.find(s => same(s.design, x.name) && keyOf(s) === key)?.id) || (only && !only.mine ? only : null);
  return { of: key, title: titleOf(key) || said(x.name), id: r ? r.id : '', name: r ? r.name : (its && its.name) || said(x.name), mine: !!r?.mine, changed: !!(its && its.sum && its.sum !== sumOf(song, t)), kind: x.a.kind };
};
/** track T marked as preset ID, as it stands: a value for tracks.T.preset @param {Song} song @param {number} t @param {string} of @param {string} [id] @param {string} [name] */
const mark = (song, t, of, id = '', name = '') => { const x = on(song, t); return x ? { for: x.name, of, id, name, sum: sumOf(song, t) } : null; };
/** Identity of a plain patch or kit without a rack preset list.
 * @param {Track} tr */
const voiceOf = tr => tr.mode === 3 ? 'kit:' + tr.kit?.map(p => p.name).join('/').slice(0, 60)
  : 'patch:' + tr.patch?.name;
/** @param {Song | null} was @param {Song} song @returns {Op[] | null} */
const stamp = (was, song) => {
  if (!song.tracks || (was && was.tracks === song.tracks && was.micro === song.micro)) return null;
  const ops = song.tracks.flatMap((tr, t) => {
    if (was && was.tracks[t] === tr && was.micro === song.micro) return []; const x = on(song, t), p = tr.preset;
    if (!x) return p && p.for !== voiceOf(tr) ? [O().set(['tracks', t, 'preset'], undefined)] : []; if (p ? p.for === x.name : x.machine) return [];
    const w = x.a.kind === 'rack' && W()?.list(song.micro?.[x.a.design]?.graph)[0]?.whole, r = w && w.rack && byId(w.rack);
    return [O().set(['tracks', t, 'preset'], mark(song, t, r ? keyOf(r) : ''))];
  });
  return ops.length ? ops : null;
};
root.S88RackPresets = { ready, of, list, mark, voiceOf, stamp, sumOf, titleOf, keyOf: (/** @type {string} */ id) => { const r = byId(id); return r ? keyOf(r) : ''; }, entry: byId, MINE };
})();
