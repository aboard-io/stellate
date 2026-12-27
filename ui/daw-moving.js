// THE DRAWER, MORE OF IT: what moves a sound as a note plays. Four modules for the Sound tab of the DAW page's grid (docs/DAW.md), plugged in
// with S88Daw.plug:
//   Envelope           one layer's, or the free one, drawn: attack, decay, hold and release, or up to sixteen points with bends and a loop
//   LFOs               the sound's four slow oscillators, each a line with its wave drawn; the chosen one's settings, and what it moves
//   What moves what    every route of the sound in one list: a source, what it moves, how far
//   Tick by tick       short runs of notes, levels and tones many times a second (patch.chip), once the sound has them
// Every change is a command: env.*, mod.*, chip.* (ui/os/app/vintage.js, mod.js, chip.js). A press on the pictures is one undo step.
/* global window, document, performance, devicePixelRatio */
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, SI = window.S88SynthIcons, { h, icon, menu, slider } = P, S = () => M.song, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const INK = '#1c1e21', FONT = '600 11px "Avenir Next", system-ui, sans-serif', ms = v => Units.ms(v);
const V = window.S88Movers, source = V.name; // (what moves a setting, in plain words: ui/mod-table.js)
const KINDS = window.S88L10n.table(() => ({
  VOICE: msg('moving-kinds-every-layer'),
  FILTER: msg('moving-kinds-filter'),
  AMP: msg('moving-kinds-loudness'),
  ENVELOPES: msg('moving-kinds-envelopes'),
  LFOS: msg('moving-kinds-the-waves'),
  'TRACK/MIX': msg('moving-kinds-level-and-place'),
  INSERTS: msg('moving-kinds-its-effects'),
  EFFECTS: msg('moving-kinds-shared-effects'),
  DAC: msg('moving-kinds-grit'),
  SPEECH: msg('moving-kinds-speech'),
  SINGER: msg('moving-kinds-the-singer'),
  CHOIR: msg('moving-kinds-the-choir'),
  DRIVER: msg('moving-kinds-the-ticks'),
  RACK: msg('moving-kinds-the-rack'),
  VIDEO: msg('moving-kinds-the-picture')
})), RARE = ['DAC', 'SPEECH', 'SINGER', 'CHOIR', 'DRIVER', 'RACK', 'VIDEO'];
const TICKS = window.S88L10n.table(() => ([
  ['arp', msg('moving-ticks-notes'), -24, 24],
  ['pitch', msg('moving-ticks-bend'), -100, 100],
  ['vol', msg('moving-ticks-level'), 0, 15],
  ['duty', msg('moving-ticks-pulse-width'), 0, 7],
  ['noise', msg('moving-ticks-tone-or-noise'), 0, 2],
  ['cube', msg('moving-ticks-cube-x'), 0, 127],
  ['cubeY', msg('moving-ticks-cube-y'), 0, 127],
  ['cubeZ', msg('moving-ticks-cube-z'), 0, 127]
]));
const STARTS = window.S88L10n.table(() => [
  ['MAJOR ARP', msg('moving-start-major-chord')], ['MINOR ARP', msg('moving-start-minor-chord')], ['DUTY SWEEP', msg('moving-start-pulse-sweep')],
  ['PLUCK FADE', msg('moving-start-pluck')], ['NOISE SNARE', msg('moving-start-noise-snare')], ['PITCH TOM', msg('moving-start-falling-tom')],
  ['BUZZ BASS', msg('moving-start-buzz-bass')], ['WAVE BASS', msg('moving-start-wave-bass')], ['VIBRATO', msg('moving-start-late-vibrato')]
]);
document.head.append(h('style', null, `
.mv-cv { display: block; width: 100%; height: 100%; touch-action: none; border-radius: 9px; background: #f3f5f5; outline-offset: 2px } .mv-pills { display: flex; flex-wrap: wrap; gap: 6px; align-content: flex-start; overflow: auto } .pl .mv-pills .pl-b { min-height: 32px; padding: 0 10px; font-size: 13px } .pl .mv-pills .pl-b[aria-pressed=true] { background: var(--c); color: #fff }
.mv-pills > b { flex: 0 0 100%; font-size: 13px; color: var(--pl-soft); font-weight: 600 } .mv-pick.pl-pick { height: 30px; font-size: 13px; max-width: 158px }
.mv-list { overflow: auto; display: flex; flex-direction: column; gap: 7px; padding: 1px 2px } .mv-r { flex: none; display: grid; grid-template-columns: minmax(0, 1.4fr) 12px minmax(0, 1.3fr) minmax(50px, .8fr) 34px 28px; gap: 7px; align-items: center; font-size: 13px } .mv-r .pl-pick { width: 100%; min-width: 0; height: 32px; font-size: 13px } .pl .mv-r > .pl-b { min-height: 32px; min-width: 0; padding: 0 9px; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; justify-content: flex-start; display: block; text-align: left }
.pl .mv-r > .pl-b.bin { min-width: 28px; padding: 0; display: grid; place-items: center } .mv-r output { font-weight: 600; text-align: right; font-variant-numeric: tabular-nums } .mv-r.via { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) } .mv-list p { margin: 0; color: var(--pl-soft) } .mv-r .ar { color: var(--pl-soft) }
.phone .mv-r { grid-template-columns: minmax(0, 1fr) 14px minmax(0, 1fr) 28px; row-gap: 6px } .phone .mv-r .pl-slide, .phone .mv-r [role=slider] { grid-row: 2; grid-column: 1 / 4 } .phone .mv-r output { grid-row: 2 } .phone .mv-r > .bin { grid-row: 1; grid-column: 4 } .phone .mv-r.via { grid-template-columns: 1fr 1fr }
.lfos.rg-pile { display: grid; grid-template-columns: repeat(auto-fill, var(--six)); grid-auto-columns: var(--six); gap: var(--mod); align-content: start; width: 100% } .lfos.one.rg-pile { grid-template: none / repeat(2, minmax(0, 1fr)); grid-auto-flow: row; grid-auto-rows: var(--unit) } .lfos.one > :is(.rg-strip, .lfo-to, .pl-b, .fld) { grid-column: 1 / -1 !important } .lfos.one > .fld:has(> [data-k$=".uni"]) { grid-column: auto !important }
/* (no line of a phone's page has a sign beside its name) */
.lfos.one .rg-pic { display: none } .lfos.one .rg-pic + b { padding-inline-start: calc(var(--mod) * 2) }
.lfos > * { min-width: 0 } .lfos > .rg-strip { height: var(--unit) } .lfos > .rg-strip.mine { box-shadow: inset 0 0 0 2px var(--c) } .lfos > .rg-strip.idle .rg-shape { opacity: .4 } .lfos .rg-name > span > .lfo-n > svg { display: none }
.pl .lfos > .rg-strip > .rg-name { flex: 1 1 0; width: auto; min-width: 0; display: flex; flex-direction: row; align-items: center; justify-content: flex-start; gap: var(--mod); padding-inline-start: calc(var(--mod) * 2) } .lfos .rg-name > span { flex: none; font-weight: 600 } .lfos .rg-shape { order: -1; flex: 0 0 calc(var(--mod) * 9); margin-inline: calc(var(--mod) * 2) 0 } .lfos.one .rg-shape { flex-basis: calc(var(--mod) * 14) }
.lfo-what { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: start; font-size: var(--said); font-weight: 500 } .lfos .idle .lfo-what { color: var(--pl-soft) }
.lfo-to { display: grid; grid-template-columns: minmax(0, 1fr) var(--tap); gap: 0 } .lfo-to > .rg { width: 100% } .pl .lfo-to > .pl-b { min-height: 0; height: var(--unit); padding: 0 !important; display: grid; place-items: center }`));

