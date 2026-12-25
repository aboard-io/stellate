// The song editor and its rooms. The library map loads separately on first use.
// Defines window.S88Surface.
(function () {
'use strict';
const msg = window.S88L10n.t;
const musicLabels = window.S88MusicLabels;
const M = window.S88, A = window.S88App, Doc = window.S88Doc, O = window.S88Ops, E = window.S88Edits, P = window.S88Plain, { h, icon, menu, closeMenu } = P, $ = q => document.querySelector(q);
const KM = () => window.S88Keymaps;
const isRtl = () => window.S88L10n.dir() === 'rtl', notePc = pc => musicLabels ? musicLabels.noteName(pc) : M.NOTE_NAMES[pc];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), S = () => M.song, still = matchMedia('(prefers-reduced-motion: reduce)'), INK = '#1c1e21', GREY = '#4d5358';
let g, map, W, Icons, finder, B, view = { x: 0, y: 0, z: 0.1 }, sel = null, cv, cx, layer, edge, crumb, view1el, title1, byId = new Map(), els = new Map(), shapeNow = '', flying = 0, settle = 0, moved = true, chapters = new Map(), mapped = false;

// ======================================================================= the eye
const size = () => [innerWidth, innerHeight], safe = side => { const e = document.createElement('div'); e.style.cssText = `position:fixed;height:var(--safe-${side})`; document.body.append(e); const n = e.offsetHeight; e.remove(); return n; }; let SAFE = 0, TOP = 64;
const measure = () => { SAFE = safe('b'); TOP = (innerWidth <= 820 ? 108 : 64) + safe('t'); }; measure(); addEventListener('resize', measure); // (first of the resize listeners, so the rest find it right)
const lowest = () => { const [w, ht] = size(); return Math.min(F && F.held && F.pin ? whole() : 9, w / (W.W - W.x0 + 1100), (ht - TOP) / (W.foot - W.top + 500)) * 0.96; };
/** what the finder takes of the window, at the left */
const side = () => finder && !finder.shut && innerWidth > 820 ? finder.width + 20 : 0;
/** a view that holds a rectangle. pad: how much of the window stays round it */
const hold = (r, pad = 0.9) => { const [w, ht] = size(), low = (r.kind ? 0 : dockFor(r)) + (w < 700 ? 64 : 0), sd = side(), rtl = isRtl(), left = rtl ? (low && !r.w0 && w > 820 && r.x <= 0 ? HEADS : 0) : (low && !r.w0 && w > 820 && r.x <= 0 ? HEADS + sd : sd), right = rtl ? sd : 0, z = clamp(Math.min((w - left - right) * pad / r.w, (ht - TOP - low - 20) * pad / r.h), lowest(), 30); return { z, x: r.x + r.w / 2 - (w + left - right) / 2 / z, y: r.y + r.h / 2 - (ht + TOP - low) / 2 / z }; };
// ---- the drawer (ui/daw.js): the chosen sound's modules under the plane, while the song is what is looked at. Near enough to a card
// to use it there, or away from the song, it is out of the way. Pressing a thing puts it in the drawer; pressing it again walks up to it
const HEADS = 236, TAB = { region: 'notes', clip: 'notes' }, OWN = [[/\.(play|sound|op\d+|filter|shape|colour|pad\d+)$/, 'sound'], [/\.(fx\d+|add|tone)$/, 'effects'], [/^(bus|master)|\.strip$/, 'mix'], [/^chords/, 'chords'], [/^video/, 'video']];
/** the song as a page has it: its bars across the window beside the heads, from its parts down. Sounds that do not fit are below, a scroll away */
const songView = () => { const [w, ht] = size(); const sd = side(), rtl = isRtl(), left = w > 820 ? HEADS + (rtl ? 0 : sd) : 12, right = w > 820 && rtl ? sd : 0, z = clamp(Math.max((w - left - right - 24) / W.songW, 0.07), lowest(), 0.5), low = dockH(), room = (ht - TOP - low) / z, from = Math.max(W.top, Math.min(-W.OVER, W.H - 60 - room + 20 / z)); const row = low ? W.rowY[g.U.t] + W.CH + 24 - (ht - low - 10) / z : -1e9; /* (the row whose sound is in the drawer is in sight above it) */ return { z, x: -left / z, y: Math.max((low ? -26 : from) - (TOP + (low ? 62 : 8)) / z, Number.isFinite(row) ? row : -1e9) }; };
const toDist = q => q.id === 'song' ? songView() : hold(q);
let dockEl, dockGrip, dockKey = '', dockOn = false, userDockH = 0;
const phone = () => innerWidth < 700, dockH = () => SAFE + (phone() ? g.U.shut ? 104 : Math.round(innerHeight * 0.62) : g.U.shut ? 58 : Math.round(userDockH ? clamp(userDockH, 220, Math.max(260, innerHeight - 210)) : clamp(innerHeight * 0.42, 284, Math.min(480, Math.max(284, innerHeight - 230)))));
/** how much of the window the drawer takes when the eye holds this much of the plane */
const dockFor = r => mapped || !W || r.y >= W.H || r.h > W.H - W.top + 60 || r.y + r.h < W.top ? 0 : dockH();
const docks = () => { if (mapped || !W || room || F && F.held && F.p > 0.2) return false; const [w, ht] = size(), my = view.y + (TOP + ht - dockH()) / 2 / view.z, th = dockOn ? 0.8 : 0.9; return my > W.top - 100 && my + (phone() ? 0 : ht * 0.2) / view.z < W.H && W.songEnd * view.z > w * th && !facing(); };
/** put a thing in the drawer. False when it is there already, or has no place in it */
function inDrawer(it) { if (!dockOn || g.U.shut) return false; const tab = TAB[it.kind] || (OWN.find(q => q[0].test(it.id)) || [])[1]; if (!tab || sel === it.id) return false; choose(it); if (it.k != null) g.U.k = it.k; const pad = /\.pad(\d+)$/.exec(it.id); if (pad) g.U.pad = +pad[1]; g.U.sel = []; g.U.tab = tab; dockKey = ''; moved = true;
  const card = { play: 'play', filter: 'filter', shape: 'shape', colour: 'colour' }[(/\.(\w+)$/.exec(it.id) || [])[1]] || (/\.op\d+$/.test(it.id) ? 'model' : ''), id = card && card + it.t + (card === 'model' ? '.' + it.id.match(/\d+$/)[0] : ''); paintDock(); const e = id && dockEl.querySelector('[data-card="' + id + '"]'), b = e && e.parentElement; if (b) b.scrollLeft += e.getBoundingClientRect().left - b.getBoundingClientRect().left - 20; return true; }
function paintDock() { const on = docks(), dh = dockH(), compact = on && !g.U.shut && !phone() && dh < 350; if (on !== dockOn) { dockOn = g.U.docked = on; dockEl.inert = !on; document.body.classList.toggle('docked', on); } $('#daw').style.setProperty('--dock', on ? dh + 'px' : '0px'); if (!on || room) return; const key = [g.tick, g.U.t, g.U.k, g.U.tab, g.U.shut, g.U.pad, innerWidth, innerHeight, dh].join('|'); if (key === dockKey || P.dragging) return; dockKey = key; dockEl.style.height = dh + 'px'; dockEl.classList.toggle('compact', compact); g.keep(() => { const d = g.drawer(); d.classList.toggle('compact', compact); dockEl.replaceChildren(...(dockGrip ? [dockGrip] : []), d); d.fill(); }); }
const look = v => { const [w, ht] = size(); view = { z: clamp(v.z, lowest(), 30), x: v.x, y: v.y };
  if (F && F.held) { const b = byId.get(F.id); view.y += (b.y + b.h / 2 - (ht + TOP) / 2 / view.z - view.y) * F.p; if (F.p > 0.9) view.x = clamp(view.x, -(grown.HEAD + 8) / view.z, Math.max(-(grown.HEAD + 8) / view.z, W.songW - (w - 90) / view.z)); } view.x = clamp(view.x, W.x0 - 500 - w / view.z * 0.7, W.W + 200 - w / view.z * 0.3); view.y = clamp(view.y, W.top - ht / view.z * 0.7, W.foot + 300 - ht / view.z * 0.3); moved = true; settle = performance.now(); };
// ---- a sound's movement, grown: F is the one ({id, p: how far, pin: kept grown however far off, held: false as it goes back})
let F = null, grown, F0 = 0; const NEAR = [0.5, 0.92];
const whole = () => (innerWidth - grown.HEAD - 30) / W.songW;
const letGo = () => { if (F) { F.held = false; moved = true; } };
/** walk up to it: its lanes grow where they are. The song across the window, or nearer if it is nearer now */
function grow(it, ms, z = view.z > whole() * 1.3 && middle()[0] < W.songW ? Math.min(view.z, 2.5) : whole()) { choose(it); if (!F || F.id !== it.id) F = { id: it.id, p: 0, held: true, pin: true }; F.pin = F.held = true; const left = z > whole() * 1.01 ? Math.max(0, view.x + grown.HEAD / view.z) : 0; if (ms === 0) F.p = 1; fly({ z, x: left - (grown.HEAD + 8) / z, y: it.y + it.h / 2 - (size()[1] + TOP) / 2 / z }, ms, true); }
function grows(now) { const dt = Math.min(60, now - F0); F0 = now; if (!F) return; if (!byId.has(F.id)) { F = null; grown.hide(); return; } if (F.held && !flying0 && view.z < (F.pin ? Math.min(whole() * 0.88, NEAR[0]) : NEAR[0])) letGo(); const to = !F.held ? 0 : F.pin ? 1 : clamp((view.z - NEAR[0]) / (NEAR[1] - NEAR[0]), 0, 1), d = to - F.p; if (Math.abs(d) < 0.004) F.p = to; else { F.p += still.matches ? d : d * (1 - Math.exp(-dt / 95)); moved = true; } if (!F.p && !F.held) { F = null; grown.hide(); layer.inert = false; moved = true; return; } layer.inert = F.p > 0.97; if (F.p > 0.5 && F.p < 1) look(view); }
/** a movement under the pointer as the eye comes nearer takes the window; a pattern of notes there still opens its notes */
function toward(x, y) { if (F && F.held) return; const it = view.z > NEAR[0] && W.items.find(i => i.kind === 'moves' && x > i.x && x < i.x + i.w && y > i.y - 12 && y < i.y + i.h + 12); if (it) { choose(it); F = { id: it.id, p: F && F.id === it.id ? F.p : 0, held: true, pin: false }; } }
let flying0 = false;
/** a smooth way from here to there that goes up when it is far, so what lies between is seen (van Wijk and Nuij) */
const Core = window.S88SurfaceCore, Ma = window.S88AtlasMath;
function fly(to, ms, stay, then) {
  if (!stay) letGo(); const [w, ht] = size(), id = ++flying, traj = Core.flyTrajectory(view, to, { width: w, height: ht }, { durationMs: ms, reducedMotion: still.matches });
  if (traj.durationMs === 0) { look(to); settle = 0; if (then) then(); return; }
  flying0 = true; const T = traj.durationMs, t0 = performance.now(), step = now => { if (id !== flying) { flying0 = false; return; } const t = clamp((now - t0) / T, 0, 1); look(traj.sample(t)); if (t < 1) requestAnimationFrame(step); else { flying0 = false; look(to); settle = 0; address(); if (then) then(); } }; requestAnimationFrame(step);
}
/** the eye nearer by F, or further, with what is under (px, py) staying there */
const zoomAt = (f, px, py) => { const v = Ma.zoomTo(view, clamp(view.z * f, lowest(), 30), px, py); look(v); if (f > 1) toward(v.x + px / v.z, v.y + py / v.z); };
/** a step of zoom, by a key or a button: a gesture of its own, which ends as it arrives */
const zoomStep = (f, px, py) => { if (room) return; interrupt(); fly(Ma.zoomTo(view, clamp(view.z * f, lowest(), 30), px, py), 150, !!(F && F.held), () => { if (!pinch) { pinch = f; tell(true); } }); };
const wheelClassifier = Core.createWheelClassifier();
const isMouseWheel = e => wheelClassifier.isMouseWheel(e);

// ======================================================================= how near a card is: 0 a mark, 1 a picture, 2 its first controls, 3 everything
const panel = it => it.kind === 'card';
const wide = it => it.d2 || (it.d2 = it.kind === 'card' ? (it.flat ? Math.max(680, 130 * it.w / it.h) : it.under ? 640 : Math.max(320, Math.min(520, 330 * Math.sqrt(it.w / it.h)))) : it.kind === 'plus' ? 300 : 400);
const level = (it, curL = 0) => { const hy = curL > 0 ? 0.86 : 1, px = it.w * view.z, tall = it.h * view.z;
  if (it.kind === 'label') return tall > 13 * hy ? 1 : 0; if (it.kind === 'row' || it.kind === 'rowhead') return tall > 9 * hy && W.BAR * view.z > 9 * hy ? 1 : 0; if (it.kind === 'part') return tall > 11 * hy ? 1 : 0; if (it.kind === 'drawer') return tall < 26 * hy ? 0 : tall < 190 * (curL >= 2 ? 0.86 : 1) ? 1 : 2; if (it.kind === 'moves') return 0; if (it.kind === 'region') return 0; if (px < 30 * hy || tall < 12 * hy) return 0;
  if (it.kind === 'plus' || it.kind === 'clip') return 1; const d = wide(it); if (px < d * 0.68 * (curL >= 2 ? 0.86 : 1)) return 1; const [sw, sh] = size(), full = px > sw * 0.8 || tall > (sh - TOP) * 0.8, D = it.d3 || d * 1.4; return it.most === 2 || px < D * (full ? 0.48 : 0.62) * (curL >= 3 ? 0.86 : 1) && !(full && sw > 700) ? 2 : 3; };

// ======================================================================= a card, at its level
const title = (it, more) => h('header', null, it.icon && h('span', { class: 'ic', style: { color: it.c } }, icon(it.icon, 26)), h('button', { type: 'button', class: 'tt', title: msg('surface-fill-the-window-with-it-f'), onclick: () => go(it) }, it.name), it.about && h('small', null, it.about), more, it.hit && h('button', { type: 'button', class: 'pl-b pl-q hearit', 'aria-label': msg('app-hear-it'), onclick: () => it.hit() }, icon('audio', 16)));
const boxed = (it, D, cls, ...kids) => h('div', { class: 'in ' + cls, style: { width: D + 'px', height: D * it.h / it.w + 'px', transform: `scale(${it.w / D})` } }, kids);
function draw(it, L) {
  if (it.kind === 'label') return h('div', { class: 'label', style: { 'font-size': it.h * 0.72 + 'px' } }, it.name, it.about && it.id.startsWith('part') && h('small', null, it.about));
  if (it.kind === 'row' || it.kind === 'rowhead') { const r = it.get(); if (!r) return h('i'); const e = it.kind === 'row' ? r.row : r.head; return h('div', { class: 'rowin ' + it.kind, style: { width: it.w / 2.2 + 'px', height: r.h + 'px' } }, e); }
  if (it.kind === 'part') return h('div', { class: 'partbox' }, partGrip(it), h('button', { type: 'button', class: 'partb', 'aria-haspopup': 'menu', style: { width: it.w / 2.4 + 'px', height: it.h / 2.4 + 'px' }, onclick: e => { if (it.w * view.z < 60) return go(it); g.U.k = it.k; g.secMenu(e.currentTarget, it.k); } }, it.name));
  if (it.kind === 'drawer') { if (L === 1) return boxed(it, it.w * 0.62, 'far', it.symbol && h('span', { class: 'sym' }, icon(it.symbol, 60)), h('b', null, it.name), h('p', null, it.words)); const body = h('div', { class: 'body' }), D0 = it.d3 || d3Cache.get(it.id + '|' + it.sig()) || it.w * 1.12, box = boxed(it, D0, 'drawer', title(it), body); layer.append(box); it.fill(body);
    return box; }
  if (it.kind === 'clip') return h('button', { type: 'button', class: 'clip', 'aria-label': msg('surface-a-recording-open-it', { name: it.name }), onclick: it.press }, it.w > 200 && h('b', null, it.name));
  if (it.kind === 'plus') return h('button', { type: 'button', class: 'plus', 'aria-label': msg('surface-add-to', { what: it.name, place: it.of }), onclick: e => { if (e.detail && it.w * view.z < 90) return go(it); it.press(e.currentTarget); } }, icon('plus', 44), it.w * view.z > 120 && h('b', null, it.name));
  const d = wide(it);
  if (L === 1) return boxed(it, Math.max(150, d * 0.46), 'far' + (it.flat ? ' flat' : ''), it.icon && !it.cube ? h('span', { class: 'sym', style: { color: it.c } }, icon(it.icon, it.flat ? 34 : 60)) : it.pic && it.pic(1), h('b', null, it.name), it.flat && h('small', null, it.about));
  if (L === 2) return boxed(it, d, 'mid' + (it.flat || it.under ? ' lying' : ''), title(it), !it.flat && it.pic && h('div', { class: 'picbox' + (it.cube ? ' big' : '') }, it.pic(2)), h('div', { class: 'kn' }, it.main()));
  // (close to: as wide as it takes for all of it to fit, so nothing is cut off and nothing scrolls)
  const all = it.all().filter(Boolean), box = boxed(it, it.d3 || Math.max(900, d * 2), 'near', title(it), it.pic && h('div', { class: 'picbox' + (it.cube ? ' big' : '') }, it.pic(3)), h('div', { class: 'all' }, all));
  if (!it.d3) fitted.push([it, box]); return box;
}
/** a part's right edge, dragged for its length */
const partGrip = it => { const x = S().sections[it.k]; return h('i', { class: 'pgrip', title: msg('surface-drag-to-make-longer-or-shorter', { name: it.name }), onpointerdown: ev => { ev.stopPropagation(); g.X.stretch(ev, x.bars, W.BAR * view.z * (x.repeat || 1), b => g.act('section.bars', { k: it.k, bars: b })); } }); };
let fitted = [];
const d3Cache = new Map();
const fitAll = () => { for (const [it, box] of fitted) { Core.fitScaledBox(it, box, box.querySelector('.all'), { cache: d3Cache, cacheKey: it.id + '|' + it.sig(), minWidth: Math.max(330, wide(it) * 0.95) }); } fitted = []; };

const Chapter = window.S88Chapter;

// ======================================================================= what is on the screen now
const drop = it => { const e = els.get(it.id); if (e) { e.el.remove(); els.delete(it.id); } };
const seen = (it, m = 0) => { const [w, ht] = size(); return Core.isVisible(it, view, { width: w, height: ht }, m); };
let owed = false;
// ---- names on the canvas
const FONT = '"Avenir Next", system-ui, sans-serif', fits = new Map();
/** TEXT in lines no wider than W at a size, CJK-aware via Intl.Segmenter with safe fallback */
function lines(text, w, px, most, bold) { const lCode = window.S88L10n.lang(), key = [lCode, text, Math.round(w / px * 8), most, bold].join('|'); let l = fits.get(key); if (l) return l; cx.font = `${bold} 20px ${FONT}`; const W1 = w / px * 20, wide1 = s => cx.measureText(s).width; if (musicLabels && musicLabels.wrapLines) { l = musicLabels.wrapLines(text, W1, most, wide1, lCode); } else { l = ['']; for (const word of text.split(' ')) { const s = l[l.length - 1], next = s ? s + ' ' + word : word; if (!s || wide1(next) <= W1) l[l.length - 1] = next; else l.push(word); } if (l.length > most) l = l.slice(0, most - 1).concat(l.slice(most - 1).join(' ')); let over = false; l = l.map(s => { if (wide1(s) <= W1) return s; while (s.length > 2 && wide1(s + '\u2026') > W1) s = s.slice(0, -1); over = true; return s + '\u2026'; }).reduce((a, s) => { a.push(s); return a; }, Object.assign([], { over })); } if (fits.size > 20000) fits.clear(); fits.set(key, l); return l; }
const drawings = new Map();
/** a drawing for the canvas, there from the frame after it is first asked for */
function drawing(name, ink = INK) { const key = name + ink; let i = drawings.get(key); if (!i) { i = new Image(); const s = (/^synth:/.test(name) ? icon(name, 48).innerHTML : Icons.svg(name, 48)).replace(/currentColor/g, ink).replace(/var\([^,()]*,([^()]*)\)/g, '$1').replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace(/ class="[^"]*"/, ''); i.onload = () => { moved = true; }; i.src = 'data:image/svg+xml,' + encodeURIComponent(s); drawings.set(key, i); } return i.complete && i.naturalWidth ? i : null; }
const put = (l, x, y, px) => l.forEach((s, i) => cx.fillText(s, x, y + (i - (l.length - 1) / 2) * px * 1.12));
const ease = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mixCache = new Map(), mixed = (c, n) => { const k = c + '|' + n; let v = mixCache.get(k); if (!v) { v = `color-mix(in srgb, ${c} ${n}%, #fff)`; if (mixCache.size > 200) mixCache.clear(); mixCache.set(k, v); } return v; };
const fills = new Map();
/** NAME in the lines and at the size that fill a box best */
function fill(name, w, ht, top = 220) { const lCode = window.S88L10n.lang(), k = lCode + '|' + name + '|' + Math.round(w / 6) + '|' + Math.round(ht / 6) + '|' + top; let q = fills.get(k); if (q) return q; const n = (musicLabels && musicLabels.hasCJK && musicLabels.hasCJK(name)) ? Math.max(1, musicLabels.segmentWords(name, lCode).length) : name.split(' ').length; q = { px: 0, l: [name] }; for (let m = 1; m <= Math.min(4, n); ++m) { let lo = 4, hi = Math.min(top, ht / m / 1.12); for (let i = 0; i < 9; ++i) { const px = (lo + hi) / 2, l = lines(name, w, px, m, 700); if (l.over || l.length > m) hi = px; else lo = px; } if (lo > q.px + 0.5) q = { px: lo, l: lines(name, w, lo, m, 700) }; } if (fills.size > 6000) fills.clear(); fills.set(k, q); return q; }
/** a ground's face: its picture over its name, filling it. a: how much of it is seen */
function face(name, ic, x, y, iw, ih, a, ground, ink, r, top) { if (a <= 0.01) return; cx.globalAlpha = a; cx.fillStyle = ground; rr(x, y, iw, ih, r); cx.fill(); if (iw < 14 || ih < 7) { cx.globalAlpha = 1; return; }
  const beside = ih < 54 || iw > ih * 3.4, i = ic && ih > 15 && iw > 34 && drawing(ic, ink), q = i ? beside ? Math.min(ih * 0.6, iw * 0.24, 90) : Math.min(ih * 0.34, iw * 0.42, 150) : 0, tw = beside ? iw * 0.9 - q * 1.25 : iw * 0.86, th = beside ? ih * 0.82 : ih * 0.86 - q * 1.1, t = fill(name, tw, th, top); if (t.px < 5) { if (i) cx.drawImage(i, x + iw / 2 - q / 2, y + ih / 2 - q / 2, q, q); cx.globalAlpha = 1; return; }
  cx.fillStyle = ink; cx.textBaseline = 'middle'; cx.textAlign = 'center'; cx.font = `700 ${t.px}px ${FONT}`; const hgt = t.l.length * t.px * 1.12;
  if (beside) { const textW = Math.max(...t.l.map(s => cx.measureText(s).width)), x0 = x + (iw - textW - q * 1.25) / 2; if (i) cx.drawImage(i, x0, y + ih / 2 - q / 2, q, q); put(t.l, x0 + q * 1.25 + textW / 2, y + ih / 2 + t.px * 0.05, t.px); } else { const y0 = y + (ih - hgt - q * 1.1) / 2; if (i) cx.drawImage(i, x + iw / 2 - q / 2, y0, q, q); put(t.l, x + iw / 2, y0 + q * 1.1 + hgt / 2 + t.px * 0.05, t.px); }
  cx.textAlign = 'left'; cx.textBaseline = 'alphabetic'; cx.globalAlpha = 1; }
/** the cards near enough to be more than marks. A few at a time, nearest the middle first, so the eye never stops for them */
function dress(budget, quiet = true) { if (S().tracks.length !== W.rowY.length) relay(); // (another song has come in)
  const [w, ht] = size(), mx = view.x + w / 2 / view.z, my = view.y + ht / 2 / view.z, want = [], live = new Set(); owed = false;
  if (!quiet) { owed = true; return; }
  for (const it of W.items) { if (!seen(it, 60)) continue; const e = els.get(it.id), L = level(it, e ? e.L : 0); if (!L) continue; live.add(it.id); if (!e || e.L !== L || e.sig !== it.sig()) want.push([it, L, Math.hypot(it.x + it.w / 2 - mx, it.y + it.h / 2 - my) + (e ? 1e6 : 0)]); }
  for (const id of [...els.keys()]) if (!live.has(id)) { if (els.get(id).el.contains(document.activeElement)) continue; drop(byId.get(id) || { id }); }
  want.sort((a, b) => a[2] - b[2]); if (want.length > budget) owed = true;
  for (const [it, L] of want.slice(0, budget)) { const old = els.get(it.id), k = old && old.el.contains(document.activeElement) ? document.activeElement.dataset.k || '' : null, el = h('div', { class: `it k-${it.kind}` + (it.t != null && it.kind === 'card' ? ' tr-card' : '') + (it.off ? ' off' : '') + (sel === it.id ? ' sel' : ''), role: 'group', 'aria-label': (it.of ? it.of + ', ' : '') + it.name, style: { left: it.x + 'px', top: it.y + 'px', width: it.w + 'px', height: it.h + 'px', '--c': it.c } }, draw(it, L)); if (old) { el.style.animation = 'none'; old.el.replaceWith(el); } else layer.append(el);
    els.set(it.id, { el, L, sig: it.sig(), it }); if (k) { const f = el.querySelector(`[data-k="${CSS.escape(k)}"]`); if (f) f.focus({ preventScroll: true }); } }
  if (fitted.length) fitAll();
}
const pics = new Map();
/** the cards where the eye has them. The layer they are painted on is never scaled or moved: `layer` is, inside it, by a plain transform, so
 *  each frame's words are painted from their outlines at that frame's size. A layer that is scaled itself is a picture of words, stretched (docs/ZUI.md, 2).
 *  At rest it is on a whole pixel of the screen */
const lay = quiet => { const d = devicePixelRatio || 1, on = v => quiet || view.z === laidZ ? Math.round(v * view.z * d) / d : v * view.z; layer.style.transform = `translate(${on(-view.x)}px,${on(-view.y)}px) scale(${view.z})`; laidZ = view.z; }; let laidZ = 0;
/** a region's notes, drawn as shapes at the size they have now (at two units a pixel, so the shortest are as fine as before) */
function regionNotes(c, it, x, y, w, ht) { const tr = S().tracks[it.t], p = g.patAt(it.k, it.t); if (p < 0) return; c.save(); c.translate(x, y); c.scale(0.5, 0.5); g.drawNotes(c, tr, tr.patterns[p], 0, w * 2, ht * 0.24, ht * 1.52, it.w / 90 * g.perBar(tr), '#fff'); c.restore(); }
/** a recording's sound, drawn once at a size and kept */
function clipPic(it, w, quiet = true) { const q = Math.ceil(Math.log2(clamp(w, 16, 4096))), sg = it.sig(), old = pics.get(it.id); if (old && old.sig === sg && (old.q >= q || !quiet)) { if (old.q < q) owed = true; return old.c; } const c = document.createElement('canvas'); c.width = 2 ** q; c.height = clamp(Math.round(c.width * it.h / it.w), 24, 512); if (it.free && window.S88DawFreeForm) { const tr = S().tracks[it.t], fc = (tr && tr.freeClips || [])[it.i]; window.S88DawFreeForm.clipPicture(c, fc, tr, c.width, c.height, 'rgba(255,255,255,.92)'); } else window.S88DawClips.draw(c.getContext('2d'), it.t, it.i, c.width, c.height, 'rgba(255,255,255,.92)'); pics.set(it.id, { c, q, sig: it.sig() }); return c; }
/** device pixels to a pixel of the canvas: all the screen has, up to what a canvas can hold */
const dense = (w, ht) => Math.min(3, devicePixelRatio || 1, Math.sqrt(16.7e6 / (w * ht)));
const lit = v => clamp(1 + Math.log10(Math.max(v || 0, 1e-4)) / 2.6, 0, 1), rr = (x, y, w, ht, r) => { cx.beginPath(); cx.roundRect(x, y, w, ht, Math.min(r, w / 2, ht / 2)); };
function paintCanvas(now, quiet = true) { if (S().tracks.length !== W.rowY.length) relay(); // (another song has come in since it was laid out)
  const [w, ht] = size(), d = dense(w, ht), z = view.z, X = x => (x - view.x) * z, Y = y => (y - view.y) * z, on = g.playing(), s = S(); if (cv.width !== Math.ceil(w * d) || cv.height !== Math.ceil(ht * d)) { cv.width = Math.ceil(w * d); cv.height = Math.ceil(ht * d); cv.style.width = cv.width / d + 'px'; cv.style.height = cv.height / d + 'px'; }
  cx.setTransform(d, 0, 0, d, 0, 0); cx.fillStyle = '#d6dada'; cx.fillRect(0, 0, w, ht);
  // the districts' ground, and their names, which grow as they go away and leave when you are in them
  for (const q of W.dist) { const x = X(q.x), y = Y(q.y), qw = q.w * z, qh = q.h * z; if (x > w || y > ht || x + qw < 0 || y + qh < 0) continue; const p = 26 * z + 3; cx.fillStyle = '#e4e7e7'; rr(x - p, y - p, qw + 2 * p, qh + 2 * p, 30 * z + 4); cx.fill();
    const f = clamp(150 * z, 15, 40); if (qw > 24 && y - p > TOP + 4 && !(z > 0.13 && W.dist.indexOf(q) && W.dist.indexOf(q) < 5)) { cx.fillStyle = INK; cx.textBaseline = 'alphabetic'; cx.font = '700 20px "Avenir Next", system-ui, sans-serif'; const fit = Math.min(f, (qw + 2 * p) / cx.measureText(q.name).width * 20); if (fit >= 11) { cx.font = `700 ${fit}px "Avenir Next", system-ui, sans-serif`; cx.fillText(q.name, x - p + 2, y - p - fit * 0.32); } } }
  // the signal: a line for each sound, as thick as it is loud, with what is sent on to the shared effects and the master
  const cable = (x0, y0, x1, y1, c, a, tw, run) => { cx.globalAlpha = a; cx.strokeStyle = c; cx.lineWidth = tw; cx.beginPath(); cx.moveTo(x0, y0); const k = Math.max(20 * z, Math.abs(x1 - x0) * 0.5); if (Math.abs(y1 - y0) < 1) cx.lineTo(x1, y1); else cx.bezierCurveTo(x0 + k, y0, x1 - k, y1, x1, y1); cx.stroke(); if (run && !still.matches) { cx.globalAlpha = a * 0.9; cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(1, tw * 0.45); cx.setLineDash([9 * z + 4, 46 * z + 18]); cx.lineDashOffset = -now / 1000 * (150 * z + 40); cx.stroke(); cx.setLineDash([]); } cx.globalAlpha = 1; };
  const mid = W.my + W.mh / 2, Q = W.X, low = W.low || 0, end = byId.get('master.out'); cx.lineCap = 'round';
  s.tracks.forEach((tr, t) => { if (Y(W.rowY[t]) > ht && !(tr.sends || []).length && Y(mid) > ht) return; const y = Y(W.rowY[t] + low + W.CH / 2), c = g.color(t), v = on && !tr.mute ? lit(M.meters[t]) : 0, a = tr.mute ? 0.18 : 0.55 + v * 0.45, tw = Math.max(1.4, z * (7 + v * 16)); cable(X(0), y, X(Q.strip.x + 20), y, c, a, tw, v > 0.12); const x0 = X(Q.strip.x + Q.strip.w - 10);
    cable(x0, y, X(W.masX + 10), Y(mid), c, a * 0.75, tw, v > 0.12); (tr.sends || []).forEach((q, i) => { const b = byId.get('bus' + i); if (q > 0 && b && s.fx[i].type !== 'OFF') cable(x0, y, X(b.x + 10), Y(b.y + b.h / 2), c, a * (0.15 + q / 160), Math.max(1, z * q / 14), v > 0.12 && q > 20); }); });
  (s.fx || []).forEach((f, i) => { const b = byId.get('bus' + i); if (b && f.type !== 'OFF') cable(X(b.x + b.w - 10), Y(b.y + b.h / 2), X(W.masX + 10), Y(mid), GREY, 0.6, Math.max(1.4, z * 9), on && M.masterMeter > 0.01); });
  if (end) cable(X(W.masX), Y(mid), X(end.x), Y(mid), INK, 0.75, Math.max(2, z * (12 + (on ? lit(M.masterMeter) * 22 : 0))), on && M.masterMeter > 0.01);
  // what is too far to be a card
  for (const it of W.items) { if (it.kind === 'label' || it.kind === 'rowhead') continue; const iw = it.w * z, ih = it.h * z, x = X(it.x), y = Y(it.y); if (iw < 0.7 || x > w || y > ht || x + iw < 0 || y + ih < 0) continue; const e = els.get(it.id); if (e && it.kind !== 'clip' && !(it.kind === 'region' && e.L < 3)) continue; const mute = it.t != null && s.tracks[it.t].mute;
    if (it.kind === 'moves' && y + ih < TOP) continue; if (it.kind === 'moves') { cx.globalAlpha = mute ? 0.4 : 1; g.moves.far(cx, it, x, y, iw, ih, w, W.BAR * z); cx.globalAlpha = 1; continue; }
    if (it.kind === 'region') { const p = g.patAt(it.k, it.t); if (p < 0) { cx.fillStyle = 'rgba(30,36,40,.055)'; rr(x, y, iw, ih, 14 * z + 1); cx.fill(); continue; } cx.globalAlpha = mute ? 0.35 : 1; cx.fillStyle = it.c; rr(x, y, iw, ih, 14 * z + 1); cx.fill(); if (iw > 8) regionNotes(cx, it, x, y, iw, ih); cx.globalAlpha = 1;
      if (ih > 90 && iw > 110) { cx.fillStyle = '#fff'; cx.font = '600 14px "Avenir Next", system-ui, sans-serif'; cx.fillText(it.name, x + 10, y + 20, iw - 20); } }
    else if (it.kind === 'clip') { cx.globalAlpha = mute ? 0.35 : 1; cx.fillStyle = it.c; rr(x, y, iw, ih, 14 * z + 1); cx.fill(); if (iw > 3) cx.drawImage(clipPic(it, iw * d, quiet), x, y, iw, ih); cx.globalAlpha = 1; }
    else if (it.kind === 'plus') { if (iw > 12) { cx.strokeStyle = '#a9b0b1'; cx.lineWidth = 1; rr(x, y, iw, ih, 14 * z); cx.stroke(); } }
    else if (!quiet && it.kind === 'card' && level(it)) face(it.name, it.cube ? '' : it.icon || '', x, y, iw, ih, it.off || mute ? 0.55 : 1, it.flat ? it.c : mixed(it.c, 9), it.flat ? '#ffffff' : INK, 14 * z + 1, 46); // (near enough to be a card, which it will be when the eye rests)
    else { cx.fillStyle = it.kind === 'row' ? '#c3c9ca' : it.kind === 'part' || it.kind === 'drawer' ? it.c : it.kind === 'card' && it.t != null ? it.c : it.kind === 'card' ? '#7b8285' : '#aab1b2'; cx.globalAlpha = it.off || mute ? 0.4 : 1; rr(x, y, iw, ih, 16 * z + 1); cx.fill(); cx.globalAlpha = 1; } }
  if (lock.state === 'approach' && byId.has(lock.id)) { const it = byId.get(lock.id), a = 0.35 + 0.65 * ease(coverOf(it), Lk.LINE.near, Lk.LINE.rest); cx.globalAlpha = a; cx.strokeStyle = '#d2330f'; cx.lineWidth = 3; rr(X(it.x) - 6, Y(it.y) - 6, it.w * z + 12, it.h * z + 12, 14 * z + 7); cx.stroke(); cx.globalAlpha = 1; } // (what would lock is lit at its edge, more as it comes)
  if (sel) { const it = byId.get(sel); if (it && it.kind === 'region' && !els.has(sel)) { cx.strokeStyle = INK; cx.lineWidth = 3; rr(X(it.x) - 2, Y(it.y) - 2, it.w * z + 4, it.h * z + 4, 14 * z + 3); cx.stroke(); } }
}
/** what lies over it all: the playhead, and the names of the rows and stages, kept at the edges while what they name runs under them */
let edgeKey = '', edgeRuler, edgeRows, edgeCols, rulerKey = '', rowsKey = '', colsKey = '', rulerParts = [], rowEls = [], colEls = [];
/** the bars' own ruler, at a size to read however far the song is: its parts, each with its menu and an edge to drag, and its chords */
const ruled = () => dockOn && (W.BAR * view.z) > 5 && -view.x * view.z < innerWidth - 60 && (W.songW - view.x) * view.z > 300;
function syncRuler() {
  const s = S(), z = view.z, U = W.BAR * z, w = innerWidth, sd = isRtl() ? 0 : side(), left = sd + (w > 820 && -view.x * z > sd + HEADS - 12 ? HEADS - 4 : 0), X = b => b * U - view.x * z;
  const mi = musicLabels && musicLabels.meterInfo ? musicLabels.meterInfo(s.meter, 16) : { unmetered: false, groups: [], accents: [], label: '' };
  const rk = [g.tick, g.U.k, s.sections.length, JSON.stringify([s.markers || [], s.bpm, s.tempo]), w > 820, sd, JSON.stringify(s.meter || null)].join('|');
  if (rk !== rulerKey) { rulerKey = rk; rulerParts = []; const out = [];
    s.sections.forEach((q, k) => { const st = g.secStart(k), bars = g.secBars(q), nm = g.secName(k), again = k && nm === g.secName(k - 1);
      const sec = h('button', { type: 'button', class: 'rsec' + (g.U.k === k ? ' on' : ''), 'data-k': 'rs' + k, 'aria-label': msg('surface-part-said', { name: nm, index: k + 1, bar: st + 1, count: bars }), 'aria-pressed': String(g.U.k === k), onclick: ev => { if (g.U.k === k) return g.secMenu(ev.currentTarget, k); g.U.k = k; g.goBar(g.secStart(k)); repaint(); }, oncontextmenu: ev => { ev.preventDefault(); g.secMenu(ev.currentTarget, k); } }, nm);
      const grip = h('i', { class: 'grip', title: msg('surface-drag-to-make-longer-or-shorter', { name: nm }), onpointerdown: ev => g.X.stretch(ev, q.bars, W.BAR * view.z * (q.repeat || 1), b => g.act('section.bars', { k, bars: b })) });
      out.push(sec, grip); const chs = [], pr = s.progs.find(p => p.id === (g.sceneAt(k) || {}).prog);
      if (pr && pr.chords.length) { let b = 0; const len = bars * 4; for (let i = 0; b < len; b += pr.chords[i % pr.chords.length].beats || 4, i++) { const ch = pr.chords[i % pr.chords.length], btn = h('button', { type: 'button', class: 'rch', tabindex: -1, 'aria-label': msg('surface-chord-said', { chord: g.chordName(ch), bar: Math.floor(st + b / 4) + 1 }), title: msg('surface-hear-it-and-see-the-chords', { name: nm }), onclick: () => { g.hearChord(ch); g.U.k = k; g.U.tab = 'chords'; g.U.shut = false; repaint(); } }, g.chordName(ch)); out.push(btn); chs.push({ btn, bar: st + b / 4 }); } }
      const ticks = [];
      if (!mi.unmetered && mi.groups && mi.groups.length) {
        for (let b = 0; b < bars; b++) {
          for (const ac of mi.accents) {
            const dot = h('i', { class: 'rcyc ' + ac.kind, 'aria-hidden': 'true', title: mi.label });
            out.push(dot);
            ticks.push({ el: dot, bar: st + b + ac.step / 16 });
          }
        }
      }
      rulerParts.push({ sec, grip, st, end: st + bars, nm, again, k, chs, ticks }); });
    if (mi.unmetered || (mi.groups && mi.groups.length)) {
      const badge = h('span', { class: 'rmeter', 'data-k': 'rmeter', title: msg('meter-title') }, mi.label);
      out.push(badge);
    }
    const FF = window.S88FreeForm, secPerBar = Math.max(0.05, FF ? FF.beatsToSeconds(4, s) : 2);
    const mks = (s.markers || []).map(mk => { const mSec = FF ? FF.markerToSeconds(mk, s) : (mk.at || 0), bar = mSec / secPerBar, el = h('button', { type: 'button', class: 'rmk', tabindex: -1, title: msg('surface-marker-in', { name: mk.name || msg('surface-marker'), base: mk.timeBase || 'BEATS' }), onclick: ev => window.S88DawFreeForm && window.S88DawFreeForm.markerMenu(ev.currentTarget, mSec, repaint) }, mk.name || msg('surface-marker-mark')); out.push(el); return { el, bar }; });
    rulerParts.mks = mks;
    edgeRuler.replaceChildren(...out); }
  let last = -99;
  for (const p of rulerParts) { const a = X(p.st), e = X(p.end), show = e >= left + 4 && a <= w; p.sec.hidden = !show; p.grip.hidden = !show; if (show) { const x = Math.max(a, left), wd = Math.max(0, e - x - 2), txt = wd > 26 && (!(p.again && a > left) || g.U.k === p.k) ? p.nm : ''; p.sec.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; p.sec.style.width = wd.toFixed(1) + 'px'; if (p.sec.textContent !== txt) p.sec.textContent = txt; p.grip.style.transform = `translate3d(${(e - 7).toFixed(1)}px,0,0)`; }
    for (const c of p.chs) { const cx1 = X(c.bar), ok = cx1 >= left - 2 && cx1 <= w && cx1 - last >= 44; c.btn.hidden = !ok; if (ok) { last = cx1; c.btn.style.transform = `translate3d(${cx1.toFixed(1)}px,0,0)`; } }
    for (const tk of (p.ticks || [])) { const tx1 = X(tk.bar), ok = tx1 >= left && tx1 <= w && U >= 34; tk.el.hidden = !ok; if (ok) tk.el.style.transform = `translate3d(${tx1.toFixed(1)}px,0,0)`; } }
  for (const m of rulerParts.mks || []) { const mx = X(m.bar), ok = mx >= left && mx <= w; m.el.hidden = !ok; if (ok) m.el.style.transform = `translate3d(${mx.toFixed(1)}px,0,0)`; }
}
function paintEdge() {
  if (!edgeRuler) { edgeRuler = h('div', { class: 'ruler2', hidden: true }); edgeRows = h('div', { class: 'edge-rows' }); edgeCols = h('div', { class: 'edge-cols' }); edge.replaceChildren(edgeRuler, edgeRows, edgeCols); }
  const near = facing() || F && F.p > 0.2, [w, ht] = size(), z = view.z, rul = ruled(), edgeTop = rul ? (w <= 820 ? 164 : 120) : TOP, inSong = !near && view.y * z < (W.H - 60) * z - TOP - 90 && (view.y + ht / z) > 0;
  edgeRuler.hidden = !rul; if (rul) syncRuler();
  edgeRows.hidden = !inSong || (W.CH + 60) * z <= 34; edgeRows.style.setProperty('--edge-top', edgeTop + 'px');
  if (!edgeRows.hidden) { const s = S(), big = W.CH * z > 40 && -view.x * z > HEADS - 12 && w > 820, rk = [g.tick, g.U.t, big, w > 820, s.tracks.length].join('|');
    if (rk !== rowsKey) { rowsKey = rk; rowEls = s.tracks.map((tr, t) => { const on = g.U.t === t, badge = tr.freeze ? h('span', { class:'ff-badge' }, window.S88Performance.frozen(tr)) : tr.free && window.S88DawFreeForm ? h('span', { class: 'ff-badge' }, window.S88DawFreeForm.timeBaseBadge(tr.timeBase)) : null, el = big ? h('div', { class: 'ehead' }, g.headEl(t, true, trackSaid(t))) : h('button', { type: 'button', class: 'erow' + (on ? ' on' : ''), 'aria-label': trackSaid(t), oncontextmenu:e => {
      e.preventDefault(); g.trackMenu(e.currentTarget,t);
    }, style: { '--c': g.color(t) }, onclick: () => { g.U.t = t; const f = W.X.source.x, e = W.X.strip.x + W.X.strip.w; fly(hold({ x: f, y: W.rowY[t], w: Math.min(e - f, W.X.colour.x + W.X.colour.w - f), h: W.CH }, 0.92)); moved = true; } }, icon(window.S88SynthIcons.of(tr).id, 18), h('span', null, g.nice(tr.name)), badge); return el; }); edgeRows.replaceChildren(...rowEls); }
    const bot = ht - (dockOn ? dockH() : 0);
    s.tracks.forEach((_, t) => { const el = rowEls[t], a = (W.rowY[t] - view.y) * z, b = a + W.CH * z, show = b >= edgeTop && a <= bot && view.x * z <= W.masX * z; el.hidden = !show; if (!show) return; const y = big ? (a + b) / 2 : clamp((a + b) / 2, Math.min(edgeTop + 18, b - 14), Math.max(a + 14, bot - 18)); el.style.transform = `translate3d(0,${(y - edgeTop).toFixed(1)}px,0) translateY(-50%)`; if (big) el.style.setProperty('--rh', clamp(W.CH * z, 46, 64) + 'px'); }); }
  const showCols = inSong && !rul && z > 0.13; edgeCols.hidden = !showCols;
  if (showCols) { const ck = W.stages.map(s => s[0]).join('|'); if (ck !== colsKey) { colsKey = ck; colEls = W.stages.map(([n]) => h('span', { class: 'ecol' }, n)); edgeCols.replaceChildren(...colEls); }
    W.stages.forEach(([n, x, sw], i) => { const a = (x - view.x) * z, b = a + sw * z, ok = b >= 60 && a <= w - 40 && sw * z >= n.length * 6; colEls[i].hidden = !ok; if (ok) { const cx1 = clamp((a + b) / 2, Math.min(b - 34, 170), Math.max(a + 34, w - 60)); colEls[i].style.transform = `translate3d(${cx1.toFixed(1)}px,0,0) translateX(-50%)`; } }); }
}
/** the movement as far as it has grown, and its notes on their way to the top, where they stay as a guide */
function swell(quiet) { const it = byId.get(F.id), z = view.z, y = W.rowY[it.t]; grown.show(it, F.p, { top: TOP, x: -view.x * z, U: W.BAR * z, y: (it.y - view.y) * z, h: it.h * z, ny: (y - view.y) * z, nh: W.CH * z, quiet,
  regions: (c, ny, nh) => { for (const q of W.items) if (q.kind === 'region' && q.t === it.t) { const x = (q.x - view.x) * z, w = q.w * z; if (x > innerWidth || x + w < 0) continue; const p = g.patAt(q.k, q.t); c.fillStyle = p < 0 ? 'rgba(30,36,40,.07)' : q.c; c.beginPath(); c.roundRect(x, ny, w, nh, Math.min(7, w / 2)); c.fill(); if (p < 0) continue; if (w > 8) regionNotes(c, q, x, ny + (w > 60 ? 14 * F.p : 0), w, nh - (w > 60 ? 14 * F.p : 0)); if (w > 60) { c.fillStyle = '#fff'; c.font = '600 12px "Avenir Next", system-ui, sans-serif'; c.fillText(q.name, x + 7, ny + 14, w - 12); } } } }); }
const middle = () => { const [w, ht] = size(); return [view.x + w / 2 / view.z, view.y + (ht + TOP) / 2 / view.z]; };
const here = () => { const [x, y] = middle(), [w, ht] = size(); if (w / view.z > (W.W - W.x0) * 0.95 && ht / view.z > (W.foot - W.top) * 0.6) return ''; const q = W.dist.find(q => !q.spot && x >= q.x - 60 && x <= q.x + q.w + 60 && y >= q.y - 90 && y <= q.y + q.h + 60); return q ? q.id : ''; };
const FLAT = new Set(['label', 'row', 'rowhead', 'part']);
/** the card in the middle, when it is what is being looked at */
const facing = () => { if (F && F.held && F.p > 0.5) return byId.get(F.id); const [w, ht] = size(), [x, y] = middle(); let best = null; for (const it of W.items) if (!FLAT.has(it.kind) && it.kind !== 'moves' && x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h && (it.w * view.z > Math.min(w * 0.42, 560) || it.h * view.z > (ht - TOP) * 0.6)) best = it; return best; };
let crumbKey = '';
/** a track as it is said: which it is, and where in the song it plays, which the picture shows and a listener cannot see */
const saidOf = new Map();
function trackSaid(t) {
  const s = S(), tr = s.tracks[t], index = t + 1;
  const name = tr.freeze ? window.S88L10n.list([g.nice(tr.name),window.S88Performance.frozen(tr)]) : g.nice(tr.name);
  // Kept until something it says has changed: the rows are made again at every edit, and while a line of movement plays.
  const from = [s.sections, s.scenes, tr.name, tr.patterns, tr.clips, tr.freeClips, tr.mode, tr.freeze, window.S88L10n.lang()];
  const kept = saidOf.get(t);
  if (kept && kept.from.every((x, i) => x === from[i])) return kept.text;
  const text = tr.free
    ? msg('surface-track-said-clips', { name, index, count: (tr.freeClips || []).length })
    : playsIn(t, tr, name, index);
  saidOf.set(t, { from, text });
  return text;
}
function playsIn(t, tr, name, index) {
  const spans = tr.mode === 4 ? g.clipSpans(t) : null, parts = S().sections;
  const heard = parts.map((q, k) => {
    if (!spans) return !!tr.patterns[g.patAt(k, t)]?.notes.length;
    const at = g.secStart(k), to = at + g.secBars(q);
    return spans.some(c => c.from < to && c.to > at);
  });
  if (!heard.includes(true)) return msg('surface-track-said-empty', { name, index });
  if (!heard.includes(false)) return msg('surface-track-said-all', { name, index });
  const names = [...new Set(parts.map((_, k) => heard[k] ? g.secName(k) : '').filter(Boolean))];
  // A long list is hard to listen to. The ruler has every part.
  if (names.length > 6) names.splice(5, names.length, msg('surface-more-parts', { count: names.length - 5 }));
  return msg('surface-track-said', { name, index, places: window.S88L10n.list(names) });
}
function paintCrumb() {
  const q = W.dist.find(d => d.id === here()), it = facing(), key = window.S88L10n.lang() + '|' + (q ? q.id : '') + '|' + (it ? it.id : '') + '|' + (room ? room.id : ''); if (key === crumbKey) return; crumbKey = key; crumb.replaceChildren(...(room ? [h('button', { type: 'button', class: 'pl-b', 'data-k': 'leave', onclick: cmd1('go.back') }, msg('app-close'))] : []), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'every', onclick: cmd1('go.all') }, msg('app-everything')), ...(q ? [h('i', null, '\u203a'), h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => fly(toDist(q)) }, q.name)] : []), ...(room ? [h('i', null, '\u203a'), h('b', { 'aria-live': 'polite' }, ...(/^The \S/.test(room.name) ? [h('span', { class: 'the' }, 'The '), room.name.slice(4)] : [room.name]))] : it ? [h('i', null, '\u203a'), h('b', { 'aria-live': 'polite' }, (it.of && it.of !== (q || {}).name ? it.of + ', ' : '') + it.name)] : [])); }
