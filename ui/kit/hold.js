// AN EDIT UNDER ONE FINGER. What a hand changes is not settled until it is let go: a second finger put down anywhere takes it
// back, as if it had never been, and so does the browser when it takes the finger for something else. Undo and redo are then as
// they were. After that nothing is edited until every finger is up, so a pinch can change no note, point or clip.
// Every drag that changes the song in a view that is zoomed by hand goes through here. window.S88Hold.
(function (W) {
'use strict';
const down = new Set(); // the fingers on the glass, by pointer
/** @type {{ id: number, move?: (e: PointerEvent) => void, end?: (e: PointerEvent) => void, cancel?: () => void, song: any } | null} */
let now = null;
let several = false, clearing = 0;
const free = new Set();

/**
 * One finger, or the mouse, takes hold of something. Null: it may not, since other fingers are down.
 * @param {{ pointerId: number, pointerType?: string }} e the press
 * @param {{ move?: (e: PointerEvent) => void, end?: (e: PointerEvent) => void, cancel?: () => void, waits?: boolean }} [o] end: it is let go, and
 * what it did is kept. waits: it may turn out to be only a scroll, so the page is drawn as ever until P.dragging is set. cancel: what it did is taken back already, and the picture of it is to be drawn again
 */
function start(e, o = {}) {
  if (several || down.size > 1) return null;
  cancel();
  now = { id: e.pointerId, song: W.S88Doc.provisional(), ...o };
  if (!o.waits) W.S88Plain.dragging = true;
  return now;
}
/** let go of: what it did is one with the song now */
function finish(/** @type {any} */ e) {
  const was = now;
  if (!was) return;
  now = null;
  was.song.keep();
  W.S88Plain.dragging = false;
  was.end?.(e);
}
/** as if it had never been */
function cancel() {
  const was = now;
  if (!was) return;
  now = null;
  was.song.cancel();
  W.S88Plain.dragging = false;
  was.cancel?.();
}

// (heard on the window, since what was pressed may be drawn again meanwhile)
const ON = { capture: true };
W.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
  if (e.pointerType !== 'touch') return;
  // (the first finger: whatever became of the last ones, they are up)
  if (e.isPrimary) { down.clear(); several = false; }
  down.add(e.pointerId);
  if (down.size < 2) return;
  several = true;
  W.clearTimeout(clearing);
  cancel();
}, ON);
W.addEventListener('pointermove', (/** @type {PointerEvent} */ e) => { if (now && e.pointerId === now.id) now.move?.(e); }, ON);
for (const kind of ['pointerup', 'pointercancel']) W.addEventListener(kind, (/** @type {PointerEvent} */ e) => {
  if (now && e.pointerId === now.id) { if (kind === 'pointerup') finish(e); else cancel(); }
  if (!down.delete(e.pointerId) || down.size) return;
  // (the last of several fingers is no press either: all that hear it go up are told so first)
  W.clearTimeout(clearing);
  clearing = W.setTimeout(() => { several = false; }, 0);
  if (kind === 'pointerup') for (const f of free) f();
}, ON);

W.S88Hold = {
  start, finish, cancel,
  /** more fingers than one are down, or were until just now */
  get several() { return several || down.size > 1; },
  get held() { return !!now; },
  /** F is called when the last finger is up, even when what it was on is no longer there */
  up(/** @type {() => void} */ f) { free.add(f); return () => free.delete(f); },
};
})(/** @type {any} */ (window));
