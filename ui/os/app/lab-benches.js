// STELLATE 88 core: the commands of THE RADIOPHONIC BENCH, THE CHORD HARP and the STELLATE 85's own page. The first two are in the song
// as song.labs.radiophonic and chordHarp; what can be done to them, and how they sound, is ui/os/core/lab-benches.js. The third is
// song.s85; what a piece is, is ui/stellate-85-voices.js. No drawing: the pages are ui/sound-workshops.js and ui/stellate-85.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, C = window.S88C, A = /** @type {any} */ (window.S88App), Store = W.S88LabStore, B = W.S88LabBenches, Takes = W.S88LabTakes; if (!B) return;
/** @typedef {() => number} Rnd */
const n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), MUTE = 'It is heard in a browser: there is no sound here', FULL = ['tracks'];
const okTrack = (/** @type {any} */ c, /** @type {any} */ a) => A.labTrack(a.t, c.t);
// ---------------------------------------------------------------- the Radiophonic Bench
{ const st = () => Store.state('radiophonic'), one = (/** @type {any} */ a) => (a.deck == null ? undefined : a.deck - 1), no = (/** @type {any} */ a) => (a.deck != null && !(a.deck >= 1 && a.deck <= 3) ? 'The decks are 1 to 3' : B.mix(st(), one(a)).no);
  const SECS = 30, RATE = 48000, msg = window.S88L10n.t, noLoad = (/** @type {any} */ a) => (a.deck >= 1 && a.deck <= 3 ? window.S88L.notHanded(a) : 'The decks are 1 to 3');
  /** a sound file as a take, in one channel and no longer than the bench takes, on a deck @param {any} _c @param {any} a */
  const load = async (_c, a) => {
    const f = await window.S88L.handed(a, window.S88L.SOUNDS), x = f && await window.S88Host.decode(await f.arrayBuffer(), RATE);
    if (!f || !x) { if (f) window.S88Host.say(msg('sound-workshops-could-not-decode-this-recording')); return []; }
    const data = window.S88L.oneChannel(x, RATE, SECS);
    return Store.ops('radiophonic', 'choose', { control: a.deck + '.source', value: Takes.keep(f.name + (x.left.length > SECS * x.rate ? ' · first 30 s' : ''), data, false).name }).ops;
  };
  A.labCommands('radiophonic', { what: 'the Radiophonic Bench' }, [
    { id: 'radiophonic.play', args: { deck: 'int?' }, label: 'PLAY MIX', icon: 'play', tip: 'Hear the three decks together, or one alone', writes: [], when: (/** @type {any} */ _c, /** @type {any} */ a) => B.player.can() && !no(a), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (B.player.can() ? no(a) : MUTE), gen: () => ({}), run: (/** @type {any} */ _c, /** @type {any} */ a) => { B.player.stop(); B.player.play(B.mix(st(), one(a)).data); return null; } },
    { id: 'radiophonic.stop', args: {}, label: 'STOP', icon: 'stop', tip: 'Stop the mix', writes: [], when: () => B.player.playing(), whyNot: 'It is not playing', gen: () => ({}), run: () => { B.player.stop(); return null; } },
    { id: 'radiophonic.keep', args: { name: 'str?' }, label: 'KEEP MIX', icon: 'save', tip: 'Keep the mix as a take: a sound for any deck. It lasts as long as this window', writes: [], when: () => !no({}), whyNot: () => no({}), gen: () => ({ name: 'Cue' }), run: (/** @type {any} */ _c, /** @type {any} */ a) => { const d = B.mix(st()).data, t = Takes.keep((String(a.name || '').trim().slice(0, 36) || 'Workshop') + ' · ' + (d.length / 48000).toFixed(2) + ' s', d); window.S88Host.say('Kept ' + t.name); return null; } },
    { id: 'radiophonic.load', outside: 'it may ask for a file', args: { deck: 'int', file: 'str?', data: 'str?', name: 'str?' }, label: 'LOAD A DECK', short: 'LOAD', icon: 'import', tip: 'A sound file on a deck, 1 to 3: its bytes in base 64 (data) and its name, or the key it is held by (file). Neither: it asks for one. At most 30 seconds of it. It lasts as long as this window', examples: [{ say: 'put this recording on the second deck', args: { deck: 2, file: 'bell' } }], when: (/** @type {any} */ _c, /** @type {any} */ a) => !noLoad(a), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => noLoad(a), noGen: 'it needs a sound file', run: load },
    { id: 'radiophonic.wav', args: {}, label: 'PRINT WAV', icon: 'save', tip: 'The mix as a sound file', outside: 'it hands over a file', words: ['export', 'download', 'file', 'bounce'], writes: [], when: () => !no({}), whyNot: () => no({}), gen: () => ({}),
      run: async () => {
        const data = B.mix(st()).data, X = await A.part('S88Export', 'export-core.js'); if (!X) throw new Error('Nothing here can write a sound file');
        const name = 'Radiophonic cue.wav', o = { rate: 48000, frames: data.length, bits: 16, float: false }, head = X.wavHeader(o), pcm = X.encoder(o).write(data, data), bytes = new Uint8Array(head.length + pcm.length);
        bytes.set(head); bytes.set(pcm, head.length); if (!window.S88Host.download(name, bytes, 'audio/wav')) throw new Error('Nothing here can take a file'); window.S88Host.say('Saved ' + name); return { name };
      } },
  ]); }
