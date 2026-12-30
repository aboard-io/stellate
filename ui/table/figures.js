// Bellows voices. Centimetres, +x towards the listener, y up.
// The three saved bodies share both sets of tools, even across changes of range.
(function (root) {
'use strict';
const brass='brassLacquered', aged='brassTarnished', steel='springSteel';
const /** @type {TableRgb} */ hide=[.14,.035,.019];
const /** @type {TableRgb} */ red=[.65,.022,.036];
const /** @type {TableRgb} */ dark=[.054,.008,.009];
const half=Math.PI/2, sides=[-1,1], unit=(/** @type {number} */ x)=>Math.max(0,Math.min(1,x));
// Same order as Arrange. The sliding ferrule carries the strip colour.
/** @param {string} hex @returns {TableRgb} */
const hexRgb = hex => [
  (parseInt(hex.slice(0,2),16)/255)**2,
  (parseInt(hex.slice(2,4),16)/255)**2,
  (parseInt(hex.slice(4,6),16)/255)**2,
];
const colours=['a66808','c64e1c','27855a','1b7d90','3566bf','7350bd','b83e80','a93a38'].map(hexRgb);
// Upper bellows plate, half-width, bore radius, mouth scale. Last two are
// the vocoder and the sampled section.
const sizes=/** @type {const} */ ([
  [108,16,3.1,.81], [103,18,3.7,.86], [98,20,4.3,.92],
  [93,21,4.9,.98], [88,23,5.6,1.04], [83,25,6.4,1.10],
  [96,19,4.5,.94], [87,22,4.4,.88],
]);
const dimensions=(id=0)=>sizes[id] ?? sizes[0];
/** @typedef {(key:string, material:string, pose:StandTransformOpts, colour?:TableRgb) => void} Part */
/** @type {Record<string,RoomMeshData> | undefined} */
let kit;
/** @param {StandShapeKit} K */
function shapes(K) {
  if (kit) return kit;
  const {lathe,box,tube}=K;
  kit={foot:box(32,6,11,1.4), block:box(1,1,1,.12)};
  for (const far of [false,true]) {
    const n=far?8:24;
    /** @type {TableVec3[]} */
    const bent=Array.from({length:far?6:17},(_,i)=>{
      const u=i/(far?5:16);
      return [0,30*u,-(1-Math.cos(2*Math.PI*u))*.73];
    });
    const edge=lathe([[.96,-.01],[1.004,0],[.96,.01]],n);
    const tools={
      welts:K.join(...Array.from({length:8},/** @returns {[RoomMeshData,TableMat4]} */ (_,i)=>[edge,K.at(0,(2*i+1)/16,0)])),
      plate:lathe([[0,-.5],[.94,-.5],[1,-.29],[1,.29],[.94,.5],[0,.5]],n),
      folds:lathe(Array.from({length:17},(_,i)=>[i%2?1:.73,i/16]),n),
      rod:lathe([[1,0],[1,1]],far?6:12),
      link:lathe([[1,0],[1,.13],[.72,.17],[.72,.83],[1,.87],[1,1]],far?5:10),
      pin:lathe([[0,-.6],[.84,-.6],[1,-.43],[1,.43],[.84,.6],[0,.6]],far?6:14),
      bend:tube(bent,1,far?6:14),
      guard:tube([[-5,0,0],[0,0,-8],[25,0,-8],[27.5,0,-6],[27.5,0,6],[25,0,8],[0,0,8],[-5,0,0]],1,far?5:10),
      flare:lathe([[.22,0],[.32,.41],[.58,.75],[.98,.89],[1,.96],[.96,1],[.77,.89],[0,.85]],n),
      lip:lathe([[.92,-1],[1,-.65],[1,.1],[.94,.58],[.87,.58],[.77,-.83],[0,-.87]],n),
      mouth:lathe([[1,0],[.88,-.7],[.65,-1],[0,-1]],n),
    };
    for (const [key,m] of Object.entries(tools)) kit[(far?'f':'n')+key]=m;
  }
  return kit;
}

/** @param {Part} part @param {number} top @param {number} width
 * @param {number} foot @param {number} air @param {number} broken */
function bellows(part,top,width,foot,air,broken) {
  // Fixed-length links open out at the elbows as the leather compresses.
  const span=40+air*(broken&1?3:10), low=top-span;
  // The hinges stay on the same frame across changes of vocal range.
  const elbow=Math.sqrt(26**2-(span/2)**2), pivot=foot===19?18:73;
  for (const s of sides) {
    const z=s*foot;
    part('foot','walnut',{y:3,z});
    part('pin',aged,{y:7,z,roll:half,size:4});
    const lean=foot===19 ? -s*5 : 0;
    const angle=Math.atan2(lean,low-7);
    part('rod',steel,{y:7,z,roll:angle,size:[1.55,Math.hypot(lean,low-7),1.55]});
    part('link',brass,{y:low-17,z:z+lean-17*Math.sin(angle),roll:angle,size:[2.6,17,2.6]});
    const bend=s*Math.atan2(elbow,span/2);
    part('link',brass,{y:low,z:s*pivot,roll:bend,size:[1.65,26,1.65]});
    part('link',brass,{y:low+span/2,z:s*(pivot+elbow),roll:-bend,size:[1.65,26,1.65]});
    part('pin',aged,{y:low+span/2,z:s*(pivot+elbow),tip:-half,size:3.35});
    part('pin',steel,{x:2,y:low+span/2,z:s*(pivot+elbow),tip:-half,size:1.62});
  }
  const pleats={y:low,size:[19,span,width-2]};
  part('folds','leather',pleats,hide);
  part('welts','leather',pleats,[.33,.108,.045]);
  for (const y of [top,low]) {
    part('plate','walnut',{y,size:[22,6,Math.max(width,pivot)]});
    part('plate',brass,{y:y+(y===top?2:-2),size:[22.2,.85,Math.max(width,pivot)+.2]});
  }
}

/** @param {StandDrawPen} P @param {Part} part @param {number} id @param {number} y
 * @param {number} top @param {TableRgb | undefined} colour @param {StandThingArg} t */
function pipe(P,part,id,y,top,colour,t) {
  const [, ,r,scale]=dimensions(id), a=t.told, broken=(a[6] || 0)|0;
  const loud=unit(4*t.eased(5)), pitch=t.still?0:unit(a[8]||0);
  const height=y-top-32;
  part('plate',aged,{x:-5,y:top+4,size:[r+4,5,r+4]});
  part('rod',brass,{x:-5,y:top+5,size:[r,height-3,r]});
  const slide={x:-5,y:top+9+pitch*(height-6)};
  part('plate',steel,{...slide,roll:broken&2 ? .35 : 0,size:[r+2,8,r+2]});
  part('plate',colour?'leather':aged,{...slide,roll:broken&2 ? .35 : 0,size:[r+2.1,5.6,r+2.1]},colour);
  const robot=id===6, sampled=id===7;
  if (robot || sampled) {
    part('rod',steel,{x:-5,y:y-31,size:[r+.2,30,r+.2]});
    if (sampled) for (const dy of [12,18,24]) part('plate',brass,{x:-5,y:y-dy,size:[r+2,2,r+2]});
  } else part('bend',brass,{x:-5,y:y-31,size:[r,1,r]});
  // A fixed brass guard under the moving jaw.
  part('guard',brass,{y:y-20});
  part('pin',aged,{x:-5,y:y-3,tip:-half,size:r+1.5});

  // A sample or vocoder without timed phones opens on its own envelope.
  // Only the lips move under reduced motion. No phase or clock drives them.
  const envelope=(robot || sampled) && !a[9] ? unit(loud*2) : 0;
  const lips=a[1]||0, tongue=a[2]||0;
  const jaw=t.taken==='LEVEL'?t.at('LEVEL')/100:
    Math.max((a[0]||0)*unit((1-lips)*4),envelope*.76);
  const round=unit((lips-.14)*1.85)*unit(jaw*6);
  const wide=(15+6*tongue-2*jaw)*(1-.68*round)*scale;
  const gap=.04+jaw*(13+3*round+(t.still?0:2*loud))*scale;
  const depth=23+round*4;
  P.in({x:-5,y:y-3,turn:broken&8?(a[7]||1.35):0,tip:.13-half},()=>{
    part('flare',brass,{size:[gap+3,depth,wide+4]});
    const rim=robot?'block':'lip', hole=robot?'block':'mouth';
    const k=robot?2:1;
    part(rim,'redFelt',{y:depth+.45,size:[k*(gap+2),2,k*(wide+2)]},red);
    part(hole,'leather',{y:depth+1.55,size:[k*gap,robot ? .65 : Math.min(1.88,gap),k*wide]},dark);
  });
}

root.S88TableStand.figure = fallback => {
  const group=fallback===-1, h=group?151:fallback===0?150:156;
  /** @param {StandThingArg} t */
  const cast=t=>group?(root.S88Tabletop.stands?.chorus?.(t.slot) || [2,3,0]):
    [t.singer ?? root.S88Tabletop.stands?.figure?.(t.slot) ?? fallback];
  const seat=(/** @type {number} */ id, /** @type {number} */ i)=>group?{z:53*(i-1),y:i===1?h:h+(id<3?-5:4),turn:(i-1)*.09}:{y:h,z:0,turn:0};
  const rankTop=(/** @type {number[]} */ ids)=>ids.every(id=>id>=3 && id<=5)?79:87;
  return {
    front:true, batch:'figures', shapes, ends:{in:[],out:[[19,h,0]]},
    moving:t=>!t.still && (t.eased(4)>.001 || t.eased(5)>.001 || t.eased(8)>.001),
    draw(P,t) {
      const range=cast(t), solo=dimensions(range[0]);
      const top=group?rankTop(range):solo[0], width=group?76:solo[1];
      const tr=t.slot>=0?root.S88?.song?.tracks.findIndex(q=>q.stands===t.slot):-1;
      const colour=colours[tr>=0?tr%colours.length:group?6:range[0]??0];
      const far=t.px<.89?'f':'n';
      /** @type {Part} */
      const part=(key,material,pose,colour)=>P.part(key==='foot'||key==='block'?key:far+key,material,colour,pose);
      const air=t.still?0:unit(t.eased(4)+Math.min(.4,t.eased(5)*2));
      bellows(part,top,width,group?61:19,air,(t.told[6]||0)|0);
      range.forEach((id,i)=>{
        const {z,y,turn}=seat(id,i);
        P.in({z,turn},()=>pipe(P,part,id,y,top,group && i!==1?undefined:colour,t));
      });
    },
    grips(t) {
      const range=cast(t);
      const mouths=range.map(/** @returns {StandGripRaw} */ (id,i)=>{
        const {z,y}=seat(id,i);
        return {dial:'LEVEL',showDrag:true,at:[19,y,z],by:[0,-20,0]};
      });
      return [...mouths,{dial:'CHEST',part:0,at:[19,(group?rankTop(range):dimensions(range[0])[0])-20,0],by:[0,0,25]}];
    },
    loose(P,{r,rolled}) {
      if (r<1.6) P.part('block','walnut',null,{tip:rolled,size:[2*r,r,1.5*r]});
      else P.part('npin',brass,null,{tip:rolled,size:r});
    },
  };
};
})(window);
