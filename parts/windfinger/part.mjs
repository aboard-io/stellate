import { cm } from '../../tools/instruments/core.mjs';

// Soft fingertips on small spring arms. The fixed socket stays beside
// the hole and each half of a split hole can be covered independently.
export function fingers(shop,g,parts,y,radius) {
  const { shaft,draw,bounds }=shop;
  const ports=g.all('hole');
  for (const [i,p] of ports.entries()) {
    const hand=parts[p.after], a=(hand.angle+(p.angle||0))*Math.PI/180;
    const first=draw.length, d=p.diameter/2, r=radius(p.at), h=y(p.at);
    const w=d+.0008, arm=w+.005, z=r+.001;
    const motion={ channel:i+1, move:[0,0,-cm(hand.lift)] };
    shaft(p.of,[0,h,r-.001],d,.0018,'z');
    shaft('nickelSilver',[0,h+arm,r-.002],.0011,hand.lift+.006,'z');
    shaft('nickelSilver',[0,h+arm,z],.0015,.002,'z');
    shaft(hand.of,[0,h,z+hand.lift],w,.0028,'z',motion);
    shaft('nickelSilver',[0,h,z+hand.lift+.002],.001,arm,'y',motion);
    for (const q of draw.slice(first)) q.turn=-a;
    bounds(hand.of,[[r*Math.sin(a),h,r*Math.cos(a)],
      [(z+hand.lift+.003)*Math.sin(a),h+arm,(z+hand.lift+.003)*Math.cos(a)]],w);
  }
  return ports;
}
