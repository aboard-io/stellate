// WHAT BECOMES OF THE PIANO, drawn (src/stellate88/table/PianoLife.h): the paper that it plays, and what is worn, broken or gone. How the
// piano itself looks is ui/table/things/piano/look.js, which hands its picture over to stand(), and is asked here for every measure.
//
//   stand(look, P, t)       draws it on the legs it has; look.body(P, t, life) draws the rest of it, and asks life.key(k) how a key's parts are
//   more(K, name, given)    a shape: one of these here, or a part of one of the look's own without what is gone. given(name): that one whole
//   level(slot, up)         up() of a piano that hangs over: a place on the piano, not in the room
//   paper(up)               where on its paper a finger is: { is: 'roll', at, key, across }, or null
//   roofs(look, lid)        its lid as solids that something thrown can meet (ui/table/throw.js)
// Defines window.S88PianoLife.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), LOW = 21, KEYS = 88, WORN = KEYS + 12 + 3 + 11, WORSE = WORN + KEYS; // (as the engine tells them: PreparedPiano::more)
const FEET = [[-114, -67.4], [-114, 67.4], [99, -26]], LEG = 62;
// how far a corner goes down that has lost its leg: in front the pedals stop it, and behind nothing does before the table
const DROPS = [11, 11, LEG - 12], lean = /** @type {any} */ ({});
/** the paper: its middle [along, high], how it leans, how far apart its holes are (nine to an inch, as on any roll of eighty-eight notes), how wide it is, how far it goes from the bar to a spool, and how thick a spool is empty and full */
const DESK = [-97.6, 101.4], TIP = 1, APART = 0.2822, WIDE = 28.6, SIDE = WIDE / 2, over = k => (k > 1 ? (k - LOW - (KEYS - 1) / 2) * APART : k ? -13.5 : 13.5), HALF = 6.4, CORE = 1.1, FULL = 2.6;
/** a spool with so much paper on it, of so long a roll: how thick it is, and how far round it has gone to get it */
const wound = (much, all) => { const k = (FULL * FULL - CORE * CORE) / Math.max(1, all), r = Math.sqrt(CORE * CORE + k * clamp(much, 0, all)); return [r, 2 / k * (r - CORE)]; };
const PAPER = [0.80, 0.71, 0.52];

