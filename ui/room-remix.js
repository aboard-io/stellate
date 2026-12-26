// REMIX, as a room: the song's parts as buttons, and the moves held over them. What is played can be kept as the arrangement
// (ui/daw.js remix, launch, stopTake). Fills S88Rooms.made.remix.
(function () {
'use strict';
const { h } = window.S88Plain;
window.S88Rooms.made.remix = (el, g) => {
  const was = g.U.view, shut = g.U.shut, work = h('div', { class: 'fill r-parts' }), moves = h('div', { class: 'r-moves' }); g.U.view = 'remix'; g.U.shut = false; el.append(work, moves); g.D.lay(moves, g.moves1());
  return { paint: () => work.replaceChildren(...[g.remix()].flat()), close: () => { if (g.U.rec) g.stopTake(); g.U.shut = shut; g.U.view = was === 'remix' ? 'arrange' : was; if (g.playing()) g.play(); g.U.live = null; } };
};
})();
