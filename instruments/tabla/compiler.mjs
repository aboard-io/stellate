// Tabla pair: copper bayan (bass kettle) and rosewood dayan (treble wood shell),
// each with loaded calfskin heads (syahi), braided rims, leather baddi lacing,
// maple gatta tuning dowels, red felt bida cushions, and stroke-aware blue hand strikers.
import { fitted } from '../../tools/instruments/core.mjs';
import {
  profileShell, drumHead, headPitchRatio, drawLacing,
  cushionRing, shellLoss, hoopLoss, strikeControls, topBeater
} from '../../parts/wdrum/helpers.mjs';

export const optional = ['belly', 'radius'];

export function reference(g, parts) {
  const { bayan, dayan, baddi, bhead, bsyahi, dhead, dsyahi, lhand } = parts;
  return {
    bayan: { of: bayan.of, radius: bayan.radius, height: bayan.height, wall: bayan.wall, belly: bayan.belly ?? bayan.radius * 1.22 },
    dayan: { of: dayan.of, radius: dayan.radius, height: dayan.height, wall: dayan.wall, belly: dayan.belly ?? dayan.radius * 1.44 },
    hoop: { of: baddi.of, wall: baddi.wall, height: baddi.height },
    bhead: { of: bhead.of, radius: bayan.radius, wall: bhead.wall, tension: bhead.tension },
    bsyahi: { of: bsyahi.of, radius: bsyahi.radius, wall: bsyahi.wall },
    dhead: { of: dhead.of, radius: dayan.radius, wall: dhead.wall, tension: dhead.tension },
    dsyahi: { of: dsyahi.of, radius: dsyahi.radius, wall: dsyahi.wall },
    hand: lhand.of
  };
}

