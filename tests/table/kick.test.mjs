// The kick drum, its two skins and its pillow (ui/table/things/kick, src/stellate88/table/Kick.h).
//   node tests/table/kick.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, change, peak, rms, db, SR, instrument, table, T } from './harness.mjs';

standard('kick', { note: 36, silent: {}, air: true, edge: 12 });
const kick = instrument('kick'), play = async (o = {}, lies = [], notes = [[0, 36, 2]], secs = 0.8) => (await start(kick(o, lies), { notes })).render(secs), at = (b, from, to) => db(rms(b, from * SR, to * SR));
/** how much there is about a frequency in the first tenth of a second, dB */
const band = (x, f, secs = 0.15) => { const y = pass(x, f, secs * SR | 0); return level(pass(y, f, y.length), y.length); }, pass = (x, f, n) => { const o = new Float64Array(n), w = 2 * Math.PI * f / SR, al = Math.sin(w) / 2.8, a0 = 1 + al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < n; ++i) { const y = (al * (x[i] - x2) + 2 * Math.cos(w) * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = o[i] = y; } return o; };
/** what a small loudspeaker leaves of it: nothing under 150 Hz, twice over */
const small = x => { const k = Math.exp(-2 * Math.PI * 150 / SR); let y = x; for (let r = 0; r < 4; ++r) { const o = new Float32Array(y.length); let a = 0, b = 0; for (let i = 0; i < y.length; ++i) { a = k * (a + y[i] - b); b = y[i]; o[i] = a; } y = o; } return y; };
const level = (x, n = 0.15 * SR) => { let e = 0; for (let i = 0; i < n; ++i) e += x[i] ** 2; return 10 * Math.log10(e / n + 1e-12); };
/** s until it is so many dB under its loudest hundredth of a second */
const lasts = (b, d) => { const w = SR / 100, l = []; for (let i = 0; i + w <= b.L.length; i += w) l.push(db(rms(b, i, i + w))); const top = Math.max(...l); for (let i = l.length - 1; i >= 0; --i) if (l[i] > top - d) return (i + 1) / 100; return 0; };
const told = (e, slot = 0) => e.status().tabletop.things[slot].slice(3);

