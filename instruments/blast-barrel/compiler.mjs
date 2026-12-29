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
  const recoilCm = 5.5;
  const travel = {channel:0,oneShot:true,stroke:[[0,0],[.065,1],[.12,1],[.42,0]]};
  const recoilMot = { ...travel, move: [-recoilCm, 0, 0] };

  // Solid 0 (stays on holder): wooden wheel chock rails & breeching rope anchor bar so the carriage rolls cleanly.
  // Keeping wheel base pads at y=0 gives solid tray contact while carriage+wheels recoil above!
  for (const sz of [-1, 1])
    block(wood, [0, .005, sz * (D / 2 - .022)], [W + .14, .010, .036]);
  // Rear wooden recoil stop block & brass breeching ring at -x end
  block(wood, [-W / 2 - .055, .021, 0], [.022, .022, D - .02]);
  rod('brass', [-W / 2 - .044, .021, 0], .008, .012, 'x');
  box(wood, [0, .016, 0], [W + .14, .032, D]);

  // Solid 1: Four iron-tired wooden truck wheels on two axles (all roll backwards on recoil!).
  const wheelY = .010 + wR; // sitting cleanly atop the 1 cm skid rails!
  const axleX = [-W * .30, W * .30];
  const rollAngle = recoilCm / (wR * 100);
  for (const ax of axleX) {
    block(wood, [ax, wheelY, 0], [.032, .030, D - 2*wT], recoilMot);
    for (const sz of [-1, 1]) {
      const wz = sz * (D / 2 - wT / 2);
      const wMot = [
        recoilMot,
        { ...travel, pivot: point([ax, wheelY, wz]), tip: rollAngle }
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
  box(wood, [-.0275, wheelY, 0], [W * .60 + 2 * wR + .059, 2 * wR, D + .010]);

  // Solid 2: Stepped naval wooden carriage cheeks, transom, quoin elevating wedge, and brass cap-squares.
  const deckY = wheelY + .015;
  const cheekH = H - .030;
  const cheekZ = D / 2 - wT - wall / 2 - .004;
  block(wood, [0, deckY + .012, 0], [W * .88, .024, 2 * cheekZ], recoilMot);
  for (const sz of [-1, 1]) {
    const z = sz * cheekZ;
    // Lower main cheek + stepped naval side profile (higher at front trunnion, stepped down toward breech)
    block(wood, [0, deckY + .024 + cheekH * .28, z], [W * .94, cheekH * .56, wall], recoilMot);
    block(wood, [.042, deckY + .024 + cheekH * .74, z], [W * .66, cheekH * .36, wall], recoilMot);
    block(wood, [.088, deckY + .024 + cheekH * .99, z], [W * .38, cheekH * .14, wall], recoilMot);
    // Brass trunnion cap-square strap on top of each cheek
    block('brass', [.052, deckY + .024 + cheekH * 1.06 + .004, z], [.046, .008, wall + .004], recoilMot);
  }
  // Wooden quoin elevating wedge under breech + breeching rope loop
  block('beech', [-.075, deckY + .037, 0], [.085, .026, 2 * cheekZ - wall], recoilMot);
  box(wood, [-.0275, deckY + .076, 0], [W * .94+.055, .152, 2 * cheekZ + wall + .006]);

  // Solid 3: Short, stout turned steel stage-cannon barrel with trunnions, cascabel knob, wad, flash, and smoke puff!
  const bLen = barrel.length;
  const boreR = barrel.bore / 2;
  const breechR = boreR + barrel.wall;
  const muzzleR = boreR + barrel.wall * .42;
  const trunX = .052;
  const bX0 = -.155; // breech face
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
  // Weigh each turned frustum, including the solid breech and hollow chase.
  let volume = 0;
  for (let i=1;i<profile.length;i++) {
    const [a,x]=profile[i-1], [b,y]=profile[i];
    volume += Math.PI*(y-x)*(a*a+a*b+b*b)/3;
  }
  weigh(barrel.of,volume);
  for (const side of [-1,1])
    shaft(barrel.of,[trunX,bY+.011,side<0 ? -cheekZ-wall/2 : .026],
      .015,cheekZ+wall/2-.026,'z',recoilMot);

  // Transients run once per attack. The plug clears the bore before
  // the flash expands. It disappears instead of flying back in.
  const wadMot = {channel:0,stroke:[[0,0],[.055,1]],move:[7,0,0]};
  rod(wad.of,[muzzleX-.030,bY,0],boreR*.82,wad.length,'x',wadMot);
  draw.at(-1).until=.055;
  weigh(wad.of,Math.PI*(boreR*.82)**2*wad.length);
  const flash = {channel:0,stroke:[[0,0],[.022,1],[.075,0]]};
  lathe('brass',[muzzleX,bY,0],
    [[.002,0],[boreR*.72,.006],[boreR*.55,.014],[.002,.018]],
    null,[1,.32,.04],'x');
  draw.at(-1).glow=flash;
  draw.at(-1).bloom=flash;
  const smoke = {channel:0,oneShot:true,stroke:[[0,0],[.055,0],[.12,1],[.38,0]]};
  lathe('tissue',[muzzleX+.018,bY,0],
    [[.002,0],[.012,.006],[.014,.011],[.009,.017],[.001,.022]],
    {channel:0,oneShot:true,stroke:[[0,0],[.055,0],[.38,1]],move:[.8,6.5,0]},[.63,.62,.59],'x');
  draw.at(-1).bloom=smoke;
  box(barrel.of,[0,bY+.026,0],[.514,.15,2*(cheekZ+wall/2)]);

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
