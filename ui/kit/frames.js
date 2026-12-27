// The page's one clock: what follows the song, or a hand, is looked at here.
//   S88Frames.each(look)          look(now) at each frame while something moves; it says true while it has more to move
//   S88Frames.on(box, look, gone) the same for as long as box is on the page, and gone() once after it
//   S88Frames.stir()              something moves, or may: a press, a sound, the song changed, the page made again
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
function on(box, look, gone) {
  let seen = false;
  const off = each(now => {
    if (box.isConnected) { seen = true; return look(now); }
    if (seen) { off(); gone?.(); }
    return false;
  });
  return off;
}
for (const e of ['pointerdown', 'pointerup', 'keydown', 'wheel', 'touchmove', 'scroll']) root.addEventListener(e, stir, { capture: true, passive: true });
document.addEventListener('visibilitychange', stir);
root.S88Frames = { each, on, stir };
})(window);
