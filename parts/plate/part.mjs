import { contouredSolidBody } from '../plucked/shapes.mjs';
import { point, cm, speed } from '../../tools/instruments/core.mjs';
import { openingOf } from '../soundhole/part.mjs';

export const measures = ({ of, wall, length, width }) => ({ of, wall, length, width });

// Extra stations sample the opening without changing the outline.
function arch(p, cut) {
  const edge = p.outline.map((_, i) => i / (p.outline.length - 1));
  if (cut) for (let i = 0; i <= 40; i++)
    edge.push(.5 + (cut.x + cut.length * (i/40 - .5)) / p.length);
  return [...new Set(edge)].sort((a,b) => a-b).map(t => {
    const u = t * (p.outline.length-1), i = Math.floor(u);
    const w = p.outline[i]*(1-u+i) + (p.outline[i+1] ?? 0)*(u-i);
    const x = (t-.5)*p.length;
    const row = [x, w*p.width/2, p.rise*Math.sin(Math.PI*t)];
    if (cut) row.push(...cut.gap((x-cut.x)*2/cut.length));
    return point(row);
  });
}

export function soundboard(shop, plates, refs, rib, belly, hole, dx) {
  const cut = openingOf(hole);
  const { box, weigh, add } = shop;
  const back = plates.find(p => p !== belly);
  const base = back?.rise ?? 0, rim = base + (rib?.height ?? belly.wall);
  const { width, length } = belly;
  const edge = arch(belly);
  if (rib) for (const side of [-1, 1]) {
    const line = edge.map(([x, w]) => [cm(dx)+x, cm(base + rib.height/2), side*w]);
    add(rib.of, [0, 0, 0], { line, radius: cm(rib.wall), depth: cm(rib.height) });
    weigh(rib.of, length * 1.24 * rib.height * rib.wall);
  }
  let body = 1;
  for (const [i,p] of plates.entries()) {
    const top = p === belly, ref = refs[i];
    const stiffness = speed(p.of, ref.of) * (p.wall/ref.wall);
    body *= Math.sqrt(stiffness * (ref.length/p.length) * (ref.width/p.width));
    if (!rib && belly.contour)
      return { body, ...contouredSolidBody(shop,{top:belly,dx}) };
    const rows = arch({ ...p, outline: belly.outline }, top && cut);
    add(p.of, [dx, top ? rim : base, 0], { arch: rows, side: top ? 1 : -1 });
    // The inside of the box is in shadow, even under the Room lights.
    if (!top && cut) add('blackLacquer', [dx,base+.0001,0], {
      arch: rows.map(([x,w,h]) => [x,w,-h]), side: 1
    });
    if (rib) (shop.weighPlate ?? weigh)(p.of, (p.length*p.width*.7 - (top && cut ? cut.area : 0)) * p.wall);
  }
  if (!rib) {
    shop.block(belly.of, [dx,rim/2,0], [length,rim,width]);
  }
  box(rib?.of ?? belly.of, [dx, (rim + belly.rise)/2, 0], [length, rim + belly.rise, width]);
  return { body, rim, surface: x => rim + belly.rise*Math.cos(Math.PI*x/length) };
}
