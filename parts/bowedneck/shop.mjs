// Work from scroll to tail in x, above the back in y. Rotate the whole
// assembly, including the collision members, to stand on its endpin.
export function bench(shop, lift, center, dx = 0) {
  const { cm, draw } = shop;
  let start = draw.length;
  const place = ([x,y,z]) => lift ? [-z,lift-x,y-center] : [x+dx,y,z];
  function box(of, at, [w,h,d]) {
    for (; start < draw.length; start++) {
      const q = draw[start];
      const { x = 0, y = 0, z = 0, tip = 0 } = q.mount || {};
      q.mount = lift ? { y:cm(lift)-x, z:y-cm(center), tip:tip-Math.PI/2, turn:Math.PI/2 }
        : { x:cm(dx)+x, y, z, tip };
      if (q.motion) q.colour = 'blue';
    }
    shop.box(of, place(at), lift ? [d,w,h] : [w,h,d]);
  }
  function bounds(of, points, radius) {
    const lo = [0,1,2].map(i => Math.min(...points.map(p => p[i])));
    const hi = lo.map((_,i) => Math.max(...points.map(p => p[i])));
    box(of, lo.map((v,i) => (v+hi[i])/2), hi.map((v,i) => v-lo[i]+2*radius));
  }
  return { ...shop, place, bounds, box };
}

export function stroke(s, of, path, r, motion, origin = [0,0,0]) {
  s.add(of, origin, { line:path.map(s.point), radius:s.cm(r) }, motion);
  for (let i = 1; i < path.length; ++i)
    s.weigh(of, Math.PI*r*r*Math.hypot(...path[i].map((v,k) => v-path[i-1][k])));
}

// A tapered, crowned member. Both faces meet along the two edges.
export function carve(s, of, a, b, h, widths, crown = .5) {
  const length = Math.hypot(b[0]-a[0],b[1]-a[1]);
  for (const side of [1,-1]) {
    const arch = widths.map((w,i) => s.point([length*i/(widths.length-1),w/2,h*(side>0 ? crown : 1-crown)]));
    s.add(of,[0,0,0],{ arch,side });
    s.draw.at(-1).mount = { x:s.cm(a[0]),y:s.cm(a[1]),z:s.cm(a[2] || 0),tip:Math.atan2(b[1]-a[1],b[0]-a[0]) };
  }
  const avg = (widths.reduce((a,b)=>a+b)-(widths[0]+widths.at(-1))/2)/(widths.length-1);
  s.weigh(of, length*avg*h*2/3);
}