export function compile(parts, fit, g, shop) {
  const { mat, bayan, dayan, baddi, bhead, bsyahi, dhead, dsyahi, lhand, rhand } = parts;
  const ref = fit.data;
  const bx = -0.155, dx = 0.145;
  const matH = mat.height;
  const ringH = 0.042;
  const bBaseY = matH + ringH;
  const dBaseY = matH + ringH;

  // 1. Stationary base: studio mat + two red felt bida cushion rings
  shop.block(mat.of, [0, matH / 2, 0], [mat.width, matH, mat.depth]);
  cushionRing(shop, 'redFelt', [bx, matH, 0], 0.090, 0.038, ringH);
  cushionRing(shop, 'redFelt', [dx, matH, 0], 0.095, 0.048, ringH);
  shop.box(mat.of, [0, (matH + ringH) / 2, 0], [mat.width, matH + ringH, mat.depth]);

  // 2. Bayan copper kettle shell (bulbous, closed bottom)
  const bR = bayan.radius, bH = bayan.height, bBelly = bayan.belly ?? bR * 1.22;
  const bStations = [
    [0, bR * 0.56],
    [bH * 0.08, bR * 0.78],
    [bH * 0.22, bBelly * 0.92],
    [bH * 0.42, bBelly],
    [bH * 0.62, bBelly * 0.97],
    [bH * 0.80, bR * 1.07],
    [bH * 0.93, bR * 1.02],
    [bH, bR]
  ];
  profileShell(shop, bayan.of, [bx, bBaseY, 0], bStations, bayan.wall, { axis: 'y', capBottom: true });
  shop.box(bayan.of, [bx, bBaseY + bH / 2, 0], [2 * bBelly, bH, 2 * bBelly]);

  // 3. Bayan leather baddi lacing + bottom ring
  drawLacing(shop, baddi.of, [bx, bBaseY, 0], bStations.slice(1), baddi.lugs, {
    axis: 'y', strandR: baddi.wall, twist: 0.45
  });
  cushionRing(shop, baddi.of, [bx, bBaseY + 0.018, 0], bR * 0.86, bR * 0.72, 0.014);
  shop.box(baddi.of, [bx, bBaseY + bH * 0.5, 0], [2 * (bBelly + 0.008), bH * 0.92, 2 * (bBelly + 0.008)]);

  // 4. Bayan loaded goatskin head (off-center black syahi + braided gajara + kinar)
  const bTopY = bBaseY + bH;
  const bMotion = { channel: 0, move: [0, -0.14, 0] };
  drumHead(shop, bhead, [bx, bTopY, 0], bR, 'y', bMotion, {
    dir: 1, rimRing: 0.014, rimOf: baddi.of, kinar: true,
    syahi: { of: bsyahi.of, radius: bsyahi.radius, wall: bsyahi.wall, offset: [0, 0, bR * 0.20] }
  });
  shop.box(bhead.of, [bx, bTopY + 0.002, 0], [2 * (bR + 0.016), 0.022, 2 * (bR + 0.016)]);

  // 5. Dayan rosewood tapered shell (thick solid hardwood walls, closed bottom)
  const dR = dayan.radius, dH = dayan.height, dBelly = dayan.belly ?? dR * 1.44;
  const dStations = [
    [0, dBelly * 0.94],
    [dH * 0.14, dBelly],
    [dH * 0.34, dBelly * 0.99],
    [dH * 0.56, dR + (dBelly - dR) * 0.68],
    [dH * 0.78, dR + (dBelly - dR) * 0.30],
    [dH * 0.94, dR * 1.04],
    [dH, dR]
  ];
  profileShell(shop, dayan.of, [dx, dBaseY, 0], dStations, dayan.wall, { axis: 'y', capBottom: true });
  shop.box(dayan.of, [dx, dBaseY + dH / 2, 0], [2 * dBelly, dH, 2 * dBelly]);

  // 6. Dayan leather baddi lacing + 8 maple gatta tuning dowels
  drawLacing(shop, baddi.of, [dx, dBaseY, 0], dStations, baddi.lugs, {
    axis: 'y', strandR: baddi.wall, twist: 0.35,
    dowels: 8, dowelOf: 'maple', dowelR: 0.011, dowelL: 0.056
  });
  cushionRing(shop, baddi.of, [dx, dBaseY + 0.014, 0], dBelly * 0.98, dBelly * 0.86, 0.013);
  shop.box(baddi.of, [dx, dBaseY + dH * 0.5, 0], [2 * (dBelly + 0.022), dH * 0.94, 2 * (dBelly + 0.022)]);

  // 7. Dayan loaded goatskin head (centered black syahi + braided gajara + kinar)
  const dTopY = dBaseY + dH;
  const dMotion = { channel: 1, move: [0, -0.11, 0] };
  drumHead(shop, dhead, [dx, dTopY, 0], dR, 'y', dMotion, {
    dir: 1, rimRing: 0.013, rimOf: baddi.of, kinar: true,
    syahi: { of: dsyahi.of, radius: dsyahi.radius, wall: dsyahi.wall }
  });
  shop.box(dhead.of, [dx, dTopY + 0.002, 0], [2 * (dR + 0.015), 0.020, 2 * (dR + 0.015)]);

  // 8 & 9. Blue moving hand strikers over bayan (ch 0) and dayan (ch 1)
  topBeater(shop, lhand, [bx, bTopY + bhead.wall + bsyahi.wall, -0.01], 0, {
    lift: 0.055, dirZ: 1, handPad: true, padR: 0.032
  });
  topBeater(shop, rhand, [dx, dTopY + dhead.wall + dsyahi.wall, 0], 1, {
    lift: 0.05, dirZ: 1, handPad: true, padR: 0.025
  });

  // Acoustics: loaded skin pitch (syahi mass lowers pitch!) + shell & lacing loss
  const rDayan = headPitchRatio(dhead, dR, ref.dhead, dsyahi, ref.dsyahi);
  const rBayan = headPitchRatio(bhead, bR, ref.bhead, bsyahi, ref.bsyahi);
  const ratio = (rDayan ** 0.65) * (rBayan ** 0.35);
  const loss = Math.sqrt(shellLoss(dayan, ref.dayan) * shellLoss(bayan, ref.bayan)) * hoopLoss(baddi, ref.hoop);
  const controls = strikeControls(lhand.of, ref.hand, loss);

  // Stroke-accurate hand animation matching HandStrokes.inc TABLA_STROKES (12 strokes):
  // 0:ge(L) 1:ke(L) 2:na(R) 3:te(R) 4:tin(R) 5:tun(R) 6:re(R) 7:dha(B) 8:tirakita(B) 9:dhin(B) 10:ghe(L) 11:kra(B)
  const strokes = [
    [1, 0], [1, 0], [0, 1], [0, 1], [0, 1], [0, 1],
    [0, 1], [1, 1], [1, 1], [1, 1], [1, 0], [1, 1]
  ];
  const frame = (note, force) => {
    const [l, r] = strokes[((note % 12) + 12) % 12];
    return [l * force, r * force];
  };

  return fitted(fit.type, fit.model, { radius: [dR, bR] }, [[dx, dTopY, 0], [bx, bTopY, 0]],
    [{ note: 0, channel: 0, part: 'bhead', ratio, controls }], frame);
}
