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
    return [[x + .002, y, z - .034], [x - .04, y, z - .034], ...arc(Math.ceil(40 * p.turns), f => [
      x - .04 - r * Math.sin(f * a), y - r * (1 - Math.cos(f * a)), z - .034 - .086 * f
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
  if (p.curve) {
    const angle = 4 * p.curve / l, r = l / angle;
    return arc(36, f => [x + r * Math.sin(angle*f), y - r * (1 - Math.cos(angle*f)), z]);
  }
  return [[x + l, y, z]];
}

export function routed(shop, { list, t, back, flare, feed }) {
  const upright = !!back.bows, coil = !!back.turns;
  const y = upright ? .69 : coil ? .49 : .31;
  const origin = upright ? -.31 : coil ? -.26 : -.32;
  const high = [origin, y, 0];
  const base = feed ? origin - feed.length - .08 : origin - .06;
  const right = upright ? .21 + flare.rim + .018 : .26;
  if (!shop.support) shop.plank('walnut', [(base + right) / 2, .009, upright ? -.045 : 0],
    [right - base, .018, upright ? 2*flare.rim + .036 : coil ? .29 : .22]);
  const joint = shop.player(high);
  const line = [high];
  let at = [origin + joint, y, 0], open = 0, tube = t;
  function run(p, points, length, motion) {
    shop.pipe(p, [at, ...points], length, motion);
    const radius = p.bore / 2 + p.wall;
    // The hinged covers travel with the wooden body.
    const corners = p.curve ? [...points, [at[0], at[1], at[2] + .01]] : points;
    shop.bounds(p.of, [at, ...corners], radius);
    line.push(...points);
    at = points.at(-1);
  }
  for (let i = 0; i < list.length; ++i) {
    const p = list[i];
    if (p.type === 'tube') {
      tube = p;
      const length = p.length ?? p.lead;
      const l = length - (open ? 0 : joint);
      const points = wrap(p, at, l);
      const thumb = list[i-1];
      if (thumb?.bypass) {
        // Tap the wrap where the chord saves the thumb's stated length.
        let a = at, used = 0;
        const distance = (a, b) => Math.hypot(...a.map((x, k) => x - b[k]));
        for (const b of points) {
          const segment = distance(a, b);
          if (used + segment - distance(at, b) >= thumb.length) {
            let lo = 0, hi = 1;
            const along = f => a.map((x, k) => x + f * (b[k] - x));
            for (let j = 0; j < 20; j++) {
              const f = (lo + hi) / 2;
              if (used + segment * f - distance(at, along(f)) < thumb.length) lo = f;
              else hi = f;
            }
            const tap = along(hi);
            shop.pipe(p, [at, tap], distance(at, tap));
            shop.bounds(p.of, [at, tap], p.bore / 2 + p.wall);
            break;
          }
          used += segment;
          a = b;
        }
      }
      run(p.outlet ? { ...p, inlet: p.bore, bore: p.outlet } : p, points, l);
      open += length;
    } else if (p.type === 'valve') {
      const bank = [p];
      while (list[i+1]?.type === 'valve') bank.push(list[++i]);
      const half = (bank.length - 1) * p.spacing / 2;
      shop.valves(at[0] + half, at[1], tube, bank);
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
  const angle = back.curve ? -4 * back.curve / (back.length - joint) : 0;
  return { line, length, angle, open: +(open + length).toFixed(9), axis: upright ? 'y' : 'x' };
}
