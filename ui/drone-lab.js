// THE DRONE LAB: one drone, held on an engine of its own (S88Web.engine), so the project plays on and keeps its tracks; or a
// track's instrument, on the song's. The sound is ui/drone-voices.js; this is its page, top to bottom: the program and the note,
// the pictures, DRIVE SPACE LEVEL, the LFOS, the VOICES and their tuning, the FEEDBACK circle, and the INSERTS: each voice's own, the
// filter bank, and those for all.
// Everything is joined the same way (carry): an LFO, a voice, a module, an insert is dragged onto what it goes to, or its jack
// is tapped and then the place; Enter does what a tap does, Escape lets go. What is joined shows its amount where it arrives:
// drag that up or down, tap it to see it large or take it away (amount).
// The page draws and runs commands. The drone is the song's (song.labs.drone, or the track's instrument), what can be done to it
// is ui/os/core/lab-drone.js, its commands ui/os/app/lab-drone.js, its sound ui/os/core/drone-player.js. A control moves the page's
// copy (lab.state) and push() has the commands make the same change; run() is one command by name.
// Defines window.S88DroneLab {mount, refresh, stop, runtime}.
'use strict';
(function (/** @type {typeof globalThis} */ root) {
const l10n = root.S88L10n || (typeof require === 'function' ? require('./lib/l10n/index.js') : null);
/** @param {string} id @param {Record<string, string | number>} [vars] @returns {string} */
const msg = (id, vars) => (typeof l10n === 'object' && l10n !== null && 't' in l10n && typeof l10n.t === 'function' ? l10n.t(id, vars) : id);
const D = root.S88DroneVoices, L = root.S88LabKit, T = root.S88DroneTunings, P = root.S88DronePlayer, Store = root.S88LabStore;
const COLORS = ['#1D5BFF', '#E52521', '#00A859', '#7B2CBF'], ON = ['#FFF', '#FFF', '#111', '#FFF']; // (the voices', and the ink on each)
const FONT = '"Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif', NS = 'http://www.w3.org/2000/svg';
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @param {number} v */
const pct = v => Math.round(v) + '%';
/** @param {number} v @param {string} [u] */
const signed = (v, u = '') => (v > 0 ? '+' : '') + v + u;
/** @type {DroneLabController} */
const lab = { state: D.preset('cab55'), get run() { return P.run; }, get busy() { return !!P.busy; }, page: null, say: '', box: null, host: null, timer: 0, raf: 0, lfo: 0, held: null, line: '', past: [], tap: null, hosted: null, paint: [], labels: [], meters: [], mods: [] };
const seen = () => lab.run || lab.tap || null; // what sounds: the lab's own engine, or, as a track's instrument, the song's
const st = () => lab.state, bpm = () => (root.S88.song && root.S88.song.bpm) || 120;
/** what the engine says of the drone now: { lfo: [[phase, the four voices' values] x 12], cube, hz, node, insert, out }, or null */
const now = () => { const r = seen(), s = r && r.status; return (s && (lab.run ? s.drone && s.drone[0] : s.drone)) || null; };
const inner = root.S88True.drone(() => (!lab.run && lab.hosted && now() ? { t: lab.hosted.t == null ? 0 : lab.hosted.t } : null)); // (a plug-in's is its first track)
/** and inside it: { lfo: where each of the 12 is for each of the 4 voices, bands: the peak through each throttle }, or null while it is not measured */
const inside = () => (lab.run ? P.inside() : inner.now());

// ============================================================================ the commands
const progress = () => P.progress();
/** one command, and the page drawn over with what it made. False: it could not (it says why) */
const run = (act, args) => (lab.page ? lab.page.run(act, args) : false);
/** what the page changed in its copy, done by the commands; and the sound told */
function push() { wake(); if (lab.page) lab.page.push(st()); P.push(); }
/** a command that is not of the drone's state (saved sounds, the song); there is none on a plug-in's page */
const deed = (act, args) => { const C = root.S88C, r = C && C.exec('drone.' + act, args || {}); if (r && r.catch) r.catch(e => { lab.say = String(e && e.message || e); head(); }); return r; };
function start() { return root.S88C ? deed('play') : P.start(); }
function stop() { P.stop(); }
function keep() {
  const n = root.S88.song.tracks.length; lab.full = false;
  if (deed('keep')) { lab.say = 'Kept on track ' + (n + 1); if (lab.host && lab.host.scheduleRender) lab.host.scheduleRender(); } else { lab.full = true; lab.say = root.S88C ? root.S88C.whyNot('drone.keep') : ''; }
  head();
}
function asSong() { // (one undo step: the song before comes back)
  const opened = deed('song');
  lab.full = false; lab.say = opened ? 'Opened as a new song. Undo brings yours back.' : 'The song did not open.';
  if (lab.host && lab.host.scheduleRender) lab.host.scheduleRender();
  if (opened && lab.host?.setApp) lab.host.setApp('gallery');
  head();
}

/** the song's output to look at, and what its engine says of our four voices (host.hosted.status) */
function listen() {
  const W = root.S88Web, node = W && W.output && W.output(), ac = node && W.context(); if (!node || !ac) return null;
  const split = ac.createChannelSplitter(2), tap = (size, smooth) => { const a = ac.createAnalyser(); a.fftSize = size; a.smoothingTimeConstant = smooth; return a; }, r = { ac, past: [], bpm: bpm(), whole: tap(32768, 0.55), left: tap(4096, 0), right: tap(4096, 0), get status() { return lab.hosted && lab.hosted.status(); }, off: () => { try { node.disconnect(r.whole); node.disconnect(split); } catch (e) { /* (the engine has gone) */ } } };
  node.connect(r.whole); node.connect(split); split.connect(r.left, 0); split.connect(r.right, 1);
  r.db = new Float32Array(r.whole.frequencyBinCount); r.bins = new Uint8Array(r.whole.frequencyBinCount); r.l = new Float32Array(4096); r.r = new Float32Array(4096); r.mono = new Float32Array(4096); return r;
}
const deaf = () => { if (lab.tap) lab.tap.off(); lab.tap = null; };
function fit(cvs) {
  const w = cvs.clientWidth, h = cvs.clientHeight, k = Math.min(2, root.devicePixelRatio || 1); if (!w || !h) return null;
  if (cvs.width !== Math.round(w * k) || cvs.height !== Math.round(h * k)) { cvs.width = Math.round(w * k); cvs.height = Math.round(h * k); }
  const g = cvs.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return { g, w, h };
}

// ============================================================================ joining things
const el = (parent, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = root.S88MusicLabels.sentence(text); if (parent) parent.append(x); return x; };
const btn = (parent, cls, text, name, act) => { const b = el(parent, 'button', cls, text); b.type = 'button'; if (name) b.setAttribute('aria-label', name); if (act) b.onclick = act; return b; };
const svg = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };
const colorOf = id => (/^[vp]\d$/.test(id) ? COLORS[+id[1] - 1] : id === 'fb' || id[0] === 'f' ? '#C25E00' : '#111');
const nameOf = id => { const m = /^([fi])(\d+)$/.exec(id); if (!m) return D.label(id); if (m[1] === 'f') return st().modules[m[2] - 1].kind + ' ' + m[2]; const type = (st().inserts.find(q => q.id === +m[2]) || {}).type, same = st().inserts.filter(q => q.type === type); return type + (same.length > 1 ? ' ' + (same.findIndex(q => q.id === +m[2]) + 1) : ''); };
// what is in the hand: { kind: 'lfo' | 'tie' | 'wire', id }. Where each can go: a control, a node of the circle, a way in
const WHERE = { lfo: '[data-ctl]', tie: '[data-node]', wire: '[data-in]' };
const goal = x => x.dataset.ctl || x.dataset.node || x.dataset.in;
const takes = (what, x) => { const to = goal(x); return what.kind === 'lfo' ? !to.startsWith('lfo' + what.id + '.') : what.kind === 'tie' || D.joins(what.id, to); };
const nameHand = w => (w.kind === 'lfo' ? 'LFO ' + w.id : nameOf(w.id));
function hold(what) { // picked up, or (null) put down
  lab.held = what; const box = lab.box; if (!box) return; box.querySelectorAll('.dl-can, .dl-over, .dl-from').forEach(x => x.classList.remove('dl-can', 'dl-over', 'dl-from')); box.classList.toggle('dl-holding', !!what);
  if (what) { box.querySelectorAll(WHERE[what.kind]).forEach(x => { if (takes(what, x)) x.classList.add('dl-can'); }); box.querySelectorAll(`[data-hand="${what.kind}:${what.id}"]`).forEach(x => x.classList.add('dl-from')); }
  tell(what ? nameHand(what) + (lab.dragging ? ': drop it on ' : ': now tap ') + (what.kind === 'lfo' ? 'any control' : what.kind === 'tie' ? 'where it goes, itself too' : 'where it goes') + '. Esc lets go.' : '');
}
function tell(text) { const x = lab.hint; if (x) { x.textContent = text; x.hidden = !text; } }
function join(what, x) {
  const to = goal(x); hold(null); if (!takes(what, x)) return;
  if (what.kind === 'lfo') { lab.lfo = what.id - 1; if (!run('connect', { lfo: what.id, to })) return; }
  else if (what.kind === 'tie') { lab.line = what.id + '>' + to; run('tie', { from: what.id, to }); }
  else run('wire', { from: what.id, to });
  tell(nameHand(what) + ' → ' + (what.kind === 'lfo' ? (D.control(st(), to) || { name: to }).name : nameOf(to))); const l = lab.hint; root.clearTimeout(lab.hinted); lab.hinted = setTimeout(() => { if (l === lab.hint && !lab.held) tell(''); }, 2500);
}
const under = (what, x, y) => { const t = document.elementFromPoint(x, y), c = t && lab.box && lab.box.contains(t) ? t.closest(WHERE[what.kind]) : null; return c && takes(what, c) ? c : null; };
const scroller = x => { for (let p = x.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(root.getComputedStyle(p).overflowY)) return p; return document.scrollingElement; };
/** what a press on x starts. A finger that goes up or down over it scrolls the page: it has x when it goes sideways or rests (ui/kit/hold.js). tap: a finger that only touched it */
const pressed = (x, begin, tap) => { if (root.S88Hold && root.S88Hold.over) root.S88Hold.over(x, begin, tap); else x.addEventListener('pointerdown', begin); };
/** x can be dragged to where it goes. o: tap(e), what a press without a move does; long(), a press that stays */
function carry(x, what, o = {}) {
  x.dataset.hand = what.kind + ':' + what.id;
  pressed(x, e => {
    if (e.button || (lab.held && !o.own)) return; e.stopPropagation(); if (e.target.closest('[data-hand]') !== x) return;
    const x0 = e.clientX, y0 = e.clientY; let line = null, over = null, timer = 0, held = false, px = x0, py = y0, roll = 0;
    const box = scroller(lab.box), from = x.getBoundingClientRect(), fx = from.left + from.width / 2, top0 = box.scrollTop;
    const aim = () => { const t = under(what, px, py); if (t !== over) { if (over) over.classList.remove('dl-over'); if ((over = t)) t.classList.add('dl-over'); } if (line) { const fy = from.top + from.height / 2 - (box.scrollTop - top0); line.setAttribute('d', `M${fx} ${fy} Q${(fx + px) / 2} ${Math.max(fy, py) + 30} ${px} ${py}`); } };
    const drift = () => { const r = box === document.scrollingElement ? { top: 0, bottom: root.innerHeight } : box.getBoundingClientRect(), up = py - r.top, down = r.bottom - py, by = up < 50 ? -(50 - up) / 4 : down < 50 ? (50 - down) / 4 : 0; if (by) { box.scrollTop += by; aim(); } roll = root.requestAnimationFrame(drift); };
    if (o.long) timer = setTimeout(() => { held = true; end(); const mark = () => { lab.longed = performance.now(); }; mark(); root.addEventListener('pointerup', mark, { once: true }); o.long(); }, e.pointerType === 'touch' ? 210 : 430); // (a finger has rested on it already)
    const move = ev => { if (ev.pointerId !== e.pointerId) return; px = ev.clientX; py = ev.clientY;
      if (!line) { if (Math.hypot(px - x0, py - y0) < 6) return; clearTimeout(timer); lab.dragging = true; hold(what); const s = lab.wire = svg('svg', { class: 'dl-ghost', 'aria-hidden': 'true' }, document.body); line = svg('path', { stroke: what.kind === 'lfo' ? '#FFB800' : colorOf(what.id) }, s); roll = root.requestAnimationFrame(drift); }
      ev.preventDefault(); aim(); };
    const end = () => { clearTimeout(timer); root.cancelAnimationFrame(roll); root.removeEventListener('pointermove', move); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', gone); if (lab.wire) lab.wire.remove(); lab.wire = null; };
    const up = ev => { if (ev.pointerId !== e.pointerId) return; const t = line && under(what, ev.clientX, ev.clientY), dragged = !!line; end(); if (dragged) { lab.dragging = false; lab.dropped = ev.timeStamp; if (t) join(what, t); else hold(null); } };
    const gone = () => { const dragged = !!line; end(); if (dragged) { lab.dragging = false; hold(null); } };
    root.addEventListener('pointermove', move, { passive: false }); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', gone);
    x.addEventListener('click', ev => { if (held) { ev.stopImmediatePropagation(); ev.preventDefault(); } }, { once: true, capture: true });
  });
  x.addEventListener('click', e => { if (performance.now() - (lab.dropped || -1e9) < 60 || performance.now() - (lab.longed || -1e9) < 100 || e.defaultPrevented) return; (o.tap || (() => hold(what)))(e); });
  if (o.long) x.addEventListener('contextmenu', e => { e.preventDefault(); if (performance.now() - (lab.longed || -1e9) > 1500) o.long(); }); // (a finger held down asks for this too: the hold has answered)
}
// something is in the hand: the next tap, or Enter, on a place it can go joins them. (Caught before the control has it.)
function catches(box) {
  let at = null;
  box.addEventListener('pointerdown', e => { if (!lab.held || lab.dragging || e.button) return; const x = e.target.closest(WHERE[lab.held.kind]); at = null; if (x && takes(lab.held, x)) { e.stopPropagation(); e.preventDefault(); at = x; } }, true);
  box.addEventListener('click', e => { if (!lab.held || lab.dragging) return; const what = lab.held, x = e.target.closest(WHERE[what.kind]) || at; at = null; if (x && takes(what, x)) { e.stopPropagation(); e.preventDefault(); join(what, x); } else if (!e.target.closest('[data-hand]')) hold(null); }, true);
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape' && (lab.held || lab.pop)) { e.preventDefault(); e.stopPropagation(); if (lab.pop) lab.pop.close(); else hold(null); return; }
    if ((e.key !== 'Enter' && e.key !== ' ') || !lab.held) return; const x = e.target.closest(WHERE[lab.held.kind]); if (x && takes(lab.held, x)) { e.preventDefault(); e.stopPropagation(); join(lab.held, x); }
  }, true);
}

