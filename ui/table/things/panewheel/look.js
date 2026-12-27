// The wheel of panes as it is drawn: a disc of coloured glass in brass, over a gear. Through a train of small wheels in its hub it goes round less often than its gear. The glass is drawn by ui/room/optics-gl.js.
(function () {
'use strict';
const O = window.S88RoomOptics, TAU = Math.PI * 2, RAD = Math.PI / 180;
S88TableLook('panewheel', {
  ends: { wheel: [0, 11, 0, 1.6] },
  shapes: K => ({
    foot: K.lathe([[0.001, 0.05], [6, 0], [6, 0.8], [5.2, 1.5], [2, 2.2], [1.1, 3], [1.1, 4.4]], 56), great: K.gear(10, 36 / K.TAU, 4.4, 5.4), wheel: K.lathe([[1.6, 9.6], [1.75, 9.9], [1.5, 10.2], [1.5, 11.8], [1.75, 12.1], [1.6, 12.4], [0.6, 12.5]], 32), pole: K.lathe([[0.6, 0], [0.6, 1]], 20), collar: K.lathe([[0.6, -1.4], [1.2, -1.1], [1.2, 1.1], [0.6, 1.4]], 28), knob: K.lathe([[0.001, -1.5], [0.8, -1.4], [1.15, -0.8], [1.15, 0.8], [0.8, 1.4], [0.001, 1.5]], 28), bar: K.box(1, 1, 1, 0.12),
    rim: K.lathe([[1, -0.5], [1.02, -0.6], [1.035, 0], [1.02, 0.6], [1, 0.5], [0.99, 0], [1, -0.5]], 96), hub: K.lathe([[0.001, -1.5], [0.1, -1.4], [0.14, -0.6], [0.14, 0.6], [0.1, 1.4], [0.03, 2.2], [0.001, 2.3]], 40),
  }),
  draw(P, t) {
    const v = O.dials(t), n = Math.round(v('PANES')), r = v('SIZE'), high = v('HIGH'), first = Math.round(v('GLASS')), thick = v('THICK') / 10, geared = v('GEARED'), [turns, pace] = O.goes(t), a = turns / geared * TAU, one = O.blend(pace / geared * n);
    P.part('foot', 'walnut'); P.part('great', 'brass', null, { turn: t.rim.teeth + turns * TAU }); P.part('wheel', 'brass', null, { turn: turns * TAU }); P.part('pole', 'springSteel', null, { y: 4, size: [1, high - 4, 1] }); P.part('collar', 'enamel', 'blue', { y: Math.min(high - 6, 26) });
    const all = Array.from({ length: n }, (_, i) => O.GLASS[(first + i) % 8]), mean = [0, 1, 2].map(k => Math.exp(all.reduce((s, g) => s + Math.log(g.through[k]), 0) / n));
    P.in({ y: high, turn: a }, () => {
      P.part('rim', 'brass', null, { size: [r, 1.1, r] }); P.part('hub', 'brass', null, { size: [r, 1.1, r] });
      all.forEach((g, i) => { P.part('bar', 'brass', null, { turn: (i + 0.5) / n * TAU, ...{ x: 0 }, size: [0.01, 0.01, 0.01] }); P.in({ turn: (i + 0.5) / n * TAU }, () => P.part('bar', 'brass', null, { x: r * 0.56, size: [r * 0.88, 0.9, Math.max(0.35, r * 0.016)] })); O.put(P, { is: 'pane', shape: 'part', parts: n, lies: true, turn: i / n * TAU, size: [r, thick, r], through: g.through.map((q, k) => q + (mean[k] - q) * one), face: one > 0.5 ? 0 : g.face, deep: thick / 0.4 }); });
    });
  },
});
})();
