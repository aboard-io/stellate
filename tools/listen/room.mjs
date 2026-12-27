// A band in a room for a listener: each start with players (ui/table/bands), once through, and what each thing gave in every bar. Of the
// trio also dry (the near microphones alone) and room (the pair alone). 48 kHz, two channels. Nothing here is committed.
//   node tools/listen/room.mjs [trio-room | everybody | all] [FOLDER]     (S88_ENGINE_DIR=FOLDER before it: with the engine built there)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { T, SR, db, rms, peak } from '../../tests/table/harness.mjs';
import { band, play } from '../../tests/table/room.test.mjs';

const [which = 'all', folder = 'build/listen/room'] = process.argv.slice(2), to = resolve(folder); mkdirSync(to, { recursive: true });
const put = (L, R, name) => {
  const b = Buffer.alloc(44 + L.length * 4), top = Math.max(peak({ L, R }), 1e-9), g = Math.min(1, 0.9 / top);
  b.write('RIFF', 0); b.writeUInt32LE(36 + L.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L.length * 4, 40);
  L.forEach((v, i) => { b.writeInt16LE(Math.round(v * g * 32767), 44 + i * 4); b.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4); }); const f = join(to, name + '.wav'); writeFileSync(f, b); return `${f} (peak ${top.toFixed(2)})`;
};
for (const p of T.START.filter(q => q.players && (which === 'all' || which === q.id))) for (const [as, mix] of p.players.length === 3 ? [['', null], ['-dry', 0], ['-room', 100]] : [['', null]]) {
  const state = T.state(mix == null ? p : { ...p, room: { ...p.room, mix } }), bar = 240 / p.brings.bpm, bars = p.steps / 16;
  const e = await play(band(state, p.players.map(q => ({ slot: q.slot, notes: q.notes, more: { level: q.level ?? 80, pan: q.pan ?? 0 } })), { bars, bpm: p.brings.bpm })), L = [], R = []; let ms = 0, worst = 0;
  if (as === '') console.log(`${p.id}: ${p.brings.bpm} to the minute. Each half bar: all of it, then ${p.things.map(t => t.kind).join(', ')} (dB)`);
  for (let i = 0; i < bars * 2; ++i) { const b = e.render(bar / 2); for (const v of b.L) L.push(v); for (const v of b.R) R.push(v); ms += b.ms; worst = Math.max(worst, b.ms / (bar / 2) / 10);
    if (as === '') console.log(`  ${(i / 2 + 1).toFixed(1).padStart(4)} ${db(rms(b)).toFixed(0).padStart(5)}  ${e.status().tabletop.things.map(q => db(q[0]).toFixed(0).padStart(5)).join('')}   ${(b.ms / (bar / 2) / 10).toFixed(0)} %`); }
  console.log(put(Float32Array.from(L), Float32Array.from(R), p.id + as), `${(ms / (bars * bar) / 10).toFixed(1)} % of a core, at the most ${worst.toFixed(0)} % in half a bar`);
}
