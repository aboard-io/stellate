// STELLATE 88 core: THE SYNTHBOOK's commands. It is in the song as song.labs.synthbook; what can be done to it is
// ui/os/core/lab-synthbook.js, its sound ui/os/core/rack-player.js: each page's rack, on a track. No drawing: ui/synthbook.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, C = window.S88C, A = /** @type {any} */ (window.S88App), Store = W.S88LabStore, Lab = W.S88SynthbookLab; if (!Lab) return;
/** @typedef {() => number} Rnd */
const P = W.S88RackPlayer.of('synthbook'), n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), st = () => Store.state('synthbook'), can = () => Lab.track(true) >= 0 || A.labTrack(null, 1) >= 0, NO = 'It needs a track that takes an instrument', sound = ['micro', 'tables', 'tracks', 'bpm'];
// (a drum track is a kit's to take, or the page's own to give back)
const where = (/** @type {any} */ a) => { const at = Lab.track(true), tr = M.song.tracks[a.t]; return a.t == null ? (at >= 0 ? at : A.labTrack(null, 1)) : tr && tr.mode === 3 && (Lab.kit() || Lab.pageAt(M.song, a.t)) ? a.t : A.labTrack(a.t, 1); };
const on = async () => Lab.track() >= 0 || (await C.exec('synthbook.keep', {}), Lab.track() >= 0);
// ---------------------------------------------------------------- the mono of 1970 (ui/mono3.js), whose drawing is kept as song.labs.mono3
/** its knobs, each 0 to 1 in the drawing: the rack's node, and what the node is set to (ui/spl/racks/mono3.spl) @type {Record<string, [string, (v: number) => number]>} */
const MONO = { tune: ['i_tune', v => (v - 0.5) * 4], glide: ['i_glide', v => v], modMix: ['i_mod_mix', v => v], cutoff: ['i_cutoff', v => 27.5 * 1024 ** v], emphasis: ['i_emphasis', v => v], contourAmt: ['i_contour', v => v],
  fAtk: ['i_attack', v => 0.001 * 9000 ** v], fDec: ['i_decay', v => 0.004 * 7500 ** v], fSus: ['i_sustain', v => v], aAtk: ['i_loud_attack', v => 0.001 * 14000 ** v], aDec: ['i_loud_decay', v => 0.004 * 7500 ** v], aSus: ['i_loud_sustain', v => v], volume: ['i_volume', v => v],
  'mix.osc1': ['i_vol1', v => v], 'mix.osc2': ['i_vol2', v => v], 'mix.osc3': ['i_vol3', v => v], 'mix.noise': ['i_noise', v => v], 'mix.ext': ['i_feedback', v => v], 'osc.1.freq': ['i_freq2', v => (v - 0.5) * 15], 'osc.2.freq': ['i_freq3', v => (v - 0.5) * 15] };