// ---------------------------------------------------------------- shapes
/** those three corners of a shape that keep(x, y, z) of all three says */
const part = (m, keep) => { const v = [], i = [], to = new Map(), at = n => { if (!to.has(n)) { to.set(n, v.length / 8); v.push(...m.v.slice(n * 8, n * 8 + 8)); } return to.get(n); }; for (let k = 0; k < m.i.length; k += 3) { const l = [m.i[k], m.i[k + 1], m.i[k + 2]]; if (l.every(n => keep(m.v[n * 8], m.v[n * 8 + 1], m.v[n * 8 + 2]))) i.push(...l.map(at)); } return i.length ? { v, i } : null; };
const isLeg = (x, y, z) => { if (y > LEG + 0.6) return -1; return FEET.findIndex(f => Math.hypot(x - f[0], z - f[1]) < 11); };
/** a shape that is so many tubes alike, one after the other: some of them */
const some = (m, many, which) => { const a = m.v.length / many, b = m.i.length / many, v = [], i = []; which.forEach((n, k) => { for (let q = 0; q < a; ++q) v.push(m.v[n * a + q]); for (let q = 0; q < b; ++q) i.push(m.i[n * b + q] + (k - n) * a / 8); }); return which.length ? { v, i } : null; };
/** a loose end so many centimetres long: it lies along where it was, comes up, and curls the more the nearer its end */
const curl = (K, long) => { const n = Math.round(30 + long * 1.6); return K.tube(Array.from({ length: n }, (_, i) => { const u = i / (n - 1), a = u * long * 0.62, r = 1.3 * u * u; return [u * long * 0.94, 0.7 + 1.7 * Math.sin(u * 2.6) + r * (1 + Math.sin(a)), u * u * (3 + long * 0.07) + r * Math.cos(a)]; }), 0.075, 5); };
const whole = new Map(), once = (name, given) => { if (!whole.has(name)) { const m = given(name); if (!m || m === 'wait') return m; whole.set(name, m); } return whole.get(name); };
const shapes = {
  tuft: K => K.join(...Array.from({ length: 7 }, (_, i) => [K.box(0.05, 0.75, 0.05, 0.01), K.mul(K.at((i - 3) * 0.12, 0.2, 0), K.mul(K.tip((i - 3) * 0.32), K.roll(Math.sin(i * 4) * 0.7)))])),
  crack: K => K.sheet((u, v) => [u, 0, (u * 7.3 % 1 < 0.5 ? u * 7.3 % 1 : 1 - u * 7.3 % 1) * 0.12 - 0.03 + (v - 0.5) * 0.09 * Math.sin(Math.PI * Math.min(1, u * 1.02))], 60, 1, 0.02),
  // the paper goes from the upper spool over a brass bar with a hole for every key, down to the lower one
  desk: K => K.join([K.box(9.2, 0.6, WIDE + 1.4, 0.2), K.at(0, -1, 0)], ...[-1, 1].flatMap(q => [[K.box(19.6, 1.3, 0.9, 0.3), K.at(0, -1.7, q * (SIDE + 1.5))], [K.box(2.6, 5, 1.2, 0.2), K.at(-6.4, -4, q * (SIDE + 1.5))], [K.box(2.2, 2.4, 0.9, 0.2), K.at(-6.4, -1.5, q * (SIDE + 1.5))], [K.box(2.2, 2.4, 0.9, 0.2), K.at(6.4, -1.5, q * (SIDE + 1.5))]])),
  // what winds it: a wheel on the lower spool, one on a shaft under the desk that turns it, and the crank it all goes by
  wheel: K => K.join([K.gear(6, 1.9, -0.25, 0.25), K.roll(Math.PI / 2)]), pinion: K => K.join([K.gear(3, 0.95, -0.25, 0.25), K.roll(Math.PI / 2)], [K.join([K.lathe([[0.3, -1.2], [0.3, 1.2]], 12), K.roll(Math.PI / 2)]), K.at(0, 0, -0.8)]),
  bar: K => K.box(0.9, 0.5, WIDE, 0.15), pipes: K => K.join(...[0, 1, ...Array.from({ length: KEYS }, (_, i) => LOW + i)].map(k => [K.box(0.34, 0.02, 0.16, 0.005), K.at(0, 0, over(k))])), sheetOf: K => K.box(1, 0.03, 1, 0.01), hole: K => K.box(1, 0.012, 1, 0.004),
  rag: K => K.sheet((u, v) => [u * (1 + 0.5 * Math.sin(v * 41) * Math.sin(v * 17)), 0.02 + 0.5 * u * u, v - 0.5], 3, 70, 0.04),
  spool: K => K.join([K.lathe([[1, -0.5], [1, 0.5]], 32), K.roll(Math.PI / 2)]),
  flange: K => K.join(...[-1, 1].map(q => [K.join([K.lathe([[0.001, -0.12], [3, -0.12], [3.1, 0], [3, 0.12], [0.001, 0.12]], 40), K.roll(Math.PI / 2)], [K.join([K.lathe([[0.35, -1.3], [0.35, 1.3]], 14), K.roll(Math.PI / 2)]), K.at(0, 0, q * 1)], ...[0, 1, 2, 3].map(i => [K.box(0.7, 0.32, 0.7, 0.1), K.at(2 * Math.cos(i * Math.PI / 2), 2 * Math.sin(i * Math.PI / 2), 0)])), K.at(0, 0, q * (SIDE + 0.35))])),
  knob: K => K.join([K.lathe([[0.001, -0.8], [1, -0.8], [1.15, -0.6], [1.15, 0.6], [1, 0.8], [0.001, 0.8]], 10), K.mul(K.at(0, 0, SIDE + 3), K.roll(Math.PI / 2))]),
};
const more = (K, name, given) => {
  if (shapes[name]) return shapes[name](K); if (name.startsWith('loose_')) return curl(K, +name.slice(6)); const [what, a, b] = name.split('-'); if (a === undefined) return given(name);
  const m = once(what, given); if (!m || m === 'wait') return m;
  if (a === 'body') return part(m, (...p) => isLeg(...p) < 0); if (a.startsWith('leg')) return part(m, (...p) => isLeg(...p) === +a[3]);
  // eight keys' strings, those of each that there still are: three bits a key for which went
  const look = root.S88TableStand.LOOKS.piano, one = what.endsWith('One'), copper = what.startsWith('copper'), mine = look.STRINGS.filter(s => !copper || look.wound(s.k)), all = mine.flatMap(s => Array.from({ length: one ? 1 : look.strings(s.k) }, (_, j) => [s.k - LOW, j, look.strings(s.k)]));
  return some(m, all.length, all.flatMap(([i, j, n], at) => { const went = Math.floor(+b / 8 ** (i % 8)) % 8; return (i >> 3) === +a && (one ? went < 2 ** n - 1 : !(went >> j & 1)) ? [at] : []; }));
};

