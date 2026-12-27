#!/usr/bin/env node
// WHAT CHORD FOLLOWS WHAT, counted in the progressions of the app's own genres (M.band.chordLibrary), each progression once.
// Written to ui/os/music/chord-habits.js, which ui/os/music/chord-why.js asks when it offers a chord.
//   node tools/chord_habits.mjs            write it
//   node tools/chord_habits.mjs --check    is it as the genres have it?
//   node tools/chord_habits.mjs --test     how often is the chord that came next among those offered? Taught by one half of the
//                                          progressions and asked about the other, both ways round
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(root, 'ui/os/music/chord-habits.js');
await createRequire(import.meta.url)(join(root, 'tests/headless.js')).boot().ready;
const { S88: M, S88ChordWhy: Why } = globalThis.window, mod = n => ((n % 12) + 12) % 12, LONGEST = 32;

/** every progression that differs from the others by its chords, seen from its home */
const progressions = () => {
  const found = new Map();
  for (const { name } of M.band.genres()) {
    const scale = M.band.scaleOfGenre(name); if (!M.SCALES[scale]) continue;
    const s = { ...M.song, key: 0, scale, band: { ...M.song.band, genre: name } }, minor = M.SCALES[scale].includes(3) && !M.SCALES[scale].includes(4);
    for (const { items } of M.band.chordLibrary(s, 0)) for (const { chords } of items) {
      if (!chords || chords.length < 2 || chords.length > LONGEST) continue;
      const read = chords.map(c => M.chordPcs(c, 0, scale)); if (read.some(x => !x)) continue;
      const names = chords.map((c, i) => mod(read[i].root) + ' ' + (c.q || 'MAJ')), id = minor + '|' + names.join(',');
      if (!found.has(id)) found.set(id, { id, minor, scale, chords, names });
    }
  }
  return [...found.values()];
};
/** { major, minor }: what came after each chord, and how many times, the commonest first */
const count = list => {
  const all = { major: {}, minor: {} };
  for (const { minor, names } of list) names.forEach((to, i) => {
    const from = names[i - 1]; if (!i || from === to) return;
    const after = all[minor ? 'minor' : 'major'][from] ||= {}; after[to] = (after[to] || 0) + 1;
  });
  const row = after => Object.entries(after).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([to, n]) => to + ' ' + n).join(', ');
  const byRoot = (a, b) => parseInt(a) - parseInt(b) || (a < b ? -1 : 1);
  return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, Object.fromEntries(Object.keys(v).sort(byRoot).map(from => [from, row(v[from])]))]));
};
const text = habits => `// WRITTEN BY tools/chord_habits.mjs, not by hand: what chord follows what in the progressions of the app's genres, in a major key and in
// a minor one. A chord is its root's distance from home in keys, and its kind; after what follows it, how many times it did.
(function (/** @type {any} */ root) {
'use strict';
root.S88ChordHabits = ${JSON.stringify(habits, null, 2).replace(/"(\w+)": \{/g, '$1: {').replace(/"/g, "'")};
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88ChordHabits;
})(typeof window !== 'undefined' ? window : globalThis);
`;

const list = progressions(), way = process.argv[2];
if (way === '--test') {
  const half = id => { let n = 7; for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n % 2; }, same = (a, b, s) => M.chordPcs(a, 0, s).root === M.chordPcs(b, 0, s).root && (a.q || 'MAJ') === (b.q || 'MAJ');
  const missed = {}; let moves = 0, offered = 0, first = 0, instead = 0, there = 0;
  for (const h of [0, 1]) {
    globalThis.window.S88ChordHabits = count(list.filter(x => half(x.id) !== h));
    for (const { id, scale, chords, names, minor } of list) if (half(id) === h) chords.forEach((c, i) => {
      if (!i || names[i] === names[i - 1]) return;
      const s = { ...M.song, key: 0, scale }, got = Why.offers(chords.slice(0, i), s, i - 1, {}), at = got.findIndex(f => same(f.chord, c, scale)); ++moves;
      if (at >= 0) ++offered; else { const k = (minor ? 'minor ' : 'major ') + names[i - 1] + ' > ' + names[i]; missed[k] = (missed[k] || 0) + 1; }
      if (at === 0) ++first;
      if (i < chords.length - 1) { ++there; if (Why.offers(chords.map((x, j) => (j === i ? { ...x, deg: 'I', root: undefined, q: 'SUS4' } : x)), s, i, { set: true }).some(f => same(f.chord, c, scale))) ++instead; }
    });
  }
  const p = (a, b) => (100 * a / b).toFixed(1);
  console.log(`${list.length} progressions, ${moves} changes of chord. Among those offered: ${p(offered, moves)} in 100, and between two chords ${p(instead, there)}`);
  console.log('missed most: ' + Object.entries(missed).sort((a, b) => b[1] - a[1]).slice(0, 14).map(x => x.join(': ')).join(', '));
} else {
  const now = text(count(list));
  if (way === '--check') { const ok = readFileSync(OUT, 'utf8') === now; console.log(ok ? 'chord habits: as the genres have them' : 'chord habits: out of date. Run node tools/chord_habits.mjs'); process.exit(ok ? 0 : 1); }
  writeFileSync(OUT, now); console.log(`chord habits: ${list.length} progressions -> ui/os/music/chord-habits.js, ${now.length} bytes`);
}
process.exit(0);
