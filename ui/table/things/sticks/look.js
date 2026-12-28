// The sticks as they are drawn: a post on a gear with a yoke on it, a wheel at each shoulder, and in each a stick that is held a third of the
// way along, as it is in a hand. A third arm hangs lower and has a hook for the lever of the wires. Where each bead is the engine tells (Sticks.h).
(function () {
'use strict';
const HIGH = 92, APART = 9, LONG = 40.6, HELD = 11, W = window.S88Works, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PROFILE = [[0.001, 0], [0.55, 0.15], [0.7, 0.6], [0.7, 27], [0.62, 31], [0.38, 37.6], [0.3, 38.6], [0.46, 39.2], [0.5, 39.8], [0.36, 40.4], [0.001, LONG]];
// The renderer extrapolates a moving bead between engine reports. Stop the
// drawn stroke at the skin even if the next report (the rebound) is late.
// The hoop is 5.5 mm proud. Allow for the taper as the shaft crosses it.
function stopAtHead(tip, hold, head) {
  if (!head || tip[1] > head[1] + 2) return;
  const r = Math.hypot(tip[0] - head[0], tip[2] - head[2]);
  if (r > 19.2) return;
  const run = Math.hypot(tip[0] - hold[0], tip[2] - hold[2]);
  // The last 0.7 cm allows for the widest part of the shaft.
  const edge = Math.max(0, 17.9 - r - .7);
  const slope = Math.max(0, hold[1] - head[1] - 1.3) / Math.max(1, run);
  const hoop = .55 + (edge < 3 ? .5 : .7) - edge * slope;
  // The engine tracks the centre of the bead. The mesh starts at the
  // butt, so find the actual lowest point at this angle to seat the tip.
  const lift = clamp((tip[1] - head[1] - .55) / (2 - .55), 0, 1);
  let rise = Math.max(0, hoop, tip[1] - head[1]);
  for (let pass = 0; pass < 3; ++pass) {
    const dy = hold[1] - head[1] - rise, length = Math.hypot(run, dy);
    let skin = 0;
    for (const [radius, along] of PROFILE) skin = Math.max(skin, (radius * run - (LONG - along) * dy) / length);
    rise = Math.max(hoop, skin + (2 - skin) * lift);
  }
  tip[1] = head[1] + rise;
}
S88TableLook('sticks', {
  ends: { out: [[2.2, 24, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    return {
      ...W.shapes(K), ...W.player(K), tower: K.tower(1.2, 88), yoke: K.join([K.box(3, 2.2, 21, 0.5), K.at(3, HIGH - 2, 0)], [K.box(5, 2, 2.6, 0.4), K.at(1, HIGH - 3, 0)], [K.box(2.4, 6, 2.4, 0.4), K.at(0, HIGH - 6, 0)]),
      // a stick of the usual kind, its butt at 0 and its bead at the end
      stick: K.lathe(PROFILE, 18),
      grip: K.join([K.box(2.2, 2.6, 2.2, 0.5), K.at()], [K.lathe([[0.001, -1.5], [0.5, -1.5], [0.5, 1.5], [0.001, 1.5]], 14), K.roll(Math.PI / 2)]), hook2: K.join([K.box(3, 0.7, 0.7, 0.2), K.at(1.2, 0, 0)], [K.box(0.7, 2.2, 0.7, 0.2), K.at(2.6, 0.8, 0)]),
    };
  },
  more: W.more,
  draw(P, t) {
    const k = t.keep, H = 5 + 17 * t.v('HEIGHT') / 100;
    P.part('tower', 'springSteel'); P.part('yoke', 'iron'); const gone = W.drive(P, t, [2.4, HIGH - 8]); P.in({ x: 2.4, y: HIGH - 8, z: -3.9 }, () => P.part('works', 'brass', null, { z: 1.4 }));
    // Sticks.h sends the reached drum centre in the player's own frame.
    const head = t.told[5] >= 0 && W.place(t, 16);
    for (const h of [0, 1]) {
      // its bead is a body of the engine's, and the stick lies between that and the hand
      const s = h ? 1 : -1, ago = t.still ? 9 : t.told[8 + h] ?? 9, how = W.far(t, h * 8 + 6), bead = t.body(h), tip = bead ? [bead.x, bead.y, bead.z] : [36, 75.8 + H, s * 3];
      const hold = [6.5, HIGH + 2, s * APART + 2*t.eased(11)];
      if (bead) stopAtHead(tip, hold, head);
      const d = tip.map((v, i) => v - hold[i]), n = Math.hypot(...d), dir = d.map(v => v / n), butt = tip.map((v, i) => v - dir[i] * LONG), at = tip.map((v, i) => v - dir[i] * Math.min(LONG - 2, Math.max(LONG - HELD, 1))), lift = clamp(tip[1] - 75.8, 0, 22);
      W.beam(P, 'stick', 'beech', null, butt, butt.map((v, i) => v + dir[i])); P.in({ x: at[0], y: at[1], z: at[2], tip: Math.atan2(dir[1], Math.hypot(dir[0], dir[2])) }, () => P.part('grip', 'rubber', null));
      const e = W.limb(P, [3, HIGH, s * APART * 1.05], at, 13, [-0.4, 1, 0], 1.1); void e; P.part('disc', 'brass', null, { x: 3, y: HIGH, z: s * (APART + 1.4), tip: gone * (h ? 1 : -1) * 0.3 + lift * 0.12, size: [3.2, 3.2, 1] });
      P.in({ x: 3, y: HIGH, z: s * (APART + 2.2), tip: lift * 0.12 }, () => P.part('pin', 'springSteel', null, { x: 2.3 }));
      if (ago < 0.3) P.light(tip[0], tip[1] + 2, tip[2], 9, 'sound', 0.5 * clamp(how, 0, 1) * (1 - ago / 0.3));
    }
    // the weight that says how high, the clamp that says how hard they are held
    P.part('ball', 'enamel', 'blue', { x: 4.6, y: HIGH - 13 + H * 0.4, z: 2.6, size: [1.2, 1.2, 1.2] }); P.part('pole', 'springSteel', null, { x: 4.6, y: HIGH - 13, z: 2.6, size: [0.5, 11, 0.5] }); P.part('nut', 'enamel', 'blue', { x: 3, y: HIGH + 1.4, turn: t.v('PRESS') * 0.06, size: [0.9, 0.8, 0.9] });
    // the third arm
    const to = W.place(t, 22), off = !t.still && t.told[10] > 0.5; k.off = (k.off || 0) + ((off ? 1 : 0) - (k.off || 0)) * Math.min(1, t.dt * 22);
    const hand = to && Math.hypot(to[0], to[2]) > 4 ? [to[0] - 1, to[1] + 1.5 - 4 * k.off, to[2]] : [14, 66 - 4 * k.off, 8], root = [1, 74, hand[2] > 0 ? 1.8 : -1.8];
    P.part('disc', 'iron', null, { x: 1, y: 74, z: root[2], size: [2, 2, 1.6] }); W.limb(P, root, hand, Math.max(30, Math.hypot(...hand.map((v, i) => v - root[i])) + 3), [0, 1, 0], 0.9); W.ball(P, t.v('LEVER') > 0 ? 'enamel' : 'enamel', 'blue', hand, 0.95);
  },
  grips(t) {
    const H = 5 + 17 * t.v('HEIGHT') / 100, to = W.place(t, 22), hand = to && Math.hypot(to[0], to[2]) > 4 ? [to[0] - 1, to[1] + 1.5, to[2]] : [14, 66, 8];
    return [{ dial: 'HEIGHT', at: [4.6, HIGH - 13 + H * 0.4, 2.6], by: [0, 14, 0], r: 24 }, { dial: 'PRESS', at: [3, HIGH + 1.4, 0], by: [0, 0, 12], r: 22 }, { dial: 'LEVER', at: hand, by: [0, -12, 0], r: 22 }];
  },
});
})();
