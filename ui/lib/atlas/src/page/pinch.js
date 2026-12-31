// @ts-check
// THE WAY OUT BY PINCHING (docs/ZUI.md, 4). A place that grew out of the map gives while two fingers come together, says when
// letting go will leave, and leaves then. Before that it springs back. One finger is the body's own, and a pinch in a body that
// has a scale of its own is that body's, until its scale is all the way out. MIT
import { LINE } from '../../lock.js';
import { h } from './dom.js';
/** @typedef {import('./stage.js').Frame} Frame */
const REMAINS = 0.7, GIVES = 0.18, REST = 180;
/** By the notches of a wheel it takes more: four one after another. One or two are often only too many of those that were meant for
 * what is in the place */ const WHEEL = 0.4;

/** @param {HTMLElement} root @param {{ frame: (e: EventTarget | null) => Frame | null, zooms: (f: Frame) => boolean, close: (id: string) => void,
 *   under: (f: Frame, on: boolean) => void, still: () => boolean, words: (k: string) => string }} o
 * frame: the open place that an element is in, if pinching leaves it. under: shows what the place lies over */
function createPinch(root, o) {
  /** the gesture. from: how far apart the fingers were. free: the body's own scale does not take it
   * @type {{ f: Frame, from: number, k: number, free: boolean, line: number } | null} */ let now = null;
  let rest = 0, spent = 0, closed = false;
  /** moves of two fingers that came by, and those that nobody in the place kept */ let went = 0, came = 0;
  const hint = h('div', { class: 'za-letgo', hidden: true, 'aria-hidden': 'true' });
  root.append(hint);
  const apart = (/** @type {TouchList} */ t) => { const a = /** @type {Touch} */ (t[0]), b = /** @type {Touch} */ (t[1]); return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)); };

  /** @param {Frame} f */
  function free(f) {
    const edge = f.body?.atEdge?.('zoom');
    return edge === 'start' || edge === 'both' || edge == null && !o.zooms(f);
  }
  /** @param {Frame} f @param {number} from */
  function begin(f, from) {
    now = { f, from, k: 1, free: free(f), line: o.zooms(f) ? LINE.outOwn : LINE.out };
    if (now.free) o.under(f, true);
  }
  /** @param {number} k how far apart they are now, of what they were */
  function pull(k) {
    if (!now?.free) return;
    now.k = Math.min(1, k);
    const s = now.f.el.style, b = /** @type {import('./stage.js').Box} */ (now.f.box0), gives = GIVES * Math.min(1, (1 - now.k) / (1 - now.line));
    s.transition = o.still() ? '' : 'scale 70ms linear, opacity 70ms linear';
    s.opacity = o.still() ? '' : String(1 - .68 * (gives / GIVES) ** 2);
    s.transformOrigin = `${b.x + b.w / 2}px ${b.y + b.h / 2}px`;
    s.scale = o.still() ? '' : String(1 - gives);
    hint.hidden = now.k >= now.line;
    hint.textContent = o.words('letGo');
    hint.style.top = b.y + 12 + 'px';
  }
  /** @param {boolean} [taken] the browser has taken the gesture: nothing is done with it */
  function end(taken = false) {
    clearTimeout(rest);
    rest = 0;
    if (!now) return;
    const { f, k, line, free } = now, s = f.el.style;
    now = null;
    hint.hidden = true;
    if (!free) return;
    const leaves = !taken && k < line && f.el.isConnected && o.frame(f.el) === f;
    const reset = () => {
      s.transition = s.scale = s.opacity = s.transformOrigin = '';
      o.under(f, false);
    };
    if (closed || o.still() || !s.scale || !f.el.isConnected) {
      reset();
      if (leaves && f.place !== null) o.close(f.place);
      return;
    }
    // Let the last part of a wheel turn finish even when the final
    // notches came in a single frame. A shorter pull springs back.
    const a = f.el.animate([
      { scale: getComputedStyle(f.el).scale, opacity: getComputedStyle(f.el).opacity },
      { scale: leaves ? '.76' : '1', opacity: leaves ? 0 : 1 },
    ], { duration: leaves ? 145 : 160, easing: 'ease-out', fill: 'forwards' });
    s.transition = '';
    a.finished.then(() => {
      a.cancel();
      if (now?.f === f) return;
      reset();
      if (!closed && leaves && f.el.isConnected && o.frame(f.el) === f && f.place !== null) o.close(f.place);
    }, reset);
  }

  const start = (/** @type {TouchEvent} */ e) => {
    if (e.touches.length > 2) { end(true); return; }
    if (e.touches.length !== 2 || now) return;
    const f = o.frame(e.touches[0]?.target ?? null);
    went = came = 0;
    if (f && f === o.frame(e.touches[1]?.target ?? null)) begin(f, apart(e.touches));
  };
  const pass = (/** @type {TouchEvent} */ e) => { if (e.touches.length === 2) ++went; };
  const move = (/** @type {TouchEvent} */ e) => {
    if (!now || e.touches.length !== 2) return;
    // (what the body took for itself until now is not part of the way out: that begins here, and the body is asked again.
    // It has been a long way by then, so little is left)
    const distance = apart(e.touches);
    if (went > came + 1 || !now.free && free(now.f)) {
      begin(now.f, distance);
      now.line = REMAINS;
    }
    came = went;
    if (now.free && e.cancelable) e.preventDefault();
    pull(distance / now.from);
  };
  const up = (/** @type {TouchEvent} */ e) => { if (now && !rest && e.touches.length < 2) end(); };
  const lost = () => { if (!rest) end(true); };
  // (a wheel with Ctrl is a pinch on a trackpad, and Cmd with the wheel is the same by hand. It has ended when it rests)
  const left = () => { clearTimeout(spent); if (!spent) root.addEventListener('wheel', still, { capture: true, passive: false }); spent = window.setTimeout(() => { spent = 0; root.removeEventListener('wheel', still, true); }, REST); };
  /** the hand has left a place by the wheel: the rest of that turn does nothing to what is there now @param {WheelEvent} e */
  const still = e => { if (spent && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); left(); } };
  const wheel = (/** @type {WheelEvent} */ e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    if (spent) { still(e); return; }
    const f = o.frame(e.target);
    // Only the outward part beyond a fitted editor counts. A body may
    // consume several turns before it reaches that edge, or take over again.
    if (now && rest && (e.defaultPrevented || f !== now.f || !free(now.f))) end(true);
    if (e.defaultPrevented || !f || !free(f) || !e.deltaY) return;
    e.preventDefault();
    if (!now && e.deltaY < 0) return;
    if (!now?.free) begin(f, 1);
    const turn = Math.abs(e.deltaY) * (e.deltaMode ? 33 : 1);
    if (now?.free) {
      if (turn >= 50) now.line = WHEEL;
      pull(now.k * Math.exp(-Math.sign(e.deltaY) * Math.min(30, turn < 100 ? turn : turn / 4) * 0.01));
    }
    clearTimeout(rest);
    if (now?.free && now.k < WHEEL) { end(); left(); } else rest = window.setTimeout(end, REST);
  };
  // A desktop Safari trackpad reports cumulative scale. Feed its increments
  // to the same target as Ctrl-wheel so local editors always get first use.
  // Touch screens already send the two touches above.
  let scale = 1;
  /** @param {Event} event */
  function gesture(event) {
    if (event.defaultPrevented || navigator.maxTouchPoints) return;
    event.preventDefault();
    if (event.type === 'gesturestart') { scale = 1; return; }
    const e = /** @type {MouseEvent & {scale: number}} */ (event);
    if (!(e.scale > 0) || !Number.isFinite(e.scale)) return;
    const deltaY = -100 * Math.log(e.scale / scale);
    scale = e.scale;
    if (deltaY) e.target?.dispatchEvent(new WheelEvent('wheel', {
      ctrlKey: true, deltaY, clientX: e.clientX, clientY: e.clientY, bubbles: true, cancelable: true,
    }));
  }
  const HANDS = /** @type {[string, EventListener][]} */ ([['touchstart', start], ['touchmove', move], ['touchend', up], ['touchcancel', lost], ['wheel', wheel],
    ['gesturestart', gesture], ['gesturechange', gesture]]);
  // (a browser waits for whoever may refuse a scroll: only those that do are such, and the rest of a turn is refused only while there is one)
  for (const [t, f] of HANDS) root.addEventListener(t, f, { passive: t === 'touchstart' || t === 'touchend' || t === 'touchcancel' });
  root.addEventListener('touchmove', pass, { capture: true, passive: true });
  return {
    /** the place is gone, or another has come */ stop() { if (now && (!now.f.el.isConnected || o.frame(now.f.el) !== now.f)) end(true); },
    close() { closed = true; end(true); clearTimeout(spent); for (const [t, f] of HANDS) root.removeEventListener(t, f); root.removeEventListener('touchmove', pass, true); root.removeEventListener('wheel', still, true); hint.remove(); },
  };
}
export { createPinch };