const world = () => ({ x: W.x0 - 200, y: W.top - 200, w: W.W - W.x0 + 400, h: W.foot - W.top + 260 });

// ======================================================================= going somewhere
/** walk up to a thing */
function go(it, ms) { if (holds(it)) return snap(it, ms); if (room) leave(true); if (it.kind === 'moves') return grow(it, ms);
  choose(it); const to = hold(it, 0.93), [w, ht] = size();
  // (as near as it takes to read its settings: when that is more than the window holds, from its top left corner)
  if (panel(it) && it.most !== 2) { if (!it.d3) { const e = h('div', { class: 'it k-' + it.kind, style: { visibility: 'hidden', '--c': it.c } }, draw(it, 3)); layer.append(e); fitAll(); e.remove(); }
    const availW = Math.max(240, w - side() - 28), wantW = it.d3 * 0.66, capW = Math.min(wantW, availW), z = Math.min(capW / it.w, w > 700 ? 9 : w * 1.9 / it.w); if (z > to.z) { to.z = z; to.x = it.w * z < w - side() - 24 || it.cube && w < 700 ? it.x + it.w / 2 - (w + side()) / 2 / z : it.x + side() / z - 14 / z; to.y = it.h * z < ht - TOP - 20 ? it.y + it.h / 2 - (ht + TOP) / 2 / z : it.y - (TOP + 14) / z; } }
  fly(to, ms); }
