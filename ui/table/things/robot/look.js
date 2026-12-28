// Centimetres from the bench. The ball turns above the key fronts.
(function () {
'use strict';
const brass='brassLacquered', aged='brassTarnished', hide=[.32,.054,.023], half=Math.PI/2;
// Robot::more gives the stops and contacts in bench centimetres, z up.
// Before the first report the hands wait at their home positions.
function pose(t) {
  const [left=-15,right=9,lean=0,breath=0,gaze=0,shock=0,lost=0,l=1,r=1]=t.told;
  const hands=[], grips=[];
  const cm=i=>((t.more(i)|t.more(i+1)<<8)<<16>>16)/16;
  const point=i=>[cm(i),cm(i+4),cm(i+2)];
  const live=cm(69)||cm(71)||cm(73);
  const angle=live?Math.atan2(-cm(69),cm(71)):0;
  const c=Math.cos(angle), d=Math.sin(angle);
  const local=([x,y,z],u,v,w)=>[x+c*u-d*w,y+v,z+d*u+c*w];
  const middle=live?point(165):[54,73,0];
  const bench=cm(171),rock=cm(173);
  const stretch=cm(75)/100, shift=cm(77), twist=cm(79)/100;
  const leanX=4*((t.more(68)||128)-128)/127+6*lean+2*breath-10*shock;
  for(let h=0;h<2;h++) {
    if(lost & (1024<<h)) continue;
    const s=h?1:-1, centre=h?right:left, lift=h?r:l, start=81+h*42;
    const sweep=t.more(35)&&t.more(36)===h ? Math.sin(Math.PI*t.more(37)/255) : 0;
    const cross=!h && !(lost&2048) ? 5*Math.max(0,Math.min(1,(14+left-right)/8)) : 0;
    const front=live?point(start+6):[54,73,centre];
    const wrist=local(front,-15-15*sweep-.36*cross,8.5+5*lift+cross+18*shock-5*sweep,0);
    const read=i=>((t.more(177+3*h+i)||128)-128)*Math.PI/720;
    const turn=angle+read(0), tip=read(1), roll=read(2);
    const C=Math.cos(turn), D=Math.sin(turn), F=Math.cos(tip), G=Math.sin(tip);
    const R=Math.cos(roll), S=Math.sin(roll);
    // Same order as the palm's three bearings in draw.
    const hand=(u,v,w)=>{
      const y=R*v-S*w, z=S*v+R*w, x=F*u-G*y;
      return [wrist[0]+C*x-D*z,wrist[1]+G*u+F*y,wrist[2]+D*x+C*z];
    };
    const dial=h?'RIGHT':'LEFT';
    grips.push({dial,spring:true,at:hand(5,2,0),by:[-120*d,0,120*c]});
    const shoulder=live?point(start):[3,105,centre*.69+s*11];
    const straight=Math.max(0,Math.min(1,(Math.hypot(...wrist.map((x,i)=>x-shoulder[i]))-39)/34));
    const elbow=wrist.map((x,i)=>(x+shoulder[i])*.5+[-5,-20+lift*2+8*shock,12*s][i]*(1-straight));
    const fingers=[];
    for(let i=0;i<5;i++) {
      const j=h*5+i;
      if(lost&(1<<j)) continue;
      const cam=t.more(j+10)/255, k=t.more(j), under=i===(h?0:4);
      const z=(i-2)*2.12;
      const root=under?hand(4,-1.65,z):hand(8-.4*Math.abs(i-2),0,z);
      const key=live?point(start+12+6*i):local(front,0,0,z*1.35);
      const rest=hand(under?12:15-Math.abs(z)*.35,under?-6:-5,z);
      if(live) {
        const reach=(key[0]-rest[0])*-d+(key[2]-rest[2])*c;
        rest[0]-=d*reach; rest[2]+=c*reach;
      }
      rest[1]=Math.max(front[1]+1.6,rest[1]);
      const tip=rest.map((x,i)=>k?key[i]:x+(key[i]-x)*cam*cam);
      const swept=hand(4,6,z);
      if(sweep) tip.forEach((x,i)=>tip[i]+=sweep*(swept[i]-x));
      // The thumb travels below the knuckles while the hand rolls over it.
      const knuckle=root.map((x,i)=>x+.56*(tip[i]-x));
      const bend=local(knuckle,under?-1.4:.85,0,0);
      bend[1]=under?Math.max(root[1]-.9,tip[1]+3):Math.max(root[1]+.7,tip[1]+4.5);
      const guide=hand(6,1.9,z*.86);
      if(t.taken==='finger'+j) bend[1]+=2;
      fingers.push({j,z,guide,root,bend,tip,cam,k:k||t.more(58+j)});
      grips.push({at:bend,remove:j});
    }
    hands.push({turn,tip,roll,wrist,elbow,shoulder,fingers,dial,s});
  }
  return {hands,grips,leanX,breath,lean,shock,gaze,middle,local,stretch,shift,twist,angle,bench,rock};
}
S88TableLook('robot',{
  sits:true, ends:{out:[[2,105,-49]]}, grips:t=>pose(t).grips,
  // For a throw, freeze the actual hands where the player saw them.
  // They may pass over the keyboard so are absent from placement tests.
  catches(told,more,reach=22) {
    return pose({told,more:i=>more[i]||0,v:()=>reach}).hands.flatMap(({wrist:[x,y,z],elbow:e})=>[
      ['box',x,z,y-3,10,17,7],
      ['box',x+10,z,y-5,12,reach*.88,5],
      ['box',e[0],e[2],e[1]-4,10,10,9]
    ]);
  },
  shapes(K) {
    const {lathe,box,at,join,tube}=K;
    const pair=f=>[-1,1].flatMap(f);
    const rail=y=>[lathe([[1.7,-52],[1.7,52]],14),K.mul(at(3,y,0),K.roll(half))];
    const disc=lathe([[.01,-.55],[.76,-.55],[1,-.36],[1,.36],[.76,.55],[.01,.55]],16);
    const shaft=lathe([[.66,0],[1,.04],[1,.13],[.72,.16],[.58,.78],[.9,.83],[.9,.95],[.65,1]],12);
    return {
      bench:join([box(35,5,58,1),at(0,41,0)],...pair(x=>pair(z=>[
        [lathe([[2.5,0],[2.7,4],[1.6,8],[2,28],[3,32],[3,39]],10),at(x*13,0,z*24)]]))),
      seat:box(36,6,58,2.5),
      spine:join([lathe([[9,47],[12,49],[12,55],[8,58],[6,85],[10,88],[11,96],[8,103]],16)],
        ...pair(s=>[[tube([[0,50,s*9],[-9,62,s*13],[-9,88,s*13],[3,104,s*16]],1.1,8)]])),
      lungs:lathe(Array.from({length:19},(_,i)=>[i%2?9:12,i/18]),20),
      rails:join(rail(102),rail(108),...pair(s=>[[box(7,10,2,.65),at(3,105,51*s)]])),
      neck:lathe([[4,0],[5,.07],[3,.12],[3,.8],[5,.9],[5,1]],12),
      crown:lathe([[.01,-7],[9,-7],[10,-6],[10,-4],[8.6,-3],[9,2],[8,6],[5,8],[.01,9]],20),
      band:lathe([[9,-2],[9.25,-1],[9.25,1],[9,2]],20),
      disc,shaft, joint:box(11,11,10,2), shoe:box(21,5,7,2),
      ball:lathe(Array.from({length:17},(_,i)=>[3*Math.sin(i*Math.PI/16),3*Math.cos(i*Math.PI/16)]).reverse(),24),
      rim:lathe([[2.6,-.5],[3.14,-.45],[3.3,-.25],[3.3,.25],[3.14,.45],[2.6,.5],[2.6,-.5]],24),
      palm:box(6.6,3.3,9.8,1.35), axle:join([lathe([[.72,-5],[.72,5]],12),K.roll(half)]),
      cuff:box(2.4,.7,4,.32), pad:box(2.55,1.6,1.47,.52),
      rod:lathe([[.8,0],[1,.12],[.94,.85],[.75,1]],8)
    };
  },
  loose(P,{r,rolled}) {
    P.in({roll:rolled},()=>{
      if(r>3) {
        P.part('shaft',brass,null,{y:-10,size:[3,20,3]});
        P.part('palm','walnut',null,{y:10});
      } else {
        P.part('rod',brass,null,{y:-5,size:[1,10,1]});
        P.part('pad','redFelt',null,{y:-5});
      }
    });
  },
  draw(P,t) {
    const {hands,leanX,lean,shock,gaze,breath,middle,local,stretch,shift,twist,angle,bench,rock}=pose(t);
    const put=(name,m,[x=0,y=0,z=0]=[],size=1,c=null,o={})=>P.part(name,m,c,{x,y,z,size,...o});
    const link=(a,b,r,m=brass,name='shaft')=>{
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
      put(name,m,a,[r,Math.hypot(x,y,z),r],null,{tip:Math.atan2(-x,y),roll:Math.atan2(z,Math.hypot(x,y))});
    };
    const hub=(a,r,m=aged,c=null)=>put('disc',m,a,r,c,{roll:half});
    put('bench','walnut',[bench]); put('seat','leather',[bench,45.5,0],1,hide);
    const dx=15*stretch+rock, rise=6*stretch;
    const rail=[bench+3+dx,105+rise,shift];
    P.in({x:bench,y:48+rise,tip:-Math.atan(dx/57),roll:Math.atan(shift/57)},()=>{
      put('spine','walnut',[0,-48,0]);
      put('lungs','leather',[0,10,0],[1,29+3*breath,1],hide);
    });
    P.in({x:rail[0],y:rail[1],z:rail[2],turn:Math.atan(twist)},()=>{
      put('rails',brass,[-3,-105,0],[1,1,Math.hypot(1,twist)]);
    });
    const head=[bench+6+leanX+dx,126+2*breath-3*lean+4*shock+rise,shift-4*gaze];
    link(rail,head,1,brass,'neck');
    P.in({x:head[0],y:head[1],z:head[2],tip:-.35-.26*lean+.55*shock,turn:-.78*gaze},()=>{
      put('crown',brass); put('band','leather',[],1,hide);
      put('disc',aged,[9,0,0],[5,6,5],null,{tip:half});
      put('disc','ebony',[12,0,0],[3.8,1,3.8],null,{tip:half});
    });
    for(const s of [-1,1]) {
      const sostenuto=t.more(31)/255, foot=t.more(s===1?32:30)/255;
      const heel=local(middle,2,0,7*s+(s<0?7*sostenuto:0));
      heel[1]=10-2*Math.max(foot,s<0?sostenuto:0);
      const reach=Math.max(1,Math.hypot(heel[0],heel[2])/80);
      heel[0]/=reach; heel[2]/=reach;
      const knee=[36+bench*.6,51+foot*2,s*12];
      link([bench+3,55+rise,10*s],knee,5,'walnut'); link(knee,heel,3.6);
      hub(knee,5); put('shoe','leather',local(heel,6,0,0),1,hide,{tip:-.1*foot,turn:angle});
    }
    for(const {wrist:a,shoulder:b,elbow:e,fingers,dial,s,turn,tip:pitch,roll} of hands) {
      put('joint','walnut',b); hub(b,5);
      link(b,e,4.6); hub(e,5,'walnut'); hub([e[0],e[1],e[2]+s*2.5],3,brass);
      const socket=a.map((x,i)=>x+.08*(e[i]-x));
      const barrel=a.map((x,i)=>x+.53*(e[i]-x));
      const C=Math.cos(roll), S=Math.sin(roll);
      const sleeve=(v,w)=>local(barrel,0,C*v-S*w,S*v+C*w);
      const eyelet=w=>local(a,-3,C*3.52-S*w,S*3.52+C*w);
      link(e,socket,3.55,'leather');
      link(sleeve(2.6,-2.75),sleeve(2.6,2.75),1.04,brass);
      link(eyelet(-3),eyelet(3),.42,aged,'rod');
      for(const side of [-1,1]) link(socket,eyelet(side*2.9),.44,brass);
      put('ball','springSteel',a);
      put('rim',aged,a,1,null,{turn:angle,tip:half});
      P.in({x:a[0],y:a[1],z:a[2],turn,tip:pitch,roll},()=>{
        put('rim',brass,[],1,null,{roll:half});
        put('palm','leather',[5,0,0],1,hide);
        put('axle',brass,[7,0,0]);
        put('cuff','enamel',[5,1.72,0],1,t.taken===dial?[.2,.62,1]:'blue');
        for(const side of [-1,1]) hub([0,0,3.05*side],.86,brass);
      });
      for(const {j,z,guide,root,bend,tip,cam,k} of fingers) {
        const spool=sleeve(3.35,z*.53);
        const eye=eyelet(z*.64);
        link(spool,eye,.14,'springSteel','rod');
        link(eye,guide,.14,'springSteel','rod');
        link(guide,bend,.12,'springSteel','rod');
        hub(eye,.41,brass); hub(guide,.38,aged);
        hub(root,1.14,aged);
        link(root,bend,.74,brass,'rod');
        put('disc','enamel',bend,[.98,1.1,.98],t.taken==='finger'+j?[.2,.62,1]:'blue',{roll:half,tip:cam});
        const top=[tip[0],tip[1]+1.45,tip[2]];
        link(bend,top,.65,'springSteel','rod');
        put('pad','redFelt',[tip[0],tip[1]+.8,tip[2]],[1,1,.56],null,{turn:angle});
        if(k) put('disc','lamp',[root[0],root[1]+1.08,root[2]],[.64,.42,.64],'sound',{glow:t.more(38+j)/255});
      }
    }
  }
});
})();
