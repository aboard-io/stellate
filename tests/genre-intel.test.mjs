// Genre intelligence bridge (ui/genre-intel.js + ui/genre-spl.js):
// verifies catalogs match repo sources 1:1, schema validation & completion, blending,
// and end-to-end application onto built songs (VERBLAB IR, 3D stage & Space Cube LFOs,
// Studio Templates, Era masters, Mics, PerformerKit regional intonation, Transforms, Notation, Canvas, Voice Lab).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { band } from '../tools/genre_songs.mjs';

const require = createRequire(import.meta.url);
/** @typedef {{ s: number, n: number, v?: number, o?: number }} TestNote */
/** @typedef {{ name: string, patterns: { notes?: TestNote[] }[], mic?: { name: string }, spaceLfo?: { shape: number } }} TestTrack */
/** @typedef {{ name?: string, scale: number[], profile?: string }} TestTuning */
/** @typedef {{ ir?: string, size: number, aspect: number }} TestSpace */
/** @typedef {{ font?: string, accidentals?: string }} TestNotation */
/** @typedef {{ members: number[], space?: object, place?: TestSpace, room?: string, era?: string, notation?: TestNotation, performance?: { fours?: boolean }, vocal?: { style?: string }, performer?: { ornament?: string }, transform?: { steps?: { tile: string }[] }, transformApplied?: boolean }} TestBand */
/** @typedef {{ tracks: TestTrack[], band: TestBand, tuning: TestTuning, stage?: { preset?: string }, console?: { era?: string }, buses: { name: string, inserts: { type: string, p: number[], mix: number }[] }[] }} TestSong */
/** @typedef {{ name: string, space?: TestSpace, qualities: { groove: number }, notation: TestNotation, performer?: { profile?: string, amount?: number } }} TestGenre */
/** @typedef {{ build(from: null, o: { genre: string, seed: number }): TestSong, genre(name: string): TestGenre, addMember(song: TestSong, o: { role: string, genre: string, track: string, seed: number }): object }} TestBandApi */
/** @typedef {{ index: number, p53: number, name: string }} TestIr */
/** @typedef {{ VERBLAB_IRS: Record<string, TestIr>, STUDIO_TEMPLATES: object, MICS: object, ERAS: object,
 *   apply(song: TestSong, genre: TestGenre, o: { transforms: object }): TestSong,
 *   applyRegionalProfile(song: { tuning: TestTuning, tracks: TestTrack[] }, p: { profile?: string, amount?: number }): boolean,
 *   coverage(l: TestGenre[]): Record<'total' | 'space' | 'ir' | 'era' | 'notation' | 'canvas' | 'performer' | 'stage3d' | 'mic' | 'spaceLfo' | 'vocal' | 'room', number> }} TestIntel */
/** @typedef {{ complete(text: string, at: number, c: object): { list: { text: string }[] }, run(text: string, o: object): Promise<{ errors: { say: string }[] }>, read(g: TestGenre): TestGenre & { space: TestSpace }, blend(a: TestGenre, b: TestGenre, at: number): TestGenre & { space: TestSpace } }} TestSpl */
/** @type {TestIntel} */
const Intel = Object(require('../ui/genre-intel.js'));
/** @type {TestSpl} */
const G = Object(require('../ui/genre-spl.js'));
const Transforms = Object(require('../ui/os/music/transforms.js'));
/** @type {TestBandApi} */
const B = Object(band());

const box = vm.createContext({ window: {}, console });
vm.runInContext(readFileSync(new URL('../ui/os/core/spl.js', import.meta.url), 'utf8'), box);
const Spl = Object(box.window).S88Spl;
/** @type {TestGenre[]} */
const fullGenres = JSON.parse(readFileSync(new URL('../ui/genres.json', import.meta.url), 'utf8')).genres;
const ok = (/** @type {string} */ s) => console.log('ok   ' + s);

