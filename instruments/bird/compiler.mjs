import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { folds } from '../../parts/keyboardbellows/part.mjs';
import { section, shell } from '../../parts/tube/part.mjs';

export const optional = ['length'];

export function reference(g) {
  const [bellows] = g.all('keyboardbellows');
  const [whistle] = g.all('tube');
  const [cam] = g.all('keyboardgear');
  return {
    whistleOf: whistle.of,
    length: whistle.length,
    bore: whistle.bore,
    wall: whistle.wall,
    travel: bellows.travel,
    camRadius: cam.radius
  };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand', { height: .86, width: .13, span: .17 });
  const [plinth] = g.all('frame');
  const [bellows] = g.all('keyboardbellows');
  const [whistle] = g.all('tube');
  const [cam] = g.all('keyboardgear');
  const [body] = g.all('resonator');
  const [tail] = g.all('bar');
  if (!plinth || !bellows || !whistle || !cam || !body || !tail)
    throw Error('Supply plinth, bellows, whistle, cam, body and tail');

  const { add, block, box, pipe, bounds, lathe, rod, shaft, weigh, draw } = shop;
  const { width: W, height: H, depth: D, wall, of: wood } = plinth;
  const footH = .006;
  const topY = footH + H;
  const deckY = topY + .0025;

  // Solid 0 (stays on holder): brass feet, hollow walnut clockwork plinth, brass deck plate.
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('brass', [sx * (W / 2 - .016), 0, sz * (D / 2 - .016)], .0065, footH, 'y');
  block(wood, [0, footH + wall / 2, 0], [W, wall, D]);
  const sideH = H - wall, sideY = footH + wall + sideH / 2;
  for (const sx of [-1, 1]) block(wood, [sx * (W / 2 - wall / 2), sideY, 0], [wall, sideH, D]);
  for (const sz of [-1, 1]) block(wood, [0, sideY, sz * (D / 2 - wall / 2)], [W - 2 * wall, sideH, wall]);
  block('brassLacquered', [0, topY + .00125, 0], [W - .008, .0025, D - .008]);
  // Brass corner finials on the deck
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('brass', [sx * (W / 2 - .014), topY + .0025, sz * (D / 2 - .014)], .0035, .007, 'y');
  box(wood, [0, (deckY + .007) / 2, 0], [W, deckY + .007, D]);

  // Clockwork. Two pillow blocks carry the drum and cam on one axle.
  const mechX = -.031, mechZ = -.023, camY = deckY + .026;
  block('castIron', [mechX, deckY + .002, mechZ], [.058, .004, .048]);
  for (const x of [-.057,-.007])
    block('brass',[x,deckY+.016,mechZ],[.004,.024,.008]);
  const camAt = [-.023, camY, mechZ];
  const camMot = {channel:0,osc:5.5,wave:'spin',pivot:point(camAt),roll:2*Math.PI};
  shaft('brass', [-.051,camY,mechZ], .014,.016,'x',camMot);
  shaft('springSteel',[-.055,camY,mechZ],.0022,.046,'x',camMot);
  shaft(cam.of, [camAt[0]-cam.wall/2,camY,mechZ],cam.radius,cam.wall,'x',camMot);
  shaft('brass', [camAt[0]+cam.wall/2,camY,mechZ+.0055],.003,.005,'x',camMot);
  box('brass',[mechX,deckY+.024,mechZ],[.06,.048,.048]);

  // Solid 2: small pleated bellows beside the cam, pumping air to the whistle.
  const belX = -.034, belY = deckY + .019, belZ = .052;
  const belStart = draw.length;
  folds(shop, bellows, belY, belZ, 0);
  const belOsc = { channel: 0, osc: 5.5, wave: 'pulse' };
  for (let i = belStart; i < draw.length; i++) {
    const q = draw[i];
    if (q.mount) q.mount.x += shop.cm(belX);
    else q.at[0] += shop.cm(belX);
    q.colour = null; // keep natural card and leather, never non-draggable blue
    if (q.motion) q.motion = { ...q.motion, osc: 5.5, wave: 'pulse' };
  }
  block(wood, [belX, belY, belZ + .003], [bellows.width + .004, bellows.depth + .004, .006]);
  block(wood, [belX, belY, belZ - bellows.length - .003], [bellows.width + .004, bellows.depth + .004, .006],
    { ...belOsc, move: [0, 0, shop.cm(bellows.travel)] });
  box(bellows.of, [belX, belY, belZ - bellows.length / 2],
    [bellows.width + .010, bellows.depth + .010, bellows.length + .016]);

  // Solid 3: vertical brass piston whistle + sliding piston rod (moves with MIDI note pitch).
  const whX = .045, whZ = -.032, whBase = deckY;
  // Windway feed pipe from bellows to whistle base
  pipe({of:'brass', finish:'brass', bore:.004, wall:.001},
    [[belX+.018,belY,belZ+.006],[belX+.018,belY,belZ+.010],
     [.005,belY,belZ+.010],[.005,deckY+.008,.014],[.005,deckY+.008,whZ],
     [whX-.004,deckY+.008,whZ]],.136);
  bounds('brass',[[belX,deckY,whZ],[whX,belY,belZ+.010]],.003);
  // Whistle body tube
  section(shop, whistle, [whX, whBase, whZ], [[0, whistle.bore], [whistle.length, whistle.bore]], true, 'y');
  // Orange sound-slot glow indicator at whistle labium when singing
  const mouthY = whBase + .014;
  add('brass', [whX, mouthY, whZ + whistle.bore / 2 + whistle.wall + .0006],
    { size: point([.005, .006, .0016]) }, null, [0.95, 0.42, 0.08]);
  draw.at(-1).glow = { channel: 0, osc: 6, wave: 'pulse' };
  // Sliding brass tuning piston driven by channel 1 (pitch)
  const pistH = .026;
  const pistMot = { channel: 1, move: [0, -shop.cm(whistle.length * .27), 0] };
  shaft('springSteel', [whX, whBase + whistle.length - .004, whZ], .0018, pistH, 'y', pistMot);
  rod('brass', [whX, whBase + whistle.length + pistH - .004, whZ], .0045, .005, 'y', pistMot);
  weigh('brass', shell(whistle.bore, whistle.wall, whistle.length) * .5);
  box(whistle.of, [whX, whBase + (whistle.length + pistH) / 2, whZ],
    [.018, whistle.length + pistH + .006, .018]);

  // Solid 4: brass perch column and horizontal perch bar.
  const perchX = .028, perchZ = .012, perchY = deckY + .102;
  lathe('brassLacquered', [perchX, deckY, perchZ],
    [[.016, 0], [.014, .007], [.007, .014], [.0055, .048], [.0045, .096], [.007, .102], [.001, .104]],
    null, null, 'y');
  weigh('brass', .000014);
  // Horizontal turned brass perch bar along z
  rod('brassLacquered', [perchX, perchY, perchZ - .042], .0036, .084, 'z');
  for (const sz of [-.046, .042])
    rod('brass', [perchX, perchY, perchZ + sz], .0052, .004, 'z');
  // Brass bird legs clasping the perch
  for (const sz of [-.008, .008])
    shaft('brass', [perchX, perchY + .003, perchZ + sz], .0014, .018, 'y');
  box('brass', [perchX, deckY + .062, perchZ], [.034, .124, .094]);

  // Solid 5: Enamel & brass songbird body, wings, articulated head, moving beak, and wagging tail.
  const birdX = perchX, birdY = perchY + .034, birdZ = perchZ;
  const rB = body.radius, lenB = body.length;
  const enamel = [0.025, 0.14, 0.11]; // deep emerald-teal cloisonne enamel (distinct from draggable blue)
  const breast = [0.34, 0.06, 0.035]; // warm enamel crimson breast
  // Slight body bob on singing
  const bodyMot = { channel: 0, osc: 5.5, wave: 'pulse', pivot: point([birdX, perchY + .012, birdZ]), tip: .07 };
  // Turned ovoid enamel body along x (breast forward +x, rump -x)
  lathe(body.of, [birdX - lenB * .48, birdY, birdZ], [
    [.002, 0], [.009, lenB * .14], [rB * .92, lenB * .36], [rB, lenB * .56],
    [rB * .92, lenB * .78], [.010, lenB * .94], [.002, lenB]
  ], bodyMot, enamel, 'x');
  // Warm crimson enamel breast plate on forward underside
  lathe(body.of, [birdX + .002, birdY - .003, birdZ], [
    [.002, 0], [rB * .78, .010], [rB * .82, .020], [.006, .028], [.001, .030]
  ], bodyMot, breast, 'x');
  weigh(body.of, (4 / 3) * Math.PI * rB * rB * (lenB / 2));
  // Lacquered brass folded wing plates flanking the enamel body (subtle flutter!)
  for (const sz of [-1, 1]) {
    const wingMot = [
      bodyMot,
      { channel: 0, osc: 11, wave: 'pulse', pivot: point([birdX + .006, birdY + .005, birdZ + sz * (rB + .001)]), roll: -sz * .34 }
    ];
    const root = birdZ + sz*(rB+.001);
    rod('brass',[birdX+.006,birdY+.005,Math.min(root,birdZ+sz*.012)],.002,.005,'z',bodyMot);
    lathe('brassLacquered',[birdX-.026,birdY+.003,root],
      [[.0004,0],[.004,.015],[.008,.026],[.009,.032],[.006,.038],[.001,.040]],wingMot,null,'x');
    draw.at(-1).flat = [1,1,.16];
  }
  // Articulated enamel head turning left and right with the phrase
  const neckAt = [birdX + lenB * .42, birdY + .012, birdZ];
  const headMot = [
    bodyMot,
    { channel: 0, osc: 1.9, pivot: point(neckAt), turn: .34, tip: .08 }
  ];
  const rH = .0115;
  lathe(body.of, [neckAt[0] - .004, neckAt[1] + .006, neckAt[2]], [
    [.001, 0], [rH * .75, .004], [rH, .011], [rH * .88, .018], [.002, .022]
  ], headMot, enamel, 'x');
  // Brass neck collar & tiny brass bead eyes
  rod('brassLacquered', [neckAt[0] - .002, neckAt[1] - .002, neckAt[2]], .0095, .004, 'y', headMot);
  for (const sz of [-1, 1])
    rod('brassLacquered', [neckAt[0] + .010, neckAt[1] + .009, neckAt[2] + sz * .011 - .001], .0018, .002, 'z', headMot);
  // Two-piece articulated brass beak: upper and lower mandibles open with each syllable!
  const beakAt = [neckAt[0] + .016, neckAt[1] + .005, neckAt[2]];
  const upperBeakMot = [
    ...headMot,
    { channel: 0, osc: 8.5, wave: 'pulse', pivot: point(beakAt), tip: .24 }
  ];
  const lowerBeakMot = [
    ...headMot,
    { channel: 0, osc: 8.5, wave: 'pulse', pivot: point(beakAt), tip: -.28 }
  ];
  lathe('brassLacquered', [beakAt[0], beakAt[1] + .0034, beakAt[2]],
    [[.0034, 0], [.0026, .006], [.0012, .013], [.0004, .016]], upperBeakMot, null, 'x');
  lathe('brassLacquered', [beakAt[0], beakAt[1] - .0030, beakAt[2]],
    [[.0030, 0], [.0022, .005], [.0010, .012], [.0003, .014]], lowerBeakMot, null, 'x');
  // Articulated brass & enamel tail wagging up and down on the rump
  const tailAt = [birdX - lenB * .46, birdY - .001, birdZ];
  const tailMot = [
    bodyMot,
    { channel: 0, osc: 5.5, phase: 1.1, pivot: point(tailAt), tip: -.24 }
  ];
  block(tail.of, [tailAt[0] - tail.length / 2, tailAt[1] - .003, tailAt[2]],
    [tail.length, tail.height, tail.width], tailMot);
  block(body.of, [tailAt[0] - tail.length * .42, tailAt[1] - .0012, tailAt[2]],
    [tail.length * .82, tail.height * .8, tail.width * .62], tailMot);
  draw.at(-1).colour = enamel;
  weigh('brass', .000010);
  box('brass', [birdX - .006, birdY + .010, birdZ],
    [tail.length + lenB + .046, .066, 2 * rB + .016]);

  // Acoustic mapping: unity at stock dimensions -> bit-for-bit identical Bird tweet, model.
  const ref = fit.data;
  const ratio = +(speed(whistle.of, ref.whistleOf) * (ref.length / whistle.length)).toFixed(12);
  const controls = {
    pos: +(bellows.travel / ref.travel).toFixed(12),
    damp: +(whistle.length / ref.length).toFixed(12),
    dens: +(ref.camRadius / cam.radius).toFixed(12),
    breath: +(((material(whistle.of).loss / material(ref.whistleOf).loss) * (ref.wall / whistle.wall)) ** .5).toFixed(12)
  };

  return fitted(fit.type, fit.model,
    { whistle: [whistle.length] },
    [[whX, mouthY, whZ]],
    [{ note: 0, part: 'whistle', channel: 0, ratio, controls }],
    (note, force) => {
      const norm = Math.max(0, Math.min(1, (note - 36) / 60));
      return [force, force * norm];
    });
}
