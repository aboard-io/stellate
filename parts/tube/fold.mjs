import { bend, shell } from './part.mjs';

// Two returns on opposite sides of the block. The bell span includes
// the allowance for both bends. Leave the slide nested at full pull.
export function folded(shop, { t, back, flare, valves, feed, slide }) {
  const { rod, lathe, pipe, weigh, box, plank, bounds } = shop;
  const y = .245, origin = -.225, x = m => origin + m;
  const mid = x(valves[0]?.centre ?? t.lead / 2);
  const z = t.offset, front = y + Math.sqrt(4 * t.bend ** 2 - z ** 2);
  const high = [origin, front, z], bore = t.bore / 2 + t.wall;
  const a = x(t.lead), b = x(back.tail);
  const bow = bend(a, front, z, t.bend, 1, Math.PI + Math.asin(z / (2 * t.bend)));
  const crook = bend(b, y, 0, back.bend, -1, -Math.asin(z / (2 * back.bend)));
  const length = flare.span - Math.PI * (t.bend + back.bend);
  const outletHeight = crook.at(-1)[1];
  const open = +(t.lead + a - b + flare.span).toFixed(9);
  const left = feed ? origin - .08 - feed.length : origin - .0675;
  const right = mid + .1475;
  plank('walnut', [(left + right) / 2, .009, 0], [right - left, .018, .196]);
  const joint = shop.player(high);
  const half = shop.valves(mid, y, t, [...valves].reverse());
  const inlet = mid + half, outlet = mid - half;
  if (valves.length) {
    const low = y - valves[0].height / 2;
    plank('walnut', [mid, low - .007, -.025], [2 * half + .032, .014, .08]);
  } else shop.post(mid, 0, y);

  const sleeve = Math.min(a - inlet - .002, Math.max(slide?.slide || t.slide, open * .032));
  const metal = slide?.sleeve || t.sleeve;
  const ferrule = Math.max(t.ferrule / 2, bore + .001);
  lathe(t.finish, [x(joint), front, z], [[t.start / 2 + t.wall, 0],
    [bore, t.lead - joint - sleeve]]);
  weigh(t.of, shell((t.start + t.bore) / 2, t.wall, t.lead - joint - sleeve));
  weigh(metal, 2 * shell(2*bore, ferrule - bore, sleeve));
  rod(metal, [a - sleeve, front, z], ferrule, sleeve, 'x');
  box(t.of, [(a + x(joint)) / 2, front, z], [a - x(joint), 2 * ferrule, 2 * ferrule]);
  for (const side of [-1, 1]) {
    const u = mid + side * (half + .042);
    const h = front - y;
    weigh(t.sleeve, Math.PI * (t.brace / 2) ** 2 * (h + 3*z));
    rod(t.sleeve, [u, y, -z], t.brace / 2, outletHeight - y);
    rod(t.sleeve, [u, y, -z], t.brace / 2, z, 'z');
    rod(t.sleeve, [u, front, -z], t.brace / 2, 2 * z, 'z');
    box(t.sleeve, [u, y + h / 2, 0], [t.brace, h, 2 * z]);
  }
  const motion = slide && 'slide';
  const moving = slide ? { ...t, of: slide.of, finish: slide.of === t.of ? t.finish : slide.of } : t;
  pipe(moving, [[a - sleeve, front, z], ...bow, [a - sleeve, y, 0]],
    2 * sleeve + Math.PI * t.bend, motion);
  // Water key, cork and pivot on the moving crook.
  rod('cork', [a, y - bore - .003, 0], .004, .004, 'y', motion);
  rod('nickelSilver', [a - .025, y - bore - .004, 0], .002, .029, 'x', motion);
  rod('brass', [a - .01, y - bore - .004, 0], .0025, .007, 'y', motion);
  bounds(moving.of, [...bow, [a, y - .006, 0]], .01);
  rod(metal, [a - sleeve, y, 0], ferrule, sleeve, 'x');
  pipe(t, [[inlet, y, 0], [a - sleeve, y, 0]], a - sleeve - inlet);
  box(t.of, [(a + inlet) / 2, y, 0], [a - inlet, 2 * ferrule, 2 * ferrule]);
  pipe(back, [[outlet, y, 0], ...crook], outlet - b + Math.PI * back.bend);
  bounds(back.of, [[outlet, y, 0], ...crook], back.bore / 2 + back.wall);
  return { line: [high, ...bow, ...crook], open, length };
}
