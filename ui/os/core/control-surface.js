// STELLATE 88 core: THE CONTRACT BETWEEN THE MENU TREE AND A SURFACE (docs/CONTROLS.md, section 2). A surface is anything with
// knobs, pads or steps: a portable controller, a box of eight knobs, the panel in the browser (ui/controls-panel.js). It says what
// it has. It gets a view: one frozen object with all there is to show, light and say. It sends intents: a touch, a turn, a
// pad. Every intent is a command (ui/os/app/controls.js), so a script can do all a hand does. Nothing here draws.
// What is in front (the place, the page, the finger on a knob) is S88State.U.controls.
// (window.S88Controls is the page's drawn knobs, ui/kit/controls.js, so this has a longer name.)
// Defines window.S88ControlSurface.
(function () {
'use strict';
/** @type {typeof window & { S88ControlSurface?: typeof api }} */
const root = window;
const C = root.S88C, M = root.S88, E = root.S88Edits, T = root.S88Settings, U = root.S88State.U;
const Menu = root.S88Menu, L = root.S88L10n, msg = L.t;
const JOIN = ' > ', HOME = 'Track > Sound';
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));

/** @typedef {{ knobs?: number, encoder?: string, knobTouch?: boolean, pads?: number, steps?: number, buttons?: string[], lights?: { colors?: number, maxPerFrame?: number }, screen?: { w?: number, h?: number, bits?: number } | null, speech?: boolean }} SurfaceDecl */
/** @typedef {{ path: string, page: number, pages: number, knobs: MenuControl[], pads: MenuControl[] }} SurfacePage */
/** @typedef {{ path: string, label: string, kind: string }} SurfaceRow */
/** @typedef {{ kind: 'action', name: string, short: string, enabled: boolean, why?: string | undefined, control: MenuControl } | { kind: 'clip', t: number, i: number, state: string, name: string, short: string, enabled: boolean } | { kind: 'drum', pad: number, name: string, enabled: boolean, root: boolean } | { kind: 'note', n: number, name: string, enabled: boolean, root: boolean }} PadInfo */
/** @typedef {{ at: number, i?: number, id: string, args: CommandArgs }} StepInfo */
/** @typedef {{ k: number, path: string, name: string, short: string, kind: MenuControl['control'], text: string, long: string, at: number, choices: number, enabled: boolean, why: string, touched: boolean }} KnobView */
/** @typedef {{ k: number, kind: PadInfo['kind'], t?: number, i?: number, state?: string, name: string, short: string, root: boolean, down: boolean, enabled: boolean, why: string }} PadView */
/** @typedef {{ s: number, i?: number, name?: string, on: boolean, loud: boolean, beat: boolean, now: boolean }} StepView */
/** @typedef {{ path: string, title: string, words: string[], root: boolean, page: number, pages: number, track: { t: number, count: number, name: string, names: string[] }, shows: string, rows: SurfaceRow[], row: number, knobs: (KnobView | null)[], touched: number, pads: (PadView | null)[], columns: number, mode: string, octave: number, steps: (StepView | null)[], bar: number, bars: number, stepsWhy: string, rowOf: string, playing: boolean, recording: boolean, bpm: number, undo: boolean, redo: boolean, said: string, spoke: number }} SurfaceView */
/** @typedef {{ type: string, k?: number, on?: boolean, by?: number, to?: string | number, vel?: number, s?: number, row?: number, path?: string, mode?: string, knobs?: number, pads?: number, steps?: number, t?: number, what?: string }} SurfaceIntent */

// ======================================================================= what a surface has
/** The three layouts to try. Any other is made with declare() or the command controls.use. */
const LAYOUTS = {
  move: { knobs: 8, pads: 32, steps: 16 },
  four: { knobs: 4, pads: 0, steps: 0 },
  one: { knobs: 1, pads: 0, steps: 0 },
};
const MOST = { knobs: 32, pads: 64, steps: 32 };
/** a surface's own account of itself, with what it leaves out filled in @param {SurfaceDecl} [d] */
const declare = (d = {}) => Object.freeze({
  knobs: clamp(d.knobs ?? 8, 0, MOST.knobs), encoder: d.encoder === 'abs' ? 'abs' : 'rel', knobTouch: d.knobTouch !== false,
  pads: clamp(d.pads ?? 0, 0, MOST.pads), steps: clamp(d.steps ?? 0, 0, MOST.steps),
  buttons: Object.freeze([...(d.buttons || ['back', 'menu', 'undo', 'play'])]),
  lights: Object.freeze({ colors: 2, maxPerFrame: 60, ...d.lights }),
  screen: d.screen === null ? null : Object.freeze({ w: 128, h: 64, bits: 1, ...d.screen }), speech: !!d.speech,
});

