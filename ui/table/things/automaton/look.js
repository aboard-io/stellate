// A cutaway. The leather is opened towards +z. The drum gives the centres
// of 44 sections along x, the engine gives 64 sqrt(area in cm²) at each.
(function () {
'use strict';
const T = Math.PI*2, brass = 'brassLacquered', hide = [.32,.054,.023], welt = [.55,.15,.055];
const unit = v => Math.min(1, Math.max(0,v));
function pose(t) {
  const live = t.more(0)>0, work = i => t.more(i)/255;
  const air = 2*work(44), breath = work(45), rock = live && air ? 2*work(46)-1 : 0, shock = work(48);
  const lift = 1.8*air-1.5*breath, lean = 2*air-3*shock;
  const tip = air*(.008*((t.told[5]||48)-48)-.04*air)+.15*shock;
  const h = 9+25*(t.told[2]??1)-3*air+rock;
  const length = t.v('SIZE')*2, origin = 19-length;
  // Twice life size along the bore, four times across. Keep the roof
  // steadier than the floor where the tongue pushes up under it.
  const r = j => live ? 4*t.more(j)/(64*Math.sqrt(Math.PI)) : 3;
  const mid = j => 169+unit((j-14)/15)*(3-r(j))*.54;
  const lip = r(43), drop = r(34), round = unit((drop-lip-2)/3);
  const mouth = Math.min(8.5, lip*(.56+.235*drop));
  const jaw = 163.5-drop-2*(t.told[7]??t.v('JAW'));
  const head = (x,y,z) => [lean+x*Math.cos(tip)-(y-169)*Math.sin(tip),169+lift+x*Math.sin(tip)+(y-169)*Math.cos(tip),z];
  return {air,breath,rock,lift,lean,tip,h,length,origin,r,mid,drop,round,mouth,jaw,head};
}
function grips(t) {
  const {origin,h,jaw,head} = pose(t), lost = t.told[6]|0;
  const a = .44*t.v('CRANK')-.8, pos = (i,d) => t.told[i] ?? t.v(d)*.01;
  return [
    {dial:'VOWEL',at:head(-22+2*t.v('VOWEL'),183,6),by:[12,0,0]},
    {dial:'SIZE',at:head(origin-3,158,6),by:[-14,0,0]},
    {dial:'BACK',at:head(-3+4*(t.told[8]??t.v('BACK')),154,7),by:[12,0,0]},
    {dial:'TIP',at:head(9,153+4*pos(9,'TIP'),7),by:[0,12,0]},
    {dial:'LIPS',at:head(24,182-5*pos(10,'LIPS'),7),by:[0,-12,0]},
    ...(lost&1 ? [] : [{dial:'JAW',at:head(21,jaw-3,8),by:[0,-14,0]}]),
    ...(lost&4 ? [] : [{dial:'NOSE',at:head(-3,183+7*pos(3,'NOSE'),6),by:[0,10,0]}]),
    {dial:'HEARS',at:head(-24,166+.09*t.v('HEARS'),5),by:[0,12,0]},
    {dial:'CRANK',at:[12+4*Math.cos(a),139+4*Math.sin(a),10],by:[0,16,0]},
    {dial:'WEIGHT',at:[0,85+h,13],by:[0,-24,0]},
    {dial:'LAMP',at:[-15,138+5*t.v('LAMP'),8],by:[0,10,0]},
    {dial:'WEAR',at:[-13+.08*t.v('WEAR'),128,12],by:[12,0,0]},
  ];
}
S88TableLook('automaton', {
  front:true, ends:{out:[[19,169,0]], wheel:[0,11,0,3]}, ring:()=>[9.3,143], drum:4, grips,
  shapes(K) {
    const {lathe,at,box,tube,join,mul,turn} = K;
    const pair = f => [-1,1].flatMap(f), round = (n,f) => Array.from({length:n},(_,i)=>f(i*T/n,i));
    const shin = lathe([[3.8,0],[4.2,2],[4.2,5],[2.5,6],[2,22],[3.2,25],[3.2,27]],12);
    const thigh = lathe([[3.2,0],[2,4],[3.4,24],[4,26],[4,30]],12);
    const knee = lathe([[3.1,-2],[3.6,-1],[3.6,2],[3.1,3]],12);
    const wood = [[lathe([[.01,-2],[16,-2],[17,-1],[17,1],[16,2],[.01,2]],24),at(0,3,0)]];
    const chest = [[box(26,3,22,.5),at(0,76.5,0)],[box(34,4,28,.7),at(0,80,0)],[box(37,4,30,.7),at(0,132,0)]];
    // Fixed crown of the cage. Its bearing surface is the 198 cm solid.
    const metal = [[box(56,1.3,26,.45),at(0,197.35,0)],
      ...pair(s=>[[tube([[s*16,133,-9],[s*27,147,-9],[s*27,197,-9]],.82,8)]]),
      [lathe([[.01,-.5],[16.5,-.5],[16.5,.5],[.01,.5]],24),at(0,.5,0)],[lathe([[.01,-.5],[16.5,-.5],[16.5,.5],[.01,.5]],24),at(0,5.5,0)],
      [lathe([[2,6],[2,9],[3,10],[3,12],[2,13],[2,20]],16)],
      ...pair(s=>[
        [lathe([[1.4,24],[1.4,76]],12),at(s*8,0,-6)],
        [lathe([[2,81],[2,85],[1,86],[1,125],[2,126],[2,131]],10),at(16*s,0,0)],
        [tube([[s*16,83,0],[s*17,85,8],[s*17,104,12],[s*17,128,10],[s*16,131,0]],.78,12)],
        [lathe([[1.3,133],[1.3,135],[.6,136],[.6,154],[1,155],[1,156]],16),at(s*12,0,-4)]])];
    const folds = [[10,0], ...Array.from({length:21},(_,i)=>[i%2 ? 10.8 : 13,i/20])];
    const spring = tube(Array.from({length:81},(_,i)=>[1.35*Math.cos(i*T/8),i/80,1.35*Math.sin(i*T/8)]),.15,5);
    const peg = lathe([[.28,0],[.29,.9],[.43,1.1],[.36,1.5],[.01,1.5]],5);
    const cap = lathe([[.3,-1],[1.45,-.8],[1.65,-.45],[1.65,.45],[1.4,.8],[.01,.8]],8);
    // The rear bows leave the section unobstructed, even at full extension.
    const bow = z => tube([[-16,148,z],[-24,153,z],[-26.6,162,z],[-26.6,177,z],[-22,185,z],[-12,191,z],[2,193,z],[14,191,z],[22,185,z],[26,177,z],[26,162,z],[23,154,z],[15,148,z],[-16,148,z]],.8,8);
    const frame = join([bow(-8)],[bow(-4)], ...pair(s=>[
      [tube([[s*12,148,-6],[s*8,144,-6],[s*5,134,-6]],.85,7)],
      [tube([[s*21,185,-7],[s*15,190,1],[s*6,193,2],[0,193,-5]],.56,7)]]),
      [tube([[-24,169,-8],[-24,169,3]],.72,7)],
      [tube([[-12,152,-8],[-12,160,-8],[3,179,-8],[18,184,-8],[18,184,0]],.48,6)]);
    const lip = tube(Array.from({length:13},(_,i)=>[6.5*Math.cos(i*T/24),5*Math.sin(i*T/24),.8*Math.sin(i*T/24)]),1.9,8);
    return {
      cuff:lathe([[1.9,0],[3.3,0],[3.7,.4],[3.7,1],[3.3,1.4],[2,1.4]],12),
      closed:box(14,2.6,4,1.15),
      wood:join(...wood), metal:join(...metal), chest:join(...chest), shin, thigh, knee, clog:box(10,3,18,.7), frame,
      shaft:join([lathe([[.9,18],[.9,76]],8)],[box(.6,54,.6,.1),at(.9,47,0)]),
      gear:K.gear(32,32*3.6/T,14,16,5,true), folds:lathe(folds,24), spring, board:box(30,2.6,26,.4),
      ballast:lathe([[.01,0],[7,0],[7,1],[6,2],[6,4],[5,5],[.01,5]],18),
      drum:lathe([[.01,134],[10.5,134],[10.8,135],[10.8,141],[10.5,142],[.01,142]],24),
      rims:join(...[134.5,140.7].map(y=>[lathe([[10.5,y],[11,y],[11,y+.85],[10.5,y+.85]],24)]),
        ...round(32,a=>[lathe([[.45,142],[.45,142.2],[.01,142.2]],5),mul(turn(a),at(9.3))])),
      peg, cap, rod:lathe([[.26,0],[.26,1]],6), hub:lathe([[.01,-.35],[.85,-.35],[.85,.35],[.01,.35]],10),
      jaw:join([box(17,2.2,6,.8)],[box(6,3,9,1),at(6,1,0)],[box(2,1.6,10,.4),at(6,0,3)]),
      supply:tube([[-9,135,-2],[-14,145,-2],[-22,150,-2],[-24,156,-2],[-24,165,-2],[-23,169,-2]],1.9,10),
      reed:box(5,.55,3,.23), pivot:lathe([[.01,-.38],[3.4,-.38],[3.7,-.2],[3.7,.2],[3.4,.38],[.01,.38]],18),
      // Soft padded halves, with a flat seat along the cut edge.
      fold:lathe([[.08,-.6],[.9,-.37],[1,0],[.9,.37],[.08,.6]],8),
      tongue:lathe([[.78,-.6],[1,0],[.78,.6]],8),
      lining:lathe([[.02,-.57],[1,-.48],[1,.48],[.02,.57]],4),
      lip, felt:tube(Array.from({length:13},(_,i)=>[6.25*Math.cos(i*T/24),4.8*Math.sin(i*T/24),1.83+.8*Math.sin(i*T/24)]),.53,6),
      nose:tube([[0,169,-2],[0,179,-2],[2,182,-2],[10,182,-2],[12,184,-2]],1.56,10),
      flap:join([box(7,1.3,4,.5),at(3,0,0)],[box(1.8,1.7,5,.4)]), split:box(1,10,1,.3),
      neck:tube([[-15,134,-5],[-24,148,-5],[-27,165,-5],[-27,184,-5],[-23,192,-5],[-13,197,-5],[-7,197,-5]],.65,8),
      shade:lathe([[5,0],[5,.6],[1.3,4],[1,5],[.01,5]],18), bulb:lathe([[.01,0],[1.3,.5],[1.8,1.3],[1.6,2],[.01,3]],12),
    };
  },
  loose(P,{r,rolled}) {
    if (r > 2) P.in({tip:rolled,roll:.35},()=>{
      P.part('jaw','walnut');
      P.part('lip','leather',hide,{x:6,y:5,turn:-.74,tip:T/2});
      P.part('felt','redFelt',welt,{x:6,y:5,turn:-.74,tip:T/2});
    });
    else if (r>1.7) P.part('cuff',brass,null,{size:.5,tip:rolled});
    else if (r<1.2) P.part('split','leather',hide,{size:.65,tip:rolled});
    else P.part('flap','redFelt',welt,{roll:rolled});
  },
  draw(P,t) {
    const lost = t.told[6]|0, pin = t.told[4]||0, cam = (t.told[5]||48)*.13;
    const {air,breath,rock,lift,lean,tip,h,length,origin,r,mid,drop,round,mouth,jaw,head} = pose(t);
    const y=82+h, turn=t.rim.sign*pin*T/32, branch=origin+.55*length;
    const put = (name,mat,o={},col=null)=>P.part(name,mat,col,o);
    const link = (x,y,X,Y,z=3,Z=z) => put('rod',brass,{x,y,z,tip:Math.atan2(x-X,Y-y),
      roll:Math.atan2(Z-z,Math.hypot(X-x,Y-y)),size:[1,Math.hypot(X-x,Y-y,Z-z),1]});
    put('wood','walnut'); put('metal',brass);
    put('gear','brassTarnished',{turn:t.rim.teeth+t.rim.at*t.rim.sign*T/32});
    put('shaft','springSteel',{turn});
    for (const x of [-8,8]) {
      const tap=x<0 ? 0 : t.more(47)/255;
      put('clog','walnut',{x,y:21.5+1.5*tap,z:1,roll:-.18*tap});
      const bend=1+3.8*unit(1-air)+1.6*breath+tap;
      put('shin','walnut',{x,y:20,roll:Math.atan2(bend,26)});
      put('knee',brass,{x,y:46,z:bend});
      put('thigh','walnut',{x,y:46,z:bend,roll:-Math.atan2(bend,30),size:[1,1+lift/45,1]});
    }
    put('chest','walnut',{y:lift*.54});
    put('folds','leather',{y:82,size:[1+.04*air,h,.91+.08*air]},hide);
    put('board','walnut',{y,tip:.04*rock});
    put('ballast','brassTarnished',{y:y+1.3,tip:.12*rock,size:[1,.52+t.v('WEIGHT')*.008,1]});
    for(const x of [-16,16]) put('spring','springSteel',{x,y:y+1.4,size:[1,Math.max(1,128-y),1]});
    put('pivot',brass,{x:-6,y:88,z:11.5,roll:T/4,size:.86});
    put('flap','leather',{x:-9,y:88,z:12,roll:breath*1.4,size:.82},welt);
    if(lost&2) {
      put('split','dark',{x:4,y:82+h*.5,z:11.7,tip:-.38});
      put('flap','leather',{x:4,y:82+h*.5,z:11.9,tip:1.05,turn:.7+air*.35},hide);
    }
    link(0,y,0,y+3,6,13);
    put('drum','walnut',{turn}); put('rims',brass,{turn});
    const tracks = [-8,-4,0,4,8], heights = tracks.map(()=>0);
    for(const [step,high] of t.pins) {
      const a=turn-t.rim.sign*step*T/32, x=9.3*Math.cos(a), z=9.3*Math.sin(a);
      put('peg','enamel',{x,z,y:142,size:[1,.2+.01*high,1]},'blue');
      if(z<0) tracks.forEach((X,i)=>{ heights[i]=Math.max(heights[i],unit(1-Math.abs(X-x))*.016*high); });
    }
    const follower = (i,X,Y) => {
      const x=tracks[i], z=-Math.sqrt(9.3**2-x*x), top=149+heights[i];
      link(x,142.4+heights[i],x,top,z,-5);
      const [u,v] = head(X,Y,-4);
      link(x,top,u,v,-5,-4);
      put('hub',brass,{x,y:top,z:-5,roll:T/4});
    };
    follower(0,origin-1,169); follower(1,origin+.4*length,165);
    follower(2,branch,180); follower(3,12,jaw); follower(4,19,169);
    const glance = t.more(51) ? (t.more(51)-128)/630 : 0;
    P.in({x:lean,y:169+lift,tip,turn:glance},()=>P.in({y:-169},()=>{
      put('frame',brass); put('supply','brassTarnished');
      put('pivot',brass,{x:-19,y:151,z:2,roll:T/4,tip:cam});
      link(-19+2.65*Math.cos(cam),151+2.65*Math.sin(cam),origin-2,169,2.5,0);
      link(-23,169,origin,169,-2,0);
      put('cuff',brass,{x:origin-1.4,y:169,tip:-T/4,size:[1.42,1,1.36]});
      put('reed','springSteel',{x:origin-2.3,y:169,z:3,tip:t.loud*.21});
      if(t.loud) put('reed','lamp',{x:origin-2.3,y:169.4,z:3.4,glow:t.loud,tip:t.loud*.21,size:[1,.5,.85]},'sound');
      put('nose',brass,{x:branch});
      if(!(lost&4)) put('flap','redFelt',{x:branch-2,y:180,z:2,tip:2*(t.told[3]||0)},welt);
      for(const x of [11,18]) {
        put('pivot','brassTarnished',{x,y:185,z:1,roll:T/4,size:.85});
        put('bulb','lamp',{x,y:185,z:1.4,roll:T/4,glow:.45+.35*air,size:[1,.72,1-.94*breath]},'cream');
      }
      const dx=length/44;
      for(let j=0;j<44;j++) {
        const x=origin+(j+.5)*dx, radius=r(j), Y=mid(j);
        const crushed=(lost&8) && j>=27 && j<=30, crease=[.77,.97,1,.84][j%4];
        const depth=4.4+radius*.48;
        put('lining','leather',{x,y:Y,z:-1.5,tip:-T/4,size:[radius+.4,dx*1.3,depth*.65]},[.044,.008,.005]);
        for(const side of [-1,1]) {
          const thick=crease*(2.15+.085*radius), tongue=side<0&&j>=18&&j<40;
          if(tongue && !crushed) {
            // One continuous, lighter welt along the tongue's free edge.
            const next=mid(j+1)-r(j+1), floor=Y-radius;
            put('tongue','leather',{x:x+dx/2,y:(next+floor)/2-.92,z:3.1,tip:Math.atan2(-dx,next-floor),
              size:[.94,Math.hypot(dx,next-floor)*1.3,1.45]},[.68,.215,.08]);
          }
          put('fold',crushed?'brassTarnished':'leather',{x,y:Y+side*(radius+thick),tip:-T/4,
            size:[thick,dx*1.54,depth*crease]},crushed ? null : tongue ? [.4,.052,.018] : hide);
        }
      }
      if(t.more(49)) put('split','dark',{x:origin+length*t.more(50)/255,y:174,z:4,tip:-.4,size:.6});
      const chin=mid(43), span=1.2-.52*round;
      if(!(lost&1)) {
        put('jaw','walnut',{x:12,y:jaw,tip:-.045*drop});
        link(4,jaw,4,mid(28)-r(28),0);
        link(18,jaw,19,chin-mouth,2);
      }
      // Two padded lips turn out towards the listener. The last aperture
      // closes flush, with the lower half carried away by the jaw.
      P.in({x:19+1.7*round,y:chin,z:2,turn:-.73},()=>{
        if(mouth<.4) {
          for(const side of lost&1 ? [1] : [1,-1]) put('closed','leather',{y:side*1.26,z:1},hide);
          return;
        }
        const size=[span,Math.max(.36,(mouth+1.7)/5),1.44];
        put('lining','leather',{roll:T/4,size:[6.7*span,2,mouth+2]},[.025,.003,.002]);
        for(const side of lost&1 ? [1] : [1,-1]) {
          const o={tip:side<0 ? T/2 : 0,size};
          put('lip','leather',o,hide); put('felt','redFelt',o,welt);
        }
      });
      if(t.v('LAMP')) {
        put('neck',brass); put('shade','brassTarnished',{x:-7,y:192,z:-5});
        put('bulb','lamp',{x:-7,y:191,z:-5,glow:.8},'cream'); P.light(-7,190,-4,51,'cream',.52);
      }
    }));
    const joints = {JAW:[18,jaw,7],BACK:[origin+.4*length,mid(18)-r(18),0],TIP:[15,mid(38)-r(38),0],
      LIPS:[21,mid(43)+mouth,3],NOSE:[branch,180,2],SIZE:[origin-2,169,0],HEARS:[-24,169,-1],VOWEL:[branch,174,-2]};
    for(const {dial,at:[x,Y,z]} of grips(t)) {
      if(joints[dial]) {
        const [X,H,Z]=head(...joints[dial]);
        link(x,Y,X,H,z,Z);
      }
      if(dial==='CRANK') { link(9,139,x,Y,6,z); put('hub',brass,{x:9,y:139,z:6,roll:T/4}); }
      if(dial==='LAMP') link(x,Y,-15,134,z,0);
      if(dial==='WEAR') link(x,Y,-15,132,z,10);
      put('cap','enamel',{x,y:Y,z,roll:T/4,size:t.taken===dial?1.24:1},t.taken===dial?[.2,.62,1]:'blue');
    }
  }
});
})();
