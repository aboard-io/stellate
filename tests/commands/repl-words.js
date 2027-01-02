// The console's words as commands (ui/os/app/repl-desk.js, repl-words.js, repl-looks.js), and the line that is read as them
// (ui/repl-engine.js): what each does, one step to undo, and why it will not. The answers, word for word: tests/repl-steps.test.mjs.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('node:assert')} */ assert) => {
  const { M } = H, W = /** @type {any} */ (window), C = W.S88C, D = W.S88Doc, U = W.S88State.U, E = W.S88Edits, T = /** @type {Record<string, () => Promise<void>>} */ ({});
  const eq = assert.deepStrictEqual;
  /** a song of one part that plays, in front */
  const begin = () => {
    const s = M.initSong(); D.load(s); C.front({ track: 0, section: 0 });
    Object.assign(U.words, { path: [], style: 'notes', unit: 0, gate: 100, clip: null, cloud: null, typed: [], answer: null });
  };
  const notes = () => { const t = M.song.tracks[0], p = E.sceneOf(M.song, 0).pats[0]; return t.patterns[p].notes; }, ns = () => [...notes()].sort((/** @type {Note} */ a, /** @type {Note} */ b) => a.s - b.s).map((/** @type {Note} */ x) => x.n);
  const word = (/** @type {string} */ w, /** @type {string} */ text) => C.run('word.' + w, text ? { text } : {});

  T['words: one that writes changes the part, says so, and is one step to undo'] = async () => {
    begin();
    const n = D.history.length, r = await word('write', 'c4 e g c5');
    assert(r.ok && r.changed, r.why); eq(ns(), [60, 64, 67, 72]); eq(D.history.length, n + 1);
    for (const [w, text, want] of /** @type {[string, string, number[]][]} */ ([['up', '2', [62, 66, 69, 74]], ['oct', '-1', [50, 54, 57, 62]], ['rev', '', [62, 57, 54, 50]]])) { await word(w, text); eq(ns(), want, w); }
    C.exec('edit.undo', {}); eq(ns(), [50, 54, 57, 62]);
    { const r = await word('mangle', 'octave'); assert(r.ok, r.why); }; assert((await word('cutoff', '20 110')).ok);
    const p = M.song.tracks[0].patterns[E.sceneOf(M.song, 0).pats[0]]; eq([p.mangles.length, p.lanes[0].dst], [1, 'CUTOFF']);
  };
  T['words: one that will not says why, and changes nothing'] = async () => {
    begin(); await word('write', 'c4 e g');
    const was = JSON.stringify(M.song);
    for (const [w, text, why] of /** @type {[string, string, RegExp][]} */ ([['write', 'zz9', /zz9|read/i], ['euclid', 'x', /Usage/], ['scale', 'nosuch', /nosuch|scale/i], ['drums', 'kick x...', /drum/i], ['paste', '', /copy|clipboard/i], ['in', 'zz', /zz|Usage|track/i]])) {
      const r = await word(w, text); eq(r.ok, false, w); assert.match(r.why, why); eq(JSON.stringify(M.song), was, w);
    }
  };
  T['words: one that looks gives its lines and is no step; one that is only tried leaves nothing behind'] = async () => {
    begin(); await word('write', 'c4 e g');
    const n = D.history.length;
    assert.match((await word('show')).said, /TRACK 1 .*c@5 e@6 g@5/); assert.match((await word('ls', 'tracks')).said, /1: /); assert.match((await word('help', 'up')).said, /word\.up|up /); eq(D.history.length, n);
    const was = JSON.stringify([M.song, U.words]), p = C.engine.preview('word.up', { text: '5' });
    assert(p.ok); eq(JSON.stringify([M.song, U.words]), was);
  };
  T['words: a place gone into is where the next word works'] = async () => {
    begin(); C.exec('track.add', { mode: 0, name: 'TWO' }); C.front({ track: 0 });
    assert((await word('in', '2')).ok); await word('write', 'c5');
    eq(M.song.tracks[1].patterns[E.sceneOf(M.song, 0).pats[1]].notes.map((/** @type {Note} */ x) => x.n), [72]);
  };
  T['words: a short name is kept for the next visit'] = async () => {
    begin(); const was = W.S88Host.kept('s88.repl.aliases');
    try { assert((await word('alias', 'g=up 2')).ok); eq(W.S88App.replAliases().g, 'up 2'); eq((await word('alias', 'g up 2')).ok, false); } finally { W.S88Host.keep('s88.repl.aliases', was); }
  };
  T['words: the console\'s line is only read: what it runs are commands of the graph'] = async () => {
    begin(); if (!W.S88Repl) { require('../../ui/repl-line.js'); require('../../ui/repl-engine.js'); }
    const ran = /** @type {string[]} */ ([]), run = C.run, line = W.S88Repl.create(), err = /** @type {string[]} */ ([]);
    C.run = (/** @type {string} */ id, /** @type {unknown[]} */ ...more) => { ran.push(id); return run.call(C, id, ...more); };
    try {
      for (const l of ['= c4 e', 'bpm 99', 'meter 3/4', 'tempo 2 90', 'tempo off', 'tuning 19 equal', 'chord Am F', 'track add mono LOW', 'track remove', 'section copy', 'section move 1', 'lab verblab mix=20', 'preset bass']) await line.run(l, (/** @type {string} */ k, /** @type {unknown} */ x) => { if (k === 'err') err.push(l + ': ' + x); });
    } finally { C.run = run; }
    eq(err, []);
    eq(ran.filter(id => id !== 'word.ls'), ['word.write', 'song.bpm', 'song.meter', 'tempo.point', 'tempo.clear', 'tuning.write', 'prog.write', 'track.add', 'track.remove', 'section.copy', 'section.move', 'lab.put', 'preset.load']);
    for (const x of W.S88Repl.specs()) for (const id of x.runs || []) assert(C.get(id), x.cmd + ' runs ' + id);
  };
  return T;
};
