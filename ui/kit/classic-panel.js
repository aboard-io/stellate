// THE CLASSICS' PANELS (docs/CLASSICS.md): six whole instruments, each a rack of one module whose sound is a unit of the
// engine's, drawn as the one instrument it is, in the rendered parts (ui/kit/parts.js). A panel is told, not drawn: a file of
// ui/kit/classics/ says what stands where. The hands are the rack page's own (ui/rack-studio.js), so a knob here is the same
// knob to a lane, a controller, an undo and a script as it is on any rack.
//
//   C.define(unit, spec)    a panel. {w, h, body(kit): what the case is, controls: [...], line or drums: its steps, print(kit)}
//     a control is {k: the unit's input, x, y its middle, as: 'knob' (or 'paddle', 'press', 'lamp', 'switch', 'slider', 'fader', 'across'), r, model, cap, label, nums, w, h}
//   C.html(face, o), C.bind(el, faces, track)   FACE is {spec, unit, name, module, place: a drum machine's, ui/kit/classic-drums.js}; which a rack has is ui/rack-whole.js's to say
(function (root) {
'use strict';
const PT = () => root.S88Parts, HW = () => root.S88HwControls, LN = () => root.S88ClassicLine, T = () => root.S88Type, defs = {};
const f = v => String(Math.round(v * 100) / 100), esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
if (PT()) for (const k of ['pad', 'button', 'key', 'sharp', 'rocker', 'wheel', 'tile', 'bar', 'chip', 'paddle', 'press', 'peg', 'dome']) PT().add('cl-' + k, 'cl-' + k);
const define = (unit, spec) => { defs[unit] = spec; }, lazy = (unit, get) => Object.defineProperty(defs, unit, { get, enumerable: true, configurable: true });
/** a flat key with its word on it: O is { x, y, w, h (from its corner), t, name, tip, on, attr, cap, lit, ink, onInk, type, d: a drawing in place of the word, or glyph: one about its middle } */
const dark = hex => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 < 125; };
const key = o => { const on = !!o.on, cap = on && o.lit || o.cap || '#ece3cc', ink = on ? o.onInk || (dark(cap) ? '#f6f1e6' : '#1b1c20') : o.ink || (dark(cap) ? '#f6f1e6' : '#1b1c20'), type = o.type || 9.4; return `<button type="button" class="cl-word${on ? ' is-in' : ''}${o.cls ? ' ' + o.cls : ''}" ${o.attr} aria-label="${esc(o.name || o.t)}" title="${esc(o.tip || o.name || o.t)}"${o.on == null ? '' : ` aria-pressed="${on}"`} style="left:${f(o.x)}px;top:${f(o.y)}px;width:${f(o.w)}px;height:${f(o.h)}px;--off:${o.cap || '#ece3cc'};--lit:${o.lit || o.cap || '#ffb245'};--ink-off:${o.ink || (dark(o.cap || '#ece3cc') ? '#f6f1e6' : '#1b1c20')};--ink-lit:${o.onInk || (dark(o.lit || o.cap || '#ffb245') ? '#f6f1e6' : '#1b1c20')}"><svg class="pt-ink" aria-hidden="true">${o.glyph ? `<path class="cl-draw" transform="translate(${f(o.w / 2)} ${f(o.h / 2)}) scale(1.4)" d="${o.glyph}"/>` : o.d ? `<path class="cl-draw" d="${o.d}"/>` : word(o.t, o.w / 2, o.h / 2 + type / 2, { size: type, track: 0.08 })}</svg></button>`; };
// Tracking and the pen do not scale with the horizontal glyph width.
// Measure the actual face, including its kerning, to fit the available ink.
/** @typedef {{size:number, track?:number, face?:string|undefined, pen?:number|undefined, wide?:number}} PanelText */
/** @param {string} t @param {PanelText} o @param {number} width */
function fit(t, o, width) {
  const pen = Number(o.pen || T().nib(o.size, o.face));
  let lo = 0, hi = o.wide || 1;
  if (!width || T().draw(t, o).w + pen <= width) return hi;
  for (let i = 0; i < 10; ++i) {
    const wide = (lo + hi) / 2;
    if (T().draw(t, { ...o, wide }).w + pen > width) hi = wide;
    else lo = wide;
  }
  return lo;
}
/** @param {string} t @param {number} x @param {number} y @param {Partial<PanelText> & {width?:number,anchor?:string,turn?:number,slant?:number}} o */
const word = (t, x, y, o = {}) => {
  const style = { x, y, size: o.size || 5.2, track: o.track ?? 0.24, wide: o.wide || 1, anchor: o.anchor || 'middle', turn: o.turn, face: o.face, slant: o.slant, pen: o.pen };
  if (o.width) style.wide = fit(t, style, o.width);
  return PT().print(t, style);
};
/** what a panel's file draws with */
const kit = { word, key, esc, line: (x0, y0, x1, y1) => `<path d="M${f(x0)},${f(y0)}L${f(x1)},${f(y1)}"/>`, path: d => `<path d="${d}"/>`,
  plate: (x, y, w, h, colour, finish, at = 0, cls = '') => `<div class="cl-plate ${PT().metal(finish)}${cls ? ' ' + cls : ''}" style="left:${f(x)}px;top:${f(y)}px;width:${f(w)}px;height:${f(h)}px;${PT().plate(colour, at, finish)}"></div>`,
  glow: (x, y, more = '', colour = '#ff2a1c') => `<i class="pt-lamp cl-glow" aria-hidden="true"${more} style="left:${f(x - 5)}px;top:${f(y - 5)}px;--v:1;${PT().lamp(colour)}"></i>`,
  /** a stone in a brass ring, dark until it is lit */
  jewel: (x, y, more, colour) => `<i class="cl-jewel" aria-hidden="true"${more || ''} style="left:${f(x - 16)}px;top:${f(y - 16)}px;--cap:${colour};--pt-at:${PT().ink('cl-dome', colour)}"></i>`,
  screw: (x, y, n) => PT().screw(x, y, n), ink: (html, colour) => `<svg class="pt-ink" aria-hidden="true"${colour ? ` style="--pt-ink:${colour}"` : ''}>${html}</svg>` };

const BIG = { paddle: [52, 86], press: [38, 38] }, UNDER = { lamp: 17, paddle: 41, press: 25 }; // (a lever thrown up for on; a deep button that stays in)
const glow = (x, y, on) => `<i class="pt-lamp cl-glow${on ? ' is-lit' : ''}" aria-hidden="true" style="left:${f(x - 5)}px;top:${f(y - 5)}px;--v:1;${PT().lamp('#ff2a1c')}"></i>`;
/** what a control of C's calls V, where the panel has words for it (NAMES), and not the unit */
const named = (c, v, d) => (c && Array.isArray(c.names) ? c.names[Math.round((v - d.min) / (d.max - d.min) * (c.names.length - 1))] : null);
/** the part of the panel a control stands on, where its lettering is another colour */
const bandOf = (spec, c) => (spec.bands || []).find(b => c.x > b[0] && c.x < b[0] + b[2] && c.y > b[1] && c.y < b[1] + b[3]);
function control(face, c, o) {
  const key = c.k.toUpperCase(), k = face.module.knobs.find(x => c.voice ? x.node === c.voice && x.param === key : x.name === key || x.node.endsWith('.i_' + c.k)); if (!k) return '';
  const d = o.dial(k), v = k.value * d.scale, name = face.name + ' ' + (c.says || k.name), r = c.r || 15, attrs = { 'data-rk-node': k.node, 'data-rk-param': k.param, 'data-rk-scale': d.scale };
  const q = { part: true, label: c.label == null ? k.name : c.label, name, min: d.min, max: d.max, step: Array.isArray(c.names) ? (d.max - d.min) / (c.names.length - 1) : d.step, value: v, def: c.def == null ? v : c.def * d.scale, unit: d.unit, curve: d.curve, stepped: !!d.names || Array.isArray(c.names), bipolar: d.min < 0 && d.max > 0, valueText: named(c, v, d) || o.reading(v, d), attrs, cap: c.cap || '#30343b', point: c.point, set: c.set };
  if (c.as === 'key') return kit.key({ ...c, x: c.x - c.w / 2, y: c.y - c.h / 2, t: c.label, name, on: k.value >= 0.5, tip: name + ': ' + (k.value >= 0.5 ? 'on' : 'off'), cls: 'rk-sw', attr: `${c.mono ? 'data-cl-mono="1" ' : ''}${Object.entries(attrs).map(([a, b]) => `${a}="${esc(b)}"`).join(' ')}` });
  if (c.type) q.type = c.type;
  if (BIG[c.as]) { const on = k.value >= 0.5, [w, h] = BIG[c.as], cap = on && c.lit || q.cap; return `<button type="button" class="rk-sw cl-big is-${c.as}${on ? ' is-on' : ''}${c.lit ? ' has-light' : ''}" aria-pressed="${on}" aria-label="${esc(name)}" title="${esc(name + ': ' + (on ? 'on' : 'off'))}"${c.mono ? ' data-cl-mono="1"' : ''}${Object.entries(attrs).map(([a, b]) => ` ${a}="${esc(b)}"`).join('')} style="left:${f(c.x - w / 2)}px;top:${f(c.y - h / 2)}px;width:${w}px;height:${h}px;--w:${w}px;--cap:${cap};--pt-at:${PT().ink('cl-' + c.as, cap)}">${c.glyph ? `<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="${c.glyph}"/></svg>` : ''}</button>${c.lamp ? glow(c.x, c.y - h / 2 - 3, on) : ''}`; }
  if (c.as === 'chips') return c.chips.map((t, i) => { // (all in their sockets; the one that is heard glows, and a switch under each chooses it)
    const on = Math.round(k.value) === i, x = c.x + (i - (c.chips.length - 1) / 2) * (c.by || 84);
    return `<button type="button" class="cl-chip${on ? ' is-in' : ''}" data-cl-pick="${k.node}.${k.param}" data-to="${i}" aria-pressed="${on}" aria-label="${esc(name + ' ' + t)}" title="${esc(c.tips ? c.tips[i] : t)}" style="left:${f(x - 48)}px;top:${f(c.y - 31.5)}px"><i style="--pt-at:${PT().ink('cl-chip', q.cap)}"></i><i class="is-light" style="--pt-at:${PT().ink('cl-chip', c.lit || '#ffb245')}"></i><b style="--cap:${c.key || '#ece3cc'};--pt-at:${PT().ink('cl-tile', c.key || '#ece3cc')}"></b><svg viewBox="0 0 76 50" aria-hidden="true">${word(t, 41, 27.4, { size: c.size || 6.4, track: 0.16 })}</svg></button>`; }).join('');
  if (c.as === 'lamp') { const on = k.value >= 0.5; return `<button type="button" class="rk-sw cl-small${on ? ' is-on' : ''}" aria-pressed="${on}" aria-label="${esc(name)}" title="${esc(name + ': ' + (on ? 'on' : 'off'))}"${c.mono ? ' data-cl-mono="1"' : ''}${Object.entries(attrs).map(([a, b]) => ` ${a}="${esc(b)}"`).join('')} style="left:${f(c.x - 14.5)}px;top:${f(c.y - 10.5)}px;--cap:${q.cap};--pt-at:${PT().ink('cl-tile', q.cap)}"></button>${glow(c.x, c.y - 19, on)}`; }
  if (c.as === 'switch') return PT().toggle({ on: k.value >= 0.5, label: c.label, name, tip: name, cap: c.cap, w: 28, h: 30, bare: true, k: 0.8, at: [c.x - 14, c.y - 15], attrs });
  if (c.as === 'across') { const w = c.w || 100; return `<div class="cl-across" style="left:${f(c.x - w / 2)}px;top:${f(c.y - 12)}px;width:${f(w)}px;height:24px">${HW().renderSliderHtml({ ...q, bare: true, w: 24, h: w, at: [w / 2 - 12, 12 - w / 2], cls: 'cl-turned' }).replace('aria-orientation="vertical"', 'aria-orientation="horizontal"')}</div>`; }
  if (c.as === 'fader') { const w = c.w || 28, h = c.h || 92; return HW().renderSliderHtml({ ...q, bare: !c.type, w, h, at: [c.x - w / 2, c.y - h / 2] }); }
  if (c.as === 'slider') { const w = c.w || 30, h = c.h || 110; return HW().renderSliderHtml({ ...q, w, h, at: [c.x - w / 2, c.y - h / 2] }); }
  const band = bandOf(face.spec, c);
  if (face.spec.drums) q.tip = root.S88L10n.t('drum-key-knob-tip', { name: c.voice+' '+c.label });
  if (face.spec.drums && !face.spec.drums.fold)
    q.set = [10, .06, fit(q.label, {size:10, track:.06}, c.w-10)];
  const w = c.w || 2 * r + 30, h = c.type ? c.h : 2 * r + 30, model = c.model, out = HW().renderKnobHtml({ ...q, model, r, w, h, at: [c.x - w / 2, c.y - (c.type ? c.h - c.type - 11 - r : PT().middle(r, h))], nums: c.nums, now: c.now });
  return band ? out.replace('style="', `style="--pt-ink:${band[4]};`) : out;
}
// ---- jacks. Those with something behind them say what it is, in a box tied to the jack; a cord put in cuts the tie. They are the
// rack page's own jacks, so a cord is hung, pulled and undone here as in any rack
const jackOf = (face, q) => face.module.jacks.find(j => (q.o ? j.node.endsWith('.o_' + q.o) : j.node.endsWith('.i_' + q.k + '_in') || q.k === 'in' && j.node.endsWith('.i_in')));
function jacks(face, o) {
  let ink = '', html = '';
  for (const q of face.spec.jacks || []) {
    const j = jackOf(face, q); if (!j) continue; const cut = j.wired && !q.o, size = face.unit === 'fieldcase' ? 4.9 : 4.2, w = PT().wide(q.label, size, 0.16) + 6;
    html += `<div class="cl-jack" style="left:${f(q.x - 15)}px;top:${f(q.y - 10.5)}px">${o.jack(face.module, j).replace(', free"', q.from ? `, free: it gets ${esc(q.from)}"` : ', free"')}</div>`;
    ink += `<g${cut && q.from ? ' class="is-cut"' : ''}>${q.from ? `<path d="M${f(q.x - w / 2)},${f(q.y + 15)}h${f(w)}v9.4h${f(-w)}z"/>${cut ? '' : `<path d="M${f(q.x)},${f(q.y + 15)}V${f(q.y + 9.5)}"/>`}` : ''}${q.o ? `<path class="cl-out" d="M${f(q.x - w / 2)},${f(q.y + 14)}h${f(w)}v10h${f(-w)}z"/>` : ''}</g>` + `<g${cut && q.from ? ' class="is-cut"' : q.o ? ' class="cl-on-out"' : ''}>${word(q.label, q.x, q.y + 21.4, { size, track: 0.16 })}</g>`;
  }
  return kit.ink(ink) + html;
}
// ---- keys and wheels. A key is the rack page's (data-rk-key), so what plays and lights the keys along its foot does these. A
// wheel is a knob that turns under a thumb; one with BACK goes back to its middle when it is let go.
// It is one of the instrument's twelve ridden knobs, or the page is drawn again under the hand
const KEY = 22, TONES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function keyboard({ x, y, low, high, white = '#ece8dc', black = '#17181b' }) {
  const { whites, keys } = root.S88Keybed.lay(low, high), wide = whites * KEY; let front = '', back = ''; const one = (n, cls, left, art, cap) => `<button type="button" class="${cls}" data-rk-key="${n}" tabindex="${n === low ? 0 : -1}" aria-label="${TONES[n % 12]}${Math.floor(n / 12) - 1}" style="left:${left}px;--cap:${cap};--pt-at:${PT().ink(art, cap)}"></button>`;
  for (const k of keys) if (k.black) front += one(k.n, 'cl-sharp', f(k.x * wide), 'cl-sharp', black); else back += one(k.n, 'cl-key', f(k.x * wide), 'cl-key', white);
  return `<div class="cl-keys" role="group" aria-label="Keys" style="left:${x}px;top:${y}px;width:${wide}px">${back}${front}</div>`;
}
const FRAMES = 9, frame9 = (v, d) => Math.round((v - d.min) / (d.max - d.min) * (FRAMES - 1));
function wheel(face, w, o) {
  const k = face.module.knobs.find(q => q.node.endsWith('.i_' + w.k)); if (!k) return ''; const d = o.dial(k), v = k.value * d.scale, cap = w.cap || '#1a1b1e';
  return `<div class="cl-wheel" role="slider" tabindex="0" aria-orientation="vertical" aria-label="${esc(face.name + ' ' + (w.name || k.name))}" aria-valuemin="${f(d.min)}" aria-valuemax="${f(d.max)}" aria-valuenow="${f(v)}" data-cl-wheel="${k.node}.${k.param}" data-min="${d.min}" data-max="${d.max}"${w.back ? ' data-back="1"' : ''} style="left:${w.x - 16}px;top:${w.y - 51}px;--at:${frame9(v, d)};--cap:${cap};--pt-at:${PT().ink('cl-wheel', cap)}"></div>`;
}
let inHand = null; // (the wheel under a finger)
function wheels(box, track) {
  const H = () => root.S88Hosts, put = (el, v, done) => {
    const lo = +el.dataset.min, hi = +el.dataset.max; v = Math.max(lo, Math.min(hi, v)); turnWheel(el, v);
    root.S88C.exec('track.knob', { t: track, key: el.dataset.clWheel, value: v }, { label: el.getAttribute('aria-label'), merge: 'wheel ' + track + ' ' + el.dataset.clWheel, ...(el.dataset.back ? { history: false, trial: true } : {}) }); void done; };
  box.querySelectorAll('[data-cl-wheel]').forEach(el => {
    const mid = () => (+el.dataset.min + +el.dataset.max) / 2, now = () => +el.getAttribute('aria-valuenow'), span = +el.dataset.max - +el.dataset.min;
    root.S88Hold.over(el, ev => {
      if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); el.focus({ preventScroll: true }); el.setPointerCapture(ev.pointerId); const y = ev.clientY, was = now(), k = 80 * el.getBoundingClientRect().height / 102;
      // (held by ui/kit/hold.js, which follows it on the window: the page may be drawn again under the finger, and one that goes back to its middle must)
      const over = () => { el.classList.remove('is-dragging'); inHand = null; if (el.dataset.back) put(el, mid()); };
      if (!root.S88Hold.start(ev, { move: e => put(el, was + (y - e.clientY) / k * span), end: over, cancel: () => { over(); if (!el.dataset.back) turnWheel(el, was); } })) return;
      el.classList.add('is-dragging'); inHand = el;
    });
    el.addEventListener('dblclick', () => put(el, el.dataset.back ? mid() : +el.dataset.min));
    el.addEventListener('keydown', ev => { const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 4, PageDown: -4 }[ev.key]; if (by) put(el, now() + by * span / 24); else if (ev.key === 'Home') put(el, +el.dataset.min); else if (ev.key === 'End') put(el, +el.dataset.max); else return; ev.preventDefault(); ev.stopPropagation(); });
    if (el.dataset.back) for (const t of ['keyup', 'focusout']) el.addEventListener(t, () => { if (now() !== mid()) put(el, mid()); });
  });
  box.addEventListener('click', ev => { const b = ev.target.closest('[data-cl-pick]'); if (!b) return; ev.stopPropagation(); picked(box, track, b.dataset.clPick, +b.dataset.to, b.getAttribute('aria-label')); });
  box.addEventListener('keydown', ev => { const b = ev.target.closest('.cl-keys [data-rk-key]'); if (!b) return; const by = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 12, ArrowDown: -12 }[ev.key]; if (!by) return; const q = box.querySelector(`.cl-keys [data-rk-key="${+b.dataset.rkKey + by}"]`); if (q) { b.tabIndex = -1; q.tabIndex = 0; q.focus({ preventScroll: true }); } ev.preventDefault(); ev.stopPropagation(); });
}
/** one of several: the filter's chips, and whatever else is chosen by pressing it */
function picked(box, track, key, v, label) {
  root.S88C.exec('track.knob', { t: track, key, value: v }, { label }); showPicked(box, key, v);
}
function showPicked(box, key, v) { box.querySelectorAll('[data-cl-pick]').forEach(b => { if (b.dataset.clPick !== key) return; const on = +b.dataset.to === Math.round(v); if (on === b.classList.contains('is-in')) return; b.classList.toggle('is-in', on); b.setAttribute('aria-pressed', String(on)); }); }
const turnWheel = (el, v) => { el.style.setProperty('--at', frame9(v, { min: +el.dataset.min, max: +el.dataset.max })); el.setAttribute('aria-valuenow', f(v)); };
/** a voice's own button: struck, and taken in hand by the steps */
const voice = v => `<button type="button" class="cl-btn cl-voice" data-cl-voice="${v.k}" aria-pressed="false" aria-label="${esc(v.name)}" title="${esc(v.name + ': hear it, and set its steps')}" style="left:${f(v.x - 12)}px;top:${f(v.y - 12)}px;--cap:${v.cap};--pt-at:${PT().ink('cl-button', v.cap)}"></button>`;
// ---- START and STOP, and the tempo in bars of red light
const SEGS = ['M2,1H9', 'M10,2V8.5', 'M10,10.5V17', 'M2,18H9', 'M1,10.5V17', 'M1,2V8.5', 'M2,9.5H9'], DIGITS = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
const digits = (t, at = i => i * 17) => [...t].map((ch, i) => `<g transform="translate(${at(i)},0)">${SEGS.map((d, k) => `<path d="${d}"${ch !== ' ' && DIGITS[+ch] >> k & 1 ? ' class="is-lit"' : ''}/>`).join('')}</g>`).join('');
const ledOf = bpm => digits(String(Math.round(bpm * 10)).padStart(4, ' '), i => i * 17 + (i === 3 ? 6 : 0)) + '<path class="is-lit" d="M50.6,18v0.01"/>';
// ---- the PROGRAMS: banks of eight of the instrument's own patches, on eight keys, with the bank and the number in red. They are the
// same patches as the Preset list has, put on the track by the rack page
const at8 = (q, id) => { const i = q.list.indexOf(id), per = q.per || 8; return { i, per, banks: Math.floor(q.list.length / per), bank: i < 0 ? 0 : Math.floor(i / per) }; }; // (PER: how many to a bank, where it is not eight)
/** the programs of a panel that is laid out (ui/kit/classic-lay.js): at a desk as many keys as a bank has, and on a phone the one before, its name, and the next */
/** a program's title without the name of the instrument OF, which the page says already */
const ownName = (title, of) => { const t = String(title || '').toUpperCase(), n = String(of || '').toUpperCase(); return n && (t === n || t.startsWith(n + ' ')) ? t.slice(n.length + 1) : t; };
function laid(q, o) {
  const { i, bank, per, banks } = at8(q, o.rack), n = q.list.length, skin = { h: q.h, cap: q.cap, ink: q.ink, lit: q.lit, onInk: q.onInk }, now = i < 0 ? '' : String(bank + 1) + (i % per + 1);
  if (q.form === 'phone') { const go = (by, x, d) => { const id = q.list[((i < 0 ? (by > 0 ? -1 : 0) : i) + by + n) % n]; return key({ ...skin, x, y: q.y, w: 52, name: (by < 0 ? 'The program before: ' : 'The next program: ') + o.title(id), attr: `data-cl-program="${id}"`, d }); }, t = ownName(o.title(o.rack), q.of), wide = PT().wide(t, 10.2, 0.08); return go(-1, q.x, 'M29,14l-8,8l8,8') + kit.ink(word([now, t].filter(Boolean).join('  '), q.x + q.w / 2, q.y + 27, { size: 10.2 * Math.min(1, (q.w - 140) / (wide + 26)), track: 0.08 })) + go(1, q.x + q.w - 52, 'M23,14l8,8l-8,8'); }
  return `<div class="cl-led" role="img" aria-label="${i < 0 ? 'No program' : 'Program ' + now}" style="left:${q.x}px;top:${q.y}px;width:52px;height:${q.h}px"><svg viewBox="-9 -6 45 31" aria-hidden="true">${digits(i < 0 ? '  ' : now)}</svg></div>`
    + key({ ...skin, x: q.x + 62, y: q.y, w: 74, t: 'BANK ' + (bank + 1), type: 9.4, name: 'Bank ' + (bank + 1) + ' of ' + banks + ': the next', attr: 'data-cl-program="bank"' })
    + Array.from({ length: per }, (_, k) => { const id = q.list[bank * per + k]; return key({ ...skin, x: q.x + 146 + 40 * k, y: q.y, w: 36, t: String(k + 1), type: 10.2, on: id === o.rack, name: 'Program ' + (bank + 1) + (k + 1) + ': ' + o.title(id), attr: `data-cl-program="${id}"` }); }).join('');
}
function programs(q, o) {
  if (q.form) return laid(q, o);
  const { i, bank, per, banks } = at8(q, o.rack), sw = (what, x, name, on) => `<button type="button" class="cl-small${on ? ' is-on' : ''}" data-cl-program="${what}" aria-label="${esc(name)}" title="${esc(name)}"${on == null ? '' : ` aria-pressed="${on}"`} style="left:${f(x - 14.5)}px;top:${f(q.y - 10.5)}px;--cap:${q.cap};--pt-at:${PT().ink('cl-tile', q.cap)}"></button>${on == null ? '' : glow(x, q.y - 19, on)}`;
  return `<div class="cl-led" role="img" aria-label="${i < 0 ? 'No program' : 'Program ' + (bank + 1) + (i % per + 1)}" style="left:${q.x}px;top:${q.y - 24}px;width:52px;height:36px"><svg viewBox="-9 -6 45 31" aria-hidden="true">${digits(i < 0 ? '  ' : String(bank + 1) + (i % per + 1))}</svg></div>`
    + sw('bank', q.x + 72, 'Bank ' + (bank + 1) + ' of ' + banks + ': the next') + Array.from({ length: per }, (_, k) => { const id = q.list[bank * per + k]; return sw(id, q.first + q.by * k, 'Program ' + (bank + 1) + (k + 1) + ': ' + o.title(id), id === o.rack); }).join('');
}
function programmer(box, name, now, q, track) {
  box.addEventListener('click', ev => { const b = ev.target.closest('[data-cl-program]'); if (!b) return; const stood = box.closest('.rs-stage'), RS = root.S88RackStudio, { i, bank, per, banks: n } = at8(q, now), id = b.dataset.clProgram === 'bank' ? q.list[(bank + 1) % n * per + Math.max(0, i) % per] : b.dataset.clProgram; ev.stopPropagation(); if (stood) root.S88C.exec('rack.program', { name, id }, { at: { track } }); /* (behind a synth in the room, the studio's own track is another: ui/room/synth-live.js) */ else RS.program(name, id); });
}
const led = q => `<div class="cl-led" data-cl-led aria-hidden="true" style="left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px"><svg viewBox="-9 -8 87 35"></svg></div>`;
const run = q => `<button type="button" class="cl-key2" data-cl-run="${q.what}" aria-label="${q.what === 'start' ? 'Start' : 'Stop'}" style="left:${q.x}px;top:${q.y}px;--cap:${q.cap};--pt-at:${PT().ink('cl-tile', q.cap)}"></button>`;
function transport(box) {
  const l = box.querySelector('[data-cl-led] svg'), S = root.S88; let was = null; const playing = () => !!(S.status && S.status.transport && S.status.transport.playing);
  box.addEventListener('click', ev => { const q = ev.target.closest('[data-cl-run]'); if (!q) return; const start = q.dataset.clRun === 'start'; if (start !== playing()) root.S88SplHome.act({ do: 'toggle_play' }); });
  return () => {
    if (l && S.song.bpm !== was) {
      was = S.song.bpm;
      l.innerHTML = ledOf(was);
    }
    const b = box.querySelector('[data-cl-run="start"]');
    if (b && b.classList.contains('is-down') !== playing())
      b.classList.toggle('is-down', playing());
  };
}
const html = (face, o) => root.S88Type.use(face.spec.face, () => drawn(face, o));
function drawn(face, o) {
  const read = (el, v) => { const k = face.module.knobs.find(x => x.node === el.dataset.rkNode && x.param === el.dataset.rkParam); return k ? named(face.spec.controls.find(c => k.node.endsWith('.i_' + c.k)), v, o.dial(k)) || o.reading(v, o.dial(k)) : null; }; reads.set(face.name, read);
  const s = face.spec, lane = s.drums ? root.S88ClassicDrums.lane({ ...s.drums, ...o.place }) : s.line ? LN().lane({ ...s.line, track: o.track }) : '', print = (s.print ? s.print(kit, face) : '') + (s.run || []).map(q => kit.word(q.label, q.x + 29, q.y + 50)).join('') + (s.controls || []).filter(c => UNDER[c.as] && c.label && !c.leaf).map(c => { const t = kit.word(c.label, c.x, c.y + UNDER[c.as] + (c.type ? c.type - 2 : 0), c.type ? { size: c.type, track: 0.08 } : c.as === 'lamp' ? { size: 4.6 } : {}), b = bandOf(s, c); return b ? `<g style="--pt-ink:${b[4]}">${t}</g>` : t; }).join('');
  return `<section class="cl-face cl-${face.unit}${s.lay ? (s.lay.phone ? ' is-laid is-phone' : ' is-laid') : ''}${s.made ? ' is-made' : ''}" data-cl-now="${esc(o.rack || '')}" data-rk-module="${esc(face.name)}" aria-label="${esc(face.name)}" data-face="${s.face || 'guide'}" style="width:${s.w}px;height:${s.h}px;--pt-pen:${s.pen || root.S88Type.pen(s.face)}px;${s.ink ? `--pt-ink:${s.ink};` : ''}${s.laneInk ? `--lane-ink:${s.laneInk};` : ''}">${s.body(kit, face)}${kit.ink(print)}${s.controls.map(c => (c.leaf ? `<div class="cl-leaf" data-cl-leaf="${c.leaf}" hidden>${control(face, c, o)}${c.word || UNDER[c.as] && c.label ? kit.ink(kit.word(c.word || c.label, c.x, c.y + (UNDER[c.as] || (c.h || 92) / 2 + 9), {}), (bandOf(s, c) || [])[4]) : ''}</div>` : control(face, c, o))).join('')}${(s.voices || []).map(voice).join('')}${s.jacks ? jacks(face, o) : ''}${s.led ? led(s.led) : ''}${s.programs ? programs(s.programs, o) : ''}${(s.run || []).map(run).join('')}${(s.wheels || []).map(w => wheel(face, w, o)).join('')}${s.over ? s.over(kit, face, o) : ''}${s.keys ? keyboard(s.keys) : ''}${lane}</section>`;
}
/** the knobs a lane, a controller or an undo has moved, brought to where they are */
function followed(box, track, place) {
  const S = root.S88, DR = root.S88ClassicDrums, drums = !!place, mine = () => (place ? DR.trackOf(place) : S.song.tracks[track]), of = tr => tr && (drums ? tr.kit : tr.patch.rack), rack = () => { const at = root.S88Hosts.at && root.S88Hosts.at(S.song, track); return at && S.song.micro && S.song.micro[at.design]; }, more = tr => (drums ? [tr.shuffle, S.song.bpm, tr.patterns[tr.cur || 0]] : [rack()]); let seen = of(mine()), also = more(mine());
  const at = new Map([...box.querySelectorAll('[data-rk-node][data-rk-param]')].map(el => [el.dataset.rkNode + '|' + el.dataset.rkParam, el]));
  return () => {
    const tr = mine(), now = of(tr); if (!now) return; const rest = more(tr); if (now === seen && rest.every((x, i) => x === also[i])) return; seen = now; also = rest;
    for (const p of drums ? DR.params(place) : root.S88Hosts.params(S.song, track)) { const w = box.querySelector(`[data-cl-wheel="${p.key}"]`); if (w) { if (!w.classList.contains('is-dragging')) turnWheel(w, p.value); continue; } if (box.querySelector(`[data-cl-pick="${p.key}"]`)) { showPicked(box, p.key, p.value); continue; } const el = at.get((drums ? p.module : p.node) + '|' + (drums ? p.label : p.param)); if (el && !drums && +el.getAttribute('aria-valuenow') === p.value) continue; if (el && el.dataset.hwMin != null && !el.classList.contains('is-dragging')) HW().updateKnobElement(el, p.value, read(el, p.value)); }
  };
}
let on = [], frame = 0; const reads = new Map(), read = (el, v) => { const box = el.closest('.cl-face'), one = box && reads.get(box.dataset.rkModule); return one ? one(el, v) : null; };
const pause = () => { for (const q of on) if (q.pause) q.pause(); };
root.document?.addEventListener('visibilitychange', () => {
  if (root.document.hidden) pause();
});
/** the panels in EL, all of them: FACES, on TRACK. One that has its hands already keeps them. HAND is the rack page's (ui/rack-whole.js), for one that has a hand of its own */
function bind(el, faces, track, hand) {
  const had = new Map(on.map(q => [q.box, q])); pause(); root.cancelAnimationFrame(frame);
  on = [].concat(faces).flatMap(face => {
    const box = el.querySelector(`.cl-face[data-rk-module="${root.CSS.escape(face.name)}"]`), was = box && had.get(box); if (!was) return box ? [one(box, face, track, hand)] : [];
    if (was.face.seen) face.seen = was.face.seen; // (it goes on reading there what its unit says)
    return [was];
  });
  if (!on.length) return;
  const run = () => {
    on = on.filter(q => { if (!q.box.isConnected && q.pause) q.pause(); return q.box.isConnected; }); if (!on.length) return;
    // (an undo can take the track away a frame before its panel goes)
    for (const q of on) if (q.box.offsetParent && !root.document.hidden && root.S88.song.tracks[q.track]) q.live(); else if (q.pause) q.pause();
    frame = root.requestAnimationFrame(run);
  };
  run();
}
function one(box, face, track, hand) {
  let live = null, pause = null;
  const knobs = followed(box, track, face.place); live = knobs;
  if (face.spec.line) { const o = { ...face.spec.line, track }; LN().bind(box, o); live = () => { knobs(); LN().tick(box, o); }; }
  wheels(box, track); if (face.spec.programs) programmer(box, face.name, box.dataset.clNow, face.spec.programs, track);
  if (face.spec.tick) { const before = live, see = face.spec.tick(box, track, face, hand); pause = see.pause; live = () => { before(); see(); }; }
  if (face.spec.drums) {
    const D = root.S88ClassicDrums, o = { ...face.spec.drums, ...face.place }; D.bind(box, o); D.voices(box, o); const go = transport(box), own = face.spec.tick ? live : knobs; live = () => { own(); D.tick(box, o); go(); };
    box.addEventListener('click', ev => { const b = ev.target.closest('[data-cl-voice]'); if (b) o.pick(+b.dataset.clVoice); });
  }
  PT().show(box);
  return { box, face, live, pause, track };
}
/** every wheel under a finger let go: the page is being left */
const letGo = () => { if (inHand) root.S88Hold.finish(); };
root.S88Classics = { ownName, letGo, read, define, lazy, html, bind, defs, kit };
if (root.S88Wholes) root.S88Wholes.classicDefs = defs;
})(typeof window !== 'undefined' ? window : globalThis);
