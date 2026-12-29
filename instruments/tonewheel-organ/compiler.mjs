import { manual, join } from '../../parts/keyboardmanual/part.mjs';
import { degreeAt, keyCap } from '../../parts/key/part.mjs';
import { gear } from '../../parts/keyboardgear/part.mjs';
export { reference } from '../../parts/keyboardgear/part.mjs';

export function compile(p,fit,g,shop) {
  const {width:w,height:h,depth:d,wall:t,of} = p.case;
  const {plank,block,shaft} = shop;
  plank(of,[0,.673,0],[w,.046,d]);
  for(const s of [-1,1]) {
    const x=s*.553;
    block(of,[x,.045,0],[.081,.09,d-.04]);
    for(const z of [-.281,.281]) {
      const rings = [[.039,0],[.039,.046],[.031,.051],[.038,.078],[.024,.111],[.025,.36],
        [.041,.426],[.028,.46],[.043,.486],[.043,.503],[.033,.514],[.033,.574]];
      shop.lathe(of,[x,.076,z],rings,null,null,'y');
      shop.weigh(of,Math.PI*.032**2*.574);
    }
    join(shop,of);
    block(of,[x,.825,-.144],[.091,.267,.423]);
    block(of,[x,.727,.21],[.094,.086,.305]);
    block(of,[x,.785,.125],[.094,.069,.17]);
    shaft(of,[x-.047,.74,.348],.023,.094,'x');
    join(shop,of);
  }
  block(of,[0,.818,-d/2+t/2],[w,.257,t]);
  block(of,[0,h-.018,-.187],[w,.036,.371]);
  shaft(of,[-w/2,h-.018,0],.018,w,'x');
  for(const z of [.037,.187,.345]) block(of,[0,.71+(.345-z)*.443,z],[w-.105,.033,.023]);
  join(shop,of);
  const foot = p.pedals;
  for (const x of [-.426,.426]) block(of,[x,.014,.31],[.047,.028,.65]);
  block(of,[0,.067,-.04],[1.04,.058,.036]);
  block(of,[0,.045,.31],[foot.width,.034,foot.depth]);
  for(let i=0;i<25;i++){
    const k=degreeAt(i), sharp=!Number.isInteger(k);
    const length=sharp?.201:.608-.0016*(k-7)**2;
    block(sharp?'ebony':foot.of,[(k-7)*.059,foot.height+(sharp?.035:0),.014+length/2],
      [sharp?.021:.039,foot.wall,length]);
  }
  block('rubber',[.205,.146,.166],[.118,.096,.212]);
  for(let i=0;i<9;i++) block('ebony',[.205,.198,.08+i*.022],[.106,.009,.009]);
  join(shop,foot.of);
  // Four banks of nine drawbars and two pedal bars.
  block('ebony',[0,.904,.022],[1.082,.072,.056]);
  for(let i=0;i<38;i++) {
    const x=(i-18.5)*.019, j=i<18?i%9:(i-20)%9;
    const pull=[8,8,8,0,0,0,0,0,0][j]??4;
    shaft('iron',[x,.898,.046],.003,.028+pull*.006,'z');
    block(j<2?'walnut':[4,6,7].includes(j)?'ebony':'ivorySubstitute',
      [x,.896,.074+pull*.006],[.016,.019,.026]);
  }
  shaft('ebony',[-.458,.895,.047],.036,.039,'z');
  for(let i=0;i<4;i++) block('ivorySubstitute',[.4+i*.032,.896,.058],[.025,.035,.023]);
  for(const rail of [p.upper,p.lower]) {
    for(let i=0;i<12;i++){
      const k=degreeAt(i), sharp=!Number.isInteger(k);
      block(sharp?'ivorySubstitute':'ebony',[-.494+k*rail.spacing,rail.y+(sharp?.016:0),rail.z+(sharp?.046:.075)],
        [sharp?.012:.023,.012,sharp?.092:.15]);
    }
    block('maple',[0,rail.y-.027,rail.z+.076],[1.03,.026,.146]);
  }
  join(shop,of);
  // Thirty additional wheels serve the outer drawbar octaves.
  shaft('iron',[-.544,.761,-.204],.012,1.088,'x');
  shaft('iron',[-.544,.761,-.283],.012,1.088,'x');
  for(let i=0;i<30;i++) shaft('springSteel',[-.49+i*.033,.761,-.283],.028,.002,'x');
  shaft('iron',[.29,.761,-.283],.061,.201,'x');
  block('iron',[0,.699,-.194],[1.08,.006,.26]);
  join(shop,'iron');
  const gears = g.all('keyboardgear');
  return manual(shop,p,fit,({i,key,sharp,pivot,stock})=>{
    const wheel = gears[i], x=pivot[0];
    if(p[wheel.after]!==key) throw Error('Join gear to manual');
    keyCap(shop,key,[x,p.lower.y,p.lower.z],i,sharp,[]);
    if(!sharp) shop.draw.at(-1).colour=[.55,.73,.96];
    block('copper',[x,.807,-.006],[.007,.002,.1],{channel:i,pivot:shop.point(pivot),roll:.06});
    return gear(shop,wheel,[(i-30)*.016,.761,-.204],stock);
  });
}