// ======================================================================= the knobs of a page
/** @type {{ song: Song | null, key: string, val: SurfacePage | null }} */
let pageCache = { song: null, key: '', val: null };
/** @type {{ song: Song | null, key: string, val: SurfaceRow[] }} */
let rowsCache = { song: null, key: '', val: [] };
/** @type {{ song: Song | null, key: string, val: SurfaceView | null }} */
let viewCache = { song: null, key: '', val: null };
const frontKey = () => { const c = C.ctx(); return [c.t, c.p, U.pad, U.op, L.lang ? L.lang() : 'en'].join('|'); };
/** the page of the tree in front @returns {SurfacePage} */
function page() {
  const S = U.controls, actions = S.mode === 'actions', pads = actions ? S.pads : 0;
  const key = [S.path, S.knobs, pads, S.page, frontKey()].join('|');
  if (pageCache.song === M.song && pageCache.key === key && pageCache.val) return pageCache.val;
  const o = { knobs: S.knobs, pads, page: S.page, press: true };
  const val = Menu.controls(S.path, o) || Menu.controls(HOME, o);
  if (!val) return { path: '', page: 0, pages: 1, knobs: [], pads: [] };
  pageCache = { song: M.song, key, val }; return val;
}
/** the control on knob K now, or undefined @param {number} k */
const knobAt = k => page().knobs[k];
/** which of its choices a control is on @param {MenuControl} c */
const chosen = c => Math.max(0, c.values ? c.values.indexOf(c.value) : Number(c.value) | 0);
/** @param {MenuControl} c */
const range = c => {
  const min = c.min, max = c.max;
  return { min, max, curve: c.curve, step: c.step || (Number(max) - Number(min)) / 100 };
};
/** where a control stands in its reach, 0 to 1 @param {MenuControl} c */
function placeOf(c) {
  if (c.control === 'switched') return c.value ? 1 : 0;
  if (c.control === 'chosen') return chosen(c) / Math.max(1, (c.choices?.length ?? NaN) - 1);
  return clamp(T.placeAt(range(c), +c.value || 0) || 0, 0, 1);
}
/** the value a control has at a place in its reach @param {MenuControl} c @param {number} to 0 to 1 @returns {unknown} */
function valueAt(c, to) {
  if (c.control === 'switched') return to >= 0.5 ? 1 : 0;
  if (c.control === 'chosen') { const i = Math.round(clamp(to, 0, 1) * ((c.choices?.length ?? NaN) - 1)); return c.values ? c.values[i] : i; }
  return T.valueAt(range(c), clamp(to, 0, 1));
}
/** the value after BY clicks: a hundredth of the reach each, never less than one step; a choice moves one at a time
 * @param {MenuControl} c @param {number} by @returns {unknown} */
function turned(c, by) {
  if (c.control === 'switched') return by > 0 ? 1 : 0;
  if (c.control === 'chosen') {
    const step = by ? Math.sign(by) * Math.max(1, Math.round(Math.abs(by))) : 0;
    const i = clamp(chosen(c) + step, 0, (c.choices?.length ?? NaN) - 1); return c.values ? c.values[i] : i;
  }
  const d = range(c), now = +c.value || 0, nextVal = valueAt(c, placeOf(c) + by / 100), next = typeof nextVal === 'number' ? nextVal : now;
  const moved = by > 0 ? next > now : next < now;
  return moved ? next : clamp(+(now + Math.sign(by) * d.step).toFixed(4), Number(d.min), Number(d.max));
}

