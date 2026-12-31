// AN EDIT UNDER ONE FINGER. What a hand changes is not settled until it is let go: a second finger put down anywhere takes it
// back, as if it had never been, and so does the browser when it takes the finger for something else. Undo and redo are then as
// they were. After that nothing is edited until every finger is up, so a pinch can change no note, point or clip.
// A finger that plays a key is none of these: one hand plays while the other turns, so it neither takes an edit back nor stands in its way.
// Every drag that changes the song in a view that is zoomed by hand goes through here. window.S88Hold.
(function (W) {
'use strict';
const down = new Set(); // the fingers on the glass, by pointer, but for those that play a key
const playing = new Set(), PLAYS = '[data-rk-key], [data-mx-key]'; // (those, and what they are on)
/** @type {{ id: number, move?: (e: PointerEvent) => void, end?: (e: PointerEvent) => void, cancel?: () => void, mark: any, song: any, at: number[], ripe?: { x: number, y: number, go: () => void } | null } | null} */
let now = null;
let several = false, clearing = 0;
const free = new Set();

/**
 * One finger, or the mouse, takes hold of something. Null: it may not, since other fingers are down.
 * @param {{ pointerId: number, pointerType?: string, clientX?: number, clientY?: number }} e the press
 * @param {{ move?: (e: PointerEvent) => void, end?: (e: PointerEvent) => void, cancel?: () => void, waits?: boolean }} [o] end: it is let go, and
 * what it did is kept. waits: it may turn out to be only a scroll, so the page is drawn as ever until P.dragging is set. cancel: what it did is taken back already, and the picture of it is to be drawn again
 */
function start(e, o = {}) {
  if (several || down.size > 1) return null;
  cancel();
  // (a page with no song has nothing to keep or to take back: what has hold puts its own value back, in cancel)
  const undo = W.S88Plain._undo;
  now = {
    id: e.pointerId, mark: undo?.mark?.(), song: undo?.provisional?.(),
    at: [e.clientX ?? NaN, e.clientY ?? NaN], ...o
  };
  if (!o.waits) W.S88Plain.dragging = true;
  return now;
}
/** let go of: what it did is one with the song now, and one step */
function finish(/** @type {any} */ e) {
  const was = now;
  if (!was) return;
  // (a quick hand is let go somewhere that no move has told of: that is where it went)
  if (e && Number.isFinite(e.clientX) && Number.isFinite(was.at[0]) && (e.clientX !== was.at[0] || e.clientY !== was.at[1])) { was.at = [e.clientX, e.clientY]; was.move?.(e); if (now !== was) return; }
  now = null;
  if (was.song) { W.S88Plain._undo?.gather?.(was.mark); was.song.keep(); }
  W.S88Plain.dragging = false;
  was.end?.(e);
}
/** as if it had never been */
function cancel() {
  const was = now;
  if (!was) return;
  now = null;
  was.song?.cancel();
  W.S88Plain.dragging = false;
  was.cancel?.();
}

// A finger that has hold of something and rests may be about to drag it, or may want its menu. Only what it does next says which: when
// it goes on, it drags. When it goes up where it was, what it held is as it was, and GO is called. False: nothing is held that a drag would change
const STILL = 8; // px
function ripen(/** @type {{ clientX: number, clientY: number }} */ e, /** @type {() => void} */ go) {
  if (!now || !W.S88Plain.dragging) return false;
  now.ripe = { x: e.clientX, y: e.clientY, go };
  return true;
}

// (heard on the window, since what was pressed may be drawn again meanwhile)
const ON = { capture: true };
/** is it a key that a finger plays? */
const plays = (/** @type {any} */ on) => !!on?.closest?.(PLAYS);
// A finger waiting to claim a control (over) must not start a new hold after cancellation.
/** @type {(() => void) | null} */ let waiting = null;
function abandon() { waiting?.(); cancel(); }
W.addEventListener('blur', abandon);
W.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
  if (e.key !== 'Escape' || !now && !waiting) return;
  e.preventDefault(); e.stopImmediatePropagation();
  abandon();
}, ON);
W.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
  if (e.pointerType !== 'touch') return;
  // (the first finger: whatever became of the last ones, they are up)
  if (e.isPrimary) { down.clear(); playing.clear(); several = false; }
  if (plays(e.target)) { playing.add(e.pointerId); return; }
  down.add(e.pointerId);
  if (down.size < 2) return;
  several = true;
  W.clearTimeout(clearing);
  abandon();
}, ON);
W.addEventListener('pointermove', (/** @type {PointerEvent} */ e) => {
  if (!now || e.pointerId !== now.id) return;
  if (now.ripe && Math.hypot(e.clientX - now.ripe.x, e.clientY - now.ripe.y) > STILL) now.ripe = null;
  now.at = [e.clientX, e.clientY];
  now.move?.(e);
}, ON);
for (const kind of ['pointerup', 'pointercancel']) W.addEventListener(kind, (/** @type {PointerEvent} */ e) => {
  if (now && e.pointerId === now.id) {
    const go = kind === 'pointerup' && now.ripe?.go;
    if (kind === 'pointerup' && !go) finish(e); else cancel();
    if (go) go();
  }
  playing.delete(e.pointerId);
  if (!down.delete(e.pointerId) || down.size) return;
  // (the last of several fingers is no press either: all that hear it go up are told so first)
  W.clearTimeout(clearing);
  clearing = W.setTimeout(() => { several = false; }, 0);
  if (kind === 'pointerup') for (const f of free) f();
}, ON);

