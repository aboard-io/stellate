// Each instrument on the Table for a listener: its starting table and the riff that comes with it, and then the same again while it is
// hit every bar. 24 kHz, one channel, at most 19 seconds each. Nothing here is committed.
// Beside it NAME-dry.wav: its first four bars on the instrument as it is, nothing done to it. A start that is longer than 19 seconds and
// has a story of its own (gestures) is not hit: it is played once as the song plays it, in pieces (NAME-1.wav, NAME-2.wav, ...).
//   node tools/listen/table.mjs [KIND | all] [FOLDER]           (S88_ENGINE_DIR=FOLDER before it: with the engine built there.
// Without it it is ui/s88engine.wasm, which is these sounds only after a build of this tree: sh wasm/build.sh)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { start, T, SR } from '../../tests/table/harness.mjs';

const ALL = ['trombone', 'clarinet', 'cello', 'guitar', 'snare', 'marimba'], [which = 'all', folder = 'build/listen/table'] = process.argv.slice(2), to = resolve(folder), BPM = 120, MOST = 18.9; mkdirSync(to, { recursive: true });
/** half the rate: a windowed sinc under 11 kHz, every second sample */
const half = x => { const N = 48, h = Array.from({ length: 2 * N + 1 }, (_, i) => { const n = i - N, w = 0.42 + 0.5 * Math.cos(Math.PI * n / N) + 0.08 * Math.cos(2 * Math.PI * n / N), f = 11000 / SR; return w * (n ? Math.sin(2 * Math.PI * f * n) / (Math.PI * n) : 2 * f); }); return Float32Array.from({ length: x.length >> 1 }, (_, i) => { let s = 0; for (let k = 0; k <= 2 * N; ++k) s += h[k] * (x[2 * i + k - N] || 0); return s; }); };
/** made as loud as the others and written down */
const put = (y, name, says = '') => {
  const x = half(y); let most = 0; for (const v of x) most = Math.max(most, Math.abs(v)); const g = 0.7 / (most || 1), b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR / 2, 24); b.writeUInt32LE(SR, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(v * g * 32767), 44 + i * 2)); const f = join(to, name + '.wav'); writeFileSync(f, b); console.log(`${f}  ${(x.length / SR * 2).toFixed(1)} s, made ${(20 * Math.log10(g)).toFixed(1)} dB louder${says}`);
};
/** a table as the song plays it, so many steps of it */
const plays = async (state, bpm, notes, steps) => { const e = await start(state, { bpm, notes, bars: Math.ceil(steps / 16) }), y = new Float32Array(Math.round((steps * 15 / bpm + 0.6) * SR)); for (let at = 0; at < y.length;) { const b = e.render(0.5); for (let i = 0; i < b.L.length && at < y.length; ++i) y[at++] = (b.L[i] + b.R[i]) / 2; } return y; };
for (const kind of which === 'all' ? ALL : [which]) {
  const p = JSON.parse(readFileSync(new URL(`../../ui/table/things/${kind}/start.json`, import.meta.url), 'utf8')), state = T.state(p), n = p.riff.steps, slot = p.things.find(t => t.kind === kind).slot;
  const bpm = p.brings?.bpm || BPM, bare = T.state({ ...p, gestures: [], things: p.things.map(t => (t.slot === slot ? { ...t, set: {}, lies: [] } : t)) }), four = p.riff.notes.filter(q => q[0] < 64);
  put(await plays(bare, bpm, four, Math.min(64, n)), kind + '-dry');
  if (p.gestures && n * 15 / bpm > MOST) { const y = await plays(state, bpm, p.riff.notes, n), piece = Math.floor(MOST * SR); for (let k = 0; k * piece < y.length; ++k) put(y.slice(k * piece, (k + 1) * piece), `${kind}-${k + 1}`); continue; }
  const pass = n * 60 / BPM / 4, twice = Math.max(1, Math.floor(MOST / 2 / pass)), secs = Math.min(MOST, 2 * twice * pass + 1.5), notes = Array.from({ length: 2 * twice }, (_, k) => p.riff.notes.map(([at, key, l, v]) => [at + k * n, key, l, v])).flat();
  const e = await start(state, { bpm: BPM, notes, bars: Math.ceil(2 * twice * n / 16) }), y = new Float32Array(Math.round(secs * SR)); let at = 0;
  const go = to_ => { const b = e.render(to_ - at / SR); for (let i = 0; i < b.L.length && at < y.length; ++i) y[at++] = (b.L[i] + b.R[i]) / 2; };
  go(twice * pass); for (let t = twice * pass; t < 2 * twice * pass; t += 2) { go(t + 0.75); e.call('tabletopHand', 0, 0, slot, 'HIT', 0, 0.5, 0.8); } go(secs);
  put(y, kind, `; hit from ${(twice * pass).toFixed(1)} s on`);
}
