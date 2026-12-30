// The electric clavichord with its lid off (ui/table/things/clavkeys, src/stellate88/table/Clavkeys.h; its strings: src/stellate88/StruckKeys.cpp).
//   node tests/table/clavkeys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { standard, start, table, change, rms, peak, same, SR, tosses } from './harness.mjs';

import {T} from './keys-harness.mjs';
/** @typedef {{L:Float32Array,R:Float32Array}} Stereo */
/** @typedef {[number,number,number]} Point */
/** @typedef {{name:string,points:Point[]}} Part */
/** @template A @param {A|undefined|null} value @returns {A} */
function found(value) { assert(value != null); return value; }
standard('clavkeys', { note: 48, silent: {}, near: 6e-6, air: true });
const K = T.kind('clavkeys'), at = (set = {}, /** @type {unknown[]} */ more = []) => T.state({ ...table([['clavkeys', 0, 0, set], ['out', 80, 0], ...more], [[0, 0, 1, 0, 100, 0]]), from: 'KEYS', chosen: 0 });
const hand = (/** @type {Awaited<ReturnType<typeof start>>} */ e, /** @type {string} */ what, /** @type {number} */ key, /** @type {number} */ along, /** @type {number} */ how) => e.call('tabletopHand', 0, 0, 0, what, key, along, how), more = /** @returns {number[]} */ (/** @type {Awaited<ReturnType<typeof start>>} */ e) => Array.from(e.status().tabletop.more).slice(1, 61), down = (/** @type {Awaited<ReturnType<typeof start>>} */ e) => more(e).flatMap((b, i) => (b & 64 ? [29 + i] : []));
const db = (/** @type {Stereo} */ x, /** @type {number} */ a, /** @type {number} */ b) => 20 * Math.log10(rms(x, Math.round(a * SR), Math.round(b * SR)) + 1e-9), over = (/** @type {Stereo} */ x, /** @type {number} */ f) => { const k = Math.exp(-2 * Math.PI * f / SR), L = new Float32Array(x.L.length); let l = 0; for (let i = 0; i < L.length; ++i) { l = found(x.L[i]) + (l - found(x.L[i])) * k; L[i] = found(x.L[i]) - l; } return db({ L, R: L }, 0.02, 0.4) - db(x, 0.02, 0.4); };
/** how much of one pitch there is */
const much = (/** @type {Stereo} */ x, /** @type {number} */ hz, /** @type {number} */ a, /** @type {number} */ b) => { let c = 0, s = 0; for (let i = Math.round(a * SR); i < b * SR; ++i) { c += found(x.L[i]) * Math.cos(2 * Math.PI * hz * i / SR); s += found(x.L[i]) * Math.sin(2 * Math.PI * hz * i / SR); } return Math.hypot(c, s); }, hz = (/** @type {number} */ n) => 440 * 2 ** ((n - 69) / 12);
const played = async (set = {}, n = 48, v = 100, secs = 1) => { const e = await start(at(set), { note: null }); e.call('noteOn', 0, n, v); return e.render(secs); };

