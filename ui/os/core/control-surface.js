// STELLATE 88 core: THE CONTRACT BETWEEN THE MENU TREE AND A SURFACE (docs/CONTROLS.md, section 2). A surface is anything with
// knobs, pads or steps: a portable controller, a box of eight knobs, the panel in the browser (ui/controls-panel.js). It says what
// it has. It gets a view: one frozen object with all there is to show, light and say. It sends intents: a touch, a turn, a
// pad. Every intent is a command (ui/os/app/controls.js), so a script can do all a hand does. Nothing here draws.
// What is in front (the place, the page, the finger on a knob) is S88State.U.controls.
// (window.S88Controls is the page's drawn knobs, ui/kit/controls.js, so this has a longer name.)
// Defines window.S88ControlSurface.
(function () {
'use strict';
/** @typedef {any} Any */
const root = /** @type {Any} */ (window);
const C = root.S88C, M = root.S88, O = root.S88Ops, E = root.S88Edits, T = root.S88Settings, U = root.S88State.U;
const Menu = root.S88Menu, L = root.S88L10n, msg = L.t;
const JOIN = ' > ', HOME = 'Track > Sound';
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));

// ======================================================================= what a surface has
/** The three layouts to try. Any other is made with declare() or the command controls.use. */
const LAYOUTS = {
  move: { knobs: 8, pads: 32, steps: 16 },
  four: { knobs: 4, pads: 0, steps: 0 },
  one: { knobs: 1, pads: 0, steps: 0 },
};
const MOST = { knobs: 32, pads: 64, steps: 32 };
/** a surface's own account of itself, with what it leaves out filled in @param {Any} [d] */
const declare = (d = {}) => Object.freeze({
  knobs: clamp(d.knobs ?? 8, 0, MOST.knobs), encoder: d.encoder === 'abs' ? 'abs' : 'rel', knobTouch: d.knobTouch !== false,
  pads: clamp(d.pads ?? 0, 0, MOST.pads), steps: clamp(d.steps ?? 0, 0, MOST.steps),
  buttons: Object.freeze([...(d.buttons || ['back', 'menu', 'undo', 'play'])]),
  lights: Object.freeze({ colors: 2, maxPerFrame: 60, ...d.lights }),
  screen: d.screen === null ? null : Object.freeze({ w: 128, h: 64, bits: 1, ...d.screen }), speech: !!d.speech,
});

// ======================================================================= the knobs of a page
let pageCache = { song: /** @type {Any} */ (null), key: '', val: /** @type {Any} */ (null) };
let rowsCache = { song: /** @type {Any} */ (null), key: '', val: /** @type {Any} */ (null) };
let viewCache = { song: /** @type {Any} */ (null), key: '', val: /** @type {Any} */ (null) };
const frontKey = () => { const c = C.ctx(); return [c.t, c.p, U.pad, U.op, L.lang()].join('|'); };
/** the page of the tree in front */
function page() {
  const S = U.controls, actions = S.mode === 'actions', pads = actions ? S.pads : 0;
  const key = [S.path, S.knobs, pads, S.page, frontKey()].join('|');
  if (pageCache.song === M.song && pageCache.key === key) return pageCache.val;
  const o = { knobs: S.knobs, pads, page: S.page, press: true };
  const val = Menu.controls(S.path, o) || Menu.controls(HOME, o);
  if (!val) return { path: '', page: 0, pages: 1, knobs: [], pads: [] };
  pageCache = { song: M.song, key, val }; return val;
}
/** the control on knob K now, or undefined @param {number} k */
const knobAt = k => page().knobs[k];
/** which of its choices a control is on @param {Any} c */
const chosen = c => Math.max(0, c.values ? c.values.indexOf(c.value) : c.value | 0);
const range = (/** @type {Any} */ c) => ({ min: c.min, max: c.max, curve: c.curve, step: c.step || (c.max - c.min) / 100 });
/** where a control stands in its reach, 0 to 1 @param {Any} c */
function placeOf(c) {
  if (c.control === 'switched') return c.value ? 1 : 0;
  if (c.control === 'chosen') return chosen(c) / Math.max(1, c.choices.length - 1);
  return clamp(T.placeAt(range(c), +c.value || 0) || 0, 0, 1);
}
/** the value a control has at a place in its reach @param {Any} c @param {number} to 0 to 1 */
function valueAt(c, to) {
  if (c.control === 'switched') return to >= 0.5 ? 1 : 0;
  if (c.control === 'chosen') { const i = Math.round(clamp(to, 0, 1) * (c.choices.length - 1)); return c.values ? c.values[i] : i; }
  return T.valueAt(range(c), clamp(to, 0, 1));
}
/** the value after BY clicks: a hundredth of the reach each, never less than one step; a choice moves one at a time
 * @param {Any} c @param {number} by */
