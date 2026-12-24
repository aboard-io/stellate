// The Synthbook, as the labs' store has it (lab-store.js): the page it is open at, and the controls of each page by the names its
// drawing gives them (ui/synthbook-pages.js): cutoff (0 to 1), a switch (0 or 1), field.x and field.y a pad's place, pins.3.4 the pin
// in row 3, column 4, harm.5 the fifth bar, bd.1 the first step of a row. riff: the page plays its own tune while it is on.
// Each page's sound is a rack (rack().path), which goes on a track as it was written: the controls belong to the drawing, all but the
// steps of a drum page, whose first row the page plays. The Model D and the West Distributor are pages with labs of their own.
// The player is rack-player.js, the commands ui/os/app/lab-synthbook.js, the page ui/synthbook.js.
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore, Pages = root.S88SynthbookPages; if (!Store || !Pages) return;
/** @type {any[]} */ const PAGES = Pages.PAGES; const num = (/** @type {any} */ v, /** @type {number} */ d) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : typeof v === 'boolean' ? +v : d);
const pageOf = (/** @type {any} */ id) => PAGES.find(p => p.id === id), list = (/** @type {any} */ x) => x || [];
/** a page's controls: name -> { name for the eye, def, flag } (kept: the drawings do not change) @type {Map<string, Map<string, any>>} */
const seen = new Map();
const controls = (/** @type {string} */ id) => {
  const have = seen.get(id); if (have) return have; const out = new Map(), s = (pageOf(id) || {}).spec || {}, put = (/** @type {string} */ k, /** @type {string} */ name, /** @type {any} */ def, flag = false) => out.set(k, { name: String(name || k).toUpperCase(), def: num(def, 0.5), flag });
  for (const k of [...list(s.knobs), ...list(s.sliders)]) put(k.id, k.label, k.val);
  for (const k of list(s.rockers)) put(k.id, k.label, !!k.on, true);
  for (const k of list(s.xys)) { put(k.id + '.x', k.id + ' ACROSS', k.x0); put(k.id + '.y', k.id + ' UP', k.y0); }
  for (const k of list(s.matrices)) for (let r = 0; r < k.rows; ++r) for (let c = 0; c < k.cols; ++c) put([k.id, r + 1, c + 1].join('.'), k.id + ' ' + (r + 1) + ' TO ' + (c + 1), r < 3 && c === r * 2, true); // (the drawing begins with three pins in)
  for (const k of list(s.bars)) for (let i = 0; i < (k.count || 16); ++i) put(k.id + '.' + (i + 1), (k.label || k.id) + ' ' + (i + 1), Math.max(0.08, Math.pow(0.84, i) * 0.92));
  for (const k of list(s.steps)) for (let i = 0; i < (k.count || 16); ++i) put(k.id + '.' + (i + 1), (k.label || k.id) + ' ' + (i + 1), !!list(k.def)[i], true);
  seen.set(id, out); return out;
};
const pct = (/** @type {number} */ v) => Math.round(v * 100) + '%', readPct = (/** @type {string} */ t) => { const n = parseFloat(t); return isNaN(n) ? null : /%/.test(t) || n > 1 ? n / 100 : n; };
const setting = (/** @type {any} */ s, /** @type {string} */ k) => {
  if (k === 'riff') return { path: ['riff'], name: 'RIFF', lo: 0, hi: 1, step: 1, int: true, def: 1, show: (/** @type {number} */ v) => (v ? 'ON' : 'OFF') };
  const c = controls(s.page).get(k), path = ['sheets', s.page, k]; return !c ? null : c.flag ? { path, name: c.name, lo: 0, hi: 1, step: 1, int: true, def: c.def, show: (/** @type {number} */ v) => (v ? 'ON' : 'OFF') } : { path, name: c.name, lo: 0, hi: 1, step: 0.01, def: c.def, show: pct, read: readPct };
};
/** a state whole: the open page's controls all there, another page's when it has been touched */
const read = (/** @type {any} */ o) => {
  o = o || {}; const page = pageOf(o.page) ? o.page : PAGES[0].id, was = o.sheets && typeof o.sheets === 'object' ? o.sheets : {}; /** @type {any} */ const sheets = {};
  for (const p of PAGES) { if (p.id !== page && !was[p.id]) continue; const q = was[p.id] || {}; sheets[p.id] = {}; for (const [k, c] of controls(p.id)) { const v = num(q[k], c.def); sheets[p.id][k] = c.flag ? Math.round(v) : v; } }
  return { page, riff: o.riff === undefined ? 1 : o.riff ? 1 : 0, sheets };
};
const find = (/** @type {any} */ v) => PAGES.find(p => p.id === v || p.title === String(v).toUpperCase() || String(p.num) === String(v));
/** @type {Record<string, (s: any, a: any) => any>} */
const acts = {
  open: (s, a) => { const p = find(a.value); if (!p) return 'The Synthbook has no page ' + a.value; s.page = p.id; Object.assign(s, read(s)); },
  /** the open page as it was drawn */
  reset: s => { delete s.sheets[s.page]; Object.assign(s, read(s)); },
};
Store.define({ id: 'synthbook', title: 'SYNTHBOOK', fresh: () => read(null), read, setting, keys: (/** @type {any} */ s) => ['riff', ...controls(s.page).keys()], acts, rest: (/** @type {any} */ was, /** @type {any} */ is) => (was.page === is.page ? [] : [['open', { value: is.page }]]) });
// ---------------------------------------------------------------- its sound
const st = () => Store.state('synthbook'), page = () => pageOf(st().page), nameOf = (/** @type {any} */ p) => p.title.slice(0, 24);
const rack = () => { const p = page(); return { path: p.rackPath, name: nameOf(p) }; };
/** the track a page's rack is on: the open page's (any: whichever page's), or -1 */
const track = (any = false, song = root.S88 && root.S88.song) => { const R = root.S88Racks, names = any ? PAGES.map(nameOf) : [nameOf(page())]; return song && R ? song.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ t) => { const at = R.rackAt(song, t); return !!at && names.some(n => song.micro[at.design].name === n || new RegExp('^' + n.replace(/[^\w ]/g, '.') + ' \\d+$').test(song.micro[at.design].name)); }) : -1; };
/** the key a drum page strikes at step k: the 303 goes over its own notes */
const drum = (/** @type {any} */ p, /** @type {number} */ k) => { const row = list(p.spec.steps)[0]; return row && st().sheets[p.id][row.id + '.' + (k % 16 + 1)] ? (p.id === 'tb303' ? 36 + [0, 0, 12, 3, 0, 7, 10, 0][k % 8] : 48) : null; };
const round = () => { const p = page(); return !st().riff ? null : p.isDrum ? { ms: 135, note: (/** @type {number} */ k) => drum(p, k) } : list(p.riff).length ? { ms: 420, note: (/** @type {number} */ k) => p.riff[k % p.riff.length] } : null; };
/** the open page's tune as notes: { notes, len }, a note to a beat, or a drum page's steps */
const tune = () => { const p = page(), notes = /** @type {any[]} */ ([]); if (p.isDrum) { for (let k = 0; k < 16; ++k) { const n = drum(p, k); if (n != null) notes.push({ s: k, n, l: 1, v: 104 }); } return { notes, len: 16 }; } list(p.riff).forEach((/** @type {number} */ n, /** @type {number} */ i) => notes.push({ s: i * 4, n, l: 4, v: 104 })); return { notes, len: Math.max(16, notes.length * 4) }; };
root.S88SynthbookLab = { PAGES, rack, track, round, tune, controls };
})(typeof window !== 'undefined' ? window : globalThis);
