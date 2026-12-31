// The song's form as commands: its sections, transitions, automation, tempo and time, key and chords, with nothing drawn.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, C = window.S88C, E = window.S88Edits, S = window.S88Schema;
  const go = async (/** @type {()=>void} */ f) => { const was = V.clone(M.song); try { await C.exec('song.init', {}, { confirmed: true }); f(); assert.deepStrictEqual(S.validate(M.song), []); } finally { V.setSong(was); } };
  T['form: a phrase goes straight into a cell and undoes as one edit'] = () => go(() => {
    const cell = {k:0,t:1,open:false,len:16}, pat = () => E.sceneOf(M.song,0).pats[1], before = pat(), page = H.U.page;
    assert(!C.when('cell.newNotes',{...cell,notes:[{s:16,n:62}]}));
    assert(!C.when('track.addPreset',{name:'Missing qanun preset',kind:'patch'}));
    C.exec('cell.newNotes',{...cell,notes:[{s:3.6,n:64,l:2,v:130,w:'ya'}]});
    const n = M.song.tracks[1].patterns[pat()].notes[0];
    assert.deepStrictEqual([n.s,n.o,n.n,n.v,n.w,H.U.page],[3,60,64,127,'ya',page]);
    window.S88Doc.undo(); assert.strictEqual(pat(),before);
  });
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
  // four sections of four bars, a scene each: a phrase, a bar of tempo and a swell in every one, the tune with 0, 1, 0, 1
  const scored = () => {
    C.exec('track.add'); while (M.song.tracks.length < 3) C.exec('track.add');
    const s = V.clone(M.song), base = s.scenes[0], at = [0, 64, 128, 192];
    s.scenes = at.map((_, k) => ({ ...V.clone(base), id: 's' + (k + 1), name: 'S' + k, pats: s.tracks.map((t, i) => i === k % 3 ? 0 : -1) }));
    s.sections = at.map((_, k) => ({ scene: 's' + (k + 1), bars: 4, repeat: 1 }));
    s.tempo = at.map((t, k) => ({ bar: t / 16, bpm: 100 + k * 10, to: 'HOLD' }));
    s.play = { amount: 50, phrases: [...at.flatMap((t, k) => [t, t + 20 + k]), 250, 250], tune: at.map((t, k) => [t, k % 2]),
      loud: s.tracks.map((_, i) => i === 1 ? at.flatMap((t, k) => [t, 40 + k, t + 32, 80 + k, t + 63, 40 + k]) : []) };
    V.setSong(s); return JSON.stringify(M.song.play);
  };
  const lines = () => { const p = M.song.play, pairs = p.phrases.map((/** @type {number} */ x, /** @type {number} */ i) => [x, p.phrases[i + 1]]).filter((/** @type {unknown} */ _, /** @type {number} */ i) => !(i % 2)); return { starts: pairs.map((/** @type {number[]} */ q) => q[0]), tops: pairs.map((/** @type {number[]} */ q) => (q[1] ?? 0) - (q[0] ?? 0)), tune: p.tune, tempo: M.song.tempo.map((/** @type {{ bar: number, bpm: number }} */ q) => [q.bar, q.bpm]) }; };
  const swell = at => { const l = M.song.play.loud[1]; let v = null; for (let i = 0; i < l.length; i += 2) if (l[i] <= at) v = l[i + 1]; return v; };
  T['form: a section moved, copied or removed takes its phrases, its tune, its swell and its tempo with it, and undo brings them back'] = () => go(() => {
    const was = scored(), tempo = JSON.stringify(M.song.tempo), n = window.S88Doc.history.length;
    C.exec('section.move', { k: 0, to: 2 }); let l = lines(); // (now 1 2 0 3)
    assert.deepStrictEqual(l.starts, [0, 64, 128, 192, 250]); assert.deepStrictEqual(l.tops.slice(0, 4), [21, 22, 20, 23]); assert.deepStrictEqual(l.tune, [[0, 1], [64, 0], [192, 1]]);
    assert.deepStrictEqual(l.tempo, [[0, 110], [4, 120], [8, 100], [12, 130]]); assert.deepStrictEqual([32, 96, 160, 224].map(swell), [81, 82, 80, 83]);
    assert.strictEqual(window.S88Doc.history.length, n + 1); C.exec('edit.undo'); assert.strictEqual(JSON.stringify(M.song.play), was); assert.strictEqual(JSON.stringify(M.song.tempo), tempo);
    C.exec('section.remove', { k: 1 }); l = lines(); assert.deepStrictEqual(l.starts, [0, 64, 128, 186]); assert.deepStrictEqual(l.tops.slice(0, 3), [20, 22, 23]); assert.deepStrictEqual([32, 96, 160].map(swell), [80, 82, 83]);
    C.exec('edit.undo'); assert.strictEqual(JSON.stringify(M.song.play), was);
    window.S88Doc.dispatch(E.ghostSection(M.song, 1), { label: 'COPY' }); l = lines();
    assert.deepStrictEqual(l.starts, [0, 64, 128, 192, 256, 314]); assert.deepStrictEqual(l.tops.slice(0, 5), [20, 21, 21, 22, 23]); assert.strictEqual(swell(160), 81); C.exec('edit.undo');
    window.S88Doc.dispatch(E.sectionBars(M.song, 1, 2), { label: 'BARS' }); l = lines(); assert.deepStrictEqual(l.starts, [0, 64, 96, 160, 218]); assert.deepStrictEqual(l.tempo, [[0, 100], [4, 110], [6, 120], [10, 130]]); C.exec('edit.undo');
    window.S88Doc.dispatch([window.S88Ops.set(['sections', 0, 'repeat'], 2)], { label: 'REPEAT' }); l = lines(); assert.deepStrictEqual(l.starts, [0, 64, 128, 192, 256, 314]); assert.strictEqual(swell(96), 80); C.exec('edit.undo');
    assert.strictEqual(JSON.stringify(M.song.play), was);
  });
  T['form: a track moved, copied or removed keeps its own swell, and the tune stays with who had it'] = () => go(() => {
    const was = scored(); C.exec('track.move', { from: 1, to: 0 }); assert.deepStrictEqual(M.song.play.tune, [[0, 1], [64, 0], [128, 1], [192, 0]]); assert(M.song.play.loud[0].length && !M.song.play.loud[1].length);
    C.exec('edit.undo'); assert.strictEqual(JSON.stringify(M.song.play), was);
    window.S88Doc.dispatch(E.removeTrack(M.song, 0), { label: 'REMOVE' }); assert.deepStrictEqual(M.song.play.tune, [[0, 0]]); assert(M.song.play.loud[0].length); C.exec('edit.undo');
    window.S88Doc.dispatch(E.duplicateTrack(M.song, 1), { label: 'COPY' }); assert.deepStrictEqual(M.song.play.loud.map(l => l.length > 0).slice(0, 4), [false, true, true, false]); assert.deepStrictEqual(M.song.play.tune, JSON.parse(was).tune);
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
    C.exec('tempo.pointRemove', { index: 2 }); assert.strictEqual(M.song.tempo.length, 2);
    C.exec('song.swell', { value: 80 }); assert.strictEqual(M.song.swell, 50);
    C.exec('tempo.clear'); assert.deepStrictEqual([M.song.tempo.length, M.song.swell], [0, 0]); assert(!C.when('tempo.clear', {}));
  });
  T['form: a line over the song goes with its part: moved, played again, made longer, taken out'] = () => go(() => {
    const s = V.clone(M.song), base = s.scenes[0];
    s.scenes = ['a', 'b', 'c'].map(id => ({ ...V.clone(base), id, name: id })); s.sections = ['a', 'b', 'c'].map(scene => ({ scene, bars: 8 })); V.setSong(s);
    // (it opens over the second of three parts, and stays open)
    C.exec('auto.add', { track: 1, param: 'cutoff', points: [[0, 0.2], [8, 0.2], [16, 0.8], [24, 0.8]].map(([bar, val]) => ({ bar, val })) });
    const A = require('../../ui/song-automation.js') && window.S88Automation, at = (...bars) => bars.map(b => Math.round(A.eval(M.song.automation[0], b) * 100) / 100), n = window.S88Doc.history.length, was = JSON.stringify(M.song.automation);
    const undone = f => { f(); C.exec('edit.undo'); assert.strictEqual(JSON.stringify(M.song.automation), was); assert.strictEqual(window.S88Doc.history.length, n); };
    undone(() => { C.exec('section.move', { k: 1, to: 0 }); assert.deepStrictEqual(at(0, 4, 8, 12, 16, 20), [0.2, 0.5, 0.2, 0.2, 0.8, 0.8]); });
    undone(() => { C.exec('section.move', { k: 1, to: 3, copy: true }); assert.strictEqual(M.song.sections.length, 4); assert.deepStrictEqual(at(4, 12, 20, 24, 28, 32), [0.2, 0.5, 0.8, 0.2, 0.5, 0.8]); });
    // (a jump into the next part stays between them: a copy at the end of the song has none of it)
    undone(() => { C.exec('section.move', { k: 0, to: 2 }); assert.deepStrictEqual(at(4, 12, 16, 24), [0.5, 0.8, 0.2, 0.2]); });
    C.exec('auto.points', { id: M.song.automation[0].id, points: [[0, 0.8], [7.75, 0.8], [8, 0.2], [24, 0.2]].map(([bar, val]) => ({ bar, val })) });
    C.exec('section.move', { k: 0, to: 3, copy: true }); assert.deepStrictEqual(at(4, 12, 23, 24, 31.75, 32), [0.8, 0.2, 0.2, 0.8, 0.8, 0.8]);
    C.exec('edit.undo'); C.exec('edit.undo');
    undone(() => { C.exec('section.bars', { k: 0, bars: 12 }); assert.deepStrictEqual(at(4, 12, 16, 20, 24), [0.2, 0.2, 0.5, 0.8, 0.8]); });
    undone(() => { C.exec('section.remove', { k: 1 }); assert.deepStrictEqual(at(4, 8, 12), [0.2, 0.8, 0.8]); });
    // (a rise is drawn out over the longer part, and arrives where it did. All the parts of one name go together)
    undone(() => { C.exec('section.bars', { k: 1, bars: 16 }); assert.deepStrictEqual(at(4, 8, 16, 20, 24, 30), [0.2, 0.2, 0.5, 0.65, 0.8, 0.8]); });
    { const l = V.clone(M.song); l.scenes[1].name = 'BUILD 1/1'; l.scenes[2].name = 'BUILD 1/2'; V.setSong(l); C.exec('section.bars', { k: 2, bars: 24, whole: true }); assert.deepStrictEqual(M.song.sections.map(x => x.bars), [8, 12, 12]); assert.deepStrictEqual(at(8, 14, 20, 32), [0.2, 0.5, 0.8, 0.8]); C.exec('edit.undo'); assert.match(C.whyNot('section.bars', { k: 1, bars: 1, whole: true }), /2 bars at least/); }
    // (one that is level stays the two points it was)
    C.exec('auto.points', { id: M.song.automation[0].id, points: [{ bar: 0, val: 0.4 }, { bar: 24, val: 0.4 }] });
    C.exec('section.move', { k: 0, to: 2 }); assert.deepStrictEqual(M.song.automation[0].points.map(p => [p.bar, p.val]), [[0, 0.4], [24, 0.4]]);
    assert(!C.when('section.move', { k: 0, to: 0 })); assert.match(C.whyNot('section.move', { k: 0, to: 9 }), /from 0 to 2/);
  });
  T['form: a shape is drawn over one part, and a line is the same in each part of a name'] = () => go(() => {
    const s = V.clone(M.song), base = s.scenes[0], names = ['VERSE', 'CHORUS', 'VERSE 2', 'OUTRO'];
    s.scenes = names.map((name, k) => ({ ...V.clone(base), id: 's' + k, name })); s.sections = names.map((_, k) => ({ scene: 's' + k, bars: k === 2 ? 4 : 8 })); V.setSong(s);
    const A = window.S88Automation, at = (...bars) => bars.map(b => Math.round(A.eval(M.song.automation[0], b) * 100) / 100), line = () => M.song.automation[0];
    C.exec('auto.add', { track: 1, param: 'cutoff', points: [{ bar: 0, val: 0.4 }] }); const id = line().id;
    C.exec('auto.preset', { id, kind: 'SWELL', k: 1 }); assert.deepStrictEqual(at(0, 4, 7, 8, 12, 16), [0.4, 0.4, 0.4, 0.25, 0.95, 0.25]);
    assert.match(C.whyNot('auto.repeat', { id, k: 1 }), /No other part/);
    C.exec('auto.points', { id, points: [[0, 0.1], [4, 0.5], [8, 0.9], [28, 0.9]].map(([bar, val]) => ({ bar, val })) });
    const n = window.S88Doc.history.length; C.exec('auto.repeat', { id, k: 0 }); // (a shorter one has its beginning)
    assert.deepStrictEqual(at(0, 4, 8, 15, 16, 18, 20, 21, 27), [0.1, 0.5, 0.9, 0.9, 0.1, 0.3, 0.5, 0.9, 0.9]); assert.strictEqual(window.S88Doc.history.length, n + 1);
    assert(!C.when('auto.preset', { id, kind: 'RISE', k: 9 }));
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
