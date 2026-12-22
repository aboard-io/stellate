// THE DRONE LAB: four voices held on an engine of their own (S88Web.engine), so the project plays on and keeps its tracks.
// The sound is ui/drone-voices.js; this is its page: the programs, the note, the pictures, a card a voice (its wave cube,
// its four LFOs, its feedback, two inserts), the bank of bands, and KEEP, which puts the four voices in the song as tracks.
// While nothing sounds the pictures are worked out from the settings (still), so they show what PLAY will bring.
// The cube is the Studio's own (the Sound page's, drawn from the song there), here for any three values.
// Defines window.S88DroneLab {mount, stop, runtime}.
'use strict';
(function (root) {
const D = root.S88DroneVoices, L = root.S88LabKit;
const COLORS = ['#1D5BFF', '#E52521', '#00A859', '#7B2CBF'];
const ON = ['#FFF', '#FFF', '#111', '#FFF']; // (the ink on each voice's colour)
const FONT = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const pct = v => Math.round(v) + '%', signed = (v, u = '') => (v > 0 ? '+' : '') + v + u;
const lab = { state: D ? D.preset('cab55') : null, run: null, busy: false, say: '', box: null, host: null, timer: 0, raf: 0, sel: [0, 0, 0, 0], open: {}, tap: null, hosted: null, own: null };
// what sounds: the lab's own engine, or, as a track's instrument, the song's
const seen = () => lab.run || lab.tap || null;
const st = () => lab.state, bpm = () => (root.S88.song && root.S88.song.bpm) || 120;

// ============================================================================ the sound
async function start() {
  if (lab.run || lab.busy) return;
  const job = lab.busy = {}; lab.say = ''; head();
  let engine = null;
  try {
    const run = { status: null, past: [], sent: D.allValues(st()), notes: st().voices.map(v => D.pitch(st(), v).note), pending: 0 };
    engine = await root.S88Web.engine({ status: s => { run.status = s; }, failed: () => { if (lab.run === run) { lab.run = null; lab.say = 'The sound stopped. Press PLAY to start it again.'; head(); } } });
    if (lab.busy !== job) { engine.dispose(); return; } // (left, or stopped, while it loaded)
    const ac = engine.context, song = D.song(D.inStep(st())); song.bpm = run.bpm = bpm();
    st().voices.forEach(v => v.lfo.forEach(l => { l.trim = 0; })); // (a new start: every voice's LFOs in step)
    run.sent = D.allValues(st()); run.notes = st().voices.map(v => D.pitch(st(), v).note);
    const gain = ac.createGain(), split = ac.createChannelSplitter(2), tap = (size, smooth) => { const a = ac.createAnalyser(); a.fftSize = size; a.smoothingTimeConstant = smooth; return a; };
    gain.gain.value = 0; engine.node.connect(gain); gain.connect(ac.destination); gain.connect(split);
    Object.assign(run, { engine, gain, ac, whole: tap(32768, 0.55), left: tap(4096, 0), right: tap(4096, 0) });
    gain.connect(run.whole); split.connect(run.left, 0); split.connect(run.right, 1);
    run.db = new Float32Array(run.whole.frequencyBinCount); run.bins = new Uint8Array(run.whole.frequencyBinCount);
    run.l = new Float32Array(4096); run.r = new Float32Array(4096); run.mono = new Float32Array(4096);
    if ((await engine.call('setSong', JSON.stringify(song))) !== true) throw new Error('song');
    if (lab.busy !== job) { engine.dispose(); return; }
    engine.call('transport', { mode: 'PATTERN' }); engine.call('play'); // (the clock, for the inserts that keep time)
    run.notes.forEach((n, k) => engine.call('noteOn', k, n, 100));
    gain.gain.setTargetAtTime(1, ac.currentTime, 0.12);
    lab.run = run; lab.busy = false; push();
  } catch (e) {
    if (engine) engine.dispose();
    if (lab.busy === job) { lab.busy = false; lab.say = 'The sound did not start. Press PLAY to try again.'; }
    if (root.console) root.console.error(e);
  }
  head();
}
function stop() {
  lab.busy = false;
  const r = lab.run; lab.run = null;
  if (r) {
    clearTimeout(r.pending);
    r.gain.gain.cancelScheduledValues(r.ac.currentTime); r.gain.gain.setTargetAtTime(0, r.ac.currentTime, 0.06);
    setTimeout(() => { r.engine.dispose(); r.gain.disconnect(); }, 500);
  }
  head();
}
// the state moved: the engine told, about 30 times a second at most. A cube's waves are swapped with the voice down (dip)
function push() { if (lab.hosted) lab.hosted.changed(st()); const r = lab.run; if (r && !r.pending) r.pending = setTimeout(send, 30); }
function send() {
  const r = lab.run, s = st(); if (!r) return;
  r.pending = 0;
  const now = D.allValues(s), moved = D.changes(r.sent, now), swapped = [...new Set(moved.filter(([p]) => p[p.length - 1] === 'table').map(([p]) => p[1]))];
  if (swapped.length && !r.dipped) { r.dipped = swapped; r.engine.call('setValues', swapped.map(k => [['tracks', k, 'level'], 0])); r.pending = setTimeout(send, 90); return; }
  const back = (r.dipped || []).map(k => now.find(([p]) => p[0] === 'tracks' && p[1] === k && p[2] === 'level')); r.dipped = null;
  if (r.bpm !== bpm()) moved.push([['bpm'], r.bpm = bpm()]);
  if (moved.length || back.length) r.engine.call('setValues', moved.concat(back));
  r.sent = now;
  s.voices.forEach((v, k) => { const n = D.pitch(s, v).note, was = r.notes[k]; if (n === was) return; r.engine.call('noteOn', k, n, 100); r.engine.call('noteOff', k, was, 64); r.notes[k] = n; });
}
function keep() {
  const Doc = root.S88Doc, song = root.S88.song; if (!Doc || !song) return;
  const n = song.tracks.length, k = D.keep(st(), song, root.S88Ops, root.S88Edits);
  lab.full = !!k.full;
  if (k.error) lab.say = k.error;
  else if (Doc.dispatch(k.ops, { label: 'KEEP DRONE' })) { lab.say = 'Kept on tracks ' + (n + 1) + ' to ' + (n + 4); if (lab.host && lab.host.scheduleRender) lab.host.scheduleRender(); }
  else lab.say = 'The song did not take it.';
  head();
}

function asSong() { // (one undo step: the song before comes back)
  const Doc = root.S88Doc, was = root.S88.song; lab.full = false;
  lab.say = Doc.load(D.newSong(st(), root.S88Edits, was ? was.bpm : 120), { undoable: true, label: 'DRONE SONG' }) ? 'Opened as a new song. Undo brings yours back.' : 'The song did not open.';
  if (lab.host && lab.host.scheduleRender) lab.host.scheduleRender();
  head();
}

// ============================================================================ controls
/** the song's output to look at, and what its engine says of our four voices (host.hosted.status) */
function listen() {
  const W = root.S88Web, node = W && W.output && W.output(), ac = node && W.context(); if (!node || !ac) return null;
  const split = ac.createChannelSplitter(2), tap = (size, smooth) => { const a = ac.createAnalyser(); a.fftSize = size; a.smoothingTimeConstant = smooth; return a; }, r = { ac, past: [], bpm: bpm(), whole: tap(32768, 0.55), left: tap(4096, 0), right: tap(4096, 0), get status() { return lab.hosted && lab.hosted.status(); }, off: () => { try { node.disconnect(r.whole); node.disconnect(split); } catch (e) { /* (the engine has gone) */ } } };
  node.connect(r.whole); node.connect(split); split.connect(r.left, 0); split.connect(r.right, 1);
  r.db = new Float32Array(r.whole.frequencyBinCount); r.bins = new Uint8Array(r.whole.frequencyBinCount); r.l = new Float32Array(4096); r.r = new Float32Array(4096); r.mono = new Float32Array(4096); return r;
}
const deaf = () => { if (lab.tap) lab.tap.off(); lab.tap = null; };
function el(parent, tag, cls, text) { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; if (parent) parent.append(x); return x; }
function button(parent, text, tone, on, act) { const b = el(parent, 'button', 'p-btn' + (on ? ' active' : '') + (tone ? ' ' + tone : ''), text); b.type = 'button'; b.onclick = act; return b; }
// the Studio's infoslider on one value of an object
function slider(parent, label, o, key, lo, hi, show, { step = 1, def, color = '#FFB800', spread, done } = {}) {
  const x = el(parent, 'div', 'p-slider isl' + (spread ? ' spread' : ''));
  x.setAttribute('role', 'slider'); x.tabIndex = 0; x.setAttribute('aria-label', label); x.setAttribute('aria-valuemin', lo); x.setAttribute('aria-valuemax', hi);
  el(x, 'div', 'isl-fill').style.background = color;
  const m = el(x, 'div', 'p-slider-meta'); el(m, 'span', 'isl-txt', label); el(m, 'span', 'isl-val');
  root.S88Studio.attachInfoSlider(x, { lbl: label, val: o[key], lo, hi, step, def: def == null ? o[key] : def, format: show, update: v => { o[key] = v; if (done) done(v); push(); } });
  return x;
}
// a row of the panel's knobs, each on one value of an object: [label, object, key, lo, hi, show, default, options]
function knobs(parent, color, list, draw = 'renderKnobHtml', cls = 'dl-knobs') {
  const HW = root.S88HwControls, row = el(parent, 'div', cls), show = list.map(q => q[5]);
  row.innerHTML = list.map(([label, o, key, lo, hi, say, def, more], i) => HW[draw]({ skin: 'studio', accent: color, label, min: lo, max: hi, value: o[key], def, valueText: say(o[key]), attrs: { 'data-dl': i }, ...more })).join('');
  HW.bindControls(row, (x, v) => { const i = +x.dataset.dl, q = list[i]; q[1][q[2]] = v; push(); return show[i](v); });
  return row;
}
function menu(parent, label, items, at, pick) {
  const s = el(parent, 'select', 'p-menu dl-menu'); s.setAttribute('aria-label', label);
  s.innerHTML = items.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join(''); s.value = String(at);
  s.onchange = () => pick(s.value); return s;
}
function fit(cvs) {
  const w = cvs.clientWidth, h = cvs.clientHeight, k = Math.min(2, root.devicePixelRatio || 1); if (!w || !h) return null;
  if (cvs.width !== Math.round(w * k) || cvs.height !== Math.round(h * k)) { cvs.width = Math.round(w * k); cvs.height = Math.round(h * k); }
  const g = cvs.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return { g, w, h };
}
// A flat picture on a card, drawn each frame: paint(g, w, h, at, now)
function plot(parent, label, paint, values) {
  const c = el(parent, 'canvas', 'dl-plot'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', label);
  lab.paint.push(() => { const f = fit(c); if (!f) return; f.g.fillStyle = '#FFF'; f.g.fillRect(0, 0, f.w, f.h); const [at, now] = values(); paint(f.g, f.w, f.h, at, now); });
}
// A cube for three values 0..1: drag the square across the slice it stands on, the rail for the slice's height. Arrow keys
// move X and Y, with Shift Z; a double click puts it in the middle. pane(g, w, h, at, live) draws the right side.
function cube(parent, { label, axes, color, get, set, live, pane }) {
  const box = el(parent, 'div', 'dl-cube'), cvs = el(box, 'canvas', 'dl-cube-3d'), side = pane && el(box, 'canvas', 'dl-cube-pane');
  cvs.tabIndex = 0; cvs.setAttribute('role', 'group');
  cvs.title = 'Drag in the cube: ' + axes[0] + ' and ' + axes[1] + '. Drag the rail: ' + axes[2] + '. Double-click: the middle';
  const RAIL = 18;
  const shape = (w, h) => { const cw = w - RAIL, edge = Math.max(14, Math.min((cw - 14) / 1.732, (h - 30) / 2)), sx = edge * 0.866, sy = edge * 0.5, cx = cw / 2, cy = h / 2;
    return { cw, sx, sy, sz: edge, cx, cy, at: (x, y, z) => [cx + (x - y) * sx, cy + (x + y - 1) * sy - (z - 0.5) * edge] }; };
  const name = () => { const v = get(); cvs.setAttribute('aria-label', label + ': ' + axes.map((a, i) => a + ' ' + pct(v[i] * 100)).join(', ')); };
  let key = '';
  const paint = () => {
    const at = get(), now = (live && live()) || at, f = fit(cvs), next = [...at, ...now].map(v => v.toFixed(3)).join() + (f ? f.w + 'x' + f.h : '');
    const p2 = side && fit(side); if (p2 && (next !== key || pane.always)) { p2.g.fillStyle = '#FFF'; p2.g.fillRect(0, 0, p2.w, p2.h); pane(p2.g, p2.w, p2.h, at, now); }
    if (!f || next === key) return; key = next;
    const { g, w, h } = f, S = shape(w, h), P = S.at, line = (a, b) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
    const c = [P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0), P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)];
    g.fillStyle = '#FFF'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#B8B4A8'; g.lineWidth = 1.2; g.setLineDash([2, 2]); for (const [a, b] of [[0, 1], [0, 3], [0, 4]]) line(c[a], c[b]); g.setLineDash([]);
    const z = now[2], q = [P(0, 0, z), P(1, 0, z), P(1, 1, z), P(0, 1, z)];
    g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.globalAlpha = 0.2; g.fillStyle = color; g.fill(); g.globalAlpha = 1; g.strokeStyle = color; g.lineWidth = 1.8; g.stroke();
    line(P(now[0], 0, z), P(now[0], 1, z)); line(P(0, now[1], z), P(1, now[1], z));
    g.strokeStyle = '#111'; for (const [a, b] of [[1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [7, 4], [1, 5], [2, 6], [3, 7]]) line(c[a], c[b]);
    const o = P(...now), fl = P(now[0], now[1], 0); g.strokeStyle = '#4A4A44'; g.lineWidth = 1; g.setLineDash([2, 2]); line(o, fl); g.setLineDash([]);
    if (live && now !== at) { const s = P(...at); g.strokeStyle = '#111'; g.lineWidth = 1.4; g.strokeRect(s[0] - 4, s[1] - 4, 8, 8); }
    g.fillStyle = '#FFB800'; g.strokeStyle = '#111'; g.lineWidth = 1.8; g.fillRect(o[0] - 4.5, o[1] - 4.5, 9, 9); g.strokeRect(o[0] - 4.5, o[1] - 4.5, 9, 9);
    g.font = '800 9px ' + FONT; g.fillStyle = '#111'; g.textAlign = 'left'; g.fillText(axes[1], 4, h - 4); g.textAlign = 'right'; g.fillText(axes[0], S.cw - 4, h - 4); g.fillText(axes[2], S.cw - 4, 10); g.textAlign = 'left';
    const rx = S.cw + RAIL / 2, top = 9, bot = h - 9, ty = bot - z * (bot - top);
    g.fillStyle = '#E8E5DC'; g.fillRect(S.cw, 0, RAIL, h); g.strokeStyle = '#111'; g.lineWidth = 1.5; line([S.cw, 0], [S.cw, h]); g.strokeStyle = '#8C887C'; g.lineWidth = 2; line([rx, top], [rx, bot]);
    g.fillStyle = '#FFB800'; g.strokeStyle = '#111'; g.lineWidth = 1.6; g.fillRect(rx - 6, ty - 4, 12, 8); g.strokeRect(rx - 6, ty - 4, 12, 8);
  };
  const put = v => { set(v.map(x => clamp(x, 0, 1))); name(); paint(); push(); };
  let drag = null;
  const move = e => { const r = cvs.getBoundingClientRect(), S = shape(r.width, r.height), v = get(), px = e.clientX - r.left, py = e.clientY - r.top;
    if (drag === 'rail') v[2] = (r.height - 9 - py) / (r.height - 18);
    else { const u = (px - S.cx) / S.sx, t = (py - S.cy + (v[2] - 0.5) * S.sz) / S.sy; v[0] = (u + t + 1) / 2; v[1] = (t - u + 1) / 2; }
    put(v); };
  cvs.onpointerdown = e => { if (e.button) return; e.preventDefault(); cvs.focus({ preventScroll: true }); cvs.setPointerCapture(e.pointerId); drag = e.clientX - cvs.getBoundingClientRect().left > cvs.clientWidth - RAIL - 4 ? 'rail' : 'cube'; move(e); };
  cvs.onpointermove = e => { if (drag) move(e); };
  cvs.onpointerup = cvs.onpointercancel = () => { drag = null; };
  cvs.ondblclick = () => put([0.5, 0.5, 0.5]);
  cvs.onkeydown = e => { const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'), y = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown'); if (!x && !y) return;
    e.preventDefault(); e.stopPropagation(); const v = get(); if (e.shiftKey) v[2] += (x || y) * 0.04; else { v[0] += x * 0.04; v[1] += y * 0.04; } put(v); };
  name(); lab.paint.push(paint);
  return box;
}

// a part of a voice's card, folded: open in one voice, open in all four, so the cards stay level
function fold(card, name, key, sum) {
  const d = el(card, 'details', 'k-more'); d.dataset.part = key; d.open = !!lab.open[key];
  const top = el(d, 'summary', 'k-more-sum', name); if (sum) el(top, 'span', 'dl-sum', sum);
  d.addEventListener('toggle', () => { if (d.open === !!lab.open[key]) return; lab.open[key] = d.open; if (lab.box) lab.box.querySelectorAll('.dl-voice [data-part="' + key + '"]').forEach(x => { x.open = d.open; }); });
  return el(d, 'div', 'k-more-body');
}

// ============================================================================ the LFOs
// where LFO i of voice k is now: { at: its place in its cycle, v: its value, -1..1 }, or null with the drone off
const lfoNow = (k, i) => { const s = seen() && seen().status, x = s && s.lfoNow && s.lfoNow[k] && s.lfoNow[k][i]; return x ? { at: x[0], v: x[1] } : null; };
// how far voice k's LFOs have moved one place now, as a share of its range (0 with the drone off)
const swing = (k, id) => { const p = D.place(id); return !seen() || !p ? 0 : st().voices[k].lfo.reduce((a, q, n) => { const amt = q.to.reduce((b, t) => b + (t.dst === id ? t.amt : 0), 0), now = amt && lfoNow(k, n); return now ? a + now.v * amt / 100 * p.scale / 100 : a; }, 0); };
const swung = (k, ids, get) => () => { const by = ids.map(id => swing(k, id)); if (!by.some(Boolean)) return null; return get().map((x, i) => clamp(x + by[i], 0, 1)); };
const LONG = 30; // (seconds of an LFO's past the pictures keep)
function remember(t) { const r = seen(); if (!r || !r.status || !r.status.lfoNow || t - (r.kept || 0) < 90) return; r.kept = t; r.past.push({ t, v: r.status.lfoNow.map(x => x && x.map(y => y[1])) }); while (r.past.length && t - r.past[0].t > LONG * 1000) r.past.shift(); }
function trace(g, k, i, x, y, w, h, color) { // what it did, the newest at the right
  const r = seen(); if (!r || r.past.length < 2) return; const now = r.past[r.past.length - 1].t; let on = false;
  g.beginPath(); for (const p of r.past) { const v = p.v[k]; if (!v) { on = false; continue; } const px = x + w * (1 - (now - p.t) / (LONG * 1000)), py = y + h / 2 - v[i] * h * 0.42; g[on ? 'lineTo' : 'moveTo'](px, py); on = true; } g.strokeStyle = color; g.lineWidth = 1.6; g.stroke();
}
const dot = (g, x, y) => { g.fillStyle = '#FFB800'; g.strokeStyle = '#111'; g.lineWidth = 1.5; g.fillRect(x - 3.5, y - 3.5, 7, 7); g.strokeRect(x - 3.5, y - 3.5, 7, 7); };
// an LFO's picture: one cycle of its shape and where it is on it; a random one, what it has been doing
function lfoPicture(g, x, y, w, h, k, i, color) {
  const M = root.S88, l = st().voices[k].lfo[i], now = lfoNow(k, i), d = clamp(l.depth / 100 + swing(k, 'D' + (i + 1)), 0, 1), Y = v => y + h / 2 - v * h * 0.42, random = D.RANDOM.includes(l.shape);
  g.strokeStyle = '#D4D1C7'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
  if (random && now && seen().past.length > 1) trace(g, k, i, x, y, w - 4, h, color);
  else { const n = Math.max(24, Math.round(w / 2)), off = random ? 0 : phaseOf(k, l), pts = random ? M.lfoPicture(l, 6, n) : Array.from({ length: n + 1 }, (_, j) => M.lfoShapeAt(l.shape, ((j / n * 0.9999 + (now ? 0 : off)) % 1) || 0.0001, l));
    g.beginPath(); pts.forEach((v, j) => g[j ? 'lineTo' : 'moveTo'](x + j / n * w, Y(v * d))); g.strokeStyle = color; g.lineWidth = 1.6; g.stroke(); }
  if (now) dot(g, random ? x + w - 4 : x + now.at * w, Y(clamp(now.v, -1, 1)));
}
const phaseOf = (k, l) => ((l.phase + k * st().spread) % 360) / 360;
const sent = l => l.to.some(t => t.dst && t.amt);
function lfoCards(card, v, k, color) {
  const M = root.S88, i = lab.sel[k], l = v.lfo[i];
  const tabs = el(card, 'div', 'dl-lfos');
  v.lfo.forEach((q, n) => { const b = el(tabs, 'button', 'dl-lfo' + (n === i ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-label', 'LFO ' + (n + 1)); b.setAttribute('aria-pressed', n === i); el(b, 'span', '', 'LFO ' + (n + 1)); const c = el(b, 'canvas');
    b.onclick = () => { lab.sel[k] = n; draw(); };
    lab.paint.push(() => { const f = fit(c); if (!f) return; f.g.fillStyle = '#FFF'; f.g.fillRect(0, 0, f.w, f.h); lfoPicture(f.g, 3, 0, f.w - 6, f.h, k, n, sent(q) ? color : '#A8A498'); }); });
  const kinds = el(card, 'div', 'dl-two');
  menu(kinds, 'LFO shape', M.LFO_SHAPES.map((n, q) => [q, n]).filter(([q]) => q !== 11), l.shape, q => { l.shape = +q; push(); draw(); });
  menu(kinds, 'LFO time', M.LFO_DIVS.map((n, q) => [q, q ? n : 'FREE']), l.div, q => { l.div = +q; push(); draw(); });
  const LOW = D.SLOWEST, last = M.LFO_DIVS.length - 1;
  if (l.shape === 13) { // CUBE: a wave set's frame is the shape, where it stands
    menu(card, 'LFO cube', D.CUBES.map(n => [n, n]), l.table, n => { l.table = n; push(); draw(); });
    const xyz = el(card, 'div', 'dl-three'); [['X', 'pos'], ['Y', 'posY'], ['Z', 'posZ']].forEach(([n, key]) => slider(xyz, n, l, key, 0, 127, q => pct(q / 1.27), { def: 0, color }));
  }
  const three = el(card, 'div', 'dl-two');
  if (l.div) slider(three, 'TIME', l, 'div', 1, last, q => M.LFO_DIVS[Math.round(q)], { def: 14, color, done: () => { const m = card.querySelector('[aria-label="LFO time"]'); if (m) m.value = String(l.div); } });
  else slider(three, 'RATE', l, 'rate', LOW, D.FASTEST, q => D.lfoTime({ rate: q, div: 0 }), { def: 20, color });
  slider(three, 'DEPTH', l, 'depth', 0, 100, pct, { def: 100, color }); slider(three, 'PHASE', l, 'phase', 0, 360, q => Math.round(q) + '°', { step: 5, def: 0, color });
  button(three, 'COPY TO ALL', 't-blue', false, () => { D.copyLfo(st(), k, i, seen() && seen().status && seen().status.lfoNow); push(); draw(); }).title = 'LFO ' + (i + 1) + ' of every voice becomes this one';
  const places = D.places(v, i), free = l.to.findIndex(t => !t.dst);
  l.to.forEach((t, q) => { // its sends: each place, and one row more
    if (!t.dst && q !== free) return;
    const row = el(card, 'div', 'dl-send'), list = [['', t.dst ? 'OFF' : 'SEND TO']].concat(places); if (t.dst && !places.some(([id]) => id === t.dst)) list.push([t.dst, (D.place(t.dst) || { name: t.dst }).name]);
    menu(row, 'Send ' + (q + 1), list, t.dst, d => { t.dst = d; t.amt = d ? t.amt || 40 : 0; push(); draw(); });
    if (t.dst) slider(row, 'AMOUNT', t, 'amt', -100, 100, () => D.amount(t), { def: 0, color });
  });
}

// ============================================================================ a voice
// the wave where the voice stands in its cube, two cycles; where it moves, the wave as it is now
const wavePane = v => (g, w, h, at, now) => {
  const M = root.S88, draw = (p, ink, thick) => { g.beginPath(); for (let i = 0; i <= w - 12; ++i) { const y = M.cubeAt(v.cube, p[0] * 127, p[1] * 127, (i / (w - 12) * 2) % 1, p[2] * 127); g[i ? 'lineTo' : 'moveTo'](6 + i, h / 2 - y * h * 0.38); } g.strokeStyle = ink; g.lineWidth = thick; g.stroke(); };
  g.strokeStyle = '#D4D1C7'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  if (now !== at) draw(at, '#B8B4A8', 1.2);
  draw(now, '#111', 2);
};
// what the delay and the filter bring out: the loop's response, 30 Hz to 12 kHz
const loopPane = (v, k, color) => (g, w, h, at, now) => {
  const by = (x, id) => clamp(x / 100 + swing(k, id), 0, 1), tune = clamp(v.tune + swing(k, 'TUNE') * 48, -24, 24);
  const f0 = D.pitch(st(), v).hz * Math.pow(2, tune / 12), a = 1 - Math.exp(-2 * Math.PI * 200 * Math.pow(2, 5.907 * by(v.tone, 'TONE')) / 48000), fc = 60 * Math.pow(2, 6.644 * by(v.cutoff, 'CUT')), amt = now[1] * 1.15, ring = now[2] * 1.6;
  g.strokeStyle = '#D4D1C7'; g.lineWidth = 1; g.beginPath(); for (const hz of [100, 1000, 10000]) { const x = Math.log(hz / 30) / Math.log(400) * w; g.moveTo(x, 0); g.lineTo(x, h); } g.moveTo(0, h * 0.72); g.lineTo(w, h * 0.72); g.stroke();
  g.beginPath();
  for (let i = 0; i <= w * 2; ++i) {
    const hz = 30 * Math.pow(400, i / (w * 2)), om = 2 * Math.PI * hz / 48000, dr = 1 - (1 - a) * Math.cos(om), di = (1 - a) * Math.sin(om), dd = dr * dr + di * di, lr = a * dr / dd, li = -a * di / dd;
    const lag = (1 - a) / a, ph = -om * Math.max(2, 48000 / f0 - lag), cr = Math.cos(ph), ci = Math.sin(ph), x = hz / fc - fc / hz, q = x / 0.12, bd = 1 + q * q;
    const re = 1 - amt * (lr * cr - li * ci) - ring / bd, im = -amt * (lr * ci + li * cr) + ring * q / bd, db = clamp(-10 * Math.log10(re * re + im * im + 1e-3), -12, 27);
    g[i ? 'lineTo' : 'moveTo'](i / 2, h * 0.72 - db * h * 0.024);
  }
  g.strokeStyle = color; g.lineWidth = 1.8; g.stroke();
  g.font = '800 9px ' + FONT; g.fillStyle = '#6E6A5F'; g.fillText('100', Math.log(100 / 30) / Math.log(400) * w + 2, h - 4); g.fillText('1k', Math.log(1000 / 30) / Math.log(400) * w + 2, h - 4);
};
function insertSlot(card, v, i, color) {
  const M = root.S88, x = v.ins[i], type = M.INSERT_TYPES.find(t => t.name === x.type) || M.INSERT_TYPES[0], box = el(card, 'div', 'dl-ins'), top = el(box, 'div', 'dl-row');
  menu(top, 'Insert ' + (i + 1), M.INSERT_TYPES.filter(t => t.name !== 'USER' && t.name !== 'VOCODER').map(t => [t.name, t.name === 'OFF' ? 'INSERT ' + (i + 1) : t.name]), x.type, name => {
    const t = M.INSERT_TYPES.find(q => q.name === name); v.ins[i] = D.slot({ type: name, mix: t.mix ?? 100, p: t.params.map(q => q.def) }); push(); draw(); });
  if (x.type === 'OFF') return;
  const on = button(top, x.on ? 'ON' : 'BYPASSED', x.on ? 't-green' : '', x.on, () => { x.on = x.on ? 0 : 1; push(); draw(); }); on.setAttribute('aria-pressed', !!x.on);
  if (Array.isArray(type.modes)) menu(top, 'Mode', type.modes.map((n, k) => [k, n]), x.mode, m => { x.mode = +m; push(); });
  const show = (p, val) => p.list ? p.list[clamp(Math.round(val), 0, p.list.length - 1)] : Math.round(val);
  const row = el(box, 'div', 'dl-two');
  type.params.forEach((p, k) => slider(row, p.label, x.p, k, p.min, p.max, q => String(show(p, q)), { def: p.def, color }));
  slider(row, 'MIX', x, 'mix', 0, 100, pct, { def: type.mix ?? 100, color });
}
function voiceCard(parent, k) {
  const s = st(), v = s.voices[k], color = COLORS[k], card = el(parent, 'section', 'raw-card dl-voice'), nextName = 'TO ' + ((k + 1) % 4 + 1);
  card.setAttribute('aria-label', 'Voice ' + (k + 1)); card.style.setProperty('--dl', color); card.style.setProperty('--dl-ink', ON[k]);
  const top = el(card, 'div', 'dl-row dl-head'); el(top, 'span', 'dl-num', k + 1); const pitch = el(top, 'span', 'dl-pitch'), meter = el(el(top, 'span', 'dl-meter'), 'i');
  const label = () => { const p = D.pitch(s, v), n = D.noteName(p.hz); pitch.textContent = n.name + ' ' + p.hz.toFixed(1) + ' Hz'; };
  label(); lab.labels.push(label); lab.meters.push(meter);
  const mute = button(top, 'MUTE', 't-red', v.mute, () => { v.mute = v.mute ? 0 : 1; push(); draw(); }), solo = button(top, 'SOLO', 't-amber', v.solo, () => { v.solo = v.solo ? 0 : 1; push(); draw(); });
  mute.setAttribute('aria-pressed', !!v.mute); solo.setAttribute('aria-pressed', !!v.solo);
  menu(card, 'Wave cube', D.CUBES.map(n => [n, n]), v.cube, n => { v.cube = n; push(); draw(); });
  cube(card, { label: 'Wave', axes: ['X', 'Y', 'Z'], color, get: () => [v.x / 127, v.y / 127, v.z / 127], set: n => { [v.x, v.y, v.z] = n.map(q => q * 127); },
    live: () => { const p = seen() && seen().status && seen().status.tablePos && seen().status.tablePos[k]; return p ? p.map(q => q / 127) : null; }, pane: wavePane(v) });
  const a = el(card, 'div', 'dl-two');
  slider(a, 'RATIO', v, 'ratio', 0, D.RATIOS.length - 1, i => D.RATIOS[i][0], { def: 4, color, done: labels });
  slider(a, 'FINE', v, 'fine', -50, 50, q => signed(q, 'ct'), { step: 0.5, def: 0, color, spread: false, done: labels });
  slider(a, 'LEVEL', v, 'level', 0, 100, pct, { def: 80, color });
  slider(a, 'PAN', v, 'pan', -100, 100, q => q ? (q < 0 ? 'L' : 'R') + Math.abs(q) : 'C', { def: 0, color });
  slider(a, 'NOISE', v, 'noise', 0, 100, pct, { def: 0, color }).classList.add('dl-wide');
  lfoCards(fold(card, 'LFOS', 'lfo', String(v.lfo.filter(sent).length)), v, k, color);
  const fb = fold(card, 'FEEDBACK', 'fb');
  const three = () => [v.fbPitch / 100, v.fbDelay / 100, v.fbFilter / 100], live = swung(k, ['FBP', 'FBD', 'FBF'], three);
  plot(fb, 'What the feedback brings out, 30 Hz to 12 kHz', loopPane(v, k, color), () => { const at = three(); return [at, live() || at]; });
  const hz = q => root.S88HwControls.formatValue(q, { unit: 'Hz' });
  knobs(fb, color, [['PITCH', v, 'fbPitch', 0, 100, pct, 0], ['DELAY', v, 'fbDelay', 0, 100, pct, 0], ['FILTER', v, 'fbFilter', 0, 100, pct, 0]]);
  knobs(fb, color, [
    ['TUNE', v, 'tune', -24, 24, q => signed(q, 'st'), 0],
    ['TONE', v, 'tone', 0, 100, q => hz(200 * Math.pow(2, 5.907 * q / 100)), 60],
    ['CUTOFF', v, 'cutoff', 0, 100, q => hz(60 * Math.pow(2, 6.644 * q / 100)), 50],
    [nextName, v, 'next', 0, 100, pct, 0, { accent: COLORS[(k + 1) % 4] }],
  ]);
  const b = el(fb, 'div', 'dl-two');
  menu(b, 'How it goes into the next voice', D.NEXT_MODES.map(([n], i) => [i, nextName + ': ' + n]), v.nextMode, m => { v.nextMode = +m; push(); }).classList.add('dl-wide');
  const ins = fold(card, 'INSERTS', 'ins', v.ins.map(x => x.type).filter(t => t !== 'OFF').join(', '));
  insertSlot(ins, v, 0, color); insertSlot(ins, v, 1, color);
}
function bank(parent) {
  const s = st(), card = el(parent, 'section', 'raw-card'); el(card, 'div', 'raw-card-title', 'FILTER BANK');
  const hundred = key => ({ get v() { return s[key] * 100; }, set v(x) { s[key] = x / 100; } });
  const face = el(card, 'div', 'dl-bank');
  knobs(face, '', D.BANDS.map((hz, i) => [hz < 1000 ? hz + '' : hz / 1000 + 'k', { get v() { return s.bands[i] * 100; }, set v(x) { s.bands[i] = x / 100; } }, 'v', 0, 100, pct, 50, { name: hz + ' Hz', length: 112 }]), 'renderSliderHtml', 'dl-bands');
  knobs(face, '', [['DRIVE', hundred('drive'), 'v', 0, 100, pct, 0], ['SPACE', hundred('space'), 'v', 0, 100, pct, 50], ['LEVEL', s, 'level', 0, 100, pct, 80, { size: 'lg' }]]);
}

// ============================================================================ what the settings will sound like
// The four voices worked out, not heard: the harmonics of each one's wave where it stands in its cube, at its level, through
// the bank of bands. What the feedback, the inserts and the hall add is not in it.
const bandAt = (s, hz) => { const B = D.BANDS; if (hz <= B[0]) return s.bands[0]; for (let i = 1; i < B.length; ++i) if (hz <= B[i]) { const u = Math.log(hz / B[i - 1]) / Math.log(B[i] / B[i - 1]); return s.bands[i - 1] * (1 - u) + s.bands[i] * u; } return s.bands[11] * Math.pow(B[11] / hz, 0.7); };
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
  const s = st(), key = JSON.stringify([s.root, s.oct, s.bands, s.spread, s.voices, bpm(), root.S88.TABLE_ROM.length]);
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
const swell = (k, ago) => st().voices[k].lfo.reduce((a, l) => a + l.to.reduce((b, t) => b + (t.dst === 'LEVEL' || t.dst === 'X' ? t.amt / 100 : 0), 0) * lfoThen(k, l, ago), 0);
const lfoThen = (k, l, ago) => (D.RANDOM.includes(l.shape) ? 0 : root.S88.lfoShapeAt(l.shape, (((phaseOf(k, l) - ago / D.lfoSecs(l, bpm())) % 1) + 1) % 1 || 0.0001, l) * l.depth / 100);
// a program's picture: its harmonics from low to high, each in its voice's colour
const programs = new Map();
function programArt(id) { return (g, w, h) => {
  const key = id + root.S88.TABLE_ROM.length; if (!programs.has(key)) programs.set(key, harmonics(D.preset(id)));
  const list = programs.get(key), most = Math.max(...list.map(p => p.a), 1e-6); g.fillStyle = '#FFF'; g.fillRect(0, 0, w, h);
  for (const p of [...list].sort((a, b) => b.a - a.a)) { const x = 5 + Math.log(p.hz / 30) / Math.log(300) * (w - 10), y = clamp(1 + 20 * Math.log10(p.a / most) / 44, 0, 1) * (h - 7); if (x < 3 || y < 1) continue; g.fillStyle = COLORS[p.k]; g.fillRect(x - 1, h - y, 2.5, y); }
}; }

// ============================================================================ the pictures
const HEAT = (() => { const stops = [[11, 16, 20], [24, 44, 92], [29, 91, 255], [255, 184, 0], [255, 250, 235]]; return Array.from({ length: 256 }, (_, i) => { const u = i / 255 * 4, k = Math.min(3, Math.floor(u)), f = u - k; return stops[k].map((c, j) => Math.round(c + (stops[k + 1][j] - c) * f)); }); })();
const LOW = 20, SPAN = Math.log(1000); // (20 Hz to 20 kHz)
function rollStill(p, r, W, H) { // the last ten seconds as they would have been: each harmonic a line, swelling as its voice's LFOs have it
  const key = r.key + W + 'x' + H; if (p.key === key) return; p.key = key;
  if (!p.mem || p.mem.width !== W || p.mem.height !== H) { p.mem = document.createElement('canvas'); p.mem.width = W; p.mem.height = H; }
  const m = p.mem.getContext('2d'); m.fillStyle = '#0B1014'; m.fillRect(0, 0, W, H);
  r.rows.forEach((row, k) => { for (let x = 0; x < W; x += 3) { const up = swell(k, (W - x) / 20) * 14; for (const [hz, db] of row) { const c = HEAT[clamp(Math.round((db + up + 98) * 3.6), 0, 255)], y = H * (1 - Math.log(hz / LOW) / SPAN); if (y > 0) { m.fillStyle = `rgb(${c})`; m.fillRect(x, Math.round(y) - 1, 3, 2); } } } });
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
  f.g.drawImage(p.mem, 0, 0, f.w, f.h); f.g.font = '700 9px ' + FONT; f.g.fillStyle = '#D8E3EC'; f.g.textBaseline = 'middle';
  for (const hz of [100, 1000, 10000]) f.g.fillText(hz < 1000 ? hz + '' : hz / 1000 + 'k', 3, f.h * (1 - Math.log(hz / LOW) / SPAN));
}
function partials(p, r, pal) { // the strongest partials: the note each is nearest, how far off, in the colour of the voice it belongs to
  const f = fit(p.cvs); if (!f) return; const { g, w, h } = f; g.fillStyle = pal.bg; g.fillRect(0, 0, w, h); if (!r) return;
  const n = Math.max(3, Math.floor(h / 15)), list = D.partials(r.db, r.ac.sampleRate / r.whole.fftSize, n), s = st(), row = h / n;
  const f0 = s.voices.map(v => D.heard(s, v) && v.level > 0 ? D.pitch(s, v).hz : 0);
  g.font = '700 10px ' + FONT; g.textBaseline = 'middle';
  list.reverse().forEach((q, i) => {
    let who = -1, near = 30; f0.forEach((z, k) => { if (!z) return; const m = Math.max(1, Math.round(q.hz / z)); if (m > 24) return; const c = Math.abs(1200 * Math.log2(q.hz / (m * z))) + m * 0.4; if (c < near) { near = c; who = k; } });
    const y = i * row, name = D.noteName(q.hz); g.fillStyle = who < 0 ? pal.muted : COLORS[who]; g.globalAlpha = 0.35; g.fillRect(0, y + 1, w * clamp((q.db + 80) / 70, 0.02, 1), row - 2); g.globalAlpha = 1; g.fillRect(0, y + 1, 3, row - 2);
    g.fillStyle = pal.text; g.textAlign = 'left'; g.fillText(name.name, 8, y + row / 2); g.fillText(signed(name.cents), 38, y + row / 2); g.textAlign = 'right'; g.fillText(q.hz.toFixed(1), w - 4, y + row / 2); g.textAlign = 'left';
  });
}
function beating(p, r, pal, t) { // each pair of voices: how fast they beat, as the swell it makes
  const f = fit(p.cvs); if (!f) return; const { g, w, h } = f; g.fillStyle = pal.bg; g.fillRect(0, 0, w, h);
  const s = st(), pairs = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], row = h / 6; g.font = '700 10px ' + FONT; g.textBaseline = 'middle';
  pairs.forEach(([a, b], i) => {
    const y = i * row + row / 2, on = [a, b].every(k => D.heard(s, s.voices[k]) && s.voices[k].level > 0), z = on && D.beats(D.pitch(s, s.voices[a]).hz, D.pitch(s, s.voices[b]).hz);
    g.fillStyle = COLORS[a]; g.fillRect(4, y - 5, 5, 10); g.fillStyle = COLORS[b]; g.fillRect(10, y - 5, 5, 10); g.fillStyle = z ? pal.text : pal.muted; g.fillText((a + 1) + '·' + (b + 1), 20, y); g.textAlign = 'right'; g.fillText(z ? z.hz.toFixed(2) + ' Hz' : '—', w - 4, y); g.textAlign = 'left';
    const x0 = 46, x1 = w - 62; if (!z || x1 - x0 < 20) return;
    g.fillStyle = COLORS[a]; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(x0, y); for (const d of [1, -1]) for (let j = 0; j <= 60; ++j) { const u = d > 0 ? j / 60 : 1 - j / 60, e = Math.abs(Math.cos(Math.PI * z.hz * ((r ? t : 0) - (1 - u) * 4))); g.lineTo(x0 + u * (x1 - x0), y - d * e * row * 0.36); } g.fill(); g.globalAlpha = 1;
  });
}
function motion(p, pal) { // every LFO of the four voices, the last half minute (nothing sounding: as it would have been)
  const f = fit(p.cvs); if (!f) return; const { g, w, h } = f, cw = w / 4, rh = h / 4; g.fillStyle = pal.bg; g.fillRect(0, 0, w, h); g.font = '700 9px ' + FONT; g.textBaseline = 'middle';
  st().voices.forEach((v, k) => { g.strokeStyle = '#D4D1C7'; g.lineWidth = 1; if (k) { g.beginPath(); g.moveTo(k * cw, 0); g.lineTo(k * cw, h); g.stroke(); }
    v.lfo.forEach((l, i) => { const y = i * rh, x = k * cw + 14, on = sent(l), ink = on ? COLORS[k] : '#C9C5B9', now = lfoNow(k, i); g.fillStyle = on ? pal.text : pal.muted; g.fillText(String(i + 1), k * cw + 5, y + rh / 2); if (lab.run) trace(g, k, i, x, y, cw - 24, rh, ink);
      else { const n = Math.round((cw - 24) / 2), pts = D.RANDOM.includes(l.shape) ? root.S88.lfoPicture(l, clamp(LONG / D.lfoSecs(l, bpm()), 0.5, 60), n).map(q => q * l.depth / 100) : Array.from({ length: n + 1 }, (_, j) => lfoThen(k, l, LONG * (1 - j / n)));
        g.beginPath(); pts.forEach((q, j) => g[j ? 'lineTo' : 'moveTo'](x + j / (pts.length - 1) * (cw - 24), y + rh / 2 - q * rh * 0.42)); g.strokeStyle = ink; g.lineWidth = 1.6; g.stroke(); }
      if (now) dot(g, x + cw - 24, y + rh / 2 - clamp(now.v, -1, 1) * rh * 0.42); }); });
}
function pictures(parent) {
  const row = (to) => el(to, 'div', 'dl-pics'), pic = (to, name, cls, says) => { const b = el(to, 'figure', 'dl-pic ' + cls), cvs = el(b, 'canvas'); el(b, 'figcaption', '', name); cvs.setAttribute('role', 'img'); cvs.setAttribute('aria-label', says); return { cvs }; };
  const top = row(parent), rest = el(parent, 'details', 'k-more'); rest.open = !!lab.open.pics; rest.addEventListener('toggle', () => { lab.open.pics = rest.open; lab.fresh = true; });
  el(rest, 'summary', 'k-more-sum', 'MORE PICTURES'); const low = row(el(rest, 'div', 'k-more-body'));
  lab.pics = { spec: pic(top, 'SPECTRUM', 'w5', 'Spectrum: how loud each frequency is'), wave: pic(top, 'WAVEFORM', 'w4', 'Waveform'), beat: pic(top, 'BEATING', 'w3', 'How fast each pair of voices beats'),
    roll: pic(low, 'SPECTROGRAM', 'w5', 'Spectrogram: the frequencies over the last seconds'), xy: pic(low, 'STEREO', 'w3', 'Stereo picture, left against right'), part: pic(low, 'PARTIALS', 'w4', 'The strongest partials and the note each is nearest'), lfos: pic(low, 'LFOS, 30 S', 'w12', 'The LFOs of the four voices over half a minute') };
}
let last = 0, slow = 0, settle = 0;
function frame(t) {
  lab.raf = root.requestAnimationFrame(frame);
  if (!lab.box || !lab.box.isConnected || t - last < 30) return; last = t; if (lab.hosted && !lab.tap) lab.tap = listen();
  const live = seen(), r = live || still(), p = lab.pics, S = lab.scope || (lab.scope = root.S88Scope.make(16384)), pal = S.getPalette(), due = t - slow >= 50;
  if (live) {
    r.left.getFloatTimeDomainData(r.l); r.right.getFloatTimeDomainData(r.r); for (let i = 0; i < r.l.length; ++i) r.mono[i] = (r.l[i] + r.r[i]) / 2;
    if (due) { r.whole.getFloatFrequencyData(r.db); for (let i = 0; i < r.db.length; ++i) r.bins[i] = clamp((r.db[i] + 100) * 2.9, 0, 255); }
  }
  // (nothing sounding: drawn when a setting moves, and a few times after for the scope's own smoothing)
  const size = p.spec.cvs.clientWidth + 'x' + p.xy.cvs.clientWidth; if (live || lab.shown !== r.key + size || lab.fresh) { lab.shown = live ? '' : r.key + size; lab.fresh = false; settle = 24; }
  if (live || settle-- > 0) {
    const data = { mono: r.mono, l: r.l, r: r.r, bins: r.bins, sampleRate: r.ac.sampleRate }, info = S.analyzeFrame(data, 120, { nowMs: t }), shown = q => q.cvs.clientWidth > 0;
    S.render(p.wave.cvs, data, { mode: 'wave', info }); if (shown(p.xy)) S.render(p.xy.cvs, data, { mode: 'xy', info });
    if (due) { slow = t; S.render(p.spec.cvs, data, { mode: 'spec', info }); scroll(p.roll, r, t); partials(p.part, r, pal); }
    beating(p.beat, live, pal, t / 1000); motion(p.lfos, pal);
  }
  remember(t);
  if (live && live.bpm !== bpm()) push(); // (the song's tempo moved: the synced LFOs and inserts go with it)
  for (const f of lab.paint) f();
  const m = live && live.status && live.status.meters; lab.meters.forEach((e, k) => { e.style.width = pct(m ? clamp(Math.sqrt(m[k] || 0) * 110, 0, 100) : 0); });
}

// ============================================================================ the page
function labels() { for (const f of lab.labels) f(); }
function head() { // the top line as things stand (its buttons stay, so the keyboard stays on them)
  const h = lab.top; if (!h || !h.isConnected) return; const on = !!lab.run;
  h.play.set(lab.busy ? 'STARTING' : on ? 'STOP DRONE' : lab.hosted ? 'HEAR IT ALONE' : 'PLAY DRONE', on || lab.busy ? 'stop' : 'play', on);
  h.say.textContent = lab.say || (on ? '' : 'The pictures are worked out from the settings.'); h.asSong.hidden = !lab.full || !!lab.hosted;
}
function draw() {
  const box = lab.box, s = st(); if (!box) return;
  const focus = document.activeElement && box.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null, card = focus && document.activeElement.closest('.dl-voice');
  box.textContent = ''; lab.paint = []; lab.labels = []; lab.meters = []; lab.fresh = true;
  const wrap = el(box, 'div', 'lab dl'), top = lab.top = L.bar(); wrap.append(top);
  top.play = L.button('PLAY DRONE', () => (lab.run || lab.busy ? stop() : start()), { main: true });
  top.asSong = L.button('OPEN AS A NEW SONG', asSong); top.say = el(null, 'span', 'lab-say'); top.say.setAttribute('role', 'status');
  top.append(top.play, ...(lab.hosted ? [] : [L.button('KEEP IN SONG', keep, { icon: 'down', title: 'Adds the four voices to the song as tracks' })]), top.asSong, top.say); head();
  const set = el(wrap, 'div', 'dl-set'), tune = el(null, 'div', 'dl-tune');
  const pick = L.picker('Program', D.PRESETS.map(p => ({ id: p.id, name: p.name, paint: programArt(p.id) })), s.preset, id => { lab.state = D.preset(id); push(); redraw('Program'); }, { cls: 'three' });
  const progs = L.group('Program', pick); progs.classList.add('full'); set.append(progs, tune);
  const moved = () => { push(); labels(); };
  tune.append(L.group('Note', L.piano('Note', s.root, i => { st().root = i; moved(); })), L.group('Octave', L.seg('Octave', [1, 2, 3, 4].map(o => [o, String(o)]), s.oct, o => { st().oct = o; moved(); })));
  pictures(wrap);
  const four = el(wrap, 'div', 'dl-voices'); for (let k = 0; k < 4; ++k) voiceCard(four, k);
  slider(el(wrap, 'div', 'dl-spread'), 'LFO PHASE, VOICE TO VOICE', s, 'spread', 0, 180, q => Math.round(q) + '°', { step: 5, def: 0 });
  bank(wrap);
  if (focus) { const name = card && card.getAttribute('aria-label'), at = name ? box.querySelector(`[aria-label="${name}"]`) : box, back = at && [...at.querySelectorAll('[aria-label]')].find(x => x.getAttribute('aria-label') === focus); if (back) back.focus({ preventScroll: true }); }
}
// the page made again, the keyboard left on the choice it made in a group
function redraw(name) { const at = document.activeElement, had = at && lab.box && lab.box.contains(at) && at.closest('[role=radiogroup]'); draw(); const on = had && lab.box.querySelector(`[role=radiogroup][aria-label="${name}"] [aria-checked=true]`); if (on) on.focus({ preventScroll: true }); }
/** (host.hosted: it is a track's instrument, ui/host-window.js, and its state is the song's: { state(), changed(state) }) */
function mount(container, host) {
  const hosted = (host && host.hosted) || null; if (hosted && !lab.hosted) lab.own = lab.state; if (hosted) lab.state = hosted.state(); else if (lab.hosted) lab.state = lab.own; lab.hosted = hosted; deaf();
  lab.box = container; lab.host = host || null; draw();
  const M = root.S88;
  if (!M.TABLE_ROM.some(x => x.name === 'VOWEL CUBE') && !lab.tables) lab.tables = M.loadTables().then(() => { if (lab.box === container && container.isConnected) draw(); }, () => { lab.tables = null; }); // (the waves the cubes show)
  if (!lab.raf) lab.raf = root.requestAnimationFrame(frame);
  if (!lab.timer) lab.timer = root.setInterval(() => { if (lab.box && !lab.box.isConnected && ++lab.gone > 2) unmount(); else if (lab.box && lab.box.isConnected) lab.gone = 0; }, 200); // (the page left without a word: silent)
}
function unmount() { stop(); deaf(); root.cancelAnimationFrame(lab.raf); root.clearInterval(lab.timer); lab.raf = lab.timer = 0; lab.box = lab.top = null; lab.say = ''; lab.full = false; if (lab.hosted) { lab.state = lab.own; lab.hosted = null; } }
/** the song's state moved under the page (an undo) */
function refresh() { if (!lab.hosted || !lab.box) return; const h = lab.hosted; lab.state = h.state(); lab.hosted = null; push(); lab.hosted = h; draw(); }
root.S88DroneLab = { mount, refresh, stop: unmount, runtime: lab };
})(typeof window !== 'undefined' ? window : globalThis);
