// TIDE (docs/UNRULY.md): a shore, and two moons. Waves come in on the beat, askew, run up the beach as far as they can, and go back. A rock is
// struck on the way up and touched on the way down: how loud is how much of the wave is left. The tide takes the water up over the bars, so
// there are more notes, and then other ones; the second moon keeps no bar of its own, so no two tides are alike. Every seventh wave is the
// big one. Rocks wear: a smaller one is higher; one that is worn away is a new one from the cliff.
// The state: { rocks: [{ x: up the beach, y: along the shore, note }], waves: a bar, day: bars from high water to high water, moon: the second
//   moon's pull, swell: how far a wave runs, slant: how askew it comes, wear, surges: [{ bar, step }] waves a hand has made }
// Film: { level: how high the water is at each step, waves: [{ t, run, big }], hits: [{ i, t, v, back }], rocks: [{ x, y, note, at }] as they are at the end, steps }
(function (/** @type {any} */ root) {
'use strict';
const K = root.S88SeqKit || (typeof require !== 'undefined' ? require('./seq-kit.js') : null), msg = (/** @type {string} */ id, /** @type {any} */ o = undefined) => root.S88L10n.t(id, o), { hash, whole, clamp } = K;
const ROCKS = 12, SURGES = 8, HIGH = 21, FALL = 7;
// <spl tide> made by tools/content.mjs from ui/spl/rooms/tide.spl: change it there
const PRESETS = [
  { id: 'cove', say: 'tide-p-cove', make: () => ({ seed: 5, waves: 2, day: 4, moon: 30, swell: 42, slant: 70, wear: 0, rocks: [{ x: 30, y: 12, note: 0 }, { x: 38, y: 30, note: 4 }, { x: 46, y: 46, note: 7 }, { x: 55, y: 62, note: 9 }, { x: 62, y: 78, note: 11 }, { x: 72, y: 90, note: 14 }, { x: 80, y: 34, note: 16 }] }) },
  { id: 'steps', say: 'tide-p-steps', make: () => ({ seed: 9, waves: 1, day: 8, moon: 0, swell: 70, slant: 95, wear: 0, rocks: [{ x: 28, y: 6, note: 0 }, { x: 34, y: 18, note: 2 }, { x: 40, y: 31, note: 4 }, { x: 46, y: 44, note: 7 }, { x: 52, y: 56, note: 9 }, { x: 58, y: 68, note: 11 }, { x: 64, y: 80, note: 14 }, { x: 70, y: 92, note: 16 }] }) },
  { id: 'shingle', say: 'tide-p-shingle', make: () => ({ seed: 23, waves: 4, day: 6, moon: 70, swell: 34, slant: 40, wear: 45, rocks: [{ x: 22, y: 20, note: 7 }, { x: 31, y: 70, note: 4 }, { x: 40, y: 42, note: 9 }, { x: 45, y: 85, note: 12 }, { x: 53, y: 15, note: 11 }, { x: 60, y: 60, note: 14 }, { x: 68, y: 36, note: 16 }, { x: 77, y: 76, note: 18 }] }) },
  { id: 'spring', say: 'tide-p-spring', make: () => ({ seed: 77, waves: 2, day: 2, moon: 100, swell: 55, slant: 55, wear: 15, rocks: [{ x: 24, y: 50, note: 0 }, { x: 36, y: 20, note: 5 }, { x: 42, y: 75, note: 7 }, { x: 58, y: 40, note: 9 }, { x: 66, y: 88, note: 12 }, { x: 84, y: 60, note: 14 }] }) },
];
// </spl>
const rock = (/** @type {any} */ q) => ({ x: whole(q && q.x, 0, 100, 50), y: whole(q && q.y, 0, 100, 50), note: whole(q && q.note, 0, HIGH, 7) });
const one = (/** @type {any} */ s, /** @type {any} */ a) => (s.rocks[a.rock - 1] ? '' : msg('tide-none', { n: a.rock }));
/** how high the water stands at step t, 0 to 100 up the beach: low water first, so that the shore wakes */
const level = (/** @type {any} */ s, /** @type {number} */ t, /** @type {number} */ span) => { const day = s.day * span, m = s.moon / 100, a = -Math.cos(2 * Math.PI * t / day), b = -Math.cos(2 * Math.PI * t / (day * 1.31)); return 32 + 26 * (a + m * b) / (1 + m); };
/** @param {any} s @param {any} e @param {number} from @param {number} len */
function run(s, e, from, len) {
  const span = e.span, start = from * span, end = start + len, gap = span / s.waves, notes = [], hits = [], waves = [], R = s.rocks.map((/** @type {any} */ q) => ({ ...q, sand: 0, up: 0 })), rise = Math.max(1, Math.min(gap, span / 2) * .45), last = R.map(() => -9);
  const list = /** @type {{ t: number, big: boolean, k: number, own?: boolean }[]} */ ([]); for (let k = 0; k * gap < end; ++k) list.push({ t: k * gap, big: k % 7 === 6, k }); for (const q of s.surges) list.push({ t: q.bar * span + q.step, big: true, k: 5000 + q.bar * 64 + q.step, own: true }); list.sort((a, b) => a.t - b.t);
  for (const w of list) {
    if (w.t >= end) break; const h = level(s, w.t, span), go = s.swell * (.62 + .38 * hash(s.seed, w.k, 1)) * (w.big ? 1.45 : 1), power = clamp(.55 + go / 130, 0, 1.15); if (w.t >= start - span) waves.push({ t: w.t - start, run: go, big: w.big, own: !!w.own, h });
    R.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
      const u = (q.x - h) / go, late = q.y / 100 * s.slant / 100 * Math.min(gap, span) * .8; if (u > .97 || u < -.25) return; // (dry, or deep under it)
      const left = Math.sqrt(1 - Math.max(0, u)), under = u < 0, loud = s.loud * power * (under ? .4 : .45 + .6 * left), t = Math.round(w.t + late + rise * (1 - left)), back = Math.round(w.t + late + rise * (1 + left)), note = q.note + q.up;
      const strike = (/** @type {number} */ at, /** @type {number} */ v, /** @type {boolean} */ is) => { if (at <= last[i]) return; last[i] = at; if (at < start - span || at >= end) return; hits.push({ i, t: at - start, v, back: is }); if (at >= start) notes.push({ s: at - start, n: K.key(e, note, s.low), l: is ? 1 : 1 + 2 * left, v }); };
      strike(t, loud, false); if (!under && u < .55 && w.big) strike(back, loud * .55, true);
      // (a stroke takes sand off it: when enough has gone it is a step higher)
      if (s.wear) { q.sand += s.wear / 100 * left * (.5 + hash(s.seed, w.k, i, 2)); if (q.sand > 3) { q.sand = 0; if (++q.up > FALL) { q.up = 0; q.x = s.rocks[i].x; } } }
    });
  }
  const water = Array.from({ length: len }, (_, k) => level(s, start + k, span));
  return { notes, lane: water.map(v => v / 60 * 127), film: { level: water, waves, hits, rise, slant: s.slant / 100 * Math.min(gap, span) * .8, rocks: R.map((/** @type {any} */ q) => ({ x: q.x, y: q.y, note: q.note + q.up, up: q.up })) } };
}
K.define({
  id: 'tide', title: 'Tide', presets: PRESETS, run,
  own: [['waves', 'tide-waves', 'tide-waves-tip', 1, 8, 2], ['day', 'tide-day', 'tide-day-tip', 1, 16, 4], ['moon', 'tide-moon', 'tide-moon-tip', 0, 100, 30], ['swell', 'tide-swell', 'tide-swell-tip', 5, 100, 42], ['slant', 'tide-slant', 'tide-slant-tip', 0, 100, 70], ['wear', 'tide-wear', 'tide-wear-tip', 0, 100, 0]],
  read(/** @type {any} */ o, /** @type {any} */ s) { s.rocks = (Array.isArray(o.rocks) ? o.rocks : []).slice(0, ROCKS).map(rock); s.surges = (Array.isArray(o.surges) ? o.surges : []).slice(0, SURGES).map((/** @type {any} */ q) => ({ bar: whole(q && q.bar, 0, K.FAR + 16, 0), step: whole(q && q.step, 0, 63, 0) })); return s; },
  acts: {
    add: (/** @type {any} */ s, /** @type {any} */ a) => { if (s.rocks.length >= ROCKS) return msg('tide-full', { n: ROCKS }); s.rocks.push(rock(a)); },
    place: (/** @type {any} */ s, /** @type {any} */ a) => { const no = one(s, a); if (no) return no; const f = s.rocks[a.rock - 1]; Object.assign(f, rock({ ...f, ...Object.fromEntries(Object.entries({ x: a.x, y: a.y, note: a.note }).filter(q => q[1] != null)) })); },
    take: (/** @type {any} */ s, /** @type {any} */ a) => { const no = one(s, a); if (no) return no; s.rocks.splice(a.rock - 1, 1); },
    surge: (/** @type {any} */ s, /** @type {any} */ a) => { const bar = whole(a.bar, 0, K.FAR + 16, s.from), step = whole(a.step, 0, 63, 0), i = s.surges.findIndex((/** @type {any} */ q) => q.bar === bar && q.step === step); if (i >= 0) { s.surges.splice(i, 1); return; } if (s.surges.length >= SURGES) s.surges.shift(); s.surges.push({ bar, step }); s.surges.sort((/** @type {any} */ p, /** @type {any} */ q) => p.bar - q.bar || p.step - q.step); },
    calm: (/** @type {any} */ s) => { if (!s.surges.length) return msg('tide-no-surge'); s.surges = []; },
  },
});
})(typeof window !== 'undefined' ? window : globalThis);
