import { join, run } from '../../parts/keyboardmanual/part.mjs';
import { pump } from '../../parts/keyboardbellows/part.mjs';
import { reeds } from '../../parts/keyboardbellows/reeds.mjs';
export { reference } from '../../parts/keyboardbellows/reeds.mjs';

export function compile(p,fit,g,shop) {
  shop.hold('stand',{ height:.75,grip:[0,p.manual.y,0],width:.21,span:.42 });
  const {width:w,height:h,depth:d,wall:t,of} = p.case, {block,shaft,plank} = shop;
  const front=d/2, back=-front+p.wind.length+.012, mid=(front+back)/2;
  plank(of,[0,t/2,mid],[w,t,front-back]);
  pump(shop,p.wind,.124,back,39,of);
  for (const s of [-1,1]) {
    const x=s*(w-t)/2;
    block(of,[x,.107,mid],[t,.214,front-back]);
    block(of,[x,.241,-.035],[t,.054,.11]);
    block('rosewood',[s*.251,.211,.081],[.026,.028,.148]);
    for(const y of [.027,.176]) block('brass',[x,y,front-.013],[.014,.031,.03]);
    const out=s*(w/2+.022);
    run(shop,'brass',[[x,.122,-.029],[out,.111,-.019],[out,.097,.028],[out,.111,.075],[x,.122,.084]],.005);
    join(shop,of);
  }
  plank(of,[0,.135,back+t/2],[w-.02,.253,t]);
  block(of,[0,.102,.138],[w-.02,.181,t]);
  for(const y of [.029,.16,.188]) {
    block('rosewood',[0,y,.147],[w,.012,.011]);
    shaft('brass',[-w/2,y,.153],.0016,w,'x');
  }
  for(let i=-3;i<=3;i++) {
    const x=i*.067,y=i%2?.115:.074;
    shaft('brass',[x,y,.144],.018,.003,'z');
    shaft('brass',[x,y,.147],.005,.029,'z');
    shaft('ebony',[x,y,.172],.014,.012,'z');
    shaft('bone',[x,y,.184],.009,.002,'z');
  }
  join(shop,of);
  block('spruce',[0,.168,mid],[w-.022,.014,.217]);
  block('maple',[0,.186,.069],[.495,.024,.125]);
  for(const z of [-.063,.011]) block('maple',[0,.153,z],[.474,.029,.013]);
  join(shop,'maple');
  // Open lattice over the two reed banks, with a studded front rail.
  block(of,[0,.25,.012],[w-.016,.043,.014]);
  block('redFelt',[0,.229,.019],[.48,.009,.005]);
  for(const z of [back+.009,.01]) block('rosewood',[0,h-.008,z],[w,.016,.019]);
  for(let i=-12;i<=12;i++) {
    const x=i*.021;
    shaft('brass',[x,.253,.019],.006,.002,'z');
    for(const s of [-1,1]) run(shop,'walnut',[[x-s*.018,.273,-.076],[x+s*.018,.273,.01]],.003);
  }
  for(const x of [-.269,-.137,0,.137,.269]) block(of,[x,.271,-.034],[.011,.015,.1]);
  join(shop,of);
  return reeds(shop,p,fit,g,.177,-.025,true);
}