// ---- a control that a finger may also only be passing over, on its way to scroll what is around it. The finger has it when it goes
// where nothing scrolls, or when it has rested on it for a moment; until then nothing is changed. A mouse and a pen have it at once
const RESTS = 220, SURE = 5; // (ms, and px)
/** the press that something is being asked about already @type {Event | null} */ let last = null;
/** the ways in which something around a thing can be scrolled @param {HTMLElement} el */
function scrolls(el) {
  const ways = { x: false, y: false };
  for (let e = el.parentElement; e; e = e.parentElement) {
    const x = e.scrollWidth > e.clientWidth + 1, y = e.scrollHeight > e.clientHeight + 1;
    if (!x && !y) continue;
    const css = getComputedStyle(e);
    if (x && /auto|scroll/.test(css.overflowX)) ways.x = true;
    if (y && /auto|scroll/.test(css.overflowY)) ways.y = true;
  }
  return ways;
}
/**
 * @param {HTMLElement} el @param {(e: any) => void} begin what a press starts. For a finger it is called when the finger has the control, with where it is then
 * @param {(e: PointerEvent) => void} [tap] a finger that came down and went up again
 */
function over(el, begin, tap) {
  /** @type {{ e: PointerEvent, ways: { x: boolean, y: boolean }, timer: number } | null} */ let asks = null;
  let has = false;
  const forget = () => { if (asks) W.clearTimeout(asks.timer); asks = null; if (waiting === forget) waiting = null; };
  /** @param {number} clientX @param {number} clientY */
  const take = (clientX, clientY) => {
    if (!asks) return;
    const { pointerId, target } = asks.e;
    forget();
    // (it may have gone up where nobody here was told of it)
    if (several || down.size > 1 || !down.has(pointerId) || !el.isConnected) return;
    has = true;
    begin({ pointerId, pointerType: 'touch', button: 0, clientX, clientY, shiftKey: false, target, preventDefault() {}, stopPropagation() {} });
  };
  el.style.setProperty('touch-action', 'pan-x pan-y');
  el.addEventListener('pointerdown', e => {
    has = false;
    forget();
    if (e.pointerType !== 'touch') return begin(e);
    // (of two that stand in one another the inner one is asked)
    if (e.button || several || down.size > 1 || last === e) return;
    last = e;
    const ways = scrolls(el), { clientX, clientY } = e;
    // (a page that was busy hears late of a finger that has long gone on: what waits is heard first)
    waiting?.(); waiting = forget;
    asks = { e, ways, timer: W.setTimeout(() => W.requestAnimationFrame(() => { if (asks?.e === e) asks.timer = W.setTimeout(() => take(clientX, clientY), 0); }), RESTS) };
    if (!ways.x && !ways.y) take(clientX, clientY);
  });
  el.addEventListener('touchmove', e => {
    if (has) { if (e.cancelable) e.preventDefault(); return; }
    if (!asks) return;
    if (down.size > 1) return forget();
    // (its own: another may be playing)
    const { clientX, clientY } = e.targetTouches[0], x = Math.abs(clientX - asks.e.clientX), y = Math.abs(clientY - asks.e.clientY);
    if (Math.max(x, y) < SURE) return;
    if (asks.ways[x > y ? 'x' : 'y']) return forget();
    if (e.cancelable) e.preventDefault();
    // (from where it came down: what it holds stays under it)
    take(asks.e.clientX, asks.e.clientY);
  }, { passive: false });
  // (a finger that is going the way the page scrolls is not resting, even before the page goes)
  el.addEventListener('pointermove', e => {
    if (!asks || e.pointerId !== asks.e.pointerId) return;
    const x = Math.abs(e.clientX - asks.e.clientX), y = Math.abs(e.clientY - asks.e.clientY);
    if (Math.max(x, y) >= SURE && asks.ways[x > y ? 'x' : 'y']) forget();
  });
  el.addEventListener('pointerup', e => { if (asks) { forget(); tap?.(e); } has = false; });
  el.addEventListener('pointercancel', () => { forget(); has = false; });
}

