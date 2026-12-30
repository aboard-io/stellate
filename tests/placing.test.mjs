// Where a thing of the library goes in a song (ui/browse.js, ui/library-preview.js): what is written is not written over, one drum
// goes on its pad, and a command typed with its number is done with it.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { house } = createRequire(import.meta.url)('../tools/compose/house.cjs'), a = await house(), { g, C, library: B } = a;
const S = () => a.M.song, by = (name, kind) => B.shelves.flatMap(s => s.families.flatMap(f => f.items)).find(e => e.name === name && e.item?.kind === kind);
const use = async (e, t) => { g.U.t = t; return B.use(e, window.S88LibraryPreview.target(e, S().tracks, t)); };
const notes = () => S().tracks.map(tr => tr.patterns[0].notes.length);

a.fresh();
await use(by('Drum and bass', 'grooves'), 0);
assert.deepEqual(notes(), [12, 3, 0, 0], 'a groove is a beat and its bass line');
assert.equal(S().bpm, 174, 'and an empty song has its tempo');
C.exec('edit.undo');
assert.deepEqual([...notes(), S().bpm], [0, 0, 0, 0, 110], 'one step of undo');

await C.act('song.bpm', {}, 122);
C.exec('notes.put', { notes: [{ s: 0, n: 40 }] }, { at: { track: 1, pattern: 0 } });
await use(by('Drum and bass', 'grooves'), 1);
assert.deepEqual([...notes(), S().bpm], [12, 1, 0, 0, 122], 'a line and a tempo of one\'s own stay');

const bass = S().tracks[1].patch.name;
for (const t of [0, 1]) await use(by('Boom snare', 'recordings'), t);
assert.equal(S().tracks[1].patch.name, bass, 'a snare does not take the place of the bass');
assert.match(g.padsOf(S().tracks[0])[1], /boom snare/i);
await use(by('Riser', 'patches'), 0);
assert.equal(S().tracks[1].patch.name, bass, 'a sound that does not fit in front goes where nothing is written');

a.fresh();
C.exec('song.edit', { ops: window.S88Edits.setCell(S(), 0, 0, -1) });
await use(by('Drum and bass', 'grooves'), 0);
assert.equal(S().tracks[0].patterns[S().scenes[0].pats[0]].notes.length, 12, 'drums that rest are given a beat to play');
assert.deepEqual(window.S88Schema.validate(S()), []);

const first = q => B.found(q)[0].items[0];
await B.use(first('tempo 96'), 0);
assert.equal(S().bpm, 96);
assert.equal(first('swing 60').told, 60);
for (const q of ['88', 'kick 914', 'tempo 5000']) assert.equal(first(q).told, undefined, q);
const more = B.again();
assert(B.found('piano').length, 'what is listed is found while the lists are made again');
await more;
assert(B.found('piano').length);
console.log('ok   placing: grooves, drums and numbers go where they belong');
process.exit();
