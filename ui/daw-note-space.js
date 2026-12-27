// THE GRID OF NOTES, WITH NO PAGE. Which rows there are, where a step and a pitch are, what lies at a point, and what a press does while
// it is held. ui/daw-notes.js draws it. A script has the same (tools/compose/desk.cjs), so what a hand does there is what it does here.
// Defines window.S88DawNoteSpace.
(function () {
'use strict';
const E = window.S88Edits, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), at = E.noteStart;

/** the rows, top to bottom: every one, the key's, or those with notes. C1 to C7, or whole octaves past them: a new note moves no row
 * other: the notes of the other hand, which are seen in the same rows @param {{ notes: any[], other?: any[], drum: boolean, pads: number, fold: number, pad: number, inKey: (n: number) => boolean }} o */
/** the pitch that is first seen in the middle: of the notes, or, where nothing is written yet, of what such a hand plays */
const middle = ({ notes, hand }) => (notes.length ? (Math.min(...notes) + Math.max(...notes)) / 2 : { right: 75, left: 52 }[hand] ?? 62);
function rowsOf({ notes, other = [], drum, pads, fold, pad, inKey, keys }) { // (keys: the octave of a tuning that has other than twelve in one, os/music/octave.js)
  const used = new Set(notes.concat(other).filter(n => !n.far).map(n => n.n));
  const edge = (n, up) => clamp(keys.near(60) + (up ? Math.ceil : Math.floor)((n - keys.near(60)) / keys.per) * keys.per, 0, 127);
  const lo = drum ? 0 : keys ? Math.min(edge(keys.near(24)), edge(Math.min(...used, 60))) : clamp(Math.floor((Math.min(...used, 60) - 5) / 12) * 12, 0, 24);
  const hi = drum ? pads - 1 : keys ? Math.max(edge(keys.near(96), 1), edge(Math.max(...used, 60), 1)) : Math.min(127, Math.max(96, Math.ceil((Math.max(...used, 60) + 5) / 12) * 12));
  let rows = Array.from({ length: hi - lo + 1 }, (_, i) => drum ? i : hi - i);
  if (fold === 3) { if (used.size) rows = rows.filter(n => used.has(n) || drum && n === pad); }
  else if (fold === 1 && !drum) rows = rows.filter(n => inKey(n) || used.has(n));
  return { rows, used, lo, hi };
}

/** @param {{ pat: () => any, drum: boolean, grid: number, rows: () => number[], sw: () => number, RH: () => number, sel: () => number[],
 *   run: (id: string, args?: any, merge?: string, label?: string) => any, hear: (n: number, v?: number) => void, draw: () => void }} o
 * sw, RH: how wide a step is, and how high a row, in pixels */
function space(o) {
  const { pat, sel, run } = o, rowOf = n => o.rows().indexOf(n), x = s => s * o.sw(), wide = n => o.drum ? 1 : n.l;
  /** the press under way: { move, last } */ let off = null;
  /** a box drawn over the notes, in pixels */ let box = null;
  let count = 0;
  /** the step and the row at a point, in the pixels of the whole grid */
  const place = (X, Y) => ({ X, Y, s: clamp(X / o.sw(), 0, o.grid - 0.001), n: o.rows()[clamp(Math.floor(Y / o.RH()), 0, o.rows().length - 1)] });
  const hit = w => {
    const l = pat().notes;
    for (let i = l.length; i--;) if (l[i].n === w.n && w.s >= at(l[i]) && w.s < at(l[i]) + Math.max(wide(l[i]), 6 / o.sw())) return i;
    return -1;
  };
  /** the notes in a box, or at a point, however many lie there */
  const inside = ([a, b, c, d]) => pat().notes.flatMap((n, i) => {
    const r = rowOf(n.n), H = o.RH();
    return r >= 0 && x(at(n)) + Math.max(6, wide(n) * o.sw()) > a && x(at(n)) < c && (r + 1) * H > b && r * H < d ? [i] : [];
  });
  /** is a drawing asked for? */ let asked = false;
  /** it is drawn once, with the next frame, however often a hand moves until then */
  const soon = () => {
    if (asked) return;
    asked = true;
    requestAnimationFrame(() => { if (asked) { asked = false; o.draw(); } });
  };
  /** what the press does while it is held and moved, and when it is let go. MOVE says false when all is as it was */
  const drag = (_, move, end) => { if (off) Object.assign(off, { move: ev => { if (move(ev) !== false) soon(); }, last: end }); o.draw(); };
  /** how loud: up and down from where it was pressed */
  function louder(ev, i, id = 'lv' + (++count) + performance.now()) {
    if (!sel().includes(i)) run('sel.set', { idxs: [i] });
    const idx = sel().slice(), from = idx.map(k => pat().notes[k].v), y0 = ev.clientY;
    let by = 0;
    drag(ev, e => {
      const to = Math.round(y0 - e.clientY);
      if (to === by) return false;
      by = to; return run('notes.set', { to: idx.map((k, j) => [k, { v: from[j] + by }]) }, id);
    }, () => o.hear(pat().notes[i].n, pat().notes[i].v));
  }
  return {
    rowOf, x, place, hit, drag, louder, inside,
    under: (X, Y) => inside([X, Y, X + 0.01, Y + 0.01]),
    /** where a step and a pitch are, in the middle of the row. null: there is no such row now */
    point: (s, n) => { const r = rowOf(n); return r < 0 || s < 0 || s > o.grid ? null : { x: x(s), y: (r + 0.5) * o.RH() }; },
    /** a box over the notes: those in it are chosen. was: those that stay chosen besides. still: what a press with no drag is, if it is more than letting go */
    lasso(ev, where, pick, was = ev.shiftKey ? sel().slice() : [], still) {
      const w = where(ev);
      drag(ev, e => {
        const z = where(e);
        if (!box && Math.hypot(z.X - w.X, z.Y - w.Y) <= 3) return false;
        box = [Math.min(w.X, z.X), Math.min(w.Y, z.Y), Math.max(w.X, z.X), Math.max(w.Y, z.Y)];
        return true;
      }, () => { const b = box; box = null; if (!b && still?.()) return; pick([...new Set(was.concat(b ? inside(b) : []))]); });
    },
    get box() { return box; }, get off() { return off; },
    /** a press begins, and ends */
    hold(l) { off = l; }, letGo() { const l = off; off = null; asked = false; return l?.last; }, forget() { off = null; box = null; asked = false; },
    soon,
  };
}
window.S88DawNoteSpace = Object.assign(space, { rowsOf, middle });
})();
