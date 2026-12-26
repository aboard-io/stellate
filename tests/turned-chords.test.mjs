// A turned chord (C/E) is heard in the song: node tests/turned-chords.test.mjs (S88_ENGINE_DIR: another build of the engine)
// The bass plays the note asked for in place of the root, whole chords go to the nearest notes, and a chord with its
// root at the bottom plays as it always has.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url), ui = new URL('../ui/', import.meta.url).pathname, base = path.resolve(process.env.S88_ENGINE_DIR || ui, 's88engine');
const m = await require(base + '.js')({ wasmBinary: fs.readFileSync(base + '.wasm'), print() {}, printErr() {} });
m._s88_init(48000, 128);
const text = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
const call = (cmd, ...args) => { const a = text(cmd), b = text(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } };
const song = name => JSON.parse(fs.readFileSync(ui + 'songs/' + name + '.json', 'utf8'));
const NAMES = 'C C# D D# E F F# G G# A A# B'.split(' '), nameOf = n => NAMES[n % 12] + (Math.floor(n / 12) - 1);
/** what a track plays in a bar of a scene: the notes struck together, joined, from the lowest */
const heard = (s, scene, name, bar) => {
  const t = s.tracks.findIndex(x => x.name === name), one = structuredClone(s), at = {};
  one.scenes.forEach((c, k) => { if (k !== scene) c.pats = c.pats.map(() => -1); });
  call('setSong', JSON.stringify(one));
  for (const n of call('render', t, s.scenes[scene].pats[t], 4)) if (n.s >> 4 === bar) (at[n.s] ||= []).push(n.n);
  return Object.values(at).map(l => l.sort((a, b) => a - b).map(nameOf).join(' '));
};
const turned = (s, i, how) => { const x = structuredClone(s); Object.assign(x.progs[0].chords[i], how); return x; };

{ // a bass, and chords over it: G in the second bar of New River
  const s = song('new-river'), e = turned(s, 1, { inv: 1 }), sc = 1;
  assert.deepEqual(heard(s, sc, 'BASS', 1), ['G2', 'G2', 'D3', 'G2', 'B2']);
  assert.deepEqual(heard(e, sc, 'BASS', 1), ['B2', 'B2', 'D3', 'B2', 'B2'], 'the third where it had the root; its fifth stays');
  for (const bar of [0, 2, 3]) for (const t of ['BASS', 'PIANO']) assert.deepEqual(heard(e, sc, t, bar), heard(s, sc, t, bar), 'the chords beside it are as they were');
  assert.deepEqual(heard(turned(s, 1, { bass: 'G' }), sc, 'BASS', 1), heard(s, sc, 'BASS', 1), 'its own root below changes nothing');
  assert.deepEqual(heard(turned(s, 1, { pedal: { note: 'D', span: 1 } }), sc, 'BASS', 1).slice(0, 3), ['D2', 'D2', 'D3'], 'a held bass is the lowest note there is');
  assert.deepEqual(heard(turned(s, 1, { inv: 1, addBass: 1 }), sc, 'BASS', 1), heard(s, sc, 'BASS', 1), 'the root doubled below is under the inversion');
  assert.deepEqual(heard(turned(s, 1, { voicing: [4, 7, 12] }), sc, 'BASS', 1), heard(e, sc, 'BASS', 1), 'placed by hand with the third lowest');
}

{ // no bass follows in River: the keys put the note at the bottom themselves, and what is as written stays
  const s = song('river'), e = turned(s, 1, { inv: 1 }), sc = s.scenes.findIndex(c => c.pats[1] === 1 && c.pats[2] === 0);
  assert.deepEqual(heard(s, sc, 'KEYS', 1), ['A#3 D4 F4 A4'], 'the chord that is written: Bbmaj7');
  assert.deepEqual(heard(e, sc, 'KEYS', 1), ['D4 F4 A4 A#4'], 'Bbmaj7/D');
  assert.deepEqual(heard(e, sc, 'BASS', 1), heard(s, sc, 'BASS', 1));

  // every sound made to follow: the bass sounds as it did over the chords as they were, and turns with them now
  const out = call('adoptFollow', JSON.stringify(s), 1), all = structuredClone(s);
  all.tracks.forEach((t, i) => { if (t.mode !== 3 && t.follow === 'OFF') Object.assign(t, { follow: out.tracks[i].follow, patterns: out.tracks[i].patterns }); });
  assert.equal(all.tracks[1].follow, 'DEGREE');
  for (const bar of [0, 1, 2, 3]) assert.deepEqual(heard(all, sc, 'BASS', bar), heard(s, sc, 'BASS', bar), 'bar ' + bar);
  const both = turned(all, 1, { inv: 1 });
  assert.deepEqual(heard(both, sc, 'BASS', 1), ['D2', 'D2', 'D2', 'D2', 'D2', 'D2', 'D2', 'D3']);
  assert.deepEqual(heard(both, sc, 'KEYS', 1), ['A#3 D4 F4 A4'], 'over a bass, each note goes to the nearest: here, nowhere');
}

{ // a pattern that reads the chords by itself (a THEME) turns too
  const s = song('band-river-road'), e = turned(s, 1, { inv: 1 }), sc = s.scenes.findIndex(c => c.pats.every((p, i) => i > 1 || p >= 0));
  const was = heard(s, sc, 'BASS', 1), is = heard(e, sc, 'BASS', 1);
  assert.ok(was.some(x => /F#/.test(x)) && !is.some(x => /F#/.test(x)) && is.some(x => /A#/.test(x)), was + ' / ' + is);
}
console.log('turned chords: ok');
