// What the genre language says beyond a tune over chords (generators/scales.js, ensemble.js): scales by name with their
// quarter tones, uneven bars, a timeline all keep to, turns, heterophony, cycles, and sections with their own players
// and speed. Each reaches the song the band builds. A genre with none of them is as it was: tests/genres.test.mjs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { band } from '../tools/genre_songs.mjs';

const require = createRequire(import.meta.url), B = band(), G = require('../ui/genre-spl.js'), S = require('../ui/generators/scales.js');
const box = vm.createContext({ window: {}, console }); vm.runInContext(readFileSync(new URL('../ui/os/core/spl.js', import.meta.url), 'utf8'), box);
const Spl = box.window.S88Spl, ok = s => console.log('ok   ' + s), PLAIN = 'tempo: 100, drums: {kick: [0, 8], snare: [4, 12]}, melody: {style: "song"}, form: {even: true}';
const run = src => G.run('let genre = {name: "TRY", ' + src + '}', { Spl, of: () => null });
/** a song of it: {song, bars(m): a member's bars, seat(name)} */
async function make(src, seed = 3, lyric = '') {
  const r = await run(src); assert.deepEqual(r.errors, [], src);
  assert.deepEqual(G.differ(G.read(r.genre), r.whole), {}, 'the record reads back');
  B.setWrittenGenres([Object.assign(r.genre, { family: 'FOLK', x: 0, y: 0, kin: [] })]);
  const song = B.build(null, { genre: 'TRY', seed, lyric }), flat = t => Array.from({ length: song.band.bars }, (_, b) => B.flatten(song, t)[b] || []);
  return { song, r, bars: m => song.band.members[m] < 0 ? [] : flat(song.band.members[m]), seat: n => { const t = song.tracks.findIndex(x => x.name === n); return t < 0 ? null : flat(t); } };
}
const bad = async (src, re) => { const r = await run(src); assert.match(r.errors[0]?.say || 'nothing wrong', re, src); };

