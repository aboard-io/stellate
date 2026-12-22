// STELLATE 88 song kernel: LIMITS (docs/ENGINE-MODERN.md), what a song may use of the engine: song.limits, each a number
// or free (left out). The engine reads the same object (src/stellate88/SongLimits.h, which says what each one does) and
// answers M.call('limits') with what is used of each. A song without limits keeps the rules it was made under; the first
// limit set on it starts from those, so nothing else about it changes. Pure: ops for the caller to dispatch (the
// commands: os/app/limits.js). Defines window.S88Limits.
(function () {
'use strict';
const M = window.S88, O = window.S88Ops;
const L = window.S88Limits = /** @type {S88LimitsApi} */ ({});
/** each limit: its key, name, range, unit and what it does (the ranges: SongLimits.cpp LIMIT_FIELDS) */
L.FIELDS = [
  { key: 'tracks', name: 'TRACKS', lo: 1, hi: M.MAX_TRACKS, unit: '', tip: 'Tracks past this number are silent. They stay in the song' },
  { key: 'voices', name: 'VOICES', lo: 1, hi: 1024, unit: '', tip: 'Notes sounding at once. One more takes the quietest' },
  { key: 'operators', name: 'OPERATORS', lo: 1, hi: 65535, unit: '', tip: 'Operators sounding at once, over every track' },
  { key: 'slots', name: 'SLOTS', lo: 1, hi: 4, unit: '', tip: 'Operators in each patch. Those past this number are silent. They stay in the song' },
  { key: 'effects', name: 'EFFECTS', lo: 1, hi: 65535, unit: 'CYCLES', tip: 'Work for the sends and inserts together. An insert that does not fit is passed over' },
  { key: 'rate', name: 'SAMPLE RATE', lo: 1000, hi: 192000, unit: 'HZ', tip: 'The mix at this sample rate' },
  { key: 'bits', name: 'BITS', lo: 1, hi: 24, unit: '', tip: 'The mix in words this long' },
  { key: 'memory', name: 'MEMORY', lo: 64, hi: 1048576, unit: 'KB', tip: 'Samples, drawn tables, takes and cubes together' },
];
/** the starting points, by what they do (SongLimits.cpp LIMIT_PRESETS: tests/ui/limits.js holds the two equal) @type {LimitPreset[]} */
L.PRESETS = [
  { name: 'FREE', about: 'No limits', limits: {} },
  { name: '16 BIT 44 KHZ', about: 'The mix at 44.1 kHz in 16 bits. Nothing else is limited', limits: { rate: 44100, bits: 16 } },
  { name: '256 OPERATORS', about: '256 operators, 1536 cycles of effects, 2 MB: the rules a song had before limits', limits: { operators: 256, effects: 1536, memory: 2048 } },
  { name: '32 OPERATORS', about: '32 operators to share, 16 notes at most', limits: { voices: 16, operators: 32 } },
  { name: '12 BIT 26 KHZ', about: 'Eight tracks, eight notes, 768 KB, 12 bits held at 26 kHz', limits: { tracks: 8, voices: 8, rate: 26040, bits: 12, memory: 768, converter: 'LADDER' } },
  { name: '8 BIT 22 KHZ', about: 'Four tracks, four notes, 512 KB, 8 bits held at 22 kHz', limits: { tracks: 4, voices: 4, rate: 22050, bits: 8, memory: 512, converter: '8-BIT' } },
  { name: '3 VOICES', about: 'Three tracks, three notes at once, no room for more', limits: { tracks: 3, voices: 3 } },
];
L.CONVERTERS = ['SONG', 'CLEAN', 'LADDER', '8-BIT'];
const own = (/** @type {any} */ s) => !!(s && s.limits && typeof s.limits === 'object' && !Array.isArray(s.limits));
/** the limits a song plays under: its own, or the rules before them (SongLimits.cpp limitsBefore) @param {any} [s] @returns {SongLimits} */
L.of = s => {
  s = s || M.song;
  if (own(s)) return s.limits;
  const ex = Math.max(0, Math.min(2, ((s && s.machine) || {}).expanded | 0));
  return { operators: [256, 512, 2048][ex], effects: 1536 * (1 + Math.min(M.MAX_GROUPS, ((s && s.groups) || []).length)), memory: ex ? 49152 : 2048 };
};
/** the preset a song's limits are, or '' @param {any} [s] */
L.presetOf = s => { const l = JSON.stringify(sorted(L.of(s))), p = L.PRESETS.find(q => JSON.stringify(sorted(q.limits)) === l); return p ? p.name : ''; };
const sorted = (/** @type {any} */ o) => Object.keys(o).filter(k => o[k]).sort().map(k => [k, o[k]]);
/** a limit's value said: "8", "FREE", "26040 HZ" @param {string} key @param {any} [s] */
L.text = (key, s) => { const f = L.FIELDS.find(q => q.key === key), v = /** @type {any} */ (L.of(s))[key]; return v ? v + (f && f.unit ? ' ' + f.unit : '') : key === 'converter' ? 'SONG' : 'FREE'; };
/** the ops that set one limit (a number, or converter's name; 0 or '' frees it): none if it is so already @param {any} s @param {string} key @param {any} v */
L.set = (s, key, v) => {
  const f = L.FIELDS.find(q => q.key === key), to = /** @type {any} */ (Object.assign({}, L.of(s)));
  if (!f && key !== 'converter') return [];
  if (f) v = v > 0 ? Math.max(f.lo, Math.min(f.hi, Math.round(v))) : 0;
  if (v) to[key] = v; else delete to[key];
  return own(s) && O.equal(to, s.limits) ? [] : [O.set(['limits'], to)];
};
/** the ops that make a preset the whole of a song's limits @param {any} s @param {string} name */
L.preset = (s, name) => { const p = L.PRESETS.find(q => q.name === name); return !p || (own(s) && O.equal(s.limits, p.limits)) ? [] : [O.set(['limits'], Object.assign({}, p.limits))]; };
})();
