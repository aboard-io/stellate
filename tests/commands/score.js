// A piece by hands and bars (ui/os/app/score.js), the contract that all commands are asked through (ui/os/core/ask.js), and the help.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, Q = window.S88Piece, Doc = window.S88Doc, T = {};
  const run = async (id, args) => { const r = await C.run(id, args); assert(r.ok, `${id} ${JSON.stringify(args)}: ${r.why}`); return r; };
  const no = async (id, args, why) => { const was = M.song, r = await C.run(id, args); assert(!r.ok && why.test(r.why), `${id}: ${JSON.stringify(r).slice(0, 200)}`); assert.strictEqual(M.song, was, 'a refusal changes nothing'); return r; };
  const hand = i => Q.notes(M.song, i, 0, Q.long(M.song)), at = i => hand(i).map(n => [n.s, n.n, n.l]);
  const begin = (o = {}) => run('score.begin', { meter: '3/4', key: 'G', bars: 8, ...o });

  T['score: a piece in 3/4 is whole: its sections hold its bars, and it is one step to undo'] = async () => {
    const was = M.song;
    await begin({ bpm: 112 });
    assert.deepStrictEqual([M.song.sections.length, M.song.sections[0].bars, M.song.tracks[0].patterns[0].len, M.song.bpm, M.song.key], [1, 6, 96, 112, 7]);
    assert.strictEqual(M.song.tracks[1].playsInto, 0);
    Doc.undo(); assert(window.S88Ops.equal(M.song.tracks.map(t => t.name), was.tracks.map(t => t.name)));
    for (const [meter, n] of [['4/4', 8], ['6/8', 8], ['5/4', 8], ['7/8', 16]]) { await begin({ meter }); assert.strictEqual(Q.bars(M.song) % Q.unit(M.song), 0, meter); assert(Q.bars(M.song) >= Math.min(8, n), meter); }
    await no('score.begin', { meter: '3/5' }, /time signature such as/); await no('score.begin', { key: 'H' }, /a key such as/); await no('score.begin', { sound: 'no such thing at all' }, /Could not find an instrument/);
  };
  T['score: the chords offered to begin over, and those found under a tune, are chords in every scale'] = async () => {
    const Acc = window.S88Accompany, tune = [60, 64, 67, 72, 71, 67, 65, 62].map((n, i) => ({ s: i * 8, n, l: 8 }));
    for (const { steps } of window.S88Scale.all()) {
      const scale = window.S88Scale.kept(steps.every(v => v % 1 === 0) ? steps : [...new Set(steps.map(v => Math.floor(v + 0.5)))].filter(v => v < 12));
      for (const c of Acc.harmonise(tune, { from: 0, bars: 4, bar: 16, beat: 4, key: 0, scale }).flat()) assert(!Acc.chords(c.name).error, scale + ': ' + c.name);
    }
    await begin({ key: 'C' }); await run('song.scale', { value: 'PHRYGIAN' });
    const [offer] = C.get('score.begin').next(C.ctx()); assert.strictEqual(offer.args.chords, 'Cm Ab Fm Db Cm Ab Fm Db'); await run(offer.command, offer.args);
  };
  T['score: lines for both hands go where they are said, past the end too, and are read back the same'] = async () => {
    await begin();
    const right = 'd5 [g5 f#5] [g5 a5] | [g5 e5] c5@2', left = 'g3 [b3 d4] b3 | c4 e4 g4';
    await run('score.write', { bar: 1, right, left });
    assert.deepStrictEqual(at(0).slice(0, 3), [[0, 74, 4], [4, 79, 2], [6, 78, 2]]);
    await run('score.write', { bar: 15, right, left });
    assert.strictEqual(Q.bars(M.song) >= 16, true);
    const a = (await run('score.read', { bars: '1-2' })).gave, b = (await run('score.read', { bars: '15-16' })).gave;
    assert.deepStrictEqual(a, b);
    const was = at(0);
    await run('score.write', { bar: 1, ...a }); assert.deepStrictEqual(at(0), was, 'what is read can be written');
    await no('score.write', { bar: 3, right: 'x9 | c4' }, /Right hand, bar 3/); await no('score.write', { bar: 1 }, /Enter notes/);
  };
  T['score: copies, sequences, a hand into the other, and changes stay in their bars'] = async () => {
    await begin();
    await run('score.write', { right: 'g4 a4 b4 | c5@3' });
    await run('score.copy', { bars: '1-2', times: 2, step: -1 });
    assert.deepStrictEqual(at(0).slice(4, 7).map(n => n[1]), [66, 67, 69]);
    await run('score.copy', { bars: 1, to: 2, hand: 'right', into: 'left' });
    assert.deepStrictEqual(at(1), [[12, 55, 4], [16, 57, 4], [20, 59, 4]]);
    const rest = at(0).filter(n => n[0] >= 12);
    await run('score.change', { bars: 1, hand: 'right', how: 'octave' });
    assert.deepStrictEqual(at(0).filter(n => n[0] >= 12), rest); assert.strictEqual(at(0)[0][1], 79);
    await no('score.copy', { bars: '7-8' }, /no notes/); await no('score.copy', { bars: '40' }, /has 8 bars/);
  };
  T['score: chords found for a tune are of its key, chords that are said are kept, and quicker notes keep the old ones'] = async () => {
    await begin();
    await run('score.write', { right: 'd5 [g5 f#5] [g5 a5] | [g5 e5] c5@2 | d5@3 | g5@3' });
    const r = await run('score.under', { style: 'waltz' });
    assert(/^Bars 1 to 4: G \|/.test(r.said) && /\| G$/.test(r.said), r.said); assert(at(1).length >= 8);
    assert(/G \| C \| D7 \| G/.test((await run('score.under', { chords: 'G | C | D7 | G', style: 'block' })).said));
    const was = at(0);
    await run('score.quicken', { bars: '1-2' });
    assert(at(0).length > was.length); for (const n of was) assert(at(0).some(x => x[0] === n[0] && x[1] === n[1]), 'the old note is where it was: ' + n);
    await no('score.under', { bars: '1-2', chords: 'C | H' }, /H is not a chord/);
    await run('score.shade', { from: 'pp', to: 'f' });
    const v = hand(0).map(n => n.v); assert(v[0] < v.at(-1));
  };
  T['score: a track with a loop of its own, or drums, says why not'] = async () => {
    const d = M.song.tracks.findIndex(t => t.mode === 3);
    window.S88App.U.track = d;
    await no('score.write', { t: d, notes: 'c4' }, /pitched notes/);
    await no('note.add', { notes: [{ s: 0, n: 67, l: 1 }] }, /a note is a pad, 0 to/);
  };
  T['ask: every no says why; a name that is not there gets those near it; a press is heard as a script is'] = async () => {
    const r = await no('song.new', {}, /no command song.new/); assert(r.try.length);
    await no('note.add', { pitch: 3, notes: [] }, /does not take pitch/); await no('note.add', {}, /needs notes/);
    const heard = [], stop = C.heard(q => heard.push(q.command));
    C.exec('song.bpm', { value: 99 }); await C.run('song.bpm', { value: 98 }); stop(); C.exec('song.bpm', { value: 97 });
    assert.deepStrictEqual(heard, ['song.bpm', 'song.bpm']);
  };
  T['help: finds a command by what people call it, and its hints can all be done'] = async () => {
    const first = q => C.help.find(q)[0].id;
    assert.deepStrictEqual(['crescendo', 'undo', 'repeat the first bars', 'left hand chords'].map(first), ['score.shade', 'edit.undo', 'score.copy', 'score.under']);
    await begin();
    // a piece by nothing but what is offered: each can be done as it stands, or with a line of notes
    let took = 0;
    for (let i = 0; i < 14; ++i) {
      const h = C.help.next().find(x => /^score/.test(x.command));
      if (!h) break;
      assert(h.why, h.command);
      const args = { ...h.args, ...Object.fromEntries((h.ask || []).map(k => [k, i % 2 ? 'g5 b4 g4 | g4@3' : 'd5 [g5 f#5] [g5 a5] | [g5 e5] c5@2'])) };
      await run(h.command, args); ++took;
    }
    assert(took >= 5, String(took));
  };
  T['score: another chord changes its own bar, and what was changed by hand anywhere stays'] = async () => {
    await C.run('score.begin', { meter: '4/4', key: 'C', bars: 4 }); await C.run('score.under', { bars: '1-4', chords: 'C F G C', style: 'block' }); await C.run('score.write', { bar: 1, left: '[c2,e3,g3]@4' }); await C.run('score.shade', { bars: '1-4', from: 'p', to: 'f' });
    const bar = b => { const h = window.S88Piece.hands(M.song, 1); return window.S88Piece.notes(M.song, h.left, (b - 1) * 16, b * 16).map(n => [n.s, n.n, n.v]); }, was = [1, 2, 4].map(bar), loud = bar(3).map(n => n[2]);
    assert((await C.run('score.chord', { bars: '3', chords: 'Em' })).ok); assert.deepStrictEqual([1, 2, 4].map(bar), was); assert.deepStrictEqual(bar(3).map(n => n[1] % 12).sort(), [11, 4, 7]); assert.deepStrictEqual(bar(3).map(n => n[2]), loud);
    // (two chords in a bar that somebody wrote: each half goes to its own)
    await C.run('score.write', { bar: 2, left: 'f3 a3 c4 a3' }); assert((await C.run('score.chord', { bars: '2', chords: 'F G' })).ok);
    const two = bar(2).map(n => n[1] % 12); assert(two.slice(0, 2).every(n => [5, 9, 0].includes(n)) && two.slice(2).every(n => [7, 11, 2].includes(n)), two.join());
  };
  T['score: a hint says a note that is so, and a note that goes home by a step is left alone'] = async () => {
    await C.run('score.begin', { meter: '4/4', key: 'C', bars: 4 }); await C.run('score.under', { bars: '1-4', chords: 'C C C C', style: 'block' });
    const rub = () => C.help.next({ most: 9 }).find(q => q.command === 'score.chord');
    await C.run('score.write', { bar: 3, right: 'c5 a4 f4 a4' }); assert.strictEqual(rub().args.chords, 'F'); assert(/^A stands out in bar 3/.test(rub().why), rub().why);
    await C.run('score.write', { bar: 3, right: 'f5@3 e5' }); assert.strictEqual(rub(), undefined);
  };
  T['score: a hand read back is the same notes, in any octave and scale'] = async () => {
    await C.run('score.begin', { meter: '4/4', key: 'Am', bars: 2 }); await C.run('song.scale', { value: 'HARMONIC MIN' }); assert.strictEqual(M.song.scale, 'HARMONIC MIN');
    assert.strictEqual(C.help.next({ most: 1 })[0].args.chords, 'Am F'); await C.run('score.write', { bar: 1, left: 'c4 d4 e4 f4' });
    const h = () => window.S88Piece.notes(M.song, window.S88Piece.hands(M.song, 1).left, 0, 16).map(n => n.n), was = h(), text = (await C.run('score.read', { bars: '1', hand: 'left' })).gave.left;
    assert.deepStrictEqual(was, [60, 62, 64, 65]); await C.run('score.write', { bar: 1, left: text }); assert.deepStrictEqual(h(), was, text);
  };
  T['score: the rest of a figure is copied after what is there, which stays'] = async () => {
    await C.run('score.begin', { meter: '4/4', key: 'C', bars: 2 }); await C.run('score.write', { bar: 1, right: 'c5 d5 e5 g5 | d5 e5 f5 ~' });
    const h = () => window.S88Piece.notes(M.song, 0, 16, 32).map(n => [n.n, n.v]); await C.run('score.shade', { bars: '2', from: 'pp' }); const was = h();
    assert((await C.run('score.copy', { bars: '1', to: 2, step: 1, hand: 'right', rest: true })).ok); assert.deepStrictEqual(h().slice(0, 3), was); assert.strictEqual(h()[3][0], 81);
  };
  return T;
};
