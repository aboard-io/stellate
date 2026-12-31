// A genre is a sketch song (docs/STELLATE88.md 49): named progressions, themes a chair and drum bars, and what each
// section of its own form plays. Here: a genre without them builds the same songs, to the byte, as one with them
// written out (B.genreParts, the normaliser); a genre whose sections play different parts makes a song whose sections
// really differ in chords and tune; a progression's own chord quality reaches the song's progs; and the draft GENRE
// DESIGN's commands make, said as its script (A.designGenreScript) and run again, is the same draft.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const B = require('../ui/stellate.js');
B.setGenres(require('../ui/genres.json'));
B.usePresets({ patches: require('../ui/presets/patches.json'), kits: require('../ui/presets/kits.json') });
const clone = x => JSON.parse(JSON.stringify(x));
let n = 0;
const ok = what => { ++n; console.log('ok   ' + what); };

// ---- 1. the normaliser changes nothing: a genre with its parts written out builds the same song
{
  const firsts = (chords, bar) => { let at = 0; return chords.filter(c => { const first = at % bar === 0; at += c.beats; return first; }).map(c => c.deg); };   // (a bar may have a second chord)
  const names = B.genres().map(g => g.name).filter((_, i) => i % 23 === 0);
  for (const name of names) {
    const g = B.stellateGenre(name), P = B.genreParts(g);
    assert.equal(P.progs.length, g.cycles.length, name);
    assert.deepEqual(P.progs.map((p, i) => firsts(p.chords, p.chords.reduce((a, c) => a + c.beats, 0) / g.cycles[i].length)), g.cycles, name + ': the cycles are the progressions');
    assert.deepEqual(P.tunes.map(l => l[0].text), g.themes, name + ': the themes are theme A');
    assert.deepEqual(P.beats[0].lanes, g.drums, name + ': the drums are bar A');
    const plain = Object.assign(clone(g), { own: 1 }), full = Object.assign(clone(plain), clone(P));
    const song = gg => { B.setOwnGenres([gg]); try { return JSON.stringify(B.build(B.initSong(0), { genre: name, seed: 5 })); } finally { B.setOwnGenres([]); } };
    assert.equal(song(full), song(plain), name + ': the same song with its parts written out');
  }
  ok('an old genre builds byte-identical songs with and without its parts written out (' + names.length + ' genres)');
}

// ---- 2. sections that play different parts differ in chords and tune
{
  const base = clone(B.stellateGenre('HOUSE'));
  const g = Object.assign(base, { name: 'PARTS TEST', own: 1, dials: {}, flags: [], hold: 0, chord: 'PLAIN', follow: 'DEG', lift: 0 });
  g.progs = [{ name: 'VERSE', chords: [{ deg: 0 }, { deg: 0 }, { deg: 0 }, { deg: 0 }] }, { name: 'CHORUS', chords: [{ deg: 0 }] }, { name: 'BRIDGE', chords: [{ deg: 0 }] },
    { name: 'TURN', chords: [{ deg: 3, q: '7' }, { deg: 4 }, { deg: 5, beats: 8 }] }];
  g.tunes = [[{ name: 'A', text: '1...1...1...1...' }], [{ name: 'A', text: '..3...3...3...3.' }],
    [{ name: 'A', text: '1.1.1.1.1.1.1.1.' }, { name: 'HOOK', text: '5-------3-------' }]];
  g.sections = [{ role: 'VERSE', bars: 8, reps: 1, keep: 100, use: [-1, -1, -1, -1] }, { role: 'VERSE', bars: 8, reps: 1, keep: 100, use: [-1, -1, -1, -1], prog: 3, tunes: [-1, -1, 1] }];
  B.setOwnGenres([g]);
  const f = B.formOf('PARTS TEST', 1);
  assert.deepEqual(f.secs.map(s => s.prog), [0, 3], 'the second section plays TURN');
  assert.deepEqual(f.secs.map(s => s.pt), [[0, 0, 0, 0], [0, 0, 0, 1]], 'and the lead\'s HOOK');
  const song = B.build(B.initSong(0), { genre: 'PARTS TEST', seed: 3 }), [a, b] = song.band.form;
  const roots = s => song.band.harm.slice(s.start, s.start + s.bars).map(h => h[0]);
  assert.deepEqual(roots(a), [0, 0, 0, 0, 0, 0, 0, 0], 'the verse on the tonic');
  assert.deepEqual(roots(b).slice(0, 4), [3, 4, 5, 5], 'TURN a bar at a time, its last chord two bars');
  assert.deepEqual(b.pt, [0, 0, 0, 1], 'the song keeps what the section played');
  assert.ok(song.progs.some(p => p.chords.some(c => c.deg === 'IV' && c.q === '7')), 'the progression\'s own quality reaches the song\'s progs');
  assert.ok(!song.progs.some(p => p.chords.some(c => c.deg === 'V' && c.q === '7')), 'and only where it says');
  const lead = song.tracks[song.band.members[3]], onsets = s => {
    const sc = song.sections.reduce((acc, x) => acc.concat(x), []), out = [];
    let bar = 0;
    for (const sec of sc) { const scene = song.scenes.find(z => z.id === sec.scene), p = scene && scene.pats[song.band.members[3]];
      const bars = sec.bars * 16 / B.pulse('44').transport;
      if (bar >= s.start && bar < s.start + s.bars && p != null && p >= 0) for (const x of lead.patterns[p].notes) out.push(x.s % 16);
      bar += bars; }
    return new Set(out); };
  const la = onsets(a), lb = onsets(b);
  assert.ok(la.size > 0 && lb.size > 0, 'the lead plays in both');
  assert.notDeepEqual([...la].sort(), [...lb].sort(), 'the lead plays another tune in the second');
  B.setOwnGenres([]);
  ok('a genre with two progressions and two lead themes on different sections: chords and tune differ');
}

