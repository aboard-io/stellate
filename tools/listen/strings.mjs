// The cello and the guitar for a listener: each once dry and whole, as it stands with nothing done to it, and once as its start plays
// what comes after four bars. 24 kHz, two channels, 14 seconds each. With `measure` it says each one's level and what a core gives for it.
//   S88_ENGINE_DIR=build/mine node tools/listen/strings.mjs [FOLDER]        (nothing here is committed)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { start, T, SR } from '../../tests/table/harness.mjs';

const to = resolve(process.argv[2] || 'build/listen/strings'), SECS = 14; mkdirSync(to, { recursive: true });
const wav = (file, L, R) => {
  let most = 0; for (const x of [L, R]) for (const v of x) most = Math.max(most, Math.abs(v)); const g = 0.7 / (most || 1), n = L.length >> 1, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR / 2, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  // (half the rate: each sample the mean of three about it, one two one)
  for (let i = 0; i < n; ++i) [L, R].forEach((x, k) => b.writeInt16LE(Math.round(32767 * g * ((x[2 * i - 1] || 0) + 2 * x[2 * i] + (x[2 * i + 1] || 0)) / 4), 44 + i * 4 + k * 2)); writeFileSync(file, b); return most;
};
for (const kind of ['cello', 'guitar']) {
  const p = JSON.parse(readFileSync(new URL(`../../ui/table/things/${kind}/start.json`, import.meta.url), 'utf8')), whole = T.state({ ...p, gestures: [] }), bars = p.brings.bars, bpm = p.brings.bpm, half = bars / 2 * 240 / bpm;
  for (const [name, state, from] of [['dry', whole, 0], ['start', T.state(p), half]]) {
    const e = await start(state, { bpm, notes: p.riff.notes.map(q => q.slice(0, 4)), bars }); if (from) e.render(from); const b = e.render(SECS), f = join(to, `${kind}-${name}.wav`), most = wav(f, b.L, b.R);
    console.log(`${f}  from ${from.toFixed(1)} s, peak ${(20 * Math.log10(most)).toFixed(1)} dB, ${(b.ms / SECS / 10).toFixed(1)} % of a core`);
  }
}
process.exit(0);
