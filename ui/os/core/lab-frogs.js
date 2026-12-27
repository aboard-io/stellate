// FROGS (docs/UNRULY.md): a pond at night. A frog wants to be heard, so it will not call when its neighbour does. Each has a clock of its own,
// and every call it hears moves that clock away from the caller's: after a bar or two the ones that are near one another take turns, and the
// far ones do not care. They tire, and rest. A heron that comes down quietens those near it, and they begin again one by one.
// The state: { frogs: [{ x, y: 0 to 100 on the pond, note: a step of the scale, small ones high }], herons: [{ bar, x, y }], calls: how many
//   a bar, apart: how hard they avoid one another, reach: how far a call carries, breath: the bars before one tires, loose: how unlike their clocks are }
// Film: { calls: [{ i, t, v }] of the window and a bar before it, rests: [{ i, from, to }], herons }
(function (/** @type {any} */ root) {
'use strict';
const K = root.S88SeqKit || (typeof require !== 'undefined' ? require('./seq-kit.js') : null), msg = (/** @type {string} */ id, /** @type {any} */ o = undefined) => root.S88L10n.t(id, o), { hash, whole, clamp } = K;
const FROGS = 10, HERONS = 8, TICKS = 4, HIGH = 21;
// <spl frogs> made by tools/content.mjs from ui/spl/rooms/frogs.spl: change it there
const PRESETS = [
  { id: 'pond', say: 'frogs-p-pond', make: () => ({ seed: 12, calls: 3, apart: 70, reach: 45, breath: 5, loose: 20, frogs: [{ x: 36, y: 25, note: 7 }, { x: 75, y: 32, note: 9 }, { x: 79, y: 63, note: 11 }, { x: 43, y: 76, note: 14 }, { x: 16, y: 53, note: 4 }, { x: 10, y: 84, note: 0 }] }) },
  { id: 'three', say: 'frogs-p-three', make: () => ({ seed: 3, calls: 3, apart: 90, reach: 80, breath: 8, loose: 6, frogs: [{ x: 41, y: 34, note: 0 }, { x: 72, y: 52, note: 4 }, { x: 37, y: 65, note: 7 }] }) },
  { id: 'banks', say: 'frogs-p-banks', make: () => ({ seed: 41, calls: 2, apart: 85, reach: 22, breath: 4, loose: 30, frogs: [{ x: 12, y: 25, note: 7 }, { x: 22, y: 46, note: 9 }, { x: 11, y: 66, note: 12 }, { x: 82, y: 24, note: 14 }, { x: 90, y: 48, note: 16 }, { x: 80, y: 70, note: 11 }, { x: 50, y: 90, note: 0 }] }) },
  { id: 'rain', say: 'frogs-p-rain', make: () => ({ seed: 88, calls: 2, apart: 80, reach: 60, breath: 3, loose: 45, frogs: [{ x: 33, y: 20, note: 7 }, { x: 64, y: 19, note: 8 }, { x: 88, y: 36, note: 9 }, { x: 89, y: 62, note: 11 }, { x: 67, y: 80, note: 12 }, { x: 36, y: 81, note: 14 }, { x: 12, y: 64, note: 16 }, { x: 11, y: 38, note: 18 }] }) },
];
// </spl>
const frog = (/** @type {any} */ q) => ({ x: whole(q && q.x, 0, 100, 50), y: whole(q && q.y, 0, 100, 50), note: whole(q && q.note, 0, HIGH, 7) });
const one = (/** @type {any} */ s, /** @type {any} */ a) => (s.frogs[a.frog - 1] ? '' : msg('frogs-none', { n: a.frog }));
/** @param {any} s @param {any} e @param {number} from @param {number} len */
function run(s, e, from, len) {
  const F = s.frogs, n = F.length, span = e.span, start = from * span, end = start + len, dt = 1 / TICKS, far = (/** @type {any} */ a, /** @type {any} */ b) => Math.hypot(a.x - b.x, a.y - b.y);
  // (a big frog calls half as often)
  const slow = F.map((/** @type {any} */ f) => (f.note < 4 ? 2 : 1)), cyc = F.map((/** @type {any} */ _, /** @type {number} */ i) => span / s.calls * slow[i] * (1 + (hash(s.seed, i, 1) - .5) * s.loose / 250));
  const w = F.map((/** @type {any} */ a) => F.map((/** @type {any} */ b) => Math.exp(-far(a, b) / (s.reach * .6 + 4)))), ph = F.map((/** @type {any} */ _, /** @type {number} */ i) => hash(s.seed, i, 2)), force = s.apart / 100 * .24;
  // the first is there at once, the others come in one by one
  const order = F.map((/** @type {any} */ _, /** @type {number} */ i) => i).sort((/** @type {number} */ a, /** @type {number} */ b) => hash(s.seed, a, 3) - hash(s.seed, b, 3)), wake = F.map((/** @type {any} */ _, /** @type {number} */ i) => order.indexOf(i) * span / 4); if (n) { ph[order[0]] = 1; }
  const tire = F.map((/** @type {any} */ _, /** @type {number} */ i) => s.breath * span * (.7 + .8 * hash(s.seed, i, 4))), fresh = F.map((/** @type {any} */ _, /** @type {number} */ i) => tire[i]), notes = [], calls = [], rests = [], lane = new Array(len).fill(0), birds = s.herons.map((/** @type {any} */ h) => ({ ...h, at: h.bar * span })); let bouts = 0;
  for (let t = 0; t < end; t += dt) {
    for (const b of birds) if (b.at === t) for (let i = 0; i < n; ++i) { const until = t + span * (.25 + 2.25 * (1 - Math.min(1, far(b, F[i]) / 75))); if (until > wake[i]) { wake[i] = until; ph[i] = .3 + .6 * hash(s.seed, i, b.bar, 6); rests.push({ i, from: t, to: until }); } }
    let awake = 0; for (let i = 0; i < n; ++i) {
      if (t < wake[i]) continue; ++awake; ph[i] += dt / cyc[i];
      if (ph[i] < 1) continue; ph[i] -= 1;
      const at = Math.round(t); let near = 0; for (let j = 0; j < n; ++j) if (j !== i && t >= wake[j]) { near += w[i][j]; ph[j] = clamp(ph[j] + force * w[i][j] * Math.sin(2 * Math.PI * ph[j]), 0, .9999); }
      // (who has more company calls louder; the one that was just let in is shy)
      if (at >= start - span && at < end) { const v = s.loud * (.68 + .32 * Math.min(1, near)) * (at % span === 0 ? 1.1 : at % e.beat === 0 ? 1.02 : .92); calls.push({ i, t: at - start, v }); if (at >= start) notes.push({ s: at - start, n: K.key(e, F[i].note, s.low), l: slow[i] === 2 ? 3 : 1, v }); }
      fresh[i] -= cyc[i]; if (fresh[i] <= 0) { const rest = span * (.75 + s.breath * .3) * (.7 + .6 * hash(s.seed, i, 5, ++bouts)); wake[i] = t + rest; fresh[i] = tire[i]; rests.push({ i, from: t, to: wake[i] }); }
    }
    if (t >= start && t % 1 === 0) lane[t - start] = n ? 127 * awake / n : 0;
  }
  return { notes, lane, film: { calls, rests: rests.filter(r => r.to > start).map(r => ({ i: r.i, from: r.from - start, to: r.to - start })), herons: s.herons } };
}
K.define({
  id: 'frogs', title: 'Frogs', presets: PRESETS, run,
  own: [['calls', 'frogs-calls', 'frogs-calls-tip', 1, 8, 4], ['apart', 'frogs-apart', 'frogs-apart-tip', 0, 100, 70], ['reach', 'frogs-reach', 'frogs-reach-tip', 0, 100, 45], ['breath', 'frogs-breath', 'frogs-breath-tip', 1, 16, 5], ['loose', 'frogs-loose', 'frogs-loose-tip', 0, 100, 20]],
  read(/** @type {any} */ o, /** @type {any} */ s) { s.frogs = (Array.isArray(o.frogs) ? o.frogs : []).slice(0, FROGS).map(frog); s.herons = (Array.isArray(o.herons) ? o.herons : []).slice(0, HERONS).map((/** @type {any} */ h) => ({ bar: whole(h && h.bar, 0, K.FAR + 16, 0), x: whole(h && h.x, 0, 100, 50), y: whole(h && h.y, 0, 100, 50) })); return s; },
  acts: {
    add: (/** @type {any} */ s, /** @type {any} */ a) => { if (s.frogs.length >= FROGS) return msg('frogs-full', { n: FROGS }); s.frogs.push(frog(a)); },
    place: (/** @type {any} */ s, /** @type {any} */ a) => { const no = one(s, a); if (no) return no; const f = s.frogs[a.frog - 1]; Object.assign(f, frog({ ...f, ...Object.fromEntries(Object.entries({ x: a.x, y: a.y, note: a.note }).filter(q => q[1] != null)) })); },
    take: (/** @type {any} */ s, /** @type {any} */ a) => { const no = one(s, a); if (no) return no; s.frogs.splice(a.frog - 1, 1); },
    heron: (/** @type {any} */ s, /** @type {any} */ a) => { const bar = whole(a.bar, 0, K.FAR + 16, s.from), i = s.herons.findIndex((/** @type {any} */ h) => h.bar === bar); if (i >= 0) s.herons.splice(i, 1); if (a.x == null) return i < 0 ? msg('frogs-no-heron') : undefined; if (s.herons.length >= HERONS) s.herons.shift(); s.herons.push({ bar, x: whole(a.x, 0, 100, 50), y: whole(a.y, 0, 100, 50) }); s.herons.sort((/** @type {any} */ p, /** @type {any} */ q) => p.bar - q.bar); },
    calm: (/** @type {any} */ s) => { if (!s.herons.length) return msg('frogs-no-heron'); s.herons = []; },
  },
});
})(typeof window !== 'undefined' ? window : globalThis);
