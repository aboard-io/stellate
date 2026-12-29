import { bench, stroke } from '../../parts/bowedneck/shop.mjs';
import { play } from '../../parts/bowedneck/strings.mjs';
import { courses } from '../../parts/string/part.mjs';
import { response } from '../../parts/bowedneck/hide.mjs';
export { reference } from '../../parts/bowedneck/hide.mjs';

export function compile(p,fit,g,shop) {
  shop.hold('knee',{ height:.57,width:.13,span:.08 });
  const { box,foot,shaft,loop,bridge,tail,face } = p;
  const { height:h,radius:r,wall,of } = box;
  const side = r*Math.sqrt(3)/2, bottom = r+foot.width*.76;
  const s = bench(shop,bottom,h/2);
  s.block(foot.of,[bottom-foot.width/2,h/2,0],[foot.width,foot.height,foot.depth]);
  s.box(foot.of,[bottom-foot.width/2,h/2,0],[foot.width,foot.height,foot.depth]);
  // Six staves. Turn each about the axis of the drum.
  for (let i=0;i<6;i++) {
    s.block(of,[0,h/2,side-wall/2],[r,h,wall]);
    s.draw.at(-1).turn = i*Math.PI/3;
  }
  s.box(of,[0,h/2,0],[2*r,h,2*side]);
  for (let i=-3;i<=3;i++) {
    const u = i*.01;
    s.block(of,[0,.003,u],[2*r-Math.abs(u)*1.14,.005,.003]);
    s.block(of,[u,.004,0],[.003,.004,Math.min(2*side,3.46*(r-Math.abs(u)))]);
  }
  s.box(of,[0,.003,0],[2*r,.006,2*side]);
  const arch = [[-r,.0001,.0001],[-r/2,side,.0001],[r/2,side,.0001],[r,.0001,.0001]];
  s.add(face.of,[0,h,0],{arch:arch.map(s.point),side:1});
  s.weigh(face.of,3*r*side*face.wall);
  s.box(face.of,[0,h,0],[2*r,.002,2*side]);
  const y = h*.675, top = bottom-shaft.length;
  s.shaft(shaft.of,[top+.04,y,0],shaft.radius,shaft.length-.04,'x');
  stroke(s,shaft.of,[[top+.05,y,0],[top+.024,y,0],[top+.006,y-.014,0],[top,y-.038,0]],shaft.radius*1.1);
  s.shaft('bone',[top+.047,y,0],shaft.radius*1.2,.005,'x');
  s.bounds(shaft.of,[[top,y-.038,0],[bottom-.012,y,0]],.011);
  for (const q of g.all('stick').slice(1)) {
    const x = top+.093+.087*q.index, start = y+.038-q.length;
    s.shaft(q.of,[x,start,0],q.radius,q.length,'y');
    s.lathe(q.of,[x,start,0],[[.001,0],[.013,.008],[.014,.038],[.007,.071]],null,null,'y');
    s.weigh(q.of,.065*Math.PI*(.011**2-q.radius**2));
    s.shaft('bone',[x,start+.006,0],.0132,.003);
    stroke(s,'springSteel',[[x,y+.028,q.index*.003],[loop.x,loop.y,q.index*.003]],.0002);
    s.bounds(q.of,[[x,start,0],[loop.x,y+.038,0]],.014);
  }
  for (let i=-2;i<=2;i++)
    s.shaft(loop.of,[loop.x+i*.002,y,0],.003,loop.y-y);
  s.box(loop.of,[loop.x,(loop.y+y)/2,0],[.014,loop.y-y,.007]);
  const crown = h+bridge.height;
  // A narrow saddle across the two grooves lets the afterlength fall
  // away immediately, clear of the flat top of the bridge foot.
  const ridge = bridge.width/5, base = bridge.height/2;
  s.block(bridge.of,[bridge.x,h+base/2,0],[bridge.depth,base,bridge.depth]);
  s.block(bridge.of,[bridge.x,(h+base+crown-ridge)/2,0],[bridge.width,bridge.height-base-ridge,bridge.depth]);
  s.shaft(bridge.of,[bridge.x,crown-ridge,-bridge.depth/2],ridge,bridge.depth,'z');

  s.box(bridge.of,[bridge.x,h+bridge.height/2,0],[bridge.depth,bridge.height+.006,bridge.depth]);
  s.shaft(tail.of,[tail.x,h,0],.004,.008);
  s.box(tail.of,[tail.x,h+.004,0],[.008,.008,.008]);
  const strings = courses(g);
  const paths = strings.map((_,i)=>[[loop.x,loop.y,.003*i],
    [bridge.x,crown+strings[i].diameter/2+.00001,(i-.5)*.006],[tail.x,h+.006,0]]);
  const {body,loss} = response(p,fit.data);
  return play(s,p,fit,strings,paths,body,loss,[0,h,0],true);
}
