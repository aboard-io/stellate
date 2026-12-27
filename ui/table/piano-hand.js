// A hand at a piano on THE TABLE (ui/table/things/piano): its keys played, its strings touched, and things carried onto them.
// What is under a finger is the look's to say (stand.touch). Several fingers play at once, so this has its own list of them, and
// ui/table/page.js asks here first.
//   a key       plays while it is held; drawn along the keyboard, the finger plays each key it comes to
//   a string    a tap plucks it. Across the strings, each is plucked as it is passed. Held still, the finger rests there: the string
//               is stopped, or sings its overtones, until the finger is lifted; along the string it slides
//   the tray    has one of everything: carried onto the strings it lies there. What lies there is carried on, or off again
//   a pedal     goes down, and up at the next tap
// What is laid is the song's, one drag one step of undo. A touch is the engine's alone.
// Defines window.S88TablePiano.make({ run, says, hush, stand, room, table, choose, press, paint, named }).
(function (root) {
'use strict';
const RESTS = 170, FAR = 7; // ms before a still finger is a resting one; px that are no longer still
/** @param {any} o */
function make(o) {
  const { S88: M, S88C: C, S88Tabletop: T, S88Plain: P } = root, msg = root.S88L10n.t, { h } = P, hands = new Map(), { run, stand } = o; let count = 0, picked = 0;
  const pianos = () => (o.table()?.things || []).filter(t => T.kind(t.kind).lays), look = () => stand.look('piano');
  /** the piano under a point, and what of it: { t, q } */
  const under = xy => { for (const t of pianos()) { const q = stand.touch(t.slot, xy[0], xy[1]); if (q) return { t, q }; } return null; };
  const words = (what, key) => msg('tabletop-lying', { what: msg('tabletop-lays-' + what), note: M.noteName(key) });
  const touch = (name, args) => { if (C.when('tabletop.' + name, args)) C.exec('tabletop.' + name, args); };
  /** a place on the strings under a finger, kept to where things may lie; null off them */
  const place = (g, xy) => { const q = stand.touch(g.slot, xy[0], xy[1], 'strings'); return q && { key: T.clamp(q.key, ...T.KEYS), along: Math.round(T.clamp(q.along, ...T.LAY) * 10) / 10 }; };
  const rest = g => { if (g.rests || !g.on) return; g.rests = true; touch('finger', { slot: g.slot, key: g.on.key, along: Math.round(g.on.along), press: 60 }); o.says(g.at, msg('tabletop-finger-on', { note: M.noteName(g.on.key) })); };
  const lift = g => { if (g.rests) touch('finger', { slot: g.slot, key: g.on.key, along: Math.round(g.on.along), press: 0 }); g.rests = false; };
  const pluck = (g, q, how) => touch('pluck', { slot: g.slot, key: q.key, along: Math.round(q.along), how });
  const drop = g => { clearTimeout(g.wait); lift(g); if (g.is === 'key') o.press(g.key, false); };
  return {
    /** @returns {boolean} the finger is on a piano, and this has it */
    begin(ev, xy, others) {
      if (ev.button || ev.altKey || others) return false; const hit = under(xy); if (!hit) return false; const { t, q } = hit;
      const g = { ...q, slot: t.slot, from: xy, at: xy, t0: performance.now(), id: 'pn' + (++count) }; hands.set(ev.pointerId, g); ev.preventDefault();
      if (g.is === 'key') { g.vel = Math.round(52 + 62 * (q.how ?? 0.6)); o.press(g.key, true, null, g.vel); }
      else if (g.is === 'string') { g.on = q; g.wait = setTimeout(() => rest(g), RESTS); }
      else if (g.is === 'pedal') { const down = T.value(t, g.key) > 50; run('tabletop.set', { slot: t.slot, key: g.key, value: down ? 0 : 100 }); }
      else o.room.held(true);
      return true;
    },
    has: id => hands.has(id),
    move(ev, xy) {
      const g = hands.get(ev.pointerId); if (!g) return false; g.at = xy; const far = Math.hypot(xy[0] - g.from[0], xy[1] - g.from[1]);
      if (g.is === 'key') { const q = stand.touch(g.slot, xy[0], xy[1]); if (q && q.is === 'key' && q.key !== g.key) { o.press(g.key, false); g.key = q.key; o.press(g.key, true, null, g.vel); } return true; }
      if (g.is === 'string') {
        const q = stand.touch(g.slot, xy[0], xy[1], 'strings'); if (!q) return true;
        if (g.rests) { g.on = q; touch('finger', { slot: g.slot, key: q.key, along: Math.round(q.along), press: 60 }); o.says(xy, msg('tabletop-finger-on', { note: M.noteName(q.key) })); return true; }
        if (far > FAR && !g.moved) { g.moved = true; clearTimeout(g.wait); if (q.key === g.on.key) { rest(g); return true; } }
        if (g.moved && q.key !== g.on.key) { // (each string on the way, as fast as it is passed)
          const now = performance.now(), n = Math.abs(q.key - g.on.key), way = Math.sign(q.key - g.on.key), how = T.clamp(Math.round(34 + 900 * n / Math.max(12, now - (g.last || now - 60))), 25, 95); g.last = now;
          for (let i = 0; i < n; ++i) pluck(g, { key: g.on.key + way * i, along: q.along }, how); g.on = q; o.says(xy, M.noteName(q.key));
        }
        return true;
      }
      if (g.is === 'pedal' || (far < FAR && !g.moved)) return true; g.moved = true; P.dragging = true; const p = place(g, xy), t = T.at(o.table(), g.slot);
      if (g.is === 'tray') {
        if (!p) { o.says(xy, msg('tabletop-lays-' + g.what)); return true; }
        if (run('tabletop.lay', { slot: g.slot, what: g.what, ...p }, g.id) === false) { hands.delete(ev.pointerId); return true; }
        g.is = 'lies'; g.one = T.at(o.table(), g.slot).lies.length - 1; g.on = p; picked = g.one; o.says(xy, words(g.what, p.key)); return true;
      }
      const it = t.lies[g.one]; if (!it) return true; g.off = !p; o.says(xy, p ? words(it[0], p.key) : msg('tabletop-lift'));
      if (p && (!g.on || g.on.key !== p.key || Math.abs(g.on.along - p.along) > 0.4)) { g.on = p; picked = g.one; run('tabletop.carry', { slot: g.slot, one: g.one, ...p }, g.id); }
      return true;
    },
    end(ev) {
      const g = hands.get(ev.pointerId); if (!g) return false; hands.delete(ev.pointerId); drop(g);
      if (g.is === 'string' && !g.moved && ev.type === 'pointerup' && performance.now() - g.t0 < RESTS) pluck(g, g.on, 62);
      if (g.is === 'lies' && g.off && ev.type === 'pointerup') run('tabletop.lift', { slot: g.slot, one: g.one }, g.id);
      if ((g.is === 'tray' || g.is === 'lies') && !g.moved && ev.type === 'pointerup') { if (g.is === 'lies') picked = g.one; o.says(g.at, g.is === 'lies' ? words(T.at(o.table(), g.slot).lies[g.one][0], T.at(o.table(), g.slot).lies[g.one][1]) : msg('tabletop-lays-' + g.what + '-tip')); o.linger(); o.choose('g' + g.slot); }
      else if (!hands.size) o.hush();
      if (!hands.size) { P.dragging = false; o.room.held(false); o.paint(); } return true;
    },
    /** all fingers off */ off() { for (const g of hands.values()) drop(g); hands.clear(); },
    /** what lies on the strings of a piano, for its panel: each by name, and the one in hand with where it is */
    set(t, { btn, set, byDrag }) {
      const list = t.lies, one = Math.min(picked, list.length - 1), it = list[one], k = T.kind(t.kind);
      const lay = at => P.menu(at, k.lays.map(what => ({ label: msg('tabletop-lays-' + what), note: msg('tabletop-lays-' + what + '-tip'), go: () => { const free = [60, 48, 55, 67, 63, 52, 72, 43, 58, 75, 40, 70].find(n => !list.some(q => Math.abs(q[1] - n) < 2)) ?? 60; picked = list.length; run('tabletop.lay', { slot: t.slot, what, key: free, along: 34 }); } })), { label: msg('tabletop-lay') });
      const e = set(msg('tabletop-on-strings'), ...list.map((q, i) => btn(words(q[0], q[1]), null, () => { picked = i; o.paint(); }, { on: i === one, k: 'lies' + i })),
        btn(msg('tabletop-lay'), 'plus', lay, { menu: true, k: 'lay', off: list.length >= T.LAID }),
        it ? byDrag(msg('tabletop-lies-string'), it[1], ...T.KEYS, v => M.noteName(Math.round(v)), (key, g) => run('tabletop.carry', { slot: t.slot, one, key }, g), { def: 60 }) : null,
        it ? byDrag(msg('tabletop-lies-along'), it[2], ...T.LAY, v => root.S88Units.percent(v), (along, g) => run('tabletop.carry', { slot: t.slot, one, along }, g), { def: 34, about: msg('tabletop-lies-along-tip') }) : null,
        it ? btn(msg('tabletop-lift'), 'bin', () => run('tabletop.lift', { slot: t.slot, one }), { k: 'lift' }) : null,
        list.length > 1 ? btn(msg('tabletop-lift-all'), null, () => run('tabletop.lift', { slot: t.slot }), { k: 'liftAll' }) : null);
      e.classList.add('tb-lies'); return e;
    },
  };
}
root.S88TablePiano = { make };
})(window);