// ============================================================================ a panel that opens over the page
function pop(anchor, name, cls, build) {
  if (lab.pop) { const same = lab.pop.anchor === anchor; lab.pop.close(); if (same) return null; }
  const p = el(lab.box, 'div', 'dl-pop ' + cls); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', name); p.tabIndex = -1;
  const key = anchor.dataset.key || '', paint = lab.paint.length;
  const away = e => { if (!p.contains(e.target) && !anchor.contains(e.target)) close(); };
  const close = () => { if (lab.pop !== me) return; lab.pop = null; p.remove(); lab.paint.splice(paint); document.removeEventListener('pointerdown', away, true); anchor.setAttribute('aria-expanded', 'false'); const back = anchor.isConnected ? anchor : key && lab.box && lab.box.querySelector(`[data-key="${key}"]`); if (back) back.focus({ preventScroll: true }); };
  const me = lab.pop = { el: p, anchor, close }; anchor.setAttribute('aria-expanded', 'true'); build(p, close);
  const a = anchor.getBoundingClientRect(), b = lab.box.getBoundingClientRect(), w = p.offsetWidth;
  p.style.left = clamp(a.left - b.left, 0, Math.max(0, lab.box.clientWidth - w)) + 'px';
  const room = root.innerHeight - a.bottom - 12, high = Math.min(p.scrollHeight + 6, root.innerHeight - 130), y = room >= Math.min(high, 380) ? a.bottom + 4 : Math.max(scroller(lab.box).getBoundingClientRect().top + 4, root.innerHeight - high - 12); p.style.top = y - b.top + lab.box.scrollTop + 'px'; p.style.maxHeight = root.innerHeight - y - 12 + 'px';
  setTimeout(() => document.addEventListener('pointerdown', away, true), 0);
  const first = p.querySelector('[aria-checked=true], [aria-pressed=true], button, [tabindex="0"]'); (first || p).focus({ preventScroll: true });
  return me;
}

// ============================================================================ controls and amounts
/** an amount shown where a line or an LFO arrives. o: {name, short, color, lo, hi, get, set(v), away(), own}. Drag it up or down, or
 * the arrow keys; Delete takes it away; a tap opens it large */
function amount(parent, o) {
  const x = el(parent, 'button', 'dl-amt' + (o.own ? ' own' : '')); x.type = 'button'; x.style.setProperty('--c', o.color); x.setAttribute('role', 'slider'); x.setAttribute('aria-label', o.name); x.setAttribute('aria-valuemin', o.lo); x.setAttribute('aria-valuemax', o.hi); x.dataset.key = 'amt ' + o.name;
  x.title = msg('drone-lab-knob-tip', { name: o.name });
  el(x, 'b', '', o.short); const n = el(x, 'span'); let v = o.get();
  const show = () => { v = o.get(); n.textContent = (o.lo < 0 && v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v)); x.setAttribute('aria-valuenow', Math.round(v)); x.style.setProperty('--u', String(Math.abs(v) / o.hi)); };
  const put = y => { o.set(clamp(y, o.lo, o.hi)); show(); push(); }; show();
  let drag = null;
  pressed(x, e => { if (e.button || lab.held) return; e.stopPropagation(); x.setPointerCapture(e.pointerId); drag = { y: e.clientY, x: e.clientX, v, far: false }; });
  x.onpointermove = e => { if (!drag) return; const by = drag.y - e.clientY + (e.clientX - drag.x) * 0.5; if (!drag.far && Math.abs(by) < 4) return; drag.far = true; put(Math.round(drag.v + by * (o.hi - o.lo) / (e.shiftKey ? 1200 : 240))); };
  x.onpointerup = x.onpointercancel = () => { x._far = drag && drag.far; drag = null; };
  x.onclick = () => { if (x._far) { x._far = false; return; } open(); };
  x.onkeydown = e => { const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (by) { e.preventDefault(); e.stopPropagation(); put(v + by * (e.shiftKey ? 5 : 1)); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); o.away(); } };
  const open = () => pop(x, o.name, 'dl-pop-amt', (p, close) => { el(p, 'div', 'dl-pop-t', o.name);
    const row = el(p, 'div', 'dl-pop-row'); root.S88HwControls.attachControl(row, { lbl: msg('drone-lab-amount'), lo: o.lo, hi: o.hi, step: 1, val: v, def: o.lo < 0 ? 0 : 60, opts: { name: o.name + ', amount' } }, { update: put });
    btn(p, 'p-btn t-red', 'Take away', '', () => { close(); o.away(); }); });
  return x;
}
const routeChip = (parent, r, name) => amount(parent, { name: 'LFO ' + r.lfo + ' to ' + name, short: String(r.lfo), color: '#FFB800', lo: -100, hi: 100, get: () => r.amt, set: v => { r.amt = v; }, away: () => run('disconnect', { lfo: r.lfo, to: r.to }) });
// which of an LFO's four copies a control hears
const copyOf = id => { const m = /^v(\d)[.>]/.exec(id); return m ? +m[1] : 1; };
/** a control's box: what an LFO can be dropped on, with the amounts of those on it. draws: told each frame how far they move it */
function place(parent, id, c, cls, draws) {
  const w = el(parent, 'div', 'dl-ctl ' + (cls || '')); w.dataset.ctl = id; const on = D.routes(st(), id);
  w.face = el(w, 'div', 'dl-face');
  if (on.length) { const chips = el(w, 'div', 'dl-chips'); for (const r of on) routeChip(chips, r, c.name);
    if (draws) lab.mods.push(() => { const s = st(), u = (c.get() - c.lo) / (c.hi - c.lo), n = now(); let by = 0, far = 0; for (const r of on) { far += Math.abs(r.amt) / 100 * s.lfos[r.lfo - 1].depth / 100; if (n) by += n.lfo[r.lfo - 1][copyOf(id)] * r.amt / 100; } draws(clamp(u - far, 0, 1), clamp(u + far, 0, 1), clamp(u + by, 0, 1)); }); }
  return w;
}
/** the page's one range, on a control of the state by its id. o: label, control, up (it stands), done(value) */
function knob(parent, id, o = {}) {
  const c = o.control || D.control(st(), id), w = place(parent, id, c, o.cls, (a, b, n) => w.face.moves(a, b, n));
  root.S88HwControls.attachControl(w.face, { lbl: o.label || c.label, lo: c.lo, hi: c.hi, step: c.step, val: c.get(), def: c.def, opts: { name: c.name, vertical: o.up, k: id.replace(/^.*\./, ''), curve: 'lin' } }, {
    update: v => { c.set(v); push(); if (o.done) o.done(v); }, format: c.show, read: c.read || D.reads.plain });
  w.face.firstElementChild.dataset.key = id;
  w.sync = () => w.face.sees(c.get()); return w;
}
const dot = (g, x, y, r = 3.5, ink = '#FFB800') => { g.fillStyle = ink; g.strokeStyle = '#111'; g.lineWidth = 1.5; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.strokeRect(x - r, y - r, 2 * r, 2 * r); };
// A cube for three values 0..1 (ui/kit/cube.js): drag its square, pull past its edge or drag the rail for Z. Arrow keys move X
// and Y, with Shift Z; a double click puts it in the middle. pane(g, w, h, at, now) draws a side of its own
function cube(parent, { label, color, get, set, live, pane, one }) {
  const box = el(parent, 'div', 'dl-cube'), cvs = el(box, 'canvas', 'dl-cube-3d'), side = pane && el(box, 'canvas', 'dl-cube-pane'), Q = root.S88Cube, RAIL = one ? 0 : 18, END = { top: 9, foot: 9 }, O = { y: one ? false : undefined, z: one ? false : undefined };
  cvs.tabIndex = 0; cvs.setAttribute('role', 'group'); cvs.dataset.key = label; cvs.title = one ? msg('drone-lab-drag-across') : msg('drone-lab-drag-in-the-cube-x-and');
  const name = () => { const v = get(); cvs.setAttribute('aria-label', label + ': ' + (one ? ['X'] : ['X', 'Y', 'Z']).map((a, i) => a + ' ' + pct(v[i] * 100)).join(', ')); };
  let key = '';
  const paint = () => {
    const at = get(), cur = (live && live()) || at, f = fit(cvs), next = [...at, ...cur].map(v => v.toFixed(3)).join() + (f ? f.w + 'x' + f.h : '');
    const p2 = side && fit(side); if (p2 && next !== key) { p2.g.fillStyle = '#FFF'; p2.g.fillRect(0, 0, p2.w, p2.h); pane(p2.g, p2.w, p2.h, at, cur); }
    if (!f || next === key) return; key = next;
    const { g, w, h } = f, cw = w - RAIL; g.fillStyle = '#FFF'; g.fillRect(0, 0, w, h);
    Q.draw(g, Q.shape(cw, h, { padY: 18 }), { point: cur, color, one, cross: true, size: 9, ghost: cur !== at ? at : null }); if (RAIL) Q.rail(g, cw, RAIL, h, cur[2], END);
  };
  const put = v => { set(v.map(x => clamp(x, 0, 1))); name(); paint(); push(); }; let drag = null;
  const move = e => { const r = cvs.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, v = get();
    if (drag.rail) v[2] = Q.railAt(r.height, py, END); else { drag.v = Q.move(Q.shape(r.width - RAIL, r.height, { padY: 18 }), drag.v || v, px, py, drag.y, O); drag.y = py; v.splice(0, 3, ...drag.v); }
    put(v); };
  const down = e => { if (e.button) return; e.preventDefault(); cvs.focus({ preventScroll: true }); cvs.setPointerCapture(e.pointerId); drag = { rail: RAIL && e.clientX - cvs.getBoundingClientRect().left > cvs.clientWidth - RAIL - 4, v: null, y: null }; move(e); };
  pressed(cvs, down, e => { down(e); drag = null; });
  cvs.onpointermove = e => { if (drag) move(e); }; cvs.onpointerup = cvs.onpointercancel = () => { drag = null; };
  cvs.ondblclick = () => put([0.5, 0.5, 0.5]);
  cvs.onkeydown = e => { const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'), y = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown'); if (!x && !y) return;
    e.preventDefault(); e.stopPropagation(); const v = get(); if (one) v[0] += x * 0.04; else if (e.shiftKey) v[2] += (x || y) * 0.04; else { v[0] += x * 0.04; v[1] += y * 0.04; } put(v); };
  name(); lab.paint.push(paint); box.again = () => { key = ''; }; return box;
}
const waveOf = (g, w, h, set, p, ink, thick, cycles = 2) => { const M = root.S88; g.beginPath(); for (let i = 0; i <= w - 8; ++i) { const y = M.cubeAt(set, p[0] * 127, p[1] * 127, (i / (w - 8) * cycles) % 1, p[2] * 127); g[i ? 'lineTo' : 'moveTo'](4 + i, h / 2 - y * h * 0.38); } g.strokeStyle = ink; g.lineWidth = thick; g.stroke(); };
const midline = (g, w, h) => { g.strokeStyle = '#D4D1C7'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); };
// The standalone drone has the factory bank, shared by the voices and LFOs.
const isRow = name => !root.S88.TABLE_ROM.find(t => t.name === name)?.dims?.some((n, i) => i && n > 1);
function sets(parent, name, value, pick) {
  const menu = el(parent, 'select', 'pl-pick'), groups = new Map();
  menu.setAttribute('aria-label', name);
  for (const t of root.S88.TABLE_ROM) {
    const family = root.S88Library.waveGroup(t.name, t.cat);
    if (!groups.has(family)) {
      /** @type {Record<string, string>} */
      const WAVE_FAMILIES = { analog: 'wave-family-analog', organ: 'wave-family-organ', piano: 'wave-family-piano', vowels: 'wave-family-vowels', digital: 'wave-family-digital', fm: 'wave-family-fm', harmonics: 'wave-family-harmonics', noise: 'wave-family-noise', guitar: 'wave-family-guitar', bass: 'wave-family-bass', winds: 'wave-family-winds', brass: 'wave-family-brass', strings: 'wave-family-strings', bells: 'wave-family-bells', recordings: 'wave-family-recordings', lfo: 'wave-family-lfo', song: 'wave-family-song' };
      const group = el(menu, 'optgroup');
      group.label = msg(WAVE_FAMILIES[family.toLowerCase()] || 'wave-family-analog');
      groups.set(family, group);
    }
    el(groups.get(family), 'option', '', t.name).value = t.name;
  }
  menu.value = value;
  menu.onchange = () => pick(menu.value);
}
/** a module: a few knobs under their name */
const mod = (parent, name, cls) => { const s = el(parent, 'div', 'dl-mod ' + (cls || '')); s.setAttribute('role', 'group'); s.setAttribute('aria-label', name); el(s, 'b', 'dl-mod-t', name); return el(s, 'div', 'dl-ks rg-lines fill'); };
const section = (parent, name, cls) => { const s = el(parent, 'section', 'raw-card dl-sec ' + (cls || '')); s.setAttribute('aria-label', name); const h = el(s, 'div', 'dl-sec-h'); el(h, 'h3', 'raw-card-title', name); s.head = h; return s; };

