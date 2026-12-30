// The note editor's own roll, including the delay before a finger edits and the two-touch events for S88Pinch.
import assert from 'node:assert/strict';
import { pairs } from '../../ui/lib/command-graph/index.js';
import { begin } from '../../tools/compose/session.cjs';
import { glass, history, walk } from './glass.mjs';

const { M, C } = await begin(), D = window.S88Doc, A = window.S88App;
await C.run('song.init');
const t = 2, patAt = (/** @type {number} */ k, /** @type {number} */ t) => window.S88Edits.sceneOf(M.song, k).pats[t];
C.exec('track.select', { t });
A.U.page = 'notes';
C.exec('note.add', { notes: [{ s: 2, n: 60, l: 2, v: 80 }] });
const song = JSON.stringify(M.song), notes = () => {
  const pattern = M.song.tracks[t]?.patterns[patAt(0, t)];
  if (!pattern) throw Error('Missing test pattern');
  return pattern.notes;
};
const tools = { empty: 'draw', note: 'select', chosen: 'select', brush: 'brush', erase: 'eraser', loud: 'draw' };
const rows = pairs({ on: Object.keys(tools), snap: [1, 2], lift: ['first', 'last'], scale: [1, 1.5] });
/** @param {{ on: string }} c */
const waits = c => ['empty', 'note'].includes(c.on);
/** @param {{ on: string }} c */
function machine(c) {
  const stop = { up: 'rest', cancel: 'rest', second: 'two' };
  return { start: 'rest', states: {
    rest: { down: waits(c) ? 'waiting' : 'editing' },
    ...waits(c) && {
      waiting: { shake: 'waiting', rest: 'editing', swipe: 'scrolling', ...stop },
      scrolling: { pause: 'scrolling', ...stop },
    },
    editing: { drag: 'moving', ...stop }, moving: { drag: 'moving', ...stop },
    two: { pan: 'two', pinch: 'two', close: 'two', lift: 'last', lose: 'last' },
    last: { stray: 'last', up: 'rest', cancel: 'rest' },
  } };
}

