import { material } from '../../tools/instruments/core.mjs';
import { soundboard } from '../plate/part.mjs';
import { coupling } from '../bridge/part.mjs';
import { courses } from '../string/part.mjs';
import { bench, carve, stroke } from './shop.mjs';
import { play } from './strings.mjs';
export const optional = ['crown'];
export { reference } from '../anchor/part.mjs';

function scroll(s, head, nut, count, gear) {
  const { radius:r, length:l, of } = head;
  const x = nut.x, y = nut.y-r*.4, end = x-l+r;
  carve(s,of,[end,y-r*.85],[x,y],1.45*r,[r,r*1.15,r*1.45]);
  s.shaft(of,[end,y-r*.55,-r*.73],r,1.46*r,'z');
  for (const side of [-1,1]) {
    const spiral = Array.from({ length:40 },(_,i) => {
      const t = i/39, a = 4*Math.PI*t;
      return [end+r*(.87-.81*t)*Math.cos(a),y-r*.55+r*(.87-.81*t)*Math.sin(a),side*r*(.73+.26*t)];
    });
    stroke(s,of,spiral,r*.115);
  }
  for (let i=0;i<count;i++) {
    const u = (i+.6)/count, a = x-u*(l-2*r), b = y-u*r*.7, side = i%2 ? 1 : -1;
    if (gear) {
      const { of:metal,width:w,height:h,depth:d } = gear;
      s.block(metal,[a,b,side*.59*r],[w,h,d]);
      s.shaft(metal,[a,b,side*.72*r-d],w*.37,2*d,'z');
      s.shaft(metal,[a,b,-1.34*r],r*.12,2.68*r,'z');
      s.block(metal,[a,b,side*1.41*r],[.026,.009,.016]);
      continue;
    }
    s.shaft('ebony',[a,b,-1.28*r],.146*r,2.56*r,'z');
    s.lathe('ebony',[a,b,side*r*1.37-.26*r],[[.001,0],[r*.36,r*.14],[r*.36,r*.38],[.001,r*.52]],null,null,'z');
    s.weigh('ebony',r**3*.15);
  }
  s.bounds(of, [[end-r,y-1.6*r,-1.75*r],[x,y+r,1.75*r]],0);
}

function saddle(s,p,foot) {
  const { x,of,depth:d,width:w,height:h } = p;
  for (const sign of [-1,1]) {
    const z = sign*d;
    s.block(of,[x,foot,z*.38],[w,.1*h,.24*d]);
    stroke(s,of,[[x,foot,z*.38],[x,foot+.34*h,z*.22],[x,foot+.56*h,z*.29],[x,foot+.8*h,z*.16]],w*.62);
    stroke(s,of,[[x,foot+.38*h,0],[x,foot+.4*h,z*.22],[x,foot+.46*h,z*.41]],w*.47);
  }
  stroke(s,of,[[x,foot+.4*h,0],[x,foot+.89*h,0]],w*.64);
  stroke(s,of,[-1,-.5,0,.5,1].map(t=>[x,foot+h*(.925-2*(p.crown ?? .04)*t*t),t*d*.4]),w*.65);
  s.box(of,[x,foot+h*.47,0],[w*1.4,h*1.1,d]);
}

