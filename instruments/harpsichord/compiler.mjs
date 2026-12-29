import { manual, join, run, stringVoice } from '../../parts/keyboardmanual/part.mjs';
import { openingOf } from '../../parts/soundhole/part.mjs';
export { stringStock as reference } from '../../parts/keyboardmanual/part.mjs';
export const optional = ['length','z'];

export function compile(p,fit,g,shop) {
  const {block,shaft,plank} = shop, {of,width:w,height:h,depth:d,wall:t} = p.case;
  const stand = p.stand, base = stand.height, y = base+h-.044, front = d/2;
  const board = p.board, end = front-.344, b = y-.029, wires = g.all('string');
  const start = -w/2+t, step = board.width/wires.length;
  const xAt = i=>start+(i+.5)*step;
  const bridge = wires.map((a,i)=>[xAt(i),b+.014,end-a.length]);
  // The bent side follows the stock scale. Leave the narrow tail square.
  const edge = i=>end-fit.data[i].length-.116;
  plank(stand.of,[-.329,base-.024,.033],[.055,.048,stand.depth+.06]);
  plank(stand.of,[-.059,base-.024,.498],[.044,.048,.602]);
  plank(stand.of,[-.197,base-.024,.22],[.31,.048,.045]);
  plank(stand.of,[0,base-.024,.773],[stand.width,.048,.054]);
  for(const [x,z] of [[-.337,.773],[.337,.773],[-.322,.773-stand.depth],[-.059,.22]]) {
    const r = stand.wall;
    const profile = [[.001,0],[r,0],[r,.025],[.016,.05],[.024,.085],[.012,.116],
      [.021,.155],[.014,.181],[.024,.401],[.03,.443],[.02,.47],[r,.5],[r,base],[.001,base]];
    shop.lathe(stand.of,[x,0,z],profile,null,null,'y');
    for(let i=1;i<profile.length;i++){
      const [a,u]=profile[i-1], [c,v]=profile[i];
      shop.weigh(stand.of,Math.PI*(a*a+a*c+c*c)*(v-u)/3);
    }
    join(shop,stand.of);
  }
  plank(of,[-(w-t)/2,base+h/2,0],[t,h,d]);
  const rim = [[start,0,-front+t/2],...wires.map((a,i)=>[xAt(i),0,edge(i)]),
    [(w-t)/2,0,edge(wires.length-1)],[(w-t)/2,0,front-.01]];
  for (const [wood,rise,r,depth] of [[of,h/2,t/2,h],['maple',h,.01,.012],['brass',.023,.008,.004]]) {
    run(shop,wood,rim.map(([x,,z])=>[x,base+rise,z]),r,null,depth);
    shaft(wood,[-(w-t)/2,base+rise,-front],r,d,'z');
  }
  join(shop,of);
  const rose = p.rose, hole = openingOf(rose);
  for(let i=0;i<wires.length;i++) {
    const x = xAt(i), back = edge(i), gap = hole.gap((x-rose.x)*2/rose.length)[1];
    const strip = (a,c)=>block(board.of,[x,b,(a+c)/2],[step,board.wall,c-a]);
    if(gap) { strip(back,rose.z-gap); strip(rose.z+gap,end); }
    else strip(back,end);
    block('spruce',[x,base+.005,(back+end)/2],[step,.01,end-back]);
  }
  for(const r of [.02,.044,.048]) {
    const ring = Array.from({length:41},(_,i)=>[rose.x+r*Math.cos(i*Math.PI/20),b+.003,rose.z+r*Math.sin(i*Math.PI/20)]);
    run(shop,'brass',ring,.002);
  }
  for(let i=0;i<12;i++) run(shop,'brass',[[rose.x,b+.003,rose.z],
    [rose.x+.045*Math.cos(i*Math.PI/6),b+.003,rose.z+.045*Math.sin(i*Math.PI/6)]],.0015);
  run(shop,'maple',bridge,.007,null,.03);
  join(shop,board.of);
  block(of,[0,base+.022,.81],[board.width,.044,.35]);
  block('maple',[0,y-.042,.705],[board.width,.072,.11]);
  block('ebony',[0,y-.003,end+.005],[board.width,.006,.011]);
  block(of,[0,y+.026,.609],[board.width,.014,.028]);
  for(const s of [-1,1]) block(of,[s*.374,base+.103,.808],[.022,.113,.345]);
  block(of,[0,.662,.974],[board.width,.038,.02]);
  block('redFelt',[0,.695,.802],[board.width,.013,.012]);
  join(shop,of);
  return manual(shop,p,fit,({i,stock,pivot,key})=>{
    const wire = wires[i], jack = p[wire.after], x=xAt(i);
    if(p[jack.after]!==key) throw Error('Pair key and jack');
    const lift = {channel:i,move:[0,1.22,0]};
    block('beech',[(x+pivot[0])/2,.69,.708],[.007+Math.abs(x-pivot[0]),.01,.213],
      {channel:i,pivot:shop.point(pivot),roll:.06});
    block('beech',[x-.005,.742,.61],[.006,.103,.01],lift);
    block(jack.of,[x,y-.007,.61],[jack.width,jack.wall,jack.height],lift);
    block('damperFelt',[x,y+.004,.61],[.008,.008,.01],lift);
    shaft('iron',[x,y-.009,.71],.002,.021);
    return stringVoice(shop,wire,jack,[[x,y,end],[x,y,end-wire.length/2],[x,y,end-wire.length]],i,stock);
  });
}
