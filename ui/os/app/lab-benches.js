// STELLATE 88 core: the commands of THE RADIOPHONIC BENCH, THE CHORD HARP and THE GRAPHICAL SOUND bench. They are in the song as
// song.labs.radiophonic, chordHarp and graphical; what can be done to them, and how they sound, is ui/os/core/lab-benches.js. No
// drawing: the pages are ui/sound-workshops.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, A = /** @type {any} */ (window.S88App), Store = W.S88LabStore, B = W.S88LabBenches, Takes = W.S88LabTakes, F = A.labFilm; if (!B) return;
/** @typedef {() => number} Rnd */
const n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), MUTE = S88L10n.t('ui-lab-benches-it-is-heard-in-a-browser-notice'), FULL = ['tracks'];
const okTrack = (/** @type {any} */ c, /** @type {any} */ a) => A.labTrack(a.t, c.t);
// ---------------------------------------------------------------- the Radiophonic Bench
{ const st = () => Store.state('radiophonic'), one = (/** @type {any} */ a) => (a.deck == null ? undefined : a.deck - 1), no = (/** @type {any} */ a) => (a.deck != null && !(a.deck >= 1 && a.deck <= 3) ? S88L10n.t('ui-lab-benches-the-decks-are-1-to-3-notice') : B.mix(st(), one(a)).no);
  A.labCommands('radiophonic', { what: 'the Radiophonic Bench' }, [
    { id: 'radiophonic.play', args: { deck: 'int?' }, copyKeys: 'lt', icon: 'play', writes: [], when: (/** @type {any} */ _c, /** @type {any} */ a) => B.player.can() && !no(a), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (B.player.can() ? no(a) : MUTE), gen: () => ({}), run: (/** @type {any} */ _c, /** @type {any} */ a) => { B.player.stop(); B.player.play(B.mix(st(), one(a)).data); return null; } },
    { id: 'radiophonic.stop', args: {}, copyKeys: 'ltw', icon: 'stop', writes: [], when: () => B.player.playing(), gen: () => ({}), run: () => { B.player.stop(); return null; } },
    { id: 'radiophonic.keep', args: { name: 'str?' }, copyKeys: 'lt', icon: 'save', writes: [], when: () => !no({}), whyNot: () => no({}), gen: () => ({ name: 'Cue' }), run: (/** @type {any} */ _c, /** @type {any} */ a) => { const d = B.mix(st()).data, t = Takes.keep((String(a.name || '').trim().slice(0, 36) || 'Workshop') + ' · ' + (d.length / 48000).toFixed(2) + ' s', d); window.S88Host.say(S88L10n.t('ui-lab-benches-kept-name-notice', { name: String(t.name) })); return null; } },
    { id: 'radiophonic.wav', args: {}, copyKeys: 'lt', icon: 'save', writes: [], when: () => !!Store.screen('wav') && !no({}), whyNot: () => (Store.screen('wav') ? no({}) : S88L10n.t('command-radiophonic-wav-why-1')), gen: () => ({}), run: () => { Store.screen('wav')(S88L10n.t('ui-lab-benches-radiophonic-cue-notice'), B.mix(st()).data); return null; } },
  ]); }
