// The words a song's singer is given (ui/stellate.js, "The words on the notes"): they can be said in the time there is,
// a word is not cut in two by a rest, a phrase begins with a word, and who sings behind sings the same.
//   node tests/sung-words.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), read = f => JSON.parse(readFileSync(root + f, 'utf8'));
const band = createRequire(import.meta.url)(root + 'ui/stellate.js');
band.setGenres(read('ui/genres.json'));
band.usePresets({ patches: read('ui/presets/patches.json'), kits: read('ui/presets/kits.json') });
const build = (genre, seed, more) => band.build(null, { genre, seed, ...more });

/** each time a singer's patterns are sung through: a list of notes, in order */
const passes = track => track.patterns.flatMap(p => {
  const vars = (p.subs || []).flatMap(s => s.vars.slice(1).map(v => v.notes));
  return [p.notes, ...vars].filter(ns => ns.length).map(ns => ns.slice().sort((a, b) => a.s - b.s));
});
const songs = ['DELTA BLUES', 'QAWWALI', 'SOPHISTI-POP', 'CHANSON', 'COUNTRY', 'GOSPEL POP'].flatMap(g => [1, 88].map(seed => [g, seed, build(g, seed)]));

for (const [genre, seed, song] of songs) {
  const at = `${genre} ${seed}`, step = 15 / song.bpm, lead = song.tracks[song.band.sung.track];
  let said = 0;
  for (const notes of passes(lead)) {
    const words = notes.filter(n => n.w), after = q => Math.max(...notes.filter(n => n.s < q.s).map(n => n.s + n.l), -99);
    said += words.length;
    words.forEach((n, i) => {
      if (!i) return;
      const gap = n.s - words[i - 1].s;
      assert.ok(gap === 0 || gap * step >= 0.12, `${at}: "${words[i - 1].w}" has ${(gap * step).toFixed(2)} s`);
      if (words[i - 1].w.endsWith('-')) assert.ok(n.s - after(n) < 4, `${at}: a rest in the word "${words[i - 1].w}${n.w}"`);
    });
    assert.ok(notes.filter(n => n.s === notes[0].s).some(n => n.w), `${at}: a pattern begins without a word`);
  }
  assert.ok(said > 30, `${at}: ${said} syllables in all`);
  // whoever sings with the lead, at the same time, says the same
  const text = new Set(passes(lead).flat().map(n => n.w).filter(Boolean));
  for (const t of song.tracks) if (t !== lead && t.patch?.ops?.some(o => o?.type === 'VOICE'))
    for (const n of passes(t).flat()) if (n.w) assert.ok(text.has(n.w), `${at}: ${t.name} sings "${n.w}", which is not in the song`);
}
// a lyric of one's own is sung as it was typed
const own = build('SOUL', 1, { lyric: 'paper moon over the sea' });
assert.ok(passes(own.tracks[own.band.sung.track]).flat().some(n => n.w === 'paper'));
console.log(`ok   the words fit the notes in ${songs.length} songs`);
