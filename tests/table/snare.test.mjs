// The snare drum and what is laid on its skin (ui/table/things/snare, src/stellate88/table/Snare.h).
//   node tests/table/snare.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, change, peak, rms, db, SR, instrument } from './harness.mjs';

standard('snare', { note: 38, silent: {}, air: true, edge: 12 });
const snare = instrument('snare'), play = async (o, lies, n = 38, notes = [[0, n, 4]], secs = 0.6) => (await start(snare(o, lies), { notes })).render(secs), at = (b, from, to) => db(rms(b, from * SR, to * SR));
/** how high its coins are, cm */ const flight = e => Array.from(e.status().tabletop.more).slice(26, 38).map(v => v / 10);
const top = (o, lo = 60, hi = 900) => { let best = 0, hz = 0; const z = Math.floor(0.12 * SR); for (let f = lo; f < hi; f += 4) { let r = 0, i = 0; for (let n = 0; n < z; ++n) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / z), p = 2 * Math.PI * f * n / SR; r += o.L[n] * w * Math.cos(p); i += o.L[n] * w * Math.sin(p); } const v = Math.hypot(r, i); if (v > best) { best = v; hz = f; } } return hz; };
const highs = o => { let d = 0, s = 0; for (let n = 1; n < 0.12 * SR; ++n) { d += (o.L[n] - o.L[n - 1]) ** 2; s += o.L[n] ** 2; } return 10 * Math.log10(d / s); };

