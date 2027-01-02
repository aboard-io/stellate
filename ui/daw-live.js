// THE SONG'S PARTS PLAYED BY HAND, AS THE PAGE HAS THEM: what plays and what comes are the graph's (ui/os/app/live.js, live.clip,
// live.scene, live.end, and live.record, which keeps what was played). ui/daw.js draws it as a grid of buttons (Remix), and a script
// has the same (tools/compose/live-desk.cjs). Defines window.S88DawLive.
(function () {
'use strict';
const A = window.S88App;

/** @param {{ U: any, playing: () => boolean, act: (id: string, args?: any) => any, paint: () => void }} g */
window.S88DawLive = g => {
  const { U } = g;
  /** @type {any} */ const X = window.S88State.U; // (that file is run when a set is played or shown: until then there is none)
  const now = () => X.live || null;
  const list = () => A.live.list(), state = (/** @type {number} */ t, /** @type {number} */ i) => A.live.state(t, i);
  /** how many bars are kept so far; null: nothing is */
  const kept = () => (X.live ? A.live.recording() : null);
  const launch = (/** @type {number} */ i) => { g.act('live.scene', { i }); g.paint(); };
  const clip = (/** @type {number} */ t, /** @type {number} */ i) => { g.act('live.clip', { t, i }); g.paint(); };
  const end = () => { g.act('live.end'); g.paint(); };
  /** kept from here on, or kept no more: then what was played is the arrangement, and that is what is shown */
  function record() {
    const was = kept(), before = window.S88.song.sections;
    g.act('live.record');
    if (was != null && window.S88.song.sections !== before) Object.assign(U, { view: 'arrange', tab: 'sound', k: 0 });
    g.paint();
  }
  return { list, now, launch, clip, end, state, record, kept };
};
})();