// ============================================================================ the LFOs
const copies = l => (l ? l.slice(1) : [0, 0, 0, 0]);
/** one LFO's picture: a cycle of it and where each voice is on it; a random one, where it has been */
function lfoArt(g, w, h, i, ink = '#111', cycles = 1) {
  const M = root.S88, l = st().lfos[i], n = now(), ph = n && inside(), mine = n && n.lfo[i], d = l.depth / 100, Y = v => h / 2 - v * h * 0.4, N = Math.max(24, Math.round(w / 2)); g.fillStyle = '#FFF'; g.fillRect(0, 0, w, h); midline(g, w, h); g.beginPath();
  if (D.RANDOM.includes(l.shape)) { const past = lab.past; if (mine && past.length > 2) { const t1 = past[past.length - 1].t; past.forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](w - 6 - (t1 - p.t) / 12000 * w, Y(p.v[i]))); } else M.lfoPicture(l, 6, N).forEach((v, j) => g[j ? 'lineTo' : 'moveTo'](j / N * w, Y(v * d))); }
  else for (let j = 0; j <= N; ++j) {
    const phase = (j / N * cycles * .9999) % 1;
    g[j ? 'lineTo' : 'moveTo'](j / N * w, Y((l.shape === 13 ? M.cubeAt(l.table, l.x, l.y, phase, l.z) : M.lfoShapeAt(l.shape, phase || 0.0001, l)) * d));
  }
  g.strokeStyle = ink; g.lineWidth = 1.6; g.stroke(); if (!mine) return;
  if (D.RANDOM.includes(l.shape)) dot(g, w - 6, Y(mine[1])); else (st().spread ? [3, 2, 1, 0] : [0]).forEach(k => dot(g, (ph ? ph.lfo[4 * i + k] : (mine[0] + st().spread / 360 * k) % 1) * w / cycles, Y(mine[k + 1]), st().spread ? 2.5 : 3.5, st().spread ? COLORS[k] : '#FFB800'));
}
const small = (parent, paint) => { const c = el(parent, 'canvas'); lab.paint.push(() => { const f = fit(c); if (f) paint(f.g, f.w, f.h); }); return c; };
// The choice of clock lives beside the rate. A wheel replaces the rate with a
// fraction. Keep the two written numbers even when the fraction reduces.
function wheelRate(ks, l, id) {
  const group = el(ks, 'div', 'dl-row dl-gears');
  const choose = (key, title, count, label = String) => {
    const box = el(group, 'label');
    if (key !== 'wheel') el(box, 'span', '', title);
    const field = el(box, 'select', 'p-btn');
    field.dataset.key = id + '.' + key;
    field.setAttribute('aria-label', title);
    for (let i = 1; i <= count; ++i) el(field, 'option', '', label(i)).value = String(i);
    field.value = String(l[key]);
    field.onchange = () => run('set', { control: field.dataset.key, value: +field.value });
    return field;
  };
  choose('wheel', msg('drone-lab-on-wheel'), D.VOICES, index => msg('drone-lab-wheel', { index }));
  const over = choose('over', msg('drone-lab-cycles'), D.GEAR);
  el(group, 'span', 'dl-per', '/');
  const under = choose('under', msg('drone-lab-revolutions'), D.GEAR);
  const period = el(group, 'span', 'dl-period');
  let last = '';
  const update = () => {
    const s = st(), holes = s.voices[l.wheel - 1].holes, cycle = D.lfoSecs(l, bpm(), s);
    const key = [holes, cycle, l.over, l.under].join();
    if (last === key) return;
    last = key;
    const seconds = t => +t.toPrecision(3);
    period.textContent = msg('drone-lab-wheel-period', { holes, turn: seconds(cycle * l.over / l.under), cycle: seconds(cycle) });
  };
  update();
  lab.paint.push(update);
  return {
    lo: 0, hi: D.gears.length - 1, step: 1,
    get: () => D.gears.findIndex(g => g.over * l.under === g.under * l.over),
    set: i => { Object.assign(l, D.gears[Math.round(i)]); over.value = String(l.over); under.value = String(l.under); },
    show: () => D.lfoTime(l),
  };
}
function lfos(parent) {
  const s = st(), sec = section(parent, 'LFOs', 'dl-lfos'), rack = el(parent, 'div', 'dl-rack'); // (the twelve stay in sight as the page goes by: they are dragged to what is under them)
  parent.insertBefore(rack, sec); sec.head.remove(); rack.setAttribute('role', 'group'); rack.setAttribute('aria-label', msg('drone-lab-lfos')); el(rack, 'h3', 'raw-card-title', msg('drone-lab-lfos-caps'));
  const tiles = el(rack, 'div', 'dl-tiles'); lab.hint = el(rack, 'div', 'dl-hint'); lab.hint.setAttribute('role', 'status'); lab.hint.hidden = true;
  s.lfos.forEach((l, i) => {
    const n = i + 1, used = s.routes.filter(r => r.lfo === n && !D.ratePaused(s, r.to)).length, t = el(tiles, 'div', 'dl-lfo' + (i === lab.lfo ? ' on' : '') + (used ? ' used' : '')), face = btn(t, 'dl-lfo-face', null, used ? msg('drone-lab-lfo-used', { index: n, count: used }) : msg('drone-lab-lfo-number', { index: n }));
    face.dataset.key = 'lfo ' + n; face.setAttribute('aria-pressed', i === lab.lfo); face.title = msg('drone-lab-drag-it-onto-any-control-hold');
    small(face, (g, w, h) => lfoArt(g, w, h, i, used || i === lab.lfo ? '#111' : '#8C887C'));
    carry(face, { kind: 'lfo', id: n }, { tap: () => { lab.lfo = i; draw(); }, long: () => { lab.lfo = i; draw(); shape(i); } });
    el(face, 'span', 'dl-tile-number', n);
    const j = btn(t, 'dl-jack', String(n), msg('drone-lab-connect-lfo', { index: n })); j.title = msg('drone-lab-tap-then-tap-a-control'); j.dataset.key = 'jack ' + n; carry(j, { kind: 'lfo', id: n });
  });
  const i = lab.lfo, l = s.lfos[i], id = 'lfo' + (i + 1), row = el(sec, 'div', 'dl-lfo-row'), M = root.S88;
  const wave = el(row, 'div', 'dl-wave');
  const label = msg('drone-lab-lfo-shape', { index: i + 1, shape: M.LFO_SHAPES[l.shape] });
  const pic = btn(wave, 'dl-lfo-big', null, label, () => shape(i));
  pic.dataset.key = 'shape';
  const caption = el(null, 'span', '', label);
  const ks = el(row, 'div', 'dl-ks rg-lines fill'), last = M.LFO_DIVS.length - 1, sync = { name: 'LFO ' + (i + 1) + ' TIME', label: msg('drone-lab-time'), lo: 1, hi: last, step: 1, def: 14, show: v => M.LFO_DIVS[Math.round(v)], get: () => l.div, set: v => { l.div = Math.round(v); }, read: D.reads.list(M.LFO_DIVS) };
  const modes = [['free', msg('drone-lab-free')], ['time', msg('drone-lab-in-time')], ['wheel', msg('drone-lab-on-wheel')]];
  const mode = L.seg(msg('drone-lab-clock'), modes, l.wheel ? 'wheel' : l.div ? 'time' : 'free', key => {
    if (key === 'wheel') run('set', { control: id + '.wheel', value: l.wheel || 1 });
    else run('choose', { control: id + '.div', value: M.LFO_DIVS[key === 'free' ? 0 : l.div || 14] });
  });
  mode.classList.add('dl-clock');
  mode.querySelector('[data-v="time"]').dataset.key = 'intime';
  ks.append(mode);
  const HW = root.S88HwControls, rate = l.wheel ? wheelRate(ks, l, id) : l.div ? sync : D.control(s, id + '.rate');
  const depth = D.control(s, id + '.depth');
  const rateKnob = l.wheel ? null : knob(ks, id + (l.div ? '.div' : '.rate'), { control: rate, done: () => placeGrip() });
  if (l.div) {
    rateKnob.removeAttribute('data-ctl');
    rateKnob.face.firstElementChild.dataset.key = id + '.rate';
  }
  const depthKnob = knob(ks, id + '.depth', { control: depth, done: () => placeGrip() });
  knob(ks, id + '.phase');
  const svg = HW.plotLayer(wave, 100, 100);
  const n = rate.hi - rate.lo;
  const speed = () => (rate.get() - rate.lo) / n;
  const placeGrip = HW.plotGrip(svg, {
    id, name: msg('plot-lfo', { index: i + 1 }),
    point: () => [HW.axis(12, 88), HW.axis(50, 10)],
    read: () => [speed(), depth.get() / 100],
    step: [Math.max(.01, 1 / n), .01],
    text: () => rate.show(rate.get()) + ' · ' + depth.show(depth.get()),
    write(x, y) {
      // A vertical drag must leave fractional rates from presets alone.
      if (Math.abs(speed() - x) > 1e-9) rate.set(HW.snap(rate.lo + x * n, rate.lo, rate.hi, rate.step));
      if (Math.abs(depth.get() / 100 - y) > 1e-9) depth.set(Math.round(y * 100));
      push();
      rateKnob?.sync();
      depthKnob.sync();
    },
  });
  small(pic, (g, w, h) => {
    // Show more periods as rate rises. A longer beat division is slower.
    const cycles = 1 + 3 * (l.div ? 1 - speed() : speed());
    lfoArt(g, w, h, i, '#111', cycles);
    const x = w * (.12 + speed() * .76);
    g.beginPath();
    g.moveTo(x, h / 2);
    g.lineTo(x, h * (.5 - .4 * depth.get() / 100));
    g.strokeStyle = '#a36900';
    g.stroke();
  });
  pic.append(caption);
  // At phone width the whole tile selects or drags. Keep tap-to-connect beside the selected wave.
  const connect = btn(wave, 'p-btn dl-connect', msg('drone-lab-connect-lfo', { index: i + 1 }));
  connect.title = msg('drone-lab-tap-then-tap-a-control');
  carry(connect, { kind: 'lfo', id: i + 1 });
  const all = { name: 'LFO phase, voice to voice', label: msg('drone-lab-voice-to-voice'), lo: 0, hi: 180, step: 5, def: 0, show: v => Math.round(v) + '°', get: () => s.spread, set: v => { s.spread = v; } }, sp = knob(ks, 'spread', { control: all }); sp.removeAttribute('data-ctl'); sp.title = msg('drone-lab-each-voice-hears-every-lfo-this');
  const goes = el(row, 'div', 'dl-goes'), mine = s.routes.filter(r => r.lfo === i + 1);
  el(goes, 'span', 'dl-goes-t', mine.length ? msg('drone-lab-moves') : msg('drone-lab-drag-it-onto-anything-with-a'));
  for (const r of mine) {
    const c = D.control(s, r.to);
    if (!c) continue;
    const g = el(goes, 'span', 'dl-goes-i');
    const name = D.ratePaused(s, r.to) ? msg('drone-lab-rate-paused', { name: c.name }) : c.name;
    routeChip(g, r, name);
    el(g, 'span', '', name);
  }
}
// an LFO's shape, chosen from a cube: the plain ones along the top, then a set of waves and the place in it
function shape(i) {
  const M = root.S88, anchor = lab.box.querySelector('[data-key="lfo ' + (i + 1) + '"]'), l = st().lfos[i]; if (!anchor) return;
  pop(anchor, 'LFO ' + (i + 1) + ' shape', 'dl-pop-shape', p => {
    const build = () => { p.textContent = ''; el(p, 'div', 'dl-pop-t', msg('drone-lab-lfo-number', { index: i + 1 }));
      const plain = [0, 1, 2, 3, 4, 5, 9, 10, 6, 7, 12]; const top = L.picker('Shape', plain.map(q => ({ id: String(q), name: M.LFO_SHAPES[q], paint: (g, w, h) => { midline(g, w, h); g.beginPath(); M.lfoPicture({ shape: q, glide: 40 }, D.RANDOM.includes(q) ? 5 : 1, 40).forEach((v, j) => g[j ? 'lineTo' : 'moveTo'](3 + j / 40 * (w - 6), h / 2 - v * h * 0.36)); g.strokeStyle = '#111'; g.lineWidth = 1.5; g.stroke(); } })), String(l.shape), q => { l.shape = +q; push(); build(); }, { cls: 'dl-shapes' }); p.append(top);
      const at = () => [l.x / 127, l.y / 127, l.z / 127], one = isRow(l.table), body = el(p, 'div', 'dl-shape-body');
      cube(body, { label: msg('drone-lab-lfo-cube', { index: i + 1 }), color: '#FFB800', one, get: at, set: v => { [l.x, l.y, l.z] = v.map(q => q * 127); if (l.shape !== 13) { l.shape = 13; choose(); } }, pane: (g, w, h, _, cur) => { midline(g, w, h); waveOf(g, w, h, l.table, cur, '#111', 2, 1); } });
      const choose = () => { top.set('13'); }; sets(body, msg('lfo-shape-cube'), l.shape === 13 ? l.table : '', n => { l.table = n; l.shape = 13; push(); build(); }); };
    build();
  });
}

