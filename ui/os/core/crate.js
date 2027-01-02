// STELLATE 88 core: THE CRATE (docs/RACK-MACHINES.md): what MILK CRATE, the sampling drum machine, does to a recording, and how much it
// holds. It draws nothing and knows no screen. The machine is a kit of sixteen pads on a DRUMS track, each a recording read at a
// clock of its own (rate 4, 26,040 a second), at twelve bits, a frame held or dropped for its pitch and nothing between two frames
// worked out: os/core/drum-machines.js knows it by that.
//   S88Crate.convert(data, rate, {secs, whole, slow})   a recording through its converter: signed 16-bit frames, the low four bits 0
//   .secs(sample), .used(kit, samples)                  how long a recording is in its memory; what a kit takes of its ten seconds
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
/** the clock, the seconds it holds, the longest one recording may be, and how much faster a 45 goes round than a 33 */
const CLOCK = 26040, HOLDS = 10, MOST = 2.5, FAST = 45 / (100 / 3);
/** SLOW: taken with the record at 45, and the pad tuned down again: three quarters of the memory, and three quarters of the treble
 * @param {ArrayLike<number>} data @param {number} rate @param {{ secs?: number, whole?: boolean, slow?: boolean }} [o] @returns {Int16Array} */
const convert = (data, rate, o = {}) => {
  const to = CLOCK / (o.slow ? FAST : 1), step = rate / to, n = data.length; let top = 0; for (let i = 0; i < n; ++i) top = Math.max(top, Math.abs(data[i] ?? 0)); if (!(top > 1e-5)) return new Int16Array(0);
  let from = 0; if (!o.whole) while (from < n && Math.abs(data[from] ?? 0) < top * .012) ++from; from = Math.max(0, from - Math.round(rate * .0006));
  // its input filter: what is over the clock's half would come back as another note, and does, a little
  const long = Math.min(Math.floor((n - from) / step), Math.round((o.secs || MOST) * to)), cut = Math.min(1, .92 / step), R = Math.ceil(10 / cut), out = new Float32Array(long); let high = 0;
  for (let k = 0; k < long; ++k) {
    const at = from + k * step, c = Math.floor(at); let y = 0;
    for (let j = c - R + 1; j <= c + R; ++j) { if (j < 0 || j >= n) continue; const d = (at - j) * cut, q = Math.PI * d, w = .5 + .5 * Math.cos(Math.PI * (at - j) / R); y += (data[j] ?? 0) * (Math.abs(d) < 1e-9 ? 1 : Math.sin(q) / q) * w; }
    out[k] = y * cut; high = Math.max(high, Math.abs(out[k] ?? 0));
  }
  // what is under the last of its twelve bits at the end is nothing: it is not kept
  let end = long; if (!o.whole) while (end > 1 && Math.abs(out[end - 1] ?? 0) < high / 500) --end;
  const fade = Math.min(end, Math.round(to * (o.whole ? .003 : .012))), pcm = new Int16Array(end);
  for (let k = 0; k < end; ++k) pcm[k] = Math.round((out[k] ?? 0) / high * 2040 * Math.min(1, (end - k) / fade)) * 16;
  return pcm;
};
/** @param {{ len?: number, rate?: number } | null | undefined} s */
const secs = s => (s ? Number(s.len) / Math.max(CLOCK, s.rate || CLOCK) : 0);
/** the recording an operator reads @param {CrateOp | null | undefined} op @param {readonly Sample[]} samples @returns {Sample | null} */
const sampleOf = (op, samples) => (!op || op.type !== 'SAMPLE' ? null : typeof op.sample === 'number' ? samples[op.sample] || null : samples.find(s => s && !s.user && (s.group || s.name) === op.sample) || null);
/** each recording once, however many pads play it: [[sample, its first pad]] @param {readonly CratePad[]} kit @param {readonly Sample[]} samples @returns {[Sample, number][]} */
const held = (kit, samples) => { /** @type {Map<Sample, number>} */ const m = new Map(); kit.forEach((p, k) => { const s = sampleOf(p.ops && p.ops[0], samples); if (s && !m.has(s)) m.set(s, k); }); return [...m]; };
/** @param {readonly CratePad[]} kit @param {readonly Sample[]} samples */
const used = (kit, samples) => held(kit, samples).reduce((n, [s]) => n + secs(s), 0);
/** a pad of it that plays WHAT, in the place of pad WAS. Its output's filter and its level stay @param {CratePad | undefined} was @param {string | number} what @param {string} name @returns {CratePad} */
const pad = (was, what, name) => { const op = { type: 'SAMPLE', sample: what, slice: -1, start: 0, rev: 0, interp: 0, codec: 0, keytrack: 0, rrMode: 0, fine: 0, vel: 60, level: 100, env: { a: 0, d: 2000, s: 100, r: 60 } }; return { ...was, name, ops: [op] }; };
root.S88Crate = { CLOCK, HOLDS, MOST, FAST, PADS: 16, BANK: 8, convert, secs, sampleOf, held, used, pad };
})();
