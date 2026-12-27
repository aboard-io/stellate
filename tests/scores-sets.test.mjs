// The sets of scores in the library (Songs, Scores, a composer, a set; and Songs, Beginner): every piece is there, in the order of the catalogue, has a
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
  'Chopin, Frédéric': {
    Nocturnes: ['Nocturne in B major, Op. 9 No. 3', 'Nocturne in D flat major, Op. 27 No. 2'],
    Preludes: [['A minor', 2], ['E minor', 4], ['B minor', 6], ['A major', 7], ['D flat major', 15], ['C minor', 20]].map(([k, n]) => `Prelude in ${k}, Op. 28 No. ${n}`) },
  'Mendelssohn, Felix': { 'Songs Without Words': ['Venetian Gondola Song, Op. 30 No. 6'] },
};
const books = (base, list) => list.map(([n, name]) => base.replace('#', n) + name), keys = (list, of) => list.map(([n, key]) => of(n, key));
const BEGIN = {
  'Folk songs': ['Songs of Japan', 'Alouette', 'Amazing Grace', 'Annchen von Tharau', 'Der Mond ist aufgegangen', 'Heidenroslein', 'Home, Sweet Home', 'In der Ferne', 'John Barleycorn', 'Norwegian Bruralaat', 'Norwegian Halling', 'Oh! Susanna', 'Sally in Our Alley', 'Untreue', 'When the Saints Go Marching In', 'Yankee Doodle'],
  'Nursery rhymes': ['Au clair de la lune', 'Frere Jacques', 'Happy Birthday', 'Here We Go Round the Mulberry Bush', 'Hickory Dickory Dock', 'Humpty Dumpty', 'Lightly Row', 'London Bridge Is Falling Down', 'Mary Had a Little Lamb', 'Polly Put the Kettle On', 'Row, Row, Row Your Boat', 'The Cuckoo', 'Twinkle, Twinkle, Little Star'],
  'Christmas carols': ['Adeste Fideles', 'Deck the Halls', 'Des Kindleins Wiegenlied', 'Es ist ein Ros entsprungen', 'Jingle Bells', 'Stille Nacht', 'Stille Nacht: first version', 'Vom Himmel hoch, da komm ich her', 'What Child Is This', 'Wiegenlied der Hirten'],
  'Easy pieces': ['First pieces', 'Czerny: Exercises, Op. 821', 'Notebook for Anna Magdalena Bach', 'Burgmüller: 25 Studies, Op. 100', 'Tchaikovsky: Album for the Young', 'Handel: Aylesford pieces', 'Clementi: Lessons, Op. 42', 'Sonatinas'],
};
const EASY = {
  'First pieces': ['Ode to Joy', 'Surprise Symphony theme', 'Largo from the New World', 'Lullaby', 'Spring from The Four Seasons', 'Minuet BWV Anh. 114', 'Fur Elise', 'The Entertainer'].map(x => x + ', easy'),
  'Czerny: Exercises, Op. 821': keys([[1, 'C'], [2, 'C'], [3, 'C'], [5, 'F'], [6, 'F'], [7, 'F'], [8, 'F'], [9, 'F'], [10, 'F'], [11, 'B flat'], [12, 'B flat'], [13, 'B flat'], [14, 'B flat'], [15, 'G'], [16, 'G'], [17, 'G'], [19, 'D']], (n, key) => `Exercise ${n} in ${key} major, Op. 821`),
  'Notebook for Anna Magdalena Bach': ['Menuet in F major, BWV Anh. 113', 'Menuet in G major, BWV Anh. 114', 'Menuet in G minor, BWV Anh. 115', 'Menuet in G major, BWV Anh. 116', 'Polonaise in G minor', 'So oft ich meine Tobackspfeife, BWV 515', 'Menuet in C minor, BWV Anh. 121', 'Musette in D'],
  'Burgmüller: 25 Studies, Op. 100': books('Etude Op. 100 No. #: ', [[2, 'Arabesque'], [3, 'La pastorale'], [4, 'La petite reunion'], [5, 'Innocence'], [6, 'Progres'], [7, 'Le courant limpide'], [8, 'La gracieuse'], [10, 'Tendre fleur'], [11, 'La bergeronnette'], [12, "L'adieu"], [13, 'Consolation'], [14, 'La styrienne'], [15, 'Ballade'], [16, 'Douce plainte'], [17, 'La babillarde'], [18, 'Inquietude']]),
  'Tchaikovsky: Album for the Young': ['Morning Prayer', 'March of the Wooden Soldiers', 'Old French Song'].map(x => 'Album for the Young: ' + x),
  'Clementi: Lessons, Op. 42': books('Lesson #: ', [[1, 'Away with Melancholy'], [2, 'Aria'], [3, 'Air from Atalanta'], [7, 'Gavotta in C major'], [8, 'Air from Judas Maccabaeus'], [9, 'March from Judas Maccabaeus'], [10, 'Sarabanda in F major'], [12, 'Arietta'], [13, 'Minuet in F major'], [18, 'Ah! vous dirai-je, maman'], [19, 'Triste raison'], [20, 'Fal, lal, la'], [27, 'God Save the Emperor'], [31, 'Lindor'], [32, 'Minuet in B flat major'], [36, 'Gavotta in D major'], [48, 'Minuet in E major']]),
  Sonatinas: ['Allegro', 'Andante', 'Rondo'].map(x => 'Sonatina in C major, Op. 20 No. 1: ' + x),
};
for (const [kind, want] of Object.entries(BEGIN)) test('for beginners: ' + kind, async () => assert.deepEqual(await inside('Songs', 'Beginner', kind), want));
for (const [book, want] of Object.entries(EASY)) test('easy pieces: ' + book, async () => assert.deepEqual(await inside('Songs', 'Beginner', 'Easy pieces', book), want));
test('the rest of the beginner folder', async () => {
  assert.deepEqual(await inside('Songs', 'Beginner'), Object.keys(BEGIN));
  assert.equal((await inside('Songs', 'Beginner', 'Folk songs', 'Songs of Japan')).length, 24);
  assert.equal((await inside('Songs', 'Beginner', 'Easy pieces', 'Handel: Aylesford pieces')).length, 9);
});
for (const [who, sets] of Object.entries(SETS)) for (const [set, want] of Object.entries(sets))
  test(who + ': ' + set, async () => assert.deepEqual(await inside('Songs', 'Scores', who, set), want));

