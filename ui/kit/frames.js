// The page's one clock: what follows the song, or a hand, is looked at here.
//   S88Frames.each(look)          look(now) at each frame while something moves; it says true while it has more to move
//   S88Frames.on(box, look, gone) the same for as long as box is on the page, and gone() once after it
//   S88Frames.stir()              something moves, or may: a press, a sound, the song changed, the page made again
//   S88Frames.alone(e)            e goes by its style.transform (and its opacity) many times a second: it does so alone. Gives e
//   S88Frames.sees(box)           whether box can be seen, as the browser told last. What moves in one that cannot be is left where it
//                                 is: it has no layer, so the whole page would be gone over for it
//   S88Frames.over(x, y)          the transform that puts what covers a box so far over it, from its left and its foot, 0 to 1
//   S88Frames.pen(after)          a line that is drawn again as it moves: draw([{ points: [[x, y]], color, width, alpha, cap, parts }]),
//                                 in hundredths of the box that AFTER is in, from its top
// Chromium goes over the layers of the whole page again when a place, a clip or a path is another one, even that of an element with a
// layer of its own: 4 ms a frame in the song, 12 in the mixer. An element that has an animation is spared that, also one that never
// begins, and so is a canvas (tests/browser/speed.mjs measures it). Safari gives such an animation no layer, and would paint the window's
// for it and lay it out: will-change gives it one, which is moved and never painted. So whatever moves by itself is one of these two.
// Once nothing has moved for a moment it looks once a second, by a timer: a frame that is asked for is made and put on the
// screen whether or not anything in it is new, and on a large screen that is most of what a page at rest costs.
(root => {
'use strict';
/** ms: how long it goes on after the last that moved, and how often it looks when nothing does */
const STAYS = 1000, LOOKS = 1000;
const looks = new Set();
let due = 0, late = 0, until = 0;
function go(now) {
  due = late = 0;
  let moves = false;
  ask(now);
  for (const look of looks) if (root.S88Faults.run(look, now) === true) moves = true; // (a fault in one is told, and the others go on)
  if (moves) until = now + STAYS;
  next(now);
}
function next(now) {
  if (due || late) return;
  if (now < until) due = root.requestAnimationFrame(go);
  else if (!document.hidden) late = root.setTimeout(() => go(performance.now()), LOOKS);
}
function stir() {
  const now = performance.now();
  until = now + STAYS;
  if (due) return;
  root.clearTimeout(late); late = 0;
  next(now);
}
function each(look) { looks.add(look); stir(); return () => looks.delete(look); }
/** ms: a box that is not on the page by then never will be. (A page made again between two frames has boxes that no frame saw, and each
 *  would hold all that it was in for ever: tests/browser/moves.mjs) */
const SOON = 10000;
function on(box, look, gone) {
  const made = performance.now();
  let seen = false;
  const off = each(now => {
    if (box.isConnected) { seen = true; return look(now); }
    if (seen || performance.now() - made > SOON) { off(); gone?.(); }
    return false;
  });
  return off;
}
for (const e of ['pointerdown', 'pointerup', 'keydown', 'wheel', 'touchmove', 'scroll']) root.addEventListener(e, stir, { capture: true, passive: true });
document.addEventListener('visibilitychange', stir);
const over = (x, y) => `translate(${(x * 100).toFixed(2)}%, ${(y * -100).toFixed(2)}%)`;
/** each box asked for: whether it is in the window, and whether the page shows it at all (a phone keeps the song behind the mixer) */
const boxes = new Map(), ASKS = 200;
let asked = 0;
const watch = new IntersectionObserver(list => { for (const q of list) { const b = boxes.get(q.target); if (b) b.in = q.isIntersecting; } stir(); }, { rootMargin: '60px' });
function sees(box) {
  let b = boxes.get(box);
  if (!b) { boxes.set(box, b = { in: true, shown: true }); watch.observe(box); }
  return b.in && b.shown;
}
/** An animation that never begins, and has no clock: one of the page's clock is kept for ever, with an element that has left the page, and
 *  makes the browser go over the styles whenever a place is read (tests/browser/steady.mjs, budget.mjs). It is held for as long as its
 *  element is, or the next collection of rubbish takes it @type {WeakMap<Element, Animation>} */
const loners = new WeakMap();
function alone(e) {
  const a = new Animation(new KeyframeEffect(e, [{ transform: 'none', opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 1, delay: 1e9 }), null);
  a.pause(); loners.set(e, a);
  e.style.willChange = 'transform, opacity';
  return e;
}
/** all at once and before anything is moved, or the page would be laid out for each of them. At rest nobody is asked what is shown */
function ask(now) {
  if (now - asked < ASKS) return;
  // (after a rest the first frame asks: what was hidden can be in front again)
  asked = now < until ? now : -ASKS;
  for (const [box, b] of boxes) if (!box.isConnected) { boxes.delete(box); watch.unobserve(box); } else if (now < until) b.shown = box.checkVisibility?.({ visibilityProperty: true }) ?? true;
}
/** px: a line at the edge of its box is seen whole */
const BESIDE = 4;
function pen(after) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  let wide = 0, high = 0, dots = 1, lines = [];
  cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, { position: 'absolute', left: -BESIDE + 'px', top: -BESIDE + 'px', pointerEvents: 'none' });
  /** as many dots as the screen has there, which can be another screen now. (A dot of it is a dot of the screen) */
  const size = () => {
    dots = root.devicePixelRatio || 1;
    for (const [k, long] of [['width', wide], ['height', high]]) { cv[k] = wide ? Math.ceil((long + 2 * BESIDE) * dots) : 0; cv.style[k] = cv[k] / dots + 'px'; }
  };
  const draw = (now = lines) => {
    if (wide && dots !== (root.devicePixelRatio || 1)) size();
    if (!now.length && !lines.length || !wide) { lines = now; return; }
    lines = now;
    const d = dots;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(d, 0, 0, d, BESIDE * d, BESIDE * d);
    for (const { points, color, width, alpha = 1, cap = 'butt', parts } of lines) {
      Object.assign(c, { strokeStyle: color, lineWidth: width, globalAlpha: alpha, lineCap: cap });
      c.beginPath();
      // (parts: every two points are a line of their own)
      points.forEach(([x, y], i) => c[parts ? i % 2 ? 'lineTo' : 'moveTo' : i ? 'lineTo' : 'moveTo'](x / 100 * wide, y / 100 * high));
      c.stroke();
    }
  };
  // (its size is told, and never asked for: that would lay the page out in the middle of a frame)
  const told = new ResizeObserver(([q]) => {
    ({ width: wide, height: high } = q.contentRect);
    size();
    draw();
  });
  after.after(cv);
  told.observe(after.parentNode);
  draw.off = () => { told.disconnect(); cv.remove(); };
  return draw;
}
root.S88Frames = { each, on, stir, alone, sees, over, pen };
})(window);
