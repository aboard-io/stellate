S88TableLook('baffle', {
  front:true,
  shapes: K => ({
    pad:K.box(7,153,108,1.2), side:K.box(8,154,2,.4),
    end:K.box(8,2,106,.4), foot:K.box(42,6,6,.7),
    seam:K.box(7.2,149,.45,.15),
  }),
  draw(P,t) {
    const v=.32-.0024*t.at('LOSS');
    P.part('pad','damperFelt',[v,v*1.25,v*1.18],{y:83});
    for(const z of [-54,54]) P.part('side','walnut',null,{z,y:83});
    for(const y of [7,159]) P.part('end','walnut',null,{y});
    for(const z of [-45,45]) P.part('foot','walnut',null,{z,y:3});
    for(let z=-40;z<=40;z+=10) P.part('seam','damperFelt',[.04,.055,.05],{z,y:83});
  },
});
