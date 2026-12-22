// STELLATE 88 system software: LO-RES's widgets (spec 13.6, 13.7). The toolkit's own controls (ui/os/toolkit/kit.js) at a
// finger's size, and what a phone needs that a mouse does not: a list that scrolls under a finger (with momentum, and
// whole rows when it settles), a page built from rows of controls bound to commands (LO.form), the number pad and the
// keyboard (a value or a name typed with taps, no hardware keyboard needed), the menu as a full-screen list. Every
// control names a command, as HI-RES's do. Loaded before lo-frame.js; defines V.lo's widgets.
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C;
const clamp = K.clamp;
const LO = /** @type {S88LoRes} */ (V.lo = V.lo || /** @type {S88LoRes} */ ({}));
LO.EXCLUDE = LO.EXCLUDE || {}; LO.FEATURES = LO.FEATURES || {}; // (a page's file may add to them: lo-parity.js)
LO.MIN = 26; // the smallest target, logical px on its short side (a 44 pt finger at x5)
LO.ROW = 26; // a row of controls
/** @type {any} */ (LO).TALL = 34; // a row whose numbers are read at a glance (LO.num draws its value large): the one other height
LO.GAP = 2;

// ======================================================================= buttons, numbers, bars
// a button (K.button, its label in Silkscreen 8)
LO.btn = (id, x, y, w, h, o) => K.button(id, x, y, w, h, Object.assign({ font: 'small', iconSize: o.icon && /16$/.test(o.icon) ? 16 : 12 }, o));
// columns as wide as their words ask: needs[i] px each, what is left over shared out equally (when there is not the
// room for every need, each gives up the same share). [[x, w], ...] as K.cols gives
LO.fitCols = (x, w, needs, gap = 2) => {
  const n = needs.length, room = w - gap * (n - 1), spare = (room - needs.reduce((a, q) => a + q, 0)) / n, out = /** @type {[number, number][]} */ ([]);
  let acc = 0, cx = x;
  needs.forEach((q, i) => { acc += q + spare; const x1 = i === n - 1 ? x + w : x + Math.round(acc) + gap * i; out.push([cx, x1 - cx]); cx = x1 + gap; });
  return out;
};
// a name in a box too narrow for it. There is not the room to spend a letter on …, so it is cut to the letters that
// fit: LO.cut(s, w). LO.short: the whole name where it fits, else its first word, cut. LO.name2 draws it on two lines,
// its first word over the rest (CLOSED HAT on a drum pad: CLOSE over HAT); cy is the middle of the first line, and a
// name of one word leaves the second empty. A drum pad's name is its sound's, and the tip has it whole
LO.cut = (s0, w, f = 'small') => { let s = String(s0); while (s.length > 1 && G.tw(s, f) > w) s = s.slice(0, -1); return s.trim(); };
LO.short = (s0, w, f = 'small') => { const s = String(s0); return G.tw(s, f) <= w ? s : LO.cut(s.split(' ')[0], w, f); };
LO.name2 = (id, x, cy, w, s0, c, o = {}) => {
  const s = String(s0), sp = s.indexOf(' '), one = sp < 0 || o.one, a = LO.cut(one ? s : s.slice(0, sp), w), b = one ? '' : LO.cut(s.slice(sp + 1), w);
  K.label(id, x, cy, w, a, c, 'small', 'center');
  if (b) K.label(id + '.2', x, cy + 11, w, b, c, 'small', 'center');
};
// Keep the sound name above its picture. An unfamiliar sample uses both
// lines for its name. A mute replaces the picture without hiding the name.
LO.padCaption=(id,x,y,w,h,tr,k,ink,mark)=>{
  const {label,icon}=V.drumFace(tr,k), glyph=mark || icon;
  const mid=Math.floor(y+h/2);
  if (!glyph) return LO.name2(id,x+1,mid-6,w-2,label,ink);
  const size=12; // (12 for one dot a pixel, 24 for two: no icon is drawn any larger)
  const top=mid-Math.floor((size+9)/2);
  K.elide(id,x+1,top+4,w-2,label,ink,'small','center');
  G.icon(glyph,x+Math.floor((w-size)/2),top+9,ink,null,size);
};
// a heading in a page: the name large
LO.title = (x, y, w, s, c = 'ink') => K.elide('lo.h:' + s, x, y, w, s, c, 'title');
// a caption over a group of rows, ruled
LO.head = (id, x, y, w, s, ink = 'g4') => { K.elide(id, x + 2, y + 6, w - 4, s, ink, 'small'); const tw = Math.min(w - 4, Math.ceil(G.tw(s, 'small'))); G.fill(x + tw + 8, y + 6, Math.max(0, w - tw - 10), 1, G.look === 'smooth' ? 'mBorder' : 'faceLo'); };

// what a value control carries for the long press (TYPE, RESET) and the number pad: o is C.bind's
const valueHooks = (/** @type {LoNumOpts} */ o) => ({ get: o.get, set: (/** @type {number} */ v) => { v = clamp(Math.round(v / (o.step || 1)) * (o.step || 1), o.min, o.max); if (v !== o.get()) o.set(v); }, min: o.min, max: o.max, def: o.def, step: o.step || 1, fmt: o.fmt, dest: o.dest, parse: o.parse });

