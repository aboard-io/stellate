// The takes the labs share: sound made on one bench (the Radiophonic Bench, a file loaded there), used on another as a deck's sound or
// a film's soundtrack. They are long, so they are in this window only: not in the song, its undo or its saved file.
// A take is { name, data (48 kHz, one channel), loop }. Defines window.S88LabTakes { list, keep(title, data, loop), named(name) }.
(function (/** @type {any} */ root) {
'use strict';
/** @type {{ name: string, data: Float32Array, loop: boolean }[]} */ const list = [];
let serial = 0;
/** a take kept under a name of its own; the oldest go when there are more than four minutes */
const keep = (/** @type {string} */ title, /** @type {Float32Array} */ data, loop = true) => { const take = { name: ++serial + ' · ' + title, data, loop }; list.push(take); while (list.length > 1 && list.reduce((n, t) => n + t.data.length, 0) > 48000 * 240) list.shift(); return take; };
root.S88LabTakes = { list, keep, named: (/** @type {string} */ name) => list.find(t => t.name === name) || null };
})(typeof window !== 'undefined' ? window : globalThis);