function turned(c, by) {
  if (c.control === 'switched') return by > 0 ? 1 : 0;
  if (c.control === 'chosen') {
    const step = by ? Math.sign(by) * Math.max(1, Math.round(Math.abs(by))) : 0;
    const i = clamp(chosen(c) + step, 0, c.choices.length - 1); return c.values ? c.values[i] : i;
  }
  const d = range(c), now = +c.value || 0, next = valueAt(c, placeOf(c) + by / 100);
  const moved = by > 0 ? next > now : next < now;
  return moved ? next : clamp(+(now + Math.sign(by) * d.step).toFixed(4), d.min, d.max);
}

// ======================================================================= where it is
const segments = () => U.controls.path ? U.controls.path.split(JOIN) : [];
/** the place in words, from the top: Track 2, Sound, Filter */
const words = () => segments().map((/** @type {string} */ w) => Menu.say(w));
const title = () => words().pop() || msg('controls-everything');
/** the song's things in front */
const front = () => { const c = C.ctx(); return { ...c, name: c.tr.name || String(c.t + 1) }; };
/** the whole of where the hands are, as one sentence */
function where() {
  const c = front(), p = page();
  const inside = segments()[0] === 'Track' ? words().slice(1) : words();
  const place = inside.length ? L.list(inside) : segments().length ? title() : msg('controls-everything');
  return msg('controls-where', { number: c.t + 1, track: c.name, pattern: c.pat?.name || String(c.p + 1), place, page: p.page + 1, pages: p.pages });
}

// ======================================================================= the menu: the places here, and what can be pressed
/** @returns {{ path: string, label: string, kind: string }[]} */
function rows() {
  const { path } = U.controls, key = path + '|' + frontKey();
  if (rowsCache.song === M.song && rowsCache.key === key) return rowsCache.val;
  const list = Menu.list(path);
  if (!list) return [];
  const out = /** @type {Any[]} */ ([]);
  for (const r of list) {
    if (r.kind === 'pressed' && !r.needs) out.push({ path: r.path, label: r.label, kind: 'action' });
    if (r.kind !== 'menu') continue;
    if (r.items.length < 2) { out.push({ path: r.path, label: r.label, kind: 'place' }); continue; }
    r.items.forEach((/** @type {string} */ name, /** @type {number} */ i) => out.push({ path: r.path + ' ' + (i + 1), kind: 'place',
      label: name ? msg('controls-one-named', { place: r.label, number: i + 1, name }) : msg('controls-one', { place: r.label, number: i + 1 }) }));
  }
  rowsCache = { song: M.song, key, val: out }; return out;
}

// ======================================================================= pads
/** The note a pad plays. One pad to the right is the next note of the song's scale, one row up is a fourth, so any chord
 * shape fits under a hand and no pad is out of key. @param {number} k from the bottom left @param {Any} c */
function noteOf(k, c) {
  const scale = M.scaleSteps(c.s.scale) || M.SCALES.CHROMATIC, cols = columns(), fourth = Math.max(1, scale.findIndex((/** @type {number} */ s) => s >= 5));
  const degree = k % cols + Math.floor(k / cols) * fourth, low = c.mono ? 36 : 48;
  const n = low + (c.s.key | 0) + 12 * (U.oct + Math.floor(degree / scale.length)) + scale[degree % scale.length];
  return n >= 0 && n <= 127 ? n : null;
}
const columns = () => U.controls.pads >= 32 || U.controls.pads === 8 ? 8 : 4;
/** the clips of the song on the pads: a column for each track, a row for each part, the first at the top. More tracks, or more parts, than
 * there is room for: those that the track in front is among, and the parts of the page in front (controls.bar)
 * @param {number} k @param {Any} c */