const CUBE = window.S88L10n.table(() => ({ x: msg('moving-ticks-cube-x'), y: msg('moving-ticks-cube-y'), z: msg('moving-ticks-cube-z') }));
const PICK = {}; let count = 0;
/** the settings of what moves a sound are asked for: the card that has them, with the LFO or the envelope chosen in it. Its id is given */
function show(t, pad, src) {
  const id = t + (pad >= 0 ? '.' + pad : ''), X = PICK[id] || (PICK[id] = { env: '', i: 0, tick: 0 }), i = V.lfo(src), name = M.MOD_SRCS[src];
  if (i >= 0) { X.lfo = i; return 'lfos' + t; }
  if (!/ENV$/.test(name)) return 'routes' + t;
  X.env = name === 'MOD ENV' ? 'menv0' : '';
  return 'env' + t;
}
window.S88Moving = { source, show };
const gesture = () => 'moving' + (++count) + performance.now();
/** a canvas drawn at its size: draw(c, w, h) */
function canvas(label, w, H, draw, o = {}) { const cv = h('canvas', { class: 'mv-cv', tabindex: 0, role: 'application', 'aria-label': label, 'data-k': o.k }), r = Math.max(2, window.devicePixelRatio || 1); w = Math.max(40, Math.floor(w)); H = Math.max(40, Math.floor(H)); cv.width = w * r; cv.height = H * r; cv.style.height = H + 'px'; cv.style.flex = 'none';
  const c = cv.getContext('2d'); cv.redraw = () => { c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, H); c.font = FONT; c.textBaseline = 'middle'; draw(c, w, H); }; cv.redraw(); cv.at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * w / b.width, (e.clientY - b.top) * H / b.height]; };
  cv.drag = (e0, move, end) => { cv.setPointerCapture(e0.pointerId); P.dragging = true; const off = e => { cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', off); cv.removeEventListener('pointercancel', off); P.dragging = false; end(e); }; cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', off); cv.addEventListener('pointercancel', off); }; return cv; }

