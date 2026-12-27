S88TableLook('baffle', {
  front:true,
  shapes(K) {
    const sides=[-1,1];
    return {
      pad:K.box(8,153,108,1.2),
      wood:K.join(...sides.flatMap(s=>[
        [K.box(8,154,2,.4),K.at(0,83,s*54)],
        [K.box(8,2,106,.4),K.at(0,83+s*76,0)],
        [K.box(42,6,6,.7),K.at(0,3,s*45)],
      ])),
      seams:K.join(...Array.from({length:9},(_,j)=>[K.box(8.2,149,.45,.15),K.at(0,83,10*j-40)])),
    };
  },
  draw(P,t) {
    const v=.32-.0024*t.at('LOSS');
    P.part('pad','damperFelt',[v,v*1.25,v*1.18],{y:83});
    P.part('wood','walnut');
    P.part('seams','damperFelt',[.04,.055,.05]);
  },
});