// ---------------------------------------------------------------- on what legs
const stands = (t, q) => {
  // The last two bytes hold three five-bit falls when a leg is gone.
  const falls = t.more?.(378) | t.more?.(379) << 8;
  const now = FEET.map((_, i) => t.told[2] >> i & 1);
  const y = FEET.map((_, i) => {
    const was = q['leg' + i] ?? now[i];
    const fall = now[i] ? Math.min(1, was + t.dt * (0.4 + 7 * was)) : 0;
    q['leg' + i] = falls & 32768 ? (falls >> (5*i) & 31) / 31 : fall;
    return -DROPS[i] * (i < 2 && now[0] && now[1] ? 0.5 : 1) * q['leg' + i];
  });
  const c = (y[1] - y[0]) / (FEET[1][1] - FEET[0][1]), b = (y[2] - y[0] - c * (FEET[2][1] - FEET[0][1])) / (FEET[2][0] - FEET[0][0]); return [y[0] - b * FEET[0][0] - c * FEET[0][1], b, c]; // (a plane through the three)
};
const level = (slot, up) => { const l = lean[slot]; return !l ? up : h => { const a = up(h); return a && up(h + l[0] + l[1] * a[0] + l[2] * a[1]); }; };

/** which of a key's strings went, a bit each; and how many */
const lost = (a, b) => (a & 3) | (b & 8) >> 1, many = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1);
const whole_ = { hammer: true, damper: true, gone: 0, went: 0, bare: 0 };
function stand(look, P, t) {
  const q = t.keep, l = stands(t, q), off = FEET.some((_, i) => q['leg' + i] > 0), worn = i => t.more(WORN + i), worse = i => t.more(WORSE + i), went = i => lost(worn(i), worse(i));
  lean[t.slot] = l[0] || l[1] || l[2] ? l : null; let any = false; for (let i = 0; i < KEYS && !any; ++i) any = went(i) > 0;
  /** what is drawn whole while it is whole */
  const own = Object.create(P); own.part = (name, material, colour, o) => {
    if (off && (name === 'case' || name === 'brass')) { P.part(name + '-body', material, colour, o); FEET.forEach((_, i) => { if (!(q['leg' + i] > 0)) P.part(name + '-leg' + i, material, colour, o); }); return; }
    if (any && /^(steel|copper)(One)?$/.test(name)) { for (let g = 0; g < 11; ++g) { if (name[0] === 'c' && g > 2) break; let mask = 0; for (let i = 0; i < 8; ++i) mask += went(g * 8 + i) * 8 ** i; P.part(name + '-' + g + '-' + mask, material, colour, o); } return; }
    P.part(name, material, colour, o);
  };
  own.in = (o, f) => P.in(o, f); own.light = (...a) => P.light(...a);
  // a leg that went lies beside where it stood
  if (off) FEET.forEach(([x, z], i) => { const f = q['leg' + i]; if (!(f > 0)) return; const w = Math.min(1, f * 1.5), way = i === 2 ? [1, 0.2] : [-0.2, Math.sign(z)]; P.in({ x: x + way[0] * 12 * w, y: 6.4 * w, z: z + way[1] * 12 * w, tip: i === 2 ? -w * 1.5 : 0, roll: i === 2 ? 0 : Math.sign(z) * w * 1.5 }, () => P.in({ x: -x, z: -z }, () => { P.part('case-leg' + i, 'blackLacquer'); P.part('brass-leg' + i, 'brass'); })); });
  const life = {
    /** what is left of a key: its hammer, its damper, how many strings are gone, how bare its felt is */
    key: k => { const w = worn(k - LOW), b = worse(k - LOW) & 15; return w || b ? { hammer: !(w & 8), damper: !(w & 4), gone: many(lost(w, b)), went: lost(w, b), bare: (b & 7) / 7 } : whole_; },
    /** all that is there only when something is broken, and the paper */
    rest(px) {
      const crack = t.told[1] || 0;
      if (crack > 0.01) [[-34, -44, 92, 0.10], [6, -30, 78, -0.2], [-20, 4, 60, 0.30], [-52, -20, 88, 0.55]].forEach(([x, z, long, a], i) => { const u = Math.min(1, crack * 2.2 - i * 0.35); if (u > 0) P.part('crack', 'flat', [0.02, 0.012, 0.008], { x, y: 85.1, z, turn: a, size: [long * u, 1, 16 * (0.4 + crack)] }); });
      if (px > 2.4) for (let i = 0; i < KEYS; ++i) {
        const wire = worse(i) >> 4, fray = worn(i) >> 4 & 3; if (!wire && !fray) continue; const k = LOW + i, s = look.STRINGS[i], a = Math.atan2(s.z1 - s.z0, s.x1 - s.x0), [m, c] = look.wound(k) ? ['copper', null] : ['steel', 'steel'];
        if (wire) P.part('loose_' + Math.max(1, Math.round(s.L * (0.25 + (wire & 7) / 11) / 8)) * 8, m, c, { x: s.x0 + 0.4, y: look.place(k, 0)[1], z: s.z0, turn: a, size: [1, 1, wire & 8 ? 1 : -1] });
        if (fray && px > 6.5) { const [x, y, z] = look.place(k, 0.2 + t.dice(k) * 0.4); P.part('tuft', m, c, { x, y, z, turn: a, size: 0.6 + fray * 0.3 }); }
      }
      if (t.roll && t.at('LID') > 16) paper(P, t, q);
    },
  };
  P.in({ y: l[0], tip: Math.atan(l[1]), roll: -Math.atan(l[2]) }, () => look.body(own, t, life));
}

