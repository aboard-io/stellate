// Afro-Cuban conga (11.75" x 30"): tall curved stave maple barrel on a low chrome
// basket stand, twin reinforcing bands, 6 heavy side lug plates and tuning hooks,
// thick rawhide head, and paired alternating blue hand strikers.
import { fitted } from '../../tools/instruments/core.mjs';
import {
  profileShell, radiusAtHeight, barrelStations, drumHead, headPitchRatio, drawHoopRing,
  shellLoss, hoopLoss, strikeControls, topBeater, tubeLine
} from '../../parts/wdrum/helpers.mjs';

export const optional = ['belly', 'bottomRadius'];

export function reference(g, parts) {
  const { body, rim, head, lhand } = parts;
  return {
    shell: { of: body.of, radius: body.radius, height: body.height, wall: body.wall, belly: body.belly ?? body.radius * 1.29 },
    hoop: { of: rim.of, wall: rim.wall, height: rim.height },
    head: { of: head.of, radius: body.radius, wall: head.wall, tension: head.tension },
    hand: lhand.of
  };
}

export function compile(parts, fit, g, shop) {
  const { basket, body, rim, head, lhand, rhand } = parts;
  const ref = fit.data;
  const r = body.radius, h = body.height;
  const belly = body.belly ?? r * 1.29;
  const rBot = body.bottomRadius ?? r * 0.79;
  const baseY = basket.height;
  const topY = baseY + h;

  // 1. Stationary base: low chrome studio basket stand lifting the open bass port 4 cm off floor
  const ringR = rBot + .057;
  const cradleY = baseY + 0.16;
  const footR = 0.013;
  // Lower floor ring
  shop.lathe(basket.of, [0, 0.016, 0], [
    [ringR, 0], [ringR + 0.008, 0], [ringR + 0.008, 0.010], [ringR, 0.010], [ringR, 0]
  ], null, null, 'y');
  shop.weigh(basket.of, 2 * Math.PI * ringR * 0.008 * 0.010);
  // Upper padded cradle ring gripping lower taper
  const stations = barrelStations(h,rBot,belly,r,18,.62);
  const upperR = radiusAtHeight(stations,cradleY+.010-baseY)+.004;
  shop.lathe('rubber', [0, cradleY - 0.010, 0], [
    [upperR - 0.004, 0], [upperR + 0.008, 0], [upperR + 0.008, 0.020], [upperR - 0.004, 0.020], [upperR - 0.004, 0]
  ], null, null, 'y');
  shop.weigh('rubber', 2 * Math.PI * upperR * 0.012 * 0.020);
  // 3 vertical basket struts + floor rubber feet
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3 + Math.PI / 6;
    const ca = Math.cos(a), sa = Math.sin(a);
    tubeLine(shop, basket.of, [
      [ringR * ca, 0.016, ringR * sa],
      [(ringR + 0.008) * ca, cradleY * 0.5, (ringR + 0.008) * sa],
      [upperR * ca, cradleY, upperR * sa]
    ], basket.wall);
    // Floor rubber foot sitting at y = 0
    shop.shaft('rubber', [(ringR + 0.012) * ca, 0, (ringR + 0.012) * sa], footR, 0.018, 'y');
  }
  shop.box(basket.of, [0, (cradleY + 0.012) / 2, 0], [2 * (ringR + 0.018), cradleY + 0.012, 2 * (ringR + 0.018)]);

  // 2. Tall graceful stave barrel shell (high shoulder belly at 62%, narrow base with rubber boot)

  profileShell(shop, body.of, [0, baseY, 0], stations, body.wall, { axis: 'y' });
  // Protective rubber base ring glued to bottom rim of shell
  shop.lathe('rubber', [0, baseY - 0.006, 0], [
    [rBot - body.wall, 0], [rBot + 0.004, 0], [rBot + 0.004, 0.018], [rBot - body.wall, 0.018], [rBot - body.wall, 0]
  ], null, null, 'y');
  shop.weigh('rubber', 2 * Math.PI * rBot * 0.016 * 0.018);
  shop.box(body.of, [0, baseY + h / 2, 0], [2 * belly, h + 0.012, 2 * belly]);

  // 3. Twin chrome reinforcing barrel bands around lower and mid-upper taper
  const radiusAt = frac => {
    const f = frac * (stations.length - 1);
    const i = Math.min(stations.length - 2, Math.floor(f));
    const t = f - i;
    return stations[i][1] + (stations[i + 1][1] - stations[i][1]) * t;
  };
  for (const frac of [0.22, 0.72]) {
    const br = radiusAt(frac);
    shop.lathe('chrome', [0, baseY + h * frac, 0], [
      [br, 0], [br + 0.0025, 0], [br + 0.0025, 0.018], [br, 0.018], [br, 0]
    ], null, null, 'y');
    shop.weigh('chrome', 2 * Math.PI * br * 0.0025 * 0.018);
  }
  shop.box('chrome', [0, baseY + h * 0.48, 0], [2 * (belly + 0.004), h * 0.54, 2 * (belly + 0.004)]);

  // 4. Curved chrome comfort rim + 6 heavy side-mounted lug plates & long tuning hooks
  const yHoop = topY - rim.height + 0.004;
  drawHoopRing(shop, rim, [0, 0, 0], r, yHoop, {
    rodLen: 0.145, rodDir: -1, metal: rim.of, bottom: true
  });
  // Heavy heart/teardrop side lug backing plates on the shoulder
  const lugY = yHoop - 0.145;
  const rLug = radiusAt((lugY - baseY) / h);
  for (let i = 0; i < rim.lugs; i++) {
    const a = 2 * Math.PI * i / rim.lugs + Math.PI / rim.lugs;
    shop.shaft(rim.of, [(rLug + 0.004) * Math.cos(a), lugY - 0.025, (rLug + 0.004) * Math.sin(a)], 0.014, 0.052, 'y');
  }
  shop.box(rim.of, [0, topY - 0.085, 0], [2 * (belly + 0.004), 0.195, 2 * (belly + 0.004)]);

  // 5. Thick natural rawhide head (calfskin)
  drumHead(shop, head, [0, topY, 0], r, 'y', { channel: 0, move: [0, -0.12, 0] }, { dir: 1, collar: 0.014 });
  shop.box(head.of, [0, topY, 0], [2 * (r + 0.005), 0.020, 2 * (r + 0.005)]);

  // 6 & 7. Paired alternating blue hand strikers (left ch 0, right ch 1)
  topBeater(shop, lhand, [-0.042, topY + head.wall, 0.015], 0, { lift: 0.055, dirZ: 1, handPad: true, padR: 0.032 });
  topBeater(shop, rhand, [0.042, topY + head.wall, 0.015], 1, { lift: 0.055, dirZ: 1, handPad: true, padR: 0.032 });

  // Acoustics
  const ratio = headPitchRatio(head, r, ref.head);
  const loss = shellLoss(body, ref.shell) * hoopLoss(rim, ref.hoop);
  const controls = strikeControls(lhand.of, ref.hand, loss);

  // Alternate left (ch 0, incl. note 0 & 64) and right (ch 1) hands by note parity
  const frame = (note, force) => note % 2 === 0 ? [force, 0] : [0, force];

  return fitted(fit.type, fit.model, { radius: [r] }, [[0, topY, 0]],
    [{ note: 0, channel: 0, part: 'head', ratio, controls }], frame);
}
