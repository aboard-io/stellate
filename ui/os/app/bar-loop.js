// STELLATE 88 core: some bars of the song that go round while it plays (transport.loopBars, loopOff, loopTurn). They stay where they
// are while the loop is off. Once its last bar plays, the engine is told where to go on at the end of it, and does so to the sample.
(function () {
'use strict';
const M = window.S88, A = window.S88App, E = window.S88Edits;
const loop = { from: 0, to: 0, on: false };
let turned = false, was = -1;
const bars = () => Math.max(1, E.songBars(M.song));
/** the section the song stands in: what goes round when no bars were chosen */
function here() {
  const at = (M.transport?.posSteps || 0) / 16; let from = 0;
  for (const s of M.song.sections) { const to = from + s.bars * (s.repeat || 1); if (at < to) return { from, to }; from = to; }
  return { from: 0, to: 4 };
}
function range() {
  const end = bars();
  if (loop.to <= loop.from || loop.from >= end) Object.assign(loop, A.barLoop.part());
  return { from: loop.from, to: Math.min(end, loop.to) };
}
function turn() {
  const T = M.transport;
  if (!T?.playing || T.mode !== 'SONG' || A.barLoop.held()) { turned = false; was = -1; return; }
  const r = range(), bar = (T.posSteps || 0) / 16;
  if (bar < was - 0.25 || bar < r.to - 1 || bar >= r.to) turned = false;
  if (!turned && bar >= r.to - 1 && bar < r.to - 0.02) { turned = true; M.locate({ bar: r.from, at: r.to }); }
  was = bar;
}
A.barLoop = {
  on: () => loop.on, range,
  // (a page says which part is open on it, when it has a part going round of its own, and what shows the loop)
  part: here, held: () => false, told: () => {},
  set(r, on = true, forget = false) {
    if (forget) Object.assign(loop, { from: 0, to: 0 });
    if (r) Object.assign(loop, { from: Math.max(0, Math.round(r.from * 16) / 16), to: Math.max(1, Math.round(r.to * 16)) / 16, on }); else loop.on = false;
    turned = false; was = -1;
    M.statusTo[loop.on ? 'add' : 'delete'](turn);
    A.barLoop.told();
  },
};
})();
