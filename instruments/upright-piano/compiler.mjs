import { manual, join, stringVoice } from '../../parts/keyboardmanual/part.mjs';
import { hammer } from '../../parts/hammer/part.mjs';
export { stringStock as reference } from '../../parts/keyboardmanual/part.mjs';
export const optional = ['length'];

export function compile(p,fit,g,shop) {
  const {block,shaft,plank} = shop;
  const {width:w,height:h,depth:d,wall:t,of} = p.case;
  const back = -d/2, side = w/2-t, bed = p.manual.y-.026;
  // Back posts, crown and toe rail. The upper action cover is off.
  for (let i=-2;i<=2;i++) block('beech',[i*.32,h/2,back+.048],[.072,h-.12,.096]);
  for (const y of [.082,h-.055]) block(of,[0,y,back+.048],[w-.04,.08,.096]);
  join(shop,of);
  for (const s of [-1,1]) {
    const x = s*side;
    block(of,[x,h/2,back/2+.04],[t,h-.05,.08-back]);
    block(of,[x,.06,0],[.072,.06,d-.02]);
    block(of,[x,bed+.01,.16],[.068,.1,.26]);
    block(of,[x,.38,.223],[.049,.61,.05]);
    for (const y of [.119,.62]) block(of,[x,y,.223],[.061,.064,.062]);
    for (const z of [back+.05,d/2-.05]) {
      shaft('brass',[x-.017,.022,z],.022,.034,'x');
      shaft('brass',[x,.02,z],.012,.025);
    }
    join(shop,of);
  }
  const b = p.board, a = p.harp;
  plank(b.of,[0,h/2,back+.096+b.wall/2],[b.width,b.length,b.wall]);
  for (const y of [.114,h-.104]) block(a.of,[0,y,-.079],[a.width,a.wall,a.depth]);
  for (let i=-2;i<=2;i++) block(a.of,[i*(a.width-a.wall)/4,h/2,-.079],[a.wall*.63,a.height,a.depth]);
  block('maple',[0,h-.097,-.024],[a.width,.114,.048]);
  for (const x of [-.66,.66]) block("beech",[x,h/2,-.151],[.048,1.04,.097]);
  for (const q of shop.draw) if (q.of==='castIron') q.colour=[.52,.335,.125];
  join(shop,a.of);
  plank(of,[0,h-.013,back/2+.051],[w,.026,.102-back]);
  block(of,[0,.375,.061],[w-.09,.58,.018]);
  block(of,[0,.094,.076],[w-.1,.08,.052]);
  for (const x of [-.067,0,.067]) {
    shaft('brass',[x,.071,.099],.009,.109,'z');
    block('brass',[x,.071,.196],[.037,.018,.071]);
    shaft('brass',[x,.071,.23],.018,.016);
  }
  join(shop,of);
  block(of,[0,bed-.02,.162],[w-.1,.04,d-.32]);
  block(of,[0,bed-.012,d/2-.01],[w-.08,.052,.02]);
  block('damperFelt',[0,bed+.002,.12],[1.23,.004,.04]);
  block('redFelt',[0,bed+.022,.116],[1.24,.014,.009]);
  for(const y of [.789,.879]) block(of,[0,y,.093],[w-.08,.028,.042]);
  block(of,[0,.81,.134],[.86,.012,.058]);
  shaft('brass',[-.43,.82,.159],.005,.86,'x');
  block('beech',[0,.898,.045],[1.4,.018,.023]);
  join(shop,of);
  const wires = g.all('string');
  if (wires.some(p=>p.length>1.06-.114)) throw Error('Wire below the lower rail. Use fit upright for a taller harp.');
  return manual(shop,p,fit,({i,key,pivot,count,stock})=>{
    const wire = wires[i], head = p[wire.after];
    if (p[head.after]!==key) throw Error('Pair each hammer with a key');
    const x = 1.266*(i/(count-1)-.5), top = 1.06, y = top-wire.length;
    const root = [x,.898,.046];
    hammer(shop,head,root,i,true,[]);
    shaft(head.stick,[x,.735,.06],.003,.166,'y',{channel:i,move:[0,.6,0]});
    block(head.stick,[(x+pivot[0])/2,.735,.09],[Math.abs(x-pivot[0])+.009,.012,.065],
      {channel:i,pivot:shop.point(pivot),roll:.06});
    shaft('iron',[x,top,-.012],.003,.019,'z');
    // Terminate each bridge on the near face of the harp.
    const reach = .079-a.depth/2;
    block('maple',[x,y,-reach/2],[.014,.019,reach]);
    for (const dx of i<12 ? [] : i<31 ? [.003] : [-.003,.003])
      shaft(wire.of,[x+dx,y,0],wire.diameter/2,wire.length,'y',{channel:i,move:[0,0,-.06]});
    return stringVoice(shop,wire,head,[[x,y,0],[x,top,0]],i,stock);
  });
}
