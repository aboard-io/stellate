import { compile as horn } from '../../tools/instruments/brass.mjs';
import { fitted, point, cm } from '../../tools/instruments/core.mjs';
import { join } from '../../parts/keyboardmanual/part.mjs';

// Valve masks for the open partials chosen in Brass.cpp, MIDI 52 through 84.
const valves = [7,5,6,3,1,2,0,7,5,6,3,1,2,0,6,3,1,2,0,3,1,2,0,1,2,0,6,3,1,2,0,2,0];
export function compile(p, fit, g, shop) {
  const h = horn(p,fit,g,shop);
  const { cone, strip, pull } = p;
  const [x,y,z] = h.mouth.at.map(v=>v/100);
  const a=x-.085, l=cone.span, r=cone.rim, t=.00083;
  const travel=cm(pull.slide);
  const motion={dial:'PULL',factor:1,move:[travel,0,0]};
  for(const q of shop.draw) {
    delete q.colour;
    if (Number.isInteger(q.motion)) q.motion={channel:q.motion+1,move:h.motions[q.motion].move};
    else if (q.motion==='slide') delete q.motion;
    else if (q.motion) q.motion={channel:0,move:[0,q.motion==='upper'?.08:-.08,0]};
  }
  // The brass builder weighs the bell just after closing its solid.
  shop.boxes.at(-1).grams += h.ratios.mass;
  // A light rail below the flare catches the cup when drawn clear.
  shop.shaft(pull.of,[x,y-.045,z],.0015,l+pull.slide-.085,'x');
  shop.shaft(pull.of,[x,y-p.flare.rim,z],.0015,p.flare.rim-.045);
  join(shop,pull.of);
  shop.boxes.at(-1).grams -= h.ratios.mass;
  const profile=[[.010,0],[.017,.070],[r-.002,l-.009],[r,l-.004],[r,l],[.0001,l]];
  shop.lathe(cone.of,[a,y,z],profile.concat(profile.slice().reverse().map(([d,u])=>[Math.max(.0001,d-t),Math.max(0,u-t)])),motion);
  for(let i=1;i<profile.length;i++){
    const [d,u]=profile[i], [e,v]=profile[i-1];
    shop.weigh(cone.of,Math.PI*(d+e)*Math.hypot(d-e,u-v)*t);
  }
  for(const s of [-1,1])
    shop.block(strip.of,[a+.018,y+s*.0135,z],[strip.width,strip.height,strip.depth],motion);
  shop.rod('rubber',[a+l,y,z],.014,.004,'x',motion,'blue');
  shop.weigh('rubber',Math.PI*.014**2*.004);
  shop.box(cone.of,[a+(l+pull.slide+.004)/2,y,z],[l+pull.slide+.004,2*r,2*r]);
  const handles=[{dial:'PULL',at:point([a+l+.004,y,z]),by:motion.move,motion}];
  return {...fitted(fit.type,fit.model,{mutePull:[1]},[[x,y,z]],
    [{note:0,part:'lead',channel:0,ratio:1}],(note,f)=>{
      const mask=valves[Math.max(0, Math.min(32,note-52))];
      return [f,...[1,2,4].map(bit=>mask&bit?f:0)];
    }),handles};
}
