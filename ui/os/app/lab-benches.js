// STELLATE 88 core: the commands of THE RADIOPHONIC BENCH and THE CHORD HARP. They are in the song as
// song.labs.radiophonic and chordHarp; what can be done to them, and how they sound, is ui/os/core/lab-benches.js. No
// drawing: the pages are ui/sound-workshops.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, A = /** @type {any} */ (window.S88App), Store = W.S88LabStore, B = W.S88LabBenches, Takes = W.S88LabTakes; if (!B) return;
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
    { id: 'radiophonic.wav', args: {}, label: 'PRINT WAV', icon: 'save', tip: 'The mix as a sound file', writes: [], when: () => !!Store.screen('wav') && !no({}), whyNot: () => (Store.screen('wav') ? no({}) : 'A browser makes the file: there is none here'), gen: () => ({}), run: () => { Store.screen('wav')('Radiophonic cue', B.mix(st()).data); return null; } },
  ]); }
// ---------------------------------------------------------------- the Chord Harp
{ const st = () => Store.state('chordHarp'), strings = (/** @type {any} */ c, /** @type {number[]} */ list) => { const t = okTrack(c, {}); if (t < 0) return; try { if (M.start) M.start(); for (const k of list) { M.noteOn(t, k, 95); setTimeout(() => M.noteOff(t, k), 600); } } catch (e) { /* (no sound here) */ } };
  const act = (/** @type {string} */ name) => (/** @type {any} */ c, /** @type {any} */ a) => { strings(c, name === 'pluck' ? [B.pitch(st(), a.value - 1)] : Array.from({ length: Math.abs(a.to - a.from) + 1 }, (_, i) => B.pitch(st(), Math.min(a.from, a.to) - 1 + i))); return Store.ops('chordHarp', name, a).ops; };
  A.labCommands('chordHarp', { what: 'the Chord Harp' }, [
    { id: 'chordHarp.pluck', act: 'pluck', args: { value: 'int' }, label: 'PLUCK', noIcon: 'a string', tip: 'Pluck a string, 1 to 16: a note of the chord, heard and written in the take', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: 1 + n(r, 16) }), run: act('pluck') },
    { id: 'chordHarp.sweep', act: 'sweep', args: { from: 'int', to: 'int' }, label: 'SWEEP', noIcon: 'a hand across the strings', tip: 'Every string from one to another, up or down, one after the other in the take', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ from: 1 + n(r, 16), to: 1 + n(r, 16) }), run: act('sweep') },
    { id: 'chordHarp.erase', act: 'erase', args: {}, label: 'CLEAR TAKE', icon: 'trash', tip: 'The take begun again', needs: () => ['chordHarp.pluck', { value: 1 }], gen: () => (st().take.length ? {} : null) },
    { id: 'chordHarp.strum', args: {}, label: 'HEAR THE CHORD', icon: 'play', tip: 'The four notes of the chord together. Nothing is written', writes: [], when: (/** @type {any} */ c) => okTrack(c, {}) >= 0, whyNot: 'It needs a track that takes an instrument', gen: () => ({}), run: (/** @type {any} */ c) => { strings(c, [0, 1, 2, 3].map(i => B.pitch(st(), i))); return null; } },
    { id: 'chordHarp.keep', args: { t: 'int?' }, label: 'KEEP NOTES', icon: 'noteKeep', tip: 'The take as a new pattern on a track', writes: FULL, when: (/** @type {any} */ c, /** @type {any} */ a) => st().take.length > 0 && okTrack(c, a) >= 0, whyNot: () => (st().take.length ? 'No such track, or it takes no notes' : 'Play some notes first'), needs: () => ['chordHarp.sweep', { from: 1, to: 8 }], gen: () => (st().take.length ? {} : null),
      run: (/** @type {any} */ c, /** @type {any} */ a) => { const s = st(); return A.labNotes(okTrack(c, a), 'CHORD HARP', s.take.map((/** @type {number} */ k, /** @type {number} */ i) => ({ s: i * s.grid, n: k, l: s.grid, v: 95 })), s.take.length * s.grid); } },
  ]); }
})();