function clipAt(k, c) {
  const live = root.S88App.live, cols = columns(), rowsOf = Math.ceil(U.controls.pads / cols), list = live.list();
  const row = rowsOf - 1 - Math.floor(k / cols) + clamp(U.controls.bar, 0, barsOf(c) - 1) * rowsOf, t = Math.floor(c.t / cols) * cols + k % cols, i = list[row], tr = c.s.tracks[t];
  if (!tr || i == null || live.own(i, t) < 0) return null;
  return { kind: 'clip', t, i, state: live.state(t, i), name: `${T.nice(tr.name)}, ${T.nice(c.s.scenes[i].name)}`, short: T.nice(tr.name), enabled: true };
}
/** what pad K is: a drum, a note, a command, or null @param {number} k @param {Any} [c] @param {Any} [p] */
function padAt(k, c = C.ctx(), p = null) {
  const S = U.controls; if (k < 0 || k >= S.pads) return null;
  if (S.mode === 'actions') { const x = (p || page()).pads[k]; return x ? { kind: 'action', name: x.label, short: x.short, enabled: x.enabled, why: x.why, control: x } : null; }
  if (S.mode === 'clips') return clipAt(k, c);
  if (c.tr.mode === 4) return null; // (a track of recordings: nothing to play)
  if (c.drum) return k < M.padsOf(c.tr) ? { kind: 'drum', pad: k, name: T.nice((c.tr.kit[k] || {}).name || '') || msg('controls-pad', { number: k + 1 }), enabled: true, root: k === U.pad } : null;
  const n = noteOf(k, c); return n == null ? null : { kind: 'note', n, name: M.noteName(n), enabled: true, root: (n - (c.s.key | 0)) % 12 === 0 };
}

// ======================================================================= steps
/** how long the row of steps is: the pad's in front, or the pattern's @param {Any} c */
const lengthOf = c => !c.pat ? 0 : c.drum ? E.padLength(c.pat, U.pad) : c.mono ? c.pat.len : 0;
/** the page of clips that a part is on @param {number} i */
const pageOf = i => Math.max(0, Math.floor(root.S88App.live.list().indexOf(i) / Math.max(1, Math.ceil(U.controls.pads / columns()))));
const barsOf = (/** @type {Any} */ c) => U.controls.mode === 'clips' ? Math.max(1, Math.ceil(root.S88App.live.list().length / Math.max(1, Math.ceil(U.controls.pads / columns())))) : Math.max(1, U.controls.steps ? Math.ceil(lengthOf(c) / U.controls.steps) : 1);
/** the command step S of the bar in front is, with its arguments, or null @param {number} s @param {Any} [c] */
function stepAt(s, c = C.ctx()) {
  const S = U.controls, at = clamp(S.bar, 0, barsOf(c) - 1) * S.steps + s;
  if (S.mode === 'clips') { const i = s < S.steps ? root.S88App.live.list()[s] : null; return i == null ? null : { at: s, i, id: 'live.scene', args: { i } }; } // (the parts, one after the other)
  if (s < 0 || s >= S.steps || at >= lengthOf(c)) return null;
  return c.drum ? { at, id: 'drum.hit', args: { pad: U.pad, s: at } } : { at, id: 'step.gate', args: { s: at } };
}

