// WHAT MOVES A SOUND, ALONG THE SONG (the DAW page and the surface; docs/SURFACE.md, "Movement"): the lines drawn over it and the waves that
// move its settings, under its notes and on the same bars. Far off they are a strip. Nearer, the strip grows until its lanes fill
// the window and the notes shrink to a guide along the top; the bars stay where they are, so time never jumps.
// Defines window.S88DawMoves: a function of the page's helpers (g).
(function () {
'use strict';
const msg = window.S88L10n.t;
const M = window.S88, O = window.S88Ops, P = window.S88Plain, Sch = window.S88Schema, { h, icon, menu } = P, S = () => M.song, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const SRC = [2, 3, 12, 13], BEATS = [1, 1 / 8, 1 / 6, 1 / 4, 3 / 8, 1 / 3, 1 / 2, 3 / 4, 2 / 3, 1, 1.5, 4 / 3, 2, 3, 4, 8, 12, 16, 32, 64, 128];
/** what a wave can be put on here, by the names people use, and how far to begin with */
const CAN = window.S88L10n.table(() => ([
  [msg('moves-can-bright'), 'CUTOFF', 20],
  [msg('moves-can-pitch'), 'PITCH', 0.3],
  [msg('moves-can-loudness'), 'VOICE VOLUME', 20],
  [msg('moves-can-place'), 'VOICE PAN', 30],
  [msg('moves-can-edge'), 'RESONANCE', 20],
  [msg('moves-can-drive'), 'DRIVE', 20],
  [msg('moves-can-through-the-cube-x'), 'TABLE X', 30],
  [msg('moves-can-through-the-cube-y'), 'TABLE Y', 30],
  [msg('moves-can-through-the-cube-z'), 'TABLE Z', 30],
  [msg('moves-can-pulse-width'), 'PULSE WIDTH', 20]
]));

window.S88DawMoves = g => {
const { nice, color, edit } = g, C = window.S88C, sayDst = d => { const v = /^VID (\d+) (.+)$/.exec(String(d)); return v ? msg('moves-video', { index: v[1], setting: nice(v[2]).toLowerCase() }) : (CAN.find(c => c[1] === d) || [])[0] || nice(String(d)).replace(/^Lfo (\d)/i, (_, n) => msg('moving-wave', { index: +n })); };
/** a sound's lanes: {kind: 'line', l} or {kind: 'wave', i, on: what it moves}. A wave that moves nothing is not one */
let laneSong = null; const laneCache = new Map(); // (kept while the song is the same one: every change makes another)
function lanes(t) {
  if (laneSong !== S()) {
    laneSong = S();
    laneCache.clear();
  }
  if (laneCache.has(t)) return laneCache.get(t);
  const p = S().tracks[t].patch || {};
  // (a track that plays another's instrument: its lines move nothing meanwhile, and its own waves are not made)
  const midi = g.TR.midiInto(t) >= 0;
  const out = g.X.own(t).map(l => ({ kind: 'line', l,
    name: g.X.sayLane(l), off: midi || l.on === 0 || l.on === false }));
  if (!midi && S().tracks[t].mode !== 3 && S().tracks[t].mode !== 4) (p.lfo || []).forEach((l, i) => { const on = (p.mod || []).filter(r => r.src === SRC[i] && M.destId(r.dst) !== 'OFF').map(r => sayDst(r.dst)); if (on.length) out.push({ kind: 'wave', i, on, name: on.join(', ') }); }); laneCache.set(t, out); return out; }
const noise = (n, k) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }, STEP = [-1, 0.33, -0.33, 1, 0, -0.66, 0.66, -0.2];
/** a wave at a place in its cycles, -1 to 1: the engine's shapes (Synth.cpp, lfoValue). What is random there is random here too, not the same */
function shape(l, c) { const n = Math.floor(c), p = c - n, st = l.steps || []; let y;
  switch (l.shape) { case 1: y = p < 0.5 ? 4 * p - 1 : 3 - 4 * p; break; case 2: y = 2 * p - 1; break; case 3: y = 1 - 2 * p; break; case 4: y = p < 0.5 ? 1 : -1; break; case 5: y = p < 51 / 256 ? 1 : -1; break; case 6: case 12: y = noise(n, l.shape); break; case 7: { const s = p * p * (3 - 2 * p), a = noise(n, 7); y = a + (noise(n + 1, 7) - a) * s; break; }
    case 8: y = STEP[Math.min(7, Math.floor(p * 8))]; break; case 9: y = Math.abs(Math.sin(Math.PI * p)) * 2 - 1; break; case 10: y = (Math.exp(p * 4) - 1) / (Math.exp(4) - 1) * 2 - 1; break; case 11: y = st.length ? st[Math.min(st.length - 1, Math.floor(p * st.length))] / 100 : Math.sin(p * 6.2832); break; default: y = Math.sin(p * 6.2832); }
  return l.uni ? (y + 1) / 2 : y; }
const turns = l => l.div ? 4 / BEATS[l.div] : 0.02 * 2 ** (clamp(l.rate, -64, 127) / 127 * 12) * 240 / S().bpm; // (cycles a bar)
let kept = new Map();
/** the bars at which a sound's notes start: a wave that starts with each note starts there */
function starts(t) { const tr = S().tracks[t], k = kept.get(t); if (k && g.tick != null && k.tick === g.tick) return k.v; const v = new Set([0]); S().sections.forEach((q, i) => { const p = g.patAt(i, t); if (p < 0) return; const pat = tr.patterns[p], per = g.perBar(tr), from = g.secStart(i), len = g.secBars(q); for (let b = 0; b < len; b += pat.len / per) for (const n of pat.notes) if (n.s < pat.len && b + n.s / per < len) v.add(from + b + n.s / per); }); const r = [...v].sort((a, b) => a - b); kept.set(t, { tick: g.tick, v: r }); return r; }
/** a lane drawn on a canvas. X: a bar's place across it, U: how many pixels a bar is */
function trace(c, t, lane, col, x0, U, w, y, ht, bars, thick) {
  const mid = y + ht / 2, a = Math.max(0, x0), b = Math.min(w, x0 + bars * U); if (b <= a) return; c.save(); c.beginPath(); c.rect(a, y, b - a, ht); c.clip(); c.strokeStyle = c.fillStyle = col; c.lineWidth = thick; c.lineJoin = 'round'; const al = c.globalAlpha * (lane.off ? 0.4 : 1); c.globalAlpha = al;
  if (lane.kind === 'line') { const pts = lane.l.points || [], Y = v => y + 2 + (1 - v) * (ht - 4); c.beginPath(); c.moveTo(a, Y(pts[0] ? pts[0].val : 0.5)); pts.forEach((p, i) => { if (i && pts[i - 1].to === 'HOLD') c.lineTo(x0 + p.bar * U, Y(pts[i - 1].val)); c.lineTo(x0 + p.bar * U, Y(p.val)); }); c.lineTo(b, Y(pts.length ? pts[pts.length - 1].val : 0.5)); c.stroke(); c.lineTo(b, y + ht); c.lineTo(a, y + ht); c.closePath(); c.globalAlpha = al * 0.16; c.fill(); }
  else { const l = S().tracks[t].patch.lfo[lane.i], per = turns(l), amp = (ht / 2 - 3) * (l.depth ?? 100) / 100, px = U / per, from = l.retrig ? starts(t) : [0]; let k = 0;
    const at = bar => { while (k + 1 < from.length && from[k + 1] <= bar) k++; const d = bar - from[k]; return shape(l, d * per) * (l.delay > 0 ? clamp(d * 240000 / S().bpm / l.delay, 0, 1) : 1); };
    if (px < 3) { c.globalAlpha = al * 0.4; c.fillRect(a, l.uni ? mid - amp : mid - amp, b - a, l.uni ? amp : amp * 2); } // (too quick to see from here: how far it goes)
    else { c.beginPath(); const s = Math.min(1.5, Math.max(0.5, px / 24)); for (let x = a; x <= b; x += s) { const v = mid - at((x - x0) / U) * amp; if (x === a) c.moveTo(x, v); else c.lineTo(x, v); } c.stroke(); } }
  c.restore(); }
/** the same line as numbers, for the map: x, y, x, y ... in W by H px for the whole song, or how far it goes, { band: [top, foot] },
 *  where it is too quick to see */
function path(t, lane, w, h) {
  const bars = g.bars(), Y = v => 1 + (1 - v) * (h - 2), out = [];
  if (lane.kind === 'line') {
    const pts = lane.l.points || [];
    out.push(0, Y(pts[0] ? pts[0].val : .5));
    pts.forEach((p, i) => {
      const x = Math.min(1, p.bar / bars) * w;
      if (i && pts[i - 1].to === 'HOLD') out.push(x, Y(pts[i - 1].val));
      out.push(x, Y(p.val));
    });
    out.push(w, Y(pts.length ? pts.at(-1).val : .5));
    return out;
  }
  const l = S().tracks[t].patch.lfo[lane.i], per = turns(l), amp = (l.depth ?? 100) / 100, at = v => Y(l.uni ? v * amp : .5 + v * amp / 2);
  if (w / bars / per < 3) return { band: [at(1), at(l.uni ? 0 : -1)] };
  const from = l.retrig ? starts(t) : [0], step = Math.max(1, w / 900);
  for (let x = 0, k = 0; x <= w; x += step) {
    const bar = x / w * bars;
    while (k + 1 < from.length && from[k + 1] <= bar) k++;
    out.push(x, at(shape(l, (bar - from[k]) * per)));
  }
  return out;
}
/** the strip, from far off. Its lines are drawn each frame, and only what is in sight of them: a picture of them kept would be stretched */
function far(c, it, x, y, iw, ih, w, U) { const l = lanes(it.t); c.fillStyle = `color-mix(in srgb, ${it.c} ${l.length ? 13 : 5}%, ${l.length ? '#fff' : '#e6eaea'})`; c.beginPath(); c.roundRect(x, y, iw, ih, Math.min(ih / 2, 8)); c.fill(); if (ih < 5) return;
  const each = ih / Math.max(1, l.length); l.forEach((ln, i) => trace(c, it.t, ln, it.c, x, U, w, y + i * each + 1, each - 2, g.bars(), Math.min(2, 0.8 + each / 40)));
  if (ih > 20) { c.font = '600 12px "Avenir Next", system-ui, sans-serif'; c.textBaseline = 'middle'; const left = Math.max(x, 0) + 8, words = l.length ? l.map(q => q.name).join(', ') : msg('moves-nothing-moves-yet'), tw = c.measureText(words).width; if (left + tw + 14 < x + iw) { c.fillStyle = 'rgba(255,255,255,.88)'; c.beginPath(); c.roundRect(left, y + ih / 2 - 9, tw + 12, 18, 5); c.fill(); c.fillStyle = '#4d5358'; c.fillText(words, left + 6, y + ih / 2 + 1); } c.textBaseline = 'alphabetic'; } }

// ======================================================================= adding and taking away
const pick = (label, list, now, put, id) => h('select', { class: 'pl-pick', 'aria-label': list === M.MOD_SRCS && now ? label + ', ' + source(list[now]) : label, 'data-k': id, onchange: e => put(e.target.selectedIndex) }, list.map((x, i) => h('option', { selected: i === now, ...(list === M.MOD_SRCS && i && { 'aria-label': source(x) }) }, list === M.MOD_SRCS && i ? window.S88Movers.short(i) : nice(x))));
/** what moves a setting, in the words of the Sound tab (ui/daw-moving.js) */
const source = x => window.S88Moving.source(x);
/** a wave's first controls: its shape, its time, how fast and how far */
function hands(t, i) {
  const D = ['tracks', t, 'patch', 'lfo', i], now = () => S().tracks[t].patch.lfo[i] || {}, l = now(), c = color(t);
  const box = h('div', { class: 'rg-lines mvlines' }), parts = () => ({ ...(!l.div && { rate: g.K(msg('moves-speed'), D.concat('rate'), { min: Math.min(0, l.rate), max: 127, color: c }) }), depth: g.K(msg('moves-amount'), D.concat('depth'), { color: c }) });
  const lay = open => { const made = parts(), wave = window.S88Controls.waved(made, { label: msg('control-wave'), color: c, open, flip: () => lay(!open) }, p => window.S88D.lfoArt(now().shape, now())(p)); box.replaceChildren(wave, ...(open ? Object.values(made) : [])); };
  lay(false);
  const line = (name, el) => h('label', { class: 'fld' }, el, h('b', null, name)), put = (k, name) => v => edit([O.set(D.concat(k), v)], name), at = k => D.concat(k).join('.');
  return [box, h('div', { class: 'rg-lines mvlines mvpick' }, line(msg('moves-shape'), pick(msg('moves-shape'), M.LFO_SHAPES, l.shape, put('shape', 'SHAPE'), at('shape'))),
    line(msg('moves-in-time'), pick(msg('moves-in-time'), M.LFO_DIVS, l.div || 0, put('div', 'IN TIME'), at('div'))))];
}
/** a line drawn as one of the ready shapes, from the song's first bar to its last */
const shapes = (el, l) => menu(el, [{ head: msg('moves-all-through-the-song') }, ...[['RISE', msg('moves-rises')], ['FALL', msg('moves-falls')], ['SWELL', msg('moves-up-and-back')], ['DROP', msg('moves-builds-then-drops')], ['WAVE', msg('moves-two-waves')]].map(([kind, label]) => ({ label, go: () => g.act('auto.preset', { id: l.id, kind }) }))], { label: msg('moves-shape') });
const waveX = (t, q) => h('button', { type: 'button', class: 'pl-b pl-q lane-x', 'data-k': `wavex${t}.${q.i}`, 'aria-label': msg('fxface-remove', { name: q.name }), title: msg('fxface-remove', { name: q.name }), onclick: () => { dropWave(t, q.i); } }, icon('close', 13));
/** a wave as a row of the DAW page */
function row(t, q, W) { const c = h('canvas', { 'aria-hidden': 'true', style: { display: 'block', width: W + 'px', height: '48px' } }), d = Math.min(2, devicePixelRatio || 1); c.width = Math.min(16000, W * d); c.height = 48 * d; const x = c.getContext('2d'); x.scale(c.width / W, d); trace(x, t, q, color(t), 0, W / g.bars(), W, 3, 42, g.bars(), 1.6);
  return { id: 'wave' + q.i, h: 48, head: h('div', { class: 'rh sub' }, h('b', null, P.lfos(q.name)), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('moves-the-wave-on', { name: q.name }), onclick: e => menu(e.currentTarget, [{ head: msg('moves-the-wave-on', { name: q.name }) }, h('div', { class: 'mvpop' }, hands(t, q.i)), '-', ...options(t, q)]) }, icon('more', 15)), waveX(t, q)), row: h('div', { class: 'xrow wv', style: { width: W + 'px', height: '48px' } }, c) }; }
