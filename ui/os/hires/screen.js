// STELLATE 88 system software: what every page shares. The page registry (with the old names redirected), the
// selection helpers, undo and redo (the kernel's), the transport's statechart driven against the engine, and small
// drawing helpers. The state is the store's (ui/os/core/state.js), the song the kernel's (ui/os/doc). Defines window.S88V.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, L = window.S88L, Doc = window.S88Doc, O = window.S88Ops, E = window.S88Edits, X = window.S88Transport;
const { U } = window.S88App.commonLo; // (os/app/common.js)
const V = window.S88V = /** @type {S88ScreenApi} */ (Object.create(window.S88App || {}));

V.go = (/** @type {string} */ key) => {
  if (key === 'perform') U.arrange.view = 1;
  key = V.ALIAS[key] || key; if (!V.page(key)) return;
  if (U.page !== key && U.mix) U.mix.smart = null; // (SMART MIX's report: for when you come back to MIX, not after)
  if (key !== 'notes') delete U.roll.editCell;
  U.page = key; K.menu = null;
  if (typeof location !== 'undefined' && location.hash !== '#' + key) try { history.replaceState(null, '', '#' + key); } catch (e) { /* file:// */ }
};
V.say = K.say;
Host.use({ go: key => V.go(key) }); // (the core opens a page through the host: HI-RES's tabs, LO-RES's go with them)

          // after a gesture: edits made in place become ops
K.onEdit = () => { Doc.sync(); Doc.seal(); };
 


// (V.INIT: the core's, os/app/song.js, read through)


// a header strip at the top of a page: a title with an icon, then controls laid out from the right
V.header = (/** @type {Rect} */ r, /** @type {string} */ title, /** @type {string | null | undefined} */ icon, /** @type {Colour | null | undefined} */ col) => {
  V.headerCol = col || 'g2';
  G.fill(r.x, r.y, r.w, 26, col || 'g2');
  G.fill(r.x, r.y + 26, r.w, 1, 'ink');
  if (icon) G.icon(icon, r.x + 8, r.y + 1, 'white', col ? 'white' : 'amber', 24);
  K.label('hdr:' + title, r.x + (icon ? 38 : 10), r.y + 13, 180, title, 'white', 'title');
  return { x: r.x, y: r.y + 32, w: r.w, h: r.h - 32 };
};


// (V.presetOps: the core's, os/app/common.js)


// (V.fxSlotOps, V.insertOps: the core's, os/app/song.js)
})();