// a number, its value large: a drag to the right raises it (left lowers it; up and down scroll the list it is in), a
// tap opens the number pad. o is C.bind's (and label)
LO.num = (id, x, y, w, h, o) => {
  const v = o.get(), act = K.isDrag(id) && /** @type {KitDrag} */ (K.drag).moved, off = K.ghosted(o);
  if (off) K.ghostBox(x, y, w, h); else K.sunken(x, y, w, h, act ? 'select' : 'paper');
  // (its label at the top left, its value beside it on the right in a row's height, or large under it in a taller box)
  const vs = o.fmt ? o.fmt(v) : String(v), big = h >= 34 && G.tw(vs, 'title') <= w - 6, lw = o.label ? Math.ceil(G.tw(o.label, 'small')) : 0, side = !big && !!o.label && lw + 6 + Math.ceil(G.tw(vs, 'small')) <= w - 8;
  if (o.label) K.elide(id + '.l', x + 4, side ? y + h / 2 : y + 7, side ? lw : w - 8, o.label, off ? K.GHOST.ink : act ? 'white' : 'g5', 'small');
  if (side) K.elide(id + '.v', x + 4 + lw + 6, y + h / 2, w - 8 - lw - 6, vs, off ? K.GHOST.ink : act ? 'white' : 'ink', 'small', 'right');
  else K.elide(id + '.v', x + 3, y + (o.label ? (big ? h / 2 + 5 : h - 7) : h / 2), w - 6, vs, off ? K.GHOST.ink : act ? 'white' : 'ink', big ? 'title' : 'small', 'center');
  if (off) return K.ghostRegion(id, x, y, w, h, o, 'field');
  const hk = valueHooks(o), step = hk.step, range = (o.max - o.min) || 1;
  return K.region(x, y, w, h, Object.assign(hk, { id, cursor: 'ew', kind: 'field', axis: 'x', cmd: o.cmd, args: o.args, tip: o.tip || 'A value', picks: o.picks,
    down: () => { /** @type {KitDrag} */ (K.drag).v0 = o.get(); },
    move: (/** @type {number} */ mx) => { const d = /** @type {KitDrag} */ (K.drag); if (!d.lock) { if (Math.abs(mx - d.x0) < 5) return; d.lock = 1; } const per = o.pixelsPerStep ?? Math.max(2, Math.min(12, 160 / (range / step))); hk.set(d.v0 + Math.round((mx - d.x0) / per) * step); },
    click: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {KitDrag | undefined} */ d) => { if (d && d.moved) return;
      // (named places: the list of them, the kit's menu over the screen; else the number pad, in the field's own units)
      const ps = o.picks; if (ps && ps.length) { K.openMenu(id, x, y + h, w, ps.map(p => p.label), ps.findIndex(p => p.label === vs), i => { if (ps[i] && ps[i].v !== o.get()) o.set(ps[i].v); }, undefined, o.cmd); if (K.menu && o.label) K.menu.title = String(o.label); return; }
      LO.numpad(o.label || o.tip || 'A VALUE', hk); },
    wheel: (/** @type {number} */ dd) => hk.set(o.get() + dd * step) }));
};
// a value as a bar the width of the row (the machine's bar, K.bar, at a finger's size): drag along it or tap where it
// should be; up and down scroll the list it is in. o is C.bind's
LO.bar = (id, x, y, w, h, o, label, col) => K.bar(id, x, y, w, h, Object.assign({}, o, { label: label || '', col: col || o.col, touch: true, set: K.onChange(o), tip: o.tip || label || 'A value' }));
// Keep the playing surface's native command and range on a touch screen.
LO.faceRow = (c, cmd, args, max, def, col, value) => {
  const tip = c.tip || 'Adjust ' + c.label;
  if (c.scale === 'switch') {
    const on = (value ?? C.bind(cmd, args).get()) >= max / 2;
    return { wide: true, btn: { cmd, args: { ...args, value: on ? 0 : max }, on, col, tip, icon: null,
      label: c.label + (on ? ' ON' : ' OFF') } };
  }
  return { wide: true, bar: cmd, args, col, label: c.label, o: {
    min: 0, max, def, step: 1, tip, fmt: (/** @type {number} */ v) => V.faceValue(c, v, max)
  } };
};
// a choice: its name and what it is now; a tap lists the choices (a sheet). o: {cmd, args, label, opts (else the
// command's), fmt}
LO.pick = (id, x, y, w, h, o) => {
  const b = C.bind(o.cmd, o.args || {}), v = LO.getOf(o.cmd, o.args || {}), opts = o.opts || LO.optsOf(o.cmd, o.args || {}), cur = opts[v] != null ? (typeof opts[v] === 'string' ? opts[v] : opts[v].label) : v < 0 ? 'NONE' : String(v); // (no index: none of them, as a box with no preset)
  // (its name has what it asks, up to what the choice shown leaves it, and never less than 45% of the box)
  const shown = String(o.fmt ? o.fmt(v) : cur), pr = K.isDrag(id) && !/** @type {KitDrag} */ (K.drag).moved, lw = o.label ? Math.min(Math.ceil(G.tw(o.label, 'small')) + 8, Math.max(Math.floor(w * 0.45), w - 18 - Math.ceil(G.tw(shown, 'small')))) : 0;
  // can it be chosen now: a value command, with its value (C.bind's); one whose when looks at the choice: not judged by
  // the one shown (C.readsValue); else with its args
  const c = C.get(o.cmd), off = c && (c.value || c.get) ? !!b.disabled : !C.readsValue(o.cmd) && !C.can(o.cmd, o.args || {});
  if (off) K.ghostBox(x, y, w, h); else K.bevel3(x, y, w, h, pr, 'g12'); // (a choice that cannot be made now: a ghost, K.GHOST)
  if (o.label) K.elide(id + '.l', x + 4, y + h / 2, lw - 6, o.label, off ? K.GHOST.ink : 'g5', 'small');
  const option = opts[v], ink = off ? K.GHOST.ink : 'ink';
  const icon = o.showIcon && typeof option === 'object' && option?.icon;
  // (a choice among shapes shows the one chosen: docs/HIG.md 9)
  const art = !icon && typeof option === 'object' && option?.art && w-lw >= 80 ? option.art : null;
  const inset = art ? 30 : icon && G.tw(shown,'small') <= w-lw-32 ? 16 : 0;
  if (art) { G.well(x+lw+2, y+3, 26, h-6); G.waveArt(art, x+lw+4, y+5, 22, h-10, off ? 'wellDim' : 'wellText'); }
  if (icon && inset) G.icon(icon, x+lw+3, y+(h-12)/2, ink);
  K.elide(id + '.v', x + lw + 2 + inset, y + h / 2, w - lw - 16 - inset, shown, ink, 'small');
  if (off) { G.icon('caret', x + w - 13, y + (h - 12) / 2, K.GHOST.ink); return K.ghostRegion(id, x, y, w, h, { cmd: o.cmd, args: o.args || {}, tip: b.tip }, 'pick'); }
  G.icon('caret', x + w - 13, y + (h - 12) / 2, G.look === 'smooth' ? 'mMuted' : 'g3');
  return K.region(x, y, w, h, { id, cursor: 'finger', kind: 'pick', cmd: o.cmd, args: o.args || {}, cmds: [o.cmd, 'lo.sheet'], leads: o.leads || /** @type {string[]} */ ([]).concat(...opts.map(op => (typeof op === 'object' && op && op.leads) || [])), tip: b.tip || 'Tap for the choices',
    click: (mx, my, d) => { if (d && d.moved) return; C.exec('lo.sheet', { kind: 'pick', cmd: o.cmd, args: o.args || {}, title: o.label || '' }); } });
};
// the choices of a command: its value's choices, or LO.opts[cmd](args) for one that takes a number from a list
LO.opts = {};
// what a command that takes a value from a list has now: its value's, or LO.gets[cmd](args) for one without a get
LO.gets = {};
LO.getOf = (cmd, args) => LO.gets[cmd] ? LO.gets[cmd](args || {}) : C.bind(cmd, args || {}).get();
// a choice's icon on LO-RES, where a command's choices have pictures (the effects): LO.icons[cmd](label) -> icon name or null
LO.icons = {};
LO.optsOf = (cmd, args) => { if (LO.opts[cmd]) return LO.opts[cmd](args || {}); const b = C.bind(cmd, args || {}), ic = LO.icons[cmd]; if (b.opts && ic) return b.opts.map((/** @type {any} */ o) => { const label = typeof o === 'object' ? o.label : String(o); return { label, icon: ic(label) }; }); return b.opts || (b.max != null && b.min != null && b.max - b.min <= 64 ? Array.from({ length: b.max - b.min + 1 }, (_, i) => String(/** @type {number} */ (b.min) + i)) : []); };