// ---- what is worked in, not looked at: notes, chords, the desk, video, a room, a studio, a rack. It is never used at whatever size the eye
// has it: it locks to the window at the size it is made for (docs/ZUI.md, 4). ui/lib/atlas/lock.js says when, from what the hands do;
// here is what is done about it. A gesture is all of one pinch, or the wheel with Ctrl until it has rested for 180 ms
const Lk = window.S88AtlasLock, LOCK_MS = 220, LEAVE_MS = 260, SPRING_MS = 160, REST_MS = 180, TRAITS = { width: 1000, height: 700, scroll: 'both', zoom: 'none' };
let room = null, wish = null, going = null, hop = false, pinch = 0, came = null, resting = 0, locks = 0, springs = 0, letgo;
const holds = it => !!it && (it.kind === 'region' || it.kind === 'drawer' || it.kind === 'clip' && !it.free), noted = it => it.kind === 'region' || it.kind === 'clip'; // (noted: it opens in the note editor)
const lock = Lk.create({ traits: id => wish && wish.id === id || holds(byId.get(id)) ? TRAITS : null });
/** how much of the window under the bar a thing takes */
const coverOf = it => { const [w, ht] = size(), r = placeOf(it); return Ma.cover({ x: r[0], y: r[1] - TOP, w: r[2], h: r[3] }, { w, h: ht - TOP }); };
/** what could lock, in the middle of the window. Not a sliver: what is still far (ZUI.md, 3) is only a mark, however long it is */
const faced = () => { if (F && F.held) return null; const [x, y] = middle(), [w, ht] = size(), least = Math.min(Ma.FAR, 0.2 * Math.min(w, ht - TOP)) / view.z; let best = null; for (const it of W.items) if (x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h && holds(it) && Math.min(it.w, it.h) >= least) best = it; return best; };
/** an event to the lock, and what comes of it */
function send(e) { const was = lock.state, whom = lock.id; lock.send(e); const now = lock.state, id = lock.id;
  if (now === 'pulling') { cancelAnimationFrame(springs); room.el.style.transform = `scale(${Ma.give(lock.pull, lock.line())})`; } else if (was === 'pulling' && now === 'locked') spring();
  letgo.hidden = !lock.goes; if (now === was && id === whom) return; moved = true;
  if (now === 'locking') come(id); else if (now === 'leaving') goBack(); else if (now === 'free' && was === 'locking') { flying++; shut(true); } else if (now === 'free' && was === 'leaving') gone(); }
