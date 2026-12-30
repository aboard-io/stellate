// CASCADE's panel (ui/kit/drum-bench.js): eight lengths of resistance wire between china beads (ui/kit/display-boards.js), each bent as its drum goes: from left to
// right is time, and up is pitch. How high the upper bead stands is how far the drum falls, where the lower one lies is where it comes to rest, and how
// long the wire is is how long it is heard. The fine coil round it is its noise: as wide as there is of it, as close as it is bright. When the drum is
// struck the heat runs down the wire as the drum does, and it cools behind. After the drum synthesiser of 1981 with a module a drum (docs/CLONES.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const ORDER = [0, 1, 2, 6, 5, 3, 4, 7], N = 34, LEFT = 13;
/** @param {number} k @returns {string} */
const name = k => root.S88DrumMachines.defs.cascade.voices[k][0];
/** @param {number} w */
const wide = w => (w - LEFT - (w < 400 ? 15 : 25)) / 8;
/** px a mark: of BEND, of TUNE and of DECAY, and what the least of each is @param {DrumBenchContext} c */
const lay = c => (c.w < 400 ? { bend: (c.h * .5 - 54) / 10, tune: (c.h * .5 - 60) / 10, long: 1.8, least: 10 } : { bend: (c.h * .5 - 54) / 10, tune: (c.h * .5 - 60) / 10, long: 4.6, least: 14 });
/** @param {DrumBenchContext} c @param {number} k */
const at = (c, k) => { const L = lay(c), x = LEFT + ORDER.indexOf(k) * wide(c.w), pool = c.h - 60 - c.knob(name(k), 'TUNE') * L.tune; return { x, pool, lip: pool - 30 - c.knob(name(k), 'BEND') * L.bend, end: x + L.least + c.knob(name(k), 'DECAY') * L.long }; };
const HAND = 20; // (its two hands stand clear of the beads: beside the upper one, under the lower)
root.S88DrumBench.make('cascade', { face: 'wide', case: '#d9d1bd', finish: 'satin', ink: '#24372f', level: '#c65f45', knob: '#2f5146', point: '#f0ead8', on: '#f0a37f', keys: '#f3eddd', colours: ['#c9d3bb', '#c9d3bb', '#c9d3bb', '#c9d3bb'], order: ORDER, model: 'tall', step: i => i % 4 * 6, made: true,
  picture: { h: 360, small: 236,
    print: (P, w, h) => `<g style="--pt-ink:#f0e6d2">${ORDER.map((k, i) => P.word(root.S88DrumMachines.defs.cascade.voices[k][1], LEFT + i * wide(w) + (w < 400 ? 14 : 24), h - 6, { size: 9.2, track: .1 })).join('')}</g>`,
    light: { kind: 'wires', house: 'window', o: () => ({}),
      put(c, pen) {
        for (const k of ORDER) {
          const { x, pool, lip, end } = at(c, k), age = c.hit(k) / 1000, ring = .08 + c.knob(name(k), 'DECAY') * .12, all = 2.2 * ring, falls = .02 + ring * .28, snap = c.knob(name(k), 'SNAP'), tone = c.knob(name(k), 'TONE'), loud = .55 + .045 * c.knob(name(k), 'LEVEL'), rest = k === c.voice ? .27 : .13;
          /** @param {number} u */
          const heat = u => { const t = u * all, ago = age - t; return rest + (c.still || ago < -.03 ? 0 : loud * Math.exp(-t / ring * .8) * (ago < 0 ? 1 + ago / .03 : Math.exp(-ago / .22))); };
          /** @param {number} u */
          const Y = u => pool - (pool - lip) * Math.exp(-u * all / falls);
          /** @type {number[]} */ const on = []; /** @type {number[]} */ const hot = [];
          for (let i = 0; i <= N; ++i) { const u = (i / N) ** 1.5; on.push(x + u * (end - x), Y(u)); hot.push(heat(u)); }
          if (snap > .2) { // (so many turns a px of wire)
            /** @type {number[]} */ const coil = []; /** @type {number[]} */ const warm = []; const fine = 2.7 - tone * .13, a = (c.phone ? .42 : .62) * snap + .8; let way = 1, left = 0;
            for (let i = 0; i + 3 < on.length; i += 2) { const x0 = on[i] ?? 0, y0 = on[i + 1] ?? 0, dx = (on[i + 2] ?? 0) - x0, dy = (on[i + 3] ?? 0) - y0, l = Math.hypot(dx, dy) || 1; let q = left; for (; q < l; q += fine) { coil.push(x0 + dx * q / l - dy / l * a * way, y0 + dy * q / l + dx / l * a * way); warm.push(.62 * (hot[i / 2] ?? 0)); way = -way; } left = q - l; }
            pen.wire(coil, warm, .7);
          }
          pen.wire(on, hot, c.phone ? 2 : 2.6); pen.bead(x, lip, c.phone ? 14 : 17); pen.bead(end, pool, c.phone ? 14 : 17);
        }
      } },
    // (of the wire in hand, and no other: a press on another takes it up)
    hands: c => { if (c.voice < 0) return []; const { x, pool, lip, end } = at(c, c.voice); return [{ id: 'lip', x: x + HAND, y: lip, way: 'up', held: true }, { id: 'pool', x: end, y: pool + HAND, way: 'both', held: true }]; },
    grab(c, h) {
      const k = c.voice, v = name(k), L = lay(c), { x, pool } = at(c, k), id = 'wire ' + c.grip;
      return { move(u, w) { c.set(h.id === 'lip' ? [[v, 'BEND', (pool - 30 - w) / L.bend]] : [[v, 'TUNE', (c.h - 60 - (w - HAND)) / L.tune], [v, 'DECAY', (u - x - L.least) / L.long]], v, id); }, up() { if (!c.playing) c.pick(k); } };
    },
    tap(c, x) { c.pick(ORDER[Math.max(0, Math.min(7, Math.floor((x - 4) / wide(c.w))))] ?? 0); } } });
})(typeof window !== 'undefined' ? window : globalThis);
