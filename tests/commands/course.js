// COURSES (docs/STELLATE88.md 54.2): a course run from its commands alone, a phase at a time, each one undo step; its
// examples holding their own checks; a wrong line marked and NEXT held back, a right one passing; SKIP, BACK, STOP;
// the console's word; the card and its strip on both screens, and LO-RES's COURSES card by touch. What is done kept
// between visits and RESUME; NEW CANTUS; the nearest mend and TRY THE MEND; HEAR on the transport; LO-RES SHOW fitted.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, K = window.S88K, A = window.S88App, C = window.S88C, Doc = window.S88Doc, U = window.S88State.U, P = window.S88Spl;
  const settle = async () => { for (let i = 0; i < 50; ++i) await Promise.resolve(); H.frames(1); };
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  /** the state a test relies on: room under the history's cap, the transport still, no course */
  const setUp = () => { Doc.history.splice(0, Math.max(0, Doc.history.length - 100)); C.exec('transport.stop', {}); if (A.course()) C.exec('course.stop', {}); if (A.courseProgress('counterpoint').kept) C.exec('course.forget', { name: 'counterpoint' }, { confirmed: true }); };
  const notesOn = t => { const tr = M.song.tracks[t]; return tr.patterns[tr.cur || 0].notes.slice().sort((a, b) => a.s - b.s); };
  const pitch = w => { w = w.toLowerCase(); let n = 'c d ef g a b'.indexOf(w[0]), i = 1; if (w[1] === '#') { n++; i = 2; } else if (w[1] === 'b' && w.length > 2) { n--; i = 2; } return n + 12 * (+w.slice(i) + 1); };
  const to = async i => { while (A.course().at < i) await C.exec('course.skip', {}); H.frames(1); };
  /** the course's text as the runner reads it: each phase's model answer */
  const course = async () => A.courseParse('counterpoint', await window.S88L.fetchText('spl/courses/counterpoint.spl'));
  /** a line written on LINE by the course's own words, as a learner's notes would be */
  const write = async src => { const s = P.session(A.splHost); const r = await s.run('use "course"\n' + src); assert(r.ok, 'written: ' + (r.error || '')); H.frames(1); };
  const lineOf = () => { const t = A.course().voices[1], tr = M.song.tracks[t]; return tr.patterns[tr.cur || 0].notes; };

  T['course: counterpoint from its commands: each phase one undo step, its example holding; CHECK holds NEXT back until the line holds; SKIP, BACK, STOP'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      const co = await course(); assert(co.phases.length === 9, 'nine phases: ' + co.phases.length);
      const h0 = Doc.history.length;
      await C.exec('course.open', { name: 'counterpoint' }); H.frames(1);
      let c = A.course(); assert(c && c.at === 0 && c.phases === 9 && c.phase === 'THE INTERVALS', 'open: the first phase: ' + JSON.stringify(c));
      assert(Doc.history.length === h0 + 1 && /^COURSE 1: THE INTERVALS/.test(Doc.history[h0].label), 'one undo step, named: ' + (Doc.history[h0] || {}).label);
      assert(M.song.tracks[c.voices[0]].name === 'CANTUS' && M.song.tracks[c.voices[1]].name === 'LINE', 'the course\'s tracks');
      assert(c.exampleOk && !U.course.open && U.course.shown==='example', 'the example opens on the roll');
      assert(!C.when('course.next', {}) && /CHECK/i.test(C.whyNot('course.next', {})), 'NEXT waits for the check');
      // a wrong line: a second over the cantus's first note
      await C.exec('course.check', {}); assert(!A.course().passed && U.course.marks.length && /NOTHING|EMPTY|NO LINE|WRITE/i.test(U.course.marks[0].text), 'an empty line is marked: ' + JSON.stringify(U.course.marks[0]));
      await write('voice(2, "d4 f4 g4 e4 a4 g4 f4 e4", 8)');
      await C.exec('course.check', {}); assert(!A.course().passed && U.course.marks.some(m => m.unit === 1), 'a dissonance on the first note, marked: ' + JSON.stringify(U.course.marks));
      assert(U.course.lines.length === U.course.marks.length + 1 && /TO REVIEW/.test(U.course.lines[0]), 'a line for each mark: ' + U.course.lines.join('|'));
      assert(!C.when('course.next', {}), 'still held back');
      // the model answer passes
      await write(co.phases[0].answer); await C.exec('course.check', {});
      assert(A.course().passed && U.course.ok === 1 && /IT HOLDS/.test(U.course.lines[0]), 'the answer holds: ' + U.course.lines.join('|'));
      assert(C.when('course.next', {}), 'NEXT, now');
      // each phase: one step, its example holding its own check (a mistake its marks), and its answer passing
      for (let i = 1; i < 9; ++i) {
        const h = Doc.history.length; await C.exec('course.next', {}); H.frames(1); c = A.course();
        assert(c.at === i && Doc.history.length === h + 1, 'phase ' + (i + 1) + ', one step more: ' + (Doc.history.length - h));
        assert(new RegExp('^COURSE ' + (i + 1) + ':').test(Doc.history[Doc.history.length - 1].label), 'phase ' + (i + 1) + ' is one undo step: ' + Doc.history[Doc.history.length - 1].label);
        assert(c.exampleOk, 'phase ' + (i + 1) + ': its example keeps its rules (a mistake: is marked)');
        if (i === 3) { await C.exec('course.check', {}); assert(!A.course().passed && U.course.marks.some(m => m.rule === 'parallel'), 'the given line has its parallels marked: ' + JSON.stringify(U.course.marks)); }
        await write(co.phases[i].answer); await C.exec('course.check', {});
        assert(A.course().passed, 'phase ' + (i + 1) + ': the model answer holds: ' + U.course.lines.join('|'));
      }
      // BACK: the phase undone, and what was written in it
      const at8 = Doc.history.length; C.exec('course.back', {}); H.frames(1);
      assert(A.course().at === 7 && !A.course().passed && Doc.history.length < at8, 'BACK: phase 8, undone: ' + A.course().at);
      assert(lineOf().length && !C.when('course.next', {}), 'phase 8 again, unchecked');
      // SKIP goes on without the check; on the last phase it finishes
      await C.exec('course.skip', {}); assert(A.course().at === 8, 'SKIP');
      await C.exec('course.skip', {}); assert(!A.course() && !U.course.open, 'SKIP on the last phase finishes');
      // STOP leaves a course under way, what it made staying
      await C.exec('course.open', { name: 'counterpoint' }); assert(A.course().at === 0);
      C.exec('course.stop', {}); assert(!A.course() && !C.when('course.next', {}) && M.song.tracks.some(t => t.name === 'CANTUS'), 'STOP: left, the tracks stay');
      assert(!C.when('course.open', { name: 'nosuch' }), 'a course it has not got');
    } finally { if (A.course()) C.exec('course.stop', {}); A.setSong(start); H.frames(1); }
  };

  T['course: the console\'s word lists, opens and runs a course, its ways on as links'] = async () => {
    const start = V.clone(M.song); setUp(); A.consoleReset();
    const said = () => U.console.log.filter(e => e.k !== 'in').map(e => e.s);
    try {
      U.console.log.length = 0; await A.consoleLine('course'); H.frames(1);
      assert(said().some(s => /^course counterpoint: COUNTERPOINT \(9 PHASES\)/.test(s)), 'course lists them: ' + said().join('|'));
      U.console.log.length = 0; await A.consoleLine('course counterpoint'); H.frames(1);
      assert(A.course() && A.course().at === 0 && said().some(s => /^YOUR TURN:/.test(s)), 'opened, the card said: ' + said().join('|'));
      assert(U.console.links && U.console.links.some(l => l.label === 'CHECK'), 'the ways on, as links');
      U.console.log.length = 0; await A.consoleLine('course next'); assert(U.console.log.some(e => e.k === 'err' && /CHECK/.test(e.s)), 'next, held back, says why');
      U.console.log.length = 0; await A.consoleLine('course check'); assert(said().some(s => /CHOOSE WRITE/.test(s)) && said().some(s => /8 steps/.test(s)), 'an empty line gets a starting length');
      await A.consoleLine('course skip'); assert(A.course().at === 1, 'skip');
      await A.consoleLine('course back'); assert(A.course().at === 0, 'back');
      await A.consoleLine('course stop'); assert(!A.course(), 'stop');
      U.console.log.length = 0; await A.consoleLine('course nosuch'); assert(U.console.log.some(e => e.k === 'err'), 'one it has not got');
    } finally { if (A.course()) C.exec('course.stop', {}); U.console.cur = null; U.console.links = null; A.consoleReset(); A.setSong(start); H.frames(1); }
  };

  T['course: counterpoint keeps separate drafts and rechecks written durations'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      const co = await course();
      await C.exec('course.open', { name: 'counterpoint' }); await to(6);
      await write(co.phases[6].answer); await C.exec('course.check', {});
      assert(A.course().passed && C.when('course.next', {}));
      C.exec('track.select', { t: A.course().voices[1] });
      const ctx = C.ctx();
      Doc.dispatch(window.S88Edits.setNote(ctx.s,ctx.t,ctx.p,0,{l:2.5}));
      assert.strictEqual(lineOf()[0].l,2.5);
      assert(!C.when('course.next', {}) && !A.course().passed && !U.course.checked);
      const draft = V.clone(lineOf());
      await C.exec('course.cantus', {}); assert(!lineOf().length);
      for (let i = 0; i < 3; ++i) await C.exec('course.cantus', {});
      assert.deepStrictEqual(lineOf(), draft);
      await C.exec('course.stop', {}); await C.exec('course.resume', { name: 'counterpoint' });
      assert.deepStrictEqual(lineOf(), draft);
      await C.exec('course.check', {}); assert(U.course.marks.some(m => m.rule === 'rhythm'));
      await C.exec('course.skip', {}); await C.exec('course.back', {});
      assert.deepStrictEqual(lineOf(), draft); assert(!C.when('course.next', {}));
    } finally { setUp(); Doc.load(start); }
  };
  T['course: NEW CANTUS: the next cantus of the task, one undo step, the line cleared (or given to mend); its model answer holds; the choice kept'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      const co = await course(); assert(co.phases.every(p => p.choices.length >= 3), 'three more cantus a task: ' + co.phases.map(p => p.choices.length).join());
      await C.exec('course.open', { name: 'counterpoint' }); await to(1); const [ct, lt] = A.course().voices;
      assert(A.course().cantus === 0 && A.course().cantusOf === 4 && C.when('course.cantus', {}), 'cantus 1 of 4');
      const h0 = Doc.history.length; await C.exec('course.cantus', {}); H.frames(1);
      assert(Doc.history.length === h0 + 1 && Doc.history[h0].label === 'NEW CANTUS', 'one undo step: ' + (Doc.history[h0] || {}).label);
      const ch = co.phases[1].choices[0]; assert(notesOn(ct).map(x => x.n).join() === ch.cf.split(' ').map(pitch).join() && !notesOn(lt).length && A.course().cantus === 1, 'the next cantus up, the line cleared');
      await C.exec('course.check', {}); assert(!A.course().passed, 'nothing written: marked');
      await write(ch.answer.replace(/^/, 'voice(' + lt + ', "').replace(/$/, '", 8)')); await C.exec('course.check', {});
      assert(A.course().passed, 'its model answer holds: ' + U.course.lines.join('|'));
      while (Doc.history.length > h0) A.undo(); H.frames(1); assert(notesOn(ct).map(x => x.n).join() === 'c4 e4 d4 g4 f4 e4 d4 c4'.split(' ').map(pitch).join(), 'UNDO: the phase\'s own cantus again');
      await C.exec('course.cantus', {}); await C.exec('course.cantus', {}); assert(A.course().cantus === 2 && A.courseProgress('counterpoint').at === 1, 'the third');
      // the choice kept: the course left and resumed comes back to the same cantus
      C.exec('course.stop', {}); await C.exec('course.resume', { name: 'counterpoint' }); H.frames(1);
      assert(A.course().at === 1 && A.course().cantus === 2 && notesOn(ct).map(x => x.n).join() === co.phases[1].choices[1].cf.split(' ').map(pitch).join(), 'resumed with the cantus chosen');
      await C.exec('course.cantus', {}); await C.exec('course.cantus', {}); assert(A.course().cantus === 0, 'round again to the first');
      // a task to mend: another cantus brings its own line to mend
      await to(2); await C.exec('course.cantus', {}); H.frames(1);
      assert(notesOn(lt).map(x => x.n).join() === co.phases[2].choices[0].mend.split(' ').map(pitch).join(), 'THE MOTIONS: a line to mend over it');
      await C.exec('course.check', {}); assert(!A.course().passed && U.course.marks.length && U.course.marks.every(m => m.rule === 'hidden'), 'its hidden fifth marked: ' + JSON.stringify(U.course.marks.map(m => m.rule)));
    } finally { if (A.course()) C.exec('course.stop', {}); A.setSong(start); H.frames(1); }
  };

  /** the engine, as the browser has it (WebAssembly, the sample library and the tables in): the song set, a scene
   * launched and played; the samples' RMS over SECS, both channels */
  const engineHears = async (song, scene, secs = 1.5) => {
    const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..', 'ui') + '/';
    const m = await require(R + 's88engine.js')({ wasmBinary: fs.readFileSync(R + 's88engine.wasm'), print() {}, printErr() {} });
    m._s88_init(48000, 128);
    const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
    const load = (json, wav, f) => { const j = str(fs.readFileSync(R + json, 'utf8')), b = fs.readFileSync(R + wav), q = m._malloc(b.length); m.HEAPU8.set(b, q); f(j, q, b.length); m._free(j); m._free(q); };
    load('samples.json', 'samples.wav', (j, q, n) => m._s88_load_library(j, q, n)); load('tables.json', 'tables.wav', (j, q, n) => m._s88_load_tables(j, q, n));
    const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } };
    call('setSong', JSON.stringify(song)); call('launchScene', scene); call('play');
    let sum = 0, n = 0;
    for (let k = 0; k < secs * 48000 / 128; ++k) { m._s88_process(128); for (const o of [m._s88_out_left() >> 2, m._s88_out_right() >> 2]) for (let i = 0; i < 128; ++i) { const x = m.HEAPF32[o + i]; sum += x * x; ++n; } }
    return Math.sqrt(sum / n);
  };

  T['course: every study plays through the audio engine and keeps making sound after a song round trip'] = async () => {
    const start = V.clone(M.song); setUp(); A.consoleReset();
    try {
      for (const [name] of A.studies) {
        await A.consoleLine('lesson ' + name);
        const count = A.lesson().steps;
        for (let i = 0; i < count; ++i) {
          if (i) await A.consoleLine('lesson next');
          assert(A.lesson().at === i, name + ' step ' + (i + 1) + ' ' + U.console.log.slice(-3).map(x => x.s).join(' '));
          const song = JSON.parse(JSON.stringify(M.song));
          const rms = await engineHears(song, song.scenes[0].id, 1.5);
          assert(Number.isFinite(rms) && rms > 0.0001, name + ' step ' + (i + 1) + ' RMS ' + rms);
        }
        await A.consoleLine('lesson stop');
      }
    } finally { C.exec('transport.stop', {}); A.consoleReset(); A.setSong(start); H.frames(1); }
  };

  T['course: a drum track heard by the page (a pattern before it is picked, the console\'s hear): each hit on its own pad, at its own level'] = () => {
    const start = V.clone(M.song);
    try {
      const t = M.song.tracks.findIndex(x => x.mode === 3); assert(t >= 0, 'a drum track');
      const c0 = H.calls.length;
      A.hearPattern(t, { len: 4, notes: [{ s: 0, n: 0, l: 1, v: 120 }, { s: 1, n: 1, l: 1, v: 36 }, { s: 2, n: 7, l: 1 }] }); H.wait(2000);
      const on = H.calls.slice(c0).filter(c => c[0] === 'noteOn').map(c => [c[1], c[2], c[3]]);
      assert.deepStrictEqual(on, [[t, 0, 120], [t, 1, 36], [t, 7, 100]], 'the pads, the levels: ' + JSON.stringify(on));
    } finally { A.setSong(start); H.frames(1); }
  };

  return T;
};
