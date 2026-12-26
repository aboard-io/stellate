// The Handwriting room (docs/HANDWRITING.md), at #lab:handwriting/in. It has two halves: the Sheet, where music is drawn on
// lines (handwriting-sheet.js), and the Board, whose sound is the chalk's own (handwriting.js). A song with only a board opens on it.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
let half = null;
function stop() { half?.stop(); half = null; }
function mount(el, host, which) {
  const { S88: M, S88App: A, S88Chalk: K, S88Plain: P } = root;
  const at = which || (A.hand.boards(M.song).length && !K.drawn(M.song).some(t => K.of(M.song.tracks[t]).strokes.length) ? 'board' : 'sheet');
  const next = at === 'board' ? root.S88HandBoard : root.S88HandSheet;
  if (half && half !== next) stop();
  half = next;
  const seg = P.choice(msg('hand-halves'), [['sheet', msg('sheet-title')], ['board', msg('sheet-board')]], at, v => {
    mount(el, host, v);
    el.querySelector(`.pl-seg [data-half=${v}]`)?.focus({ preventScroll: true });
  });
  seg.classList.add('hs-halves');
  [...seg.children].forEach((b, i) => { b.dataset.half = ['sheet', 'board'][i]; b.title = msg(i ? 'sheet-board-tip' : 'sheet-title-tip'); });
  next.mount(el, host, seg);
}
root.S88Handwriting = { mount, stop };
})(window);
