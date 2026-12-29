// STELLATE 88: the scales a genre may name. They are written on the theory shelf (ui/spl/theory/scale and tuning, a record
// each, with its cents, its sources and where musicians differ), and read here from generators/shelf.js, which
// tools/spl_world.mjs makes. A genre names one by its id, "scale/arab/rast", or by its short name, "rast". The plain
// Western modes (major, dorian, minor and the rest) are codes in stellate.js, and four more are below.
// A genre's record keeps a scale as '=rast' or '=scale/arab/rast', and one written out in half steps as '=0 1.5 3 5 7 8 10'.
//   record(id)   its record, or null       steps(id)    its half steps, or null
//   keys(id)     the keys they are written on, whole half steps: a step of 3.5, a quarter tone under 4, is on 4
//   tuning(id)   a tuning of the twelve keys where a step needs one, or null
//   label(id)    its name, for people      check(v)     what is wrong with a name or a list, or ''
//   on(id)       its id on the shelf, or ''
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @type {S88TheoryShelfApi} */
const Shelf = root.S88TheoryShelf || require('./shelf.js');
/** @type {S88WorldApi} */
const W = root.S88World || require('../os/music/world.js');
/** @type {Record<string, number[]>} */
const WEST = { 'melodic minor': [0, 2, 3, 5, 7, 9, 11], 'whole tone': [0, 2, 4, 6, 8, 10], octatonic: [0, 1, 3, 4, 6, 7, 9, 10], chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
// short names that are not just the record's own name in small letters
/** @type {Record<string, string>} */
const IDS = {
  bhairav: 'scale/north-india/bhairav', slendro: 'tuning/java/slendro', 'pelog seven': 'tuning/java/pelog', 'pelog nem': 'scale/java/pelog-nem', 'pelog barang': 'scale/java/pelog-barang',
  hirajoshi: 'scale/japan/hirajoshi', iwato: 'scale/japan/iwato', ryukyu: 'scale/japan/ryukyu', shang: 'scale/china/shang', jue: 'scale/china/jue', gong: 'scale/china/gong', zhi: 'scale/china/zhi', yu: 'scale/china/yu',
  tizita: 'scale/ethiopia/tizita-major', 'tizita minor': 'scale/ethiopia/tizita-minor', 'seven equal': 'tuning/thailand/seven-equal',
  rast: 'scale/arab/rast', sikah: 'scale/arab/sikah', huzam: 'scale/arab/huzam', hijazkar: 'scale/arab/hijazkar', nikriz: 'scale/arab/nikriz', 'nawa athar': 'scale/arab/nawa-athar',
  todi: 'scale/north-india/todi', purvi: 'scale/north-india/purvi', marwa: 'scale/north-india/marwa', malkauns: 'scale/north-india/malkauns', durga: 'scale/north-india/durga', hamsadhvani: 'scale/south-india/hamsadhwani', ritsu: 'scale/japan/ritsu',
};
// those with no record yet. Each is taken out when the shelf has it: until then this is the one place it is written
/** @type {Record<string, number[]>} */
const WAITING = {
  sikah: [0, 1.5, 3.5, 5.5, 7, 8.5, 10.5], hijazkar: [0, 1, 4, 5, 7, 8, 11], 'nawa athar': [0, 2, 3, 6, 7, 8, 11],
  purvi: [0, 1, 4, 6, 7, 8, 11], ritsu: [0, 2, 5, 7, 9],
};
// a tune walks on four to nine notes to the octave: a tuning of twelve, or of nineteen, is no scale
/** @param {TheoryShelfRecord} x @returns {boolean} */
const walks = x => W.sort(x) !== 'rhythm' && Array.isArray(x.steps) && x.steps.length >= 4 && x.steps.length <= 9 && W.fits(x);
/** @param {string} t @returns {string} */
const plain = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// every scale by its own name too, where only one record has it ("yaman", "bhupali")
/** @type {Map<string, TheoryShelfRecord[]>} */
const count = new Map();
for (const x of Shelf.list) if (walks(x) && !x.name.includes(',')) count.set(plain(x.name), (count.get(plain(x.name)) || []).concat(x));
/** @type {Record<string, number[]>} */
const NAMED = {};
for (const [name, id] of Object.entries(IDS)) {
  const x = Shelf.get(id), wait = WAITING[name];
  if (x?.steps) NAMED[name] = x.steps.map(c => c / 100);
  else if (wait) NAMED[name] = wait;
}
/** @type {Record<string, string>} */
const BY = Object.assign({}, IDS);
for (const [name, l] of count) {
  const only = l[0];
  if (l.length === 1 && only?.steps && !NAMED[name] && !WEST[name]) { NAMED[name] = only.steps.map(c => c / 100); BY[name] = only.id; }
}
for (const name of Object.keys(WEST)) { const w = WEST[name]; if (w) NAMED[name] ||= w; }

/** @param {string | null | undefined} id @returns {id is string} */
const own = id => typeof id === 'string' && id[0] === '=';
/** @param {string} v @returns {boolean} */
const known = v => { const x = Shelf.get(v); return Object.hasOwn(NAMED, v) || !!(x && walks(x)); };
/** the record of a scale, made up where it is written out or waits for one
 * @param {string | null | undefined} id
 * @returns {{ id?: string; name: string; kind: string; steps: number[]; keys?: number[]; period?: number } | null}
 */
const record = id => {
  if (!own(id)) return null;
  const v = id.slice(1), x = Shelf.get(v) || Shelf.get(BY[v]);
  if (x?.steps) return { ...x, steps: x.steps };
  const l = NAMED[v] || v.split(' ').map(Number);
  return l.every(Number.isFinite) ? { name: label(id), kind: 'scale', steps: l.map(s => Math.round(s * 1e5) / 1e3) } : null;
};
/** @param {string | null | undefined} id @returns {string} */
const on = id => own(id) ? (Shelf.get(id.slice(1)) || Shelf.get(BY[id.slice(1)]) || { id: '' }).id : '';
/** @param {string | null | undefined} id @returns {number[] | null} */
const steps = id => { const x = record(id); return x && x.steps.map(c => c / 100); };
/** @param {string | null | undefined} id @returns {number[] | null} */
const keys = id => { const x = record(id); return x && W.keys(x); };
/** @param {string | null | undefined} id @returns {string} */
const label = id => {
  if (!own(id)) return '';
  const hit = on(id);
  if (hit) return Shelf.get(hit)?.name || '';
  const v = id.slice(1);
  return NAMED[v] ? v.replace(/^./, c => c.toUpperCase()) : v;
};
// modes the machine has a name of its own for: their true steps, and the keys those are on, are the shelf's
/** @type {Record<string, string>} */
const TRUE = { SHUR: 'scale/iran/shur', HOMAYUN: 'scale/iran/homayun', CHAHARGAH: 'scale/iran/chahargah' };
/** @param {string | null | undefined} id @returns {TheoryShelfRecord | null} */
const trueOne = id => Shelf.get(typeof id === 'string' && Object.hasOwn(TRUE, id) ? TRUE[id] : '');
/** @param {string | null | undefined} id @returns {unknown} */
const tuning = id => { const x = trueOne(id) || record(id); return x && W.tuning(x); };
/** @param {unknown} v @returns {string} */
const check = v => {
  if (typeof v === 'string') return known(v.toLowerCase()) ? '' : 'has no scale called ' + v + '. Use one of ' + Object.keys(NAMED).slice(0, 12).join(', ') + ' and so on, an id of the theory shelf such as scale/arab/rast, or a list of half steps';
  if (!Array.isArray(v)) return 'needs a name or a list';
  if (v.length < 4 || v.length > 12 || v[0] !== 0 || !v.every((x, i) => typeof x === 'number' && Number.isFinite(x) && x < 12 && (!i || x > Number(v[i - 1])))) return 'needs four to twelve half steps going up from 0, such as [0, 1.5, 3, 5, 7, 8, 10]';
  const last = Number(v[v.length - 1]);
  return new Set(v.map(x => Math.round(Number(x)))).size === v.length && Math.round(last) < 12 ? '' : 'has two steps on one key. Keep them more than a half step apart';
};
/** @param {string | number[]} v @returns {string} */
const idOf = v => '=' + (Array.isArray(v) ? v.join(' ') : v.toLowerCase());
/** @param {string | null | undefined} id @returns {string | number[] | null | undefined} */
const wordOf = id => !own(id) ? undefined : known(id.slice(1)) ? id.slice(1) : steps(id);
/** the steps as they sound, of a scale by its id or by the machine's own name for it
 * @param {string | null | undefined} id
 * @returns {number[] | null}
 */
const exact = id => { const x = trueOne(id); return x?.steps ? x.steps.map(c => c / 100) : steps(id); };
const API = { exact, NAMED, IDS, WAITING, record, on, steps, keys, tuning, label, check, idOf, wordOf };
root.S88Scales = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
