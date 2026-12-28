// SPDX-License-Identifier: MIT
import { gunzipSync } from 'node:zlib';

// One character per interval. Ignore repeated pitches for alignment, but
// retain them in the original tune index used by keyboard searches.
export function line(intervals) {
  return String.fromCharCode(...intervals.filter(Boolean).map(x => x + 128));
}

export function openings(row) {
  return [...new Set([row.tune_open, row.tune, row.tune_mid]
    .filter(Boolean).map(s => line(s.split(' ').map(Number))))];
}

// Only read note tuples emitted by SongSpl.write. Never execute an upload.
export function splLines(blob) {
  if (!blob || blob[0] !== 31) return [];
  const text = gunzipSync(blob).toString();
  const top = new Map(), lines = new Set();
  function add(events) {
    const p = [...events.keys()].sort((a, b) => a - b).slice(0, 160).map(t => events.get(t));
    const s = line(p.slice(1).map((v, i) => v - p[i]));
    if (s.length >= 10) lines.add(s);
  }
  for (const track of text.split(/^# ---- /m).slice(1)) {
    if (/mode: "DRUM|name: "[^"]*percussion/i.test(track)) continue;
    const events = new Map();
    let start = 0;
    for (const pat of track.matchAll(/"len": (\d+), notes: \[([\s\S]*?)\]\s*}/g)) {
      for (const m of pat[2].matchAll(/\[(\d+), "([A-G])([#b]?)(-?\d+)"/g)) {
        const t = start + Number(m[1]);
        const n = 12 * Number(m[4]) + 'C D EF G A B'.indexOf(m[2])
          + (m[3] === '#' ? 1 : m[3] ? -1 : 0);
        events.set(t, Math.max(n, events.get(t) ?? n));
      }
      start += Number(pat[1]);
      if (events.size >= 160) break;
    }
    add(events);
    for (const [t, n] of events) top.set(t, Math.max(n, top.get(t) ?? n));
  }
  add(top);
  return [...lines];
}

// A rare seed buys a local comparison, never a join by itself. Align
// around it in both directions, allowing a pickup or a few changed notes.
function extend(a, b, i, j, step) {
  let score = 0, best = 0;
  while (i >= 0 && j >= 0 && i < a.length && j < b.length && best - score < 5) {
    if (a[i] === b[j]) score++;
    else {
      score -= 2;
      if (a[i + step] === b[j] && a[i + 2 * step] === b[j + step]) i += step;
      else if (a[i] === b[j + step] && a[i + step] === b[j + 2 * step]) j += step;
    }
    best = Math.max(best, score);
    i += step;
    j += step;
  }
  return best;
}

export function similarity(a, b) {
  let best = 0;
  for (let i = 0; i <= a.length - 7; i++) {
    const seed = a.slice(i, i + 7);
    const j = b.indexOf(seed);
    if (j < 0 || new Set(seed).size < 4) continue;
    const length = 7 + extend(a, b, i - 1, j - 1, -1)
      + extend(a, b, i + 7, j + 7, 1);
    best = Math.max(best, length);
    if (best >= Math.min(a.length, b.length)) break;
    i += 4;
  }
  return best;
}

// Two passes keep singleton grams out of the inverted index. Hash
// collisions only increase frequency. Verify actual strings before use.
export function matches(lines, visit) {
  const mask = (1 << 23) - 1;
  const counts = new Uint8Array(mask + 1);
  function grams(s, emit) {
    for (let i = 0; i <= s.length - 7; i++) {
      let h = 0;
      for (let j = i; j < i + 7; j++) h = Math.imul(h, 53) + s.charCodeAt(j);
      emit((h ^ (h >>> 16)) & mask);
    }
  }
  for (const streams of lines) {
    for (const s of streams) grams(s, h => { if (counts[h] < 255) counts[h]++; });
  }
  const heads = new Int32Array(mask + 1);
  const next = new Int32Array(1 + lines.length * 48);
  const owners = new Int32Array(next.length);
  let at = 0;
  for (let i = 0; i < lines.length; i++) {
    const seeds = new Set(), votes = new Map();
    for (const s of lines[i]) grams(s, h => {
      if (counts[h] > 1 && counts[h] <= 96) seeds.add(h);
    });
    for (const h of [...seeds].sort((a, b) => counts[a] - counts[b] || a - b).slice(0, 48)) {
      for (let k = heads[h]; k; k = next[k]) {
        const j = owners[k];
        votes.set(j, (votes.get(j) || 0) + Math.log2(192 / counts[h]));
      }
      next[++at] = heads[h];
      owners[at] = i;
      heads[h] = at;
    }
    for (const [j, weight] of votes) {
      if (weight < 12) continue;
      let score = 0;
      for (const a of lines[i]) for (const b of lines[j]) {
        if (Math.min(a.length, b.length) > score) score = Math.max(score, similarity(a, b));
      }
      if (score >= 10) visit(i, j, score, weight);
    }
  }
}
