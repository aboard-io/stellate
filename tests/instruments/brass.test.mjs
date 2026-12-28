import test from 'node:test';
import assert from 'node:assert/strict';
import { table, start, rms, db } from '../table/harness.mjs';

test('fresh brass in the Room is within 1 dB', async () => {
  const levels = [];
  for (const [id, note] of [['trumpet',58], ['horn',53], ['tuba',34]]) {
    const e = await start(table([[id]]), { note });
    const level = db(rms(e.render(.8), 9600));
    console.log(id, level.toFixed(2), 'dBFS');
    levels.push(level);
  }
  assert(Math.max(...levels) - Math.min(...levels) < 1);
});