const calls = [], g = glass(['ui/kit/frames.js', 'ui/kit/plain.js', 'ui/kit/hold.js', 'ui/kit/pinch.js', 'ui/daw-note-space.js', 'ui/daw-note-hands.js', 'ui/daw-note-drums.js', 'ui/daw-notes.js'], {
  S88: M, S88App: A, S88Rhythm: window.S88Rhythm, S88Heard: window.S88Heard, S88Doc: D, S88Lock: window.S88Lock, S88Piece: window.S88Piece, S88Edits: window.S88Edits,
  S88L10n: window.S88L10n, S88C: { get:C.get, can: C.can, exec(/** @type {string} */ id, /** @type {unknown[]} */ ...a) { calls.push(id); return C.exec(id, ...a); } },
  navigator: {}, matchMedia: () => ({ matches: true }), queueMicrotask, innerWidth: 600,
});
const { win, root, hand, wait } = g;
function start(c) {
  root.replaceChildren();
  D.load(JSON.parse(song));
  if(c.rhythm) {
    C.exec('chalk.rhythm',{t,id:c.rhythm});
    C.exec('roll.snap',{value:1,rhythm:true});
  }
  const past = history(M, D, () => C.exec('note.add', { notes: [{ s: 14, n: 67, l: 1 }] }));
  C.exec('roll.' + tools[c.on]); C.exec('sel.set', { idxs: c.on === 'chosen' ? [0] : [] });
  Object.assign(A.U.roll, { snap: c.snap, fold: 0, xs: 0 });
  A.U.roll.zoom.notes = { x: 32, y: 24 };
  const picture = [];
  // Keep the note rectangles on the canvas, in grid pixels.
  const sized = canvas => {
    const grid = canvas.parentElement.dataset.k === 'roll';
    if (grid) picture.length = 0;
    return new Proxy({ roundRect(x, y, w) { if (grid && w > 4) picture.push([x, w]); } }, { get: (o, k) => o[k] ?? (() => {}) });
  };
  const editor = win.S88DawNotes({ U: { t, k: 0 }, patAt, perBar: () => 16, secStart: () => 0, color: () => 'red',
    playing: () => false, heard() {}, paint() {}, sized });
  editor.notes(root);
  const roll = root.querySelector('.roll'), cv = roll.querySelector('.neg'), loud = roll.querySelector('.nel');
  const z = c.scale, width = 454;
  let prevented;
  roll.addEventListener('touchmove', e => { prevented = e.defaultPrevented; });
  Object.assign(roll, { clientWidth: width, offsetWidth: width, clientHeight: 318, scrollLeft: 0, box: { left: 0, top: 0, width: width * z, height: 318 * z } });
  roll.parentElement.clientWidth = width;
  for (const el of [cv, loud]) {
    el.offsetWidth = 512;
    el.getBoundingClientRect = () => ({ left: (54 - roll.scrollLeft) * z, top: (el === cv ? 20 - roll.scrollTop : 260) * z, width: 512 * z });
  }
  calls.length = 0;
  const x = (54 + (['empty', 'brush'].includes(c.on) ? 6.25 : 2.25) * 32) * z;
  return { c, roll, cv, loud, picture, get prevented() { return prevented; }, past, a: hand('touch'), b: hand('touch'), x, y: (c.on === 'loud' ? 280 : 152) * z, z, moves: 0 };
}
function lift(r, how) {
  const first = r.c.lift === 'first';
  (first ? r.a : r.b)[how]();
  r.left = first ? r.b : r.a;
}
const does = {
  down: r => r.a.down(r.c.on === 'loud' ? r.loud : r.cv, r.x, r.y),
  shake(r) { r.a.move(r.x + 2, r.y); wait(239); }, rest: () => wait(240), pause: () => wait(300),
  swipe: r => r.a.move(r.x, r.y - 12),
  // (it is drawn with the next frame)
  drag(r) { r.a.move(r.x + (++r.moves * 2 * 32) * r.z, r.y); wait(16); },
  second(r) { r.b.down(r.c.on === 'loud' ? r.loud : r.cv, r.a.x + 100, r.a.y); r.top = r.roll.scrollTop; },
  pan(r) { for (const f of [r.a, r.b]) f.move(f.x, f.y - 16); wait(16); },
  pinch(r) { r.b.move(r.b.x + 50, r.b.y); wait(16); },
  close(r) { r.b.move(r.b.x - 50, r.b.y); wait(16); },
  lift: r => lift(r, 'up'), lose: r => lift(r, 'cancel'),
  stray(r) { wait(300); r.left.move(r.x + 40, r.y); },
  up: r => (r.left || r.a).up(), cancel: r => (r.left || r.a).cancel(),
};
function look(r, { from, by, to }) {
  const on = r.c.on, active = ['editing', 'moving'].includes(to);
  assert.equal(win.S88Hold.held, active, 'wrong finger has the edit');
  if (['swipe', 'drag', 'pan', 'pinch', 'close'].includes(by)) assert.equal(r.prevented, by !== 'swipe', 'native scroll');
  if (by === 'pan') {
    assert.equal(r.roll.scrollTop, r.top + 16 / r.z);
    assert.equal(calls.includes('roll.zoom'), false);
  }
  if (by === 'pinch') {
    assert.ok(calls.includes('roll.zoom'));
    assert.equal(r.cv.style.width, '768px');
    assert.equal(r.roll.style.getPropertyValue('--rh'), '36px');
  }
  if (by === 'close') {
    assert.ok(Math.abs(parseFloat(r.cv.style.width) - 512) < 0.01);
    assert.ok(Math.abs(parseFloat(r.roll.style.getPropertyValue('--rh')) - 24) < 0.01);
  }
  if (to !== 'rest') {
    if (active && on === 'loud') assert.equal(notes()[0]?.v, 86);
    else r.past.unchanged();
    if (to === 'moving' && ['note', 'chosen'].includes(on)) assert.ok(r.picture.some(([x]) => x === (2 + 2 * r.moves) * 32 + 1.5), 'note left behind');
    if (to === 'moving' && on === 'empty') assert.ok(r.picture.some(([x, w]) => x === 193.5 && w === (2 * r.moves + r.c.snap) * 32 - 3), 'pencil preview');
    return;
  }
  wait(500);
  assert.ok(!win.S88Plain.dragging && !win.S88Hold.several && !win.S88Hold.held);
  const edit = by === 'up' && !['last', 'scrolling'].includes(from);
  let cmd;
  if (edit) {
    const l = notes(), n = l.at(-1);
    if (on === 'empty' || on === 'brush') {
      cmd = 'note.add';
      assert.equal(l.length, 2 + (on === 'brush' ? r.moves * 2 / r.c.snap : 0));
      assert.equal(l[1]?.s, 6); if (!n) throw Error("Missing drawn note"); assert.equal(n.n, 60);
      assert.equal(n.l, on === 'brush' ? r.c.snap : r.moves ? 2 * r.moves + r.c.snap : 2);
    } else if (on === 'erase') { cmd = 'notes.erase'; assert.equal(l.length, 0); }
    else if (on === 'loud') { cmd = 'notes.set'; assert.equal(n?.v, 86); }
    else { if (r.moves) cmd = 'notes.set'; assert.equal(n?.s, 2 + 2 * r.moves); assert.deepEqual([...A.U.roll.sel], [0]); }
  }
  if (cmd) assert.ok(calls.includes(cmd), cmd);
  else assert.ok(!calls.some(id => /^(note\.add|notes\.erase)$/.test(id)), 'pinch or scroll wrote a note');
  r.past.finish(!!cmd);
}
await walk('fingers on the grid', rows, machine, start, does, look);

// Nonuniform starts have to survive both a fast brush and the pattern's offsets.
const swing=start({on:'brush',scale:1,snap:1,rhythm:'swing60'});
does.down(swing);
swing.a.move(54+32*12, swing.y); wait(16);
does.up(swing); wait(500);
assert.deepEqual(notes().slice(1).map(n=>n.s+(n.o||0)/100),[6.4,8,10.4,12]);
const [, weak, strong] = notes();
assert(weak && strong && strong.v > weak.v);
