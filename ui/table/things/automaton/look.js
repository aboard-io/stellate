// cm, y up. The speaking tube runs along x. Each hoop is a sample of the engine's
// area function, encoded as 64 times the square root of the area in cm².
(function () {
'use strict';
const T = Math.PI * 2, brass = 'brassLacquered';
function grips(t) {
  const lost = t.told[6] | 0, pos = (i, d) => t.told[i] ?? t.v(d) * .01;
  // Let the two large vowel levers follow the throat even when the drum is playing it.
  const room = j => t.more(0) ? t.more(j)/64-1 : 0;
  const crank = .44*t.v('CRANK')-.8;
  return [
    { dial:'BACK', at:[-5 + 2*(t.told[8] ?? t.v('BACK'))-room(23),152,6], by:[10,0,0] },
    { dial:'TIP', at:[7.5,164+3*pos(9,'TIP'),5], by:[0,8,0] },
    { dial:'LIPS', at:[14,161-3*pos(10,'LIPS'),4], by:[0,-8,0] },
    { dial:'VOWEL', at:[-11,163,5], tap:true },
    { dial:'CRANK', at:[9+4*Math.cos(crank),139+4*Math.sin(crank),8], by:[0,15,0] },
    { dial:'WEIGHT', at:[0,94+25*(t.told[2] ?? 1),13], by:[0,-24,0] },
    { dial:'LAMP', at:[-13,136,7], tap:true },
    ...(lost & 1 ? [] : [{ dial:'JAW', at:[9,152-3*(t.told[7] ?? t.v('JAW'))-room(33),6], by:[0,-10,0] }]),
    ...(lost & 4 ? [] : [{ dial:'NOSE', at:[-3,168+5*pos(3,'NOSE'),4], by:[0,8,0] }]),
  ];
}
S88TableLook('automaton', {
  front:true, ends:{out:[[12,158,0]], wheel:[0,11,0,3]}, ring:()=>[9.3,143], drum:4, grips,
  shapes(K) {
    const {lathe,at,box,tube,join,mul,turn} = K;
    const pair = f => [-1,1].flatMap(f), round = (n,f) => Array.from({length:n},(_,i)=>f(i*T/n,i));
    const leg = lathe([[3.8,20],[4.2,22],[4.2,25],[2.5,26],[2,42],[3.2,45],[3.2,48],[2,50],[3.4,70],[4,72],[4,76]],24);
    const wood = [[lathe([[.01,-2],[16,-2],[17,-1],[17,1],[16,2],[.01,2]],48),at(0,3,0)], [box(26,3,22,.5),at(0,76.5,0)],
      [box(34,4,28,.7),at(0,80,0)],[box(37,4,30,.7),at(0,132,0)],
      ...pair(s=>[[leg,at(s*8,0,0)],[box(10,3,18,.7),at(s*8,21.5,1)]])];
    const metal = [[lathe([[.01,-.5],[16.5,-.5],[16.5,.5],[.01,.5]],48),at(0,.5,0)],[lathe([[.01,-.5],[16.5,-.5],[16.5,.5],[.01,.5]],48),at(0,5.5,0)],
      [lathe([[2,6],[2,9],[3,10],[3,12],[2,13],[2,20]],32)],
      [lathe([[.8,20],[.8,75]],16)],
      ...pair(s=>[[lathe([[3.1,44],[3.6,45],[3.6,48],[3.1,49]],24),at(8*s)],
        [lathe([[1.4,24],[1.4,76]],12),at(s*8,0,-6)],
        [lathe([[2,81],[2,85],[1,86],[1,125],[2,126],[2,131]],20),at(16*s,0,0)],
        [tube([[s*16,83,0],[s*17,85,8],[s*17,104,12],[s*17,128,10],[s*16,131,0]],.78,12)],
        [lathe([[1.3,133],[1.3,135],[.6,136],[.6,154],[1,155],[1,156]],16),at(s*12,0,-4)]])];
    const folds = [[10,0], ...Array.from({length:21},(_,i)=>[i%2 ? 10.8 : 13,i/20])];
    const spring = tube(Array.from({length:161},(_,i)=>[1.35*Math.cos(i*T/16),i/160,1.35*Math.sin(i*T/16)]),.13,7);
    const peg = lathe([[.24,0],[.24,.9],[.36,1],[.36,1.4],[.01,1.5]],10);
    const cap = lathe([[.3,-1],[1,-.8],[1.22,-.45],[1.22,.45],[1,.8],[.01,.8]],20);
    const frame = [[tube([[-13,134,-6],[-13,160,-6],[-13,166,-6],[-11,170,-6],[-6,172,-6],[7,172,-6],[11,170,-6],[13,166,-6],[13,135,-6]],.6,14)],
      [tube([[-7,142,0],[-7,150,0],[-6,154,0],[-6,158,0]],1.3,20)],
      [tube([[-12,156,-4],[-12,158,-4],[12,158,-4],[12,156,-4]],.42,12)],
      [tube([[12,158,-4],[12,158,0]],.36,12)],
      [tube([[-13,136,-5],[-13,136,7]],.45,10)]];
    return {
      wood:join(...wood), metal:join(...metal), frame:join(...frame), gear:K.gear(32,32*3.6/T,14,16),
      folds:lathe(folds,48), spring, board:box(30,2.6,26,.4), ballast:lathe([[.01,0],[7,0],[7,1],[6,2],[6,4],[5,5],[.01,5]],36),
      drum:lathe([[.01,134],[10.5,134],[10.8,135],[10.8,141],[10.5,142],[.01,142]],48),
      rims:join(...[134.5,140.7].map(y=>[lathe([[10.5,y],[11,y],[11,y+.85],[10.5,y+.85]],48)]),
        ...round(32,a=>[lathe([[.45,142],[.45,142.2],[.01,142.2]],10),mul(turn(a),at(9.3))])),
      peg, cap, rod:lathe([[.19,0],[.19,1]],10), hub:lathe([[.01,-.35],[.65,-.35],[.65,.35],[.01,.35]],16),
      jaw:join([box(10,.65,3,.24),at(7,0,0)],[box(1.2,1.2,6,.28),at(9,0,3)]),
      reed:box(3.8,.22,1.65,.08), pivot:lathe([[.01,-.38],[2.8,-.38],[3,-.2],[3,.2],[2.8,.38],[.01,.38]],32),
      ring:lathe([[.84,-.5],[1,-.4],[1,.4],[.84,.5],[.84,-.5]],18),
      outlet:lathe([[.94,-.4],[1.12,-.4],[1.2,.4],[.95,.4],[.94,-.4]],28),
      nose:tube([[0,158,0],[0,162,0],[1,164,0],[3,166,0],[8,166,0]],.88,16),
      flap:box(3,.32,3,.12), split:box(.54,8,.6,.11),
      neck:tube([[-13,134,-5],[-15,147,-5],[-15,165,-5],[-14,171,-5],[-11,174,-5],[-6,176,-5],[-3,176,-5]],.48,14),
      shade:lathe([[4,0],[4,.6],[1.3,3.6],[1,4],[.01,4]],32), bulb:lathe([[.01,0],[1.3,.5],[1.8,1.3],[1.6,2],[.01,3]],24),
    };
  },
  loose(P,{r,rolled}) {
    if (r > 2) P.in({tip:rolled,roll:.35},()=>P.part('jaw','walnut',null,{x:-7}));
    else P.part('flap','redFelt',null,{roll:rolled});
  },
  draw(P,t) {
    const lost = t.told[6]|0, lung = t.told[2] ?? 1, h = 9+25*lung, y = 82+h;
    const put = (name,mat,o={},col=null)=>P.part(name,mat,col,o);
    const link = (x,y,X,Y,z=3,Z=z) => put('rod',brass,{x,y,z,tip:Math.atan2(x-X,Y-y),
      roll:Math.atan2(Z-z,Math.hypot(X-x,Y-y)),size:[1,Math.hypot(X-x,Y-y,Z-z),1]});
    put('wood','walnut'); put('metal',brass); put('frame',brass);
    put('gear','brassTarnished',{turn:t.rim.teeth+t.rim.at*t.rim.sign*T/32});
    put('folds','leather',{y:82,size:[1,h,.91]},[.29,.06,.042]);
    put('board','walnut',{y}); put('ballast','brassTarnished',{y:y+1.3,size:[1,.52+t.v('WEIGHT')*.008,1]});
    for(const x of [-16,16]) put('spring','springSteel',{x,y:y+1.4,size:[1,Math.max(1,128-y),1]});
    if(lost&2) put('split','dark',{y:82+h*.5,z:11.7,tip:-.38});
    link(0,y,0,y+2,13,6);
    put('drum','walnut'); put('rims',brass,{turn:t.rim.sign*(t.told[4]||0)*T/32});
    for(const [step,high] of t.pins) {
      const a=t.rim.sign*((t.told[4]||0)-step)*T/32;
      put('peg','enamel',{x:9.3*Math.cos(a),z:9.3*Math.sin(a),y:142,size:[1,.2+.01*high,1]},[.035,.26,.82]);
    }
    put('pivot',brass,{x:-10,y:154,z:1,roll:T/4,tip:(t.told[5]||48)*.13,size:[1,.76,1]});

    const length=t.v('SIZE'), dx=length/44, origin=12-length;
    const branch = origin+length*.55, cam = (t.told[5]||48)*.13;
    const follower = (x,X,Y) => {
      const z=-Math.sqrt(9.3**2-x*x);
      link(x,143,x,155,z,-4); link(x,155,X,Y,-4,0);
      put('hub',brass,{x,y:155,z:-4,roll:T/4});
    };
    follower(-8,origin-1,158); follower(-4,origin+.4*length,158);
    follower(0,branch,158); follower(5,10,158); follower(8,12,158);
    link(-10,154,-10,154,1,-4);
    link(-10+2*Math.cos(cam),154+2*Math.sin(cam),origin-1,158,1.5,0);
    link(-6,158,origin-1,158,0);
    put('reed','springSteel',{x:origin-1.5,y:158,z:0,tip:t.loud*.09});
    for(let j=0;j<44;j++) {
      const r = Math.max(.04,t.more(0) ? t.more(j)/64/Math.sqrt(Math.PI) : .86)/.84;
      put('ring',j%4===0?brass:'leather',{x:origin+(j+.5)*dx,y:158,tip:-T/4,size:[r,dx*1.04,r]});
      if(j===43) put('outlet',brass,{x:12,y:158,tip:-T/4,size:[r,.65,r]});
    }
    put('nose',brass,{x:branch});
    if(!(lost&4)) put('flap','redFelt',{x:branch,y:161,tip:1.9*(t.told[3]||0)});
    if(t.loud) put('reed','lamp',{x:origin-1.5,y:158.2,glow:t.loud,size:[1,.5,.8]},'sound');

    for(const {dial,at:[x,y,z]} of grips(t)) {
      if(dial==='JAW') { put('jaw','walnut',{y}); link(4,y,4,158,0); }
      if(dial==='CRANK') { link(9,139,x,y,6,z); put('hub',brass,{x:9,y:139,z:6,roll:T/4}); }
      if(dial==='BACK') link(x,y,origin+length*.4,158,z,0);
      if(dial==='TIP'||dial==='LIPS') link(x,y,dial==='TIP'?12-length*.11:12,158,z,0);
      if(dial==='NOSE') link(x,y,branch,161,z,0);
      if(dial==='VOWEL') link(x,y,-10,154,z,1);
      put('cap','enamel',{x,y,z,roll:T/4,size:t.taken===dial?1.24:1},t.taken===dial?[.2,.62,1]:[.035,.26,.82]);
    }
    if(t.v('LAMP')) {
      put('neck',brass); put('shade','brassTarnished',{x:-3,y:172,z:-5});
      put('bulb','lamp',{x:-3,y:171,z:-5,glow:.8},'cream'); P.light(-3,170,-5,45,'cream',.9);
    }
  }
});
})();
