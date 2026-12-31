// The status as numbers (ui/status.js) says what the text says: both are asked for at the same moment, many times while songs play, and
// every member is compared. Then the ring through shared memory: nothing lost, nothing early, and room for a page that stops reading.
// S88_ENGINE_DIR=build/mine: another engine. S88_ENGINE_WAS=<dir>: its text is compared letter by letter too (a change of the walk)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), require = createRequire(import.meta.url);
const Status = require('../ui/status.js'), DIR = resolve(root, process.env.S88_ENGINE_DIR || 'ui');
const start = async dir => { const m = await require(dir + '/s88engine.js')({ wasmBinary: readFileSync(dir + '/s88engine.wasm'), print() {}, printErr() {} }); m._s88_init(48000, 128); return m; };
const m = await start(DIR), old = process.env.S88_ENGINE_WAS ? await start(resolve(root, process.env.S88_ENGINE_WAS)) : null;
if (!m._s88_status_numbers) { console.log('status: this engine has no numbers yet (built before them); only the text is there'); process.exit(0); }
const str = (e, s) => { const n = e.lengthBytesUTF8(s) + 1, p = e._malloc(n); e.stringToUTF8(s, p, n); return p; };
const call = (cmd, ...args) => { for (const e of old ? [m, old] : [m]) { const a = str(e, cmd), b = str(e, JSON.stringify(args)); const reply = e._s88_call(a, b); if (cmd === 'setSong') assert.equal(e.UTF8ToString(reply), 'true'); e._free(a); e._free(b); } };
const text = (e, full) => e.UTF8ToString(e._s88_status(full));
const run = n => { for (let i = 0; i < n; ++i) { m._s88_process(128); if (old) old._s88_process(128); } };

/** four digits of the text are all that it has. (In the numbers a peak under -100 dB is 0, and no loudness is less than that) */
const near = (a, b) => a === b || a === 0 && b > 0 && b < 1.001e-5 || a === -100 && b < -100 || Math.abs(a - b) <= 6e-4 * Math.abs(b) + 1e-37;
function same(a, b, at) {
  if (typeof b === 'number') return assert(typeof a === 'number' && near(a, b), `${at}: ${a}, the text ${b}`);
  if (b === null || typeof b !== 'object') return assert.equal(a, b, at);
  assert(a && typeof a === 'object', `${at}: ${a}, the text ${JSON.stringify(b)}`);
  assert.deepEqual(Object.keys(a), Object.keys(b), at);
  for (const k of Object.keys(b)) same(a[k], b[k], at + '.' + k);
}
const reader = Status.reader();
let words = 0, asked = 0, came = 0;
const compare = (at, full = 1) => {
  const t = text(m, full); if (old) assert.equal(t, text(old, full), at + ': the text as it was');
  const p = m._s88_status_numbers(full) >> 2; ++asked;
  if (p) { ++came; words += m.HEAP32[p]; reader.take(m.HEAP32.slice(p, p + m.HEAP32[p])); }
  const a = reader.status(), b = JSON.parse(t);
  same(JSON.parse(JSON.stringify(a)), b, at);
};

const songs = readdirSync(root + 'ui/songs').filter(f => f.endsWith('.json'));
const pick = process.env.ALL ? songs : songs.filter((_, i) => i % 6 === 0);
compare('nothing');
for (const f of pick) {
  const song = readFileSync(root + 'ui/songs/' + f, 'utf8'), s = JSON.parse(song);
  call('setSong', JSON.stringify(s.song || s)); compare(f + ' opened');
  call('transport', { mode: 'SONG' }); call('play');
  call('noteOn', 0, 60, 100);
  for (let i = 0; i < 12; ++i) { run(40); compare(`${f} ${i}`); }
  call('noteOff', 0, 60); call('stop'); run(20); compare(f + ' stopped');
}
// the things that have much to say, each on a track of its own
const T = more => ({ mode: 0, patch: { ops: [{ type: 'OSC', level: 80 }] }, ...more });
const oddities = {
  'odd inserts': { v: 5, tracks: ['WEATHER', 'POST', 'DOOMED'].map(type => T({ inserts: [{ type, on: 1, mix: 100 }] })) },
  'a name with "marks" and é': { v: 5, name: 'a "b" é', tracks: [T({ name: 'é "' })] },
};
for (const [name, s] of Object.entries(oddities)) {
  call('setSong', JSON.stringify(s)); call('noteOn', 0, 60, 100); call('noteOn', 1, 60, 100); call('noteOn', 2, 60, 100);
  for (let i = 0; i < 8; ++i) { run(60); compare(`${name} ${i}`); }
  const st = reader.status(); if (name === 'odd inserts') assert(st.weather[0], 'they have something to say');
}
call('loop', 0, 'REC'); call('tableAct', 'RECORD'); run(200); compare('the looper');

// ---- at rest nothing is said, and what is kept stays the same object
call('loop', 0, 'CLEAR'); call('tableAct', 'CLEAR'); call('allOff'); call('setSong', JSON.stringify({ v: 5, tracks: [T({}), T({}), T({}), T({})] })); for (let i = 0; i < 40; ++i) { run(100); compare('to rest'); }
const kept = reader.status(), bands = kept.mix.bands, one = kept.activity[2];
for (let i = 0; i < 30; ++i) { run(12); const p = m._s88_status_numbers(0) >> 2; if (p) { const was = JSON.stringify(reader.status()); reader.take(m.HEAP32.slice(p, p + m.HEAP32[p])); same(JSON.parse(JSON.stringify(reader.status())), JSON.parse(was), 'at rest'); assert.fail('at rest there is nothing to say'); } }
call('noteOn', 0, 60, 100); run(12); compare('a key');
assert.equal(reader.status().activity[2], one, 'a track that did nothing has its own list still');
assert.notEqual(reader.status().mix.bands, undefined); assert(bands);
assert(reader.status() !== kept);

// ---- the ring
const sab = new SharedArrayBuffer(Status.bytes), W = Status.ring(sab), R = Status.ring(sab), heap = new Int32Array(8);
let seen = []; const stand = { take: w => seen.push(w[1]) };
const put = (n, block) => { heap[0] = 8; heap[1] = n; return W.write(heap, 0, block); };
put(1, 0); put(2, 5); put(3, 9);
assert.equal(R.read(stand, 5), 1, 'one made for later waits'); assert.equal(R.read(stand, 6), 1); assert.equal(R.sleep(), false, 'there is more: the page may not sleep');
W.all(9); assert.equal(R.read(stand, 6), 1, 'after a Stop nothing waits'); assert.deepEqual(seen, [1, 2, 3]);
assert.equal(R.sleep(), true); assert.equal(put(4, 0), true, 'a page asleep is told'); assert.equal(put(5, 0), false, 'once');
let k = 6; while (W.room()) put(k++, 0);
seen = []; R.read(stand, 0); assert.deepEqual(seen, Array.from({ length: k - 4 }, (_, i) => i + 4), 'all of it, in order'); assert(W.room());
for (; k < 60000; ++k) { put(k, 0); seen = []; R.read(stand, 0); assert.equal(seen[0], k); }
console.log(`status: ${pick.length} songs, ${asked} moments the same as the text; ${came ? Math.round(words * 4 / came) : 0} bytes each`);
