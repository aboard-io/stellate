// What the Table's struck instruments answer when somebody plays beside them, for a listener. Nothing here is committed.
//   node tools/listen/answers.mjs [FOLDER]                      (S88_ENGINE_DIR=FOLDER before it: with the engine built there)
// snare-NAME: the same four bars of an alto saxophone into the drum: on its wires, off them, drawn tight, let loose, and with the drum far away
// and no string to it. snare-throws: the start as it is, eight bars, the lever thrown after four.
// marimba-NAME: the same phrase into the marimba: its tubes open, shut, open with every bar taken off, and with 8 cm of water in them.
// clavkeys-NAME: the same phrase into the electric clavichord: its keys held with the tune (held), and the yarn off all its strings (off). clavkeys-howl: one
// note held with the loudspeaker 30 cm away and turned up, let go after five seconds; clavkeys-far: the same, the loudspeaker 1.5 m further.
// 24 kHz, one channel, under 23 seconds each. Each is as loud as it is against the others of its set: one gain for all of them.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { start, T, SR } from '../../tests/table/harness.mjs';

const to = resolve(process.argv[2] || 'build/listen/answers'); mkdirSync(to, { recursive: true });
/** half the rate: a windowed sinc under 11 kHz, every second sample */
const N = 48, FIR = Array.from({ length: 2 * N + 1 }, (_, i) => { const n = i - N, w = 0.42 + 0.5 * Math.cos(Math.PI * n / N) + 0.08 * Math.cos(2 * Math.PI * n / N), f = 11000 / SR; return w * (n ? Math.sin(2 * Math.PI * f * n) / (Math.PI * n) : 2 * f); });
const half = x => Float32Array.from({ length: x.length >> 1 }, (_, i) => { let s = 0; for (let k = 0; k <= 2 * N; ++k) s += FIR[k] * (x[2 * i + k - N] || 0); return s; });
const wav = (name, x, g) => {
  const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR / 2, 24); b.writeUInt32LE(SR, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(v * g * 32767), 44 + i * 2)); const f = join(to, name + '.wav'); writeFileSync(f, b); console.log(`${f}  ${(x.length / SR * 2).toFixed(1)} s`);
};
/** a set of takes, made at once: { name: [state, notes, seconds, bpm, patch] } */
export const takes = async list => {
  const made = await Promise.all(Object.entries(list).map(async ([name, q]) => { const e = await start(T.state(q.state), { notes: q.notes, bpm: q.bpm, patch: q.patch, bars: 8 }), b = e.render(q.secs); return [name, half(b.L.map((v, i) => (v + b.R[i]) / 2))]; }));
  let most = 0; for (const [, x] of made) for (const v of x) most = Math.max(most, Math.abs(v)); for (const [name, x] of made) wav(name, x, 0.7 / (most || 1));
};
const first = id => { const p = T.START.find(q => q.id === id); return { p, bpm: p.brings.bpm, patch: p.brings.patch, notes: p.riff.notes, bar: 240 / p.brings.bpm }; };
const sax = first('snare-saxophone'), drum = (set, more = {}) => ({ ...sax.p, gestures: [], things: sax.p.things.map(t => (t.kind === 'snare' ? { ...t, set: { ...t.set, ...set }, ...more } : t)) });
const four = state => ({ ...sax, state, secs: 4 * sax.bar + 0.8, notes: sax.notes.filter(q => q[0] < 64) }), apart = drum({}, { x: 0, y: -260 });
await takes({ 'snare-throws': { ...sax, state: sax.p, secs: 8 * sax.bar + 0.8 }, 'snare-on': four(drum({})), 'snare-off': four(drum({ LEVER: 0 })), 'snare-tight': four(drum({ WIRES: 100 })), 'snare-loose': four(drum({ WIRES: 0 })), 'snare-far': four({ ...apart, strings: [[0, 0, 2, 0, 100, 0], [1, 0, 2, 0, 50, 0]] }) });
// ---- the marimba and the electric clavichord in the drum's place
const other = (kind, set = {}, lies = []) => four({ ...sax.p, gestures: [], things: sax.p.things.map(t => (t.kind === 'snare' ? { slot: t.slot, kind, x: 0, y: 0, turn: kind === 'clavkeys' ? 270 : 0, set, lies } : { ...t, x: t.x < 0 ? -110 : 110 })) });
const off = [0, 33, 66].map(at => ['lifted', 12, at]).concat([['lifted', 1, 100]]);
await takes({ 'marimba-open': other('marimba'), 'marimba-shut': other('marimba', { TUBES: 0 }), 'marimba-bare': other('marimba', {}, off), 'marimba-water': other('marimba', {}, [['water', 8, 50]]) });
await takes({ 'clavkeys-held': other('clavkeys', { LOUD: 65 }), 'clavkeys-off': other('clavkeys', { LOUD: 65, YARN: 0 }) });
const howl = y => ({ state: { id: 'howl', from: 'KEYS', things: [{ slot: 0, kind: 'clavkeys', x: 0, y: 0, turn: 270, set: { LOUD: 100 } }, { slot: 1, kind: 'out', x: 0, y }], strings: [[0, 0, 1, 0, 100, 0]] }, notes: [[0, 45, 10, 100]], bpm: 120, secs: 6.5 });
await takes({ 'clavkeys-howl': howl(30), 'clavkeys-far': howl(180) });
