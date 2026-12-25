// @ts-nocheck
// STELLATE 88: scales by the names their players use, in half steps above the home note. A step of 3.5 is a quarter tone
// under 4: it is written on the key nearest above it, and the song's tuning sets that key where it belongs.
// A genre's record keeps a scale of this table as '=rast', and one written out as '=0 1.5 3 5 7 8 10'. The older codes
// (ION, DOR and the rest) stay as they are in stellate.js.
//   steps(id)    its steps, or null        keys(id)     the keys they are written on, whole half steps
//   tuning(id)   a tuning of the twelve keys where a step needs one, or null
//   label(id)    its name, for people      check(v)     what is wrong with a name or a list, or ''
// Every tuning is a convention: a maqam's quarter tones move with the player and the city, and no two gamelans are
// tuned alike. Pelog's and slendro's cents are those of ui/os/core/defs.js.
(function (root) {
'use strict';
const NAMED = {
  // the Arab maqamat, in quarter tones
  rast: [0, 2, 3.5, 5, 7, 9, 10.5], bayati: [0, 1.5, 3, 5, 7, 8, 10], saba: [0, 1.5, 3, 4, 7, 8, 10], sikah: [0, 1.5, 3.5, 5.5, 7, 8.5, 10.5],
  huzam: [0, 1.5, 3.5, 4.5, 7.5, 8.5, 10.5], hijazkar: [0, 1, 4, 5, 7, 8, 11], nikriz: [0, 2, 3, 6, 7, 9, 10], 'nawa athar': [0, 2, 3, 6, 7, 8, 11],
  // the thaats and ragas of Hindustani music that no church mode is
  bhairav: [0, 1, 4, 5, 7, 8, 11], todi: [0, 1, 3, 6, 7, 8, 11], purvi: [0, 1, 4, 6, 7, 8, 11], marwa: [0, 1, 4, 6, 7, 9, 11],
  malkauns: [0, 3, 5, 8, 10], durga: [0, 2, 5, 7, 9], hamsadhvani: [0, 2, 4, 7, 11],
  // Java and Bali
  slendro: [0, 2.4, 4.8, 7.2, 9.6], 'pelog seven': [0, 1.2, 2.7, 5.4, 6.7, 7.85, 9.5], 'pelog nem': [0, 1.2, 2.7, 6.7, 7.85], 'pelog barang': [0, 1.5, 5.5, 6.65, 8.3],
  // Japan, and the Ryukyus
  ritsu: [0, 2, 5, 7, 9], 'in': [0, 1, 5, 7, 8], hirajoshi: [0, 2, 3, 7, 8], iwato: [0, 1, 5, 6, 10], ryukyu: [0, 4, 5, 7, 11],
  // China's five modes, where the other two are the major and minor pentatonics
  shang: [0, 2, 5, 7, 10], jue: [0, 3, 5, 8, 10],
  // the Ethiopian qenet
  tizita: [0, 2, 4, 7, 9], 'tizita minor': [0, 2, 3, 7, 8], bati: [0, 4, 5, 7, 11], ambassel: [0, 1, 5, 7, 8], anchihoye: [0, 1, 5, 6, 9],
  // seven steps alike, as on a Thai ranat and near it on many a balafon
  'seven equal': [0, 1.714, 3.429, 5.143, 6.857, 8.571, 10.286],
  'melodic minor': [0, 2, 3, 5, 7, 9, 11], 'whole tone': [0, 2, 4, 6, 8, 10], octatonic: [0, 1, 3, 4, 6, 7, 9, 10],
};
const own = id => typeof id === 'string' && id[0] === '=';
const steps = id => !own(id) ? null : NAMED[id.slice(1)] || (l => l.every(Number.isFinite) ? l : null)(id.slice(1).split(' ').map(Number));
const keys = id => { const l = steps(id); return l && l.map(Math.round); };
const label = id => own(id) ? NAMED[id.slice(1)] ? id.slice(1).replace(/^./, c => c.toUpperCase()) : id.slice(1) : '';
function tuning(id) {
  const l = steps(id); if (!l || l.every(Number.isInteger)) return null;
  const t = Array.from({ length: 12 }, (_, k) => 100 * k); for (const x of l) t[Math.round(x)] = Math.round(x * 1e5) / 1e3;
  // (a key between two of them that is no part of the scale stays between them)
  for (let k = 1; k < 12; ++k) if (!l.some(x => Math.round(x) === k)) t[k] = Math.max(t[k - 1], Math.min(t[k], ...l.filter(x => Math.round(x) > k).map(x => x * 100)));
  return { name: label(id).toUpperCase().slice(0, 24), scale: t.slice(1).concat(1200), keyed: 1 };
}
const check = v => { if (typeof v === 'string') return Object.hasOwn(NAMED, v.toLowerCase()) ? '' : 'no';
  if (!Array.isArray(v)) return 'no'; if (v.length < 4 || v.length > 9 || v[0] !== 0 || !v.every((x, i) => Number.isFinite(x) && x < 12 && (!i || x > v[i - 1]))) return 'needs four to nine half steps going up from 0, such as [0, 1.5, 3, 5, 7, 8, 10]';
  return new Set(v.map(Math.round)).size === v.length && Math.round(v[v.length - 1]) < 12 ? '' : 'has two steps on one key. Keep them more than a half step apart'; };
const idOf = v => '=' + (Array.isArray(v) ? v.join(' ') : v.toLowerCase());
const wordOf = id => !own(id) ? undefined : NAMED[id.slice(1)] ? id.slice(1) : steps(id);
const API = { NAMED, steps, keys, tuning, label, check, idOf, wordOf };
root.S88Scales = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