{ // ---- scales
  for (const id of Object.keys(S.NAMED)) { const l = S.steps('=' + id), k = S.keys('=' + id), t = S.tuning('=' + id); assert.equal(new Set(k).size, l.length, id + ' has a key for each step'); assert(k.every(x => x < 12), id);
    if (t) { assert.equal(t.scale.length, 12); assert(t.scale.every((x, i) => !i || x >= t.scale[i - 1]), id + ' goes up'); l.forEach((x, i) => assert(Math.abs((k[i] ? t.scale[k[i] - 1] : 0) - x * 100) < 0.01, id + ' sounds as written')); } }
  const a = await make(PLAIN + ', scale: "rast", tune_scale: "rast", harmony: {follow: "stay", verse: [1], chorus: [1], bridge: [1]}');
  assert.equal(a.song.tuning.name, 'Rast'); assert.equal(a.song.tuning.scale[3], 350);
  const pcs = new Set(a.bars(3).flat().map(n => n.n % 12)); assert([...pcs].every(p => [0, 2, 4, 5, 7, 9, 11].includes(p)), [...pcs].join()); assert(pcs.size > 3);
  const b = await make(PLAIN + ', tune_scale: [0, 1.5, 3, 5, 7, 8, 10]'); assert.equal(b.song.tuning.scale[1], 150);
  const c = await make(PLAIN + ', scale: "slendro", tune_scale: "slendro", harmony: {follow: "stay", verse: [1], chorus: [1], bridge: [1]}'); assert([...new Set(c.bars(3).flat().map(n => n.n % 12))].every(p => [0, 2, 5, 7, 10].includes(p)));
  await bad('scale: [0, 1, 1.4, 5]', /two steps on one key/); await bad('scale: "rust"', /no scale called rust/);
  ok('scales by name or by their half steps, and the tuning they need'); }
{ // ---- uneven bars
  const a = await make('meter: "2+3+2+3/8", tempo: 160, melody: {style: "song"}, bassline: {style: "rock eighths"}, drums: {kick: [0, 14], rim: [4, 8, 18]}');
  assert.equal(a.song.band.meter, '2+3+2+3'); assert.equal(B.pulse('2+3+2+3').steps, 20); assert.deepEqual(B.pulse('2+3+2+3').starts, [0, 4, 10, 14]);
  assert(a.song.tracks[a.song.band.members[0]].patterns.every(p => p.notes.every(n => n.s < p.len))); assert(a.bars(3).flat().every(n => n.s < 20));
  await bad('meter: "2+x/8"', /or its groups of eighths/); ok('a bar of any groups of eighths'); }
{ // ---- a timeline
  const src = PLAIN.replace('[0, 8]', '[0]') + ', comping: {style: "strum"}, bassline: {style: "rock eighths"}, percussion: {sound: "Standard kit, sampled", plays: "timeline"}', line = [0, 3, 6, 10, 12];
  const on = bars => { const l = bars.flat(); return l.filter(n => line.includes(n.s % 16)).length / l.length; };
  const without = await make(src), all = await make(src + ', timeline: {steps: [0, 3, 6, 10, 12], follow: 100}');
  assert(on(all.bars(3)) > on(without.bars(3)) + 0.1, 'the tune is drawn onto it: ' + on(without.bars(3)) + ' ' + on(all.bars(3))); assert(on(all.bars(2)) > on(without.bars(2)));
  const bell = all.seat('PERCUSSION'); assert(bell.filter(b => b.length).every(b => b.map(n => n.s).join() === line.join() && b.every(n => n.n === 7)));
  ok('a timeline that the bell plays and the others are drawn to'); }
{ // ---- turns
  const turns = PLAIN + ', turns: [2, 2], voice: {sound: "Contralto, sung", plays: "refrain", player: "GROUP"}, form: {even: true, sections: [{role: "verse", bars: 16}]}';
  // A second syllable can split a long note (e2a70cb84). Keep the
  // default verse and check the refrain with a single syllable too.
  const words = await make(turns), single = await make(turns, 3, 'la');
  for (const song of [words, single]) {
    const lead = song.bars(3), group = song.seat('GROUP');
    assert(group, 'the group has a track of its own name');
    for (let b = 0; b < 16; ++b) {
      const its = b % 4 > 1;
      assert(!(its ? lead : group)[b].length, 'one at a time in bar ' + b);
      assert(!its || group[b].length, 'the group sings in bar ' + b);
    }
    assert.equal(group[3].at(-1).n % 12, 0, 'and home');
  }
  const pitches = (/** @type {{s: number, n: number}[]} */ bar) => bar.map(n => [n.s, n.n]);
  const sung = words.seat('GROUP'), group = single.seat('GROUP');
  assert(sung && group);
  assert.deepEqual(pitches(group[2]), pitches(group[6]), 'the same answer each time');
  assert.deepEqual(pitches(sung[2]), pitches(group[2]));
  assert.deepEqual(pitches(sung[6]), [...pitches(group[6]), [13, 64]], 'an extra syllable');
  ok('a leader and a group in turn'); }
{ // ---- heterophony
  const src = PLAIN + ', chords: {sound: "Oud, model"}, practice: "heterophony", harmony: {follow: "stay", verse: [1], chorus: [1], bridge: [1]}, counter: {sound: "Cello, model", plays: "varied"}', a = await make(src), lead = a.bars(3), two = a.bars(2), three = a.seat('COUNTER');
  let same = 0, all = 0; for (const [b, l] of lead.entries()) if (two[b].length) for (const x of l.filter(n => n.s % 4 === 0)) { ++all; if (two[b]?.some(n => n.s === x.s && (n.n - x.n) % 12 === 0)) ++same; }
  assert(same / all > 0.8, 'the strong notes are together: ' + same + ' of ' + all); assert.notDeepEqual(two.map(b => b.map(n => n.s)), lead.map(b => b.map(n => n.s)), 'and the rest is its own'); assert(three.flat().length);
  ok('one tune, each player in their own way'); }
{ // ---- a cycle, a percussion's own steps, sections with their own players and speed
  const a = await make('tempo: 60, melody: {style: "song"}, drums: {kick: [0], rim: [4, 8, 12], cycle: true}, percussion: {sound: "World kit, sampled", steps: {bell: [0, 48], tom: [32]}, bars: 4, player: "GONG"}, drone: {sound: "Harmonium, model"}, form: {even: true, sections: [{role: "verse", name: "Alap", bars: 8, with: ["lead", "drone"], tempo: 50}, {role: "verse", name: "Gat", bars: 8, tempo: [80, 120]}]}');
  const drum = a.bars(0), gong = a.seat('GONG'); assert(drum.slice(0, 8).every(b => !b?.length), 'nobody drums in the first'); assert(drum.slice(8, 16).every(b => b.map(n => n.s + '.' + n.n).join() === '0.0,4.6,8.6,12.6'), 'the cycle as written');
  assert.deepEqual(gong.slice(8, 16).map(b => b.map(n => n.n).join()), ['7', '', '5', '7', '7', '', '5', '7']); assert(gong.slice(0, 8).every(b => !b.length));
  assert(a.seat('DRONE').slice(0, 8).every(b => b.length)); assert(a.song.scenes[0].name.startsWith('ALAP')); const at = bar => a.song.tempo.filter(p => p.bar <= bar).at(-1).bpm; assert.equal(at(0), 30); assert.equal(at(8), 48); assert(at(16) > 70);
  await bad('form: {sections: [{role: "verse", with: ["flute"]}]}', /players from/); await bad('drums: {kick: [0]}, percussion: {sound: "World kit, sampled", steps: {gong: [0]}}', /no drum called gong/);
  ok('cycles as written, and sections with their own players and speed'); }
{ // ---- an octave up or down, and who plays along with a tune its leader sits out
  const src = o => PLAIN + ', chords: {sound: "Vibraphone, model", octave: ' + o + '}, comping: {style: "strum"}, counter: {sound: "Harp, model", plays: "skeleton", octave: ' + o + '}, form: {even: true, sections: [{role: "verse", bars: 8, with: ["counter", "chords"]}, {role: "verse", bars: 8}]}';
  const mid = bars => { const l = bars.flat(); return l.reduce((a, n) => a + n.n, 0) / l.length; }, a = await make(src(0)), b = await make(src(-2));
  assert(mid(a.bars(2)) - mid(b.bars(2)) > 18, 'the chords are two octaves down'); assert(mid(a.seat('COUNTER')) - mid(b.seat('COUNTER')) >= 12, 'the seat goes down as far as a harp has room'); assert(b.seat('COUNTER').flat().every(n => n.n >= 36), 'and no further');
  assert(a.bars(3).slice(0, 8).every(l => !l.length)); assert(a.seat('COUNTER').slice(0, 8).some(l => l.length), 'the tune is there without its leader');
  await bad(PLAIN + ', lead: {octave: 9}', /octave/); ok('octaves, and the tune played while its leader is out'); }
{ // ---- a beat's own turns leave a cycle alone
  for (const seed of [1, 7, 88]) { const a = await make('drums: {kick: [0, 6], bell: [0, 10, 12], cycle: true}, beat: {style: "cycle"}, form: {even: true, sections: [{role: "verse", bars: 16}]}', seed); assert.equal(new Set(a.bars(0).map(b => b.map(n => n.s + '.' + n.n).join())).size, 1, 'seed ' + seed); assert.deepEqual([...new Set(a.bars(0).flat().filter(n => n.n === 7).map(n => n.s))], [0, 10, 12]); }
  ok('a cycle is the same at every seed'); }
{ // ---- the theory shelf: its scales by id, and its cycles on the drums of the record
  const World = require('../ui/os/music/world.js'), Shelf = require('../ui/generators/shelf.js'); World.put(JSON.parse(readFileSync(new URL('../ui/spl/theory/index.json', import.meta.url), 'utf8')));
  for (const [word, l] of Object.entries(S.WAITING)) assert(!S.IDS[word] || !Shelf.get(S.IDS[word]), word + ' is on the shelf now: take it out of WAITING (generators/scales.js), ' + l.join(' '));
  const one = await make(PLAIN + ', scale: "scale/arab/rast", tune_scale: "scale/arab/rast"'), two = await make(PLAIN + ', scale: "rast", tune_scale: "rast"'); assert.deepEqual(one.song.tuning, two.song.tuning, 'an id and its short name are one scale');
  const stay = ', harmony: {follow: "stay", verse: [1], chorus: [1], bridge: [1]}';
  let played = 0; for (const r of Shelf.list.filter(x => World.sort(x) === 'rhythm' && x.kind !== 'timeline' && x.kind !== 'feel')) for (const step of [1, 2]) {
    const meter = [...Array(7)].map((_, i) => ['4/4', '3/4', '7/8', '5/4', '9/8', '6/8', '5/8'][i]).find(m => !G.make({ ...G.PLAIN, name: 'X', meter: m, theory: { rhythm: r.id, step } }).errors?.length); if (!meter) continue; ++played;
    const a = await make('tempo: 100, meter: "' + meter + '", melody: {style: "song"}, drums: {cycle: true}, beat: {style: "cycle"}, theory: {rhythm: "' + r.id + '", step: ' + step + '}' + stay), now = World.now(a.song);
    assert.equal(a.song.theory.rhythm, r.id); assert.equal(now.rhythm?.id, r.id, r.id + ': the song still knows its rhythm'); const t = World.trackOf(a.song); assert(t >= 0, r.id + ' has its track');
    const N = B.pulse(a.song.band.meter).steps, x = now.rhythm, len = World.steps(x), rows = World.rows(x), bars = B.flatten(a.song, t), first = a.song.band.form.find(f => bars[f.start]?.length); assert(first, r.id + ' is played');
    for (const h of World.hits(x)) if (h.s < first.bars * N) assert(bars[first.start + Math.floor(h.s / N)].some(n => n.s === h.s % N && a.song.tracks[t].kit[n.n].name === rows[h.n]), r.id + ' in ' + meter + ': ' + rows[h.n] + ' at ' + h.s + ' of ' + len);
  }
  assert(played > 40, played + ' cycles at one speed or another');
  const bell = await make(PLAIN + ', comping: {style: "strum"}, theory: {rhythm: "rhythm/caribbean/son-clave-3-2"}'); assert.equal(bell.song.theory.guide, 'rhythm/caribbean/son-clave-3-2'); assert.equal(bell.song.theory.rhythm, ''); assert(!bell.song.meter?.cycleName);
  await bad(PLAIN + ', theory: {rhythm: "rhythm/nowhere/none"}', /no rhythm called/); await bad(PLAIN + ', theory: {rhythm: "scale/arab/rast"}', /no rhythm called/); await bad(PLAIN + ', theory: {rhythm: "rhythm/balkans/rachenitsa"}', /2\+2\+3\/8/);
  ok('a genre plays the cycle of the shelf, on its drums, and the song knows it'); }
{ // ---- chant, by its script
  const a = await make('tempo: 80, chant: {kind: "ison", plan: "verses", words: ["Agios o Theos", "eleison imas"]}, lead: {sound: "Cantor, sung"}'); assert(!a.song.tracks.some(t => t.mode === 3)); assert(B.chantKind('TRY') === 'ison');
  await bad('chant: {kind: "loud"}', /needs/); ok('a chant is one because its script says so'); }