const LONG = 500; // ms: a finger that rests so long asks for the menu, as the right button does
/**
 * a finger that rests on EL calls GO, and so does the right button. Some browsers send a contextmenu for both, others only for the
 * button, so it is heard once whoever says it first. What the finger would have pressed as it goes up is not pressed.
 * @param {HTMLElement} el @param {() => void} go
 */
function rests(el, go) {
  let timer = 0, x = 0, y = 0, last = -1e9;
  const forget = () => { W.clearTimeout(timer); timer = 0; }, ask = () => { forget(); if (performance.now() - last < 700) return; last = performance.now(); if (now) cancel(); go(); };
  const menu = () => {
    const eat = (/** @type {Event} */ ev) => { ev.preventDefault(); ev.stopPropagation(); };
    W.addEventListener('click', eat, ON);
    const off = () => { free.delete(off); W.setTimeout(() => W.removeEventListener('click', eat, ON), 60); };
    free.add(off);
    ask();
  };
  el.addEventListener('contextmenu', e => { if (e.defaultPrevented) return; e.preventDefault(); ask(); });
  el.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || several || down.size > 1) return;
    [x, y] = [e.clientX, e.clientY];
    forget();
    timer = W.setTimeout(() => {
      if (several || down.size > 1 || !el.isConnected) return;
      if (!ripen(e, menu)) menu();
    }, LONG);
  });
  el.addEventListener('pointermove', e => { if (timer && Math.hypot(e.clientX - x, e.clientY - y) > SURE) forget(); });
  for (const kind of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(kind, forget);
}

/** A drawing surface claims the press immediately, including touch and pen.
 * @param {HTMLElement} el
 * @param {(e: PointerEvent) => void} begin
 * @param {Parameters<typeof start>[1]} actions
 */
function capture(el, begin, actions) {
  el.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary || now || !start(e, actions)) return;
    el.setPointerCapture(e.pointerId);
    begin(e);
  });
}

W.S88Hold = {
  capture,
  over, rests, plays,
  start, finish, cancel, ripen,
  /** more fingers than one are down, or were until just now */
  get several() { return several || down.size > 1; },
  get held() { return !!now; },
  /** F is called when the last finger is up, even when what it was on is no longer there */
  up(/** @type {() => void} */ f) { free.add(f); return () => free.delete(f); },
};
})(/** @type {any} */ (window));
