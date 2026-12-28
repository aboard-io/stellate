// Plain test body for singing robots: a box with a mouth driven by tell[0..9] (SingingBody.h).
(function () {
'use strict';
S88TableLook('singer', {
  front: true,
  ends: { in: [], out: [[11, 68, 0]] },
  shapes(K) {
    return {
      chest: K.box(27, 57, 23, 0.5),
      head: K.box(21, 25, 19, 0.4),
      cavity: K.box(0.4, 5.2, 7.2, 0.08),
      lip: K.box(0.8, 1.4, 8.2, 0.15),
      tongue: K.box(0.6, 1.1, 4.4, 0.12),
      nose: K.box(0.6, 1.2, 3.2, 0.1),
    };
  },
  draw(P, t) {
    const jaw = t.eased(0), lips = t.eased(1), tongue = t.eased(2), nose = t.eased(3), breath = t.eased(4);
    const yaw = t.eased(7), shock = t.eased(8);
    const open = Math.max(0.06, jaw * (1 - 0.72 * lips));
    const swell = 1 + 0.03 * breath;
    P.part('chest', 'walnut', null, { y: 29, size: [1, 1, swell] });
    P.in({ y: 71, turn: yaw, tip: -0.08 * shock }, () => {
      P.part('head', 'brassLacquered', null);
      P.part('cavity', 'dark', 'black', { x: 10.4, y: -3 - open * 1.4, size: [1, open, 1 - 0.3 * lips] });
      P.part('lip', 'enamel', 'cream', { x: 10.55, y: -1.1 - 0.6 * lips, size: [1, 1, 1 - 0.25 * lips] });
      P.part('lip', 'enamel', 'cream', { x: 10.55, y: -3.2 - jaw * 4.2 + 0.8 * lips, size: [1, 1, 1 - 0.25 * lips] });
      if (tongue > 0.08) P.part('tongue', 'enamel', 'red', { x: 10.45 + 0.15 * tongue, y: -3.6 + 1.4 * tongue - jaw * 1.6 });
      P.part('nose', 'springSteel', null, { x: 10.5, y: 3.6 + 0.5 * nose, size: [1, 0.6 + 0.8 * nose, 1] });
      P.light(11.4, -3, 0, 12, 'sound', t.loud * 0.4);
    });
  },
});
})();
