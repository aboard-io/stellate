// The spring drum (ui/table/things/springdrum, src/stellate88/table/Springdrum.h).
//   node tests/table/springdrum.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, peak, rms, engine, T, SR } from './harness.mjs';

standard('springdrum', { note: 48, silent: {}, edge: 40, air: true });

const K = T.kind('springdrum'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));

test('left alone it is silent; let go of, it rumbles for some seconds, and a hand stops it', async () => {
  const s = GRIP => table([['springdrum', 0, 0, { ...set({ GRIP }), PULL: 90 }]]), tail = async GRIP => { const e = await start(s(GRIP)); assert(peak(e.render(0.5)) < 1e-6); change(e, T.acts.set(s(GRIP), { slot: 0, key: 'PULL', value: 5 })); const b = e.render(3); assert(peak(b) > 0.05 && peak(b) < 2, String(peak(b))); return rms(b, 1.2 * SR, 1.8 * SR) / rms(b, 0, 0.4 * SR); };
  const open = await tail(0), held = await tail(90); assert(open > 0.005, String(open)); assert(held < open / 8);
});
test('a shake comes back after the time the wire takes', async () => {
  const s = table([['springdrum', 0, 0, { ...set({ WIRE: 100, LENGTH: 100, GRIP: 0 }), PULL: 60 }]]), e = await start(s); e.render(0.2); change(e, T.acts.set(s, { slot: 0, key: 'PULL', value: 0 })); const b = e.render(1), l = Array.from({ length: 50 }, (_, i) => rms(b, i * 960, i * 960 + 960)); assert(l.some((x, i) => i > 3 && i < 20 && x > 1.2 * l[i - 2]), l.map(x => x.toFixed(3)).join(' '));
});
test('a knock on the table is thunder in it, and not when it does not feel the table', async () => {
  const go = async FEELS => { const s = table([['pendulum', 0, 0, { STRIKES: 100, OTHER: 100, SWING: 100, KEEPS: 0, LENGTH: 20 }], ['springdrum', 45, 0, set({ FEELS })]]), with_ = T.state({ ...s, things: s.things.map(t => (t.slot ? t : { ...t, set: { ...t.set, STRIKES: 92.3 } })) }), e = await start(with_, { notes: null }); e.render(2); return e.status().tabletop.things[1][3]; };
  assert(await go(100) > 0.001); assert.equal(await go(0), 0);
});
void engine;
