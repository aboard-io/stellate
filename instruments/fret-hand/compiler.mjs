import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { courses, measure, course } from '../../parts/string/part.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

export function reference(g, parts) {
  const [neck] = g.all('bar');
  const [finger] = g.all('hammer');
  const strings = courses(g).map(s => measure(s, parts));
  return {
    neckOf: neck.of,
    neckLen: neck.length,
    fingerOf: finger.of,
    strings
  };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand', { height: .84, width: .14, span: .46 });
  const [stand] = g.all('frame');
  const [neck] = g.all('bar');
  const [finger] = g.all('hammer');
  const { nut, bridge, tail } = parts;
  const wires = courses(g);
  if (!stand || !neck || !finger || !nut || !bridge || !tail || !wires.length)
    throw Error('Supply stand, neck, anchors, wound strings and felt finger');

  const { add, block, box, lathe, rod, shaft, weigh, draw } = shop;
  const { width: W, height: H, depth: D, of: wood } = stand;
  const footH = .006;
  const deckY = footH + H;
  const neckZ = .012;
  const neckY = deckY + .022;

  // Solid 0 (stays on holder): walnut bench base, rubber feet, and twin wooden neck-cradle blocks.
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('rubber', [sx * (W / 2 - .024), 0, sz * (D / 2 - .018)], .009, footH, 'y');
  block(wood, [0, footH + H / 2, 0], [W, H, D]);
  for (const sx of [-.15, .15])
    block(wood, [sx, deckY + .011, neckZ], [.032, .022, .062]);
  box(wood, [0, (deckY + .022) / 2, 0], [W, deckY + .022, D]);

  // Solid 1: Guitar neck section (maple shaft, rosewood fingerboard, 12 nickel-silver frets, nut, saddle, tailpiece & tuners).
  const nL = neck.length, nW = neck.width, nH = neck.height;
  const boardY = neckY + nH / 2 + .003;
  // Maple neck core & dark rosewood fingerboard
  block(neck.of, [0, neckY, neckZ], [nL, nH, nW]);
  block('rosewood', [0, boardY, neckZ], [nL, .006, nW]);
  // Short angled headstock stub & 3 chrome tuning pegs on the left (-x)
  block(neck.of, [-nL / 2 - .022, neckY - .002, neckZ], [.044, .016, nW * 1.04]);
  for (let i = 0; i < 3; i++) {
    const pz = neckZ + (i - 1) * .016;
    shaft('chrome', [-nL / 2 - .024, neckY + .006, pz], .0032, .022, 'y');
    block('chrome', [-nL / 2 - .024, neckY - .014, pz], [.005, .012, .016]);
  }
  // Real equal-temperament fret wires (scale 648 mm, 12 frets from the bone nut)
  const scale = .648;
  const fretTopY = boardY + .0036;
  for (let f = 1; f <= 12; f++) {
    const fx = nut.x + scale * (1 - 2 ** (-f / 12));
    if (fx < bridge.x - .012)
      rod('nickelSilver', [fx, fretTopY, neckZ - nW * .47], .0012, nW * .94, 'z');
  }
  // Bone nut, bone saddle, and ebony tail anchor block
  block(nut.of, [nut.x, nut.y, nut.z], [nut.width, nut.height, nut.depth]);
  block(bridge.of, [bridge.x, bridge.y, bridge.z], [bridge.width, bridge.height, bridge.depth]);
  block(tail.of, [tail.x, tail.y, tail.z], [tail.width, tail.height, tail.depth]);
  box(neck.of, [-.006, neckY + .006, neckZ], [nL + .056, nH + .034, nW + .008]);

  // Solids 2..4: Three heavy wound copper guitar strings (uses shared parts/string/part.mjs!).
  const ref = fit.data;
  const ratios = wires.map((s, i) => course(shop, s, parts, 0, i, wires.length, ref.strings[i]));

  // Solid 5: Steel guide rail & twin brass stanchions along the rear (-z) of the bench.
  const railZ = -.046, railY = boardY + .046;
  const railX0 = -W / 2 + .024, railL = W - .048;
  for (const rx of [railX0, railX0 + railL]) {
    block('brass', [rx, deckY + (railY - deckY) / 2, railZ], [.016, railY - deckY + .012, .018]);
  }
  shaft('chrome', [railX0, railY, railZ], .0055, railL, 'x');
  // Secondary anti-rotation guide rod below the main rail
  shaft('springSteel', [railX0, railY - .020, railZ], .0032, railL, 'x');
  box('brass', [0, (deckY + railY + .008) / 2, railZ], [railL + .020, railY - deckY + .016, .020]);

  // Solid 6: Sliding brass carriage on the rail + articulated arm + felt fingertip that slides across the windings!
  // At rest, sits near the middle of the neck (x = -0.02); slides smoothly back & forth across the wound strings when played!
  const carX = -.02;
  const slideMot = {
    channel: 3, osc: 2.6,
    move: [10.5, 0, 0]
  };
  const noteMot = {
    channel: 4,
    move: [11.0, 0, 0]
  };
  const pressMot = {
    channel: 3,
    move: [0, -.75, 0]
  };
  const carChain = [noteMot, slideMot];
  const tipChain = [noteMot, slideMot, pressMot];
  // Brass linear carriage riding on both guide rails
  block('brassLacquered', [carX, railY - .010, railZ], [.038, .034, .022], carChain);
  // Horizontal brass finger arm reaching from the rail forward (+z) over the wound strings
  const armLen = neckZ - railZ;
  block(finger.stick, [carX, railY - .004, railZ + armLen / 2], [.014, .010, armLen + .008], tipChain);
  // Vertical brass stem holding the felt fingertip right over the wound strings
  const tipY = nut.y + .014;
  shaft(finger.stick, [carX, tipY + .004, neckZ], .0045, railY - .004 - tipY, 'y', tipChain);
  // Rounded felt fingertip (hammerFelt) that slides along the wound copper strings
  const rF = finger.radius;
  lathe(finger.of, [carX, tipY - rF * .5, neckZ], [
    [.003, 0], [rF * .85, rF * .35], [rF, rF], [rF * .92, rF * 1.65], [.003, rF * 2.0]
  ], tipChain, null, 'y');
  weigh(finger.of, (4 / 3) * Math.PI * rF * rF * rF);
  // Subtle orange sound glow where the felt finger rubs the wound strings
  add('brass', [carX, tipY - rF * .4, neckZ], { size: point([.014, .003, .026]) }, tipChain, [0.96, 0.44, 0.08]);
  draw.at(-1).glow = { channel: 3, osc: 8, wave: 'pulse' };
  box('brass', [carX, (tipY - rF * .5 + railY + .008) / 2, (railZ + neckZ) / 2],
    [.042, railY + .008 - (tipY - rF * .5), armLen + .028]);

  // Acoustic mapping: unity at stock dimensions -> bit-for-bit identical Fret noise, model.
  const controls = {
    pos: +hardness(finger, ref.fingerOf).toFixed(12),
    damp: +((material(ref.neckOf).loss / material(neck.of).loss) ** .15).toFixed(12),
    posY: +(neck.length / ref.neckLen).toFixed(12)
  };
  const voices = ratios.map(r => ({
    ...r,
    ratio: +r.ratio.toFixed(12),
    controls
  }));

  return fitted(fit.type, fit.model,
    { frets: [scale] },
    [[0, nut.y + .006, neckZ]],
    voices,
    (note, force) => {
      const active = voices.findLast(v => v.note <= note) || voices[0];
      const pos = Math.max(-1, Math.min(1, (note - 60) / 24)) * .5;
      return [...voices.map(v => v === active ? force : 0), force, force * pos];
    });
}
