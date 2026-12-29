import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { section } from '../../parts/tube/part.mjs';

export const optional = ['length'];

export function reference(g, parts) {
  const { left, right, windpipe, throat, mouth } = parts;
  return {
    bagOf: left.of,
    bagRadius: left.radius,
    bagLength: left.length,
    pipeLen: windpipe.length,
    throatOf: throat.of,
    throatRadius: throat.radius,
    mouthWidth: mouth.width
  };
}

export function compile(parts, fit, g, shop) {
  shop.hold('stand', { height: .84, width: .20, span: .32 });
  const { stand, left, right, windpipe, throat, mouth } = parts;
  if (!stand || !left || !right || !windpipe || !throat || !mouth)
    throw Error('Supply stand, two leather lungs, windpipe, throat and wooden mouth');

  const { block, box, bounds, lathe, pipe, rod, shaft, weigh, draw } = shop;
  const { width: W, height: H, depth: D, of: wood } = stand;
  const footH = .006;
  const deckY = footH + H;
  const lungX = .068;

  // Solid 0 (stays on holder): walnut plinth base, rubber feet, brass lung cup seats, and rear brass spine post.
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('rubber', [sx * (W / 2 - .022), 0, sz * (D / 2 - .018)], .009, footH, 'y');
  block(wood,[0,deckY-.007,0],[W,.014,D]);
  for (const side of [-1,1])
    block(wood,[side*(W/2-.022),footH+(H-.014)/2,0],[.036,H-.014,D]);
  for (const sx of [-1, 1]) {
    lathe('brass', [sx * lungX, deckY, 0], [
      [.044, 0], [.044, .008], [.038, .016], [.004, .016]
    ], null, null, 'y');
  }
  weigh('brass', .000048);
  box(wood, [0, (deckY + .016) / 2, 0], [W, deckY + .016, D]);

  // Breathing motion: fills and empties smoothly when played (both scale inflation + rib expansion).
  const inhale = {channel:0,stroke:[[0,0],[.24,.46],[1.15,1]],pressure:true};
  const fillMot = {...inhale,scale:[.22,0,.22]};

  // Solids 1 & 2: Left and right stitched leather lungs seated in brass cups, swelling as they fill!
  const lungBaseY = deckY + .016;
  for (const [side, bag] of [[-1, left], [1, right]]) {
    const x = side * lungX, r = bag.radius, l = bag.length;
    // Organic pear-shaped vertical leather lung bladder (narrower at bronchus top, fuller at diaphragm base)
    const rings = [
      [.025, 0], [r * .68, .014], [r * .98, l * .22], [r, l * .42],
      [r * .92, l * .68], [r * .64, l * .88], [.016, l], [.004, l]
    ];
    lathe(bag.of, [x, lungBaseY, 0], rings, fillMot, null, 'y');
    // Brass base ferrule & top bronchial collar
    rod('brassLacquered', [x, lungBaseY + l, 0], .020, .008, 'y');
    // Two slender brass rib bands cradling the lung without blocking its expansion
    for (const fy of [.30, .62]) {
      const radiusAt = f => r*(f<.42 ? .98+.02*(f-.22)/.20 : 1-.08*(f-.42)/.26);
      const rr = radiusAt(fy)+.0001, end = radiusAt(fy+.005/l)+.0001;
      lathe('brass', [x, lungBaseY + l * fy, 0],
        [[rr, 0], [rr + .0025, 0], [end + .0025, .005], [end, .005], [rr,0]], fillMot, null, 'y');
    }
    weigh(bag.of, 2 * Math.PI * r * l * bag.wall * 1.4);
    box(bag.of, [x, lungBaseY + l / 2, 0], [2.44 * (r+.003), l + .016, 2.44 * (r+.003)]);
  }

  // Solid 3: Brass Y-bronchi manifold and vertical trachea pipe feeding the wooden mouth.
  const bronY = lungBaseY + left.length + .008;
  const joinY = bronY + .056;
  const topPipeY = joinY + windpipe.length * .62;
  // Rear vertical brass support rod from plinth up to the trachea clamp
  shaft('brass', [0, deckY, -.044], .006, joinY + .024 - deckY, 'y');
  block('brass', [0, joinY + .012, -.022], [.024, .018, .052]);
  // Left & right bronchial curves from lung collars into central brass junction
  for (const sx of [-1, 1]) {
    const pts = [
      [sx * lungX, bronY, 0],
      [sx * lungX, bronY+.012, 0],
      [sx * lungX * .82, bronY + .026, 0],
      [sx * lungX * .36, joinY - .006, 0],
      [sx*.014,joinY,0]
    ];
    pipe({ ...windpipe, bore: windpipe.bore * .78 }, pts, .095);
  }
  // Vertical brass trachea rising to the wooden vocal chamber
  section(shop, windpipe, [0, joinY+.012, 0], [[0, windpipe.bore], [topPipeY - joinY-.012, windpipe.bore]], false, 'y');
  rod('brass', [0, joinY - .006, 0], windpipe.bore * .78, .018, 'y');
  bounds('brass', [
    [-lungX - .014, deckY, -.050],
    [lungX + .014, topPipeY + .004, .020]
  ], .004);

  // Solid 4: Turned wooden vocal chamber (throat) and articulated wooden upper/lower lips facing +z!
  const mouthY = topPipeY + throat.radius + .006;
  const chamberZ0 = -.036;
  const tR = throat.radius, tL = throat.length;
  // Turned beechwood acoustic oral cavity (axis='z', opening forward toward +z)
  const cavity = [
    [.004, 0], [tR * .78, .010], [tR, tL * .35], [tR * .96, tL * .72],
    [tR * 1.12, tL * .94], [tR * 1.06, tL],
    [tR * .74, tL], [tR * .68, tL * .65], [tR * .60, .016], [.004, .016]
  ];
  lathe(throat.of, [0, mouthY, chamberZ0], cavity, null, null, 'z');
  weigh(throat.of, 2 * Math.PI * tR * tL * throat.wall * 1.3);
  // Brass neck ferrule joining the trachea into the underside of the wooden chamber
  rod('brassLacquered', [0, topPipeY - .004, 0], windpipe.bore * .70, .016, 'y');
  // Orange sound glow deep inside the wooden mouth opening when breathing
  const lipZ = chamberZ0 + tL;
  rod('brass',[0,mouthY,lipZ-.012],tR*.702,.002,'z',null,[.95,.44,.08]);
  draw.at(-1).glow = { channel: 0 };
  // Articulated carved wooden upper and lower lips parting smoothly as it breathes in and out!
  const lipW = mouth.width, lipR = mouth.radius;
  // Slide the lips in two brass guides alongside the rim.
  for (const side of [-1,1]) {
    const open = {channel:0,move:[0,side*.65,0]};
    rod(mouth.of,[-lipW/2,mouthY+side*lipR*.68,lipZ+.007],lipR*.68,lipW,'x',open);
    block('brass',[side*(lipW/2+.002),mouthY,lipZ+.006],[.004,.036,.012]);
  }
  weigh(mouth.of, 2 * Math.PI * (lipR * .68) ** 2 * lipW);
  box(throat.of, [0, mouthY, (chamberZ0 + lipZ + .014) / 2],
    [Math.max(2 * tR * 1.14, lipW + .014), 2 * tR * 1.40, tL + .020]);

  // Acoustic mapping: unity at stock dimensions -> bit-for-bit identical Breath noise, model.
  const ref = fit.data;
  const ratio = +(speed(throat.of, ref.throatOf) * (ref.throatRadius / throat.radius)).toFixed(12);
  const controls = {
    pos: +((left.radius / ref.bagRadius) * (left.length / ref.bagLength)).toFixed(12),
    posY: +(mouth.width / ref.mouthWidth).toFixed(12),
    damp: +(windpipe.length / ref.pipeLen).toFixed(12)
  };

  return fitted(fit.type, fit.model,
    { lungs: [left.radius, left.length] },
    [[0, mouthY, lipZ + .008]],
    [{ note: 0, part: 'left', channel: 0, ratio, controls }],
    (_, force) => [force]);
}
