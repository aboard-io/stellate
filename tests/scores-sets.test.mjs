// The sets of scores in the library (Songs, Scores, a composer, a set; and Songs, Beginner): every piece is there, in the order of the catalogue, has a
// credit, and opens. And the reader of LilyPond that brings them in (tools/lily_notes.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { readKern } from '../tools/kern.mjs';
import { readScore } from '../tools/import_midi.mjs';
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
/** a prelude or a fugue of each: [number, key, BWV] */
const pairs = list => list.map(([kind, n, key, bwv]) => `${{ P: 'Prelude', F: 'Fugue' }[kind]} ${n} in ${key}, BWV ${bwv}`);
const both = (n, key, bwv, minor) => [['P', n, key, bwv], ['F', n, minor || key, bwv]], sonata = (op, ...mv) => mv.map(m => `Sonata in ${op}: ${m}`);
const KEYS = 'C major,C minor,C sharp major,C sharp minor,D major,D minor,E flat major,E flat minor,E major,E minor,F major,F minor,F sharp major,F sharp minor,G major,G minor,A flat major,G sharp minor,A major,A minor,B flat major,B flat minor,B major,B minor'.split(',');
const SETS = {
  'Bach, Johann Sebastian': {
    [WTC]: pairs(KEYS.flatMap((k, i) => both(i + 1, k, 846 + i, i === 7 ? 'D sharp minor' : k))),
    'The Well-Tempered Clavier, Book II': pairs(KEYS.flatMap((k, i) => both(i + 1, i === 7 ? 'D sharp minor' : k, 870 + i))),
    'Goldberg Variations': ['Goldberg Variations: Aria', ...Array.from({ length: 30 }, (_, i) => 'Goldberg Variation ' + (i + 1))].map(x => x + ', BWV 988') },
  'Beethoven, Ludwig van': {
    'Piano sonatas': [...sonata('F minor, Op. 2 No. 1', 'Allegro', 'Adagio', 'Menuetto', 'Prestissimo'), ...sonata('C minor, Op. 13', 'Grave, Allegro di molto e con brio', 'Adagio cantabile', 'Rondo'), ...sonata('C sharp minor, Op. 27 No. 2', 'Adagio sostenuto', 'Allegretto', 'Presto agitato'),
      ...sonata('D minor, Op. 31 No. 2', 'Largo, Allegro', 'Adagio'), ...sonata('G minor, Op. 49 No. 1', 'Andante', 'Rondo'), ...sonata('G major, Op. 49 No. 2', 'Allegro ma non troppo', 'Tempo di Menuetto'), ...sonata('F minor, Op. 57', 'Andante con moto', 'Allegro ma non troppo'),
      ...sonata('G major, Op. 79', 'Presto alla tedesca', 'Andante', 'Vivace'), ...sonata('E minor, Op. 90', 'With liveliness', 'Not too fast, and very singing')],
    'Bagatelles and other piano pieces': ['Für Elise, WoO 59', 'Minuet in E flat major, WoO 82', 'Rondo a capriccio in G major, Op. 129'] },
  'Chopin, Frédéric': {
    Nocturnes: ['B flat minor, Op. 9 No. 1', 'E flat major, Op. 9 No. 2', 'B major, Op. 9 No. 3', 'F major, Op. 15 No. 1', 'F sharp major, Op. 15 No. 2', 'G minor, Op. 15 No. 3', 'C sharp minor, Op. 27 No. 1', 'D flat major, Op. 27 No. 2', 'B major, Op. 32 No. 1', 'A flat major, Op. 32 No. 2', 'G minor, Op. 37 No. 1', 'G major, Op. 37 No. 2',
      'C minor, Op. 48 No. 1', 'F sharp minor, Op. 48 No. 2', 'F minor, Op. 55 No. 1', 'E flat major, Op. 55 No. 2', 'B major, Op. 62 No. 1', 'E major, Op. 62 No. 2', 'E minor, Op. 72 No. 1', 'C sharp minor, B. 49'].map(x => 'Nocturne in ' + x),
    Preludes: [...'C major,A minor,G major,E minor,D major,B minor,A major,F sharp minor,E major,C sharp minor,B major,G sharp minor,F sharp major,E flat minor,D flat major,B flat minor,A flat major,F minor,E flat major,C minor,B flat major,G minor,F major,D minor'.split(',').map((k, i) => `Prelude in ${k}, Op. 28 No. ${i + 1}`), 'Prelude in C sharp minor, Op. 45'] },
  'Mendelssohn, Felix': { 'Songs Without Words': ['Song Without Words in E major, Op. 19 No. 1', 'Hunting Song, Op. 19 No. 3', 'Song Without Words in F sharp minor, Op. 19 No. 5', 'Venetian Gondola Song, Op. 19 No. 6', 'Song Without Words in E flat major, Op. 30 No. 1', 'Song Without Words in B flat minor, Op. 30 No. 2', 'Song Without Words in E major, Op. 30 No. 3', 'Song Without Words in B minor, Op. 30 No. 4', 'Song Without Words in D major, Op. 30 No. 5', 'Venetian Gondola Song, Op. 30 No. 6', 'Folk Song, Op. 53 No. 5', 'Song Without Words in F major, Op. 85 No. 1', 'Song Without Words in C major, Op. 102 No. 3'] },
};
const books = (base, list) => list.map(([n, name]) => base.replace('#', n) + name), keys = (list, of) => list.map(([n, key]) => of(n, key));
const BEGIN = {
  'Folk songs': ['Songs of Japan', 'Amazing Grace', 'Annie of Tharau (Annchen von Tharau)', 'Far Away (In der Ferne)', 'Home, Sweet Home', 'John Barleycorn', 'Lark (Alouette)', 'Norwegian Bridal Tune (Norwegian Bruralaat)', 'Norwegian Halling', 'Oh! Susanna', 'Sally in Our Alley', 'The Moon Has Risen (Der Mond ist aufgegangen)', 'Unfaithfulness (Untreue)', 'When the Saints Go Marching In', 'Wild Rose (Heidenroslein)', 'Yankee Doodle'],
  'Nursery rhymes': ['Brother John (Frere Jacques)', 'By the Light of the Moon (Au clair de la lune)', 'Happy Birthday', 'Here We Go Round the Mulberry Bush', 'Hickory Dickory Dock', 'Humpty Dumpty', 'Lightly Row', 'London Bridge Is Falling Down', 'Mary Had a Little Lamb', 'Polly Put the Kettle On', 'Row, Row, Row Your Boat', 'The Cuckoo', 'Twinkle, Twinkle, Little Star'],
  'Christmas carols': ['Angels from the Realms of Glory', 'As with Gladness Men of Old', 'Away in a Manger', 'Deck the Halls', 'From Heaven Above to Earth I Come (Vom Himmel hoch, da komm ich her)', 'Good King Wenceslas', 'Hark! The Herald Angels Sing', 'It Came Upon the Midnight Clear', 'Jingle Bells', 'Joy to the World', "Lo, How a Rose E'er Blooming (Es ist ein Ros entsprungen)", 'O Come, All Ye Faithful (Adeste Fideles)', 'O Little Town of Bethlehem', "Once in Royal David's City", 'Silent Night (Stille Nacht)', 'Silent Night (Stille Nacht), first version', "The Child's Lullaby (Des Kindleins Wiegenlied)", 'The First Nowell', 'The Holly and the Ivy', "The Shepherds' Lullaby (Wiegenlied der Hirten)", 'What Child Is This'],
  'Easy pieces': ['First pieces', 'Czerny: Exercises, Op. 821', 'Notebook for Anna Magdalena Bach', 'Burgmüller: 25 Studies, Op. 100', 'Schumann: Album for the Young', 'Tchaikovsky: Album for the Young', 'Handel: Aylesford pieces', 'Clementi: Lessons, Op. 42', 'Sonatinas'],
};
const EASY = {
  'First pieces': ['Ode to Joy', 'Surprise Symphony theme', 'Largo from the New World', 'Lullaby', 'Spring from The Four Seasons', 'Minuet BWV Anh. 114', 'Für Elise', 'The Entertainer'].map(x => x + ', easy'),
  'Czerny: Exercises, Op. 821': keys([[1, 'C'], [2, 'C'], [3, 'C'], [5, 'F'], [6, 'F'], [7, 'F'], [8, 'F'], [9, 'F'], [10, 'F'], [11, 'B flat'], [12, 'B flat'], [13, 'B flat'], [14, 'B flat'], [15, 'G'], [16, 'G'], [17, 'G'], [19, 'D']], (n, key) => `Exercise ${n} in ${key} major, Op. 821`),
  'Notebook for Anna Magdalena Bach': ['Minuet in F major (Menuet in F major), BWV Anh. 113', 'Minuet in G major (Menuet in G major), BWV Anh. 114', 'Minuet in G minor (Menuet in G minor), BWV Anh. 115', 'Minuet in G major (Menuet in G major), BWV Anh. 116', 'Polonaise in G minor', 'Whenever I Take Up My Tobacco Pipe (So oft ich meine Tobackspfeife), BWV 515', 'Minuet in C minor (Menuet in C minor), BWV Anh. 121', 'Musette in D'],
  'Burgmüller: 25 Studies, Op. 100': books('Etude Op. 100 No. #: ', [[2, 'Arabesque'], [3, 'Pastoral (La pastorale)'], [4, 'The Little Gathering (La petite reunion)'], [5, 'Innocence'], [6, 'Progress (Progres)'], [7, 'The Clear Stream (Le courant limpide)'], [8, 'The Graceful One (La gracieuse)'], [10, 'Tender Flower (Tendre fleur)'], [11, 'The Wagtail (La bergeronnette)'], [12, "Farewell (L'adieu)"], [13, 'Consolation'], [14, 'The Styrian Dance (La styrienne)'], [15, 'Ballade'], [16, 'A Gentle Complaint (Douce plainte)'], [17, 'The Chatterbox (La babillarde)'], [18, 'Restlessness (Inquietude)']]),
  'Schumann: Album for the Young': ['Melody', "Soldiers' March", 'Humming Song', 'Chorale', 'Little Piece', 'Poor Orphan', 'Hunting Song', 'The Wild Horseman', 'Folk Song', 'The Merry Farmer', 'Siciliana', 'Knecht Ruprecht', 'May, Sweet May', 'Little Study', 'First Loss', "The Reaper's Song", 'Echoes from the Theatre', 'Three stars', 'Scheherazade', "Italian Sailors' Song"].map(x => 'Album for the Young: ' + x),
  'Tchaikovsky: Album for the Young': ['Morning Prayer', 'March of the Wooden Soldiers', 'Russian Song', 'Old French Song'].map(x => 'Album for the Young: ' + x),
  'Clementi: Lessons, Op. 42': books('Lesson #: ', [[1, 'Away with Melancholy'], [2, 'Aria'], [3, 'Air from Atalanta'], [7, 'Gavotte in C major (Gavotta in C major)'], [8, 'Air from Judas Maccabaeus'], [9, 'March from Judas Maccabaeus'], [10, 'Sarabande in F major (Sarabanda in F major)'], [12, 'Arietta'], [13, 'Minuet in F major'], [18, 'Ah, Mother, Shall I Tell You? (Ah! vous dirai-je, maman)'], [19, 'Sad Reason (Triste raison)'], [20, 'Fal, lal, la'], [27, 'God Save the Emperor'], [31, 'Lindor'], [32, 'Minuet in B flat major'], [36, 'Gavotte in D major (Gavotta in D major)'], [48, 'Minuet in E major']]),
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
  assert.deepEqual((await inside('Songs', 'Scores', 'Bach, Johann Sebastian')).slice(0, 3), [WTC, 'The Well-Tempered Clavier, Book II', 'Goldberg Variations']);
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
  assert.deepEqual(line("\\repeat volta 2 { c'4 } \\alternative { { d'4 } { e'4 } }", { unfold: false, once: true }).map(x => x[2]), [60, 64]); // (without its repeats, the last ending)
  assert.deepEqual(line("c'2 \\grace d'8 c'2", { plain: true }).map(x => x[2]), [60, 62, 60]);
  assert.deepEqual(line("\\key g \\major e'2\\prall", { quarter: 1 }).map(x => x[2]), [64, 66, 64]);
  assert.deepEqual(read("\\time 3/4 c'2. | d'2 | e'4").off, [5]);
  // a property's own number is no note, and a length alone is the note before it again, in the files new enough to have it
  assert.deepEqual(line("c'4 -\\tweak Y-offset -5.5 ^( \\tweak Stem.length 1 d'4) \\override Beam.positions = -2.5 e'4"), [[0, 1, 60], [1, 1, 62], [2, 1, 64]]);
  const page = (text, o) => notesOf(scoresOf(text)[0], o), pitches = r => r.parts[0].notes.map(x => x.n);
  assert.deepEqual(page("\\version \"2.20.0\" \\score { { c'4 8 r4 8 d'8 } }").parts[0].notes.map(x => [x.t, x.d, x.n]), [[0, 1, 60], [1, .5, 60], [3, .5, 62]]);
  assert.equal(page("\\score { { \\scaleDurations #'(4 . 6) { \\time 18/16 c'16 d' e' f' g' a' } } }").end.toFixed(6), '1.000000');
  assert.deepEqual(pitches(page("s = { c d e f g a b } m = { d8 e fis } \\score { { \\modalTranspose c e \\s { c'4 d' e' } } }")), [64, 65, 67]);
  // two voices written a bar in turn
  assert.deepEqual(page("\\parallelMusic one,two \\relative c' { c4 d | g,2 | e4 f | c2 | } \\score { << \\new Staff \\one \\new Staff \\two >> }").parts.map(p => p.notes.map(x => x.n)), [[60, 62, 52, 53], [55, 48]]);
  // what is only printed is left out where the file has what is played beside it
  assert.deepEqual(pitches(page("\\score { \\relative c' { \\tag #'layout { g'1 } \\tag #'midi { a4 g } c } }")), [69, 67, 72]);
});