// ======================================================================= a list that scrolls under a finger
// The rows are drawn by draw(y0) from y0 (the top of the content); a drag up or down anywhere on it scrolls it, even
// one that starts on a button (the button lets go); a flick carries on and slows; it settles on a whole row (o.snap).
// o.state: where its scroll lives (else U.lo.scr[id]). Returns the state ({y, v, max}). When it does not all fit, the
// machine's scroll bar (K.scrollbar, a finger wide) runs down its right side: draw(y0, w) gets the width left for the
// rows (LO.innerW: the same before the draw)
LO.innerW = (r, contentH) => contentH > r.h ? r.w - K.SB() - LO.GAP : r.w;
LO.scroller = (id, r, contentH, draw, o = {}) => {
  const s = o.state || (U.lo.scr[id] = U.lo.scr[id] || { y: 0, v: 0, t: 0 }), max = Math.max(0, Math.ceil(contentH - r.h)), snap = o.snap || 0, now = K.now();
  if (!K.isDrag(id) && s.v) {
    const dt = Math.min(100, Math.max(0, now - (s.t || now)));
    s.y += s.v * dt; s.v *= Math.pow(0.86, dt / 16);
    if (Math.abs(s.v) < 0.03 || s.y <= 0 || s.y >= max) { s.v = 0; if (snap) s.y = Math.round(s.y / snap) * snap; }
  }
  s.t = now; s.y = clamp(s.y, 0, max); s.max = max;
  if (max <= 0) { s.y = 0; draw(r.y, r.w); return s; }
  const iw = LO.innerW(r, contentH);
  const host = K.region(r.x, r.y, iw, r.h, { id, cursor: 'ns', cmd: 'view.scroll', axis: 'y', tip: o.tip || 'Scroll',
    down: () => { s.v = 0; if (K.drag) { K.drag.lt = K.now(); /** @type {any} */ (K.drag).sy0 = s.y; } },
    move: (mx, my, dx, dy) => { const d = /** @type {KitDrag} */ (K.drag), t = K.now(), dt = Math.max(16, t - (d.lt || t)); s.y = clamp(s.y - dy, 0, max); s.v = 0.5 * s.v + 0.5 * (-dy / dt); d.lt = t; },
    // (o.page, a form: one gesture, the drag and what the flick adds, moves it a screen at the most, so no control is passed unseen)
    up: (mx, my, d) => { if (o.page) { const room = Math.max(0, r.h - (snap || 0) - Math.abs(s.y - (/** @type {any} */ (d || {}).sy0 ?? s.y))) / 106; s.v = clamp(s.v, -room, room); }
      if (Math.abs(s.v) < 0.05) { s.v = 0; if (snap) s.y = clamp(Math.round(s.y / snap) * snap, 0, max); } },
    wheel: d => { s.v = 0; s.y = clamp(s.y - d * (snap || 20), 0, max); } });
  // a control half out of view: only its visible part takes a press (and it is not linted as small: it is cut)
  host.clipTo = h => { const x0 = Math.max(h.x, r.x), y0 = Math.max(h.y, r.y), x1 = Math.min(h.x + h.w, r.x + iw), y1 = Math.min(h.y + h.h, r.y + r.h); if (x0 !== h.x || y0 !== h.y || x1 !== h.x + h.w || y1 !== h.y + h.h) { h.small = true; if (x1 <= x0 || y1 <= y0) { h.x = r.x; h.y = r.y; h.w = 0; h.h = 0; } else { h.x = x0; h.y = y0; h.w = x1 - x0; h.h = y1 - y0; } } };
  G.clip(r.x, r.y, iw, r.h); const prev = K.scrollHost; K.scrollHost = host;
  try { draw(r.y - Math.round(s.y), iw); } finally { K.scrollHost = prev; G.unclip(); }
  // where it is: the machine's bar, a finger wide (a row an arrow, a screen the well)
  const row = snap || 20;
  K.scrollbar(id + '.sb', r.x + r.w - K.SB(), r.y, K.SB(), r.h, { pos: s.y, view: r.h, total: r.h + max, step: row, page: Math.max(row, r.h - row), notch: row, area: { x: r.x, y: r.y, w: iw, h: r.h },
    set: v => { s.v = 0; s.y = v; } });
  return s;
};
LO.scrollBy = (id, by) => { const s = U.lo.scr[id]; if (s) { s.v = 0; s.y = clamp(s.y + by, 0, s.max || 0); } };

