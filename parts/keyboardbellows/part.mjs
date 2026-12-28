// Each half fold has fixed cloth length. As the pump closes, rotate
// the leaves about their long edges and translate their centers.
export function folds(shop,p,y,z,channel) {
  const {width:w,depth:d,folds:n,length:l,travel,wall:t,of,trim} = p;
  const pitch=l/n, lip=.012, span=Math.hypot(lip,pitch/2);
  if(!Number.isInteger(n) || travel>=l) throw Error('Check bellows stroke');
  const compressed=(l-travel)/(2*n);
  const spread=Math.sqrt(span**2-compressed**2)-lip;
  const angle=Math.atan2(lip,pitch/2), change=Math.acos(compressed/span)-angle;
  for(let i=0;i<n;i++) for(const side of [-1,1]) for(const horizontal of [true,false]) {
    const axis=horizontal?'roll':'turn', r=(horizontal?d:w)/2;
    for(const sign of [1,-1]) {
      const f=(i+.5-sign*.25)/n;
      const a=side*sign*angle, c=Math.cos(a), s=Math.sin(a);
      const out=side*(r-lip/2), push=travel*f, shift=side*spread/2;
      const move=[0,0,shop.cm(c*push-s*shift)];
      move[horizontal?1:0]=shop.cm(c*shift+s*push);
      const size=horizontal?[w-lip,t,span]:[t,d-lip,span];
      shop.block(of,[0,0,0],size,{channel,move,[axis]:side*sign*change});
      const q=shop.draw.at(-1);
      const [x0,y0,z0]=shop.point([horizontal?0:out,y+(horizontal?out:0),z-l*f]);
      q.mount={x:x0,y:y0,z:z0,[axis]:a};
      q.colour=sign>0?[.16,.3,.52]:'blue';
    }
    const f=(i+.5)/n, move=[0,0,shop.cm(f*travel)];
    move[horizontal?1:0]=shop.cm(side*spread);
    const at=[horizontal?0:side*r,y+(horizontal?side*r:0),z-l*f];
    shop.block(trim,at,horizontal?[w,.0016,.002]:[.0016,d,.002],{channel,move});
    shop.draw.at(-1).colour=[.28,.46,.72];
  }
}

export function pump(shop,p,y,z,channel,wood) {
  folds(shop,p,y,z,channel);
  shop.block(wood,[0,y,z-p.length-.006],[p.width,.012+p.depth,.012],
    {channel,move:[0,0,p.travel*100]});
  shop.draw.at(-1).colour='blue';
  shop.box(wood,[0,y,z-(p.length+.012)/2],[p.width+.008,p.depth+.012,p.length+.014]);
}
