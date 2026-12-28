// STELLATE 88 song kernel: LIMITS (docs/ENGINE-MODERN.md), what a song may use of the engine: song.limits, each a number
// or free (left out). The engine reads the same object (src/stellate88/SongLimits.h, which says what each one does) and
// answers M.call('limits') with what is used of each. Pure: ops for the caller to dispatch (the
// commands: os/app/limits.js). Defines window.S88Limits.
(function () {
'use strict';
const M = window.S88, O = window.S88Ops;
const L = window.S88Limits = /** @type {S88LimitsApi} */ ({});
/** each limit: its key, name, range, unit and what it does (the ranges: SongLimits.cpp LIMIT_FIELDS) */
L.FIELDS = [
  { key: 'tracks', name: 'TRACKS', lo: 1, hi: M.MAX_TRACKS, unit: '', tip: S88L10n.t('ui-limits-tracks-past-this-number-are-silent-tip') },
  { key: 'voices', name: 'VOICES', lo: 1, hi: 1024, unit: '', tip: S88L10n.t('ui-limits-notes-sounding-at-once-one-more-tip') },
  { key: 'operators', name: 'OPERATORS', lo: 1, hi: 65535, unit: '', tip: S88L10n.t('ui-limits-operators-sounding-at-once-over-every-tip') },
  { key: 'slots', name: 'SLOTS', lo: 1, hi: 4, unit: '', tip: S88L10n.t('ui-limits-operators-in-each-patch-those-past-tip') },
  { key: 'effects', name: 'EFFECTS', lo: 1, hi: 65535, unit: 'CYCLES', tip: S88L10n.t('ui-limits-work-for-the-sends-and-inserts-tip') },
  { key: 'rate', name: 'SAMPLE RATE', lo: 1000, hi: 192000, unit: 'HZ', tip: S88L10n.t('ui-limits-the-mix-at-this-sample-rate-tip') },
  { key: 'bits', name: 'BITS', lo: 1, hi: 24, unit: '', tip: S88L10n.t('ui-limits-the-mix-in-words-this-long-tip') },
  { key: 'memory', name: 'MEMORY', lo: 64, hi: 1048576, unit: 'KB', tip: S88L10n.t('ui-limits-samples-drawn-tables-and-cubes-together-tip') },
];
/** the starting points, by what they do (SongLimits.cpp LIMIT_PRESETS: tests/ui/limits.js holds the two equal) @type {LimitPreset[]} */
L.PRESETS = [
  { name: 'FREE', about: S88L10n.t('ui-limits-no-limits-about'), limits: {} },
  { name: '16 BIT 44 KHZ', about: S88L10n.t('ui-limits-the-mix-at-44-1-k-about'), limits: { rate: 44100, bits: 16 } },
  { name: '256 OPERATORS', about: S88L10n.t('ui-limits-256-operators-1536-cycles-of-effects-about'), limits: { operators: 256, effects: 1536, memory: 2048 } },
  { name: '32 OPERATORS', about: S88L10n.t('ui-limits-32-operators-to-share-16-notes-about'), limits: { voices: 16, operators: 32 } },
  { name: '12 BIT 26 KHZ', about: S88L10n.t('ui-limits-eight-tracks-eight-notes-768-kb-about'), limits: { tracks: 8, voices: 8, rate: 26040, bits: 12, memory: 768, converter: 'LADDER' } },
  { name: '8 BIT 22 KHZ', about: S88L10n.t('ui-limits-four-tracks-four-notes-512-kb-about'), limits: { tracks: 4, voices: 4, rate: 22050, bits: 8, memory: 512, converter: '8-BIT' } },
  { name: '3 VOICES', about: S88L10n.t('ui-limits-three-tracks-three-notes-at-once-about'), limits: { tracks: 3, voices: 3 } },
];
L.CONVERTERS = ['SONG', 'CLEAN', 'LADDER', '8-BIT'];
const own = (/** @type {any} */ s) => !!(s && s.limits && typeof s.limits === 'object' && !Array.isArray(s.limits));
/** a song's limits (none: everything free) @param {any} [s] @returns {SongLimits} */
L.of = s => { s = s || M.song; return own(s) ? s.limits : {}; };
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