// ======================================================================= a page of rows (LO.form)
// rows: each one of
//   {head: 'TEXT'}                       a caption
//   {text: 'line', col}                  a line of words
//   {bar: cmd, args, label, col}         a value as a bar
//   {num: cmd, args, label} / {pick: cmd, args, label, opts} / {btn: {cmd, args, label, icon, ...}} / {field: cmd, args}
//   {row: [cell, ...]}                   cells side by side (each one of the above; w: px or '2fr')
//   {h, draw(x, y, w, h)}                anything else, drawn
// They are laid out down the page, 2 px apart, and scroll when they do not fit. The ids are id + '.' + row + '.' + cell.
// (a line of words that does not fit goes on to the next line, three at the most: the width it is laid out in is the
// form's less the scroll bar, so it does not change when the bar comes)
const TEXT_LH = 12;
// (the width a form in r wraps its words in: for a page that wraps its own, a manual's paragraphs, so a line is not
// wrapped twice)
LO.textW = r => r.w - K.SB() - LO.GAP - 6;
const textLines = (/** @type {LoRow} */ rw, /** @type {number} */ w) => { if (!rw._l || rw._w !== w || rw._s !== rw.text) { rw._w = w; rw._s = rw.text; rw._l = G.wrap(String(rw.text), w - 6, 'small').slice(0, 3); } return rw._l; };
const rowH = (/** @type {LoRow} */ rw, /** @type {number} */ w) => /** @type {any} */ (rw).fold ? LO.ROW : rw.head ? 14 : rw.text != null ? TEXT_LH * Math.max(1, textLines(rw, w - (rw.indent || 0)).length) : rw.h || LO.ROW;
// a value command bound for a bar or a number: its range is there (its label is the cell's)
const bound = (/** @type {string} */ cmd, /** @type {CommandArgs | undefined} */ args) => /** @type {Omit<CommandBinding, 'label' | 'min' | 'max' | 'disabled'> & { min: number, max: number, disabled?: boolean }} */ (C.bind(cmd, args || {}));
/** @param {string} id @param {LoRow} c @param {number} x @param {number} y @param {number} w @param {number} h */
function cell(id, c, x, y, w, h) {
  // what the setting does to a sound, moving, at the control's right end (docs/HIG.md 9: the command carries it)
  const vc = c.bar || c.num || c.pick;
  if (vc && w >= 120) { const art = /** @type {any} */ (C.bind(vc, c.args || {})).art; if (art) { K.tiny(x + w - 30, y, 30, h, art); w -= 32; } }
  if (c.bar) return LO.bar(id, x, y, w, h, Object.assign(bound(c.bar, c.args), c.o || {}), c.label != null ? c.label : C.labelOf(c.bar, c.args || {}), c.col);
  if (c.num) return LO.num(id, x, y, w, h, Object.assign(bound(c.num, c.args), { label: c.label != null ? c.label : C.labelOf(c.num, c.args || {}) }, c.o || {}));
  if (c.pick) return LO.pick(id, x, y, w, h, { cmd: c.pick, args: c.args, showIcon:c.showIcon, label: c.label != null ? c.label : C.labelOf(c.pick, c.args || {}), opts: c.opts, fmt: c.fmt });
  if (c.field) return K.textField(id, x, y, w, h, Object.assign(C.bind(c.field, c.args || {}), { max: c.max || 20, font: 'small', elide: true, upper: c.upper }, c.o || {}));
  if (c.btn) { const b = Object.assign({ icon: null }, c.btn);
    if (typeof b.label === 'string' && b.label) { const f = b.font || 'small', isz = b.iconSize || (b.icon && /16$/.test(b.icon) ? 16 : 12), tw = G.tw(b.label, f);
      if (b.icon && tw > w - isz - 7 && tw <= w - 6) b.icon = null; // (its words before its picture: the icon goes when only the words fit)
      else if (b.icon && tw > w - 6) b.label = ''; // (and the words go when neither fits them: its picture, its tooltip)
      b.label = G.fit(b.label, w - (b.icon ? isz + 7 : 6), f); } // (a label may hold a name: cut to fit)
    return LO.btn(id, x, y, w, h, b); }
  if (c.draw) return c.draw(x, y, w, h);
  if (c.art) { G.well(x, y, w, h); return G.waveArt(c.art, x + 2, y + 2, w - 4, h - 4, c.col || 'wellText'); } // (a picture: a function plotted)
  if (c.label) return K.elide(id, x + 2, y + h / 2, w - 4, c.label, c.col || 'ink', 'small');
}
// A wide screen (LO.W 360 and up, a form LO.PAIR_W wide) puts two single values side by side (a bar, a number, a
// choice): more of a page at once. o.pair: false keeps one a row. Each keeps its id (id + '.' + its row).
LO.PAIR_W = 340;
const one = (/** @type {LoRow} */ rw) => !rw.head && !(/** @type {any} */ (rw).fold) && rw.text == null && !rw.row && !rw.h && !rw.wide && !!(rw.bar || rw.num || rw.pick || rw.draw); // (a drawn cell of a row's height: a bar; o.wide keeps one whole)
// AUDITION on a page that edits a sound (os/app/shell.js): LOOP and its phrase, then a row of keys that play the track
// (a drum track's first eight pads), held as long as the finger is
LO.audRows = () => {
  const A = window.S88App, drum = V.drum(), base = 60 + (U.oct | 0) * 12, NS = [0, 2, 4, 5, 7, 9, 11, 12];
  return /** @type {LoRow[]} */ ([{ row: [{ btn: { cmd: 'aud.loop', label: 'LOOP', icon: 'loop', on: A.aud.on, col: 'amber', ink: 'ink' } }, { btn: { cmd: 'aud.kind', label: A.AUD_KINDS[A.aud.kind], icon: null, col: 'select' } }] },
    { row: NS.map((d, k) => { const n = drum ? k : base + d; return { btn: { cmd: 'keys.play', args: { n: drum ? 36 + k : n }, label: drum ? String(k + 1) : M.noteName(n).replace(/-?\d+$/, ''), icon: null, tip: (drum ? 'Pad ' + (k + 1) : M.noteName(n)) + ' on the track', hold: (/** @type {boolean} */ on) => C.exec('keys.play', { n: drum ? 36 + k : n, on, vel: 100 }) } }; }) }]);
};
// A fold (docs/HIG.md 6): { fold: 'id', head: 'TEXT' } is a caption with MORE at its right end; the rows after it, up
// to the next caption, are what is set once a song, and are not drawn until it is opened (view.more: it remembers).
// A caption with nothing under it is not drawn (HIG 8).
const cmdsIn = (/** @type {any[]} */ rows) => { const out = /** @type {string[]} */ ([]); const see = (/** @type {any} */ c) => { if (!c) return; const id = c.bar || c.num || c.pick || c.field || (c.btn && c.btn.cmd) || c.cmd; if (id && !out.includes(id)) out.push(id); (c.row || []).forEach(see); }; rows.forEach(see); return out; };
const folded = (/** @type {any[]} */ rows) => {
  const out = /** @type {any[]} */ ([]); let hide = false;
  rows.forEach((rw, i) => {
    if (rw.head || rw.fold) { hide = false; const next = rows[i + 1]; if (!next || next.head || next.fold) return; } // (a caption over nothing)
    if (hide) return;
    if (rw.fold) { const open = K.isMore(rw.fold); let j = i + 1; while (j < rows.length && !rows[j].head && !rows[j].fold) j++;
      out.push(Object.assign({}, rw, { h: LO.ROW, _open: open, _leads: open ? [] : cmdsIn(rows.slice(i + 1, j)) })); hide = !open; return; }
    out.push(rw);
  });
  return out;
};
LO.form = (id, r, rows0, o = {}) => {
  const rows = /** @type {LoRow[]} */ (folded(rows0.filter(Boolean)));
  const pair = o.pair !== false && r.w >= LO.PAIR_W, lines = /** @type {[number, LoRow][][]} */ ([]);
  rows.forEach((rw, i) => { const last = lines[lines.length - 1]; if (pair && one(rw) && last && last.length === 1 && one(last[0][1])) last.push([i, rw]); else lines.push([[i, rw]]); });
  const tw = r.w - K.SB() - LO.GAP, lineH = (/** @type {[number, LoRow][]} */ ln) => rowH(ln[0][1], tw), total = lines.reduce((a, ln) => a + lineH(ln) + LO.GAP, 0);
  if (o.startRow != null) {
    let y = 0;
    for (const ln of lines) {
      if (ln.some(([i]) => i === o.startRow)) break;
      y += lineH(ln) + LO.GAP;
    }
    U.lo.scr[id] = { y, v: 0, t: 0 };
  }
  return LO.scroller(id, r, total, y0 => {
    let y = y0;
    const x = r.x, w = LO.innerW(r, total);
    lines.forEach(ln => {
      const h = lineH(ln);
      if (y + h >= r.y - 40 && y <= r.y + r.h + 40) { // (only what can be seen)
        if (ln.length > 1) { const cs = K.cols(x, w, ln.map(() => '1fr'), LO.GAP); ln.forEach(([i, rw], j) => cell(id + '.' + i, rw, cs[j][0], y, cs[j][1], h)); }
        else { const [i, rw] = ln[0], rid = id + '.' + i;
          const fr = /** @type {any} */ (rw);
          if (fr.fold) { LO.head(rid + '.h', x, y + 6, w - 62, fr.head || '');
            LO.btn(rid, x + w - 60, y, 60, h, { cmd: 'view.more', args: { id: fr.fold }, label: fr._open ? 'LESS' : 'MORE', icon: null, on: false, leads: fr._leads, tip: fr._open ? 'Fold these away' : 'Show what is set less often' }); }
          else if (rw.head) LO.head(rid, x, y, w, rw.head);
          else if (rw.text != null) {
            const dx = rw.indent || 0;
            textLines(rw, tw - dx).forEach((ln2, k) => K.elide(k ? rid + '.' + k : rid, x + 3 + dx, y + TEXT_LH / 2 + k * TEXT_LH, w - 6 - dx, ln2, rw.col || 'ink', 'small'));
          }
          else if (rw.row) { const cs = K.cols(x, w, rw.row.map(c => (c && c.w) || '1fr'), LO.GAP); rw.row.forEach((c, j) => c && cell(rid + '.' + j, c, cs[j][0], y, cs[j][1], h)); }
          else cell(rid, rw, x, y, w, h); }
      }
      y += h + LO.GAP;
    });
  }, Object.assign({ snap: LO.ROW + LO.GAP, page: true }, o));
};

// ======================================================================= the number pad
// a value typed with taps: the digits, minus, a point, DEL, RESET (its default), CANCEL, OK. h: valueHooks
LO.numpad = (title, h) => { U.lo.numpad = { title: String(title).toUpperCase(), s: '', h }; };
const PAD = [['7', '8', '9', 'DEL'], ['4', '5', '6', '-'], ['1', '2', '3', '.'], ['RESET', '0', 'CANCEL', 'OK']];
LO.drawNumpad = () => {
  const P = U.lo.numpad; if (!P) return;
  K.overlayBegin(2);
  const W = G.W, H = G.H, h = P.h, now = h.get(), shown = P.s !== '' ? P.s : (h.fmt ? h.fmt(now) : String(now));
  G.fill(0, 0, W, H, 'g2');
  K.region(0, 0, W, H, { id: 'lo.np.bg', keepEdit: true, cmd: 'dialog.answer', tip: 'Numbers' });
  K.elide('lo.np.t', 6, 9, W - 12, P.title, 'white', 'small');
  const lim = 'FROM ' + (h.fmt ? h.fmt(h.min) : h.min) + ' TO ' + (h.fmt ? h.fmt(h.max) : h.max);
  K.elide('lo.np.r', 6, 20, W - 12, lim, 'g9', 'small');
  K.sunken(6, 28, W - 12, 30, 'lcd'); K.elide('lo.np.v', 12, 43, W - 24, shown, P.s !== '' ? 'lcdText' : 'lcdDim', 'title', 'right');
  const cs = K.cols(6, W - 12, ['1fr', '1fr', '1fr', '1fr'], 2);
  PAD.forEach((row, j) => row.forEach((k, i) => {
    const y = 62 + j * 34, act = () => {
      if (k === 'DEL') P.s = P.s.slice(0, -1);
      else if (k === 'CANCEL') U.lo.numpad = null;
      else if (k === 'RESET') { if (h.def != null) h.set(h.def); U.lo.numpad = null; }
      else if (k === 'OK') { const v = h.parse ? h.parse(P.s) : parseFloat(P.s); if (P.s !== '' && isFinite(v)) h.set(v); U.lo.numpad = null; K.onEdit(); } // (in the field's own units: 4 is 4 OF 32)
      else if (k === '-') P.s = P.s.startsWith('-') ? P.s.slice(1) : '-' + P.s;
      else if (P.s.length < 8 && !(k === '.' && P.s.includes('.'))) P.s += k;
    };
    LO.btn('lo.np.' + k, cs[i][0], y, cs[i][1], 32, { label: k, font: /^\d$/.test(k) ? 'title' : 'small', keepEdit: true, cmd: 'dialog.answer', primary: k === 'OK', disabled: k === 'RESET' && h.def == null,
      tip: { DEL: 'Delete', CANCEL: 'Cancel', RESET: 'Reset', OK: 'Use this value', '-': 'Minus', '.': 'Decimal point' }[k] || 'The digit ' + k, click: act });
  }));
  K.overlayBegin(0);
};