window.S88Daw.plug('sound', g => {
  const { U, nice, color, heard, homeNote, paint, D, playing } = g, t = U.t, tr = S().tracks[t]; if (!tr || tr.mode === 4) return []; const drum = tr.mode === 3, p = drum ? (tr.kit || [])[U.pad] : tr.patch; if (!p) return []; const col = color(t);
  const now = () => { const x = S().tracks[t]; return drum ? x.kit[U.pad] : x.patch; }, run = (id, args, merge) => C.exec(id, args || {}, { at: { track: t, pad: U.pad }, ...(merge && { merge }) }), can = (id, args) => { const at = A.U, was = [at.track, at.pad]; at.track = t; at.pad = U.pad; const r = C.can(id, args || {}); [at.track, at.pad] = was; return r; };
  const hear = () => { if (!playing()) heard(t, drum ? U.pad : homeNote(S().tracks[t])); }, go = (id, args) => { run(id, args); paint(); }, btn = (label, fn, o = {}) => h('button', { type: 'button', class: 'pl-b' + (o.cls ? ' ' + o.cls : ''), 'data-k': o.k || 'mv:' + label, disabled: o.off, title: o.title, 'aria-label': o.say, 'aria-pressed': o.on == null ? null : String(!!o.on), onclick: fn }, label);
  const pick = (label, list, v, fn, o = {}) => h('select', { class: 'pl-pick mv-pick', 'aria-label': label, 'data-k': o.k || 'mv:' + label, disabled: o.off, onchange: e => fn(list[e.target.selectedIndex][0]) }, list.map(([x, w]) => h('option', { selected: x === v }, w)));

  // ======================================================================= Envelopes: one on a line, and its points in its window (ui/kit/envelope-box.js)
  const ops = (p.ops || []).map((o, k) => k).filter(k => p.ops[k].type !== 'OFF' && p.ops[k].level > 0 && p.ops[k].env), Env = window.S88EnvelopeBox;
  const id = t + (drum ? '.' + U.pad : ''), X = PICK[id] || (PICK[id] = { tick: 0 }), envs = Env.places(t, drum ? U.pad : null).filter(q => q.which !== 'layers');
  const envMod = { id: 'env' + t, name: msg('moving-envelope'), sections: [{ list: envs.map(q => Env.strip({ t, pad: drum ? U.pad : null, which: q.which }, { label: q.name })) }] };

  // ======================================================================= What moves what
  const srcs = M.MOD_SRCS.map((s, i) => [i, source(s)]).slice(1), routes = () => (now().mod || []).map((r, k) => ({ r, k })).filter(q => q.r && q.r.src && M.destId(q.r.dst) !== 'OFF');
  const dst = d => { const o = M.destId(d), m = /^OP ([A-D]) (.*)$/.exec(o); if (m) { const k = 'ABCD'.indexOf(m[1]), j = ops.indexOf(k); return ops.length > 1 && j >= 0 ? msg('app-setting-of-layer', { name: nice(m[2]), index: j + 1 }) : nice(m[2]); } return nice(A.destLabel(o, t, true)).replace(/^Lfo (\d)/, (_, n) => msg('moving-wave', { index: +n })).replace(/^Table ([xyz])$/i, (_, q) => CUBE[q.toLowerCase()]); }, amount = v => Units.number(v, { upTo: Math.abs(v) < 5 ? 1 : 0 }).replace('-', '\u2212');
  /** what can be moved, a kind at a time: the layers the sound has, then the rest */
  const targets = (el, now1, set) => { const G = M.MOD_GROUPS.filter(q => q.dsts.length && (!/^OP /.test(q.id) || ops.includes('ABCD'.indexOf(q.id[3])))), name = q => /^OP /.test(q.id) ? msg('moving-layer-number', { index: ops.indexOf('ABCD'.indexOf(q.id[3])) + 1 }) : KINDS[q.id] || nice(q.name), rare = q => RARE.includes(q.id);
    const tall = b => { if (b && b.style) { b.style.maxHeight = '70vh'; b.style.overflow = 'auto'; const r = b.getBoundingClientRect(); b.style.top = clamp(r.top, 8, Math.max(8, window.innerHeight - r.height - 8)) + 'px'; } }, mark = y => y ? true : null;
    const kind = q => ({ label: name(q), on: mark(q.dsts.includes(now1)), go: () => tall(menu(el, [{ head: name(q) }, ...q.dsts.map(d => ({ label: /^OP /.test(d) ? nice(M.destShort(d)) : dst(d), on: mark(d === now1), go: () => set(d) }))], { label: name(q) })) });
    tall(menu(el, [{ head: msg('moving-what-it-moves') }, ...G.filter(q => !rare(q)).map(kind), '-', { label: msg('moving-more'), go: () => tall(menu(el, G.filter(rare).map(kind), { label: msg('moving-more-to-move') })) }], { label: msg('moving-what-it-moves') })); };
  const add = e => targets(e.currentTarget, '', d => { run('mod.wire', { src: 'LFO 1', dst: d, amt: V.first(d), lfo: {} }); hear(); paint(); }), list = () => { const l = routes(); return h('div', { class: 'mv-list', 'data-scroll': 'routes' }, l.length ? l.map(({ r, k }) => { const o = h('output', null, amount(r.amt)), what = msg('moving-from-to', { source: source(r.src), target: dst(r.dst) });
    return h('div', { class: 'mv-r', role: 'group', 'aria-label': what }, h('select', { class: 'pl-pick', 'aria-label': msg('moving-what-moves-it') + ', ' + source(r.src), 'data-k': 'rsrc' + k, onchange: e => { run('mod.src', { k, value: srcs[e.target.selectedIndex][0] }); hear(); paint(); } }, srcs.map(([i, w]) => h('option', { selected: i === r.src, 'aria-label': w }, window.S88Movers.short(i)))), h('span', { class: 'ar' }, icon('fwd', 12)), btn(P.lfos(dst(r.dst)), e => targets(e.currentTarget, M.destId(r.dst), d => { run('mod.dst', { k, value: d }); hear(); paint(); }), { k: 'rdst' + k, title: dst(r.dst) }),
      slider({ id: 'route.' + t + '.' + k, label: msg('moving-how-far', { what }), value: r.amt, min: -100, max: 100, color: col, set: (v, m) => { v = Math.abs(v) < 5 ? Math.round(v * 10) / 10 : Math.round(v); run('mod.amt', { k, value: v }, m); o.textContent = amount(v); }, done: () => { hear(); paint(); } }), o, h('button', { type: 'button', class: 'pl-b pl-q bin', 'data-k': 'rbin' + k, 'aria-label': msg('moving-remove', { what }), onclick: () => go('mod.remove', { k }) }, icon('close', 13))); }) : h('p', null, msg('moving-nothing-moves-this-sound-by-itself'))); };
  const via = () => { const l = routes(); return h('div', { class: 'mv-list' }, l.map(({ r, k }) => h('div', { class: 'mv-r via' }, h('span', null, P.lfos(dst(r.dst))), h('select', { class: 'pl-pick', 'aria-label': msg('moving-only-as-much-as-for', { value: dst(r.dst) }) + ', ' + (r.via ? source(r.via) : msg('moving-all-of-it')), 'data-k': 'rvia' + k, onchange: e => go('mod.via', { k, value: e.target.selectedIndex }) }, [[0, msg('moving-all-of-it')], ...srcs].map(([i, w]) => h('option', { selected: i === (r.via | 0), 'aria-label': w }, i ? window.S88Movers.short(i) : w)))))); };
  const routeMod = { id: 'routes' + t, name: msg('moving-what-moves-what'), actsW: 84, acts: [h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'addroute', disabled: routes().length >= M.MAX_ROUTES, onclick: add }, icon('plus', 13), msg('moving-add'))], sections: [{ fits: true, w: [5, 5, 6], body: list }], more: () => [routes().length > 0 && { name: msg('moving-only-as-much-as'), w: [3, 3, 4], body: via }, !p.chip && { name: msg('moving-tick-by-tick'), w: [3, 3, 4], body: () => h('div', { class: 'mv-pills' }, h('b', null, msg('moving-notes-levels-and-tones-that-change')), STARTS.map(([n, w]) => btn(w, () => { run('chip.start', { name: n }); hear(); paint(); }, { k: 'tick:' + n }))) }].filter(Boolean) };

  // ======================================================================= LFOs
  const LFO = V.LFOS, used = i => routes().filter(q => q.r.src === LFO[i]);
  if (X.lfo == null) X.lfo = Math.max(0, LFO.findIndex((_, i) => used(i).length));
  const at0 = ['tracks', t, ...(drum ? ['kit', U.pad] : ['patch'])], fresh = window.S88Schema.def(window.S88Schema.patch.fields.lfo.item);
  const lfo = i => ({ ...fresh, ...now().lfo?.[i] });
  function put(i, k, value, merge) {
    if (k === 'shape' || k === 'table') {
      // Older patches may not have all four waves. Make the missing one
      // before asking the command to keep its shape and cube in step.
      merge ||= gesture();
      if (!now().lfo?.[i]) run('lfo.put', { k: i, lfo: {} }, merge);
      return run('lfo.' + k, { k: i, value }, merge);
    }
    return run('lfo.put', { k: i, lfo: { [k]: value } }, merge);
  }
  /** one setting of an LFO as a line. The place in the song is its id, so a controller can be taught to move it */
  const line = (i, k, label, o = {}) => window.S88Controls.control({ id: [...at0, 'lfo', i, k].join('.'), k, label, value: lfo(i)[k] ?? 0, min: 0, max: 100, def: fresh[k], color: col, set: (v, m) => put(i, k, v, m), done: () => { hear(); paint(); }, ...o });
  function list1(i, k, label, names) {
    const selected = k === 'table' ? names.indexOf(lfo(i).table || 'LFO SHAPES') : lfo(i)[k] || 0;
    return h('label', { class: 'fld' }, h('select', {
      class: 'pl-pick', 'aria-label': label, 'data-k': [...at0, 'lfo', i, k].join('.'),
      onchange: e => { put(i, k, e.target.selectedIndex); hear(); paint(); }
    }, names.map((x, n) => h('option', { selected: n === selected }, nice(x)))), h('b', null, label));
  }
  const toggle = (i, k, label) => h('div', { class: 'fld' }, h('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': String(!!lfo(i)[k]), 'aria-label': label, 'data-k': [...at0, 'lfo', i, k].join('.'), onclick: () => { put(i, k, lfo(i)[k] ? 0 : 1); hear(); paint(); } }, h('i')), h('b', null, label));
  const controls = i => ({
    ...(!lfo(i).div && { rate: line(i, 'rate', msg('moves-speed'), { min: Math.min(0, lfo(i).rate), max: 127 }) }),
    depth: line(i, 'depth', msg('moves-amount'))
  });
  /** The selected wave and the sliders beside it share the same controls. */
  function lfoLine(i, parts) {
    const name = msg('moving-wave', { index: i + 1 }), on = routes().filter(q => V.uses(q.r, LFO[i])), what = on.map(q => dst(q.r.dst)).join(', ');
    const e = window.S88Controls.waved(parts, { label: name, color: col, open: X.lfo === i, flip: () => { X.lfo = i; paint(); } }, p => window.S88D.lfoArt(lfo(i).shape, lfo(i))(p));
    e.classList.toggle('idle', !on.length);
    e.classList.toggle('mine', X.lfo === i);
    const b = e.querySelector('.rg-name');
    b.dataset.k = 'lfo' + i;
    b.removeAttribute('aria-expanded');
    b.setAttribute('aria-pressed', String(X.lfo === i));
    b.setAttribute('aria-label', what ? msg('moving-from-to', { source: name, target: what }) : name);
    b.replaceChildren(h('span', null, window.S88Plain.lfos(name)), h('small', { class: 'lfo-what', 'aria-hidden': 'true' }, P.lfos(what || msg('moving-not-used'))));
    return e;
  }
  const wire = e => targets(e.currentTarget, '', d => { run('mod.wire', { src: 'LFO ' + (X.lfo + 1), dst: d, amt: V.first(d), lfo: {} }); hear(); paint(); });
  const reach = ({ r, k }) => { const name = dst(r.dst); return h('div', { class: 'lfo-to' },
    window.S88Controls.control({ id: [...at0, 'mod', k, 'amt'].join('.'), k: 'amt', label: name, value: r.amt, min: -100, max: 100, step: 0.1, def: 0, mid: true, color: col, format: amount, set: (v, m) => run('mod.amt', { k, value: Math.abs(v) < 5 ? Math.round(v * 10) / 10 : Math.round(v) }, m), done: () => { hear(); paint(); } }),
    h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'lfobin' + k, 'aria-label': msg('moving-remove', { what: name }), title: msg('moving-remove', { what: name }), onclick: () => go('mod.remove', { k }) }, icon('close', 13))); };
  /** where it starts, how late it comes in, how round it is, and what begins it again */
  const finer = i => [
    line(i, 'phase', msg('moves-starts-at')),
    line(i, 'delay', msg('moves-comes-in'), { max: window.S88Schema.patch.fields.lfo.item.fields.delay.max, format: ms }),
    line(i, 'glide', msg('moves-smooth')),
    toggle(i, 'uni', msg('moves-only-up')), toggle(i, 'retrig', msg('moves-with-each-note')),
    ...(cube ? [
      list1(i, 'table', msg('moves-which-cube'), window.S88D.tableSets(S()).map(s => s.name)),
      line(i, 'pos', msg('moves-can-through-the-cube-x'), { max: 127 }),
      line(i, 'posY', msg('moves-can-through-the-cube-y'), { max: 127 })
    ] : [])
  ];
  function lfos(w, H, tall) {
    const i = X.lfo, phone = innerWidth < 640 || w < 480, rows = Math.max(4, tall);
    const parts = controls(i);
    const own = [list1(i, 'shape', msg('moves-shape'), M.LFO_SHAPES),
      list1(i, 'div', msg('moves-in-time'), M.LFO_DIVS),
      parts.rate, parts.depth, ...finer(i), ...used(i).map(reach),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'lfoto', 'aria-haspopup': 'menu', disabled: routes().length >= M.MAX_ROUTES, onclick: wire }, icon('plus', 13), h('span', null, window.S88Plain.lfos(msg('moving-lfo-moves', { index: i + 1 }))))].filter(Boolean);
    const waves = LFO.map((_, k) => {
      const e = lfoLine(k, k === i ? parts : controls(k));
      e.style.gridColumn = '1';
      return e;
    });
    if (!phone) own.forEach((e, n) => {
      e.style.gridColumn = String(2 + Math.floor(n / rows));
      e.style.gridRow = String(1 + n % rows);
    });
    return h('div', { class: 'lfos rg-pile' + (phone ? ' one' : ''),
      style: phone ? {} : { 'grid-template-rows': `repeat(${rows}, var(--unit))` }
    }, waves, own);
  }
  // (every setting stands in the card: as many columns as they need beside the four waves)
  const cube = M.LFO_SHAPES[lfo(X.lfo).shape] === 'CUBE';
  const lines = 10 + used(X.lfo).length - (lfo(X.lfo).div ? 1 : 0) + (cube ? 3 : 0);
  const wide = tall => 2 + 2 * Math.ceil(lines / Math.max(4, tall));
  const lfoMod = { id: 'lfos' + t, name: msg('moving-lfos'), sections: [{ fits: true, w: (room, tall) => Array(3).fill(wide(tall)), body: lfos }] };

  // ======================================================================= Tick by tick
  const chip = () => now().chip || {}, mac = () => { const m = chip()[TICKS[X.tick][0]]; return m && Array.isArray(m.v) ? m : { v: [], loop: -1, rel: -1, mode: 0 }; };
  function ticks(w, H) {
    const draw = c => { const m = mac(), [key, , lo, hi] = TICKS[X.tick], n = m.v.length, cw = w / Math.max(1, n), a = Math.min(lo, ...m.v), b = Math.max(hi, ...m.v), y = v => 8 + (1 - (v - a) / (b - a)) * (H - 30), z = y(a < 0 ? 0 : a); if (!n) { c.fillStyle = '#5d6467'; c.fillText(msg('moving-press-to-begin'), 12, H / 2); return; } if (m.loop >= 0) { c.fillStyle = 'rgba(28,30,33,.08)'; c.fillRect(m.loop * cw, 0, w - m.loop * cw, H - 18); }
      m.v.forEach((v, i) => { c.fillStyle = col; c.beginPath(); c.roundRect(i * cw + 1.5, Math.min(z, y(v)) - 1.5, Math.max(2, cw - 3), Math.abs(z - y(v)) + 3, 2); c.fill(); if (cw > 22) { c.fillStyle = INK; c.textAlign = 'center'; c.fillText(key === 'noise' ? 'TLS'[v] || v : String(v).replace('-', '\u2212'), i * cw + cw / 2, H - 8); c.textAlign = 'left'; } }); if (m.rel >= 0) { c.fillStyle = INK; c.fillRect(m.rel * cw, 0, 2, H - 18); } };
    const cv = canvas(msg('moving-ticks-help', { name: TICKS[X.tick][1] }), w, H, draw, { k: 'ticks' }); cv.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); const id1 = gesture(); let last = null; const put = e => { const m = mac(), [, , lo, hi] = TICKS[X.tick], v = m.v.length ? m.v.slice() : Array(8).fill(X.tick === 2 ? 15 : 0), a = Math.min(lo, ...v), b = Math.max(hi, ...v), [x, Y] = cv.at(e), i = clamp(Math.floor(x / w * v.length), 0, v.length - 1), q = Math.round(a + clamp(1 - (Y - 8) / (H - 30), 0, 1) * (b - a)); for (let j = last == null ? i : last; ; j += Math.sign(i - j)) { v[j] = q; if (j === i) break; } last = i; run('chip.set', { mac: X.tick, v, loop: m.loop, rel: m.rel, mode: m.mode }, id1); cv.redraw(); }; put(ev); cv.drag(ev, put, () => { hear(); paint(); }); }); return cv;
  }
  const tickSet = () => { const m = mac(), n = m.v.length, places = [[-1, msg('moving-no-tick')]].concat(Array.from({ length: n }, (_, i) => [i, msg('moving-tick', { index: i + 1 })])), put = o => { run('chip.set', { mac: X.tick, v: m.v, loop: m.loop, rel: m.rel, mode: m.mode, ...o }); hear(); paint(); }; return h('div', { class: 'mv-pills' }, h('b', null, msg('moving-how-many-ticks')), btn(msg('moving-fewer'), () => put({ v: m.v.slice(0, -1), loop: Math.min(m.loop, n - 2), rel: Math.min(m.rel, n - 2) }), { off: n < 2 }), btn(msg('app-more'), () => put({ v: m.v.concat(m.v[n - 1] ?? 0) }), { k: 'mv:moreticks', off: n >= 64 }), h('b', null, msg('moving-goes-back-to')), pick(msg('moving-goes-back-to'), places, m.loop, v => put({ loop: v })), h('b', null, msg('moving-goes-on-to-when-let-go')), pick(msg('moving-goes-on-to-when-let-go'), places, m.rel, v => put({ rel: v }))); };
  const tickMod = p.chip && { id: 'ticks' + t, name: msg('moving-tick-by-tick'), actsW: 160, acts: [pick(msg('moving-which-ticks'), TICKS.map((q, i) => [i, q[1]]).filter(([i]) => i < 5 || ops.some(k => p.ops[k].type === 'TABLE')), X.tick, v => { X.tick = v; paint(); }, { k: 'whichtick' })], sections: [{ w: [4, 4, 6], body: ticks }], more: () => [{ name: msg('moving-going-round'), w: [3, 3, 4], body: tickSet }, { name: msg('moving-begin-again-with'), w: [3, 3, 4], body: () => h('div', { class: 'mv-pills' }, STARTS.map(([n, w]) => btn(w, () => { run('chip.start', { name: n }); hear(); paint(); }, { k: 'tick:' + n })), btn(msg('moving-take-the-ticks-off'), () => go('chip.remove'), { cls: 'bad' })) }] };
  return [envMod, lfoMod, routeMod, tickMod].filter(Boolean);
});
})();
