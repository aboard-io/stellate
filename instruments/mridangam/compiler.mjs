// Mridangam: South Indian asymmetric double-cone barrel drum on a low floor bolster,
// with 16 braided leather lacing straps (var), bass toppi head, treble valantalai head
// with centered black soru/karanai loading patch, and stroke-aware blue hand strikers.
import { fitted } from '../../tools/instruments/core.mjs';
import {
  profileShell, barrelStations, drumHead, headPitchRatio, drawLacing,
  shellLoss, hoopLoss, strikeControls, sideBeater
} from '../../parts/wdrum/helpers.mjs';

export const optional = ['leftRadius', 'belly', 'radius'];

export function reference(g, parts) {
  const { body, straps, toppi, valantalai, soru, lhand } = parts;
  const rR = body.radius;
  const rL = body.leftRadius ?? rR * 1.23;
  return {
    shell: { of: body.of, radius: rR, leftRadius: rL, height: body.height, wall: body.wall, belly: body.belly ?? rR * 1.76 },
    hoop: { of: straps.of, wall: straps.wall, height: straps.height },
    toppi: { of: toppi.of, radius: rL, wall: toppi.wall, tension: toppi.tension },
    valantalai: { of: valantalai.of, radius: rR, wall: valantalai.wall, tension: valantalai.tension },
    soru: { of: soru.of, radius: soru.radius, wall: soru.wall },
    hand: lhand.of
  };
}

export function compile(parts, fit, g, shop) {
  const { bolster, body, straps, toppi, valantalai, soru, lhand, rhand } = parts;
  const ref = fit.data;
  const rR = body.radius;
  const rL = body.leftRadius ?? rR * 1.23;
  const belly = body.belly ?? rR * 1.76;
  const L = body.height;
  const x0 = -L / 2;
  const centerY = bolster.height;

  // 1. Stationary base: low studio floor bolster with red felt resting pads
  const padZ = belly * 0.62;
  const railY = Math.max(0.03, centerY - Math.sqrt(Math.max(0.005, belly * belly - padZ * padZ)));
  const bW = 0.36;
  shop.block(bolster.of, [0, 0.012, 0], [bW, 0.024, padZ * 2 + 0.06]);
  for (const sz of [-1, 1]) {
    shop.block(bolster.of, [0, railY / 2, sz * padZ], [bW * 0.9, railY, 0.036]);
    shop.block('redFelt', [0, railY + 0.010, sz * padZ], [bW * 0.88, 0.020, 0.042]);
  }
  shop.box(bolster.of, [0, (railY + 0.020) / 2, 0], [bW, railY + 0.020, padZ * 2 + 0.06]);

  // 2. Asymmetric double-cone jackfruit/rosewood shell (wider left toppi, bulge at 44%, narrower right valantalai)
  const stations = barrelStations(L, rL, belly, rR, 18, 0.44);
  profileShell(shop, body.of, [x0, centerY, 0], stations, body.wall, { axis: 'x' });
  shop.box(body.of, [0, centerY, 0], [L, 2 * belly, 2 * belly]);

  // 3. Tight crisscrossing buffalo-leather lacing straps (var)
  drawLacing(shop, straps.of, [x0, centerY, 0], stations, straps.lugs, {
    axis: 'x', strandR: straps.wall, twist: 0.4
  });
  shop.box(straps.of, [0, centerY, 0], [L * 0.97, 2 * (belly + 0.012), 2 * (belly + 0.012)]);

  // 4. Left bass head (toppi, facing -X) with braided pinnal rim + soft flour paste patch (ravai)
  const lMotion = { channel: 0, move: [0.13, 0, 0] };
  drumHead(shop, toppi, [x0, centerY, 0], rL, 'x', lMotion, {
    dir: -1, rimRing: 0.020, rimOf: straps.of, kinar: true,
    syahi: { of: 'ivorySubstitute', radius: rL * 0.34, wall: 0.0018 }
  });
  shop.box(toppi.of, [x0, centerY, 0], [0.028, 2 * (rL + 0.020), 2 * (rL + 0.020)]);

  // 5. Right treble head (valantalai, facing +X) with centered black soru/karanai loading patch
  const rMotion = { channel: 1, move: [-0.10, 0, 0] };
  drumHead(shop, valantalai, [x0 + L, centerY, 0], rR, 'x', rMotion, {
    dir: 1, rimRing: 0.018, rimOf: straps.of, kinar: true,
    syahi: { of: soru.of, radius: soru.radius, wall: soru.wall }
  });
  shop.box(valantalai.of, [x0 + L, centerY, 0], [0.028, 2 * (rR + 0.018), 2 * (rR + 0.018)]);

  // 6 & 7. Left (toppi, ch 0) and right (valantalai, ch 1) blue moving hand strikers
  sideBeater(shop, lhand, [x0 - toppi.wall - 0.002, centerY, 0], -1, 0, {
    lift: 0.055, handPad: true, padR: 0.030
  });
  sideBeater(shop, rhand, [x0 + L + valantalai.wall + soru.wall, centerY, 0], 1, 1, {
    lift: 0.05, handPad: true, padR: 0.026
  });

  // Acoustics: loaded right head (valantalai + soru) is the tuned tonic, left toppi is bass
  const rRight = headPitchRatio(valantalai, rR, ref.valantalai, soru, ref.soru);
  const rLeft = headPitchRatio(toppi, rL, ref.toppi);
  const ratio = (rRight ** 0.65) * (rLeft ** 0.35);
  const loss = shellLoss(body, ref.shell) * hoopLoss(straps, ref.hoop);
  const controls = strikeControls(lhand.of, ref.hand, loss);

  // Match HandStrokes.inc MRIDANGAM_STROKES (12 strokes):
  // 0:thom(L) 1:tha(L) 2:nam(R) 3:thi(R) 4:dhin(R) 5:chapu(R) 6:ki(R) 7:tham(B) 8:thaka(B) 9:dhim(B) 10:gumki(L) 11:arai chapu(R)
  const strokes = [
    [1, 0], [1, 0], [0, 1], [0, 1], [0, 1], [0, 1],
    [0, 1], [1, 1], [1, 1], [1, 1], [1, 0], [0, 1]
  ];
  const frame = (note, force) => {
    const [l, rr] = strokes[((note % 12) + 12) % 12];
    return [l * force, rr * force];
  };

  return fitted(fit.type, fit.model, { radius: [rR, rL] }, [[x0 + L, centerY, 0], [x0, centerY, 0]],
    [{ note: 0, channel: 0, part: 'toppi', ratio, controls }], frame);
}
