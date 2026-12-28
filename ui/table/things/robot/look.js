// Centimetres from the bench. The cam pack rides above the key fronts.
(function () {
'use strict';
const brass='brassLacquered', aged='brassTarnished', hide=[.32,.054,.023], half=Math.PI/2;
const clamp=(x,r)=>Math.max(-r,Math.min(r,x));
const black=k=>(0x54a>>(k%12))&1;
function place(k) {
  const white=Math.floor(k/12)*7+[0,0,1,1,2,3,3,4,4,5,5,6][k%12];
  return (white-37.5+.5*black(k))*2.35+({1:-.15,3:.15,6:-.2,10:.2}[k%12]||0);
}
function pose(t) {
  const [left=-15,right=9,lean=0,breath=0,gaze=0,shock=0,lost=0,l=1,r=1,across=0,depth=184,slot=-1]=t.told;
  const hands=[], grips=[], radius=t.v('REACH')/2;
  const leanX=4*((t.more(68)||128)-128)/127+6*lean+2*breath-10*shock;
  for(let h=0;h<2;h++) {
    if(lost & (1024<<h)) continue;
    const s=h?1:-1, centre=(h?right:left)+across, lift=h?r:l;
    const sweep=t.more(35)&&t.more(36)===h ? Math.sin(Math.PI*t.more(37)/255) : 0;
    const cross=h===0 ? 9*Math.max(0,Math.min(1,(17+left-right)/9)) : 0;
    const wrist=[depth-148-15*sweep-.52*cross,84+6*lift+cross+18*shock-7*sweep,centre];
    const dial=h?'RIGHT':'LEFT';
    grips.push({dial,spring:true,at:[wrist[0],wrist[1]+4,centre],by:[0,0,120]});
    const shoulder=[3,105,clamp(centre*.69+s*11,48)];
    const elbow=[(shoulder[0]+wrist[0])*.5-5,74+lift*4+15*shock,
      (centre+shoulder[2])*.5+12*s];
    const fingers=[];
    for(let i=0;i<5;i++) {
      const j=h*5+i;
      if(lost&(1<<j)) continue;
      const cam=t.more(j+10)/255, k=t.more(j), target=k||t.more(20+j);
      const z=centre+(i-2)*3.15, rest=(i-2)*radius*.44;
      const extend=k?1:Math.min(1,cam*1.8);
      const motor=t.more(48+j);
      const edge=k?place(k)+across-centre:motor?clamp((motor-128)/8,radius):target?rest+extend*(clamp(place(target)+across-centre,radius)-rest):rest;
      const dark=target&&black(target), under=i===(h?0:4);
      const x=(depth-130+7*(dark?extend:0)-(under&&!k?4:0))*(1-sweep)+(wrist[0]+3)*sweep;
      const at=dark?74.6:73.1, up=wrist[1]-4+(under?-1:0)+16*sweep;
      const level=globalThis.S88PianoLife?.level(slot,h=>[x-depth,centre+edge-across,h]);
      const surface=level?level(at)[2]:at;
      const y=k?surface:up+(surface+1-up)*cam*cam*(1-sweep);
      const tip=[x,y,centre+edge], root=[wrist[0]+4,wrist[1],z];
      const bend=[x-4,Math.max(wrist[1]+1,y+5)+cam*2,centre+edge*.75+.25*(z-centre)];
      if(t.taken==='finger'+j) bend[1]+=2;
      fingers.push({j,root,bend,tip,cam,k:k||t.more(58+j)});
      grips.push({at:bend,remove:j});
    }
    hands.push({wrist,elbow,shoulder,fingers,dial,s});
  }
  return {hands,grips,leanX,breath,lean,shock,gaze,depth,across};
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
      palm:box(10,6,17,2), axle:join([lathe([[1.2,-8.4],[1.2,8.4]],12),K.roll(half)]),
      cuff:box(5,1.8,12,.8), pad:box(3.1,1.8,1.65,.65),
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
    const {hands,leanX,lean,shock,gaze,breath,depth,across}=pose(t);
    const put=(name,m,[x=0,y=0,z=0]=[],size=1,c=null,o={})=>P.part(name,m,c,{x,y,z,size,...o});
    const link=(a,b,r,m=brass,name='shaft')=>{
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
      put(name,m,a,[r,Math.hypot(x,y,z),r],null,{tip:Math.atan2(-x,y),roll:Math.atan2(z,Math.hypot(x,y))});
    };
    const hub=(a,r,m=aged,c=null)=>put('disc',m,a,r,c,{roll:half});
    put('bench','walnut'); put('seat','leather',[0,45.5,0],1,hide);
    put('spine','walnut'); put('lungs','leather',[0,58,0],[1,29+3*breath,1],hide);
    put('rails',brass);
    const head=[6+leanX,126+2*breath-3*lean+4*shock,-4*gaze];
    link([3,105,0],head,1,brass,'neck');
    P.in({x:head[0],y:head[1],z:head[2],tip:-.35-.26*lean+.55*shock,turn:-.78*gaze},()=>{
      put('crown',brass); put('band','leather',[],1,hide);
      put('disc',aged,[9,0,0],[5,6,5],null,{tip:half});
      put('disc','ebony',[12,0,0],[3.8,1,3.8],null,{tip:half});
    });
    for(const s of [-1,1]) {
      const middle=t.more(31)/255, foot=t.more(s===1?32:30)/255;
      const heel=[depth-128,10-2*Math.max(foot,s<0?middle:0),across+7*s+(s<0?7*middle:0)];
      const knee=[36,51+foot*2,s*12];
      link([3,55,10*s],knee,5,'walnut'); link(knee,heel,3.6);
      hub(knee,5); put('shoe','leather',[heel[0]+6,heel[1],heel[2]],1,hide,{tip:-.1*foot});
    }
    for(const {wrist:a,shoulder:b,elbow:e,fingers,dial,s} of hands) {
      put('joint','walnut',b); hub(b,5);
      link(b,e,4.6); hub(e,5,'walnut'); hub([e[0],e[1],e[2]+s*2.5],3,brass);
      link(e,a,4.2,'walnut'); link([e[0],e[1]+3,e[2]], [a[0],a[1]+3,a[2]],1.4);
      put('palm','leather',a,1,hide);
      put('axle',brass,[a[0]+4,a[1],a[2]]);
      put('cuff','enamel',[a[0]-1,a[1]+3,a[2]],1,t.taken===dial?[.2,.62,1]:'blue');
      for(const {j,root,bend,tip,cam,k} of fingers) {
        hub(root,1.95,'walnut');
        link(root,bend,1.04,brass,'rod');
        put('disc','enamel',bend,[1.45,1.6,1.45],t.taken==='finger'+j?[.2,.62,1]:'blue',{roll:half,tip:cam});
        const top=[tip[0],tip[1]+1.45,tip[2]];
        link(bend,top,.91,'leather','rod');
        put('pad','redFelt',[tip[0],tip[1]+.9,tip[2]]);
        if(k) put('disc','lamp',[root[0],root[1]+1.85,root[2]],[1.12,.7,1.12],'sound',{glow:t.more(38+j)/255});
      }
    }
  }
});
})();
