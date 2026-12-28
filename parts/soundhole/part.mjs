function apertures(p) {
  if (!p) return;
  return { ...p, area: 2*p.width*p.length, gap(t) {
    if (Math.abs(t) > 1) return [0,0];
    const centre = p.offset + .009*t + .005*Math.sin(Math.PI*t);
    const eye = Math.sqrt(Math.max(0, 1-((Math.abs(t)-.86)/.14)**2));
    const w = Math.abs(t) >= 1 ? 0 : p.width * (.38 + .72*eye);
    return [centre-w,centre+w];
  } };
}

function opening(p) {
  if (!p) return;
  return { ...p, area: Math.PI*p.width*p.length/4,
    gap: t => [0, p.width/2*Math.sqrt(Math.max(0,1-t*t))] };
}

export function openingOf(p) {
  return p?.offset ? apertures(p) : opening(p);
}

export function trim(shop, hole, top, base, dx) {
  if (!hole || hole.offset) return;
  for (const gap of [.003,.006]) {
    const line = Array.from({ length: 49 }, (_,i) => {
      const a = i*Math.PI/24;
      const x = hole.x+(hole.length/2+gap)*Math.cos(a);
      const z = (hole.width/2+gap)*Math.sin(a);
      const y = top.rise*Math.cos(Math.PI*x/top.length)*(1-(z/(.3*top.width))**2);
      return [dx+x,base+y+.0004,z];
    });
    shop.add('rosewood', [0,0,0], { line: line.map(shop.point), radius: .09 });
  }
  shop.box(top.of, [dx+hole.x,base+top.rise,0],
    [hole.length+.016,.004,hole.width+.016]);
}
