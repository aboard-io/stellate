// The rubbed drum (ui/table/things/rubdrum, src/stellate88/table/Rubdrum.h).
//   node tests/table/rubdrum.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, peak, rms, engine, T, SR } from './harness.mjs';

standard('rubdrum', { note: null, silent: {} });

const K = T.kind('rubdrum'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
/** a silent drive, and one of these in its teeth */
const one = (o = {}, more = {}) => { const s = table([['mainspring', 0, 0, { TICK: 0, BEAT: 0 }]], [], { bars: 8 }); let t = T.acts.add(s, { kind: 'rubdrum', x: 5.8 + T.rim({ slot: 1, kind: 'rubdrum', set: {} }), y: 0 }); for (const [key, x] of Object.entries(o)) t = T.acts.set(t, { slot: 1, key, value: v(key, x) }); return T.state({ ...t, things: t.things.map(q => (q.slot === 1 ? { ...q, ...more } : q)) }); };
const hits = async (s, to = 16, slot = 1, bpm = 120) => { const e = await engine(), l = e.call('tabletopHits', T.spec(s, { bpm }), slot, 0, to, bpm, -1), out = []; for (let i = 0; i < l.length; i += 3) out.push([l[i], l[i + 1], l[i + 2]]); return out.filter(q => q[0] < to - 0.01); };
const near = (a, b, by = 0.03) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < by);

/** how high it sings: the strongest pitch between two bounds, by its own likeness a while later */
const sings = (b, from, to) => { let best = 0, at = 0; const a = b.L.slice(from * SR, to * SR); for (let lag = 60; lag < 420; ++lag) { let s = 0, e = 1e-9; for (let i = 0; i < a.length - 420; i += 2) { s += a[i] * a[i + lag]; e += a[i + lag] ** 2; } const r = s / Math.sqrt(e); if (r > best * 1.02) { best = r; at = lag; } } return SR / at; };
test('it speaks while the cloth moves, and higher when the thumb presses', async () => {
  const go = async THUMB => { const e = await start(one({ THUMB, LAUGHS: 0, COUNT: 16 })); const b = e.render(1.2); assert(peak(b) > 0.03 && peak(b) < 1.5, String(peak(b))); return sings(b, 0.1, 0.35); }, lo = await go(0), hi = await go(12); assert(hi > lo * 1.6 && hi < lo * 2.4, `${lo} ${hi}`);
});
test('cloth off, no sound; standing still, no sound', async () => { assert.equal(peak((await start(one({ TOUCHES: 0 }))).render(1)), 0); assert(peak((await start(table([['rubdrum', 0, 0, {}]]))).render(1)) < 1e-6); });
void [hits, near];
