// Bongo pair (8.5" hembra + 7" macho): tapered stave maple shells joined by a center
// wood bridge block, chrome hoops with 4 long hooks to steel bottom bands, rawhide heads,
// chrome studio bongo stand, and register-split blue hand strikers.
import { fitted } from '../../tools/instruments/core.mjs';
import {
  profileShell, drumHead, headPitchRatio, drawHoopRing,
  shellLoss, hoopLoss, strikeControls, topBeater, tubeLine
} from '../../parts/wdrum/helpers.mjs';

export const optional = ['bottomRadius'];

export function reference(g, parts) {
  const { hembra, macho, rims, hhead, mhead, lhand } = parts;
  return {
    hembra: { of: hembra.of, radius: hembra.radius, height: hembra.height, wall: hembra.wall },
    macho: { of: macho.of, radius: macho.radius, height: macho.height, wall: macho.wall },
    hoop: { of: rims.of, wall: rims.wall, height: rims.height },
    hhead: { of: hhead.of, radius: hembra.radius, wall: hhead.wall, tension: hhead.tension },
    mhead: { of: mhead.of, radius: macho.radius, wall: mhead.wall, tension: mhead.tension },
    hand: lhand.of
  };
}

function bongoStations(rTop, rBot, h) {
  return [
    [0, rBot],
    [h * 0.25, rBot + (rTop - rBot) * 0.36],
    [h * 0.55, rBot + (rTop - rBot) * 0.72],
    [h * 0.82, rTop * 0.99],
    [h, rTop]
  ];
}

