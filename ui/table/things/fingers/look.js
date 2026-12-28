// The fingers as they are drawn: a post on a gear, a head with ten shoulders, and from each a rod of two bars with a pad of cork. Where each finger is, and how far
// it is down, the engine tells (Fingers.h).
(function () {
'use strict';
const HIGH = 100, TEN = 10, W = window.S88Works, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
S88TableLook('fingers', {
  ends: { out: [[2.2, 24, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    return {
      ...W.shapes(K), ...W.player(K), tower: K.tower(1.2, 95), head: K.join([K.box(3.6, 3, 21, 0.6), K.at(3, HIGH - 1, 0)], [K.box(4, 4, 4, 0.5), K.at(1, HIGH - 3, 0)], [K.box(1.4, 1.2, 21, 0.3), K.at(5, HIGH + 1.4, 0)]), cam: K.join([K.plate(a => 1.05 + 0.4 * Math.max(0, Math.cos(a)), 0, -0.45, 0.45, 48), K.roll(Math.PI / 2)]),
      pad: K.lathe([[0.001, 0], [0.62, 0.02], [0.7, 0.2], [0.7, 0.75], [0.001, 0.8]], 22), cupped: K.lathe([[0.001, 0.75], [0.8, 0.75], [0.8, 1.1], [0.35, 1.5], [0.3, 3], [0.001, 3]], 22),
    };
  },
  more: W.more,
  draw(P, t) {
    P.part('tower', 'springSteel'); P.part('head', 'iron'); const gone = W.drive(P, t, [2.4, HIGH - 6]); P.part('works', 'brass', null, { x: 2.4, y: HIGH - 6, z: -2.7 });
    const all = Array.from({ length: TEN }, (_, i) => { const at = W.place(t, 6 + i * 8); return { i, at: at || [30, 80, 3 * (i - 4.5)], in: (t.more(12 + i * 8) || 0) / 200, on: !!t.more(13 + i * 8) }; });
    // (those that lie farther to a side have the shoulders on that side, so that no two rods cross)
    const row = [...all].sort((a, b) => a.at[2] - b.at[2] || a.i - b.i), k = t.keep; k.p ||= {};
    row.forEach((f, n) => {
      const s = [5, HIGH + 1.4, 2.05 * (n - 4.5) + 2*t.eased(11)], down = f.at[1] < 80 && Math.hypot(f.at[0], f.at[2]) > 38 && f.at[1] > 70, q = k.p[f.i] ||= [...f.at, s[2]]; for (let j = 0; j < 3; ++j) q[j] += (f.at[j] - q[j]) * Math.min(1, t.dt * 45 + (t.still ? 1 : 0)); q[3] += (s[2] - q[3]) * Math.min(1, t.dt * 12 + (t.still ? 1 : 0)); s[2] = q[3];
      // a key is pressed from over it, a string and a hole from before them
      const lift = (1 - f.in) * (f.on ? 1.4 : 3.4), d = [q[0] - s[0], 0, q[2] - s[2]], l = Math.hypot(...d) || 1, way = down ? [0, 1, 0] : [-d[0] / l, 0.12, -d[2] / l], tip = [0, 1, 2].map(j => q[j] + way[j] * lift), wrist = tip.map((v, j) => v + way[j] * 3), far = Math.hypot(...wrist.map((v, j) => v - s[j]));
      W.limb(P, s, wrist, Math.max(far + 1.5, 34 + 1.2 * n), [0, 1, 0], 0.72); W.ball(P, 'brass', null, wrist, 0.5);
      P.in({ x: tip[0], y: tip[1], z: tip[2], tip: Math.atan2(-way[0], way[1]) }, () => { const roll = Math.atan2(way[2], Math.hypot(way[0], way[1])); P.part('pad', 'cork', null, { roll }); P.part('cupped', 'brass', null, { roll }); });
      P.part('cam', 'brass', null, { x: 5, y: HIGH + 3, z: s[2], tip: (f.in - 1) * 2.6, size: [1, 1, 0.9] });
      if (f.in > 0.5 && !t.still) P.light(tip[0], tip[1], tip[2], 5, 'sound', 0.25 * f.in);
    });
    void gone; P.part('nut', 'enamel', 'blue', { x: 1, y: HIGH + 0.6, turn: t.v('HARD') * 0.06, size: [1, 1, 1] });
  },
  grips() { return [{ dial: 'HARD', at: [1, HIGH + 0.8, 0], by: [0, 12, 0], r: 24 }]; },
});
})();