// ---------------------------------------------------------------- the Chord Harp
{ const st = () => Store.state('chordHarp'), strings = (/** @type {any} */ c, /** @type {number[]} */ list) => { const t = okTrack(c, {}); if (t < 0) return; try { if (M.start) M.start(); for (const k of list) { M.noteOn(t, k, 95); setTimeout(() => M.noteOff(t, k), 600); } } catch (e) { /* (no sound here) */ } };
  const act = (/** @type {string} */ name) => (/** @type {any} */ c, /** @type {any} */ a) => { strings(c, name === 'pluck' ? [B.pitch(st(), a.value - 1)] : Array.from({ length: Math.abs(a.to - a.from) + 1 }, (_, i) => B.pitch(st(), Math.min(a.from, a.to) - 1 + i))); return Store.ops('chordHarp', name, a).ops; };
  A.labCommands('chordHarp', { what: 'the Chord Harp' }, [
    { id: 'chordHarp.pluck', act: 'pluck', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a string', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: 1 + n(r, 16) }), run: act('pluck') },
    { id: 'chordHarp.sweep', act: 'sweep', args: { from: 'int', to: 'int' }, copyKeys: 'lt', noIcon: 'a hand across the strings', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ from: 1 + n(r, 16), to: 1 + n(r, 16) }), run: act('sweep') },
    { id: 'chordHarp.erase', act: 'erase', args: {}, label: S88L10n.t('ui-lab-benches-clear-take-label'), icon: 'trash', tip: S88L10n.t('ui-lab-benches-the-take-begun-again-tip'), needs: () => ['chordHarp.pluck', { value: 1 }], gen: () => (st().take.length ? {} : null) },
    { id: 'chordHarp.strum', args: {}, copyKeys: 'ltw', icon: 'play', writes: [], when: (/** @type {any} */ c) => okTrack(c, {}) >= 0, gen: () => ({}), run: (/** @type {any} */ c) => { strings(c, [0, 1, 2, 3].map(i => B.pitch(st(), i))); return null; } },
    { id: 'chordHarp.keep', args: { t: 'int?' }, copyKeys: 'lt', icon: 'noteKeep', writes: FULL, when: (/** @type {any} */ c, /** @type {any} */ a) => st().take.length > 0 && okTrack(c, a) >= 0, whyNot: () => (st().take.length ? S88L10n.t('command-chord-harp-keep-why-1') : S88L10n.t('command-chord-harp-keep-why-2')), needs: () => ['chordHarp.sweep', { from: 1, to: 8 }], gen: () => (st().take.length ? {} : null),
      run: (/** @type {any} */ c, /** @type {any} */ a) => { const s = st(); return A.labNotes(okTrack(c, a), 'CHORD HARP', s.take.map((/** @type {number} */ k, /** @type {number} */ i) => ({ s: i * s.grid, n: k, l: s.grid, v: 95 })), s.take.length * s.grid); } },
  ]); }
// ---------------------------------------------------------------- the picture that is heard
{ const st = () => Store.state('graphical'), any = () => B.notes(st()).length > 0;
  A.labCommands('graphical', { what: 'the Graphical Sound bench' }, [
    { id: 'graphical.cell', act: 'cell', args: { step: 'int', row: 'int', on: 'bool?' }, label: S88L10n.t('ui-lab-benches-draw-label'), icon: 'pencil', tip: S88L10n.t('ui-lab-benches-a-mark-on-the-picture-or-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ step: 1 + n(r, 32), row: 1 + n(r, 16) }) },
    { id: 'graphical.rhythmicon', act: 'rhythmicon', args: {}, label: S88L10n.t('ui-lab-benches-rhythmicon-label'), noIcon: 'a word', tip: S88L10n.t('ui-lab-benches-eight-harmonics-each-beating-as-many-tip') },
    { id: 'graphical.wipe', act: 'wipe', args: {}, label: S88L10n.t('ui-lab-benches-clear-label'), icon: 'trash', tip: S88L10n.t('ui-lab-benches-every-mark-off-the-picture-tip'), gen: () => (any() ? {} : null), needs: () => ['graphical.cell', { step: 1, row: 1, on: true }] },
    { id: 'graphical.play', args: {}, copyKeys: 'lt', icon: 'play', on: () => B.beat.on, writes: [], when: () => B.player.can(), whyNot: MUTE, gen: () => ({}), run: () => { B.beat.start(); return null; } },
    { id: 'graphical.stop', args: {}, copyKeys: 'ltw', icon: 'stop', writes: [], when: () => B.beat.on, gen: () => ({}), run: () => { B.beat.stop(); return null; } },
    { id: 'graphical.keep', args: { t: 'int?' }, copyKeys: 'lt', icon: 'noteKeep', writes: FULL, when: (/** @type {any} */ c, /** @type {any} */ a) => any() && okTrack(c, a) >= 0, whyNot: () => (any() ? S88L10n.t('command-graphical-keep-why-1') : S88L10n.t('command-graphical-keep-why-2')), needs: () => ['graphical.cell', { step: 1, row: 1, on: true }], gen: () => (any() ? {} : null), run: (/** @type {any} */ c, /** @type {any} */ a) => A.labNotes(okTrack(c, a), 'GRAPHICAL', B.notes(st()), 32) },
    { id: 'graphical.discs', args: { to: 'int?', t: 'int?' }, copyKeys: 'lt', icon: 'pVid', writes: F.writes, when: (/** @type {any} */ c, /** @type {any} */ a) => !!Store.screen('discs') && (a.to == null || (a.to >= 1 && a.to <= F.count())) && okTrack(c, a) >= 0, whyNot: () => (Store.screen('discs') ? F.SCENE : F.SCREEN), gen: () => ({}), run: (/** @type {any} */ c, /** @type {any} */ a) => F.add((a.to || 1) - 1, Store.screen('discs')(st(), okTrack(c, a))) },
  ]); }
})();
