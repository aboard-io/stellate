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


// The header at the top of every page (docs/HIG.md 5): the page's icon and name, then what it is given, laid out
// here and nowhere else. V.header(r, title, icon, o): o a colour (the old way: the strip's), or
//   col      the strip's colour: the selected track's on a page about a track, grey (g2) on one about the song
//   back     the page this one came from (a page with no tab of its own): a button back to it, before the name
//   views    the page's views, as tabs after the name: [{ cmd, args, label, icon, on, id }]
//   actions  the page's few actions, from the right in the order given: [{ id, cmd, args, label, icon, w, ... }]
//            (K.button's options; { menu: [...items] } makes it a menu button). At most five are drawn; those that
//            do not fit, and any past five, go under MORE in the same order (`more`: its name there).
// Returns the page's rect under the strip, with hx and hw: the strip's free span between the views and the actions.
const HDR = 26, HB = 18;
V.header = (/** @type {Rect} */ r, /** @type {string} */ title, /** @type {string | null | undefined} */ icon, /** @type {any} */ o) => {
  if (o == null || typeof o === 'string') o = { col: o };
  const col = o.col;
  const sm = G.look === 'smooth';
  V.headerCol = col || 'g2';
  if (sm) {
    G.fill(r.x, r.y, r.w, HDR, 'mPanel');
    if (col && col !== 'g2' && col !== 'g3') G.fill(r.x, r.y, 4, HDR, col);
    G.fill(r.x, r.y + HDR, r.w, 1, 'mBorder');
  } else {
    G.fill(r.x, r.y, r.w, HDR, col || 'g2');
    G.fill(r.x, r.y + HDR, r.w, 1, 'ink');
  }
  const by = r.y + (HDR - HB) / 2;
  let x = r.x;
  if (o.back) { K.button('hdr.back', x + 4, by, 22, HB, { cmd: 'go.' + o.back, label: '', tip: 'Back to ' + String((V.page(o.back) || {}).name || o.back) }); x += 24; }
  const icoAcc = sm ? (col && col !== 'g2' ? col : 'mAccent') : (col ? 'white' : 'amber');
  if (icon) G.icon(icon, x + 8, r.y + 1, sm ? 'mInk' : 'white', icoAcc, 24);
  const tx = x + (icon ? 38 : 10), tw = Math.min(180, Math.ceil(G.tw(title, 'title')));
  K.label('hdr:' + title, tx, r.y + 13, 180, title, sm ? 'mInk' : 'white', 'title');
  x = tx + tw + 12;
  const iconOf = (/** @type {any} */ a) => a.icon !== undefined ? a.icon : (a.cmd && window.S88C.get(a.cmd) ? window.S88C.buttonOpts(a.cmd, a.args).icon || null : null);
  const labelOf = (/** @type {any} */ a) => a.label != null ? String(a.label) : (a.cmd && window.S88C.get(a.cmd) ? String(window.S88C.buttonOpts(a.cmd, a.args).label || '') : '');
  if (o.views && o.views.length) {
    const vHas = o.views.some((/** @type {any} */ v) => !!iconOf(v)), vNo = o.views.some((/** @type {any} */ v) => !iconOf(v));
    const vDrop = vHas && vNo;
    const items = o.views.map((/** @type {any} */ v) => {
      const ic = vDrop ? null : iconOf(v);
      return Object.assign({}, v, vDrop ? { icon: null } : {}, { w: v.w || Math.ceil(G.tw(labelOf(v), 'ui')) + (ic ? 30 : 16) });
    }), total = items.reduce((/** @type {number} */ a, /** @type {any} */ v) => a + v.w + 2, -2);
    K.tabs('hdr.views', x, by, total, HB, items, { col: o.viewCol || (sm ? (col && col !== 'g2' ? col : 'mAccent') : 'amber'), ink: 'ink' });
    x += total + 12;
  }
  // the actions, from the right; what does not fit, and any past five, under MORE
  // Uniform-set rule: labeled header actions either all carry icons (including MORE) or none do.
  const rawActs = /** @type {any[]} */ ((o.actions || []).filter(Boolean));
  const labeledActs = rawActs.filter(a => labelOf(a) !== '');
  const aHas = labeledActs.some(a => !!iconOf(a)), aNo = labeledActs.some(a => !iconOf(a));
  const aDrop = aHas && aNo;
  const acts = aDrop ? rawActs.map(a => labelOf(a) !== '' ? Object.assign({}, a, { icon: null }) : a) : rawActs;
  const moreIcon = aHas && !aDrop ? 'more16' : null;
  const wOf = (/** @type {any} */ a) => a.w || (a.label === '' ? 24 : Math.ceil(G.tw(labelOf(a), 'ui')) + (!iconOf(a) ? 14 : 30));
  let shown = acts.slice(0, 5), room = r.x + r.w - 8 - x;
  const moreW = moreIcon ? 70 : 60;
  const need = (/** @type {any[]} */ l) => l.reduce((/** @type {number} */ n, /** @type {any} */ a) => n + wOf(a) + 4, 0) + (l.length < acts.length ? moreW + 4 : 0);
  while (shown.length && need(shown) > room) shown = shown.slice(0, -1);
  const rest = acts.slice(shown.length);
  let ax = r.x + r.w - 8;
  if (rest.length) { ax -= moreW; K.menuButton('hdr.more', ax, by, moreW, HB, { cmd: 'menu.more', label: 'MORE', icon: moreIcon, menuW: 200, items: () => rest.flatMap((/** @type {any} */ a) => a.menu ? (typeof a.menu === 'function' ? a.menu() : a.menu) : [a.cmd ? Object.assign({ cmd: a.cmd, args: a.args }, a.more != null ? { label: a.more } : {}) : a]) }); ax -= 4; }
  for (const a of shown.slice().reverse()) {
    const w = wOf(a); ax -= w;
    const id = a.id || 'hdr.' + (a.cmd || a.label);
    if (a.menu) K.menuButton(id, ax, by, w, HB, Object.assign({}, a, { items: a.menu, menu: undefined, id: undefined, w: undefined }));
    else K.button(id, ax, by, w, HB, Object.assign({}, a, { id: undefined, w: undefined }));
    ax -= 4;
  }
  return { x: r.x, y: r.y + HDR + 6, w: r.w, h: r.h - HDR - 6, hx: x, hw: Math.max(0, ax - x) };
};
K.shellHook = V.header;


// (V.presetOps: the core's, os/app/common.js)


// (V.fxSlotOps, V.insertOps: the core's, os/app/song.js)
})();
