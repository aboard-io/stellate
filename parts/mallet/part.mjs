export function mallet(shop, p, height, vector) {
  const { shaft } = shop;
  const at = [p.x, height + .122, p.z], motion = { vector };
  shaft(p.stick, at, .005, p.length, 'z', motion);
  shaft(p.of, [p.x, at[1] - p.radius, p.z], p.radius, p.radius*2, 'y', motion);
  const depth = p.radius + p.length;
  shop.box(p.stick, [p.x, at[1], p.z - p.radius + depth/2], [2*p.radius, 2*p.radius, depth]);
}

export function travel(mallets, row, force, height) {
  // Reach from the nearest parking point without sweeping through a
  // neighboring wrist. Keep the fitted head material for mixed sets.
  const head = mallets[row.i % mallets.length];
  const nearest = mallets.reduce((best,p)=>p.of===head.of &&
    Math.abs(row.x-p.x)<Math.abs(row.x-best.x) ? p : best, head);
  return mallets.flatMap(p => p === nearest ?
    [100*(row.x-p.x), 100*force*(row.y+row.b.height/2+p.radius-height-.122),
      100*(row.z-p.z)] : [0,0,0]);
}