// ======================================================================= the keyboard (a name typed with taps)
// While a field is being typed in (a rename, the song's name, a search, the words), LO-RES shows its own keyboard over
// the whole screen: the field large (the toolkit's own box, K.textBox: a tap, or a long press, puts the caret at the
// letter under the finger, a drag selects, a double tap takes the word), four rows of keys, the editing row (the caret
// left and right, SELECT ALL, CUT, COPY, PASTE: the system's clipboard), then SPACE, DEL, CANCEL and OK. A hardware
// keyboard types into it too. It is the toolkit's field (K.edit): each key is the key event it stands for (K.key), so a
// rename is the same code either way.
const KEYS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL\'', 'ZXCVBNM-.,'];
const symbols = new WeakSet();
LO.drawKeyboard = () => {
  const ed = K.edit; if (!ed) return;
  K.overlayBegin(2);
  const W = G.W, H = G.H, d = K.dialog, lower = ed.o && ed.o.upper === false && !U.lo.shift, P = 27, KH = 26, Y0 = 38; // (rows 27 apart: a finger's 26, and a line between; the title and the field over them)
  G.fill(0, 0, W, H, 'g2');
  K.region(0, 0, W, H, { id: 'lo.kb.bg', keepEdit: true, cmd: 'text.type', tip: 'Letters' });
  // The full-screen keyboard can outlive the frame that opened the field.
  // Read the current draft so fixing a word clears its error immediately.
  const source = ed.o.code, check = source?.inspect?.(ed.value);
  const problem = check && !check.ok && check.line ? check : null;
  const hint=source?.hint?.(ed.value,ed.caret);
  const title = hint || (problem ? 'Line ' + problem.line + '  ' + problem.error : d ? d.title : ed.o.title);
  const style = check ? { ...source, marks: problem?.line && !hint ? { [problem.line]: /** @type {Colour} */ ('rec') } : {} } : source;
  K.elide('lo.kb.t', 6, 5, W - 12, title || 'TYPE', problem && !hint ? 'amber' : 'white', 'small');
  const icon=hint && ed.id==='sp.src' && window.S88App.splIconHint(ed.value,ed.caret)?.icon;
  const inset=icon?16:0;
  if (icon) G.icon(icon,5,18,'white');
  K.textBox('lo.kb.field', 4+inset, 11, W - 8-inset, KH, Object.assign({}, ed.o, { code: style, font: source ? 'ui' : 'title', editOf: ed.id, placeholder: null, elide: false, tip: 'Tap to put the caret there' }), !!ed.multi);
  const type = (/** @type {string} */ key) => K.key({ key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, preventDefault() {} });
  const cs = K.cols(2, W - 4, Array(10).fill('1fr'), 2);
  const code = !!ed.o.code;
  const keys = code && symbols.has(ed) ? ['=+*/%<>!&|', '()[]{}:;_"', '#@?$^~\\.,-', '1234567890'] : KEYS;
  keys.forEach((row, j) => [...row].forEach((ch, i) => {
    const c = lower ? ch.toLowerCase() : ch;
    LO.btn('lo.kb.' + j + '.' + i, cs[i][0], Y0 + j * P, cs[i][1], KH, { label: c, keepEdit: true, cmd: 'text.type', tip: 'Type ' + c, click: () => type(c) });
  }));
  // the editing row
  const ey = Y0 + 4 * P, es = K.cols(2, W - 4, [30, 30, '2fr', '1fr', '1fr', '1fr'], 2), has = ed.anchor !== ed.caret;
  const edit = (/** @type {string} */ k, /** @type {number} */ i, /** @type {ButtonOpts} */ o) => LO.btn('lo.kb.' + k, es[i][0], ey, es[i][1], KH, Object.assign({ keepEdit: true, cmd: 'text.type' }, o));
  edit('left', 0, { icon: 'left', tip: 'The caret left', click: () => K.editCmd('left') });
  edit('right', 1, { icon: 'right', tip: 'The caret right', click: () => K.editCmd('right') });
  if (code) {
    const [x, w] = es[2], half = (w - 2) / 2;
    LO.btn('lo.kb.symbols', x, ey, half, KH, { label: symbols.has(ed) ? 'ABC' : '#+=', keepEdit: true, cmd: 'text.type', tip: 'Switch letters and symbols', click: () => { if (symbols.has(ed)) symbols.delete(ed); else symbols.add(ed); } });
    LO.btn('lo.kb.newline', x + half + 2, ey, half, KH, { label: 'LINE', keepEdit: true, cmd: 'text.type', tip: 'Start a new line', click: () => type('Enter') });
  } else edit('all', 2, { label: 'SELECT ALL', tip: 'Select all the text', click: () => K.editCmd('selectAll') });
  edit('cut', 3, { label: 'CUT', tip: 'Cut the selection to the clipboard', disabled: !has, click: () => K.editCmd('cut') });
  edit('copy', 4, { label: 'COPY', tip: 'Copy the selection to the clipboard', disabled: !has, click: () => K.editCmd('copy') });
  edit('paste', 5, { label: 'PASTE', tip: 'Paste from the clipboard', click: () => K.editCmd('paste') });
  const tab = code && ed.o.onKey;
  const bs = K.cols(2, W - 4, [...(ed.o.upper === false ? [40] : []), ...(tab ? [38] : []), '3fr', 40, '2fr', '2fr'], 2);
  const y = ey + P;
  let i = 0;
  if (ed.o && ed.o.upper === false) { const b = bs[i++]; LO.btn('lo.kb.shift', b[0], y, b[1], KH, { label: lower ? 'ABC' : 'abc', keepEdit: true, cmd: 'text.type', on: !lower, tip: lower ? 'Capitals' : 'Small letters', click: () => { U.lo.shift = U.lo.shift ? 0 : 1; } }); }
  if (tab) { const b = bs[i++]; LO.btn('lo.kb.tab', b[0], y, b[1], KH, { label: 'TAB', keepEdit: true, cmd: 'text.type', tip: 'Complete the word or indent the line', click: () => type('Tab') }); }
  { const b = bs[i++]; LO.btn('lo.kb.space', b[0], y, b[1], KH, { label: 'SPACE', keepEdit: true, cmd: 'text.type', tip: 'Space', click: () => type(' ') }); }
  { const b = bs[i++]; LO.btn('lo.kb.del', b[0], y, b[1], KH, { label: 'DEL', keepEdit: true, cmd: 'text.type', tip: 'Delete', click: () => type('Backspace') }); }
  { const b = bs[i++]; LO.btn('lo.kb.cancel', b[0], y, b[1], KH, { label: 'CANCEL', keepEdit: true, cmd: 'text.type', tip: 'Cancel', click: () => { type('Escape'); if (K.dialog) K.dialog = null; } }); }
  { const b = bs[i++]; LO.btn('lo.kb.ok', b[0], y, b[1], KH, { label: 'OK', keepEdit: true, cmd: 'text.type', primary: true, tip: 'Done', click: () => { if (ed.multi && ed.o.code) K.commitEdit(); else K.key({ key: 'Enter', metaKey: !!ed.multi, ctrlKey: false, altKey: false, shiftKey: false, preventDefault() {} }); K.dialog = null; } }); }
  K.overlayBegin(0);
};

