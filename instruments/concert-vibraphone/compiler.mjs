import { fitted, groups, point, material } from '../../tools/instruments/core.mjs';
import { bar, reference } from '../../parts/bar/part.mjs';
import { resonator } from '../../parts/resonator/part.mjs';
import { degreeAt, keyFrame } from '../../parts/key/part.mjs';
import { hardness } from '../../parts/hammer/part.mjs';
import { travel } from '../../parts/mallet/part.mjs';

export { reference };

function chromaticX(low, i, count, span) {
  const base = degreeAt(low);
  const top = degreeAt(low + count - 1) - base;
  const deg = degreeAt(low + i) - base;
  return {
    sharp: !Number.isInteger(degreeAt(low + i)),
    x: (deg / top - .5) * span
  };
}

export function compile(parts, fit, g, shop) {
  const [stand] = g.all('frame'), mallets = g.all('mallet');
  const bars = g.all('bar'), pipes = g.all('resonator');
  if (!mallets.length) throw Error('Supply a mallet');
  if (bars.length < 2 || pipes.length !== bars.length) throw Error('Pair each bar with one tube');

  const { width, height, depth, wall, of } = stand;
  const { add, block, box, lathe, rod, shaft, weigh } = shop;
  // Hollow tubular steel member: full visual box, realistic 2 mm steel wall mass.
  const tube = (mat, at, size, motion, colour) => {
    add(mat, at, { size: point(size) }, motion, colour);
    const [w, h, d] = size, t = .0022;
    const len = Math.max(w, h, d);
    const perim = 2 * (w + h + d - len);
    weigh(mat, perim * t * len);
  };
  const span = width - .14;
  const halfW = width / 2;
  const bassD = depth, trebD = depth * .54;
  const depthAt = x => {
    const u = (x + halfW) / width;
    return bassD + (trebD - bassD) * u;
  };
  const barY = height + .046;
  const fanCh = bars.length + 3 * mallets.length;
  const pedalCh = fanCh + 1;

  // Solid 0 (stays on floor): lower tie beam, caster feet and pedal hinge base.
  const footH = .052;
  tube(of, [0, footH / 2, 0], [width - .04, .036, .048]);
  for (const [sx, d] of [[-1, bassD], [1, trebD]]) {
    const x = sx * (halfW - wall / 2);
    for (const sz of [-1, 1]) {
      const z = sz * (d / 2 - .03);
      shaft('rubber', [x, .001, z], .026, .032, 'y');
      tube(of, [x, footH * .75, z], [.044, .028, .044]);
    }
    tube(of, [x, footH / 2, 0], [.036, .032, d - .04]);
  }
  tube(of, [0, .026, .16], [.14, .026, .22]);
  box(of, [0, footH / 2, .02], [width, footH, bassD]);

  // Solids 1 & 2: left (bass) end frame with motor housing, right (treble) end frame.
  for (const [sx, d] of [[-1, bassD], [1, trebD]]) {
    const x = sx * (halfW - wall / 2);
    const legH = height - footH;
    for (const sz of [-1, 1]) {
      const z = sz * (d / 2 - wall);
      tube(of, [x, footH + legH / 2, z], [wall, legH, wall]);
    }
    // Horizontal cross-brace and wood/lacquer end cheek
    tube(of, [x, footH + legH * .45, 0], [.026, .032, d - 2 * wall]);
    block('beech', [x, height + .018, 0], [.028, .096, d + .01]);
    if (sx < 0) {
      // Fan motor housing (electric motor ~2.4 kg) and blue drive pulleys on bass end
      add('blackLacquer', [x - .052, height - .06, .01], { size: point([.076, .11, .14]) });
      weigh('iron', .00032);
      const pulleyMot = { channel: fanCh, pivot: point([x - .094, height - .05, 0]), roll: Math.PI };
      rod('springSteel', [x - .098, height - .05, -.05], .024, .012, 'x', pulleyMot, 'blue');
      rod('springSteel', [x - .098, height - .05, .05], .024, .012, 'x', pulleyMot, 'blue');
      weigh('iron', .00018);
      box(of, [x - .025, (footH + height + .066) / 2, 0], [.14, height + .066 - footH, d + .02]);
    } else {
      box(of, [x, (footH + height + .066) / 2, 0], [.05, height + .066 - footH, d + .02]);
    }
  }

  // Solid 3: tapered side rails and central felt damper bar.
  const damperMotion = { channel: pedalCh, move: [0, -1.6, 0] };
  const railSegs = 6;
  for (let s = 0; s < railSegs; s++) {
    const u0 = s / railSegs, u1 = (s + 1) / railSegs, um = (u0 + u1) / 2;
    const x = (um - .5) * (width - 2 * wall);
    const segW = (width - 2 * wall) / railSegs + .004;
    const d = depthAt(x);
    for (const sz of [-1, 1]) {
      block('beech', [x, height + .012, sz * (d / 2 - .016)], [segW, .072, .020]);
    }
  }
  // Inner suspension rails and central felt damper bar (moves down when pedal pressed)
  block('beech', [0, height + .024, -.048], [width - .06, .026, .022]);
  block('beech', [0, height + .024, .048], [width - .06, .026, .022]);
  tube('iron', [0, barY - .028, 0], [width - .1, .016, .026], damperMotion);
  add('redFelt', [0, barY - .015, 0], { size: point([width - .1, .014, .034]) }, damperMotion);
  weigh('redFelt', (width - .1) * .014 * .034);
  // Two fan shafts spanning the two resonator rows
  for (const sz of [-1, 1]) {
    const fanZ = sz * .095, fanY = barY - .044;
    const shaftMot = { channel: fanCh, pivot: point([0, fanY, fanZ]), roll: Math.PI };
    rod('springSteel', [-halfW + .04, fanY, fanZ], .004, width - .08, 'x', shaftMot, 'blue');
    weigh('springSteel', Math.PI * .004 * .004 * (width - .08));
  }
  box('blackLacquer', [0, height + .01, 0], [width - .05, .11, bassD]);

  // Solid 4: damper pedal, pull rod and lever arm (blue moving pedal).
  const pedalPivot = [0, .055, .04];
  const pedalMot = { channel: pedalCh, pivot: point(pedalPivot), roll: .24 };
  add('springSteel', [0, .068, .17], { size: point([.078, .014, .26]) }, pedalMot, 'blue');
  weigh('springSteel', .078 * .014 * .26);
  add('rubber', [0, .078, .25], { size: point([.084, .010, .10]) }, pedalMot, 'blue');
  weigh('rubber', .084 * .010 * .10);
  // Vertical pull-rod linking pedal up to damper bar
  rod('springSteel', [0, .08, .02], .006, barY - .11, 'y', damperMotion, 'blue');
  weigh('springSteel', Math.PI * .006 * .006 * (barY - .11));
  box('springSteel', [0, barY / 2, .14], [.10, barY - .04, .28]);

  // Notes: all 37 bars sit on ONE horizontal plane (signature vibraphone geometry)
  // with resonator tubes directly below and a turning blue fan disc in each mouth.
  const notes = bars.map((b, i) => {
    if (parts[b.after] !== stand) throw Error('Bar without stand');
    const { sharp, x } = chromaticX(fit.low, i, bars.length, span);
    const z = (sharp ? -1 : 1) * (b.length / 2 + .012);
    const fanZ = (sharp ? -1 : 1) * .095;
    return { b, i, sharp, x, y: barY, z, fanZ, at: [x, barY, z], mouth: [x, barY - .026, fanZ], floor: footH };
  });

  const outlets = [], voices = [], resonators = [];
  groups(notes, 4, group => {
    const corners = [];
    for (const row of group) {
      const { b, i, x, y, fanZ, at, mouth, floor } = row, stock = fit.data.bars[i];
      const pipe = pipes.find(p => parts[p.after] === b);
      if (!pipe) throw Error('Missing resonator ' + i);
      const { ratio, decay } = bar(shop, b, at, i, stock, corners);
      const tube = resonator(shop, pipe, mouth, fit.data.pipes[i], fit, i, floor, corners);
      // Turning pulsator fan disc inside the top of each resonator tube
      const fanR = Math.max(.008, pipe.radius - pipe.wall - .0025);
      const fanY = y - .044;
      const fanMot = { channel: fanCh, pivot: point([x, fanY, fanZ]), roll: Math.PI };
      lathe('aluminium', [x, fanY, fanZ],
        [[.001, -.0012], [fanR, -.0012], [fanR, .0012], [.001, .0012]], fanMot, 'blue', 'y');
      weigh('aluminium', Math.PI * fanR * fanR * .0024);
      const head = mallets[i % mallets.length];
      const controls = { pos: hardness(head, stock.head), posZ: tube.posZ, damp: decay * tube.damp };
      voices.push({ note: fit.low + i, part: pipe.after, channel: i, ratio, controls });
      resonators.push(tube.length);
      outlets.push(at);
    }
    shop.bounds(group[0].b.of, corners, 0);
  });

  // Four yarn-wound mallets (blue heads so what moves is blue)
  mallets.forEach((p, i) => {
    const vector = bars.length + 3 * i;
    const at = [p.x, height + .13, p.z], motion = { vector };
    shaft(p.stick, at, .0045, p.length, 'z', motion);
    // Oval yarn head via lathe
    const r = p.radius;
    lathe(p.of, [p.x, at[1] - r, p.z],
      [[.001, 0], [r * .85, r * .35], [r, r], [r * .85, r * 1.65], [.001, 2 * r]],
      motion, 'blue', 'y');
    weigh(p.of, (4 / 3) * Math.PI * r * r * r);
    box(p.stick, [p.x, at[1], p.z + p.length / 2], [2 * r, 2 * r, p.length + 2 * r]);
  });

  return fitted(fit.type, fit.model,
    { bars: bars.map(b => b.length), resonators },
    outlets, voices,
    (note, force) => {
      const keys = keyFrame(notes.length, fit.low, note, force);
      const row = notes[Math.max(0, Math.min(notes.length - 1, note - fit.low))];
      return keys.concat(travel(mallets, row, force, height), [force, force]);
    });
}