test('the wires are most of what is high', async () => { const on = highs(await play({})), off = highs(await play({ LEVER: 0 })); assert(on > off + 5, `${on} ${off}`); });
test('a tighter skin is higher, and what lies on it brings it down', async () => {
  const wood = { LEVER: 0 }, plain = top(await play(wood)), slack = top(await play({ LEVER: 0, TIGHT: -14 })), low = o => { let a = 0, c = 0; const z = Math.floor(0.12 * SR); for (let f = 40; f < 400; f += 6) { let r = 0, i = 0; for (let n = 0; n < z; ++n) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / z), p = 2 * Math.PI * f * n / SR; r += o.L[n] * w * Math.cos(p); i += o.L[n] * w * Math.sin(p); } a += r * r + i * i; c += (r * r + i * i) * f; } return c / a; }, whole = low(await play(wood)), water = low(await play(wood, [['water', 40, 0]])); assert(slack < plain * 0.75, `${plain} ${slack}`); assert(water < whole * 0.85, `water ${water} ${whole}`);
});
test('a coin holds what it lies on: much in the middle, little at the rim', async () => { const o = { LEVER: 0 }, plain = peak(await play(o)), middle = peak(await play(o, [['coin', 40, 0]])), rim = peak(await play(o, [['coin', 40, 95]])); assert(middle < 0.8 * plain && rim > 0.85 * plain, `${plain} ${middle} ${rim}`); });
test('a coin jumps, falls and bounces', async () => {
  const e = await start(snare({}, [['coin', 10, 20]]), { notes: [[0, 38, 2]] }), up = []; for (let i = 0; i < 40; ++i) { e.render(0.03); up.push(flight(e)[0]); }
  assert(Math.max(...up) > 2, up.join(' ')); assert.equal(up.at(-1), 0); let hops = 0; for (let i = 1; i < up.length; ++i) if (up[i] > up[i - 1] && (i < 2 || up[i - 1] <= up[i - 2])) ++hops; assert(hops >= 2, 'hops ' + hops);
});
test('a slit takes its ring', async () => { const whole = at(await play({ LEVER: 0 }), 0.03, 0.1), slit = at(await play({ LEVER: 0 }, [['slit', 34, 0]]), 0.03, 0.1); assert(slit < whole - 8, `${whole} ${slit}`); });
test('held, it rolls; and C sharp is the rim', async () => { const roll = await play({ ROLL: 80 }, [], 38, [[0, 38, 12]], 1.2), once = await play({}, [], 38, [[0, 38, 12]], 1.2); assert(at(roll, 0.6, 1.1) > at(once, 0.6, 1.1) + 15); assert(top(await play({}, [], 37)) > 600); });
// ---- the hands
const told = e => e.status().tabletop.things[0].slice(3), band = (x, f, n) => { const w = 2 * Math.PI * f / SR, al = Math.sin(w) / 2.8, a0 = 1 + al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0, e = 0; for (let i = 0; i < n; ++i) { const y = (al * (x[i] - x2) + 2 * Math.cos(w) * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; e += y * y; } return 10 * Math.log10(e / n + 1e-12); };
test('no two loud strokes are the same: in their sound more than in how loud they are', async () => {
  const e = await start(snare({}), { note: null }), F = [220, 900, 3500, 9000], rows = []; for (let k = 0; k < 10; ++k) { e.call('noteOn', 0, 38, 120); const b = e.render(0.4); rows.push(F.map(f => band(b.L, f, 0.12 * SR | 0))); e.call('noteOff', 0, 38); e.render(0.05); }
  const sd = l => { const m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length); };
  for (let i = 0; i < F.length; ++i) { const v = sd(rows.map(r => r[i])); assert(v > 0.6 && v < 2.6, `${F[i]} Hz: ${v} dB`); } const tone = sd(rows.map(r => r[2] - r[0])); assert(tone > 0.8, 'and the high against the low ' + tone);
});
const strokes = async (ROLL, secs = 1.4, n = 38) => { const e = await start(snare({ ROLL }), { note: null }), l = []; e.call('noteOn', 0, n, 90); let was = [0, 0]; for (let i = 0; i * 64 < secs * SR; ++i) { e.render(64 / SR); const t = told(e), now = [t[0], t[10]]; for (const h of [0, 1]) if (now[h] !== was[h]) l.push({ at: i * 64 / SR, h, how: t[2] }); was = now; } return l; };
test('a roll is made of bounces: a hand drops its stick, and each time it comes back sooner and softer; then the other hand', async () => {
  const l = await strokes(70); assert(l.length > 22, l.length); const right = l.filter(q => q.h === 1); let runs = 0, i = 0; while (i + 3 < right.length) { const g = [1, 2, 3].map(k => right[i + k].at - right[i + k - 1].at), f = [0, 1, 2, 3].map(k => right[i + k].how); if (g[0] > g[1] && g[1] >= g[2] - 0.003 && f[0] > f[1] && f[1] > f[2]) { ++runs; i += 3; } else ++i; } assert(runs >= 3, 'runs ' + runs + ' ' + JSON.stringify(right.slice(0, 9)));
  const one = await strokes(8, 2); assert(one.every((q, k) => !k || q.h !== one[k - 1].h), 'low, it is one stroke from each hand'); assert(one.length > 6 && one.length < 13, one.length);
});
test('a roll over the rim is the left hand alone, for no other stick can lie there', async () => { const l = await strokes(70, 1.4, 37); assert(l.length > 8, l.length); assert(l.every(q => q.h === 0), 'hands ' + l.map(q => q.h).join('')); });
test('one that is soft is the left hand, two together are two hands, and C sharp is laid by the left', async () => {
  const go = async notes => { const e = await start(snare({}), { note: null }); for (const [n, v] of notes) e.call('noteOn', 0, n, v); e.render(0.05); const t = told(e); return [t[0], t[10]]; };
  assert.deepEqual(await go([[38, 110]]), [0, 1]); assert.deepEqual(await go([[38, 30]]), [1, 0]); assert.deepEqual(await go([[38, 110], [40, 100]]), [1, 1]); assert.deepEqual(await go([[37, 110]]), [1, 0]);
});
// ---- the look
const looks = async (list, set = {}) => { const { drawn } = await import('./drawn.mjs'); void drawn; const { Stand, T } = await import('./drawn.mjs'), L = Stand.LOOKS.snare, K = Stand.K, made = L.shapes(K), k = T.kind('snare'), keep = {}; let out;
  const at = id => set[id] ?? T.dial(k, id).rest, move = (M, o) => { M = K.mul(M, K.at(o.x || 0, o.y || 0, o.z || 0)); if (o.turn) M = K.mul(M, K.turn(o.turn)); if (o.tip) M = K.mul(M, K.tip(o.tip)); return o.roll ? K.mul(M, K.roll(o.roll)) : M; };
  const P = { M: K.at(), light() {}, in(o, f) { const was = P.M; P.M = move(was, o); f(); P.M = was; }, part(name, m, c, o = {}) { const M = move(P.M, o), v = made[name].v, points = []; for (let i = 0; i < v.length; i += 8) points.push([0, 1, 2].map(e => M[e] * v[i] + M[4 + e] * v[i + 1] + M[8 + e] * v[i + 2] + M[12 + e])); out.push({ name, points }); } };
  for (const told of list) { out = []; L.draw(P, { made: () => 'beech', v: at, at, told, eased: i => told[i] || 0, still: false, keep, dt: 1 / 60, secs: 1, lies: [], dice: () => 0.5 }); } return n => out.filter(p => p.name === n).map(p => p.points); };