// ======================================================================= a menu (HI-RES's pop-ups) as a full-screen list
// The shared columns start below a touch-sized title and close button.
LO.drawMenu = () => {
  const m = K.menu; if (!m) return;
  K.overlayBegin(1);
  const W = G.W, H = G.H, top = 29;
  G.fill(0, 0, W, H, 'g2');
  K.region(0, 0, W, top, { id: 'lo.mn.header' });
  const title = (m.title || (m.cmd && C.get(m.cmd) ? C.labelOf(m.cmd, {}) : '') || 'CHOOSE');
  const titleWidth = W - (m.action ? 76 : 44);
  if (m.action) LO.btn('lo.mn.all', W - 64, 1, 30, 26, { label: '', icon: m.action.icon, cmd: 'menu.choose', tip: m.action.tip, click: m.action.act });
  K.elide('lo.mn.t', 6, 15, titleWidth, title, 'white', G.tw(title, 'title') <= titleWidth ? 'title' : 'small'); // (a long one: whole, at the size of the other words)
  LO.btn('lo.mn.x', W - 32, 1, 30, 26, { label: '', icon: 'windowClose', cmd: 'menu.choose', tip: 'Close the list', click: () => { K.menu = null; } });
  K.drawMenu(top);
  K.overlayBegin(0);
};

// ======================================================================= a list of big rows in two columns (sheets, menus)
// items: [{label, short, hint, icon, col, on, disabled, cmd, args, act, dbl}] or {head} (a caption across; short(): the
// label where the whole one does not fit, a command's short one). A tap runs act, or
// the command; o.after(): what follows a choice (a sheet closes). dbl: a double tap (two taps on the row, the first a
// tap and not a flick: two quick flicks to scroll are not a double tap)
// Two lines keep the take number visible on pictures with similar names.
/** @param {string} name @param {number} room */
function pictureLines(name,room) {
  const words=G.wrap(name,room,'small');
  if (words.length===2 && words.every(s=>G.tw(s,'small')<=room)) return words;
  const chars=Array.from(name), mid=Math.ceil(chars.length/2);
  const first=chars.slice(0,mid).join('').trimEnd();
  let last=chars.slice(mid).join('').trimStart();
  if (G.tw(last,'small')>room) {
    while (last.length && G.tw('…'+last,'small')>room) last=last.slice(1);
    last='…'+last;
  }
  return [first,last];
}
let lastTap = { id: '', t: 0 };
LO.list = (id, r, items, o = {}) => {
  const per = o.per || (r.w >= 396 ? 3 : 2), RH = 26; // (two columns; three on a wide screen)
  // the layout: heads take a line of their own (laid out twice: the second time in the width the bar leaves)
  let at = /** @type {(Rect & { it: LoItem })[]} */ ([]), total = 0;
  const lay = (/** @type {number} */ rw) => { const cw = Math.floor((rw - 4 - 6) / per); at = []; let col = 0, y = 0;
    items.forEach(it => { if (it.head) { if (col) { y += RH + 2; col = 0; } at.push({ x: 0, y, w: rw - 8, h: 14, it }); y += 16; return; } at.push({ x: col * (cw + 2), y, w: cw, h: RH, it }); col++; if (col === per) { col = 0; y += RH + 2; } });
    total = y + (col ? RH + 2 : 0) + 2; };
  lay(r.w); lay(LO.innerW(r, total));
  // Start a guided picker near its target, then leave scrolling to the player.
  const target=o.reveal!=null && at[o.reveal];
  if (target && o.state && o.state.max==null)
    o.state.y=Math.max(0,target.y-Math.floor((r.h-RH)/2));
  return LO.scroller(id, { x: r.x, y: r.y, w: r.w, h: r.h }, total, y0 => {
    at.forEach((a, k) => {
      const x = r.x + 2 + a.x, yy = y0 + 2 + a.y, it = a.it, rid = id + '.' + k;
      if (yy + a.h < r.y - 2 || yy > r.y + r.h + 2) return;
      if (it.head) { LO.head(rid, x, yy, a.w, it.head, o.headInk); return; }
      const ok = !it.disabled && (!it.cmd || it.act || C.when(it.cmd, it.args || {})), pr = K.isDrag(rid) && !/** @type {KitDrag} */ (K.drag).moved, on = !!it.on;
      K.bevel3(x, yy, a.w - 1, RH, pr, on ? 'select' : pr ? 'g11' : 'g12');
      if (k===o.reveal) G.frame(x+1,yy+1,a.w-3,RH-2,'amber',2);
      let tx = x + 5;
      if (it.col) { G.fill(x + 3, yy + 3, K.STRIPE, RH - 6, it.col); tx += 6; }
      const thumb=it.thumbnail?.();
      if (thumb) {
        G.image(thumb.canvas,tx,yy+3,32,20); tx+=36;
      } else if (/** @type {any} */ (it).art) { // (a list of shapes or sounds shows each one's picture: docs/HIG.md 9)
        G.well(tx,yy+3,30,RH-6); G.waveArt(/** @type {any} */ (it).art,tx+2,yy+5,26,RH-10,on?'white':'wellText'); tx+=34;
      } else if (it.icon && G.hasIcon(it.icon)) { G.icon(it.icon, tx, yy + 7, !ok ? 'g7' : on ? 'white' : 'ink', null, 12); tx += 15; }
      // (the name first: the hint has what the name leaves, whole, or cut where four letters of it still show; else none)
      const room = a.w - (tx - x) - 6, lab = (it.short && G.tw(it.label || '', 'small') > room ? it.short() || it.label : it.label) || '', free = room - Math.ceil(G.tw(lab, 'small')) - 6, hn = it.hint ? Math.ceil(G.tw(it.hint, 'small')) + 4 : 0;
      const hw = !hn ? 0 : free >= hn ? hn : free >= Math.ceil(G.tw('MMMM…', 'small')) ? free : 0;
      const ink=!ok?'g7':on?'white':'ink';
      if (it.thumbnail && G.tw(lab,'small')>room) {
        const [top,bottom]=pictureLines(lab,room);
        K.elide(rid+'.l',tx,yy+7,room,top,ink,'small');
        K.elide(rid+'.l2',tx,yy+19,room,bottom,ink,'small');
      } else K.elide(rid+'.l',tx,yy+RH/2,room-hw,lab,ink,'small');
      if (hw) K.elide(rid + '.h', x + a.w - hw - 4, yy + RH / 2, hw, it.hint || '', on ? 'white' : 'g6', 'small', 'right');
      K.region(x, yy, a.w - 1, RH, { id: rid, cursor: 'finger', cmd: it.cmd || 'list.choose', cmds: it.cmds, args: it.args, leads: it.leads, tip: it.tip || (it.cmd ? C.tipOf(it.cmd, it.args || {}) : it.label),
        click: (mx, my, d) => { if (d && d.moved) return; lastTap = { id: rid, t: K.now() }; if (!ok) { K.say((it.cmd && C.whyNot(it.cmd, it.args || {})) || 'Not here'); return; } if (o.after) o.after(it); if (it.act) it.act(); else if (it.cmd) C.exec(it.cmd, it.args || {}); },
        dbl: it.dbl ? () => { if (lastTap.id !== rid || K.now() - lastTap.t > 450) return; lastTap = { id: '', t: 0 }; if (it.dbl) it.dbl(); } : null });
    });
  }, { snap: RH + 2, state: o.state });
};

