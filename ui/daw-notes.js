// The DAW page's note editor (docs/DAW.md): a toolbar, the notes or the drum grid, and how loud each one is under it, on the same
// steps. Nothing here changes the song: every press ends in a named command (run, below), so a script, a test or a macro can do
// what a hand does. The commands are ui/os/app/notes.js. More opens ui/daw-writing.js beside the notes: changes to them, what plays
// in place of them and Subs, with a lane of its own under the notes when it has one. Defines window.S88DawNotes.
/* global window, document, requestAnimationFrame, performance, devicePixelRatio */
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, E = window.S88Edits, P = window.S88Plain, { h, icon, slider, menu, choice } = P;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), S = () => M.song, R = () => A.U.roll, BLACK = [1, 3, 6, 8, 10];
const I18n = () => window.S88I18n, trT = (k, fb) => I18n() ? I18n().t(k) : fb, noteTxt = n => I18n() ? I18n().noteName(n) : M.noteName(n);
Object.assign(P.ICONS, {
  minus: 'M5 12h14', fillwin: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  tpointer: { lines: 'M6 3l12 10h-6.500l3.500 7-2.500 1.200-3.500-7L6 18z' }, tpencil: { lines: 'M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500' },
  tbrush: { lines: 'M20 4l-9.500 9.500M8 12.500l3.500 3.500M8.500 13c-3 0-3.500 2.500-3.500 4 0 1.500-1 2.500-2 3 4 .8 8.500 0 8.500-4.500' }, teraser: { lines: 'M4 15L14 5l6 6-9 9H8zM9 10l6 6M11 20h9' },
  tscissors: { lines: 'M7 3.500l10 13M17 3.500l-10 13M6 16a2.500 2.500 0 1 0 .1 0zM18 16a2.500 2.500 0 1 0 .1 0z' }, tglue: { lines: 'M2.500 9h7v6h-7zM14.500 9h7v6h-7zM9.500 12h5M12 5v3M12 16v3' }, tloud: { lines: 'M5 20v-5M10 20V9M15 20V4M20 20v-9' },
});
// the tools, in the order of their number keys: [name, its command, the roll.tool it sets, what it does to notes, to drums]
const TOOLS = [
  ['Pointer', 'roll.select', 1, 'Drag a box to select. Drag notes to move them, with Alt to copy', 'Drag a box to select. Drag hits to move them, with Alt to copy'],
  ['Pencil', 'roll.draw', 0, 'Press to add a note and drag for its length', 'Press to add a hit or take one out. Drag along the row for more'],
  ['Brush', 'roll.brush', 3, 'Drag to paint notes on the grid', 'Drag to paint hits on any row'],
  ['Eraser', 'roll.eraser', 4, 'Drag over notes to remove them', 'Drag over hits to remove them'],
  ['Scissors', 'roll.scissors', 5, 'Press inside a note to cut it there', null],
  ['Glue', 'roll.glue', 6, 'Press a note to join it to the next one', null],
  ['Loudness', 'roll.loudness', 7, 'Drag a note up or down', 'Drag a hit up or down'],
];

