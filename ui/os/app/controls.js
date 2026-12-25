// STELLATE 88: the hands on a control surface, as commands (docs/CONTROLS.md): touch, turn, press, step, page, climb. The tree
// decides what is under each hand (ui/os/core/menu.js) and ui/os/core/control-surface.js reads it. A turn changes the song
// through the setting's own command, so undo and scripts see that. A page or a place is the screen's: Back returns from it.
(function () {
'use strict';
/** @typedef {any} Any */
const { S88C: C, S88State: { U }, S88Doc: Doc } = window;
const S = /** @type {Any} */ (window).S88ControlSurface, Menu = /** @type {Any} */ (window).S88Menu;
const msg = /** @type {Any} */ (window).S88L10n.t, JOIN = ' > ';
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const pick = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * Math.max(1, n));
const whole = (/** @type {Any} */ v, /** @type {number} */ most) => Number.isInteger(v) && v >= 0 && v <= most;

/** why knob K cannot be turned, or '' @param {Any} a */
function stuck(a) {
  const c = S.knobAt(a.k);
  return !c ? msg('controls-no-knob') : c.enabled ? '' : c.why || msg('controls-not-now');
}
function noPad(/** @type {Any} */ a) {
  const p = S.padAt(a.k);
  return !p ? msg('controls-no-pad') : p.enabled ? '' : p.why || msg('controls-not-now');
}
/** go to a place: its first page, its knobs if it has some, else its menu @param {string} path */
function go(path) {
  const q = U.controls;
  letGo(); q.path = path; q.page = 0; q.row = 0; q.shows = 'knobs';
  if (!S.page().knobs.length) q.shows = 'menu';
}
/** No finger is on a knob or a pad any more. The next turn is a new step of undo. */
function letGo() {
  const q = U.controls;
  for (const x of q.down) lift(x.k);
  q.held = []; Doc.seal();
}
/** a pad let go: the note it started stops, wherever the hand has gone since @param {number} k */
function lift(k) {
  const q = U.controls, was = q.down.find(x => x.k === k); if (!was) return;
  q.down = q.down.filter(x => x !== was);
  if (was.n >= 0) C.exec('keys.play', { n: was.n, on: false });
}
/** set knob K, in the step of undo that began when it was touched @param {number} k @param {(c: Any) => Any} to */
function put(k, to) {
  const q = U.controls, c = S.knobAt(k), v = to(c); if (v === c.value) return;
  const merge = q.held.includes(k) ? 'controls:' + q.grip + ':' + k : undefined;
  if (!merge) Doc.seal();
  Menu.set(c, v, merge ? { merge } : {});
  if (!merge) Doc.seal();
}
const near = (/** @type {Any} */ x) => ({ of: x.of, tip: msg(x.tip), min: 0, max: x.max });

C.about({
  'controls.knobs': { tip: msg('controls-arg-knobs'), min: 0, max: S.MOST.knobs }, 'controls.pads': { tip: msg('controls-arg-pads'), min: 0, max: S.MOST.pads }, 'controls.steps': { tip: msg('controls-arg-steps'), min: 0, max: S.MOST.steps },
  'controls.k': near({ of: 'knobs', tip: 'controls-arg-knob', max: () => U.controls.knobs - 1 }), 'controls.pad.k': near({ of: 'surface pads', tip: 'controls-arg-pad', max: () => U.controls.pads - 1 }),
  'controls.s': near({ of: 'steps', tip: 'controls-arg-step', max: () => U.controls.steps - 1 }), 'controls.t': { of: 'tracks', tip: msg('controls-arg-track'), min: 0, max: c => c.s.tracks.length - 1 },
  'controls.on': { tip: msg('controls-arg-on') }, 'controls.to': { tip: msg('controls-arg-to'), min: 0, max: 1 }, 'controls.vel': { tip: msg('controls-arg-vel'), min: 1, max: 127 },
  'controls.by': { tip: msg('controls-arg-by') }, 'controls.path': { tip: msg('controls-arg-path') }, 'controls.mode': { tip: msg('controls-arg-mode'), choices: ['play', 'actions'] },
});

C.defs('controls', /** @type {CommandSpec[]} */ (/** @type {Any[]} */ ([
  { id: 'controls.use', args: { knobs: 'int', pads: 'int?', steps: 'int?' }, noIcon: 'a choice in words',
    label: () => msg('controls-use'), tip: () => msg('controls-use-tip'),
    when: (c, a) => whole(a.knobs, S.MOST.knobs) && whole(a.pads ?? 0, S.MOST.pads) && whole(a.steps ?? 0, S.MOST.steps), whyNot: () => msg('controls-too-many'),
    gen: (c, r) => Object.values(S.LAYOUTS)[pick(r, 3)],
    run(c, a) { letGo(); Object.assign(U.controls, { knobs: a.knobs, pads: a.pads ?? 0, steps: a.steps ?? 0, page: 0, bar: 0 }); } },
  { id: 'controls.touch', args: { k: 'int', on: 'bool' }, noIcon: 'a finger',
    label: () => msg('controls-touch'), tip: () => msg('controls-touch-tip'),
    when: (c, a) => !a.on || !!S.knobAt(a.k), whyNot: () => msg('controls-no-knob'),
    gen: (c, r) => ({ k: pick(r, S.page().knobs.length), on: r() < 0.5 }),
    run(c, a) {
      const q = U.controls, had = q.held.length;
      if (a.on && !had) { q.grip = (q.grip + 1) % 1e6; Doc.seal(); }
      q.held = q.held.filter((/** @type {number} */ k) => k !== a.k).concat(a.on ? [a.k] : []);
      if (had && !q.held.length) Doc.seal();
    } },
  { id: 'controls.turn', args: { k: 'int', by: 'num' }, noIcon: 'a hand',
    label: () => msg('controls-turn'), tip: () => msg('controls-turn-tip'),
    when: (c, a) => !stuck(a) && Number.isFinite(a.by), whyNot: (c, a) => stuck(a),
    gen: (c, r) => ({ k: pick(r, S.page().knobs.length), by: r() < 0.5 ? -3 : 5 }),
    run(c, a) { if (a.by) put(a.k, x => S.turned(x, a.by)); } },
  { id: 'controls.set', args: { k: 'int', to: 'num' }, noIcon: 'a hand',
    label: () => msg('controls-set'), tip: () => msg('controls-set-tip'),
    when: (c, a) => !stuck(a) && a.to >= 0 && a.to <= 1, whyNot: (c, a) => stuck(a) || msg('controls-bad-place'),
    gen: (c, r) => ({ k: pick(r, S.page().knobs.length), to: Math.round(r() * 100) / 100 }),
    run(c, a) { put(a.k, x => S.valueAt(x, a.to)); } },
  { id: 'controls.pad', args: { k: 'int', on: 'bool?', tap: 'bool?', vel: 'int?' }, noIcon: 'a hand',
    label: () => msg('controls-press-pad'), tip: () => msg('controls-press-pad-tip'),
    when: (c, a) => a.on === false || !noPad(a), whyNot: (c, a) => noPad(a),
    gen: (c, r) => ({ k: pick(r, U.controls.pads || 1), tap: true, vel: 40 + pick(r, 88) }),
    run(c, a) {
      const q = U.controls; lift(a.k); if (a.on === false && !a.tap) return;
      const p = S.padAt(a.k);
      if (p.kind === 'action') { Menu.set(p.control); return; }
      const vel = a.vel ?? 100, drum = p.kind === 'drum'; // (a drum rings by itself; a note sounds until it is let go)
      if (drum) C.exec('drum.pad', { pad: p.pad, tap: true, vel });
      else C.exec('keys.play', { n: p.n, vel, ...(a.tap ? { tap: true } : { on: true }) });
      if (!a.tap) q.down = q.down.concat({ k: a.k, n: drum ? -1 : p.n });
    } },
  { id: 'controls.step', args: { s: 'int' }, noIcon: 'a hand',
    label: () => msg('controls-press-step'), tip: () => msg('controls-press-step-tip'),
    when: (c, a) => !!S.stepAt(a.s, c), whyNot: () => msg(U.controls.steps ? 'controls-no-steps' : 'controls-no-row'),
    gen: (c, r) => ({ s: pick(r, U.controls.steps || 1) }),
    run(c, a) { const x = S.stepAt(a.s, c); C.exec(x.id, x.args); } },
  { id: 'controls.page', args: { by: 'int' }, icon: 'right', label: () => msg('controls-turn-page'), tip: () => msg('controls-turn-page-tip'), gen: (c, r) => ({ by: r() < 0.5 ? -1 : 1 }),
    run(c, a) { const p = S.page(); letGo(); U.controls.page = clamp(p.page + a.by, 0, p.pages - 1); U.controls.shows = 'knobs'; } },
  { id: 'controls.bar', args: { by: 'int' }, icon: 'right', label: () => msg('controls-turn-bar'), tip: () => msg('controls-turn-bar-tip'), gen: (c, r) => ({ by: r() < 0.5 ? -1 : 1 }),
    run(c, a) { U.controls.bar = clamp(Math.min(U.controls.bar, S.barsOf(c) - 1) + a.by, 0, S.barsOf(c) - 1); } },
  { id: 'controls.open', args: { path: 'str' }, noIcon: 'a place, by its name',
    label: () => msg('controls-open'), tip: () => msg('controls-open-tip'),
    when: (c, a) => !a.path || Menu.find(a.path) != null, whyNot: () => msg('controls-no-place'),
    gen: (c, r) => { const l = S.rows().filter((/** @type {Any} */ x) => x.kind === 'place'); return { path: l.length ? l[pick(r, l.length)].path : S.HOME }; },
    run(c, a) {
      const w = String(a.path || '').split(/\s*[>/]\s*/).filter(Boolean), one = /^track (\d+)$/i.exec(w[0] || '');
      if (one) { C.front({ track: +one[1] - 1 }); w[0] = 'Track'; }
      // (as the tree spells it, however it was typed. Which of a list is kept: Layer 2)
      go(w.map((x, i) => {
        const own = Menu.find(w.slice(0, i + 1).join(JOIN)).split(JOIN).pop(), n = / \d+$/.exec(x);
        return n && !own.endsWith(n[0]) ? own + n[0] : own;
      }).join(JOIN));
    } },
  { id: 'controls.back', args: {}, icon: 'back', label: () => msg('controls-back'), tip: () => msg('controls-back-tip'), gen: () => ({}),
    run() {
      const q = U.controls, was = q.path; if (!was) { q.shows = 'menu'; return; }
      go(was.includes(JOIN) ? was.slice(0, was.lastIndexOf(JOIN)) : '');
      // (the row it came from is in front, so Enter goes back in)
      q.row = Math.max(0, S.rows().findIndex((/** @type {Any} */ x) => x.path === was || (was === 'Track' && x.path === 'Track ' + (U.track + 1))));
    } },
  { id: 'controls.menu', args: {}, icon: 'list', label: () => msg('controls-menu'), tip: () => msg('controls-menu-tip'), gen: () => ({}),
    run() { const q = U.controls; q.shows = q.shows === 'menu' && S.page().knobs.length ? 'knobs' : 'menu'; } },
  { id: 'controls.move', args: { by: 'int' }, icon: 'down', label: () => msg('controls-move'), tip: () => msg('controls-move-tip'), gen: (c, r) => ({ by: r() < 0.5 ? -1 : 1 }),
    run(c, a) { const q = U.controls, n = S.rows().length; q.shows = 'menu'; q.row = clamp(Math.min(q.row, n - 1) + a.by, 0, Math.max(0, n - 1)); } },
  { id: 'controls.enter', args: { row: 'int?' }, icon: 'right', label: () => msg('controls-enter'), tip: () => msg('controls-enter-tip'),
    when: (c, a) => !!S.rows()[a.row ?? U.controls.row], whyNot: () => msg('controls-empty'), gen: () => ({}),
    run(c, a) {
      const row = a.row ?? U.controls.row, x = S.rows()[row]; U.controls.row = row;
      if (x.kind === 'place') { C.exec('controls.open', { path: x.path }); return; }
      const q = Menu.at(x.path); if (q.enabled) Menu.set(q); else S.say(q.why || msg('controls-not-now'));
    } },
  { id: 'controls.track', args: { t: 'int' }, icon: 'hand', label: () => msg('controls-track'), tip: () => msg('controls-track-tip'),
    when: (c, a) => !!c.s.tracks[a.t], whyNot: () => msg('controls-no-track'), gen: (c, r) => ({ t: pick(r, c.s.tracks.length) }),
    run(c, a) { letGo(); C.front({ track: a.t }); U.controls.bar = 0; if (!U.controls.path.startsWith('Track')) go(S.HOME); else { U.controls.page = 0; U.controls.row = 0; } } },
  { id: 'controls.pads', args: { mode: 'str' }, noIcon: 'a choice in words', label: () => msg('controls-pads'), tip: () => msg('controls-pads-tip'),
    when: (c, a) => a.mode === 'play' || a.mode === 'actions', whyNot: () => msg('controls-bad-mode'), gen: (c, r) => ({ mode: r() < 0.7 ? 'play' : 'actions' }),
    run(c, a) { letGo(); U.controls.mode = a.mode; } },
  { id: 'controls.octave', args: { by: 'int' }, icon: 'up', label: () => msg('controls-octave'), tip: () => msg('controls-octave-tip'), gen: (c, r) => ({ by: r() < 0.5 ? -1 : 1 }),
    run(c, a) { letGo(); C.exec(a.by > 0 ? 'keys.octUp' : 'keys.octDown'); } },
  { id: 'controls.where', args: {}, noIcon: 'a sentence', label: () => msg('controls-where-am-i'), tip: () => msg('controls-where-am-i-tip'), gen: () => ({}),
    run() { S.say(S.where()); } },
])));
})();
