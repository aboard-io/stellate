// Explicit tube lengths. The wrap is a drawing instruction, independent
// of the acoustic length. Work along the flow, carrying each outlet on.
import { bend } from './part.mjs';

function arc(n, f) {
  return Array.from({ length: n }, (_, i) => f((i + 1) / n));
}

function wrap(p, [x, y, z], l) {
  if (p.turns) {
    const a = 2 * Math.PI * p.turns;
    const r = (l - .13) / a;
    return [[x - .04, y, z - .03], ...arc(Math.ceil(40 * p.turns), f => [
      x - .04 - r * Math.sin(f * a), y - r * (1 - Math.cos(f * a)), z - .03 - .09 * f
    ])];
  }
  if (p.bows) {
    // Successively wider returns, laid around the preceding pair.
    // Use the remaining stock for the straight legs.
    const points = [], n = p.bows;
    const turns = Math.PI * p.bend * n * (n + 1) / 2;
    const run = (l - turns - .16) / n;
    points.push([x + .002, y - .06, z - .045]);
    z -= .045;
    for (let i = 0; i < n; ++i) {
      const dir = i % 2 ? -1 : 1, r = p.bend * (i + 1);
      y -= dir * run + (i ? 0 : .16);
      points.push([x, y, z], ...arc(16, f => [x + dir * r * (1 - Math.cos(f * Math.PI)),
        y - dir * r * Math.sin(f * Math.PI), z]));
      x += 2 * dir * r;
    }
    return points;
  }
  if (p.curve) return arc(36, f => [x + f * l, y - p.curve * (1 - Math.cos(Math.PI * f)), z]);
  return [[x + l, y, z]];
}

export function routed(shop, { list, t, back, flare, feed }) {
  const upright = !!back.bows, coil = !!back.turns;
  const y = upright ? .69 : coil ? .49 : .31;
  const origin = upright ? -.31 : coil ? -.26 : -.32;
  const high = [origin, y, 0];
  const base = feed ? origin - feed.length - .08 : origin - .06;
  shop.plank('walnut', [(base + .26) / 2, .009, 0], [.26 - base, .018, upright ? .34 : coil ? .29 : .22]);
  const joint = shop.player(high);
  const line = [high];
  let at = [origin + joint, y, 0], open = 0, tube = t;
  function run(p, points, length, motion) {
    shop.pipe(p, [at, ...points], length, motion);
    shop.bounds(p.of, [at, ...points], p.bore / 2 + p.wall);
    line.push(...points);
    at = points.at(-1);
  }
  for (let i = 0; i < list.length; ++i) {
    const p = list[i];
    if (p.type === 'tube') {
      tube = p;
      const length = p.length ?? p.lead;
      const l = length - (open ? 0 : joint);
      run(p, wrap(p, at, l), l);
      open += length;
    } else if (p.type === 'valve') {
      const bank = [p];
      while (list[i+1]?.type === 'valve') bank.push(list[++i]);
      const half = (bank.length - 1) * p.spacing / 2;
      shop.block(at[0] + half, at[1], tube, bank);
      at = [at[0] + 2 * half, at[1], at[2]];
      if (half) line.push(at);
      open += 2 * half;
    } else if (p.type === 'slide') {
      const [x, h, z] = at, r = p.bend, s = p.length ?? p.slide;
      for (const height of [h, h - 2*r])
        shop.rod(p.sleeve, [x, height, z], tube.ferrule / 2, s * .8, 'x');
      run({ ...tube, of: p.of, finish: p.of },
        [...bend(x + s, h, z, r, 1, Math.PI), [x, h - 2*r, z]], 2*s + Math.PI*r, 'slide');
      open += 2*s + Math.PI*r;
    }
  }
  const support = upright ? line.reduce((a, b) => a[1] < b[1] ? a : b) : at;
  shop.post(support[0], support[2], support[1]);
  const length = flare?.span || 0;
  return { line, length, open: +(open + length).toFixed(9), axis: upright ? 'y' : 'x' };
}