test('it is low, dry and short, and a small loudspeaker has its body', async () => {
  const b = await play(), low = Math.max(band(b.L, 60), band(b.L, 80), band(b.L, 100)); assert(low > band(b.L, 250) + 8 && low > band(b.L, 3000) + 22, `${low} ${band(b.L, 250)} ${band(b.L, 3000)}`);
  assert(lasts(b, 40) < 0.25, 'over in ' + lasts(b, 40)); const left = level(small(b.L)) - level(b.L); assert(left > -17 && left < -6, 'under 150 Hz taken away, what is left is ' + left);
  assert(band(b.L, 9000) < low - 30, 'and it does not hiss');
});
test('the pillow is what makes it short, and the front skin what is slow', async () => {
  const dry = await play({ PILLOW: 100, FRONT: 2 }), open = await play({ PILLOW: 0, FRONT: 2, BURY: 0 }), none = await play({ PILLOW: 0, FRONT: 0, BURY: 0 }), hole = await play({ PILLOW: 0, FRONT: 1, BURY: 0 });
  assert(lasts(open, 40) > 2.5 * lasts(dry, 40), `${lasts(dry, 40)} ${lasts(open, 40)}`); assert(lasts(open, 40) > 1.8 * lasts(none, 40) && lasts(open, 40) > 1.8 * lasts(hole, 40)); assert(band(hole.L, 80) > band(none.L, 80) + 0.8, 'the air goes out at the hole');
});
test('left in the skin the beater holds it, let off it does not', async () => { const o = { PILLOW: 0, FRONT: 2 }, notes = [[0, 36, 8]], held = await play({ ...o, BURY: 100 }, [], notes), off = await play({ ...o, BURY: 0 }, [], notes); assert(at(off, 0.1, 0.3) > at(held, 0.1, 0.3) + 5, `${at(off, 0.1, 0.3)} ${at(held, 0.1, 0.3)}`); });
test('wood is brighter than felt, tight is higher than slack, and a lug let go is neither', async () => {
  const felt = await play({ BEATER: 0 }), wood = await play({ BEATER: 100 }); assert(band(wood.L, 1500) - band(wood.L, 80) > band(felt.L, 1500) - band(felt.L, 80) + 6);
  const up = o => band(o.L, 150) - band(o.L, 50); assert(up(await play({ TIGHT: 12 })) > up(await play({ TIGHT: -12 })) + 15); const line = (x, f) => { let a = 0, c = 0; for (let n = 0; n < 0.2 * SR; ++n) { a += x[n] * Math.cos(2 * Math.PI * f * n / SR); c += x[n] * Math.sin(2 * Math.PI * f * n / SR); } return 20 * Math.log10(Math.hypot(a, c)); }, second = async LUG => { const { L } = await play({ LUG }); return line(L, 160) - line(L, 80); }; assert(await second(0) > await second(100) + 6, 'its second partial has come apart');
});
test('soft strokes are duller, not only softer; and no two are alike', async () => {
  const one = async v => (await play({}, [], [[0, 36, 2, v]])).L, tone = x => band(x, 700) - band(x, 80), soft = await one(35), hard = await one(125); assert(level(hard) > level(soft) + 14); assert(tone(hard) > tone(soft) + 2, `${tone(hard)} ${tone(soft)}`);
  const e = await start(kick(), { note: null }), rows = []; for (let k = 0; k < 8; ++k) { e.call('noteOn', 0, 36, 110); const b = e.render(0.4); rows.push([80, 300, 1200, 3500].map(f => band(b.L, f))); e.call('noteOff', 0, 36); e.render(0.1); }
  const sd = l => { const m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length); }; for (const i of [0, 1, 2, 3]) { const v = sd(rows.map(r => r[i])); assert(v > 0.25 && v < 3, `band ${i}: ${v} dB`); }
});
test('two strokes close together: the second finds the beater not yet back', async () => { const e = await start(kick(), { note: null }); e.call('noteOn', 0, 36, 100); e.render(0.09); const one = told(e)[2]; e.call('noteOff', 0, 36); e.call('noteOn', 0, 36, 100); e.render(0.02); assert(told(e)[2] < one * 0.95, `${one} ${told(e)[2]}`); assert.equal(told(e)[0], 2); });
test('water makes it lower; with no front skin it has run out', async () => {
  const w = [['water', 40, 50]], o = { PILLOW: 0, FRONT: 2, BURY: 0 }, mid = b => [40, 50, 60, 70, 80, 90, 100, 120].reduce((s, f) => { const e = 10 ** (band(b.L, f, 0.4) / 10); return [s[0] + e * f, s[1] + e]; }, [0, 0]).reduce((a, b) => a / b);
  assert(mid(await play(o, w)) < mid(await play(o)) - 5, `${mid(await play(o, w))} ${mid(await play(o))}`); const dry = await play({ ...o, FRONT: 0 }), gone = await play({ ...o, FRONT: 0 }, w); assert(Math.abs(mid(dry) - mid(gone)) < 1.5);
});
test('a coin in the shell jumps and falls', async () => { const e = await start(kick({}, [['coin', 10, 20]]), { notes: [[0, 36, 2]] }), up = []; for (let i = 0; i < 40; ++i) { e.render(0.03); up.push(told(e)[5]); } assert(Math.max(...up) > 1, up.join(' ')); assert.equal(up.at(-1), 0); });
test('a slit takes its bottom and leaves a flap', async () => { const whole = await play(), slit = await play({}, [['slit', 50, 0]]); assert(level(slit.L) < level(whole.L) - 5); assert(band(slit.L, 2000) - band(slit.L, 80) > band(whole.L, 2000) - band(whole.L, 80) + 6); });
// ---- it hears
const into = async (secs, more = {}) => { const s = table([['in', -80, 0], ['kick', 0, 0, more], ['out', 80, 0]], [[0, 0, 1, 0, 100, 0], [1, 0, 2, 0, 100, 0]], { from: 'TRACK', chosen: 0 }), e = await start(s, { notes: [[0, 30, 4, 110]] }); return e.render(secs); };
test('what is led into it moves its skins, and they go on when it has stopped', async () => { const b = await into(1.2, { PILLOW: 0, FRONT: 100 }); assert(at(b, 0.1, 0.5) > -60, 'it answers ' + at(b, 0.1, 0.5)); assert(at(b, 0.6, 0.7) > at(b, 0.1, 0.5) - 30, 'and rings on ' + at(b, 0.6, 0.7)); assert(peak(b) < 1); });
// ---- struck by others
const kicked = async (set, turn, x, y, secs = 3, kind = 'boot') => { const K = T.kind(kind), s = T.state({ ...table([['kick', 0, 0], ['out', 120, 0], [kind, x, y, Object.fromEntries(Object.entries({ NOISE: 0, EVERY: 0, LOOSE: 0, ...set }).map(([id, v]) => [id, T.asked(T.dial(K, id), v)])), turn]], [[0, 0, 1, 0, 100, 0]]), from: 'KEYS', chosen: 0 }), e = await start(s, { note: null }); return [e, e.render(secs)]; };
test('a boot in its skin is a stroke, and in time what it kicks goes through', async () => {
  const [e, b] = await kicked({ FORCE: 900, REACH: 60 }, 270, 7, 56, 6); assert(peak(b) > 0.1, 'heard ' + peak(b)); for (let i = 0; i < 12 && !told(e)[11]; ++i) e.render(3); assert(told(e)[11] >= 3, 'torn ' + told(e)[11]);
  e.render(1); e.call('noteOn', 0, 36, 100); const torn = e.render(0.5); assert(band(torn.L, 80) < band((await play()).L, 80) - 2, 'and it has lost its bottom');
});
test('a boot in its side is a knock on wood, and no kick', async () => { const [e, b] = await kicked({ FORCE: 900, REACH: 60 }, 180, 66, -7, 4); assert(peak(b) > 0.02); assert.equal(told(e)[11], 0); assert(told(e)[2] > 0.69 && told(e)[2] < 0.71, 'no stroke fell'); });
// ---- the look
test('the beater is on the skin when it struck, held there, and off it when it is let go', async () => {
  const { drawn, Stand } = await import('./drawn.mjs'), says = (hits, held) => [hits, 1, 0.8, 0, held, 0, 0, 0, 0, 0, 0, 0], face = l => Math.min(...l.find(p => p.name === 'felt').points.map(p => p[2]));
  for (const PLACE of [0, 50, 100]) { const keep = { hits: 0 }; const q = face(drawn('kick', { set: { PLACE }, told: says(1, 0), keep })); assert(Math.abs(q - Stand.LOOKS.kick.HALF) < 0.35, `at ${PLACE} its face is at ${q}`); keep.since = 5; assert(Math.abs(face(drawn('kick', { set: { PLACE }, told: says(1, 1), keep })) - 18) < 0.35, 'held'); assert(face(drawn('kick', { set: { PLACE }, told: says(1, 0), keep })) > 19, 'and off'); }
});
test('nothing lies in the skin that is not there, and the pillow is out on the floor or in the shell', async () => {
  const { drawn } = await import('./drawn.mjs'), has = (o, n) => drawn('kick', o).filter(p => p.name === n), z = l => l.flatMap(p => p.points.map(q => q[2]));
  assert.equal(has({ set: { FRONT: 0 } }, 'whole').length + has({ set: { FRONT: 0 } }, 'holed').length, 0); assert.equal(has({ set: { PILLOW: 100 } }, 'lump').length, 0); assert(Math.max(...z(has({ set: { PILLOW: 100 } }, 'pillow'))) < 18.2 && Math.min(...z(has({ set: { PILLOW: 100 } }, 'pillow'))) > -18.2); assert(Math.max(...z(has({ set: { PILLOW: 0 } }, 'lump'))) < -18);
});
void change;
