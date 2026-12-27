// The piano's machines and what is thrown at it, to be listened to: each in a WAV of its own, before the master limiter, all of them
// brought down by the same 9 dB so that how loud one is beside another can be heard.
//   S88_ENGINE_DIR=build/mine node tools/listen/piano-machines.mjs [folder, build/listen/piano-machines]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
globalThis.S88RapierModule = import(new URL('../../ui/lib/rapier/rapier.js', import.meta.url));
const { T, Throw } = await import('../../tests/table/drawn.mjs'), { start, SR, peak, db } = await import('../../tests/table/harness.mjs'), { beside } = await import('../../tests/table/machines.mjs');
await Throw.load(globalThis.S88RapierModule);
const to = process.argv[2] || 'build/listen/piano-machines', DOWN = 10 ** (-9 / 20); mkdirSync(to, { recursive: true });
const wav = ({ L, R }) => { const b = Buffer.alloc(44 + L.length * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + L.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L.length * 4, 40); for (let i = 0; i < L.length; ++i) [L, R].forEach((x, c) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i] * DOWN)) * 32767), 44 + i * 4 + c * 2)); return b; };
const keep = (name, sound) => { writeFileSync(join(to, name + '.wav'), wav(sound)); console.log(name.padEnd(24), 'peak', db(peak(sound)).toFixed(1), 'dB'); };
const waltz = T.START.find(x => x.id === 'ruin'), bar = 240 / waltz.brings.bpm;
const waltzFrom = async (from, bars) => (await start(T.state(waltz), { note: null, bars: 64, bpm: waltz.brings.bpm, from })).render(bars * bar);
keep('waltz-first-axe', await waltzFrom(8, 6)); keep('waltz-worse', await waltzFrom(36, 5)); keep('waltz-end', await waltzFrom(56, 8));
for (const [kind, set] of [['axe', { FORCE: 700 }], ['anvil', { HIGH: 62, WEIGHT: 40 }], ['boot', { FORCE: 1200 }]]) keep(kind, (await start(beside(kind, { ...set, EVERY: 1 }), { note: null })).render(5));
const s = T.state({ things: [{ slot: 0, kind: 'piano', x: 0, y: 0, turn: 270, set: { LID: 66.7 } }, { slot: 1, kind: 'out', x: 190, y: 0 }], strings: [[0, 0, 1, 0, 100, 0]] });
for (const what of Throw.KINDS) { const e = await start(s, { note: null }), way = Throw.fly(T, s, [], { what, ...Throw.aim(T, s, { what, slot: 0 }) }); e.render(0.05); e.call('tabletopThrown', 0, 0, way.blows.flat(), way.secs); keep('thrown-' + what, e.render(4)); }