// ---------------------------------------------------------------- the paper. A centimetre is a sixteenth
function paper(P, t, q) {
  const T = root.S88Tabletop, r = q.of === t.roll ? q.holes : (q.of = t.roll, q.holes = T.holes(t.roll)); let at = t.told[4] || 0; const goes = t.told[5] || 0;
  if (q.at == null || Math.abs(q.at - at) > 3 || t.still) q.at = at; else q.at += (at - q.at) * Math.min(1, t.dt * 24); at = q.at; const ends = r.again || r.parts < 0 ? 9 : r.parts - at, off = t.told[6] > 0;
  P.in({ x: DESK[0], y: DESK[1], tip: TIP }, () => {
    // (each spool goes round as fast as the paper leaves it or comes to it: the thin one faster. The paper lies on the top of both)
    P.part('desk', 'blackLacquer'); const all = Math.max(1, r.length), [low, on_] = wound(at, all), [high, from_] = wound(all - at, all);
    for (const [x, w, a] of [[-HALF, low, on_], [HALF, high, -from_]]) P.in({ x, y: 0.1 - w, tip: a }, () => { P.part('flange', 'brass'); P.part('knob', 'enamel', 'blue'); P.part('spool', 'paper', [0.72, 0.62, 0.42], { size: [w, w, WIDE - 0.4] }); });
    P.in({ x: -HALF, y: 0.1 - low, z: -SIDE - 2.2 }, () => { P.part('wheel', 'brass', null, { tip: on_ }); P.part('pinion', 'springSteel', null, { x: 2.02, y: -2.02, tip: -on_ * 2 + 0.13 }); });
    P.part('bar', 'brass', null, { y: -0.2 }); P.part('pipes', 'flat', [0.03, 0.02, 0.02], { y: 0.05 });
    const top = Math.min(HALF, ends), bottom = off ? HALF : -HALF; if (top > bottom) { P.part('sheetOf', 'paper', PAPER, { x: (top + bottom) / 2, y: 0.1, size: [top - bottom, 1, WIDE] }); if (top < HALF) P.part('rag', 'paper', PAPER, { x: top - 0.1, y: 0.1, size: [0.7, 1, WIDE] }); }
    if (off && Math.abs(goes) > 0.05) P.part('rag', 'paper', PAPER, { x: -HALF, y: 0.1, tip: 1.2 + Math.sin(at * 3.7) * 0.9, size: [2.6, 1, WIDE] });
    const l = r.holes, show = by => {
      let lo = 0, hi = l.length; while (lo < hi) { const m = (lo + hi) >> 1; if (l[m][0] < at + by - HALF - 64) lo = m + 1; else hi = m; }
      for (let i = lo, n = 0; i < l.length && n < 200; ++i) { const [a, k, long, v] = l[i], from = Math.max(-HALF, a - at - by), to = Math.min(top, a + long - at - by); if (from >= HALF) break; if (to - from < 0.05) continue; ++n; const on = from <= 0 && to > 0; P.part('hole', 'flat', on ? [0.9, 0.42, 0.12] : [0.05, 0.03, 0.025], { x: (from + to) / 2, y: 0.122, z: over(k), size: [to - from, 1, k > 1 ? 0.15 + 0.08 * v / 127 : 0.36], glow: on ? 1.6 : 1 }); }
    };
    if (!off) { show(0); if (r.again) { show(r.length); show(-r.length); } }
  });
}
const under = up => { // (where the line of sight goes through the slope of the desk)
  const a = up(DESK[1]), b = up(DESK[1] + 10); if (!a || !b) return null; const sx = (b[0] - a[0]) / 10, sz = (b[1] - a[1]) / 10, u = (a[0] - DESK[0]) / (Math.cos(TIP) - sx * Math.sin(TIP)), z = a[1] + sz * u * Math.sin(TIP);
  return Math.abs(u) < 9.6 && Math.abs(z) < SIDE + 4 ? { is: 'roll', at: u, key: clamp(Math.round(z / APART + LOW + (KEYS - 1) / 2), LOW, LOW + KEYS - 1), across: z } : null;
};

