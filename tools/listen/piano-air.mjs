// What the open piano answers through the air, to be listened to: each in a WAV of its own, dry (before the master's limiter), none made
// louder or softer; and how loud the ring is after the last note, beside what was played.
//   S88_ENGINE_DIR=build/mine node tools/listen/piano-air.mjs [folder, build/listen/piano-air]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const { T } = await import('../../tests/table/drawn.mjs'), { start, table, SR, peak, rms, db } = await import('../../tests/table/harness.mjs');
const to = process.argv[2] || 'build/listen/piano-air'; mkdirSync(to, { recursive: true });
const wav = ({ L, R }) => { const b = Buffer.alloc(44 + L.length * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + L.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L.length * 4, 40); for (let i = 0; i < L.length; ++i) { b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(L[i] * 32767))), 44 + i * 4); b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(R[i] * 32767))), 46 + i * 4); } return b; };
const level = (b, from, till) => db(rms(b, Math.round(from * SR), Math.round(till * SR))).toFixed(1).padStart(6);

/** notes at 120: [step, note, steps, how hard]. The last stops at `stops` seconds */
const CALL = [[0, 46, 5, 116], [12, 53, 5, 116], [24, 58, 7, 120]], stops = 31 * 0.125, LONG = 8;
const take = async (name, { set = {}, kind = 'trombone', what = { BREATH: 90, SWING: 20 }, at = [0, 61, 150], held = [], notes = CALL, ends = stops, level: up = 200, by = 5 } = {}) => {
  const s = { ...table([['piano', 0, 0, { LID: 66.7, LOUD: 100, ...set }], [kind, at[0], at[1], what, at[2]], ['out', 0, -190]], [[0, 0, 2, 0, 100], [1, 0, 2, 0, by]], { from: 'KEYS', chosen: 1 }), level: up };
  if (held.length) s.things[0].roll = { name: 'held', length: 128, notes: held.flatMap(n => [0, n, 100, 4]) }; // (so slowly that no hammer reaches its string)
  const b = (await start(T.state(s), { notes, bars: 8 })).render(LONG); writeFileSync(join(to, name + '.wav'), wav(b));
  console.log(name.padEnd(24), 'peak', db(peak(b)).toFixed(1).padStart(6), 'dB, last note', level(b, ends - 0.5, ends), '| 0.25 to 0.75 s after it', level(b, ends + 0.25, ends + 0.75), '| 2 to 3 s', level(b, ends + 2, ends + 3));
};
await take('trombone-pedal-down', { set: { PEDAL: 100 } });
await take('trombone-pedal-up');
await take('trombone-held-chord', { held: [46, 53, 58, 62, 65] });
await take('trombone-other-chord', { held: [48, 52, 55, 59, 64] });
await take('trombone-lid-shut', { set: { PEDAL: 100, LID: 0 } });
await take('trombone-far-off', { set: { PEDAL: 100 }, at: [0, 260, 150] });
await take('piano-alone', { set: { PEDAL: 100 }, by: 0 });
await take('clarinet-pedal-down', { set: { PEDAL: 100 }, kind: 'clarinet', what: {}, at: [0, 75, 0], notes: [[0, 58, 5, 110], [12, 65, 5, 110], [24, 70, 7, 115]], by: 10 });
await take('snare-pedal-down', { set: { PEDAL: 100 }, kind: 'snare', what: {}, at: [0, 75, 0], notes: [[0, 60, 1, 120], [12, 60, 1, 120], [30, 60, 1, 127]], by: 10 });
const q = T.START.find(x => x.id === 'trombone-piano'), b = (await start(T.state(q), { notes: q.riff.notes.map(x => x.slice(0, 4)), bpm: q.brings.bpm, bars: 8 })).render(8 * 240 / 66); writeFileSync(join(to, 'the-start.wav'), wav(b)); console.log('the-start'.padEnd(24), 'peak', db(peak(b)).toFixed(1).padStart(6), 'dB');
