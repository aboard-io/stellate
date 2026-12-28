// SOUNDS LIKE THIS ONE: the fingerprints of the library, and what is near what. A fingerprint is the numbers of
// ui/alike-ear.js; ui/presets/alike.json has one for every sound of the library, made ahead by node tools/make_alike.mjs.
// Nothing here draws, plays or measures (ui/alike-page.js does). Defines S88Alike:
//   await ready()                 the library's fingerprints, loaded once
//   of(id), ids()                 a sound of the library, as { id, sort, key, at, loud }, and all of them. A drum of a kit
//                                 has the id pad:KIT/NUMBER. key: the one it was played at; loud: in decibels, as it is
//   point(print, sort, key)       what was just measured, on the same scale
//   kitOf(pads)                   a kit, of { K, S, H, O }: its kick, its snare, its closed and its open hat, as points
//   between(a, b)                 how far apart two are: 0 is the same, 1 about where a sound's tenth neighbour is
//   nearest(point, how)           [{ id, far, words }], nearest first. how: { kind, toward, most, not, only }
//   words(from, to)               how TO differs from FROM: [[word, how much]], the plainest first. 1 is clearly heard
//   KINDS, WAYS                   what can be asked for: a kind of sound, and a way to go from it
// A sort says how a sound is played: note (a key), hit (a drum or a noise, as it is) or kit. What is not of the library
// may be any: a recording is compared with either as that one is.
(function (root) {
'use strict';

// ---- what each number counts for, for a note and for a hit. For a note it goes by a measurement: 262 sounds played three
// and a half keys lower and higher, and softly. A number that is steady for one sound and not for all of them says most, and
// where several say nearly the same (how bright it is), each counts for less.
const WORTH = {
  attack: [0.95, 0.6], hold: [1.05, 0.4], length: [0.6, 1], ring: [0.75, 0.5], middle: [0.5, 0.8],
  bright0: [0.5, 0.6], bright1: [0.8, 0.9], bright2: [0.8, 0.7], bright3: [0.45, 0.3],
  spread: [0.75, 0.6], top: [0.65, 0.7], foot: [0.35, 0.5],
  shape1: [0.7, 0.7], shape2: [0.7, 0.6], shape3: [0.6, 0.6], shape4: [0.45, 0.4], shape5: [0.35, 0.3], shape6: [0.3, 0.2],
  shape7: [0.25, 0.1], shape8: [0.25, 0.1],
  noise: [0.75, 0.8], harmonic: [0.85, 0.8], rough: [0.7, 0.5], flutter: [0.65, 0.3], thick: [0.65, 0.5], ground: [0.65, 0.1],
  odd: [0.5, 0], pulse: [0.5, 0.3], drift: [0.4, 0.3], change: [0.45, 0.3], width: [0.35, 0.1], register: [0.4, 0.4], busy: [0.6, 0.8]
};
// A sound is brighter when it is played higher. What each number gains by an octave, measured on the same sounds, is taken
// off again, so that a flute at its own key and a flute at another are one flute.
const LEAN = { attack: -0.033, bright0: 0.072, bright1: 0.07, bright2: 0.075, bright3: 0.081, spread: -0.021, top: 0.062, foot: 0.09,
  shape1: -0.146, shape2: -0.08, shape3: 0.049, shape4: 0.079, shape5: 0.18, shape6: 0.063, shape8: 0.109, noise: -0.115,
  rough: -0.043, flutter: -0.049, thick: -0.047, ground: 0.032, drift: -0.022 };
const NAMES = Object.keys(WORTH).concat(['low', 'mid', 'high', 'air'].flatMap(b => [0, 1, 2, 3, 4].map(k => b + k)));
const worth = sort => NAMES.map(n => (WORTH[n] || [0.05, 0.35])[sort === 'note' ? 0 : 1]);
const lean = NAMES.map(n => LEAN[n] || 0);
const BY = { note: worth('note'), hit: worth('hit') };
/** its numbers as if it had been played at the C in the middle */
const level = x => { if (x.sort === 'note' && x.key) x.at = x.at.map((v, i) => v - lean[i] * (x.key - 60) / 12); return x; };
const ALIEN = 1; // (a note against a hit: this much further than their numbers say)
const EVEN = 2.6; // (what makes 1 of the distance from a sound to its tenth neighbour, on the whole)

function apart(a, b, by) {
  let sum = 0;
  for (let i = 0; i < by.length; ++i) sum += (by[i] * (a[i] - b[i])) ** 2;
  return Math.sqrt(sum) * EVEN;
}
const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const both = (a, b) => ROLES.filter(r => a.pads[r] && b.pads[r]);
function between(a, b) {
  if (a.pads && b.pads) return mean(both(a, b).map(r => between(a.pads[r], b.pads[r])));
  if (a.pads || b.pads) return Infinity;
  const any = a.sort === 'any' ? b.sort : b.sort === 'any' ? a.sort : '';
  if (any && any !== 'any') return apart(a.at, b.at, BY[any]);
  if (a.sort === b.sort) return apart(a.at, b.at, BY[a.sort]);
  return (apart(a.at, b.at, BY.note) + apart(a.at, b.at, BY.hit)) / 2 + ALIEN;
}

// ---- the ways one sound differs from another, in words: of which numbers each is made, and what more and less of it is called
const SAYS = {
  bright: [{ bright0: 0.2, bright1: 0.4, bright2: 0.4 }, 'brighter', 'darker'],
  long: [{ hold: 0.3, ring: 0.3, length: 0.6, middle: 0.4 }, 'longer', 'shorter'],
  rough: [{ rough: 0.4, noise: 0.3, flutter: 0.2, harmonic: -0.2 }, 'rougher', 'smoother'],
  high: [{ register: 1 }, 'higher', 'lower'],
  slow: [{ attack: 1 }, 'slower to start', 'quicker to start'],
  full: [{ thick: 0.6, spread: 0.4 }, 'fuller', 'thinner'],
  moving: [{ pulse: 0.3, drift: 0.3, change: 0.4 }, 'more movement', 'steadier'],
  wide: [{ width: 1 }, 'wider', 'narrower']
};
const AXES = Object.fromEntries(Object.entries(SAYS).map(([k, [of]]) => [k, NAMES.map(n => of[n] || 0)]));
/** how it can be steered: the word is what is asked for */
const WAYS = { brighter: ['bright', 1], darker: ['bright', -1], shorter: ['long', -1], longer: ['long', 1],
  rougher: ['rough', 1], smoother: ['rough', -1], lower: ['high', -1], higher: ['high', 1] };
const HEARD = 0.4; // (of what sounds of a sort differ by: less than that is not said)
let usual = null; // (what they differ by, on each axis)
const along = (at, axis) => axis.reduce((sum, w, i) => sum + w * at[i], 0);
/** by how much TO has more of it than FROM */
function more(from, to, axis) {
  if (from.pads) return to.pads ? mean(both(from, to).map(r => more(from.pads[r], to.pads[r], axis))) : 0;
  return (along(to.at, AXES[axis]) - along(from.at, AXES[axis])) / usual[to.sort === from.sort && usual[to.sort] ? to.sort : 'hit'][axis];
}
const words = (from, to) => Object.keys(SAYS).map(axis => [more(from, to, axis), axis])
  .filter(([v]) => Math.abs(v) >= HEARD).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))
  .map(([v, axis]) => [SAYS[axis][v > 0 ? 1 : 2], Math.round(Math.abs(v) * 100) / 100]);

