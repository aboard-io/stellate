// The Yard in its own voice is as loud as a song, and under -1 dB (docs/YARD.md): its loudest and its quietest starts, its peakiest voice,
// and silence, played by the real engine as ui/os/core/yard-player.js plays them.
//   node tests/yard-level.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const real = setImmediate, require = createRequire(import.meta.url), H = require('./headless.js').boot(), at = new URL('../ui/', import.meta.url).pathname;
await H.ready;
const { S88LabStore: Store, S88Yard: Y, S88YardWorld: World, S88YardPlayer: P, S88SeqKit: K } = window, factory = require(at + 's88engine.js'), wasmBinary = readFileSync(at + 's88engine.wasm');
await World.ready();
const RATE = 48000, BLOCK = 128, db = x => 20 * Math.log10(x);

/** a start in a voice, so many seconds of it: { rms, peak } in dB */
async function level(id, voice, secs = 16) {
  const s = Store.get('yard').read({ ...Y.presets.find(p => p.id === id).make(), voice }), e = P.env(-1, s).e, beat = 60 / s.tempo, keep = World.shaper(), l = [];
  if (secs) for (const x of World.tape(s, secs / beat)) { const q = keep(s, { ...x, at: World.tight(s, x.b) }, beat * 1000); if (q) l.push([q.at * beat, K.key(e, q.d, q.low), q.v], [(q.at + q.len) * beat, K.key(e, q.d, q.low), 0]); }
  l.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  let song = null; P.voiced(voice, null).then(g => { song = g; }); while (!song) { await new Promise(ok => real(ok)); await H.wait(8); }
  const m = await factory({ wasmBinary, print() {}, printErr() {} }), text = x => { const n = m.lengthBytesUTF8(x) + 1, p = m._malloc(n); m.stringToUTF8(x, p, n); return p; };
  const call = (cmd, ...args) => { const a = text(cmd), b = text(JSON.stringify(args)), r = JSON.parse(m.UTF8ToString(m._s88_call(a, b))); m._free(a); m._free(b); return r; };
  m._s88_init(RATE, BLOCK); assert.equal(call('setSong', JSON.stringify(song)), true); let peak = 0, sum = 0, n = 0, i = 0;
  for (let t = 0; t < (secs || 2); t += BLOCK / RATE) {
    for (; i < l.length && l[i][0] <= t; ++i) l[i][2] ? call('noteOn', 0, l[i][1], l[i][2]) : call('noteOff', 0, l[i][1], 64);
    m._s88_process(BLOCK); for (const p of [m._s88_out_left(), m._s88_out_right()]) for (let k = 0; k < BLOCK; ++k) { const x = m.HEAPF32[(p >> 2) + k]; peak = Math.max(peak, Math.abs(x)); sum += x * x; ++n; }
  }
  return { rms: db(Math.sqrt(sum / n) + 1e-9), peak: db(peak + 1e-9) };
}
for (const [id, voice] of [['rings', 'Kalimba, model'], ['bloom', 'Kalimba, model'], ['harp', 'Harp, model'], ['dawn', 'Synth pluck']]) {
  const { rms, peak } = await level(id, voice), said = `${id}, ${voice}: ${rms.toFixed(1)} dB, peak ${peak.toFixed(1)}`; console.log(said);
  assert(rms > -23 && rms < -14, said); assert(peak < -1, said);
}
const { peak } = await level('rings', 'Kalimba, model', 0); console.log('silence: ' + peak.toFixed(0) + ' dB'); assert(peak < -70, 'nothing is struck, and it is silent');
console.log('ok'); process.exit(0);
