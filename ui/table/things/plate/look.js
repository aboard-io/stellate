// The sheet spans z = -75..75 and y = 14..104 cm, in the same frame as Plate.h.
S88TableLook('plate', {
  front: true, ends: { in: [[4,17,-15]], out: [[4,17,15]] },
  shapes(K) {
    return {
      post: K.box(6,114,6,.45), foot: K.box(38,4,6,.5), beam: K.box(6,6,154,.5),
      skin: K.box(.1,90,150,.04), pad: K.box(2,67,138,.6),
      spring: K.box(.8,1.4,4,.16), rail: K.box(.6,1.1,154,.1),
      magnet: K.box(3.2,5,6,.5), pin: K.box(.8,2,2,.2), strip: K.box(1,1,6,.1),
    };
  },
  draw(P,t) {
    for (const z of [-80,80]) {
      P.part('post','walnut',null,{z,y:57});
      P.part('foot','springSteel',null,{z,y:2});
      for (const y of [15,103]) P.part('spring','brass',null,{y,z:Math.sign(z)*76});
    }
    P.part('beam','walnut',null,{y:111});
    P.part('skin','springSteel',null,{y:59});
    P.part('pad','damperFelt',[.14,.19,.18],{x:-4.9+.037*t.v('DAMP'),y:59});
    for (const [id,y] of [['LEFT',77.9],['DRIVER',58.1],['RIGHT',39.2]]) {
      const z=1.5*t.v(id)-75;
      P.part('rail','brass',null,{x:2,y});
      P.part('magnet','enamel',id==='DRIVER'?[.69,.16,.05]:[.035,.09,.12],{x:2.6,y,z});
      P.part('pin','brass',null,{x:4.4,y,z,glow:t.told[0]||0});
    }
    P.part('rail','springSteel',null,{x:3,y:17});
    for(const z of [-15,15]) P.part('strip','brass',null,{x:3.65,y:17,z});
  },
});