// ---- the library's
const KINDS = ['instruments', 'drums', 'kits', 'recordings', 'racks'];
const KIND = { pad: 'drums', kits: 'kits', recordings: 'recordings', racks: 'racks', drones: 'racks' };
const kindOf = id => KIND[id.slice(0, id.indexOf(':'))] || 'instruments';
const ROLES = ['K', 'S', 'H', 'O'];
let made = null, coming = null, scale = [];
/** the numbers as places on their scales, 0 to 1 */
const places = print => print.map((v, i) => Math.max(-0.1, Math.min(1.1, (v - scale[i][0]) / (scale[i][1] - scale[i][0]))));
const point = (print, sort = 'hit', key = 0) => level({ sort, key, at: places(print) });
const kitOf = pads => ({ sort: 'kit', pads });
const STEPS = 212; // (a byte: -0.1 is 0 and 1.1 is 255)
const packed = print => places(print).map(v => Math.round((v + 0.1) * STEPS));
/** the file -> the sounds */
function use(file) {
  scale = file.scale;
  made = new Map();
  const wide = NAMES.length, [prints, keys, louds] = [file.prints, file.keys, file.louds].map(t => root.atob(t));
  let k = 0;
  for (const [sort, start, names] of file.sounds) for (const name of names.split(' ')) {
    const at = Array.from({ length: wide }, (_, i) => prints.charCodeAt(k * wide + i) / STEPS - 0.1);
    made.set(start + name, level({ id: start + name, sort, key: keys.charCodeAt(k), loud: louds.charCodeAt(k) / 2 - 100, at }));
    ++k;
  }
  for (const [name, ...pads] of file.kits) {
    const of = pads.map(n => made.get('pad:' + name + '/' + n));
    if (of.every(Boolean)) made.set('kits:' + name, { ...kitOf(Object.fromEntries(ROLES.map((r, i) => [r, of[i]]))), id: 'kits:' + name, key: 0, loud: Math.max(...of.map(p => p.loud)) });
  }
  usual = Object.fromEntries(['note', 'hit'].map(sort => {
    const all = [...made.values()].filter(x => x.sort === sort);
    return [sort, Object.fromEntries(Object.entries(AXES).map(([axis, by]) => {
      const l = all.map(x => along(x.at, by)), middle = mean(l);
      return [axis, Math.sqrt(mean(l.map(v => (v - middle) ** 2)))];
    }))];
  }));
  return made;
}
function ready() {
  coming ??= root.fetch('presets/alike.json').then(r => {
    if (!r.ok) throw new Error(S88L10n.t('ui-alike-presets-alike-json-status-error', { status: String(r.status) }));
    return r.json();
  }).then(use).catch(e => { coming = null; throw e; });
  return coming;
}

