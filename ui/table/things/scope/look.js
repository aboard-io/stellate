// Die-cast case, skirted selectors, probe sockets and a recessed monitor.
(function(){
'use strict';
const grips=()=>['TIME','VOLTS','LEVEL','MODE','DECAY','FROM'].map((dial,i)=>({
  dial, at:[15.7+(i%2)*9.1,33-9.7*Math.floor(i/2),20],by:[0,15,0]
}));
const sockets=[[16,5.5,20],[25,5.5,20]];
S88TableLook('scope',{
  front:true,optical:true,grips,ends:{in:sockets},
  hull:()=>S88OpticsKit.corners(31,42,21),
  shapes({box,lathe,join,at}){
    const ring=lathe([[2.05,0],[2,.55],[1.45,.8],[1.12,.65],[1.12,.06]],32);
    const tic=box(.22,.24,.8,.06);
    return {
      body:box(62,40,38,2),foot:box(54,2,31,.6),face:box(60,38,2,1),
      hood:box(40,33,2,1),gasket:box(38,31,1.3,.6),ring,
      skirt:lathe([[3,0],[2.95,.55],[2.3,.86],[2.25,2.4],[2,2.65],[.001,2.65]],48),
      index:box(.32,.18,1.95,.05),
      scale:join(...Array.from({length:13},(_,j)=>{
        const a=(j-6)*.4;
        return [tic,at(3.5*Math.sin(a),0,-3.5*Math.cos(a))];
      })),
      vents:join(...Array.from({length:25},(_,j)=>[box(.7,.23,18,.1),at(j*1.6-19,41.92,-3)]))
    };
  },
  draw(P,t){
    P.part('foot','rubber','black',{y:1});
    P.part('body','enamel','teal',{y:22,z:-2});
    P.part('vents','dark','black');
    P.part('face','enamel','cream',{y:22,z:17.7});
    P.part('hood','enamel','black',{x:-9,y:22,z:19});
    P.part('gasket','rubber','black',{x:-9,y:22,z:20});
    P.in({x:-9,y:22,z:20.8},()=>P.optic?.('monitor',18,14.4,2,t.slot));
    for(const [x,y] of sockets) P.part('ring','brass',null,{x,y,z:18.7,roll:Math.PI/2});
    for(const {dial,at:[x,y]} of grips()) {
      P.in({x,y,z:18.8,roll:Math.PI/2},()=>{
        P.part('scale','dark','black');
        P.in({turn:(t.at(dial)-50)*.048},()=>{
          P.part('skirt','enamel',t.taken===dial?'white':dial==='LEVEL'?'red':'black');
          P.part('index','paper','cream',{y:2.65,z:-1});
        });
      });
    }
    P.light(-9,22,26,38,t.keep.light||[.03,.18,.08],.65);
  }
});
})();
