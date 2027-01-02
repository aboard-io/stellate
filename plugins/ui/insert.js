// SPDX-License-Identifier: MIT
// What the app's faces of effects look for around them, in a plug-in: its one track, the host's clock, and the levels the shell measured.
// A page of one effect (lab.js) and the board of fifteen (grid.js) both stand on it.
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow} */
function ready(w) { return 'S88FxFace' in w; }
if (!ready(win)) throw Error('Missing S88FxFace');
const W = win, M = W.S88;
// a join's level and split can move by themselves: the wave of that is drawn with the app's own LFO
W.S88Plain.lfo = { model: M, points: W.S88D.lfoPoints };
let blocks = 0, lastBlock = -Infinity, rate = 48000;
/** @type {PlugInsertCommands} */
let orders = { exec: () => false, can: () => false, whyNot: () => '' };
W.S88C = { exec: (id, args) => orders.exec(id, args || {}), can: (id, args) => orders.can(id, args || {}), whyNot: (id, args) => orders.whyNot(id || '', args || {}) };
W.S88PluginInsert = {
  commands(o) { orders = o; },
  measures: () => ({ measuring: () => performance.now() - lastBlock < 300 }),
  /** the shell's readings, 30 times a second: a row for each effect, as the app's engine gives them */
  measured(o, rows, pictures) {
    if (o.blocks && o.blocks !== blocks) { blocks = o.blocks; lastBlock = performance.now(); }
    rate = o.rate || rate;
    if (!rows.length) return;
    M.status = { mix: { insertNow: rows, ...(pictures && { loopPictures: pictures }) } };
    M.transport = { playing: o.playing, pos16: o.pos };
    M.song.bpm = o.bpm;
    if (o.bar) M.song.meter = { num: o.bar, den: 16 };
    W.S88Frames.stir();
  },
  setup(page, say) {
    M.sampleRate = () => rate;
    M.call = (cmd, ...args) => cmd === 'insertListen' && page.ask('listen', args[3]);
    M.start = () => {};
    // The single insert uses the shell's preset menu. Only the studio has
    // a second preview engine, a song recording shelf or a track budget.
    M.dspLoad = () => ({ fits: [] });
    W.S88App = {
      playing: () => !!M.transport?.playing,
      // (the host's own side chain is the one thing that an effect here can hear)
      keyChoices: () => [{ label: 'ITSELF', key: -1, keyPad: -1 }], keyIndex: () => 0, hasKey: () => false,
      sung: { pitches(song, _tr, { to }) {
        const scale = M.scaleSteps(song.scale) || M.SCALES.MAJOR;
        return Array.from({ length: 128 }, (_, n) => n).filter(n => to === 'semitone' || scale.includes(n % 12));
      } }
    };
    const g = { U: { t: 0 }, color: () => page.about.accent, nice: (/** @type {string} */ s) => s, say };
    W.S88Surface = { page: { g: { ...g, movers: { drag: W.S88ModDrag(g) } } } };
    /** @type {WeakMap<Node, () => void>} */
    const waves = new WeakMap();
    W.S88ModLive = { each(node, draw) {
      waves.get(node)?.();
      if (!draw) { waves.delete(node); return; }
      waves.set(node, W.S88Frames.on(node, now => {
        if (page.about.insert === 'LOOPLAB' && !M.transport?.playing) return false;
        draw(now); return true;
      }));
    } };
  }
};
})(window);