/** the hands have zoomed by F in all since the gesture began. ended: they have let go */
const tell = ended => { const it = room ? null : faced(), factor = pinch; if (ended) { pinch = 0; clearTimeout(resting); } send({ type: 'zoom', factor, facing: it && it.id, cover: it ? coverOf(it) : 0, ended, edge: true }); };
/** one more part of a gesture: by F about a place. What is locked takes it itself; else the eye does */
const zoomBy = (f, px, py) => { const held = room; pinch = (pinch || 1) * f; if (!held) { if (lock.state === 'locking' || lock.state === 'leaving') tell(false); if (!room) zoomAt(f, px, py); } tell(false); };
/** the wheel has no end of its own: it ends when it rests */
const wheelBy = (f, px, py) => { clearTimeout(resting); resting = setTimeout(() => { if (pinch) tell(true); }, REST_MS); zoomBy(f, px, py); };
/** a hand on the map takes the eye back from a lock that is coming or going */
const interrupt = () => { if (!pinch && (lock.state === 'locking' || lock.state === 'leaving')) send({ type: 'zoom', factor: 1, facing: null, cover: 0, ended: true }); };
/** back from the give of a pinch that stays. Frame by frame, and not a transition: that would stretch a picture of its words */
function spring() { const el = room && room.el, from = el && +(/[\d.]+/.exec(el.style.transform) || [1])[0], t0 = performance.now(); if (!el) return; const step = now => { const t = still.matches ? 1 : clamp((now - t0) / SPRING_MS, 0, 1); el.style.transform = t < 1 ? `scale(${from + (1 - from) * Ma.smooth(t)})` : ''; if (t < 1) springs = requestAnimationFrame(step); }; step(t0); }
const placeOf = it => [(it.x - view.x) * view.z, (it.y - view.y) * view.z, it.w * view.z, it.h * view.z], within = r => { const [w, ht] = size(); return r[0] > -r[2] && r[0] < w && r[1] > TOP - r[3] && r[1] < ht; };
/** a thing pressed: it locks. From another that is locked, the eye goes out, over and in */
function snap(it, ms) { press({ id: it.id, ms }); }
function press(q) { if (room && room.key === q.id) return; if (lock.state === 'leaving') gone(true); wish = q; hop = !!room; send({ type: 'press', id: q.id }); hop = false; }
/** it comes to the window: over the map when it is not in sight, and then it grows from where it stands */
function come(id) { const q = wish && wish.id === id ? wish : { id }, it = byId.get(id), from = lock.by === 'press' ? { ...view } : null; if (!it && !q.e) return lose(); came = from; if (it) choose(it);
  const take = () => { if (lock.state !== 'locking' || lock.id !== id) return; const now = byId.get(id); if (now && !q.e) inside(now, from); else open1(q.e, now, q.own, q.e.id, from); wish = null; clearTimeout(locks); const there = () => { if (lock.state === 'locking' && lock.id === id) send({ type: 'arrived' }); }; if (still.matches || q.ms === 0) there(); else locks = setTimeout(there, LOCK_MS); };
  if (!it || lock.by === 'zoom' || q.ms === 0 || still.matches || within(placeOf(it)) && it.w * view.z > 90) return take(); fly(hold(it, 0.93), q.ms, false, take); }
