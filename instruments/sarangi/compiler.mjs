import { bench, stroke, carve } from '../../parts/bowedneck/shop.mjs';
import { reference as hide, response } from '../../parts/bowedneck/hide.mjs';
import { play } from '../../parts/bowedneck/strings.mjs';
import { courses } from '../../parts/string/part.mjs';
import { groups } from '../../tools/instruments/core.mjs';

export const optional = ['arch'];

// Only the three bowed strings have separate note ranges in PHYS.
function melody(g) {
  return { all:type=>g.all(type).filter(q=>q.bank!=='echoes') };
}
export const reference = (g,p) => hide(melody(g),p);

function bowl(s,p,start,end) {
  const { box:b, face:f } = p;
  // Broad lower bowl, sharply cut waist, square shoulders at the neck.
  const profile = [.61,.73,.87,.89,.84,.67,.54,.50,.51,.55,.64,.8,.92,.98,1,1,.988,.94,.89,.80,.67,.55,.45];
  const rim = profile.map((w,i)=>[start+(end-start)*i/(profile.length-1),b.radius*w]);
  const depth = b.height*.72, lip = b.height-depth;
  const arch = rim.map(([x,w])=>s.point([x,w,depth]));
  s.add(b.of,[0,depth,0],{arch,side:-1});
  for (const sign of [-1,1]) {
    const line = rim.map(([x,w])=>s.point([x,depth+lip/2,sign*w]));
    s.add(b.of,[0,0,0],{line,radius:s.cm(b.wall*.5),depth:s.cm(lip)});
  }
  for (const [x,w] of [rim[0],rim.at(-1)]) {
    s.block(b.of,[x,depth+lip/2,0],[b.wall,lip,w*2]);
    s.add(b.of,[0,0,0],{arch:[[0,w,.001],[w*.5,w*.866,.001],[w*.9,w*.436,.001],[w,.0001,.001]]
      .map(([v,u,k])=>s.point([depth*v/w,u,k])),side:x===start ? -1 : 1});
    s.draw.at(-1).mount = {x:s.cm(x),y:s.cm(depth),tip:-Math.PI/2};
  }
  s.weigh(b.of,(end-start)*b.wall*(b.radius*2.4+2*lip));
  s.box(b.of,[(start+end)/2,b.height/2,0],[end-start+b.wall,b.height,b.radius*2+b.wall]);
  s.add(f.of,[0,b.height,0],{arch:rim.map(([x,w])=>s.point([x,w,f.wall])),side:1});
  s.weigh(f.of,(end-start)*b.radius*1.55*f.wall);
  s.box(f.of,[(start+end)/2,b.height,0],[end-start,.002,b.radius*2]);
}

function peg(s,q,x,y,side) {
  const r = q.radius, end = side*(q.length-(q.bank==='pins' ? .027 : .065));
  s.shaft(q.of,[x,y,Math.min(end,end-side*q.length)],r,q.length,'z');
  const z = end-side*r*1.6;
  s.lathe(q.of,[x,y,z-r*1.6],[[.001,0],[r*1.7,r*.8],[r*1.8,r*2.4],[.001,r*3.2]],null,null,'z');
  s.weigh(q.of,17*r**3);
  s.shaft('bone',[x,y,z-r*.14],r*1.82,r*.28,'z');
}

export function compile(p,fit,g,shop) {
  shop.hold('knee',{ height:.54,width:.12,span:.14 });
  const { box,neck,crown,nut,bridge,tail,belt } = p;
  const h = box.height, end = tail.x+tail.width/2, shoulder = nut.x+neck.length;
  const s = bench(shop,end+box.wall/2,h/2);
  bowl(s,p,shoulder,end);
  const top = nut.x-crown.width;
  // Broad neck with rows of small lateral tuners under the board.
  const y = h-neck.rise/2;
  carve(s,neck.of,[nut.x,y],[shoulder,y],neck.rise,[neck.width,neck.width*1.1,neck.width]);
  s.block('rosewood',[(nut.x+shoulder)/2,h,0],[neck.length,.005,neck.width*.88]);
  for (const sign of [-1,1])
    s.block('bone',[(nut.x+shoulder)/2,h+.003,sign*neck.width*.42],[neck.length,.001,.003]);
  s.block(nut.of,[nut.x,h+nut.height/2,0],[nut.width,nut.height,nut.depth]);
  s.box(neck.of,[(nut.x+shoulder)/2,y,0],[neck.length+.01,neck.rise+.017,neck.width*1.1]);
  const mid = (top+nut.x)/2;
  for (const sign of [-1,1])
    s.block(crown.of,[mid,y,sign*(crown.depth-.012)/2],[crown.width,crown.height,.012]);
  s.block(crown.of,[mid,y-crown.height/2,0],[crown.width,.009,crown.depth]);
  for (const x of [top,mid,nut.x])
    s.block(crown.of,[x,y,0],[.009,crown.height,crown.depth]);
  s.block('bone',[top,y+.008,0],[.008,crown.height,.115]);
  s.box(crown.of,[mid,y,0],[crown.width+.012,crown.height+.016,crown.depth+.003]);
  for (const q of g.all('stick').filter(q=>q.bank==='pegs')) {
    const x = top+.023+.037*q.index;
    peg(s,q,x,y,q.index%2 ? 1 : -1);
    stroke(s,'gut',[[x,y,0],[nut.x,h+nut.height,(q.index-1)*.023]],.00055);
    s.bounds(q.of,[[x-.012,y-.012,-.115],[nut.x,h+.008,.115]],.001);
  }
  const strings = courses(melody(g)), head = h+bridge.height;
  s.block(belt.of,[bridge.x,h+.002,0],[belt.width,belt.height,belt.depth]);
  for (const side of [-1,1]) {
    stroke(s,bridge.of,[[bridge.x,h+.002,side*.028],[bridge.x,h+.019,side*.016],[bridge.x,head-.006,side*.022]],.005);
  }
  stroke(s,bridge.of,[-1,0,1].map(t=>[bridge.x,head-.004-.006*t*t,t*bridge.depth/2]),.004);
  s.box(bridge.of,[bridge.x,h+bridge.height/2,0],[belt.width,bridge.height,belt.depth]);
  s.block(tail.of,[tail.x,h+.004,0],[tail.width,tail.height,tail.depth]);
  s.box(tail.of,[tail.x,h+.004,0],[tail.width,tail.height,tail.depth]);
  groups(g.all('string').filter(q=>q.bank==='echoes'),4,rows=>{
    const points = [];
    for (const q of rows) {
      const pin = p[q.from], side = q.index%2 ? 1 : -1;
      const x = nut.x+.015+q.index*.013, z = (q.index-8)*.003;
      peg(s,pin,x,y+.015,side);
      const line = [[x,y+.015,side*.032],[x,h+.005,z],[bridge.x,h+.013,z],[tail.x,h+.011,z]];
      stroke(s,q.of,line,q.diameter/2);
      points.push(...line,[x,y,side*.071]);
    }
    s.bounds('rosewood',points,.008);
  });
  const paths = strings.map((_,i)=>{
    const t=i-1;
    return [[nut.x,h+nut.height,t*.023],[bridge.x,head-.004*Math.abs(t),t*.024],[tail.x,h+.012,t*.027]];
  });
  const {body,loss} = response(p,fit.data);
  return play(s,p,fit,strings,paths,body,loss,[0,h,0]);
}
