// The songs in one line as sound, to be listened to: the first 20 seconds of each, 24 kHz mono, in build/listen/lines.
//   node tools/lines_wav.mjs [acid minuet ...]
import { fork } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
const ME = fileURLToPath(import.meta.url), ROOT = fileURLToPath(new URL('../', import.meta.url)), LINES = ROOT + 'ui/spl/lines/', OUT = ROOT + 'build/listen/lines/', RATE = 48000, SECONDS = 20;
const asked = process.argv.slice(2), ids = asked.length ? asked : readdirSync(LINES).map(f => f.replace('.spl', ''));
if (!process.send) { // one machine a core
  mkdirSync(OUT, { recursive: true }); const n = Math.min(cpus().length, ids.length);
  const codes = await Promise.all(Array.from({ length: n }, (_, k) => new Promise(done => fork(ME, ids.filter((_, i) => i % n === k)).on('exit', done)))); process.exit(codes.some(Boolean) ? 1 : 0);
}
const require = createRequire(import.meta.url), H = require('../tests/headless').boot(); await H.ready; await window.S88App.oneLine.ready();
// half of 48 kHz: what is over 11 kHz is taken out first
const TAPS = Array.from({ length: 63 }, (_, i) => { const x = i - 31, w = 0.42 + 0.5 * Math.cos(Math.PI * x / 32) + 0.08 * Math.cos(2 * Math.PI * x / 32); return w * (x ? Math.sin(2 * Math.PI * x * 11000 / RATE) / (Math.PI * x) : 2 * 11000 / RATE); });
for (const id of ids) {
  const r = await window.S88App.splRun(readFileSync(LINES + id + '.spl', 'utf8')); if (!r.ok) throw new Error(id + ': ' + r.error);
  const engine = await require('./spl-engine.js')(RATE), long = RATE * SECONDS, x = new Float32Array(long + 128); engine.call('setSong', JSON.stringify(window.S88.song)); engine.call('setMode', 'SONG'); engine.call('play');
  for (let t = 0; t < long; t += 128) { const [L, R] = engine.process(128); for (let i = 0; i < 128; ++i) x[t + i] = (L[i] + R[i]) / 2; }
  const n = long / 2, out = Buffer.alloc(44 + n * 2); let peak = 0;
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 2, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(RATE / 2, 24); out.writeUInt32LE(RATE, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; ++i) { let v = 0; for (let k = 0; k < 63; ++k) v += TAPS[k] * (x[i * 2 + k - 31] || 0); peak = Math.max(peak, Math.abs(v)); out.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, v * Math.min(1, (n - i) / 2400)))), 44 + i * 2); }
  writeFileSync(OUT + id + '.wav', out); console.log(id.padEnd(8) + ' peak ' + (20 * Math.log10(peak)).toFixed(1) + ' dB');
}
process.exit(0);
