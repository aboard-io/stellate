// REMIX, as a room: the song's parts as buttons, and the moves held over them. What is played can be kept as the arrangement
// (ui/daw.js remix, launch, stopTake). Fills S88Rooms.made.remix.
(function () {
'use strict';
const { h, choice } = window.S88Plain, M = window.S88, C = window.S88C, msg = window.S88L10n.t;
const MOVES = window.S88L10n.table(() => [
  ['STUTTER', msg('remix-stutter'), msg('remix-stutter-about')],
  ['CHOPPER', msg('remix-chopper'), msg('remix-chopper-about')],
  ['REVERSE', msg('remix-reverse'), msg('remix-reverse-about')],
  ['SHUFFLE', msg('remix-shuffle'), msg('remix-shuffle-about')],
  ['HALF TIME', msg('remix-half-time'), msg('remix-half-time-about')],
  ['SCRATCH', msg('remix-scratch'), msg('remix-scratch-about')],
  ['FILTER DROP', msg('remix-filter-drop'), msg('remix-filter-drop-about')],
  ['BUILD', msg('remix-build'), msg('remix-build-about')],
  ['ECHO OUT', msg('remix-echo-out'), msg('remix-echo-out-about')],
  ['BRAKE', msg('remix-brake'), msg('remix-brake-about')],
  ['BACKSPIN', msg('remix-backspin'), msg('remix-backspin-about')],
  ['BREATH', msg('remix-breath'), msg('remix-breath-about')]
]);
/** moves held while the song plays */
function pads(g) {
  const { U, playing, say, nice, paint } = g;
  return [{ w: [6, 8, 99], tall: true, whole: true, el: h('div', { class: 'moves' }, MOVES.map(([m, n, about], i) => { let on = false; const b = h('button', { type: 'button', class: 'move', 'data-held': '', 'data-k': 'mv' + i, 'aria-label': msg('daw-hold-it-while-the-song-plays', { value: n, about }) }, n, h('small', null, about));
    const go = () => { if (on) return; if (!playing()) { say(msg('daw-play-the-song-then-hold-a')); return; } if (C.exec('remix.move', { move: m, on: true, ...(U.only && { t: U.t }) }) === false) return; on = true; b.classList.add('on'); }, end = () => { if (!on) return; on = false; b.classList.remove('on'); C.exec('remix.move', { on: false }); };
    b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); go(); }); b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } }); b.addEventListener('keyup', end); b.addEventListener('blur', end); return b; })) },
    { id: 'moveson', name: msg('daw-what-they-move'), sections: [{ w: [3, 3, 3], body: h('div', { class: 'g-list words' }, choice(msg('daw-moves-on'), [[false, msg('daw-everything')], [true, nice(M.song.tracks[U.t].name)]], !!U.only, v => { U.only = v; paint(); }), h('p', null, msg('daw-hold-a-move-while-the-song'))) }] }];
}

window.S88Rooms.made.remix = (el, g) => {
  const was = g.U.view, shut = g.U.shut, work = h('div', { class: 'fill r-parts' }), moves = h('div', { class: 'r-moves' }); g.U.view = 'remix'; g.U.shut = false; el.append(work, moves); g.D.lay(moves, pads(g));
  return { paint: () => work.replaceChildren(...[g.remix()].flat()), close: () => { if (g.U.rec) g.stopTake(); g.U.shut = shut; g.U.view = was === 'remix' ? 'arrange' : was; if (g.playing()) g.play(); g.U.live = null; } };
};
})();