/** a wave's finer settings: where it starts, how late, how round its steps are, and how strongly it moves each thing */
function finer(t, i) {
  const P = ['tracks', t, 'patch'], D = P.concat('lfo', i), p = S().tracks[t].patch, c = color(t), F = Sch.patch.fields.lfo.item.fields;
  const knob = (label, k) => g.K(label, D.concat(k), { min: F[k].min, max: F[k].max, def: F[k].def, color: c, size: 'small' });
  const routes = (p.mod || []).map((r, k) => ({ r, k })).filter(({ r }) => r.src === SRC[i]);
  const strength = ({ r, k }) => g.K(sayDst(r.dst), P.concat('mod', k, 'amt'), { min: -100, max: 100, def: 0, mid: true, color: c, size: 'small' });
  const from = (r, k, f, label) => h('label', { class: 'fld' }, pick(sayDst(r.dst) + ', ' + label, M.MOD_SRCS, r[f] || 0,
    v => edit([O.set(P.concat('mod', k, f), v)], label.toUpperCase()), P.concat('mod', k, f).join('.')), h('b', null, label));
  const toggle = (label, k) => h('div', { class: 'fld' }, h('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': String(!!p.lfo[i][k]), 'aria-label': label,
    'data-k': D.concat(k).join('.'), onclick: e => { const on = !S().tracks[t].patch.lfo[i][k]; e.currentTarget.setAttribute('aria-checked', String(on)); edit([O.set(D.concat(k), on ? 1 : 0)], label.toUpperCase()); } }, h('i')), h('b', null, label));
  return h('div', { class: 'mvpop' }, h('div', { class: 'rg-lines mvlines' }, knob(msg('moves-starts-at'), 'phase'), knob(msg('moves-comes-in'), 'delay'), knob(msg('moves-smooth'), 'glide'), toggle(msg('moves-with-each-note'), 'retrig'), toggle(msg('moves-only-up'), 'uni'),
    M.LFO_SHAPES[p.lfo[i].shape] === 'CUBE' && inCube(D, p.lfo[i], knob), routes.map(q => [strength(q), from(q.r, q.k, 'src', msg('moves-moved-by')), from(q.r, q.k, 'via', msg('moves-held-by'))])));
}
/** a wave read from a cube: which cube, and where in it */
function inCube(D, wave, knob) {
  const bank = window.S88D.tableSets(S()), sets = bank.map(q => q.name), now = Math.max(0, sets.indexOf(wave.table || 'LFO SHAPES'));
  const which = h('label', { class: 'fld' }, pick(msg('moves-which-cube'), sets, now, v => edit([O.set(D.concat('table'), sets[v])], 'CUBE'), D.concat('table').join('.')), h('b', null, msg('moves-which-cube')));
  const dims = bank[now]?.dims;
  return [which, knob(msg('moves-can-through-the-cube-x'), 'pos'), dims?.[1] > 1 && knob(msg('moves-can-through-the-cube-y'), 'posY'), dims?.[2] > 1 && knob(msg('moves-can-through-the-cube-z'), 'posZ')];
}
/** what is moved by other things than a wave or a line: how hard a key is played, which key it is, a wheel. Each is a button
 * that says what moves what, over the lanes; its settings are in its menu, as a wave's are */
