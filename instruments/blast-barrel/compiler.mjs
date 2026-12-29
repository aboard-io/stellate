import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { shell } from '../../parts/tube/part.mjs';

export const optional = ['length'];

export function reference(g) {
  const [carriage] = g.all('frame');
  const [barrel] = g.all('tube');
  const [wad] = g.all('bar');
  const [wheel] = g.all('keyboardgear');
  return {
    barrelOf: barrel.of,
    length: barrel.length,
    bore: barrel.bore,
    wall: barrel.wall,
    carriageOf: carriage.of,
    wadOf: wad.of,
    wheelR: wheel.radius
  };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand', { height: .72, width: .26, span: .52 });
  const [carriage] = g.all('frame');
  const [barrel] = g.all('tube');
  const [wad] = g.all('bar');
  const [wheel] = g.all('keyboardgear');
  if (!carriage || !barrel || !wad || !wheel)
    throw Error('Supply carriage, barrel, wad and wheel');

  const { add, block, box, lathe, rod, shaft, weigh, draw } = shop;
  const { width: W, height: H, depth: D, wall, of: wood } = carriage;
  const wR = wheel.radius, wT = wheel.wall;
  const axleY = wR;
  const bedY = axleY + .018;
  const recoilCm = 5.5;
  const recoilMot = { channel: 0, move: [-recoilCm, 0, 0] };

  // Solid 0 (stays on holder): wooden wheel chock rails & breeching rope anchor bar so the carriage rolls cleanly.
  // Keeping wheel base pads at y=0 gives solid tray contact while carriage+wheels recoil above!
  for (const sz of [-1, 1])
    block(wood, [0, .005, sz * (D / 2 - .022)], [W + .09, .010, .036]);
  // Rear wooden recoil stop block & brass breeching ring at -x end
  block(wood, [-W / 2 - .036, .016, 0], [.022, .022, D - .02]);
  rod('brass', [-W / 2 - .024, .020, 0], .008, .012, 'x');
  box(wood, [0, .014, 0], [W + .096, .028, D]);

  // Solid 1: Four iron-tired wooden truck wheels on two axles (all roll backwards on recoil!).
  const wheelY = .010 + wR; // sitting cleanly atop the 1 cm skid rails!
  const axleX = [-W * .30, W * .30];
  const rollAngle = recoilCm / (wR * 100);
  for (const ax of axleX) {
    block(wood, [ax, wheelY, 0], [.032, .030, D - .01], recoilMot);
    for (const sz of [-1, 1]) {
      const wz = sz * (D / 2 - wT / 2);
      const wMot = [
        recoilMot,
        { channel: 0, pivot: point([ax, wheelY, wz]), tip: rollAngle }
      ];
      // Wooden truck wheel + iron rim band + brass hub pin
      rod(wheel.of, [ax, wheelY, wz - wT / 2], wR - .004, wT, 'z', wMot);
      lathe('iron', [ax, wheelY, wz - wT / 2], [
        [wR - .004, 0], [wR, 0], [wR, wT], [wR - .004, wT]
      ], wMot, null, 'z');
      rod('brass', [ax, wheelY, wz - wT / 2 - .004], .008, wT + .008, 'z', wMot);
      weigh(wheel.of, Math.PI * (wR - .004) ** 2 * wT);
      weigh('iron', shell(2 * (wR - .004), .004, wT));
    }
  }
  box(wood, [0, wheelY, 0], [W * .60 + 2 * wR + .004, 2 * wR, D + .010]);

  // Solid 2: Stepped naval wooden carriage cheeks, transom, quoin elevating wedge, and brass cap-squares.
  const deckY = wheelY + .015;
  const cheekH = H - .030;
  const cheekZ = D / 2 - wT - wall / 2 - .004;
  block(wood, [0, deckY + .012, 0], [W * .88, .024, 2 * cheekZ], recoilMot);
  for (const sz of [-1, 1]) {
    const z = sz * cheekZ;
    // Lower main cheek + stepped naval side profile (higher at front trunnion, stepped down toward breech)
    block(wood, [0, deckY + .024 + cheekH * .28, z], [W * .94, cheekH * .56, wall], recoilMot);
    block(wood, [.042, deckY + .024 + cheekH * .76, z], [W * .66, cheekH * .44, wall], recoilMot);
    block(wood, [.088, deckY + .024 + cheekH * .96, z], [W * .38, cheekH * .22, wall], recoilMot);
    // Brass trunnion cap-square strap on top of each cheek
    block('brass', [.052, deckY + .024 + cheekH * 1.10, z], [.046, .008, wall + .004], recoilMot);
  }
  // Wooden quoin elevating wedge under breech + breeching rope loop
  block('beech', [-.075, deckY + .038, 0], [.085, .026, 2 * cheekZ - wall], recoilMot);
  box(wood, [0, deckY + cheekH * .60, 0], [W * .94, cheekH * 1.20, 2 * cheekZ + wall + .006]);

  // Solid 3: Short, stout turned steel stage-cannon barrel with trunnions, cascabel knob, wad, flash, and smoke puff!
  const bLen = barrel.length;
  const boreR = barrel.bore / 2;
  const breechR = boreR + barrel.wall + .008;
  const muzzleR = boreR + barrel.wall * .76;
  const trunX = .052;
  const bX0 = trunX - bLen * .44; // breech face
  const bY = deckY + .024 + cheekH * 1.06 + .012;
  const muzzleX = bX0 + bLen;
  // Turned short cannon barrel profile along x (cascabel knob -> breech -> tapered chase -> muzzle swell -> hollow bore)
  const profile = [
    [.004, -.042], [.018, -.036], [.020, -.024], [.012, -.014], [.026, -.004],
    [breechR + .005, 0], [breechR + .005, .016], [breechR, .022],
    [breechR * .94, bLen * .34], [breechR * .98, bLen * .36], [breechR * .90, bLen * .38],
    [muzzleR * 1.04, bLen * .74], [muzzleR * .98, bLen * .88],
    [muzzleR * 1.18, bLen * .95], [muzzleR * 1.12, bLen],
    [boreR, bLen], [boreR, .035], [.003, .035]
  ];
  lathe(barrel.finish ?? barrel.of, [bX0, bY, 0], profile, recoilMot, null, 'x');
  // Brass touch-hole vent pan & reinforcing band at breech
  rod('brassLacquered', [bX0 + .018, bY, 0], breechR + .004, .012, 'x', recoilMot);
  // Steel trunnions spanning between the wooden carriage cheeks
  shaft(barrel.finish ?? barrel.of, [trunX, bY - .006, -(cheekZ + wall * .45)], .015, 2 * (cheekZ + wall * .45), 'z', recoilMot);
  weigh(barrel.of, shell(barrel.bore, barrel.wall, bLen) * 1.15);

  // Paper wad seated inside the muzzle at rest, ejected forward along +x when fired!
  const wadMot = { channel: 0, move: [17, 2.2, 0] };
  rod(wad.of, [muzzleX - .030, bY, 0], boreR * .82, wad.length, 'x', wadMot);
  weigh(wad.of, Math.PI * (boreR * .82) ** 2 * wad.length);

  // Orange muzzle flash tucked just inside the muzzle at rest, blooming out and glowing bright orange on fire!
  const flashMot = { channel: 0, move: [4.2, 0, 0], scale: [2.4, 1.9, 1.9] };
  lathe('brass', [muzzleX - .018, bY, 0],
    [[.002, 0], [boreR * .72, .006], [boreR * .55, .014], [.002, .018]],
    flashMot, [1.0, 0.45, 0.06], 'x');
  draw.at(-1).glow = { channel: 0 };

  // Puff of smoke tucked inside the muzzle at rest, billowing forward and upward on fire!
  const smokeCol = [0.76, 0.76, 0.74];
  const puff1 = { channel: 0, move: [10.5, 4.8, 0], scale: [2.6, 2.4, 2.4] };
  const puff2 = { channel: 0, move: [14.5, 7.2, 1.2], scale: [3.1, 2.8, 2.8] };
  lathe('tissue', [muzzleX - .022, bY, 0],
    [[.002, 0], [boreR * .72, .005], [boreR * .78, .011], [boreR * .55, .016], [.002, .018]],
    puff1, smokeCol, 'x');
  lathe('tissue', [muzzleX - .020, bY, 0],
    [[.002, 0], [boreR * .65, .005], [boreR * .72, .010], [.002, .015]],
    puff2, smokeCol, 'x');

  box(barrel.of, [(bX0 - .042 + muzzleX) / 2, bY, 0],
    [bLen + .046, 2 * (breechR + .006), Math.max(2 * (breechR + .006), 2 * (cheekZ + wall * .45))]);

  // Acoustic mapping: unity at stock dimensions -> bit-for-bit identical Gunshot, model.
  const ref = fit.data;
  const ratio = +(speed(barrel.of, ref.barrelOf) * (ref.bore / barrel.bore)).toFixed(12);
  const controls = {
    pos: +(barrel.length / ref.length).toFixed(12),
    damp: +((material(ref.carriageOf).loss / material(carriage.of).loss) ** .12).toFixed(12),
    snap: +(barrel.wall / ref.wall).toFixed(12)
  };

  return fitted(fit.type, fit.model,
    { barrel: [bLen, barrel.bore] },
    [[muzzleX, bY, 0]],
    [{ note: 0, part: 'barrel', channel: 0, ratio, controls }],
    (_, force) => [force]);
}