// ======================================================================= a picture from HI-RES, as a picture
// A HI-RES drawing (an envelope, the cube, the star map) drawn at LO-RES's size with its own small targets taken away:
// LO-RES puts its own finger-sized ones on it
LO.look = f => { const h0 = K.hits.length, p0 = K.panels.length; try { f(); } finally { K.hits.length = h0; K.panels.length = p0; } };
// ======================================================================= the cube, a finger's way (docs/HIG.md 13, "LO-RES")
// LO-RES is a cube, a point and a path. LO.cube(id, desc, o) is its one cube screen, as rows of a form: the kit's cube
// (K.cube, bare: no small strip) at the left, SLICES unless the page says (each pad two axes under the finger, the third
// the next pad's), and at its right the named places as big buttons (a tap goes there; a hold adds the place to the
// path, o.mark), then REC (the next drag of the point is recorded: a path that loops), WANDER, EXPAND (the cube on the
// whole screen, K.cube.overlay), and on the page that shows the cube every way (o.views) its view. o.h: the cube's height; o.cols: the places' columns (else one or two); o.places: [{name, at, cmd?, args?, tip?}], each button its name (a tap runs cmd, if it has one, else goes to at)
// (else the cube's marks, else the corners of its X-Y face where the point stands, each what is read there); o.after:
// rows under it (LO.pathRow: the sound's paths)
/** a place on axis a (0..127) as the point's bound value there @param {any} b @param {number} at */
const placeVal = (b, at) => { const step = b.step || 1; return clamp(Math.round((b.min + clamp(at, 0, 127) / 127 * (b.max - b.min)) / step) * step, b.min, b.max); };
/** the point to a place: its three bound values, one undo @param {CubeDesc} desc @param {number[]} at */
LO.cubeJump = (desc, at) => { const mg = 'lo.jump:' + K.now();
  (desc.point || []).forEach((b, a) => { if (!b || b.disabled) return; const v = placeVal(b, at[a]); if (v === b.get()) return;
    if (b.put) b.put(v, mg); else if (b.cmd) C.exec(b.cmd, Object.assign({}, b.args, { value: v }), { merge: mg }); else b.set(v); }); };
/** @param {CubeDesc} desc @returns {{ name: string, at: number[] }[]} */
const cubePlaces = desc => {
  const marks = (desc.marks || []).filter(m => !m.drop); if (marks.length) return marks.map(m => ({ name: m.name, at: m.at }));
  if (!desc.point) return [];
  const d = [0, 1, 2].map(a => Math.max(1, (desc.dims || [])[a] | 0)), p = desc.point.map(b => b ? clamp((b.get() - b.min) / ((b.max - b.min) || 1), 0, 1) * 127 : 0);
  const ax = (desc.axes || ['X', 'Y', 'Z']).map(s => String(s).split(/[ ,]/)[0]);
  const xs = d[0] > 1 ? [0, 127] : [p[0]], ys = d[1] > 1 ? [0, 127] : [p[1]];
  return ys.flatMap(y => xs.map(x => ({ name: (d[0] > 1 ? (x ? 'MOST ' : 'LEAST ') + ax[0] : '') + (d[1] > 1 ? (d[0] > 1 ? ', ' : '') + (y ? 'MOST ' : 'LEAST ') + ax[1] : ''), at: [x, y, p[2]] })));
};
/** a named place, a big button: what is read there (a wave, a name), a tap goes there (or runs the place's own command:
 * a track on MIX's stage is chosen, a scene on FORM added), a hold marks it
 * @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {CubeDesc} desc @param {LoCubePlace} pl @param {((at: number[]) => void) | undefined} mark @param {Colour} col @param {boolean} [named] its name, not what is read there */
