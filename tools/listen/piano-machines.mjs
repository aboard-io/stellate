// The piano's machines and what is thrown at it, to be listened to: each in a WAV of its own, before the master limiter, all of them
// brought down by the same 9 dB so that how loud one is beside another can be heard.
//   S88_ENGINE_DIR=build/mine node tools/listen/piano-machines.mjs [folder, build/listen/piano-machines]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const { T, Throw } = await import('../../tests/table/drawn.mjs'), { start, SR, peak, db } = await import('../../tests/table/harness.mjs'), { beside } = await import('../../tests/table/machines.mjs');
const to = process.argv[2] || 'build/listen/piano-machines', DOWN = 10 ** (-9 / 20); mkdirSync(to, { recursive: true });
const wav = ({ L, R }) => { const b = Buffer.alloc(44 + L.length * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + L.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L.length * 4, 40); for (let i = 0; i < L.length; ++i) [L, R].forEach((x, c) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i] * DOWN)) * 32767), 44 + i * 4 + c * 2)); return b; };
const keep = (name, sound) => { writeFileSync(join(to, name + '.wav'), wav(sound)); console.log(name.padEnd(24), 'peak', db(peak(sound)).toFixed(1), 'dB'); };
const waltz = T.START.find(x => x.id === 'ruin'), bar = 240 / waltz.brings.bpm;
const waltzFrom = async (from, bars) => (await start(T.state(waltz), { note: null, bars: 64, bpm: waltz.brings.bpm, from })).render(bars * bar);
keep('waltz-first-axe', await waltzFrom(8, 6)); keep('waltz-worse', await waltzFrom(36, 5)); keep('waltz-end', await waltzFrom(56, 8));
// the vindictive piano: its four bars alone (the dry take: the piano as it is, whole, and nothing else), the first string that sets off the rest, and the end
const vindictive = T.START.find(x => x.id === 'vindictive'), its = 240 / vindictive.brings.bpm;
const vindictiveFrom = async (from, bars) => (await start(T.state(vindictive), { note: null, bars: vindictive.bars, bpm: vindictive.brings.bpm, from })).render(bars * its);
keep('dry-piano', await vindictiveFrom(0, 3.9)); keep('vindictive-chain', await vindictiveFrom(4, 6)); keep('vindictive-end', await vindictiveFrom(19, 13));
// a corner comes down, and the machines run down when the song stops
{ const s = beside('boot', { FORCE: 1200, EVERY: 2 }), t = T.state({ ...s, things: s.things.map(q => (q.slot ? q : { ...q, worn: [['leg', 1, 99]] })) }); keep('a-leg-goes', (await start(t, { note: null })).render(4)); }
{ const e = await start(beside('axe', { NOISE: 100, EVERY: 4 }, [], [['boot', -114, 98, { NOISE: 100, EVERY: 4 }, 270], ['tuner', -152, -25, { NOISE: 100, EVERY: 4 }, 0]]), { note: null }); e.render(1.4); e.call('stop'); keep('running-down', e.render(2.5)); }
for (const [kind, set] of [['axe', { FORCE: 700 }], ['anvil', { HIGH: 62, WEIGHT: 40 }], ['boot', { FORCE: 1200 }]]) keep(kind, (await start(beside(kind, { ...set, EVERY: 1 }), { note: null })).render(5));
const s = T.state({ things: [{ slot: 0, kind: 'piano', x: 0, y: 0, turn: 270, set: { LID: 66.7 } }, { slot: 1, kind: 'out', x: 190, y: 0 }], strings: [[0, 0, 1, 0, 100, 0]] });
for (const what of Throw.KINDS) {
  const e = await start(s, { note: null }), parts = [e.render(0.05)], call = async (cmd, ...a) => { if (cmd === 'tabletopLies') parts.push(e.render(0.05)); return e.call(cmd, 0, 0, ...a); };
  await Throw.throws(call, T, s, { what, ...Throw.aim(T, s, { what, slot: 0 }) }); parts.push(e.render(1.5));
  const all = k => { const l = new Float32Array(parts.reduce((n, p) => n + p[k].length, 0)); let at = 0; for (const p of parts) { l.set(p[k], at); at += p[k].length; } return l; }; keep('thrown-' + what, { L: all('L'), R: all('R') });
}
