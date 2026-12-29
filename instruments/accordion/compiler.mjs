import { join, run } from '../../parts/keyboardmanual/part.mjs';
import { folds } from '../../parts/keyboardbellows/part.mjs';
import { reeds } from '../../parts/keyboardbellows/reeds.mjs';
export { reference } from '../../parts/keyboardbellows/reeds.mjs';

export function compile(p,fit,g,shop) {
  shop.hold('cradle',{ tip:-90,roll:90,height:.55,width:.20,span:.49,seat:[p.treble.width/2+.007,p.treble.height/2,0] });
  const {block,shaft} = shop, {width:w,height:h,depth:d,wall:t,of}=p.treble;
  const y=h/2, back=.042, b=p.bass, f=p.wind;
  block(of,[0,y,back+t/2],[w,h,t]);
  block(of,[0,t/2,back+d/2],[w,t,d]);
  block(of,[0,.076,back+d-t/2],[w,.138,t]);
  block('maple',[0,.102,.106],[w-.02,.035,.076]);
  for(const z of [.071,.151,.191]) block('spruce',[0,.049,z],[.421,.084,.023]);
  block('aluminium',[0,.096,.165],[.43,.005,.084]);
  block(of,[0,.139,.148],[w,.024,.109]);
  join(shop,of);
  for(const s of [-1,1]) {
    block('blackLacquer',[s*(w/2-.005),.086,back+d/2],[.01,.16,d]);
    shaft('blackLacquer',[s*(w/2-.005),.17,back],.012,d,'z');
    shaft('chrome',[s*(w/2-.005),.178,back],.003,d,'z');
    join(shop,'blackLacquer');
  }
  // Register tablets and fluted treble grille.
  block('blackLacquer',[0,.175,.069],[w,.027,.054]);
  for(let i=-6;i<=6;i++){
    block('ivorySubstitute',[i*.023,.191,.085],[.02,.011,.021]);
    shaft('ebony',[i*.023,.196,.085],.002,.001);
  }
  for(let i=-22;i<=22;i++) {
    const l=.014+.011*(1+Math.cos(i*.47))/2;
    block('chrome',[i*.01,.19,.048+l/2],[.004,.005,l]);
  }
  shaft('chrome',[-w/2,.189,.043],.003,w,'x');
  join(shop,'blackLacquer');
  folds(shop,f,y,back,41);
  shop.box(f.of,[0,y,back-f.length/2],[f.width+.006,f.depth+.006,f.length+.002]);
  const move={channel:41,move:[0,0,f.travel*100]};
  const z = back-f.length-b.depth/2;
  for(const s of [-1,1]){
    block(b.of,[0,y,z+s*(b.depth-b.wall)/2],[b.width,b.height,b.wall],move);
    block(b.of,[0,y+s*(b.height-b.wall)/2,z],[b.width,b.wall,b.depth],move);
    block(b.of,[s*(b.width-b.wall)/2,y,z],[b.wall,b.height,b.depth],move);
    for(const up of [-1,1]) shaft('rubber',[s*.18,y+up*.071,z-b.depth/2-.012],.008,.012,'z',move);
  }
  for(let i=0;i<20;i++) for(let j=0;j<6;j++) {
    const x=(i-9.5)*.018+(j-2.5)*.006;
    shaft('ivorySubstitute',[x,y+b.height/2,z+(j-2.5)*.012],.004,.007,'y',move);
    shop.draw.at(-1).colour=[.55,.73,.96];
    shaft('iron',[x,y+.008,z+(j-2.5)*.012],.0016,.087,'y',move);
  }
  for (const x of [-.19,.19]) block('beech',[x,y,z-.035],[.009,b.height-.01,.01],move);
  for(let i=-5;i<=5;i++) shaft('iron',[-.19,y+i*.006,z-.036],.0022,.38,'x',move);
  for(const s of [-1,1]) block('maple',[0,.0475,z+s*.019],[.39,.076,.027],move);
  block('aluminium',[0,.092,z],[.39,.006,.067],move);
  run(shop,'leather',[[-.178,y,z-.046],[-.13,y,z-.077],[0,y,z-.085],[.13,y,z-.077],[.178,y,z-.046]],.004,move,.042);
  join(shop,b.of);
  return reeds(shop,p,fit,g,.124,.075,false);
}