const lose = () => { wish = null; lock.lose(); letgo.hidden = true; };
/** the editor of a thing of the song, as a room */
const editor = it => ({ key: 'held', name: it.of && it.of !== msg('districts-song') ? msg('surface-thing-of', { of: it.of, name: it.name }) : it.name, mount: box => { let drawn = ''; const id = it.id, paint = () => { const at = byId.get(id), key = [g.tick, innerWidth, innerHeight].join(); if (!at) return setTimeout(() => leave(true)); if (key === drawn) return; drawn = key;
    if (at.t != null) g.U.t = at.t; if (at.kind === 'region') g.U.k = at.k; if (at.kind === 'clip') inHand(at); const body = h('div', { class: 'body' + (noted(at) ? ' stack' : ''), 'data-scroll': 'held', style: { '--c': at.c, '--tint': tintOf(at.c) } }); box.replaceChildren(body); if (noted(at)) g.N.notes(body, at.k ?? g.U.k, at.t); else at.fill(body); };
  const again = () => paint(); addEventListener('resize', again); return { paint, close: () => removeEventListener('resize', again) }; } });
const tintOf = c => g.tint(c);
function inside(it, from) { if (it.t != null) g.U.t = it.t; open1({ id: it.id }, it, editor(it), it.id, from); }
function enter(e) { if (typeof e === 'string') e = B.get(e) || { id: e }; if (mapped) closeMap(); if (room && room.id === e.id) return; const own = e.id.startsWith('manual.') ? { key: 'manual', name: e.name } : window.S88Rooms.of(e.id); if (!own && !['learn', 'studios', 'racks'].includes(e.shelf)) return; press({ id: e.id, e, own, ms: 0 }); }
function open1(e, it, own, id, from) { B.stop(); closeMenu();
  const name = own && own.key === 'held' ? own.name : e.name || own && own.name || (it ? it.name : own && own.key === 'manual' && chapters.get(id.slice(7)) ? chapters.get(id.slice(7)).title : id), [w, ht] = size(), at = it && placeOf(it), start = at && within(at) ? at : null, back = document.activeElement; if (!own && g.playing()) g.play();
  const box = own ? h('div', { class: 'nroom r-' + own.key, tabindex: -1 }, h('p', { class: 'rwait', role: 'status' }, msg('surface-opening'))) : h('iframe', { title: name, allow: 'autoplay; microphone; midi', src: roomAddress({ id }) });
  const el = h('section', { class: 'room', 'aria-label': name, style: start ? { 'clip-path': clipOf(start, w, ht) } : { opacity: 0 } }, box); $('#daw').append(el); document.body.classList.add('roomed'); const mine = room = { id: e.id, key: it ? it.id : e.id, at: it ? it.id : '', name, el, on: null, back, own, from }; el.getBoundingClientRect(); el.style.clipPath = 'inset(0 0 0 0 round 0)'; el.style.opacity = 1; crumbKey = barKey = ''; bar(); paintCrumb(); moved = true; enterAddress('#' + (own && own.key === 'held' ? id : id + '/in'));
  if (own) pinches(el); else box.addEventListener('load', () => { try { pinches(box.contentWindow); } catch (x) { /* (not this page's to listen to) */ } });
  if (own) (own.key === 'manual' ? pageOf(e.id, box, e.at) : own.mount ? new Promise(ok => requestAnimationFrame(() => { if (room !== mine) return; box.replaceChildren(); const on = own.mount(box); g.keep(on.paint); ok(on); })) : window.S88Rooms.mount(id, (box.replaceChildren(), box), g)).then(on => { if (room !== mine) { if (on.close) on.close(); return; } mine.on = on; if (!box.contains(document.activeElement)) box.focus({ preventScroll: true }); if (on.paint) on.paint(); }).catch(x => { console.error(x); box.replaceChildren(h('p', { class: 'rnone' }, msg('surface-this-did-not-open', { error: String((x && x.message || x)) }))); }); }
/** where a place of the window is in a room, which covers from top:0 under the bar */
/** the rest of a scroll that left a room does nothing on the map, until this time */ let spent = 0;
const clipOf = (r, w, ht) => `inset(${Math.max(0, r[1])}px ${Math.max(0, w - r[0] - r[2])}px ${Math.max(0, ht - r[1] - r[3])}px ${Math.max(0, r[0])}px round 14px)`;
/** the pinches made in a locked thing: two fingers, a trackpad, or the wheel with Ctrl. What takes fingers itself (touch-action none) keeps them */
function pinches(win) { let d0 = 0, out = 0, outAt = 0; const far = e => Math.max(24, Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)), kept = t => t.target.nodeType === 1 && t.target.ownerDocument.defaultView.getComputedStyle(t.target).touchAction === 'none';
  win.addEventListener('touchstart', e => { if (e.touches.length === 2 && ![...e.touches].some(kept)) d0 = far(e); }, { passive: true });
  win.addEventListener('touchmove', e => { if (d0 && e.touches.length === 2) { const d = far(e); zoomBy(d / d0, 0, 0); d0 = d; } }, { passive: true });
  for (const n of ['touchend', 'touchcancel']) win.addEventListener(n, () => { if (d0) { d0 = 0; if (pinch) tell(true); } }, { passive: true });
  win.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey) || e.defaultPrevented) return; e.preventDefault(); const now = performance.now(), dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    if (e.metaKey && !e.ctrlKey) { out = dy > 0 && now - outAt < 200 ? out + dy : Math.max(0, dy); outAt = now; if (out > 24) { out = 0; spent = now + 180; leave(); } return; } // (Command and scroll, outwards, leaves a room, unless what is in it takes the scroll: preventDefault)
    wheelBy(Ma.wheelFactor(e.deltaY * (e.deltaMode === 1 ? 16 : 1)), 0, 0); }, { passive: false }); trackpad(win); }
/** a pinch on a trackpad as Safari on a Mac says it (elsewhere it is the wheel with Ctrl, and on a phone it is fingers) */
function trackpad(win) { if (navigator.maxTouchPoints || !('ongesturestart' in window)) return; let was = 1; const on = (n, f) => win.addEventListener(n, e => { if (e.defaultPrevented) return; e.preventDefault(); f(e); }, { passive: false }); on('gesturestart', () => { flying++; was = 1; }); on('gesturechange', e => { zoomBy(e.scale / was, e.clientX, e.clientY); was = e.scale; }); on('gestureend', () => { if (pinch) tell(true); }); }
/** a chapter of the manual to itself, in the song's own page */
async function pageOf(id, box, at) { const c = chapters.get(id.slice(7)); await Chapter.ready(); const text = h('article', { class: 'words page', html: '<h1>' + Chapter.inline(c.title) + '</h1>' + Chapter.prose(c.md) }), parts = [...text.querySelectorAll('h2')];
  box.replaceChildren(h('div', { class: 'read' }, h('nav', { 'aria-label': msg('surface-in-this-chapter') }, parts.map(p => h('button', { type: 'button', onclick: () => Chapter.show(box, p.dataset.at) }, p.textContent))), text)); Chapter.follow(box, c.name, (name, to) => { if (to == null) enter(name); else if (name === c.name) Chapter.show(box, to); else if (chapters.has(name)) enter({ id: 'manual.' + name, name: chapters.get(name).title, at: to }); }); await window.S88Rooms.need('doc-cells-plane.js'); window.S88PlaneCells.dress(box, c, g); if (at) setTimeout(() => Chapter.show(box, at), 60); return {}; }
