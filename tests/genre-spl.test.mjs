// A genre as SPL (ui/genre-spl.js): the script, its map and the record the band plays say the same thing. Scripts read and
// write without loss; one field changes in place; errors name the field and its line; completion, blending and likeness.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { band, read } from '../tools/genre_songs.mjs';

const require = createRequire(import.meta.url), G = require('../ui/genre-spl.js'), { run: runAll, slug, DIR } = require('../tools/genres.js');
const box = vm.createContext({ window: {}, console });
vm.runInContext(readFileSync(new URL('../ui/os/core/spl.js', import.meta.url), 'utf8'), box);
const Spl = box.window.S88Spl, ok = s => console.log('ok   ' + s), src = name => readFileSync(DIR + '/' + slug(name) + '.spl', 'utf8');
const { maps, wholes, genres } = await runAll(read('ui/spl/genres/index.json').genres), of = n => wholes.get(n) || null;
const B = band(), P = B.presets(), sounds = new Set(P.patches.map(p => p.name)), kits = new Set(P.kits.map(p => p.name)), o = { Spl, of, sound: n => sounds.has(n), kit: n => kits.has(n) };

// ---- the script, the map and the record
for (const [name, r] of genres) {
  const w = wholes.get(name), back = G.read(JSON.parse(JSON.stringify(r)));
  if (!w.blend) assert.deepEqual(G.differ(back, w), {}, name + ': the record reads back as the map it came from');
  assert.deepEqual(new Set(G.places(src(name)).keys()).has('name'), true, name);
}
ok('every record reads back as its script\'s map (' + genres.size + ')');
{
  const m = maps.get('ACID HOUSE'), again = await G.run(G.write(m), o);
  assert.deepEqual(again.errors, []); assert.deepEqual(again.map, JSON.parse(JSON.stringify(m)));
  assert.equal(again.whole.style.sound, 'house', 'what it does not say comes from HOUSE');
  assert.equal(again.map.style, undefined);
  ok('a script written from a map runs to the same map, and takes the rest from its parent');
}
// ---- one field in place
{
  const typed = '# mine\nlet genre = {\n  name: "MINE", from: "HOUSE",   # near enough\n  tempo: 124,\n  drums: {\n    kick: [0, 8],   # half as many\n    level: 4,\n  },\n}\nsay "made"\n';
  let s = G.put(typed, 'tempo', [118, 126]);
  s = G.put(s, 'drums.kick', [0, { at: 6, chance: 40 }, 8]); s = G.put(s, 'harmony.verse', [1, 4]); s = G.put(s, 'drums.level');
  assert.match(s, /# near enough/); assert.match(s, /# half as many/); assert.match(s, /say "made"/);
  const r = await G.run(s, o); assert.deepEqual(r.errors, []);
  assert.deepEqual(r.map.tempo, [118, 126]); assert.deepEqual(r.map.drums, { kick: [0, { at: 6, chance: 40 }, 8] }); assert.deepEqual(r.map.harmony.verse, [1, 4]);
  assert.equal(r.genre.chance.K[6], 40);
  assert.equal(G.put(G.put(typed, 'bass.level', 3), 'bass.level'), typed, 'a field put in and taken out leaves the script as it was');
  for (const f of G.FIELDS) { const v = G.get(G.PLAIN, f.path); if (v === undefined) continue; for (const from of [typed, 'let genre = {name: "A"}', 'let genre = {\n}\n']) { const t = await G.run(G.put(from, f.path, v), { ...o, of }); assert.ok(t.map, f.path + ' into ' + from + ': ' + JSON.stringify(t.errors)); assert.deepEqual(G.get(t.map, f.path), v, f.path); } }
  ok('one field changes where it stands, and comments stay');
}
// ---- errors
{
  const bad = async (text, line, re) => { const r = await G.run(text, o); assert.ok(r.errors.length, text); assert.equal(r.errors[0].line, line, JSON.stringify(r.errors)); assert.match(r.errors[0].say, re); };
  await bad('let genre = {\n  name: "X",\n  drums: {\n    kick: [0, 16],\n  },\n}', 4, /drums\.kick has step 16/);
  await bad('let genre = {\n  name: "X",\n  tempoo: 120,\n}', 3, /tempoo is not a field.*tempo/);
  await bad('let genre = {\n  name: "X", from: "HOUZE",\n}', 2, /from has no genre called HOUZE/);
  await bad('let genre = {\n  name: "X",\n  bass: {sound: "NO SUCH BASS"},\n}', 3, /bass\.sound has no sound called NO SUCH BASS/);
  await bad('let genre = {\n  name: "X"\n  tempo: 120\n}', 3, /,/);
  ok('what is wrong names its field and line');
}
// ---- completion
{
  const at = (text, c) => { const i = text.indexOf('|'); return G.complete(text.replace('|', ''), i, c).list.map(x => x.text); };
  assert.ok(at('let genre = {\n  te|\n}').includes('tempo'));
  assert.ok(at('let genre = {\n  drums: {op|}\n}').includes('open_hat'));
  assert.deepEqual(at('let genre = {\n  form: {plan: "st|"}\n}'), ['strophic']);
  assert.deepEqual(at('let genre = {\n  from: "HO|"\n}', { genres: ['HOUSE', 'JAZZ'] }), ['HOUSE']);
  assert.deepEqual(at('let genre = {\n  bass: {sound: {"SUB|": 1}}\n}', { sounds: ['SUB BASS', 'TUBA'] }), ['SUB BASS']);
  ok('completion offers the fields and words of the place');
}
// ---- blending, constraints, choices, more players
{
  const h = of('HOUSE'), j = of('JAZZ'), m = G.blend(h, j, 30), made = G.make({ ...m, name: 'MIX' }, o);
  assert.deepEqual(made.errors, undefined, JSON.stringify(made.errors));
  assert.deepEqual(G.differ(h, G.blend(h, h, 40)), {}, 'a genre blended with itself is itself');
  assert.ok(G.likeness(h, m) < G.likeness(h, j)); assert.equal(G.likeness(h, h), 0);
  const r = await G.run('let genre = {name: "MIX", from: "HOUSE", blend: {JAZZ: 30}, tempo: [110, 130], drums: {never: {clap: [4, 12]}, always: {rim: [3]}}, form: {energy: [10, 90, 30]}, texture: {sound: "GLASS PAD", line: [[0, 1, 16]]}, chords: {sound: {"FM ORGAN": 1, "GRAND PIANO": 1}}}', o);
  assert.deepEqual(r.errors, []); B.setOwnGenres([Object.assign(r.genre, { family: 'HOUSE', x: 0, y: 0, kin: [] })]);
  const songs = Array.from({ length: 12 }, (_, s) => B.build(null, { genre: 'MIX', seed: s + 1 }));
  assert.ok(new Set(songs.map(s => s.bpm)).size > 4); assert.equal(new Set(songs.map(s => s.tracks[s.band.members[2]].sound)).size, 2);
  for (const s of songs) { assert.ok(s.tracks.some(t => t.name === 'TEXTURE')); const groove = B.flatten(s, s.band.members[0]).filter((_, b) => s.band.words[b][0] === 'GROOVE'); for (const bar of groove) assert.ok(!bar.some(n => n.n === 2 && (n.s === 4 || n.s === 12)) && bar.some(n => n.n === 6 && n.s === 3)); }
  assert.deepEqual(B.build(null, { genre: 'MIX', seed: 5 }), B.build(null, { genre: 'MIX', seed: 5 }), 'a seed gives the same song');
  B.setOwnGenres([]);
  ok('blends, ranges, choices, always, never, energy and a texture reach the song');
}
// ---- every genre plays
for (const { name } of B.genres()) {
  const s = B.build(null, { genre: name, seed: 5 }), notes = s.tracks.reduce((n, t) => n + t.patterns.reduce((a, p) => a + p.notes.length, 0), 0);
  assert.ok(notes > 8 && s.sections.length && s.bpm >= 40, name + ' plays');
}
ok('every genre makes a song that plays');
