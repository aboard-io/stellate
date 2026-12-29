import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { spiral } from '../../parts/spiral/part.mjs';

export function reference(g) {
  const [sh] = g.all('spiral');
  const [mic] = g.all('keyboardpickup');
  return {
    of: sh.of,
    radius: sh.radius,
    pitch: sh.pitch,
    turns: sh.turns,
    wall: sh.wall,
    gap: mic.gap
  };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand', { height: .88, width: .28, span: .24 });
  const [base] = g.all('frame');
  const [sh] = g.all('spiral');
  const [mic] = g.all('keyboardpickup');
  if (!base || !sh || !mic) throw Error('Supply base, spiral shell and microphone');

  const { block, box, bounds, lathe, pipe, rod, shaft, weigh, draw } = shop;
  const { width: W, height: H, depth: D, of: wood } = base;
  const footH = .006;
  const deckY = footH + H;

  // Solid 0 (stays on holder): walnut plinth base + brass turntable bearing housing.
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('brass', [sx * (W / 2 - .022), 0, sz * (D / 2 - .022)], .008, footH, 'y');
  block(wood, [0, footH + H / 2, 0], [W, H, D]);
  lathe('brass', [0, deckY, 0], [[.046, 0], [.046, .010], [.038, .016], [.010, .016]], null, null, 'y');
  weigh('brass', .000045);
  box(wood, [0, (deckY + .016) / 2, 0], [W, deckY + .016, D]);

  // Turntable rotation driven by the draggable blue wheel (TURN dial, -180..180 deg).
  const tableY = deckY + .016;
  const turnMot = {
    dial: 'TURN', rest: 0, factor: 1,
    pivot: point([0, tableY, 0]),
    turn: Math.PI / 180
  };
  // The shell and its bearings turn as one. The microphone stays put
  // beyond the entire swept radius, even when the canal swings past.
  const center = [0, tableY + .094, 0];
  const coiled = spiral(shop, sh, center, turnMot);
  const sweep = Math.max(...coiled.points.map(([x,,z]) => Math.hypot(x,z)));
  const heights = coiled.points.map(p => p[1]);
  const bottom = Math.min(...heights), top = Math.max(...heights);
  box(sh.of, [0,(top+bottom)/2,0], [2*sweep,top-bottom,2*sweep]);

  shaft('brassLacquered', [0,tableY,0], .054, .006, 'y', turnMot);
  const knobAt = [.078,tableY+.004,0];
  shaft('brass', [.054,tableY+.004,0], .002, .020, 'x', turnMot);
  rod('rubber', [.074,tableY+.004,0], .009, .016, 'x', turnMot, 'blue');
  let cradleTop = tableY;
  for (const x of [-.0365,.024]) {
    // The 5 mm cork block has a 1.25 mm bevel around its flat top.
    const h = coiled.seat(x,.007-.00125) - .000001;
    cradleTop = Math.max(cradleTop,h);
    for (const z of [-.021,.021])
      shaft('brass',[x,tableY+.006,z],.003,h-tableY-.011,'y',turnMot);
    block('cork',[x,h-.0025,0],[.014,.005,.088],turnMot);
  }
  box('brass',[0,(cradleTop+tableY-.005)/2,0],[.182,cradleTop-tableY+.005,.182]);

  const [micX,micY] = coiled.mouth;
  const micZ = sweep + mic.gap;
  const end = micZ + mic.length + .006;
  const arm = [[.078,deckY,.094],[.078,deckY+.021,.094],
    [.078,deckY+.038,end],[.078,micY-.022,end],[.054,micY,end],[micX,micY,end-.004]];
  pipe({ of:'brass',finish:'brass',bore:.004,wall:.0016 },arm,.24);
  lathe(mic.of,[micX,micY,micZ+.008],[[.001,0],[mic.radius,0],
    [mic.radius,mic.length-.006],[.002,mic.length-.006]],null,null,'z');
  // The suspended diaphragm responds to pressure at the mouth.
  shaft(mic.of,[micX,micY,micZ+.005],.003,.001,'z');
  rod('chrome',[micX,micY,micZ],mic.radius*.85,.006,'z',
    {channel:0,osc:.55,wave:'pulse',move:[0,0,-.06]});
  rod('brass',[micX,micY,micZ+.006],mic.radius,.002,'z',null,[.89,.31,.04]);
  draw.at(-1).glow = { channel:0,osc:.55,wave:'pulse' };
  weigh(mic.of, Math.PI * mic.radius**2 * mic.length * .45);
  bounds('brass',[...arm,[micX,micY,micZ]],mic.radius);

  const handles = [{
    dial: 'TURN',
    at: point([knobAt[0] + .006, knobAt[1], knobAt[2]]),
    by: [0, 0, -24],
    motion: turnMot
  }];

  // Acoustic mapping: unity at stock dimensions -> bit-for-bit identical Seashore, model.
  const ref = fit.data;
  const ratio = +(speed(sh.of, ref.of) * (ref.radius / sh.radius)).toFixed(12);
  const controls = {
    pos: +(sh.turns / ref.turns).toFixed(12),
    posZ: +(mic.gap / ref.gap).toFixed(12),
    damp: +((material(ref.of).loss / material(sh.of).loss) ** .15).toFixed(12),
    breath: +(sh.pitch / ref.pitch).toFixed(12)
  };

  return {
    ...fitted(fit.type, fit.model,
      { radius: [sh.radius], turns: [sh.turns] },
      [coiled.mouth],
      [{ note: 0, part: 'shell', channel: 0, ratio, controls }],
      (_, force) => [force]),
    handles
  };
}