const roomAddress = e => 'room.html#' + e.id;
/** out of what is locked, or locking. now: at once, and the eye stays where it is */
function leave(now) { if (now === true) { const was = !!room; if (going) gone(true); shut(true); lose(); return was; } if (lock.state !== 'locked' && lock.state !== 'pulling' && lock.state !== 'locking') return false; send({ type: 'close' }); return true; }
/** the room put away: its element goes back to where the thing stands, or just goes */
function shut(now) { if (!room) return null; const { el, on, back, at } = room, it = byId.get(at), [w, ht] = size(); room = null; if (on && on.close) on.close(); document.body.classList.remove('roomed'); crumbKey = barKey = dockKey = ''; bar(); paintCrumb(); moved = true; if (docks()) dockEl.inert = false; if (back && back.isConnected) back.focus({ preventScroll: true }); leaveAddress(); if (now) { el.remove(); return null; }
  cancelAnimationFrame(springs); const k = +(/[\d.]+/.exec(el.style.transform) || [1])[0], q = it && placeOf(it), to = q && within(q) && [w / 2 + (q[0] - w / 2) / k, ht / 2 + (q[1] - ht / 2) / k, q[2] / k, q[3] / k]; /* (its own units, as it may be drawn a little smaller) */ el.inert = true; el.classList.add('going'); if (to) el.style.clipPath = clipOf(to, w, ht); el.style.opacity = 0; return el; }
/** the eye goes back to where it came from, or to where the thing takes 62% of the window */
function goBack() { const from = room && room.from, it = room && byId.get(room.at), [w, ht] = size(), fast = still.matches || hop && wish && wish.ms === 0; if (!room) { flying++; if (came && !hop) fly(came, 200); } else look(from || (it ? Ma.hold(it, { w, h: ht }, { share: 0.62, insets: { top: TOP }, lo: lowest(), hi: 30 }) : songView())); const el = shut(fast); going = { el, wait: 0 }; if (!el) return gone(); going.wait = setTimeout(gone, LEAVE_MS); }
/** it is back. alone: and what was to come after it is not coming */
function gone(alone) { if (!going) return; clearTimeout(going.wait); if (going.el) going.el.remove(); going = null; if (alone) lose(); else if (lock.state === 'leaving') send({ type: 'arrived' }); }
// ---- the address of what is locked is a step of the browser's history of its own, so Back undoes the lock
let pushed = false, under = '', unwinding = 0, mute = '';
function enterAddress(to) { try { if (pushed) history.replaceState({ lock: 1 }, '', to); else if (window.S88Surface.ready && location.hash !== to) { under = location.hash; history.pushState({ lock: 1 }, '', to); pushed = true; } else history.replaceState(null, '', to); } catch (e) { /* (a page that may not) */ } }
function leaveAddress() { if (hop) return; if (!pushed) return address(); pushed = false; clearTimeout(unwinding); unwinding = setTimeout(() => { unwinding = 0; address(); }, 400); /* (a studio has gone somewhere of its own since: the step is not the last) */ history.back(); }
addEventListener('popstate', () => { mute = location.hash; setTimeout(() => { mute = ''; }, 50); if (location.hash.startsWith('#map')) {
    clearTimeout(unwinding);
    unwinding = 0;
    mute = '';
    return;
  }
  if (unwinding) { clearTimeout(unwinding); unwinding = 0; if (room && pushed) history.pushState({ lock: 1 }, '', '#' + (room.own && room.own.key === 'held' ? room.id : room.id + '/in')); else address(); return; }
  if (room && pushed && location.hash === under) { pushed = false; send({ type: 'close' }); } else mute = ''; });
/** the clip its commands work on */
const inHand = it => { const A = window.S88App; if (!A.U.audio) A.U.audio = { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 }; A.U.audio.clip = it.i; };
function choose(it) { if (it && it.kind === 'clip' && !it.free) inHand(it); const old = sel && els.get(sel); if (old) old.el.classList.remove('sel'); sel = it ? it.id : null; if (it && it.t != null) g.U.t = it.t; const e = it && els.get(it.id); if (e) e.el.classList.add('sel'); if (it) { const label = (it.of ? it.of + ', ' : '') + it.name; $('.where[aria-live]').textContent = label; if (KM()) KM().announce(label); } edgeKey = ''; moved = true; }
/** out one: from a card to its district, from a district to everything */
function out() { if (F && F.held) { const b = W.dist[0]; return fly(hold({ x: b.x, y: W.top, w: b.w, h: W.H - W.top })); } const q = W.dist.find(d => d.id === here()), song = { x: 0, y: W.top, w: W.W, h: W.H - W.top }, steps = [q && toDist(q), q && W.dist.indexOf(q) < 5 ? hold(song) : null, hold(world())].filter(Boolean); const to = steps.find(v => v.z < view.z * 0.8) || steps[steps.length - 1]; fly(to); }
/** a card open in the Library is the address while it is open: a genre, a sound, a song. Put away, the address is where you are again */
const cardAt = () => { const c = !mapped && !room && finder && !finder.shut && finder.chosen; return c ? c.id : ''; };
function address() {
  if (room || mapped) return;
  const it = facing();
  const id = cardAt() || (it && !holds(it) ? it.id : here());
  try { history.replaceState(history.state, '', '#' + id); } catch { /* no history */ }
}
// (from the Map, a thing of the song's own page is gone to there, as its address is: arrive. The Map has places of its own)
const visit = (id, ms, onWay) => { if (mapped) return byId.has(id) ? view1(false, id) : view1(true, id); if (/^[sp]=/.test(id)) { window.S88DawFiles.link(g, '#' + id).then(() => address()); return false; } id = decodeURIComponent(id || ''); const inside1 = /\/in$/.test(id); if (inside1) { id = id.slice(0, -3); const own = window.S88Rooms.of(id), e = B && B.get(id); if (e || own && /^room:/.test(id)) { visit(id, 0, true); enter(e || id); return true; } if (own) return false; } const it = byId.get(id), q = W.dist.find(d => d.id === id), c = /^manual\./.test(id) && chapters.get(id.slice(7)); if (c) { enter({ id, name: c.title }); return true; } if (it) go(it, ms); else if (q) fly(toDist(q), ms); else if (!onWay && B && B.get(id)) finder.open(id, ''); else return false; return true; };
/** from the chosen thing to the next one in a direction */
function step(dx, dy) { const [mx, my] = middle(), at = sel && byId.get(sel) && seen(byId.get(sel)) ? byId.get(sel) : null, x = at ? at.x + at.w / 2 : mx, y = at ? at.y + at.h / 2 : my; let best = null, bd = 1e12; for (const it of W.items) { if (it === at || FLAT.has(it.kind)) continue; const ex = it.x + it.w / 2 - x, ey = it.y + it.h / 2 - y, along = ex * dx + ey * dy, off = Math.abs(ex * dy) + Math.abs(ey * dx); if (along <= 1) continue; const c = along + off * 3; if (c < bd) { bd = c; best = it; } } if (!best) return;
  const near = facing(); choose(best); if (near) go(best); else if (!wholly(best)) { const [w, ht] = size(); fly({ z: view.z, x: best.x + best.w / 2 - w / 2 / view.z, y: best.y + best.h / 2 - (ht + TOP) / 2 / view.z }); } }
const wholly = it => { const [w, ht] = size(), x = (it.x - view.x) * view.z, y = (it.y - view.y) * view.z; return x > 100 && y > TOP + 20 && x + it.w * view.z < w - 20 && y + it.h * view.z < ht - 20; };
// ======================================================================= hands
let panned = false; const down = new Map();
const control = e => e.target.closest('button, a, select, input, .pl-knob, .pl-sl, .pl-fd, .pc-fd, .pc-sl, .pc-bar, .pc-pad, .pc-cube, .roll, .bar, .pl-pop, .foot, .dock, .finder, .room, .ehead, .ruler2, .curve, .stage, .mvhead, .mvtop');
const hitAt = (px, py) => { const x = view.x + px / view.z, y = view.y + py / view.z; let best = null; for (const it of W.items) if (it.kind !== 'label' && x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h) best = it; return best || W.dist.find(q => !q.spot && x >= q.x && x <= q.x + q.w && y >= q.y - 100 && y <= q.y + q.h); };
function hands(root) {
  root.addEventListener('wheel', e => { if (e.target.closest('.pl-pop, .bar, .dock, .finder, .room')) return; e.preventDefault(); if (performance.now() < spent) { spent = performance.now() + 180; return; } flying++; interrupt(); const grew = F && F.held && F.p > 0.9, mouse = isMouseWheel(e), k = e.deltaMode === 1 ? 16 : 1; if (e.ctrlKey || e.metaKey || mouse) wheelBy(mouse ? Math.exp(-clamp(e.deltaY * k, -160, 160) * 0.0024) : Ma.wheelFactor(e.deltaY * k), e.clientX, e.clientY); else if (grew) { grown.scroll(e.deltaY * k); look({ z: view.z, x: view.x + e.deltaX * k / view.z, y: view.y }); } else look({ z: view.z, x: view.x + e.deltaX * k / view.z, y: view.y + e.deltaY * k / view.z }); }, { passive: false });
  root.addEventListener('pointerdown', e => { if (e.button > 1 || (control(e) && e.button === 0)) return; flying++; interrupt(); panned = false; down.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); if (!e.target.closest('.field')) root.setPointerCapture(e.pointerId); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
  root.addEventListener('pointermove', e => { const d = down.get(e.pointerId); if (!d) return; const l = [...down.values()]; if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 5) { if (!panned && root.setPointerCapture) try { root.setPointerCapture(e.pointerId); } catch (x) { /* (let go already) */ } panned = true; }
    if (l.length === 2) { const o = l.find(q => q !== d), was = Math.hypot(d.x - o.x, d.y - o.y), now = Math.hypot(e.clientX - o.x, e.clientY - o.y), mx = (e.clientX + o.x) / 2, my = (e.clientY + o.y) / 2; if (!room) look({ z: view.z, x: view.x - (e.clientX - d.x) / 2 / view.z, y: view.y - (e.clientY - d.y) / 2 / view.z }); if (was > 10) zoomBy(now / was, mx, my); } else if (panned && F && F.held && F.p > 0.9) { grown.scroll(d.y - e.clientY); look({ z: view.z, x: view.x - (e.clientX - d.x) / view.z, y: view.y }); } else if (panned && !room) look({ z: view.z, x: view.x - (e.clientX - d.x) / view.z, y: view.y - (e.clientY - d.y) / view.z }); d.x = e.clientX; d.y = e.clientY; });
  const up = e => { const d = down.get(e.pointerId); if (!d) return; down.delete(e.pointerId); if (down.size === 1 && pinch) tell(true); if (panned || down.size || e.type === 'pointercancel') { address(); return; } if ((e.target.closest && e.target.closest('.field')) || F && F.held && F.p > 0.5) return; const q = hitAt(e.clientX, e.clientY); if (!q) return choose(null); if (!q.kind) return fly(toDist(q)); if (facing() === q && !holds(q)) return choose(q); if (inDrawer(q)) return; go(q); };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  trackpad(root);
  document.addEventListener('keydown', e => {
    if (mapped || e.defaultPrevented || e.target.closest('.pl-pop')) return;
    if (e.key === 'Escape' && document.querySelector('.pl-pop')) { e.preventDefault(); return closeMenu(); } // (a menu goes first, wherever the keys are)
    if (room && room.on && room.on.keys && room.on.keys(e)) return e.preventDefault();
    if (e.key === 'Escape' && room && e.target.closest('.room')) { e.target.blur(); return leave(); }
    if (e.target.closest('input, select, textarea')) return;
    const kmAct = KM() ? KM().match(e) : null;
    if (room) { if (e.key === 'Escape' || kmAct === 'view.back') leave(); else if ((e.key === '/' && !e.metaKey && !e.ctrlKey) || kmAct === 'view.find') { e.preventDefault(); finder.open('', ''); } return; }
    const cmd = e.metaKey || e.ctrlKey, a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (cmd && (e.key === '=' || e.key === '+' || e.key === '-')) { e.preventDefault(); zoomStep(e.key === '-' ? 1 / 1.5 : 1.5, innerWidth / 2, innerHeight / 2); return; }
    if (kmAct && !a) {
      if (kmAct === 'view.find') { e.preventDefault(); finder.open('', ''); return; }
      if (kmAct === 'library.alike') { e.preventDefault(); finder.likeThis(); return; }
      if (kmAct === 'view.back') { back(); if (KM()) KM().announce(msg('app-fit-view')); return; }
      if (kmAct === 'view.fit') { fly(facing() || !dockOn ? songView() : hold(world())); if (KM()) KM().announce(msg('app-fit-view')); return; }
      if (kmAct === 'view.zoomIn') { e.preventDefault(); zoomStep(1.4, innerWidth / 2, innerHeight / 2); return; }
      if (kmAct === 'view.zoomOut') { e.preventDefault(); zoomStep(1 / 1.4, innerWidth / 2, innerHeight / 2); return; }
      if (kmAct === 'view.toggleMap' && KM().preset() !== 'stellate') { e.preventDefault(); go1(!mapped); KM().announce(mapped ? msg('app-map') : msg('app-song')); return; }
      if (kmAct === 'transport.loop') { e.preventDefault(); g.loop(); barKey = ''; bar(); KM().announce(msg('app-repeat-part')); return; }
      if (kmAct === 'transport.rewind') { e.preventDefault(); g.goBar(0); KM().announce(msg('app-back-to-start')); return; }
      if (kmAct === 'drawer.toggle' && KM().preset() !== 'stellate') { e.preventDefault(); g.U.shut = !g.U.shut; dockKey = ''; moved = true; paintDock(); return; }
      if (kmAct === 'drawer.notes' && KM().preset() !== 'stellate') { e.preventDefault(); g.U.tab = 'notes'; g.U.shut = false; dockKey = ''; moved = true; paintDock(); return; }
      if (kmAct === 'view.focus') { const it = sel && byId.get(sel); if (it) { if (facing() === it) out(); else go(it); } return; }
    }
    if (cmd) return;
    if (a) { e.preventDefault(); step(a[0], a[1]); }
    else if (e.key === 'Escape') { back(); }
    else if (e.key.toLowerCase() === 'f' || (e.key === 'Enter' && !e.target.closest('button, a'))) { const it = sel && byId.get(sel); if (it) { if (facing() === it) out(); else go(it); } }
    else if (e.key === '0') fly(facing() || !dockOn ? songView() : hold(world()));
    else if (e.key === '+' || e.key === '=') zoomStep(1.4, innerWidth / 2, innerHeight / 2);
    else if (e.key === '-') zoomStep(1 / 1.4, innerWidth / 2, innerHeight / 2);
    else if (e.key === '/') { e.preventDefault(); finder.open('', ''); }
  });
}

