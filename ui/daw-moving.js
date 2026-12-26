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
const SRC = window.S88L10n.table(() => ({
  'MOD ENV': msg('moving-src-free-envelope'),
  'LFO 1': msg('moving-src-wave-1'),
  'LFO 2': msg('moving-src-wave-2'),
  'LFO 3': msg('moving-src-wave-3'),
  'LFO 4': msg('moving-src-wave-4'),
  'GLOBAL LFO': msg('moving-src-the-song-s-wave'),
  VELOCITY: msg('moving-src-how-hard'),
  KEY: msg('moving-src-which-key'),
  'MOD WHEEL': msg('moving-src-mod-wheel'),
  RANDOM: msg('moving-src-chance'),
  'AMP ENV': msg('moving-src-loudness-envelope'),
  LANE: msg('moving-src-a-step-lane'),
  SINGER: msg('moving-src-the-singer'),
  'RELEASE VEL': msg('moving-src-how-it-is-let-go'),
  PRESSURE: msg('moving-src-pressure'),
  SLIDE: msg('moving-src-finger-slide'),
  BEND: msg('moving-src-pitch-bend')
}));
/** what moves a setting, in plain words: a wave, a place on a path, how hard a key is played */
const source = name => {
  const path = /^PATH (\d) (\w)$/.exec(name);
  return path ? msg('moving-src-path', { index: +path[1], axis: path[2] }) : SRC[name] || (name === 'OFF' ? msg('moving-src-nothing') : name);
};
window.S88Moving = { source };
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
const SHAPES = window.S88L10n.table(() => ([
  [null, msg('moving-shapes-attack-decay-hold')],
  ['pluck', msg('moving-shapes-pluck')],
  ['swell', msg('moving-shapes-swell')],
  ['tail30', msg('moving-shapes-long-tail')],
  ['pulse', msg('moving-shapes-pulse')],
  ['bounce', msg('moving-shapes-bounce')],
  ['stair', msg('moving-shapes-stairs')]
])), LOOPS = window.S88L10n.table(() => ({
  NONE: msg('moving-loops-no'),
  REPEAT: msg('moving-loops-again-and-again'),
  ALTERNATE: msg('moving-loops-there-and-back'),
  HOLD: msg('moving-loops-stay-at-the-end')
}));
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
/** a layer's name, with its number where there are several */
const layerName = (name, index) => (index ? msg('moving-layer-named', { name, index }) : name);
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
.lfos.rg-pile { display: grid; grid-template-columns: repeat(auto-fill, var(--six)); grid-auto-columns: var(--six); gap: var(--mod); align-content: start; width: 100% } .lfos.one.rg-pile { grid-template: none / repeat(2, minmax(0, 1fr)); grid-auto-flow: row; grid-auto-rows: var(--unit) } .lfos.one > :is(.rg-strip, .lfo-to, .pl-b, .fld) { grid-column: 1 / -1 !important }
.lfos > * { min-width: 0 } .lfos > .rg-strip { height: var(--unit) } .lfos > .rg-strip.mine { box-shadow: inset 0 0 0 2px var(--c) } .lfos > .rg-strip.idle .rg-shape { opacity: .4 }
.pl .lfos > .rg-strip > .rg-name { flex: 1 1 0; width: auto; min-width: 0; display: flex; flex-direction: row; align-items: center; justify-content: flex-start; gap: var(--mod); padding-inline-start: calc(var(--mod) * 2) } .lfos .rg-name > span { flex: none; font-weight: 600 } .lfos .rg-shape { flex: 0 0 calc(var(--mod) * 9); margin-inline-start: var(--mod) } .lfos.one .rg-shape { flex-basis: calc(var(--mod) * 14) }
.lfo-what { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: start; font-size: var(--said); font-weight: 500 } .lfos .idle .lfo-what { color: var(--pl-soft) }
.lfo-to { display: grid; grid-template-columns: minmax(0, 1fr) var(--tap); gap: 0 } .lfo-to > .rg { width: 100% } .pl .lfo-to > .pl-b { min-height: 0; height: var(--unit); padding: 0 !important; display: grid; place-items: center }`));

const CUBE = window.S88L10n.table(() => ({ x: msg('moving-ticks-cube-x'), y: msg('moving-ticks-cube-y'), z: msg('moving-ticks-cube-z') }));
const PICK = {}; let count = 0; const gesture = () => 'moving' + (++count) + performance.now();
/** the curve between two points, as the engine bends it */
const bend = (u, c) => { c /= 100; return Math.abs(c) < 0.001 ? u : (1 - Math.exp(-6 * c * u)) / (1 - Math.exp(-6 * c)); };
/** a canvas drawn at its size: draw(c, w, h) */
function canvas(label, w, H, draw, o = {}) { const cv = h('canvas', { class: 'mv-cv', tabindex: 0, role: 'application', 'aria-label': label, 'data-k': o.k }), r = Math.max(2, window.devicePixelRatio || 1); w = Math.max(40, Math.floor(w)); H = Math.max(40, Math.floor(H)); cv.width = w * r; cv.height = H * r; cv.style.height = H + 'px'; cv.style.flex = 'none';
  const c = cv.getContext('2d'); cv.redraw = () => { c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, H); c.font = FONT; c.textBaseline = 'middle'; draw(c, w, H); }; cv.redraw(); cv.at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * w / b.width, (e.clientY - b.top) * H / b.height]; };
  cv.drag = (e0, move, end) => { cv.setPointerCapture(e0.pointerId); P.dragging = true; const off = e => { cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', off); cv.removeEventListener('pointercancel', off); P.dragging = false; end(e); }; cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', off); cv.addEventListener('pointercancel', off); }; return cv; }

window.S88Daw.plug('sound', g => {
  const { U, nice, color, heard, homeNote, paint, D, playing } = g, t = U.t, tr = S().tracks[t]; if (!tr || tr.mode === 4) return []; const drum = tr.mode === 3, p = drum ? (tr.kit || [])[U.pad] : tr.patch; if (!p) return []; const col = color(t);
  const now = () => { const x = S().tracks[t]; return drum ? x.kit[U.pad] : x.patch; }, run = (id, args, merge) => C.exec(id, args || {}, { at: { track: t, pad: U.pad }, ...(merge && { merge }) }), can = (id, args) => { const at = A.U, was = [at.track, at.pad]; at.track = t; at.pad = U.pad; const r = C.can(id, args || {}); [at.track, at.pad] = was; return r; };
  const hear = () => { if (!playing()) heard(t, drum ? U.pad : homeNote(S().tracks[t])); }, go = (id, args) => { run(id, args); paint(); }, btn = (label, fn, o = {}) => h('button', { type: 'button', class: 'pl-b' + (o.cls ? ' ' + o.cls : ''), 'data-k': o.k || 'mv:' + label, disabled: o.off, title: o.title, 'aria-label': o.say, 'aria-pressed': o.on == null ? null : String(!!o.on), onclick: fn }, label);
  const pick = (label, list, v, fn, o = {}) => h('select', { class: 'pl-pick mv-pick', 'aria-label': label, 'data-k': o.k || 'mv:' + label, disabled: o.off, onchange: e => fn(list[e.target.selectedIndex][0]) }, list.map(([x, w]) => h('option', { selected: x === v }, w)));

  // ======================================================================= Envelope
  const ops = (p.ops || []).map((o, k) => k).filter(k => p.ops[k].type !== 'OFF' && p.ops[k].level > 0 && p.ops[k].env), names = [...ops.map((k, j) => ['op' + k, layerName(SI.ofOp ? SI.ofOp(p.ops[k]).name : msg('moving-layer'), ops.length > 1 ? j + 1 : 0)]), ['menv0', msg('moving-free-envelope')]];
  const id = t + (drum ? '.' + U.pad : ''), X = PICK[id] || (PICK[id] = { env: names[0][0], i: 0, tick: 0 }); if (!names.some(n => n[0] === X.env)) X.env = names[0][0]; const at = X.env === 'menv0' ? { where: 'menv', k: 0 } : { where: 'op', k: +X.env.slice(2) };
  const env = () => { const q = now(); return (at.where === 'menv' ? q.menv : q.ops[at.k].env) || { a: 5, d: 300, s: 0, r: 300 }; }, e0 = env(), drawn = e0.pts && e0.pts.length > 0;
  /** the stops of the picture, [ms from the one before, level, bend, name] and where the key is let go */
  const stops = e => e.pts && e.pts.length ? e.pts.map(q => [q[0], q[1], q[2] || 0]) : [[e.a || 0, 100, 0], [e.d || 0, e.s ?? 80, 45]], wide = v => Math.cbrt(Math.max(0, v) / 1000);
  const lay = (e, w, k0) => { const l = stops(e), r = wide(e.r || 0), hold = 0.35, sum = l.reduce((n, q) => n + wide(q[0]) + 0.12, 0) + hold + r + 0.12, k = k0 || (w - 24) / Math.max(sum * 1.12, 2.4); let x = 10; const xs = l.map(q => x += (wide(q[0]) + 0.12) * k); return { l, k, xs, off: x + hold * k, end: x + (hold + r + 0.12) * k }; };
  let scale = 0; const ends = e => { const l = stops(e), s = e.pts && e.pts.length ? (e.sus >= 0 && e.sus != null ? l[e.sus] : l[l.length - 1]) : l[1]; return s[1]; };
  function envelope(w, H) {
    const y = (v, e) => 10 + (1 - (e.inv ? 100 - v : v) / 100) * (H - 34), lv = (q, e) => { const v = clamp((1 - (q - 10) / (H - 34)) * 100, 0, 100); return Math.round(e.inv ? 100 - v : v); };
    const draw = c => { const e = env(), { l, xs, off, end } = lay(e, w, scale), last = ends(e); let px = 10, pv = 0; c.fillStyle = '#dfe4e4'; c.fillRect(0, H - 20, w, 1); if (e.pts && e.loop && e.loop !== 'NONE' && e.ls >= 0 && e.le >= 0) { c.fillStyle = 'rgba(28,30,33,.09)'; c.fillRect(xs[e.ls], 0, Math.max(3, xs[e.le] - xs[e.ls]), H - 20); }
      c.beginPath(); c.moveTo(px, y(0, e)); l.forEach((q, i) => { for (let n = 1; n <= 24; ++n) c.lineTo(px + (xs[i] - px) * n / 24, y(pv + (q[1] - pv) * bend(n / 24, q[2]), e)); px = xs[i]; pv = q[1]; }); c.lineTo(off, y(pv, e)); for (let n = 1; n <= 24; ++n) c.lineTo(off + (end - off) * n / 24, y(last * (1 - bend(n / 24, 45)), e));
      c.strokeStyle = col; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke(); c.lineTo(end, y(0, e)); c.lineTo(10, y(0, e)); c.closePath(); c.globalAlpha = 0.14; c.fillStyle = col; c.fill(); c.globalAlpha = 1; c.setLineDash([3, 4]); c.strokeStyle = '#8c9395'; c.lineWidth = 1.25; c.beginPath(); c.moveTo(off, 6); c.lineTo(off, H - 20); c.stroke(); c.setLineDash([]);
      const dot = (x, v, i) => { c.beginPath(); c.arc(x, y(v, e), i === X.i ? 7 : 5.5, 0, 7); c.fillStyle = i === X.i ? col : '#fff'; c.fill(); c.strokeStyle = col; c.lineWidth = 2.5; c.stroke(); }; l.forEach((q, i) => dot(xs[i], q[1], i)); dot(end, 0, l.length); if (e.pts && e.sus >= 0 && xs[e.sus] != null) { c.fillStyle = INK; c.fillRect(xs[e.sus] - 1, y(l[e.sus][1], e) + 9, 2, H - 24 - y(l[e.sus][1], e)); }
      const i = X.i, word = i >= l.length ? msg('moving-point-release', { time: ms(e.r || 0) }) : e.pts && e.pts.length ? msg('moving-point-at', { index: i + 1, time: ms(l[i][0]), level: Units.percent(l[i][1]) }) : i ? msg('moving-point-decay', { time: ms(e.d || 0), level: Units.percent(l[1][1]) }) : msg('moving-point-attack', { time: ms(e.a || 0) }); c.fillStyle = INK; c.fillText(word, 10, H - 9); };
    X.i = clamp(X.i, 0, stops(e0).length); const cv = canvas(msg('moving-envelope-left-and-right-choose-a'), w, H, draw, { k: 'envelope' });
    const set = (i, time, level, merge) => { const e = env(); time = Math.round(clamp(time, 0, 30000)); if (i >= stops(e).length) run('env.put', { ...at, env: { r: Math.min(time, 30000) } }, merge); else if (e.pts && e.pts.length) run('env.put', { ...at, env: { pts: e.pts.map((q, j) => j === i ? [time, level, q[2] || 0] : q) } }, merge); else run('env.put', { ...at, env: i ? { d: Math.min(time, 10000), s: level } : { a: Math.min(time, 10000) } }, merge); cv.redraw(); };
    const near = ([x, Y]) => { const e = env(), q = lay(e, w), all = q.xs.map((a, i) => [a, y(q.l[i][1], e)]).concat([[q.end, y(0, e)]]); let best = -1, d = 22; all.forEach(([a, b], i) => { const z = Math.hypot(a - x, b - Y); if (z < d) { d = z; best = i; } }); return best; };
    cv.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); cv.focus({ preventScroll: true }); const q = cv.at(ev), i = near(q), m = gesture(), e = env(), L = lay(e, w); scale = L.k;
      if (i >= 0) { X.i = i; if (e.pts) run('env.pick', { ...at, i: Math.min(i, e.pts.length - 1) }); const from = i >= L.l.length ? L.off : i ? L.xs[i - 1] : 10; cv.redraw(); cv.drag(ev, z => { const [x, Y] = cv.at(z), u = Math.max(0, (x - from) / L.k - 0.12); set(i, u ** 3 * 1000, lv(Y, e), m); }, () => { scale = 0; hear(); paint(); }); return; }
      const j = L.xs.findIndex(x => q[0] < x); if (j < 0 || !e.pts) { scale = 0; return; } const c0 = e.pts[j][2] || 0, up = (e.pts[j][1] >= (j ? e.pts[j - 1][1] : 0)) !== !!e.inv; X.i = j; cv.drag(ev, z => { const d = (q[1] - cv.at(z)[1]) * (up ? 1 : -1); run('env.put', { ...at, env: { pts: env().pts.map((r, n) => n === j ? [r[0], r[1], clamp(Math.round(c0 + d), -100, 100)] : r) } }, m); cv.redraw(); }, () => { scale = 0; hear(); paint(); }); });
    cv.addEventListener('dblclick', ev => { const e = env(), q = cv.at(ev), i = near(q), L = lay(e, w); if (!e.pts || !e.pts.length) return; if (i >= 0 && i < e.pts.length) { run('env.pick', { ...at, i }); go('env.remove', at); return; } const j = L.xs.findIndex(x => q[0] < x); if (j < 0 || e.pts.length >= M.MSEG_MAX) return; const from = j ? L.xs[j - 1] : 10, a = Math.round(Math.max(0, (q[0] - from) / L.k - 0.12) ** 3 * 1000), sh = v => v != null && v >= j ? v + 1 : v, pts = e.pts.map(r => r.slice()); pts.splice(j, 1, [a, lv(q[1], e), 0], [Math.max(0, pts[j][0] - a), pts[j][1], pts[j][2]]); X.i = j; go('env.put', { ...at, env: { pts, sus: sh(e.sus ?? -1), ls: sh(e.ls ?? -1), le: sh(e.le ?? -1) } }); });
    cv.addEventListener('keydown', ev => { const e = env(), l = stops(e), side = { ArrowLeft: -1, ArrowRight: 1 }[ev.key], up = { ArrowUp: 1, ArrowDown: -1 }[ev.key]; if (!side && !up) { if ((ev.key === 'Delete' || ev.key === 'Backspace') && e.pts && X.i < e.pts.length) { ev.preventDefault(); ev.stopPropagation(); run('env.pick', { ...at, i: X.i }); go('env.remove', at); } return; } ev.preventDefault(); ev.stopPropagation();
      if (side && !ev.shiftKey) { X.i = clamp(X.i + side, 0, l.length); cv.redraw(); return; } const q = l[X.i] || [e.r || 0, 0], T = q[0]; set(X.i, side ? T + side * Math.max(1, T * 0.1) : T, clamp(Math.round(q[1] + (up || 0) * 4), 0, 100), 'mv.key'); });
    return cv;
  }
  const shape = drawn ? '' : null, points = () => { const e = env(), i = Math.min(X.i, e.pts.length - 1), one = c => { run('env.pick', { ...at, i }); go(c, at); };
    return h('div', { class: 'mv-pills' }, h('b', null, msg('moving-point', { index: (i + 1) })), btn(msg('moving-add-one-after'), () => { one('env.add'); X.i = i + 1; paint(); }, { off: e.pts.length >= M.MSEG_MAX }), btn(msg('app-remove'), () => one('env.remove'), { k: 'mv:rempoint', off: e.pts.length < 2, cls: 'bad' }), btn(msg('moving-hold-here'), () => one('env.sus'), { on: e.sus === i, title: msg('moving-it-waits-here-while-the-key') }), h('b', null, msg('moving-going-round')), pick(msg('moving-going-round'), Object.entries(LOOPS), e.loop || 'NONE', v => { const n = A.MSEG_LOOPS.indexOf(v), q = env(); run('env.put', { ...at, env: { loop: A.MSEG_LOOPS[n], ...(n && !(q.ls >= 0) ? { ls: 0 } : {}), ...(n && !(q.le >= 0) ? { le: q.pts.length - 1 } : {}) } }); hear(); paint(); }), btn(msg('moving-from-here'), () => one('env.ls'), { on: e.ls === i }), btn(msg('moving-to-here'), () => one('env.le'), { on: e.le === i }), btn(msg('moving-upside-down'), () => go('env.invert', at), { on: !!e.inv })); };
  const envMod = { id: 'env' + t, name: msg('moving-envelope'), actsW: 160, acts: [pick(msg('moving-which-envelope'), names, X.env, v => { X.env = v; X.i = 0; paint(); }, { k: 'whichenv' })], sections: [{ w: [4, 4, 6], body: envelope }], more: () => [{ name: msg('moving-shape'), w: [3, 3, 4], body: () => h('div', { class: 'mv-pills' }, SHAPES.map(([q, w]) => btn(w, () => { X.i = 0; run('env.shape', { ...at, ...(q ? { shape: q } : {}) }); hear(); paint(); }, { k: 'shape:' + (q || 'plain'), on: q ? null : shape == null })), !drawn && btn(msg('moving-draw-it-in-points'), () => go('env.mseg', at), { k: 'shape:points' }), at.where === 'menv' && h('b', null, msg('moving-the-free-envelope-moves-nothing-until'))) }, drawn && { name: msg('moving-points'), w: [3, 3, 4], body: points }].filter(Boolean) };

  // ======================================================================= What moves what
  const srcs = M.MOD_SRCS.map((s, i) => [i, source(s)]).slice(1), routes = () => (now().mod || []).map((r, k) => ({ r, k })).filter(q => q.r && q.r.src && M.destId(q.r.dst) !== 'OFF');
  const dst = d => { const o = M.destId(d), m = /^OP ([A-D]) (.*)$/.exec(o); if (m) { const k = 'ABCD'.indexOf(m[1]), j = ops.indexOf(k); return ops.length > 1 && j >= 0 ? msg('app-setting-of-layer', { name: nice(m[2]), index: j + 1 }) : nice(m[2]); } return nice(A.destLabel(o, t, true)).replace(/^Lfo (\d)/, (_, n) => msg('moving-wave', { index: +n })).replace(/^Table ([xyz])$/i, (_, q) => CUBE[q.toLowerCase()]); }, amount = v => Units.number(v, { upTo: Math.abs(v) < 5 ? 1 : 0 }).replace('-', '\u2212');
  /** what can be moved, a kind at a time: the layers the sound has, then the rest */
  const targets = (el, now1, set) => { const G = M.MOD_GROUPS.filter(q => q.dsts.length && (!/^OP /.test(q.id) || ops.includes('ABCD'.indexOf(q.id[3])))), name = q => /^OP /.test(q.id) ? msg('moving-layer-number', { index: ops.indexOf('ABCD'.indexOf(q.id[3])) + 1 }) : KINDS[q.id] || nice(q.name), rare = q => RARE.includes(q.id);
    const tall = b => { if (b && b.style) { b.style.maxHeight = '70vh'; b.style.overflow = 'auto'; const r = b.getBoundingClientRect(); b.style.top = clamp(r.top, 8, Math.max(8, window.innerHeight - r.height - 8)) + 'px'; } }, mark = y => y ? true : null;
    const kind = q => ({ label: name(q), on: mark(q.dsts.includes(now1)), go: () => tall(menu(el, [{ head: name(q) }, ...q.dsts.map(d => ({ label: /^OP /.test(d) ? nice(M.destShort(d)) : dst(d), on: mark(d === now1), go: () => set(d) }))], { label: name(q) })) });
    tall(menu(el, [{ head: msg('moving-what-it-moves') }, ...G.filter(q => !rare(q)).map(kind), '-', { label: msg('moving-more'), go: () => tall(menu(el, G.filter(rare).map(kind), { label: msg('moving-more-to-move') })) }], { label: msg('moving-what-it-moves') })); };
  const add = e => targets(e.currentTarget, '', d => { run('mod.wire', { src: 'LFO 1', dst: d, amt: 25, lfo: {} }); hear(); paint(); }), list = () => { const l = routes(); return h('div', { class: 'mv-list', 'data-scroll': 'routes' }, l.length ? l.map(({ r, k }) => { const o = h('output', null, amount(r.amt)), what = msg('moving-from-to', { source: SRC[M.MOD_SRCS[r.src]] || '', target: dst(r.dst) });
    return h('div', { class: 'mv-r', role: 'group', 'aria-label': what }, h('select', { class: 'pl-pick', 'aria-label': msg('moving-what-moves-it'), 'data-k': 'rsrc' + k, onchange: e => { run('mod.src', { k, value: srcs[e.target.selectedIndex][0] }); hear(); paint(); } }, srcs.map(([i, w]) => h('option', { selected: i === r.src }, w))), h('span', { class: 'ar' }, icon('fwd', 12)), btn(dst(r.dst), e => targets(e.currentTarget, M.destId(r.dst), d => { run('mod.dst', { k, value: d }); hear(); paint(); }), { k: 'rdst' + k, title: dst(r.dst) }),
      slider({ id: 'route.' + t + '.' + k, label: msg('moving-how-far', { what }), value: r.amt, min: -100, max: 100, color: col, set: (v, m) => { v = Math.abs(v) < 5 ? Math.round(v * 10) / 10 : Math.round(v); run('mod.amt', { k, value: v }, m); o.textContent = amount(v); }, done: () => { hear(); paint(); } }), o, h('button', { type: 'button', class: 'pl-b pl-q bin', 'data-k': 'rbin' + k, 'aria-label': msg('moving-remove', { what }), onclick: () => go('mod.remove', { k }) }, icon('close', 13))); }) : h('p', null, msg('moving-nothing-moves-this-sound-by-itself'))); };
  const via = () => { const l = routes(); return h('div', { class: 'mv-list' }, l.map(({ r, k }) => h('div', { class: 'mv-r via' }, h('span', null, dst(r.dst)), h('select', { class: 'pl-pick', 'aria-label': msg('moving-only-as-much-as-for', { value: dst(r.dst) }), 'data-k': 'rvia' + k, onchange: e => go('mod.via', { k, value: e.target.selectedIndex }) }, [[0, msg('moving-all-of-it')], ...srcs].map(([i, w]) => h('option', { selected: i === (r.via | 0) }, w)))))); };
  const routeMod = { id: 'routes' + t, name: msg('moving-what-moves-what'), actsW: 84, acts: [h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'addroute', disabled: routes().length >= M.MAX_ROUTES, onclick: add }, icon('plus', 13), msg('moving-add'))], sections: [{ fits: true, w: [5, 5, 6], body: list }], more: () => [routes().length > 0 && { name: msg('moving-only-as-much-as'), w: [3, 3, 4], body: via }, !p.chip && { name: msg('moving-tick-by-tick'), w: [3, 3, 4], body: () => h('div', { class: 'mv-pills' }, h('b', null, msg('moving-notes-levels-and-tones-that-change')), STARTS.map(([n, w]) => btn(w, () => { run('chip.start', { name: n }); hear(); paint(); }, { k: 'tick:' + n }))) }].filter(Boolean) };

  // ======================================================================= LFOs
  const LFO = [2, 3, 12, 13], used = i => routes().filter(q => q.r.src === LFO[i]);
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
    const name = msg('moving-wave', { index: i + 1 }), on = used(i), what = on.map(q => dst(q.r.dst)).join(', ');
    const e = window.S88Controls.waved(parts, { label: name, color: col, open: X.lfo === i, flip: () => { X.lfo = i; paint(); } }, p => window.S88D.lfoArt(lfo(i).shape, lfo(i))(p));
    e.classList.toggle('idle', !on.length);
    e.classList.toggle('mine', X.lfo === i);
    const b = e.querySelector('.rg-name');
    b.dataset.k = 'lfo' + i;
    b.removeAttribute('aria-expanded');
    b.setAttribute('aria-pressed', String(X.lfo === i));
    b.setAttribute('aria-label', what ? msg('moving-from-to', { source: name, target: what }) : name);
    b.replaceChildren(h('span', null, name), h('small', { class: 'lfo-what', 'aria-hidden': 'true' }, what || msg('moving-not-used')));
    return e;
  }
  /** pitch is moved by a few cents at first, everything else by a quarter */
  const start = d => { const u = A.modLo.unitOf({ dst: d }); return u.unit === 'ct' ? u.unshow(10) : 25; };
  const wire = e => targets(e.currentTarget, '', d => { run('mod.wire', { src: 'LFO ' + (X.lfo + 1), dst: d, amt: start(d), lfo: {} }); hear(); paint(); });
  const reach = ({ r, k }) => { const name = dst(r.dst); return h('div', { class: 'lfo-to' },
    window.S88Controls.control({ id: [...at0, 'mod', k, 'amt'].join('.'), k: 'amt', label: name, value: r.amt, min: -100, max: 100, step: 0.1, def: 0, mid: true, color: col, format: amount, set: (v, m) => run('mod.amt', { k, value: Math.abs(v) < 5 ? Math.round(v * 10) / 10 : Math.round(v) }, m), done: () => { hear(); paint(); } }),
    h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'lfobin' + k, 'aria-label': msg('moving-remove', { what: name }), title: msg('moving-remove', { what: name }), onclick: () => go('mod.remove', { k }) }, icon('close', 13))); };
  function lfos(w, H) {
    const i = X.lfo, phone = innerWidth < 640 || w < 480, rows = Math.max(4, Math.floor((H + 6) / 42));
    const parts = controls(i);
    const own = [list1(i, 'shape', msg('moves-shape'), M.LFO_SHAPES),
      list1(i, 'div', msg('moves-in-time'), M.LFO_DIVS),
      parts.rate, parts.depth, ...used(i).map(reach),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'lfoto', 'aria-haspopup': 'menu', disabled: routes().length >= M.MAX_ROUTES, onclick: wire }, icon('plus', 13), h('span', null, msg('moving-lfo-moves', { index: i + 1 })))].filter(Boolean);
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
  const lines = 5 + used(X.lfo).length - (lfo(X.lfo).div ? 1 : 0), wide1 = 4 + (lines > 5 ? 2 : 0);
  const lfoMod = { id: 'lfos' + t, name: msg('moving-lfos'), sections: [{ fits: true, w: [wide1, wide1, wide1], body: lfos }], more: () => [{ name: msg('moving-wave', { index: X.lfo + 1 }), list: (i => [
    line(i, 'phase', msg('moves-starts-at')), line(i, 'delay', msg('moves-comes-in'), { max: window.S88Schema.patch.fields.lfo.item.fields.delay.max, format: ms }), line(i, 'glide', msg('moves-smooth')), toggle(i, 'retrig', msg('moves-with-each-note')), toggle(i, 'uni', msg('moves-only-up')),
    ...(M.LFO_SHAPES[lfo(i).shape] === 'CUBE' ? [
      list1(i, 'table', msg('moves-which-cube'), window.S88D.tableSets(S()).map(s => s.name)),
      line(i, 'pos', msg('moves-can-through-the-cube-x'), { max: 127 }),
      line(i, 'posY', msg('moves-can-through-the-cube-y'), { max: 127 })
    ] : [])])(X.lfo) }] };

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