// ======================================================================= the view
const freeze = (/** @type {Any} */ o) => { for (const v of Object.values(o)) if (v && typeof v === 'object' && !Object.isFrozen(v)) freeze(v); return Object.freeze(o); };
/** what a knob shows @param {Any} c @param {number} k */
function knobView(c, k) {
  if (!c) return null;
  const text = c.control === 'switched' ? msg(c.value ? 'controls-on' : 'controls-off') : c.text;
  const long = c.control === 'chosen' ? c.choices[chosen(c)] || text : text;
  return { k, path: c.path, name: c.label, short: c.label === c.name ? c.short : Menu.brief(c.label), kind: c.control, text, long, at: placeOf(c),
    choices: c.control === 'chosen' ? c.choices.length : 0, enabled: c.enabled, why: c.enabled ? '' : c.why, touched: U.controls.held.includes(k) };
}
/** Everything there is to show, light and say now, as one frozen object. The same song and the same state give the same view. */
function view() {
  const S = U.controls, c = front(), playing = !!root.S88App.playing(), head = playing ? root.S88App.playStep(c.t) : null;
  const live = S.mode === 'clips' ? root.S88App.live.now() : null, rec = !!M.transport?.rec, canUndo = root.S88Doc.canUndo(), canRedo = root.S88Doc.canRedo();
  const key = [c.t, c.p, U.pad, U.op, U.oct, S.knobs, S.pads, S.steps, S.path, S.page, S.shows, S.row, S.bar, S.mode, live && JSON.stringify(live),
    S.held.join(','), S.down.map((/** @type {Any} */ q) => q.k).join(','), S.spoke, S.said, playing, head, rec, canUndo, canRedo, L.lang()].join('\0');
  if (viewCache.song === M.song && viewCache.key === key) return viewCache.val;
  const p = page(), list = rows();
  const knobs = Array.from({ length: S.knobs }, (_, k) => knobView(p.knobs[k], k));
  const pads = Array.from({ length: S.pads }, (_, k) => {
    const x = padAt(k, c, p); return x && { k, kind: x.kind, ...(x.kind === 'clip' ? { t: x.t, i: x.i, state: x.state } : {}), name: x.name, short: x.short || x.name, root: !!x.root, down: S.down.some((/** @type {Any} */ q) => q.k === k), enabled: x.enabled, why: x.enabled ? '' : x.why };
  });
  const bar = clamp(S.bar, 0, barsOf(c) - 1);
  const steps = Array.from({ length: S.steps }, (_, s) => {
    const x = stepAt(s, c); if (!x) return null;
    if (x.i != null) return { s, i: x.i, name: T.nice(c.s.scenes[x.i].name), on: live?.scene === x.i && !live.was, loud: false, beat: true, now: live?.scene === x.i && !!live.was };
    const hit = c.pat.notes.find((/** @type {Any} */ n) => n.s === x.at && (!c.drum || n.n === U.pad));
    return { s, on: !!hit, loud: !!hit && !!hit.a, beat: x.at % 4 === 0, now: head === x.at };
  });
  const val = freeze({
    path: p.path && S.path, title: title(), words: words(), root: !S.path, page: p.page, pages: p.pages,
    track: { t: c.t, count: c.s.tracks.length, name: c.name, names: c.s.tracks.map((/** @type {Any} */ t, /** @type {number} */ i) => t.name || String(i + 1)) },
    shows: S.shows, rows: list, row: clamp(S.row, 0, Math.max(0, list.length - 1)),
    knobs, touched: S.held.length ? S.held[S.held.length - 1] : -1,
    pads, columns: columns(), mode: S.mode, octave: U.oct, steps, bar, bars: barsOf(c),
    // (why the row of steps is empty, where it is)
    stepsWhy: S.steps && S.mode !== 'clips' && !lengthOf(c) ? msg('controls-no-steps') : '', rowOf: S.mode === 'clips' ? (live ? T.nice(c.s.scenes[live.part]?.name || '') : '') : c.drum ? padAt(U.pad, c, p)?.name || '' : c.name,
    playing, recording: rec, bpm: c.s.bpm, undo: canUndo, redo: canRedo,
    said: S.said, spoke: S.spoke,
  });
  viewCache = { song: M.song, key, val }; return val;
}

// ======================================================================= lights: only what changed, and never too many at once
// (a level by position and brightness, never by a colour alone: 0 dark, 1 dim, 2 lit, 3 bright and pulsing)
/** @param {Any} v a view @returns {Record<string, number>} */
function lights(v) {
  const out = /** @type {Record<string, number>} */ ({});
  v.pads.forEach((/** @type {Any} */ p, /** @type {number} */ k) => { out['pad ' + k] = !p || !p.enabled ? 0 : p.kind === 'clip' ? (p.state === 'on' ? 2 : p.state ? 3 : 1) : p.down ? 3 : p.root ? 2 : 1; });
  v.steps.forEach((/** @type {Any} */ s, /** @type {number} */ k) => { out['step ' + k] = !s ? 0 : s.now ? 3 : s.on ? 2 : s.beat ? 1 : 0; });
  return out;
}
/** What to send to go from the lights WAS to the lights NOW, MOST at a time. WAS is brought up to date, so what did not fit
 * is sent the next time. @param {Record<string, number>} was @param {Record<string, number>} now @param {number} [most] */
