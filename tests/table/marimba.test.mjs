// The marimba, and clay, a saw and water (ui/table/things/marimba, src/stellate88/table/Marimba.h, StruckKeys.cpp, Deeds.h).
//   node tests/table/marimba.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, T, note, near, rms, db, SR, instrument } from './harness.mjs';

standard('marimba', { note: 60, silent: {}, air: true, edge: 12 });
const marimba = instrument('marimba'), play = async (o, lies, n = 60, secs = 0.8) => (await start(marimba(o, lies), { notes: [[0, n, 8]] })).render(secs), at = (b, from, to) => db(rms(b, from * SR, to * SR)), on = i => 100 * i / 36;

test('it is in tune', async () => { for (const n of [48, 55, 60, 65]) near(note(await play({}, [], n), 0.1), n, 0.06, 'note ' + n); });
test('clay on one bar brings that bar down, more is lower, and no other', async () => {
  const some = note(await play({}, [['clay', 10, on(12)]]), 0.1), more = note(await play({}, [['clay', 60, on(12)]]), 0.05); assert(some < 59.8 && some > 59, 'some ' + some); assert(more < some - 1, 'more ' + more); near(note(await play({}, [['clay', 60, on(12)]], 62), 0.1), 62, 0.06, 'its neighbour');
});
test('a saw brings it down too', async () => { const cut = note(await play({}, [['saw', 5, on(12)]]), 0.08); assert(cut < 58.8 && cut > 54, String(cut)); });
test('the tubes give most of the sound, and water puts them out of tune', async () => { const whole = at(await play({}), 0, 0.2), shut = at(await play({ TUBES: 0 }), 0, 0.2), water = at(await play({}, [['water', 12, 50]]), 0, 0.2); assert(shut < whole - 8 && water < whole - 6, `${whole} ${shut} ${water}`); });
test('water silences a short tube before a long one', async () => { const lost = async n => at(await play({}, [], n), 0, 0.2) - at(await play({}, [['water', 3, 50]], n), 0, 0.2), low = await lost(48), high = await lost(60); assert(high > low + 3, `${low} ${high}`); });
test('where a bar was lifted off the mallet hits the rail', async () => { const b = await play({}, [['lifted', 2, on(12)]]), c = await play({}); assert(at(b, 0, 0.1) > -60 && at(b, 0, 0.1) < at(c, 0, 0.1) - 6); assert(at(b, 0.4, 0.7) < -80, 'and it does not ring'); });
test('two hands take turns', async () => { const e = await start(marimba(), { notes: [[0, 60, 1], [1, 60, 1], [2, 62, 1], [3, 60, 1]] }); e.render(1); const hits = e.status().tabletop.things[0].slice(7, 11); assert.equal(hits.reduce((a, b) => a + b, 0), 4, hits.join(' ')); assert(hits.filter(x => x).length > 1, hits.join(' ')); });