// ============================================================================ the voices and their tuning
const wavePane = v => (g, w, h, at, cur) => { midline(g, w, h); if (cur !== at) waveOf(g, w, h, v.cube, at, '#B8B4A8', 1.2); waveOf(g, w, h, v.cube, cur, '#111', 2); };
// the colour of the noise: a strip from brown to violet, tapped or dragged
const TINTS = ['#7A4A21', '#F08FB0', '#FFFFFF', '#3E7BFF', '#7B2CBF'];
function tint(parent, id, v) {
  const c = D.control(st(), id); let mod = null, w = place(parent, id, c, 'dl-tint', (a, b, n) => { if (mod) { mod.style.left = a * 100 + '%'; mod.style.width = (b - a) * 100 + '%'; mark.style.left = n * 100 + '%'; } });
  const top = el(w.face, 'div', 'dl-tint-t'); el(top, 'span', '', msg('drone-lab-noise-colour')); const say = el(top, 'b'), x = el(w.face, 'div', 'dl-tint-x'); if (D.routes(st(), id).length) mod = el(x, 'i', 'dl-tint-mod'); const mark = el(x, 'i', 'dl-tint-m');
  x.style.background = `linear-gradient(90deg, ${TINTS.map((q, i) => q + ' ' + i * 25 + '%').join(', ')})`; x.tabIndex = 0; x.setAttribute('role', 'slider'); x.setAttribute('aria-label', c.name); x.setAttribute('aria-valuemin', 0); x.setAttribute('aria-valuemax', 4); x.dataset.key = id;
  const show = () => { say.textContent = c.show(v.color); mark.style.left = v.color * 25 + '%'; x.setAttribute('aria-valuenow', v.color); x.setAttribute('aria-valuetext', c.show(v.color)); }, put = q => { q = clamp(q, 0, 4); if (Math.abs(q - Math.round(q)) < 0.12) q = Math.round(q); c.set(+q.toFixed(2)); show(); push(); }; show();
  const at = e => { const r = x.getBoundingClientRect(); put((e.clientX - r.left) / r.width * 4); };
  pressed(x, e => { if (e.button) return; e.preventDefault(); x.focus({ preventScroll: true }); x.setPointerCapture(e.pointerId); held = true; at(e); }, at);
  // (a finger is lent to what it came down on before it has it, so that says nothing: `held` does)
  let held = false; x.onpointermove = e => { if (held) at(e); }; x.onpointerup = x.onpointercancel = () => { held = false; };
  x.onkeydown = e => { const by = { ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25 }[e.key]; if (by) { e.preventDefault(); e.stopPropagation(); put(v.color + by); } };
}
function voiceCard(parent, k) {
  const s = st(), v = s.voices[k], color = COLORS[k], id = 'v' + (k + 1), card = el(parent, 'section', 'raw-card dl-voice');
  card.setAttribute('aria-label', msg('drone-lab-voice-number', { index: k + 1 })); card.style.setProperty('--dl', color); card.style.setProperty('--dl-ink', ON[k]);
  const top = el(card, 'div', 'dl-row dl-head'); el(top, 'span', 'dl-num', k + 1); const pitch = el(top, 'span', 'dl-pitch'), meter = el(el(top, 'span', 'dl-meter'), 'i');
  const label = () => { const n = now(), hz = (n && n.hz[k]) || D.pitch(s, v).hz, t = D.noteName(hz).name + ' ' + hz.toFixed(1) + ' Hz'; if (pitch.textContent !== t) pitch.textContent = t; }; label(); lab.labels.push(label); lab.meters.push(meter);
  for (const [key, name, tone] of [['mute', 'Mute', ' t-red'], ['solo', 'Solo', ' t-amber']]) { const b = btn(top, 'p-btn' + tone + (v[key] ? ' active' : ''), name, name + ' voice ' + (k + 1), () => run('set', { control: id + '.' + key, value: v[key] ? 0 : 1 })); b.setAttribute('aria-pressed', !!v[key]); b.dataset.key = key + k; }
  { const at = () => [v.x / 127, v.y / 127, v.z / 127]; const one = isRow(v.cube); sets(card, msg('lfo-shape-cube'), v.cube, n => { v.cube = n; push(); draw(); });
  const xyz = []; const c = cube(card, { one, label: msg('drone-lab-voice-wave', { index: k + 1 }), color, get: at, set: n => { [v.x, v.y, v.z] = n.map(q => q * 127); xyz.forEach(x => x.sync()); }, live: () => { const n = now(); return n && s.routes.some(r => r.to.startsWith(id + '.') && 'xyz'.includes(r.to.slice(3))) ? n.cube[k].slice() : null; }, pane: wavePane(v) });
  const three = mod(card, 'Place in the cube', 'three'); for (const q of one ? ['x'] : ['x', 'y', 'z']) xyz.push(knob(three, id + '.' + q, { color, label: q.toUpperCase(), done: () => c.again() })); }
  const pit = mod(card, 'Pitch'), lev = mod(card, 'Level', 'three'); for (const q of ['ratio', 'fine', 'level', 'pan', 'noise']) knob(q === 'ratio' || q === 'fine' ? pit : lev, id + '.' + q, { color, cls: q === 'pan' && v.orbit ? 'idle' : '', done: q === 'ratio' || q === 'fine' ? () => { if (lab.ruler) lab.ruler(); } : undefined });
  tint(card, id + '.color', v);
}
// the tuning laid out, low to high: every pitch in it a tick, the piano's keys along the foot, and the four voices to drag
function ruler(parent) {
  const cvs = el(parent, 'canvas', 'dl-ruler'), s = st(), lo = -2.05, hi = 3.05; let drag = -1; cvs.setAttribute('role', 'img'); cvs.setAttribute('aria-label', msg('drone-lab-the-pitches-of-the-tuning-two')); cvs.title = msg('drone-lab-drag-a-voice-to-another-pitch');
  const X = (w, r) => (Math.log2(r) - lo) / (hi - lo) * w; let shown = '';
  const paint = () => { const f = fit(cvs), p = D.tuning(s).pitches, n = now(), at = s.voices.map(v => D.ratio(s, v)[1]), live = n && n.hz.map(hz => hz / (440 * Math.pow(2, (D.root(s) - 69) / 12))); if (!f) return; const key = [s.tuning, at, live && live.map(q => q.toFixed(3)), f.w].join(); if (key === shown) return; shown = key; const { g, w, h } = f;
    g.fillStyle = '#FFF'; g.fillRect(0, 0, w, h); for (let k = -24; k <= 36; ++k) { const x = X(w, Math.pow(2, k / 12)); g.fillStyle = k % 12 ? '#D4D1C7' : '#8C887C'; g.fillRect(x, h - (k % 12 ? 6 : 12), 1, 12); }
    g.fillStyle = '#111'; for (const [, r] of p) g.fillRect(X(w, r) - 0.5, 22, 1, h - 38); g.fillStyle = '#6E6A5F'; g.font = '700 11px ' + FONT; g.textAlign = 'center'; let last = -99; p.forEach(([name, r]) => { const x = X(w, r); if (x - last < Math.max(22, name.length * 6 + 4) || x > w - 10) return; last = x; g.fillText(name, Math.max(x, 10), h - 14 + 11); });
    s.voices.forEach((v, k) => { const x = X(w, at[k] * Math.pow(2, v.fine / 1200)); if (live && Math.abs(Math.log2(live[k] / at[k])) > 0.01) { g.fillStyle = COLORS[k]; g.globalAlpha = 0.4; g.fillRect(X(w, clamp(live[k], 0.25, 8)) - 5, 22, 10, h - 38); g.globalAlpha = 1; } g.fillStyle = COLORS[k]; g.fillRect(x - 1, 10, 2, h - 26); g.fillRect(x - 8, 2 + (k % 2) * 3, 16, 15); g.fillStyle = ON[k]; g.font = '900 11px ' + FONT; g.fillText(String(k + 1), x, 13 + (k % 2) * 3); }); g.textAlign = 'left'; };
  lab.paint.push(paint); lab.ruler = () => { shown = ''; };
  const move = e => { const r = cvs.getBoundingClientRect(), v = s.voices[drag]; v.ratio = T.nearest(D.tuning(s), Math.pow(2, lo + (e.clientX - r.left) / r.width * (hi - lo))); push(); const k = lab.box.querySelector(`[data-ctl="v${drag + 1}.ratio"]`); if (k && k.sync) k.sync(); };
  pressed(cvs, e => { if (e.button) return; const r = cvs.getBoundingClientRect(), px = e.clientX - r.left; let best = 26; drag = -1; s.voices.forEach((v, k) => { const d = Math.abs(X(r.width, D.ratio(s, v)[1]) - px); if (d <= best) { best = d; drag = k; } }); if (drag < 0) return; e.preventDefault(); cvs.setPointerCapture(e.pointerId); });
  cvs.onpointermove = e => { if (drag >= 0) move(e); }; cvs.onpointerup = cvs.onpointercancel = () => { drag = -1; };
}
const octave = tn => (g, w, h) => { const top = tn.pitches.filter(([, r]) => r >= 0.999 && r <= 2.001); midline(g, w, h * 2 - 2); g.fillStyle = '#111'; for (const [, r] of top) g.fillRect(3 + Math.log2(r) * (w - 7), 4, 1.2, h - 6); };
function tuning(parent) {
  const s = st(), tn = D.tuning(s), box = el(parent, 'div', 'dl-tuning'), top = el(box, 'div', 'dl-row');
  const b = btn(top, 'p-btn dl-open', 'Tuning: ' + tn.name + ' ▾', 'Tuning: ' + tn.name, () => pop(b, 'Tuning', 'dl-pop-tun', (p, close) => { for (const group of T.GROUPS) { const g = L.group(group, L.picker(group, T.LIST.filter(x => x.group === group).map(x => ({ id: x.id, name: x.name, tip: x.about, paint: octave(x) })), tn.id, id => { close(); run('tuning', { value: id }); }, { cls: 'dl-tuns' })); g.classList.add('full'); p.append(g); } })); b.dataset.key = 'tuning'; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false');
  el(top, 'span', 'dl-about', tn.about); ruler(box);
  const tries = el(box, 'div', 'dl-tries'); el(tries, 'span', 'dl-goes-t', msg('drone-lab-hear-it-as')); tn.tries.forEach((x, i) => { const is = x.ratios.every((r, k) => T.nearest(tn, r) === Math.round(s.voices[k].ratio)), y = btn(tries, 'dl-try' + (is ? ' on' : ''), null, x.name, () => run('example', { value: i + 1 })); y.dataset.key = 'try' + i; y.setAttribute('aria-pressed', is); el(y, 'b', '', x.name); el(y, 'span', '', x.ratios.map(r => tn.pitches[T.nearest(tn, r)][0]).join('  ')); if (x.about) el(y, 'i', '', x.about); });
}

// ============================================================================ the orbits: a stage seen from above, your head in it
// Each voice on its ellipse, the head at one focus. Drag a voice along its way, the far end to size and turn it, the side to narrow it
const HEAD = 'M-3 -13 L0 -19 L3 -13 M-13 -4 q-5 4 0 8 M13 -4 q5 4 0 8';
function orbits(parent) {
  const s = st(), sec = section(parent, 'Orbits', 'dl-orb dl-fb'), left = el(sec, 'div', 'dl-ring dl-sky'), g = svg('svg', { viewBox: '0 0 560 460', role: 'group', 'aria-label': msg('drone-lab-the-voices-round-your-head-from') }, left), right = el(sec, 'div', 'dl-fb-r');
  const on = s.voices.map((v, k) => k).filter(k => s.voices[k].orbit), far = v => D.metres(v.size) * (1 + v.stretch / 100), scale = () => 205 / Math.max(1.5, ...on.map(k => far(s.voices[k]))); let px = scale();
  const rings = svg('g', {}, g), ways = svg('g', {}, g), head = svg('g', { class: 'dl-me', transform: 'translate(280 230)' }, g); svg('path', { d: HEAD }, head); svg('circle', { r: 13 }, head); const hands = svg('g', {}, g), X = p => 280 + p[0] * px, Y = p => 230 - p[1] * px;
  const ring = () => { rings.replaceChildren(); for (const m of [0.5, 1, 2, 4, 8]) if (m * px > 24 && m * px < 222) { svg('circle', { cx: 280, cy: 230, r: m * px, class: 'dl-ring-o' }, rings); svg('text', { x: 283, y: 230 - m * px - 3, class: 'dl-node-w' }, rings).textContent = msg('unit-m', { value: root.S88Units.number(m, { upTo: 1 }) }); } }; ring();
  const behind = [], all = [], knobs = k => right.querySelectorAll(`[data-ctl^="v${k + 1}."]`).forEach(w => w.sync && w.sync());
  for (const k of on) {
    const v = s.voices[k], ink = COLORS[k], id = 'v' + (k + 1), up = svg('path', { stroke: ink, class: 'dl-way-up' }, ways), down = svg('path', { stroke: ink, class: 'dl-way-up low' }, ways);
    const grip = (cls, name, get, lo, hi, text) => { const h = svg('g', { class: 'dl-grip ' + cls, role: 'slider', tabindex: 0, 'aria-label': msg('drone-lab-voice-grip', { index: k + 1, name }), 'aria-valuemin': lo, 'aria-valuemax': hi, 'data-key': cls + k }, hands); svg('circle', { r: 17, class: 'dl-tie-hit' }, h); h.say = () => { h.setAttribute('aria-valuenow', Math.round(get())); h.setAttribute('aria-valuetext', text()); }; return h; };
    const show = q => D.control(s, id + '.' + q).show(v[q]);
    const side = grip('side', 'how round', () => v.stretch, 0, 95, () => show('stretch')), end = grip('end', 'its far end', () => v.size, 0, 100, () => show('size') + ', ' + show('turn')), dot = grip('dot', 'where it starts', () => v.start, 0, 360, () => show('start'));
    for (const h of [side, end]) svg('rect', { x: -5, y: -5, width: 10, height: 10, fill: '#FFF', stroke: ink }, h); svg('circle', { r: 13, fill: ink, stroke: '#111' }, dot); const n = svg('text', { y: 4.5, fill: ON[k], class: 'dl-node-n' }, dot); n.textContent = k + 1;
    const lay = () => { let a = '', b = '', was = null; for (let i = 0; i <= 96; ++i) { const p = D.orbitAt(v, i / 96 * 2 * Math.PI), at = X(p).toFixed(1) + ' ' + Y(p).toFixed(1); if (was) { if (p[2] + was.z >= -1e-6) a += 'M' + was.at + 'L' + at; else b += 'M' + was.at + 'L' + at; } was = { at, z: p[2] }; } up.setAttribute('d', a || 'M0 0'); down.setAttribute('d', b || 'M0 0');
      const q = D.orbitAt(v, Math.PI), r = D.orbitAt(v, Math.PI / 2); end.setAttribute('transform', `translate(${X(q)} ${Y(q)})`); side.setAttribute('transform', `translate(${X(r)} ${Y(r)})`); for (const h of [side, end, dot]) h.say(); };
    const move = () => { const n = now(), p = n && n.place && n.place[k][0] ** 2 + n.place[k][1] ** 2 > 1e-6 ? n.place[k] : D.orbitAt(v, D.sweep(v.start / 360, v.stretch / 100)); dot.setAttribute('transform', `translate(${X(p)} ${Y(p)})`); return p; };
    const at = e => { const m = g.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [(p.x - 280) / px, (230 - p.y) / px]; }, done = () => { lay(); knobs(k); push(); };
    const nearest = p => { let best = 0, d = 1e9; for (let i = 0; i < 180; ++i) { const q = D.orbitAt(v, i / 90 * Math.PI), n = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (n < d) { d = n; best = i / 90 * Math.PI; } } return (best - v.stretch / 100 * Math.sin(best)) * 180 / Math.PI; };
    const pull = { dot: (p, o) => { const a = nearest(p); v.start = Math.round(((v.start + a - o.a) % 360 + 360) % 360); o.a = a; }, // (it goes on moving: the hand moves it by as much along its way)
      end: p => { const r = Math.hypot(p[0], p[1]), e = v.stretch / 100; v.size = Math.round(D.sizeOf(r / (1 + e)) * 2) / 2; v.turn = Math.round((Math.atan2(p[0], p[1]) * 180 / Math.PI + 360) % 360); },
      side: p => { const t = v.turn * Math.PI / 180, b = Math.abs(p[1] * Math.sin(t) - p[0] * Math.cos(t)) / Math.max(0.2, Math.cos(v.tilt * Math.PI / 180)), q = clamp(b / D.metres(v.size), 0.3, 1); v.stretch = clamp(Math.round(100 * Math.sqrt(1 - q * q)), 0, 95); } };
    const step = { dot: (x, y) => { v.start = (v.start + (x + y) * 5 + 360) % 360; }, end: (x, y) => { v.turn = (v.turn + x * 5 + 360) % 360; v.size = clamp(v.size + y * 2, 0, 100); }, side: (x, y) => { v.stretch = clamp(v.stretch - (x + y) * 3, 0, 95); } };
    for (const [what, h] of Object.entries({ dot, end, side })) { let o = null; pressed(h, e => { if (e.button || lab.held) return; e.preventDefault(); e.stopPropagation(); h.focus({ preventScroll: true }); h.setPointerCapture(e.pointerId); o = { a: nearest(at(e)) }; }); h.addEventListener('pointermove', e => { if (o) { pull[what](at(e), o); done(); } });
      const drop = () => { if (o) { o = null; fitAll(); } }; h.addEventListener('pointerup', drop); h.addEventListener('pointercancel', drop); h.addEventListener('keydown', e => { const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'), y = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown'); if (!x && !y) return; e.preventDefault(); e.stopPropagation(); step[what](x, y); done(); fitAll(); }); }
    all.push(lay); behind.push([k, move]); lay(); move();
  }
  const fitAll = () => { px = scale(); ring(); all.forEach(f => f()); };
  if (!on.length) svg('text', { x: 280, y: 290, class: 'dl-orb-none' }, g).textContent = msg('drone-lab-tap-a-number-to-send-that');
  // the same from behind you: how high each one is
  const cards = el(right, 'div', 'dl-orbs');
  s.voices.forEach((v, k) => { const id = 'v' + (k + 1), c = el(cards, 'div', 'dl-mod' + (v.orbit ? '' : ' idle')), top = el(c, 'div', 'dl-orb-t'), b = btn(top, 'dl-mod-k', null, 'Voice ' + (k + 1) + ' in orbit', () => { v.orbit = v.orbit && !v.still ? 0 : 1; v.still = 0; push(); draw(); }); b.setAttribute('aria-pressed', !!v.orbit); b.dataset.key = 'orbit' + k; b.title = msg('drone-lab-in-orbit-or-where-its-pan'); const n = el(b, 'b', '', String(k + 1)); if (v.orbit) { n.style.background = COLORS[k]; n.style.color = ON[k]; } el(b, 'span', '', v.orbit ? (v.still ? 'Placed' : 'In orbit') : msg('drone-lab-still'));
    const w = btn(top, 'p-btn', v.back ? '↺' : '↻', 'Voice ' + (k + 1) + ' goes ' + (v.back ? 'left' : 'right') + ' round you', () => run('set', { control: id + '.back', value: v.back ? 0 : 1 })); w.dataset.key = 'back' + k;
    const ks = el(c, 'div', 'dl-ks rg-lines fill'); for (const [q, label] of [['period', 'One turn'], ['size', 'Size'], ['stretch', 'Stretch'], ['turn', 'Far end'], ['tilt', 'Tilt']]) knob(ks, id + '.' + q, { color: COLORS[k], label, done: () => fitAll() }); });
  const foot = el(right, 'div', 'dl-ring-f'), every = s.voices.every(v => v.orbit), ab = btn(foot, 'p-btn' + (every ? ' active' : ''), 'All in orbit', '', () => { for (const v of s.voices) v.orbit = every ? 0 : 1; push(); draw(); }); ab.setAttribute('aria-pressed', every); ab.dataset.key = 'all in orbit';
  foot.append(L.group(msg('drone-lab-heard-on'), L.seg('Heard on', [['PHONES', 'Headphones'], ['SPEAKERS', 'Speakers']], s.orbit.for, x => { s.orbit.for = x; push(); }))); const ks = el(foot, 'div', 'dl-ks rg-lines fill'); knob(ks, 'orbit.speed'); knob(ks, 'orbit.doppler');
  const view = el(foot, 'div', 'dl-behind'), b = svg('svg', { viewBox: '0 0 180 84', role: 'img', 'aria-label': msg('drone-lab-the-same-from-behind-you') }, view); svg('path', { d: 'M4 42H176', class: 'dl-ring-o' }, b); svg('circle', { cx: 90, cy: 42, r: 6, class: 'dl-me-b' }, b); const dots = behind.map(([k]) => svg('circle', { r: 4.5, fill: COLORS[k], stroke: '#111' }, b)); el(view, 'span', '', msg('drone-lab-from-behind'));
  lab.paint.push(() => { behind.forEach(([, move], i) => { const p = move(), q = px * 0.39; dots[i].setAttribute('cx', 90 + p[0] * q); dots[i].setAttribute('cy', clamp(42 - p[2] * q, 5, 79)); }); });
}

