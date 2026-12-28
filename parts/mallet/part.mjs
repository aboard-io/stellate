export function mallet(shop, p, height, vector) {
  const { shaft } = shop;
  const at = [p.x, height + .122, p.z], motion = { vector };
  shaft(p.stick, at, .005, p.length, 'z', motion);
  shaft(p.of, [p.x, at[1] - p.radius, p.z], p.radius, p.radius*2, 'y', motion);
  const depth = p.radius + p.length;
  shop.box(p.stick, [p.x, at[1], p.z - p.radius + depth/2], [2*p.radius, 2*p.radius, depth]);
}

export function travel(mallets, row, force, height) {
  return mallets.flatMap((p,j) => row.i % mallets.length === j ?
    [100*(row.x-p.x), 100*force*(row.y+row.b.height/2+p.radius-height-.122),
      100*(row.z-p.z)] : [0,0,0]);
}
