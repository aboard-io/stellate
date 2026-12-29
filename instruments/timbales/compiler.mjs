// Timbales pair (14" hembra + 13" macho): open-bottom ribbed brass shells on a
// chrome tripod stand, top-only tension hoops, mounted iron cowbell, and straight maple sticks.
import { fitted } from '../../tools/instruments/core.mjs';
import {
  profileShell, drumHead, headPitchRatio, drawHoopRing,
  tripodBase, shellLoss, hoopLoss, strikeControls, topBeater, tubeLine
} from '../../parts/wdrum/helpers.mjs';

export function reference(g, parts) {
  const { hembra, macho, rims, hhead, mhead, lstick } = parts;
  return {
    hembra: { of: hembra.of, radius: hembra.radius, height: hembra.height, wall: hembra.wall },
    macho: { of: macho.of, radius: macho.radius, height: macho.height, wall: macho.wall },
    hoop: { of: rims.of, wall: rims.wall, height: rims.height },
    hhead: { of: hhead.of, radius: hembra.radius, wall: hhead.wall, tension: hhead.tension },
    mhead: { of: mhead.of, radius: macho.radius, wall: mhead.wall, tension: mhead.tension },
    stick: lstick.of
  };
}

function ribbedShellStations(r, h) {
  // Classic timbale twin rolled beads at 35% and 65% height
  return [
    [0, r + 0.002], [0.006, r], [h * 0.31, r], [h * 0.35, r + 0.003], [h * 0.39, r],
    [h * 0.61, r], [h * 0.65, r + 0.003], [h * 0.69, r], [h - 0.006, r], [h, r + 0.0015]
  ];
}