// ============================================================================ the feedback, played as a circle
const RING = ['v1', 'f1', 'f2', 'v2', 'f3', 'f4', 'v3', 'f5', 'f6', 'v4', 'f7', 'f8'], WIDE = 560, SIDE = 460, MX = 280, MY = 230, REACH = 158;
const spot = id => { const a = (RING.indexOf(id) / 12 - 0.25) * 2 * Math.PI; return [MX + Math.cos(a) * REACH, MY + Math.sin(a) * REACH, a]; };
function curve(a, b) { // a line's path and its middle: bowed toward the centre, the two ways between a pair apart
  const [x, y, t] = spot(a); if (a === b) { const c = Math.cos(t), d = Math.sin(t), out = 52, p = [x + c * 14 - d * 14, y + d * 14 + c * 14], q = [x + c * 14 + d * 14, y + d * 14 - c * 14]; return { d: `M${p} C${[x + c * out - d * 34, y + d * out + c * 34]} ${[x + c * out + d * 34, y + d * out - c * 34]} ${q}`, mid: [x + c * 43, y + d * 43] }; }
  const [u, v] = spot(b), dx = u - x, dy = v - y, n = Math.hypot(dx, dy), cx = (x + u) / 2 * 0.62 + MX * 0.38 - dy / n * 26, cy = (y + v) / 2 * 0.62 + MY * 0.38 + dx / n * 26, end = (p, q, r) => { const m = Math.hypot(cx - p, cy - q); return [p + (cx - p) / m * r, q + (cy - q) / m * r]; };
  return { d: `M${end(x, y, 24)} Q${cx} ${cy} ${end(u, v, 29)}`, mid: [(x + 2 * cx + u) / 4, (y + 2 * cy + v) / 4] };
}
function feedback(parent) {
  const s = st(), sec = section(parent, 'Feedback', 'dl-fb'), left = el(sec, 'div', 'dl-ring'), g = svg('svg', { viewBox: `0 0 ${WIDE} ${SIDE}`, role: 'group', 'aria-label': msg('drone-lab-feedback-circle') }, left);
  const defs = svg('defs', {}, g); for (const [n, c] of [...COLORS.map((c, i) => ['v' + (i + 1), c]), ['f', '#C25E00']]) { const m = svg('marker', { id: 'dl-arrow-' + n, viewBox: '0 0 8 8', refX: 6, refY: 4, markerWidth: 11, markerHeight: 11, markerUnits: 'userSpaceOnUse', orient: 'auto' }, defs); svg('path', { d: 'M0 0L8 4L0 8Z', fill: c }, m); }
  svg('circle', { cx: MX, cy: MY, r: REACH, class: 'dl-ring-o' }, g); const lines = [];
  for (const t of s.ties) {
    const id = t.from + '>' + t.to, c = curve(t.from, t.to), ink = colorOf(t.from), on = lab.line === id, G = svg('g', { class: 'dl-tie' + (on ? ' on' : ''), 'data-ctl': id }, g);
    const hit = svg('path', { d: c.d, class: 'dl-tie-hit' }, G), p = svg('path', { d: c.d, stroke: ink, 'marker-end': `url(#dl-arrow-${t.from[0] === 'v' ? t.from : 'f'})` }, G), moved = D.routes(s, id).length;
    const k = svg('g', { class: 'dl-tie-k', role: 'slider', tabindex: 0, 'aria-label': msg('drone-lab-from-to', { from: nameOf(t.from), to: nameOf(t.to) }), 'aria-valuemin': 0, 'aria-valuemax': 100, 'data-key': id, transform: `translate(${c.mid})` }, G); svg('circle', { r: 16, class: 'dl-tie-hit' }, k); svg('circle', { r: 10, fill: moved ? '#FFB800' : '#FFF', stroke: ink }, k); const n = svg('text', { y: 3.5 }, k);
    const show = () => { p.setAttribute('stroke-width', String(1 + t.amt / 100 * 5)); n.textContent = Math.round(t.amt); k.setAttribute('aria-valuenow', Math.round(t.amt)); if (lab.line === id && lab.lineK) lab.lineK.sync(); }, put = v => { t.amt = clamp(v, 0, 100); show(); push(); }; show(); lines.push([t, p]);
    const pick = () => { if (lab.line === id) return; lab.line = id; g.querySelectorAll('.dl-tie').forEach(x => x.classList.toggle('on', x === G)); detail(); }, away = () => { if (lab.line === id) lab.line = ''; run('untie', { from: t.from, to: t.to }); };
    let drag = null; const down = x => e => { if (e.button || lab.held) return; e.preventDefault(); e.stopPropagation(); pick(); k.focus({ preventScroll: true }); x.setPointerCapture(e.pointerId); drag = { y: e.clientY, x: e.clientX, v: t.amt }; }, move = e => { if (drag) { const by = drag.y - e.clientY + (e.clientX - drag.x) * 0.5; if (Math.abs(by) > 3 || drag.on) { drag.on = true; put(Math.round(drag.v + by * 0.6)); } } }, up = () => { drag = null; };
    for (const x of [k, hit]) { pressed(x, down(x), () => { pick(); k.focus({ preventScroll: true }); }); x.addEventListener('pointermove', move); x.addEventListener('pointerup', up); x.addEventListener('pointercancel', up); x.addEventListener('dblclick', away); }
    k.addEventListener('focus', pick); k.addEventListener('keydown', e => { const by = { ArrowUp: 2, ArrowRight: 2, ArrowDown: -2, ArrowLeft: -2, PageUp: 10, PageDown: -10 }[e.key]; if (by) { e.preventDefault(); e.stopPropagation(); put(t.amt + by); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); away(); } });
  }
  const glow = [];
  for (const id of RING) { const [x, y, a] = spot(id), voice = id[0] === 'v', n = +id[1] - 1, G = svg('g', { class: 'dl-node' + (voice ? ' voice' : ''), transform: `translate(${x} ${y})`, role: 'button', tabindex: 0, 'aria-label': msg('drone-lab-feedback-of', { name: nameOf(id) }), 'data-node': id, 'data-key': 'node ' + id }, g);
    glow.push([id, svg('circle', { r: 26, class: 'dl-glow', fill: voice ? COLORS[n] : '#C25E00' }, G)]); svg('circle', { r: 19, fill: voice ? COLORS[n] : '#FFF', stroke: voice ? '#111' : '#C25E00' }, G); const t = svg('text', { y: 5, fill: voice ? ON[n] : '#111', class: 'dl-node-n' }, G); t.textContent = id[1];
    if (!voice) { const far = s.ties.some(t => t.from === id && t.to === id) ? 62 : 32, w = svg('text', { x: Math.cos(a) * far, y: Math.sin(a) * far + 3, class: 'dl-node-w', 'text-anchor': Math.cos(a) > 0.3 ? 'start' : Math.cos(a) < -0.3 ? 'end' : 'middle' }, G); w.textContent = s.modules[n].kind; }
    carry(G, { kind: 'tie', id }); G.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !lab.held) { e.preventDefault(); e.stopPropagation(); hold({ kind: 'tie', id }); } }); }
  lab.paint.push(() => { const n = now(); glow.forEach(([id, c]) => { const v = n ? n.node[D.NODES.indexOf(id)] : 0; c.setAttribute('opacity', (clamp(Math.sqrt(v || 0), 0, 1) * 0.5).toFixed(2)); }); lines.forEach(([t, p]) => { const v = n ? n.node[D.NODES.indexOf(t.from)] : 0; p.setAttribute('opacity', (n ? 0.35 + 0.65 * clamp(Math.sqrt(v || 0) * 1.4, 0, 1) : 0.85).toFixed(2)); }); });
  const right = el(sec, 'div', 'dl-fb-r'), mods = el(right, 'div', 'dl-mods'), foot = el(right, 'div', 'dl-ring-f'); knob(foot, 'feed', { size: 'lg', color: '#C25E00' }); const line = el(foot, 'div', 'dl-line');
  const detail = () => { line.textContent = ''; lab.lineK = null; const t = s.ties.find(x => x.from + '>' + x.to === lab.line); if (!t) { el(line, 'span', 'dl-goes-t', msg('drone-lab-drag-from-one-circle-to-another')); return; }
    el(line, 'span', 'dl-line-t', nameOf(t.from) + ' → ' + (t.from === t.to ? 'Itself' : nameOf(t.to))); lab.lineK = knob(line, lab.line, { label: msg('drone-lab-amount'), color: colorOf(t.from), done: () => { const L1 = lines.find(q => q[0] === t); if (L1) { L1[1].setAttribute('stroke-width', String(1 + t.amt / 20)); const x = L1[1].parentNode.querySelector('text'); x.textContent = Math.round(t.amt); } } });
    btn(line, 'p-btn t-red', 'Take away', '', () => { lab.line = ''; run('untie', { from: t.from, to: t.to }); }); }; detail();
  s.modules.forEach((m, i) => { const used = s.ties.some(t => t.to === 'f' + (i + 1)), c = el(mods, 'div', 'dl-mod' + (used ? '' : ' idle')), kind = btn(c, 'dl-mod-k', null, 'Feedback ' + (i + 1) + ': ' + m.kind, () => pop(kind, 'Kind of feedback', 'dl-pop-kind', (p, close) => { for (const [name, about] of D.MODULE_KINDS) { const b = btn(p, 'dl-kind' + (name === m.kind ? ' on' : ''), null, name, () => { close(); run('choose', { control: 'f' + (i + 1) + '.kind', value: name }); }); b.setAttribute('aria-pressed', name === m.kind); el(b, 'b', '', name); el(b, 'span', '', about); } })); kind.dataset.key = 'kind' + i; kind.setAttribute('aria-haspopup', 'dialog');
    el(kind, 'b', '', String(i + 1)); el(kind, 'span', '', m.kind + ' ▾'); const ks = el(c, 'div', 'dl-ks rg-lines fill'); for (const q of ['tune', 'tone', 'level']) knob(ks, 'f' + (i + 1) + '.' + q, { color: '#C25E00' }); });
}

