// The wheel of picks as it is drawn: a post on a gear, an arm, and at its end a wheel that lies flat, with six picks about it. Where it is and how
// often it has turned the engine tells (Picks.h).
(function () {
'use strict';
const HIGH = 46, RADIUS = 4.6, SIX = 6, W = window.S88Works;
S88TableLook('picks', {
  ends: { out: [[2.2, 24, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    const drop = K.sheet((u, v) => { const a = v * K.TAU, r = u, w = 1.15 * Math.sin(a) * r * (1 - 0.35 * Math.cos(a)); return [RADIUS - 0.6 + 1.35 * (Math.cos(a) * r + 0.2), w, 0.045 * (1 - u)]; }, 8, 40, 0.05);
    return {
      ...W.shapes(K), ...W.player(K), tower: K.tower(1.2, 43), head: K.join([K.box(5, 4.4, 5, 0.6), K.at(2, HIGH + 1, 0)], [K.lathe([[0.001, 0], [2, 0], [2, 1], [0.001, 1]], 28), K.at(3, HIGH + 3.2, 0)]), picks: K.join(...Array.from({ length: SIX }, (_, i) => [drop, K.turn(i / SIX * K.TAU)])),
      wheel: K.join([K.lathe([[0.001, -0.35], [RADIUS - 0.9, -0.35], [RADIUS - 0.7, 0], [RADIUS - 0.9, 0.35], [0.001, 0.35]], 40), K.at()], [K.lathe([[0.001, 0.3], [0.9, 0.3], [0.9, 2.6], [0.001, 2.6]], 20), K.at()]),
    };
  },
  more: W.more,
  draw(P, t) {
    const at = W.place(t, 0) || [27, 36, 0], k = t.keep, turns = t.told[8] || 0; if (k.n !== turns) { if (k.n != null) k.go = 0; k.n = turns; } k.go = Math.min(1, (k.go ?? 1) + t.dt * 14);
    const d = Math.hypot(at[0], at[2]) || 1, u = [at[0] / d, 0, at[2] / d], hub = [at[0] - u[0] * (RADIUS + 0.35), at[1], at[2] - u[2] * (RADIUS + 0.35)], a = Math.atan2(-u[2], u[0]);
    P.part('tower', 'springSteel'); P.part('head', 'iron'); W.drive(P, t, [2.4, HIGH]);
    W.limb(P, [3, HIGH + 5, 2*t.eased(11)], [hub[0], hub[1] + 3, hub[2]], 40, [0, 1, 0], 1.1); W.ball(P, 'brass', null, [hub[0], hub[1] + 3, hub[2]], 1);
    P.in({ x: hub[0], y: hub[1], z: hub[2], turn: a + (turns + (1 - (1 - k.go) ** 2) - 1) * Math.PI * 2 / SIX + Math.PI / SIX }, () => { P.part('wheel', 'brass'); P.part('picks', 'nylon', [0.55, 0.16, 0.05]); });
    P.part('nut', 'enamel', 'blue', { x: 3, y: HIGH + 5.6, turn: t.v('HARD') * 0.06, size: [1, 1, 1] });
    const ago = t.told[3] ?? 9; if (ago < 0.3) P.light(at[0], at[1], at[2], 6, 'sound', 0.4 * (1 - ago / 0.3));
  },
  grips() { return [{ dial: 'HARD', at: [3, HIGH + 5.8, 0], by: [0, 12, 0], r: 24 }]; },
});
})();
