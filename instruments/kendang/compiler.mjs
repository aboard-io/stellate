// Javanese kendang (kendhang gendhing): asymmetric tapered walnut barrel on a wooden
// X-cradle stand (plangkan), rawhide lacing with sliding tension rings, unloaded natural
// big and small heads, and stroke-routed blue hand strikers.
import { fitted } from '../../tools/instruments/core.mjs';
import {
  profileShell, radiusAtHeight, cradleHeight, barrelStations, drumHead, headPitchRatio, drawLacing,
  shellLoss, hoopLoss, strikeControls, sideBeater, tubeLine
} from '../../parts/wdrum/helpers.mjs';

export const optional = ['bigRadius', 'belly'];

export function reference(g, parts) {
  const { body, janget, big, small, lhand } = parts;
  const rS = body.radius;
  const rB = body.bigRadius ?? rS * 1.57;
  return {
    shell: { of: body.of, radius: rS, bigRadius: rB, height: body.height, wall: body.wall, belly: body.belly ?? rB * 1.08 },
    hoop: { of: janget.of, wall: janget.wall, height: janget.height },
    big: { of: big.of, radius: rB, wall: big.wall, tension: big.tension },
    small: { of: small.of, radius: rS, wall: small.wall, tension: small.tension },
    hand: lhand.of
  };
}

export function compile(parts, fit, g, shop) {
  const { stand, body, janget, big, small, lhand, rhand } = parts;
  const ref = fit.data;
  const rS = body.radius;
  const rB = body.bigRadius ?? rS * 1.57;
  const belly = body.belly ?? rB * 1.08;
  const L = body.height;
  const x0 = -L / 2;
  const centerY = stand.height;

  // 1. Stationary base: Javanese folding X-cradle stand (plangkan) supporting asymmetric shell
  const stations = barrelStations(L, rB, belly, rS, 18, 0.32);
  const xFrames = [-L * 0.22, L * 0.22];
  const spreadZ = 0.16;
  const topY = centerY-belly-.012;
  const w = stand.wall;
  for (const fx of xFrames) {
    shop.block(stand.of,[fx,topY-.008,0],[w,.016,spreadZ*1.7]);
    // Crossed wooden X-legs rising from studio floor (y = 0) to cradle the barrel
    tubeLine(shop, stand.of, [[fx, 0.012, -spreadZ], [fx, topY * 0.52, 0], [fx, topY, spreadZ * 0.82]], w * 0.55);
    tubeLine(shop, stand.of, [[fx, 0.012, spreadZ], [fx, topY * 0.52, 0], [fx, topY, -spreadZ * 0.82]], w * 0.55);
    // Rubber floor pads under legs
    for (const sz of [-1, 1]) {
      shop.shaft('rubber', [fx, 0, sz * spreadZ], 0.014, 0.016, 'y');
      // Cross rail under a padded saddle
      const u=fx+L/2;
      const radius=radiusAtHeight(stations,u);
      const h=cradleHeight(centerY,radius,.065,.026,0)-topY;
      shop.block('rubber',[fx,topY+h/2,sz*.065],[.024,h,.026]);
    }
  }
  // Two horizontal stretcher rails joining the two X-frames
  shop.block(stand.of, [0, topY * 0.52, 0], [L * 0.48, w, w]);
  for (const sz of [-1, 1]) {
    shop.block(stand.of, [0, 0.055, sz * spreadZ * 0.72], [L * 0.48, w * 0.85, w * 0.85]);
  }
  shop.box(stand.of, [0, (topY + 0.01) / 2, 0], [L * 0.48 + w, topY + 0.01, 2 * (spreadZ + 0.016)]);

  // 2. Asymmetric tapered Javanese barrel shell (wide belly at 32%, long taper to small head)

  profileShell(shop, body.of, [x0, centerY, 0], stations, body.wall, { axis: 'x' });
  shop.box(body.of, [0, centerY, 0], [L, 2 * belly, 2 * belly]);

  // 3. Rawhide lacing (janget) + 6 sliding leather/brass tension rings
  drawLacing(shop, janget.of, [x0, centerY, 0], stations, janget.lugs, {
    axis: 'x', strandR: janget.wall, twist: 0.65,
    rings: 6, ringOf: 'brass', ringR: 0.013
  });
  shop.box(janget.of, [0, centerY, 0], [L * 0.96, 2 * (belly + 0.016), 2 * (belly + 0.016)]);

  // 4. Large bass head (bem, facing -X) — unloaded natural rawhide + braided wengku rim
  const lMotion = { channel: 0, move: [0.14, 0, 0] };
  drumHead(shop, big, [x0, centerY, 0], rB, 'x', lMotion, {
    dir: -1, collar: 0.020, rimRing: 0.016, rimOf: janget.of
  });
  shop.box(big.of, [x0, centerY, 0], [0.030, 2 * (rB + 0.016), 2 * (rB + 0.016)]);

  // 5. Small treble head (kempyang, facing +X) — unloaded natural rawhide + braided wengku rim
  const rMotion = { channel: 1, move: [-0.11, 0, 0] };
  drumHead(shop, small, [x0 + L, centerY, 0], rS, 'x', rMotion, {
    dir: 1, collar: 0.018, rimRing: 0.014, rimOf: janget.of
  });
  shop.box(small.of, [x0 + L, centerY, 0], [0.028, 2 * (rS + 0.014), 2 * (rS + 0.014)]);

  // 6 & 7. Left (big head, ch 0) and right (small head, ch 1) blue moving hand strikers
  sideBeater(shop, lhand, [x0 - big.wall, centerY, 0], -1, 0, {
    lift: 0.06, handPad: true, padR: 0.032
  });
  sideBeater(shop, rhand, [x0 + L + small.wall, centerY, 0], 1, 1, {
    lift: 0.052, handPad: true, padR: 0.026
  });

  // Acoustics
  const rBig = headPitchRatio(big, rB, ref.big);
  const rSmall = headPitchRatio(small, rS, ref.small);
  const ratio = Math.sqrt(rBig * rSmall);
  const loss = shellLoss(body, ref.shell) * hoopLoss(janget, ref.hoop);
  const controls = strikeControls(lhand.of, ref.hand, loss);

  // Match HandStrokes.inc KENDANG_STROKES (11 strokes):
  // 0:dah(L) 1:ket(L) 2:tak(R) 3:tung(R) 4:dhung(L) 5:lung(R) 6:tok(R) 7:ndang(B) 8:dlang(B) 9:dlong(B) 10:hen(L)
  const strokes = [
    [1, 0], [1, 0], [0, 1], [0, 1], [1, 0], [0, 1],
    [0, 1], [1, 1], [1, 1], [1, 1], [1, 0]
  ];
  const frame = (note, force) => {
    const [l, rr] = strokes[(((note % 12) + 12) % 12) % 11];
    return [l * force, rr * force];
  };

  return fitted(fit.type, fit.model, { radius: [rB, rS] }, [[x0, centerY, 0], [x0 + L, centerY, 0]],
    [{ note: 0, channel: 0, part: 'big', ratio, controls }], frame);
}
