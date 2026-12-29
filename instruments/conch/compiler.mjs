import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { spiral } from '../../parts/spiral/part.mjs';

export function reference(g) {
  const [sh] = g.all('spiral');
  const [mic] = g.all('keyboardpickup');
  return {
    of: sh.of,
    radius: sh.radius,
    pitch: sh.pitch,
    turns: sh.turns,
    wall: sh.wall,
    gap: mic.gap
  };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand', { height: .88, width: .22, span: .24 });
  const [base] = g.all('frame');
  const [sh] = g.all('spiral');
  const [mic] = g.all('keyboardpickup');
  if (!base || !sh || !mic) throw Error('Supply base, spiral shell and microphone');

  const { add, block, box, bounds, lathe, pipe, rod, shaft, weigh, draw } = shop;
  const { width: W, height: H, depth: D, of: wood } = base;
  const footH = .006;
  const deckY = footH + H;

  // Solid 0 (stays on holder): walnut plinth base + brass turntable bearing housing.
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('brass', [sx * (W / 2 - .022), 0, sz * (D / 2 - .022)], .008, footH, 'y');
  block(wood, [0, footH + H / 2, 0], [W, H, D]);
  lathe('brass', [0, deckY, 0], [[.046, 0], [.046, .010], [.038, .016], [.010, .016]], null, null, 'y');
  weigh('brass', .000045);
  box(wood, [0, (deckY + .016) / 2, 0], [W, deckY + .016, D]);

  // Turntable rotation driven by the draggable blue wheel (TURN dial, -180..180 deg).
  const tableY = deckY + .016;
  const turnMot = {
    dial: 'TURN', rest: 0, factor: 1,
    pivot: point([0, tableY, 0]),
    turn: Math.PI / 180
  };
  // Gentle sea-swell breath tilt while playing
  const swellMot = {
    channel: 0, osc: 0.45,
    pivot: point([0, tableY + .06, 0]),
    roll: .035
  };
  const shellMot = [turnMot, swellMot];

  // Solid 1: Brass turntable plate, three cradle prongs, and the blue draggable turning knob.
  lathe('brassLacquered', [0, tableY, 0], [[.054, 0], [.054, .010], [.016, .014], [.016, .042], [.004, .042]],
    turnMot, null, 'y');
  weigh('brass', .00005);
  // Three curved brass cradle fingers gripping the underside of the conch shell
  for (const a of [-.9, 0.9, Math.PI]) {
    const r = .044;
    const fx = Math.sin(a) * r, fz = Math.cos(a) * r;
    shaft('brass', [fx * .5, tableY + .028, fz * .5], .004, .042, 'y', turnMot);
    rod('cork', [fx * .5, tableY + .068, fz * .5], .007, .005, 'y', turnMot);
  }
  // Blue draggable turning handle projecting cleanly from the right edge of the turntable!
  const knobAt = [.078, tableY + .005, 0];
  rod('brass', [.050, tableY + .005, 0], .004, .026, 'x', turnMot);
  lathe('rubber', [knobAt[0] - .004, knobAt[1], knobAt[2]],
    [[.004, 0], [.013, .003], [.014, .011], [.012, .016], [.002, .018]],
    turnMot, 'blue', 'x');
  box('brass', [.016, tableY + .038, 0], [.154, .076, .112]);

  // Solid 2: The real logarithmic spiral conch shell with smooth pink flared lip!
  const shellOrigin = [.010, tableY + .098, -.004];
  const coiled = spiral(shop, sh, shellOrigin, shellMot);
  bounds(sh.of, coiled.points, .004);

  // Solid 3: Small brass studio condenser microphone on a curved arm facing into the shell mouth!
  // Mounted on the stationary base at front (+z) so turning the conch rotates the mouth away from the mic.
  const micZ = coiled.mouth[2] + mic.gap + .024;
  const micY = coiled.mouth[1];
  const micX = coiled.mouth[0];
  const armBase = [W / 2 - .026, deckY, D / 2 - .026];
  const armPts = [
    armBase,
    [armBase[0], deckY + .055, armBase[2] + .018],
    [micX + .034, micY - .014, micZ + .028],
    [micX, micY, micZ + .020]
  ];
  pipe({ of: 'brass', finish: 'brass', bore: .004, wall: .0016 }, armPts, .22);
  // Cylindrical brass microphone body pointing toward -z into the conch mouth
  lathe('brassLacquered', [micX, micY, micZ - mic.length * .45], [
    [.003, 0], [mic.radius * .88, .004], [mic.radius, .010],
    [mic.radius, mic.length], [.003, mic.length]
  ], null, null, 'z');
  // Fine mesh capsule grille facing the conch lip, with subtle orange sound glow when the sea sounds
  lathe('chrome', [micX, micY, micZ - mic.length * .45 - .012], [
    [.002, 0], [mic.radius * .78, .003], [mic.radius * .94, .008], [mic.radius * .94, .013], [.003, .013]
  ], null, null, 'z');
  add('brass', [micX, micY, micZ - mic.length * .45 - .002],
    { size: point([mic.radius * 1.5, mic.radius * 1.5, .004]) }, null, [0.95, 0.44, 0.08]);
  draw.at(-1).glow = { channel: 0, osc: 0.55, wave: 'pulse' };
  weigh(mic.of, Math.PI * mic.radius * mic.radius * mic.length * .45);
  bounds('brass', [
    ...armPts,
    [micX - mic.radius, micY - mic.radius, micZ - mic.length * .45 - .014],
    [micX + mic.radius, micY + mic.radius, micZ + mic.length * .55 + .010]
  ], .005);

  // Draggable blue handle on the turntable knob to rotate the conch shell relative to the microphone!
  const handles = [{
    dial: 'TURN',
    at: point([knobAt[0] + .006, knobAt[1], knobAt[2]]),
    by: [0, 0, -24],
    motion: turnMot
  }];

  // Acoustic mapping: unity at stock dimensions -> bit-for-bit identical Seashore, model.
  const ref = fit.data;
  const ratio = +(speed(sh.of, ref.of) * (ref.radius / sh.radius)).toFixed(12);
  const controls = {
    pos: +(sh.turns / ref.turns).toFixed(12),
    posZ: +(mic.gap / ref.gap).toFixed(12),
    damp: +((material(ref.of).loss / material(sh.of).loss) ** .15).toFixed(12),
    breath: +(sh.pitch / ref.pitch).toFixed(12)
  };

  return {
    ...fitted(fit.type, fit.model,
      { radius: [sh.radius], turns: [sh.turns] },
      [coiled.mouth],
      [{ note: 0, part: 'shell', channel: 0, ratio, controls }],
      (_, force) => [force]),
    handles
  };
}
