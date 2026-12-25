// The tape machine on the Table (src/stellate88/table/Tape.h, src/stellate88/TapeWind.h): the song's own loop, with strings to
// it and from it, and the wind on it.
//   node tests/table/tape.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../tools/table-things.mjs';
import { engine, table, song, H, rms, db, swell, swing, SR } from './harness.mjs';

const POSTS = [[-45, -30], [45, -30], [45, 30], [-45, 30]];
/** a loop of a bar round four posts, one play head. more: what else of song.tapeTable */
const loop = (more = {}) => ({ on: 1, run: 1, always: 1, hold: 0, back: 0, lock: 'FREE', bars: 1, secs: 16, speed: 19.05, cut: 0.03, level: 100, keep: 100, feed: 0, hiss: 0, from: -1, arm: -1, seed: 88, sends: [0, 0, 0], cm: 312, grid: 4,
  things: POSTS.map(([x, y], i) => ({ kind: 'POST', x, y, r: 2, at: i / 4, press: 50, rough: 50, turn: 0, spin: 0 })), heads: [{ kind: 'PLAY', at: 0.12, level: 100, pan: 0 }, ...Array.from({ length: 3 }, (_, i) => ({ kind: 'OFF', at: 0.4 + i / 8, level: 0, pan: 0 }))], ...more });
const begin = async (things, strings, o = {}) => { const e = await engine(o.block), s = Object.assign(song(table(things, strings, { from: 'TRACK', bars: 16 }), { notes: o.notes || [[0, 69, 200]], bars: 16, voice: 'SINE' }), { tapeTable: loop(o.loop) }); assert.equal(e.call('setSong', JSON.stringify(H.expand(s, false))), true); e.call('transport', { mode: 'SONG' }); return e; };
const NEAR = [['in', -10, 60], ['tape', 0, 0], ['out', 20, 60]];

test('its folder is whole', () => assert.deepEqual(check('tape'), []));
test('what a string leads in is on the tape, and what another leads out is heard; with no string in, the song is', async () => {
  for (const strings of [[[0, 0, 1, 0], [1, 0, 2, 0]], [[1, 0, 2, 0]]]) {
    const e = await begin(NEAR, strings, { notes: [[0, 69, 100]] }); e.call('tableAct', 'RECORD'); e.call('play'); e.render(17.5); e.call('stop'); e.render(0.5); const b = e.render(3); assert(rms(b) > 0.01, `${strings.length} strings: ${db(rms(b))} dB`);
  }
  const cut = await begin(NEAR, [[0, 0, 1, 0]], { notes: [[0, 69, 100]] }); cut.call('tableAct', 'RECORD'); cut.call('play'); cut.render(17.5); cut.call('stop'); cut.render(0.5); assert(rms(cut.render(3)) > 0.002, 'with no string out the microphones hear it');
});
test('a wind on it sways the pitch, and is the same twice and in blocks of any size', async () => {
  const wow = async (speed, block) => { const e = await begin([...NEAR, ['fan', 0, 75, { SPEED: speed, SWEEP: 0, WEIGHT: 0 }, 270]], [[0, 0, 1, 0], [1, 0, 2, 0]], { block }); e.call('tableAct', 'RECORD'); e.call('play'); e.render(17.5); e.call('stop'); e.render(1); const b = e.render(4); return b; };
  // (how far the pitch wanders: the length of each group of twenty swings)
  const wanders = ({ L }) => { const at = []; for (let i = 1; i < L.length; ++i) if (L[i - 1] < 0 && L[i] >= 0) at.push(i - L[i] / (L[i] - L[i - 1])); const d = []; for (let i = 0; i + 20 < at.length; i += 20) d.push(at[i + 20] - at[i]); const m = d.reduce((a, b) => a + b, 0) / d.length; return Math.sqrt(d.reduce((a, b) => a + (b / m - 1) ** 2, 0) / d.length) * 1731; };
  const calm = wanders(await wow(0)), windy = wanders(await wow(100)); console.log(`  cents: ${calm.toFixed(1)} still, ${windy.toFixed(1)} in a wind`); assert(windy > calm * 1.5 && windy > 2, `${calm} and ${windy}`);
  const a = await wow(100, 128), b = await wow(100, 64); let d = 0; for (let i = 0; i < a.L.length; ++i) d = Math.max(d, Math.abs(a.L[i] - b.L[i])); assert(d < 2e-3, 'they differ by ' + d);
});
test('a marble put down and thrown in the same moment is thrown', async () => {
  const things = [...loop().things, { kind: 'MARBLE', at: 0, press: 50, x: 0, y: 0, vx: 0, vy: 0 }];
  const e = await begin(NEAR, [[0, 0, 1, 0], [1, 0, 2, 0]], { loop: { things, flicks: [{ k: 4, lap: 1e6, vx: 30, vy: 0 }] }, notes: [[0, 69, 100]] }); e.call('tableAct', 'RECORD'); e.call('play'); e.render(17.5);
  const place = () => e.status().tapeTable.moves.concat(Array(20).fill(0)).slice(16, 18), laps = e.status().tapeTable.laps; assert.deepEqual(place(), [0, 0]);
  assert.equal(e.call('setValues', [[['tapeTable', 'things', 4, 'x'], 6], [['tapeTable', 'things', 4, 'y'], 4], [['tapeTable', 'flicks', 0, 'lap'], laps]]), true); e.render(1);
  const [x, y] = place(); assert(x > 12 && Math.abs(y - 4) < 1, `${x} ${y}`);
});
