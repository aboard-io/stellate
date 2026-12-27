// A hand at any instrument on THE TABLE that is open to it (docs/TABLE-THINGS.md, "An instrument on the Table"). What it can take hold of
// is the look's to say: grips(t) gives places on the thing, and this file knows what a hand does there.
//   a dial      { at, dial, by }          drawn along `by`, on the picture, it goes from its least to its most
//   a choice    { at, dial, tap }         a tap goes to its next mark
//   a blow      { at, part, along }       hit when the finger is lifted, the harder the longer it was held
//   what lies   { at, lies, way }         carried along `way`, and off it when it is drawn away
// The one nearest to the finger is taken. Where several are nearer to one another than a fingertip is wide, a tap goes closer first. ui/table/page.js asks here before anything else, as it asks the piano's hand.
// Defines window.S88TableGrip.make({ run, says, hush, linger, stand, room, table, choose, paint }).
(function (root) {
'use strict';
const FINGER = 44, NEAR = 24, AWAY = 64, FULL = 650; // px a fingertip covers; px that are on it; px off its way that take it out; ms until a blow is as hard as it gets
/** @param {any} o */
function make(o) {
  const { S88C: C, S88Tabletop: T, S88Plain: P } = root, msg = root.S88L10n.t, { h } = P, hands = new Map(), { run, stand, room } = o; let count = 0, picked = 0, pinch = null;
  const open = () => (o.table()?.things || []).filter(t => stand.look(t.kind)?.grips), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** the grip nearest to a point, of whichever thing: { t, q } */
  const under = xy => { let best = null, d = 1e9; for (const t of open()) for (const q of stand.grips(t.slot)) { const l = far(q.xy, xy), r = Math.max(NEAR, q.r || 0); if (l < r && l / r < d) { d = l / r; best = { t, q }; } } return best; };
  const said = (t, what, much) => { const k = T.kind(t.kind).takes.find(x => x.what === what); return k.name + ' ' + Math.round(much) + (k.unit ? ' ' + k.unit : ''); };
  /** a choice's next mark, round again after its last */
  const next = (t, id) => { const k = T.dial(T.kind(t.kind), id), n = Math.round(k.hi - k.lo), i = Math.round(T.value(t, id) / 100 * n); return Math.round((i + 1) % (n + 1) / n * 1000) / 10; };
  const shown = (t, id) => { const d = T.dial(T.kind(t.kind), id); return d.name + ' ' + T.shown(d, T.value(t, id)); };
  /** dials as thick as a finger together (pegs, the levers of a small part), seen from afar: closer, so that each is one. true: it goes there */
  const closer = (slot, q) => { const some = stand.grips(slot).filter(g => (g.dial || g.lies != null) && far(g.xy, q.xy) < FINGER); return some.length > 1 && !!room?.closer(some.flatMap(g => [g.at, g.at.map((v, i) => v + (i ? 0 : 2)), g.at.map((v, i) => v - (i ? 0 : 2))]).map(p => stand.spot(slot, p))); };
  const it = slot => T.at(o.table(), slot);
  return {
    /** @returns {boolean} the finger is on something that this has */
    begin(ev, xy, others) {
      if (ev.button || ev.altKey || others) return false; const hit = under(xy), one = hands.size === 1 && [...hands.values()][0];
      // (a second finger beside the first, that has done nothing yet: the two of them pinch, and what the first was on is left alone)
      if (!hit && one && !one.moved && !one.pinch) { room.held(false); const g = { pinch: true, slot: one.slot, q: {}, from: xy, at: xy, t0: 0 }; one.pinch = true; hands.set(ev.pointerId, g); pinch = [one, g]; o.hush(); ev.preventDefault(); return true; }
      if (!hit || pinch) return !!pinch; const { t, q } = hit, g = { q, slot: t.slot, from: xy, at: xy, touch: ev.pointerType === 'touch', t0: performance.now(), id: 'gr' + (++count) };
      if (q.dial) g.value = T.value(t, q.dial); hands.set(ev.pointerId, g); ev.preventDefault(); if (q.lies != null) { picked = q.lies; room.held(true); } return true;
    },
    has: id => hands.has(id),
    /** is there something to take hold of here? For the pointer's own shape */ over: xy => !!under(xy),
    move(ev, xy) {
      const g = hands.get(ev.pointerId); if (!g) return false; const was = g.at; g.at = xy; const { q } = g, t = it(g.slot);
      if (g.pinch) { if (!pinch) return true; const other = (g === pinch[0] ? pinch[1] : pinch[0]).at, mid = p => [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2], m = mid(xy); room.pan(mid(was), m); room.pinch(m[0], m[1], Math.max(12, far(xy, other)) / Math.max(12, far(was, other)), 0); return true; } if (!t || (!g.moved && far(xy, g.from) < 5)) return true;
      if (q.dial && !q.tap) {
        if (!g.moved) { room.held(true); P.dragging = true; } g.moved = true;
        const v = [q.to[0] - q.xy[0], q.to[1] - q.xy[1]], l = Math.hypot(...v) || 1, long = Math.max(l, 90), by = ((xy[0] - g.from[0]) * v[0] + (xy[1] - g.from[1]) * v[1]) / l / long * 100 * (ev.shiftKey ? 0.2 : 1);
        run('tabletop.set', { slot: g.slot, key: q.dial, value: T.clamp(g.value + by, 0, 100) }, g.id); o.says(xy, shown(it(g.slot), q.dial));
      } else if (q.lies != null && t.lies[q.lies]) {
        g.moved = true; P.dragging = true; let best = 0, d = 1e9; for (let f = 0; f <= 100; f += 0.5) { const l = far(stand.gripAt(g.slot, q.way(f)), xy); if (l < d) { d = l; best = f; } }
        const x = t.lies[q.lies]; g.off = d > AWAY; o.says(xy, g.off ? msg('tabletop-take-out') : said(t, x[0], x[1])); if (!g.off && Math.abs(best - x[2]) > 0.4) run('tabletop.carry', { slot: g.slot, one: q.lies, along: best }, g.id);
      } else if (far(xy, g.from) > 22) g.moved = true; // (drawn off it: nothing is hit, and no choice made)
      return true;
    },
    end(ev) {
      const g = hands.get(ev.pointerId); if (!g) return false; hands.delete(ev.pointerId); if (g.pinch) { pinch = null; if (!hands.size) o.paint(); return true; } const { q } = g, t = it(g.slot), up = ev.type === 'pointerup';
      if (up && t && !g.moved) {
        if (g.touch && (q.dial || q.lies != null) && closer(g.slot, q)) { /* the next tap is on one of them */ }
        else if (q.part != null) { const a = { slot: g.slot, part: q.part, along: Math.round((q.along ?? 0.5) * 100), how: Math.round(35 + 65 * Math.min(1, (performance.now() - g.t0) / FULL)) }; if (C.when('tabletop.hit', a)) C.exec('tabletop.hit', a); }
        else if (q.tap) { run('tabletop.set', { slot: g.slot, key: q.dial, value: next(t, q.dial) }, g.id); o.says(g.at, shown(it(g.slot), q.dial)); o.linger(); }
        else if (q.lies != null && t.lies[q.lies]) { const x = t.lies[q.lies]; o.says(g.at, said(t, x[0], x[1])); o.linger(); }
        o.choose('g' + g.slot);
      }
      if (up && g.off) run('tabletop.lift', { slot: g.slot, one: q.lies }, g.id);
      if (g.moved || !up) o.hush(); if (!hands.size) { P.dragging = false; room.held(false); o.paint(); } return true;
    },
    off() { hands.clear(); pinch = null; },
    /** what was done to an instrument, for its panel: each by name, and the one in hand with how much and where */
    set(t, { btn, set, byDrag }) {
      const k = T.kind(t.kind), list = t.lies, one = Math.min(picked, list.length - 1), x = list[one], what = x && k.takes.find(q => q.what === x[0]), unit = v => Math.round(v) + (what.unit ? ' ' + what.unit : '');
      const add = at => P.menu(at, k.takes.map(q => ({ label: q.name, about: q.hint, go: () => { const free = [50, 30, 70, 20, 80, 40, 60, 10, 90].find(n => !list.some(l => Math.abs(l[2] - n) < 4)) ?? 50; picked = list.length; run('tabletop.lay', { slot: t.slot, what: q.what, key: q.lo + (q.hi - q.lo) * 0.45, along: free }); } })), { label: msg('tabletop-do-to') });
      const e = set(msg('tabletop-done-to'), ...list.map((q, i) => btn(said(t, q[0], q[1]), null, () => { picked = i; o.paint(); }, { on: i === one, k: 'lies' + i })),
        btn(msg('tabletop-do-to'), 'plus', add, { menu: true, k: 'lay', off: list.length >= T.LAID }),
        x ? byDrag(what.name, x[1], what.lo, what.hi, unit, (key, g) => run('tabletop.carry', { slot: t.slot, one, key }, g), { def: (what.lo + what.hi) / 2, about: what.hint }) : null,
        x ? byDrag(msg('tabletop-where-on'), x[2], 0, 100, v => root.S88Units.percent(v), (along, g) => run('tabletop.carry', { slot: t.slot, one, along }, g), { def: 50, about: msg('tabletop-where-on-tip') }) : null,
        x ? btn(msg('tabletop-take-out'), 'bin', () => run('tabletop.lift', { slot: t.slot, one }), { k: 'lift' }) : null,
        list.length > 1 ? btn(msg('tabletop-lift-all'), null, () => run('tabletop.lift', { slot: t.slot }), { k: 'liftAll' }) : null);
      e.classList.add('tb-lies'); void h; return e;
    },
  };
}
root.S88TableGrip = { make };
})(window);
