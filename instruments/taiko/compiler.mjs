// Nagado-daiko (1.6-shaku taiko): curved barrel shell, tacked cowhide heads,
// iron carrying rings, low wooden cross-stand, and paired bachi sticks.
import { fitted, point } from '../../tools/instruments/core.mjs';
import {
  profileShell, barrelStations, drumHead, headPitchRatio,
  shellLoss, strikeControls, topBeater, tubeLine
} from '../../parts/wdrum/helpers.mjs';

export const optional = ['belly'];

export function reference(g, parts) {
  const { body, top, bottom, left, right } = parts;
  return {
    shell: { of: body.of, radius: body.radius, height: body.height, wall: body.wall, belly: body.belly ?? body.radius * 1.16 },
    top: { of: top.of, radius: body.radius, wall: top.wall, tension: top.tension },
    bottom: { of: bottom.of, radius: body.radius, wall: bottom.wall, tension: bottom.tension },
    stick: left.of,
    stick2: right.of
  };
}

export function compile(parts, fit, g, shop) {
  const { stand, body, top, bottom, left, right } = parts;
  const ref = fit.data;
  const r = body.radius;
  const h = body.height;
  const belly = body.belly ?? r * 1.16;
  const baseY = stand.height;

  // 1. Stationary base: traditional 4-post wooden cradle stand (hira-dai)
  const legSpread = r-body.wall/2;
  const legW = stand.wall;
  // Cross beams along X and Z near floor
  shop.block(stand.of, [0, 0.055, 0], [legSpread * 2, 0.05, legW]);
  shop.block(stand.of, [0, 0.055, 0], [legW, 0.05, legSpread * 2]);
  // 4 upright cradle posts with rubber cushion tips supporting the barrel rim
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const x = legSpread * Math.cos(a), z = legSpread * Math.sin(a);
    shop.block(stand.of, [x, (baseY-.019) / 2, z], [legW, baseY-.019, legW]);
    shop.block('rubber', [x, baseY - 0.011, z], [legW * 1.1, 0.016, legW * 1.1]);
  }
  shop.box(stand.of, [0, (baseY + 0.016) / 2, 0], [2 * (legSpread + legW / 2), baseY + 0.016, 2 * (legSpread + legW / 2)]);

  // 2. Curved hollowed hardwood barrel shell (nagado)
  const stations = barrelStations(h, r, belly, r, 16, 0.5);
  profileShell(shop, body.of, [0, baseY, 0], stations, body.wall, { axis: 'y' });
  shop.box(body.of, [0, baseY + h / 2, 0], [2 * belly, h, 2 * belly]);

  // 3 & 4. Left and right iron carrying rings (kan) mounted on barrel belly
  const ringY = baseY + h * 0.5;
  for (const side of [-1, 1]) {
    const xPlate = side * (belly + 0.003);
    // Decorative escutcheon plate
    shop.block('iron', [xPlate, ringY, 0], [0.008, 0.055, 0.055]);
    // Hanging iron ring loop
    const pts = [];
    const ringR = 0.036;
    for (let k = 0; k <= 14; k++) {
      const a = 2 * Math.PI * k / 14;
      pts.push([side * (belly + 0.018), ringY - ringR + ringR * Math.cos(a), ringR * Math.sin(a)]);
    }
    tubeLine(shop, 'iron', pts, 0.0055);
    shop.box('iron', [side * (belly + 0.014), ringY - ringR, 0], [0.036, ringR * 2.2, ringR * 2.2]);
  }

  // 5. Bottom cowhide head + decorative tack row (byo)
  const headMotion = { channel: 0, move: [0, -0.14, 0] };
  const headMotionR = { channel: 1, move: [0, -0.14, 0] };
  drumHead(shop, bottom, [0, baseY, 0], r, 'y', null, { dir: -1, collar: 0.038 });
  const nTacks = 24;
  for (let i = 0; i < nTacks; i++) {
    const a = 2 * Math.PI * i / nTacks;
    const rt = r + 0.006;
    shop.shaft('iron', [rt * Math.cos(a), baseY + 0.022, rt * Math.sin(a)], 0.0045, 0.008, 'y');
  }
  shop.box(bottom.of, [0, baseY + 0.018, 0], [2 * (r + 0.012), 0.042, 2 * (r + 0.012)]);

  // 6. Top cowhide batter head + double row of tacks (byo)
  const topY = baseY + h;
  drumHead(shop, top, [0, topY, 0], r, 'y', headMotion, { dir: 1, collar: 0.044 });
  for (const [rowOff, phase] of [[0.016, 0], [0.032, 0.5]]) {
    for (let i = 0; i < nTacks; i++) {
      const a = 2 * Math.PI * (i + phase) / nTacks;
      const rt = r + 0.006;
      shop.shaft('iron', [rt * Math.cos(a), topY - rowOff, rt * Math.sin(a)], 0.0045, 0.008, 'y');
    }
  }
  shop.box(top.of, [0, topY - 0.015, 0], [2 * (r + 0.012), 0.052, 2 * (r + 0.012)]);

  // 7 & 8. Paired heavy bachi sticks swinging onto the top head (left = ch 0, right = ch 1)
  topBeater(shop, left, [-0.045, topY + top.wall, 0.02], 0, { lift: 0.075, dirZ: 1 });
  topBeater(shop, right, [0.045, topY + top.wall, 0.02], 1, { lift: 0.075, dirZ: 1 });

  // Acoustics: both heads contribute (top batter primary, bottom resonant secondary)
  const rTop = headPitchRatio(top, r, ref.top);
  const rBot = headPitchRatio(bottom, r, ref.bottom);
  const ratio = (rTop ** 0.7) * (rBot ** 0.3);
  const loss = shellLoss(body, ref.shell);
  const controls = strikeControls(left.of, ref.stick, loss);

  // Alternate left (ch 0) and right (ch 1) bachi by note parity; note 0 hits ch 0 for wear test.
  const frame = (note, force) => note % 2 === 0 ? [force, 0] : [0, force];

  return fitted(fit.type, fit.model, { radius: [r] }, [[0, topY, 0]],
    [{ note: 0, channel: 0, part: 'top', ratio, controls }], frame);
}
