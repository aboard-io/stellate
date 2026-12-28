import { join } from '../../parts/keyboardmanual/part.mjs';
import { legs } from '../../parts/keyboardmanual/stand.mjs';
import { electric, hood, pedal } from '../../parts/keyboardpickup/part.mjs';
export { reference } from '../../parts/keyboardpickup/part.mjs';

export function compile(p,fit,g,shop) {
  const {block,shaft,plank} = shop, {width:w,height:h,depth:d,wall:t,of} = p.case;
  const y = p.stand.height, r = d/2, top = y+h;
  plank(of,[0,y+t/2,0],[w,t,d]);
  legs(shop,p.stand);
  pedal(shop,y);
  for(const s of [-1,1]) {
    const x = s*(w-t)/2;
    block(of,[x,y+.059,-.093],[t,.115,.284]);
    block('blackLacquer',[s*.473,y+.041,.133],[.066,.079,.185]);
    shaft('blackLacquer',[s*.473-.033,y+.065,.222],.014,.066,'x');
    join(shop,of);
  }
  block(of,[0,y+.072,-r+t/2],[w,.14,t]);
  block('ebony',[0,y+.028,r-.012],[w,.039,.019]);
  shaft('chrome',[-w/2,y+.047,r-.01],.004,w,'x');
  block('beech',[0,y+.028,.065],[w,.042,.033]);
  join(shop,of);
  // Amplifier chassis and transformer along the back.
  block('aluminium',[0,y+.015,-.173],[.84,.006,.088]);
  block('iron',[-.187,y+.054,-.174],[.074,.072,.068]);
  block('beech',[0,y+.076,.012],[.92,.027,.039]);
  join(shop,'aluminium');
  const face = .041;
  block('blackLacquer',[0,.779,face],[w,.064,.013]);
  shaft('aluminium',[-w/2,.754,face+.007],.002,w,'x');
  for (const x of [-.422,-.36]) {
    shaft('aluminium',[x,.777,.047],.016,.004,'z');
    shaft('ebony',[x,.777,.051],.012,.018,'z');
    block('ivorySubstitute',[x,.784,.07],[.002,.008,.002]);
  }
  for (const s of [-1,1]) {
    shaft('blackLacquer',[s*.31,.789,-.095],.084,.023);
    shaft('iron',[s*.31,.779,-.095],.028,.01);
  }
  join(shop,'blackLacquer');
  hood(shop,'blackLacquer',w,.808,-.094,.142,top-.808,.0026);
  // Two circular speaker grilles follow the crown of the molded cover.
  for (const s of [-1,1]) {
    for(let i=-9;i<=9;i++) {
      const z = i*.008, length = 2*Math.sqrt(.078**2-z*z);
      block('ebony',[s*.31,top+.001-(top-.808)*(z/.142)**2,-.094+z],[length,.002,.004]);
    }
    block('chrome',[s*.156,top,-.14],[.038,.007,.012]);
    join(shop,'ebony');
  }
  block('aluminium',[0,.76,-.043],[.918,.016,.027]);
  block('maple',[0,.792,-.113],[.918,.007,.12]);
  for(const x of [-.448,0,.448]) block(of,[x,.732,-.055],[.024,.126,.034]);
  join(shop,'aluminium');
  return electric(shop,p,fit,g,[.774,-.054],false);
}
