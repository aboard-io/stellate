import { material } from './core.mjs';
import { strung } from './strung.mjs';
export { reference } from './strung.mjs';

function volute(shop, p, nut, dx) {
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
  bounds(p.of, [[end-r,y-r,-.028],[x,y+r,.028]], 0);
}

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

export function compile(parts, fit, g, shop) {
  const [bow] = g.all('bow'), [scroll] = g.all('scroll');
  const { block, box, shaft, lathe } = shop;
  return strung(parts, fit, g, shop, 'dens', (channel, dx, bridge, span) => {
    if (scroll) volute(shop, scroll, parts[scroll.after], dx);
    const motion = { channel, move: [0, 0, 9] };
    const x = dx + bridge.x - .11*span, z = bow.length/2;
    const y = bridge.y + bridge.height/2, stick = y+.021;
    shaft(bow.of, [x,y,-z], .002, bow.length, 'z', motion);
    shaft(bow.stick, [x,stick,-z], bow.diameter/2, bow.length, 'z', motion);
    block('ebony', [x,y+.01,z-.022], [.012,.022,.044], motion);
    lathe(bow.stick, [x,y,-z], [[.002,0],[.007,.004],[.003,.021]], motion, null, 'y');
    box(bow.stick, [x,y+.01,0], [.014,.03,bow.length+.014]);
    return { pos: (material(bow.of).hard / material(fit.data.player).hard) ** .2 };
  }, apertures(g.all('soundhole')[0]));
}
