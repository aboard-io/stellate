// A hand at any instrument on THE TABLE that is open to it (docs/TABLE-THINGS.md, "An instrument on the Table"). What it can take hold of
// is the look's to say: grips(t) gives places on the thing, and this file knows what a hand does there.
//   a dial      { at, dial, by }          drawn along `by`, on the picture, it goes from its least to its most
//   a choice    { at, dial, tap }         a tap goes to its next mark
//   a blow      { at, part, along }       hit when the finger is lifted, the harder the longer it was held
//   what lies   { at, lies, way }         carried along `way`, and off it when it is drawn away
//   a string    { string, key, a, b }     from the look's wires(t): plucked by a tap, and each by a finger that is drawn across them, as fast as it goes
// The one nearest to the finger is taken. Where several stand nearer to one another than a fingertip is wide (pegs, screws), the first touch
// brings them closer under that very finger until they are apart: it moves on to the one it wants, which says its name, rests there a
// moment, and has hold of it. Lifted before that, nothing was done, and they stay close. ui/table/page.js asks here before anything else, as it asks the piano's hand.
// Defines window.S88TableGrip.make({ run, says, hush, linger, stand, room, table, choose, paint }).
(function (/** @type {Window & typeof globalThis} */ root) {
'use strict';
const FIRST = 420, RESTS = 190, POINT = 15, FINGER = 44, NEAR = 24, AWAY = 64, FULL = 650; // px a fingertip covers; px that are on it; px off its way that take it out; ms until a blow is as hard as it gets
/** @typedef {{ q: Partial<StandGripItem>, slot: number, mine?: boolean, from: TableVec2, at: TableVec2, touch?: boolean, t0: number, id?: string, value?: number, first?: boolean, chooses?: boolean, rest?: ReturnType<typeof setTimeout>, named?: boolean, seen?: boolean, still?: TableVec2, wire?: StandWireItem | null, along?: number, when?: number, moved?: boolean, done?: boolean, pinch?: boolean, off?: boolean }} GripGesture */
/** @param {TableHandsContext} o @returns {TableGripController} */
function make(o) {
  const { S88C: C, S88Tabletop: T, S88Plain: P } = root, msg = root.S88L10n.t, { h } = P;
  /** @type {Map<number, GripGesture>} */
  const hands = new Map();
  const { run, stand, room } = o;
  let count = 0, picked = 0;
  /** @type {[GripGesture, GripGesture] | null} */
  let pinch = null;
  const open = () => (o.table()?.things || []).filter(t => stand.look(t.kind)?.grips);
  const far = (/** @type {readonly number[]} */ a, /** @type {readonly number[]} */ b) => Math.hypot((a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0));
  /** the grip nearest to a point, of whichever thing: { t, q } @param {TableVec2} xy */
  const under = xy => { /** @type {{ t: TableThing, q: StandGripItem } | null} */ let best = null; let d = 1e9; for (const t of open()) for (const q of stand.grips(t.slot)) { const l = far(q.xy, xy), r = Math.max(NEAR, q.r || 0); if (l < r && l / r < d) { d = l / r; best = { t, q }; } } return best; };
  const said = (/** @type {TableThing} */ t, /** @type {string} */ what, /** @type {number} */ much) => { const k = T.kind(t.kind).takes?.find(x => x.what === what); return k ? k.name + ' ' + Math.round(much) + (k.unit ? ' ' + k.unit : '') : ''; };
  /** a choice's next mark, round again after its last */
  const next = (/** @type {TableThing} */ t, /** @type {string} */ id) => { const k = T.dial(T.kind(t.kind), id), n = Math.round(k.hi - k.lo), i = Math.round(T.value(t, id) / 100 * n); return Math.round((i + 1) % (n + 1) / n * 1000) / 10; };
  const shown = (/** @type {TableThing} */ t, /** @type {string} */ id) => { const d = T.dial(T.kind(t.kind), id); return d.name + ' ' + T.shown(d, T.value(t, id)); };
  /** dials as thick as a finger together (pegs, the levers of a small part), seen from afar: closer, about the finger, so that each is one. true: it goes there */
  const drawn = (/** @type {Partial<StandGripItem>} */ g) => !!(g.dial || g.remove != null || g.lies != null);
  /** @param {number} slot @param {StandGripItem} q @param {TableVec2} xy @param {number} thick @param {boolean} [ask] */
  const closer = (slot, q, xy, thick, ask) => {
    const some = stand.grips(slot).filter(g => drawn(g) && far(g.xy, q.xy) < thick); let gap = thick; for (const a of some) for (const b of some) if (a !== b) gap = Math.min(gap, far(a.xy, b.xy));
    if (some.length < 2 || gap > thick - 2) return false; if (ask) return true; o.deeper(); room.about(stand.spot(slot, q.at), xy[0], xy[1], Math.min(9, thick * 1.12 / Math.max(3, gap))); return true;
  };
  /** the one that is meant, while they are being chosen from @param {GripGesture} g @param {TableVec2} xy */
  const choosing = (g, xy) => {
    /** @type {StandGripItem | null} */ let best = null; let d = 1e9; for (const q of stand.grips(g.slot)) if (drawn(q)) { const l = far(q.xy, xy); if (l < d) { d = l; best = q; } } if (!best) return; const t = it(g.slot); if (!t) return; if (best.dial !== g.q.dial || best.remove !== g.q.remove || best.lies !== g.q.lies || !g.named) { g.q = best; g.named = true; }
    if (best.remove != null) { stand.take(g.slot, 'finger' + best.remove); o.says(xy, msg('tabletop-worn-finger') + ' ' + (best.remove + 1)); return; }
    stand.take(g.slot, best.dial || 'lies' + best.lies);
    const lie = best.lies != null ? t.lies[best.lies] : undefined;
    o.says(xy, best.dial ? shown(t, best.dial) : lie ? said(t, lie[0], lie[1]) : '');
  };
  /** the finger has rested on it: it has hold of it @param {GripGesture} g */
  const holds = g => { if (!g.chooses || !hands.size) return; if (room.state.goal || !g.seen) { if (!room.state.goal) g.seen = true; g.rest = setTimeout(() => holds(g), g.seen ? FIRST : 40); return; } choosing(g, g.at); const { q } = g, t = it(g.slot); g.chooses = false; g.from = g.at; if (q.dial && t) g.value = T.value(t, q.dial); else if (q.lies != null) { picked = q.lies; } room.held(true); root.navigator.vibrate?.(12); };
  const rests = (/** @type {GripGesture} */ g) => { clearTimeout(g.rest); g.rest = setTimeout(() => holds(g), RESTS); };
  // ---- strings
  /** the string nearest to a point: { t, w (which), along (0..1 from a to b), d (px off it) } @param {TableVec2} xy @param {number} reach */
  const wire = (xy, reach) => { /** @type {{ t: TableThing, w: StandWireItem, along: number, d: number } | null} */ let best = null; for (const t of open()) for (const w of stand.wires(t.slot)) { const v0 = w.to[0] - w.xy[0], v1 = w.to[1] - w.xy[1], l = v0 ** 2 + v1 ** 2 || 1, f = ((xy[0] - w.xy[0]) * v0 + (xy[1] - w.xy[1]) * v1) / l; if (f < 0 || f > 1) continue; const d = far(xy, [w.xy[0] + v0 * f, w.xy[1] + v1 * f]); if (d < reach && (!best || d < best.d)) best = { t, w, along: f, d }; } return best; };
  const pluck = (/** @type {number} */ slot, /** @type {StandWireItem} */ w, /** @type {number} */ along, /** @type {number} */ how) => { const a = { slot, key: w.key, along: Math.round(along * 100), how: Math.round(how) }; if (C.when('room.pluck', a)) C.exec('room.pluck', a); };
  /** the strings that lie between two places of a finger, in their order @param {number} slot @param {TableVec2} a @param {TableVec2} b */
  const crossed = (slot, a, b) => {
    /** @type {Array<{ w: StandWireItem, f: number, along: number }>} */
    const out = [];
    for (const w of stand.wires(slot)) {
      const v0 = w.to[0] - w.xy[0], v1 = w.to[1] - w.xy[1], side = (/** @type {TableVec2} */ p) => v0 * (p[1] - w.xy[1]) - v1 * (p[0] - w.xy[0]), s = side(a), e = side(b);
      if ((s < 0) === (e < 0) || s === e) continue;
      const f = s / (s - e), p0 = a[0] + (b[0] - a[0]) * f, p1 = a[1] + (b[1] - a[1]) * f, along = ((p0 - w.xy[0]) * v0 + (p1 - w.xy[1]) * v1) / (v0 ** 2 + v1 ** 2 || 1);
      if (along >= 0 && along <= 1) out.push({ w, f, along });
    }
    return out.sort((p, q) => p.f - q.f);
  };
  const it = (/** @type {number} */ slot) => T.at(o.table(), slot);
  /** pressed twice, wherever on it: near it @type {[number, number]} */
  let pressed = [0, -1];
  const taps = (/** @type {GripGesture} */ g) => { const now = performance.now(), twice = now - pressed[0] < 330 && pressed[1] === g.slot; pressed = twice ? [0, -1] : [now, g.slot]; if (twice) o.twice(g.slot); };
  return {
    /** @returns {boolean} the finger is on something that this has */
    begin(ev, xy, others) {
      if (ev.button || ev.altKey || others) return false; const touch = ev.pointerType === 'touch', on = under(xy), line = on && far(on.q.xy, xy) < (on.q.part == null ? NEAR : 12) ? null : wire(xy, touch ? 26 : 14), hit = line ? null : on, one = hands.size === 1 ? [...hands.values()][0] : undefined;
      // (a second finger beside the first, that has done nothing yet: the two of them pinch, and what the first was on is left alone)
      if (!room.state.locked && !hit && !line && one && !one.moved && !one.pinch && !one.done) { room.held(false); clearTimeout(one.rest); one.chooses = false; one.wire = null; /* (a string or knob that has not moved is let be) */ /** @type {GripGesture} */ const g = { pinch: true, slot: one.slot, q: {}, from: xy, at: xy, t0: 0 }; one.pinch = true; hands.set(ev.pointerId, g); pinch = [one, g]; o.hush(); ev.preventDefault(); return true; }
      if (line && !pinch) { /** @type {GripGesture} */ const g = { wire: line.w, along: line.along, slot: line.t.slot, mine: !o.mine || o.mine(line.t.slot), q: {}, from: xy, at: xy, when: performance.now(), t0: performance.now(), id: 'gr' + (++count) }; hands.set(ev.pointerId, g); ev.preventDefault(); if (o.takes) o.takes(g.slot); else if (o.table()?.chosen !== g.slot) run('room.choose', { slot: g.slot }); o.says(xy, line.w.name); return true; }
      if (!hit || pinch) return !!pinch;
      const { t, q } = hit;
      /** @type {GripGesture} */
      const g = { q, slot: t.slot, mine: !o.mine || o.mine(t.slot), from: xy, at: xy, touch, t0: performance.now(), id: 'gr' + (++count) };
      if (q.dial) g.value = T.value(t, q.dial); hands.set(ev.pointerId, g); ev.preventDefault();
      // On an unselected cluster, a tap opens the ring. A drag still turns the dial.
      if (!room.state.locked && drawn(q) && closer(t.slot, q, xy, touch ? FINGER : POINT, !g.mine)) {
        if (!g.mine) g.first = true;
        else { g.chooses = true; room.held(true); choosing(g, xy); rests(g); return true; }
      }
      if (q.remove != null) { room.held(true); choosing(g, xy); }
      if (q.lies != null) { picked = q.lies; room.held(true); } return true;
    },
    aboveKeys(xy) { const q = under(xy)?.q; return !!(q && (q.remove != null || q.spring)); },
    has: id => hands.has(id),
    /** is there something to take hold of here? For the pointer's own shape */ over(xy, only) {
      const hit = under(xy);
      if (only === 'play' && hit) return hit.q.part != null;
      return !!hit || !!wire(xy, 14);
    },
    move(ev, xy) {
      const g = hands.get(ev.pointerId); if (!g) return false; const was = g.at; g.at = xy; const { q } = g, t = it(g.slot);
      if (g.wire) { // (drawn over the strings, each is taken along and let go, as hard as the finger is quick)
        const now = performance.now(), list = crossed(g.slot, was, xy), quick = far(was, xy) / Math.max(4, now - (g.when ?? now)); g.when = now; if (far(xy, g.from) > 5) g.moved = true;
        for (const c of list) { pluck(g.slot, c.w, c.along, T.clamp(26 + 34 * quick, 26, 100)); g.done = true; g.wire = c.w; o.says(xy, c.w.name); } return true;
      }
      if (g.chooses) { if (far(xy, was) > 1.5 || !g.named) { choosing(g, xy); if (far(xy, g.still || g.from) > 7) { g.still = xy; g.seen = !room.state.goal; rests(g); } } return true; }
      if (g.pinch) { if (!pinch || room.state.locked) return true; const other = (g === pinch[0] ? pinch[1] : pinch[0]).at, mid = (/** @type {TableVec2} */ p) => /** @type {TableVec2} */ ([(p[0] + other[0]) / 2, (p[1] + other[1]) / 2]), m = mid(xy); let w = Math.atan2(xy[1] - other[1], xy[0] - other[0]) - Math.atan2(was[1] - other[1], was[0] - other[0]); w -= Math.round(w / 6.2832) * 6.2832; room.pan(mid(was), m); room.pinch(m[0], m[1], Math.max(12, far(xy, other)) / Math.max(12, far(was, other)), far(was, other) > 60 ? w : 0); return true; } if (!t || (!g.moved && far(xy, g.from) < 5)) return true;
      if (q.remove != null) {
        g.moved = far(xy, g.from) > 22;
        stand.take(g.slot, g.moved ? 'finger' + q.remove : null);
        o.says(xy, msg(g.moved ? 'tabletop-take-out' : 'tabletop-worn-finger') + ' ' + (q.remove + 1));
      } else if (q.dial && !q.tap && q.to && q.xy) {
        if (!g.moved) { room.held(true); P.dragging = true; if (q.showDrag) stand.take(g.slot, q.dial); } g.moved = true;
        const v0 = q.to[0] - q.xy[0], v1 = q.to[1] - q.xy[1], l = Math.hypot(v0, v1) || 1, long = Math.max(l, 90), by = ((xy[0] - g.from[0]) * v0 + (xy[1] - g.from[1]) * v1) / l / long * 100 * (ev.shiftKey ? 0.2 : 1);
        run('room.set', { slot: g.slot, key: q.dial, value: T.clamp((g.value ?? 0) + by, 0, 100) }, g.id); const cur = it(g.slot); if (cur) o.says(xy, shown(cur, q.dial));
      } else if (q.lies != null && t.lies[q.lies] && q.way) {
        g.moved = true; P.dragging = true; let best = 0, d = 1e9; for (let f = 0; f <= 100; f += 0.5) { const l = far(stand.gripAt(g.slot, q.way(f)), xy); if (l < d) { d = l; best = f; } }
        const x = t.lies[q.lies]; if (x) { g.off = d > AWAY; o.says(xy, g.off ? msg('tabletop-take-out') : said(t, x[0], x[1])); if (!g.off && Math.abs(best - x[2]) > 0.4) run('room.carry', { slot: g.slot, one: q.lies, along: best }, g.id); }
      } else if (far(xy, g.from) > 22) g.moved = true; // (drawn off it: nothing is hit, and no choice made)
      return true;
    },
    end(ev) {
      const g = hands.get(ev.pointerId); if (!g) return false; hands.delete(ev.pointerId); clearTimeout(g.rest); stand.take(-1, null);
      if (g.wire) {
        if (!g.done && ev.type === 'pointerup') {
          const l = wire(g.at, 30);
          pluck(g.slot, l ? l.w : g.wire, l ? l.along : (g.along ?? 0.5), Math.round(38 + 50 * Math.min(1, (performance.now() - g.t0) / FULL)));
          if (g.mine) o.twice(g.slot);
          else taps(g);
        }
        o.linger(); return true;
      }
      if (g.chooses) { o.linger(); if (!hands.size) { room.held(false); o.choose('g' + g.slot); o.paint(); } return true; }
      if (g.pinch) { pinch = null; if (!hands.size) o.paint(); return true; } const { q } = g, t = it(g.slot), up = ev.type === 'pointerup';
      if (up && t && !g.moved && g.first && o.chosen) o.chosen(g.slot);
      else if (up && t && !g.moved) {
        let acted = false;
        if (q.part != null) { acted = true; o.takes?.(g.slot); const a = { slot: g.slot, part: q.part, along: Math.round((q.along ?? 0.5) * 100), how: Math.round(35 + 65 * Math.min(1, (performance.now() - g.t0) / FULL)) }; if (C.when('room.hit', a)) C.exec('room.hit', a); }
        else if (q.tap && q.dial) { acted = true; run('room.set', { slot: g.slot, key: q.dial, value: next(t, q.dial) }, g.id); const cur = it(g.slot); if (cur) o.says(g.at, shown(cur, q.dial)); o.linger(); }
        else if (q.dial) { acted = true; o.says(g.at, shown(t, q.dial)); o.linger(); }
        else if (q.lies != null && t.lies[q.lies]) { const x = t.lies[q.lies]; if (x) o.says(g.at, said(t, x[0], x[1])); o.linger(); }
        if (acted) o.choose('g' + g.slot);
        else if (!g.mine && o.chosen) o.chosen(g.slot);
        else { o.choose('g' + g.slot); if (g.mine) o.twice(g.slot); else taps(g); }
      }
      if (up && g.moved && q.remove != null) run('room.wear', { slot: g.slot, what: 'finger', which: q.remove, how: 1 }, g.id);
      if (g.moved && q.spring && q.dial) run('room.set', { slot: g.slot, key: q.dial, value: g.value }, g.id);
      if (up && g.off) run('room.lift', { slot: g.slot, one: q.lies }, g.id);
      if (g.moved || !up) o.hush(); if (!hands.size) { P.dragging = false; room.held(false); o.paint(); } return true;
    },
    off() { for (const g of hands.values()) clearTimeout(g.rest); hands.clear(); pinch = null; },
    /** what was done to an instrument, for its panel: each by name, and the one in hand with how much and where */
    set(t, { btn, set, byDrag }) {
      const k = T.kind(t.kind), takes = k.takes || [], list = t.lies, one = Math.min(picked, list.length - 1), x = list[one], what = x && takes.find(q => q.what === x[0]), unit = (/** @type {number} */ v) => Math.round(v) + (what?.unit ? ' ' + what.unit : '');
      const add = (/** @type {HTMLElement} */ at) => P.menu(at, takes.map(q => ({ label: q.name, go: () => { const free = [50, 30, 70, 20, 80, 40, 60, 10, 90].find(n => !list.some(l => Math.abs(l[2] - n) < 4)) ?? 50; picked = list.length; run('room.lay', { slot: t.slot, what: q.what, key: q.lo + (q.hi - q.lo) * 0.45, along: free }); } })), { label: msg('tabletop-do-to') });
      const e = set(msg('tabletop-done-to'), ...list.map((q, i) => btn(said(t, q[0], q[1]), null, () => { picked = i; o.paint(); }, { on: i === one, k: 'lies' + i })),
        btn(msg('tabletop-do-to'), 'plus', add, { menu: true, k: 'lay', off: list.length >= T.LAID }),
        x && what ? byDrag(what.name, x[1], what.lo, what.hi, unit, (key, g) => run('room.carry', { slot: t.slot, one, key }, g), { def: (what.lo + what.hi) / 2, ...(what.hint ? { about: what.hint } : {}) }) : null,
        x ? byDrag(msg('tabletop-where-on'), x[2], 0, 100, v => root.S88Units.percent(v), (along, g) => run('room.carry', { slot: t.slot, one, along }, g), { def: 50, about: msg('tabletop-where-on-tip') }) : null,
        x ? btn(msg('tabletop-take-out'), 'bin', () => run('room.lift', { slot: t.slot, one }), { k: 'lift' }) : null,
        list.length > 1 ? btn(msg('tabletop-lift-all'), null, () => run('room.lift', { slot: t.slot }), { k: 'liftAll' }) : null);
      e.classList.add('tb-lies'); void h; return e;
    },
  };
}
root.S88TableGrip = { make };
})(window);
