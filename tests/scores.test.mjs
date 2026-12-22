// The public-domain scores (ui/spl/scores, written by tools/import_midi.mjs): every script runs headless as RUN runs it,
// leaves a whole song, and its notes and length are those counted from the source score (`events` in
// tools/repertoire.json). The sources themselves are not needed.
//   node tests/scores.test.mjs [ID ...]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { hashOf, heard, secondsOf } from '../tools/import_midi.mjs';

const at = f => new URL('../' + f, import.meta.url), json = f => JSON.parse(fs.readFileSync(at(f), 'utf8'));
const list = json('tools/repertoire.json'), index = json('ui/spl/scores/index.json').filter(e => !e.edition), ids = list.map(e => e.id), only = process.argv.slice(2);
const files = fs.readdirSync(at('ui/spl/scores')).filter(f => f.endsWith('.spl')).map(f => f.slice(0, -4));

// ---- the lists
assert.equal(new Set(ids).size, ids.length, 'two entries with one id');
assert.deepEqual(index.map(e => e.id), ids, 'the index lists every entry');
assert.deepEqual(files.sort(), json('ui/spl/scores/index.json').map(e => e.id).sort(), 'a script for every entry');
const LICENCES = ['Public Domain (Mutopia Project)', 'CC0 1.0 (OpenScore)'];
for (const e of list) {
  assert(LICENCES.includes(e.licence), e.id + ': licence ' + e.licence);
  for (const k of ['title', 'name', 'composer', 'dates', 'year', 'family', 'key', 'meter', 'encoder', 'about']) assert(e[k] && typeof e[k] === 'string', e.id + ': no ' + k);
  for (const k of ['source', 'file']) assert(/^https:\/\//.test(e[k]), e.id + ': no ' + k);
  assert(+e.year < 1929, e.id + ': ' + e.year);
}
for (const e of index) for (const k of ['title', 'composer', 'year', 'family', 'key', 'meter', 'bpm', 'bars', 'tracks', 'length', 'about', 'licence', 'source']) assert(e[k], e.id + ': the index has no ' + k);

// ---- the songs
const H = createRequire(import.meta.url)('./ui/harness.js').boot(); await H.ready;
const { S88: M, S88App: A, S88C: C, S88Spl: Spl, S88Doc: Doc } = globalThis.window; let notes = 0, seconds = 0, n = 0;
for (const e of list) {
  if (only.length && !only.includes(e.id)) continue;
  const text = fs.readFileSync(at(`ui/spl/scores/${e.id}.spl`), 'utf8'), head = text.split('\n').slice(0, 5).join('\n');
  assert(text.length < 150 * 1024, e.id + ': ' + text.length + ' bytes');
  for (const s of [e.title, e.composer, e.year, e.source, e.licence]) assert(head.includes(s), e.id + ': its head does not say ' + s);
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  Doc.begin(); let r; try { r = await Spl.run(text, A.splHost); } finally { Doc.end(); }
  assert(r.ok, e.id + ': line ' + r.line + ': ' + r.error);
  const song = M.song, got = heard(song), steps = song.sections.reduce((a, s) => a + s.bars * (s.repeat || 1), 0) * 16;
  assert.equal(song.name, e.name); assert.equal(song.tracks.length, e.parts.length, e.id + ': tracks'); assert(song.tracks.length <= 8);
  for (const t of song.tracks) { assert(t.patterns.length >= 1 && t.patterns.length <= 64, e.id + ': patterns');
    for (const p of t.patterns) { assert(p.len <= 256, e.id + ': a pattern of ' + p.len); for (const x of p.notes) assert(x.s >= 0 && x.s < p.len && x.l > 0 && x.n >= 0 && x.n < 128 && x.v > 0 && x.v < 128, e.id + ': a note ' + JSON.stringify(x)); } }
  assert.equal(got.reduce((a, t) => a + t.length, 0), e.events.notes, e.id + ': notes');
  assert.equal(hashOf(got), e.events.onsets, e.id + ': onsets and pitches');
  assert.equal(steps, e.events.steps, e.id + ': steps');
  assert(Math.abs(secondsOf(M, song) - e.events.seconds) < 0.1, e.id + ': seconds');
  notes += e.events.notes; seconds += e.events.seconds; ++n;
}
console.log(`${n} scores, ${notes} notes, ${Math.round(seconds / 60)} minutes: they run, and match their sources' counts`);
process.exit(0);
