// A ROW OF STEPS, each a hit as hard as its bar is high: the drums of a studio (ui/loop-studio.js), a hammer's cam (ui/machine-builder.js).
// A tap puts one in or takes it out; up and down on one sets how hard; along the row it paints. Where a hit can last (LONG), along
// the row from one draws it out. The keyboard has a button for each. How it looks: kit/step-row.css.
// What it shows, and what is done to that, is its owner's. Defines window.S88StepRow { make(o) }: { el, paint(force) }.
//   size()          how many steps there are          from(), many   the first that is shown, and how many at most
//   note(i)         { v, a, l } or null                now()          the step that is heard, or -1
//   press(i)        a tap                              put(i, on)     painted: a hit there, or none
//   level(i, v)     how hard, 1 to 127                 long(i, n)     how many steps it lasts, where that is a thing it has
//   says(i, note)   a step's own words                 label()        the row's
//   key()           what it is drawn by: another, and it is drawn again
//   at(), go(i)     the step in hand; another one is   begin()        a hand changes several things: gives what ends that
//   scrolls         it stands in what a finger scrolls: up and down goes to that. A hit held a moment is set up and down
//   first(i), keys(e, i)   before a press; a key of its owner's: true, it was one
(function (/** @type {any} */ root) {
'use strict';
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), FAR = 8, HOLD = 280;
function make(/** @type {any} */ o) {
  const doc = root.document, box = doc.createElement('div'), many = o.many || 16;
  box.className = 'lp-steps is-drum' + (o.scrolls ? ' scrolls' : ''); box.setAttribute('role', 'group');
  /** @type {any} */ let hand = null; let drawn = '', lit = -2;
  const from = () => (o.from ? o.from() : 0), cols = () => (box.clientWidth > 560 ? 16 : 8);
  const cells = Array.from({ length: many }, (_, j) => {
    const b = doc.createElement('button'); b.type = 'button'; b.className = 'lp-step'; b.tabIndex = -1;
    b.innerHTML = '<span class="lp-note"></span><small aria-hidden="true"></small>';
    b.addEventListener('focus', () => { if (!hand && o.at() !== from() + j) o.go(from() + j); });
    box.append(b); return b;
  });
  /** the step under the hand */
  const under = (/** @type {PointerEvent} */ e) => {
    const r = box.getBoundingClientRect(), c = cols(), rows = Math.ceil(Math.min(many, o.size() - from()) / c);
    const x = clamp(Math.floor((e.clientX - r.left) / r.width * c), 0, c - 1), y = clamp(Math.floor((e.clientY - r.top) / r.height * rows), 0, rows - 1);
    return clamp(from() + y * c + x, 0, o.size() - 1);
  };
  const level = (/** @type {number} */ i, /** @type {number} */ v) => o.level(i, clamp(Math.round(v), 1, 127));
  box.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
    if (e.button || hand) return;
    e.preventDefault(); if (o.first) o.first();
    const i = under(e), x = o.note(i);
    hand = { i, x: e.clientX, y: e.clientY, was: x && { ...x }, mode: '', last: i, finger: !!o.scrolls && e.pointerType === 'touch' };
    // (a finger on one that scrolls: only a hit that is held a moment is in the hand, and the page stands still for it)
    const h0 = hand; if (h0.finger && x) h0.timer = setTimeout(() => { if (hand === h0 && !h0.mode) { h0.ready = true; cells[i - from()]?.classList.add('held-down'); } }, HOLD);
    const over = () => { const h = hand; hand = null; clearTimeout(h.timer); for (const c of cells) c.classList.remove('held-down'); if (h.drop) h.drop(); return h; };
    if (!root.S88Hold.start(e, { move, cancel() { over(); paint(true); }, end() { const h = over(); if (!h.mode && !h.ready) o.press(h.i); paint(true); } })) hand = null;
  });
  const move = (/** @type {PointerEvent} */ e) => {
    const g = hand; if (!g) return;
    const dx = e.clientX - g.x, dy = g.y - e.clientY;
    if (!g.mode) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < FAR) return;
      if (g.finger && !g.ready && Math.abs(dy) >= Math.abs(dx)) { g.mode = 'scroll'; clearTimeout(g.timer); return; }
      g.mode = g.was && Math.abs(dy) > Math.abs(dx) ? 'level' : g.was && o.long ? 'long' : 'paint';
      g.drop = o.begin && o.begin(); o.go(g.i);
    }
    if (g.mode === 'scroll') return;
    const i = under(e);
    if (g.mode === 'level') level(g.i, g.was.v + dy * 1.3);
    else if (g.mode === 'long') o.long(g.i, Math.max(1, i - g.i + 1));
    else {
      const way = Math.sign(i - g.last) || 1;
      for (let j = g.last; ; j += way) { if (!!o.note(j) !== !g.was) o.put(j, !g.was); if (j === i) break; }
      g.last = i; o.go(i);
    }
    paint(true);
  };
  if (o.scrolls) box.addEventListener('touchmove', (/** @type {TouchEvent} */ e) => { if (hand && (hand.ready || (hand.mode && hand.mode !== 'scroll'))) e.preventDefault(); }, { passive: false });
  // (the keyboard, or a screen reader)
  box.addEventListener('click', (/** @type {MouseEvent} */ e) => {
    const j = cells.indexOf(/** @type {any} */ (/** @type {Element} */ (e.target).closest('button')));
    if (e.detail !== 0 || j < 0) return;
    if (o.first) o.first();
    o.press(from() + j); paint(true);
  });
  box.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    const j = cells.indexOf(/** @type {any} */ (doc.activeElement)), i = from() + j;
    if (j < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
    const x = o.note(i), up = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown'), along = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? o.size() - 1 : along ? i + along : null;
    if (along && e.shiftKey && o.long && x) o.long(i, Math.max(1, Math.round(x.l) + along));
    else if (to != null) { o.go(clamp(to, 0, o.size() - 1)); paint(true); cells[o.at() - from()]?.focus(); }
    else if (up && x) level(i, x.v + up * 8);
    else if ((e.key === 'Delete' || e.key === 'Backspace') && x) o.put(i, false);
    else if (!up && !(o.keys && o.keys(e, i))) return;
    e.preventDefault(); e.stopPropagation(); paint(true);
  });
  function paint(force = false) {
    const size = o.size(), off = from(), now = o.now ? o.now() : -1, c = cols(), base = [o.key(), c, off].join(':'), again = force || drawn !== base;
    if (!again && lit === now) return;
    drawn = base; lit = now;
    if (again) { box.style.setProperty('--cols', String(c)); box.setAttribute('aria-label', o.label()); }
    const mine = clamp(o.at() - off, 0, Math.max(0, Math.min(many, size - off) - 1));
    /** how far the last one before a step lasts */ let held = -1;
    cells.forEach((b, j) => {
      const i = off + j; b.classList.toggle('now', i === now);
      if (!again) return;
      const x = i < size ? o.note(i) : null, on = b.classList, gone = i >= size;
      b.disabled = gone; b.hidden = gone && !!o.short;
      on.toggle('on', !!x); on.toggle('accent', !!(x && x.a)); on.toggle('beat', Math.floor(i / 4) % 2 === 1); on.toggle('held', !x && i < held);
      if (x && o.long) held = i + x.l;
      on.toggle('sel', !!o.marks && o.marks(i)); b.tabIndex = j === mine ? 0 : -1;
      b.style.setProperty('--y', String(x ? 1 - x.v / 127 : 0));
      b.children[1].textContent = i % 4 ? '' : String(i + 1);
      b.setAttribute('aria-pressed', String(!!x)); b.setAttribute('aria-label', o.says(i, x));
    });
  }
  return { el: box, paint };
}
root.S88StepRow = { make };
})(window);
