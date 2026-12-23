// THE CLASSICS' PANELS (docs/CLASSICS.md): six whole instruments, each a rack of one module whose sound is a unit of the
// engine's, drawn as the one instrument it is, in the rendered parts (ui/kit/parts.js). A panel is told, not drawn: a file of
// ui/kit/classics/ says what stands where. The hands are the rack page's own (ui/rack-studio.js), so a knob here is the same
// knob to a lane, a controller, an undo and a script as it is on any rack.
//
//   C.define(unit, spec)    a panel. {w, h, body(kit): what the case is, controls: [...], line or drums: its steps, print(kit)}
//     a control is {k: the unit's input, x, y its middle, as: 'knob' (or 'rocker', 'slider', 'choice'), r, model, cap, label, nums, w, h}
//   C.of(graph, rack)       the panel GRAPH has, if it is a classic: {spec, unit, name, module}
//   C.html(face, o), C.bind(el, face, track)
(function (root) {
'use strict';
const PT = () => root.S88Parts, HW = () => root.S88HwControls, LN = () => root.S88ClassicLine, T = () => root.S88Type, defs = {};
const f = v => String(Math.round(v * 100) / 100), esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
if (PT()) for (const k of ['pad', 'button', 'key', 'sharp', 'rocker']) PT().add('cl-' + k, 'cl-' + k);
const define = (unit, spec) => { defs[unit] = spec; };
function of(g, rack) {
  const n = g.nodes.find(x => x.type === 'MODEL' && defs[x.unit]); if (!n || g.nodes.filter(x => x.type === 'MODEL').length > 1) return null;
  const m = rack.modules.find(x => x.nodes.includes(n.id)), alone = !rack.modules.some(x => x !== m && x.name !== 'KEYS' && x.name !== 'OUT'); // (with another module beside it, it is a module of a rack)
  return m && alone ? { spec: defs[n.unit], unit: n.unit, name: m.name, module: m } : null;
}
const word = (t, x, y, o = {}) => PT().print(t, { x, y, size: o.size || 5.2, track: o.track == null ? 0.24 : o.track, wide: o.wide || 1, anchor: o.anchor || 'middle', turn: o.turn });
/** what a panel's file draws with */
const kit = { word, line: (x0, y0, x1, y1) => `<path d="M${f(x0)},${f(y0)}L${f(x1)},${f(y1)}"/>`, path: d => `<path d="${d}"/>`,
  plate: (x, y, w, h, colour, finish, at = 0, cls = '') => `<div class="cl-plate ${PT().metal(finish)}${cls ? ' ' + cls : ''}" style="left:${f(x)}px;top:${f(y)}px;width:${f(w)}px;height:${f(h)}px;${PT().plate(colour, at, finish)}"></div>`,
  screw: (x, y, n) => PT().screw(x, y, n), ink: (html, colour) => `<svg class="pt-ink" aria-hidden="true"${colour ? ` style="--pt-ink:${colour}"` : ''}>${html}</svg>` };

function control(face, c, o) {
  const key = c.k.toUpperCase(), k = face.module.knobs.find(x => x.name === key || x.node.endsWith('.i_' + c.k)); if (!k) return '';
  const d = o.dial(k), v = k.value * d.scale, name = face.name + ' ' + k.name, r = c.r || 15, attrs = { 'data-rk-node': k.node, 'data-rk-param': k.param, 'data-rk-scale': d.scale };
  const q = { part: true, label: c.label == null ? k.name : c.label, name, min: d.min, max: d.max, step: d.step, value: v, def: c.def == null ? v : c.def * d.scale, unit: d.unit, curve: d.curve, stepped: !!d.names, bipolar: d.min < 0 && d.max > 0, valueText: o.reading(v, d), attrs, cap: c.cap || '#30343b', set: c.set };
  if (c.as === 'rocker') { const on = k.value >= 0.5; return `<button type="button" class="rk-sw cl-rocker${on ? ' is-on' : ''}" aria-pressed="${on}" aria-label="${esc(name)}" title="${esc(name + ': ' + (on ? 'on' : 'off'))}"${Object.entries(attrs).map(([a, b]) => ` ${a}="${esc(b)}"`).join('')} style="left:${f(c.x - 13)}px;top:${f(c.y - 19)}px;--cap:${q.cap};--pt-at:${PT().ink('cl-rocker', q.cap)}"></button>`; }
  if (c.as === 'slider') { const w = c.w || 30, h = c.h || 110; return HW().renderSliderHtml({ ...q, w, h, at: [c.x - w / 2, c.y - h / 2] }); }
  const w = c.w || 2 * r + 30, h = 2 * r + 30, model = c.model; return HW().renderKnobHtml({ ...q, model, r, w, h, at: [c.x - w / 2, c.y - PT().middle(r, h)], nums: c.nums, now: c.now });
}
function html(face, o) {
  read = (el, v) => { const k = face.module.knobs.find(x => x.node === el.dataset.rkNode && x.param === el.dataset.rkParam); return k ? o.reading(v, o.dial(k)) : null; };
  const s = face.spec, lane = s.line ? LN().lane({ ...s.line, track: o.track }) : '', print = s.print ? s.print(kit, face) : '';
  return `<section class="cl-face cl-${face.unit}" data-rk-module="${esc(face.name)}" aria-label="${esc(face.name)}" style="width:${s.w}px;height:${s.h}px;${s.ink ? `--pt-ink:${s.ink};` : ''}">${s.body(kit, face)}${kit.ink(print)}${s.controls.map(c => control(face, c, o)).join('')}${lane}</section>`;
}
/** the knobs a lane, a controller or an undo has moved, brought to where they are */
function followed(box, track) {
  const S = root.S88; let seen = S.song.tracks[track].patch.rack;
  return () => {
    const tr = S.song.tracks[track], now = tr && tr.patch.rack; if (!now || now === seen) return; seen = now;
    for (const p of root.S88Hosts.params(S.song, track)) { if (p.slot < 0) continue; const el = box.querySelector(`[data-rk-node="${p.node}"][data-rk-param="${p.param}"]`); if (el && el.dataset.hwMin != null && !el.classList.contains('is-dragging')) HW().updateKnobElement(el, p.value, read(el, p.value)); }
  };
}
let live = null, frame = 0, read = () => null;
function bind(el, face, track) {
  root.cancelAnimationFrame(frame); live = null; const box = el.querySelector('.cl-face'); if (!box) return;
  const knobs = followed(box, track); live = knobs;
  if (face.spec.line) { const o = { ...face.spec.line, track }; LN().bind(box, o); live = () => { knobs(); LN().tick(box, o); }; }
  PT().show(box); if (live) { const run = () => { if (!box.isConnected) return; if (box.offsetParent && !root.document.hidden) live(); frame = root.requestAnimationFrame(run); }; run(); }
}
root.S88Classics = { define, of, html, bind, defs, kit };
})(typeof window !== 'undefined' ? window : globalThis);
