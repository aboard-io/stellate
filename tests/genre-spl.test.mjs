// A genre as SPL (ui/genre-spl.js): the script, its map and the record the band plays say the same thing. Scripts read and
// write without loss; one field changes in place; errors name the field and its line; completion, blending and likeness.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { band, read } from '../tools/genre_songs.mjs';

const require = createRequire(import.meta.url), G = require('../ui/genre-spl.js'), { run: runAll, fileOf } = require('../tools/genres.js');
const box = vm.createContext({ window: {}, console });
vm.runInContext(readFileSync(new URL('../ui/os/core/spl.js', import.meta.url), 'utf8'), box);
const Spl = box.window.S88Spl, ok = s => console.log('ok   ' + s), src = name => readFileSync(fileOf(name), 'utf8');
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
// Compact explicit choices only. Exercise the real SPL parser, inheritance,
// defaults and generator validation, not just a JSON stringify comparison.
{
  let before=0,after=0,shorter=0;
  for (const [name,m] of maps) {
    const full=G.write(m), short=G.write(G.compact(m));
    const rebuilt=await G.run(short,o);
    assert.deepEqual(rebuilt.errors,[],name);
    assert.deepEqual(rebuilt.whole,wholes.get(name),name);
    before+=full.length; after+=short.length; shorter+=Number(short.length<full.length);
  }
  assert(after<before);
  ok(shorter+' shorter definitions, '+before+' to '+after+' characters, all resolved maps identical');
  const parent=()=>({scale:'minor',tune_scale:'minor',harmony:{bridge:[7]}});
  const m=G.resolve({name:'X',from:'Y',mode:'major',tune_scale:'minor',harmony:{cycle:[5,1],verse:[2]}},parent);
  assert.equal(m.scale,'major'); assert.equal(m.tune_scale,'minor');
  assert.deepEqual(m.harmony,{verse:[2],chorus:[5,1],bridge:[5,1]});
  assert.throws(()=>G.resolve({form:{sections:[{again:'Unknown'}]}}),/earlier/);
  assert.throws(()=>G.resolve({form:{sections:[{name:'A'},{name:'A'},{again:'A'}]}}),/earlier/);
  assert(G.make({name:'X',harmony:{cycle:[8]}}).errors);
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
  const r = await G.run('let genre = {name: "MIX", from: "HOUSE", blend: {JAZZ: 30}, tempo: [110, 130], drums: {never: {clap: [4, 12]}, always: {rim: [3]}}, form: {energy: [10, 90, 30]}, texture: {sound: "Glass pad", line: [[0, 1, 16]]}, chords: {sound: {"FM organ": 1, "Grand piano, sampled": 1}}}', o);
  assert.deepEqual(r.errors, []); B.setOwnGenres([Object.assign(r.genre, { family: 'HOUSE', x: 0, y: 0, kin: [] })]);
  const songs = Array.from({ length: 12 }, (_, s) => B.build(null, { genre: 'MIX', seed: s + 1 }));
  assert.ok(new Set(songs.map(s => s.bpm)).size > 4); assert.equal(new Set(songs.map(s => s.tracks[s.band.members[2]].sound)).size, 2);
  for (const s of songs) { assert.ok(s.tracks.some(t => t.name === 'TEXTURE')); const groove = B.flatten(s, s.band.members[0]).filter((_, b) => s.band.words[b][0] === 'GROOVE'); for (const bar of groove) assert.ok(!bar.some(n => n.n === 2 && (n.s === 4 || n.s === 12)) && bar.some(n => n.n === 6 && n.s === 3)); }
  assert.deepEqual(B.build(null, { genre: 'MIX', seed: 5 }), B.build(null, { genre: 'MIX', seed: 5 }), 'a seed gives the same song');
  B.setOwnGenres([]);
  ok('blends, ranges, choices, always, never, energy and a texture reach the song');
}
// ---- a groove over four bars, a line over two, chords with a quality and two in a bar, and no fills
{
  const text = 'let genre = {name: "ROUND", from: "ROCK", tempo: 100, dials: none, feel: {loose: false}, form: {even: true, plan: "song"}, harmony: {verse: [{chord: 2, as: "m7", then: {chord: 5, as: "7"}}, 1, {chord: 4, as: "maj7"}, 1], chorus: [[1, 4, 5, 1]], split: false, lean: false, held: false}, drums: {kick: [0], snare: [4, 12], hat: [], open_hat: [], tom: [], with_bass: false, then: [{kick: [2]}, {kick: [6], snare: []}, {}]}, bass: {line: [[0, 1, 4], [16, 5, 4]], walks: false}}';
  const r = await G.run(text, o); assert.deepEqual(r.errors, []);
  assert.deepEqual(G.read(r.genre).drums.then, [{ kick: [2] }, { kick: [6], snare: [] }, {}]); assert.deepEqual(G.read(r.genre).harmony.verse, r.whole.harmony.verse); assert.deepEqual(G.read(r.genre).bass.line, [[0, 1, 4], [16, 5, 4]]);
  B.setOwnGenres([Object.assign(r.genre, { family: 'ROCK', x: 0, y: 0, kin: [] })]);
  const s = B.build(null, { genre: 'ROUND', seed: 3 }), f = s.band.form.find(x => x.role === 'VERSE'), bars = m => B.flatten(s, s.band.members[m]).slice(f.start + 4, f.start + 8);
  const kicks = B.flatten(s, s.band.members[0]).slice(f.start, f.start + 4).map(b => b.filter(n => n.n === 0).map(n => n.s)); assert.deepEqual(kicks.slice(0, 3).map(k => k[0]), [0, 2, 6]);
  assert.deepEqual(B.flatten(s, s.band.members[1]).slice(f.start, f.start + 2).map(b => b.length > 0), [true, true]);
  assert.equal(s.band.chords[f.start].split(/[ |]+/).length, 2, 'two chords in the first bar: ' + s.band.chords[f.start]); assert.ok(bars(2).some(b => b.length));
  for (const [bad, re] of [['drums: {then: [{kick: [16]}]}', /step 16/], ['drums: {then: [{}, {}, {}, {}]}', /1 to 3 bars/], ['harmony: {verse: [{chord: 2, as: "zz"}]}', /no chord called zz/], ['bass: {line: [[64, 1, 1]]}', /four bars/]]) { const x = await G.run('let genre = {name: "X", from: "ROCK", ' + bad + '}', o); assert.match(x.errors[0].say, re); }
  B.setOwnGenres([]);
  ok('a groove goes round over four bars, a line over two, and a bar holds two chords');
}
// ---- every genre plays
for (const { name } of B.genres()) {
  const s = B.build(null, { genre: name, seed: 5 }), notes = s.tracks.reduce((n, t) => n + t.patterns.reduce((a, p) => a + p.notes.length, 0), 0);
  assert.ok(notes > 8 && s.sections.length && s.bpm >= 40, name + ' plays');
}
ok('every genre makes a song that plays');
