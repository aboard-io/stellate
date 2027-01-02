// THE PANELS OF THE INSTRUMENTS THAT HAVE ONE, for the pages that show them: a rack in Devices (ui/daw-racks.js) and as large as the
// room (ui/room-face.js). Nothing else of the page needs what draws them, so it is fetched when the first is seen. Defines
// window.S88RackPanels:
//   ready()               the panels' own scripts and looks, and the racks they come from
//   knob(g, t, p)         one setting P of track T's instrument (S88Hosts.panelParams), as the page draws a setting
//   mains(g, t)           the eight that matter most, whatever the instrument is
//   parts(g, t, control)  every setting it has, by the part of it that it is on: [{ name, list }]
//   shape(t)              how wide track T's panel is for each px of its height, once that is known; seen(t, box) tells it
(function (root) {
'use strict';
const FILES = ['hw-controls.css', 'kit/parts.css', 'kit/classic-panel.css', 'kit/drum-bench.css', 'kit/display.css', 'kit/pictured.css', 'rack-studio.css', 'rack-matrix.css', 'rack-case.css', 'rack-cube.css', 'rack-whole.css', 'synthbook.css', 'west-distributor.css', 'drone-machine.css', 'machine-builder.css', 'kit/step-row.css', 'sextant.css', 'stellate-85.css', 'kit/hundred-panel.css', 'kit/rack.css',
  'kit/icons.js', 'kit/kit.js', 'kit/true-lamps.js', 'kit/picker.js', 'kit/lettering.js', 'kit/parts.js', 'hw-controls.js', 'kit/rack-signals.js', 'kit/rack-looks.js', 'kit/lamp-places.js', 'kit/rack-faces.js', 'kit/switchback-art.js', 'kit/rack-dress.js', 'kit/hundred-panel.js', 'kit/rack-adapters.js', 'kit/keep.js', 'drone-tubes.js', 'drone-desk.js', 'drone-machine.js', 'kit/step-row.js', 'machine-builder-teeth.js', 'machine-builder-metal.js', 'machine-builder-struck.js', 'machine-builder-art.js', 'machine-builder-card.js', 'machine-builder.js', 'sextant.js', 'kit/keybed.js', 'stellate-85.js', 'kit/classic-line.js', 'kit/classic-pegs.js', 'kit/classic-panel.js', 'kit/classic-hands.js', 'kit/rack-lab-face.js', 'kit/classic-drums.js', 'kit/drum-bench.js',
  'kit/reach.js', 'kit/display.js', 'kit/display-boards.js', 'kit/scene.js', 'kit/classic-lay.js', ...['snapper', 'basement', 'cricket', 'tandem', 'taproot', 'triphammer', 'telltale', 'chandelier', 'promenade', 'turnstile', 'vespers', 'fever', 'silverfish', 'boom', 'club', 'mayfly', 'sideboard', 'jacquard', 'glass', 'cascade', 'crate', 'walnut', 'quintet', 'fieldcase', 'orrery', 'wavecube', 'pictured', 'bellwether', 'roundelay', 'brigade', 'spindrift', 'dronelab', 'machinebuilder', 'sextant', 'eightyfive'].map(n => 'kit/classics/' + n + '.js'), 'kit/rack-lamps.js', 'kit/rack.js', 'kit/zoom.js', 'kit/rack-panel.js', 'kit/sketch-paper.js', 'synthbook-sheet.js', 'west-distributor.js', 'rack-whole.js', 'rack-matrix.js', 'rack-case.js', 'rack-cube.js', 'rack-studio.js'];
/** The panels' rules count for more than the page's plain look of a button, which would take the caps off their keys. The rules
 * stay in their own files (their pictures are found from there): each selector is only made to weigh two classes more */
const weigh = rules => { for (const q of rules) { if (q.selectorText && !q.selectorText.includes('::') && !q.selectorText.includes('.fc-')) q.selectorText = `:is(${q.selectorText}):not(.fc-0):not(.fc-1)`; else if (!q.selectorText && q.cssRules) weigh(q.cssRules); } };
let weighed = false;
async function ready() {
  await root.S88Rooms.need(...FILES);
  if (!weighed) {
    weighed = true; const own = FILES.filter(f => f.endsWith('.css'));
    for (const q of document.styleSheets) if (q.href && own.some(f => new URL(q.href).pathname.endsWith('/' + f))) try { weigh(q.cssRules); } catch { /* it keeps the page's look */ }
  }
  await root.S88RackStudio.ready();
}

const S = () => root.S88.song, H = () => root.S88Hosts, msg = root.S88L10n.t;
const hear = (g, t) => { if (!g.playing()) g.hearSoon(t, S().tracks[t].mode === 3 ? g.U.pad : undefined); };
const act = (g, t, id, args, merge) => { root.S88App.U.track = t; g.act(id, args, merge); hear(g, t); };
const UNITS = { hz: 'Hz', db: 'dB', khz: 'kHz' };
/** a setting P by its key: where it stands on its way, and what it says there. O: label */
function knob(g, t, p, o = {}) {
  const label = g.nice(o.label || p.label || p.name), turn = (v, id) => act(g, t, 'track.knob', { t, key: p.key, value: v }, (id || 'k') + p.key);
  if (p.names && p.names.length) return g.G.pick(label, p.names.map(n => g.nice(String(n))), Math.round(p.value - p.min), v => turn(p.min + v));
  const log = p.curve === 'log' && p.min > 0, wide = (p.max - p.min) || 1, digits = Math.max(0, 2 - Math.floor(Math.log10(Math.max(0.01, Math.abs(wide)) / 10)));
  const to = v => (log ? Math.log(v / p.min) / Math.log(p.max / p.min) : (v - p.min) / wide) * 1000, from = x => { const v = H().fromNorm(p, x / 1000); return p.step && !log ? Math.round(v / p.step) * p.step : v; };
  const unit = String(p.unit || '').toLowerCase(), say = x => { const v = from(x), a = Math.abs(v); return +v.toFixed(Math.min(3, a >= 100 ? 0 : a >= 10 ? 1 : digits)) + (unit ? (unit === '%' ? '' : ' ') + (UNITS[unit] || unit) : ''); };
  return root.S88Controls.control({ id: 'fk' + t + p.key, song: 'tracks.' + t + '.host:' + p.key, k: p.key, label, about: p.name, value: to(p.value), min: 0, max: 1000,
    step: p.step && !log ? Math.max(1, p.step / wide * 1000) : 2.5, def: to(p.def ?? p.value), color: g.color(t), format: say, set: (x, id) => turn(from(x), id), done: g.paint });
}
/** what is written under a control of a drawing, in the page's letters. A panel with little room has one letter for each stage of its envelope */
const SHORT = { A: 'panel-attack', D: 'panel-decay', S: 'panel-sustain', R: 'panel-release', RES: 'panel-resonance', NOIZ: 'panel-noise', PWM: 'panel-width', ENV: 'panel-envelope' };
const said = (g, name, k) => { const n = String(name).replace(/\s+/g, ' '), id = n === 'FREQ' && k === 'cutoff' ? 'panel-cutoff' : SHORT[n]; return id ? msg(id) : g.nice(n); };
/** the first controls of a drawn synth that turn, by the names on its panel: each is one press of that very control */
function drawn(g, t, x) {
  const Lab = root.S88SynthbookLab, p = Lab.pageOf(x.whole.page), all = Lab.controls(p.id), now = Lab.faceOf(x), at = new Map(), list = H().panelParams(S(), t);
  for (const [k, c] of all) if (!c.flag && !/\.\d/.test(k)) { const q = Lab.knobOf(x, k, list); if (q) at.set(k, q); }
  const wire = k => Lab.wiresOf(p).find(w => w.control === k), unit = k => String(at.get(k).unit || '').toLowerCase(), says = (k, v) => { const w = wire(k); if (!/^(hz|ms|s)$/.test(unit(k))) return root.S88Units.percent(v); const n = (w.curve === 'log' ? w.lo * (w.hi / w.lo) ** (v / 100) : w.lo + (w.hi - w.lo) * (w.curve === 'sq' ? (v / 100) ** 2 : v / 100)) * at.get(k).scale; return root.S88HwControls ? root.S88HwControls.formatValue(n, { unit: UNITS[unit(k)] || unit(k) }) : +n.toPrecision(3) + ' ' + (UNITS[unit(k)] || unit(k)); };
  return rank([...at.keys()], k => all.get(k).name).slice(0, 8).map(k => root.S88Controls.control({ id: 'sb' + t + k, song: 'tracks.' + t + '.host:' + at.get(k).key, k, label: said(g, all.get(k).name, k), value: now[k] * 100, min: 0, max: 100, step: 0.5, def: all.get(k).def * 100, color: g.color(t),
    format: v => says(k, v), set: (v, id) => act(g, t, 'rack.face', { name: x.name, set: { [k]: v / 100 } }, (id || 'k') + k), done: g.paint }));
}
/** a filter first, then what shapes the note, and the rest as they stand on the panel */
const FIRST = [/cut|freq/i, /reso|emph|^q$/i, /env|contour|amount/i, /^a$|attack/i, /^d$|decay/i, /^s$|sustain/i, /^r$|release/i, /drive|fold|index|bright/i, /rate|speed/i];
const rank = (list, name) => { const at = k => { const i = FIRST.findIndex(r => r.test(name(k))); return i < 0 ? FIRST.length : i; }; return list.map((k, i) => [k, at(k), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(q => q[0]); };
/** which settings come first in an instrument: the same as long as it has the same parts */
const chosen = new Map();
function mains(g, t) {
  const a = H()?.at(S(), t); if (!a || a.kind === 'studio') return [];
  if (H().face(S(), t)?.slots?.length) return root.S88Controls.instrument(g, t);
  const params = H().panelParams(S(), t); if (a.kind === 'drums') return named(g, t, params.slice(0, 8), true);
  const graph = S().micro[a.design].graph, wholes = root.S88Wholes.list(graph), x = wholes.length === 1 && wholes[0].whole.page && wholes[0]; if (x && root.S88SynthbookLab) { const l = drawn(g, t, x); if (l.length > 3) return l; }
  const key = a.name + '|' + graph.nodes.map(n => n.id).join(); if (!chosen.has(key)) chosen.set(key, (H().draft(S(), t).slots || []).map(s => ({ key: s.targets[0]?.key, name: s.name })));
  return named(g, t, chosen.get(key).map(q => params.find(z => z.key === q.key)).filter(Boolean).slice(0, 8));
}
/** settings side by side: two of one name each say whose they are (ALL: every one does, as the drums of a machine do) */
function named(g, t, list, all) {
  const name = p => p.label || p.name; return list.map(p => knob(g, t, p, { label: p.module && (all || list.filter(q => name(q) === name(p)).length > 1) ? g.nice(p.module) + ' ' + g.nice(name(p)).toLowerCase() : name(p) }));
}
/** every setting it has, by the part it is on */
function parts(g, t, control = knob) {
  const by = new Map(), group = /^((?:VOICE|LFO|FILTER|TRACK|FEEDBACK) \d+|DELAY|PULSE|ORBIT|TRAVEL|REVERB|FILTER) (.+)$/i;
  for (const p of H().panelParams(S(), t)) {
    const own = p.module ? null : group.exec(p.name), m = p.module || p.group || (own ? own[1] : msg('face-all-of-it'));
    by.set(m, (by.get(m) || []).concat(own ? { ...p, label: own[2] } : p));
  }
  return [...by].map(([name, l]) => ({ name: g.nice(name), list: l.map(p => control(g, t, p)) }));
}

// ---------------------------------------------------------------- how wide a panel is
const shapes = new Map(), keyOf = t => { const a = H()?.at(S(), t); return a ? a.kind === 'rack' ? a.name + '|' + S().micro[a.design].graph.nodes.length : a.name : ''; };
function shape(t) {
  const a = H()?.at(S(), t), had = shapes.get(keyOf(t)); if (had) return had; if (!a || a.kind !== 'rack') return 2;
  const g = S().micro[a.design].graph, l = g.case ? [] : root.S88Wholes.list(g);
  return l.length === 1 && l[0].whole.w ? l[0].whole.w / l[0].whole.h : 2;
}
/** BOX is the panel of track T, drawn. True when that is news */
function seen(t, box) { const w = box.offsetWidth / box.offsetHeight, k = keyOf(t), was = shape(t); if (!(w > 0) || !isFinite(w)) return false; shapes.set(k, w); return Math.abs(w - was) > 0.04 * was; }
root.S88RackPanels = { ready, knob, mains, parts, shape, seen };
})(window);
