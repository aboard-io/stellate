// The paper as it is drawn: a sheet between two rails on two posts, and close behind it a comb of steel teeth. What sounds comes from in front
// (-x) and drives the sheet on to the teeth. The middle of the sheet is as high as the engine has it (src/stellate88/table/Sheet.h, HIGH).
(function () {
'use strict';
const HIGH = 88, WIDE = 20, TALL = 25, STRIPS = 3, TEETH = 23, COMB = 0.35;
const OF = [['paper', [0.86, 0.84, 0.80]], ['paper', [0.80, 0.77, 0.69]], ['paper', [0.46, 0.33, 0.20]], ['metal', [0.80, 0.81, 0.84]]];
const gap = t => 0.25 + 1.1 * t.at('GAP') / 100;
S88TableLook('paper', {
  ends: { in: [[-1.2, HIGH - TALL / 2 - 2.6, 0]], out: [[2.6, HIGH - TALL / 2 - 2.6, 0]] },
  shapes(K) {
    const lie = K.tip(Math.PI / 2), rail = (y, l) => [K.mul(K.at(0, y, -l / 2), lie)];
    // a strip of the sheet, u down it and v across: its belly is drawn by size, its torn foot is ragged
    const strip = (k, torn) => K.sheet((u, v) => {
      const w = WIDE / STRIPS, rag = torn ? 0.5 * Math.abs(((v * 5 + k * 0.37) % 1) - 0.5) * 2 : 0, y = TALL / 2 - u * (TALL - rag * 2);
      return [torn ? -4.4 * u * u : Math.sin(Math.PI * u) * (0.75 + 0.25 * Math.sin(2.1 * (k + v))), y, (k - 1.5 + v) * w * (torn ? 1 : 1.004)];
    }, 18, 8, 0.04);
    const out = {
      base: K.lathe([[0.001, 0], [9, 0], [9, 1.2], [8.6, 1.8], [2, 2.1], [0.001, 2.1]], 56),
      foot: K.join([K.box(2.2, 1.6, 31, 0.3), K.at(1.6, 2.4, 0)]),
      post: K.join(...[-14.6, 14.6].map(z => [K.lathe([[0.62, 2], [0.62, 104], [0.4, 104.6], [0.001, 104.6]], 20), K.at(1.6, 0, z)])),
      rail: K.join([K.box(1.1, 1.5, 28.4, 0.25), K.at(0, 0, 0)], ...[-14.6, 14.6].map(z => [K.box(2.6, 1.7, 1.7, 0.3), K.at(1.1, 0, z)])),
      spine: K.join([K.box(0.7, 1.6, 27.6, 0.2), K.at(0.6, 0, 0)], ...[-14.6, 14.6].map(z => [K.box(1.5, 1.3, 1.6, 0.25), K.at(1.2, 0, z)])),
      teeth: K.join(...Array.from({ length: TEETH }, (_, i) => [K.box(COMB, 9, 0.5, 0.1), K.at(0.3, -5, (i / (TEETH - 1) - 0.5) * 25.4)])),
      knob: K.lathe([[0.001, 0], [1.3, 0], [1.5, 0.3], [1.5, 1.5], [1.3, 1.8], [0.001, 1.8]], 28),
      stem: K.lathe([[0.32, 0], [0.32, 3.2], [0.001, 3.2]], 14),
    };
    for (let k = 0; k < STRIPS; ++k) { out['strip' + k] = strip(k, false); out['torn' + k] = strip(k, true); }
    return out;
  },
  draw(P, t) {
    const [stuff, colour] = OF[Math.round(t.v('KIND'))] || OF[1], slap = t.still ? 0 : t.eased(0), torn = t.eased(1), moves = t.eased(2), leans = t.eased(3), wet = t.eased(4), slack = 1 - t.at('TAUT') / 100, far = gap(t);
    P.part('base', 'enamel', 'teal'); P.part('foot', 'metal', 'steel'); P.part('post', 'metal', 'steel');
    P.part('rail', 'metal', 'steel', { y: HIGH + TALL / 2 }); P.part('rail', 'metal', 'steel', { y: HIGH - TALL / 2 });
    const swing = slap > 0.004 || moves > 0.01 ? Math.sin(t.secs * 61) * Math.min(1, slap * 3 + moves) : 0, belly = Math.min(far - 0.1, 0.25 + 0.7 * slack + 0.08 * wet + leans * 0.4 + far * 0.6 * swing), damp = colour.map(c => c * (1 - 0.05 * Math.min(6, wet)));
    for (let k = 0; k < STRIPS; ++k) {
      if (torn < (k + 0.6) / STRIPS) P.part('strip' + k, stuff, damp, { y: HIGH, size: [belly, 1, 1] });
      else P.part('torn' + k, stuff, damp, { y: HIGH, size: [0.6 + 0.5 * k + 0.4 * swing, 0.97, 0.97] }); // (it has come off below, and hangs out)
    }
    P.part('spine', 'dark', 'black', { x: far, y: HIGH + 6.4 }); P.part('teeth', 'steel', 'steel', { x: far, y: HIGH + 6 });
    // what a hand turns: how near the comb is, and how tight the sheet
    P.in({ x: far + 0.6, y: HIGH + 6.4, z: 15, tip: Math.PI / 2 }, () => { P.part('stem', 'metal', 'steel'); P.part('knob', 'enamel', 'blue', { y: 2.6, turn: far * 9 }); });
    P.in({ y: HIGH + TALL / 2 + 0.6 }, () => { P.part('stem', 'metal', 'steel'); P.part('knob', 'enamel', 'blue', { y: 1.4 + 1.6 * (1 - slack), turn: slack * 9 }); });
    if (slap > 0.02) P.light(far + 4, HIGH - 3, 0, 16, 'sound', Math.min(1, slap * 2) * 0.12);
  },
  grips(t) {
    return [{ at: [gap(t) + 0.6, HIGH + 6.4, 18.4], dial: 'GAP', by: [0, 0, 8] }, { at: [0, HIGH + TALL / 2 + 3.4, 0], dial: 'TAUT', by: [0, 8, 0] }, { at: [0, HIGH - 3, 0], part: 0, r: 9 }];
  },
});
})();
