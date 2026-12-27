// The chord lessons (ui/spl/studios/theory-harmony, os/app/chords-room.js, os/music/changes.js) and the chord help
// (os/music/chord-help.js): each lesson done as a learner does it, and what the help says of chords where they stand.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const T = /** @type {Record<string, () => Promise<void>>} */ ({}), X = window.S88Changes, W = window.S88World;
  const LESSONS = ['home', 'three', 'minor', 'leading', 'sevenths', 'twelve', 'two-five', 'borrowed', 'one', 'sliding', 'bossa', 'spectrum'].map(n => 'chords-' + n);
  T['theory: chords are read, spelled and led to their nearest notes'] = async () => {
    assert.strictEqual(X.name('bVI', 'C'), 'A♭'); assert.strictEqual(X.name('V7', 'A'), 'E7'); assert.deepStrictEqual(X.tones('V', 'A').map(t => t.name), ['E', 'G♯', 'B']); assert.strictEqual(X.name('ii7b5', 'C'), 'Dm7♭5'); assert.strictEqual(X.read('H7'), null);
    for (const w of ['I', 'iv', 'V7', 'Imaj7', 'bVII9', 'vii°', 'I5']) assert.strictEqual(X.wordOf(X.shape(X.tones(w, 'D')), 'D'), w, w + ' is known by its notes');
    const a = X.voices('I', 'C'), b = X.voices('IV', 'C', a); assert(b.filter((n, i) => Math.abs(n - a[i]) <= 2).length === 3, 'each voice goes to a near note: ' + a + ' to ' + b);
    for (const manner of X.MANNERS) for (const len of [8, 16]) { const q = X.play([{ word: 'ii7', len }, { word: '', len }, { word: 'V9', len }, { word: 'I', len }], { key: 'Eb', manner }); for (const part of [q.chords, q.bass]) assert.strictEqual(W.voice(part).len, 4 * len, manner + ' is as long as its chords'); }
    assert.strictEqual(X.partial(7).off, -31); assert.strictEqual(X.partial(11).off, -49);
  };
  T['theory: each chord lesson can be done from its first step to its last, and what is made goes into a song'] = async () => {
    const A = window.S88App, C = window.S88C, U = window.S88State.U, start = JSON.stringify(H.M.song), names = A.splRooms || []; let k = 0;
    const step = () => /** @type {any} */ (A.roomStep());
    /** one step, done by the commands its view gives @param {any} s */
    const doIt = async s => {
      const q = s.check.changes, R = A.chordsRoom, n = R.now(), at = (/** @type {number} */ i) => n.places.slice(0, i).reduce((a, p) => a + p.len, 0);
      if (q.are) for (let i = 0; i < q.are.length; ++i) { if (R.now().places[i].word === q.are[i]) continue; if (s.choose) { assert(s.choose.includes(q.are[i]), q.are[i] + ' is offered'); await C.exec('changes.put', { word: q.are[i], i }); } else { await C.exec('changes.select', { i }); for (let g = 0; g < 12 && R.now().places[i].word !== q.are[i]; ++g) await C.exec('changes.move', { by: 1, scale: s.slide === 'scale' }); } }
      if (q.found) { const no = n.places.findIndex((_, i) => !q.found.includes(i + 1)); await C.exec('changes.select', { i: no }); assert(!A.roomMet(), 'the wrong place does not do it'); for (const i of q.found) await C.exec('changes.select', { i: i - 1 }); }
      if (q.landed) { const l = q.landed.every ? [0] : q.landed.at.map((/** @type {number} */ i) => at(i - 1)), len = q.landed.every || R.total(); await C.exec('changes.tap', { at: l[0] + len / 2 + 1.5 }); assert(!A.roomMet()); for (let i = 0; i < q.landed.n; ++i) await C.exec('changes.tap', { at: l[i % l.length] + Math.floor(i / l.length) * len }); }
      if (q.tones) { const i = q.tones.at - 1, want = q.tones.want.split(' ').map((/** @type {string} */ x) => X.note(x).pc); while (R.now().places[i].notes.length < want.length) await C.exec('changes.grow'); const left = () => { const p = R.now().places[i].notes.map((/** @type {number} */ x) => x % 12); return { off: p.findIndex((/** @type {number} */ x) => !want.includes(x)), to: want.find((/** @type {number} */ x) => !p.includes(x)) }; }; for (let g = 0; g < 24 && left().off >= 0; ++g) { const l = left(), by = ((l.to - R.now().places[i].notes[l.off] % 12 + 18) % 12) - 6; await C.exec('changes.move', { voice: l.off, by: by || 1, i }); } }
      if (q.over) for (let i = 0; i < q.over.n; ++i) { const p = q.over.pairs[i % q.over.pairs.length]; await C.exec('changes.note', { name: p[0], at: at(p[1] - 1) + 1 + Math.floor(i / q.over.pairs.length) * R.total() }); }
      if (q.notes) for (let i = 0; i < q.notes.n; ++i) await C.exec('changes.note', { name: q.notes.only ? q.notes.only[0] : s.pads[i % s.pads.length], at: i * 2 });
      if (q.hits) for (let x = 0; x < 32; x += 2) if (R.now().hits.includes(x) !== q.hits.includes(x)) await C.exec('changes.hit', { s: x });
      if (q.partials) for (let x = 16; x > 0; --x) if (R.now().partials.some(p => p.k === x) !== q.partials.includes(x)) await C.exec('changes.partial', { k: x });
      if (q.answer) { for (let i = 0; i < s.versions.length; ++i) await C.exec('changes.version', { i }); await C.exec('changes.version', { i: q.answer - 1 }); await C.exec('changes.answer'); }
      if (q.key) await C.exec('changes.key', { key: q.key });
      if (q.made) { let left = q.made.n; if (s.choose) { const p = R.now().places, end = q.made.ends && q.made.ends[0]; for (let i = 0; i < p.length && left > 0; ++i) { if (end && i === p.length - 1) break; const w = s.choose.find((/** @type {string} */ x) => x !== p[i].word); await C.exec('changes.put', { word: w, i }); --left; } if (end && R.now().places[p.length - 1].word !== end) await C.exec('changes.put', { word: end, i: p.length - 1 }); } else if (s.hand) for (const x of [2, 4, 8].slice(0, left)) await C.exec('changes.hit', { s: x }); else for (const x of [7, 9, 11, 13, 15].slice(0, left)) await C.exec('changes.partial', { k: x }); }
      if (q.kept) await C.exec('changes.keep');
    };
    try {
      for (const name of LESSONS) {
        assert(names.includes(name), name + ' is in the list'); await C.exec('studio.open', { name }); H.frames(1); assert.strictEqual(U.room.id, name); const spec = A.room(); assert(spec.lesson.length >= 7 && spec.lesson.length <= 9 && spec.lesson[spec.lesson.length - 1].keep, name + ' ends in something to keep'); assert(spec.lesson[spec.lesson.length - 2].check.changes.made, name + ' has a step of your own');
        const was = [];
        for (k = 0; k < spec.lesson.length; ++k) {
          const s = step(), where = name + ' step ' + (k + 1) + ' (' + s.goal + ')'; assert.strictEqual(U.room.step, k, where); assert(!A.roomMet(), where + ' is not done as it opens'); assert(s.recap && s.ask, where + ' asks, and says what was learned');
          was.push(JSON.stringify(A.chordsRoom.now().places.map(p => p.word))); assert(H.M.song.tracks.some((/** @type {any} */ t) => t.name === 'CHORDS' && t.patterns[t.cur || 0].notes.length) || H.M.song.tracks.some((/** @type {any} */ t) => t.name === 'BASS' && t.patterns[t.cur || 0].notes.length), where + ' sounds');
          await doIt(s); assert(A.roomMet(), where + ' is done by doing it: ' + JSON.stringify(A.roomScore()) + ' ' + JSON.stringify(A.chordsRoom.now().places.map(p => p.word))); A.roomTick(); if (U.room.won) await C.exec('lesson.next');
        }
        assert.strictEqual(U.room.finished, 1, name + ' finished'); const made = A.chordsRoom.made(); C.exec('studio.leave');
        A.setSong(start); await C.exec('theory.use', { ...made }); const q = W.score(made.thing); for (const part of q.parts) assert(H.M.song.tracks.some((/** @type {any} */ t) => t.name === part.name && t.patterns[t.cur || 0].notes.length === part.notes.length), name + ': ' + part.name + ' in the song: ' + part.notes.length + ' notes, not ' + JSON.stringify(H.M.song.tracks.map((/** @type {any} */ t) => [t.name, t.patterns[t.cur || 0].notes.length]))); assert(q.len <= 256, name + ' fits');
        // taken up in the middle, by its number, a step has what the steps before it left
        await C.exec('studio.open', { name }); for (k of [3, spec.lesson.length - 1, 1]) { await C.exec('lesson.step', { k }); if (k < spec.lesson.length - 1) assert.strictEqual(JSON.stringify(A.chordsRoom.now().places.map(p => p.word)), was[k], name + ' step ' + (k + 1) + ' by itself'); } C.exec('studio.leave');
      }
    } finally { if (U.room.id) C.exec('studio.leave'); A.setSong(start); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); }
  };
  T['theory: the chords of an example sound together, and not a note at a time'] = async () => {
    const A = window.S88App, C = window.S88C, start = JSON.stringify(H.M.song), all = (await A.worldReady()).filter(x => /^harmony\/(everywhere|united-states|brazil|france)\//.test(x.id)); assert(all.length >= 15, 'the shelf has them: ' + all.length);
    const together = (/** @type {string} */ what) => { for (const t of H.M.song.tracks) { const l = t.patterns[t.cur || 0].notes; if (l.some((/** @type {any} */ a, /** @type {number} */ i) => l.some((/** @type {any} */ b, /** @type {number} */ j) => j > i && b.s === a.s))) assert.strictEqual(t.mode, 0, what + ': ' + t.name + ' plays many notes'); } };
    try { for (const x of all) { A.setSong(JSON.stringify(A.INIT.song())); await C.exec('theory.use', { id: x.id }); together(x.id); } for (const name of LESSONS) { await C.exec('studio.open', { name }); together(name); C.exec('studio.leave'); } }
    finally { if (window.S88State.U.room.id) C.exec('studio.leave'); A.setSong(start); }
  };
  T['theory: the chord help says what a chord does where it stands, and names a thing on the shelf'] = async () => {
    await window.S88App.worldReady(); const say = window.S88ChordHelp.say, song = (/** @type {string[]} */ l, /** @type {any} */ more = {}) => ({ key: 0, scale: 'MAJOR', sections: [], progs: [{ id: 'a', chords: l.map(x => { const [deg, q] = x.split(':'); return { deg, q: q || (/^[b#]*[iv]+$/.test(deg) ? 'MIN' : 'MAJ'), inv: 0, beats: 4 }; }) }], ...more });
    const does = (/** @type {string[]} */ l, /** @type {number} */ i, /** @type {string} */ id, /** @type {any} */ more) => { const s = song(l, more), was = JSON.stringify(s), r = say(s, { p: 0, i }); assert(r, l.join(' ')); assert.strictEqual(r.does, 'chord-help-' + id, l.join(' ') + ' at ' + i); assert(r.next.length && r.next.every(c => c.deg && c.q && c.beats), id + ' has chords to go to'); assert(W.get(r.thing), id + ': ' + r.thing + ' is on the shelf'); assert(!/chord-help/.test(window.S88L10n.t(r.does, r.a)), id + ' has its words'); assert.strictEqual(JSON.stringify(s), was, 'the song is only read'); return r; };
    does(['I', 'IV', 'V', 'I'], 0, 'home-major'); does(['I', 'IV', 'V', 'I'], 2, 'pulls'); does(['I', 'IV', 'V', 'I'], 1, 'away'); does(['I', 'V', 'IV', 'I'], 2, 'amen'); does(['I', 'V', 'vi', 'IV'], 1, 'not-home'); does(['I', 'V', 'vi', 'IV'], 2, 'sidestep');
    const two = does(['ii:M7', 'V:7', 'I:MAJ7'], 0, 'two'); assert.strictEqual(two.next[0].deg + two.next[0].q, 'V7'); does(['ii:M7', 'V:7', 'I:MAJ7'], 1, 'five-of-three'); does(['ii:M7', 'bII:7', 'I:MAJ7'], 1, 'flat-two');
    does(['I:7', 'IV:7', 'I:7', 'V:7'], 0, 'blues-home'); does(['I:7', 'IV:7', 'I:7', 'V:7'], 1, 'blues-four'); does(['I', 'iv', 'I'], 1, 'borrowed-four'); does(['bVI', 'bVII', 'I'], 0, 'borrowed'); does(['i', 'iv', 'V:7', 'i'], 2, 'leading'); does(['i:M7', 'i:M7'], 0, 'stays'); does(['I:9', 'bVII:9', 'bVI:9'], 1, 'slides'); does(['I', 'VI:7', 'ii', 'V'], 1, 'leans');
    assert.strictEqual(say(song([]), 0), null); assert.strictEqual(say(song(['I']), { p: 0, i: 4 }), null); assert.deepStrictEqual(window.S88ChordHelp.find({ ...song(['I', 'IV', 'V', 'I']), sections: [{ bars: 8 }] }, 6), { p: 0, i: 2 });
    // every kind of chord on every key, after and before every other kind of place, has an answer with its words
    const seen = new Set(); for (const minor of [false, true]) for (const deg of ['I', 'bII', 'II', 'bIII', 'III', 'IV', 'bV', 'V', 'bVI', 'VI', 'bVII', 'VII']) for (const q of ['MAJ', 'MIN', '7', 'MAJ7', 'M7', 'DIM', 'M7B5', 'SUS4', '9', '5', 'AUG']) { const home = minor ? 'i:MIN' : 'I:MAJ', r = say(song([home, 'IV:MAJ', deg + ':' + q, home]), { p: 0, i: 2 }); assert(r && r.next.length && W.get(r.thing), deg + q + ' ' + JSON.stringify(r)); seen.add(r.does); } for (const id of seen) assert(window.S88L10n.t(id, {}) !== id, id + ' has its words');
  };
  return T;
};
