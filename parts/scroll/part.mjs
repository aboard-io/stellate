export function volute(shop, p, nut, dx) {
  const { block, shaft, bounds } = shop;
  const x = nut.x+dx, y = nut.y, r = p.radius, end = x-p.length+r;
  block(p.of, [(x+end)/2,y,0], [x-end,.022,.024]);
  shaft(p.of, [end,y,-r], r, 2*r, 'z');
  for (const side of [-1,1]) {
    for (let i = 0; i < 3; i++) {
      const radius = r*(.77-.25*i);
      shaft(p.of, [end+r*.2*Math.sin(i*3),y,side*r-.003+i*side*.003], radius, .006, 'z');
    }
  }
  for (let i = 0; i < 4; i++) {
    const u = x-.012-i*.017, side = i%2 ? 1 : -1;
    shaft('ebony', [u,y,-.021], .003, .042, 'z');
    shaft('ebony', [u,y,side*.024-.004], .008, .008, 'z');
  }
  const depth = Math.max(.028,r+.009);
  bounds(p.of, [[end-r,y-r,-depth],[x,y+r,depth]], 0);
}
