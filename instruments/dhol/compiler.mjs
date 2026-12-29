// Punjabi dhol: horizontal double-headed walnut barrel on a wooden studio cradle,
// crisscross rope lacing with brass tuning rings, goatskin dagga bass head,
// polyester tilli treble head, curved dagga beater, and slender cane tilli stick.
import { fitted } from '../../tools/instruments/core.mjs';
import {
  profileShell, cradleHeight, barrelStations, drumHead, headPitchRatio, drawLacing,
  shellLoss, hoopLoss, strikeControls, sideBeater
} from '../../parts/wdrum/helpers.mjs';

export const optional = ['belly'];

export function reference(g, parts) {
  const { body, rope, dagga, tilli, dstick } = parts;
  return {
    shell: { of: body.of, radius: body.radius, height: body.height, wall: body.wall, belly: body.belly ?? body.radius * 1.17 },
    hoop: { of: rope.of, wall: rope.wall, height: rope.height },
    dagga: { of: dagga.of, radius: body.radius, wall: dagga.wall, tension: dagga.tension },
    tilli: { of: tilli.of, radius: body.radius, wall: tilli.wall, tension: tilli.tension },
    stick: dstick.of
  };
}

export function compile(parts, fit, g, shop) {
  const { cradle, body, rope, dagga, tilli, dstick, tstick } = parts;
  const ref = fit.data;
  const r = body.radius, L = body.height;
  const belly = body.belly ?? r * 1.17;
  const x0 = -L / 2;
  const centerY = cradle.height; // axis center height above floor

  // 1. Stationary base: wooden studio cradle rack supporting the horizontal barrel
  const railX = L * 0.28;
  const railZ = belly * 0.72;
  const railTopY = cradleHeight(centerY,belly,railZ,cradle.wall*1.1,.010);
  const w = cradle.wall;
  // Two longitudinal padded cradle rails along X
  for (const sz of [-1, 1]) {
    shop.block(cradle.of, [0, railTopY - w / 2, sz * railZ], [railX * 2 + w * 2, w, w * 1.3]);
    shop.block('rubber', [0, railTopY + 0.005, sz * railZ], [railX * 2 + w, 0.010, w * 1.1]);
  }
  // Four upright posts + low cross-stretchers sitting firmly on y = 0
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      shop.block(cradle.of, [sx * railX, (railTopY - w) / 2, sz * railZ], [w, railTopY - w, w]);
    }
    shop.block(cradle.of, [sx * railX, 0.045, 0], [w, w, railZ * 2]);
  }
  shop.box(cradle.of, [0, (railTopY + 0.01) / 2, 0], [railX * 2 + w * 2, railTopY + 0.01, railZ * 2 + w * 1.4]);

  // 2. Curved hardwood barrel shell lying horizontally along X
  const stations = barrelStations(L, r, belly, r, 16, 0.5);
  profileShell(shop, body.of, [x0, centerY, 0], stations, body.wall, { axis: 'x' });
  shop.box(body.of, [0, centerY, 0], [L, 2 * belly, 2 * belly]);

  // 3. Crisscross rope lacing + 7 sliding brass tuning rings (challa)
  drawLacing(shop, rope.of, [x0, centerY, 0], stations, rope.lugs, {
    axis: 'x', strandR: rope.wall, twist: 0.7,
    rings: 7, ringOf: 'brass', ringR: 0.014
  });
  shop.box(rope.of, [0, centerY, 0], [L * 0.96, 2 * (belly + 0.018), 2 * (belly + 0.018)]);

  // 4. Left bass head (dagga, calfskin) facing -X
  const dMotion = { channel: 0, move: [0.14, 0, 0] };
  drumHead(shop, dagga, [x0, centerY, 0], r, 'x', dMotion, {
    dir: -1, collar: 0.028, rimRing: 0.015, rimOf: 'leather'
  });
  shop.box(dagga.of, [x0, centerY, 0], [0.036, 2 * (r + 0.015), 2 * (r + 0.015)]);

  // 5. Right treble head (tilli, polyester) facing +X
  const tMotion = { channel: 1, move: [-0.11, 0, 0] };
  drumHead(shop, tilli, [x0 + L, centerY, 0], r, 'x', tMotion, {
    dir: 1, collar: 0.024, rimRing: 0.013, rimOf: 'iron'
  });
  shop.box(tilli.of, [x0 + L, centerY, 0], [0.034, 2 * (r + 0.014), 2 * (r + 0.014)]);

  // 6. Left curved dagga bass beater (channel 0) swinging inward toward -X head
  sideBeater(shop, dstick, [x0 - dagga.wall, centerY, 0], -1, 0, {
    lift: 0.065, curved: true
  });

  // 7. Right slender cane tilli stick (channel 1) swinging inward toward +X head
  sideBeater(shop, tstick, [x0 + L + tilli.wall, centerY, 0], 1, 1, {
    lift: 0.06
  });

  // Acoustics
  const rDagga = headPitchRatio(dagga, r, ref.dagga);
  const rTilli = headPitchRatio(tilli, r, ref.tilli);
  const ratio = Math.sqrt(rDagga * rTilli);
  const loss = shellLoss(body, ref.shell) * hoopLoss(rope, ref.hoop);
  const controls = strikeControls(dstick.of, ref.stick, loss);

  // Match HandStrokes.inc DHOL_STROKES (6 strokes):
  // 0:dagga(L) 1:dagga pressed(L) 2:tilli(R) 3:tilli rim(R) 4:both(L+R) 5:tilli twice(R)
  const strokes = [[1, 0], [1, 0], [0, 1], [0, 1], [1, 1], [0, 1]];
  const frame = (note, force) => {
    const [l, rr] = strokes[(((note % 12) + 12) % 12) % 6];
    return [l * force, rr * force];
  };

  return fitted(fit.type, fit.model, { radius: [r] }, [[x0, centerY, 0], [x0 + L, centerY, 0]],
    [{ note: 0, channel: 0, part: 'dagga', ratio, controls }], frame);
}
