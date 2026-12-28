import { material } from './core.mjs';
import { strung } from './strung.mjs';
export { reference } from './strung.mjs';

function tuners(shop, p, nut, dx) {
  const { block, box, shaft } = shop;
  const x = dx+nut.x, y = nut.y-p.height/2;
  block(p.of, [x-p.length/2,y,0], [p.length,p.height,p.width]);
  for (const side of [-1,1]) for (let i = 1; i <= 3; i++) {
    const u = x-p.length*i/4;
    shaft('nickelSilver', [u,y,side*p.width*.32], .005, .022);
    shaft('nickelSilver', [u,y,side*p.width/2-.012], .003, .024, 'z');
    block('nickelSilver', [u,y,side*(p.width/2+.012)], [.017,.012,.006]);
  }
  box(p.of, [x-p.length/2,y+.006,0], [p.length,.032,p.width+.03]);
}

function opening(p) {
  if (!p) return;
  return { ...p, area: Math.PI*p.width*p.length/4,
    gap: t => [0, p.width/2*Math.sqrt(Math.max(0,1-t*t))] };
}

export function compile(parts, fit, g, shop) {
  const [pick] = g.all('pick'), [head] = g.all('headstock');
  const { box, block } = shop;
  const [hole] = g.all('soundhole');
  return strung(parts, fit, g, shop, 'snap', (channel, dx, bridge, span) => {
    if (hole) {
      const top = parts[hole.after], [rib] = g.all('rib');
      const base = g.all('plate').find(p => p !== top).rise + rib.height;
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
    if (head) {
      const nut = parts[head.after];
      tuners(shop, head, nut, dx);
      const y = nut.y-.001, x = dx+nut.x;
      for (let i = 1; i <= 20; i++) {
        const fret = x + span*(1-2**(-i/12));
        block('nickelSilver', [fret,y,0], [.0015,.002,.05]);
      }
      box('nickelSilver', [x+span*.35,y,0], [span*.7,.002,.05]);
    }
    const at = [dx + bridge.x - pick.at*span, bridge.y + pick.height*.7, -.03];
    const size = [pick.width, pick.height, pick.wall];
    block(pick.of, at, size, { channel, move: [0, 0, 6] });
    box(pick.of, at, size);
    return { pos: (material(pick.of).hard / material(fit.data.player).hard) ** .25,
      posY: pick.at/fit.data.at };
  }, opening(hole));
}