function changes(was, now, most = 60) {
  const out = /** @type {[string, number][]} */ ([]);
  for (const k of new Set([...Object.keys(now), ...Object.keys(was)])) {
    if (out.length >= most) break;
    if ((was[k] || 0) !== (now[k] || 0)) { out.push([k, now[k] || 0]); was[k] = now[k] || 0; }
  }
  return out;
}

// ======================================================================= intents
/** say a thing on the screen and aloud, though it is the same as before @param {string} text */
const say = text => { U.controls.said = text; U.controls.spoke = (U.controls.spoke + 1) % 1e6; };
/** what each intent is, as a command. @type {Record<string, (i: Any) => [string, Any]>} */
const INTENTS = {
  knobTouch: i => ['controls.touch', { k: i.k, on: !!i.on }], knobDelta: i => ['controls.turn', { k: i.k, by: i.by }], knobAbs: i => ['controls.set', { k: i.k, to: i.to }],
  padNote: i => ['controls.pad', { k: i.k, on: i.on !== false, vel: i.vel ?? 100 }], stepToggle: i => ['controls.step', { s: i.s }],
  nav: i => /** @type {Record<string, [string, Any]>} */ ({
    back: ['controls.back', {}], menu: ['controls.menu', {}], enter: ['controls.enter', i.row != null ? { row: i.row } : {}], up: ['controls.move', { by: -1 }], down: ['controls.move', { by: 1 }],
    previous: ['controls.page', { by: -1 }], next: ['controls.page', { by: 1 }], earlier: ['controls.bar', { by: -1 }], later: ['controls.bar', { by: 1 }],
  })[i.to],
  open: i => ['controls.open', { path: i.path }],
  padsMode: i => ['controls.pads', { mode: i.mode }],
  layout: i => ['controls.use', { knobs: i.knobs, pads: i.pads ?? 0, steps: i.steps ?? 0 }],
  track: i => ['controls.track', { t: i.t }], octave: i => ['controls.octave', { by: i.by }],
  act: i => /** @type {Record<string, [string, Any]>} */ ({ play: ['transport.toggle', {}], end: ['live.end', {}], rec: ['transport.rec', {}], undo: ['edit.undo', {}], redo: ['edit.redo', {}], where: ['controls.where', {}] })[i.what],
};
/** Do what a hand did: { type: 'knobDelta', k: 0, by: 1 }. False when it cannot be done now; the view then says why.
 * @param {Any} intent */
function send(intent) {
  const to = INTENTS[intent.type]?.(intent); if (!to) return false;
  const lent = /** @type {any} */ (root).S88App?.lent;
  if (lent && to[0] === 'edit.undo') { lent.undo(); return true; } // (a lesson is open: what was written there)
  if (C.when(to[0], to[1])) return C.exec(to[0], to[1]); // (not C.can: that answers once a frame, and two hands may come in one)
  say(C.whyNot(to[0], to[1]) || msg('controls-not-now')); return false;
}
/** A surface joins: the tree is cut to its knobs and pads. One layout is in front at a time. @param {Any} declared */
function open(declared) {
  const surface = declare(declared), S = U.controls, last = /** @type {Record<string, number>} */ ({});
  if (['knobs', 'pads', 'steps'].some(k => S[k] !== /** @type {Any} */ (surface)[k])) C.exec('controls.use', { knobs: surface.knobs, pads: surface.pads, steps: surface.steps });
  return { surface, view, send, lights: () => changes(last, lights(view()), surface.lights.maxPerFrame) };
}

root.S88ControlSurface = { LAYOUTS, MOST, HOME, declare, open, view, send, say, where, rows, lights, changes, page, knobAt, padAt, stepAt, barsOf, pageOf, placeOf, valueAt, turned };
})();