window.S88DawNotes = g => {
const { U, nice, color, say, paint, heard, playing, homeNote, padsOf, patAt, perBar, secName, sized } = g;
let live = null; const seen = {};
/** the commands work on the pattern in front: this says which that is */
const aim = () => { const p = patAt(U.k, U.t), at = A.U; at.track = U.t; at.page = 'notes'; if (p >= 0 && !(R().editCell && R().editCell.k === U.k && R().editCell.t === U.t && R().editCell.p === p)) R().editCell = { k: U.k, t: U.t, p, existing: true }; return p; };
/** every change goes through here */
const run0 = (id, args, merge, label) => { aim(); return C.exec(id, args || {}, { ...(merge && { merge }), ...(label && { label }) }); };
let more = null; const writing = () => more || (window.S88DawWriting && (more = window.S88DawWriting(g))); // (ui/daw-writing.js: a page without it has no More)
const chosen = () => { const p = aim(); return R().selKey === U.t + ':' + p ? R().sel : []; };
Object.defineProperty(U, 'sel', { get: chosen, set: l => { const p = patAt(U.k, U.t); R().sel = l; R().selKey = U.t + ':' + p; }, configurable: true });
const toolNow = drum => { const v = R().tool; return TOOLS.some(x => x[2] === v && x[drum ? 4 : 3]) ? v : 0; };

/** the editor, for a part's pattern of a sound (the ones in front, if not said), put into an element */
function notes(body, k0 = U.k, t0 = U.t) {
  const k = k0, t = t0, tr = S().tracks[t], pi = patAt(k, t), host = !!U.host;
  /** a command, on this pattern. On a page with several open it comes to the front first */
  const front = () => { U.k = k; U.t = t; }, run = (id, args, merge, label) => { front(); return run0(id, args, merge, label); }, can = (id, args) => { const was = [U.k, U.t]; front(); aim(); const r = C.can(id, args || {}); if (host) { [U.k, U.t] = was; aim(); } return r; };
  if (tr.mode === 4) return body.append(h('p', { class: 'none' }, trT('notes.playsRecordings', 'This row plays recordings, not notes.'), h('br'), g.enter && h('button', { type: 'button', class: 'pl-b', onclick: () => g.enter('room:recording') }, trT('notes.recordAndEdit', 'Record and edit'))));
  if (pi < 0) return body.append(h('div', { class: 'none' }, nice(tr.name) + ' doesn\u2019t play in ' + secName(k) + '.', h('br'), h('button', { type: 'button', class: 'pl-b', onclick: e => g.addHere(e.currentTarget, k, t) }, icon('plus', 15), trT('notes.addNotesHere', 'Add notes here'))));
  if (!host) aim();
  const pat = () => S().tracks[t].patterns[pi], p = pat(), drum = tr.mode === 3, beatSteps = perBar(tr) / 4,
    triple = S().meter?.num === 3 && S().meter?.den === 4, spb = beatSteps * (triple ? 3 : 4), names = drum ? padsOf(tr) : null, col = color(t), fold = R().fold | 0, tool = () => toolNow(drum), sel = () => R().selKey === t + ':' + pi ? R().sel : [];
  if (drum) U.pad = clamp(U.pad, 0, names.length - 1);
  const used = new Set(p.notes.map(n => n.n)), inKey = n => M.inScale(n, S()), lo = drum ? 0 : Math.max(0, Math.min(24, Math.floor((Math.min(...used, 60) - 5) / 12) * 12)), hi = drum ? names.length - 1 : Math.min(127, Math.max(96, Math.ceil((Math.max(...used, 60) + 5) / 12) * 12)); // (C1 to C7, or whole octaves past them: a new note doesn't move the rows)
  // the rows, top to bottom: every one, the key's, or those with notes
  let rows = Array.from({ length: hi - lo + 1 }, (_, i) => drum ? i : hi - i); if (fold === 3) { const r = rows.filter(n => used.has(n) || (drum && n === U.pad)); if (used.size) rows = r; } else if (fold === 1 && !drum) rows = rows.filter(n => inKey(n) || used.has(n));
  const rowOf = n => rows.indexOf(n), len = n => drum ? E.padLength(pat(), n) : pat().len, grid = E.gridLength(p, drum), snap = () => +R().snap || 0, TOP = 20;
  let RH = drum ? 30 : 15, W = 600;
  // cyclic meter & microtonal tuning metadata for this track
  const mi = I18n() && I18n().meterInfo ? I18n().meterInfo(S().meter, spb) : { unmetered: false, groups: [], accents: [], label: '' };
  const activeTuning = tr.tuning || S().tuning || null;
  const microOf = n => (!drum && activeTuning && I18n() && I18n().microtonalLabel) ? I18n().microtonalLabel(n, activeTuning, S().key || 0) : null;
  const hasMicro = !drum && !!microOf(61);
  // what More has to know of the editor, and the lane it puts under the notes
  const w88 = writing(), ctx = { k, t, pi, pat, drum, spb, grid, names, col, tr, rows, sel, run, can, front, hear: n => hear(n), x: s => x(s), sw: () => sw(), RH: () => RH, rowOf, where: e => where(e), drag: (...a) => drag(...a), redraw: () => draw() }, low = w88 && w88.low(ctx), LOUD = low ? low.H : 58, KW = drum ? 128 : hasMicro ? 88 : low ? 76 : 54;
  // (each is as large as its notes, with a canvas in it no larger than what is seen of it, so any zoom costs the same)
  const pane = at => h('div', at, h('canvas')), cv = pane({ class: 'neg', tabindex: 0, role: 'application', 'data-k': 'roll', 'aria-label': (drum ? trT('notes.drumGrid', 'Drum grid') : trT('notes.notes', 'Notes')) + '. Number keys choose a tool. Arrows move what is selected, Delete removes it.' }), ruler = pane({ class: 'ner' }), loud = pane({ class: 'nel', 'data-k': 'loud', 'aria-label': low ? low.name + ', a value for each cell. Drag across it to draw' : 'How loud each one is' }), heads = h('div', { class: 'neh' });
  const roll = h('div', { class: 'roll ne', 'data-scroll': 'roll' + t, style: { '--kw': KW + 'px' } }, h('div', { class: 'nei' }, h('span', { class: 'nec' }), ruler, heads, cv, h('span', { class: 'nec nelh' + (low ? ' low' : '') }, h('b', null, low ? low.name : drum ? trT('notes.loudness', 'Loudness') : trT('notes.loud', 'Loud')), (low ? low.note : drum) && h('small', null, low ? low.note : names[U.pad])), loud, h('i', { class: 'nep' })));
  const at = n => n.s + (n.o || 0) / 100, x = s => s * W / grid, sw = () => W / grid, wide = n => drum ? 1 : n.l, y = n => rowOf(n) * RH;

  // ---- drawing
  let box = null, drawn = null;
  const seenNow = HT => { const a = clamp(roll.scrollLeft, 0, W), b = clamp(roll.scrollTop, 0, HT); return [a, Math.min(W, a + roll.clientWidth), b, Math.min(HT, b + roll.clientHeight)]; };
  /** the part of a pane that is seen, and some round it, to draw on as if it were all there */
  const on2 = (el, ht) => { const [a, b, u, v] = seenNow(rows.length * RH), x0 = Math.floor(Math.max(0, a - 200)), x1 = Math.ceil(Math.min(W, b + 200)), y0 = el === cv ? Math.floor(Math.max(0, u - 200)) : 0, y1 = el === cv ? Math.ceil(Math.min(ht, v + 200)) : ht, q = el.firstChild;
    el.style.width = W + 'px'; el.style.height = ht + 'px'; const c = sized(q, Math.max(1, x1 - x0), Math.max(1, y1 - y0)); q.style.left = x0 + 'px'; q.style.top = y0 + 'px'; c.translate(-x0, -y0); if (el === cv) drawn = [x0, x1, y0, y1]; return c; };
  const draw = () => {
    const q = pat(); if (!q || !cv.isConnected) return; const on = new Set(sel()), HT = rows.length * RH, c = on2(cv, HT), beat = beatSteps;
    rows.forEach((n, r) => {
      if (!drum) { c.fillStyle = inKey(n) ? '#fff' : '#edf0f0'; c.fillRect(0, r * RH, W, RH); if (n % 12 === (S().key || 0)) { c.fillStyle = `color-mix(in srgb, ${col} 9%, #fff)`; c.fillRect(0, r * RH, W, RH); } return; }
      c.fillStyle = n === U.pad ? `color-mix(in srgb, ${col} 12%, #fff)` : '#fff'; c.fillRect(0, r * RH, W, RH);
      for (let s = 0; s < len(n); ++s) { c.fillStyle = Math.floor(s / beat) % 2 ? '#eff2f2' : '#e2e7e7'; c.beginPath(); c.roundRect(x(s) + 1.5, r * RH + 2, sw() - 3, RH - 4, Math.min(5, sw() / 4)); c.fill(); }
    });
    if (mi.unmetered) {
      c.save(); c.setLineDash([3, 4]); c.strokeStyle = '#d3d8d8'; c.lineWidth = 1;
      for (let i = beat; i < grid; i += beat) { c.beginPath(); c.moveTo(x(i) + 0.5, 0); c.lineTo(x(i) + 0.5, HT); c.stroke(); }
      c.restore();
    } else {
      for (let i = 0; i <= grid; ++i) { const bar = i % spb === 0, bt = i % beat === 0; if (drum && !bar && !bt) continue; c.fillStyle = bar ? '#9aa1a2' : bt ? '#cdd3d3' : '#eceeee'; c.fillRect(Math.min(x(i), W - 1), 0, 1, HT); }
      if (mi.groups && mi.groups.length) {
        for (let b0 = 0; b0 < grid; b0 += spb) {
          for (const ac of mi.accents) {
            const px = Math.min(x(b0 + ac.step), W - 1);
            c.save();
            if (ac.kind === 'sam') { c.fillStyle = '#1c1e21'; c.globalAlpha = 0.52; c.fillRect(px, 0, 2, HT); }
            else if (ac.kind === 'khali') { c.setLineDash([4, 3]); c.strokeStyle = '#6c767a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px + 0.5, 0); c.lineTo(px + 0.5, HT); c.stroke(); }
            else { c.fillStyle = col; c.globalAlpha = 0.42; c.fillRect(px, 0, 1.5, HT); }
            c.restore();
          }
        }
      }
    }
    if (w88) { w88.under(ctx, c); c.globalAlpha = w88.faint(ctx) ? 0.35 : 1; }
    q.notes.forEach((n, i) => { const r = rowOf(n.n); if (r < 0) return; const X = x(at(n)) + 1.5, w = Math.max(5, wide(n) * sw() - 3), Y = r * RH + (drum ? 2 : 1.5), H = RH - (drum ? 4 : 3), f = n.v / 127, k = Math.min(5, w / 3);
      c.save(); c.beginPath(); c.roundRect(X, Y, w, H, k); c.fillStyle = drum ? `color-mix(in srgb, ${col} 34%, #fff)` : `color-mix(in srgb, ${col} ${Math.round(45 + f * 55)}%, #fff)`; c.fill();
      if (drum) { c.clip(); c.fillStyle = col; c.fillRect(X, Y + H * (1 - f), w, H * f); } c.restore();
      if (n.r > 1) { c.fillStyle = '#fff'; for (let j = 1; j < n.r; ++j) c.fillRect(X + w * j / n.r - 0.5, Y, 1, H); } if (n.p < 100) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X + 6, Y + H / 2, 2, 0, 7); c.fill(); }
      if (on.has(i)) { c.strokeStyle = '#1c1e21'; c.lineWidth = 2.5; c.beginPath(); c.roundRect(X, Y, w, H, k); c.stroke(); } });
    c.globalAlpha = 1; if (w88) w88.over(ctx, c);
    if (box) { const [a, b, d, e] = box; c.fillStyle = 'rgba(28,30,33,.10)'; c.strokeStyle = '#1c1e21'; c.lineWidth = 1; c.fillRect(a, b, d - a, e - b); c.strokeRect(a + 0.5, b + 0.5, d - a, e - b); }
    const u = on2(ruler, TOP); u.fillStyle = '#eceeee'; u.fillRect(0, 0, W, TOP); u.font = '600 11px "Avenir Next", system-ui, sans-serif'; u.textBaseline = 'middle';
    if (mi.unmetered) {
      u.fillStyle = '#5d6569'; u.fillText(mi.label || trT('meter.freeShort', 'Free'), 6, TOP / 2);
    } else {
      for (let i = 0; i < grid; i += beat) { const bar = i % spb === 0; u.fillStyle = bar ? '#7d8485' : '#bcc3c3'; u.fillRect(x(i), bar ? 0 : 12, 1, TOP); if (bar || sw() * beat > 44) { u.fillStyle = bar ? '#1c1e21' : '#6a7073'; u.fillText(bar ? (i === 0 && mi.groups && mi.groups.length ? '1 \u00b7 ' + mi.label : String(i / spb + 1)) : (Math.floor(i / spb) + 1) + '.' + (i % spb / beat + 1), x(i) + 5, TOP / 2); } }
      if (mi.groups && mi.groups.length) {
        for (let b0 = 0; b0 < grid; b0 += spb) {
          for (const ac of mi.accents) {
            const px = x(b0 + ac.step);
            u.fillStyle = ac.kind === 'sam' ? '#1c1e21' : ac.kind === 'khali' ? '#6c767a' : col;
            u.beginPath();
            u.arc(px + 4, TOP - 4, ac.kind === 'sam' ? 2.6 : 2, 0, Math.PI * 2);
            if (ac.kind === 'khali') { u.strokeStyle = '#6c767a'; u.lineWidth = 1.2; u.stroke(); } else u.fill();
          }
        }
      }
    }
    const v = on2(loud, LOUD); v.fillStyle = '#f7f8f8'; v.fillRect(0, 0, W, LOUD); v.fillStyle = '#d0d5d5'; v.fillRect(0, 0, W, 1); if (low) return low.draw(v, W, LOUD); for (let i = 0; i <= grid; i += beat) { v.fillStyle = i % spb ? '#e6eaea' : '#cdd3d3'; v.fillRect(x(i), 0, 1, LOUD); }
    q.notes.forEach((n, i) => { if (rowOf(n.n) < 0 && !drum) return; const mine = on.size ? on.has(i) : !drum || n.n === U.pad, H = n.v / 127 * (LOUD - 8), w = clamp(sw() - 5, 4, 14); v.globalAlpha = mine ? 1 : 0.18; v.fillStyle = col; v.beginPath(); v.roundRect(x(at(n)) + 2, LOUD - H, w, H, [3, 3, 0, 0]); v.fill(); v.globalAlpha = 1; });
  };
  /** how large a step and a row are: as the zoom says, or, where it has not been set, as fits */
  const measure = (px, py) => { const room = roll.clientHeight - TOP - LOUD, wide0 = roll.clientWidth - KW, touch = matchMedia('(pointer: coarse)').matches, fitX = Math.max(wide0 / grid, w88 && w88.shown(ctx) ? 10 : (drum ? 22 : 14) * (touch ? 1.8 : 1)), fitY = drum ? clamp(Math.floor(room / rows.length), touch ? 38 : 28, touch ? 46 : 40) : touch ? 26 : 15; // (a finger needs more room than a pointer)
    A.rollFit = { x: fitX, y: fitY, least: wide0 / grid };
    W = Math.max(wide0, grid * (px || fitX)); RH = py || fitY; roll.style.setProperty('--rh', RH + 'px'); roll.classList.toggle('big', RH >= 19); cv.style.width = ruler.style.width = loud.style.width = W + 'px'; cv.style.height = rows.length * RH + 'px'; };
  const zoomed = () => { const z = R().zoom[drum ? 'drum' : 'notes']; return [z.x, z.y]; }, keyNow = [k, t, pi].join('.');
  // (what is in the middle stays there, at another size or in another place)
  const half = () => [(roll.clientWidth - KW) / 2, (roll.clientHeight - TOP - LOUD) / 2], note = () => { const [a, b] = half(); seen[keyNow] = { row: (roll.scrollTop + b) / RH, step: (roll.scrollLeft + a) / sw(), hi, fold, xs: Math.round(roll.scrollLeft / sw()), top: roll.scrollTop, left: roll.scrollLeft, rh: RH, sw: sw() }; if (U.k === k && U.t === t) R().xs = seen[keyNow].xs; };
  const fit = () => {
    if (!roll.isConnected) return; const mine = U.k === k && U.t === t, xs = R().xs; measure(...zoomed()); const was = seen[keyNow], [a0, b0] = half();
    if (was && was.fold === fold) { roll.scrollTop = (was.row + (drum || fold ? 0 : hi - was.hi)) * RH - b0; if (was.rh === RH) roll.scrollTop = was.top + (drum || fold ? 0 : hi - was.hi) * RH; roll.scrollLeft = mine && was.xs !== xs ? xs * sw() : was.sw === sw() ? was.left : was.step * sw() - a0; } else if (!drum) { const m = used.size ? (Math.min(...used) + Math.max(...used)) / 2 : homeNote(tr); let r = rows.findIndex(n => n <= m); if (r < 0) r = rows.length / 2; roll.scrollTop = r * RH - (roll.clientHeight - TOP - LOUD) / 2; }
    draw(); note(); roll.onscroll = () => { note(); const [a, b, u, v] = seenNow(rows.length * RH); if (!drawn || a < drawn[0] || b > drawn[1] || u < drawn[2] || v > drawn[3]) draw(); };
  };

  // ---- the rows' names: a pad plays, and its menu fills, clears or shifts its row
  const rowMenu = (el, n) => menu(el, [{ head: names[n] }, ...[[1, 'every step'], [2, 'every 2 steps'], [beatSteps, 'every beat'], [beatSteps * 2, 'every 2 beats']].filter(([e], i, l) => e >= 1 && l.findIndex(z => z[0] === e) === i).map(([every, word]) => ({ label: 'Fill ' + word, go: () => run('drum.fill', { pad: n, every }) })), !triple && spb >= 8 && { label: 'Fill beats 2 and 4', go: () => run('drum.fill', { pad: n, every: beatSteps * 2, from: beatSteps }) }, '-',
    { label: 'Shift a step earlier', off: !can('drum.shift', { pad: n, by: -1 }), go: () => run('drum.shift', { pad: n, by: -1 }) }, { label: 'Shift a step later', off: !can('drum.shift', { pad: n, by: 1 }), go: () => run('drum.shift', { pad: n, by: 1 }) }, '-',
    { label: 'Select the row', go: () => { run('sel.set', { idxs: pat().notes.map((q, i) => q.n === n ? i : -1).filter(i => i >= 0) }); paint(); } }, { label: 'Clear the row', bad: true, off: !can('drum.clear', { pad: n }), go: () => run('drum.clear', { pad: n }) }], { label: names[n] });
  heads.append(...rows.map(n => drum ? h('div', { class: 'nerow' + (n === U.pad ? ' on' : '') }, h('button', { type: 'button', class: 'nen', 'data-k': 'row' + n, 'aria-pressed': String(n === U.pad), title: 'Hear it, and choose its row', onpointerdown: () => { M.start(); run('drum.pad', { pad: n, tap: true }); }, onclick: e => { if (!e.detail) run('drum.pad', { pad: n, tap: true }); U.pad = n; paint(); } }, names[n]), h('button', { type: 'button', class: 'nem', 'data-k': 'rowmenu' + n, 'aria-label': 'Fill, shift or clear ' + names[n], onclick: e => { U.pad = n; rowMenu(e.currentTarget, n); } }, icon('more', 14)))
    : (() => { const ml = microOf(n), lbl = ml ? ml.label : noteTxt(n), isBlack = !ml && BLACK.includes(n % 12), show = !!ml || n % 12 === 0 || (fold && !isBlack); return h('button', { type: 'button', tabindex: -1, class: 'nekey' + (isBlack ? ' bl' : '') + (ml ? ' micro' : '') + (ml && ml.offset ? ' off' : ''), title: ml ? ml.title : undefined, 'aria-label': ml ? ml.title : noteTxt(n), onpointerdown: () => heard(t, n) }, show ? lbl : !isBlack && h('span', { class: 'nx' }, lbl)); })()));

  // ---- pressing
  const where = ev => { const r = cv.getBoundingClientRect(), z = cv.offsetWidth / r.width || 1, X = (ev.clientX - r.left) * z, Y = (ev.clientY - r.top) * z; return { // (a page may show it larger or smaller)
      X, Y, s: clamp(X / sw(), 0, grid - 0.001), n: rows[clamp(Math.floor(Y / RH), 0, rows.length - 1)] }; };
  const hit = w => { const q = pat().notes; for (let i = q.length; i--;) { const n = q[i]; if (n.n === w.n && w.s >= at(n) && w.s < at(n) + Math.max(wide(n), 6 / sw())) return i; } return -1; };
  const start = s => { const k = snap(); return k ? Math.floor(s / k) * k : Math.floor(s); }, taken = (s, n) => pat().notes.some(q => q.n === n && (drum ? q.s === s : s >= q.s && s < q.s + q.l));
  /** a note put at a place, if it is free */
  const put = (s0, n, l, id, ns = [n]) => { const s = start(s0); ns = ns.filter(q => !taken(s, q)); if (s >= len(n) || !ns.includes(n)) return -1; const o = snap() ? 0 : Math.round((s0 - s) * 100), was = pat().notes.length; if (!run('note.add', { notes: ns.map(q => ({ s, n: q, l: drum ? 1 : Math.min(l, len(q) - s), o })) }, id)) return -1; return was; }; // (gives the first one's place; ns: the chord a press writes)
  let off = null; // (stops the drag under way, as if it had not been)
  const drag = (e0, move, end) => { const el = e0.currentTarget; el.setPointerCapture(e0.pointerId); P.dragging = true; const m = ev => { move(ev); draw(); }, stop = off = () => { off = null; el.removeEventListener('pointermove', m); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); P.dragging = false; }, up = ev => { stop(); if (end) end(ev); paint(); }; el.addEventListener('pointermove', m); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); draw(); };
  const hear = (n, v) => { if (!playing()) heard(t, n, v); };
  let count = 0, born = 0;
  const moving = (ev, i, id) => { // what is selected goes where the pointer does; the end of a note is its length
    const n0 = pat().notes[i], from = where(ev), idx = sel().slice(), first = idx.map(k => ({ ...pat().notes[k] }));
    if (!drum && (at(n0) + n0.l - from.s) * sw() < 8 && n0.l * sw() > 16) { const k0 = n0.l; let was = 0; return drag(ev, e => { const k = snap(), d = where(e).s - from.s, least = Math.min(...first.map(f => f.l)); let dl = k ? Math.round((k0 + d) / k) * k - k0 : d; if (k) { dl = Math.max(1 - least, Math.round(dl)); if (dl !== was) run('sel.length', { dl: dl - was }, id); was = dl; } else { dl = Math.max(0.1 - least, dl); if (Math.abs(dl - was) > 0.01) { run('sel.stretch', { dl: dl - was }, id); was = dl; } } }, () => { U.len = pat().notes[i] ? pat().notes[i].l : U.len; }); }
    let moved = 0, copied = !ev.altKey; const minS = Math.min(...first.map(f => f.s)), maxS = Math.min(...first.map(f => len(f.n) - 1 - f.s)), top = Math.min(...first.map(f => rowOf(f.n))), low = Math.max(...first.map(f => rowOf(f.n))), r0 = rowOf(n0.n); let row = r0;
    drag(ev, e => { const w = where(e), k = snap(), raw = w.s - from.s; if (Math.abs(w.X - from.X) + Math.abs(w.Y - from.Y) < 4 && !moved && row === r0) return;
      const ds = clamp(k ? Math.round(raw / k) * k : Math.round(raw * 100) / 100, -minS, maxS), r1 = clamp(r0 + rowOf(w.n) - rowOf(from.n), r0 - top, rows.length - 1 - (low - r0)), go = [ds - moved, rows[r1] - rows[row]]; if (!go[0] && !go[1]) return;
      if (!copied) { copied = true; run('sel.copyTo', { ds: Math.round(go[0]), dn: go[1] }, id); } else run('sel.move', { ds: go[0], dn: go[1] }, id);
      if (go[1]) { hear(rows[r1], n0.v); if (drum) U.pad = rows[r1]; } moved = ds; row = r1; });
  };
  const louder = (ev, i, id) => { if (!sel().includes(i)) run('sel.set', { idxs: [i] }); const idx = sel().slice(), from = idx.map(k => pat().notes[k].v), y0 = ev.clientY; drag(ev, e => run('notes.set', { to: idx.map((k, j) => [k, { v: from[j] + Math.round(y0 - e.clientY) }]) }, id), () => hear(pat().notes[i].n, pat().notes[i].v)); };
  const erase = (ev, id, row) => { const kill = e => { const w = where(e), i = hit(row == null ? w : { ...w, n: row }); if (i >= 0) run('notes.erase', { idxs: [i] }, id); }; kill(ev); drag(ev, kill); };
  const painting = (ev, id, row) => { let last = null; const dab = e => { const w = where(e), n = row ?? w.n, a = last ?? w.s, k = snap() || 1; for (let s = a; ; s += Math.sign(w.s - a) * k) { const over = w.s >= a ? s > w.s : s < w.s; put(start(over ? w.s : s), n, k, id); if (over || w.s === a) break; } last = w.s; }; dab(ev); hear(row ?? where(ev).n); drag(ev, dab); };
  const lasso = ev => { const w = where(ev), was = ev.shiftKey ? sel().slice() : []; drag(ev, e => { const z = where(e); box = [Math.min(w.X, z.X), Math.min(w.Y, z.Y), Math.max(w.X, z.X), Math.max(w.Y, z.Y)]; }, () => { const b = box; box = null; run('sel.set', { idxs: was.concat(b ? pat().notes.map((n, i) => { const r = rowOf(n.n); return r >= 0 && x(at(n) + wide(n)) > b[0] && x(at(n)) < b[2] && (r + 1) * RH > b[1] && r * RH < b[3] ? i : -1; }).filter(i => i >= 0) : []) }); }); };
  const onNotes = ev => {
    if (ev.button) return; ev.preventDefault(); cv.focus({ preventScroll: true }); const w = where(ev), i = hit(w), id = 'ne' + (++count) + performance.now(); if (w88 && w88.down(ctx, ev, w)) return; front(); let z = tool(); if (ev.metaKey) z = z === 1 ? 0 : 1; if (drum) U.pad = w.n;
    if (z === 4) return erase(ev, id); if (z === 3) return painting(ev, id); if (z === 7) return i >= 0 ? louder(ev, i, id) : lasso(ev);
    if (z === 5) { if (i >= 0) { const c = snap() || 1; run('note.split', { i, at: Math.round(w.s / c) * c }); } return; } if (z === 6) { if (i >= 0) run('note.join', { i }); return; }
    if (z === 0 && drum) return i >= 0 ? erase(ev, id, w.n) : painting(ev, id, w.n);
    if (i < 0 && z === 1) return lasso(ev);
    if (i < 0) { const ns = w88 && tr.mode === 0 && z === 0 ? w88.pitches(w.n) : [w.n], j = put(w.s, w.n, U.len || Math.max(2, snap()), id, ns); if (j < 0) return; born = performance.now(); run('sel.set', { idxs: pat().notes.map((_, q) => q).slice(j) }); pat().notes.slice(j).forEach(q => hear(q.n)); const n = pat().notes[j]; let l0 = n.l; return drag(ev, e => { const c = snap() || 1, l = clamp(Math.ceil((where(e).s - n.s) / c) * c, 1, len(n.n) - n.s); if (Math.abs(where(e).X - w.X) > 4 && l !== l0) { run('sel.length', { dl: Math.round(l - l0) }, id); l0 = U.len = l; } }); }
    if (ev.shiftKey) { run('sel.toggle', { i }); return paint(); } if (!sel().includes(i)) run('sel.set', { idxs: [i] }); hear(w.n, pat().notes[i].v); moving(ev, i, id);
  };
  cv.addEventListener('pointerdown', onNotes);
  cv.addEventListener('dblclick', ev => { const w = where(ev), i = hit(w), z = tool(); if (z === 1 && i < 0) { const j = put(w.s, w.n, U.len || 2); if (j >= 0) { run('sel.set', { idxs: [j] }); hear(w.n); } } else if (i >= 0 && (z === 1 || (z === 0 && !drum)) && performance.now() - born > 700) run('notes.erase', { idxs: [i] }); });
  cv.addEventListener('contextmenu', ev => { ev.preventDefault(); const w = where(ev), i = hit(w); if (i >= 0 && !sel().includes(i)) run('sel.set', { idxs: [i] }); draw(); const it = (label, id, note, bad) => ({ label, note, bad, off: !can(id), go: () => { run(id); paint(); } });
    menu({ getBoundingClientRect: () => ({ left: ev.clientX, right: ev.clientX, top: ev.clientY, bottom: ev.clientY }), focus: () => cv.focus() }, [it('Cut', 'sel.cut', '\u2318X'), it('Copy', 'sel.copy', '\u2318C'), it('Paste', 'sel.paste', '\u2318V'), it('Duplicate', 'sel.dup', '\u2318D'), '-', it('Select all', 'sel.all', '\u2318A'), it('Quantise', 'sel.quantize'), it('Reverse', 'sel.reverse'), !drum && it('Split in two', 'sel.split'), !drum && it('Join', 'sel.join'), '-', it('Delete', 'sel.delete', '\u232b', true)], { label: 'Notes' }); });
  if (host) cv.addEventListener('keydown', ev => { front(); if (keys(ev)) { ev.preventDefault(); ev.stopPropagation(); } });
  // the loudness lane: drag across it to draw; it changes what is selected, else the row in front or every note there
  const onLoud = ev => { if (ev.button) return; ev.preventDefault(); if (low) { front(); return low.down(ev, e => { const r = loud.getBoundingClientRect(), z = loud.offsetWidth / r.width || 1; return { s: (e.clientX - r.left) * z / sw(), y: (e.clientY - r.top) * z, H: LOUD }; }); } const id = 'lo' + (++count) + performance.now(), pick = sel().slice(); let last = null;
    const set = e => { const r = loud.getBoundingClientRect(), z = loud.offsetWidth / r.width || 1, a = { s: (e.clientX - r.left) * z / sw(), v: clamp((1 - ((e.clientY - r.top) * z - 4) / (LOUD - 8)) * 127, 1, 127) }, b = last || a, l = Math.min(a.s, b.s), u = Math.max(a.s, b.s), to = [];
      pat().notes.forEach((n, i) => { const m = at(n); if (pick.length ? !pick.includes(i) : drum && n.n !== U.pad) return; if (Math.floor(l) <= m && m <= u) { const f = a.s === b.s ? 1 : clamp((m + 0.5 - b.s) / (a.s - b.s), 0, 1); to.push([i, { v: Math.round(b.v + (a.v - b.v) * f) }]); } }); if (to.length) run('notes.set', { to }, id); last = a; };
    set(ev); drag(ev, set); };
  loud.addEventListener('pointerdown', onLoud);

  // ---- fingers. One that moves scrolls, as anywhere. A tap does what the tool does, and so does a finger held still for a moment and
  // then moved. The brush, the eraser and a note that is chosen take it at once. Two only ever scroll: what the first began is taken back
  const fingers = new Set(); let held = null, top0 = null, two = null;
  const last = () => window.S88Doc.history[window.S88Doc.history.length - 1];
  const press = () => { const q = held; if (!q) return; held = null; clearTimeout(q.wait); top0 = last(); (q.on === cv ? onNotes : onLoud)({ currentTarget: q.on, pointerId: q.id, button: 0, clientX: q.x, clientY: q.y, preventDefault() {} }); };
  const letBe = () => { if (held) clearTimeout(held.wait); held = null; }, calledOff = () => { letBe(); if (!off) return; off(); box = null; if (w88) w88.quit(); for (let i = 0; i < 9 && last() !== top0 && window.S88Doc.canUndo(); ++i) C.exec('edit.undo'); run('sel.set', { idxs: [] }); };
  roll.addEventListener('pointerdown', ev => { if (ev.pointerType !== 'touch') return; fingers.add(ev.pointerId); const on = [cv, loud].find(e => e.contains(ev.target)); if (on) ev.stopPropagation(); if (fingers.size > 1) return calledOff(); if (!on) return;
    held = { id: ev.pointerId, on, x: ev.clientX, y: ev.clientY, wait: setTimeout(press, 240) }; if (on === loud || [3, 4].includes(tool()) || sel().includes(hit(where(ev)))) press(); }, true);
  roll.addEventListener('pointermove', ev => { if (held && held.id === ev.pointerId && Math.hypot(ev.clientX - held.x, ev.clientY - held.y) > 8) letBe(); }, true);
  const lifted = ev => { if (!fingers.delete(ev.pointerId) || !held) return; if (ev.type === 'pointerup') press(); else letBe(); };
  roll.addEventListener('pointerup', lifted, true); roll.addEventListener('pointercancel', lifted, true);
  const mid = ev => [(ev.touches[0].clientX + ev.touches[1].clientX) / 2, (ev.touches[0].clientY + ev.touches[1].clientY) / 2];
  roll.addEventListener('touchstart', ev => { two = ev.touches.length === 2 ? mid(ev) : null; }, { passive: true });
  roll.addEventListener('touchmove', ev => { if (!ev.cancelable) return; if (off) return ev.preventDefault(); if (!two || ev.touches.length !== 2) return; ev.preventDefault(); const m = mid(ev); roll.scrollLeft -= m[0] - two[0]; roll.scrollTop -= m[1] - two[1]; two = m; }, { passive: false });

  // ---- the toolbar, and what is chosen
  const T = TOOLS.map((x, i) => [...x, i + 1]).filter(x => x[drum ? 4 : 3]), now = T.find(x => x[2] === tool()) || T[1], grids = [[spb, trT('notes.bar', 'Bar')], [beatSteps, trT('notes.beat', 'Beat')], [beatSteps / 2, trT('notes.halfBeat', 'Half beat')], [1, trT('notes.step', 'Step')], [0, trT('notes.off', 'Off')]].filter(([v], i, l) => (v >= 1 || !v) && l.findIndex(z => z[0] === v) === i);
  const bar = h('div', { class: 'nebar' }, h('div', { class: 'pl-seg', role: 'group', 'aria-label': trT('notes.tools', 'Tools') }, T.map(x => h('button', { type: 'button', 'data-k': 'tool:' + x[0], 'aria-pressed': String(x === now), 'aria-label': trT('notes.' + x[0].toLowerCase(), x[0]), title: trT('notes.' + x[0].toLowerCase(), x[0]) + ' (' + x[5] + '). ' + x[drum ? 4 : 3], onclick: () => { run(x[1]); paint(); } }, icon('t' + (x[0] === 'Loudness' ? 'loud' : x[0].toLowerCase()), 20, 1.9)))), h('span', { class: 'netip' }, h('b', null, trT('notes.' + now[0].toLowerCase(), now[0])), ' ', now[drum ? 4 : 3]), h('span', { class: 'sp' }),
    h('label', null, trT('notes.snap', 'Snap'), h('select', { class: 'pl-pick', 'data-k': 'snap', 'aria-label': trT('notes.snap', 'Snap'), onchange: e => { run('roll.snap', { value: grids[e.target.selectedIndex][0] }); paint(); } }, grids.map(([v, w]) => h('option', { selected: v === snap() }, w)))),
    h('label', null, trT('notes.rows', 'Rows'), h('select', { class: 'pl-pick', 'data-k': 'fold', 'aria-label': trT('notes.rows', 'Rows'), onchange: e => { run('roll.fold', { value: [0, 1, 3].filter(v => v !== 1 || !drum)[e.target.selectedIndex] }); paint(); } }, (drum ? [[0, trT('notes.all', 'All')], [3, trT('notes.inUse', 'In use')]] : [[0, trT('notes.all', 'All')], [1, trT('notes.inKey', 'In the key')], [3, trT('notes.inUse', 'In use')]]).map(([v, w]) => h('option', { selected: v === fold }, w)))),
    h('div', { class: 'pl-seg', role: 'group', 'aria-label': trT('notes.zoom', 'Zoom') }, [['minus', 'Zoom out', trT('notes.zoomOut', 'Zoom out'), { axis: 'both', d: -1 }], ['plus', 'Zoom in', trT('notes.zoomIn', 'Zoom in'), { axis: 'both', d: 1 }]].map(([i, dk, w, a]) => h('button', { type: 'button', 'data-k': dk, 'aria-label': w, title: w, disabled: !can('roll.zoom', a), onclick: () => { run('roll.zoom', a); paint(); } }, icon(i, 16))), h('button', { type: 'button', 'data-k': 'zoomfit', title: 'The size it was at first', disabled: !zoomed().some(Boolean), onclick: () => { run('roll.zoom', { axis: 'both', to: 0 }); paint(); } }, trT('notes.fit', 'Fit'))),
    U.docked && g.settle && h('button', { type: 'button', class: 'pl-b', 'data-k': 'fillwin', 'aria-label': trT('notes.fillWindow', 'Fill the window with the notes'), title: trT('notes.fillWindow', 'Fill the window with the notes'), onclick: () => g.settle('t' + t + '.p' + k) }, icon('fillwin', 16)),
    choice(trT('notes.patternLength', 'Pattern length'), [1, 2, 4].map(n => [n, n + (n > 1 ? ' bars' : ' bar')]), p.len / spb, n => run('pattern.len', { value: n * spb })), h('button', { type: 'button', class: 'pl-b', 'data-k': 'double', disabled: !can('pattern.double'), title: 'Twice as long, with the notes again in the second half', onclick: () => run('pattern.double') }, trT('notes.double', 'Double')), w88 && w88.bar(ctx, tr.mode === 0 && now[0] === 'Pencil'));
  const picked = sel().filter(i => p.notes[i]), one = p.notes[picked[0]], uses = S().sections.filter((_, q) => patAt(q, t) === pi).length;
  const all = (label, f, o) => [h('label', null, label), slider(Object.assign({ id: 'n.' + f, label, value: one[f], max: 100, color: col, set: (v, id) => { run('sel.field', { k: f, value: Math.round(v) }, id); draw(); }, done: () => { paint(); const q = pat().notes[picked[0]]; if (q) hear(q.n, q.v); } }, o))], b = (label, id, args) => h('button', { type: 'button', class: 'pl-b', disabled: !can(id, args), 'data-k': id + (args && (args.every || args.by) ? '.' + (args.every || args.by) : ''), onclick: () => { run(id, args); paint(); } }, label);
  const side = h('div', { class: 'side' }, one ? [h('b', null, picked.length > 1 ? picked.length + (drum ? ' hits' : ' notes') : drum ? names[one.n] : (microOf(one.n) ? microOf(one.n).label : noteTxt(one.n))), h('div', null, all(trT('notes.loudness', 'Loudness'), 'v', { min: 1, max: 127 })), h('div', null, all(trT('notes.chance', 'Chance'), 'p', { about: 'How often it plays' })), h('div', null, all(trT('notes.repeats', 'Repeats'), 'r', { min: 1, max: 8 })), h('div', { class: 'two' }, b(trT('notes.duplicate', 'Duplicate'), 'sel.dup'), b(trT('notes.remove', 'Remove'), 'sel.delete'))]
    : [uses > 1 && [h('button', { type: 'button', class: 'pl-b', onclick: () => { run('cell.copyNotes', { k, t }); say('Only ' + secName(k) + ' changes now'); paint(); } }, trT('notes.makeDifferent', 'Make this one different')), h('p', null, 'These notes play in ' + uses + ' places. A change here changes them all.')],
      drum && [h('b', null, names[U.pad]), h('label', null, trT('notes.hitEvery', 'A hit every')), h('div', { class: 'two' }, b(trT('notes.beat', 'Beat'), 'drum.fill', { pad: U.pad, every: Math.max(1, beatSteps) }), b('2 steps', 'drum.fill', { pad: U.pad, every: 2 }), b(trT('notes.step', 'Step'), 'drum.fill', { pad: U.pad, every: 1 }), b(trT('notes.clearRow', 'Clear'), 'drum.clear', { pad: U.pad })), h('label', null, trT('notes.shiftRow', 'Shift the row')), h('div', { class: 'two' }, b(trT('notes.earlier', 'Earlier'), 'drum.shift', { pad: U.pad, by: -1 }), b(trT('notes.later', 'Later'), 'drum.shift', { pad: U.pad, by: 1 }))],
      !drum && !p.notes.length && h('p', null, trT('notes.pressToAdd', 'Press anywhere to add a note.'))]);
  body.append(bar, h('div', { class: 'nemid' }, roll, w88 && w88.panel(ctx) || side)); requestAnimationFrame(fit); live = { t, pi, e: roll.querySelector('.nep'), sw, KW };
}
/** the keys, wherever the pointer is, while the notes are in front. The commands say which they are */
const keys = e => {
  if (((!U.host || U.docked) && (U.tab !== 'notes' || U.shut || U.view === 'remix')) || e.altKey || document.querySelector('.pl-pop, .browse') || patAt(U.k, U.t) < 0) return false; const cmd = e.metaKey || e.ctrlKey, drum = S().tracks[U.t].mode === 3;
  if (!cmd && /^[1-7]$/.test(e.key)) { const x = TOOLS[e.key - 1]; if (!x[drum ? 4 : 3]) return false; run0(x[1]); paint(); return true; }
  const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Escape: 'esc', Backspace: 'backspace', Delete: 'delete' }[e.key] || e.key.toLowerCase(), key = (cmd ? 'cmd+' : '') + (e.shiftKey ? 'shift+' : '') + k; if (!cmd && k.length === 1) return false;
  if (/left|right|up|down/.test(k) && e.target.closest('[role=slider], [role=group]')) return false;
  const c = C.all().find(q => /^sel\./.test(q.id) && (q.keys || []).includes(key)); if (!c) return false; aim(); const a = c.keyArgs ? c.keyArgs(C.ctx(), drum && /up|down/.test(k) ? key.replace(/up|down/, z => z === 'up' ? 'down' : 'up') : key) : {}; if (!C.can(c.id, a)) return k !== 'esc' && /back|del/.test(k); run0(c.id, a, c.id === 'sel.nudge' ? 'nudge' : null); paint(); return true;
};
/** where it is playing, each frame */
const tick = () => { if (!live || !live.e.isConnected) return; const s = playing() && (S().tracks[live.t].cur === live.pi || (M.status && M.status.cur && M.status.cur[live.t] === live.pi)) ? A.playStep(live.t) : null; live.e.style.display = s == null ? 'none' : 'block'; if (s != null) live.e.style.transform = `translateX(${live.KW + s * live.sw()}px)`; };
return { notes, keys, tick, run: run0 };
};
})();