// 1. Catalog parity with repo assets
const ftl = readFileSync(new URL('../ui/locales/en/face.ftl', import.meta.url), 'utf8');
for (const [id, info] of Object.entries(Intel.VERBLAB_IRS)) {
  const re = new RegExp(`^labs-space-ir-${info.p53} = ${info.name}$`, 'm');
  assert.match(ftl, re, `VERBLAB IR mismatch for ${id}`);
  assert.equal(info.p53, info.index * 4);
}
assert.equal(Object.keys(Intel.VERBLAB_IRS).length, 25);

/** @type {{ id: string }[]} */
const tplIndex = JSON.parse(readFileSync(new URL('../library/studio-templates/index.json', import.meta.url), 'utf8'));
assert.deepEqual(Object.keys(Intel.STUDIO_TEMPLATES).sort(), tplIndex.map(t => t.id).sort());

/** @type {{ name: string }[]} */
const mics = JSON.parse(readFileSync(new URL('../ui/presets/mics.json', import.meta.url), 'utf8'));
assert.deepEqual(Object.keys(Intel.MICS).sort(), mics.map(m => m.name).sort());

/** @type {{ name: string }[]} */
const eras = JSON.parse(readFileSync(new URL('../ui/presets/masters.json', import.meta.url), 'utf8'));
assert.deepEqual(Object.keys(Intel.ERAS).sort(), eras.map(e => e.name).sort());
ok('VERBLAB IRs (25), Studio Templates (6), Mics (6), and Era Masters (7) match repo assets 1:1');

// 2. Completion & validation
const at = (/** @type {string} */ text, c = {}) => {
  const i = text.indexOf('|');
  return G.complete(text.replace('|', ''), i, c).list.map(x => x.text);
};
assert.ok(at('let genre = {\n  space: {ir: "con|"}\n}').includes('concert-hall'));
assert.ok(at('let genre = {\n  room: "cl|"\n}').includes('classical-orchestra'));
assert.ok(at('let genre = {\n  notation: {font: "pet|"}\n}').includes('petaluma'));
assert.ok(at('let genre = {\n  console: "Cl|"\n}', { consoles: ['Close jazz', 'Small desk'] }).includes('Close jazz'));
assert.ok(at('let genre = {\n  era: "Str|"\n}').includes('Streaming'));
assert.ok(at('let genre = {\n  lead: {mic: "Rib|"}\n}').includes('Ribbon'));

const bad = async (/** @type {string} */ text, /** @type {RegExp} */ re) => {
  const r = await G.run(text, { Spl, of: () => null });
  assert.ok(r.errors.length, text);
  assert.match(r.errors[0]?.say || '', re);
};
await bad('let genre = {name: "X", space: {ir: "moon-cave"}}', /space\.ir needs/);
await bad('let genre = {name: "X", room: "mars"}', /room needs/);
await bad('let genre = {name: "X", era: "Betamax"}', /era needs/);
await bad('let genre = {name: "X", lead: {mic: "Tin can"}}', /lead\.mic needs/);
await bad('let genre = {name: "X", lead: {space_lfo: {shape: "zigzag"}}}', /shape needs/);
await bad('let genre = {name: "X", lead: {vocal: {style: "yodel"}}}', /style needs/);
await bad('let genre = {name: "X", notation: {font: "comic-sans"}}', /notation\.font needs/);
await bad('let genre = {name: "X", transform: {steps: [{tile: ""}]}}', /transform\.steps/);
ok('autocomplete and validation cover all new intelligence fields');

// 3. Blending interpolates space geometry & quality curves
const h = G.read(B.genre('HOUSE'));
const j = G.read(B.genre('JAZZ'));
const mix = G.blend(h, j, 50);
assert.equal(mix.space.size, Math.round((h.space.size + j.space.size) / 2));
assert.equal(mix.space.aspect, Math.round((h.space.aspect + j.space.aspect) / 2));
assert.equal(mix.qualities.groove, Math.round((h.qualities.groove + j.qualities.groove) / 2));
assert.equal(mix.notation.font, 'petaluma');
ok('genre blending interpolates space geometry, qualities, and inherits nearer engraving/performance');

