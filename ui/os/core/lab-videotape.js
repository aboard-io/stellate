// The Videotape Lab, as the labs' store has it (lab-store.js): a scene of the film on the tape of the Tape Table, seen by two of its
// four heads, and the two pictures mixed. What the pictures look like is the tape's: how it plays, where its heads are and what is
// left of it are the Tape Table's own (tapeTable.*). The page and the printing are ui/videotape.js, the commands
// ui/os/app/lab-videotape.js.
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore; if (!Store) return; const whole = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);
/** @type {Record<string, any>} */
const SETTINGS = {
  scene: { path: ['scene'], name: 'SOURCE SCENE', lo: 1, hi: 512, step: 1, int: true, def: 1, show: String },
  a: { path: ['a'], name: 'MONITOR A HEAD', lo: 1, hi: 4, step: 1, int: true, def: 1, show: (/** @type {number} */ v) => 'Head ' + v, read: (/** @type {string} */ t) => parseInt(t.replace(/^\D+/, ''), 10) },
  b: { path: ['b'], name: 'MONITOR B HEAD', lo: 1, hi: 4, step: 1, int: true, def: 2, show: (/** @type {number} */ v) => 'Head ' + v, read: (/** @type {string} */ t) => parseInt(t.replace(/^\D+/, ''), 10) },
  mix: { path: ['mix'], name: 'MIX A TO B', lo: 0, hi: 100, step: 1, int: true, def: 35, show: (/** @type {number} */ v) => v + '%' },
};
const read = (/** @type {any} */ o) => { /** @type {any} */ const s = {}; for (const k in SETTINGS) { const x = SETTINGS[k]; s[k] = whole((o || {})[k], x.lo, x.hi, x.def); } return s; };
Store.define({ id: 'videotape', title: S88L10n.t('ui-lab-videotape-videotape-lab-title'), fresh: () => read(null), read, keys: () => Object.keys(SETTINGS), setting: (/** @type {any} */ _, /** @type {string} */ k) => (Object.prototype.hasOwnProperty.call(SETTINGS, k) ? SETTINGS[k] : null) });
})(typeof window !== 'undefined' ? window : globalThis);
