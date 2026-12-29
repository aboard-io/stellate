// SILVERFISH's panel (ui/kit/classic-panel.js): a small silver box, seven silver knobs, and its steps in a dark window.
// Studied from the bass machine of 1981 (docs/CLASSICS.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const SILVER = '#c3c7cc', DARK = '#24272c', KNOB = '#d4d7da';
/** @param {string} k @param {number} x @param {string} label @param {Record<string, unknown>} [more] */
const big = (k, x, label, more) => ({ k, x, y: 74, r: 23, model: 'knurl', cap: KNOB, label, w: 88, ...more });
root.S88Classics.define('silverfish', { face: 'din',
  w: 900, h: 432, ink: 'rgba(24, 26, 31, 0.9)',
  body: P => P.plate(0, 0, 900, 432, SILVER, 'brushed', 3, 'cl-body') + P.plate(690, 28, 184, 92, '#a9adb3', 'brushed', 9, 'cl-inset') + P.plate(16, 136, 868, 280, DARK, 'satin', 5, 'cl-inset'),
  print: P => P.word('SILVERFISH', 26, 25, { size: 11, track: 0.3, anchor: 'start', wide: 1.05, face: 'square', slant: 0.24, pen: 1.6 }) + P.path('M152,20H672') + P.word('INSIDE', 782, 24, { size: 4.6 }),
  controls: [
    { k: 'tune', x: 48, y: 74, r: 14, model: 'knurl', cap: KNOB, label: 'TUNING', def: 0, w: 56 },
    { k: 'wave', x: 108, y: 74, r: 14, model: 'knurl', cap: KNOB, label: 'WAVE', def: 0, w: 60, nums: [[0, 'SAW'], [1, 'SQR']] },
    big('cutoff', 180, 'CUT OFF'), big('resonance', 262, 'RESONANCE'), big('env', 344, 'ENV MOD'), big('decay', 426, 'DECAY'), big('accent', 508, 'ACCENT'), big('volume', 624, 'VOLUME'),
    { k: 'drive', x: 724, y: 74, r: 14, model: 'knurl', cap: DARK, label: 'DRIVE', def: 0, w: 58 }, { k: 'wild', x: 782, y: 74, r: 14, model: 'knurl', cap: DARK, label: 'WILD', def: 0, w: 58 }, { k: 'sweep', x: 840, y: 74, r: 14, model: 'knurl', cap: DARK, label: 'SWEEP', def: 1, w: 58 },
  ],
  line: { x: 82, y: 150, low: 24, octaves: 4, col: 48, h: 126, caps: { note: '#d4d7da', accent: '#e0402c', on: '#f0b429', off: '#4a4e55', rest: '#5a5f67' } },
});
})(typeof window !== 'undefined' ? window : globalThis);
