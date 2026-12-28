// THE KEYBOARD'S PLACE AMONG THE NOTES. The note editor (ui/daw-notes.js) moves what is chosen with the arrows. When nothing is
// chosen, the arrows move this: a step and a row, outlined in the grid and said aloud. Enter writes a note there, or takes hold of
// the one that is there, so that notes can be written with no pointer.
//   arrows              a step along, a row up or down. With Shift a beat along, or an octave
//   Home, End           the first and the last step
//   Enter               a note where there is none; else the note is chosen, and the arrows move it. A drum's hit is taken out
//   Delete, Backspace   the note there is taken out
//   [ and ]             the note, or all that are chosen, shorter and longer
// x is the editor's context (ui/daw-writing.js has the same), and pitchesAt gives what a press writes: a note, or a chord. Every change is a command. Defines window.S88DawNotePlace.
(function () {
'use strict';
const msg = window.S88L10n.t, A = window.S88App, M = window.S88, KM = () => window.S88Keymaps;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

window.S88DawNotePlace = (g, pitchesAt) => {
  /** @type {WeakMap<Element, any>} each open grid's context */ const grids = new WeakMap();
  /** where it was left in each pattern: { s, n } */ const places = {};
  const id = x => [x.t, x.pi, x.heardAt].join('.');
  const nameOf = (x, n) => x.drum ? x.names[n] : window.S88MusicLabels ? window.S88MusicLabels.noteName(n, false, x.tr) : M.noteName(n);
  const at = n => n.s + (n.o || 0) / 100, long = (x, n) => x.drum ? 1 : n.l;
  const step = () => Math.max(1, Math.round(+A.U.roll.snap || 1)), beat = x => Math.max(1, g.perBar(x.tr) / 4);

  /** where it is: where it was left, or else at what is chosen, the first note, or the middle of what is seen */
  function place(x) {
    const kept = places[id(x)];
    if (kept && x.rowOf(kept.n) >= 0 && kept.s < x.grid) return kept;
    const { notes } = x.pat(), first = notes[x.sel()[0]] || notes.filter(n => x.rowOf(n.n) >= 0).reduce((a, n) => !a || n.s < a.s ? n : a, null);
    const home = x.drum ? g.U.pad : g.homeNote(x.tr), n = first ? first.n : x.rows.find(r => x.drum ? r === home : r <= home) ?? x.rows[0];
    return places[id(x)] = { s: first ? Math.floor(first.s) : 0, n };
  }
  /** the note there, by its number, or -1 */
  function noteAt(x, { s, n }) {
    return x.pat().notes.findLastIndex(q => q.n === n && at(q) < s + 1 && at(q) + long(x, q) > s);
  }
  function say(x, words) {
    const p = place(x), i = noteAt(x, p), b = beat(x), inBar = p.s % x.spb;
    KM().announce(msg('notes-place', { name: nameOf(x, p.n), bar: Math.floor(p.s / x.spb) + 1, beat: Math.floor(inBar / b) + 1, step: Math.floor(inBar % b) + 1,
      what: words || (i < 0 ? 'empty' : x.sel().includes(i) ? 'chosen' : 'note'), steps: i < 0 ? 0 : Math.round(long(x, x.pat().notes[i]) * 100) / 100 }));
  }
  /** the grid scrolls until it is seen */
  function show(x, grid) {
    const roll = grid.closest('.roll'), p = place(x);
    if (!roll) return;
    const names = parseFloat(roll.style.getPropertyValue('--kw')) || 0, below = roll.querySelector('.nel')?.offsetHeight || 0;
    const left = x.x(p.s), right = x.x(p.s + 1), top = x.rowOf(p.n) * x.RH(), high = roll.clientHeight - 20 - below, wide = roll.clientWidth - names;
    if (left < roll.scrollLeft) roll.scrollLeft = left - 12; else if (right > roll.scrollLeft + wide) roll.scrollLeft = right - wide + 12;
    if (top < roll.scrollTop) roll.scrollTop = top; else if (top + x.RH() > roll.scrollTop + high) roll.scrollTop = top + x.RH() - high;
  }
  /** drawn over the notes while the keyboard is in the grid: dark, with a light line round it, so that it is seen on any colour */
  function draw(x, c) {
    const grid = c.canvas.parentNode;
    grids.set(grid, x);
    if (document.activeElement !== grid || !grid.matches(':focus-visible') || x.sel().length) return;
    const p = place(x), w = Math.max(6, x.sw()), X = x.x(p.s), Y = x.rowOf(p.n) * x.RH();
    c.save();
    for (const [colour, line] of [['#fff', 6], ['#1c1e21', 3]]) { c.strokeStyle = colour; c.lineWidth = line; c.strokeRect(X + 1.5, Y + 1.5, w - 3, x.RH() - 3); }
    c.restore();
  }

  /** a key in the grid. true: it was one of these */
  function key(x, grid, e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    const chosen = x.sel().length > 0, notes = x.pat().notes, p = place(x), i = noteAt(x, p);
    const grow = { '[': -1, ']': 1 }[e.key];
    if (grow) {
      if (x.drum || !chosen && i < 0) return true;
      const idxs = chosen ? x.sel() : [i], by = grow * step();
      const to = idxs.map(k => [k, { l: clamp(notes[k].l + by, 1, x.pat().len - notes[k].s) }]);
      x.run('notes.set', { to }, 'long');
      g.U.len = to[0][1].l;
      if (chosen) { const n = x.pat().notes[idxs[0]]; places[id(x)] = { s: Math.floor(n.s), n: n.n }; }
      say(x);
      return true;
    }
    if (chosen) return false; // (what is chosen has the arrows: ui/daw-notes.js)
    const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key], up = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (side) {
      const by = e.shiftKey ? beat(x) : step();
      p.s = clamp((side > 0 ? Math.floor(p.s / by) : Math.ceil(p.s / by)) * by + side * by, 0, x.grid - 1);
    } else if (up) {
      let r = x.rowOf(p.n) + up;
      if (e.shiftKey && !x.drum) while (x.rows[r] != null && Math.abs(x.rows[r] - p.n) < M.perOctave(M.song, x.tr)) r += up;
      p.n = x.rows[clamp(r, 0, x.rows.length - 1)];
      if (x.drum) g.U.pad = p.n;
      x.hear(p.n);
    } else if (e.key === 'Home') p.s = 0;
    else if (e.key === 'End') p.s = x.grid - 1;
    else if (e.key === 'Enter') return write(x, p, i);
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (i >= 0) x.run('notes.erase', { idxs: [i] });
      say(x, i >= 0 ? 'gone' : 'empty');
      return true;
    } else return false;
    show(x, grid);
    x.redraw();
    say(x);
    return true;
  }
  function write(x, p, i) {
    if (i >= 0 && x.drum) { x.run('notes.erase', { idxs: [i] }); say(x, 'gone'); return true; }
    if (i >= 0) { x.run('sel.set', { idxs: [i] }); x.hear(p.n); say(x); g.paint(); return true; }
    const { len } = x.pat(), after = x.pat().notes.filter(q => q.n === p.n && q.s > p.s).map(q => q.s);
    // (as long as the last one, and no longer than the room there is)
    const l = x.drum ? 1 : clamp(g.U.len || Math.max(2, step()), 1, Math.min(len, ...after) - p.s);
    const pitches = !x.drum && x.tr.mode === 0 ? pitchesAt(p.n) : [p.n];
    const notes = pitches.map(n => ({ s: p.s, l, ...(x.pitch.on ? x.lock(p.s, n) : { n }) }));
    if (!x.can('note.add', { notes })) { say(x); return true; }
    x.run('note.add', { notes });
    for (const q of notes) x.hear(x.pitch.nearest(q.s, q.n));
    p.n = x.pitch.nearest(p.s, notes[0].n);
    say(x, 'written');
    return true;
  }

  const gridOf = e => e.target.closest?.('.neg[data-k=roll]');
  addEventListener('keydown', e => {
    const grid = gridOf(e), x = grid && grids.get(grid);
    if (!x || e.defaultPrevented || window.S88DawNoteRecord?.taking()) return; // (Step has the arrows)
    x.front();
    if (key(x, grid, e)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  // (a press takes the keyboard along with it, and the grid must not move under it: only a key brings the place into sight)
  let byHand = false;
  addEventListener('pointerdown', () => { byHand = true; }, true);
  addEventListener('keydown', () => { byHand = false; }, true);
  for (const kind of ['focusin', 'focusout']) addEventListener(kind, e => {
    const grid = gridOf(e), x = grid && grids.get(grid);
    if (!x) return;
    // (the page made again puts the keyboard back in it: that is no arrival)
    requestAnimationFrame(() => { if (grid.isConnected) x.redraw(); });
    if (kind === 'focusin' && !byHand && e.relatedTarget && grid.matches(':focus-visible')) { show(x, grid); say(x); }
  });
  /** a note is let go of with Escape: the place is where it was */
  const follow = x => { const n = x.pat().notes[x.sel()[0]]; if (n) places[id(x)] = { s: Math.floor(n.s), n: n.n }; };
  return { draw(x, c) { if (x.sel().length) follow(x); draw(x, c); } };
};
})();
