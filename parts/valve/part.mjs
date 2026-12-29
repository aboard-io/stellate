import { bend, shell } from '../tube/part.mjs';

export function valve(shop, p, tube, x, y) {
  const { rod, pipe, weigh, box } = shop;
  const i = p.number - 1, length = p.length, r = p.radius;
  // Throw the outer bows forwards so their returns clear the through bore.
  const offset = i === 1 ? 0 : tube.ferrule * 1.22;
  const kick = .025;
  const leg = (length - Math.PI * r) / 2 - (Math.hypot(kick, offset) - kick);
  const a = p.height / 2, d = p.casing / 2;
  const top = y + a, button = top + p.travel + p.rise;
  if (p.rotor) {
    rotary(shop, p, x, y, i);
    if (!p.bypass) {
      branch(shop,p,tube,x,y,i);
      // The short side has its own slide set behind the valve section.
      branch(shop,{...p,length:p.length*.75},tube,x,y,i+4);
    }
    return;
  }
  rod(p.of, [x, y - a, 0], d, p.height);
  weigh(p.of, shell(p.piston, d - p.piston / 2, p.height));
  weigh(p.sleeve, shell(p.piston, tube.wall, p.height - p.travel));
  for (const h of [y - a, top - p.stem])
    rod(p.sleeve, [x, h, 0], d + tube.wall, p.stem);
  rod(p.of, [x, top, 0], p.piston * .42, p.rise - p.stem);
  rod(p.stop, [x, top + p.rise - p.stem, 0], p.button * .4, p.stem / 3);
  rod(p.sleeve, [x, top - p.travel, 0], p.stem / 2,
    button - top + p.travel, 'y', i);
  rod(p.sleeve, [x, button, 0], p.button / 2, p.stem / 2, 'y', i);
  rod('rubber', [x, button + p.stem / 2, 0], p.button / 2,
    p.stem, 'y', i, 'blue');
  box(p.of, [x, (button + 1.5*p.stem + y - a) / 2, 0],
    [2*d, button + 1.5*p.stem - y + a, 2*d]);
  shop.buttons[i] = [x, button + p.stem, 0];

  if (length > .31 || i === 3) return branch(shop, p, tube, x, y, i);
  // The short loop comes out towards us. Its first leg is inside the port.
  const dir = i ? 1 : -1;
  const h = y - r;
  const start = i === 1 ? 0 : x, end = start + dir * leg;
  const path = i === 1 ? [[x, h, 0],
    ...bend(end, h, 0, r, dir, 0).map(([z, y]) => [x, y, z]), [x, h + 2*r, 0]] :
    [[x, h, 0], [x + dir * kick, h, offset], ...bend(end, h, offset, r, dir, 0),
      [x + dir * kick, h + 2*r, offset], [x, h + 2*r, 0]];
  pipe(tube, path, length);
  if (offset) for (const height of [h, h + 2 * r])
    rod(p.sleeve, [end - dir * .006 - .006, height, offset], tube.ferrule / 2, .012, 'x');
  shop.bounds(tube.of, path, tube.ferrule / 2);
}

// Rotary stops and their levers. Fold long branches in separate planes
// in front of the main wrap. The fourth branch can be switched out.
function rotary(shop, p, x, y, i) {
  const { rod, box } = shop, r = p.casing / 2;
  rod(p.of, [x, y, -.014], r, .028, 'z');
  rod(p.sleeve, [x, y, .014], r * .88, .004, 'z');
  rod(p.of, [x, y, .018], r * .46, .005, 'z');
  rod(p.spring, [x, y, .018], .003, .052, 'y', i);
  rod('rubber', [x, y + .052, .018], .009, .004, 'y', i, 'blue');
  shop.buttons[i] = [x, y + .056, .018];
  shop.weigh(p.of, Math.PI * r * r * .024);
  box(p.of, [x, y + .022, .025], [2*r, .068, .078]);
}

function branch(shop, p, tube, x, y, i) {
  const r = tube.bore * .78;
  // The two banks leave opposite faces of the rotor. Nest the short
  // second slide one plane deeper than its neighbors.
  const z = tube.ferrule * (i >= 4 ? -(i===5 ? 2.25 : 1.22) : i+1.6);
  const dir = i%4 < 2 ? -1 : 1;
  const n = Math.ceil(p.length / (p.rotor ? .53 : 1.05));
  const leg = (p.length - 2 * Math.abs(z) - (2*n - 1) * Math.PI * r) / (2*n);
  const start = y - (p.rotor ? .036 : .045);
  const port = p.rotor ? Math.sign(z)*.014 : 0;
  const points = [[x, p.rotor ? y-.010 : start, port], [p.rotor ? x : x+dir*.001, start, z]];
  for (let k = 0; k < 2*n - 1; ++k) {
    const down = k % 2 === 0;
    const h = start - (down ? leg : 0);
    for (let j = 0; j <= 12; ++j) {
      const a = Math.PI * j / 12;
      points.push([x + dir * r * (2*k + 1 - Math.cos(a)), h + (down ? -1 : 1) * r * Math.sin(a), z]);
    }
  }
  points.push([points.at(-1)[0], start, z]);
  if (p.rotor) points.push([x+dir*2*r,y-.028,z], [x+dir*.006,y-.007,port]);
  else points.push([x + dir * .001, start + 2*r, z], [x, start + 2*r, 0]);
  // Turn the short bank up, clear of the diagonal bypass below it.
  if (i >= 4) for (const v of points) v[1] = 2*y-v[1];
  // Telescoping slide stockings, one per return leg.
  const inner=tube.bore+2*tube.wall, wall=tube.wall*1.5;
  for (let k=0;k<2*n;k++) {
    const l=leg*.72;
    shop.lathe(p.sleeve,[x+dir*(p.rotor ? 2 : 1)*r*k,i>=4 ? 2*y-start+leg*.88-l : start-leg*.88,z],
      [[inner/2,0],[inner/2+wall,0],[inner/2+wall,l],[inner/2,l]],null,null,'y');
    shop.weigh(p.sleeve,shell(inner,wall,l));
  }
  shop.pipe(tube, points, p.length);
  shop.bounds(tube.of, points, tube.bore / 2 + tube.wall);
}

export function block(shop, back, mid, y, tube, bank) {
  const { pipe } = shop;
  if (!bank.length) return 0;
  const spacing = bank[0].spacing;
  const span = spacing * (bank.length - 1);
  for (const [i, p] of bank.entries()) {
    const x = mid + i * spacing - span / 2;
    if (i) pipe(tube, [[x - spacing, y, 0], [x, y, 0]], spacing - p.casing);
    valve(shop, p, tube, x, y);
  }
  return span / 2;
}

export function controls({ cm, point, buttons }, valves, motions) {
  return valves.map((p, i) => {
    const dial = ['FIRST', 'SECOND', 'THIRD', 'FOURTH'][i], at = point(buttons[i]);
    const travel = cm(p.travel);
    motions[i] = { dial, told: i === 3 ? 12 : i, centre: true,
      ...(p.rotor ? { pivot: [at[0], at[1] - 5.6, at[2]], roll: Math.acos(1 - travel / 5.6) } :
        { move: [0, -travel, 0] }) };
    return { dial, at, by: [0, -2 * travel, 0], motion: i };
  });
}
