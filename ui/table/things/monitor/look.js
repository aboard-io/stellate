(function () {
'use strict';
const grips=()=>S88Tabletop.kind('monitor').dials.map(({id:dial},i)=>({dial,at:[-14+8*i,5,18.5],by:[0,16,0]}));
S88TableLook('monitor',{
  front:true, optical:true, ends:{}, grips,
  hull:()=>S88OpticsKit.corners(26,43,19),
  shapes(K) {
    const {box,join,at,lathe}=K;
    return {
      wood:box(52,41,34,1.5), foot:box(45,2,28,.5),
      bezel:box(50,39,2,.8), seal:box(47,32,.9,.43),
      knob:lathe([[1.95,0],[1.9,.3],[1.64,.46],[1.6,1.46],[1.41,1.6],[.001,1.6]],36),
      line:box(.22,.16,1.22,.06),
      vents:join(...Array.from({length:23},(_,i)=>[box(.68,.21,13,.09),at(i*1.5-16,42.93,-5)]))
    };
  },
  draw(P,t) {
    P.part('foot','rubber','black',{y:1});
    P.part('wood','walnut',null,{y:22.5,z:-2});
    P.part('vents','dark','black');
    P.part('bezel','enamel','cream',{y:22,z:15.9});
    P.part('seal','rubber','black',{y:24,z:17});
    for (const {at:[x,y],dial} of grips()) {
      P.in({x,y,z:16.8,roll:Math.PI/2},()=>{
        P.part('knob','enamel',t.taken===dial?'white':'blue');
        P.in({turn:(t.at(dial)-50)*.048},()=>P.part('line','paper','cream',{y:1.6,z:-.8}));
      });
    }
    P.in({y:24,z:17.8},()=>P.optic?.('monitor',21.8,14.5,2,t.slot));
    P.light(0,21,24,54,t.keep.light || [.22,.36,.4],t.at('BRIGHT')*.013);
  }
});
})();
