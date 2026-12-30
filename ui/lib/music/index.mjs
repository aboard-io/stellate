// Stellate 88 — Standalone Music Theory, Counterpoint, Rhythm & Automata Library (MIT)
// Pure JavaScript: zero DOM, zero audio-engine dependency. Works in Node 24 and browsers.
import '../../os/music/theory.js';
import '../../os/music/phrase.js';
import '../../os/music/counterpoint.js';
import '../../os/music/harmony.js';
import '../../os/music/bassline.js';
import '../../os/music/drums.js';
import '../../os/music/rhythm.js';
import '../../os/music/abc.js';
import '../../os/music/automata.js';

/** @type {typeof import('./index.js').Chords} */
export const Chords = globalThis.S88Chords;
/** @type {typeof import('./index.js').Phrase} */
export const Phrase = globalThis.S88Phrase;
/** @type {typeof import('./index.js').Counterpoint} */
export const Counterpoint = globalThis.S88Counterpoint;
/** @type {typeof import('./index.js').Harmony} */
export const Harmony = globalThis.S88Harmony;
/** @type {typeof import('./index.js').Bass} */
export const Bass = globalThis.S88Bass;
/** @type {typeof import('./index.js').Drums} */
export const Drums = globalThis.S88Drums;
/** @type {typeof import('./index.js').Rhythm} */
export const Rhythm = globalThis.S88Rhythm;
/** @type {typeof import('./index.js').Abc} */
export const Abc = globalThis.S88Abc;
/** @type {typeof import('./index.js').Automata} */
export const Automata = globalThis.S88Automata;
