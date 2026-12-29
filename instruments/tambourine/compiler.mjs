// Concert 10-inch double-row headed tambourine: bent maple wood frame, tacked calfskin
// head, 18 pairs of double-row brass jingles on steel pins (with grip gap), low studio
// grip stand, and blue moving hand striker with rattling jingles.
import { fitted, material, speed } from '../../tools/instruments/core.mjs';
import {
  profileShell, drumHead, headPitchRatio, shellLoss, strikeControls, topBeater
} from '../../parts/wdrum/helpers.mjs';

export function reference(g, parts) {
  const { rim, head, jingles, hand } = parts;
  return {
    shell: { of: rim.of, radius: rim.radius, height: rim.height, wall: rim.wall },
    head: { of: head.of, radius: rim.radius, wall: head.wall, tension: head.tension },
    jingles: { of: jingles.of, radius: jingles.radius, wall: jingles.wall },
    hand: hand.of
  };
}

export function compile(parts, fit, g, shop) {
  const { stand, rim, head, jingles, hand } = parts;
  const ref = fit.data;
  const r = rim.radius, h = rim.height;
  const baseY = stand.height;
  const topY = baseY + h;

  // 1. Stationary base: compact beech tabletop studio holder gripping the front hand-gap
  const clampZ = r + 0.014;
  shop.block(stand.of, [0, stand.wall / 2, clampZ/2], [stand.width, stand.wall, stand.depth+.055]);
  shop.shaft('chrome', [0, stand.wall, clampZ], 0.006, baseY + h * 0.5 - stand.wall, 'y');
  // Padded rubber grip jaw clamping the tambourine's grip zone (+Z)
  shop.block('rubber', [0, baseY + h * 0.5, r+.012], [0.044, h * 0.65, 0.024]);
  shop.box(stand.of, [0, (baseY + h * 0.85) / 2, clampZ/2], [stand.width, baseY + h * 0.85, stand.depth+.055]);

  // 2. Bent maple circular shell frame + perimeter brass head tacks
  const stations = [
    [0, r], [0.006, r], [h - 0.006, r], [h, r]
  ];
  profileShell(shop, rim.of, [0, baseY, 0], stations, rim.wall, { axis: 'y' });
  // Decorative dark recessed jingle slot frames (9 window bays around the rim, leaving +Z grip gap)
  const slotAngles = [];
  for (let i = 0; i < 9; i++) {
    // Spread 9 double-row bays across -150..+150 degrees around -Z (gap centered at +Z, angle = +PI/2)
    const a = -Math.PI / 2 + (i - 4) * (2 * Math.PI / 10.5);
    slotAngles.push(a);
    // Brass head tacks along the upper rim edge
    const rt = r + 0.0015;
    for (const dt of [-0.14, 0.14]) {
      const ta = a + dt;
      shop.shaft('brass', [rt * Math.cos(ta), topY - 0.007, rt * Math.sin(ta)], 0.0025, 0.004, 'y');
    }
  }
  shop.box(rim.of, [0, baseY + h / 2, 0], [2 * (r + 0.004), h, 2 * (r + 0.004)]);

  // 3. Stretched calfskin head on top of the frame
  drumHead(shop, head, [0, topY, 0], r, 'y', { channel: 0, move: [0, -0.10, 0] }, { dir: 1, collar: 0.009 });
  shop.box(head.of, [0, topY, 0], [2 * (r + 0.003), 0.014, 2 * (r + 0.003)]);

  // 4 & 5. Double-row brass jingle pairs split into left bank (5 bays) and right bank (4 bays)
  // Each bay has 2 rows (lower + upper), each row has a pair of jingle discs on a steel pin!
  const jr = jingles.radius, jw = jingles.wall;
  const jMotion = { channel: 0, move: [0, 0.30, 0] };
  const addJingleBank = angles => {
    const corners = [];
    for (const a of angles) {
      const ca = Math.cos(a), sa = Math.sin(a);
      const jx = (r - 0.002) * ca, jz = (r - 0.002) * sa;
      for (const yRow of [baseY + h * 0.28, baseY + h * 0.70]) {
        // Steel pin passing through the jingle pair
        shop.shaft('springSteel', [jx, yRow - 0.009, jz], 0.0014, 0.018, 'y');
        // Pair of hammered brass jingle discs (shimmer upward on strike!)
        for (const dy of [-0.0025, 0.0025]) {
          shop.lathe(jingles.of, [jx, yRow + dy, jz], [
            [0.002, jingles.rise], [jr * 0.35, jingles.rise], [jr, 0],
            [jr, -jw], [jr * 0.35, jingles.rise - jw], [0.002, jingles.rise - jw]
          ], jMotion, null, 'y');
          shop.weigh(jingles.of, Math.PI * jr * jr * jw);
        }
        corners.push([jx, yRow, jz]);
      }
    }
    shop.bounds(jingles.of, corners, jr + 0.003);
  };
  addJingleBank(slotAngles.slice(0, 5));
  addJingleBank(slotAngles.slice(5));

  // 6. Blue moving hand striker swinging down onto the calfskin head (channel 0)
  topBeater(shop, hand, [0, topY + head.wall, -0.01], 0, {
    lift: 0.055, dirZ: 1, handPad: true, padR: 0.028
  });

  // Acoustics: both the calfskin head AND brass jingle discs shape pitch, brightness, and decay
  const rHead = headPitchRatio(head, r, ref.head);
  const rJingle = speed(jingles.of, ref.jingles.of) * (jingles.wall / ref.jingles.wall) * ((ref.jingles.radius / jr) ** 2);
  const ratio = (rJingle ** 0.55) * (rHead ** 0.45);
  const jingleLoss = material(jingles.of).loss / material(ref.jingles.of).loss;
  const loss = Math.sqrt(shellLoss(rim, ref.shell) * jingleLoss);
  const controls = strikeControls(hand.of, ref.hand, loss);

  return fitted(fit.type, fit.model, { radius: [r, jr] }, [[0, topY, 0]],
    [{ note: 0, channel: 0, part: 'head', ratio, controls }], (_, force) => [force]);
}