test('fingers and words that are printed are on their notes', () => {
  const said = id => fs.readFileSync(new URL('../ui/spl/scores/' + id + '.spl', import.meta.url), 'utf8');
  for (const id of ['chopin-nocturne-op9-3', 'twinkle-twinkle', 'czerny-op821-07', 'burgmuller-op100-03', 'clementi-op42-01', 'kuhlau-op20-1-allegro']) assert.match(said(id), /fi: [1-5]/, id);
  assert.match(said('twinkle-twinkle'), /fi: 1, w: "Twin/); // both from one page
  const words = [...said('in-der-ferne').matchAll(/\bw: "([^"]*)"/g)].map(x => x[1]).join(' ').replace(/- /g, '');
  assert.equal(words, 'Nun leb wohl, du kleine Gasse, nun ade du stilles Dach! Vater, Mutter sahn mir traurig, und die Liebste sah mir nach, und die Liebste sah mir nach.');
});

test('LilyPond written by hand: names for looks, cadenzas, endings inside a repeat', () => {
  const page = (text, o) => notesOf(scoresOf(text)[0], o), pitches = (text, o) => page(text, o).parts[0].notes.map(x => x.n);
  assert.deepEqual(pitches("shift = \\tweak NoteColumn.force-hshift 0.1 \\etc small = \\markup \\tiny \\natural tune = { c'4 \\shift d' } \\score { \\new Staff \\tune }"), [60, 62]);
  assert.deepEqual(pitches("\\score { \\new Staff { \\repeat volta 2 { c'4 \\alternative { { d'4 } { e'4 } } } } }", { unfold: true }), [60, 62, 60, 64]);
  const free = page("\\score { \\new Staff { \\time 3/4 c'2. | \\cadenzaOn d'1 d'1 \\cadenzaOff \\bar \"|\" e'2. | f'2. | } }"); assert.deepEqual(free.off, []); assert.equal(free.end, 17);
  assert.deepEqual(page("\\score { \\new Staff { \\magnifyMusic 0.7 { c'4 d' } \\after 4 \\p e'2 } }").parts[0].notes.map(x => [x.t, x.d, x.n]), [[0, 1, 60], [1, 1, 62], [2, 2, 64]]);
});
test('Humdrum is read: voices, ties, tuplets, grace notes, upbeats and bars of their own length', () => {
  const rows = (...l) => readKern(l.join('\n').replace(/ {2,}/g, '\t'), { plain: true }), of = p => p.notes.map(x => [+x.t.toFixed(3), +x.d.toFixed(3), x.n]);
  const s = rows('**kern  **kern  **dynam', '*staff2  *staff1  *staff1', '*k[f#]  *k[f#]  *', '*G:  *G:  *', '*M2/4  *M2/4  *', '*MM60  *MM60  *', '4r  4dd  p', '=1  =1  =1', '*  *^  *', '2GG 2G  4b-  [2g  <', '.  12a  .  .', '.  12b  .  .', '.  12cc#  .  .', '=2  =2  =2  =2', '.  8qdd  .  .', '4C  4ee  4g]  [', '4D  4r  4f  f', '*  *v  *v  *', '==  ==  ==', '*-  *-  *-');
  assert.deepEqual(of(s.parts[0]).filter(x => x[1] > .2), [[0, 1, 74], [1, 3, 67], [1, 1, 70], [2, .333, 69], [2.333, .333, 71], [2.667, .333, 73], [3, 1, 76], [4, 1, 65]]);
  assert.deepEqual(of(s.parts[1]), [[1, 2, 43], [1, 2, 55], [3, 1, 48], [4, 1, 50]].toSorted((a, b) => a[0] - b[0] || a[2] - b[2]));
  assert.equal(s.parts[0].notes.filter(x => x.grace).length, 1); assert.deepEqual([s.key, s.pickup, s.tempos[0].bpm, s.off.length], ['G major', 1, 60, 0]); assert.deepEqual(s.marks.map(m => m[1]), ['p', '<', '!', 'f']);
  const long = rows('**kern', '*M2/4', '2c', '=1', '2d', '4e', '=2', '2f', '=='); assert.deepEqual([long.off.length, long.fresh, long.end], [0, [5], 7]);
});
test('a MusicXML page put right: endings, ties, notes left out, a bar with a double bar line inside', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mend-')), file = path.join(dir, 'a.xml');
  const note = (n, d) => `<note><pitch><step>${n}</step><octave>4</octave></pitch><duration>${d}</duration></note>`, bar = (k, x) => `<measure number="${k}">${x}</measure>`, line = x => `<barline location="right">${x}</barline>`;
  fs.writeFileSync(file, '<score-partwise><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1">' + bar(1, '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' + note('C', 4))
    + bar(2, note('C', 4) + line('<repeat direction="backward"/>')) + bar(3, note('E', 2) + line('<bar-style>light-light</bar-style>')) + bar(4, note('F', 2)) + bar(5, note('G', 4)) + '</part></score-partwise>');
  const read = e => readScore(file, { id: 'a', year: '1835', bpm: 60, ...e }).parts[0].notes.map(x => [x.t, x.d, x.n]);
  try {
    assert.deepEqual(read({}), [[0, 4, 60], [4, 4, 60], [8, 4, 60], [12, 4, 60], [16, 2, 64], [18, 2, 65], [20, 4, 67]]);
    assert.deepEqual(read({ endings: [[2, 2, 1], [3, 3, 2]], mend: [[4, 60, '~'], [12, 64, 62], [14, 65, null], [17, null, 72, 1, 0]] }), [[0, 8, 60], [8, 4, 60], [12, 2, 62], [16, 4, 67], [17, 1, 72]]);
    assert.throws(() => read({ mend: [[4, 61, 62]] }), /no 61 at 4/); assert.throws(() => read({ mend: [[16, 64, '~']] }), /nothing to tie/);
  } finally { fs.rmSync(dir, { recursive: true }); }
});
