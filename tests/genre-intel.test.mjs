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
const Intel = require('../ui/genre-intel.js');
const G = require('../ui/genre-spl.js');
const Transforms = require('../ui/os/music/transforms.js');
const B = band();

const box = vm.createContext({ window: {}, console });
vm.runInContext(readFileSync(new URL('../ui/os/core/spl.js', import.meta.url), 'utf8'), box);
const Spl = box.window.S88Spl;
const ok = s => console.log('ok   ' + s);

// 1. Catalog parity with repo assets
const ftl = readFileSync(new URL('../ui/locales/en/face.ftl', import.meta.url), 'utf8');
for (const [id, info] of Object.entries(Intel.VERBLAB_IRS)) {
  const re = new RegExp(`^labs-space-ir-${info.p53} = ${info.name}$`, 'm');
  assert.match(ftl, re, `VERBLAB IR mismatch for ${id}`);
  assert.equal(info.p53, info.index * 4);
}
assert.equal(Object.keys(Intel.VERBLAB_IRS).length, 25);

const tplIndex = JSON.parse(readFileSync(new URL('../library/studio-templates/index.json', import.meta.url), 'utf8'));
assert.deepEqual(Object.keys(Intel.STUDIO_TEMPLATES).sort(), tplIndex.map(t => t.id).sort());

const mics = JSON.parse(readFileSync(new URL('../ui/presets/mics.json', import.meta.url), 'utf8'));
assert.deepEqual(Object.keys(Intel.MICS).sort(), mics.map(m => m.name).sort());

const eras = JSON.parse(readFileSync(new URL('../ui/presets/masters.json', import.meta.url), 'utf8'));
assert.deepEqual(Object.keys(Intel.ERAS).sort(), eras.map(e => e.name).sort());
ok('VERBLAB IRs (25), Studio Templates (6), Mics (6), and Era Masters (7) match repo assets 1:1');

// 2. Completion & validation
const at = (text, c = {}) => {
  const i = text.indexOf('|');
  return G.complete(text.replace('|', ''), i, c).list.map(x => x.text);
};
assert.ok(at('let genre = {\n  space: {ir: "con|"}\n}').includes('concert-hall'));
assert.ok(at('let genre = {\n  room: "cl|"\n}').includes('classical-orchestra'));
assert.ok(at('let genre = {\n  notation: {font: "pet|"}\n}').includes('petaluma'));
assert.ok(at('let genre = {\n  console: "Cl|"\n}', { consoles: ['Close jazz', 'Small desk'] }).includes('Close jazz'));
assert.ok(at('let genre = {\n  era: "Str|"\n}').includes('Streaming'));
assert.ok(at('let genre = {\n  lead: {mic: "Rib|"}\n}').includes('Ribbon'));

const bad = async (text, re) => {
  const r = await G.run(text, { Spl, of: () => null });
  assert.ok(r.errors.length, text);
  assert.match(r.errors[0].say, re);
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
const buildWithVerb = (name, seed = 7) => {
  const song = B.build(null, { genre: name, seed });
  song.buses = [{ name: 'Reverb', type: 'VERBLAB', p: Array(54).fill(0), mix: 100 }];
  return Intel.apply(song, B.genre(name), { transforms: Transforms });
};

const house = buildWithVerb('HOUSE');
assert.equal(house.stage?.preset, 'around');
assert.equal(house.band.room, 'house');
assert.equal(house.console?.era, 'Streaming');
assert.equal(house.buses[0].p[4], 91);
assert.equal(house.buses[0].p[53], Intel.VERBLAB_IRS['dark-plate'].p53);
assert.equal(house.tracks[house.band.members[3]].spaceLfo?.shape, 1);

const jazz = buildWithVerb('JAZZ');
assert.equal(jazz.band.notation.font, 'petaluma');
assert.equal(jazz.band.performance.fours, true);
assert.equal(jazz.tracks[jazz.band.members[3]].mic?.name, 'Ribbon');
assert.equal(jazz.tracks[jazz.band.members[0]].mic?.name, 'Small omni');
assert.equal(jazz.buses[0].p[53], Intel.VERBLAB_IRS['jazz-club'].p53);

const symphony = buildWithVerb('SYMPHONY');
assert.equal(symphony.stage?.preset, 'orchestra');
assert.equal(symphony.band.room, 'classical-orchestra');
assert.equal(symphony.band.notation.font, 'bravura');
assert.equal(symphony.buses[0].p[53], Intel.VERBLAB_IRS['concert-hall'].p53);

const tarab = buildWithVerb('TARAB');
const baseThird = B.build(null, { genre: 'TARAB', seed: 7 }).tuning.scale[3];
assert.equal(tarab.tuning.profile, 'egypt');
assert.equal(Math.round((tarab.tuning.scale[3] - baseThird) * 100) / 100, -12);
// Idempotency: applying a second time must not double-shift intonation
Intel.apply(tarab, B.genre('TARAB'), { transforms: Transforms });
assert.equal(Math.round((tarab.tuning.scale[3] - baseThird) * 100) / 100, -12);
assert.equal(tarab.band.notation.accidentals, 'quarter');
assert.equal(tarab.band.vocal.style, 'folk');
assert.equal(tarab.band.performer.ornament, 'roll');

const dub = buildWithVerb('DUB');
assert.equal(dub.buses[0].p[53], Intel.VERBLAB_IRS['spring-tank'].p53);
assert.equal(dub.tracks[dub.band.members[2]].spaceLfo?.shape, 4); // pendulum
assert.equal(dub.band.transform?.steps?.[0]?.tile, 'humanize');

const acid = buildWithVerb('ACID HOUSE');
assert.equal(acid.space?.ir || acid.band.space?.ir, 'dark-plate');
assert.equal(acid.band.room, undefined, 'child genre does not inherit parent Studio Template room');
assert.equal(acid.band.era, 'Streaming', 'child genre inherits parent era master');
ok('Intel.apply wires VERBLAB IR, 3D stage/LFO, mics, era, room, regional maqam intonation (idempotently), transforms, notation, canvas, performance, and vocal profile');

// 5. Coverage audit
const fullGenres = JSON.parse(readFileSync(new URL('../ui/genres.json', import.meta.url), 'utf8')).genres;
const cov = Intel.coverage(fullGenres);
assert.equal(cov.total, 540);
assert.ok(cov.space >= 70 && cov.ir >= 70 && cov.era >= 70 && cov.notation >= 70 && cov.canvas >= 70 && cov.performer >= 70);
ok(`coverage across 540 genres: ${cov.space} space/IR/era/notation/canvas/performer, ${cov.stage3d} stage3d, ${cov.mic} mic, ${cov.spaceLfo} spaceLfo, ${cov.vocal} vocal, ${cov.room} room`);
