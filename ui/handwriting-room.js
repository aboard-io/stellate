// The Handwriting room (docs/HANDWRITING.md), at #lab:handwriting/in — the unified Canvas interface.
// Chalk tracks, drum grids, and duplicable Pieces of Paper all live together on one zoomable musical canvas.
(function (root) {
'use strict';
let active = null;
function stop() { active?.stop(); active = null; }
function mount(el, host) {
  if (active && active !== root.S88HandSheet) stop();
  active = root.S88HandSheet;
  active.mount(el, host);
}
root.S88Handwriting = { mount, stop };
})(window);
