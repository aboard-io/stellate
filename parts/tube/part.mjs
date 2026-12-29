import { material, baseOf } from '../../tools/instruments/core.mjs';
import { folded } from './boot.mjs';
import { folded as returns } from './fold.mjs';
import { routed } from './route.mjs';

// A return bend. Work in its own plane, then rotate about the straight.
export function bend(x, y, z, r, direction, tilt) {
  return Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI * i / 12, h = r * (1 - Math.cos(a));
    return [x + direction * r * Math.sin(a), y + h * Math.cos(tilt),
      z + h * Math.sin(tilt)];
  });
}

export function shell(diameter, wall, length) {
  return Math.PI * wall * (diameter + wall) * length;
}

export function sweep({ add, weigh, cm, point },p,points,length,motion) {
  const bore = p.inlet ?? p.bore;
  add(p.finish, [0,0,0], { line: points.map(point), radius: cm(p.bore / 2 + p.wall),
    inlet: p.inlet && cm(bore / 2 + p.wall) }, motion);
  weigh(p.of, shell((p.bore + bore) / 2, p.wall, length));
}

// Stations give the inner diameter at each distance. Both ends are
// open, unless the bottom has a cap of the same wall thickness.
export function section(shop, p, at, stations, cap = false, axis = 'y') {
  const { wall, of } = p;
  const outer = stations.map(([y,d]) => [d/2+wall,y]);
  const inner = stations.map(([y,d]) => [d/2,y]);
  if (cap) {
    inner[0][1] = wall;
    inner.unshift([.0001,wall]);
    outer.unshift([.0001,0]);
    shop.weigh(of,Math.PI*inner[1][0]**2*wall);
  }
  shop.lathe(p.finish ?? of,at,[...outer,...inner.reverse(),...(cap ? [] : [outer[0]])],null,null,axis);
  for (let i=1; i<stations.length; ++i) {
    const [a,d] = stations[i-1], [b,e] = stations[i];
    shop.weigh(of,shell((d+e)/2,wall,b-a));
  }
  return outer;
}

function straight(shop, b, h, cut) {
  const { lathe, weigh, box } = shop;
  const top = h + b.length, outlet = b.outlet ?? b.bore;
  const bell = b.bell ?? 0, flare = b.flare ?? outlet;
  if (bell >= b.length) throw Error('Bell longer than bore');
  const inside = y => y < bell ? flare + (outlet-flare)*y/bell :
    outlet + (b.bore-outlet)*(y-bell)/(b.length-bell);
  const radius = y => inside(y)/2 + b.wall;
  const end = b.length-cut;
  const stations = bell ? [0, bell, end] : [0, end];
  const outer = section(shop,b,[0,h,0],stations.map(y => [y,inside(y)]));
  for (const f of [b.rings ?? []].flat()) {
    if (f > 1) throw Error('Ring outside bore');
    const y = f*b.length, r = radius(y);
    if (y+.003>end) continue;
    lathe(b.sleeve, [0, h+y, 0], [[r,0],[r+.001,0],[r+.001,.003],[r,.003]], null, null, 'y');
    weigh(b.sleeve, shell(2*r,.001,.003));
  }
  const width = 2 * Math.max(...outer.map(([r]) => r)) + .002;
  box(b.of, [0, h + end/2, 0], [width, end, width]);


  return { top, radius: radius(b.length), end: [0,h,0], port: at => ({ x: 0, y: top-at, r: radius(b.length-at) }) };
}

export function woodwind(shop,b,player,h) {
  return b.fold ? folded(shop,b,player,h) : straight(shop,b,h,player.blades===1 ? player.length : 0);
}

export function windFit(b,ref,vent) {
  return { ratio: ref.span/b.length,
    pos: ((b.bore/ref.bore)*((b.outlet ?? b.bore)/ref.outlet)*vent)**.125,
    breath: (material(b.of).loss/material(ref.of).loss * ref.wall/b.wall)**.5 };
}

export function brassPath(shop, g) {
  const layout = g.route.length === 2 && !g.route.some(p => p.length) && g.flare ? returns : routed;
  return layout(shop,g);
}

export function brassFit(t,back,ref,metal,rim,open) {
  const stock = baseOf('tube'), brass = material('brass');
  const speed = Math.sqrt(metal.along / metal.density * brass.density / brass.along);
  return { loss: (ref.bore || stock.bore)/t.bore,
    ring: metal.is === 'metal' ? speed * back.wall / stock.wall * (.062 / rim) ** 2 :
      speed * (.58 / open) ** 2,
    wall: t.wall/stock.wall, stiffness: material(t.of).along/brass.along };
}

export function drone(shop,tube,[at,base,z],ends) {
  const d = tube.bore + 2*tube.wall;
  shop.rod(tube.sleeve, [at,base,z], d*.78, .042);
  section(shop,tube,[at,base,z],[[0,tube.bore],[tube.length,tube.bore]]);
  shop.rod(tube.sleeve, [at,base+tube.length-.03,z], d*.7, .03);
  ends.push([at-.78*d,base,z-.78*d],[at+.78*d,base+tube.length,z+.78*d]);
}
