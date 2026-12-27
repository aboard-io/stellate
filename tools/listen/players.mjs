// Takes of the players and the two bands (docs/table/players.md), 48 kHz, both microphones:
//   S88_ENGINE_DIR=build/mine node tools/listen/players.mjs [foot | sticks | slide | bow | fingers | picks | nobody | apart | all] [folder]
// Of each player one take as it stands and one with WEAR at 100, 16 s; of the bands all 32 bars.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { start, T, SR, rms, peak, db } from '../../tests/table/harness.mjs';

const BANDS = ['nobody', 'apart'], ALL = ['foot', 'sticks', 'slide', 'bow', 'fingers', 'picks', ...BANDS], [which = 'all', folder = 'build/listen/players'] = process.argv.slice(2), to = resolve(folder); mkdirSync(to, { recursive: true });
const wav = (name, L, R) => {
  const n = L.length, b = Buffer.alloc(44 + n * 4), g = 0.9 / Math.max(0.9, peak({ L, R }));
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; ++i) { b.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4); b.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4); }
  const f = join(to, name + '.wav'); writeFileSync(f, b); return f;
};
const take = async (name, p, state, secs) => {
  const e = await start(state, { note: null, bars: p.bars || 8, bpm: p.brings?.bpm || 120 }), L = new Float32Array(Math.round(secs * SR)), R = new Float32Array(L.length); let at = 0, ms = 0;
  while (at < L.length) { const r = e.render(Math.min(2, (L.length - at) / SR)); L.set(r.L.subarray(0, L.length - at), at); R.set(r.R.subarray(0, R.length - at), at); at += r.L.length; ms += r.ms; }
  console.log(`${wav(name, L, R)}  ${secs.toFixed(0)} s, ${db(rms({ L, R })).toFixed(1)} dB, peak ${peak({ L, R }).toFixed(2)}, ${(ms / secs / 10).toFixed(0)} % of a core`);
};
for (const id of which === 'all' ? ALL : [which]) {
  const p = T.START.find(q => (BANDS.includes(id) ? q.id === id : q.id.startsWith(id + '-'))), state = T.state(p);
  if (BANDS.includes(id)) { await take('band-' + id, p, state, p.bars * 240 / p.brings.bpm); continue; }
  await take(id, p, state, 16); await take(id + '-worn', p, T.state({ ...p, things: p.things.map(t => (t.kind === id ? { ...t, set: { ...t.set, WEAR: 100 } } : t)) }), 16);
}