// ============================================================================ the inserts: a tray, the bank, a tray, OUT
/** a thing's amount straight to OUT. What it did before goes on */
const toOut = from => { const s = st(), w = () => s.wires.find(x => x.from === from && x.to === 'out'); return { name: nameOf(from) + ' TO OUT', label: '', lo: 0, hi: 100, step: 1, def: 100, show: pct, get: () => (w() ? w().amt : s.wires.some(x => x.from === from) || D.onward(s, from) !== 'out' ? 0 : 100), set: v => { D.mix(s, from, v); } }; };
function ways(card, id) { // the lines that arrive here, each with its amount
  const s = st(), top = el(card, 'div', 'dl-ways'), list = D.wires(s).filter(w => w.to === id);
  for (const w of list) { const c = el(top, 'span', 'dl-way'); if (!w.own) c.dataset.ctl = w.from + ':' + w.to; c.dataset.from = w.from; amount(c, { name: nameOf(w.from) + ' to ' + nameOf(id), short: /^[vp]/.test(w.from) ? w.from[1] : w.from === 'fb' ? 'FB' : nameOf(w.from), color: colorOf(w.from), lo: 0, hi: 100, own: w.own, get: () => w.amt, set: v => { w.amt = v; if (w.own) D.wire(s, w.from, w.to, v); }, away: () => (w.own ? run('wire', { from: w.from, to: w.to, amt: 0 }) : run('unwire', { from: w.from, to: w.to })) });
    for (const r of D.routes(s, w.from + ':' + w.to)) routeChip(c, r, nameOf(w.from) + ' to ' + nameOf(id)); }
  if (!list.length) el(top, 'span', 'dl-goes-t', msg('drone-lab-nothing-comes-in'));
}
function jack(parent, id, text) { const j = btn(parent, 'dl-out', text, nameOf(id) + ', out'); j.style.setProperty('--c', colorOf(id)); j.title = msg('drone-lab-drag-to-where-it-goes-or'); j.dataset.key = 'out ' + id; j.dataset.out = id; carry(j, { kind: 'wire', id }); return j; }
function insertCard(tray, x) {
  const s = st(), M = root.S88, t = M.INSERT_TYPES.find(q => q.name === x.type), id = 'i' + x.id, card = el(tray, 'div', 'dl-ins' + (x.on ? '' : ' off')), e = root.S88Icons.effect(x.type); card.dataset.in = id; card.style.setProperty('--u', e.colour || '#111');
  ways(card, id); const top = el(card, 'div', 'dl-row'); const ico = el(top, 'span', 'dl-ico'); root.S88Icons.draw(ico, e.icon, 16); el(top, 'b', 'dl-ins-n', nameOf(id));
  const on = btn(top, 'p-btn' + (x.on ? ' active t-green' : ''), 'ON', x.type + ' on', () => run('set', { control: id + '.on', value: x.on ? 0 : 1 })); on.setAttribute('aria-pressed', !!x.on); on.dataset.key = 'on ' + id; btn(top, 'p-btn', '×', 'Take away ' + x.type, () => run('remove', { k: x.id }));
  if (Array.isArray(t.modes)) { const m = btn(card, 'p-btn dl-open', t.modes[x.mode] + ' ▾', x.type + ' kind: ' + t.modes[x.mode], () => pop(m, x.type + ' kind', 'dl-pop-kind', (p, close) => t.modes.forEach((n, k) => { const b = btn(p, 'dl-kind' + (k === x.mode ? ' on' : ''), null, n, () => { close(); run('choose', { control: id + '.mode', value: n }); }); b.setAttribute('aria-pressed', k === x.mode); el(b, 'b', '', n); }))); m.dataset.key = 'mode ' + id; }
  if (D.sounds(x.type).length) {
    const at = D.soundOf(x), b = btn(card, 'p-btn dl-open', (at ? at.label : msg('drone-lab-own-sound')) + ' ▾', nameOf(id) + ': ' + msg('drone-lab-sounds'), () => pop(b, nameOf(id), 'dl-pop-fx', (p, close) => soundsOf(p, x.type, at?.name, q => { close(); run('dress', { k: x.id, value: q.name }); })));
    b.dataset.key = 'sound ' + id;
  }
  const ks = el(card, 'div', 'dl-ks rg-lines fill'); for (let k = 0; k < D.knobs(x.type); ++k) knob(ks, id + '.p' + (k + 1)); knob(ks, id + '.mix'); jack(card, id, 'Out');
}
/** an effect as a button: its lab's icon, and a name */
function effectButton(parent, type, name, go, on) {
  const e = root.S88Icons.effect(type), b = btn(parent, 'dl-fx', null, name, go);
  b.style.setProperty('--u', e.colour || '#111'); if (on != null) b.setAttribute('aria-pressed', String(!!on));
  root.S88Icons.draw(el(b, 'span', 'dl-ico'), e.icon, 16); el(b, 'span', '', name); return b;
}
/** a lab's sounds, each with the lab's icon */
function soundsOf(parent, type, at, choose) {
  const shelf = el(parent, 'div', 'dl-shelf dl-sounds');
  for (const q of D.sounds(type)) effectButton(shelf, type, q.label, () => choose(q), at === q.name);
  return shelf;
}
function palette(anchor, tray, k = 0) { // the effects, a shelf a family; then the sounds of the one that is chosen
  const add = more => { if (!run('insert', tray === 1 ? { ...more, v: k + 1 } : more)) tell('There is room for eight.'); };
  pop(anchor, tray === 1 ? 'An effect for voice ' + (k + 1) : 'An effect for all', 'dl-pop-fx', (p, close) => {
    const all = D.EFFECTS(), F = root.S88Icons.FAMILIES, done = new Set();
    const open = type => {
      if (!D.sounds(type).length) { close(); add({ type }); return; }
      p.replaceChildren(); const back = btn(p, 'p-btn dl-back', '‹ ' + type, msg('drone-lab-all-effects'), shelves);
      soundsOf(p, type, null, q => { close(); add({ type, sound: q.name }); }); back.focus();
    };
    const shelves = () => {
      p.replaceChildren(); done.clear();
      for (const f of [...Object.keys(F), '']) {
        const list = all.filter(n => (f ? root.S88Icons.effect(n).family === f : !done.has(n))); if (!list.length) continue;
        const row = el(p, 'div', 'dl-shelf'); el(row, 'span', 'dl-goes-t', f ? F[f].word : msg('app-more'));
        for (const n of list) { done.add(n); effectButton(row, n, n, () => open(n)); }
      }
    };
    shelves();
  });
}
function trays(parent) {
  const s = st(), sec = section(parent, 'Inserts', 'dl-flow'), under = svg('svg', { class: 'dl-cables', 'aria-hidden': 'true' }, sec);
  const adds = (top, n, k) => { const add = btn(top, 'p-btn', '+ INSERT', n === 1 ? 'Add an insert to voice ' + (k + 1) : 'Add an insert for all', () => palette(add, n, k)); add.dataset.key = n === 1 ? 'add v' + (k + 1) : 'add'; add.disabled = s.inserts.filter(x => D.tray(x.id) === n).length >= D.TRAY; add.setAttribute('aria-haspopup', 'dialog'); };
  // each voice with its own, then the place it is put in; then all that is shared
  for (let k = 0; k < 4; ++k) { const box = el(sec, 'div', 'dl-tray'), top = el(box, 'div', 'dl-row'), b = D.branch(s, k), p = 'p' + (k + 1); jack(top, 'v' + (k + 1), 'Voice ' + (k + 1)); adds(top, 1, k); const cards = el(box, 'div', 'dl-cards'); [...b.on, ...b.off].forEach(x => insertCard(cards, x)); const place = el(cards, 'div', 'dl-ins'); place.dataset.in = p; place.style.setProperty('--u', COLORS[k]); ways(place, p); el(place, 'b', 'dl-ins-n', msg('drone-lab-place-number', { index: k + 1 })); el(place, 'span', 'dl-goes-t', s.voices[k].orbit ? msg('drone-lab-in-orbit') : msg('drone-lab-panned')); jack(place, p, 'Out'); }
  jack(el(sec, 'div', 'dl-src'), 'fb', 'Feedback');
  const bank = el(sec, 'div', 'dl-bank'); bank.dataset.in = 'bank'; ways(bank, 'bank'); el(bank, 'b', 'dl-ins-n', msg('drone-lab-filter-bank')); const bands = el(bank, 'div', 'dl-bands'); D.BANDS.forEach((_, i) => knob(bands, 'bank.' + (i + 1), { up: true, label: D.bandName(i) })); jack(bank, 'bank', 'Out');
  { const box = el(sec, 'div', 'dl-tray'), top = el(box, 'div', 'dl-row'); el(top, 'span', 'dl-tray-n', msg('drone-lab-for-all')); adds(top, 2); const cards = el(box, 'div', 'dl-cards'); s.inserts.filter(x => D.tray(x.id) === 2).forEach(x => insertCard(cards, x)); }
  const mix = el(sec, 'div', 'dl-mix'); mix.dataset.in = 'out'; el(mix, 'b', 'dl-ins-n', msg('drone-lab-final-mix')); const faders = el(mix, 'div', 'dl-faders');
  for (const id of D.sources(s).filter(q => D.joins(q, 'out'))) { const c = toOut(id), k = knob(faders, id + ':out', { control: c, up: true, label: nameOf(id), done: () => { lab.lay = true; } }); k.dataset.from = id; if (!c.get()) k.classList.add('zero'); }
  lab.cables = { sec, under, key: '' };
}
// the lines, behind the cards: from each OUT to the chip where it arrives
function cables() {
  const C = lab.cables; if (!C || !C.sec.isConnected) return; const r = C.sec.getBoundingClientRect(), key = r.width + 'x' + r.height + 'x' + C.sec.querySelectorAll('canvas,.rg').length; if (key === C.key && !lab.lay) return; C.key = key; lab.lay = false;
  C.under.setAttribute('width', r.width); C.under.setAttribute('height', r.height); C.under.replaceChildren();
  for (const w of D.wires(st())) { const a = C.sec.querySelector(`[data-out="${w.from}"]`), into = C.sec.querySelector(`[data-in="${w.to}"]`), b = into && into.querySelector(`[data-from="${w.from}"]`); if (!a || !b || !w.amt) continue; const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(), x = p.left + p.width / 2 - r.left, y = p.bottom - r.top, u = q.left + Math.min(12, q.width / 2) - r.left, v = q.top - r.top, dy = Math.max(24, Math.min(90, Math.abs(v - y) / 2));
    svg('path', { d: `M${x} ${y} C${x} ${y + dy} ${u} ${v - dy} ${u} ${v}`, stroke: colorOf(w.from), 'stroke-width': 1 + w.amt / 40, 'stroke-dasharray': w.own ? '4 4' : 'none', opacity: w.own ? 0.55 : 0.9 }, C.under); }
}

// ============================================================================ what the settings will sound like
// The four voices worked out, not heard: the harmonics of each one's wave where it stands in its cube, at its level, through
// the bank of bands. What the feedback, the inserts, the LFOs and the hall add is not in it.
const bandAt = (s, hz) => { const B = D.BANDS; if (hz <= B[0]) return s.bank[0] / 100; for (let i = 1; i < B.length; ++i) if (hz <= B[i]) { const u = Math.log(hz / B[i - 1]) / Math.log(B[i] / B[i - 1]); return (s.bank[i - 1] * (1 - u) + s.bank[i] * u) / 100; } return s.bank[11] / 100 * Math.pow(B[11] / hz, 0.7); };
function harmonics(s) { // [{ k: the voice, hz, a: 0..1, pan }]
  const M = root.S88, N = 128, out = [];
  s.voices.forEach((v, k) => {
    if (!D.heard(s, v) || !v.level) return;
    const wave = Array.from({ length: N }, (_, i) => M.cubeAt(v.cube, v.x, v.y, (i + 0.5) / N, v.z)), hz = D.pitch(s, v).hz;
    for (let n = 1; n <= 32 && n * hz < 16000; ++n) { let re = 0, im = 0; for (let i = 0; i < N; ++i) { const p = 2 * Math.PI * n * i / N; re += wave[i] * Math.cos(p); im += wave[i] * Math.sin(p); } const a = 2 * Math.hypot(re, im) / N * v.level / 100 * (0.08 + bandAt(s, n * hz)); if (a > 1e-4) out.push({ k, hz: n * hz, a, pan: v.pan / 100 }); }
  });
  return out;
}
const RATE = 48000, FFT = 32768;
let calm = null;
// a run that does not sound: the same buffers the analysers fill, so every picture is drawn by the one painter
function still() {
  const s = st(), key = JSON.stringify([s.root, s.oct, s.bank, s.tuning, s.voices, bpm(), root.S88.TABLE_ROM.length]);
  if (calm && calm.key === key) return calm;
  const list = harmonics(s), db = new Float32Array(FFT / 2).fill(-120), bins = new Uint8Array(FFT / 2), l = new Float32Array(4096), r = new Float32Array(4096), mono = new Float32Array(4096), rows = s.voices.map(() => []);
  const noise = s.voices.reduce((a, v) => a + (D.heard(s, v) ? v.noise * v.level / 1e4 : 0), 0);
  for (let i = 1; i < db.length; ++i) { const hz = i * RATE / FFT; db[i] = noise ? -62 + 20 * Math.log10(noise * (0.1 + bandAt(s, hz))) - 3 * Math.log2(Math.max(1, hz / 300)) : -120; }
  for (const p of list) {
    const at = p.hz * FFT / RATE, top = 20 * Math.log10(p.a) - 12; rows[p.k].push([p.hz, top]);
    for (let i = Math.max(1, Math.floor(at) - 5); i <= at + 5 && i < db.length; ++i) db[i] = Math.max(db[i], top - 2.6 * (i - at) * (i - at));
    const w = 2 * Math.PI * p.hz / RATE, c = Math.cos(w), d = Math.sin(w), gl = Math.cos((p.pan + 1) * Math.PI / 4), gr = Math.sin((p.pan + 1) * Math.PI / 4); let x = Math.sin(p.hz + p.k), y = Math.cos(p.hz + p.k);
    for (let i = 0; i < 4096; ++i) { const v = x * p.a * 0.35; l[i] += v * gl; r[i] += v * gr; const nx = x * c + y * d; y = y * c - x * d; x = nx; }
  }
  let peak = 0.5; for (let i = 0; i < 4096; ++i) peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i])); for (let i = 0; i < 4096; ++i) { l[i] *= 0.5 / peak; r[i] *= 0.5 / peak; mono[i] = (l[i] + r[i]) / 2; }
  for (let i = 0; i < db.length; ++i) bins[i] = clamp((db[i] + 100) * 2.9, 0, 255);
  return calm = { key, still: true, db, bins, l, r, mono, rows, ac: { sampleRate: RATE }, whole: { fftSize: FFT } };
}
// a program's picture: its harmonics from low to high, each in its voice's colour
const programs = new Map();
function programArt(id, state) { return (g, w, h) => {
  const key = (state ? JSON.stringify(state) : id) + root.S88.TABLE_ROM.length; if (!programs.has(key)) programs.set(key, harmonics(state || D.preset(id)));
  const list = programs.get(key), most = Math.max(...list.map(p => p.a), 1e-6); g.fillStyle = '#FFF'; g.fillRect(0, 0, w, h);
  for (const p of [...list].sort((a, b) => b.a - a.a)) { const x = 5 + Math.log(p.hz / 30) / Math.log(300) * (w - 10), y = clamp(1 + 20 * Math.log10(p.a / most) / 44, 0, 1) * (h - 7); if (x < 3 || y < 1) continue; g.fillStyle = COLORS[p.k]; g.fillRect(x - 1, h - y, 2.5, y); }
}; }

