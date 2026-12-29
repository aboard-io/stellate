// Centimetres from the bench. The ball turns above the key fronts.
(function () {
'use strict';
const brass='brassLacquered', aged='brassTarnished', hide=[.105,.025,.014], half=Math.PI/2;
// Robot::more gives the stops and contacts in bench centimetres, z up.
// Before the first report the hands wait at their home positions.
function pose(t) {
  const [left=-15,right=9,,,,,lost=0,l=1,r=1]=t.told;
  const hands=[], grips=[];
  const pads=t.keep && (t.keep.pads ||= []);
  const cm=i=>((t.more(i)|t.more(i+1)<<8)<<16>>16)/16;
  const point=i=>[cm(i),cm(i+4),cm(i+2)];
  const live=cm(69)||cm(71)||cm(73);
  const angle=live?Math.atan2(-cm(69),cm(71)):0;
  const c=Math.cos(angle), d=Math.sin(angle);
  const local=([x,y,z],u,v,w)=>[x+c*u-d*w,y+v,z+d*u+c*w];
  const middle=live?point(165):[54,73,0];
  const bench=cm(171),rock=cm(173);
  const stretch=cm(75)/100, shift=cm(77), twist=cm(79)/100;
  for(let h=0;h<2;h++) {
    if(lost & (1024<<h)) continue;
    const s=h?1:-1, centre=h?right:left, lift=h?r:l, start=81+h*42;
    const sweep=t.more(35)&&t.more(36)===h ? Math.sin(Math.PI*t.more(37)/255) : 0;
    const close=lost&3072?0:Math.max(0,Math.min(1,(22+left-right)/14));
    const cross=h?0:(12+5*(r-l))*close;
    const back=h?10*close*r:0;
    const front=live?point(start+6):[54,73,centre];
    const wrist=local(front,-15-15*sweep-back,8.5+5*lift+cross-5*sweep,0);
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
    const elbow=wrist.map((x,i)=>(x+shoulder[i])*.5+[-5,-20+lift*2+cross*1.1,12*s][i]*(1-straight));
    const fingers=[];
    const across=p=>(p[2]-front[2])*c-(p[0]-front[0])*d;
    const shiftBy=(p,x)=>{p[0]-=d*x; p[2]+=c*x;};
    for(let i=0;i<5;i++) {
      const j=h*5+i;
      if(lost&(1<<j)) continue;
      const cam=t.more(j+10)/255, k=t.more(j), under=i===(h?0:4);
      const z=(i-2)*2.12;
      const root=under?hand(6,-2.05,z):hand(8.15,0,z);
      const key=live?point(start+12+6*i):local(front,0,0,z*1.35);
      const rest=hand(under?12:15-Math.abs(z)*.35,under?-5:-4,z*1.25);
      rest[1]=Math.max(front[1]+1.6,rest[1]);
      const tip=rest.map((x,i)=>k?key[i]:x+(key[i]-x)*cam);
      const swept=hand(10,6,z);
      if(sweep) tip.forEach((x,i)=>tip[i]+=sweep*(swept[i]-x));
      // The thumb hinges below the palm. The other four knuckles
      // form an arch, with separate guides above their pivots.
      const bend=hand(under?8.5:12,under?-3:1.25,z);
      if(t.taken==='finger'+j) bend[1]+=2;
      const guide=under?hand(6,-3.2,z):hand(8,2.1,z);
      fingers.push({down:k,j,z,guide,root,bend,tip,cam,under,k:k||t.more(58+j)});
      grips.push({at:bend,remove:j});
    }
    // Fan the free fingers into the gaps between planted pads.
    // Only the thumb can change sides and it passes below the arch.
    const long=fingers.filter(f=>!f.under);
    let last=-Infinity;
    for(const f of long) {
      if(!f.down) {
        let high=Infinity;
        for(const g of long) if(g.j>f.j && g.down)
          high=Math.min(high,across(g.tip)-1.55*(g.j-f.j));
        const x=across(f.tip);
        shiftBy(f.tip,(1-f.cam)*(Math.min(high,Math.max(x,last+1.55))-x));
      }
      last=across(f.tip);
    }
    // Give a passing thumb a lane on the near side of the keys.
    // Keep a planted tip fixed, even while its neighbour lifts.
    const thumb=fingers.find(f=>f.under);
    const depth=p=>c*p[0]+d*p[2];
    const advance=(p,x)=>{p[0]+=c*x; p[2]+=d*x;};
    if(thumb) for(const f of long) {
      const gap=2.8-Math.abs(across(f.tip)-across(thumb.tip));
      if(gap<=0) continue;
      const move=Math.max(0,depth(thumb.tip)-depth(f.tip)+2.7)*Math.min(1,gap);
      // Release the guide as the cam takes the pad down to its key.
      if(!thumb.down) advance(thumb.tip,-move*(1-thumb.cam));
      if(!f.down) advance(f.tip,move*thumb.cam*(1-f.cam));
    }
    // Leave room for the last link when the free thumb passes under
    // a finger. Without this stop the pad can pass through its hinge.
    if(thumb && !thumb.down) {
      const drop=thumb.bend[1]-thumb.tip[1]-1.45;
      const reach=depth(thumb.tip)-depth(thumb.bend);
      advance(thumb.tip,Math.max(0,2.5-Math.max(0,drop)-reach));
    }
    // A raised pad must not fold back across its neighbour's hinge.
    for(const f of long) if(!f.down) {
      const span=Math.abs(across(f.tip)-across(f.bend));
      f.tip[1]=Math.min(f.tip[1],Math.max(front[1]+1.6,f.bend[1]-Math.min(10.5,1.2*span)));
    }
    for(const f of fingers) {
      // When a key lets go, the guides change lanes. Let the free pad
      // travel there at motor speed. A planted pad always follows its key.
      if(pads) {
        const was=pads[f.j];
        const offset=f.tip.map((x,i)=>x-wrist[i]);
        if(was && !f.down && !t.still) {
          const step=345*t.dt, d=offset.map((x,i)=>x-was[i]);
          const scale=Math.min(1,step/Math.max(.001,Math.hypot(...d)));
          for(let i=0;i<3;i++) {
            offset[i]=was[i]+scale*d[i];
            f.tip[i]=wrist[i]+offset[i];
          }
        }
        pads[f.j]=offset;
      }
      shiftBy(f.bend,.36*(across(f.tip)-across(f.bend)));
    }
    hands.push({hand,turn,tip,roll,wrist,elbow,shoulder,fingers,dial,s});
  }
  return {hands,grips,middle,local,stretch,shift,twist,angle,bench,rock};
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
      // The bench is the body: a deep case on four legs.
      bench:join([box(37,12,60,1.6),at(0,37.5,0)],...pair(x=>pair(z=>[
        [lathe([[2.1,3],[2.3,8],[3.1,29],[3.3,32]],14),at(x*14.5,0,z*25.5)]]))),
      feet:join(...pair(x=>pair(z=>[
        [lathe([[.01,0],[2.4,0],[2.7,.8],[2.2,3.4],[.01,3.4]],14),at(x*14.5,0,z*25.5)]]))),
      // Walnut at both ends holds the columns; the leather lies between.
      ends:join(...pair(s=>[[box(36,6.4,10.5,1.4),at(0,0,24.25*s)]])),
      trim:box(37.5,.35,60.5,.15), seat:box(36,6.4,38,2.6),
      collar:lathe([[.01,0],[4.3,0],[4.3,.8],[3.4,1.4],[3.1,4],[.01,4]],20),
      column:lathe([[1,0],[1,.94],[1.22,.95],[1.22,1],[.01,1]],16),
      rails:join(rail(102),rail(108),...pair(s=>[
        // The plates reach back to two bars, clear of the sliding arms.
        [box(13,10,2,.65),at(0,105,51*s)], [box(3,3,29,.5),at(-5,102,36.5*s)]])),
      disc,shaft, joint:box(7.2,10.6,6.4,.85), steel:lathe([[1,0],[1,1],[.01,1]],16), shoe:box(13,1.6,4.2,.45), felt:box(10.7,1,3.5,.3),
      push:lathe([[1,0],[1,1],[.01,1]],16), sleeve:lathe([[1,0],[1,.94],[1.2,.95],[1.2,1],[.01,1]],16),
      ball:lathe(Array.from({length:17},(_,i)=>[2.4*Math.sin(i*Math.PI/16),2.4*Math.cos(i*Math.PI/16)]).reverse(),24),
      rim:lathe([[2.6,-.32],[2.94,-.32],[3,-.22],[3,.22],[2.94,.32],[2.6,.32],[2.6,-.32]],24),
      palm:box(3.9,3.1,9.8,.84), axle:join([lathe([[.72,-5],[.72,5]],12),K.roll(half)]),
      cuff:box(2.4,.7,4,.32), pad:box(2.05,1.6,1.47,.52),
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
    const {hands,middle,local,stretch,shift,twist,angle,bench,rock}=pose(t);
    const put=(name,m,[x=0,y=0,z=0]=[],size=1,c=null,o={})=>P.part(name,m,c,{x,y,z,size,...o});
    const link=(a,b,r,m=brass,name='shaft')=>{
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
      put(name,m,a,[r,Math.hypot(x,y,z),r],null,{tip:Math.atan2(-x,y),roll:Math.atan2(z,Math.hypot(x,y))});
    };
    const hub=(a,r,m=aged,c=null)=>put('disc',m,a,r,c,{roll:half});
    put('bench','walnut',[bench]); put('feet',brass,[bench]); put('trim',brass,[bench,43.675,0]);
    put('seat','leather',[bench,47,0],1,hide); put('ends','walnut',[bench,47,0]);
    const rail=[bench+3+15*stretch+rock,105+6*stretch,shift];
    P.in({x:rail[0],y:rail[1],z:rail[2],turn:Math.atan(twist)},()=>{
      put('rails',brass,[-3,-105,0],[1,1,Math.hypot(1,twist)]);
    });
    // Two columns through the ends of the seat carry the rail. The
    // steel slides in the brass when the bench reaches.
    for(const s of [-1,1]) {
      const foot=[bench-7,50.2,24*s], top=[rail[0]-8-24*s*twist,rail[1]-3,shift+24*s+8*twist];
      const long=Math.hypot(...top.map((v,i)=>v-foot[i]));
      const part=k=>foot.map((x,i)=>x+k*(top[i]-x));
      put('collar',aged,foot); link(foot,top,1.35,'springSteel','steel');
      link(foot,part(32/long),2.3,brass,'column');
    }
    // Rods from under the seat work the pedals.
    for(const s of [-1,1]) {
      const sostenuto=t.more(31)/255, foot=t.more(s===1?32:30)/255;
      const heel=local(middle,2,0,7*s+(s<0?7*sostenuto:0));
      heel[1]=7-2*Math.max(foot,s<0?sostenuto:0);
      const reach=Math.max(1,Math.hypot(heel[0]-bench,heel[2])/86);
      heel[0]=bench+(heel[0]-bench)/reach; heel[2]/=reach;
      const hip=[bench+20.5,31.5,11*s], far=Math.hypot(...hip.map((x,i)=>heel[i]-x));
      // Straight pushrods, sliding like the columns, end in felt.
      hub(hip,2.4); link(hip,heel,.95,'springSteel','push');
      link(hip,hip.map((x,i)=>x+Math.min(.72,24/far)*(heel[i]-x)),1.6,brass,'sleeve'); hub(heel,1.5);
      const o={tip:-.1*foot,turn:angle};
      put('shoe',brass,local(heel,5,-1.2,0),1,null,o);
      put('felt','redFelt',local(heel,5.5,-2.3,0),1,null,o);
    }
    for(const {hand,wrist:a,shoulder:b,elbow:e,fingers,dial,s,turn,tip:pitch,roll} of hands) {
      put('joint',aged,b); hub(b,3.6,brass);
      link(b,e,3.2); hub(e,3.6,'walnut'); hub([e[0],e[1],e[2]+s*2],2.2,brass);
      const socket=local(a,-5,0,0);
      const barrel=socket.map((x,i)=>x+.45*(e[i]-x));
      const sleeve=(v,w)=>local(barrel,0,v,w);
      link(e,socket,2.55,'leather');
      link(socket,a,1.25);
      // Two cheeks bolt the winding drum to the forearm.
      for(const side of [-1,1]) link(barrel,sleeve(3.6,2.6*side),.58,aged);
      link(sleeve(3.6,-2.7),sleeve(3.6,2.7),.8,brass);
      put('ball','springSteel',a);
      // The outer race turns about the vertical pin. The inner
      // pitches about the common lateral pins. The spindle rolls.
      P.in({x:a[0],y:a[1],z:a[2],turn},()=>{
        put('rim',aged,[],1.24,null,{tip:half});
        for(const side of [-1,1]) {
          hub([0,0,side*3.22],.55,brass);
          put('disc',brass,[0,side*3.64,0],[.45,.68,.45]);
        }
        P.in({tip:pitch},()=>{
          put('rim',brass,[],1,null,{tip:half});
          P.in({roll},()=>{
            put('disc',aged,[3,0,0],[1.24,2.1,1.24],null,{tip:half});
            put('palm','leather',[5.85,0,0],1,hide);
            put('axle',brass,[7.55,0,0]);
            put('cuff','enamel',[5.4,1.62,0],1,t.taken===dial?[.2,.62,1]:'blue');
          });
        });
      });
      // The comb carries the guides clear of the two races.
      for(const x of [-1,4]) link(hand(x,4.18,-4.3),hand(x,4.18,4.3),.18,aged);
      for(const side of [-1,1]) {
        const post=hand(4,4.18,side*3.9);
        link(hand(4.8,1,side*3.9),post,.24);
        link(post,hand(-1,4.18,side*3.9),.17,aged);
      }
      for(const {j,z,guide,root,bend,tip,cam,under,k} of fingers) {
        // The thumb has its own return below the wrist.
        const spool=sleeve(under?-3.5:4,z*.53);
        if(under) {
          link(barrel,spool,.55,aged); hub(spool,.68);
          link(hand(5,-1,z),hand(4,-4.25,z),.24);
          link(hand(4,-4.25,z),hand(-1,-4.25,z*.8),.17,aged);
        }
        const eye=hand(-1,under?-4.5:4.5,z*.8);
        const bridge=hand(4,under?-4.5:4.5,z);
        link(spool,eye,.114,'springSteel','rod');
        link(eye,bridge,.114,'springSteel','rod');
        link(bridge,guide,.114,'springSteel','rod');
        link(guide,bend,.1,'springSteel','rod');
        hub(eye,.32,brass); hub(bridge,.3,aged); hub(guide,.35,aged);
        link(root,guide,.21,aged); hub(root,.87,aged);
        link(root,bend,.53,brass,'rod');
        put('disc','enamel',bend,[.75,.86,.75],t.taken==='finger'+j?[.2,.62,1]:'blue',{roll:half,tip:cam});
        const top=[tip[0],tip[1]+1.45,tip[2]];
        link(bend,top,.46,'springSteel','rod');
        put('pad','redFelt',[tip[0],tip[1]+.8,tip[2]],[1,1,.56],null,{turn:angle});
        if(k) put('disc','lamp',[root[0],root[1]+1.08,root[2]],[.64,.42,.64],'sound',{glow:t.more(38+j)/255});
      }
    }
  }
});
})();