// ======================================================================= where it is
const segments = () => U.controls.path ? U.controls.path.split(JOIN) : [];
/** the place in words, from the top: Track 2, Sound, Filter */
const words = () => segments().map(w => Menu.say(w));
const title = () => words().pop() || msg('controls-everything');
/** the song's things in front */
const front = () => { const c = C.ctx(); return { ...c, name: c.tr.name || String(c.t + 1) }; };
/** the whole of where the hands are, as one sentence */
function where() {
  const c = front(), p = page();
  const inside = segments()[0] === 'Track' ? words().slice(1) : words();
  const place = inside.length ? (L.list ? L.list(inside) : inside.join(', ')) : segments().length ? title() : msg('controls-everything');
  return msg('controls-where', { number: c.t + 1, track: c.name, pattern: c.pat?.name || String(c.p + 1), place, page: p.page + 1, pages: p.pages });
}

// ======================================================================= the menu: the places here, and what can be pressed
/** @returns {SurfaceRow[]} */
function rows() {
  const { path } = U.controls, key = path + '|' + frontKey();
  if (rowsCache.song === M.song && rowsCache.key === key) return rowsCache.val;
  const list = Menu.list(path);
  if (!list) return [];
  /** @type {SurfaceRow[]} */
  const out = [];
  for (const r of list) {
    if (r.kind === 'pressed' && !r.needs) out.push({ path: r.path, label: r.label, kind: 'action' });
    if (r.kind !== 'menu') continue;
    const items = r.items || [];
    if (items.length < 2) { out.push({ path: r.path, label: r.label, kind: 'place' }); continue; }
    items.forEach((name, i) => out.push({ path: r.path + ' ' + (i + 1), kind: 'place',
      label: name ? msg('controls-one-named', { place: r.label, number: i + 1, name }) : msg('controls-one', { place: r.label, number: i + 1 }) }));
  }
  rowsCache = { song: M.song, key, val: out }; return out;
}

// ======================================================================= pads
/** The note a pad plays. One pad to the right is the next note of the song's scale, one row up is a fourth, so any chord
 * shape fits under a hand and no pad is out of key. @param {number} k from the bottom left @param {CommandCtx} c */
