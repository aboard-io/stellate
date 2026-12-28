export function cup(shop, p, at) {
  const r = p.rim / 2, c = p.cup / 2, t = p.throat / 2;
  const neck = p.receiver * .36, l = p.length - p.seat;
  shop.lathe(p.finish, at, [[c, 0], [r * .91, 0], [r, .002],
    [r, .006], [r * .86, .008], [r * .78, .019], [neck, .026],
    [neck * .88, l], [t, l], [t, .016], [c * .88, .009], [c, 0]]);
  shop.weigh(p.of, Math.PI * ((r * r - c * c) * .019 +
    (neck * neck - t * t) * (p.length - .019)));
  shop.rod(p.finish, [at[0] + l, ...at.slice(1)], p.receiver / 2, .045, 'x');
  shop.box(p.of, [at[0] + l / 2, ...at.slice(1)], [l, p.rim, p.rim]);
  return l;
}
