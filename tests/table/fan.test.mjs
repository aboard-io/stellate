// The fan (ui/table/things/fan, src/stellate88/table/Fan.h).
//   node tests/table/fan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, usual, change, rms, db, swell, swing, T, SR } from './harness.mjs';

standard('fan', { silent: { SPEED: 0, AIR: 0 } });

const RATE = SR / 64;
/** how much of the loudness swings at so many turns a second */
const chop = async (set, turns, blades = 3) => { const e = await start(usual('fan', { WEIGHT: 0, AIR: 0, ...set }), { note: 72 }); e.render(0.5); return swing(swell(e.render(2)), turns * blades, RATE); };

test('the blades chop what goes through: three times a turn, or four, or five', async () => {
  assert(await chop({ SPEED: 40, NEAR: 100 }, 10) > 0.25);
  assert(await chop({ SPEED: 40, NEAR: 100, BLADES: 100 }, 10, 5) > 0.2);
  assert(await chop({ SPEED: 40, NEAR: 0 }, 10) < 0.02, 'far off it does nothing');
  assert(await chop({ SPEED: 0, NEAR: 100 }, 10) < 0.02, 'standing still it only colours');
});
test('it is as loud as what goes in, within a decibel and a half', async () => {
  const plain = await start(table([['in'], ['out', 40]], [[0, 0, 1, 0]]), { note: 60 }); plain.render(0.5); const was = db(rms(plain.render(2)));
  for (const SPEED of [10, 40, 90]) { const e = await start(usual('fan', { SPEED, AIR: 0, WEIGHT: 0 }), { note: 60 }); e.render(0.5); const now = db(rms(e.render(2))); assert(Math.abs(now - was) < 1.5, `at ${SPEED}: ${now - was} dB`); }
});
test('the motor is heavy: it takes the time it says to run up', async () => {
  const s = usual('fan', { SPEED: 0, WEIGHT: 60 }), e = await start(s, { note: 48 }), secs = T.meant(T.dial(T.kind('fan'), 'WEIGHT'), 60); e.render(0.2);
  change(e, usual('fan', { SPEED: 80, WEIGHT: 60 })); e.render(secs); const rev = e.status().tabletop.things[1][4]; assert(rev > 0.5 * 20 && rev < 0.75 * 20, 'after ' + secs + ' s it turns ' + rev);
});
test('switched off it turns in another\'s wind, and not behind something broad', async () => {
  const two = more => table([['fan', 0, 0, { SPEED: 0, AIR: 0 }], ['fan', -70, 0, { SPEED: 100, AIR: 0, WEIGHT: 0 }], ...more]);
  const open = await start(two([]), { note: null }), shut = await start(two([['fan', -35, 0, { SPEED: 0, AIR: 0 }, 90]]), { note: null }); open.render(6); shut.render(6);
  const a = open.status().tabletop.things[0], b = shut.status().tabletop.things[0]; assert(a[4] > 0.5, 'it turns ' + a[4]); assert(a[1] > 40, 'the wind there is ' + a[1]); assert(b[4] < a[4] * 0.6, `in the lee ${b[4]}, in the open ${a[4]}`);
});
test('its keys: the blades pass as often as the note swings', async () => {
  const e = await start(usual('fan', { KEYS: 100, WEIGHT: 0 }), { note: 36 }); e.render(1); assert(Math.abs(e.status().tabletop.things[1][4] * 3 - 65.4) < 0.7);
});
test('its head turns in bars of the song, and is in the same place at the same bar', async () => {
  const s = usual('fan', { SWEEP: 50, WIDE: 100 }), look = async from => { const e = await start(s, { note: 48, from }); e.render(0.5); return e.status().tabletop.things[1][5]; };
  const a = await look(0), b = await look(2), c = await look(1); assert(Math.abs(a - b) < 0.01, `${a} and ${b}`); assert(Math.abs(a + c) < 0.05, `and the other way a bar on: ${c}`);
});
