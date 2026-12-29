import { section } from '../../parts/tube/part.mjs';
import { manual, join } from '../../parts/keyboardmanual/part.mjs';
import { pump } from '../../parts/keyboardbellows/part.mjs';
import { material } from '../../tools/instruments/core.mjs';
export const optional = ['length'];
export const reference = g=>g.all('tube').map(({length,of,bore,wall})=>({length,of,bore,wall}));

export function compile(p,fit,g,shop) {
  shop.hold('stand',{ height:.75,grip:[0,p.manual.y,0],width:.23,span:.36,strike:-.03 });
  const {of,width:w,height:h,wall:t,depth:d}=p.chest;
  const {plank,block,shaft} = shop, top = h+.10, back = p.wind.length+.012-d/2;
  plank(of,[0,t/2,(d/2+back)/2],[w,t,d/2-back]);
  pump(shop,p.wind,h/2,back,25,of);
  for(const s of [-1,1]){
    const x=s*(w-t)/2, high=s<0?.952:.594;
    block(of,[x,h/2,.035],[t,h,.244]);
    block(of,[x,(high+h)/2,-.025],[t,high-h,.134]);
    block('walnut',[x,high,-.025],[t+.008,.016,.146]);
    for(const y of [.035,h-.028,high-.025]) shaft('brass',[x,y,.042],.005,.006,'z');
    join(shop,of);
  }
  plank(of,[0,h/2,back+.011],[w-.04,h,.022]);
  block(of,[0,.139,.021],[w-.042,.025,.211]);
  block(of,[0,.043,.014],[w-.042,.024,.201]);
  block(of,[0,.092,.143],[w,.143,.026]);
  for(const y of [.037,.144]) block('walnut',[0,y,.159],[w,.015,.014]);
  block(of,[0,h-.016,-.025],[w,.032,.139]);
  block('beech',[0,.16,.091],[w-.042,.021,.093]);
  join(shop,of);
  for(const y of [.271,.42]){
    block('walnut',[0,y,.037],[w,.021,.014]);
    shaft('brass',[-w/2,y,.045],.003,w,'x');
    block(of,[0,y,-.084],[w,.023,.016]);
    join(shop,of);
  }
  const pipes = g.all('tube');
  return manual(shop,p,fit,({i,key,pivot,stock})=>{
    const pipe=pipes[i], {of,bore,wall,length}=pipe;
    if(p[pipe.after]!==key) throw Error('Connect each pallet to a pipe');
    const x = (Math.floor(i/2)-6)*.031+(i%2)*.0155, z=i%2?-.048:.009;
    const r = bore/2+wall;
    section(shop,pipe,[x,h,z],[[0,.006],[.011,.007],[.093,bore],[.10,bore]]);
    section(shop,pipe,[x,top,z],[[0,bore],[length,bore]]);
    shaft(of,[x,top-.003,z],r+.001,.004);
    block('ebony',[x,top+.006,z+r],[1.18*r,.011,.001]);
    block(of,[x,top+.013,z+r],[1.28*r,.003,.002]);
    shaft('brass',[pivot[0],.123,.043],.002,.059,'y',{channel:i,move:[0,-.55,0]});
    block('leather',[pivot[0],.123,.006],[.011,.006,.085],{channel:i,move:[0,-.55,0]});
    const loss = material(stock.of).loss/material(of).loss;
    const ratio=stock.length/length;
    return {part:pipe.bank+i,at:[x,top+length,z],ratio,controls:{
      damp:(ratio*stock.bore/bore)**.25*loss**.07,
      posY:(wall/stock.wall)**.08,cons:ratio**.25
    }};
  },4,1);
}