// ---- 3. GENRE DESIGN: the commands, its script, the script run again
{
  const { boot } = require('./headless');
  const H = boot(); await H.ready;
  const A = global.window.S88App, C = global.window.S88C, U = global.window.S88State.U, Spl = global.window.S88Spl;
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const x = (id, args) => { const r = C.exec(id, args, { confirmed: true }); assert.notEqual(r, false, id + ' ' + JSON.stringify(args) + ': ' + C.whyNot(id, args)); };
  x('design.genre.open', { name: 'HOUSE' });
  const g0 = clone(U.design.g);
  x('design.genre.chords', { c: 1, value: 'III V II' });
  const written = clone(U.design.g);
  U.design.gt = 2;
  x('design.genre.open', { name: 'TECHNO' });
  assert.equal(U.design.gsel, 'TECHNO');
  x('design.genre.undo', {});
  assert.deepEqual(U.design.g, written);
  assert.equal(U.design.gsel, 'HOUSE');
  assert.equal(U.design.gdirty, 1);
  assert.equal(U.design.gt, 2);
  x('design.genre.redo', {});
  assert.equal(U.design.gsel, 'TECHNO');
  assert.equal(U.design.gdirty, 0);
  x('design.genre.undo', {});
  x('design.genre.undo', {});
  assert.deepEqual(U.design.g, g0);
  assert.equal(U.design.gdirty, 0);
  // an old command on a genre without parts leaves none
  x('design.genre.chords', { c: 1, value: 'IV V' });
  assert.ok(!U.design.g.progs && !U.design.g.tunes && !U.design.g.beats, 'no parts written for an old edit');
  x('design.genre.chords', { c: 1, value: g0.cycles[1].map(d => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][d]).join(' ') });
  // a fourth progression, a chord's quality and beats, then gone: the genre as it was
  x('design.genre.prog.add', { value: 'II V I' });
  assert.equal(U.design.g.progs.length, 4);
  x('design.genre.prog.remove', { p: 3 });
  assert.ok(!U.design.g.progs, 'back to three plain progressions: none written');
  assert.deepEqual(U.design.g.cycles, g0.cycles);
  x('design.genre.undo', {}); assert.equal(U.design.g.progs.length, 4, 'undo');
  x('design.genre.redo', {}); assert.ok(!U.design.g.progs, 'redo');
  // a sketch song
  x('design.genre.sec.fill', {});
  x('design.genre.prog.add', { value: 'IV:MAJ7*8 V:7 I', name: 'lift' });
  const P = A.designGenreParts;
  assert.equal(P.chordsText(U.design.g.progs[3].chords, 4), 'IV:MAJ7*8 V:7 I');
  x('design.genre.prog.chord', { p: 0, i: 0, q: 'MIN' });
  x('design.genre.prog.chord', { p: 0, i: 1, beats: 2 });
  x('design.genre.prog.chordAdd', { p: 0, deg: 4 });
  x('design.genre.prog.rename', { p: 1, value: 'HOOK' });
  assert.equal(U.design.g.cycleNames[1], 'HOOK', 'a name kept beside the cycles');
  x('design.genre.tune.add', { c: 2, value: '5-3-1-3-5-------' });
  x('design.genre.tune.cell', { c: 2, k: 1, step: 15, value: '6' });
  x('design.genre.tune.add', { c: 0 });
  x('design.genre.tune.rename', { c: 0, k: 1, value: 'WALK' });
  x('design.genre.beat.add', { from: 0 });
  x('design.genre.beat.hit', { k: 1, lane: 'S', step: 4, value: 'X' });
  x('design.genre.sec.prog', { i: 3, value: 3 });
  x('design.genre.sec.tune', { i: 3, c: 2, value: 1 });
  x('design.genre.sec.tune', { i: 2, c: 0, value: -2 });
  x('design.genre.sec.beat', { i: 4, value: 1 });
  x('design.genre.sec.to', { i: 4, to: 1, drag: 'd1' });
  x('design.genre.sec.to', { i: 1, to: 2, drag: 'd1' });
  const bars0 = U.design.g.sections[0].bars;
  x('design.genre.sec.size', { i: 0, bars: 2, drag: 'd2' });
  x('design.genre.sec.size', { i: 0, bars: 6, drag: 'd2' });
  const before = clone(U.design.g);
  x('design.genre.undo', {});
  assert.equal(U.design.g.sections[0].bars, bars0, 'a drag is one undo step');
  x('design.genre.redo', {});
  assert.deepEqual(U.design.g, before);
  // an old command on a genre with parts: into the first parts, the rest kept
  x('design.genre.note', { t: 2, step: 0, value: '9' });
  assert.equal(U.design.g.tunes[2][0].text, U.design.g.themes[2], 'theme A follows the old grid');
  assert.equal(U.design.g.tunes[2][1].name, 'B');
  const g1 = clone(U.design.g);
  // the form shows what each section plays
  const f = A.designGenreForm();
  assert.ok(f && f.secs.some(s => s.prog === 3), 'the form plays the fourth progression');
  // said as a script, run again: the same draft
  const text = A.designGenreScript(g1);
  assert.match(text, /^prog\(3, "LIFT", "IV:MAJ7\*8 V:7 I"\)$/m);
  assert.match(text, /^theme\("lead", 1, "B", /m);
  assert.match(text, /^drumbar\(1, "B", /m);
  assert.match(text, /^sectionplays\("LIFT", "", "", "B", ""\)$/m);
  U.design.g = null;
  const r = await Spl.run(text, A.splHost);
  assert.ok(r.ok, 'the script runs: ' + r.error + ' at line ' + r.line);
  const g2 = clone(U.design.g);
  for (const k of ['own', 'parent', 'folder']) { delete g1[k]; delete g2[k]; }
  assert.deepEqual(g2, g1, 'the script makes the same draft');
  ok('GENRE DESIGN\'s parts commands, undo a drag at a time, and the script round trip');
  // a genre whose progressions are fewer than three
  x('design.genre.prog.remove', { p: 3 }); x('design.genre.prog.remove', { p: 2 }); x('design.genre.prog.remove', { p: 1 });
  const g3 = clone(U.design.g); U.design.g = null;
  assert.ok((await Spl.run(A.designGenreScript(g3), A.splHost)).ok);
  for (const k of ['own', 'parent']) delete g3[k];
  const g4 = clone(U.design.g); for (const k of ['own', 'parent']) delete g4[k];
  assert.deepEqual(g4, g3, 'one progression, said and run again');
  ok('a genre of one progression round trips too');
}
console.log(n + ' checks passed');
process.exit(0);