{ // a plucked string rings until it is played again, or the fingers leave it, and an open one into a chord that has its note
  const E = require('../ui/generators/ensemble.js'), n = (s, n) => ({ s, n, l: 2 }), A = [1, 4, 9], D = [2, 6, 9], bars = [[n(0, 57), n(2, 64), n(4, 61), n(8, 57)], [n(0, 62)]];
  E.ringing({ hands: [[[n(0, 45)], [n(8, 45)]], bars], sound: 'Steel guitar, model', N: 16, chord: b => b ? D : A });
  assert.deepEqual(bars[0].map(x => x.l), [8, 14, 11, 8]); assert.equal(E.stopped(E.strung('Harp, model'), 60).string, 60);
  const thumb = [[n(0, 45)], [n(8, 45)]]; E.ringing({ hands: [thumb, bars], sound: 'Steel guitar, model', N: 16, chord: b => b ? D : A }); assert.equal(thumb[0][0].l, 24);
  ok('a string rings until something stops it');
}

{ // the time a script asks for reaches the song: its swing, how it comes to another speed, and how long a pause is
  const at = async (bpm, feel) => { const { song: s } = await make(PLAIN.replace('100', bpm) + ', feel: ' + feel); return [s.swing, s.swingDiv]; };
  assert.deepEqual(await at('100', '{swing: 66, on: 8}'), [66, 8]); assert.deepEqual(await at('100', '{swing: 60, on: 16}'), [60, 16]);
  const swings = new Map(); for (let seed = 1; seed < 13; ++seed) { const { song: s } = await make(PLAIN.replace('100', '[100, 200]') + ', feel: {swing: 66, on: 8}', seed); swings.set(s.bpm, s.swing); }
  const l = [...swings].sort((a, b) => a[0] - b[0]); assert(l[0][1] > l[l.length - 1][1], 'swung eighths come nearer to even in a faster song: ' + l); l.forEach((x, i) => assert(!i || x[1] <= l[i - 1][1]));
  const form = into => 'form: {even: true, ' + into + 'sections: [{role: "verse", bars: 8}, {role: "chorus", bars: 8, tempo: 70}]}', points = async into => (await make(PLAIN.replace('form: {even: true}', form(into)))).song.tempo.map(p => p.bar);
  assert((await points('')).some(b => b > 0 && b < 8), 'led into'); assert(!(await points('into: "steps", ')).some(b => b > 0 && b < 8), 'stepped to'); assert((await points('into: 4, ')).includes(4), 'over four bars');
  await bad(PLAIN.replace('even: true', 'into: "gently"'), /needs/); await bad(PLAIN.replace('even: true', 'wait: "long"'), /needs/);
  ok('swing, a new speed and a pause are as the script says'); }