// ---- finding
/** a place a step further along each of the ways asked for: what is near it is like the sound, but for that */
function moved(from, ways) {
  if (from.pads) return kitOf(Object.fromEntries(ROLES.filter(r => from.pads[r]).map(r => [r, moved(from.pads[r], ways)])));
  const at = from.at.slice(), sort = usual[from.sort] ? from.sort : 'hit';
  for (const [axis, sign] of ways) {
    const by = AXES[axis], step = sign * 0.8 * usual[sort][axis] / by.reduce((sum, w) => sum + w * w, 0);
    by.forEach((w, i) => { at[i] += w * step; });
  }
  return { ...from, at };
}
/** toward: words of WAYS; not: an id to leave out; only: (id) -> whether it can be used */
function nearest(from, { kind = '', toward = [], most = 40, not = '', only } = {}) {
  const ways = toward.map(w => WAYS[w]).filter(Boolean), to = ways.length ? moved(from, ways) : from, out = [];
  for (const x of made.values()) {
    if (x.id === not || !!x.pads !== !!from.pads || kind && kindOf(x.id) !== kind || only && !only(x.id)) continue;
    if (ways.some(([axis, sign]) => more(from, x, axis) * sign < HEARD)) continue;
    out.push({ id: x.id, far: between(to, x), x });
  }
  out.sort((a, b) => a.far - b.far || (a.id < b.id ? -1 : 1));
  // (kits share their drums, and a drum is a recording too: a sound that is there already is not listed again)
  const list = [];
  for (const o of out) {
    if (list.length >= most) break;
    if (!list.some(l => Math.abs(l.far - o.far) < 0.02 && between(l.x, o.x) < 0.02)) list.push(o);
  }
  // (what was asked for is said first)
  const asked = w => toward.includes(w[0]) ? 0 : 1;
  return list.map(({ id, far, x }) => ({ id, far: Math.round(far * 1000) / 1000, words: words(from, x).sort((a, b) => asked(a) - asked(b)) }));
}

const API = { NAMES, KINDS, WAYS, ROLES, ready, use, point, kitOf, packed, between, words, nearest, kindOf,
  of: id => made?.get(id) || null, ids: () => made ? [...made.keys()] : [] };
root.S88Alike = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
