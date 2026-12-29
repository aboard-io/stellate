// Forged steel musical cowbell (8-inch mambo bell): flattened tapered hollow shell
// with closed butt cap, welded side seam, eye-bolt clamp on a studio mount stand,
// and maple beater stick with blue moving pivot/grip.
import { fitted, material, point, speed } from '../../tools/instruments/core.mjs';
import { strikeControls, topBeater } from '../../parts/wdrum/helpers.mjs';

export const optional = ['mouthHeight', 'buttRadius'];

export function reference(g, parts) {
  const { bell, beater } = parts;
  return {
    bell: { of: bell.of, radius: bell.radius, height: bell.height, wall: bell.wall },
    stick: beater.of
  };
}

export function compile(parts, fit, g, shop) {
  const { stand, bell, beater } = parts;
  const ref = fit.data;
  const L = bell.height; // 0.203 m length along +Z
  const mouthR = bell.radius; // half mouth width = 0.066 m -> 13.2 cm wide mouth
  const mouthH = bell.mouthHeight ?? mouthR * 0.85; // 5.6 cm mouth height
  const buttR = bell.buttRadius ?? mouthR * 0.47;
  const bellY = stand.height;
  const z0 = -L * 0.45;

  // 1. Stationary base: weighted cast-iron tabletop disc + vertical chrome mounting post
  const baseR = stand.width / 2;
  shop.shaft(stand.of, [0, .004, z0 - 0.02], baseR, stand.wall, 'y');
  shop.shaft('rubber', [0, 0, z0 - 0.02], baseR + 0.004, 0.004, 'y');
  shop.shaft('chrome', [0, stand.wall, z0 - 0.02], 0.007, bellY - stand.wall + 0.018, 'y');
  shop.box(stand.of, [0, (bellY + 0.02) / 2, z0 - 0.02], [2 * (baseR + 0.004), bellY + 0.02, 2 * (baseR + 0.004)]);

  // 2. Chrome eye-bolt mounting clamp & winged thumbscrew at the butt of the bell
  shop.block('chrome', [0, bellY, z0 - 0.014], [0.032, 0.028, 0.030]);
  shop.shaft('chrome', [0, bellY + 0.014, z0 - 0.020], 0.0045, 0.028, 'y');
  // Wingnut crossbar on top of eye-bolt
  shop.block('chrome', [0, bellY + 0.042, z0 - 0.020], [0.038, 0.008, 0.008]);
  shop.box('chrome', [0, bellY + 0.012, z0 - 0.016], [0.042, 0.068, 0.038]);

  // 3. Forged hollow flattened tapered cowbell body (open mouth facing +Z)
  const bellMotion = { channel: 0, move: [0, -0.07, 0] };
  const segs = 8;
  const pts = Array.from({ length: segs + 1 }, (_, i) => [0, 0, L * i / segs]);
  // Outer tapered flattened bell tube
  shop.add(bell.of, [0, bellY, z0], {
    line: pts.map(point),
    radius: shop.cm(mouthR),
    inlet: shop.cm(buttR),
    depth: shop.cm(mouthH)
  }, bellMotion);
  // Closed forged butt cap at z = z0
  const buttH = mouthH * (buttR / mouthR);
  shop.block(bell.of, [0, bellY, z0 + 0.002], [buttR * 1.9, buttH * 0.92, 0.006], bellMotion);
  // Welded seam ridge running along the +X side edge
  const seamPts = Array.from({ length: 5 }, (_, i) => {
    const f = i / 4;
    return [buttR + (mouthR - buttR) * f, 0, L * f];
  });
  shop.add(bell.of, [0, bellY, z0], { line: seamPts.map(point), radius: shop.cm(0.003) }, bellMotion);
  // Weigh hollow flattened tapered shell accurately (elliptical perimeter approx)
  const avgA = (mouthR + buttR) / 2;
  const avgB = (mouthH + buttH) / 4;
  const perim = Math.PI * (3 * (avgA + avgB) - Math.sqrt((3 * avgA + avgB) * (avgA + 3 * avgB)));
  shop.weigh(bell.of, perim * L * bell.wall);
  shop.box(bell.of, [0, bellY, z0 + L / 2], [2 * (mouthR + 0.004), mouthH + 0.008, L + 0.008]);

  // 4. Maple cowbell beater stick (channel 0) swinging down onto the mouth lip
  const hitZ = z0 + L * 0.72;
  const hitY = bellY + mouthH * 0.44;
  topBeater(shop, beater, [0, hitY, hitZ], 0, { lift: 0.055, dirZ: 1 });

  // Acoustics: idiophone metal shell bending modes: f ~ waveSpeed * wall / length^2
  const ratio = speed(bell.of, ref.bell.of) * (bell.wall / ref.bell.wall) * ((ref.bell.height / L) ** 2);
  const loss = (material(bell.of).loss / material(ref.bell.of).loss) * (L / ref.bell.height) * (ref.bell.wall / bell.wall);
  const controls = strikeControls(beater.of, ref.stick, loss);

  return fitted(fit.type, fit.model, { length: [L] }, [[0, bellY, z0 + L]],
    [{ note: 0, channel: 0, part: 'bell', ratio, controls }], (_, force) => [force]);
}
