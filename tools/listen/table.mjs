// Each instrument on the Table for a listener: its starting table and the riff that comes with it, and then the same again while it is
// hit every bar. The snare, the marimba and the clavinet have instead: NAME-dry, the instrument alone with nothing done to it and nothing beside
// it, some strokes and a phrase; NAME-start, its starting table from the first bar; and where that table changes as it goes, NAME-later, the
// last of its round. 24 kHz, one channel, at most 19 seconds each. Nothing here is committed.
//   node tools/listen/table.mjs [KIND | all] [FOLDER]           (S88_ENGINE_DIR=FOLDER before it: with the engine built there.
// Without it it is ui/s88engine.wasm, which is these sounds only after a build of this tree: sh wasm/build.sh)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { start, T, SR } from '../../tests/table/harness.mjs';

const ALL = ['trombone', 'clarinet', 'cello', 'guitar', 'snare', 'marimba', 'clavinet'], [which = 'all', folder = 'build/listen/table'] = process.argv.slice(2), to = resolve(folder), BPM = 120, MOST = 18.9; mkdirSync(to, { recursive: true });
/** half the rate: a windowed sinc under 11 kHz, every second sample */
const half = x => { const N = 48, h = Array.from({ length: 2 * N + 1 }, (_, i) => { const n = i - N, w = 0.42 + 0.5 * Math.cos(Math.PI * n / N) + 0.08 * Math.cos(2 * Math.PI * n / N), f = 11000 / SR; return w * (n ? Math.sin(2 * Math.PI * f * n) / (Math.PI * n) : 2 * f); }); return Float32Array.from({ length: x.length >> 1 }, (_, i) => { let s = 0; for (let k = 0; k <= 2 * N; ++k) s += h[k] * (x[2 * i + k - N] || 0); return s; }); };
/** what is played on each alone: [sixteenth, key, sixteenths, velocity], 120 to the minute */
const run = (l, at, step, long, v) => l.map((n, i) => [at + i * step, n, long, typeof v === 'number' ? v : Math.round(v[0] + (v[1] - v[0]) * i / (l.length - 1))]);
const DRY = {
  // eight loud ones, one from nothing to all it has, the stick over the rim, and a little of a march
  snare: [...run(Array(8).fill(38), 0, 4, 2, 118), ...run(Array(16).fill(38), 36, 2, 1, [22, 126]), ...run(Array(4).fill(37), 72, 4, 2, [80, 116]), ...[[0, 112], [3, 40], [4, 96], [6, 46], [7, 34], [8, 108], [10, 42], [11, 60], [12, 100], [14, 50], [15, 70], [16, 122]].map(([a, v]) => [92 + a, 38, 1, v])],
  marimba: [...run([48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84], 0, 2, 2, [70, 104]), ...[[48, 55, 64, 72], [53, 60, 69, 77], [55, 62, 71, 79], [48, 60, 67, 76]].flatMap((c, i) => c.map(n => [48 + i * 8, n, 8, 92 - i * 6])), ...run(Array(8).fill(60), 84, 4, 2, [24, 124])],
  clavinet: [...run([41, 41, 41, 41, 41, 41, 53, 53, 53, 53, 53, 53, 65, 65, 65, 65, 65, 65], 0, 3, 2.5, 0).map((q, i) => [...q.slice(0, 3), [24, 45, 66, 87, 108, 127][i % 6]]), ...T.START.find(p => p.id === 'clavinet-funk').riff.notes.filter(q => q[0] < 32).map(q => [58 + q[0], ...q.slice(1, 4)]), ...[41, 48, 53, 57, 60].map(n => [94, n, 12, 90])],
};
const take = async (name, state, bpm, notes, secs, { from = 0, hit = null } = {}) => {
  const e = await start(state, { bpm, notes, bars: Math.max(1, Math.ceil(Math.max(...notes.map(q => q[0] + 1)) / 16)) }), y = new Float32Array(Math.round((secs - from) * SR)); let at = -Math.round(from * SR);
  const go = to_ => { while (at / SR < to_ - 1e-6) { const b = e.render(Math.min(1, to_ - at / SR)); for (let i = 0; i < b.L.length; ++i, ++at) if (at >= 0 && at < y.length) y[at] = (b.L[i] + b.R[i]) / 2; } };
  if (hit) for (let t = hit.from; t < hit.to; t += 2) { go(t + 0.75); e.call('tabletopHand', 0, 0, hit.slot, 'HIT', 0, 0.5, 0.8); }
  go(secs - from);
  const x = half(y); let most = 0; for (const v of x) most = Math.max(most, Math.abs(v)); const g = 0.7 / (most || 1), b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR / 2, 24); b.writeUInt32LE(SR, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(v * g * 32767), 44 + i * 2)); const f = join(to, name + '.wav'); writeFileSync(f, b); console.log(`${f}  ${(x.length / SR * 2).toFixed(1)} s, made ${(20 * Math.log10(g)).toFixed(1)} dB louder${hit ? '; hit from ' + hit.from.toFixed(1) + ' s' : ''}`);
};
for (const kind of which === 'all' ? ALL : [which]) {
  const p = JSON.parse(readFileSync(new URL(`../../ui/table/things/${kind}/start.json`, import.meta.url), 'utf8')), state = T.state(p), n = p.riff.steps, mine = p.things.find(t => t.kind === kind), again = k => Array.from({ length: k }, (_, i) => p.riff.notes.map(([at, key, l, v]) => [at + i * n, key, l, v])).flat();
  if (!DRY[kind]) { const pass = n * 60 / BPM / 4, twice = Math.max(1, Math.floor(MOST / 2 / pass)); await take(kind, state, BPM, again(2 * twice), Math.min(MOST, 2 * twice * pass + 1.5), { hit: { from: twice * pass, to: 2 * twice * pass, slot: mine.slot } }); continue; }
  const out = p.things.find(t => t.kind === 'out'), alone = T.state({ things: [{ ...mine, set: kind === 'clavinet' ? mine.set : {}, lies: [] }, out], strings: [[mine.slot, 0, out.slot, 0, 60, 0]], mics: p.mics }), last = Math.max(...DRY[kind].map(q => q[0]));
  const bpm = p.brings?.bpm || BPM, bar = 240 / bpm, round = (p.bars || 4) * bar; await take(kind + '-dry', alone, 120, DRY[kind], Math.min(MOST, last / 8 + 2)); await take(kind + '-start', state, bpm, again(Math.ceil(MOST / bar * 16 / n)), MOST);
  if (p.gestures && round > MOST) await take(kind + '-later', state, bpm, again(Math.ceil(round / bar * 16 / n)), round, { from: round - MOST });
}