// ============================================================================ the pictures
const HEAT = (() => { const stops = [[11, 16, 20], [24, 44, 92], [29, 91, 255], [255, 184, 0], [255, 250, 235]]; return Array.from({ length: 256 }, (_, i) => { const u = i / 255 * 4, k = Math.min(3, Math.floor(u)), f = u - k; return stops[k].map((c, j) => Math.round(c + (stops[k + 1][j] - c) * f)); }); })();
const LOW = 20, SPAN = Math.log(1000); // (20 Hz to 20 kHz)
function rollStill(p, r, W, H) { // the last ten seconds as they would have been: each harmonic a line
  const key = r.key + W + 'x' + H; if (p.key === key) return; p.key = key;
  if (!p.mem || p.mem.width !== W || p.mem.height !== H) { p.mem = document.createElement('canvas'); p.mem.width = W; p.mem.height = H; }
  const m = p.mem.getContext('2d'); m.fillStyle = '#0B1014'; m.fillRect(0, 0, W, H);
  r.rows.forEach((row, k) => { for (let x = 0; x < W; x += 3) { for (const [hz, db] of row) { const c = HEAT[clamp(Math.round((db + 98) * 3.6), 0, 255)], y = H * (1 - Math.log(hz / LOW) / SPAN); if (y > 0) { m.fillStyle = `rgb(${c})`; m.fillRect(x, Math.round(y) - 1, 3, 2); } } } });
}
function scroll(p, r, t) { // the spectrogram: 20 columns a second, the newest at the right (a page drawn seldom catches up)
  const c = p.cvs, f = fit(c); if (!f) return;
  const W = Math.round(f.w), H = Math.round(f.h);
  if (r && r.still) { rollStill(p, r, W, H); }
  else if (!p.mem || p.mem.width !== W || p.mem.height !== H) { p.mem = document.createElement('canvas'); p.mem.width = W; p.mem.height = H; const m = p.mem.getContext('2d'); m.fillStyle = '#0B1014'; m.fillRect(0, 0, W, H); }
  const m = p.mem.getContext('2d');
  if (r && !r.still) {
    const n = clamp(Math.round((t - (p.at || t - 50)) / 50), 1, 200); p.at = t;
    m.drawImage(p.mem, -n, 0); const col = m.createImageData(n, H), hzBin = r.ac.sampleRate / r.whole.fftSize;
    for (let y = 0; y < H; ++y) { const a = LOW * Math.exp(SPAN * (H - 1 - y) / H) / hzBin, b = LOW * Math.exp(SPAN * (H - y) / H) / hzBin; let v = -200; for (let i = Math.floor(a); i <= b && i < r.db.length; ++i) v = Math.max(v, r.db[i]);
      const k = HEAT[clamp(Math.round((v + 98) * 3.6), 0, 255)]; for (let x = 0; x < n; ++x) col.data.set([k[0], k[1], k[2], 255], (y * n + x) * 4); }
    m.putImageData(col, W - n, 0);
  } else p.at = 0;
  f.g.drawImage(p.mem, 0, 0, f.w, f.h); f.g.font = '700 11px ' + FONT; f.g.fillStyle = '#D8E3EC'; f.g.textBaseline = 'middle';
  for (const hz of [100, 1000, 10000]) f.g.fillText(hz < 1000 ? hz + '' : msg('drone-lab-thousands', { value: root.S88Units.number(hz / 1000) }), 3, f.h * (1 - Math.log(hz / LOW) / SPAN));
}
function partials(p, r, pal) { // the strongest partials: the note each is nearest, how far off, in the colour of the voice it belongs to
  const f = fit(p.cvs); if (!f) return; const { g, w, h } = f; g.fillStyle = pal.bg; g.fillRect(0, 0, w, h); if (!r) return;
  const n = Math.max(3, Math.floor(h / 15)), list = D.partials(r.db, r.ac.sampleRate / r.whole.fftSize, n), s = st(), row = h / n;
  const f0 = s.voices.map(v => D.heard(s, v) && v.level > 0 ? D.pitch(s, v).hz : 0);
  g.font = '700 11px ' + FONT; g.textBaseline = 'middle';
  list.reverse().forEach((q, i) => {
    let who = -1, near = 30; f0.forEach((z, k) => { if (!z) return; const m = Math.max(1, Math.round(q.hz / z)); if (m > 24) return; const c = Math.abs(1200 * Math.log2(q.hz / (m * z))) + m * 0.4; if (c < near) { near = c; who = k; } });
    const y = i * row, name = D.noteName(q.hz); g.fillStyle = who < 0 ? pal.muted : COLORS[who]; g.globalAlpha = 0.35; g.fillRect(0, y + 1, w * clamp((q.db + 80) / 70, 0.02, 1), row - 2); g.globalAlpha = 1; g.fillRect(0, y + 1, 3, row - 2);
    g.fillStyle = pal.text; g.textAlign = 'left'; g.fillText(name.name, 8, y + row / 2); g.fillText(signed(name.cents), 38, y + row / 2); g.textAlign = 'right'; g.fillText(q.hz.toFixed(1), w - 4, y + row / 2); g.textAlign = 'left';
  });
}
// each pair of voices: how fast they beat, from the pitches the engine says they have (or are set to), and four seconds of the swell
// that makes, from its loudest. It stands still: where in its swell a pair is, nobody says
function beating(p, n, pal) {
  const f = fit(p.cvs); if (!f) return; const { g, w, h } = f; g.fillStyle = pal.bg; g.fillRect(0, 0, w, h);
  const s = st(), pairs = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], row = h / 6; g.font = '700 11px ' + FONT; g.textBaseline = 'middle';
  pairs.forEach(([a, b], i) => {
    const y = i * row + row / 2, on = [a, b].every(k => D.heard(s, s.voices[k]) && s.voices[k].level > 0), hz = k => (n && n.hz && n.hz[k]) || D.pitch(s, s.voices[k]).hz, z = on && D.beats(hz(a), hz(b));
    g.fillStyle = COLORS[a]; g.fillRect(4, y - 5, 5, 10); g.fillStyle = COLORS[b]; g.fillRect(10, y - 5, 5, 10); g.fillStyle = z ? pal.text : pal.muted; g.fillText((a + 1) + '·' + (b + 1), 20, y); g.textAlign = 'right'; g.fillText(z ? msg('unit-hz', { value: root.S88Units.number(z.hz, { places: 2 }) }) : '—', w - 4, y); g.textAlign = 'left';
    const x0 = 46, x1 = w - 62; if (!z || x1 - x0 < 20) return;
    g.fillStyle = COLORS[a]; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(x0, y); for (const d of [1, -1]) for (let j = 0; j <= 90; ++j) { const u = d > 0 ? j / 90 : 1 - j / 90, e = Math.abs(Math.cos(Math.PI * z.hz * u * 4)); g.lineTo(x0 + u * (x1 - x0), y - d * e * row * 0.36); } g.fill(); g.globalAlpha = 1;
  });
}
function pictures(parent) {
  const row = el(parent, 'div', 'dl-pics'), pic = (name, says) => { const b = el(row, 'figure', 'dl-pic'), cvs = el(b, 'canvas'); el(b, 'figcaption', '', name); cvs.setAttribute('role', 'img'); cvs.setAttribute('aria-label', says); return { cvs }; };
  lab.pics = { spec: pic('Spectrum', 'Spectrum: how loud each frequency is'), wave: pic('Waveform', 'Waveform'), roll: pic('Spectrogram', 'Spectrogram: the frequencies over the last seconds'), xy: pic('Stereo', 'Stereo picture, left against right'), part: pic('Partials', 'The strongest partials and the note each is nearest'), beat: pic('Beating', 'How fast each pair of voices beats') };
}
let slow = 0, again = 0, hand = false; const pace = root.S88True.pace(() => lab.box);
/** the project makes a sound: what is under the lab's pictures there is all of it, and the drone may be silent in it */
const loud = () => { const m = root.S88.status && root.S88.status.meters; return !m || m[m.length - 1] > 1e-5; };
/** what is drawn while nothing sounds, all of it: the same again needs no picture */
const settled = { key: '', since: 0, nap: 0 };
function moved(t) {
  const p = root.S88DroneMachine && lab.view === 'machine' ? root.S88DroneMachine.state : null, key = JSON.stringify([st(), progress(), bpm(), lab.lfo, lab.view, !!lab.busy, lab.box.clientWidth, lab.box.scrollHeight, root.S88.TABLE_ROM.length]);
  if (key !== settled.key || lab.fresh || lab.lay || lab.wire || hand || (lab.pics && again > 0) || (p && (p.busy || p.drag))) { settled.key = key; settled.since = t; }
  return t - settled.since < 700; // (what springs to its place has come there)
}
/** the next picture: at once, or, while nothing sounds and nothing moves, a look eight times a second whether something has */
function next(rest) { if (rest) settled.nap = root.setTimeout(() => { settled.nap = 0; lab.raf = root.requestAnimationFrame(frame); }, 125); else lab.raf = root.requestAnimationFrame(frame); }
function wake() { if (!settled.nap) return; root.clearTimeout(settled.nap); settled.nap = 0; settled.since = root.performance.now(); next(false); }
function frame(t) {
  if (!lab.box || !lab.box.isConnected) { next(true); return; }
  if (lab.hosted && !lab.tap) lab.tap = listen();
  const n = now(), sounds = !!(lab.run || n || (lab.tap && lab.pics && loud())); // (what is heard; a track's drone that is silent is not)
  if (!sounds && !moved(t)) { inner.stop(); next(true); return; }
  next(false); if (!pace.due(t, hand || !sounds)) return;
  if (sounds) settled.since = t;
  const live = seen(), r = live || still(), p = lab.pics, S = lab.scope || (lab.scope = root.S88Scope.make(16384)), pal = S.getPalette(), due = t - slow >= 50;
  if (live && p) {
    r.left.getFloatTimeDomainData(r.l); r.right.getFloatTimeDomainData(r.r); for (let i = 0; i < r.l.length; ++i) r.mono[i] = (r.l[i] + r.r[i]) / 2;
    if (due) { r.whole.getFloatFrequencyData(r.db); for (let i = 0; i < r.db.length; ++i) r.bins[i] = clamp((r.db[i] + 100) * 2.9, 0, 255); }
  }
  // (nothing sounding: drawn when a setting moves, and a few times after for the scope's own smoothing)
  if (p) { const size = p.spec.cvs.clientWidth + 'x' + p.xy.cvs.clientWidth; if (sounds || lab.shown !== r.key + size || lab.fresh) { lab.shown = sounds ? '' : r.key + size; again = 24; }
  if (sounds || again-- > 0) {
    const data = { mono: r.mono, l: r.l, r: r.r, bins: r.bins, sampleRate: r.ac.sampleRate }, info = S.analyzeFrame(data, 120, { nowMs: t });
    if (due) {
      const B=root.S88Bench; // (the plug-in has no bench: the plain scope draws there)
      if (B) {
        const v=B.settings({set:{VOLTS:80}});
        B.preview?.(p.wave.cvs,r.l,r.r,data.sampleRate,v);
        B.preview?.(p.xy.cvs,r.l,r.r,data.sampleRate,{...v,MODE:100});
      } else {
        S.render(p.wave.cvs,data,{mode:'wave',info});
        S.render(p.xy.cvs,data,{mode:'xy',info});
      }
    }
    if (due) { slow = t; S.render(p.spec.cvs, data, { mode: 'spec', info }); scroll(p.roll, r, t); partials(p.part, r, pal); }
    beating(p.beat, n, pal);
  } }
  lab.fresh = false;
  if (n && t - (lab.kept || 0) > 90) { lab.kept = t; lab.past.push({ t, v: n.lfo.map(x => x[1]) }); while (lab.past.length && t - lab.past[0].t > 12000) lab.past.shift(); } else if (!n && lab.past.length) lab.past = [];
  if (lab.run && lab.run.bpm !== bpm()) P.push(); // (the song's tempo moved: what keeps time goes with it)
  for (const f of lab.paint) f();
  if (due || !sounds) { for (const f of lab.mods) f(); labels(); }
  lab.meters.forEach((e, k) => { e.style.width = pct(n ? clamp(Math.sqrt(n.node[k] || 0) * 110, 0, 100) : 0); });
  cables(); lab.lay = false;
}

// ============================================================================ the page
function labels() { for (const f of lab.labels) f(); }
function head() { // the top line as things stand (its buttons stay, so the keyboard stays on them)
  const h = lab.top; if (!h || !h.isConnected) return; const on = !!lab.run;
  h.play.set(lab.busy ? 'Starting' : on ? 'Stop drone' : lab.hosted ? 'Hear it alone' : 'Play drone', on || lab.busy ? 'stop' : 'play', on);
  h.say.textContent = lab.say || ''; h.asSong.hidden = !lab.full || !!lab.hosted;
}
/** the ones saved by name, first in the list of programs, and a name for this one */
const read = new Map();
function yours(p, mine, close) {
  if (!root.S88Hosts) return; // (a plug-in's page: its host keeps its presets)
  const H = root.S88Hosts, box = el(p, 'div', 'dl-yours full'), list = H.saved().filter(x => x.id === 'drone');
  const show = () => { const have = list.filter(x => read.get(x.src)); if (!have.length) return; const g = L.group(msg('drone-lab-yours'), L.picker('Yours', have.map(x => ({ id: x.name, name: x.name, paint: programArt('', read.get(x.src)) })), mine, n => { close(); deed('load', { value: n }); }, { cls: 'dl-progs' })); g.classList.add('full'); box.prepend(g); };
  const need = list.filter(x => !read.has(x.src)); if (need.length) Promise.all(need.map(x => H.read(x.src).then(d => read.set(x.src, d.data ? D.state(d.data.state) : null)))).then(() => { if (p.isConnected) show(); }); else show();
  const form = el(box, 'form', 'dl-save'), name = el(form, 'input', 'p-field'); name.setAttribute('aria-label', msg('drone-lab-name')); name.maxLength = 24; name.placeholder = msg('drone-lab-name-caps'); name.value = mine; name.dataset.key = 'save name'; const go = btn(form, 'p-btn', 'Save this sound'); go.type = 'submit';
  form.onsubmit = e => { e.preventDefault(); const n = name.value.trim(); if (!n) { name.focus(); return; } close(); lab.say = lab.hosted ? H.saveState(n, 'drone', { ...st(), preset: 'own:' + n }) || n + ' saved' : deed('save', { value: n }) ? n + ' saved' : 'It was not saved'; draw(); };
  if (mine && list.some(x => x.name === mine)) btn(form, 'p-btn t-red', 'Delete ' + mine, '', () => { close(); deed('forget', { value: mine }); lab.say = mine + ' deleted'; draw(); });
}
function program(parent) { // what it starts from: one button, and every kind with its picture under it
  const s = st(), mine = /^own:/.test(s.preset) ? s.preset.slice(4) : '', at = D.PRESETS.find(p => p.id === s.preset) || (mine && { id: '', name: mine, about: msg('drone-lab-saved-by-you') }) || { id: '', name: 'Your own', about: '' };
  const b = btn(parent, 'dl-prog', null, 'Program: ' + at.name, () => pop(b, 'Program', 'dl-pop-prog', (p, close) => { yours(p, mine, close); for (const group of D.GROUPS) { const g = L.group(group, L.picker(group, D.PRESETS.filter(x => x.group === group).map(x => ({ id: x.id, name: x.name, tip: x.about, paint: programArt(x.id) })), s.preset, id => { close(); lab.line = ''; run('use', { value: id }); }, { cls: 'dl-progs' })); g.classList.add('full'); p.append(g); } }));
  b.dataset.key = 'program'; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false'); if (at.id) small(b, programArt(at.id)); const w = el(b, 'span', 'dl-prog-w'); el(w, 'b', '', at.name + ' ▾'); el(w, 'span', '', at.about);
}
// ============================================================================ from one state to another
/** a time from LO seconds to HI, as a knob: most of its turn is the short ones. id: the control it is */
const slowly = (id, lo, hi) => { const c = D.control(st(), id), at = v => lo + (hi - lo) * Math.pow(v / 100, 4), of = t => 100 * Math.pow(clamp((t - lo) / (hi - lo), 0, 1), 1 / 4), whole = t => (t < 10 ? Math.round(t * 10) / 10 : Math.round(t));
  return { name: id === 'weight' ? 'WEIGHT, how long any change takes' : 'TIME, how long a move takes', label: id === 'weight' ? msg('drone-lab-weight') : msg('drone-lab-time'), lo: 0, hi: 100, step: 1, fine: 0.1, def: of(c.def), show: v => D.span(whole(at(v))), get: () => of(D.control(st(), id).get()), set: v => D.control(st(), id).set(whole(at(v))), read: D.reads.time(lo, hi, of) }; };
