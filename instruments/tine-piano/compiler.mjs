import { join, run } from '../../parts/keyboardmanual/part.mjs';
import { legs } from '../../parts/keyboardmanual/stand.mjs';
import { electric, hood, pedal } from '../../parts/keyboardpickup/part.mjs';
export { reference } from '../../parts/keyboardpickup/part.mjs';

export function compile(p,fit,g,shop) {
  const {block,shaft,plank} = shop, {of,width:w,depth:d,height:h,wall:t} = p.case;
  const y = p.stand.height, edge = y+.167, z = d/2;
  plank(of,[0,y+t/2,0],[w,t,d]);
  legs(shop,p.stand);
  pedal(shop,y);
  for(const s of [-1,1]) {
    run(shop,'chrome',[[s*.512,.211,-.234],[s*.021,y,-.204]],.005);
    block(of,[s*(w-t)/2,y+.085,-.09],[t,.166,.41]);
    block('blackLacquer',[s*.542,y+.055,.195],[.058,.078,.176]);
    for(const end of [-1,1]) block('chrome',[s*.563,y+.021,end*.282],[.025,.039,.026]);
    join(shop,of);
  }
  block(of,[0,y+.085,-z+t/2],[w,.164,t]);
  block('aluminium',[0,y+.129,.094],[w,.075,.033]);
  block('blackLacquer',[0,y+.128,.111],[w-.022,.057,.003]);
  for(const x of [-.521,-.462,-.4]) {
    shaft('chrome',[x,y+.129,.113],.016,.006,'z');
    shaft('ebony',[x,y+.129,.119],.012,.017,'z');
    block('ivorySubstitute',[x,y+.136,.137],[.002,.009,.002]);
  }
  join(shop,of);
  block(of,[0,y+.038,z-.012],[w,.047,.024]);
  block('blackLacquer',[0,y+.038,z],[w-.014,.041,.002]);
  shaft('aluminium',[-w/2,y+.061,z],.003,w,'x');
  block('beech',[0,y+.04,.118],[w,.052,.04]);
  join(shop,of);
  hood(shop,'blackLacquer',w,edge,-.09,.205,y+h-edge,.004);
  for(const s of [-1,1]) {
    block('aluminium',[s*.52,.735,-.106],[.012,.134,.266]);
    block('maple',[s*.514,.692,-.11],[.027,.048,.324]);
  }
  block('beech',[0,.756,-.015],[1.04,.044,.039]);
  block('maple',[0,.776,-.009],[1.04,.013,.018]);
  block('aluminium',[0,.803,-.105],[1.04,.007,.264]);
  join(shop,'aluminium');
  plank('maple',[0,.78,.026],[1.04,.039,.023]);
  return electric(shop,p,fit,g,[.785,-.021],true);
}
