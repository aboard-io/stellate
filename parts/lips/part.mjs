export function lips(shop, p, [x, y, z]) {
  const r = p.radius;
  for (const side of [-1, 1]) {
    shop.rod(p.of, [x - r, y + side * (r + p.gap / 2), z - p.width / 2],
      r, p.width, 'z', side > 0 ? 'upper' : 'lower', 'blue');
  }
  shop.weigh(p.of, 2 * Math.PI * r * r * p.width);
}