export function compile(parts, fit, g, shop) {
  const { stand, hembra, macho, rims, hhead, mhead, lstick, rstick } = parts;
  const ref = fit.data;
  const baseY = stand.height;
  const hR = hembra.radius, mR = macho.radius, hH = hembra.height, mH = macho.height;
  const hx = -(hR + 0.028), mx = mR + 0.028;

  // 1. Stationary base: chrome tripod stand + horizontal mounting crossbar
  const spread = 0.27;
  const footR = 0.015;
  const hubY = 0.24;
  // Center telescoping post + collars
  shop.shaft(stand.of, [0, hubY * 0.45, 0], stand.wall, baseY + 0.06 - hubY * 0.45, 'y');
  shop.shaft('rubber', [0, hubY - 0.02, 0], stand.wall * 1.7, 0.04, 'y');
  shop.shaft('rubber', [0, baseY * 0.62, 0], stand.wall * 1.5, 0.032, 'y');
  // 3 double-braced legs
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3 + Math.PI / 6;
    const ca = Math.cos(a), sa = Math.sin(a);
    const foot = [spread * ca, footR, spread * sa];
    tubeLine(shop, stand.of, [[0, hubY, 0], [spread * 0.55 * ca, hubY * 0.52, spread * 0.55 * sa], foot], 0.0075);
    tubeLine(shop, stand.of, [[0, hubY * 0.52, 0], [spread * 0.55 * ca, hubY * 0.52, spread * 0.55 * sa]], 0.0055);
    shop.shaft('rubber', [foot[0], 0, foot[2]], footR, footR * 1.5, 'y');
  }
  // Horizontal mounting yoke bar between hembra and macho shells
  const yokeY = baseY + 0.075;
  shop.block(stand.of, [0, yokeY, 0], [Math.abs(mx - hx) - hR - mR + 0.06, 0.024, 0.032]);
  shop.shaft('rubber', [0, yokeY - 0.02, 0], 0.020, 0.04, 'y');
  shop.box(stand.of, [0, (baseY + 0.09) / 2, 0], [2 * (spread + footR), baseY + 0.09, 2 * (spread + footR)]);

  // 2. Hembra (14") open-bottom ribbed brass shell
  profileShell(shop, hembra.of, [hx, baseY, 0], ribbedShellStations(hR, hH), hembra.wall, { axis: 'y' });
  shop.box(hembra.of, [hx, baseY + hH / 2, 0], [2 * (hR + 0.004), hH, 2 * (hR + 0.004)]);

  // 3. Hembra top hoop + long external tension rods
  const hTopY = baseY + hH;
  drawHoopRing(shop, rims, [hx, 0, 0], hR, hTopY - rims.height + 0.004, {
    rodLen: hH * 0.72, rodDir: -1, metal: rims.of
  });
  shop.box(rims.of, [hx, baseY + hH * 0.62, 0], [2 * (hR + rims.wall + 0.012), hH * 0.82, 2 * (hR + rims.wall + 0.012)]);

  // 4. Hembra polyester head
  drumHead(shop, hhead, [hx, hTopY, 0], hR, 'y', { channel: 0, move: [0, -0.10, 0] }, { dir: 1 });
  shop.box(hhead.of, [hx, hTopY + 0.004, 0], [2 * hR, 0.010, 2 * hR]);

  // 5. Macho (13") open-bottom ribbed brass shell
  profileShell(shop, macho.of, [mx, baseY, 0], ribbedShellStations(mR, mH), macho.wall, { axis: 'y' });
  shop.box(macho.of, [mx, baseY + mH / 2, 0], [2 * (mR + 0.004), mH, 2 * (mR + 0.004)]);

  // 6. Macho top hoop + long external tension rods
  const mTopY = baseY + mH;
  drawHoopRing(shop, rims, [mx, 0, 0], mR, mTopY - rims.height + 0.004, {
    rodLen: mH * 0.72, rodDir: -1, metal: rims.of
  });
  shop.box(rims.of, [mx, baseY + mH * 0.62, 0], [2 * (mR + rims.wall + 0.012), mH * 0.82, 2 * (mR + rims.wall + 0.012)]);

  // 7. Macho polyester head
  drumHead(shop, mhead, [mx, mTopY, 0], mR, 'y', { channel: 1, move: [0, -0.10, 0] }, { dir: 1 });
  shop.box(mhead.of, [mx, mTopY + 0.004, 0], [2 * mR, 0.010, 2 * mR]);

  // 8. Mounted iron cowbell (campana) on chrome post between the two drums
  const bellY = Math.max(hTopY, mTopY) + 0.07;
  const bellZ = -0.12;
  const bellMotion = { channel: 2, move: [0, -0.06, 0] };
  shop.shaft('chrome', [0, yokeY, bellZ], 0.0055, bellY - yokeY, 'y');
  tubeLine(shop, 'chrome', [[0, yokeY, 0], [0, yokeY, bellZ]], 0.006);
  // Tapered trapezoidal bell body lying along +Z (mouth facing player)
  const bellLen = 0.175;
  const bellPts = [[0, 0.022], [bellLen * 0.5, 0.036], [bellLen, 0.052]];
  profileShell(shop, 'iron', [0, bellY, bellZ], bellPts, 0.0022, { axis: 'z', capBottom: true, motion: bellMotion });
  shop.box('iron', [0, bellY, bellZ + bellLen / 2], [0.11, 0.11, bellLen + 0.02]);

  // 9, 10, 11. Straight maple timbale sticks over hembra (ch 0), macho (ch 1), and cowbell (ch 2)
  topBeater(shop, lstick, [hx, hTopY + hhead.wall, 0.02], 0, { lift: 0.06, dirZ: 1 });
  topBeater(shop, rstick, [mx, mTopY + mhead.wall, 0.02], 1, { lift: 0.06, dirZ: 1 });
  topBeater(shop, { of: rstick.of, length: 0.26, radius: rstick.radius }, [0, bellY + 0.044, bellZ + bellLen * 0.6], 2, {
    lift: 0.045, dirZ: 1
  });

  // Acoustics
  const rHembra = headPitchRatio(hhead, hR, ref.hhead);
  const rMacho = headPitchRatio(mhead, mR, ref.mhead);
  const ratio = Math.sqrt(rHembra * rMacho);
  const loss = Math.sqrt(shellLoss(hembra, ref.hembra) * shellLoss(macho, ref.macho)) * hoopLoss(rims, ref.hoop);
  const controls = strikeControls(lstick.of, ref.stick, loss);

  // Match HandStrokes.inc TIMBALE_STROKES (9 strokes, ((note % 12) + 12) % 12 % 9):
  // 0:low(L) 1:low rim(L) 2:low hand(L) 3:high(R) 4:high rim(R) 5:shell(L) 6:bell(B) 7:bell shut(B) 8:flam(L+R)
  const strokes = [
    [1, 0, 0], [1, 0, 0], [1, 0, 0], [0, 1, 0], [0, 1, 0],
    [1, 0, 0], [0, 0, 1], [0, 0, 1], [1, 1, 0]
  ];
  const frame = (note, force) => {
    const s = strokes[(((note % 12) + 12) % 12) % 9];
    return [s[0] * force, s[1] * force, s[2] * force];
  };

  return fitted(fit.type, fit.model, { radius: [hR, mR] }, [[hx, hTopY, 0], [mx, mTopY, 0]],
    [{ note: 0, channel: 0, part: 'hhead', ratio, controls }], frame);
}
