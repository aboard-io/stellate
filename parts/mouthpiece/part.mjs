export function cup(shop, p, at) {
  const r = p.rim / 2, c = p.cup / 2, t = p.throat / 2;
  const depth = p.depth, neck = p.receiver * .36, l = p.length - p.seat;
  shop.lathe(p.finish, at, [[c, 0], [r * .91, 0], [r, .002],
    [r, .006], [r * .86, .008], [r * .78, depth + .003], [neck, depth + .01],
    [neck * .88, l], [neck * .74, l], [t, depth + .004], [t, depth], [c * .88, depth * .56], [c, 0]]);
  shop.weigh(p.of, Math.PI * ((r * r - c * c) * depth +
    (neck * neck - t * t) * (p.length - depth)));
  shop.rod(p.finish, [at[0] + l, ...at.slice(1)], p.receiver / 2, p.seat * 1.8, 'x');
  shop.box(p.of, [at[0] + l / 2, ...at.slice(1)], [l, p.rim, p.rim]);
  return l;
}
