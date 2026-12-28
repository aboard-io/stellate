(function () {
'use strict';
const keys=()=>S88Tabletop.kind('videosynth').dials.map(d=>d.id);
const grips=()=>keys().map((dial,i)=>({dial,at:[(i%6-2.5)*8,9,i<6?1:11],by:[0,0,-15]}));
S88TableLook('videosynth',{
  front:true, ends:{}, grips,
  hull:()=>S88OpticsKit.corners(28,11,17),
  shapes(K) {
    const {lathe,box,at,join,tube}=K;
    const pegs=Array.from({length:14},(_,i)=>[lathe([[1,0],[1,.39],[.56,.61],[.48,.04]],20),
      at((i%7-3)*7,7.1,i<7?-13:-7)]);
    return {
      sides:box(56,7,34,.8), deck:box(53,1,33,.4), sockets:join(...pegs),
      knob:lathe([[2.58,0],[2.6,.5],[2.2,.8],[2.18,2.9],[1.85,3.2],[.001,3.2]],32),
      disc:lathe([[1.62,3.21],[1.46,3.32],[.001,3.32]],32), line:box(.26,.18,1.9,.06),
      scales:join(...grips().flatMap(({at:[x,,z]})=>Array.from({length:11},(_,i)=>{
        const a=.48*(i-5);
        return [box(.19,.1,.27),at(x+3.16*Math.sin(a),7.1,z-3.16*Math.cos(a))];
      }))),
      cord:tube(Array.from({length:25},(_,i)=>{
        const u=i/24,s=Math.sin(Math.PI*u);
        return [7*u,1+2.7*s,-6*u-1.6*s];
      }),.36,8)
    };
  },
  draw(P,t) {
    P.part('sides','walnut',null,{y:3.5});
    P.part('deck','enamel','black',{y:6.6});
    P.part('sockets','brass'); P.part('scales','paper','cream');
    const desk=window.S88VideoScore;
    const names=desk?.modules.map(q=>q[0]) || [];
    for (let i=1;i<names.length;i++) {
      const id=names[i], start=names.indexOf(t.wire?.[id]||desk.sockets[id]);
      if(start<0 || start>=i) continue;
      P.part('cord','rubber',['red','teal','cream'][i%3],
        {x:7*start-21,y:6.7,z:-7,size:[i-start,1,1]});
    }
    for (const {at:[x,,z],dial} of grips()) {
      P.in({x,y:7.1,z,turn:(t.at(dial)-50)*.048},()=>{
        P.part('knob','enamel',t.taken===dial?'white':'blue');
        P.part('disc','steel','grey');
        P.part('line','paper','white',{y:3.32,z:-1});
      });
    }
  }
});
})();
