// Six blows on the Table as wave files, to be heard without being told which is which, and with --air two stretches of "Air, with bricks".
//   S88_ENGINE_DIR=build/mine node tests/table/six-blows.mjs DIR [--blind] [--air]
// --blind: they are called 1.wav to 6.wav in an order by chance, and key.txt says which is which. All 8 dB under what the engine gives, which goes over full scale, and the two stretches 14.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { table, start, peak, rms, db, T } from './harness.mjs';
import { Throw } from './drawn.mjs';
import { with_ } from './players.mjs';

const RATE = 48000, [dir] = process.argv.slice(2).filter(a => !a.startsWith('--')), blind = process.argv.includes('--blind');
if (!dir) { console.error('node tests/table/six-blows.mjs DIR [--blind]'); process.exit(1); }
const DOWN = 0.4; // (they go over full scale, and all come down alike)
const wave = ({ L, R, down = DOWN }) => {
  const b = Buffer.alloc(44 + L.length * 6); b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8);
  [[16, 4, 16], [1, 2, 20], [2, 2, 22], [RATE, 4, 24], [RATE * 6, 4, 28], [6, 2, 32], [24, 2, 34]].forEach(([v, n, at]) => b.writeUIntLE(v, at, n));
  b.write('data', 36); b.writeUInt32LE(L.length * 6, 40);
  for (let i = 0; i < L.length; ++i) [L[i], R[i]].forEach((v, k) => b.writeIntLE(Math.round(Math.max(-1, Math.min(1, v * down)) * 8388607), 44 + i * 6 + k * 3, 3));
  return b;
};
/** dials in their own units */
const dials = (kind, set) => Object.fromEntries(Object.entries(set).map(([id, v]) => [id, T.asked(T.dial(T.kind(kind), id), v)]));
const still = { note: null, playing: false };
/** something is thrown after a fifth of a second */
const thrown = async (things, what, from, way, secs, strings = []) => {
  const s = table(things, strings), e = await start(s, still), L = [], R = [], hear = n => { const d = e.render(n); L.push(...d.L); R.push(...d.R); };
  hear(0.2); await Throw.throws(async (cmd, ...a) => { if (cmd === 'tabletopLies') hear(0.05); return e.call(cmd, 0, 0, ...a); }, T, s, { what, from, way });
  while (L.length < secs * RATE) hear(0.05);
  return { L, R, e };
};
/** the machines at work, the song running */
const works = async (state, o, secs) => { const e = await start(state, { note: null, bpm: 120, ...o }); return { ...e.render(secs), e }; };

const BLOWS = {
  'brick on post': () => thrown([['piano'], ['out', 0, 120]], 'brick', [99, -90, 40], [0, 900, 60], 4, [[0, 0, 1, 0]]),
  'axe on piano lid': () => works(table([['piano', 0, 0, { LID: 0 }], ['axe', -94, 0, dials('axe', { EVERY: 2, AT: 25, FORCE: 1100, REACH: 60, STEP: 6 })], ['out', 0, 120]], [[0, 0, 2, 0]]), {}, 5),
  'falling grand': () => works(table([['in', -120, 0], ['the-drop', 0, 0, { DROP: 100, LANDS: 2, HEIGHT: 100 }], ['out', 160, 0]], [[0, 0, 1, 0], [1, 0, 2, 0]]), { bars: 8 }, 7),
  'sticks on snare': () => works(with_('snare', [['sticks', {}, [[1, 38, 1, 0.9], [5, 38, 1, 0.5], [9, 38, 1, 0.8], [12, 38, 10, 0.7], [24, 38, 1, 1]]]]), {}, 4.5),
  'boot on bass drum': () => works(table([['kick'], ['boot', 7, 56, dials('boot', { EVERY: 0, AT: 25, FORCE: 900, TOE: 0, REACH: 60 }), 270], ['out', 120, 0]], [[0, 0, 2, 0]]), {}, 4),
  'breaking pane': () => thrown([['pane'], ['out', 60, 60]], 'brick', [4, 60, 24], [0, -500, 60], 4),
};
/** so many seconds of that start, from the bar before them on */
const air = async (from, to) => {
  const p = T.START.find(q => q.id === 'bricks'), bar = 240 / p.brings.bpm, first = Math.floor(from / bar), e = await start(T.state(p), { note: null, bars: 32, bpm: p.brings.bpm, from: first });
  e.render(from - first * bar); return { ...e.render(to - from), e, down: DOWN / 2 };
};
if (process.argv.includes('--air')) Object.assign(BLOWS, { 'air 60 to 78': () => air(60, 78), 'air 105 to 125': () => air(105, 125) });

mkdirSync(dir, { recursive: true });
const names = Object.keys(BLOWS), order = names.map((_, i) => i); if (blind) for (let i = order.length - 1; i > 0; --i) { const k = Math.floor(Math.random() * (i + 1)); [order[i], order[k]] = [order[k], order[i]]; }
const key = [];
for (const [n, i] of order.entries()) {
  const name = names[i], d = await BLOWS[name](), file = blind ? `${n + 1}.wav` : name.replaceAll(' ', '-') + '.wav';
  writeFileSync(join(dir, file), wave(d)); key.push(`${file}  ${name}`);
  const off = (d.e.status().tabletop.bodies || []).filter(b => b[1] >= 0).length;
  console.log(blind ? file : `${file}: ${(d.L.length / RATE).toFixed(1)} s, peak ${db(peak(d)).toFixed(1)} dB, all of it ${db(rms(d)).toFixed(1)} dB, ${off} bodies of the things at the end`);
}
if (blind) writeFileSync(join(dir, 'key.txt'), key.join('\n') + '\n');