function placeButton(id, x, y, w, h, desc, pl, mark, col, named) {
  const d = K.drag, held = !!d && d.h && d.h.id === id && !d.moved;
  if (held && mark && !d.long && K.now() - d.t0 >= 400) { d.long = true; mark(pl.at); } // (held: marked, before the long press's card)
  const rd = desc.read ? desc.read(pl.at[0], pl.at[1], pl.at[2]) : null, here = (desc.point || []).every((b, a) => !b || Math.abs(placeVal(b, pl.at[a]) - b.get()) <= (b.step || 1));
  K.bevel3(x, y, w, h, held, here ? 'white' : 'g12'); if (here) G.frame(x, y, w, h, col, 2);
  // (its name whole, a word a line where the button is tall and narrow, or a shorter true one, 3/8 for 3 IN 8; never
  // cut: none fits, its picture, or nothing written)
  const LH = 11, lines = [rd && rd.label && !named ? rd.label : pl.name, !named && rd ? rd.short : null, pl.short].map(s => s ? G.wrap(String(s), w - 6, 'small') : [])
    .find(ls => ls.length && ls.length * LH <= h - 4 && ls.every(l => G.tw(l, 'small') <= w - 6));
  if (rd && rd.wave && (w >= 30 || !lines) && !named) { const fn = rd.wave; G.waveArt(q => fn(q), x + 4, y + 3, w - 8, h - 6, here ? col : 'g4', 1); }
  else if (lines) lines.forEach((l, i) => K.label(id + '.n' + (i || ''), x + 3, Math.round(y + h / 2 + (i - (lines.length - 1) / 2) * LH), w - 6, l, 'ink', 'small', 'center'));
  const b0 = (desc.point || []).find(Boolean), own = pl.cmd ? { cmd: pl.cmd, args: pl.args || {} } : null;
  K.region(x, y, w, h, { id, cursor: 'finger', cmd: own ? own.cmd : b0 ? b0.cmd : 'cube.view', args: own ? own.args : b0 ? b0.args : { id }, tip: pl.tip || 'Tap to go to ' + pl.name + (mark ? ', hold to add it to the path' : ''),
    click: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {KitDrag | undefined} */ dd) => { if (dd && dd.moved) return; if (own) C.exec(own.cmd, own.args); else LO.cubeJump(desc, pl.at); } });
}
/** @param {string} id @param {CubeDesc} desc @param {{ edit?: boolean, h?: number, cols?: number, places?: LoCubePlace[], mark?: (at: number[]) => void, views?: boolean, after?: LoRow[] }} [o] @returns {LoRow[]} */
LO.cube = (id, desc, o = {}) => {
  const recKey = desc.recKey || id, col = /** @type {Colour} */ (desc.col || 'select');
  // (SLICES unless the page shows the cube every way, o.views: a HI-RES description's other views are HI-RES's)
  if (!o.views && (desc.views || K.cube.VIEWS).includes('slices')) desc = Object.assign({}, desc, { views: /** @type {CubeViewName[]} */ (['slices']) });
  const draw = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
    const pls = o.places || (K.cube.viewOf(id, desc, 999, 999) === 'frames' ? [] : cubePlaces(desc)), tools = /** @type {ButtonOpts[]} */ ([]);
    if (desc.record && desc.point) tools.push({ cmd: 'cube.rec', args: { id: recKey }, label: 'REC', icon: 'rec', on: !!U.cubeRec[recKey], col: 'rec', tip: 'Then drag the point: the gesture is a path that loops' });
    if (desc.wander) tools.push({ cmd: desc.wander.cmd, args: desc.wander.args, label: 'WANDER', icon: 'random' });
    const tp = K.cube.toolsOf(desc); // (the path it shows: slower, faster, smoother, simpler, in a sheet)
    if (tp) tools.push({ cmd: 'lo.sheet', args: Object.assign({ kind: 'pathTools' }, tp.args), label: 'PATH', icon: 'pencil', tip: 'The path, ' + tp.said + ' round: make it slower, faster, smoother or simpler' });
    if (desc.expand !== false && !o.views) tools.push({ cmd: 'cube.focus', args: { id }, label: 'EXPAND', icon: 'full', tip: 'The cube on the whole screen, its values a finger\'s size' }); // (HI-RES's corner square)
    const all = K.cube.viewsOf(desc), now = K.cube.viewOf(id, desc, 999, 999);
    if (o.views && all.length > 1) { const next = all[(all.indexOf(now) + 1) % all.length]; tools.push({ cmd: 'cube.view', args: { id, v: next }, label: K.cube.NAMES[now], icon: 'cube16', tip: 'Seen as ' + K.cube.NAMES[now] + '. Tap for ' + K.cube.NAMES[next] }); }
    // (too low for the tools a row under the places: a column of squares beside them, and the side wide enough that the
    // places beside those are a finger's width still, as far as the cube keeps two pads of its height)
    const low = pls.length > 0 && tools.length > 0 && h - LO.ROW - LO.GAP < LO.MIN, tc = low ? tools.length * (LO.MIN + LO.GAP) : 0;
    const side0 = pls.length ? Math.max(clamp(Math.round(w * 0.36), 84, 150), tools.length * (LO.MIN + LO.GAP) - LO.GAP) : tools.length ? 76 : 0;
    const side = low ? Math.max(side0, Math.min(tc + Math.min(2, pls.length) * (LO.MIN + LO.GAP), w - 2 * h - 2 * LO.GAP)) : side0, cw = side ? w - side - LO.GAP : w; // (no places: a narrow column of its tools)
    // (a path is made by a gesture, a hold, WANDER: its places are not a finger's to drag one by one, unless o.edit;
    // by touch, the kit's handles are a finger's size and a wheel on an axis's name no target)
    // (places that need the whole height, as LFO SHAPES' nine three by three: the tools a row under the cube instead)
    const pc0 = pls.length && tools.length && !low ? Math.max(1, Math.min(o.cols || (pls.length > 2 || side >= 120 ? 2 : 1), Math.floor((side + LO.GAP) / (LO.MIN + LO.GAP)))) : 0, fit = (/** @type {number} */ hh) => Math.floor((hh + LO.GAP) / (LO.MIN + LO.GAP));
    const under = pc0 > 0 && Math.ceil(pls.length / pc0) > fit(h - LO.ROW - LO.GAP) && Math.ceil(pls.length / pc0) <= fit(h) && h - LO.ROW - LO.GAP >= 40;
    K.cube(id, x, y, cw, under ? h - LO.ROW - LO.GAP : h, Object.assign({}, desc, { bare: true, recKey, touch: LO.MIN }, o.edit ? {} : { edit: null, pathEdit: null }));
    if (!side) return;
    // (a tool in a row: its words and picture; else its words; else its picture alone, the tip saying)
    const fitTool = (/** @type {ButtonOpts} */ t, /** @type {number} */ bw) => { const lbl = String(t.label || ''), tw = G.tw(lbl, 'small'); return Object.assign({}, t, tw + 19 <= bw ? {} : tw + 6 <= bw ? { icon: null } : t.icon ? { label: '' } : { label: G.fit(lbl, bw - 6, 'small') }); };
    if (under) { const ts = K.cols(x, cw, tools.map(() => '1fr'), LO.GAP); tools.forEach((t, i) => LO.btn(id + '.t' + i, ts[i][0], y + h - LO.ROW, ts[i][1], LO.ROW, fitTool(t, ts[i][1]))); }
    if (!pls.length) { tools.forEach((t, i) => LO.btn(id + '.t' + i, x + cw + LO.GAP, y + i * (LO.ROW + LO.GAP), side, LO.ROW, t)); return; } // (from the top, one under another)
    // (the tools a row under the places; too low for both, a column of squares beside them)
    if (low) tools.forEach((t, i) => LO.btn(id + '.t' + i, x + w - (tools.length - i) * (LO.MIN + LO.GAP) + LO.GAP, y, LO.MIN, h, Object.assign({}, t, { label: '' })));
    const sx = x + cw + LO.GAP, th = tools.length && !low && !under ? LO.ROW : 0, ph = h - (th ? th + LO.GAP : 0), pc = Math.max(1, Math.min(o.cols || (pls.length > 2 || side - tc >= 120 ? 2 : 1), Math.floor((side - tc + LO.GAP) / (LO.MIN + LO.GAP))));
    const rows = Math.max(1, Math.min(Math.ceil(pls.length / pc), Math.floor((ph + LO.GAP) / (LO.MIN + LO.GAP)))), cellH = Math.floor((ph - (rows - 1) * LO.GAP) / rows), cs = K.cols(sx, side - tc, Array(pc).fill('1fr'), LO.GAP);
    pls.slice(0, rows * pc).forEach((pl, i) => placeButton(id + '.at' + i, cs[i % pc][0], y + Math.floor(i / pc) * (cellH + LO.GAP), cs[i % pc][1], cellH, desc, pl, o.mark, col, !!o.places));
    if (th) { const ts = K.cols(sx, side, tools.map(() => '1fr'), LO.GAP); tools.forEach((t, i) => LO.btn(id + '.t' + i, ts[i][0], y + h - th, ts[i][1], th, fitTool(t, ts[i][1]))); }
  };
  return /** @type {LoRow[]} */ ([{ h: Math.max(48, o.h || 96), draw }]).concat(o.after || []);
};
// a hold on a named place of operator k's cube: the place added to the path the point walks (none: a path from where the
// point stands to there), one undo
/** @param {number} k @returns {(at: number[]) => void} */
/** the path operator k walks, 1 up (0: none) @param {number} k */
const driveOf = k => (/** @type {any} */ ((V.patch().ops || [])[k]) || {}).drive | 0;
LO.markPath = k => at => { const d = driveOf(k), mg = 'lo.mark:' + K.now(), pl = { x: Math.round(at[0]), y: Math.round(at[1]), z: Math.round(at[2]) };
  if (d > 0) { C.exec('path.addPlace', Object.assign({ n: d - 1 }, pl), { merge: mg }); return; }
  C.exec('cube.path', { k }, { merge: mg }); const n = driveOf(k) - 1; if (n >= 0) C.exec('path.addPlace', Object.assign({ n, time: 1000 }, pl), { merge: mg }); };
// the sound's paths, a row: each a button (a tap: the operator's point walks it; again: it stands still), CLEAR (the
// path walked, gone), RETRACE (where the point has been, of cube id); none yet: A PATH, where the point stands
/** @param {number} k @param {string} id @param {Colour} col @returns {LoRow} */
LO.pathRow = (k, id, col) => {
  const pt = V.patch(), ps = /** @type {SoundPath[]} */ (/** @type {any} */ (pt).paths || []), d = driveOf(k);
  const B = (/** @type {string} */ cmd, /** @type {CommandArgs} */ args, /** @type {string} */ label, /** @type {string | null} */ icon, /** @type {ButtonOpts} */ bo = {}) => /** @type {LoCell} */ ({ btn: Object.assign({ cmd, args, label, icon }, bo) });
  const out = ps.length ? ps.map((p, n) => B('op.value', { k, key: 'drive', value: d === n + 1 ? 0 : n + 1 }, (p.lib || 'PATH ' + (n + 1)), null, { on: d === n + 1, col, ink: 'ink', tip: d === n + 1 ? 'The point walks ' + (p.lib || 'path ' + (n + 1)) + '. Tap to stop it' : 'Tap: the point walks ' + (p.lib || 'path ' + (n + 1)) }))
    : [B('cube.path', { k }, 'A PATH', 'plus')];
  if (d > 0) out.push(B('path.remove', { n: d - 1 }, 'CLEAR', 'trash', { tip: 'Take the path walked off the sound' }));
  out.push(B('paths.record', { k, places: K.cube.retrace(id) }, 'RETRACE', 'loop'));
  return { row: out };
};
})();