function others(t) {
  const tr = S().tracks[t], path = ['tracks', t, 'patch'], c = color(t), F = Sch.patch.fields.mod.item.fields;
  if (tr.mode === 3 || tr.mode === 4) return [];
  const mine = r => r.src && !SRC.includes(r.src) && r.dst !== 'OFF';
  const settings = k => {
    const at = path.concat('mod', k), r = S().tracks[t].patch.mod[k];
    const set = f => v => edit([O.set(at.concat(f), v)], 'WHAT MOVES IT');
    const list = (label, f) => h('label', { class: 'fld' }, pick(label, M.MOD_SRCS, r[f] || 0, set(f), at.concat(f).join('.')), h('b', null, label));
    const amount = g.K(msg('moves-amount'), at.concat('amt'), { min: F.amt.min, max: F.amt.max, def: 0, mid: true, color: c });
    return h('div', { class: 'mvpop' }, h('div', { class: 'kn' }, amount, list(msg('moves-moved-by'), 'src'), list(msg('moves-held-by'), 'via')));
  };
  const remove = k => C.exec('mod.remove', { k }, { label: 'REMOVE WHAT MOVES IT', at: { track: t, pad: null } });
  return (tr.patch.mod || []).map((r, k) => ({ r, k })).filter(q => mine(q.r)).map(({ r, k }) => {
    const name = msg('moves-source-moves', { source: source(M.MOD_SRCS[r.src]), target: sayDst(r.dst) });
    const show = e => menu(e.currentTarget, [{ head: name }, settings(k), '-', { label: msg('app-remove'), bad: true, go: () => remove(k) }]);
    return h('button', { type: 'button', class: 'pl-b', 'data-k': 'mover' + k, 'aria-haspopup': 'menu', onclick: show }, P.lfos(name), h('b', null, String(r.amt)));
  });
}
const options = (t, q) => { return [finer(t, q.i), '-', { label: msg('app-remove'), bad: true, go: () => dropWave(t, q.i) }]; };
function addWave(el, t) { const p = S().tracks[t].patch, lfo = p.lfo || [], mod = p.mod || []; let i = [0, 1, 2, 3].find(k => !mod.some(r => r.src === SRC[k])); const cube = (p.ops || []).some(o => o.type === 'TABLE');
  menu(el, [{ head: msg('moves-a-wave-that-moves') }, ...CAN.filter(c => cube || !/^TABLE/.test(c[1])).map(([label, dst, amt]) => ({ label, off: i == null, go: () => C.exec('mod.wire', { src: SRC[i], dst, amt, lfo: lfo[i] ? {} : Sch.def ? Sch.def(Sch.patch.fields.lfo.item) : { rate: 50, retrig: 1, depth: 100 } }, { label: 'ADD WAVE', at: { track: t, pad: null } }) !== false && g.X.opened(t) }))], { label: msg('moves-add-a-wave') }); }