/** the lid as boxes [x, y, z (its middle), long, thick, deep, how it leans]; 0 shut, 1 and 2 open on its short and its long prop, 3 off */
const roofs = (look, lid) => {
  if (lid > 2) return []; const a = [0, 0.227, 0.628][lid], out = [];
  for (let x = lid ? -86 : -118; x < 134; x += 20) { const w = Math.min(20, 137 - x), deep = look.bend(x + w / 2) + 78.4; if (deep < 4) continue; out.push([x + w / 2, 100.6 + Math.sin(a) * deep / 2, -78.4 + Math.cos(a) * deep / 2, w, 1.8, deep, -a]); }
  return out;
};
/** the piano on the legs it has: { lean, gone(one of its solids) }, for what is thrown at it. off: a bit for each leg that went */
const hangs = (off, more) => { const t = { told: [0, 0, off], dt: 0, more }, l = stands(t, Object.fromEntries(FEET.map((_, i) => ['leg' + i, off >> i & 1]))); return { lean: off ? l : null, gone: q => q[3] < 9 && FEET.some((f, i) => off >> i & 1 && Math.hypot(q[1] - f[0], q[2] - f[1]) < 1) }; };
root.S88PianoLife = { hangs, gone: (more, i) => many(lost(more[WORN + i] || 0, more[WORSE + i] || 0)), stand, more, level, paper: under, roofs, WORN, WORSE, desk: DESK, over };
})();
