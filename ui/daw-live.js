// THE SONG'S PARTS PLAYED BY HAND, AS THE PAGE HAS THEM: what plays and what comes are the graph's (ui/os/app/live.js, live.clip,
// live.scene and live.end), and here is what was played, kept bar by bar. ui/daw.js draws it as a grid of buttons (Remix), and a script
// has the same (tools/compose/live-desk.cjs). U.rec = { bars, from }. Defines window.S88DawLive.
(function () {
'use strict';
const A = window.S88App;

/** @param {{ U: any, playing: () => boolean, act: (id: string, args?: any) => any, paint: () => void }} g */
window.S88DawLive = g => {
  const { U } = g;
  // (that file is run when a set is played or shown: until then there is none)
  const now = () => /** @type {any} */ (window.S88State.U).live || null, clear = () => { if (now()) A.live.clear(); };
  const list = () => A.live.list(), sounds = (/** @type {number | undefined} */ bar) => A.live.sounds(bar), state = (/** @type {number} */ t, /** @type {number} */ i) => A.live.state(t, i);
  const launch = (/** @type {number} */ i) => { g.act('live.scene', { i }); g.paint(); };
  const clip = (/** @type {number} */ t, /** @type {number} */ i) => { g.act('live.clip', { t, i }); g.paint(); };
  const end = () => { g.act('live.end'); g.paint(); };
  /** the bar has come: is there something to draw? */
  const tick = () => !!now() && A.live.tick();
  /** what is heard in each bar is kept, from the bar it was asked for in @param {number} bar */
  function keep(bar) {
    if (!U.rec) return;
    const n = Math.floor(bar);
    if (U.rec.from == null) U.rec.from = n;
    while (U.rec.bars.length <= n - U.rec.from) U.rec.bars.push(sounds(bar));
    U.rec.bars[n - U.rec.from] = sounds(bar);
  }
  /** what is played from now on is kept, and something plays */
  function record() { U.rec = { bars: [], from: null }; if (!g.playing()) launch(list()[0]); g.paint(); }
  /** the end of it: the bars that were kept, without the empty ones at the end. null: too few to be anything */
  function take() {
    const bars = U.rec?.bars || []; U.rec = null;
    while (bars.length && bars.at(-1).every((/** @type {number} */ p) => p < 0)) bars.pop();
    return bars.length > 1 ? bars : null;
  }
  return { list, now, launch, clip, end, tick, sounds, state, clear, keep, record, take };
};
})();
