// Jointed singers. Coordinates in cm, +x to the audience. Build a carving only
// when that voice and viewing distance are first seen. Nothing is skinned per frame.
(function (root) {
'use strict';
const { sin, cos, PI, max, min } = Math;
/** @type {TableRgb} */
const gold = [.77,.43,.11];
/** @type {TableRgb} */
const linen = [.91,.81,.61];
/** @type {TableRgb} */
const ink = [.016,.009,.012];
// Head pivot, shoulder half-width, jaw width, free wrist height, coat, facing, wood, hair.
// In S88.SINGERS order. The Alto on the shelf uses the Contralto card.
/** @typedef {readonly [number, number, number, number, TableRgb, TableRgb, TableRgb, TableRgb]} FigureSpec */
/** @type {readonly FigureSpec[]} */
const people = [
  [154,18,.93,128, [.32,.026,.066],[.65,.16,.12],[.74,.42,.22],[.045,.016,.012]],
  [159,19,.99,120, [.085,.095,.28],[.29,.29,.58],[.43,.17,.068],[.023,.012,.018]],
  [152,21,1.04,113,[.055,.19,.14],[.27,.42,.18],[.67,.32,.13],[.37,.25,.17]],
  [161,19,.94,132, [.014,.17,.21],[.025,.36,.36],[.69,.355,.17],[.21,.053,.018]],
  [157,22,1.04,117,[.21,.044,.025],[.46,.16,.06],[.36,.137,.05],[.021,.012,.01]],
  [165,24,1.12,110,[.027,.046,.097],[.16,.21,.32],[.54,.243,.095],[.48,.43,.35]],
];
/** @param {number} id @returns {FigureSpec} */
const personOf = id => people[id] ?? people[0] ?? [154,18,.93,128, [.32,.026,.066],[.65,.16,.12],[.74,.42,.22],[.045,.016,.012]];
const chorus = [2,3,0];
const both = [-1,1];
/** @type {Record<string, Record<string, RoomMeshData>>} */
const cache = {};
/** @param {StandShapeKit} K @param {number} id @param {boolean} far @returns {Record<string, RoomMeshData>} */
function carve(K, id, far) {
  const { at, mul, size, tip, roll, turn, join, tube } = K;
  const [h,w,j,high] = personOf(id), skirt = id === 0 || id === 2;
  /** @type {Record<string, Array<[RoomMeshData, TableMat4?]>>} */
  const parts = {};
  /** @param {string} key @param {RoomMeshData} shape @param {TableMat4} [M] */
  const put = (key,shape,M) => (parts[key] ||= []).push(M ? [shape,M] : [shape]);
  /** @param {number} x @param {number} y @param {number} z @param {number} [a] @param {number} [b] @param {number} [c] */
  const pose = (x,y,z,a=0,b=0,c=0) => mul(at(x,y,z),mul(turn(a),mul(tip(b),roll(c))));
  // Smooth through the stations of a carving. Rows run from foot to crown,
  // [height, fore-aft radius, lateral radius, centre x, centre z].
  /** @param {ReadonlyArray<readonly [number, number, number, number?, number?]>} rows @param {number} [sides] @param {(p: TableVec3, a: number, k: number) => void} [cut] @returns {RoomMeshData} */
  function loft(rows, sides=16, cut) {
    const n = far ? max(6, Math.round(sides*.5)) : sides;
    /** @type {number[]} */
    const v = [];
    /** @type {number[]} */
    const i = [];
    for (const [k,[y,rx,rz,x=0,z=0]] of rows.entries()) {
      for (let l=0;l<n;l++) {
        const a = l*2*PI/n;
        /** @type {TableVec3} */
        const p = [x+rx*cos(a), y, z+rz*sin(a)];
        if (cut) cut(p,a,k);
        v.push(...p,0,0,0,l/n,k);
        if (k) {
          const b = (k-1)*n+l, c = (k-1)*n+(l+1)%n;
          i.push(b,b+n,c,c,b+n,c+n);
        }
      }
    }
    for (let k=0;k<i.length;k+=3) {
      const a=(i[k]??0)*8,b=(i[k+1]??0)*8,c=(i[k+2]??0)*8;
      for (let d=0;d<3;d++) {
        const u=(d+1)%3,t=(d+2)%3;
        const q=((v[b+u]??0)-(v[a+u]??0))*((v[c+t]??0)-(v[a+t]??0))-((v[b+t]??0)-(v[a+t]??0))*((v[c+u]??0)-(v[a+u]??0));
        for (const base of [a,b,c]) v[base+3+d]=(v[base+3+d]??0)+q;
      }
    }
    for (let k=3;k<v.length;k+=8) {
      const len=Math.hypot(v[k]??0,v[k+1]??0,v[k+2]??0)||1;
      for (let d=0;d<3;d++) v[k+d]=(v[k+d]??0)/len;
    }
    return {v,i};
  }
  const bead = loft([[-1,.01,.01],[-.71,.71,.71],[0,1,1],[.71,.71,.71],[1,.01,.01]],10);
  /** @param {string} key @param {TableMat4} M @param {number} x @param {number} y @param {number} z */
  const oval = (key,M,x,y,z) => put(key,bead,mul(M,size(x,y,z)));
  /** @param {string} key @param {ReadonlyArray<readonly [number, number, number]>} path @param {number} r @param {number} [n] */
  const line = (key,path,r,n=6) => put(key,tube(path,r,far?4:n));
  /** @param {string} key @param {TableMat4} M @param {number} x @param {number} y @param {number} z */
  const box = (key,M,x,y,z) => put(key,K.box(x,y,z,min(.14,y*.35)),M);

  // Boot lasts, tapered trousers and fluted hems.
  const depth = w*.58;
  for (const s of both) {
    const foot = pose(s*1.35,0,s*10,s*.17);
    put('shoes',loft([[0,.1,.1,4],[0,12.8,5.4,4],[2,13,5.5,4],[5,12,5.2,4],
      [6.5,9,5,2],[10,6,4.8,-1],[15,5,4,-1]]),foot);
    if (!far) put('welt',loft([[1,13.1,5.6,4],[1.6,13.2,5.6,4]]),foot);
    put('legs',loft([[9,5,4],[10,6.9,6],[14,6.4,5.8],[43,6.8,6.5,.7],
      [49,7.4,6.7,1],[76,8.2,7.3,-s,-s*2.3],[90,7.5,7,-s,-s*3]],12),at(s*1.35,0,s*10));
  }
  const hem = skirt ? (id===0?16:31) : id===1?55:id===5?63:78;
  /** @param {TableVec3} p @param {number} a @param {number} k */
  const folds = (p,a,k) => {
    const fluting = 1+(k<4 ? .048 : .01)*cos(12*a+.024*p[1]);
    p[0]*=fluting; p[2]*=fluting;
    if (id===3 && k<3) p[1]-=19*max(0,-cos(a));
  };
  const r = skirt?25:20;
  put('tails',loft([[hem,.1,.1],[hem,r*.64,r],[hem+3,r*.63,r],
    [84,13,19],[93,11.4,17],[101,10,15]],far?20:36,folds));
  put('welt',loft([[hem+2,r*.65,r+.3],[hem+2.85,r*.65,r+.3]],far?20:36,folds));
  const shoulder=h-24;
  put('coat',loft([[91,10,16],[94,11,17],[103,depth*.93,w*.82],
    [shoulder-11,depth+1,w,1],[shoulder-3,depth,w+1],[shoulder+2,9,w],[shoulder+5,6,8],[shoulder+6,5,5]],24));
  put('neck',loft([[shoulder,7,6],[h-15,5.3,5.2],[h-6,6,6]]));
  // Contrasting inset bib, wrap collar and brass closures.
  put('bib',loft([[104,1,.1,depth],[shoulder-10,2,6,depth+1],
    [shoulder,2.8,9,depth-2],[shoulder+4,3,7,5],[shoulder+6,1,5,4]]));
  put('collar',loft([[shoulder+2,8,9],[shoulder+5,7,8],[h-15,6.5,6.4],[h-15,5,5]]));
  for (const s of both) {
    put('fold',loft([[100,1,.4,depth-.6,0],[shoulder-14,2.2,3,depth+.6,s*6],
      [shoulder-6,2,4,depth-.7,s*9],[shoulder+1,2,3,8,s*10],[shoulder+5,2,2,3,s*8]],10));
    if (!far) line('trim',[[depth+.45,101,0],[depth+2.45,shoulder-14,s*6],
      [depth+1.2,shoulder-6,s*9],[9.7,shoulder+1,s*10],[4,shoulder+5,s*8]],.28);
    if (id===5 || id===1) put('collar',loft([[-.3,1,1],[3,1.6,2],[5.7,1.4,2.7],[6,1,2.3]],10),
      pose(depth+2.1,shoulder-2,0,0,0,s*1.54));
  }
  oval('trim',at(depth+(id===5||id===1?3.3:.8),shoulder-2,0),1.95,2,1.7);
  for (let k=0;k<3;k++) oval('trim',at(11.3+k*(depth-10)/3,95+k*4,0),1,1,1);

  if (skirt || id===1) {
    put('fold',loft([[94,11.3,17.6],[97,11.8,17.6],[100,11.9,17.4]],24));
    oval('trim',at(11.8,97,0),1,3,3.2);
  }
  if (id===2 || id===0) for (const s of both) {
    line('fold',[[9,shoulder+1,s*7],[6,shoulder+2,s*14],[2,shoulder+1,s*w],
      [-4,shoulder,s*(w-2)],[-8,shoulder-1,s*10],[-10,shoulder-1,0]],2.6,8);
  }
  // Sleeves shaped over two wooden arms. The right palm is turned up, the
  // left cups the spine of a small open part book.
  for (const s of both) {
    /** @type {TableVec3} */
    const wrist = s<0 ? [24,high,-w-6] : [22,107,15];
    /** @type {TableVec3} */
    const elbow = [3,shoulder-28,s*(w+4)];
    const [x,y,z]=wrist, [a,b,c]=elbow;
    put('coat',loft([[b-5,1,1,a,c],[b-3,5,5,a,c],[b+4,6,6,a,c],
      [shoulder-8,7.3,7,0,s*w],[shoulder-2,7.5,7.1,0,s*w],
      [shoulder+2,5,5,0,s*(w-1)],[shoulder+3,1,1,0,s*(w-2)]],12));
    const length=Math.hypot(x-a,y-b,z-c);
    const arm = pose(a,b,c,Math.atan2(z-c,x-a),-Math.acos((y-b)/length));
    put('coat',loft([[-4,1,1],[0,6,6],[7,6.6,6.6],[length-4,4.8,4.8],[length-3,4,4]],12),arm);
    put('bib',loft([[length-4,4.5,4.5],[length-1,4.4,4.4],[length,3,3]],12),arm);
    put('trim',loft([[length-6,5.25,5.25],[length-5,5.18,5.18]],12),arm);
    const hand=s<0?'hand':'hold';
    oval(hand,at(),3.5,3.4,3.4);
    oval(hand,at(4,0,0),5.8,2,4.4);
    if (!far) {
      for(let k=0;k<4;k++) {
        const u=k-1.5, end=14.6-u*u*.88;
        line(hand,[[6,0,u*1.78],[10,.6,u*2.15],[end,1.6+.42*u,u*2.35]],.89);
        oval(hand,at(end,1.6+.42*u,u*2.35),.86,.86,.86);
      }
      line(hand,[[2,0,-s*2],[5,1,-s*4.5],[8,3.7,-s*5]],1.3);
    } else oval(hand,pose(10,1,0,0,.22),5,1.55,4);
  }
  // The printed lines are flat ink on a page.
  const rule = { v:[-.06,0,-6,0,1,0,0,0, -.06,0,6,0,1,0,1,0,
    .06,0,-6,0,1,0,0,1, .06,0,6,0,1,0,1,1], i:[0,1,2,2,1,3] };
  for (const s of both) {
    const side = roll(-s*.29);
    box('cover',mul(side,at(0,0,s*8)),21,.76,16.1);
    box('pages',mul(side,at(0,.91,s*7.7)),20,1.15,15.4);
    if (!far) {
      box('edging',mul(side,at(0,-.41,s*14.7)),18,.08,.24);
      for(const end of both) box('edging',mul(side,at(end*9,-.41,s*7.8)),.25,.08,14);
      if(s<0) for(const t of both) put('edging',tube([[-2,0,0],[0,0,1.8*t],[2,0,0]],.24,6),mul(side,at(1,-.43,s*7.8)));
      for (let b=-6;b<=6;b+=6) for(let k=-2;k<=2;k++)
        put('staves',rule,mul(side,at(b+k*.45,1.52,s*7.6)));
    }
  }
  put('edging',tube([[-10.5,0,0],[10.5,0,0]],.74,8));

  // A cheek and brow cut from one block. Flatten the mouth bed and scoop
  // the sockets. The chin slides behind the lip rim when the jaw closes.
  put('face',loft([[-10,5,5*j,3],[-8,7.8,7.3*j,1.9],[-5,9.4,8.9*j,.7],
    [-2,10.6,9.65*j,0],[.4,10.15,9.8*j,-.3],[3,10.9,9.9*j,-.45],
    [7,10.4,9.4*j,-.75],[11,8.5,8*j,-1],[13,5,5,-1],[14,.1,.1,-1]],32,
    (p,a,k)=>{if(k<4 && cos(a)>.72) p[0]+=1.5*(1-cos(a));}));
  put('chin',loft([[-12.8,.1,.1,5],[-12,4,4.6*j,4.8],[-10.3,6,6.4*j,3.8],
    [-8,7,7.7*j,2.8],[-5.5,6.7,7.6*j,2.4],[-3,4,6,1]],20));
  put('face',loft([[-4,.3,.5,10],[-3.1,1.7,1.72,11.1],[-2.2,2.2,1.4,11.4],
    [.7,1.8,1.04,9.8],[3.3,1,1,9.45]],12));
  for(const s of both) {
    oval('face',at(-.9,-1,s*9.55*j),2,3.25,1.6);
    oval('pins',at(-.8,-1.3,s*(9.55*j+1.25)),1.15,1.15,.54);
    const eye=pose(9.14,0,s*4.1*j,s*.42);
    oval('eyes',eye,.57,.89,2.12);
    oval('iris',mul(eye,at(.46,.02,0)),.32,.86,.82);
    /** @param {number} y @param {number} rise @param {number} length @param {number} r @param {string} key */
    const arch=(y,rise,length,r,key) => line(key,Array.from({length:7},(_,k)=>{
      const u=k/3-1;
      return [9.14+.53-length*u*.43-.19*u*u,y+rise*(1-u*u)-.2*u,s*(4.1*j+length*u)];
    }),r);
    arch(.09,.71,2.24,.24,'lashes');
    arch(2.38,.95,2.55,id===5 ? .48 : .36,'brows');
    if (!far) oval('dark',at(12,-3.24,s*.86),.39,.19,.375);
  }
  // Fluted hair, cut diagonally back from the temple towards the nape.
  const bob=id===2||id===1, crop=id===5||id===4;
  put('hair',loft([[-6,8,8*j,-2],[-5,10.3,10.25*j,-1.6],[2,11.4,10.7*j,-1],
    [8,11.6,10.4*j,-1],[12,9,8.5,-1],[14.5,5,5,-1],[15.1,.1,.1,-1]],36,(p,a,k)=>{
      const front=max(0,cos(a)), wave=sin(12*a+.24*p[1]);
      if(k<4) p[1]+=([12,12,7,3][k]??0)*front**2+(id===5?2:1)*front+sin(a)*front*3;
      if(bob && k<3) {p[1]-=(1-front)*([7,6,2][k]??0);p[2]*=1.1;}
      if(crop && k<4) p[1]-=.4;
      p[0]+=.31*wave*cos(a);p[2]+=.31*wave*sin(a);
    }));
  if (id===0) {
    oval('hair',at(-10,10,0),6.5,6.5,6.5);
    put('pins',loft([[-1,6,6],[.5,6,6]],18),pose(-7,8,0,0,.87));
  }
  if (id===3 || id===1) for(let k=0;k<4;k++)
    oval('hair',pose(6-k*2.6,10.5+k*.82,-2+k*.5,.32,.18,.19),5.8,3.6,8);
  if (id===4) for(let k=0;k<9;k++)
    oval('hair',at(7*cos(k*PI/4.5),10,7*sin(k*PI/4.5)),4.2,4.7,4.2);
  if (id===5) put('beard',loft([[-16,.1,.1,4],[-14,6.2,6,4],[-11,8,9,2.7],
    [-7,9.6,10.4,.9],[-4,10.4,11,.3],[-3,9,10]],26,(p,a,k)=>{
      p[1]+=k*(.5-1.55*max(0,cos(a))**5);
      p[0]+=.32*cos(13*a);
      if(k>=3) p[0]-=max(0,cos(a))**4*(k-2)*.9;
    }));
  // Unit mouth in a plane normal to the nose. The rim returns into the
  // dark lining. Separate inlays slide over it with the tongue and jaw.
  /** @param {TableVec3} p @param {number} a */
  const corners = (p,a) => {
    // Sweep the corners back into the cheeks. Ease the upper lip
    // down a little at the centre of the bow.
    if (Math.abs(p[0])+Math.abs(p[2]) < .01) return;
    p[1] -= .27*sin(a)**2;
    p[0] += .13*max(0,-cos(a))**32 - .075*sin(a)**4;
  };
  put('lip',loft([[-1,1.12,1.1],[-.23,1.29,1.21],[.12,1.13,1.12],
    [.09,1,1],[0,.94,.94]],32,corners),tip(-PI/2));
  put('mouth',loft([[-.4,.99,.99],[0,1,1],[.01,.001,.001]],32,corners),tip(-PI/2));
  oval('inlay',at(),1,1,1);
  return Object.fromEntries(Object.entries(parts).map(([key,list])=>[key,join(...list)]));
}

/** @param {StandDrawPen} P @param {StandThingArg} t @param {number} id @param {StandTransformOpts} place */
function player(P,t,id,place) {
  const [h,w,,high,coat,fold,wood,hair]=personOf(id);
  const a=t.told, broken=(a[6]??0)|0, far=t.px<.89;
  const prefix=id+(far?'f':'n'); // shared with more() below
  /** @param {string} key @param {string} material @param {TableRgb} colour @param {StandTransformOpts} [o] */
  const part=(key,material,colour,o)=>P.part(prefix+key,material,colour,o);
  const lips=a[1]||0, tongue=a[2]||0, nose=a[3]||0;
  const jaw=t.taken==='LEVEL' ? t.at('LEVEL')/100 : (a[0]||0)*min(1,max(0,(1-lips)*4));
  // A free-running, slot-dependent beat. Gate it with eased air so it
  // tails off through rests and can't keep a stopped room moving.
  const breath=t.still || !a.length ? 0 : t.eased(4);
  const live=min(1,max(0,(breath-.001)*4));
  const time=t.secs+(t.slot||0)*2.617+id*1.71;
  const sway=live*(.58*t.eased(11)+.42*sin(2.1*time));
  const lift=breath*(broken&1 ? .64 : 3.3);
  const nod=live*(.045*sin(1.43*time)+.034*sin(3.27*time));
  const yaw=broken&8 ? (t.still?1.35:a[7]||1.35) : live*(t.eased(7)+.1*sin(1.09*time));
  const blink=live*max(0,1-16*Math.abs(sin(.86*time+.35*sin(time*1.21))));
  const eyeOpen=1-.96*blink;
  P.in(place,()=>{
    part('shoes','leather',ink);
    part('legs','yarn',[.042,.036,.047]);
    part('tails','yarn',coat);
    part('welt','brassLacquered',gold);
    P.in({y:lift,z:-2*sway,roll:.022*sway},()=>{
      part('coat','yarn',coat,{size:[1+breath*.06,1,1]});
      part('neck','maple',wood);
      part('bib','yarn',linen);
      part('fold','yarn',fold,{x:breath*.85,roll:broken&2 ? .064 : 0});
      part('trim','brassLacquered',gold,{x:breath*.85});
      part('collar','yarn',fold);
      part('hold','maple',wood,{x:22,y:107,z:15,tip:.68,turn:-.27});
      part('hand','maple',wood,{x:24,y:high,z:-w-6,tip:(high>120 ? .83 : .26)+nod*3,turn:(id===5?-.22:.24),roll:.36+sway*.2});
      P.in({x:28,y:115,z:11,tip:.89+nod*.35},()=>{
        part('cover','leather',[.065,.019,.013]);
        part('pages','paper',linen);
        part('edging','brassLacquered',gold);
        if (!far) part('staves','paper',ink);
      });
      P.in({x:1,y:h,tip:.145+nod,turn:yaw,roll:.05*sway},()=>{
        part('face','maple',wood);
        const hinge={y:-2.9*jaw,x:-.5*jaw};
        if(id!==5) part('chin','maple',wood,hinge);
        if(id===5) part('beard','beech',hair,hinge);
        part('hair','beech',hair);
        part('pins','brassLacquered',gold);
        part('brows','ebony',ink,{y:nod*4});
        part('eyes','ivorySubstitute',linen,{size:[1,eyeOpen,1]});
        part('iris','ebony',ink,{z:.3*live*sin(1.19*time),size:[1,eyeOpen,1]});
        part('lashes','ebony',ink,{y:-.45*blink,size:[1,1-.55*blink,1]});
        if (!far) part('dark','ebony',ink);
        // The engine's jaw is already smoothed. Don't filter it again. A
        // rounded vowel needs depth and a small round hole, even at low jaw.
        const round=min(1,max(0,(lips-.14)*1.87))*min(1,jaw*6);
        const wide=(3.48+1.4*tongue-.54*jaw)*(1-.56*round);
        const gap=.085+jaw*(3.55+1.15*round);
        const x=10.71+1.46*round+.26*nose, y=-5.86-gap*.76;
        part('lip','rosewood',[.345,.055,.036],{x,y,size:[1.9+round,max(.56,gap),wide]});
        part('mouth','felt',[.012,.002,.004],{x:x+.03,y,size:[1,gap,wide]});
        part('inlay','rosewood',[.37,.076,.046],{x:x-.25-min(1,max(0,gap-.1)*2),y,size:[.25,max(.01,.56-gap),wide*1.14]});
        if(!far) {
          const teeth=.24*(1-round)*min(1,jaw*5);
          part('inlay','ivorySubstitute',linen,{x:x-.14-.5*round,y:y+.63*gap,size:[.24,.01+teeth,wide*.68]});
          part('inlay','redFelt',[.48,.072,.052],{x:x-.07,y:y+gap*(-.62+tongue*.68),
            size:[.19,gap*(.2+.16*tongue),wide*.61]});
        }
      });
    });
  });
}

root.S88TableStand.figure = fallback => {
  const group=fallback===-1;
  /** @param {StandThingArg} t */
  const cast=t=>group?chorus:[t.singer ?? root.S88Tabletop.stands?.figure?.(t.slot) ?? fallback];
  /** @param {number} i @returns {StandTransformOpts} */
  const seat=i=>group?{z:(i-1)*59,x:i===1?-6:0,turn:(1-i)*.12}:{};
  return {
    front:true, batch:'figures', ends:{in:[],out:[[12,group?155:personOf(fallback)[0]-5,0]]},
    moving:t=>!t.still && t.told.length>0 && t.eased(4)>.001,
    shapes:()=>({}),
    more(K,name) {
      const key=name.slice(0,2);
      const map=(cache[key] ||= carve(K,+key.slice(0,1),key[1]==='f'));
      return map[name.slice(2)] ?? null;
    },
    draw(P,t) {
      cast(t).forEach((id,i)=>player(P,t,id,seat(i)));
    },
    grips(t) {
      return cast(t).flatMap((id,i)=>{
        const h=personOf(id)[0], {x=0,z=0}=seat(i);
        return [{dial:'LEVEL',showDrag:true,at:[x+12,h-6,z],by:[0,-20,0]},
          {dial:'CHEST',part:0,at:[x+14,h-33,z],by:[0,0,25]}];
      });
    },
  };
};
})(window);