const dropWave = (t, i) => { const merge = 'wave' + performance.now(); (S().tracks[t].patch.mod || []).forEach((r, k) => { if (r.src === SRC[i]) C.exec('mod.remove', { k }, { label: 'REMOVE WAVE', merge, at: { track: t, pad: null } }); }); };

// ======================================================================= the lanes, grown
/** el: the whole of it; show(p, r): p how far it has grown; r where the notes and the strip lie now; tidy(): drawn afresh */
function grown(root) {
  const headW = () => g.headWide(root), STRIP = 74, el = h('div', { class: 'mv', role: 'group', hidden: true }), back = h('div', { class: 'mvback' }), cv = h('canvas', { 'aria-hidden': 'true' }), top = h('div', { class: 'mvtop' }), body = h('div', { class: 'mvbody' }); el.append(back, cv, top, body); root.append(el);
  let made = '', made0 = null, waves = [], lines = [], it = null, H = 100;
  const sized = (c, w, ht) => { const d = Math.min(3, devicePixelRatio || 1); if (c.width !== Math.round(w * d) || c.height !== Math.round(ht * d)) { c.width = Math.round(w * d); c.height = Math.round(ht * d); c.style.width = w + 'px'; c.style.height = ht + 'px'; } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, ht); return x; };
  function build(U, full) { const HEAD = headW(), t = it.t, list = lanes(t), c = it.c, W = g.bars() * U, key = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset.k : null, keep = body.scrollTop; waves = []; lines = []; made0 = U; el.setAttribute('aria-label', msg('moves-movement', { value: it.of })); el.style.setProperty('--c', c); el.style.setProperty('--head', HEAD - 8 + 'px'); top.style.width = HEAD - 8 + 'px'; el.classList.toggle('small', HEAD < 200);
    const into = g.TR.midiInto(t);
    top.replaceChildren(h('b', null, it.of), into < 0 && h('div', { class: 'mvadd' }, h('button', { type: 'button', class: 'pl-b', 'aria-haspopup': 'menu', onclick: e => g.X.laneMenu(e.currentTarget, t) }, icon('plus', 13), msg('moves-line')), S().tracks[t].mode < 3 && h('button', { type: 'button', class: 'pl-b', 'aria-haspopup': 'menu', onclick: e => addWave(e.currentTarget, t) }, icon('plus', 13), msg('moves-wave'))));
    const also = others(t);
    H = clamp(Math.floor((full - (also.length ? 128 : 74)) / Math.max(1, list.length)) - 8, 118, 230);
    body.replaceChildren(also.length ? h('div', { class: 'mvall' }, also) : '', ...list.map(q => { const row = h('div', { class: 'mvrow', style: { height: H + 'px' } });
      if (q.kind === 'line') { const r = g.X.laneRow(q.l, W, H), slide = h('div', { class: 'mvslide' }, r.row); lines.push(slide); row.append(slide, h('div', { class: 'mvhead' }, r.head, h('button', { type: 'button', class: 'pl-b mvshape', style: { 'align-self': 'flex-start', 'margin-left': '4px' }, 'data-k': 'shape' + q.l.id, 'aria-haspopup': 'menu', onclick: e => shapes(e.currentTarget, q.l) }, msg('moves-shape'), icon('down', 12)), q === list[0] && h('small', null, msg('moves-press-to-add-a-point-drag')))); }
      else { const pc = h('canvas', { 'aria-hidden': 'true' }); waves.push([pc, q]); row.append(pc, h('div', { class: 'mvhead' }, h('div', { class: 'rh' }, h('b', null, P.lfos(q.name)), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('moves-options-for-the-wave-on', { name: q.name }), onclick: e => menu(e.currentTarget, options(t, q)) }, icon('more', 15)), waveX(t, q)), hands(t, q.i))); }
      return row; }), list.length || also.length ? '' : h('p', { class: 'mvnone' }, into >= 0 ? msg('midi-lane-why', { name: it.of, to: nice(S().tracks[into].name) }) : msg('moves-intro', { name: it.of, wave: S().tracks[t].mode < 3 ? 'yes' : 'no' })));
    body.scrollTop = keep; if (key) { const f = el.querySelector(`[data-k="${CSS.escape(key)}"]`); if (f) f.focus({ preventScroll: true }); } }
  let rest = 0, rested = false;
  /** the lines made for the width that they have come to, if no hand is on one */
  function settle(...now) {
    if (P.dragging) { rest = setTimeout(settle, 160, ...now); return; }
    rested = true;
    try { show(...now); } finally { rested = false; }
  }
  function show(item, p, r) { const [w, ht] = [innerWidth, innerHeight], fresh = it !== item; it = item; el.hidden = false; const e = p * p * (3 - 2 * p), mix = (a, b) => a + (b - a) * e, y1 = r.top + STRIP + 8, full = ht - y1, by = mix(r.y, y1), bh = Math.max(1, mix(r.h, full)), ny = mix(r.ny, r.top + 4), nh = mix(r.nh, STRIP), key = item.id + '|' + g.tick + '|' + w + '|' + ht;
    // (while the bars are being zoomed what is there is only stretched: it is made again when the hand rests)
    const wide = Math.abs(r.U / made0 - 1) > 0.004, again = fresh || key !== made;
    clearTimeout(rest);
    if (again || r.quiet && wide && rested) { made = key; build(r.U, full); }
    else if (r.quiet && wide) rest = setTimeout(settle, 160, item, p, r);
    back.style.opacity = Math.min(1, e * 1.6); top.style.opacity = clamp((e - 0.5) * 2, 0, 1); top.style.top = r.top + 4 + 'px'; body.style.transform = `translateY(${by}px)`; body.style.clipPath = bh < full - 0.5 ? `inset(0 0 ${full - bh}px 0)` : ''; body.style.height = full + 'px'; body.style.opacity = Math.min(1, e * 3); body.classList.toggle('whole', e > 0.97);
    for (const s of lines) { s.style.transform = `translateX(${r.x}px) scaleX(${r.U / made0})`; s.style.setProperty('--thin', made0 / r.U); }
    for (const [c, q] of waves) trace(sized(c, w, H), it.t, q, it.c, r.x, r.U, w, 8, H - 16, g.bars(), 2.2);
    const c = sized(cv, w, ht); r.regions(c, ny, nh); c.globalAlpha = 0.5 * e; c.fillStyle = '#fff'; let bar = 0; S().sections.forEach((q, k) => { const x = r.x + bar * r.U; bar += g.secBars(q); if (k && x > headW() && x < w) c.fillRect(x - 1, y1, 2, ht); }); c.globalAlpha = 1; }
  return { el, get HEAD() { return headW(); }, show, hide: () => { clearTimeout(rest); if (!el.hidden) { el.hidden = true; it = null; made = ''; body.replaceChildren(); } }, scroll: d => { body.scrollTop += d; } };
}
return { lanes, path, far, grown, row, addWave, hands };
};
})();