// 4. End-to-end application onto built songs
const buildWithVerb = (/** @type {string} */ name, seed = 7) => {
  const song = B.build(null, { genre: name, seed });
  song.buses = [{ name: 'Reverb', inserts: [{ type: 'VERBLAB', p: Array(54).fill(0), mix: 100 }] }];
  return Intel.apply(song, B.genre(name), { transforms: Transforms });
};

const dialsOf = (/** @type {TestSong} */ song) => song.buses[0]?.inserts[0]?.p || [];
/** the track of a chair @param {TestSong} song @param {number} chair */
const seat = (song, chair) => song.tracks[song.band.members[chair] ?? -1];
const r2 = (/** @type {number} */ x) => Math.round(x * 100) / 100;
const step = (/** @type {TestTuning} */ t, /** @type {number} */ k) => t.scale[k] ?? NaN;

const house = buildWithVerb('HOUSE');
assert.equal(house.stage?.preset, 'around');
assert.equal(house.band.room, 'house');
assert.equal(house.console?.era, 'Streaming');
assert.equal(dialsOf(house)[4], 91);
assert.equal(dialsOf(house)[53], Intel.VERBLAB_IRS['dark-plate']?.p53);
assert.equal(seat(house, 3)?.spaceLfo?.shape, 1);

const jazz = buildWithVerb('JAZZ');
assert.equal(jazz.band.notation?.font, 'petaluma');
assert.equal(jazz.band.performance?.fours, true);
assert.equal(seat(jazz, 3)?.mic?.name, 'Ribbon');
assert.equal(seat(jazz, 0)?.mic?.name, 'Small omni');
assert.equal(dialsOf(jazz)[53], Intel.VERBLAB_IRS['jazz-club']?.p53);

const symphony = buildWithVerb('SYMPHONY');
assert.equal(symphony.stage?.preset, 'orchestra');
assert.equal(symphony.band.room, 'classical-orchestra');
assert.equal(symphony.band.notation?.font, 'bravura');
assert.equal(dialsOf(symphony)[53], Intel.VERBLAB_IRS['concert-hall']?.p53);

const tarab = buildWithVerb('TARAB');
const baseThird = step(B.build(null, { genre: 'TARAB', seed: 7 }).tuning, 3);
assert.equal(tarab.tuning.profile, 'egypt');
assert.equal(r2(step(tarab.tuning, 3) - baseThird), -12);
// Idempotency: applying a second time must not double-shift intonation
Intel.apply(tarab, B.genre('TARAB'), { transforms: Transforms });
assert.equal(r2(step(tarab.tuning, 3) - baseThird), -12);
assert.equal(tarab.band.notation?.accidentals, 'quarter');
assert.equal(tarab.band.vocal?.style, 'folk');
assert.equal(tarab.band.performer?.ornament, 'roll');

const dub = buildWithVerb('DUB');
assert.equal(dialsOf(dub)[53], Intel.VERBLAB_IRS['spring-tank']?.p53);
assert.equal(seat(dub, 2)?.spaceLfo?.shape, 4); // pendulum
assert.equal(dub.band.transform?.steps?.[0]?.tile, 'humanize');
assert.equal(dub.band.transformApplied, true);

const acid = buildWithVerb('ACID HOUSE');
assert.equal(acid.band.place?.ir, 'dark-plate');
assert.equal(acid.band.room, undefined, 'child genre does not inherit parent Studio Template room');
assert.equal(acid.band.era, 'Streaming', 'child genre inherits parent era master');
ok('Intel.apply wires VERBLAB IR, 3D stage/LFO, mics, era, room, regional maqam intonation (idempotently), transforms, notation, canvas, performance, and vocal profile');

// 5. What the band keeps in band.space stays its own, so a member can still be added (it threw for 12 genres)
{
  let kept = 0;
  for (const { name: g } of fullGenres) {
    const genre = B.genre(g);
    if (!genre?.space) continue;
    const song = B.build(null, { genre: g, seed: 7 }), space = JSON.stringify(song.band.space);
    Intel.apply(song, genre, { transforms: Transforms });
    assert.equal(JSON.stringify(song.band.space), space, g + ': band.space is the band’s own');
    assert.deepEqual(song.band.place, genre.space, g);
    assert.ok(B.addMember(song, { role: 'drums', genre: 'HOUSE', track: 'new', seed: 3 }), g); // (it threw)
    kept++;
  }
  assert.ok(kept >= 70);
  ok(kept + ' genres with a room: band.space stays the band’s, and a member can be added');
}

