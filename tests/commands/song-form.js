// The song's form as commands: its sections, transitions, automation, tempo and time, key and chords, with nothing drawn.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, C = window.S88C, E = window.S88Edits, S = window.S88Schema;
  const go = async f => { const was = V.clone(M.song); try { await C.exec('song.init', {}, { confirmed: true }); f(); assert.deepStrictEqual(S.validate(M.song), []); } finally { V.setSong(was); } };
  T['form: an empty scene anywhere, on its neighbour\'s chords; its patterns made to fit the time signature'] = () => go(() => {
    const n = M.song.sections.length;
    C.exec('section.add', { at: 0, blank: true, bars: 2, name: 'INTRO' });
    assert.strictEqual(M.song.sections.length, n + 1); assert.strictEqual(M.song.sections[0].bars, 2);
    const sc = E.sceneOf(M.song, 0); assert.strictEqual(sc.name, 'INTRO'); assert(sc.pats.every(p => p === -1));
    C.exec('cell.newNotes', { k: 0, t: 1, len: 32, open: false });
    const p = E.sceneOf(M.song, 0).pats[1]; assert.strictEqual(M.song.tracks[1].patterns[p].len, 32);
    C.exec('song.meter', { num: 6, den: 8 }); C.exec('section.fitMeter', { k: 0 });
    assert.deepStrictEqual({ ...M.song.meter }, { num: 6, den: 8 }); assert.strictEqual(M.song.tracks[1].patterns[p].len, 12);
    assert(!C.when('song.meter', { den: 3 }));
  });
  T['form: SCORE PLAYER is there for a score alone, from 0 to 100'] = () => go(() => {
    assert(!C.when('song.player', {}));
    const s = V.clone(M.song); s.play = { amount: 50, phrases: [0, 8, 16, 16], tune: [[0, 0]] }; V.setSong(s);
    C.exec('song.player', { value: 80 }); assert.strictEqual(M.song.play.amount, 80); C.exec('song.player', { value: 300 }); assert.strictEqual(M.song.play.amount, 100);
  });
  T['form: a transition\'s mix and amount want a transition'] = () => go(() => {
    assert.strictEqual(C.exec('section.txMix', { k: 0, value: 40 }), false);
    C.exec('section.transition', { k: 0, mode: 'BUILD' }); C.exec('section.txMix', { k: 0, value: 40 }); C.exec('section.txAmount', { k: 0, value: 140 });
    assert.strictEqual(M.song.sections[0].transition.mix, 40); assert.strictEqual(M.song.sections[0].transition.amount, 100);
  });
  T['form: tempo points: the first starts from the song\'s tempo, one moves no further than the next, and CLEAR takes them away'] = () => go(() => {
    C.exec('tempo.point', { bar: 4, bpm: 90 }); C.exec('tempo.point', { bar: 8, bpm: 160 });
    assert.deepStrictEqual(M.song.tempo.map(p => p.bar), [0, 4, 8]); assert.strictEqual(M.song.tempo[0].bpm, M.song.bpm);
    C.exec('tempo.point', { index: 1, bar: 20, bpm: 100 }); assert.strictEqual(M.song.tempo[1].bar, 8);
    C.exec('tempo.shape', { index: 1 }); assert.strictEqual(M.song.tempo[1].to, 'LATE');
    C.exec('tempo.pointDel', { index: 2 }); assert.strictEqual(M.song.tempo.length, 2);
    C.exec('song.swell', { value: 80 }); assert.strictEqual(M.song.swell, 50);
    C.exec('tempo.clear'); assert.deepStrictEqual([M.song.tempo.length, M.song.swell], [0, 0]); assert(!C.when('tempo.clear', {}));
  });
  T['form: an automation lane with its own range and curve, one to a setting'] = () => go(() => {
    const add = { track: 1, param: 'pan', label: 'Pan', lo: -100, hi: 100, points: [{ bar: 2, val: 1 }, { bar: 0, val: 0 }] };
    C.exec('auto.add', add); C.exec('auto.add', add); assert.strictEqual(M.song.automation.length, 1);
    const l = M.song.automation[0]; assert.strictEqual(l.target.lo, -100); assert.deepStrictEqual(l.points.map(p => p.bar), [0, 2]);
    C.exec('auto.points', { id: l.id, points: [{ bar: 0, val: 2 }] }); assert.strictEqual(M.song.automation[0].points[0].val, 1);
    assert(!C.when('auto.points', { id: l.id, points: [] }));
  });
  T['form: a chord moved on the circle keeps its length and pedal; a scene\'s own chords are called what it is'] = () => go(() => {
    C.exec('prog.chords', { p: 0, chords: [{ root: 'C', q: 'MAJ', beats: 6, pedal: { note: 'G', span: 1 } }] });
    C.exec('chord.triad', { p: 0, i: 0, pc: 9, minor: true });
    const ch = M.song.progs[0].chords[0], H2 = window.S88Chords; assert.strictEqual(ch.beats, 6); assert.strictEqual(ch.pedal.note, 'G');
    assert.strictEqual(H2.rootPc(ch, M.song), 9); assert.strictEqual(ch.q, 'MIN');
    C.exec('scene.newProg', { k: 0, open: false }); const pr = M.song.progs[M.song.progs.length - 1];
    assert.strictEqual(M.song.scenes[0].prog, pr.id); assert.strictEqual(pr.name, M.song.scenes[0].name);
    C.exec('tuning.set', { where: 'song', t: { name: 'X', scale: [700, 1200], root: 60 } }); assert.strictEqual(M.song.tuning.name, 'X');
    C.exec('tuning.set', { where: 'song' }); assert(!M.song.tuning);
  });
  return T;
};
