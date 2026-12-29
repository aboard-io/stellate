import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';

export function reference(g) {
  const [bed] = g.all('frame');
  const [drive] = g.all('keyboardgear');
  const hands = g.all('bar');
  return {
    of: hands[0].of,
    length: hands[0].length,
    width: hands[0].width,
    height: hands[0].height,
    count: hands.length,
    bedOf: bed.of,
    gearRadius: drive.radius
  };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand', { height: .78, width: .24, span: .58 });
  const [bed] = g.all('frame');
  const [drive] = g.all('keyboardgear');
  const hands = g.all('bar');
  if (!bed || !drive || hands.length < 2) throw Error('Supply bed, drive gear and hand pairs');

  const { add, block, box, bounds, rod, shaft, weigh, draw } = shop;
  const { width: W, height: H, depth: D, wall, of: frameMat } = bed;
  const footH = .008;
  const floorY = footH + wall;
  const topY = footH + H;
  const rowZ = [-.056, .056];

  // Solid 0 (stays on holder): open-topped walnut trestle box with four rubber feet and brass bearing blocks.
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('rubber', [sx * (W / 2 - .026), 0, sz * (D / 2 - .022)], .010, footH, 'y');
  block(frameMat, [0, footH + wall / 2, 0], [W, wall, D]);
  const sideH = H - wall, sideY = floorY + sideH / 2;
  for (const sx of [-1, 1]) block(frameMat, [sx * (W / 2 - wall / 2), sideY, 0], [wall, sideH, D]);
  for (const sz of [-1, 1]) block(frameMat, [0, floorY + .022, sz * (D / 2 - wall / 2)], [W - 2 * wall, .044, wall]);
  // Center divider rail & orange sound-slot indicator
  block(frameMat, [0, topY - .014, 0], [W - 2 * wall, .016, .018]);
  add('brass', [0, topY - .005, 0], { size: point([W * .65, .004, .008]) }, null, [0.95, 0.42, 0.08]);
  draw.at(-1).glow = { channel: 0, osc: 6.5, wave: 'pulse' };
  box(frameMat, [0, topY / 2, 0], [W, topY, D]);

  // Solid 1: Twin iron camshafts, staggered brass cam lobes, coupling gears, and right-side hand crank!
  const camY = floorY + .046;
  const shaftSpan = W + .028;
  const spinMot = z => ({ channel: 0, osc: 3.4, wave: 'spin', pivot: point([0, camY, z]), roll: 2 * Math.PI });
  for (const rz of rowZ) {
    const mot = spinMot(rz);
    shaft('iron', [-W / 2 - .006, camY, rz], .006, shaftSpan, 'x', mot);
    // Brass coupling gear on right outside wall
    rod(drive.of, [W / 2 + .004, camY, rz], drive.radius, drive.wall, 'x', mot);
    weigh(drive.of, Math.PI * drive.radius * drive.radius * drive.wall);
  }
  // Center idler brass gear coupling the two camshafts
  const midMot = { channel: 0, osc: 3.4, wave: 'spin', pivot: point([0, camY, 0]), roll: -2 * Math.PI };
  rod(drive.of, [W / 2 + .004, camY, 0], drive.radius * 1.15, drive.wall, 'x', midMot);
  // Hand crank extending from the front camshaft on the right side
  const crankX = W / 2 + .018, frontZ = rowZ[1];
  const crankMot = spinMot(frontZ);
  block('iron', [crankX, camY + .026, frontZ], [.008, .060, .012], crankMot);
  rod(frameMat, [crankX + .004, camY + .052, frontZ], .008, .048, 'x', crankMot);
  weigh('iron', .000018);

  // Place staggered eccentric brass cam lobes along the two shafts, one per pair of hands
  const perRow = Math.ceil(hands.length / 2);
  const cols = [];
  for (let i = 0; i < hands.length; i++) {
    const row = i < perRow ? 0 : 1;
    const col = i < perRow ? i : i - perRow;
    const countInRow = row === 0 ? perRow : hands.length - perRow;
    const x = ((col + .5) / countInRow - .5) * (W - .095);
    const z = rowZ[row];
    const phase = (i * 2.39996) % (2 * Math.PI);
    const lx = Math.cos(phase) * .009, ly = Math.sin(phase) * .009;
    add('brassLacquered', [x, camY + ly, z + lx], { size: point([.014, .022, .022]) }, spinMot(z));
    cols.push({ b: hands[i], i, x, z, phase });
  }
  box('iron', [.032, camY + .012, 0], [W + .076, .106, D * .66]);

  // Solids 2..11: Each pair of carved wooden hands pivoted at its wrists, clapping at its own moment!
  // Louder notes activate more pairs via per-pair velocity thresholds (m.min).
  const wristY = topY + .004;
  const thresholds = [0.05, 0.05, 0.24, 0.24, 0.44, 0.44, 0.64, 0.64, 0.80, 0.80];
  for (const { b, i, x, z, phase } of cols) {
    const hL = b.length, hW = b.width, hT = b.height;
    const min = thresholds[Math.min(i, thresholds.length - 1)];
    const rate = 3.1 + (i % 5) * .36;
    const openGap = .024;
    // Brass wrist hinge block
    block('brass', [x, wristY - .004, z], [.054, .010, .016]);
    // Pushrod follower from cam up to the wrist rocker
    const pushMot = { channel: 0, osc: rate, phase, wave: 'pulse', min, move: [0, 1.0, 0] };
    shaft('springSteel', [x, camY + .014, z], .0022, wristY - camY - .016, 'y', pushMot);
    // Left and right wooden hands facing each other, snapping together at peak of pulse
    for (const side of [-1, 1]) {
      const px = x + side * openGap;
      const handMot = {
        channel: 0, osc: rate, phase, wave: 'pulse', min,
        pivot: point([px, wristY, z]),
        tip: side * .25
      };
      // Palm block + tapered upper fingers + articulated thumb notch
      block(b.of, [px, wristY + hL * .34, z], [hT, hL * .58, hW * .88], handMot);
      block(b.of, [px, wristY + hL * .78, z - .003], [hT * .82, hL * .38, hW * .72], handMot);
      block(b.of, [px, wristY + hL * .42, z + hW * .48], [hT * .85, hL * .32, .014], handMot);
      // Thin leather pad on the inside palm where the wooden hands meet
      add('leather', [px - side * (hT / 2 + .0008), wristY + hL * .42, z],
        { size: point([.0016, hL * .46, hW * .72]) }, handMot);
    }
    bounds(b.of, [
      [x - openGap - hT, camY + .014, z - hW * .60],
      [x + openGap + hT, wristY + hL + .004, z + hW * .62]
    ], .002);
  }

  // Acoustic mapping: unity at stock dimensions -> bit-for-bit identical Applause, model.
  const ref = fit.data;
  const h0 = hands[0];
  const ratio = +(speed(h0.of, ref.of) * (ref.length / h0.length) * (h0.height / ref.height)).toFixed(12);
  const controls = {
    pos: +(ref.gearRadius / drive.radius).toFixed(12),
    damp: +((material(ref.bedOf).loss / material(bed.of).loss) ** .15).toFixed(12),
    dens: +(hands.length / ref.count).toFixed(12)
  };

  return fitted(fit.type, fit.model,
    { hands: hands.map(h => h.length) },
    [[0, wristY + h0.length * .5, 0]],
    [{ note: 0, part: 'hands0', channel: 0, ratio, controls }],
    (_, force) => [force]);
}