test('its sixty keys are the sixty notes it has, in tune, and the key that is played goes down', async () => {
  for (const n of [29, 53, 88]) { const e = await start(at(), { note: null }); e.call('noteOn', 0, n, 100); const b = e.render(0.6); const h = Math.ceil(170 / hz(n)) * hz(n); assert(much(b, h, 0.1, 0.5) > much(b, h * 1.04, 0.1, 0.5) * 3, 'note ' + n); assert.deepEqual(down(e), [n]); e.call('noteOff', 0, n); e.render(0.1); assert.deepEqual(down(e), []); }
  const e = await start(at(), { note: null }); e.call('noteOn', 0, 28, 100); e.call('noteOn', 0, 89, 100); assert(peak(e.render(0.3)) < 1e-4, 'no such keys');
});
test('the track plays it, and its keys move', async () => { const e = await start(at(), { notes: [[0, 40, 2], [4, 52, 2], [4, 59, 2]] }); e.render(0.1); assert.deepEqual(down(e), [40]); e.render(0.5); assert.deepEqual(down(e), [52, 59]); });
test('the key let go, the yarn stops the string', async () => { const e = await start(at(), { note: null }); e.call('noteOn', 0, 45, 100); const a = db(e.render(0.4), 0.2, 0.4); e.call('noteOff', 0, 45); assert(db(e.render(0.6), 0.3, 0.5) < a - 60); });
test('its switches: four for the tone, silent with all of them up, and two for the pickups', async () => {
  const none = { SOFT: 0, MEDIUM: 0, TREBLE: 0, BRILLIANT: 0 }, only = []; for (const id of Object.keys(none)) only.push(over(await played({ ...none, [id]: 100 }), 1500)); for (let i = 1; i < 4; ++i) assert(found(only[i]) > found(only[i - 1]) + 1, only.map(x => x.toFixed(1)).join(' '));
  assert(peak(await played(none)) < 1e-4); const p = []; for (const [BOTH, OTHER] of /** @type {const} */ ([[0, 0], [0, 100], [100, 0], [100, 100]])) p.push(await played({ BOTH, OTHER }, 53)); for (let i = 0; i < 4; ++i) for (let j = 0; j < i; ++j) { let d = 0; for (let k = 0; k < SR / 2; ++k) d = Math.max(d, Math.abs(found(found(p[i]).L[k]) - found(found(p[j]).L[k]))); assert(d > 0.01, `${i} and ${j}`); }
});
test('the mute slides in while a string rings, and it is shorter', async () => { const e = await start(at(), { note: null }), f = await start(at(), { note: null }); for (const q of [e, f]) { q.call('noteOn', 0, 41, 100); q.render(0.2); } change(e, at({ MUTE: 80 })); assert(db(e.render(0.8), 0.4, 0.7) < db(f.render(0.8), 0.4, 0.7) - 25); });
test('a finger plucks a string: it rings if its key is down, and is a short knock if the yarn has it', async () => {
  const e = await start(at(), { note: null }); e.render(0.1); assert.equal(hand(e, 'PLUCK', 45, 0.3, 0.7), true); const shut = e.render(0.8); assert(db(shut, 0, 0.05) > -45, 'heard'); assert(db(shut, 0.4, 0.7) < -80, 'and gone');
  const f = await start(at(), { note: null }); f.call('noteOn', 0, 45, 60); f.render(0.5); hand(f, 'PLUCK', 45, 0.3, 0.7); assert(db(f.render(0.8), 0.4, 0.7) > -50, 'it rings on');
});
test('a finger that rests on a string stops it, until it is lifted', async () => { const go = async (/** @type {boolean} */ press) => { const e = await start(at(), { note: null }); e.render(0.05); if (press) hand(e, 'FINGER', 45, 0.5, 0.6); e.render(0.05); if (press) assert(found(more(e)[16]) & 128); e.call('noteOn', 0, 45, 100); return db(e.render(0.6), 0.3, 0.5); }; assert(await go(true) < await go(false) - 25); });
test('things that fall on it: a ball is heard and seen on the key where it lands; a blow on the case shakes what rings, and how hard is told', async () => {
  // (a ball is dropped on its keys, seventy centimetres up: 60 g, at the end of a fall of half a metre)
  const e = await start(at(), { note: null }), [x, , z] = (await import('./drawn.mjs')).Stand.LOOKS.clavkeys.spot('key', 60), hit = new Set(); e.render(0.05); assert(tosses(e, 'ball', [x, z, 120]));
  let most = 0; for (let i = 0; i < 20; ++i) { most = Math.max(most, peak(e.render(0.03))); more(e).forEach((b, n) => { if (b & 127) hit.add(29 + n); }); } assert(most > 0.01, 'heard ' + most); assert.deepEqual([...hit], [60]);
  const blow = async (/** @type {number} */ how) => { const q = await start(at(), { note: null }); q.render(0.1); assert.equal(hand(q, 'HIT', 0, 0.5, how), true); return rms(q.render(0.4)); }, a = await blow(0.3), b = await blow(1); assert(a > 1e-5 && b > 1.5 * a, `${a} ${b}`);
});
test('from its keys it is the same to the last bit in blocks of any size', async () => { const o = { set: { MUTE: 20, TIP: 90, BOTH: 100 } }, go = async (/** @type {number[]} */ b) => (await start(at(o.set), { notes: [[0, 40, 64], [0, 47, 64], [0, 52, 64], [0, 64, 64, 127]] })).render(2, b); const a = await go([128]); same(a, await go([32])); same(a, await go([128, 32, 256, 16])); });
test('a key held until its string has died comes up when it is let go, with the song standing still', async () => {
  for (const [kind, set, low, secs] of /** @type {const} */ ([['clavkeys', { MUTE: 60 }, 29, 6], ['piano', {}, 21, 40]])) {
    const t = T.state({ ...table([[kind, 0, 0, set], ['out', 80, 0]], [[0, 0, 1, 0, 100, 0]]), from: 'KEYS', chosen: 0 }), e = await start(t, { note: null, playing: false }), n = kind === 'piano' ? 84 : 64, down = () => e.status().tabletop.more[1 + n - low] & 64;
    e.call('liveNoteOn', 0, n, 100); e.render(secs); assert(down(), kind + ' is held'); e.call('liveNoteOff', 0, n); e.render(0.5); assert(!down(), kind + ' is let go');
  }
});
test('the look has the measures that the engine has, and the tips reach the anvil', async () => {
  const read = (/** @type {string} */ f) => readFileSync(new URL('../../' + f, import.meta.url), 'utf8'), cc = read('src/stellate88/ClavHarp.h') + read('src/stellate88/table/Clavkeys.h'), js = read('ui/table/things/clavkeys/look.js'), num = (/** @type {string} */ s, /** @type {string} */ k) => Number(found(new RegExp('\\b' + k + ' = (-?[\\d.]+)').exec(s))[1]);
  for (const k of ['FRONT', 'BACK', 'HINGE', 'OVER', 'TOP', 'LOW', 'APART', 'LONG', 'SHORT', 'STEEP', 'LESS']) assert.equal(num(cc, k), num(js, k), k); assert.equal(num(cc, 'ANVIL'), num(js, 'ANVIL')); assert.equal(K.strings.join(), '29,88');
  const { Stand } = await import('./drawn.mjs'), L = Stand.LOOKS.clavkeys; for (let k = 29; k <= 88; ++k) { const [high, comes, seat, wire] = L.tip(k), left = high - comes + seat; assert(high > wire / 2 + 0.03, `${k}: up, it is clear of the string`); assert(Math.abs(left - wire) < 0.003, `${k}: down, ${left} cm are left for a wire of ${wire}`); }
  // no two strings meet, and all of them end inside the case
  for (let k = 29; k <= 88; ++k) { const [x, z] = L.on(k, L.long(k) + 1.7); assert(x < 18.4 && Math.abs(z) < 58, 'string ' + k); if (k > 29) for (let cm = 0; cm < Math.min(L.long(k), L.long(k - 1)); ++cm) { const p = L.on(k - 1, cm), a = L.slant(k); assert((L.across(k) - p[1]) * Math.cos(a) - (-1 - p[0]) * Math.sin(a) > 0.1, `${k - 1} and ${k} at ${cm}`); } }
});
// a mallet of the row that stands before it (Mallets.h) comes down on the key of its note; a wrench turns the pin that is under it (Tuner.h)
const beside = (/** @type {string} */ kind, /** @type {number} */ x, /** @type {number} */ y, /** @type {Record<string, number>} */ set, /** @type {number[][]} */ pins = []) => { const k = T.kind(kind), s = at({}, [[kind, x, y, Object.fromEntries(Object.entries({ NOISE: 0, ...set }).map(([id, v]) => [id, T.asked(T.dial(k, id), v)]))]]); return T.state({ ...s, things: s.things.map(t => (t.kind === kind ? { ...t, pins } : t)) }); };
test('a mallet meets the key that is drawn there, white or black, and no other', async () => {
  for (const [y, OCTAVE, DEGREE, low] of /** @type {const} */ ([[-18, 3, 1, 48], [0, 4, 1, 60], [12, 4, 5, 64]])) for (let i = 0; i < 8; i += y ? 3 : 1) {
    const e = await start(beside('mallets', -45, y, { TEETH: 8, OCTAVE, DEGREE, REACH: 28, FORCE: 200, HEADS: 2 }, [[0, (i + 0.5) / 8 * 100]]), { note: null }), hit = new Set(); for (let n = 0; n < 12; ++n) { e.render(0.03, [64]); for (const q of down(e)) hit.add(q); }
    assert.deepEqual([...hit], [low + i], 'the mallet of ' + (low + i));
  }
});
test('the keys are where they are drawn: the engine and the look have one geometry', async () => {
  const { Stand } = await import('./drawn.mjs'), L = Stand.LOOKS.clavkeys, up = (/** @type {number} */ x, /** @type {number} */ z) => () => [x, z]; const cc = readFileSync(new URL('../../src/stellate88/table/Clavkeys.h', import.meta.url), 'utf8'), list = (/** @type {string} */ n) => found(found(new RegExp(n + '\\[12\\] = \\{([^}]*)').exec(cc))[1]).split(',').map(v => parseFloat(v)), AT = list('AT'), SKEW = list('SKEW');
  for (let k = 29; k <= 88; ++k) { const mine = (Math.floor(k / 12) * 7 + found(AT[k % 12]) - 34 + (L.isBlack(k) ? 0.5 : 0)) * 2.35 + found(SKEW[k % 12]); assert(Math.abs(mine - L.keyAt(k)) < 1e-6, 'key ' + k); const [x, , z] = L.spot('key', k), q = L.touch(up(x, z)); assert.equal(q.key, k, 'a finger on ' + k); assert(q.x === x && q.z === z); }
});
test('a wrench turns the pin that is under it, and finds none on the case or on the strings', async () => {
  const { Stand } = await import('./drawn.mjs'), L = Stand.LOOKS.clavkeys, pin = (/** @type {number} */ k) => L.across(k), y0 = -11.65, k = Array.from({ length: 60 }, (_, i) => 29 + i).reduce((a, b) => (Math.abs(pin(b) - y0) < Math.abs(pin(a) - y0) ? b : a));
  const pitch = async (/** @type {number} */ reach, /** @type {number} */ n) => { const e = await start(beside('tuner', -50, 0, { REACH: reach, TWIST: -3, EACH: 6, EVERY: 0, LOOSE: 0 }), { note: null }); e.render(0.9); e.call('noteOn', 0, n, 100); const b = e.render(0.5); let best = 0, f = 0; for (let c = -900; c <= 100; c += 10) { const h = Math.ceil(170 / hz(n)) * hz(n) * 2 ** (c / 1200), v = much(b, h, 0.05, 0.4); if (v > best) { best = v; f = c; } } return f; };
  assert(await pitch(34.4, k) < -100, `at the pin of ${k}: ${await pitch(34.4, k)} cents`); for (const far of [20, 45, 56]) assert(Math.abs(await pitch(far, k)) <= 10, `reaching ${far}`);
  // (and a string that sounds goes with its pin)
  const e = await start(beside('tuner', -50, 0, { REACH: 34.4, TWIST: -3, EACH: 6, EVERY: 0, LOOSE: 0 }), { note: null }); e.call('noteOn', 0, k, 110); const a = e.render(1.2), f = (/** @type {number} */ c) => much(a, 4 * hz(k) * 2 ** (c / 1200), 0.9, 1.15); assert(f(-300) > 3 * f(0), `held, it goes down: ${f(-300)} ${f(0)}`);
});
test('softly the string keeps its body, hard it does not bark: every setting of the pickups is as loud as the next, and the mute leaves a note', async () => {
  const body = async (/** @type {number} */ v, n = 53) => db(await played({ BOTH: 100, TIP: 30 }, n, v), 0.05, 0.5), a = await body(25), b = await body(100), c = await body(127); assert(b - a < 21 && b - a > 8, `soft ${b - a} dB under`); assert(c - b < 4 && c > b, `hard ${c - b} dB over`);
  for (const n of [36, 53, 70]) { const l = []; for (const [BOTH, OTHER] of /** @type {const} */ ([[0, 0], [0, 100], [100, 0], [100, 100]])) l.push(db(await played({ BOTH, OTHER }, n), 0, 0.4)); assert(Math.max(...l) - Math.min(...l) < 7.5, `${n}: ` + l.map(x => x.toFixed(1))); }
  const m = await played({ MUTE: 100 }, 53); assert(db(m, 0.05, 0.08) > db(m, 0, 0.03) - 24 && db(m, 0.25, 0.4) < db(m, 0, 0.03) - 50, `${db(m, 0, 0.03)} ${db(m, 0.05, 0.08)} ${db(m, 0.25, 0.4)}`);
});
test('more notes than it has voices: none is cut off with a click', async () => {
  const e = await start(at({ TIP: 0, KNOCK: 0 }), { note: null }), edge = (/** @type {Stereo} */ b) => { let d = 0; for (let i = 2; i < b.L.length; ++i) d = Math.max(d, Math.abs(found(b.L[i]) - 2 * found(b.L[i - 1]) + found(b.L[i - 2]))); return d; }; for (let i = 0; i < 14; ++i) e.call('noteOn', 0, 29 + i, 100); e.render(0.3);
  // (a soft high note takes the place of a loud low one: what is heard there is its own beginning, no more)
  e.call('noteOn', 0, 50, 12); const taken = edge(e.render(0.02)); const f = await start(at({ TIP: 0, KNOCK: 0 }), { note: null }); for (let i = 1; i < 14; ++i) f.call('noteOn', 0, 29 + i, 100); f.render(0.3); f.call('noteOn', 0, 50, 12); const free = edge(f.render(0.02)); assert(taken < free * 1.6 + 0.002, `${taken}, with a place free ${free}`);
});
test('drawn: a key that is down has its string on the anvil, the thinnest too; and every string ends on the bridge', async () => {
  const { drawn, Stand } = await import('./drawn.mjs'), L = Stand.LOOKS.clavkeys, up = drawn('clavkeys'), down = drawn('clavkeys', { more: Array(60).fill(64) }), of = (/** @type {Part[]} */ l, /** @type {string} */ n) => l.filter(p => p.name === n).map(p => p.points), top = Math.max(...found(of(up, 'anvil')[0]).map(p => p[1]));
  const at = (/** @type {Point[][]} */ l, /** @type {number} */ i) => Math.min(...found(l[2 * i + 1]).filter(p => p[0] < -0.9).map(p => p[1]));
  for (let i = 0; i < 60; ++i) { assert(at(of(up, 'wire'), i) > top + 0.05, `${29 + i}: up, it is clear`); assert(Math.abs(at(of(down, 'wire'), i) - top) < 0.002, `${29 + i}: down, its lower side is at ${at(of(down, 'wire'), i)}, the anvil at ${top}`); }
  // (a straight bar from the lowest string's end to the highest's)
  const a = L.on(29, L.long(29)), b = L.on(88, L.long(88)), /** @type {[number,number]} */ d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d); for (const p of found(of(up, 'bridge')[0])) assert(Math.abs((p[0] - a[0]) * d[1] - (p[2] - a[1]) * d[0]) / l < 0.6, `the bridge is ${Math.abs((p[0] - a[0]) * d[1] - (p[2] - a[1]) * d[0]) / l} cm off its line`);
});
test('a soft key lets go of its string softly', async () => {
  const go = async (/** @type {number} */ KNOCK) => { const e = await start(at({ KNOCK }), { note: null }); e.call('noteOn', 0, 70, 15); e.render(0.4); e.call('noteOff', 0, 70); return db(e.render(0.05), 0, 0.02); }; const some = await go(50), none = await go(0); assert(some - none < 9, `${some - none} dB of a click`);
});
// ---- it answers what sounds beside it (ClavStrings.h)
const sounded = async (/** @type {boolean} */ keys, /** @type {Record<string, number>} */ set, n = 53) => { const s = table([['clavkeys', 0, 0, { HEARS: 100, ...set }, 270], ['in', -90, 0], ['out', 90, 90], ['fan', 0, -240, { SPEED: 0, AIR: 0 }]], [[0, 0, 2, 0], [1, 0, 2, 0, 0]], { chosen: keys ? 0 : 3 }), e = await start(T.state(s), { notes: [[0, n, 8, 100]], voice: 'SINE' }), b = e.render(1.4); return [db(b, 0.6, 1), db(b, 1.15, 1.35)]; };
test('a string answers where its key is held, or the yarn is off; and only so', async () => {
  const [none, held, off] = await Promise.all([sounded(false, {}), sounded(true, {}), sounded(false, { YARN: 0 })]); console.log(`  in the yarn ${found(none[0]).toFixed(1)}, its key held ${found(held[0]).toFixed(1)}, the yarn off ${found(off[0]).toFixed(1)} dB`);
  assert(found(none[0]) < -100, 'the yarn has it'); assert(found(held[0]) > -50, 'held ' + held); assert(found(held[1]) < -100, 'and let go'); assert(found(off[0]) > -55 && found(off[1]) > -65, 'off, it rings on ' + off);
});
test('with the yarn off a string goes on when its key is let go', async () => {
  const go = async (/** @type {number} */ YARN) => { const e = await start(at({ YARN }), { note: null }); e.call('noteOn', 0, 48, 100); e.render(0.4); e.call('noteOff', 0, 48); return db(e.render(0.8), 0.4, 0.8); }, [on, off] = await Promise.all([go(100), go(0)]); assert(off > on + 30 && off > -60, `${on} ${off}`);
});
test('near its loudspeaker and loud, a held string howls: it grows, stays within bounds, and ends with the key. Far from it, or soft, it dies', async () => {
  const go = async (/** @type {number} */ LOUD, /** @type {number} */ y) => { const e = await start(T.state({ ...table([['clavkeys', 0, 0, { LOUD }, 270], ['out', 0, y]], [[0, 0, 1, 0, 100]]), from: 'KEYS', chosen: 0 }), { note: null }); e.call('noteOn', 0, 48, 100); const l = [], p = []; for (let i = 0; i < 6; ++i) { const b = e.render(1); l.push(db(b, 0, 1)); p.push(peak(b)); } e.call('noteOff', 0, 48); e.render(0.5); return { l, p: Math.max(...p), after: db(e.render(0.3), 0, 0.3) }; };
  const [near, far, soft] = await Promise.all([go(100, 30), go(100, 90), go(50, 30)]); console.log(`  howl ${near.l.map(v => v.toFixed(0)).join(' ')}, far ${far.l.map(v => v.toFixed(0)).join(' ')}`);
  assert(found(near.l[5]) > found(far.l[5]) + 30 && found(near.l[5]) > -25); assert(Math.abs(found(near.l[5]) - found(near.l[4])) < 1, 'it has settled'); assert(near.p < 1.2, 'peak ' + near.p); assert(near.after < -90); assert(found(soft.l[5]) < found(soft.l[0]) - 15);
});
test('the yarn is drawn down off the strings, and its lever over', async () => {
  const { drawn } = await import('./drawn.mjs'), top = (/** @type {string} */ n, /** @type {number} */ YARN, k = 1) => Math.max(...drawn('clavkeys', { set: { YARN } }).find(p => p.name === n).points.map((/** @type {Point} */ p) => found(p[k]))); assert(top('yarn', 0) < top('yarn', 100) - 1.4); assert(top('letgo', 0, 0) > top('letgo', 100, 0) + 1.5);
});
test('with nothing led in it is the same to the last digit in blocks of any size, its loudspeaker near it or not', async () => { const go = async (/** @type {number[]} */ blocks) => (await start(at({ LOUD: 70 }), { note: 48 })).render(1, blocks), a = await go([128]); same(a, await go([64])); same(a, await go([128, 32, 256, 16])); });
