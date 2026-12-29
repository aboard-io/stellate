import { shell, section } from './part.mjs';

// Distances run from the reed, through the crook, down the wing,
// round the boot and up the long joint. Only the straight runs carry keys.
export function folded(shop, b, reed, base) {
  const { lathe, pipe, box, weigh, shaft, block } = shop;
  const d = b.bend, y = base + d + b.wall + b.outlet/2;
  const long = b.fold - (y-base);
  const wing = b.length - long - Math.PI*d - b.bocal;
  if (!(wing > 0 && d > b.outlet/2+b.wall)) throw Error('Check boot clearance');
  const bore = s => b.bore + (b.outlet-b.bore)*s/b.length;
  const radius = s => bore(s)/2+b.wall;
  const turn = b.bocal+wing, back = b.length-long;
  function joint(x, length, a, z) {
    const r = radius(a), t = radius(z);
    section(shop,b,[x,y,0],[[0,bore(a)],[length,bore(z)]]);
    for (const f of [.01,.32,.86,.992]) {
      const u = r+(t-r)*f;
      lathe(b.sleeve, [x,y+f*length,0], [[u,0],[u+.001,0],[u+.001,.006],[u,.006]], null, null, 'y');
      weigh(b.sleeve, shell(2*u,.001,.006));
    }
    const width = 2*Math.max(r,t)+.002;
    box(b.of, [x,y+length/2,0], [width,length,width]);
  }
  const boot = Array.from({length: 21}, (_,i) => {
    const a = Math.PI*i/20;
    return [-d*Math.cos(a),y-d*Math.sin(a),0];
  });
  pipe({ ...b, inlet: bore(turn), bore: bore(back) }, boot, Math.PI*d);
  const h = y-base;
  // A thin ferrule encloses the bend. Its bounding box is mostly air.
  shop.add(b.sleeve, [0,base+h/2,0], { size: shop.point([2*h,h,2*radius(back)]) });
  weigh(b.sleeve, .001*(4*h*h + 8*h*radius(back)));
  box(b.of, [0,base+h/2,0], [2*h,h,2*radius(back)]);
  joint(-d,wing,turn,b.bocal);
  joint(d,long,back,b.length);

  const curve = [[0,0],[0,.05],[-.012,.089],[-.04,.11],[-.08,.114],
    [-.12,.097],[-.15,.064],[-.19,.05],[-.218,.05]];
  const length = curve.slice(1).reduce((sum,[x,u],i) =>
    sum + Math.hypot(x-curve[i][0],u-curve[i][1]),0);
  const scale = b.bocal/length;
  const crook = curve.map(([x,u]) => [-d+x*scale,y+wing+u*scale,0]);
  pipe({ of: b.sleeve, finish: b.sleeve, inlet: bore(b.bocal),
    bore: b.bore, wall: .0005 }, crook, b.bocal);
  const [x,top] = crook.at(-1);
  shaft(b.sleeve,[x-reed.staple,top,0],.004,reed.staple,'x');
  const end = x-reed.staple-reed.length;
  for (const side of [-1,1])
    block(reed.of, [end+reed.length/2,top+side*reed.wall/2,0],
      [reed.length,reed.wall,reed.width], { channel: 0, move: [0,-side*.04,0] });
  shop.bounds(b.sleeve, [...crook,[end,top,0]], reed.width/2);
  if (shop.support) Object.assign(shop.support,{ grip:[end,top,0],
    seat:[d,base+b.fold*.36,0],radius:radius(b.length-b.fold*.64) });
  return { end: [d,y+long,0], port(s) {
    if (s < b.bocal || (s > turn && s < back)) throw Error('Port on bend');
    return { x: s <= turn ? -d : d, y: y + (s <= turn ? turn-s : s-back), r: radius(s) };
  } };
}
