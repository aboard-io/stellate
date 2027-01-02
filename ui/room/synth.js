// A SYNTH AS A SOLID THING IN THE ROOM (docs/ROOM-SYNTHS.md). Its body, near and far, is made from its rack's own data by ui/room/synth-look.js; here it
// stands at its track: its knobs are where the song has them, its keys go down as they are played, the real displays are on its glass, and the
// loudspeaker beside it is what it is heard from. Never one synth by hand: what is new in the racks is in the room as well.
//
// Two frames: the thing's own, in cm, and the body's. The song has how large the case is (`box`), and the body is fitted to it.
//   S88RoomSynth.shapes(K), .more(K, name), .draw(P, t), .view(t)   what ui/table/things/synth/look.js hands on
//   .under(slot, line, touch, unit)   what a line of sight meets: a key or a control, for the hand (ui/room/synth-hand.js)
//   .finger(slot, note, on)           a finger is on that key: it is down at once
// Defines window.S88RoomSynth.
(function (/** @type {any} */ root) {
'use strict';
const PRINT = 100, HORN = [34, 26, 48], LEAST = 300; // PRINT: the material that is a picture (ui/tape-room.js). LEAST px wide on the screen, and its own page goes on behind it
const Panel = () => root.S88RoomPanel, Live = () => root.S88RoomLive, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const WALNUT = [0.2, 0.1, 0.052], METAL = [0.62, 0.63, 0.65], BLACK = [0.02, 0.02, 0.023], WHITE = [1, 1, 1], DIM = [0.52, 0.52, 0.52];
let K = null, wake = () => {};

function shapes(k) {
  K = k; const { lathe, box, join, roll } = K, front = roll(Math.PI / 2);
  return {
    block: box(1, 1, 1, 0.004), horn: box(HORN[0], HORN[2], HORN[1], 0.45), baffle: box(HORN[0] - 2.8, HORN[2] - 2.8, 1, 0.3),
    glass: { v: [[-0.5, 0.5, 0, 1], [0.5, 0.5, 1, 1], [0.5, -0.5, 1, 0], [-0.5, -0.5, 0, 0]].flatMap(([x, z, u, w]) => [x, 0, z, 0, 1, 0, u, w]), i: [0, 1, 2, 0, 2, 3] },
    pad: box(1, 1, 1, 0.12), slot: box(1, 1, 1, 0.02), bezel: lathe([[5.6, 0], [5.6, 1.1], [4.9, 1.6], [4.3, 1.6]], 28), dome: lathe([[4.3, 1.2], [4.0, 2.6], [2.9, 3.7], [1.4, 4.3], [0.001, 4.45]], 24),
    // the loudspeaker, its foot in the middle
    rim: join([lathe([[12.4, 0], [12.4, 0.5], [11.9, 0.9], [11, 0.9], [10.8, 0.2]], 56), front]), cone: join([lathe([[10.8, 0.2], [10.2, 0.75], [9.4, 0.3], [3.2, -3.4]], 56), front]), dust: join([lathe([[3.3, -3.4], [2.8, -2.5], [1.6, -1.8], [0.001, -1.6]], 36), front]),
    foot: lathe([[0.01, 0], [15, 0], [15, 1.4], [13.6, 2.4], [3, 3], [0.01, 3]], 48), pole: lathe([[1.9, 3], [1.9, 67], [2.3, 67.4], [2.3, 68.6], [0.01, 68.6]], 28), tube: box(1, 1, 1, 0.03),
    high: join([lathe([[4.4, 0], [4.4, 0.4], [4, 0.6], [2.4, 0.1], [1.5, 0.3], [0.7, 0.8], [0.001, 0.9]], 40), front]), port: join([lathe([[3.2, 0.3], [2.6, 0.3], [2.3, -1.5]], 32), front]), dark: join([lathe([[2.4, 0], [0.001, 0]], 32), front]),
  };
}

// ---------------------------------------------------------------- the body of a rack. Two tracks with the same rack have the same
const sets = new Map(); let there = false;
const setOf = (key, song, t, now) => {
  const unit = key.startsWith('machine ') && key.slice(8);
  const leaf = unit && root.S88Classics?.defs[unit]?.drums?.bench;
  const voice = leaf ? root.S88ClassicDrums.stateOf({ track: t, unit }).voice : undefined;
  const shape = leaf ? key + ' ' + voice : key;
  let q = sets.get(shape); if (q) { q.used = now; return q.look ? q : null; } if (!there) { Panel().ready().then(() => { there = true; wake(); }).catch(e => root.console.error('synth', e)); return null; }
  const r = root.S88Tabletop.stands.rackAt(song, t), id = r.machine ? r.machine.id : key;
  const pending = !r.machine && root.S88RoomParts?.rackFaces?.(root.S88Wholes.list(r.graph));
  sets.set(shape, q = { key, look: null, used: now });
  if (pending) {
    pending.then(() => { sets.delete(shape); wake(); }, (/** @type {unknown} */ e) => root.console.error('synth', e));
    return null;
  }
  try { q.look = root.S88SynthLook.make(id, { graph: r.machine ? root.S88RackTracks.bare(r.machine.id) : r.graph, notes: notesOf(song, t), voice, track: song.tracks[t] }); } catch (e) { root.console.error('synth', key, e); }
  for (const [k, o] of sets) if (o !== q && now - o.used > 60) sets.delete(k); return q.look ? q : null;
};
const notesOf = (song, t) => { const x = song.tracks[t]; return (x.patterns?.[x.cur] || x.patterns?.[0])?.notes || []; };

// ---------------------------------------------------------------- what its knobs are set to
let values = new Map(), of = null;
/** of track T: { key, of: node|param -> the rack's own parameter, at: -> its value, params: the same as the body reads them }. The song is another one whenever it has changed */
const valuesOf = (song, t) => {
  if (!Panel()) return null;
  if (of !== song) { of = song; values = new Map(); } let v = values.get(t); if (v) return v; v = { key: Panel().key(song, t), at: new Map(), of: new Map(), params: null, notes: notesOf(song, t) }; const drums = root.S88Hosts.at(song, t)?.kind === 'drums';
  for (const p of root.S88Hosts.params(song, t)) { const id = (drums ? p.module : p.node) + '|' + (drums ? p.label : p.param); v.at.set(id, p.value); v.of.set(id, p); v.of.set(p.key, p); } values.set(t, v); return v;
};
/** the rack's parameter that control Q of the body is */
const paramOf = (v, q) => (q.node ? v.of.get(q.node + '|' + q.field) : v.of.get(q.param)) || null;
const asRead = (q, value) => value / (q.dial?.scale || 1);
/** the body's own names: its dials, and the steps of its pattern */
const paramsOf = (v, look) => {
  if (v.params && v.look === look) return v.params; v.look = look; v.params = new Map(); const steps = new Set(v.notes.map(n => n.s));
  for (const q of look.lies.controls) { const p = q.kind === 'jack' || q.kind === 'lamp' ? null : paramOf(v, q), m = /^step\.(\d+)$/.exec(q.param); if (p) v.params.set(q.param, asRead(q, p.value)); else if (m) v.params.set(q.param, steps.has(+m[1]) ? 1 : 0); }
  return v.params;
};
/** and one of them as far from there as a rod has turned it (the engine tells) */
const rodded = (t, v, look) => {
  const by = t.knob && !t.still ? t.eased(2) : 0, all = paramsOf(v, look); if (!by) return all; const p = v.of.get(t.knob), q = p && look.lies.controls.find(c => paramOf(v, c) === p); if (!q) return all; const H = root.S88Hosts;
  return new Map(all).set(q.param, asRead(q, H.fromNorm(p, clamp(H.toNorm(p, p.value) + by, 0, 1))));
};

// ---------------------------------------------------------------- the page behind it: where a px of it is on the body
/** @typedef {[number, number]} Line a place on the page is the body's times the first, and the second more
 *  @typedef {{ x: Line, y: Line, mods?: Map<string, { x: Line, y: Line }> }} Fit
 *  @typedef {{ name: string, x: number, y: number, w: number, h: number }} Module
 *  @typedef {{ kind: string, param: string, id: string, x: number, z: number, r: number, travel: number, flat?: boolean, across?: boolean, mod?: string, node?: string, field?: string }} Control
 *  @typedef {{ lies: { wide: number, scale: number, margin: number, end: number, modules?: Module[], controls: Control[] } }} Look
 *  @typedef {{ is: string, x: number, y: number, w: number, h: number, mod?: string, node?: string, param?: string, of?: string, colour?: string, from: number[], to: number[] }} Part */
/** a straight line through pairs [x on the body's panel, x on the page], or only how far they are apart if they are all in one place
 * @param {[number, number][]} l @returns {Line} */
const line = l => { if (!l.length) return [1, 0]; const n = l.length, a = l.reduce((s, q) => s + q[0], 0) / n, b = l.reduce((s, q) => s + q[1], 0) / n, w = l.reduce((s, q) => s + (q[0] - a) ** 2, 0), k = w / n > 2500 ? l.reduce((s, q) => s + (q[0] - a) * (q[1] - b), 0) / w : 1; return [k, b - a * k]; };
/** both have the same knobs, so these say it: { x: [by, to], y: [by, to], mods }. The page has its modules in rows with more between them than the body has,
 *  so each module has a line of its own: MODS, by its name. One with no knob to go by is as far across as its plate, and as far down as its row
 * @param {{ of: Map<string, object> }} v @param {Look} look @param {Part[]} parts @returns {Fit} */
const fitted = (v, look, parts) => {
  const on = new Map(); for (const e of parts) if ((e.is === 'knob' || e.is === 'fader') && e.node != null) { const p = v.of.get(e.node + '|' + e.param); if (p) on.set(p, e); }
  /** @type {[number, number][]} */ const X = [];
  /** @type {[number, number][]} */ const Y = [];
  /** @type {Map<string, [[number, number][], [number, number][]]>} */ const of = new Map();
  /** @type {Map<string, { x: Line, y: Line }>} */ const mods = new Map();
  /** @type {Map<number, Line>} */ const rows = new Map();
  for (const q of look.lies.controls) { const e = !q.flat && q.x != null && on.get(paramOf(v, q)); if (!e) continue; const [x, y] = e.is === 'knob' ? [e.x, e.y] : [(e.from[0] + e.to[0]) / 2, (e.from[1] + e.to[1]) / 2], at = pagePx(look, q); X.push([at[0], x]); Y.push([at[1], y]); if (q.mod) { /** @type {[[number, number][], [number, number][]]} */ const l = of.get(q.mod) || [[], []]; l[0].push([at[0], x]); l[1].push([at[1], y]); of.set(q.mod, l); } }
  const own = look.lies.modules || [];
  for (const o of own) { const l = of.get(o.name); if (!l) continue; const m = { x: line(l[0]), y: line(l[1]) }; mods.set(o.name, m); if (!rows.has(o.y)) rows.set(o.y, m.y); }
  for (const o of own) { const e = !mods.has(o.name) && parts.find(e => e.is === 'module' && e.mod === o.name); if (e) mods.set(o.name, { x: [1, e.x - o.x - o.w / 2], y: rows.get(o.y) || [1, e.y - o.y - o.h / 2] }); }
  return { x: line(X), y: line(Y), mods };
};
/** a place on the deck, in cm, as px of the panel's data
 * @param {Look} look @param {{ x: number, z: number }} q @returns {[number, number]} */
const pagePx = ({ lies: l }, q) => [(q.x + l.wide / 2) / l.scale, (q.z + l.margin) / l.scale + l.end];
/** @param {Look} look @param {Fit} all @param {number} x @param {number} z */
const toPage = (look, all, x, z) => { const p = pagePx(look, { x, z }), o = all.mods?.size && look.lies.modules?.find(o => p[0] >= o.x && p[0] < o.x + o.w && p[1] >= o.y && p[1] < o.y + o.h), m = o && all.mods?.get(o.name) || all; return [p[0] * m.x[0] + m.x[1], p[1] * m.y[0] + m.y[1]]; };
/** a rectangle of the page as one on the deck: its middle and its size, cm
 * @param {Look} look @param {Fit} all @param {{ x: number, y: number, w: number, h: number, mod?: string }} e */
const onDeck = ({ lies: l }, all, e) => { const m = all.mods?.get(e.mod || '') || all; return { x: ((e.x - m.x[1]) / m.x[0]) * l.scale - l.wide / 2, z: ((e.y - m.y[1]) / m.y[0] - l.end) * l.scale - l.margin, w: e.w / m.x[0] * l.scale, h: e.h / m.y[0] * l.scale }; };

// ---------------------------------------------------------------- drawn
const lined = new Map(), laid = new Map(), fingers = new Map(); // laid: slot -> { look, fit, down, map, glass }: what was last drawn of each, for a hand
/** is it the largest on the screen? */
const foremost = (slot, big, now) => { lined.set(slot, { big, now }); for (const [k, q] of lined) { if (now - q.now > 0.5 && k !== slot) lined.delete(k); else if (k !== slot && q.big > big) return false; } return true; };

function draw(P, t) {
  wake = P.woke; const S = root.S88Tabletop.stands, song = root.S88.song, who = t.slot >= 0 ? S.at(song, t.slot)[0] : null, box = t.box || [60, 38, 14];
  if (t.slot < 0) {
    // Recognisable 3D synth miniature preview (walnut end cheeks, dark sloped panel, brass knobs & keys)
    const [w, d, h] = box;
    P.part('block', 'dark', [0.04, 0.042, 0.048], { y: h * 0.48, size: [w - 3.6, h * 0.88, d] });
    for (const s of [-1, 1]) P.part('block', 'walnut', WALNUT, { x: s * (w * 0.5 - 1.1), y: h * 0.52, size: [2.2, h, d + 0.8] });
    P.part('block', 'enamel', [0.16, 0.17, 0.20], { y: h * 0.92, z: -d * 0.14, roll: 0.22, size: [w - 5, 1.2, d * 0.54] });
    for (let i = 0; i < 6; ++i) {
      const kx = -w * 0.34 + i * (w * 0.136);
      P.part('bezel', 'brass', [0.80, 0.62, 0.28], { x: kx, y: h * 1.02, z: -d * 0.18, size: [0.35, 0.9, 0.35] });
    }
    P.part('block', 'ivorySubstitute', [0.92, 0.89, 0.81], { y: h * 0.55, z: d * 0.28, size: [w - 6, 2.2, d * 0.34] });
    for (let i = 0; i < 8; ++i) {
      if (i % 7 === 2 || i % 7 === 6) continue;
      P.part('block', 'dark', BLACK, { x: -w * 0.36 + i * (w * 0.10), y: h * 0.68, z: d * 0.22, size: [2.2, 2.0, d * 0.20] });
    }
    return;
  }
  if (t.horn) speaker(P, t);
  stand(P, box); const up = root.S88Tabletop.lift(box); P.in({ y: up }, () => machine(P, t, song, who, box, up));
}
/** the stand under a case: two frames of black tube, and a bar between them */
function stand(P, box) {
  const T = root.S88Tabletop, up = T.lift(box), { leg, foot } = T.frame(box), part = (x, y, z, size, of = 'blackLacquer') => P.part('tube', of, null, { x, y, z, size });
  for (const x of [-leg, leg]) {
    part(x, 2.6, 0, [4, 2.8, foot]); part(x, up / 2, 0, [3.4, up - 5, 5]); part(x, up - 2.2, 0, [4, 3, Math.min(foot, box[1] * 0.94)]);
    for (const s of [-1, 1]) { part(x, 0.6, s * (foot / 2 - 2.4), [4.6, 1.2, 4.4], 'rubber'); part(x, up - 0.35, s * Math.max(0, Math.min(foot, box[1] * 0.94) / 2 - 4), [4.2, 0.7, 6], 'rubber'); }
  }
  part(0, up * 0.42, 0, [2 * leg, 3.4, 3.4]);
}
/** the synth itself, on it */
function faceMap(box) {
  const el = box.querySelector('.cl-face'), a = box.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  return { x: [b.width/el.offsetWidth, b.left-a.left], y: [b.height/el.offsetHeight, b.top-a.top] };
}
function machine(P, t, song, who, box, up) {
  const v = who == null ? null : valuesOf(song, who), q = v && v.key ? setOf(v.key, song, who, t.secs) : null; if (!q) { P.part('block', 'walnut', WALNUT, { y: box[2] / 2, size: [box[0], box[2], box[1]] }); return; }
  const { look } = q, fit = Math.min(...look.size.map((s, i) => box[i] / s)), f = fit > 0.97 && fit < 1.03 ? 1 : fit, was = P.M; let l = laid.get(t.slot); if (!l || l.look !== look) laid.set(t.slot, l = { look, fit: f, down: new Map(), map: null, glass: [] }); l.fit = f; l.up = up; l.kind = P.own?.kind || t.kind;
  const big = P.room.state.unit / Math.max(20, Math.hypot(t.eye[0], t.eye[1] - up - box[2] / 2, t.eye[2] - box[1] / 2)) * box[0], lead = foremost(t.slot, big, t.secs), first = big > LEAST && lead, px = big / box[0] * f * (lead ? 1 : 0.5), /* (each by how far it is itself, and all of it only for the one in front) */ alive = first ? Live().tend(t.slot, song, who, q, P.room, wake) : (Live().behind(t.slot), null);
  if (alive && l.parts !== alive.parts) { l.parts = alive.parts; l.map = look.lies.drums ? faceMap(alive.box) : fitted(v, look, alive.parts); l.glass = alive.glasses.map(e => ({ i: e.i, window: e.window, ...onDeck(look, l.map, e) })); l.lamps = lampsOf(look, l.map, alive.parts); l.more = moreOf(look, l.map, alive.parts); l.pressed = pressedOf(look, alive.box); }
  const glass = big > LEAST / 3 ? l.glass.map(e => [e, Live().glass(t.slot, e.i, P.room)]).filter(e => e[1]) : [], lamps = new Map([['level', t.loud]]), extra = [];
  if (alive) for (const e of l.lamps) { const on = Live().lamp(e.i); if (e.id) lamps.set(e.id, on); else extra.push([e, on]); }
  const marks = look.lies.drums && new Map();
  if (alive && look.lies.drums) {
    for (const [id, el] of l.pressed) {
      const status = el.dataset.status;
      if (el.disabled) marks.set(id, 'disabled');
      else if (status && status !== 'empty') marks.set(id, status);
      else if (el.classList.contains('is-playing')) marks.set(id, 'play');
    }
  }
  P.M = K.mul(was, K.size(f)); look.draw(P, { px, marks, params: shownAs(alive && l.pressed, rodded(t, v, look)), keys: down(l, t, who), lamps, notes: v.notes, live: glass.length > 0 });
  P.in(look.lies, () => {
    for (const [e, tex] of glass) P.list.push([P.meshes.glass, K.mul(P.M, K.mul(K.at(e.x, e.window ? 0.5 : 0.19, e.z), K.size(e.w, 1, e.h))), PRINT, e.window ? WHITE : DIM, e.window ? 1 : 0, tex, { kind: 'glass ' + t.slot + ' ' + e.i, one: t.slot, id: t.slot }]);
    if (px > 2) for (const e of l.more || []) also(P, e, v, alive);
    for (const [e, on] of extra) { P.part('bezel', 'chrome', METAL, { x: e.x, y: 0.16, z: e.z, size: e.r / 5 }); P.part('dome', 'lacquer', e.colour.map(c => c * (0.22 + 0.78 * on)), { x: e.x, y: 0.16, z: e.z, size: e.r / 5, glow: on * 0.8 }); }
  });
  P.M = was;
}
/** the page's lamps on the body: those it has by their names, and the rest where they are. The lamps of a module stand in the body's own row, not where
 *  the page has them, and a jack may have another name there: so those go by their names, then in their order, and none is there twice
 * @param {Look} look @param {Fit} m @param {Part[]} parts */
const lampsOf = (look, m, parts) => {
  const all = look.lies.controls.filter(c => c.kind === 'lamp' && c.param !== 'level'), lit = parts.flatMap((e, i) => (e.is === 'lamp' ? [{ e, i, name: (e.of || '').replace('|', ':') }] : []));
  const named = new Set(lit.map(l => l.name));
  /** @type {Map<string, Control[]>} */ const rest = new Map();
  const next = (/** @type {string} */ mod) => { const l = rest.get(mod) || all.filter(c => c.mod === mod && !named.has(c.param)); rest.set(mod, l); return l.shift(); };
  return lit.flatMap(({ e, i, name }) => {
    const at = onDeck(look, m, e), mod = e.mod || '', row = m.mods?.has(mod), q = name && all.find(c => c.param === name) || (row ? next(mod) : all.find(c => Math.hypot(c.x - at.x, c.z - at.z) < 0.45)), c = /^#(..)(..)(..)/.exec(e.colour || '');
    if (row && !q) return [];
    return [{ i, id: q ? q.id : '', x: at.x, z: at.z, r: Math.max(0.16, at.w / 2), colour: c ? c.slice(1, 4).map(h => 0.8 * (parseInt(h, 16) / 255) ** 2.2) : [0.8, 0.1, 0.05] }];
  });
};
/** the buttons of its page that the song has no knob for, each with its name on the body: the steps of the voice that is chosen, the programs */
const pressedOf = (look, box) => {
  if (look.lies.drums) return [...box.querySelectorAll('[data-drum]')].map(el => [el.dataset.drum, el]);
  const all = [...box.querySelectorAll('[data-cl-program]')].filter(e => e.dataset.clProgram !== 'bank');
  return look.lies.controls.flatMap(q => { const m = /^(step|program)\.(\d+)$/.exec(q.param), el = m && (m[1] === 'step' ? box.querySelector(`[data-cl-step="${m[2]}"]`) : all[+m[2]]); return el ? [[q.param, el]] : []; });
};
const isOn = el => el.getAttribute('aria-pressed') === 'true' || /\bis-(on|in|lit|down)\b/.test(el.getAttribute('class') || '');
const shownAs = (l, params) => { if (!l || !l.length) return params; const out = new Map(params); for (const [k, el] of l) out.set(k, +isOn(el)); return out; };
/** what its page has and the panel's data has not: the caps and buttons that a drawing puts on the panel. Each is a small body where it is */
const moreOf = (look, m, parts) => parts.flatMap(e => {
  if (!['fader', 'knob', 'button', 'grip'].includes(e.is) || e.matrix || e.program) return [];
  // (one that the body has is never there twice, wherever it stands. In one piece, several buttons may be for one setting)
  if (e.node != null && (e.is !== 'button' || m.mods?.has(e.mod)) && look.lies.controls.some(q => q.node === e.node && q.field === e.param)) return [];
  const way = e.is === 'fader', c = way ? { ...e, x: (e.from[0] + e.to[0]) / 2, y: (e.from[1] + e.to[1]) / 2, w: Math.abs(e.to[0] - e.from[0]), h: Math.abs(e.from[1] - e.to[1]) } : e, at = onDeck(look, m, c), r = Math.min(at.w, at.h) / 2;
  if (at.z > -0.2 || at.w > 8 || e.is === 'grip' && parts.some(g => g.is === 'glass' && g.window && Math.abs(e.x - g.x) < g.w / 2 && Math.abs(e.y - g.y) < g.h / 2) || look.lies.controls.some(q => !q.flat && Math.abs(q.x - at.x) < q.r + 0.3 + (q.across ? q.travel / 2 : 0) && Math.abs(q.z - at.z) < q.r + 0.3 + (q.across ? 0 : q.travel / 2))) return [];
  // (a cap in a drawing runs in a slot: what is long and narrow under it there)
  let rail = null; if (e.is === 'grip') { const c = e.el.getBoundingClientRect(), mid = [c.left + c.width / 2, c.top + c.height / 2]; for (const q of e.el.closest('svg').querySelectorAll('rect, path, line')) { const b = q.getBoundingClientRect(); if (b.width < 16 && b.height > 40 && b.height < 260 && Math.abs(b.left + b.width / 2 - mid[0]) < 3 && b.top <= mid[1] + 4 && b.bottom >= mid[1] - 4) { rail = onDeck(look, m, { x: e.x, y: e.y + b.top + b.height / 2 - mid[1], w: b.width, h: b.height }); break; } } }
  const across = way && e.lies; return [{ ...at, rail, kind: way ? 'slider' : e.is === 'knob' ? 'knob' : 'switch', page: e, el: e.el, across, travel: way ? (across ? at.w : at.h) : 0, r: way ? 0.75 : Math.max(0.3, r), id: e.node != null ? e.node + '|' + e.param : '', colour: root.S88SynthLook.paint(e.cap) }];
});
function also(P, e, v, alive) {
  const p = e.id && v.of.get(e.id); if (alive && e.el.isConnected) { const c = e.el.style.fill; if (c && c !== e.fill) { e.fill = c; e.colour = root.S88SynthLook.paint(Panel().hex(c)); } e.on = isOn(e.el); }
  if (e.page.is === 'grip') { // (it is where the drawing has it now)
    if (alive && e.el.isConnected) { const l = laid.get(alive.slot), o = alive.box.getBoundingClientRect(), r = e.el.querySelector('.sc-hit')?.getBoundingClientRect() || e.el.getBoundingClientRect(), at = onDeck(l.look, l.map, { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, w: 0, h: 0 }); e.x = at.x; e.z = at.z; }
    if (e.rail) P.part('slot', 'rubber', BLACK, { x: e.rail.x, y: 0.12, z: e.rail.z, size: [0.3, 0.14, e.rail.h] });
    P.part('pad', 'lacquer', e.colour, { x: e.x, y: 0.42, z: e.z, size: [1.7, 0.6, 0.8] }); return;
  }
  if (e.kind === 'switch') { P.part('pad', 'lacquer', e.colour, { x: e.x, y: 0.26, z: e.z, size: [e.w, 0.36, e.h], glow: e.on ? 0.35 : 0 }); return; } const u = p ? Panel().along(p.value, p) : e.page.u ?? 0.5;
  if (e.kind === 'knob') { P.part('pad', 'lacquer', e.colour, { x: e.x, y: 0.5, z: e.z, turn: (1.5 * u - 0.75) * Math.PI, size: [e.r * 0.5, 0.8, e.r * 1.8] }); return; }
  const x = e.x + (e.across ? (u - 0.5) * e.w : 0), z = e.z + (e.across ? 0 : (0.5 - u) * e.h); P.part('slot', 'rubber', BLACK, { x: e.x, y: 0.12, z: e.z, size: e.across ? [e.w + 0.8, 0.14, 0.24] : [0.24, 0.14, e.h + 0.8] }); P.part('pad', 'lacquer', e.colour, { x, y: 0.42, z, size: e.across ? [0.8, 0.62, 1.5] : [1.5, 0.62, 0.8] });
}
/** the keys that are down, whoever plays them: a finger, the song, a keyboard. Each goes down and comes up in its time */
function down(l, t, who) {
  const held = root.S88.status?.heldNotes?.[who], hand = fingers.get(t.slot);
  const go = 1 - Math.exp(-(t.dt || 0) * 45);
  if (held) for (const n of held) if (!l.down.has(n)) l.down.set(n,0);
  if (hand) for (const n of hand) if (!l.down.has(n)) l.down.set(n,0);
  for (const n of l.down.keys()) {
    const to = held?.includes(n) || hand?.has(n) ? 1 : 0;
    const v = l.down.get(n), x = v + (to-v)*go;
    if (!to && x < .02) l.down.delete(n);
    else {
      l.down.set(n,x);
      if (Math.abs(to-x) > .01) wake();
    }
  }
  return l.down;
}
/** the loudspeaker: a closed box of its own, whose cone goes as the engine says */
function speaker(P, t) {
  const h = t.horn, [, d, high] = HORN, out = (t.told[1] || 0) * 0.7, f = d / 2 + 0.12;
  P.in({ x: h[0], z: h[1] }, () => { P.part('foot', 'blackLacquer'); P.part('pole', 'aluminium'); });
  P.in({ x: h[0], y: root.S88Tabletop.TRAY, z: h[1], turn: h[2] * Math.PI / 180 }, () => {
    P.part('tube', 'blackLacquer', null, { y: -0.7, size: [24, 1.4, 20] });
    P.part('horn', 'walnut', WALNUT, { y: high / 2 }); P.part('baffle', 'dark', [0.03, 0.03, 0.033], { y: high / 2, z: d / 2 - 0.4 });
    P.part('rim', 'aluminium', METAL, { y: 17, z: f }); P.part('cone', 'paper', [0.035, 0.034, 0.034], { y: 17, z: f + out }); P.part('dust', 'paper', [0.05, 0.05, 0.05], { y: 17, z: f + out }); P.part('high', 'dark', [0.05, 0.05, 0.055], { y: 36.5, z: f });
    for (const x of [-10.5, 10.5]) { P.part('port', 'dark', BLACK, { x, y: 36.5, z: f }); P.part('dark', 'flat', [0, 0, 0], { x, y: 36.5, z: f - 0.9 }); }
  });
}
/** what is seen of it from near: all of the panel */
const view = t => {
  // Frame the working surface head on. The vent rail sits above it.
  const l = laid.get(t.slot), deck = l?.look.lies;
  if (deck?.drums) {
    const high = deck.end * deck.scale, mid = high/2 + deck.margin, f = l.fit;
    const lean = Math.PI/2 - deck.roll;
    return { at: [0, l.up + f*(deck.y + mid*Math.sin(deck.roll)),
      f*(deck.z - mid*Math.cos(deck.roll))], wide: deck.wide*f*1.015,
      high: (high+.25)*f, lean, down: lean*180/Math.PI, from: 0,
      phone: { wide: deck.wide*f*.62 } };
  }
  const [w, d, h] = t.box, up = h > d * 0.8; const on = root.S88Tabletop.lift(t.box); return { at: up ? [0, on + h / 2 + 4, d / 4] : [0, on + h * 0.34, d * 0.15], wide: w * 1.04, high: up ? h + 10 : h * 0.86 + d * 1.24, from: 0, down: up ? 24 : 50, phone: { wide: w * 0.62 } }; };

// ---------------------------------------------------------------- where a line of sight meets it: LINE is { from, dir } on the thing (ui/table/stand.js)
/** on a plane UP over the deck, or over the shelf of the keys (FLAT): [x, z, how far away], cm of the body */
const meets = (l, line, up, flat) => {
  const { lies: q } = l.look, a = flat ? 0 : q.roll, c = Math.cos(a), s = Math.sin(a), [f, d] = [[line.from[0], line.from[1] - (l.up || 0), line.from[2]], line.dir].map(p => p.map(v => v / l.fit)), y = f[1] - q.y, z = f[2] - q.z, fall = d[1] * c + d[2] * s; if (fall > -1e-4) return null;
  const k = (up - y * c - z * s) / fall; return k < 0 ? null : [f[0] + d[0] * k, (z + d[2] * k) * c - (y + d[1] * k) * s, k * Math.hypot(...d)];
};
/** the place on its page, in px, or null while its page does not go on */
const place = (slot, line_) => { const l = laid.get(slot), at = l && l.map && line_ && meets(l, line_, 0.3); return at ? toPage(l.look, l.map, at[0], at[1]) : null; };
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], named = n => NOTES[n % 12] + (Math.floor(n / 12) - 1);
/** what a finger is on: { key, deep } or { part: a control of the body, p: its parameter, at: [x, y] on its page }, with FAR and PX, how many pixels a cm of it
 *  is on the picture. Null where it is too small to be meant */
function under(slot, line_, touch, unit, width = Infinity) {
  const l = laid.get(slot); if (!l || !line_) return null; const { keys, controls, wide, length } = l.look.lies;
  const score = root.S88RoomHand.score;
  const at = meets(l, line_, .5), low = meets(l, line_, .5, true);
  if (!at) return null;
  const px = unit / at[2], deck = l.look.lies;
  const zoom = (deck.drums && Live()?.on?.slot !== slot) || px*wide < Math.min(width*.92, touch ? 760 : 620);
  const inside = Math.abs(at[0]) <= wide/2 && at[1] <= 0 && at[1] >= -length;
  const keyAt = keys.length && meets(l, line_, 1.9, true);
  let part, key, least = Infinity;
  if (keyAt && keyAt[1] > 0) for (const k of keys) {
    const x = keyAt[0]-k.x, z = keyAt[1]-k.z;
    if (k.black && Math.abs(x) <= k.w/2 && Math.abs(z) <= k.d/2) {
      key = k;
      break;
    }
    const d = score(x, z, k.w/2, k.d/2, px, false);
    if (d < least) { least = d; key = k; }
  }
  if (key) return { key: { note: key.n, name: named(key.n) },
    deep: clamp((keyAt[1]-key.z)/key.d+.5, 0, 1), far: keyAt[2], px, zoom: !touch && px >= 2.2 ? false : zoom };
  let point = at;
  for (const q of [...controls, ...(l.more || []), ...(deck.screens || [])]) {
    if (q.kind === 'jack' || q.kind === 'lamp') continue;
    const a = q.flat ? low : at;
    if (!a) continue;
    const long = (q.travel || 0)/2;
    const w = q.w ? q.w/2 : q.r + (q.across ? long : 0);
    const h = q.w ? q.h/2 : q.pad && q.height ? q.height*deck.scale/2 :
      q.r + (q.across ? 0 : long);
    const gutter = !q.kind ? 1.25 : q.travel ? q.r : Math.max(w, 23*deck.scale);
    const d = score(a[0]-q.x, a[1]-q.z, w, h, px, touch, gutter);
    if (d >= least) continue;
    least = d;
    part = q;
    point = [clamp(a[0], q.x-w+.02, q.x+w-.02), clamp(a[1], q.z-h+.02, q.z+h-.02)];
  }
  const directControl = Boolean(!deck.drums && part && !part.drum && (!touch ? px >= 2.2 : px >= 8) && (part.kind === 'knob' || part.kind === 'slider' || part.kind === 'switch'));
  if (zoom && inside && !directControl) return { zoom, far: at[2], px };
  if (!part && !inside) return null;
  const v = valuesOf(root.S88.song, root.S88Tabletop.stands.at(root.S88.song, slot)[0]);
  const page = l.map && (part?.flat ?
    [pagePx(l.look, part)[0]*l.map.x[0]+l.map.x[1], part.y*l.map.y[0]+l.map.y[1]] :
    toPage(l.look, l.map, ...point));
  const p = part && (part.page ? v.of.get(part.id) : paramOf(v, part));
  return { part, p, at: page, far: at[2], px, zoom: directControl ? false : zoom, scale: px*deck.scale/(l.map?.x[0] || 1) };

}
root.S88RoomSynth = { finger(slot, n, on) { const s = fingers.get(slot) || new Set(); if (on) s.add(n); else s.delete(n); fingers.set(slot, s); wake(); }, place, under, values: t => (t == null ? null : valuesOf(root.S88.song, t)), shapes, more: (k, name) => root.S88SynthLook.more(k, name), draw, view, laid, sets, fitted, moreOf, lampsOf, toPage, valuesOf, paramOf };
})(window);