function noteOf(k, c) {
  const rawScale = M.scaleSteps(c.s.scale || '') || M.SCALES.CHROMATIC || [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const scale = rawScale.length ? rawScale : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const cols = columns(), fourth = Math.max(1, scale.findIndex(s => s >= 5));
  const degree = k % cols + Math.floor(k / cols) * fourth, low = c.mono ? 36 : 48;
  const n = low + ((c.s.key || 0) | 0) + 12 * (U.oct + Math.floor(degree / scale.length)) + (scale[degree % scale.length] ?? 0);
  return n >= 0 && n <= 127 ? n : null;
}
const columns = () => U.controls.pads >= 32 || U.controls.pads === 8 ? 8 : 4;
/** the clips of the song on the pads: a column for each track, a row for each part, the first at the top. More tracks, or more parts, than
 * there is room for: those that the track in front is among, and the parts of the page in front (controls.bar)
 * @param {number} k @param {CommandCtx} c @returns {PadInfo | null} */
function clipAt(k, c) {
  const live = root.S88App.live, cols = columns(), rowsOf = Math.ceil(U.controls.pads / cols), list = live.list();
  const row = rowsOf - 1 - Math.floor(k / cols) + clamp(U.controls.bar, 0, barsOf(c) - 1) * rowsOf, t = Math.floor(c.t / cols) * cols + k % cols, i = list[row], tr = c.s.tracks[t];
  if (!tr || i == null || live.own(i, t) < 0) return null;
  return { kind: 'clip', t, i, state: live.state(t, i), name: `${T.nice(tr.name)}, ${T.nice(c.s.scenes[i]?.name || '')}`, short: T.nice(tr.name), enabled: true };
}
/** what pad K is: a drum, a note, a command, or null @param {number} k @param {CommandCtx} [c] @param {SurfacePage | null} [p] @returns {PadInfo | null} */
function padAt(k, c = C.ctx(), p = null) {
  const S = U.controls; if (k < 0 || k >= S.pads) return null;
  if (S.mode === 'actions') { const x = (p || page()).pads[k]; return x ? { kind: 'action', name: x.label, short: x.short, enabled: x.enabled, why: x.why, control: x } : null; }
  if (S.mode === 'clips') return clipAt(k, c);
  if (c.tr.mode === 4) return null; // (a track of recordings: nothing to play)
  if (c.drum) return k < M.padsOf(c.tr) ? { kind: 'drum', pad: k, name: T.nice((c.tr.kit?.[k] || {}).name || '') || msg('controls-pad', { number: k + 1 }), enabled: true, root: k === U.pad } : null;
  const n = noteOf(k, c); return n == null ? null : { kind: 'note', n, name: M.noteName(n), enabled: true, root: (n - ((c.s.key || 0) | 0)) % 12 === 0 };
}

// ======================================================================= steps
/** how long the row of steps is: the pad's in front, or the pattern's @param {CommandCtx} c */
const lengthOf = c => !c.pat ? 0 : c.drum ? E.padLength(c.pat, U.pad) : c.mono ? c.pat.len : 0;
/** the page of clips that a part is on @param {number} i */
const pageOf = i => Math.max(0, Math.floor(root.S88App.live.list().indexOf(i) / Math.max(1, Math.ceil(U.controls.pads / columns()))));
/** @param {CommandCtx} c */
const barsOf = c => U.controls.mode === 'clips' ? Math.max(1, Math.ceil(root.S88App.live.list().length / Math.max(1, Math.ceil(U.controls.pads / columns())))) : Math.max(1, U.controls.steps ? Math.ceil(lengthOf(c) / U.controls.steps) : 1);
/** the command step S of the bar in front is, with its arguments, or null @param {number} s @param {CommandCtx} [c] @returns {StepInfo | null} */
function stepAt(s, c = C.ctx()) {
  const S = U.controls, at = clamp(S.bar, 0, barsOf(c) - 1) * S.steps + s;
  if (S.mode === 'clips') { const i = s < S.steps ? root.S88App.live.list()[s] : null; return i == null ? null : { at: s, i, id: 'live.scene', args: { i } }; } // (the parts, one after the other)
  if (s < 0 || s >= S.steps || at >= lengthOf(c)) return null;
  return c.drum ? { at, id: 'drum.hit', args: { pad: U.pad, s: at } } : { at, id: 'step.gate', args: { s: at } };
}

// ======================================================================= the view
/** @template {object} T @param {T} o @returns {T} */
const freeze = o => { for (const v of Object.values(o)) if (v && typeof v === 'object' && !Object.isFrozen(v)) freeze(v); return Object.freeze(o); };
/** what a knob shows @param {MenuControl | undefined} c @param {number} k @returns {KnobView | null} */
function knobView(c, k) {
  if (!c) return null;
  const text = c.control === 'switched' ? msg(c.value ? 'controls-on' : 'controls-off') : c.text;
  const choices = c.choices || [];
  const long = c.control === 'chosen' ? choices[chosen(c)] || text : text;
  return { k, path: c.path, name: c.label, short: c.label === c.name ? c.short : Menu.brief(c.label), kind: c.control, text, long, at: placeOf(c),
    choices: c.control === 'chosen' ? choices.length : 0, enabled: c.enabled, why: c.enabled ? '' : (c.why || ''), touched: U.controls.held.includes(k) };
}
/** Everything there is to show, light and say now, as one frozen object. The same song and the same state give the same view. @returns {SurfaceView} */
function view() {
  const S = U.controls, c = front(), playing = !!root.S88App.playing(), head = playing ? root.S88App.playStep(c.t) : null;
  const live = S.mode === 'clips' ? root.S88App.live.now() : null, rec = !!M.transport?.rec, canUndo = root.S88Doc.canUndo(), canRedo = root.S88Doc.canRedo();
  const key = [c.t, c.p, U.pad, U.op, U.oct, S.knobs, S.pads, S.steps, S.path, S.page, S.shows, S.row, S.bar, S.mode, live && JSON.stringify(live),
    S.held.join(','), S.down.map(q => q.k).join(','), S.spoke, S.said, playing, head, rec, canUndo, canRedo, L.lang ? L.lang() : 'en'].join('\0');
  if (viewCache.song === M.song && viewCache.key === key && viewCache.val) return viewCache.val;
  const p = page(), list = rows();
  const knobs = Array.from({ length: S.knobs }, (_, k) => knobView(p.knobs[k], k));
  /** @type {(PadView | null)[]} */
  const pads = Array.from({ length: S.pads }, (_, k) => {
    const x = padAt(k, c, p);
    if (!x) return null;
    const short = ('short' in x ? x.short : '') || x.name;
    const isRoot = 'root' in x ? x.root : false;
    const why = x.enabled ? '' : ('why' in x && x.why ? x.why : '');
    return { k, kind: x.kind, ...(x.kind === 'clip' ? { t: x.t, i: x.i, state: x.state } : {}), name: x.name, short, root: isRoot, down: S.down.some(q => q.k === k), enabled: x.enabled, why };
  });
  const bar = clamp(S.bar, 0, barsOf(c) - 1);
  const liveScene = live && typeof live.scene === 'number' ? live.scene : null;
  const liveWas = live ? !!live.was : false;
  const livePart = live && typeof live.part === 'number' ? live.part : -1;
  /** @type {(StepView | null)[]} */
  const steps = Array.from({ length: S.steps }, (_, s) => {
    const x = stepAt(s, c); if (!x) return null;
    if (x.i != null) return { s, i: x.i, name: T.nice(c.s.scenes[x.i]?.name || ''), on: liveScene === x.i && !liveWas, loud: false, beat: true, now: liveScene === x.i && liveWas };
    const hit = c.pat?.notes.find(n => n.s === x.at && (!c.drum || n.n === U.pad));
    return { s, on: !!hit, loud: !!hit && !!hit.a, beat: x.at % 4 === 0, now: head === x.at };
  });
  const val = freeze({
    path: p.path && S.path, title: title(), words: words(), root: !S.path, page: p.page, pages: p.pages,
    track: { t: c.t, count: c.s.tracks.length, name: c.name, names: c.s.tracks.map((t, i) => t.name || String(i + 1)) },
    shows: S.shows, rows: list, row: clamp(S.row, 0, Math.max(0, list.length - 1)),
    knobs, touched: S.held.length ? (S.held[S.held.length - 1] ?? -1) : -1,
    pads, columns: columns(), mode: S.mode, octave: U.oct, steps, bar, bars: barsOf(c),
    // (why the row of steps is empty, where it is)
    stepsWhy: S.steps && S.mode !== 'clips' && !lengthOf(c) ? msg('controls-no-steps') : '', rowOf: S.mode === 'clips' ? (live && livePart >= 0 ? T.nice(c.s.scenes[livePart]?.name || '') : '') : c.drum ? padAt(U.pad, c, p)?.name || '' : c.name,
    playing, recording: rec, bpm: c.s.bpm, undo: canUndo, redo: canRedo,
    said: S.said, spoke: S.spoke,
  });
  viewCache = { song: M.song, key, val }; return val;
}

// ======================================================================= lights: only what changed, and never too many at once
// (a level by position and brightness, never by a colour alone: 0 dark, 1 dim, 2 lit, 3 bright and pulsing)
/** @param {SurfaceView} v a view @returns {Record<string, number>} */
function lights(v) {
  /** @type {Record<string, number>} */
  const out = {};
  v.pads.forEach((p, k) => { out['pad ' + k] = !p || !p.enabled ? 0 : p.kind === 'clip' ? (p.state === 'on' ? 2 : p.state ? 3 : 1) : p.down ? 3 : p.root ? 2 : 1; });
  v.steps.forEach((s, k) => { out['step ' + k] = !s ? 0 : s.now ? 3 : s.on ? 2 : s.beat ? 1 : 0; });
  return out;
}
/** What to send to go from the lights WAS to the lights NOW, MOST at a time. WAS is brought up to date, so what did not fit
 * is sent the next time. @param {Record<string, number>} was @param {Record<string, number>} now @param {number} [most] */
function changes(was, now, most = 60) {
  /** @type {[string, number][]} */
  const out = [];
  for (const k of new Set([...Object.keys(now), ...Object.keys(was)])) {
    if (out.length >= most) break;
    if ((was[k] || 0) !== (now[k] || 0)) { out.push([k, now[k] || 0]); was[k] = now[k] || 0; }
  }
  return out;
}

// ======================================================================= intents
/** say a thing on the screen and aloud, though it is the same as before @param {string} text */
const say = text => { U.controls.said = text; U.controls.spoke = (U.controls.spoke + 1) % 1e6; };
/** @typedef {[string, CommandArgs]} IntentTarget */
/** @type {Record<string, IntentTarget>} */
const ACTS = { play: ['transport.toggle', {}], end: ['live.end', {}], rec: ['transport.rec', {}], undo: ['edit.undo', {}], redo: ['edit.redo', {}], where: ['controls.where', {}] };
/** what each intent is, as a command. @type {Record<string, (i: SurfaceIntent) => IntentTarget | undefined>} */
const INTENTS = {
  knobTouch: i => ['controls.touch', { k: i.k, on: !!i.on }], knobDelta: i => ['controls.turn', { k: i.k, by: i.by }], knobAbs: i => ['controls.set', { k: i.k, to: i.to }],
  padNote: i => ['controls.pad', { k: i.k, on: i.on !== false, vel: i.vel ?? 100 }], stepToggle: i => ['controls.step', { s: i.s }],
  nav: i => {
    /** @type {Record<string, IntentTarget>} */
    const map = {
      back: ['controls.back', {}], menu: ['controls.menu', {}], enter: ['controls.enter', i.row != null ? { row: i.row } : {}], up: ['controls.move', { by: -1 }], down: ['controls.move', { by: 1 }],
      previous: ['controls.page', { by: -1 }], next: ['controls.page', { by: 1 }], earlier: ['controls.bar', { by: -1 }], later: ['controls.bar', { by: 1 }],
    };
    return typeof i.to === 'string' ? map[i.to] : undefined;
  },
  open: i => ['controls.open', { path: i.path }],
  padsMode: i => ['controls.pads', { mode: i.mode }],
  layout: i => ['controls.use', { knobs: i.knobs, pads: i.pads ?? 0, steps: i.steps ?? 0 }],
  track: i => ['controls.track', { t: i.t }], octave: i => ['controls.octave', { by: i.by }],
  act: i => (typeof i.what === 'string' ? ACTS[i.what] : undefined),
};
/** Do what a hand did: { type: 'knobDelta', k: 0, by: 1 }. False when it cannot be done now; the view then says why.
 * @param {SurfaceIntent} intent */
function send(intent) {
  const fn = INTENTS[intent.type];
  const to = fn ? fn(intent) : undefined;
  if (!to) return false;
  const app = root.S88App;
  const lent = app ? Reflect.get(app, 'lent') : null;
  if (lent && typeof lent === 'object' && 'undo' in lent && typeof lent.undo === 'function' && to[0] === 'edit.undo') { lent.undo(); return true; } // (a lesson is open: what was written there)
  if (C.when(to[0], to[1])) return C.exec(to[0], to[1]); // (not C.can: that answers once a frame, and two hands may come in one)
  say(C.whyNot(to[0], to[1]) || msg('controls-not-now')); return false;
}
/** A surface joins: the tree is cut to its knobs and pads. One layout is in front at a time. @param {SurfaceDecl} [declared] */
function open(declared) {
  const surface = declare(declared), S = U.controls;
  /** @type {Record<string, number>} */
  const last = {};
  if (S.knobs !== surface.knobs || S.pads !== surface.pads || S.steps !== surface.steps) C.exec('controls.use', { knobs: surface.knobs, pads: surface.pads, steps: surface.steps });
  return { surface, view, send, lights: () => changes(last, lights(view()), surface.lights.maxPerFrame) };
}

const api = { LAYOUTS, MOST, HOME, declare, open, view, send, say, where, rows, lights, changes, page, knobAt, padAt, stepAt, barsOf, pageOf, placeOf, valueAt, turned };
root.S88ControlSurface = api;
})();