test('the composers are in order, and every score is in the folder of its own', async () => {
  const names = await inside('Songs', 'Scores'), known = names.filter(n => n !== 'Traditional');
  assert.deepEqual(known, known.toSorted((a, b) => a.localeCompare(b, 'en'))); assert.equal(names.at(-1), 'Traditional'); assert(names.length > 40);
  assert.equal(lib.total('lib/songs/@scores') + lib.total('lib/songs/@beginner'), index.length);
  assert.deepEqual((await inside('Songs', 'Scores', 'Bach, Johann Sebastian')).slice(0, 2), [WTC, 'Goldberg Variations']);
  for (const e of index) { assert(!e.set || Shelf.SETS.includes(e.set), e.id + ': ' + e.set); assert(!e.beginner || Shelf.BEGINNER.includes(e.beginner), e.id + ': ' + e.beginner); }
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

test('fingers and words that are printed are on their notes', () => {
  const said = id => fs.readFileSync(new URL('../ui/spl/scores/' + id + '.spl', import.meta.url), 'utf8');
  for (const id of ['chopin-nocturne-op9-3', 'twinkle-twinkle', 'czerny-op821-07', 'burgmuller-op100-03', 'clementi-op42-01', 'kuhlau-op20-1-allegro']) assert.match(said(id), /fi: [1-5]/, id);
  assert.match(said('twinkle-twinkle'), /fi: 1, w: "Twin/); // both from one page
  const words = [...said('in-der-ferne').matchAll(/\bw: "([^"]*)"/g)].map(x => x[1]).join(' ').replace(/- /g, '');
  assert.equal(words, 'Nun leb wohl, du kleine Gasse, nun ade du stilles Dach! Vater, Mutter sahn mir traurig, und die Liebste sah mir nach, und die Liebste sah mir nach.');
});
