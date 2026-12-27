// The sets of scores in the library (Songs, Scores, a composer, a set): every piece is there, in the order of the catalogue, has a
// credit, and opens. And the reader of LilyPond that brings them in (tools/lily_notes.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { notesOf, scoresOf } from '../tools/lily_notes.mjs';

const need = createRequire(import.meta.url), json = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const index = json('ui/spl/scores/index.json'), credits = fs.readFileSync(new URL('../ui/CREDITS.txt', import.meta.url), 'utf8');
const H = need('./headless.js').boot(); await H.ready;
for (const f of ['lib/l10n', 'music-labels', 'library-families', 'kit/genre-picks', 'kit/shelf']) need('../ui/' + f);
const l10n = need('../ui/lib/l10n'), Shelf = globalThis.S88Shelf, source = need('../ui/library-source.js');

// the library with only the scores in it, as ui/browse.js hands them over
const families = new Map();
for (const raw of index) {
  const it = { kind: 'repertoire', id: raw.id, uid: 'repertoire:' + raw.id, raw }, at = Shelf.place(it);
  if (!families.has(at.head)) families.set(at.head, { id: 'songs.' + at.head, name: at.head, items: [] });
  families.get(at.head).items.unshift({ id: it.uid, name: raw.title, says: raw.composer, icon: Shelf.icon(it), shelf: 'songs', src: it, set: at.set, no: raw.no });
}
const lib = source.create({ l10n, folders: globalThis.S88LibraryFamilies, browse: { shelves: [{ id: 'songs', icon: 'pSong', families: [...families.values()] }], get: () => null } });
const inside = async (...names) => { let c = await lib.chunk('lib'); for (const n of names) { const i = c.names.indexOf(n, 1); assert(i > 0, n + ' is not in ' + c.names.slice(1).join(', ')); c = await lib.chunk(c.ids[i]); } return c.names.slice(1); };

const WTC = 'The Well-Tempered Clavier, Book I';
const SETS = {
  'Bach, Johann Sebastian': {
    [WTC]: ['Prelude 1 in C major, BWV 846', 'Fugue 1 in C major, BWV 846', 'Fugue 16 in G minor, BWV 861', 'Prelude 20 in A minor, BWV 865', 'Prelude 24 in B minor, BWV 869'],
    'Goldberg Variations': ['Goldberg Variations: Aria', ...[5, 8, 10, 11, 13, 17, 18, 20, 22, 23, 29].map(n => 'Goldberg Variation ' + n)].map(x => x + ', BWV 988') },
  'Beethoven, Ludwig van': {
    'Piano sonatas': ['Sonata in C minor, Op. 13: Adagio cantabile', 'Sonata in C minor, Op. 13: Rondo', 'Sonata in F minor, Op. 57: Andante con moto'],
    'Bagatelles and other piano pieces': ['Fur Elise, WoO 59', 'Rondo a capriccio in G major, Op. 129'] },
  'Chopin, Frederic': {
    Nocturnes: ['Nocturne in B major, Op. 9 No. 3', 'Nocturne in D flat major, Op. 27 No. 2'],
    Preludes: [['A minor', 2], ['E minor', 4], ['B minor', 6], ['A major', 7], ['D flat major', 15], ['C minor', 20]].map(([k, n]) => `Prelude in ${k}, Op. 28 No. ${n}`) },
  'Mendelssohn, Felix': { 'Songs Without Words': ['Venetian Gondola Song, Op. 30 No. 6'] },
};
for (const [who, sets] of Object.entries(SETS)) for (const [set, want] of Object.entries(sets))
  test(who + ': ' + set, async () => assert.deepEqual(await inside('Songs', 'Scores', who, set), want));

test('the composers are in order, and every score is in the folder of its own', async () => {
  const names = await inside('Songs', 'Scores'), known = names.filter(n => n !== 'Traditional');
  assert.deepEqual(known, known.toSorted((a, b) => a.localeCompare(b, 'en'))); assert.equal(names.at(-1), 'Traditional'); assert(names.length > 45);
  assert.equal(lib.total('lib/songs/@scores'), index.length);
  assert.deepEqual((await inside('Songs', 'Scores', 'Bach, Johann Sebastian')).slice(0, 2), [WTC, 'Goldberg Variations']);
  for (const e of index) if (e.set) assert(Shelf.SETS.includes(e.set), e.id + ': ' + e.set);
});
test('every piece has its source, its licence and who made the edition', () => {
  for (const e of index.filter(e => !e.edition)) { assert(/^https:/.test(e.source) && e.licence && e.credit, e.id); if (/^CC BY/.test(e.licence)) assert(credits.includes('- ' + e.title + ' (' + e.composer + '). ' + e.credit), e.id + ' is not in ui/CREDITS.txt'); }
});
test('one from each set opens', async () => {
  const { S88: M, S88C: C, S88App: A, S88Spl: Spl, S88Doc: Doc } = globalThis.window;
  for (const set of new Set(index.map(e => e.set).filter(Boolean))) { const e = index.findLast(x => x.set === set);
    await C.exec('song.init', {}, { confirmed: true }); H.frames(1); Doc.begin(); let r; try { r = await Spl.run(fs.readFileSync(new URL(`../ui/spl/scores/${e.id}.spl`, import.meta.url), 'utf8'), A.splHost); } finally { Doc.end(); }
    assert(r.ok, e.id + ': ' + r.error); assert.equal(M.song.tracks.length, e.tracks, e.id); }
});

test('LilyPond is read: octaves, ties, repeats, triplets, grace notes and ornaments', () => {
  const read = (text, o) => notesOf(scoresOf(`\\score { \\new Staff { ${text} } }`)[0], o), line = (text, o) => read(text, o).parts[0].notes.map(x => [+x.t.toFixed(3), +x.d.toFixed(3), x.n]);
  assert.deepEqual(line("\\relative c' { c4 g' f, <e g c>2~ <e g c>4 }"), [[0, 1, 60], [1, 1, 67], [2, 1, 53], [3, 3, 52], [3, 3, 55], [3, 3, 60]]);
  assert.deepEqual(line("cis'4 bes b\\rest \\tuplet 3/2 { d'8 e' f' }"), [[0, 1, 61], [1, 1, 58], [3, .333, 62], [3.333, .333, 64], [3.667, .333, 65]]);
  assert.deepEqual(line("\\repeat volta 2 { c'4 } \\alternative { { d'4 } { e'4 } }", { unfold: true }).map(x => x[2]), [60, 62, 60, 64]);
  assert.equal(read("\\repeat volta 2 { c'4 } \\alternative { { d'4 } { e'4 } }").order, '0-2,0-1,2-3');
  assert.deepEqual(line("c'2 \\grace d'8 c'2", { plain: true }).map(x => x[2]), [60, 62, 60]);
  assert.deepEqual(line("\\key g \\major e'2\\prall", { quarter: 1 }).map(x => x[2]), [64, 66, 64]);
  assert.deepEqual(read("\\time 3/4 c'2. | d'2 | e'4").off, [5]);
});
