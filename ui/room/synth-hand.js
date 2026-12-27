// A HAND AT A SYNTH IN THE ROOM (docs/ROOM-SYNTHS.md). ui/table/page.js asks here first, as it asks the hand at a piano.
//   a knob, a slider    drawn up or down (a slider the way it lies): track.knob, one step to undo for one gesture, as on the rack's page
//   a switch, a choice  a tap
//   a key               played while it is held, the harder the nearer to its edge; a finger that slides goes from key to key
//   anything else       a button, a step, a program, a wheel, a light on a display: the page's own hand has it (ui/room/synth-live.js)
// Only when it is near enough for a finger to mean one of them; further off the synth is one thing, to be carried. Defines window.S88RoomHand.
(function (/** @type {any} */ root) {
'use strict';
const LONG = 170, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); // px from one end of a knob to the other
const SOLID = new Set(['knob', 'fader', 'lever', 'slide', 'paddle']);
function make(o) {
  const { S88C: C, S88Tabletop: T, S88RoomSynth: Y, S88RoomLive: L } = root, { stand, room, run } = o, M = root.S88, hands = new Map(); let count = 0, pressed = [0, -1];
  const synths = () => (o.table()?.things || []).filter(t => t.kind === 'synth'), trackOf = slot => T.stands.at(M.song, slot)[0];
  /** what a point of the picture is on, of whichever synth: { t, q: { part or key, at: [x, y] on its page, px } } */
  const under = (xy, touch) => {
    let best = null, d = 1e9; for (const t of synths()) { const q = Y.under(t.slot, stand.line(t.slot, xy[0], xy[1]), touch, room.state.unit); if (q && q.far < d) { d = q.far; best = { t, q }; } }
    return best;
  };
  /** is something else before it, a microphone or another instrument? */
  const hidden = (xy, slot, d) => { const got = room.pick(xy[0], xy[1], 3); if (!got || got.id === 'g' + slot) return false; if (got.id[0] === 'm') return true; if (got.id[0] !== 'g') return false; const k = +got.id.slice(1), e = stand.eye(k); return !!e && Math.hypot(...e) < d && stand.sees(k, xy[0], xy[1]); };
  const paramOf = (slot, e) => { const t = trackOf(slot), v = Y.values(t); return v && v.of.get(e.node + '|' + e.param); };
  const say = (xy, p, v) => o.says(xy, p.label + ' ' + (p.names && p.names[Math.round(v - p.min)] || Math.round(v * (Math.abs(v) < 10 ? 100 : 10)) / (Math.abs(v) < 10 ? 100 : 10) + (p.unit ? ' ' + p.unit : '')));
  const strike = (g, n, how) => { const t = trackOf(g.slot); if (t == null) return; quiet(g); const live = !!M.transport?.rec; if (M.start) M.start(); M[live ? 'liveNoteOn' : 'noteOn'](t, n, how); g.note = { t, n, live }; Y.finger(g.slot, n, true); };
  const quiet = g => { const n = g.note; if (n) M[n.live ? 'liveNoteOff' : 'noteOff'](n.t, n.n); if (n) Y.finger(g.slot, n.n, false); g.note = null; };
  const hard = q => Math.round(clamp(48 + 74 * q.deep, 30, 122));
  const put = (g, v) => { const p = g.p; v = clamp(v, p.min, p.max); if (p.names || p.step && p.step >= 1) v = Math.round(v); if (v === g.value) return; g.value = v; run('track.knob', { t: trackOf(g.slot), key: p.key, value: v }, g.id); };
  return {
    begin(ev, xy, others) {
      if (ev.button || ev.altKey || others) return false; const touch = ev.pointerType === 'touch', hit = under(xy, touch); if (!hit || hidden(xy, hit.t.slot, hit.q.far)) return false;
      const { t, q } = hit, g = { slot: t.slot, q, from: xy, at: xy, id: 'sy' + (++count) + Math.round(performance.now()) };
      if (q.key) { strike(g, q.key.note, hard(q.key)); o.says(xy, q.key.name); }
      else {
        const e = q.part && SOLID.has(q.part.is) && q.part.node != null ? q.part : null; g.p = e && paramOf(t.slot, e); if (g.p) { g.e = e; g.value = g.p.value; g.start = root.S88RoomPanel.along(g.p.value, g.p); if (e.is !== 'knob' && e.is !== 'fader') g.tap = true; }
        else { g.press = L.press(t.slot, q.at[0], q.at[1], touch); if (!g.press) return false; }
        if (g.p) say(xy, g.p, g.value); else if (g.press.name) o.says(xy, g.press.name);
      }
      hands.set(ev.pointerId, g); ev.preventDefault(); if (!g.q.key) { room.held(true); root.S88Plain.dragging = true; } if (o.table().chosen !== g.slot) run('tabletop.choose', { slot: g.slot }); return true;
    },
    has: id => hands.has(id), over: xy => { const h = under(xy, false); return !!h && !!(h.q.key || h.q.part && h.q.part.is !== 'jack' && h.q.part.is !== 'lamp'); },
    move(ev, xy) {
      const g = hands.get(ev.pointerId); if (!g) return false; g.at = xy; if (far(xy, g.from) > 4) g.moved = true;
      if (g.q.key) { const h = under(xy, false), k = h && h.t.slot === g.slot && h.q.key; if (k && k.note !== g.note?.n) { strike(g, k.note, hard(k)); o.says(xy, k.name); } else if (!k) quiet(g); return true; }
      if (g.press) { const at = Y.place(g.slot, stand.line(g.slot, xy[0], xy[1])); if (at) g.press.move(at[0], at[1]); if (g.moved && g.press.says()) o.says(xy, g.press.name + ' ' + g.press.says()); return true; }
      if (g.tap || !g.moved) return true; const way = g.e.is === 'fader' && g.e.lies ? xy[0] - g.from[0] : g.from[1] - xy[1], long = g.e.is === 'fader' && !g.e.matrix ? Math.max(40, (g.e.lies ? g.e.to[0] - g.e.from[0] : g.e.from[1] - g.e.to[1]) * g.q.px) : LONG;
      const u = clamp(g.start + way / long * (ev.shiftKey ? 0.2 : 1), 0, 1), p = g.p; put(g, p.curve === 'log' && p.min > 0 ? p.min * (p.max / p.min) ** u : p.min + (p.max - p.min) * u); say(xy, p, g.value); return true;
    },
    end(ev) {
      const g = hands.get(ev.pointerId); if (!g) return false; hands.delete(ev.pointerId); const up = ev.type === 'pointerup'; quiet(g);
      if (g.press) { if (up) g.press.end(); else g.press.cancel(); } else if (g.tap && up && !g.moved) { put(g, g.value > (g.p.min + g.p.max) / 2 ? g.p.min : g.p.max); say(g.at, g.p, g.value); }
      if (!hands.size) { root.S88Plain.dragging = false; room.held(false); o.paint(); } o.linger();
      if (up && !g.moved && !g.q.key) { const now = performance.now(), twice = now - pressed[0] < 330 && pressed[1] === g.slot && g.p && !g.tap; pressed = [now, g.slot]; if (twice && g.p.def != null) put(g, g.p.def); } return true;
    },
    off() { for (const g of hands.values()) { quiet(g); g.press?.cancel(); } hands.clear(); L.stop(); },
  };
}
root.S88RoomHand = { make };
})(window);
