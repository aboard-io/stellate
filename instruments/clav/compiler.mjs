import { manual, join, stringVoice } from '../../parts/keyboardmanual/part.mjs';
import { legs } from '../../parts/keyboardmanual/stand.mjs';
export { stringStock as reference } from '../../parts/keyboardmanual/part.mjs';
export const optional = ['length'];

export function compile(p,fit,g,shop) {
  const {block,plank,shaft} = shop, {width:w,height:h,depth:d,wall:t,of} = p.case;
  const y = p.stand.height, top = y+h, front = d/2;
  plank(of,[0,y+t/2,0],[w,t,d]);
  legs(shop,p.stand,'blackLacquer');
  block(of,[0,top-t/2,-.092],[w,t,.246]);
  block('blackLacquer',[0,top,-.092],[w,.001,.246]);
  block(of,[0,y+h/2,t/2-front],[w,h,t]);
  block('walnut',[0,top-.025,.025],[w,.05,.016]);
  shaft('aluminium',[-w/2,top-.049,.034],.002,w,'x');
  join(shop,of);
  for (const s of [-1,1]) {
    const x = s*(w-t)/2;
    block('walnut',[x,y+h/2,0],[t,h,d]);
    for(const z of [-front+.01,front-.01]) block('aluminium',[x,y+.018,z],[.016,.026,.024]);
    join(shop,of);
  }
  block('blackLacquer',[0,y+.032,front-.012],[w-.02,.04,.023]);
  block('walnut',[0,y+.055,front-.011],[w-.02,.015,.02]);
  for(let i=0;i<6;i++) shaft('chrome',[-.5+.2*i,y+.031,front-.001],.003,.002,'z');
  join(shop,of);
  // Six rockers and volume on the left, mute lever at the other end.
  for(const [x,width] of [[-.478,.222],[.524,.132]]) {
    block(of,[x,y+.049,.112],[width,.07,.16]);
    block('blackLacquer',[x,y+.085,.112],[width,.004,.16]);
  }
  for(let i=0;i<6;i++) {
    const x = -.55+i*.029+(i>=4?.012:0);
    block(i%2?'ebony':'ivorySubstitute',[x,y+.094,.077],[.023,.018,.046]);
    block('chrome',[x,y+.105,.091],[.016,.003,.002]);
  }
  shaft('ebony',[-.539,y+.087,.151],.019,.023);
  shaft('aluminium',[-.539,y+.11,.151],.016,.002);
  block('ebony',[.493,y+.089,.111],[.01,.006,.117]);
  block('ivorySubstitute',[.493,y+.099,.088],[.028,.018,.022]);
  join(shop,of);
  block('aluminium',[.053,y+.027,-.012],[1.03,.011,.33]);
  for (const z of [.077,.057]) block('iron',[.08,y+.038,z],[.95,.01,.009]);
  join(shop,'aluminium');
  const wires = g.all('string');
  return manual(shop,p,fit,({i,key,pivot,stock,sharp})=>{
    const wire = wires[i], tip = p[wire.after], x = pivot[0], z = .101;
    if (p[tip.after]!==key) throw Error('Missing tangent');
    const at = [x,pivot[1]-.006-tip.length-.004,z], l = wire.length;
    const up = sharp ? .016 : 0;
    shaft(tip.of,[x,at[1]+.004,z],tip.radius,tip.length+up,'y',
      {channel:i,pivot:shop.point(pivot),roll:.06});
    block('brass',[x,at[1]-.006,z],[.009,.012,.012]);
    const end = [x+l*.96,at[1],z-l*.28];
    shaft('iron',[end[0],y+.032,end[2]],.003,.018);
    return stringVoice(shop,wire,tip,[at,[x+l*.48,at[1],z-l*.14],end],i,stock);
  });
}
