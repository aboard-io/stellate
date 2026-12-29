import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { hardness } from '../../parts/hammer/part.mjs';
import { shell } from '../../parts/tube/part.mjs';

export const optional = ['length'];

export function reference(g) {
  const [chassis] = g.all('frame');
  const [coil] = g.all('keyboardpickup');
  const [left, right] = g.all('bell');
  const [clapper] = g.all('mallet');
  return {
    bellOf: left.of,
    leftRim: left.rim,
    rightRim: right.rim,
    clapperOf: clapper.of,
    chassisOf: chassis.of,
    coilRadius: coil.radius
  };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand', { height: .78, width: .16, span: .20 });
  const [chassis] = g.all('frame');
  const [coil] = g.all('keyboardpickup');
  const [left, right] = g.all('bell');
  const [clapper] = g.all('mallet');
  const [handset] = g.all('bar');
  const [cord] = g.all('tube');
  if (!chassis || !coil || !left || !right || !clapper || !handset || !cord)
    throw Error('Supply chassis, coil, two bells, clapper, handset and cord');

  const { add, block, box, lathe, pipe, rod, shaft, weigh, draw, cm } = shop;
  const { width: W, height: H, depth: D, wall, of: bodyMat } = chassis;
  const footH = .008;
  const baseY = footH;

  // The whole phone hops slightly on its rubber feet while ringing (upward only, clearing the tray).
  const hopMot = {
    channel: 0, osc: 20, wave: 'pulse',
    move: [0, .38, 0],
    pivot: point([0, footH + .03, 0]),
    tip: .022
  };
  const liftMot = {
    dial: 'HANDSET', rest: 0, factor: 1,
    move: [0, 14, 0],
    pivot: point([0, baseY + H + .038, -.018]),
    roll: .16, tip: -.10
  };

  // Solid 0 (stays on holder): rubber feet + stepped black-enamel desk telephone housing + rotary dial.
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('rubber', [sx * (W / 2 - .020), 0, sz * (D / 2 - .018)], .010, footH, 'y');
  // Stamped steel bottom chassis plate (2.5 mm thick, ~440 g)
  add('castIron', [0, baseY + .004, 0], { size: point([W - .008, .008, D - .008]) }, hopMot);
  weigh('castIron', (W - .008) * (D - .008) * .0025);
  // Hollow molded bakelite / black-enamel stepped housing (wall thickness = 5 mm)
  add(bodyMat, [0, baseY + .025, 0], { size: point([W, .034, D]) }, hopMot);
  add(bodyMat, [0, baseY + .062, -.010], { size: point([W * .82, .040, D * .74]) }, hopMot);
  add(bodyMat, [0, baseY + .088, -.018], { size: point([W * .66, .018, D * .52]) }, hopMot);
  weigh(bodyMat, 2 * (W + D) * H * wall + W * D * wall);
  // Front rotary dial plate (chrome finger wheel + ivory number ring + finger stop)
  const dialAt = [0, baseY + .056, D * .35];
  lathe('ivorySubstitute', [dialAt[0], dialAt[1], dialAt[2]],
    [[.002, 0], [.034, 0], [.034, .005], [.031, .007], [.002, .007]], hopMot, null, 'z');
  lathe('chrome', [dialAt[0], dialAt[1], dialAt[2] + .006],
    [[.002, 0], [.031, 0], [.031, .003], [.002, .003]], hopMot, null, 'z');
  // Ten dark finger-hole wells arranged on the rotary wheel
  for (let i = 0; i < 10; i++) {
    const a = -.35 + i * .44;
    rod('blackLacquer', [dialAt[0] + Math.cos(a) * .022, dialAt[1] + Math.sin(a) * .022, dialAt[2] + .0085],
      .0042, .002, 'z', hopMot);
  }
  block('chrome', [dialAt[0] + .028, dialAt[1] - .014, dialAt[2] + .011], [.012, .005, .006], hopMot);
  // Internal induction coil, capacitor, and transformer core (~650 g)
  weigh('iron', .000084);
  box(bodyMat, [0, (baseY + H + .004) / 2, .004], [W + .004, baseY + H + .004, D + .016]);

  // Solid 1: Twin exposed brass dome bells + electromagnetic ringer coil + oscillating clapper!
  const bellY = baseY + .056;
  const bellZ = -.052;
  const bellGap = left.rim + right.rim + .018;
  const bellX = [-bellGap / 2, bellGap / 2];
  // Electromagnetic ringer coil & iron yoke mounted between the bells
  block('iron', [0, bellY - .014, bellZ - .010], [.046, .014, .020], hopMot);
  for (const sx of [-.012, .012])
    shaft(coil.of, [sx, bellY - .007, bellZ - .010], coil.radius, coil.length * .68, 'y', hopMot);
  // Twin dome bells (axis='y', hemispherical brass cups with top brass cap nuts)
  const domes = [
    { x: bellX[0], b: left },
    { x: bellX[1], b: right }
  ];
  for (const { x, b } of domes) {
    const R = b.rim, cupH = R * .72;
    const rings = [
      [R, 0], [R * .98, cupH * .35], [R * .84, cupH * .68],
      [R * .52, cupH * .92], [.005, cupH], [.005, cupH - .002],
      [R * .82, cupH * .64], [R - .002, 0]
    ];
    lathe(b.finish ?? b.of, [x, bellY, bellZ], rings, hopMot, null, 'y');
    rod('brass', [x, bellY + cupH, bellZ], .005, .005, 'y', hopMot);
    rod('iron', [x, bellY - .018, bellZ], .0035, .022, 'y', hopMot);
    weigh(b.of, 2 * Math.PI * R * cupH * .0022);
  }
  // Orange sound glow pulse between the bells when ringing
  add('brass', [0, bellY + .014, bellZ], { size: point([.008, .008, .008]) }, hopMot, [0.95, 0.42, 0.08]);
  draw.at(-1).glow = { channel: 0, osc: 20, wave: 'pulse' };
  // Pivoted clapper thrown back and forth at 20 Hz between the two bells!
  const clapPivot = [0, bellY - .010, bellZ + .006];
  const swing = Math.atan2((bellGap / 2 - right.rim - clapper.radius + .001), clapper.length * .72);
  const clapMot = [
    hopMot,
    { channel: 0, osc: 20, pivot: point(clapPivot), tip: Math.min(.28, Math.max(.14, swing)) }
  ];
  shaft(clapper.stick, clapPivot, .0018, clapper.length * .78, 'y', clapMot);
  const cr = clapper.radius;
  lathe(clapper.of, [0, clapPivot[1] + clapper.length * .78 - cr, clapPivot[2]],
    [[.001, 0], [cr * .8, cr * .3], [cr, cr], [cr * .8, cr * 1.7], [.001, 2 * cr]],
    clapMot, null, 'y');
  weigh(clapper.of, (4 / 3) * Math.PI * cr * cr * cr);
  box('brass', [0, bellY + .012, bellZ - .002],
    [bellGap + left.rim + right.rim + .006, .062, 2 * left.rim + .016]);

  // Solid 2: Cradle forks and hook-switch plungers.
  const cradleY = baseY + H;
  const forkX = .044, forkZ = -.018;
  for (const sx of [-1, 1]) {
    block('chrome', [sx * forkX, cradleY + .010, forkZ], [.012, .022, .034], hopMot);
    for (const sz of [-.014, .014])
      block('chrome', [sx * forkX, cradleY + .024, forkZ + sz], [.010, .016, .006], hopMot);
    // Hook-switch plunger rises 6 mm when handset is lifted
    const plMot = [hopMot, { dial: 'HANDSET', rest: 0, factor: 1, move: [0, .6, 0] }];
    shaft('chrome', [sx * forkX, cradleY + .014, forkZ], .004, .012, 'y', plMot);
  }
  box('chrome', [0, cradleY + .016, forkZ], [2 * forkX + .016, .034, .038]);

  // Solid 3: Draggable handset (ONLY blue part on the telephone! Drag up to lift off the hook).
  const handY = cradleY + .032;
  const handZ = forkZ;
  const handL = handset.length;
  const handMot = [hopMot, liftMot];
  // Curved handset handle bar spanning between earpiece (-x) and mouthpiece (+x)
  const gripCurve = [
    [-handL * .38, handY - .006, handZ],
    [-handL * .20, handY + .008, handZ],
    [0, handY + .012, handZ],
    [handL * .20, handY + .008, handZ],
    [handL * .38, handY - .006, handZ]
  ];
  add(handset.of, [0, 0, 0], { line: gripCurve.map(point), radius: cm(handset.height * .46) }, handMot, 'blue');
  weigh(handset.of, Math.PI * (handset.height * .46) ** 2 * handL * .85);
  // Earpiece (-x) and mouthpiece (+x) acoustic cups (axis='y', facing slightly down)
  for (const sx of [-1, 1]) {
    const cx = sx * (handL * .43);
    const cupR = sx < 0 ? .026 : .028;
    lathe(handset.of, [cx, handY - .022, handZ], [
      [.004, 0], [cupR, 0], [cupR, .007], [cupR * .72, .022], [.011, .030], [.002, .030]
    ], handMot, 'blue', 'y');
    weigh(handset.of, Math.PI * cupR * cupR * .018);
  }
  box(handset.of, [0, handY + .001, handZ], [handL + .022, .048, .058]);

  // Solid 4: Braided/rubber handset cord from base side up to the earpiece.
  const cordPts = [
    [-W / 2 + .004, baseY + .026, handZ],
    [-W / 2 - .016, baseY + .018, handZ + .008],
    [-W / 2 - .022, baseY + .044, handZ + .010],
    [-W / 2 - .012, baseY + .082, handZ + .005],
    [-handL * .42, handY - .012, handZ]
  ];
  pipe(cord, cordPts, cord.length);
  box(cord.of, [-W / 2 - .008, baseY + .064, handZ + .004], [.038, .100, .028]);

  // Blue draggable handle on the handset!
  const handles = [{
    dial: 'HANDSET',
    at: point([0, handY + .012, handZ]),
    by: [0, 14, 0],
    motion: handMot
  }];

  // Acoustic mapping: unity at stock dimensions -> bit-for-bit identical Telephone, model.
  const ref = fit.data;
  const ratio = +(speed(left.of, ref.bellOf) * (ref.leftRim / left.rim)).toFixed(12);
  const controls = {
    pos: +hardness(clapper, ref.clapperOf).toFixed(12),
    damp: +((material(ref.bellOf).loss / material(left.of).loss) ** .15).toFixed(12),
    snap: +((material(ref.chassisOf).loss / material(chassis.of).loss) ** .12).toFixed(12),
    dens: +(ref.coilRadius / coil.radius).toFixed(12)
  };

  return {
    ...fitted(fit.type, fit.model,
      { bells: [left.rim, right.rim] },
      [[0, bellY + .020, bellZ]],
      [{ note: 0, part: 'left', channel: 0, ratio, controls }],
      (_, force) => [force]),
    handles
  };
}
