// Brazilian samba surdo (20" x 55 cm): tall spun aluminium shell with rolled beads,
// 3 studio floor legs, 10 full-height external tension rods, heavy felt baqueta mallet,
// and blue left-hand muting striker.
import { fitted } from '../../tools/instruments/core.mjs';
import {
  profileShell, drumHead, headPitchRatio, shellLoss,
  hoopLoss, strikeControls, topBeater, tubeLine
} from '../../parts/wdrum/helpers.mjs';

export function reference(g, parts) {
  const { body, rims, top, bottom, mallet } = parts;
  return {
    shell: { of: body.of, radius: body.radius, height: body.height, wall: body.wall },
    hoop: { of: rims.of, wall: rims.wall, height: rims.height },
    top: { of: top.of, radius: body.radius, wall: top.wall, tension: top.tension },
    bottom: { of: bottom.of, radius: body.radius, wall: bottom.wall, tension: bottom.tension },
    mallet: mallet.of
  };
}

export function compile(parts, fit, g, shop) {
  const { legs, body, rims, top, bottom, mallet, mute } = parts;
  const ref = fit.data;
  const r = body.radius, h = body.height;
  const baseY = legs.height;
  const topY = baseY + h;

  // 1. Stationary base: 3 angled chrome surdo floor legs with shell brackets & rubber feet
  const legSpread = r + 0.055;
  const footR = 0.015;
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3 + Math.PI / 6;
    const ca = Math.cos(a), sa = Math.sin(a);
    const clampY = baseY + 0.12;
    // Clamp bracket on lower shell
    shop.shaft(legs.of, [(r + 0.014) * ca, clampY - 0.025, (r + 0.014) * sa], 0.012, 0.05, 'y');
    // Splayed tubular floor leg
    tubeLine(shop, legs.of, [
      [(r + 0.018) * ca, clampY, (r + 0.018) * sa],
      [(r + 0.036) * ca, baseY * 0.6, (r + 0.036) * sa],
      [legSpread * ca, footR, legSpread * sa]
    ], legs.wall);
    // Rubber foot on studio floor (y = 0)
    shop.shaft('rubber', [legSpread * ca, 0, legSpread * sa], footR, footR * 1.5, 'y');
  }
  shop.box(legs.of, [0, (baseY + 0.145) / 2, -legSpread / 4], [Math.sqrt(3) * legSpread + 2 * footR, baseY + 0.145, 1.5 * legSpread + 2 * footR]);

  // 2. Spun aluminium cylinder shell with 3 rolled reinforcing beads
  const stations = [
    [0, r + 0.002], [0.008, r],
    [h * 0.24, r], [h * 0.26, r + 0.003], [h * 0.28, r],
    [h * 0.48, r], [h * 0.50, r + 0.003], [h * 0.52, r],
    [h * 0.72, r], [h * 0.74, r + 0.003], [h * 0.76, r],
    [h - 0.008, r], [h, r + 0.002]
  ];
  profileShell(shop, body.of, [0, baseY, 0], stations, body.wall, { axis: 'y' });
  shop.box(body.of, [0, baseY + h / 2, 0], [2 * (r + 0.004), h, 2 * (r + 0.004)]);

  // 3. Bottom resonant head + bottom counterhoop
  const edge = r + rims.wall;
  drumHead(shop, bottom, [0, baseY, 0], r, 'y', null, { dir: -1 });
  shop.lathe(rims.of, [0, baseY - 0.004, 0], [
    [r, 0], [edge, 0], [edge + 0.003, rims.height * 0.85], [edge, rims.height], [r, rims.height], [r, 0]
  ], null, null, 'y');
  shop.weigh(rims.of, 2 * Math.PI * (r + rims.wall / 2) * rims.wall * rims.height);
  shop.box(rims.of, [0, baseY + rims.height * 0.4, 0], [2 * (edge + 0.004), rims.height + 0.008, 2 * (edge + 0.004)]);

  // 4. Top counterhoop + 10 full-height external tension rods with center turnbuckles
  const yTopHoop = topY - rims.height + 0.005;
  shop.lathe(rims.of, [0, yTopHoop, 0], [
    [r, 0], [edge, 0], [edge + 0.003, rims.height * 0.85], [edge, rims.height], [r, rims.height], [r, 0]
  ], null, null, 'y');
  shop.weigh(rims.of, 2 * Math.PI * (r + rims.wall / 2) * rims.wall * rims.height);
  for (let i = 0; i < rims.lugs; i++) {
    const a = 2 * Math.PI * i / rims.lugs;
    const rx = (edge + 0.008) * Math.cos(a), rz = (edge + 0.008) * Math.sin(a);
    // Full-length tension rod running from bottom hoop to top hoop
    shop.shaft(rims.of, [rx, baseY, rz], 0.0025, h + 0.01, 'y');
    // Center barrel nut / turnbuckle
    shop.shaft(rims.of, [rx, baseY + h * 0.5 - 0.018, rz], 0.006, 0.036, 'y');
    // Top & bottom tuning claw ears
    shop.shaft(rims.of, [rx, yTopHoop + 0.004, rz], 0.007, 0.016, 'y');
    shop.shaft(rims.of, [rx, baseY - 0.002, rz], 0.007, 0.016, 'y');
  }
  shop.box(rims.of, [0, baseY + h / 2, 0], [2 * (edge + 0.016), h + 0.016, 2 * (edge + 0.016)]);

  // 5. Top batter head (calfskin)
  drumHead(shop, top, [0, topY, 0], r, 'y', { channel: 0, move: [0, -0.18, 0] }, { dir: 1 });
  shop.box(top.of, [0, topY + 0.004, 0], [2 * r, 0.010, 2 * r]);

  // 6. Heavy felt-headed surdo mallet (baqueta, channel 0)
  topBeater(shop, { of: 'maple', length: mallet.length, radius: mallet.radius }, [0.035, topY + top.wall, 0.01], 0, {
    lift: 0.075, dirZ: 1, malletR: 0.032, malletOf: mallet.of
  });

  // 7. Blue left-hand muting/slap pad (channel 1)
  topBeater(shop, mute, [-0.085, topY + top.wall, 0.03], 1, {
    lift: 0.06, dirZ: 1, handPad: true, padR: 0.038
  });

  // Acoustics
  const rTop = headPitchRatio(top, r, ref.top);
  const rBot = headPitchRatio(bottom, r, ref.bottom);
  const ratio = (rTop ** 0.72) * (rBot ** 0.28);
  const loss = shellLoss(body, ref.shell) * hoopLoss(rims, ref.hoop);
  const controls = strikeControls(mallet.of, ref.mallet, loss);

  // Match HandStrokes.inc SURDO_STROKES (5 strokes):
  // 0:open(mallet) 1:muted(mallet+hand) 2:middle(mallet) 3:hand(hand) 4:rim(mallet)
  const strokes = [[1, 0], [1, 1], [1, 0], [0, 1], [1, 0]];
  const frame = (note, force) => {
    const [m, hnd] = strokes[(((note % 12) + 12) % 12) % 5];
    return [m * force, hnd * force];
  };

  return fitted(fit.type, fit.model, { radius: [r] }, [[0, topY, 0]],
    [{ note: 0, channel: 0, part: 'top', ratio, controls }], frame);
}