for (const i of [0, 1, 2]) { MONO[`osc.${i}.range`] = ['i_range' + (i + 1), v => Math.round(v * 5)]; MONO[`osc.${i}.wave`] = ['i_wave' + (i + 1), v => Math.round(v * 5)]; }
A.MONO_KNOBS = MONO;
const monoNo = (/** @type {any} */ c, /** @type {any} */ a) => { const k = Object.keys(a.set || {}), bad = k.find(q => !Object.hasOwn(MONO, q) || !(a.set[q] >= 0 && a.set[q] <= 1)); return !k.length ? 'Name some knobs and where each stands, 0 to 1' : bad ? (Object.hasOwn(MONO, bad) ? bad + ' goes from 0 to 1' : `There is no knob ${bad}. There is ${Object.keys(MONO).join(', ')}`) : a.t != null && !W.S88Racks.rackAt(c.s, a.t) ? 'That track plays no rack' : ''; };
C.defs('synthbook', [
  { id: 'synthbook.mono', args: { set: 'obj', t: 'int?', off: 'list?' }, label: () => W.S88L10n.t('plot-mono3'), noIcon: 'drawn', tip: 'Turn knobs of the three oscillator mono: in its drawing, and on the rack of track t when one plays it. off: those whose switch is off, which the rack has at 0', writes: ['labs', 'micro', 'tables', 'tracks'],
    examples: [{ say: 'The filter half open', args: { set: { cutoff: 0.5 } } }, { say: 'The same, on the rack of track 2', args: { set: { cutoff: 0.5, emphasis: 0.3 }, t: 1 } }], needs: () => null, when: (/** @type {any} */ c, /** @type {any} */ a) => !monoNo(c, a), whyNot: monoNo, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ set: { [Object.keys(MONO)[n(r, 20)] || 'tune']: r() } }),
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const ops = Store.opsTo('mono3', { ...c.s.labs?.mono3, ...a.set }); if (a.t == null) return ops; const g = c.s.micro[W.S88Racks.rackAt(c.s, a.t).design].graph, at = { ...c, t: a.t, tr: c.s.tracks[a.t] };
      const knobs = Object.entries(a.set).flatMap(([k, v]) => { const [node, to] = /** @type {[string, (v: number) => number]} */ (MONO[k]); return g.nodes.some((/** @type {any} */ q) => q.id.toLowerCase().endsWith(node)) ? [{ node, name: 'v', value: (a.off || []).includes(k) ? 0 : to(/** @type {number} */ (v)) }] : []; });
      const more = knobs.length ? A.rackKnobs(at, knobs, { quick: true }) : []; return more ? ops.concat(more) : ops; } },
]);
A.labCommands('synthbook', { what: 'the Synthbook', writes: ['labs', ...sound] }, [
  { id: 'synthbook.open', act: 'open', args: { value: 'any?' }, label: 'PAGE', noIcon: 'a list', tip: 'Turn to a page by its name or number: an instrument from 1920 to 1990', choices: () => Lab.PAGES.map((/** @type {any} */ p) => ({ label: p.num + '. ' + p.title, value: p.id })), get: () => st().page, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: Lab.PAGES[n(r, Lab.PAGES.length)].id }) },
  { id: 'synthbook.reset', act: 'reset', args: {}, label: 'AS DRAWN', icon: 'init', tip: 'The controls of this page as the drawing begins' },
  { id: 'synthbook.keep', outside: 'it keeps something on this computer', args: { t: 'int?', riff: 'bool?' }, label: 'PUT ON A TRACK', icon: 'down', tip: 'The page as a track\'s instrument, set as the drawing is; with riff, its tune as a new pattern there too', writes: sound, when: (/** @type {any} */ _c, /** @type {any} */ a) => where(a) >= 0, whyNot: 'No such track, or it is an audio track', gen: () => ({ t: 1 }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => { const t = where(a), ops = Lab.mount(M.song, t, await P.build()), q = Lab.tune(); if (!ops.length) { window.S88Host.say('The song has all the designs it can hold'); return []; } return a.riff ? ops.concat(A.labNotes(t, Lab.rack().name, q.notes, q.len)) : ops; } },
  { id: 'synthbook.play', outside: 'it waits for a book to come', args: {}, label: 'POWER', noIcon: 'a switch', tip: 'Switch the page on: it plays its riff round and round, or its steps. Its rack goes on a track first, if it is on none', on: () => P.on, when: can, whyNot: NO, writes: sound, gen: () => ({}), run: async () => { if (await on()) await P.play(); return null; } },
  { id: 'synthbook.stop', args: {}, label: 'POWER OFF', noIcon: 'a switch', tip: 'Switch the page off', when: () => P.on, whyNot: 'It is off', writes: [], gen: () => ({}), run: () => { P.stop(); return null; } },
  { id: 'synthbook.note', outside: 'it waits for a book to come', args: { value: 'int', vel: 'int?' }, label: 'KEY', noIcon: 'a key', tip: 'Hold a key of the page, in place of the last', when: (/** @type {any} */ _c, /** @type {any} */ a) => can() && a.value >= 0 && a.value <= 127, whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (can() ? a.value + ' is not a note' : NO), writes: sound, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: 48 + n(r, 24) }), run: async (/** @type {any} */ _c, /** @type {any} */ a) => { if (await on()) await P.play(a.value, Math.max(1, Math.min(127, a.vel || 108))); return null; } },
]);
})();