// ---------------------------------------------------------------- the Chord Harp
{ const st = () => Store.state('chordHarp'), strings = (/** @type {any} */ c, /** @type {number[]} */ list) => { const t = okTrack(c, {}); if (t < 0) return; try { if (M.start) M.start(); for (const k of list) { M.noteOn(t, k, 95); setTimeout(() => M.noteOff(t, k), 600); } } catch (e) { /* (no sound here) */ } };
  const act = (/** @type {string} */ name) => (/** @type {any} */ c, /** @type {any} */ a) => { strings(c, name === 'pluck' ? [B.pitch(st(), a.value - 1)] : Array.from({ length: Math.abs(a.to - a.from) + 1 }, (_, i) => B.pitch(st(), Math.min(a.from, a.to) - 1 + i))); return Store.ops('chordHarp', name, a).ops; };
  A.labCommands('chordHarp', { what: 'the Chord Harp' }, [
    { id: 'chordHarp.pluck', act: 'pluck', args: { value: 'int' }, label: 'PLUCK', noIcon: 'a string', tip: 'Pluck a string, 1 to 16: a note of the chord, heard and written in the take', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: 1 + n(r, 16) }), run: act('pluck') },
    { id: 'chordHarp.sweep', act: 'sweep', args: { from: 'int', to: 'int' }, label: 'SWEEP', noIcon: 'a hand across the strings', tip: 'Every string from one to another, up or down, one after the other in the take', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ from: 1 + n(r, 16), to: 1 + n(r, 16) }), run: act('sweep') },
    { id: 'chordHarp.erase', act: 'erase', args: {}, label: 'CLEAR TAKE', icon: 'trash', tip: 'The take begun again', needs: () => ['chordHarp.pluck', { value: 1 }], gen: () => (st().take.length ? {} : null) },
    { id: 'chordHarp.strum', args: {}, label: 'HEAR THE CHORD', icon: 'play', tip: 'The four notes of the chord together. Nothing is written', writes: [], when: (/** @type {any} */ c) => okTrack(c, {}) >= 0, whyNot: 'It needs a track that takes an instrument', gen: () => ({}), run: (/** @type {any} */ c) => { strings(c, [0, 1, 2, 3].map(i => B.pitch(st(), i))); return null; } },
    { id: 'chordHarp.keep', args: { t: 'int?', k: 'int?' }, label: 'KEEP NOTES', icon: 'noteKeep', tip: 'The take as a new pattern on a track. With k, that part of the song plays it', writes: [...FULL, 'scenes'], when: (/** @type {any} */ c, /** @type {any} */ a) => st().take.length > 0 && okTrack(c, a) >= 0 && (a.k == null || !!c.s.sections[a.k]), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => (!st().take.length ? 'Play some notes first' : okTrack(c, a) < 0 ? 'No such track, or it takes no notes' : 'The song has no such part'), needs: () => ['chordHarp.sweep', { from: 1, to: 8 }], gen: () => (st().take.length ? {} : null),
      run: (/** @type {any} */ c, /** @type {any} */ a) => { const s = st(), t = okTrack(c, a), name = 'CHORD HARP', len = s.take.length * s.grid, notes = s.take.map((/** @type {number} */ k, /** @type {number} */ i) => ({ s: i * s.grid, n: k, l: s.grid, v: 95 })); return a.k != null ? A.partNotes(c.s, a.k, [{ t, name, notes, len }], t) : A.labNotes(t, name, notes, len); } },
  ]); }
// ---------------------------------------------------------------- the Stellate 85 (docs/STELLATE-85.md)
{ const E = W.S88Edits, O = W.S88Ops, D = () => W.S88S85, piece = (/** @type {any} */ c, /** @type {any} */ a) => D().clean(a.piece ?? c.s.s85), at = (/** @type {any} */ a) => a.pattern ?? 0;
  const no = (/** @type {any} */ c, /** @type {any} */ a) => (a.piece != null && !Array.isArray(a.piece.pats) ? 'A piece has a list of patterns, pats: docs/STELLATE-85.md' : a.piece == null && !c.s.s85 ? 'The song holds no piece of the STELLATE 85. Give one' : !a.tracks ? (a.piece == null ? 'Give a piece, or ask for its tracks' : '')
    : !piece(c, a).pats[at(a)] ? 'The piece has ' + piece(c, a).pats.length + ' patterns, counted from 0' : D().keep(piece(c, a), c.s, O, E, at(a)).error || '');
  C.defs('s85', [
    { id: 's85.put', args: { piece: 'obj?', tracks: 'bool?', pattern: 'int?' }, writes: ['s85', 'tracks', 'scenes'], label: (/** @type {any} */ _c, /** @type {any} */ a) => (a.tracks ? 'S85 KEEP AS TRACKS' : 'S85 PIECE'), icon: 'noteKeep', words: ['stellate 85', '8-bit', 'chip', 'chiptune'],
      tip: 'The whole piece of the STELLATE 85: its name, tempo, sounds, patterns and their order. With tracks, its four parts go into the song as ordinary tracks instead, which play one pattern of it (from 0)',
      when: (/** @type {any} */ c, /** @type {any} */ a) => !no(c, a), whyNot: no, examples: [{ say: 'a piece of one bar with one kick in it', args: { piece: { name: 'ONE KICK', bpm: 120, pats: [{ len: 16, notes: [[], [], [], [{ s: 0, n: 0, l: 1 }]] }], chain: [0] } } }],
      gen: (/** @type {any} */ c, /** @type {Rnd} */ r) => { const p = piece(c, {}); p.bpm = 60 + n(r, 120); p.pats[0].notes[3] = [{ s: n(r, 16), n: n(r, 8), l: 1 }]; return { piece: p, ...(r() < 0.3 && !no(c, { piece: p, tracks: true }) ? { tracks: true } : {}) }; },
      run: (/** @type {any} */ c, /** @type {any} */ a) => { const p = piece(c, a); return a.tracks ? D().keep(p, c.s, O, E, at(a)).ops : O.equal(c.s.s85, p) ? [] : [O.set(['s85'], p)]; } },
  ]); }
})();