const says = (left, right, how, side, place) => [left, 1, how, side, 0, 0, 0, 0, 0, 0, right, place], low = l => l.reduce((a, b) => (b[1] < a[1] ? b : a));
test('a stick is down on the skin when it strikes, at the place that was struck, and comes up from it', async () => {
  for (const place of [0, 0.25, 0.6, 1]) { const hit = await looks([says(0, 0, 0.5, 0, 0.2), says(0, 1, 0.9, 0, place)]), [left, right] = hit('stick').map(low); assert(Math.abs(right[1] - 72) < 0.06, `at ${place} its tip is at ${right[1]}`); assert(Math.hypot(right[0], right[2]) < 17.6); assert(left[1] > 74, 'the other one waits over it'); }
  const later = await looks([says(0, 0, 0.5, 0, 0.2), ...Array(14).fill(says(0, 1, 0.9, 0, 0.25))]); assert(low(later('stick')[1])[1] > 76);
});
test('one stick flies up while the other stays at the rim', async () => {
  const rim = says(1, 0, .95, 1, .7);
  const sticks = async bounce => (await looks([says(0, 0, .5, 0, .2),
    [...rim, bounce]]))('stick').map(points => Math.max(...points.map(p => p[1])));
  const rest = await sticks(0), up = await sticks(.85);
  assert.deepEqual(up[0], rest[0]);
  assert(up[1] > rest[1] + 4, JSON.stringify({ rest, up }));
});
test('the side stick lies across: its tip on the skin, its shaft on the hoop', async () => {
  const l = (await looks([says(0, 0, 0.5, 0, 0.2), says(1, 0, 0.9, 1, 1)]))('stick')[0], inside = l.filter(p => Math.hypot(p[0], p[2]) < 12), on = l.filter(p => Math.abs(Math.hypot(p[0], p[2]) - 18.2) < 3), end = low(inside); assert(Math.abs(end[1] - 72) < 0.15, 'its tip ' + end[1]);
  const { Stand } = await import('./drawn.mjs'), q = Stand.LOOKS.snare.laid(0), mid = q.to(q.l); assert(Math.abs(Math.hypot(mid[0], mid[2]) - 18.2) < 0.01); assert(Math.abs(mid[1] - 0.74 - 72.55) < 0.05); assert(on.length > 0 || l.some(p => Math.hypot(p[0], p[2]) > 22), 'and past it, to the hand');
});
test('the wires go from the throw-off to the plate opposite, against the lower skin; thrown off, they hang', async () => {
  const mean = l => [0, 1, 2].map(k => l.reduce((a, p) => a + p[k], 0) / l.length), on = await looks([[]]), lever = mean(on('lever')[0]), butt = mean(on('butt')[0]), wires = on('wires')[0], far = wires.reduce((a, p) => (p[2] > a[2] ? p : a));
  assert(Math.abs(Math.atan2(lever[2], lever[0]) - Math.atan2(-butt[2], -butt[0])) < 0.05, 'one line'); assert(lever[0] * far[0] > 0 && lever[2] * far[2] > 0); const top = Math.max(...wires.map(p => p[1])); assert(Math.abs(top - Math.min(...on('under')[0].map(p => p[1]))) < 0.1, 'against the skin ' + top); assert(Math.max(...(await looks([[]], { LEVER: 0 }))('wires')[0].map(p => p[1])) < top - 0.5); assert.equal(on('strap').length, 2);
});
// ---- what lies on it
test('the seventh thing laid on it counts as much as the first', async () => {
  const six = Array.from({ length: 6 }, (_, i) => ['coin', 2, 90 + i]), go = async big => { const e = await start(snare({ LEVER: 0 }, [...six, ['slit', 1, 20]]), { note: null }); e.call('noteOn', 0, 38, 100); e.render(1.5); if (big) change(e, snare({ LEVER: 0 }, [...six, ['slit', 34, 20]])); e.call('noteOff', 0, 38); e.call('noteOn', 0, 38, 100); return at(e.render(0.4), 0.03, 0.1); };
  const light = await go(false), heavy = await go(true); assert(heavy < light - 5, `${light} ${heavy}`);
});
test('a coin in the air is not carried: the skin goes up when it has left', async () => {
  const hz = async lies => { const e = await start(snare({ LEVER: 0, RING: 100 }, lies), { note: null }); e.call('noteOn', 0, 38, 127); const b = e.render(0.12); return [top(b, 100, 400), flight(e)[0]]; };
  const [bare] = await hz([]), [flown, up] = await hz([['coin', 4, 0]]); assert(up > 0.5, 'it flies ' + up); assert(Math.abs(flown - bare) < bare * 0.06, `${bare} ${flown}`);
});
test('a coin that is taken away does not give its flight to the next', async () => {
  const e = await start(snare({}, [['coin', 3, 5], ['coin', 40, 95]]), { note: null }); e.call('noteOn', 0, 38, 127); e.render(0.06); const was = flight(e); assert(was[0] > was[1] + 1, was.slice(0, 2).join()); change(e, snare({}, [['coin', 40, 95]])); e.render(0.002); assert(Math.abs(flight(e)[0] - was[1]) < 1, `${was[1]} ${flight(e)[0]}`);
});
test('twelve coins jump, each as high as it is told, and each is drawn there', async () => {
  const lies = Array.from({ length: 12 }, (_, i) => ['coin', 2 + i, 8 * i]), e = await start(snare({}, lies), { note: null }); e.call('noteOn', 0, 38, 127); e.render(0.05); const up = flight(e); assert(up.every(v => v > 0.3), 'up ' + up);
  const { drawn } = await import('./drawn.mjs'), coins = more => drawn('snare', { lies, more, told: Array(12).fill(0) }).filter(p => p.name === 'coin').map(p => Math.min(...p.points.map(q => q[1]))), rest = coins([]), one = coins(Object.assign(Array(37).fill(0), { 36: 40 }));
  assert.equal(one.length, 12); assert(one[11] > rest[11] + 2.5, `the twelfth ${rest[11]} ${one[11]}`); assert(Math.abs(one[4] - rest[4]) < 1e-6);
});
test('a finger strikes the skin where it lies: every place is near a grip that is as far from the middle', async () => {
  const { Stand } = await import('./drawn.mjs'), g = Stand.LOOKS.snare.grips({ v: () => 50, at: () => 50, lies: [] }).filter(q => q.part === 0);
  for (let i = 0; i < 200; ++i) { const r = Math.sqrt((i + 0.5) / 200) * 16.8, a = i * 2.4, x = r * Math.cos(a), z = r * Math.sin(a), d = q => Math.hypot(q.at[0] - x, q.at[2] - z), n = g.reduce((p, q) => (d(q) < d(p) ? q : p)); assert(d(n) < 5.4, `${d(n)} cm from any at ${r}`); assert(Math.abs(n.along * 17.8 - r) < 4, `at ${r} it is struck at ${n.along * 17.8}`); }
});
test('the lugs stand square to the shell, and a wire is wound', async () => {
  const { drawn } = await import('./drawn.mjs'), all = drawn('snare'), p = all.find(q => q.name === 'lugs').points, one = p.length / 8; for (let i = 0; i < 8; ++i) { const a = Math.PI / 8 * (1 + 2 * i), u = p.slice(i * one, (i + 1) * one).map(q => -q[0] * Math.sin(a) + q[2] * Math.cos(a)); assert(Math.max(...u) - Math.min(...u) < 1.75, `lug ${i} is ${Math.max(...u) - Math.min(...u)} wide`); }
  const w = drawn('snare').find(q => q.name === 'wires').points.slice(0, 4 * 58 * 3); // (the first wire from its one end: its middle line goes round, and is never all to one side)
  const ys = w.map(q => q[1]); assert(new Set(ys.map(v => v.toFixed(3))).size > 6, 'round it goes');
});
// ---- ruined and tuned (docs/TABLE-THINGS.md, "A blow")
const byIt = async (kind, x, y, turn, set, LEVER = 0) => {
  const { T, table } = await import('./harness.mjs'), k = T.kind(kind), s = T.state({ ...table([['snare', 0, 0, { LEVER }], ['out', 80, 0], [kind, x, y, Object.fromEntries(Object.entries({ NOISE: 0, ...set }).map(([id, v]) => [id, T.asked(T.dial(k, id), v)]))]], [[0, 0, 1, 0, 100, 0]]), from: 'KEYS', chosen: 0 });
  return start({ ...s, things: s.things.map(t => (t.kind === kind ? { ...t, turn } : t)) }, { note: null });
};
const more = e => Array.from(e.status().tabletop.more).slice(1, 26), tapped = async e => { e.render(1.2); e.call('noteOn', 0, 38, 90); return top(e.render(0.5)); };
test('a wrench turns the lug that is under it, and the drum goes up', async () => {
  const e = await byIt('tuner', -60, 0, 0, { REACH: 44, TWIST: 3, EACH: 3, EVERY: 0, LOOSE: 0 }), plain = await play({ LEVER: 0 }); let l; for (let i = 0; i < 50; ++i) { e.render(0.1); l = more(e).slice(0, 8); }
  const turned = l.flatMap((v, i) => (v > 128 ? [i] : [])); assert(turned.length > 0 && turned.length < 5, 'lugs ' + l); assert(turned.every(i => [2, 3, 4, 5].includes(i)), 'those on its side ' + turned); const hz = await tapped(e); assert(hz > top(plain) + 6, `${hz} and ${top(plain)}`);
});
test('a blade goes through the skin, and the drum has lost its ring', async () => {
  const e = await byIt('axe', 0, 62, 270, { REACH: 62, FORCE: 200, EVERY: 0, LOOSE: 0 }); let l; for (let i = 0; i < 20; ++i) { e.render(0.1); l = more(e); if (l[8]) break; }
  assert(l[8] >= 1, 'cuts ' + l); assert(l[12] / 5 > 6, `${l[12] / 5} cm long`); 
  const ring = async cut => { const q = cut ? e : await start(snare({ LEVER: 0 }), { note: null }); if (cut) change(q, snare({ LEVER: 0 })); q.render(1.5); q.call('noteOn', 0, 38, 90); return at(q.render(0.3), 0.03, 0.1); }, whole = await ring(false), slit = await ring(true); assert(slit < whole - 4, `${whole} ${slit}`);
});
test('the wires buzz with the skin: the looser, the more; and thrown off they do not', async () => {
  const beats = async WIRES => { const x = (await play({ WIRES })).L, l = []; let a = 0, b = 0, s = 0; for (let i = 0; i < 0.12 * SR; ++i) { a += (x[i] - a) * 0.23; b += (x[i] - a - b) * 0.23; s += (x[i] - a - b) ** 2; if (i % 48 === 47) { if (i > 0.02 * SR) l.push(db(Math.sqrt(s / 48))); s = 0; } } return l.slice(1).reduce((m, v, i) => m + Math.abs(v - l[i]), 0) / l.length; };
  const [loose, half, tight] = [await beats(5), await beats(50), await beats(100)]; assert(loose > half + 1 && half > tight + 0.5 && half > 3, `${loose} ${half} ${tight}`);
});
// ---- it answers what sounds beside it (Wires.h)
const { answers, table, T } = await import('./harness.mjs');
/** what is over f, both ways twice */ const over = (b, f = 2500) => { const k = Math.exp(-2 * Math.PI * f / SR), g = x => { let l = 0; return x.map(v => { l = v + (l - v) * k; return v - l; }); }; return { L: g(g(b.L)), R: g(g(b.R)) }; };
/** a note of half a second beside it, from 0.5 s on; n 56 is one of its own */ const beside = async (set, n = 56, o = {}) => (await answers('snare', { HEARS: 100, ...set }, { at: [-30, 0], notes: [[4, n, 4, 100]], voice: 'SINE', ...o })).render(1.6);
test('played beside, the wires buzz; off, there is only the skin. Tight they need more, loose they go at a whisper', async () => {
  const [on, off, tight, loose] = await Promise.all([{}, { LEVER: 0 }, { WIRES: 100 }, { WIRES: 0 }].map(q => beside(q))), buzz = b => at(over(b), 0.6, 1), hum = b => at(b, 0.6, 1); console.log(`  buzz: on ${buzz(on).toFixed(1)}, off ${buzz(off).toFixed(1)}, tight ${buzz(tight).toFixed(1)}, loose ${buzz(loose).toFixed(1)} dB; hum ${hum(off).toFixed(1)}`);
  assert(buzz(on) > buzz(off) + 25, 'on and off are two things'); assert(hum(off) > -50, 'and off it hums');
  const least = async WIRES => { for (const far of [360, 260, 180, 130, 90, 60, 40]) if (buzz(await beside({ WIRES }, 56, { at: [-far, 0] })) > -75) return far; return 0; }, [l, t] = await Promise.all([least(0), least(100)]); assert(l > t * 2, `loose from ${l} cm, tight from ${t}`);
});
test('the buzz begins after the note and ends a moment after it', async () => {
  const h = over(await beside({})), when = f => { for (let k = 0; k < 1500; ++k) if (at(h, f(k), f(k) + 0.004) > -60) return f(k); return -1; }, first = when(k => 0.49 + k / 1000), last = when(k => 1.59 - k / 1000);
  assert(first > 0.505 && first < 0.6, 'first ' + first); assert(last > 0.99 && last < 1.35, 'last ' + last); assert(at(h, 1.45, 1.6) < -90);
});
test('it goes at the pace of the note, and there is no noise in it', async () => {
  const x = over(await beside({}, 55)).L, hz = 440 * 2 ** ((55 - 69) / 12), n = 0.3 * SR, o = 0.65 * SR; let on = 0, all = 0; // (all of it is overtones of the note, or of its half or third)
  const amp = f => { let r = 0, i = 0; for (let k = 0; k < n; ++k) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / n), p = 2 * Math.PI * f * k / SR; r += x[o + k] * w * Math.cos(p); i += x[o + k] * w * Math.sin(p); } return r * r + i * i; };
  for (let k = 84; k < 180; ++k) { on += amp(hz * k / 6); all += amp(hz * (k + 0.5) / 6); } assert(on > all * 4, `${on} beside ${all}`);
});
test('what fits its skins is answered most, and drawn higher they fit other notes', async () => {
  const go = async TIGHT => { const l = await Promise.all([50, 53, 56, 59, 62, 65, 68, 71, 74].map(async n => at(await beside({ LEVER: 0, TIGHT }, n), 0.75, 1))); return { l, best: 50 + 3 * l.indexOf(Math.max(...l)), wide: Math.max(...l) - Math.min(...l) }; };
  const [mid, high] = await Promise.all([go(50), go(80)]); assert(mid.wide > 12, mid.l.join(' ')); assert(high.best > mid.best + 3, `${mid.best} ${high.best}`);
});
test('the notes of what plays into the table do not strike it, and with only the keys they do', async () => {
  const go = async from => { const e = await start(T.state({ ...table([['in', -60, 0], ['snare', 0, 0, { HEARS: 0 }], ['out', 60, 0]], [[0, 0, 1, 0], [1, 0, 2, 0]]), from, chosen: 1 }), { note: null }); e.call('noteOn', 0, 38, 100); return peak(e.render(0.3)); };
  assert(await go('TRACK') < 1e-5); assert(await go('KEYS') > 0.05);
});
test('the lever: a hand on it, or a held D sharp, and the wires are seen to drop', async () => {
  const e = await start(snare({}), { note: null }), up = () => told(e)[4]; e.render(0.2); assert.equal(up(), 1); e.call('noteOn', 0, 39, 100); e.render(0.02); assert(up() < 1 && up() > 0, 'on its way ' + up()); e.render(0.1); assert.equal(up(), 0); assert.equal(told(e)[10] + told(e)[0], 0, 'no stick'); e.call('noteOff', 0, 39); e.render(0.1); assert.equal(up(), 1);
  const { drawn } = await import('./drawn.mjs'), low = v => Math.min(...drawn('snare', { told: [0, 0, 0, 0, v, 0, 0, 0, 0, 0, 0, 0] }).find(p => p.name === 'wires').points.map(p => p[1])), lever = v => Math.max(...drawn('snare', { told: [0, 0, 0, 0, v, 0, 0, 0, 0, 0, 0, 0] }).find(p => p.name === 'lever').points.map(p => p[1]));
  assert(low(0) < low(1) - 0.7); assert(lever(0) < lever(1) - 2);
});
