// The public-domain scores (ui/spl/scores, written by tools/import_midi.mjs): every script runs headless as RUN runs it,
// leaves a whole song, and its notes and length are those counted from the source score (`events` in
// tools/repertoire.json). The sources themselves are not needed.
//   node tests/scores.test.mjs [ID ...]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { hashOf, heard, played, secondsOf, strokesOf } from '../tools/import_midi.mjs';
import { layOut, parse } from '../tools/lily_dynamics.mjs';

const at = f => new URL('../' + f, import.meta.url), json = f => JSON.parse(fs.readFileSync(at(f), 'utf8'));
const list = json('tools/repertoire.json'), index = json('ui/spl/scores/index.json').filter(e => !e.edition), ids = list.map(e => e.id), only = process.argv.slice(2);
const files = fs.readdirSync(at('ui/spl/scores')).filter(f => f.endsWith('.spl')).map(f => f.slice(0, -4));

// ---- the lists
assert.equal(new Set(ids).size, ids.length, 'two entries with one id');
assert.deepEqual(index.map(e => e.id), ids, 'the index lists every entry');
assert.deepEqual(files.sort(), json('ui/spl/scores/index.json').map(e => e.id).sort(), 'a script for every entry');
const marked = json('tools/repertoire-dynamics.json').pieces;
const LICENCES = ['Public Domain (Mutopia Project)', 'CC0 1.0 (OpenScore)', 'CC BY 3.0 (Mutopia Project)', 'CC BY 4.0 (Mutopia Project)', 'CC BY 4.0 (The Fryderyk Chopin Institute)', 'Public Domain (Internet Archive)', 'MIT (Stellate)'];
for (const e of list) {
  assert(LICENCES.includes(e.licence), e.id + ': licence ' + e.licence);
  for (const k of ['title', 'name', 'composer', 'dates', 'year', 'family', 'key', 'meter', 'encoder', 'about']) assert(e[k] && typeof e[k] === 'string', e.id + ': no ' + k);
  for (const k of ['source', 'file']) assert(/^https:\/\//.test(e[k]), e.id + ': no ' + k);
  assert(+e.year < 1929, e.id + ': ' + e.year);
  // (a setting of our own has its source beside the tools)
  if (e.licence === 'MIT (Stellate)') assert(fs.existsSync(at(`tools/scores/settings/${e.id}.ly`)) && e.encoder === 'Stellate', e.id + ': no setting');
}
for (const e of index) for (const k of ['title', 'composer', 'year', 'family', 'key', 'meter', 'bpm', 'bars', 'tracks', 'length', 'about', 'licence', 'source']) assert(e[k], e.id + ': the index has no ' + k);

// ---- the marks: a level holds, a hairpin goes to the next mark, a stress is one note's
{ const sc = { parts: [{ id: '0', notes: [0, 1, 2, 3, 4, 8, 9].map(t => ({ t, d: 1, n: 60, v: 80 })) }] }, v = played(sc, [[0, 'p', ''], [1, '<', ''], [4, 'f', ''], [8, 'sf', '']]).parts[0].notes.map(x => x.v);
  assert.equal(v[0], v[1]); assert(v[2] > v[1] && v[3] > v[2] && v[4] > v[3], 'a crescendo rises: ' + v); assert(v[5] > v[4] && v[6] === v[4], 'a sforzando is one note: ' + v);
  const l = layOut(parse("\\score { \\new Staff { c'4\\p d'8 e' \\times 2/3 { f'4\\< g' a' } | \\repeat unfold 2 { b'4\\f } r4 <c' e'>4-> } }").scores[0].m, false);
  assert.deepEqual(l.notes.map(n => +n.t.toFixed(3)), [0, 1, 1.5, 2, 2.667, 3.333, 4, 5, 7]); assert.deepEqual(l.marks.map(m => [+m.t.toFixed(3), m.x]), [[0, 'p'], [2, '<'], [4, 'f'], [5, 'f']]); assert(l.notes[8].accent); }

// ---- the songs
const H = createRequire(import.meta.url)('./headless.js').boot(); await H.ready;
const { S88: M, S88App: A, S88C: C, S88Spl: Spl, S88Doc: Doc } = globalThis.window; let notes = 0, seconds = 0, n = 0, printed = 0;
const editions = json('ui/spl/scores/index.json').filter(e => e.edition);
for (const e of [...list, ...editions]) {
  if (only.length && !only.includes(e.id)) continue;
  const text = fs.readFileSync(at(`ui/spl/scores/${e.id}.spl`), 'utf8'), head = text.split('\n').slice(0, 5).join('\n');
  assert(text.length < 150 * 1024, e.id + ': ' + text.length + ' bytes');
  if (!e.edition) for (const s of [e.title, e.composer, e.year, e.source, e.licence]) assert(head.includes(s), e.id + ': its head does not say ' + s);
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  Doc.begin(); let r; try { r = await Spl.run(text, A.splHost); } finally { Doc.end(); }
  assert(r.ok, e.id + ': line ' + r.line + ': ' + r.error);
  const song = M.song, got = heard(song), steps = song.sections.reduce((a, s) => a + s.bars * (s.repeat || 1), 0) * 16;
  assert(song.tracks.every(t => t.follow === 'OFF'), e.id + ': play the written notes');
  assert.equal(song.meter.num + '/' + song.meter.den, e.meter, e.id);
  for (const section of song.sections) {
    const scene = song.scenes.find(x => x.id === section.scene), prog = song.progs.find(x => x.id === scene.prog);
    assert(prog, e.id + ': no chords for ' + scene.name);
    assert.equal(prog.chords.reduce((n, c) => n + c.beats * 4, 0), section.bars * 16 * (section.repeat || 1), e.id + ': chords out of step at ' + scene.name);
  }
  // The hand-entered editions have no imported source event counts.
  if (e.edition) { assert.equal(song.tracks.length, e.tracks); ++printed; continue; }
  for (const [i, part] of e.parts.entries()) {
    const track = song.tracks[i];
    if (part.level != null) assert.equal(track.level, part.level, e.id + ' ' + part.name);
    if (part.wordsFrom != null) {
      assert.equal(track.wordsFrom, part.wordsFrom, e.id);
      /** @type {{notes: {w?: string}[]}[]} */
      const patterns = song.tracks[part.wordsFrom].patterns;
      assert.ok(patterns.some(p => p.notes.some(n => n.w)), e.id);
    }
    if (part.vowel) {
      assert.equal(track.vowel, part.vowel, e.id);
      assert.ok(index.find(/** @param {{id: string}} x */ x => x.id === e.id).credit.includes(e.vocalCredit), e.id);
    }
  }
  assert.equal(song.name, e.name); assert.equal(song.tracks.length, e.parts.length, e.id + ': tracks'); assert(song.tracks.length <= 8);
  for (const t of song.tracks) { assert(t.patterns.length >= 1 && t.patterns.length <= 64, e.id + ': patterns');
    for (const p of t.patterns) { assert(p.len <= 256, e.id + ': a pattern of ' + p.len); for (const x of p.notes) assert(x.s >= 0 && x.s < p.len && x.l > 0 && x.n >= 0 && x.n < 128 && x.v > 0 && x.v < 128, e.id + ': a note ' + JSON.stringify(x)); } }
  assert.equal(got.reduce((a, t) => a + t.length, 0), e.events.notes, e.id + ': notes');
  assert.equal(hashOf(got), e.events.onsets, e.id + ': onsets and pitches');
  assert.equal(strokesOf(song), e.events.strokes, e.id + ': lengths, loudness and how notes are joined');
  assert.equal(steps, e.events.steps, e.id + ': steps');
  assert(Math.abs(secondsOf(M, song) - e.events.seconds) < 0.1, e.id + ': seconds');
  // its loudness is the score's: the source's own, or the marks read from the engraving, or said to be ours
  const loud = song.tracks.flatMap(t => t.patterns.flatMap(p => p.notes.map(x => x.v))).sort((a, b) => a - b), from = marked[e.id], wide = loud[Math.floor(loud.length * 0.98)] - loud[Math.floor(loud.length * 0.02)];
  if (from) assert(text.includes(from.marks.length ? '\n# Dynamics: as printed in the score.' : '\n# The edition prints no dynamics'), e.id + ': its head does not say whose dynamics');
  if (from && new Set(from.marks.map(m => m[1]).filter(m => /^[pmf]/.test(m))).size > 2) assert(wide > 24, e.id + ': several marks, but its loudness covers only ' + wide);
  notes += e.events.notes; seconds += e.events.seconds; ++n;
}
console.log(`${n} scores, ${notes} notes, ${Math.round(seconds / 60)} minutes: they run, and match their sources' counts`);
if (printed) console.log(printed + ' hand-entered editions run with chords aligned to every section');
process.exit(0);
