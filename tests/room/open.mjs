// THE READY-MADE TABLES IN THE OPEN: what is heard by the microphones and what goes down a cord to the way out.
//   begin(m, start, { cords })    the start in a fresh song, played by its own notes, or by a few if it has none. cords: false takes those to the way out off
//   hear(m, secs)                 { lufs, peak, first, L, R } of the song as it is
//   step(a, b)                    how far two takes are from each other: { level (dB), tone (dB, the furthest of seven octaves) }
//   check(m, start)               { wrong, moves, lufs }: a start with no cord is as loud as it was by its cord (open.json), and a microphone moved by a metre is heard
import { readFileSync } from 'node:fs';
import { playing, db } from './sound.mjs';
const WAS = JSON.parse(readFileSync(new URL('open.json', import.meta.url), 'utf8')); // (LUFS over 16 s of each start on its cord, before it was taken off)
/** what a metre must change, in dB: how loud one ear is, or one octave of the seven */
const MOVES = 1; // (not asked of a start with players: each has a near microphone of its own, which is louder than the pair)
const RATE = 48000;
/** ITU-R BS.1770: K-weighted, 400 ms at a time, what is quiet left out (as tools/stage_takes.mjs has it) */
export function loudness(...ears) {
  const block = 0.4 * RATE, hop = block / 4, z = [];
  for (const x of ears) {
    const y = new Float64Array(x.length); let a = 0, b = 0, c = 0, d = 0;
    for (let i = 0; i < x.length; ++i) { const u = 1.53512485958697 * x[i] + a; a = -2.69169618940638 * x[i] + 1.69065929318241 * u + b; b = 1.19839281085285 * x[i] - 0.73248077421585 * u; const v = u + c; c = -2 * u + 1.99004745483398 * v + d; d = u - 0.99007225036621 * v; y[i] = v * v; }
    for (let k = 0, i = 0; i + block <= y.length; i += hop, ++k) { let e = 0; for (let j = i; j < i + block; ++j) e += y[j]; z[k] = (z[k] || 0) + e / block; }
  }
  const over = floor => { const q = z.filter(e => -0.691 + 10 * Math.log10(e + 1e-30) > floor); return q.length ? -0.691 + 10 * Math.log10(q.reduce((s, e) => s + e, 0) / q.length) : -100; };
  return over(over(-70) - 10);
}
export const cords = s => s.strings.map((q, i) => [q, i]).filter(([q]) => !q[5] && s.things.find(t => t.slot === q[2])?.kind === 'out').map(([, i]) => i);
/** notes for what is played by hand */
const HAND = [[0, 60, 3], [4, 64, 3], [8, 67, 3], [12, 60, 3], [16, 55, 6], [24, 62, 6]];
export async function begin(m, start, { cords: keep = true, change = null } = {}) {
  m.fresh(); const r = await m.did('tabletop.use', { preset: start.id, t: 1 }); if (!r.ok) throw new Error(`${start.id}: ${r.why || r.threw}`);
  const t = m.M.song.tracks.findIndex(x => x.host?.id === 'tabletop'), row = m.M.song.tracks[t], hand = !start.riff && !start.players?.length && !start.things.some(x => m.T.kind(x.kind).gear || x.roll);
  if (hand || start.from === 'TRACK') { await m.did('track.select', { t }); await m.w.S88Spl.run(`note.add notes=${JSON.stringify(HAND.map(q => [...q, 100]))}`, m.A.splHost, undefined); }
  if (!keep) for (const i of cords(m.table()).reverse()) await m.did('tabletop.untie', { string: i });
  if (change) await change(m); return { hand, notes: row.patterns[0].notes.length };
}
export async function hear(m, secs = 16) { const q = (await playing(m)).render(secs, true); return { ...q, lufs: loudness(q.L, q.R) }; }
const bands = x => { const out = []; let low = new Float64Array(x.length), was = x; for (const hz of [125, 250, 500, 1000, 2000, 4000]) { const k = 1 - Math.exp(-2 * Math.PI * hz / RATE); let a = 0, b = 0, e = 0; for (let i = 0; i < x.length; ++i) { a += k * (x[i] - a); b += k * (a - b); const v = b - low[i]; low[i] = b; e += v * v; } out.push(e); } let e = 0; for (let i = 0; i < x.length; ++i) e += (was[i] - low[i]) ** 2; out.push(e); return out; };
export function step(a, b) {
  const p = bands(a.L), q = bands(b.L), u = bands(a.R), v = bands(b.R), sum = l => l.reduce((n, x) => n + x, 0), all = [sum(p) + sum(u), sum(q) + sum(v)], level = Math.max(...[[p, q], [u, v]].map(([x, y]) => Math.abs(10 * Math.log10((sum(y) + 1e-12) / (sum(x) + 1e-12)))));
  let tone = 0; for (let i = 0; i < p.length; ++i) { const x = (p[i] + u[i]) / all[0], y = (q[i] + v[i]) / all[1]; if (Math.max(x, y) > 0.01) tone = Math.max(tone, Math.abs(10 * Math.log10((y + 1e-9) / (x + 1e-9)))); } return { level, tone };
}
export async function check(m, start) {
  const wrong = [], say = (rule, says) => wrong.push({ rule, says }); await begin(m, start); const s = m.table(), n = cords(s).filter(i => m.T.at(s, s.strings[i][0]).kind !== 'in').length;
  if (n) return { wrong }; // (the way in itself has no place in the air. tools/table-things.mjs asks each of these for its reason)
  const q = await hear(m), was = WAS[start.id]; if (was != null && Math.abs(q.lufs - was) > 1) say('loud', `${start.id} is at ${q.lufs.toFixed(1)} LUFS, and was at ${was} by its cord`); if (q.peak >= 1) say('clips', `${start.id} comes to ${db(q.peak).toFixed(1)} dB`);
  const here = await hear(m, 8), [x, y, z] = s.mics[0]; let moves = 0; for (const [dx, dy] of [[-100, 0], [0, 100]]) { await m.did('tabletop.mic', { k: 0, x: x + dx, y: y + dy, z }); const d = step(here, await hear(m, 8)); moves = Math.max(moves, d.level, d.tone); }
  if (moves < MOVES && !start.players) say('deaf', `${start.id}: a microphone moved by a metre changes ${moves.toFixed(1)} dB`); return { wrong, moves, lufs: q.lufs, was, peak: db(q.peak) };
}
export { db };
