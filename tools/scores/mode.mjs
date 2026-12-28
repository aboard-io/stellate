// SPDX-License-Identifier: MIT
// A key signature fits a major key and its relative minor alike. The notes
// tell them apart: where the bass comes to rest, and the raised seventh.
import { gunzipSync } from 'node:zlib';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Every pitched note of a stored score: [start, midi-like pitch, length]. */
export function notesOf(blob) {
  if (!blob || blob[0] !== 31) return [];
  const out = [];
  for (const track of gunzipSync(blob).toString().split(/^# ---- /m).slice(1)) {
    if (/mode: "DRUM|name: "[^"]*percussion/i.test(track)) continue;
    let start = 0;
    for (const pat of track.matchAll(/"len": (\d+), notes: \[([\s\S]*?)\]\s*}/g)) {
      for (const m of pat[2].matchAll(/\[(\d+), "([A-G])([#b]?)(-?\d+)"(?:, ([\d.]+))?/g))
        out.push([start + Number(m[1]), 12 * Number(m[4]) + PC[m[2]] + (m[3] === '#' ? 1 : m[3] ? -1 : 0), Number(m[5] || 1)]);
      start += Number(pat[1]);
    }
  }
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

/** What speaks for the relative minor of `major` (0 to 11), and what against. */
export function signs(notes, major) {
  if (notes.length < 8) return null;
  const minor = (major + 9) % 12, w = Array(12).fill(0), of = n => ((n % 12) + 12) % 12;
  let all = 0;
  for (const [, n, len] of notes) { const l = Math.min(len, 16); w[of(n)] += l; all += l; }
  const share = pc => w[(pc + 24) % 12] / all;
  const end = Math.max(...notes.map(([t, , l]) => t + l));
  const last = notes.filter(([t, , l]) => t + l >= end - 1), first = notes.filter(([t]) => t < notes[0][0] + 16);
  const low = l => of(Math.min(...l.map(x => x[1]))), high = l => of(Math.max(...l.map(x => x[1])));
  const is = (pc, l) => (pc === minor ? 1 : pc === major ? -1 : 0) * l;
  return [1, is(low(last), 1), is(high(last), 1), is(low(first), 1),
    10 * (share(minor) - share(major)), 10 * (share(minor + 7) - share(major + 7)),
    10 * share(minor + 11), last.some(x => of(x[1]) === (major + 7) % 12) ? 1 : 0];
}

// Learned from 1,034 scores whose title names the key, tried on 520 others:
// 95.7% right, where the signature alone gave 55.9% (build/mode-fit.mjs).
const WEIGHTS = [-0.23, 0.93, 0.96, 1.09, 0.95, 0.77, 0.97, -0.79];

/** A filed major or minor key, told by its notes. Its signature stays. */
export function keyFromNotes(pc, mode, blob) {
  if (mode !== 'major' && mode !== 'minor') return { pc, mode };
  const major = mode === 'minor' ? (pc + 3) % 12 : pc;
  const f = signs(notesOf(blob), major);
  if (!f) return { pc, mode };
  return f.reduce((sum, v, i) => sum + v * WEIGHTS[i], 0) > 0
    ? { pc: (major + 9) % 12, mode: 'minor' } : { pc: major, mode: 'major' };
}