export function compile(parts, fit, g, shop) {
  const { stand, hembra, macho, rims, hhead, mhead, lhand, rhand } = parts;
  const ref = fit.data;
  const baseY = stand.height;
  const hR = hembra.radius, mR = macho.radius, hH = hembra.height, mH = macho.height;
  const hBot = hembra.bottomRadius ?? hR * 0.78;
  const mBot = macho.bottomRadius ?? mR * 0.76;
  const gap = 0.022;
  const hx = -(hR + gap / 2), mx = mR + gap / 2;

  // 1. Stationary base: chrome studio tripod bongo stand + center clamp bracket
  const spread = 0.22;
  const footR = 0.013;
  const hubY = 0.22;
  shop.shaft(stand.of, [0, hubY * 0.45, 0], stand.wall, baseY + 0.06 - hubY * 0.45, 'y');
  shop.shaft('rubber', [0, hubY - 0.016, 0], stand.wall * 1.7, 0.032, 'y');
  shop.shaft('rubber', [0, baseY * 0.62, 0], stand.wall * 1.5, 0.028, 'y');
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3 + Math.PI / 6;
    const ca = Math.cos(a), sa = Math.sin(a);
    const foot = [spread * ca, footR, spread * sa];
    tubeLine(shop, stand.of, [[0, hubY, 0], [spread * 0.55 * ca, hubY * 0.52, spread * 0.55 * sa], foot], 0.0055);
    tubeLine(shop, stand.of, [[0, hubY * 0.52, 0], [spread * 0.55 * ca, hubY * 0.52, spread * 0.55 * sa]], 0.004);
    shop.shaft('rubber', [foot[0], 0, foot[2]], footR, footR * 1.5, 'y');
  }
  // C-clamp saddle holding the center bridge block
  shop.block(stand.of, [0, baseY + 0.05, 0], [0.044, 0.024, 0.048]);
  shop.box(stand.of, [0, (baseY + 0.065) / 2, -spread / 4], [Math.sqrt(3) * spread + 2 * footR, baseY + 0.065, 1.5 * spread + 2 * footR]);

  // 2. Center hardwood bridge block joining hembra and macho
  shop.block(hembra.of, [0, baseY + hH * 0.55, 0], [gap + 0.026, 0.068, 0.048]);
  shop.shaft('chrome', [0, baseY + hH * 0.55, -0.026], 0.006, 0.052, 'z');
  shop.box(hembra.of, [0, baseY + hH * 0.55, 0], [gap + 0.028, 0.070, 0.056]);

  // 3. Hembra (8.5") tapered stave maple shell
  profileShell(shop, hembra.of, [hx, baseY, 0], bongoStations(hR, hBot, hH), hembra.wall, { axis: 'y' });
  shop.box(hembra.of, [hx, baseY + hH / 2, 0], [2 * hR, hH, 2 * hR]);

  // 4. Hembra chrome hoop, 4 long tuning hooks, and signature steel bottom band
  const hTopY = baseY + hH;
  drawHoopRing(shop, rims, [hx, 0, 0], hR, hTopY - rims.height + 0.004, {
    rodLen: hH * 0.78, rodDir: -1, metal: rims.of, bottom: true
  });
  shop.lathe(rims.of, [hx, baseY + 0.012, 0], [
    [hBot + 0.001, 0], [hBot + 0.004, 0], [hBot + 0.004, 0.014], [hBot + 0.001, 0.014], [hBot + 0.001, 0]
  ], null, null, 'y');
  shop.weigh(rims.of, 2 * Math.PI * hBot * 0.003 * 0.014);
  shop.box(rims.of, [hx, baseY + hH * 0.52, 0], [2 * (hR + rims.wall + 0.010), hH * 0.94, 2 * (hR + rims.wall + 0.010)]);

  // 5. Hembra rawhide head (calfskin, channel 0)
  drumHead(shop, hhead, [hx, hTopY, 0], hR, 'y', { channel: 0, move: [0, -0.10, 0] }, { dir: 1, collar: 0.010 });
  shop.box(hhead.of, [hx, hTopY, 0], [2 * (hR + 0.004), 0.016, 2 * (hR + 0.004)]);

  // 6. Macho (7") tapered stave maple shell
  profileShell(shop, macho.of, [mx, baseY, 0], bongoStations(mR, mBot, mH), macho.wall, { axis: 'y' });
  shop.box(macho.of, [mx, baseY + mH / 2, 0], [2 * mR, mH, 2 * mR]);

  // 7. Macho chrome hoop, 4 long tuning hooks, and steel bottom band
  const mTopY = baseY + mH;
  drawHoopRing(shop, rims, [mx, 0, 0], mR, mTopY - rims.height + 0.004, {
    rodLen: mH * 0.78, rodDir: -1, metal: rims.of, bottom: true
  });
  shop.lathe(rims.of, [mx, baseY + 0.012, 0], [
    [mBot + 0.001, 0], [mBot + 0.004, 0], [mBot + 0.004, 0.014], [mBot + 0.001, 0.014], [mBot + 0.001, 0]
  ], null, null, 'y');
  shop.weigh(rims.of, 2 * Math.PI * mBot * 0.003 * 0.014);
  shop.box(rims.of, [mx, baseY + mH * 0.52, 0], [2 * (mR + rims.wall + 0.010), mH * 0.94, 2 * (mR + rims.wall + 0.010)]);

  // 8. Macho rawhide head (calfskin, channel 1)
  drumHead(shop, mhead, [mx, mTopY, 0], mR, 'y', { channel: 1, move: [0, -0.08, 0] }, { dir: 1, collar: 0.010 });
  shop.box(mhead.of, [mx, mTopY, 0], [2 * (mR + 0.004), 0.016, 2 * (mR + 0.004)]);

  // 9 & 10. Blue moving hand strikers over hembra (ch 0) and macho (ch 1)
  topBeater(shop, lhand, [hx, hTopY + hhead.wall, 0.01], 0, { lift: 0.05, dirZ: 1, handPad: true, padR: 0.028 });
  topBeater(shop, rhand, [mx, mTopY + mhead.wall, 0.01], 1, { lift: 0.05, dirZ: 1, handPad: true, padR: 0.025 });

  // Acoustics
  const rHembra = headPitchRatio(hhead, hR, ref.hhead);
  const rMacho = headPitchRatio(mhead, mR, ref.mhead);
  const ratio = Math.sqrt(rHembra * rMacho);
  const loss = Math.sqrt(shellLoss(hembra, ref.hembra) * shellLoss(macho, ref.macho)) * hoopLoss(rims, ref.hoop);
  const controls = strikeControls(lhand.of, ref.hand, loss);

  // Low notes (< 67, including note 0 and 64) strike hembra (ch 0); high notes (>= 67) strike macho (ch 1)
  const frame = (note, force) => note < 67 ? [force, 0] : [0, force];

  return fitted(fit.type, fit.model, { radius: [hR, mR] }, [[hx, hTopY, 0], [mx, mTopY, 0]],
    [{ note: 0, channel: 0, part: 'hhead', ratio, controls }], frame);
}
