// The piano's action, to be listened to: each in a WAV of its own, dry (before the master's limiter), all of them brought down by the same 9 dB
// so that how loud one is beside another can be heard; and what was measured of each. Twice, for before and after, with two engines:
//   S88_ENGINE_DIR=build/mine node tools/listen/piano-action.mjs [folder, build/listen/piano-action] [plucks | pedals | waltz | vindictive | prepared]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const { T } = await import('../../tests/table/drawn.mjs'), { start, table, change, SR, peak, rms, db } = await import('../../tests/table/harness.mjs');
const to = process.argv[2] || 'build/listen/piano-action', only = process.argv[3], DOWN = 10 ** (-9 / 20); mkdirSync(to, { recursive: true });
const wav = ({ L, R }) => { const b = Buffer.alloc(44 + L.length * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + L.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L.length * 4, 40); for (let i = 0; i < L.length; ++i) [L, R].forEach((x, c) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i] * DOWN)) * 32767), 44 + i * 4 + c * 2)); return b; };
const level = (b, from, till) => db(rms(b, Math.round(from * SR), Math.round(till * SR)));
/** seconds until it is so many dB down, 99 if it never is */
const falls = (b, by) => { const was = level(b, 0.01, 0.05); for (let t = 0.02; t < b.L.length / SR - 0.04; t += 0.01) if (level(b, t, t + 0.04) < was - by) return t; return 99; };
const keep = (name, b, says = '') => { writeFileSync(join(to, name + '.wav'), wav(b)); console.log(name.padEnd(26), 'peak', db(peak(b)).toFixed(1).padStart(6), 'dB, all', level(b, 0, b.L.length / SR).toFixed(1).padStart(6), says); };
const joined = l => { const L = new Float32Array(l.reduce((n, b) => n + b.L.length, 0)), R = new Float32Array(L.length); let at = 0; for (const b of l) { L.set(b.L, at); R.set(b.R, at); at += b.L.length; } return { L, R }; };
const piano = (set = {}) => table([['piano', 0, 0, set], ['out', 0, 120]], [[0, 0, 1, 0]], { from: 'KEYS', chosen: 0 }), go = async set => { const e = await start(piano(set), { note: null }); e.render(0.2); return e; };
const wants = what => !only || only === what;

if (wants('plucks')) for (const [where, key] of [['bass', 28], ['middle', 55], ['top', 84], ['no-damper', 96]]) for (const PEDAL of [0, 100]) {
  const e = await go({ PEDAL }); e.call('tabletopHand', 0, 0, 0, 'PLUCK', key, 0.3, 0.6); const b = e.render(4); keep(`pluck-${where}-${PEDAL ? 'pedal' : 'dry'}`, b, `-20 dB after ${falls(b, 20).toFixed(2)} s, -40 after ${falls(b, 40).toFixed(2)}`);
}
if (wants('pedals')) {
  for (const held of [true, false]) { const e = await go(); if (held) e.call('noteOn', 0, 36, 3); e.render(0.5); e.call('noteOn', 0, 48, 105); const a = e.render(0.3); e.call('noteOff', 0, 48); const b = e.render(3.5); keep(held ? 'silent-key-held' : 'silent-key-not-held', joined([a, b]), `a second later ${level(b, 0.8, 1.2).toFixed(1)} dB`); }
  for (const PEDAL of [0, 30, 40, 50, 60, 100]) { const e = await go({ PEDAL }), l = []; for (const n of [36, 48, 55, 64]) { e.call('noteOn', 0, n, 85); l.push(e.render(0.25)); e.call('noteOff', 0, n); } const b = e.render(3); keep('half-pedal-' + PEDAL, joined([...l, b]), `a second later ${level(b, 0.8, 1.2).toFixed(1)} dB`); }
  for (const SOFT of [0, 50, 100]) { const e = await go({ SOFT }), l = []; for (const n of [48, 60, 64, 67, 72]) { e.call('noteOn', 0, n, 85); l.push(e.render(0.6)); e.call('noteOff', 0, n); } keep('soft-pedal-' + SOFT, joined([...l, e.render(0.6)])); }
  { const e = await go(), l = []; change(e, piano({ PEDAL: 100 })); l.push(e.render(1.5)); const down = level(l[0], 0, 0.3); change(e, piano()); l.push(e.render(1)); keep('pedal-alone', joined(l), `down ${down.toFixed(1)} dB, up ${level(l[1], 0, 0.3).toFixed(1)}`); }
  { const e = await go({ PEDAL: 100 }), l = []; for (const n of [28, 40, 52, 59, 64, 71]) e.call('noteOn', 0, n, 95); l.push(e.render(1.5)); for (const n of [28, 40, 52, 59, 64, 71]) e.call('noteOff', 0, n); l.push(e.render(0.5)); change(e, piano()); l.push(e.render(2)); keep('chord-pedal-let-go', joined(l), `-20 dB after ${falls(l[2], 20).toFixed(2)} s, -40 after ${falls(l[2], 40).toFixed(2)}`); }
}
/** a start as the page has it, from one bar on */
const from = async (id, bar, bars) => { const s = T.START.find(x => x.id === id), bpm = s.brings?.bpm || 120; return (await start(T.state(s), { note: null, bars: s.bars, bpm, from: bar })).render(bars * 240 / bpm); };
if (wants('waltz')) { keep('waltz-mallets', await from('ruin', 12, 5)); keep('waltz-no-pedal', await from('ruin', 47, 5)); keep('waltz-end', await from('ruin', 56, 8)); }
if (wants('vindictive')) { keep('vindictive-begins', await from('vindictive', 2, 6)); keep('vindictive-tuner', await from('vindictive', 19, 6)); }
if (wants('prepared')) { const s = T.START.find(x => x.id === 'piano-prepared'), e = await start(T.state(s), { notes: s.riff.notes.map(([at, n, l, v]) => [at, n, l, v]), bars: 8, bpm: 100 }); keep('prepared', e.render(12)); }