function travel(parent) {
  const s = st(), sec = section(parent, 'Travel', 'dl-travel'), row = el(sec, 'div', 'dl-stops');
  for (const k of D.STOPS) {
    const stop_ = s.stops[k], b = el(row, 'div', 'dl-stop' + (stop_ ? '' : ' empty')), go = btn(b, 'dl-stop-go', null, stop_ ? 'Go to ' + k : k + ', empty', () => { if (run('go', { value: k }) && !seen()) tell('It sets off when the drone plays.'); });
    go.dataset.key = 'go ' + k; go.disabled = !stop_; el(go, 'b', '', k); if (stop_) small(go, programArt('', stop_)); else el(go, 'span', 'dl-goes-t', msg('drone-lab-empty')); if (s.travel && s.travel.to === k) go.setAttribute('aria-current', 'true');
    const keep_ = btn(b, 'p-btn', 'Store', 'Store the sound as ' + k, () => run('store', { value: k })); keep_.dataset.key = 'store ' + k; keep_.title = msg('drone-lab-keeps-the-sound', { slot: k });
  }
  const way = el(sec, 'div', 'dl-way-on'); knob(way, 'travel.time', { control: slowly('travel.time', 1, D.LONGEST) }).removeAttribute('data-ctl');
  const mid = el(way, 'div', 'dl-road'), says = el(mid, 'span', 'dl-road-t'), bar = el(mid, 'div', 'dl-road-bar'), fill = el(bar, 'i'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', msg('drone-lab-the-move')); bar.setAttribute('aria-valuemin', 0); bar.setAttribute('aria-valuemax', 100);
  const keys = el(mid, 'div', 'dl-row'), held = btn(keys, 'p-btn', 'Hold', 'Hold the move where it is', () => run('hold')), back = btn(keys, 'p-btn', 'Go back', 'Go back to where the move began', () => run('back')), stay = btn(keys, 'p-btn', 'Stay here', 'End the move and keep the sound as it is now', () => run('stay'));
  held.dataset.key = 'hold'; back.dataset.key = 'back'; stay.dataset.key = 'stay'; let shown = '';
  const paint = () => { const t = st().travel, x = progress(), there = t && x >= 1, left = t ? t.secs * (1 - x) : 0, name = t && t.to, text_ = !t ? 'Store two sounds, then tap one to go there.' : there ? (name ? 'At ' + name : 'Back where it began') : (t.hold ? 'Held on the way ' : 'On the way ') + (name ? 'to ' + name : 'back') + ', ' + D.span(Math.max(1, Math.round(left))) + ' left'; if (says.textContent !== text_) says.textContent = text_;
    fill.style.width = (t ? x * 100 : 0) + '%'; bar.setAttribute('aria-valuenow', Math.round(t ? x * 100 : 0)); const key = [!!t, there, t && t.hold, x > 0].join(); if (key === shown) return; shown = key; held.disabled = !t || there; held.textContent = t && t.hold ? msg('drone-lab-go-on') : msg('drone-lab-hold'); held.classList.toggle('active', !!(t && t.hold)); back.disabled = !t || x <= 0; stay.disabled = !t; };
  lab.paint.push(paint); paint();
}
/** the pulse: its clock, and each voice's pegs and damper. (The machine has the same on its wheels) */
function pulses(parent) {
  const s = st(), sec = section(parent, msg('drone-lab-pulse'), 'dl-pulse'), top = el(sec, 'div', 'dl-ks rg-lines fill'), pulse = s.pulse, beats = { name: msg('drone-lab-pulse-tempo'), label: msg('drone-lab-tempo'), lo: 1, hi: root.S88.LFO_DIVS.length - 1, step: 1, def: 9, show: v => root.S88.LFO_DIVS[Math.round(v)], get: () => pulse.div, set: v => { pulse.div = Math.round(v); }, read: D.reads.list(root.S88.LFO_DIVS) };
  if (pulse.div) knob(top, 'pulse.div', { control: beats }).removeAttribute('data-ctl');
  else knob(top, 'pulse.rate');
  const time = btn(top, 'p-btn' + (pulse.div ? ' active' : ''), msg('drone-lab-in-time'), msg('drone-lab-pulse-time'), () => run('choose', { control: 'pulse.div', value: root.S88.LFO_DIVS[pulse.div ? 0 : 9] })); time.setAttribute('aria-pressed', !!pulse.div); time.dataset.key = 'pulse in time'; knob(top, 'pulse.swing'); const soft = knob(top, 'pulse.soft');
  const damper = knob(top, 'pulse.follower');
  damper.title = msg('drone-lab-damper-weight-tip');
  const bar = knob(top, 'pulse.bar');
  bar.title = msg('drone-lab-damper-bar-tip');
  el(bar, 'span', 'dl-bar-direction', msg('drone-lab-bar-direction'));
  const down = v => v.shut > 0 && D.heard(s, v);
  const pegged = v => down(v) && v.pegs.slice(0, v.holes).some(h => h > 0);
  const showDampers = () => {
    const active = s.voices.some(pegged);
    soft.hidden = damper.hidden = !active;
    bar.hidden = !active || s.voices.filter(down).length < 2;
  };
  s.voices.forEach((v, k) => { const row = el(sec, 'div', 'dl-pegs'), id = 'v' + (k + 1); row.style.setProperty('--dl', COLORS[k]); row.style.setProperty('--dl-ink', ON[k]); const label = el(row, 'div', 'dl-wheel-name');
    el(label, 'b', '', msg('drone-lab-wheel', { index: k + 1 }));
    const tied = D.tied(s, k);
    if (tied.length) el(label, 'span', 'dl-tied', msg('drone-lab-tied', { numbers: tied.join(', ') }));
    const holes = el(row, 'div', 'dl-holes'), list = []; holes.setAttribute('role', 'group'); holes.setAttribute('aria-label', msg('drone-lab-pegs-of-voice', { index: k + 1 }));
    const lay = () => { holes.replaceChildren(); list.length = 0; for (let i = 0; i < v.holes; ++i) { const b = btn(holes, 'dl-hole', null, msg('drone-lab-hole', { index: k + 1, hole: i + 1 }), () => { D.peg(v, i); push(); mark(); ks.querySelectorAll('[data-ctl]').forEach(x => x.sync && x.sync()); }); b.dataset.key = 'peg' + k + '.' + i; list.push(b); } mark(); }, mark = () => {
      showDampers();
      fall.hidden = !pegged(v);
      list.forEach((b, i) => { const on = v.shut > 0 && v.pegs[i] > 0; b.setAttribute('aria-pressed', on); b.classList.toggle('on', on); });
    };
    const ks = el(row, 'div', 'dl-ks rg-lines fill'); knob(ks, id + '.holes', { color: COLORS[k], done: lay }); knob(ks, id + '.shut', { color: COLORS[k], done: mark }); const fall = knob(ks, id + '.fall', { color: COLORS[k] }); lay();
    lab.paint.push(() => { const n = now(), at = n && (v.shut > 0 || tied.length) ? D.tooth(n.tick, pulse.swing) % v.holes : -1; list.forEach((b, i) => b.classList.toggle('at', i === at)); }); });
}
/** the page as a machine (ui/drone-machine.js, ui/drone-desk.js) */
const VIEW = 's88.drone-lab.view'; lab.view = (() => { try { return root.localStorage.getItem(VIEW) === 'panel' ? 'panel' : 'machine'; } catch (e) { return 'machine'; } })();
function machine(wrap) {
  let on = null, key = '', at = 0; const shown = () => { const s = st(), x = progress(); if (!s.travel || x >= 1) return s; const t = root.performance.now(); if (!on || key !== s.travel.n || t - at > 90) { on = D.here(s, x); key = s.travel.n; at = t; } return on; };
  const M = root.S88DroneMachine, plate = el(wrap, 'div', 'dl-plate'), paint = M.mount(plate, { st, now, bands: () => { const q = inside(); return q && q.bands; }, push, run, shown, bpm, voice: () => {}, tell, progress, again: () => { push(); draw(); }, add: (tray, x, y, k) => { const a = el(plate, 'span', 'dl-here'); a.style.left = x + 'px'; a.style.top = y + 'px'; palette(a, tray, tray === 1 ? k : 0); } });
  lab.paint.push(() => paint(root.performance.now()));
}
function draw() {
  const box = lab.box, s = st(); if (!box) return; if (lab.pop) lab.pop.close(); if (lab.held) hold(null);
  const was = document.activeElement, key = was && box.contains(was) && (was.dataset.key || (was.closest('[role=radiogroup]') && 'in ' + was.closest('[role=radiogroup]').getAttribute('aria-label')));
  wake(); lab.paint = []; lab.labels = []; lab.meters = []; lab.mods = []; lab.fresh = true;
  const wrap = el(null, 'div', 'lab dl'), top = lab.top = L.bar(); wrap.append(top); box.replaceChildren(wrap);
  top.play = L.button(msg('drone-lab-play-drone'), () => (lab.run || lab.busy ? stop() : start()), { main: true });
  top.asSong = L.button(msg('drone-lab-open-as-a-new-song'), asSong); top.say = el(null, 'span', 'lab-say'); top.say.setAttribute('role', 'status');
  top.append(top.play, ...(lab.hosted ? [] : [L.button(msg('drone-lab-keep-in-song'), keep, { icon: 'down', title: msg('drone-lab-adds-the-drone-to-the-song') })]), top.asSong, top.say); head();
  if (root.S88DroneMachine) top.append(L.seg('View', [['machine', 'Clockwork'], ['panel', 'Panel']], lab.view, v => { lab.view = v; try { root.localStorage.setItem(VIEW, v); } catch (e) { /* only this time */ } draw(); }));
  const set = el(wrap, 'div', 'dl-set'); program(set); const moved = () => push();
  const plain = lab.view === 'machine' && root.S88DroneMachine; // (the machine has all of this on its plate)
  if (!plain) set.append(L.group(msg('drone-lab-note'), L.piano('Note', s.root, i => { st().root = i; moved(); })), L.group(msg('drone-lab-octave'), L.seg('Octave', [1, 2, 3, 4].map(o => [o, String(o)]), s.oct, o => { st().oct = o; moved(); })));
  const secs = g => (g < 1 ? 'At once' : g < 90 ? Math.round(g) + ' s' : (g / 60).toFixed(1) + ' min'), glide = { name: 'GLIDE, how long the note takes to reach another', label: msg('drone-lab-glide'), lo: 0, hi: 100, step: 1, def: 47, show: v => secs(240 * Math.pow(v / 100, 2.75)), get: () => 100 * Math.pow(s.glide / 240, 1 / 2.75), set: v => { s.glide = +(240 * Math.pow(v / 100, 2.75)).toFixed(1); }, read: D.reads.time(0, 240, t => 100 * Math.pow(t / 240, 1 / 2.75)) };
  if (!plain) { const ks = el(set, 'div', 'dl-master'); const go = mod(ks, 'Changes'); knob(go, 'glide', { control: glide }).removeAttribute('data-ctl'); knob(go, 'weight', { control: slowly('weight', 0, D.HEAVIEST) }).removeAttribute('data-ctl');
  const d = mod(ks, 'Delay'), beats = { name: 'Delay time', label: msg('drone-lab-time'), lo: 1, hi: D.DELAY_DIVS, step: 1, def: 9, show: v => root.S88.LFO_DIVS[Math.round(v)], get: () => s.delay.div, set: v => { s.delay.div = Math.round(v); }, read: D.reads.list(root.S88.LFO_DIVS) };
  knob(d, 'delay.time', s.delay.div ? { control: beats } : {}); const time = btn(d, 'p-btn' + (s.delay.div ? ' active' : ''), 'In time', 'The delay in time with the song', () => run('choose', { control: 'delay.div', value: root.S88.LFO_DIVS[s.delay.div ? 0 : 9] })); time.setAttribute('aria-pressed', !!s.delay.div); time.dataset.key = 'delay in time';
  for (const q of ['feedback', 'tone', 'mix']) knob(d, 'delay.' + q); const out = mod(ks, 'Out'); for (const q of ['drive', 'space', 'level']) knob(out, q); }
  lab.pics = null; if (lab.view === 'machine' && root.S88DroneMachine) { machine(wrap); wrap.classList.add('is-machine'); } else {
  pictures(wrap); travel(wrap); lfos(wrap);
  const v = section(wrap, 'Voices'); tuning(v); const four = el(v, 'div', 'dl-voices'); for (let k = 0; k < 4; ++k) voiceCard(four, k);
  pulses(wrap); orbits(wrap); feedback(wrap); trays(wrap); }
  lab.lay = true;
  if (key) { const back = key.startsWith('in ') ? box.querySelector(`[role=radiogroup][aria-label="${key.slice(3)}"] [aria-checked=true]`) : [...box.querySelectorAll('[data-key]')].find(x => x.dataset.key === key); if (back) back.focus({ preventScroll: true, focusVisible: false }); }
}
/** (host.hosted: it is a track's instrument, ui/track-studio.js, and its state is the song's: { state(), changed(state), status() }) */
function mount(container, host) {
  if (lab.page) lab.page.stop(); deaf(); const hosted = lab.hosted = (host && host.hosted) || null, kept = !hosted || hosted.t != null; // (a plug-in's page has no song: it is given the state)
  if (!hosted) lab.view = 'machine';
  if (!kept) lab.state = D.state(hosted.state()); P.source = hosted ? st : null; P.other = () => lab.tap; P.changed = () => { wake(); if (P.say) { lab.say = P.say; P.say = ''; } head(); };
  lab.page = Store.page('drone', { t: () => (kept && hosted ? hosted.t : null), own: () => (kept ? null : { state: st(), changed: hosted.changed }), moved: s => { lab.state = s; P.push(); draw(); } }); if (kept) lab.state = lab.page.now();
  lab.box = container; lab.host = host || null; container.classList.add('dl-box'); if (!container._dl) { container._dl = true; catches(container); container.addEventListener('pointerdown', () => { hand = true; wake(); }, true); for (const e of ['pointerup', 'pointercancel']) root.addEventListener(e, () => { hand = false; }, true); } draw(); root.S88Icons.ready();
  const M = root.S88;
  if (!M.TABLE_ROM.some(x => x.name === 'VOWEL CUBE') && !lab.tables) lab.tables = M.loadTables().then(() => { if (lab.box === container && container.isConnected) draw(); }, () => { lab.tables = null; }); // (the waves the cubes show)
  settled.key = ''; if (!lab.raf) next(false); else wake();
  // (the program it started from is in the address. One that a person saved is theirs alone)
  if (!hosted) root.S88Rooms?.stand({ view: () => D.PRESETS.some(p => p.id === st().preset) ? st().preset : '', go: v => { if (v !== st().preset && D.PRESETS.some(p => p.id === v)) run('use', { value: v }); } });
  if (!lab.timer) lab.timer = root.setInterval(() => { if (lab.box && !lab.box.isConnected && ++lab.gone > 2) unmount(); else if (lab.box && lab.box.isConnected) lab.gone = 0; }, 200); // (the page left without a word: silent)
}
function unmount() { inner.stop(); root.clearTimeout(settled.nap); settled.nap = 0; if (lab.page) lab.page.stop(); lab.page = null; if (lab.pop) lab.pop.close(); if (lab.wire) lab.wire.remove(); lab.wire = null; lab.held = null; stop(); deaf(); P.source = P.changed = P.other = null; root.cancelAnimationFrame(lab.raf); root.clearInterval(lab.timer); lab.raf = lab.timer = 0; lab.box = lab.top = null; lab.say = ''; lab.full = false; lab.hosted = null; }
/** the state moved under a page that is given it (a plug-in's); one that is the song's hears of it by itself */
function refresh() { const h = lab.hosted; if (!h || !lab.box || h.t != null) return; lab.state = D.state(h.state()); P.push(); draw(); }
root.S88DroneLab = { mount, refresh, stop: unmount, runtime: lab };
})(typeof window !== 'undefined' ? window : globalThis);