// ======================================================================= the page
let barKey = '', keeps = false;
// Atlas owns the view inside #map. The page owns history between views.
// Closing a map also releases its keyboard, animation and source listeners.
let atlas, opening, lastMap = '#map';
function closeMap() {
  if (!mapped) return;
  mapped = false;
  atlas?.close();
  atlas = opening = null;
  $('#library-map')?.remove();
  $('#daw').hidden = false;
  barKey = edgeKey = crumbKey = dockKey = '';
  relay();
  look(songView());
  repaint();
  $('.bar [aria-pressed=true][data-k$=":false"]')?.focus();
}

async function loadMap(host, hash) {
  try {
    await window.S88Rooms.need('surface-atlas.js');
    const options = await window.S88LibraryMap.load(g);
    if (!host.isConnected) return;
    const page = window.S88LibraryMap.mount(host, options, map);
    atlas = page;
    await page.restore(hash);
    if (host.isConnected) return page;
  } catch (error) {
    if (!host.isConnected) return;
    console.error(error);
    closeMap();
    address();
    g.say(msg('surface-this-did-not-open', { error: String(error) }));
  }
}

let besides = false; // (the library was open beside the song when the Map took the window)
function openMap(hash) {
  if (mapped) closeMap();
  else besides = !finder.shut && !phone();
  pushed = false;
  leave(true);
  closeMenu();
  if (!finder.shut) finder.close();
  B.stop();
  flying++;
  if (F) { F = null; grown.hide(); layer.inert = false; }
  mapped = true;
  mapUpright = upright();
  $('#daw').hidden = true;
  const host = h('main', { id: 'library-map' },
    h('p', { role: 'status' }, msg('surface-opening')));
  document.body.append(host);
  history.replaceState(history.state, '', hash);
  opening = loadMap(host, hash);
  return opening;
}

// A phone was turned: the boxes are laid out again for the new shape, at the place they were showing. What is open
// stays open, and typing (a keyboard takes height too) is left alone.
let mapUpright, turning = 0;
const upright = () => innerWidth < innerHeight;
function turned() {
  if (!mapped || upright() === mapUpright) return;
  const busy = !atlas || atlas.where().open || atlas.map.model.L
    || document.activeElement?.matches('input, textarea');
  if (busy) return turnSoon();
  openMap(location.hash.replace(/@[^&]*/, ''));
}
function turnSoon() {
  clearTimeout(turning);
  turning = setTimeout(turned, 250);
}
addEventListener('resize', turnSoon);

function view1(on, id) {
  if (on) {
    if (mapped && id == null) return opening;
    // The Map opens at what is chosen in the library, if that is open.
    const at = id || !finder.shut && finder.node.startsWith('lib/') && finder.node;
    const hash = at ? '#map/' + (at.startsWith('lib/') ? 'at/' + encodeURIComponent(at) : at) : lastMap;
    if (!mapped) history.pushState(null, '', hash);
    return openMap(hash);
  }
  if (mapped) {
    lastMap = location.hash;
    // And the library is where the Map was, when it is next seen.
    finder.follow(atlas?.where().at);
    closeMap();
    if (besides && !id) finder.open();
    history.pushState({ fromMap: true }, '', '#song');
  }
  return id ? visit(id, 0) : true;
}

function arrive(hash, ms) {
  pushed = false;
  if (/^map(?:\/|$)/.test(hash)) {
    const old = hash.slice(4).replace(/^(at|in)\//, '');
    if (byId.has(old)) {
      closeMap();
      return visit(old, ms);
    }
    return openMap('#' + hash);
  }
  if (/^(at|in)\//.test(hash)) return arrive('map/' + hash, ms);
  closeMap();
  if (room && room.id !== hash.replace(/\/in$/, '')) leave(true);
  return visit(hash, ms);
}

/** the studio that is open, as it is, put on the chosen sound */
const hostNow = () => { const q = room, e = q && B && B.get(q.id); return e && e.host ? e : null; };
function useRoom() { const e = hostNow(), f = document.querySelector('.room iframe'), w = f && f.contentWindow, k = w && ((w.S88LoopStudio || {}).kernel || (w.S88LessonRoom || {}).kernel), song = k && structuredClone(k.S88.song); if (song) delete song.s85; B.use(song ? { ...e, now: () => ({ play: 0, song }) } : e, g.U.t); }
const undo = (id = 'edit.undo') => { if (window.S88C.when(id)) window.S88C.exec(id); };
const hearMine = () => window.S88C.exec('reference.compare', { on: false });
const bar = () => { const reference = !!A.reference?.monitor?.on, on = g.playing(), s = S(), lc = window.S88L10n.lang(), ns = musicLabels ? musicLabels.noteSystem() : 'cde', key = [lc, ns, on, reference, window.S88App.capture.fresh(), s.name, s.bpm, s.key, s.scale, JSON.stringify(s.meter || null), g.U.loop, Doc.canUndo(), Doc.canRedo(), finder && finder.shut, mapped, innerWidth < 700, hostNow() && hostNow().id + g.U.t + (S().tracks[g.U.t] || {}).name].join('|'); if (key === barKey) return; barKey = key; title1.textContent = msg('surface-page-title', { song: g.nice(s.name) }); view1el.inert = !!room;
  $('.bar').replaceChildren(h('div', null, h('button', { type: 'button', class: 'song', 'aria-haspopup': 'menu', onclick: e => g.songMenu(e.currentTarget) }, h('span', null, g.nice(s.name)), icon('down', 15)), crumb),
  h('div', null, h('button', { type: 'button', class: 'pl-b hide-s', 'aria-label': msg('app-back-to-start'), onclick: () => g.goBar(0) }, icon('back')), h('button', { type: 'button', class: 'pl-b play', 'data-k': 'play', 'aria-label': on ? msg('app-stop') : msg('app-play'), 'aria-pressed': String(on), onclick: g.play, html: on ? '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M5 5h14v14H5z"></path></svg>' : '<svg width="21" height="21" viewBox="0 0 24 24"><path fill="currentColor" d="M6 4l14 8-14 8z"></path></svg>' }), window.S88L10n.el(h('button', { type: 'button', class: 'pl-b hide-s', 'data-k': 'loop', 'aria-pressed': String(!!g.U.loop), onclick: () => { g.loop(); barKey = ''; bar(); } }, icon('loop')), 'app-repeat-part-button'), reference && h('button', { type: 'button', class: 'pl-b hearing', title: msg('ref-return'),
    'data-k': 'hear-mine', onclick: hearMine }, msg('ref-hearing')), h('div', { class: 'lcd' }, h('span', { class: 'pos', 'aria-label': msg('app-bar-and-beat') }, '1.1'), ...window.S88Performance.controls(g), h('button', { type: 'button', class: 'hide-s', title: msg('app-key-and-scale'), onclick: e => g.keyMenu(e.currentTarget) }, notePc(s.key || 0) + ' ' + g.nice(s.scale).toLowerCase()))),
  h('div', null, hostNow() && S().tracks[g.U.t] && h('button', { type: 'button', class: 'pl-b', 'data-k': 'putstudio', title: msg('surface-it-becomes-the-instrument-of-this'), onclick: () => useRoom() }, msg('app-use-on', { name: g.nice(S().tracks[g.U.t].name) })), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('app-undo'), disabled: !Doc.canUndo(), onclick: () => undo() }, icon('undo')), h('button', { type: 'button', class: 'pl-b pl-q hide-s', 'aria-label': msg('app-redo'), disabled: !Doc.canRedo(), onclick: () => undo('edit.redo') }, icon('redo')), h('button', { type: 'button', class: 'pl-b', 'data-k': 'find', title: msg('app-library-tip'), 'aria-pressed': String(!!finder && !finder.shut), onclick: () => finder.shut ? finder.open() : finder.close() }, icon('search', 17), h('span', { class: 'hide-s' }, msg('app-library'))), P.choice(msg('app-view'), [[false, msg('app-song')], [true, msg('app-map')]], mapped, v => go1(v)))); };
A.reference.hearingChanged = bar;
const go1 = on => { window.S88C.exec(on ? 'go.map' : 'go.song'); };
// what the commands go.* move (ui/os/app/shelves.js)
function back() {
  if (mapped) return atlas ? atlas.back() : view1(false);
  if (leave()) return;
  if (history.state?.fromMap) history.back();
  else out();
}
window.S88App.nav = {
  song() { leave(); if (g) view1(false); },
  library(shelf) { if (finder) finder.open(shelf, ''); },
  async view(on) { if (g) await view1(on); },
  back,
  all() {
    if (mapped) return opening.then(page => page?.all());
    leave();
    fly(hold(world()));
  },
  zoom(by) {
    if (mapped) return opening.then(page => page?.zoom(by));
    zoomStep(by, innerWidth / 2, (innerHeight + TOP) / 2);
  },
  found(count, names) {
    return count ? msg('library-found', { count, names }) : msg('app-nothing-found');
  },
  places(q) {
    if (mapped) return opening.then(page => page?.places(q) || []);
    return ownOf(q).map(({ id, name, says }) => ({ id, name, of: says }));
  },
  where() {
    if (mapped) return atlas?.where() || { view: 'map', at: 'lib', zoom: 1 };
    const it = room ? byId.get(room.at) : facing();
    return { view: 'song', at: room?.id || it?.id || here(),
      name: room?.name || it?.name || '', open: !!room, zoom: +view.z.toFixed(3) };
  }
};

// ---- a sound or an effect of the library, dragged onto a track. The track is marked while it is over it
let dragged = null, target = null;
function held(e) {
  dragged = e;
  if (!e) mark(-1);
}
function mark(t) {
  if (t < 0) { target?.remove(); target = null; return; }
  if (!target) document.body.append(target = h('div', { class: 'dropmark', role: 'status' }, h('i'), h('b')));
  const [box, words] = target.children, { z } = view;
  const left = Math.max(side(), (0 - view.x) * z), y = (W.rowY[t] - view.y) * z;
  Object.assign(box.style, { left: left + 'px', top: y + 'px', height: W.CH * z + 'px',
    width: Math.max(4, Math.min(innerWidth, (W.songW - view.x) * z) - left) + 'px' });
  words.textContent = msg('app-use-on', { name: g.nice(S().tracks[t].name) });
  words.style.left = left + 10 + 'px';
  words.style.top = y + 6 + 'px';
}
/** the track that a point of the page is on, by its row or by its name at the side, or -1 */
function trackAt(e) {
  if (room || mapped || e.target.closest?.('.bar, .finder, .foot')) return -1;
  if (e.target.closest?.('.dock')) return g.U.t;
  const y = view.y + e.clientY / view.z;
  return W.rowY.findIndex(top => y >= top && y < top + W.CH + 12 + W.MOVE);
}
addEventListener('dragover', e => {
  if (!dragged) return;
  const t = trackAt(e);
  mark(t);
  if (t < 0) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
});
addEventListener('drop', async e => {
  if (!dragged) return;
  e.preventDefault();
  const t = trackAt(e), thing = dragged;
  held(null);
  if (t < 0 || await B.use(thing, t) === false) return;
  g.U.t = t;
  g.paint();
});

