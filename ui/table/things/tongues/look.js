// The steel tongues as they are drawn: a blued steel shell of two bowls with eight tongues cut in its top, longest first, and over it
// an arm that a belt turns. A tongue bends down when it is struck, as the engine tells (src/stellate88/table/Tongues.h).
(function () {
'use strict';
const T = Math.PI * 2, MANY = 8, dome = r => 5.2 + 4.8 * Math.sqrt(Math.max(0, 1 - (r / 14.3) ** 2));
S88TableLook('tongues', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'bars', player: 'builtin', selfWhy: 'Built-in belt-driven rotating felt arms and hand mallet',
    wide: 4.5, range: [48, 64], front: [0, 0, 1], up: [0, 1, 0],
    items: [0, 2, 4, 7, 9, 12, 14, 16].map((s, k) => { const a = k / MANY * T; return [48 + s, Math.cos(a) * 8.5, dome(8.5), Math.sin(a) * 8.5, 4.5, 2, 4.5, 2, 0]; }),
  }) : {}),
  ends: { out: [[13.6, 4.6, 0]], wheel: [0, 12.8, 0, 1.6] },
  shapes(K) {
    const rows = Array.from({ length: 22 }, (_, i) => { const r = 14 * (1 - i / 21) + 0.001; return [r, dome(r)]; });
    const out = { shell: K.lathe([[0.001, 0.9], [5, 1], [10.5, 2.4], [13.4, 4.2], [14.3, 5.1], [14.3, 5.5], ...rows], 96), foot: K.lathe([[7, 0], [8.2, 0], [8.2, 1.6], [7, 1.4]], 48),
      spindle: K.lathe([[0.5, 9.8], [0.5, 11.4], [1.75, 11.6], [1.75, 12], [1.5, 12.2], [1.5, 13.2], [1.75, 13.5], [1.75, 13.9], [0.001, 14]], 32),
      arm: K.join([K.box(10.4, 0.36, 0.8, 0.1), K.at(5.2, 11, 0)], [K.box(0.36, 1.4, 0.8, 0.08), K.at(10.2, 10.4, 0)]), finger: K.lathe([[0.001, 0], [0.3, 0.1], [0.42, 0.6], [0.3, 1.2], [0.001, 1.3]], 16),
      mallet: K.join([K.tube([[0, 0, 0], [2.6, 1.8, 0], [7.4, 3.4, 0]], 0.26, 10)]), head: K.lathe([[0.001, -0.9], [0.8, -0.6], [1, 0], [0.8, 0.6], [0.001, 0.9]], 24) };
    for (let k = 0; k < MANY; ++k) {
      const inner = 4 + 0.36 * k, wide = 0.27 - 0.008 * k, far = 12.6; // (the lower the note the longer the tongue)
      out['tongue' + k] = K.sheet((u, v) => { const r = inner + (far - inner) * u, end = Math.min(1, u * 5), w = wide * Math.sqrt(end) * (0.72 + 0.28 * (8 / r)), a = (v - 0.5) * 2 * w; return [Math.cos(a) * r, dome(r) + 0.12, Math.sin(a) * r]; }, 18, 8, 0.16);
      out['cut' + k] = K.sheet((u, v) => { const r = inner - 0.3 + (far - inner + 0.3) * u, end = Math.min(1, u * 5 + 0.08), w = (wide + 0.03) * Math.sqrt(end) * (0.72 + 0.28 * (8 / Math.max(4, r))), a = (v - 0.5) * 2 * w; return [Math.cos(a) * r, dome(r) + 0.02, Math.sin(a) * r]; }, 18, 8, 0.02);
    }
    return out;
  },
  draw(P, t) {
    P.part('foot', 'rubber'); P.part('shell', 'enamel', 'teal', { how: [t.loud] });
    for (let k = 0; k < MANY; ++k) {
      const hit = t.still ? 0 : t.eased(k), a = k / MANY * T;
      P.part('cut' + k, 'flat', [0.012, 0.014, 0.016], { turn: a, glow: 1 }); P.part('tongue' + k, 'springSteel', null, { turn: a, y: 0.04 * hit * Math.sin(t.secs * 70), how: [hit] });
      if (hit > 0.05) P.light(Math.cos(a) * 9, 12, Math.sin(a) * 9, 7, 'sound', hit * 0.25);
    }
    P.part('spindle', 'brass'); const turn = t.told.length ? t.goes(8, 9) * T : 0, SET = [0, 3, 5];
    for (let f = 0; f < t.v('ARMS'); ++f) P.in({ turn: turn + SET[f] / MANY * T }, () => { P.part('arm', 'brass'); P.part('finger', 'damperFelt', 'red', { x: 10.2, y: 8.7 }); });
    // the hand's own mallet, over the tongue it struck last
    let which = Math.min(MANY - 1, t.v('SWEEP') / 100 * MANY), strength = 0;
    for (let i = 0; i < MANY; ++i) { const v = t.told[i] ?? 0; if (v > strength) { which = i; strength = v; } }
    P.in({ turn: which / MANY * T }, () => P.in({ x: 8.5, y: dome(8.5) + .9 + (strength > .01 ? 0 : 2) }, () => { P.part('head', 'damperFelt', 'blue'); P.part('mallet', 'beech'); }));
  },
});
})();
