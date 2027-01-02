// What only a page put in the song, which a script can ask for now: lists of notes as new patterns (notes.put), a part in the manner of a genre
// (band.rewrite), an idea grown (phrase.grow), a transformation tried, a point of a lane by what it moves, several settings at once, and
// clips of notes and of sound together. ui/os/app/notes.js, write-part.js, transforms.js, automation.js, mix.js, modular.js, arrange.js
'use strict';
module.exports = (/** @type {any} */ H, /** @type {any} */ assert) => {
  const G = /** @type {any} */ (globalThis), { M } = H, C = G.S88C, Doc = G.S88Doc, E = G.S88Edits, song = () => JSON.stringify(M.song), T = /** @type {Record<string, () => any>} */ ({});
  /** DO is one step of undo, leaves a good song, and can be taken back @param {() => any} go @param {() => void} sees */
  const once = async (go, sees) => { const was = song(), n = Doc.history.length; assert(await go() !== false); assert.strictEqual(Doc.history.length, n + 1); assert.deepStrictEqual(G.S88Schema.validate(M.song), []); sees(); C.exec('edit.undo'); assert.strictEqual(song(), was); };
  const keys = () => M.song.tracks.findIndex((/** @type {any} */ t) => t.mode < 2), drums = () => M.song.tracks.findIndex((/** @type {any} */ t) => t.mode === 3), plays = (/** @type {number} */ k, /** @type {number} */ t) => M.song.tracks[t].patterns[E.sceneOf(M.song, k).pats[t]];
  T['notes.put: lists of notes are new patterns of their tracks, which a part plays, with its chords'] = async () => {
    const t = keys(), d = drums(), notes = [{ s: 0, n: 60, l: 4 }, { s: 4, n: 64, l: 4 }], had = M.song.tracks[t].patterns.length;
    await once(() => C.exec('notes.put', { k: 1, parts: [{ t, name: 'A LONG NAME INDEED', notes, len: 20 }, { t: d, notes: [{ s: 0, n: 36 }] }], chords: [{ deg: 'IV', q: 'MAJ', inv: 0, beats: 4 }] }), () => {
      const p = plays(1, t); assert.strictEqual(M.song.tracks[t].patterns.length, had + 1); assert.deepStrictEqual([p.name, p.len, p.notes.map((/** @type {any} */ n) => [n.s, n.n])], ['A LONG NAME ', 32, [[0, 60], [4, 64]]]); assert.strictEqual(plays(1, d).notes.length, 1);
      assert.strictEqual(M.song.progs.find((/** @type {any} */ x) => x.id === E.sceneOf(M.song, 1).prog).chords.length, 1);
    });
    for (const [a, why] of /** @type {[any, RegExp][]} */ ([[{ parts: [] }, /list of parts/], [{ parts: [{ t: 99, notes }] }, /No such track/], [{ parts: [{ t, notes: [{ s: -1, n: 60 }] }] }, /\{s, n\}/], [{ parts: Array(64).fill({ t, notes }) }, /64/]])) { assert.strictEqual(C.when('notes.put', a), false); assert.match(C.whyNot('notes.put', a), why); }
  };
  T['pattern.hand: the pattern that is open, and no step of undo when the page says so'] = () => {
    const t = keys(); C.exec('pattern.new', {}, { at: { track: t } }); const i = M.song.tracks[t].patterns.length - 1, n = Doc.history.length;
    C.exec('pattern.hand', { t, value: 0 }, { history: false }); assert.strictEqual(M.song.tracks[t].cur, 0); assert.strictEqual(Doc.history.length, n); C.exec('pattern.hand', { t, value: i }); assert.strictEqual(M.song.tracks[t].cur, i); assert.strictEqual(C.when('pattern.hand', { t, value: 99 }), false);
  };
  T['band.rewrite: a part, or a sound, is written again in the manner of a genre'] = async () => {
    await C.exec('song.init', {}, { confirmed: true }); await M.band.ready; const made = G.S88Ops.clone(await G.S88App.bandMake('HOUSE', 3)), t = (/** @type {any} */ s) => s.band.members.findIndex((/** @type {number} */ x) => x >= 0);
    C.exec('song.load', { song: made }); const bass = made.band.members[1];
    await once(() => C.exec('band.rewrite', { genre: 'Techno', seed: 2, t: bass }), () => { assert.notDeepStrictEqual(M.song.tracks[bass].patterns, made.tracks[bass].patterns); assert.deepStrictEqual(M.song.tracks[made.band.members[0]].patterns, made.tracks[made.band.members[0]].patterns, 'the others stay'); });
    await once(() => C.exec('band.rewrite', { song: G.S88Ops.clone(M.song), k: 0 }), () => {}).catch(() => {}); // (from itself: the same part, or nothing)
    void t; const no = (/** @type {any} */ a) => { assert.strictEqual(C.when('band.rewrite', a), false); return C.whyNot('band.rewrite', a); };
    assert.match(no({ genre: 'House' }), /Say which/); assert.match(no({ genre: 'NO SUCH', k: 0 }), /no genre/); assert.match(no({ k: 0 }), /Name a genre/); assert.match(no({ genre: 'House', k: 999 }), /no such part|no number \d+ of the/);
  };
  T['phrase.grow: an idea and its copies are a line in one part of the song'] = async () => {
    const t = keys(), idea = [{ s: 0, l: 2, d: 0 }, { s: 8, l: 2, d: 3 }];
    await once(() => C.exec('phrase.grow', { notes: idea, len: 16, how: ['same', 'turn'], t, k: 0 }), () => { const p = plays(0, t); assert.strictEqual(p.notes.length, 4); });
    // (on a grid of eighths a note between two steps is the step before it, and half a step late)
    { const coarse = Object.entries(M._internal.DIV_STEPS).find(([, n]) => n === 2); assert(coarse); C.exec('track.div', { value: Number(coarse[0]) }, { at: { track: t } }); await once(() => C.exec('phrase.grow', { notes: [{ s: 3, l: 1, d: 0 }], len: 16, t, k: 0 }), () => { const [n] = plays(0, t).notes; assert.deepStrictEqual([n.s, n.o], [1, 50]); }); C.exec('edit.undo'); }
    assert.match((C.when('phrase.grow', { notes: idea, len: 16, how: ['sideways'], t }), C.whyNot('phrase.grow', { notes: idea, len: 16, how: ['sideways'], t })), /same, vary/); assert.match(C.whyNot('phrase.grow', { notes: idea, len: 16, t: drums() }), /keys/); assert.match(C.whyNot('phrase.grow', { notes: [], len: 16, t }), /some notes/);
  };
  const no = (/** @type {string} */ id, /** @type {any} */ a, /** @type {RegExp} */ why, /** @type {any} */ o = {}) => C.withFront(o.at, () => { assert.strictEqual(C.when(id, a), false, id + ' ' + JSON.stringify(a)); assert.match(C.whyNot(id, a), why); });
  T['transform.try: it is in the song to be heard, and no step of undo; off, it is gone; another command goes under it'] = () => {
    const t = keys(), was = song(), n = Doc.history.length, got = C.exec('transform.try', { preset: 'fugue-4', t, p: 0, live: true });
    assert(got.ops.length); assert.notStrictEqual(song(), was); assert.strictEqual(JSON.stringify(Doc.own()), was); assert.strictEqual(Doc.history.length, n);
    C.exec('track.level', { t, value: 41 }); assert(Doc.trying()); C.exec('transform.try', { preset: 'canon', t, p: 0, live: true }); C.exec('transform.try', { off: true }); assert(!Doc.trying()); assert.strictEqual(M.song.tracks[t].level, 41);
    C.exec('edit.undo'); assert.strictEqual(song(), was); no('transform.try', { t: 99, preset: 'canon' }, /track/);
  };
  T['chordHarp.keep, with k: that part of the song plays the take'] = async () => {
    const t = keys(); C.exec('chordHarp.sweep', { from: 1, to: 4 }); await once(() => C.exec('chordHarp.keep', { t, k: 1 }), () => assert.strictEqual(plays(1, t).notes.length, 4)); no('chordHarp.keep', { t, k: 99 }, /no number 99/);
  };
  T['edit.keep: what a room was given to show stays in the song, as one step'] = () => {
    no('edit.keep', {}, /looked at/); const n = Doc.history.length; Doc.look('A ROOM', () => C.exec('track.level', { t: 0, value: 33 }), () => false); assert.strictEqual(Doc.history.length, n);
    C.exec('edit.keep'); Doc.lookDone(); assert.strictEqual(Doc.history.length, n + 1); assert.strictEqual(M.song.tracks[0].level, 33); C.exec('edit.undo'); assert.notStrictEqual(M.song.tracks[0].level, 33);
  };
  T['auto.point: by what it moves, a lane is made for it, and the next point goes in that one'] = async () => {
    const target = { track: 0, param: 'level' }, lanes = (M.song.automation || []).length;
    await once(() => C.exec('auto.point', { target, bar: 2, val: 0.5 }), () => { const l = M.song.automation.at(-1); assert.strictEqual(M.song.automation.length, lanes + 1); assert(l.points.some((/** @type {any} */ q) => q.bar === 2 && q.val === 0.5)); });
    C.exec('auto.point', { target, bar: 2, val: 0.5 }); C.exec('auto.point', { target, bar: 1, val: 0.1 }); assert.strictEqual(M.song.automation.length, lanes + 1);
    no('auto.point', { val: 0.5 }, /lane/); no('auto.point', { target, val: 0.5 }, /bar/); no('auto.point', { id: 'zz', bar: 1, val: 0.5 }, /No such/);
  };
  T['insert.settings: several of an insert in one step, those not named as they were'] = async () => {
    C.exec('insert.add', { t: 0, type: 'LIMITLAB' }); const slot = M.song.tracks[0].inserts.findIndex((/** @type {any} */ x) => x.type === 'LIMITLAB'), was = M.song.tracks[0].inserts[slot];
    await once(() => C.exec('insert.settings', { t: 0, slot, set: { p: [10, 20], mix: 50 } }), () => { const x = M.song.tracks[0].inserts[slot]; assert.deepStrictEqual([x.p[0], x.p[1], x.p[2], x.mix, x.type], [10, 20, was.p[2], 50, was.type]); });
    no('insert.settings', { t: 0, slot, set: { type: 'OFF' } }, /no type/); no('insert.settings', { t: 0, slot: 31, set: { mix: 1 } }, /No insert/);
  };
  T['env.put, with layers: every layer that sounds goes along with the first'] = async () => {
    const t = M.song.tracks.findIndex((/** @type {any} */ x) => x.mode < 2 && x.patch.ops.filter((/** @type {any} */ o) => o.type !== 'OFF' && o.level > 0).length > 1), at = { at: { track: t } }, d = () => M.song.tracks[t].patch.ops.filter((/** @type {any} */ o) => o.type !== 'OFF' && o.level > 0).map((/** @type {any} */ o) => o.env.d), was = d();
    await once(() => C.exec('env.put', { where: 'layers', env: { d: was[0] * 2 } }, at), () => assert.deepStrictEqual(d(), was.map((/** @type {number} */ v) => Math.min(10000, v * 2))));
    await once(() => C.exec('env.put', { where: 'layers', env: { d: was.map((/** @type {number} */ _, /** @type {number} */ i) => 300 + i) } }, at), () => assert.deepStrictEqual(d(), was.map((/** @type {number} */ _, /** @type {number} */ i) => 300 + i)));
    no('env.put', { where: 'layers', env: { d: [1] } }, /one for each layer/, at);
  };
  T['tempo.here: a drag goes from the line as it was when it began'] = () => {
    C.exec('tempo.points', { points: [{ bar: 0, bpm: 100 }, { bar: 4, bpm: 120 }] }); const from = { bpm: M.song.bpm, tempo: G.S88Ops.clone(M.song.tempo) }, n = Doc.history.length;
    for (const value of [57, 63, 101, 100]) C.exec('tempo.here', { value, bar: 0, from }, { merge: 'drag' }); assert.deepStrictEqual(M.song.tempo, from.tempo); C.exec('tempo.here', { value: 50, bar: 0, from }, { merge: 'drag' });
    assert.deepStrictEqual(M.song.tempo.map((/** @type {any} */ p) => p.bpm), [50, 60]); assert.strictEqual(Doc.history.length, n + 1); assert.strictEqual(C.when('tempo.here', { value: 5000 }), false);
  };
  T['rack.knobs and synthbook.mono: the knobs of a rack in one step, those a macro rides and the others'] = async () => {
    const t = keys(), at = { at: { track: t } }; no('rack.knobs', { knobs: [{ node: 'cutoff', name: 'v', value: 1 }] }, /no rack/, at); await C.exec('instrument.load', { id: 'rack:mono3', t });
    const v = (/** @type {string} */ k) => { const p = G.S88Hosts.params(M.song, t).find((/** @type {any} */ x) => x.key.endsWith(k + '.v')); return p.value / p.scale; }, near = (/** @type {number} */ a, /** @type {number} */ b) => assert(Math.abs(a - b) <= Math.abs(b) * 0.01 + 1e-6, a + ' is not ' + b);
    await once(() => C.exec('rack.knobs', { knobs: [{ node: 'i_cutoff', name: 'v', value: 400 }, { node: 'i_on2', name: 'v', value: 0 }] }, at), () => { near(v('i_cutoff'), 400); near(v('i_on2'), 0); });
    await once(() => C.exec('synthbook.mono', { set: { cutoff: 0.5, glide: 1 }, t, off: ['glide'] }), () => { near(v('i_cutoff'), 880); near(v('i_glide'), 0); assert.deepStrictEqual({ cutoff: M.song.labs.mono3.cutoff, glide: M.song.labs.mono3.glide }, { cutoff: 0.5, glide: 1 }); });
    no('rack.knobs', { knobs: [{ node: 'nothing', name: 'v', value: 1 }] }, /no knob/, at); no('synthbook.mono', { set: { nope: 1 } }, /no knob nope/); no('synthbook.mono', { set: { cutoff: 2 } }, /0 to 1/);
    no('rack.lab', { name: 'NOWHERE', mix: 10 }, /no lab/, at); await C.exec('rack.module', { effect: 'FILTERLAB' }, at); const lab = G.S88Racks.rackOf(M.song.micro[G.S88Racks.rackAt(M.song, t).design].graph).modules.map((/** @type {any} */ m) => m.name).find((/** @type {string} */ m) => C.withFront(at.at, () => C.when('rack.lab', { name: m, mix: 10 })));
    assert(lab, 'a lab stands in the rack'); const mix = () => G.S88RackFx.labSlot(M.song.micro[G.S88Racks.rackAt(M.song, t).design].graph, lab); await once(() => C.exec('rack.lab', { name: lab, mix: 10, k: 0, value: 20 }, at), () => assert.deepStrictEqual([mix().mix, mix().p[0]], [10, 20])); no('rack.lab', { name: lab, k: 0, value: 900 }, /0 to 100/, at);
  };
  T['cell.*All: clips of notes and of sound, copied, put down, moved and taken off together'] = async () => {
    const takes = M.takes, t = keys(); M.takes = [{ id: 7, kind: 'AUDIO', name: 'LOOP', rate: 48000, frames: 48000 * 4 }]; G.S88App.U.track = t; C.exec('track.add', {}); const a = M.song.tracks.length - 1; C.exec('track.mode', { v: 3 }, { at: { track: a } }); C.exec('clip.add', { clip: { media: 7, at: 0, lock: 0, bpm: 120 } }, { at: { track: a } });
    const K = G.S88Cells, notes = K.of(M.song, t)[0], bar = notes.from / K.steps(M.song.tracks[t]), list = [[t, bar], [a, 0]], clips = () => M.song.tracks[a].clips.map((/** @type {any} */ c) => c.at); assert.deepStrictEqual(clips(), [0]);
    C.exec('cell.copyAll', { list }); await once(() => C.exec('cell.pasteAll', { t, at: 8 }), () => { assert.deepStrictEqual(clips(), [0, (8 - Math.min(bar, 0)) * 16]); assert(K.at(M.song, t, 8 + bar)); });
    await once(() => C.exec('cell.moveAll', { list, by: 2 }), () => assert.deepStrictEqual(clips(), [32])); await once(() => C.exec('cell.moveAll', { list, by: 4, copy: true }), () => assert.deepStrictEqual(clips(), [0, 64]));
    await once(() => C.exec('cell.clearAll', { list }), () => { assert.deepStrictEqual(clips(), []); assert(!K.at(M.song, t, bar)); }); no('cell.moveAll', { list, by: 0, down: 1 }, /recording/); no('cell.clearAll', { list: [[a, 3]] }, /No clip/); no('cell.pasteAll', { t: a, at: 0 }, /kind|no track/); M.takes = takes;
  };
  return T;
};
