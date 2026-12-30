// Facing +X, right is -Z. The native sheet runs from the lower left.
S88TableLook('plate', {
  front:true, ends:{in:[[4,17,15]],out:[[4,17,-15]]},
  shapes(K) {
    const sides=[-1,1], rows=[77.9,58.1,39.2];
    const spring=K.tube(Array.from({length:49},(_,i)=>{
      const a=i*Math.PI/4;
      return [.48*Math.cos(a),.48*Math.sin(a),i/12-2];
    }),.13,6);
    return {
      frame:K.join([K.box(6,6,154,.5),K.at(0,111,0)],
        ...sides.map(s=>[K.box(6,114,6,.45),K.at(0,57,s*80)])),
      feet:K.join(...sides.map(s=>[K.box(38,4,6,.5),K.at(0,2,s*80)])),
      springs:K.join(...sides.flatMap(s=>[15,103].map(y=>[spring,K.at(0,y,s*76)]))),
      skin:K.box(.1,90,150,.04), pad:K.box(2,67,138,.6),
      rails:K.join(...rows.map(y=>[K.box(.6,1.1,154,.1),K.at(2,y,0)]),
        [K.box(.6,1.1,154,.1),K.at(3,17,0)],
        ...sides.map(s=>[K.box(1,1,6,.1),K.at(3.65,17,s*15)])),
      backing:K.join(...[29,89].map(y=>[K.box(1,2,160,.15),K.at(0,y,0)])),
      magnet:K.box(3.2,5,6,.5), pin:K.box(.8,2,2,.2),
      contact:K.box(.12,3,3,.05),
    };
  },
  draw(P,t) {
    P.part('frame','walnut'); P.part('feet','springSteel');
    P.part('springs','brass'); P.part('rails','brass');
    P.part('skin','springSteel',null,{y:59,x:t.still ? 0 : .18*t.loud*Math.sin(95*t.secs)});
    const x=-2.55+.015*t.v('DAMP');
    P.part('backing','springSteel',null,{x:x-1.5});
    P.part('pad','damperFelt',[.14,.19,.18],{x,y:59});
    for (const [id,y] of [['LEFT',77.9],['DRIVER',58.1],['RIGHT',39.2]]) {
      const z=75-1.5*t.v(id);
      P.part('magnet','enamel',id==='DRIVER'?[.69,.16,.05]:[.035,.09,.12],{x:2.6,y,z});
      P.part('pin','brass',null,{x:4.4,y,z,glow:t.told[0]||0});
    }
    if(t.told[3]>0) P.part('contact','lamp',[1,.32,.02],{x:.11,y:14+90*t.told[2],z:75-150*t.told[1],glow:t.told[3]});
  },
});