// 6. A declared transform really changes the lead, by its seed, and keeps its notes: same count, same pitches
{
  let changed = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const plain = B.build(null, { genre: 'DUB', seed }), made = B.build(null, { genre: 'DUB', seed }), again = B.build(null, { genre: 'DUB', seed });
    Intel.apply(made, B.genre('DUB'), { transforms: Transforms });
    Intel.apply(again, B.genre('DUB'), { transforms: Transforms });
    assert.deepEqual(made.tracks, again.tracks, 'the same seed, the same notes');
    made.tracks.forEach((t, i) => {
      if (i !== made.band.members[3]) return assert.deepEqual(t.patterns, plain.tracks[i]?.patterns);
      t.patterns.forEach((p, k) => {
        const was = plain.tracks[i]?.patterns[k]?.notes || [], now = p.notes || [], pitches = (/** @type {TestNote[]} */ l) => l.map(x => x.n).sort((a, b) => a - b);
        assert.deepEqual(pitches(now), pitches(was));
        if (JSON.stringify(now) !== JSON.stringify(was)) changed++;
      });
    });
  }
  assert.ok(changed >= 6, 'the lead’s patterns went through the tile: ' + changed);
  ok('the transform of DUB runs on its lead alone, seeded, with every pitch kept (' + changed + ' patterns)');
}

// 7. A region's way moves the degree it names, and the shelf gives it back
{
  /** @type {{ tuning: TestTuning, tracks: TestTrack[] }} */
  const bayati = { tuning: { name: 'Bayati', scale: [150, 150, 300, 300, 500, 700, 700, 800, 1000, 1000, 1200, 1200].map((x, i) => i === 7 ? 800 : x) }, tracks: [] };
  Intel.applyRegionalProfile(bayati, { profile: 'levant-folk', amount: 100 });
  assert.equal(bayati.tuning.scale[7], 780, 'the sixth, 800 cents, is the step at index 7');
  assert.equal(bayati.tuning.scale[8], 1000);
  assert.equal(Intel.applyRegionalProfile(bayati, { profile: 'shelf' }), true);
  assert.equal(bayati.tuning.scale[7], 800);
  assert.equal(bayati.tuning.profile, undefined);
  const rast = B.build(null, { genre: 'TARAB', seed: 7 }), third = step(rast.tuning, 3);
  /** @type {[string, number, number][]} */
  const ways = [['egypt', 100, -12], ['egypt', 50, -6], ['syria', 100, 12], ['egypt', 0, 0], ['syria', 100, 12], ['shelf', 100, 0]];
  for (const [profile, amount, off] of ways) {
    Intel.applyRegionalProfile(rast, { profile, amount });
    assert.equal(r2(step(rast.tuning, 3) - third), off, profile + ' ' + amount);
  }
  // a profile in a script does something on the genre's own scale
  for (const g of fullGenres) {
    if (!g.performer?.profile || g.performer.profile === 'shelf') continue;
    const song = B.build(null, { genre: g.name, seed: 7 });
    assert.equal(Intel.applyRegionalProfile(song, g.performer), true, g.name + ': ' + g.performer.profile + ' never acts');
  }
  ok('regional profiles: the right step, taken back whole, and none in a script that cannot act');
}

// 8. Coverage audit
const cov = Intel.coverage(fullGenres);
assert.equal(cov.total, 540);
assert.ok(cov.space >= 70 && cov.ir >= 70 && cov.era >= 70 && cov.notation >= 70 && cov.canvas >= 70 && cov.performer >= 70);
ok(`coverage across 540 genres: ${cov.space} space/IR/era/notation/canvas/performer, ${cov.stage3d} stage3d, ${cov.mic} mic, ${cov.spaceLfo} spaceLfo, ${cov.vocal} vocal, ${cov.room} room`);
