// Two-level jib, cm. Proaim 12 ft jib (366 cm overall, plate 10.5 x 9,
// stress cable and monitor bracket) https://www.proaim.com/products/proaim-12ft-jib-arm
// The short setting is a tabletop version. Fork spacing, castings, the
// telescoping sections and sliding weights are estimates for this head.
// All part origins and the film plane come from room/camera.js.
(function () {
'use strict';
const PI=Math.PI, half=PI/2;
/** @param {TableVec3} point */
const at=([x,y,z])=>({x,y,z});
/** @param {TableVec3} point @param {number} a @param {number} u @param {number} v @param {number} w @returns {TableVec3} */
const offset=([x,y,z],a,u,v,w)=>[x+u*Math.cos(a)-w*Math.sin(a),y+v,z+u*Math.sin(a)+w*Math.cos(a)];
/** @param {StandThingArg} t */
function poses(t) {
  if(!S88RoomCamera) throw new Error('room/camera.js');
  return S88RoomCamera.stands(t);
}
/** @param {StandThingArg} t @returns {StandGripRaw[]} */
function grips(t) {
  const q=poses(t);
  /** @type {TableVec3} */
  const across=[30,0,0];
  /** @type {TableVec3} */
  const up=[0,30,0];
  return [
    {dial:'HIGH',at:offset(q.shoulder,0,0,-3,0),by:up},
    {dial:'ROUND',at:[0,5,0],by:across},
    {dial:'SHOULDER',at:offset(q.shoulder,q.round,0,0,4),by:up},
    {dial:'ELBOW',at:offset(q.elbow,0,0,-3,0),by:across},
    {dial:'BOOM',at:q.wrist,by:up},
    {dial:'PAN',at:offset(q.eye,0,0,-10,0),by:across},
    {dial:'TILT',at:offset(q.eye,q.yaw,0,0,9),by:up},
    {dial:'ROLL',at:offset(q.eye,q.yaw,-5*Math.cos(q.tilt),-5*Math.sin(q.tilt),0),by:across},
    {dial:'LENS',at:offset(q.eye,q.yaw,4*Math.cos(q.tilt),4*Math.sin(q.tilt),0),by:up}
  ];
}
S88TableLook('camera',{
  ends:{wheel:[0,11,0,1.6]},optical:true,grips,
  shapes(K) {
    const {lathe,box,join,mul,turn,at,tip}=K;
    /** @param {number} n @param {number} r @param {number} y @param {RoomMeshData} shape @returns {[RoomMeshData,TableMat4][]} */
    const radial=(n,r,y,shape)=>Array.from({length:n},(_,i)=>[shape,mul(turn(2*PI*i/n),at(r,y,0))]);
    /** @param {number} r @param {number} a @param {number} b */
    const ring=(r,a,b)=>lathe([[.01,a],[r-.15,a],[r,a+.12],[r,b-.12],[r-.15,b],[.01,b]],32);
    return {
      foot:join([lathe([[.01,.05],[5.95,.05],[5.95,1.1],[5.6,1.6],[3.9,2],[3.6,3.6],[2,4.4]],48)],
        ...radial(6,4.85,1.72,ring(.39,0,.42))),
      outrigger:box(1,1,1,.08), pad:ring(1.94,-1.12,1.12),
      great:K.gear(10,36/K.TAU,4.4,5.4),
      wheel:lathe([[1.6,5],[1.6,8],[1,8.6],[1,9.7],[1.85,10],[1.85,10.35],[1.5,10.55],[1.5,11.5],[1.85,11.75],[1.85,12.1],[1.3,12.4]],36),
      pole:lathe([[1,0],[1,1]],28),
      collar:join([ring(2,-.85,.85)],...radial(8,1.94,0,box(.28,1.45,.37,.06))),
      bar:box(1,1,1,.09),
      pivot:ring(1.45,-1,1),
      pinion:join([K.gear(7,2.5,-.45,.45)],[ring(1.25,-.7,.7)],[box(.38,.26,1.4,.06),at(0,.74,1.62)]),
      weight:join(...[-1,0,1].map(i=>[ring(3.3,i*1.6-.74,i*1.6+.74)])),
      cable:lathe([[.115,0],[.115,1]],9),
      fork:join([box(17,1.1,2.4,.3),at(0,-9.2,0)],
        ...[-8,8].map(z=>[box(2.5,9.6,1,.32),at(0,-4.4,z)])),
      body:join([box(6.2,5.3,5,.6),at(-2,0,0)],
        ...Array.from({length:7},(_,i)=>[box(.22,5.55,5.12,.09),at(-4.5+i*.42,0,0)])),
      barrel:join([lathe([[.1,.85],[2.2,.85],[2.2,1.5],[1.95,1.8],[1.95,4.6],[2.5,5.7],[2.5,6.15],[2.2,6.15],[2,5.4],[.01,5.4]],44),tip(-half)]),
      glass:join([lathe([[1.94,5.4],[1.68,5.55],[.01,5.74]],36),tip(-half)]),
      focus:join([ring(2.06,2.3,3.8),tip(-half)],...radial(32,2.03,3.05,box(.18,1.39,.16,.04)).map(([s,m])=>[s,mul(tip(-half),m)])),
      bezel:box(17.25,10.25,1.2,.42)
    };
  },
  draw(P,t) {
    const q=poses(t), {shoulder,hinge,elbow,wrist,eye,round,yaw,tilt,roll}=q;
    /** @param {string} id */
    const blue=id=>t.taken===id?'white':'blue';
    /** @param {string} id @param {TableVec3} p @param {number} angle */
    const gear=(id,p,angle)=>P.part('pinion','enamel',blue(id),{...at(p),turn:angle});
    /** @param {TableVec3} p @param {number} h @param {number} r */
    const post=(p,h,r)=>P.part('pole','springSteel',null,{...at(p),size:[r,h,r]});
    /** @param {TableVec3} a @param {TableVec3} b @param {number} w @param {string} [material] @param {string|null} [colour] */
    function link(a,b,w,material='springSteel',colour=null) {
      const x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2], length=Math.hypot(x,y,z);
      if(length<.01) return;
      const cable=material==='cord';
      P.in({...at(a),turn:Math.atan2(z,x),tip:Math.atan2(y,Math.hypot(x,z))},()=>{
        if(cable) P.part('cable',material,colour,{tip:-half,size:[1,length,1]});
        else P.part('bar',material,colour,{x:length/2,size:[length,w,w]});
      });
    }
    /** @param {TableVec3} a @param {TableVec3} b @param {TableVec3} tail @param {number} angle @param {boolean} outer */
    function arm(a,b,tail,angle,outer) {
      link(tail,a,2.1);
      /** @type {TableVec3} */
      const middle=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
      link(a,middle,outer?2.2:2.9,'enamel','black');
      link(middle,b,outer?1.7:2.3,'enamel',blue('BOOM'));
      const distance=Math.hypot(tail[0]-a[0],tail[2]-a[2]);
      const stack=Math.min(outer ? .8 : 1.25,distance/6);
      if(stack>.01) P.part('weight','castIron',null,{...at(tail),turn:angle,tip:half,size:stack});
      // The service loop runs beside each telescope on two standoffs.
      const wire=(/** @type {TableVec3} */ p)=>offset(p,angle,0,1,-4.2);
      link(a,wire(a),.42); link(b,wire(b),.42);
      const low=offset(middle,angle,0,0,-4.2);
      link(wire(a),low,.2,'cord','black'); link(low,wire(b),.2,'cord','black');
    }
    if(!q.filming) {
      P.part('foot','castIron');
      q.feet.forEach((radius,i)=>{
        if(radius<=6) return;
        P.in({turn:i*2*PI/3},()=>{
          P.part('outrigger','castIron',null,{x:(radius+3)/2,y:1.45,size:[radius-3,1.6,2.6]});
          P.part('pad','rubber','black',{x:radius,y:1.13});
        });
      });
      P.part('great','enamel',blue('ROUND'),{turn:(t.rim?.teeth||0)+q.turns*PI*2});
      P.part('wheel','brass',null,{turn:q.turns*PI*2});
      const shoe=offset(shoulder,0,0,12-shoulder[1],0);
      link([0,12,0],shoe,2.5);
      post(shoe,shoulder[1]-12,1.32);
      P.part('collar','enamel',blue('HIGH'),at(offset(shoulder,0,0,-3,0)));
      if(!q.compact) {
        arm(shoulder,hinge,q.tail,round,false);
        post(hinge,elbow[1]-hinge[1],1.5);
        gear('ELBOW',offset(elbow,0,0,-2.6,0),round+q.bend);
        arm(elbow,wrist,q.trim,round+q.bend,true);
      }
      P.in({...at(shoulder),turn:round},()=>{
        P.part('pivot','brass',null,{roll:half,size:[1.45,3.5,1.45]});
        P.in({z:3.85,roll:half},()=>gear('SHOULDER',[0,0,0],-q.pitch));
      });
      post(wrist,eye[1]-wrist[1]-9,1.22);
      gear('PAN',offset(eye,0,0,-10.35,0),yaw);
      P.in({...at(eye),turn:yaw},()=>{
        P.part('fork','springSteel');
        P.in({z:9,roll:half},()=>gear('TILT',[0,0,0],-tilt));
        P.in({tip:tilt},()=>{
          for(const z of [-5.4,5.4]) P.part('pivot','brass',null,{z,roll:half,size:[.8,3.1,.8]});
          P.in({x:-5.7,tip:-half},()=>gear('ROLL',[0,0,0],-roll));
          P.in({roll},()=>{
            P.part('body','enamel','black');
            P.part('barrel','springSteel');
            P.part('focus','enamel',blue('LENS'));
            P.part('glass','glass',[.12,.26,.33]);
          });
        });
      });
    }
    if(!P.optic || !(t.slot>=0)) return;
    // A ball head on the near side of the column, also visible in other
    // cameras. The larger finder is in the Room's depth pass, never on film.
    const big=P.room?.state.sel==='g'+t.slot && !S88RoomCamera?.taking;
    const pixels=Math.min(304,(P.room?.state.w||800)*.39);
    const scale=big ? Math.max(1,Math.min(18,pixels/(16*Math.max(.1,t.px)))) : 1;
    const high=Math.max(6*scale,shoulder[1]-12);
    const viewer=q.viewer || t.eye;
    const swivel=Math.atan2(-viewer[0],viewer[2]);
    const centre=offset([0,high,0],swivel,8*scale+5,0,12);
    const x=viewer[0]-centre[0],y=viewer[1]-centre[1],z=viewer[2]-centre[2];
    if(!q.filming) link([shoulder[0],Math.min(high,shoulder[1]-3),shoulder[2]],centre,1.2);
    P.in({...at(centre),turn:Math.atan2(-x,z),roll:-Math.atan2(y,Math.hypot(x,z))},()=>{
      P.part('bezel','rubber','black',{size:[scale,scale,1]});
      P.in({z:.66},()=>P.optic('monitor',8*scale,4.5*scale,.1,t.slot,1,big?1:0));
    });
  }
});
})();
