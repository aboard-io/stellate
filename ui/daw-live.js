// THE SONG'S PARTS PLAYED BY HAND, WITH NO PAGE: which clip each sound plays, what comes at the next bar, and what was played, kept
// bar by bar. ui/daw.js draws it as a grid of buttons (Remix), and a script has the same (tools/compose/live-desk.cjs).
// U.live = { scene, pats: the pattern of each track, at: the scene it was pressed in, due: the bar it begins, was: what plays till then };
// U.rec = { bars, from }. Defines window.S88DawLive.
(function () {
'use strict';
const M = window.S88, C = window.S88C, E = window.S88Edits, S = () => M.song;

/** @param {{ U: any, playing: () => boolean, barNow: () => number, goRound: (i: number) => number, act: (id: string, args?: any) => any, paint: () => void }} g */
window.S88DawLive = g => {
  const { U } = g;
  /** the scenes that the song plays, each once, as they come in it */
  const list = () => [...new Set(S().sections.map(x => E.sceneIndex(S(), x.scene)))].filter(i => i >= 0);
  function launch(i) {
    const s = S();
    if (!s.scenes[i]) return;
    const was = g.playing() ? U.live : null, due = g.goRound(i);
    U.live = { scene: i, pats: s.tracks.map((_, t) => s.scenes[i].pats[t] ?? -1), at: s.tracks.map(() => i), due, was };
    g.paint();
  }
  function clip(t, p, i) {
    if (!g.playing() || !U.live) { launch(i); return; }
    const pats = U.live.pats.slice(), from = U.live.at.slice();
    pats[t] = p; from[t] = i;
    C.exec('pattern.queue', { t, value: p, light: true });
    if (S().tracks[t].mute) g.act('track.mute', { t });
    U.live = { scene: -1, pats, at: from, due: Math.floor(g.barNow()) + 1, was: U.live };
    g.paint();
  }
  /** the pattern that each track is heard to play now. -1: none */
  const sounds = () => { const l = U.live && g.barNow() < U.live.due && U.live.was ? U.live.was : U.live; return S().tracks.map((tr, t) => !l || tr.mute ? -1 : l.pats[t]); };
  /** what is heard in each bar is kept, from the bar it was asked for in @param {number} bar */
  function keep(bar) {
    if (!U.rec) return;
    const n = Math.floor(bar);
    if (U.rec.from == null) U.rec.from = n;
    while (U.rec.bars.length <= n - U.rec.from) U.rec.bars.push(sounds());
    U.rec.bars[n - U.rec.from] = sounds();
  }
  /** what is played from now on is kept, and something plays */
  function record() { U.rec = { bars: [], from: null }; if (!g.playing()) launch(list()[0]); g.paint(); }
  /** the end of it: the bars that were kept. null: too few to be anything */
  function take() { const r = U.rec; U.rec = null; return r && r.bars.length > 1 ? r.bars : null; }
  return { list, launch, clip, sounds, keep, record, take };
};
})();