export function compile(p,fit,g,shop,detail = {}) {
  const { belly,back,sides,neck,board,nut,head,tail,bridge,spike,eyes } = p;
  const ref = fit.data, strings = courses(g);
  const edge = belly.length/2, middle = back.rise+sides.height/2;
  const lift = spike ? edge+spike.width : 0;
  const s = bench(shop,lift,middle,-(edge+nut.x-head.length)/2);
  const rack = spike && shop.hold('endpin', {
    grip:[0,0,0], height:.0374, seat:s.place([0,0,0]), roll:-8
  });
  if (!spike) {
    const knees = !!detail.ties;
    shop.hold(knees ? 'knees' : 'shoulder', knees ?
      { seat:s.place([edge,middle,0]),height:.32,width:.14,span:sides.height } :
      { seat:s.place([0,0,0]),height:1.35,width:belly.width*.35 });
  }
  const plates = g.all('plate');
  // Keep the rib garland, the back and the belly on their own joints.
  const weights = [];
  const faces = [], ribs = { ...s, weighPlate:(...args)=>weights.push(args), add(...args) {
    if (args[2].arch) faces.push(args);
    else s.add(...args);
  }, box() {
    for (const x of [-edge,edge])
      s.block(sides.of,[x,middle,0],[2*sides.wall,sides.height,.02*belly.width]);
    s.box(sides.of,[0,middle,0],[belly.length,sides.height,belly.width]);
  } };
  const { body,rim,surface } = soundboard(ribs,plates,ref.plates,sides,belly,eyes,0);
  if (spike) {
    const r = spike.depth/2;
    s.shaft(spike.of,[edge,middle,0],r,spike.width,'x');
    s.shaft('ebony',[edge-.002,middle,0],r*3,.024,'x');
    // Endpin in a weighted floor stop.
    const stop = rack ? r+.002 : Math.max(.084,spike.width*.4);
    s.shaft('rubber',[lift-.009,middle,0],stop,.009,'x');
    const width = 2*Math.max(stop,3*r);
    s.box(spike.of,[edge+spike.width/2,middle,0],[spike.width,width,width]);
  }
  const loss = plates.reduce((v,q,i)=>v*(material(q.of).loss/material(ref.plates[i].of).loss)**.08,1);
  const scale = belly.length/.75;
  for (const face of faces.slice(1)) s.add(...face);
  s.weigh(...weights[1]);
  s.box(back.of,[0,back.rise/2,0],[back.length,back.rise,back.width]);
  const post = bridge.x+.012*scale;
  s.shaft('spruce',[post,.0005*scale,-.032*scale],.0055*scale,surface(post)-.001*scale);
  s.box('spruce',[post,surface(post)/2,-.032*scale],[.011*scale,surface(post),.011*scale]);
  detail.slots?.(faces[0][2].arch,eyes);
  s.add(...faces[0]);
  // Inlaid border and overhanging lip follow the actual outline.
  for (const side of [-1,1]) {
    const border = belly.outline.map((w,i)=>{
      const t = i/(belly.outline.length-1);
      return [(t-.5)*(belly.length-.01*scale),rim+.0018*scale,side*w*(belly.width/2-.006*scale)];
    });
    stroke(s,'ebony',border,.00115*scale);
    stroke(s,belly.of,border.map(([x,y,z])=>[x*1.013,y-.001*scale,z*1.029]),.0026*scale);
  }
  s.weigh(...weights[0]);
  s.box(belly.of,[0,rim+belly.rise/2,0],[belly.length,belly.rise+.006*scale,belly.width]);
  const foot = surface(bridge.x), top = foot+bridge.height;
  const run = bridge.x-nut.x, slope = (top-nut.y-.012*scale)/run;
  const floor = nut.y-board.height*.45-.002*scale;
  const base = floor-board.height*.55-neck.height*.48, heel = -edge+.006*scale;
  carve(s,neck.of,[nut.x,base],[heel,base+slope*(heel-nut.x)],neck.height,
    [nut.depth,neck.depth*.9,neck.depth,neck.heel]);
  const root = base+slope*(heel-nut.x);
  carve(s,neck.of,[heel,middle],[heel,root],neck.height*1.45,[neck.depth*.68,neck.depth,neck.heel]);
  s.bounds(neck.of,[[nut.x-neck.height*.12,base-neck.height/2,-neck.heel/2],[heel+neck.height,middle,neck.heel/2],[heel,root+neck.height/2,0]],0);
  carve(s,board.of,[nut.x,floor],[nut.x+board.width,floor+slope*board.width],
    board.height,[nut.depth,board.depth],.45);
  const wrap = detail.ties ? neck.height+.002 : 0;
  detail.ties?.(s,p,g,floor,slope,run);
  s.block(nut.of,[nut.x,nut.y-nut.height/2,0],[nut.width,nut.height,nut.depth]);
  s.box(board.of,[nut.x+board.width/2,floor+(slope*board.width-wrap)/2,0],
    [board.width+nut.width,board.height+slope*board.width+wrap,board.depth]);
  scroll(s,head,nut,strings.length,p.gears);
  saddle(s,bridge,foot);
  const end = tail.x+tail.width, h = surface(tail.x)+tail.height*1.8;
  carve(s,tail.of,[tail.x,h],[end,rim+tail.height],tail.height,
    [tail.depth,tail.depth*.87,tail.depth*.58,tail.depth*.45,tail.depth*.39]);
  for (const side of [-1,1])
    stroke(s,'gut',[[end,rim+tail.height,side*.009*scale],[edge,rim,side*.009*scale],[edge,middle,0]],.0018*scale);
  const paths = strings.map((_,i)=>{
    const t = 1-2*i/(strings.length-1);
    const z = t*tail.depth*.34;
    if (!detail.ties && !p.gears) s.shaft('brass',[tail.x+.003*scale,h,z],.003*scale,tail.height*.74);
    return [[nut.x,nut.y,t*nut.depth*.355],[bridge.x,top-(bridge.crown ?? .04)*bridge.height*t*t,t*bridge.depth*(detail.spread ?? (p.rest ? .39 : .262))],
      [tail.x+.003*scale,h+tail.height*.68,z]];
  });
  s.bounds(tail.of,[[tail.x,middle,-tail.depth/2],[edge,h+tail.height,tail.depth/2]],0);
  if (p.rest) {
    const { x,z,width:w,depth:d,height:t,of } = p.rest;
    const y = rim+t*1.3;
    carve(s,of,[x-w/2,y,z],[x+w/2,y,z-.009],t,[.003,d*.8,d,d*.98,d*.77,.003]);
    for (const u of [z-d*.22,z+d*.22]) {
      s.shaft('cork',[x,rim,u],.008,y-rim);
      stroke(s,'chrome',[[x,y,u],[edge,y,u],[edge,.012,u],[x,.012,u]],.0016);
    }
    s.bounds(of,[[x-w/2,.009,z-d*.6],[edge,y+t,z+d*.5]],.002);
  }
  return play(s,p,fit,strings,paths,body*coupling(bridge,ref.bridge),loss,[0,rim,0]);
}
