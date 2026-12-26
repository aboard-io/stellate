// The peg wheel as it is drawn: a brass gear lying flat, a beech ring on it with a hole for every step, blued pegs in the holes,
// and a hammer hinged beyond what it strikes, whose nose lies on the ring. Sizes are thing.spl's: the ring is 6 cm high, what
// is struck stands 8.2 cm beyond the rim and 9.4 high, the hinge 17.4. How the hammer stands is worked out from the wheel and
// its pegs by the engine's own rule (src/stellate88/table/Pegwheel.h), so it lands when it is heard.
(function () {
'use strict';
const TOP = 6, HEAD = 9.4, OUT = 8.2, HINGE = 17.4, PIVOT = 12.4, REST = 8, GEARS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1, 1.5, 2];
const CLIFF = 0.12, RAMP = 0.8;
const rise = high => 0.5 + 1.5 * high / 100;                       // cm a peg lifts the nose
const ring = r => Math.max(1.4, r - 1.35);                         // where the holes are
/** where a peg stands: a little off its step when the wheel is worn, as src/stellate88/table/Pins.h has it */
const stands = (t, step) => {
  const worn = t.v('WORN') / 100, loose = Math.min(1, worn * 8), n = t.rim.steps, back = t.rim.pace < -0.01; if (!loose) return step; let gap = n;
  for (const [o] of t.pins) if (o < n && o !== step) { const d = (((back ? o - step : step - o) % n) + n) % n; gap = Math.min(gap, d || n); }
  return step + (worn * worn * 0.24 + loose * 0.05) * t.dice(Math.floor(Math.fround(step) * 100) + 977) - 0.03 * loose * Math.exp(-Math.max(0, gap - 1));
};
/** how high the nose is over the ring: up the next peg's ramp, off its cliff, and a small bounce */
const nose = t => {
  const n = t.rim.steps, at = t.rim.at * GEARS[t.v('GEAR')], back = t.rim.pace < -0.01; let up = 0;
  for (const [step, high] of t.pins) {
    if (step >= n) continue; const place = stands(t, step), h = rise(high);
    const to = (((back ? at - place : place - at) % n) + n) % n, past = n - to;
    if (to < RAMP) up = Math.max(up, to > CLIFF ? h * (RAMP - to) / (RAMP - CLIFF) : h * (1 - ((CLIFF - to) / CLIFF) ** 2));
    if (past < 0.45) up = Math.max(up, 0.17 * h * Math.sin(Math.PI * past / 0.45));
  }
  return up;
};
S88TableLook('pegwheel', {
  ring: r => [ring(r), TOP], gears: GEARS,
  ends: { out: [[20, 2.2, 0]], wheel: [0, 15, 0, 1.6] },
  shapes(K) {
    const T = K.TAU, drum = (r, low, high) => K.join([K.lathe([[r - 0.4, low + 0.4], [r, low + 0.4], [r, high - 0.5], [r - 0.4, high - 0.5]], 56)]);
    const iron = (r, low, high, n) => { const rod = K.lathe([[0.13, low + 0.6], [0.13, high]], 8), lug = K.box(0.5, Math.min(1.8, (high - low) * 0.4), 0.7, 0.12); return K.join([K.lathe([[r - 0.1, high - 1.1], [r + 0.32, high - 1.05], [r + 0.32, high], [r + 0.16, high + 0.16], [r - 0.12, high + 0.12]], 56)], [K.lathe([[r - 0.1, low], [r + 0.3, low + 0.05], [r + 0.3, low + 0.9], [r - 0.1, low + 0.95]], 56)], ...Array.from({ length: n }, (_, i) => [rod, K.mul(K.turn((i + 0.5) / n * T), K.at(r + 0.42, 0, 0))]), ...Array.from({ length: n }, (_, i) => [lug, K.mul(K.turn((i + 0.5) / n * T), K.at(r + 0.2, (low + high) / 2, 0))])); };
    const skin = (r, y) => K.lathe([[r + 0.02, y - 0.35], [r - 0.12, y - 0.04], [r * 0.75, y], [r * 0.4, y], [0.001, y]], 56);
    const legs = (r, h) => K.join(...[0, 1, 2].map(i => [K.lathe([[0.28, 0], [0.28, h]], 10), K.mul(K.turn((i + 0.25) / 3 * T), K.at(r, 0, 0))]));
    const post = h => K.join([K.lathe([[4.4, 0], [4.4, 0.5], [4, 0.9], [0.8, 1.3], [0.42, 1.9], [0.42, h], [0.001, h]], 40)]);
    const cymbal = (r, y, up) => K.lathe([[0.3, y + up * 1.05], [1.2, y + up * 0.95], [1.9, y + up * 0.42], [r * 0.7, y + up * 0.2], [r, y], [r * 0.7, y + up * 0.2 - 0.09], [1.9, y + up * 0.42 - 0.09], [1.2, y + up * 0.95 - 0.09], [0.3, y + up * 1.05 - 0.09]], 64);
    /** a hand cut from a board: palm, four fingers, a thumb */
    const hand = K.join([K.box(4.4, 0.8, 4, 0.3), K.at(-1.2, 0, 0)], ...[-1.45, -0.48, 0.48, 1.45].map((z, i) => [K.box([3.3, 4, 3.8, 3][i], 0.8, 0.82, 0.32), K.at([2.3, 2.6, 2.5, 2.1][i], 0, z)]), [K.box(2.6, 0.8, 0.9, 0.32), K.mul(K.at(-0.4, 0, 2.5), K.turn(0.7))]);
    const can = K.lathe([[3.4, 0.05], [3.65, 0], [3.7, 0.25], ...Array.from({ length: 21 }, (_, i) => [3.52 + 0.06 * Math.cos(i * 1.57), 0.4 + i * 0.41]), [3.7, 8.95], [3.72, 9.3], [3.5, 9.4], [3.45, 9.15], [0.001, 9.12]], 64);
    const jingle = K.join(...Array.from({ length: 7 }, (_, i) => [K.join([K.lathe([[0.001, -0.18], [1.05, -0.12], [1.05, -0.04], [0.001, -0.08]], 20)], [K.lathe([[0.001, 0.12], [1.05, 0.04], [1.05, 0.12], [0.001, 0.2]], 20)]), K.mul(K.turn((i + 0.5) / 7 * T), K.at(5.35, 8.2, 0))]));
    // a peg: a ramp the nose rides up, and a cliff. One for each way round
    const peg = s => { const m = K.sheet((u, v) => [(v - 0.5) * 0.95, Math.max(0.02, Math.min(1, u * 1.35)), s * (2.35 * (1 - u) - 0.1)], 12, 2, 0.02), side = z => K.sheet((u, v) => [z, v * Math.max(0.02, Math.min(1, u * 1.35)), s * (2.35 * (1 - u) - 0.1)], 12, 2, 0.02), face = K.sheet((u, v) => [(u - 0.5) * 0.95, v, -s * 0.1], 2, 2, 0.02); return K.join([m], [side(0.475)], [side(-0.475)], [face]); };
    return {
      foot: K.lathe([[0.001, 0.05], [3.4, 0], [3.4, 0.7], [2.6, 1.3], [1.2, 2], [0.8, 3], [0.8, 4.4]], 48),
      spindle: K.lathe([[0.5, 4], [0.5, 13.4], [1.75, 13.6], [1.75, 14.1], [1.5, 14.4], [1.5, 15.2], [1.75, 15.5], [1.75, 16], [0.4, 16.2], [0.4, 16.8], [0.001, 16.9]], 32),
      pegA: peg(1), pegB: peg(-1),
      hinge: K.join([K.box(2.4, 1, 4, 0.2), K.at(0, 0.5, 0)], [K.box(1.4, 12.4, 0.55, 0.14), K.at(0, 6.6, 1.2)], [K.box(1.4, 12.4, 0.55, 0.14), K.at(0, 6.6, -1.2)], [K.lathe([[0.26, -1.7], [0.26, 1.7], [0.001, 1.72]], 14), K.mul(K.at(0, PIVOT, 0), K.roll(Math.PI / 2))]),
      arm: K.box(1, 0.62, 0.9, 0.05), head: K.join([K.lathe([[0.001, 0], [0.85, 0.02], [1, 0.2], [1, 1.5], [0.7, 1.7], [0.35, 1.8], [0.35, 3.1], [0.001, 3.1]], 28)]), mallet: K.lathe([[0.001, 0], [0.9, 0.04], [1.6, 0.35], [1.8, 1.1], [1.6, 1.8], [0.8, 2.1], [0.35, 2.2], [0.35, 3.1], [0.001, 3.1]], 32),
      nose: K.join([K.lathe([[0.001, 0], [0.32, 0.12], [0.42, 0.42], [0.42, 1.3], [0.001, 1.32]], 16)]),
      stud: K.lathe([[0.3, 0], [0.3, 0.08], [0.2, 0.16], [0.001, 0.18]], 14),
      bigShell: drum(6.9, 0.2, 9.1), bigIron: iron(6.9, 0, 9.1, 8), bigSkin: skin(6.95, 9.2),
      snareShell: drum(6.1, 4, 9.1), snareIron: K.join([iron(6.1, 3.8, 9.1, 8)], [legs(5.4, 4.2)]), snareSkin: skin(6.15, 9.2),
      smallShell: drum(5, 2.6, 9.1), smallIron: K.join([iron(5, 2.4, 9.1, 6)], [legs(4.4, 2.8)]), smallSkin: skin(5.05, 9.2),
      palm: hand, stand: post(8.3), rod: post(9.2),
      hat: K.join([cymbal(5.9, 8.85, 1)], [cymbal(5.9, 8.75, -1)]), plates: K.join([cymbal(6.6, 8.9, 1)], [cymbal(6.6, 8.1, -1)]),
      block: K.join([K.box(8.6, 1.1, 2.28, 0.3), K.at(0, 8.8, -1.26)], [K.box(8.6, 1.9, 2.28, 0.3), K.at(0, 8.4, 1.26)], [K.box(8.6, 1.3, 4.8, 0.35), K.at(0, 6.65, 0)], [K.box(2.2, 1, 4.8, 0.1), K.at(-3.1, 7.6, 0)]),
      can, bell: K.lathe([[4.5, 4.6], [4.6, 4.75], [4.1, 5.4], [3.7, 6.8], [3.3, 8.2], [2.3, 9.1], [0.9, 9.38], [0.001, 9.4]], 56),
      bar: K.join([K.box(12, 0.75, 3.6, 0.2), K.at(0, 9, 0)], [K.box(11.6, 0.5, 2.6, 0.24), K.at(0, 9.12, 0)]), box: K.join([K.box(12.6, 7, 5, 0.3), K.at(0, 3.7, 0)], [K.box(0.6, 1.3, 4, 0.2), K.at(-3.6, 7.9, 0)], [K.box(0.6, 1.3, 4, 0.2), K.at(3.6, 7.9, 0)]),
      gourd: K.join([K.lathe([[0.001, -4.6], [1.4, -4.4], [2.2, -3.4], [2.35, 0], [2.2, 3.4], [1.4, 4.4], [0.001, 4.6]], 40), K.mul(K.at(0, 7, 0), K.roll(Math.PI / 2))]),
      cradle: K.join([K.box(5, 0.8, 5, 0.3), K.at(0, 0.4, 0)], [K.box(0.7, 5.4, 0.7, 0.15), K.at(0, 3.2, 2.2)], [K.box(0.7, 5.4, 0.7, 0.15), K.at(0, 3.2, -2.2)]),
      hoop: K.join([K.lathe([[5, 7.1], [5.4, 7.1], [5.4, 9.3], [5, 9.3]], 56)], [K.box(10.4, 1, 0.9, 0.2), K.at(0, 7.6, 0)]), jingle,
    };
  },
  more(K, name) {
    const n = +name.slice(4), r = n * 3.6 / K.TAU, p = ring(r);
    if (name.startsWith('gear')) return K.gear(n, r, 4.4, 5.3);
    if (name.startsWith('ring')) return K.plate(() => Math.max(1.9, r - 0.4), r > 4.4 ? r - 2.4 : 0, 5.32, TOP, 96);
    if (name.startsWith('hole')) return K.join(...Array.from({ length: n }, (_, i) => [K.lathe([[0.34, 0.012], [0.001, 0.012]], 12), K.mul(K.turn(i / n * K.TAU), K.at(p, TOP, 0))]));
    if (name.startsWith('beat')) return K.join(...Array.from({ length: Math.ceil(n / 4) }, (_, i) => [i ? K.lathe([[0.17, 0.012], [0.13, 0.05], [0.001, 0.05]], 12) : K.box(0.24, 0.06, 0.24, 0.02), K.mul(K.turn(i * 4 / n * K.TAU), K.at(p - 0.72, TOP + (i ? 0 : 0.02), 0))]));
    return null;
  },
  draw(P, t) {
    const T = Math.PI * 2, { steps: n, r, arm, sign, at, teeth } = t.rim, gear = GEARS[t.v('GEAR')], turned = sign * at * T / n, plate = turned * gear, what = t.v('STRIKES'), on = t.v('HAMMER') > 0, x = arm + OUT, hit = t.still ? 0 : t.eased(2);
    const wide = Math.min(1, (r - 0.1) / 3.4); P.part('foot', 'wood', 'walnut', { size: [wide, 1, wide] }); P.part('spindle', 'metal', 'steel');
    P.part('gear' + n, 'metal', 'brass', { turn: teeth + turned });
    // the ring: hole 0 is under the nose when the wheel is at nothing, and the others come after it
    P.part('ring' + n, 'wood', 'beech', { turn: plate });
    P.part('hole' + n, 'flat', [0.035, 0.022, 0.014], { turn: plate, glow: 1 }); P.in({ turn: plate, }, () => P.in({}, () => P.part((sign > 0 ? 'beat' : 'beat') + n, 'metal', 'brass')));
    for (const [step, high] of t.pins) if (step < n) P.part(sign > 0 ? 'pegA' : 'pegB', 'metal', 'blue', (a => ({ turn: a, ...peg(a, ring(r), rise(high)) }))(plate - sign * stands(t, step) * T / n));
    // the hammer
    const nx = ring(r), long = arm + HINGE - nx, up = on ? nose(t) : 0, a = -Math.asin((PIVOT - REST - (on ? up : 0)) / long), lift = on ? a : a + 0.14;
    P.part('hinge', 'metal', 'brass', { x: arm + HINGE });
    P.in({ x: arm + HINGE, y: PIVOT, tip: -lift }, () => { // (it hangs from its hinge back towards the wheel)
      P.part('arm', 'wood', 'beech', { x: -long / 2, size: [long + 1.4, 1, 1] });
      P.part('nose', 'metal', 'steel', { x: -long, y: -1.5 });
      const h = (HINGE - OUT), drop = PIVOT - h * (PIVOT - REST) / long - HEAD; // (how far under the arm its face is, so it just lies on what it strikes)
      // (its pin is loose: from each peg it leans its own way as it falls, and lies on that edge)
      const lean = on && !t.still ? -0.2 * t.eased(6) : 0, own = { y: -drop + 0.9 * Math.abs(Math.sin(lean)) };
      P.in({ x: -h, roll: lean }, () => {
        if (what === 2) P.part('palm', 'wood', 'beech', { y: own.y + 0.4 });
        else P.part(what < 2 || what === 5 ? 'mallet' : 'head', what < 2 || what === 5 ? 'felt' : 'wood', what < 2 || what === 5 ? [0.36, 0.05, 0.035] : 'walnut', own);
      });
    });
    P.in({ x }, () => STRUCK[what](P, t, hit));
    P.light(x, 11, 0, 13, 'sound', t.loud * 0.42);
  },
});
/** where a peg goes: out along its own angle */
const peg = (a, r, high) => ({ x: Math.cos(a) * r, y: TOP, z: Math.sin(a) * r, size: [1, high, Math.min(1, r / 2.6)] });
const drum = (name, shell, colour, size) => (P, t, hit) => { P.part(name + 'Shell', shell, colour, { how: [hit * 0.6] }); P.part(name + 'Iron', 'metal', 'brass'); P.part(name + 'Skin', 'skin', 'paper', { how: [-hit * 0.45 * Math.cos(t.secs * 60), size, 1], glow: t.loud * 0.2 }); };
const STRUCK = [
  drum('big', 'enamel', 'teal', 6.9), drum('snare', 'metal', 'steel', 6.1),
  P => { P.part('stand', 'metal', 'brass'); P.part('palm', 'wood', 'beech', { y: 8.6 }); },
  (P, t, hit) => { P.part('rod', 'metal', 'steel'); P.part('hat', 'metal', 'brass', { tip: hit * 0.05 * Math.sin(t.secs * 40), how: [hit] }); },
  (P, t, hit) => { P.part('rod', 'metal', 'steel'); P.part('plates', 'metal', 'brass', { tip: hit * 0.09 * Math.sin(t.secs * 31), how: [hit] }); },
  drum('small', 'enamel', 'red', 5),
  P => { P.part('stand', 'metal', 'brass'); P.part('block', 'wood', 'walnut'); },
  (P, t, hit) => P.part('can', 'tin', 'steel', { how: [hit] }),
  (P, t, hit) => { P.part('stand', 'metal', 'steel'); P.part('bell', 'metal', 'brass', { how: [hit] }); },
  (P, t, hit) => { P.part('box', 'wood', 'walnut'); P.part('bar', 'metal', 'copper', { how: [hit] }); },
  (P, t, hit) => { P.part('cradle', 'metal', 'brass'); P.part('gourd', 'wood', [0.42, 0.20, 0.07], { y: 0, x: hit * 0.6 * Math.sin(t.secs * 38) }); },
  (P, t, hit) => { P.part('rod', 'metal', 'steel', { size: [1, 0.8, 1] }); P.part('hoop', 'wood', 'beech'); P.part('jingle', 'metal', 'brass', { y: hit * 0.12 * Math.sin(t.secs * 70), how: [hit] }); },
  P => P.part('head', 'wood', 'walnut', { size: [1.2, 3, 1.2] }),
];
})();