const cmd1 = (id, a) => () => window.S88C.exec(id, a);
const ownOf = q => { const w = q.toLowerCase().split(/\s+/); return W.items.filter(i => !FLAT.has(i.kind) && !['region', 'plus', 'moves'].includes(i.kind) && w.every(x => (i.name + ' ' + (i.of || '') + ' ' + (i.about || '')).toLowerCase().includes(x))).map(i => ({ id: i.id, name: i.name, says: i.of || '', icon: '', go: () => go(i) })); };
const chapterAt = (name, at) => { if (room && room.id === 'manual.' + name) return Chapter.show(room.el, at); enter({ id: 'manual.' + name, name: chapters.get(name).title, at }); };
// the manual, by every word in it: the index of its words is fetched at the first search, and by the chapters' names and headings until then
let manualFor = { q: '', list: null };
const chaptersOf = q => { if (!g.book) return []; if (manualFor.q !== q) { manualFor = { q, list: null }; const mine = manualFor; Chapter.search(q, g.index).then(l => { mine.list = l.filter(x => chapters.has(x.name)); if (manualFor === mine) finder.paint(); }).catch(() => {}); }
  const w = q.toLowerCase().split(/\s+/).filter(Boolean), one = c => ({ id: 'manual.' + c.name, name: c.title, says: msg('surface-chapter'), icon: 'studyCode', go: () => chapterAt(c.name) }), has = (_, t) => w.every(x => t.toLowerCase().includes(x)), all = [...chapters.values()].filter(c => c.md);
  if (!manualFor.list) return all.filter(c => has(c, c.title + ' ' + (c.about || '') + ' ' + c.heads.map(y => y.text).join(' '))).map(one);
  const named = all.filter(c => has(c, c.title)); return [...named.map(one), ...manualFor.list.filter(x => x.head && x.head !== x.title).map(x => ({ id: 'manual.' + x.name + '#' + x.at, name: x.head, says: x.title, icon: 'studyCode', go: () => chapterAt(x.name, x.at) }))]; };
function relay() { const now = map.shape() + g.nice(S().name); if (now === shapeNow) return; const same = shapeNow && now.length; shapeNow = now; W = map.build(); byId = new Map(W.items.map(i => [i.id, i])); for (const [id, e] of [...els]) { const it = byId.get(id); if (!it || JSON.stringify([it.x, it.y, it.w, it.h, it.name, it.of, it.off, it.kind]) !== JSON.stringify([e.it.x, e.it.y, e.it.w, e.it.h, e.it.name, e.it.of, e.it.off, e.it.kind])) { drop({ id }); } else { it.d3 = it.d3 || e.it.d3; if (e.it.arg) it.arg = e.it.arg; e.it = it; } } if (same && sel && !byId.has(sel)) sel = null; }
function repaint() {
  if (mapped) atlas?.repaint();
  finder?.refresh();
  if (P.dragging || !map) return; g.tick = (g.tick || 0) + 1; relay(); { const q = room; if (q && q.on && q.on.paint) g.keep(() => room === q && q.on.paint()); } const tab = g.U.tab; if (!mapped && !dockOn && !room && (tab === 'chords' || tab === 'video') && tab !== lastTab) { const pr = (g.sceneAt(g.U.k) || {}).prog, to = tab === 'video' ? byId.get('video') : W.items.find(i => i.kind === 'drawer' && i.prog === pr); if (to) go(to); } lastTab = tab; bar(); edgeKey = crumbKey = ''; moved = true; }
let last = '', head, lastTab = '';
function frame(now) {
  requestAnimationFrame(frame); if (mapped || document.hidden) return; grows(now); const on = g.playing(), quiet = now - settle > 80, b = on ? g.barNow() : null;
  if (moved || owed || on) { if (moved) lay(quiet); if (!P.dragging && (moved || owed) && !(F && F.p > 0.97)) dress(quiet ? 40 : 0, quiet); if (!(F && F.p === 1)) paintCanvas(now, quiet); if (F && moved && !P.dragging) swell(quiet); if (moved) { paintDock(); paintEdge(); paintCrumb(); } if (!quiet) owed = true; else if (moved && !pinch && !room && (lock.state === 'free' || lock.state === 'approach')) { const it = faced(); send({ type: 'zoom', factor: 1, facing: it && it.id, cover: it ? coverOf(it) : 0, ended: true }); if (moved) paintCanvas(now, quiet); } moved = moved && !quiet; }
  const played = window.S88App.capture.fresh(); if (played !== keeps) { keeps = played; bar(); } // (Keep take is there once there is something to keep)
  window.S88Controls.follow(); if (room) g.N.tick(); if (dockOn && !g.U.shut) { window.S88ModelPictures.tick(); g.N.tick(); if (g.U.tab === 'video') g.X.drawFrame(on ? b : 0); }
  const text = on ? Math.floor(b) + 1 + '.' + (Math.floor(b * 4) % 4 + 1) : last || '1.1'; if (text !== last || !$('.pos').textContent) { last = text; $('.pos').textContent = text; }
  let x = ((on ? b : 0) * W.BAR - view.x) * view.z, y0 = clamp(-view.y * view.z - 10, 0, innerHeight), y1 = F && F.p > 0.3 ? innerHeight : clamp((W.H - 60 - view.y) * view.z + 10, 0, innerHeight); if (F && F.p > 0.3) { y0 = TOP; if (x < grown.HEAD) x = -1; } head.style.display = on && x > 0 && x < innerWidth && y1 > y0 ? '' : 'none'; head.style.transform = `translate(${x}px,${y0}px)`; head.style.height = y1 - y0 + 'px';
  if (els.has('video') && els.get('video').L === 2) { const k = g.U.tab; g.U.tab = 'video'; g.X.drawFrame(on ? b : 0); g.U.tab = k; }
  if (on) for (const { el, it, L } of els.values()) if (it.meter && L) { const m = el.querySelector('.lvl em'), m2 = el.querySelector('.pc-fd em'), v = lit(it.meter()).toFixed(3); if (m) m.style.transform = `scaleX(${v})`; if (m2) m2.style.transform = `scaleY(${v})`; }
}
async function start() {
  g = await window.S88Daw.lend(repaint); g.paint = repaint; const json = f => fetch(f).then(r => r.ok ? r.json() : null).catch(() => null);
  Icons = window.S88Icons; const [index] = await Promise.all([json('docs/index.json'), window.S88Icons.ready()]); g.index = index; B = g.browse = window.S88Browse(g); g.track = () => S().tracks[g.U.t] || S().tracks[0]; g.find = id => finder.open(id, ''); g.enter = id => enter(id); g.openClip = id => { const it = byId.get(id); if (it && !inDrawer(it)) go(it); }; g.settle = id => { const it = byId.get(id); if (it) go(it); }; g.leave = () => leave(); const openWas = g.openSong; g.openSong = (...a) => { if (!openWas(...a)) return false; relay(); g.paint(); if (!mapped) { fly(songView(), 1); edgeKey = barKey = crumbKey = dockKey = ''; } return true; }; g.shelvesChanged = () => { shapeNow = ''; relay(); finder.renew(); moved = true; }; g.heardNow = () => { if (finder) finder.paint(); moved = true; };
  window.S88MidiKnobs.dress(g); g.tick = 0; g.moves = window.S88DawMoves(g); map = window.S88SurfaceMap(g);
  g.U.tab = lastTab = 'sound';
  g.U.shut = phone();
  g.U.toSounds = t => g.toSounds(t);
  g.toSounds = t => {
    if (t != null) g.U.t = t;
    finder.open(g.track().mode === 3 ? 'sounds.drum-kits' : 'sounds');
  };
  finder = window.S88Finder(g, {
    pictures: map, own: ownOf, chapters: chaptersOf, enter,
    dirty() { moved = true; edgeKey = ''; bar(); if (!mapped && !room) address(); },
    room() { if (dockOn && !flying0) fly(songView(), 260); },
    show: id => view1(true, id),
    // A studio, a lesson or a script is gone into, and so is a chapter, at the heading that was chosen.
    open(n, entry) {
      if (entry) return enter(entry);
      const [name, at] = n.id.slice('lib/manual/'.length).split('#');
      chapterAt(name, at);
    },
    done(whole) { if (whole) fly(songView()); },
    drag: held
  });
  // (asked for on the map, the way back is to the map)
  window.S88App.shelves.alike = what => {
    const from = mapped && what.id ? () => view1(true, what.id) : null;
    if (mapped) view1(false);
    return finder.like(what, from);
  };
  const root = $('#daw'); cv = h('canvas', { class: 'plane', 'aria-hidden': 'true' }); cx = cv.getContext('2d'); layer = h('div', { class: 'world' }); edge = h('div', { class: 'edge' }); crumb = h('nav', { class: 'crumb', 'aria-label': msg('app-where-you-are') }); head = h('div', { class: 'phead' });
  dockGrip = h('div', { class: 'dgrip', title: msg('surface-drag-to-resize-editor-double-click'), 'aria-hidden': 'true' });
  dockGrip.addEventListener('pointerdown', e => { if (phone() || g.U.shut) return; e.stopPropagation(); e.preventDefault(); const y0 = e.clientY, h0 = dockH(); dockGrip.setPointerCapture(e.pointerId); const mv = ev => { userDockH = clamp(h0 + (y0 - ev.clientY), 220, Math.max(260, innerHeight - 210)); dockKey = ''; moved = true; paintDock(); paintEdge(); }; const up = () => { dockGrip.removeEventListener('pointermove', mv); dockGrip.removeEventListener('pointerup', up); dockGrip.removeEventListener('pointercancel', up); g.paint(); }; dockGrip.addEventListener('pointermove', mv); dockGrip.addEventListener('pointerup', up); dockGrip.addEventListener('pointercancel', up); });
  dockGrip.addEventListener('dblclick', () => { userDockH = 0; dockKey = ''; moved = true; g.paint(); });
  dockEl = h('div', { class: 'dock' }, dockGrip); // (in the order they are read; which lies over which is in surface.css)
  root.replaceChildren(cv, title1 = h('h1', { class: 'where pgname' }), h('header', { class: 'bar' }), finder.el, view1el = h('main', {}, edge, h('div', { class: 'cards' }, layer), head), dockEl, h('div', { class: 'foot' }, h('div', { class: 'zb' }, h('button', { type: 'button', class: 'pl-b pl-q zout', 'aria-label': msg('app-further'), onclick: () => out() }, '\u2212'), window.S88L10n.el(h('button', { type: 'button', class: 'pl-b pl-q zfit', onclick: () => fly(facing() || !dockOn ? songView() : hold(world())) }), 'app-fit-button'), h('button', { type: 'button', class: 'pl-b pl-q zin', 'aria-label': msg('app-nearer'), onclick: () => { const it = hitAt(innerWidth / 2, (innerHeight + TOP) / 2); if (it && it.kind && facing() !== it) go(it); else zoomStep(1.8, innerWidth / 2, innerHeight / 2); } }, '+'))), h('div', { class: 'where', 'aria-live': 'polite' }), letgo = h('div', { class: 'letgo', role: 'status', hidden: true }, msg('app-let-go')));
  window.S88L10n.onChange(() => { for (const id of [...els.keys()]) drop({ id }); $('.zout').setAttribute('aria-label', msg('app-further')); $('.zin').setAttribute('aria-label', msg('app-nearer')); fits.clear(); fills.clear(); shapeNow = rowsKey = barKey = crumbKey = edgeKey = dockKey = rulerKey = ''; relay(); if (mapped) openMap(location.hash); if (crumb) crumb.setAttribute('aria-label', msg('app-where-you-are')); letgo.textContent = msg('app-let-go'); bar(); paintCrumb(); if (finder) finder.renew(); paintDock(); moved = true; });
  if (KM()) KM().onChange(({ preset }) => { barKey = ''; KM().announce(msg('app-shortcut-announcement', { preset })); });
  const book = g.bookReady = json('docs/book.json');
  const reading = new Map();
  g.readChapter = c => {
    const path = c.path || (/^(lib|cmd|words|ref|index)-|^functions$/.test(c.name)
      ? 'ref/' : '') + c.name;
    if (!reading.has(path)) reading.set(path, fetch('docs/' + path + '.md')
      .then(r => r.ok ? r.text() : '').catch(() => ''));
    return reading.get(path);
  };
  const launch = window.S88Start.prepare(g);
  lastTab = g.U.tab;
  grown = g.moves.grown(view1el); relay(); hands(root); bar(); const want = launch.address; look(songView()); const at0 = arrive(want, 0);  requestAnimationFrame(frame); addEventListener('resize', () => { edgeKey = ''; moved = true; }); addEventListener('hashchange', e => { if (mute && new URL(e.newURL).hash === mute) { mute = ''; return; } arrive(location.hash.slice(1)); }); window.S88Surface.ready = true;
  // The manual is shared by Finder and Map.
  window.S88DawClips.picture.watch(() => { moved = true; owed = true; }); // (a recording's sound, read in after the song)
  await B.ready();
  finder.paint();
  if (want && !at0 && !mapped) arrive(want, 0);
  launch.ready();

  if (index) {
    g.book = await book;
    await Promise.all(index.map(async c => {
      const md = await g.readChapter(c);
      chapters.set(c.name, { ...c, md });
    }));
    finder.paint();
    if (/^#manual\./.test(location.hash)) arrive(location.hash.slice(1), 0);
  }
  window.S88Surface.whole = true;
}
window.S88Surface = { open: start, look: v => { flying++; look(v); }, ready: false, whole: false, visit, arrive, go: view1, get mapped() { return mapped; }, /** the lock (docs/ZUI.md, 4) */ get lock() { return { state: lock.state, id: lock.id, by: lock.by, pull: lock.pull, goes: lock.goes }; }, /** what the window is in, if anything */ get room() { return room ? { id: room.id, at: room.at, on: !!room.on } : null; }, get atlas() { return atlas?.map; }, get view() { return { ...view }; }, get map() { return W; }, level: id => level(byId.get(id), 0), out, find: id => byId.get(id), get grown() { return F ? F.p : 0; }, get finder() { return finder; }, /** for a room in it (ui/room-host.js) */ route: key => atlas?.route(key), page: { get g() { return g; }, enter: id => enter(id), leave: () => leave() } };
})();
