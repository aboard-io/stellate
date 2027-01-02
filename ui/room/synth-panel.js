// A RACK'S OWN PAGE AS THE ROOM NEEDS IT (docs/ROOM-SYNTHS.md): what stands on it, its knobs, caps, buttons, lamps and displays, and where. The body
// in the room is made from the panel's data (ui/room/synth-look.js); this finds the same things on the page that goes on behind the nearest one
// (ui/room/synth-live.js), so that the real displays are on its glass and a press is a press there. Nothing here knows one synth from another.
//
//   S88RoomPanel.ready()       a promise: what draws racks is there
//   S88RoomPanel.key(song, t)  what the body of track T's rack depends on: another key, another body. '' when it has none
//   S88RoomPanel.things(box)   [{ el, is, x, y (its middle, in px of the page), w, h, node, param, ... }], IS one of knob, fader, lever, slide, paddle, button,
//                              wheel, jack, lamp, glass, grip (a hand's place in a drawing), module. MOD is the name of the module that it is in
//   S88RoomPanel.along(v, q)   where on its way a value stands, 0..1
// Defines window.S88RoomPanel.
(function (/** @type {any} */ root) {
'use strict';
const RS = () => root.S88RackStudio;
let coming = null;
const ready = () => (coming ||= (async () => { await root.S88RoomParts.need('rack'); await RS().ready(); await root.S88Parts.ready(); })());
/** the shape of a rack, whatever its knobs are set to: its modules, its cords and its looks */
const shapes = new WeakMap();
const shapeOf = g => { let k = shapes.get(g); if (!k) { const nodes = g.nodes.map(n => n.id + ':' + n.type + ':' + (n.face || '')).join(), s = nodes + JSON.stringify([g.wires, g.looks, g.matrix, g.case]); let h = 5381; for (let i = 0; i < s.length; ++i) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; shapes.set(g, k = h.toString(36) + '.' + s.length); } return k; };
const key = (song, t) => { const r = root.S88Tabletop.stands.rackAt(song, t); return !r ? '' : r.machine ? 'machine ' + r.machine.id : shapeOf(r.graph); };

// ---------------------------------------------------------------- what stands on it
const hex = v => { const m = /#([0-9a-f]{6})/i.exec(v || ''); if (m) return m[0]; if (/, 0\)$/.test(v || '')) return ''; const q = /rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/.exec(v || ''); return q ? '#' + q.slice(1, 4).map(x => (+x).toString(16).padStart(2, '0')).join('') : ''; };
const css = (el, name) => el.style.getPropertyValue(name).trim() || root.getComputedStyle(el).getPropertyValue(name).trim();
/** where on its way a value stands, as ui/hw-controls.js has it: 0..1 */
const along = (v, q) => { const a = q.curve === 'log' && q.min > 0 ? Math.log(Math.max(v, q.min) / q.min) / Math.log(q.max / q.min) : (v - q.min) / ((q.max - q.min) || 1); return Math.max(0, Math.min(1, a)); };
const dial = el => { const d = el.dataset, q = { min: +(d.hwMin ?? 0), max: +(d.hwMax ?? 100), curve: d.hwCurve || 'lin', scale: +(d.rkScale || 1), node: d.rkNode, param: d.rkParam, step: +(d.hwStep || 0) }; return { ...q, u: along(+el.getAttribute('aria-valuenow'), q) }; };
/** (what is a button on a panel, and how high it stands over it, in px) */
const HIGH = [['.pt-key,[data-mx-key]', 3], ['.cl-word,.cl-key2', 5.5], ['.cl-big:not(.is-paddle)', 6], ['.sc-key', 4], ['.cl-btn,.cl-chip', 4.5], ['.cl-small', 5]];
function things(box) {
  const o = box.getBoundingClientRect(), list = [], put = (is, el, more) => { const r = el.getBoundingClientRect(); if (r.width + r.height > 0 || is === 'knob' && el.getClientRects().length) list.push({ el, is, x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top, w: r.width, h: r.height, mod: el.closest('[data-rk-module]')?.dataset.rkModule || '', ...more }); };
  const name = el => el.getAttribute('aria-label') || '', all = q => box.querySelectorAll(q);
  for (const el of all('[data-rk-module]')) put('module', el);
  for (const el of all('.pt-seat')) { const c = el.closest('.hw-ctl'); if (c) put('knob', el, { r: +c.dataset.r, model: c.dataset.model || 'flutes', cap: hex(css(el, '--cap')), name: name(c), ...dial(c) }); }
  for (const el of all('.hw-sl-cap')) { const c = el.closest('.hw-ctl'), way = el.closest('.hw-sl-body')?.getBoundingClientRect(); if (c && way) put('fader', el, { from: [way.left - o.left, way.bottom - o.top], to: [way.right - o.left, way.top - o.top], lies: c.classList.contains('hw-sl-h') || !!c.closest('.cl-across'), cap: hex(css(el, '--cap')), name: name(c), ...dial(c) }); }
  for (const el of all('.pt-mx > i')) put('fader', el, { matrix: true, w: 12, h: 9, cap: hex(css(el, '--edge')) || '#dddddd' });
  for (const el of all('.pt-sw')) { const i = el.querySelector('i'), bat = el.classList.contains('is-bat'); if (i) put(bat ? 'lever' : 'slide', i, { k: +(css(el, '--k') || 1), on: el.classList.contains('is-on'), cap: hex(css(el, '--cap')), name: name(el), node: el.dataset.rkNode, param: el.dataset.rkParam, scale: +(el.dataset.rkScale || 1) }); }
  for (const el of all('.cl-big.is-paddle')) put('paddle', el, { on: el.classList.contains('is-on'), cap: hex(css(el, '--cap')), name: name(el), node: el.dataset.rkNode, param: el.dataset.rkParam, scale: +(el.dataset.rkScale || 1) });
  for (const el of all('.cl-wheel')) put('wheel', el, { key: el.dataset.clWheel, min: +el.dataset.min, max: +el.dataset.max, back: el.dataset.back === '1', name: name(el) });
  for (const el of all('[data-rk-jack]')) put('jack', el, { jack: el.dataset.rkJack, name: name(el), kind: ['quarter', 'small', 'hex', 'joint', 'banana'].find(k => el.querySelector('.is-' + k) || el.classList.contains('is-' + k)) || 'small', cap: hex(css(el.querySelector('.pt-jack') || el, '--cap')), plug: el.classList.contains('has-plug') || !!el.querySelector('.has-plug') });
  for (const el of all('.pt-lamp,.cl-jewel')) put('lamp', el, { jewel: el.classList.contains('cl-jewel'), colour: hex(css(el, '--l')) || hex(css(el, '--cap')) || '#ff2a1c', on: el.classList.contains('is-lit'), of: el.dataset.rkf || '' });
  for (const el of all('.sc-grip[role=slider]')) put('grip', el, { cap: '#eee6d2', name: name(el) });
  for (const el of all('canvas')) put('glass', el, { window: !!el.nextElementSibling?.matches('.dp-shine') || !el.matches('.dp-light'), round: root.getComputedStyle(el).borderRadius, data: { ...el.dataset } });
  const seen = new Set(); for (const [q, high] of HIGH) for (const el of all(q)) if (!seen.has(el) && !el.disabled) { seen.add(el); put('button', el, { high, cap: hex(css(el, '--cap')) || hex(root.getComputedStyle(el).backgroundColor) || '#d8d2c0', node: el.dataset.rkNode, param: el.dataset.rkParam, pick: el.dataset.clPick, to: el.dataset.to, program: el.dataset.clProgram, on: el.classList.contains('is-on') || el.classList.contains('is-in'), scale: +(el.dataset.rkScale || 1), name: name(el), note: el.dataset.mxKey == null ? undefined : +el.dataset.mxKey }); }
  return list;
}
root.S88RoomPanel = { hex, ready, things, key, along };
})(window);
