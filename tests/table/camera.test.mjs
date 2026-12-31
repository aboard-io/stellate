// The real Table, kinematics, mesh builder and film cache. No browser or audio device.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {display,drawn,Stand,RoomCamera} from './drawn.mjs';

const ctx=vm.createContext({console});
ctx.window=ctx;
const read=(/** @type {string} */ name)=>readFileSync(new URL('../../ui/'+name,import.meta.url),'utf8');
for(const f of ['table/things.js','table/solid.js','os/core/tabletop.js','room/camera.js'])
  vm.runInContext(read(f),ctx,{filename:f});
/** @typedef {{slot:number,kind:string,x:number,y:number,turn:number,set:Record<string,number>}} Thing */
/** @typedef {{id:string,things:Thing[],strings?:number[][]}} Start */
/** @typedef {{things:Thing[],strings:number[][]}} Table */
/** @typedef {{eye:Point,up:Point,to:Point,yaw:number,tilt:number,roll:number,lens:number,rig:{head:number,crown:Point,shoulder:Point,hinge:Point,elbow:Point,wrist:Point,tail:Point,trim:Point,nodes:Point[],bend:number,yaw:number}}} Pose */
/** @typedef {{snapshot(n:number):{pos:number,cameras:Record<number,Pose>},cameras():Thing[],thing(n:number):Thing,spot(t:Thing,p:Point):Point,pose(t:Thing,n:number):Pose,turned(k:number,n:number):number,value(t:Thing,k:string,n:number):number,joint(t:Thing,k:string,n:number):number}} On */
/** @typedef {{from(s:Table):On,stands(t:Thing|{v:(key:string)=>number}):{eye:Point,shoulder:Point,elbow:Point,round:number,bend:number,yaw:number,tilt:number,roll:number},gl:()=>object}} Cameras */
/** @typedef {{START:Start[],state(t:object):Table,spec(t:Table):string,kind(k:string):object,dial(k:object,id:string):object,meant(d:object,v:number):number,value(t:Thing,id:string):number,steps(t:Thing):number,trains(s:Table):Record<number,{ratio:number,sign:number,by:number,jam:boolean,belt:boolean}>}} Tables */
/** @param {vm.Context} page @returns {asserts page is vm.Context & {S88RoomCamera:Cameras,S88Tabletop:Tables}} */
function loaded(page) {
  assert(page.S88RoomCamera && page.S88Tabletop);
}
loaded(ctx);
const C=ctx.S88RoomCamera,T=ctx.S88Tabletop;

const near=(/** @type {number} */ a,/** @type {number} */ b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
const axes=['ROUND','SHOULDER','ELBOW','PAN','TILT','ROLL'];
/** @param {Record<string,number>} set */
const camera=set=>({slot:0,kind:'camera',x:0,y:0,turn:0,set});
/** @typedef {[number,number,number]} Point */
/** @param {Point} a @param {Point} b */
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
/** @param {{eye:Point,up:Point,to:Point,rig:{head:number,crown:Point,shoulder:Point,hinge:Point,elbow:Point,wrist:Point,tail:Point,trim:Point,nodes:Point[]}}} p */
function clearance(p,w=3600,d=3600,h=1800) {
  const {shoulder,hinge,elbow,wrist,tail,trim,nodes}=p.rig;
  for(const point of nodes) {
    const [x,y,z]=point, margin=point===p.rig.crown ? 6 : 12*p.rig.head;
    assert(Math.abs(x)<=w/2-margin+1e-6 && Math.abs(y)<=d/2-margin+1e-6);
    assert(z>=12 && z<=h-6+1e-6);
  }
  // A 7 cm ball encloses the head at every pan, tilt and roll.
  // A linear rail reaches its maximum height at one of its endpoints.
  for(const a of [shoulder,hinge,elbow,wrist,tail,trim]) assert(p.eye[2]+7*p.rig.head<a[2]-4.2);
  near(distance(shoulder,tail)*20,Math.hypot(hinge[0]-shoulder[0],hinge[1]-shoulder[1])*8);
  near(distance(elbow,trim)*5,distance(elbow,wrist)*2);
  near(Math.hypot(...p.up),1);
  near((p.to[0]-p.eye[0])*p.up[0]+(p.to[1]-p.eye[1])*p.up[2]+(p.to[2]-p.eye[2])*p.up[1],0);
}

test('camera: travel through every hand setting and hard stop in a small room',()=>{
  const room={w:300,d:240,h:200};
  for(const key of [...axes,'HIGH','BOOM','EXTEND']) for(let i=0;i<=100;i++) {
    const t=camera({BOOM:i%2?100:0,HIGH:i%3?100:0,SHOULDER:i,ELBOW:100-i,[key]:i});
    const on=C.from(T.state({things:[t],room}));
    const shot=on.snapshot(0).cameras[0]; assert(shot);
    clearance(shot,room.w,room.d,room.h);
  }
  for(const x of [-143,143]) for(const y of [-113,113]) {
    const t={...camera({EXTEND:100,HIGH:100,SHOULDER:100}),x,y};
    const on=C.from(T.state({things:[t],room}));
    clearance(on.pose(on.thing(0),0),room.w,room.d,room.h);
  }
  const t=camera({HIGH:0,BOOM:70});
  const on=C.from(T.state({things:[t,{slot:1,kind:'monitor',x:64,y:0}]}));
  assert((on.snapshot(0).cameras[0]?.rig.shoulder[2]??0)>43);
});

test('camera: measured mesh envelope, fork, cable and floor clearance',()=>{
  for(const n of [0,25,50,75,100]) for(const BOOM of [0,1,50,100]) {
    const set={HIGH:0,BOOM,SHOULDER:n,PAN:100-n,TILT:n,ROLL:n,ELBOW:n};
    const q=C.stands({v:(/** @type {string} */ id)=>T.meant(T.dial(T.kind('camera'),id),T.value(camera(set),id))});
    const parts=drawn('camera',{set});
    for(const part of parts) for(const [x,y,z] of part.points) {
      assert(y>=-.001,part.name);
      if(['body','focus','barrel','glass'].includes(part.name)) assert(distance([x,y,z],q.eye)<7);
      if(part.name==='fork') assert(distance([x,y,z],q.eye)>7.4);
      if(part.name==='cable') {
        assert(distance([x,y,z],q.eye)>7);
        assert(Math.hypot(x,z)>1.32);
        // In its link's frame the harness runs beside the beam and both posts.
        const outer=y<q.elbow[1]+2;
        const a=outer?q.elbow:q.shoulder, angle=q.round+(outer?q.bend:0);
        assert(Math.abs((z-a[2])*Math.cos(angle)-(x-a[0])*Math.sin(angle))>4);
      }
    }
  }
});

test('camera: signed gear train, belt, independent shafts, clutch and stops',()=>{
  const clock=T.START.find(p=>p.id==='clockwork');
  assert(clock);
  const s=T.state(clock);
  const t={...camera({GEARED:0}),slot:30,x:150,y:0};
  const train=T.trains(s);
  assert(train[8] && train[6]);
  assert.equal(train[8].by,6);
  assert.equal(train[6].by,5);
  const table=T.state({...s,things:[...s.things,t]});
  const on=C.from(table),cam=on.thing(30);
  for(const key of axes) {
    cam.set[key+'FROM']=9*100/64;
    cam.set[key+'RATE']=65;
    cam.set[key+'ARC']=50;
    const arc=on.value(cam,key+'ARC',0)*Math.PI/180;
    for(let i=0;i<160;i++) {
      near(on.turned(8,i),on.turned(0,i)*10*train[8].ratio*train[8].sign/T.steps(on.thing(8)));
      near(on.joint(cam,key,i),arc*Math.sin(on.turned(8,i)*6*Math.PI));
    }
    cam.set[key+'RATE']=50;
    near(on.joint(cam,key,71),0);
  }
  const fly=C.from(T.state({things:[camera({GEARED:0}),{kind:'flywheel',slot:1,x:0,y:60,set:{SPEED:50}}],strings:[[1,0,0,0,0,1]]}));
  near(fly.turned(0,14),1);
  const pull=C.from(T.state({things:[camera({}),{kind:'flywheel',slot:1,x:0,y:60,set:{BEAT:0}}],
    strings:[[1,0,0,0,0,1]],gestures:[[1,'HAND',[0,0,1,60,2,0]],[1,'BRAKE',[0,0,9,100]]]}));
  const after=pull.turned(0,30);
  assert(pull.turned(0,8)>pull.turned(0,1));
  assert(pull.turned(0,1)>0);
  near(after,pull.turned(0,20));
  near(after,pull.turned(0,30));
});

test('camera: follow a tangent, lock to a subject, and keep the new lanes off the audio thread',()=>{
  const t=camera({BOOM:80,GEARED:0,PATH:100,ROLL:87,ELBOWFROM:3.125});
  const s=T.state({things:[t,{kind:'mainspring',slot:1,x:0,y:-90}],
    strings:[[1,0,0,0,0,1]],gestures:[[0,'ROLL',[0,0,1,90]],[0,'HIGH',[0,30,1,50]]]});
  const spec=JSON.parse(T.spec(s));
  assert.equal(spec.things[0].set.PATH,undefined);
  assert.equal(spec.things[0].set.ROLL,undefined);
  assert.equal(spec.things[0].set.ELBOWFROM,undefined);
  assert.equal(spec.things[0].set.BOOM,80);
  assert.deepEqual(spec.gestures,[[0,'HIGH',[0,30,1,50]]]);
  const on=C.from(s),cam=on.thing(0);
  for(const step of [2,9,22,97]) {
    const p=on.pose(cam,step);
    near(p.eye[0]*(p.to[0]-p.eye[0])+p.eye[1]*(p.to[1]-p.eye[1]),0);
    near(p.to[2],p.eye[2]);
  }
  cam.set.PATH=0;
  cam.set.AIM=3.125;
  // Put the orbit on the subject side of the column.
  cam.set.BOOM=12;
  cam.set.JIB=42;
  cam.turn=-90;
  on.thing(1).y=-230;
  for(const step of [0,4,8,13]) {
    const p=on.pose(cam,step);
    near(p.to[0],0); near(p.to[1],-230);
  }
});

test('camera: every start retains its attachments, clears its support and matches Room to film after seeks',()=>{
  let count=0;
  for(const p of T.START) {
    if(!p.things.some((/** @type {{kind:string}} */ t)=>t.kind==='camera')) continue;
    const s=T.state(p),on=C.from(s),trains=T.trains(s);
    const crane=p.id.startsWith('crane-');
    if(crane) count++;
    assert.equal(s.strings.length,p.strings?.length??0,p.id);
    const song={tracks:[{host:{id:'tabletop',state:s}}],bpm:120};
    let pos=0;
    ctx.S88={song,heardSteps:()=>pos};
    for(const t of on.cameras()) {
      const drive=trains[t.slot];
      if(crane) assert(drive?.belt && !drive.jam,p.id);
      const start=on.pose(t,0);
      let moved=false;
      for(let i=0;i<=512;i++) {
        const q=on.pose(t,i*0.625);
        clearance(q);
        if(distance(q.eye,start.eye)>10) moved=true;
        if(p.id==='crane-rose') near(q.rig.bend,1.5*(q.rig.yaw-t.turn*Math.PI/180));
      }
      if(crane) assert(moved,p.id);
      for(const frame of [86,0,28,391,86]) {
        const snap=on.snapshot(frame), shot=snap.cameras[t.slot];
        assert(shot);
        pos=snap.pos+.001;
        const live=C.stands(t);
        near(distance(on.spot(t,live.eye),shot.eye),0);
        near(live.yaw+t.turn*Math.PI/180,shot.yaw);
        near(live.tilt,shot.tilt); near(live.roll,shot.roll);
      }
    }
  }
  assert.equal(count,6);
});

test('camera: finder faces the viewer all around and grows only for the selected stand',()=>{
  const draw=display();
  const table=T.state({things:[camera({})]});
  for(const chosen of [false,true]) for(let i=0;i<16;i++) {
    const angle=i*Math.PI/8;
    const eye=[300*Math.cos(angle),i*15,300*Math.sin(angle)];
    /** @type {{optics?:{model:Float32Array,w:number,h:number,settings:number[]}[]}} */
    const view={};
    draw(table,null,{observe(_,room,guests) {
      assert(room && typeof room==='object');
      Object.assign(room,{eye:()=>eye,state:{sel:chosen?'g0':'',unit:1000,w:800,view:{d:300}}});
      Object.defineProperty(view,'optics',{get:()=>Reflect.get(guests,'optics')});
    }});
    const optic=view.optics?.[0];
    assert(optic);
    const {model:m,w,h,settings}=optic;
    near(w/h,16/9);
    assert.equal(w>8,chosen);
    assert.equal(settings[2],Number(chosen));
    const d=eye.map((n,j)=>n-(m[12+j]??0));
    near(d.reduce((sum,n,j)=>sum+n*(m[8+j]??0),0)/Math.hypot(...d),1);
  }
});

test('camera: one small live render for two viewers and a one-frame feedback delay',async()=>{
  let frame=0, draws=0;
  const t=camera({}),song={tracks:[{host:{id:'tabletop',state:T.state({things:[t]})}}],bpm:120};
  ctx.S88={song,heardSteps:()=>frame*8/25};
  const canvas=()=>{
    const c={frame:-1,getContext:()=>({drawImage:(/** @type {{frame:number}} */ source)=>{c.frame=source.frame;}})};
    return c;
  };
  const doc={createElement:canvas,hidden:false}; ctx.document=doc; ctx.setTimeout=()=>0; ctx.clearTimeout=()=>{};
  ctx.S88RoomParts={load:async()=>{}};
  ctx.S88TableStand={make:()=>({})};
  ctx.S88TapeRoom={make:(/** @type {object} */ c)=>({canvas:c,gl:{isContextLost:()=>false},table(){}})};
  C.gl=()=>({take(/** @type {{canvas:{frame:number}}} */ room,/** @type {{frame:number}} */ snap){
    draws++;
    assert.equal(F.preview(0)?.frame??-1,frame-1);
    room.canvas.frame=snap.frame;
  }});
  vm.runInContext(read('room/camera-film.js'),ctx);
  /** @param {vm.Context} w @returns {asserts w is vm.Context & {S88RoomFilm:{preview(k:number):{frame:number,width:number,height:number}|null,film(ref:string):{opened:Promise<void>}}}} */
  function filmReady(w) { assert(w.S88RoomFilm); }
  filmReady(ctx);
  const F=ctx.S88RoomFilm;
  await F.film('camera:0').opened;
  assert.equal(draws,0);
  for(;frame<6;frame++) {
    const view=F.preview(0);
    assert(view); assert.equal(view.width,384); assert.equal(view.height,216);
    assert.equal(F.preview(0),view); assert.equal(view.frame,frame);
    assert.equal(draws,frame+1);
  }
  doc.hidden=true;
  assert.equal(F.preview(0),null); assert.equal(draws,6);
});

// Renderer coordinates in the machine's local frame. Test whole triangles:
// clip against the sides if no single plane separates them. This also
// catches a bar across the picture with both ends outside the frame.
/** @typedef {{v:number[],i:number[]}} Mesh */
/** @param {Thing} t @param {Pose} p @param {number} phase */
function clearFrame(t,p,phase) {
  const a=t.turn*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
  /** @param {Point} q @returns {Point} */
  const local=([x,y,z])=>[x*c+z*s,y,z*c-x*s];
  const eye=local([p.eye[0]-t.x,p.eye[2],p.eye[1]-t.y]);
  const d=distance(p.eye,p.to);
  const f=local([(p.to[0]-p.eye[0])/d,(p.to[2]-p.eye[2])/d,(p.to[1]-p.eye[1])/d]);
  const up=local(p.up);
  /** @type {Point} */
  const right=[f[1]*up[2]-f[2]*up[1],f[2]*up[0]-f[0]*up[2],f[0]*up[1]-f[1]*up[0]];
  const v=12/14, h=v*16/9;
  const planes=[f];
  for(const sign of [-1,1]) {
    planes.push([v*f[0]+sign*up[0],v*f[1]+sign*up[1],v*f[2]+sign*up[2]]);
    planes.push([h*f[0]+sign*right[0],h*f[1]+sign*right[1],h*f[2]+sign*right[2]]);
  }
  /** @param {Point} a @param {Point} b @param {Point} c */
  function intersects(a,b,c) {
    let polygon=[a,b,c];
    for(const normal of planes) {
      let prev=polygon.at(-1);
      if(!prev) return false;
      let from=dot(normal,prev);
      const next=[];
      for(const point of polygon) {
        const to=dot(normal,point);
        if((from<0)!==(to<0)) {
          const r=from/(from-to);
          /** @type {Point} */
          const cut=[prev[0]+r*(point[0]-prev[0]),prev[1]+r*(point[1]-prev[1]),prev[2]+r*(point[2]-prev[2])];
          next.push(cut);
        }
        if(to>=0) next.push(point);
        prev=point; from=to;
      }
      polygon=next;
    }
    return !!polygon.length;
  }
  let screen=false;
  /** @param {string} name @param {Mesh} mesh @param {[number,number,number,number,number,number,number,number,number,number,number,number,number,number,number,number]} m */
  function inspect(name,mesh,m) {
    if(name==='bezel') screen=true;
    // The objective itself ends at the lip. Check its entire assembly
    // behind that plane, all other parts from the optical centre.
    const lens=['body','barrel','focus','glass'].includes(name);
    const {v,i}=mesh;
    const mask=new Uint8Array(v.length/8);
    /** @param {number} j @returns {Point} */
    function vertex(j) {
      const x=Number(v[j]), y=Number(v[j+1]), z=Number(v[j+2]);
      return [m[0]*x+m[4]*y+m[8]*z+m[12]-eye[0],
        m[1]*x+m[5]*y+m[9]*z+m[13]-eye[1],
        m[2]*x+m[6]*y+m[10]*z+m[14]-eye[2]];
    }
    let common=31;
    for(let j=0;j<v.length;j+=8) {
      const [u,b,w]=vertex(j);
      if(lens) {
        assert(u*f[0]+b*f[1]+w*f[2]<6.151*p.rig.head,name);
        continue;
      }
      let bits=0;
      for(const [nx,ny,nz] of planes) bits=bits*2+Number(nx*u+ny*b+nz*w<0);
      mask[j/8]=bits; common&=bits;
    }
    if(common) return;
    for(let j=0;j<i.length;j+=3) {
      const a=Number(i[j]),b=Number(i[j+1]),c=Number(i[j+2]);
      if(!(Number(mask[a])&Number(mask[b])&Number(mask[c])) && intersects(vertex(8*a),vertex(8*b),vertex(8*c)))
        assert.fail(name+' in widest frame at '+[phase,p.yaw,p.tilt,p.roll]);
    }
  }
  const angle=phase*.37;
  const view={inspect,slot:t.slot,eye:[300*Math.cos(angle),150+300*Math.sin(angle*.31),300*Math.sin(angle)],
    room:{state:{unit:800,w:1200,sel:phase%2?'g'+t.slot:''}}};
  RoomCamera.live=()=>({on:{thing:()=>t,pose:()=>p,turned:()=>0},pos:0});
  const options={set:t.set,view};
  drawn('camera',options);
  assert(screen);
}

test('camera: the full 14 mm frustum clears the drawn crane through the stops and six geared turns',()=>{
  const live=RoomCamera.live;
  try {
    let n=0;
    for(const start of T.START.filter(s=>s.id.startsWith('crane-'))) {
      const on=C.from(T.state(start));
      for(const t of on.cameras()) {
        const period=2*on.value(t,'GEARED',0)/Math.abs(on.turned(t.slot,2)-on.turned(t.slot,0));
        for(let i=0;i<=360;i++) clearFrame(t,on.pose(t,period*i/360),n++);
      }
    }
    assert.equal(n,7*361);
    // At full reach the fork must actually allow a vertical shot. A
    // reverse command hits the pan stop instead of seeing the column.
    for(const ROUND of [50,100]) {
      const t=camera({ROUND,EXTEND:20,HIGH:100,TILT:0,LENS:0});
      const on=C.from(T.state({things:[t],room:{w:2000,d:2000,h:500}}));
      const p=on.pose(on.thing(0),0);
      if(ROUND===50) near(p.tilt,-Math.PI/2);
      else near(Math.abs(p.yaw),Math.PI/2);
      clearFrame(t,p,n++);
    }
    for(const BOOM of [0,25,100]) for(const PAN of [0,25,50,75,100])
      for(const TILT of [0,25,50,75,100]) for(let ROLL=0;ROLL<=100;ROLL+=10) {
        const t=camera({BOOM,PAN,TILT,ROLL,ROUND:ROLL,ELBOW:PAN,SHOULDER:TILT,
          EXTEND:n%4===0?100:0,HIGH:n%2*100,HEAD:n%3*50,LENS:0});
        const on=C.from(T.state({things:[t],room:{w:600,d:500,h:300}}));
        clearFrame(t,on.pose(on.thing(0),0),n++);
      }
  } finally { RoomCamera.live=live; }
});

/** @param {Point} a @param {Point} b */
function dot(a,b) { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
/** @param {Point} a @param {Point} b @returns {Point} */
function sub(a,b) { return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]; }
/** @param {Point} a @param {Point} b @returns {Point} */
function cross(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }

test('camera: eight strings span half the piano shot and every sight line misses the open lid',()=>{
  const start=T.START.find(s=>s.id==='crane-piano'); assert(start);
  const on=C.from(T.state(start)),t=on.thing(2),piano=on.thing(0);
  const L=Stand.LOOKS.piano;
  // Walk around the string bed, including the strike line, in key order on each side.
  const points=/** @type {const} */ ([[28,-100],[44,-98],[63,-86],[73,-81.3],[69,-52],[62,-39],[48,-39],[23,-39]]);
  const strings=points.map(([k,x])=>{
    const {x0,x1}=L.STRINGS[k-L.LOW], f=(x-x0)/(x1-x0);
    assert(f>0 && f<1,'point on key '+k);
    return on.spot(piano,L.place(k,f));
  });
  const options={set:piano.set,include:(/** @type {string} */ n)=>['lid','leaf','prop'].includes(n)};
  const lid=drawn('piano',options);
  assert.equal(lid.length,3);
  /** @type {{a:Point,e:Point,f:Point}[]} */
  const triangles=[];
  for(const {points,faces} of lid) {
    const pts=points.map((/** @type {Point} */ q)=>on.spot(piano,q));
    for(let j=0;j<faces.length;j+=3) {
      const a=pts[faces[j]];
      triangles.push({a,e:sub(pts[faces[j+1]],a),f:sub(pts[faces[j+2]],a)});
    }
  }
  const period=2*on.value(t,'GEARED',0)/Math.abs(on.turned(t.slot,2)-on.turned(t.slot,0));
  let min=1;
  for(let i=0;i<=360;i++) {
    const {eye,to,up,lens}=on.pose(t,period*i/360);
    assert(eye[2]>200 && eye[0]>78);
    const forward=sub(to,eye), d=distance(to,eye);
    /** @type {Point} */
    const vertical=[up[0],up[2],up[1]], right=cross(vertical,forward);
    const frame=strings.map(q=>{
      const ray=sub(q,eye);
      // Two-sided Moller-Trumbore, restricted to the segment before the string.
      for(const {a,e,f} of triangles) {
        const p=cross(ray,f), det=dot(e,p);
        if(Math.abs(det)<1e-9) continue;
        const s=sub(eye,a), u=dot(s,p)/det;
        if(u<0 || u>1) continue;
        const b=cross(s,e), v=dot(ray,b)/det;
        if(v<0 || u+v>1) continue;
        const hit=dot(f,b)/det;
        assert(hit<0 || hit>1,'lid between lens and '+q);
      }
      const h=dot(ray,forward)/d*Math.tan(lens/2);
      const x=dot(ray,right)/d*9/16/h, y=dot(ray,vertical)/h;
      assert(h>0 && Math.max(Math.abs(x),Math.abs(y))<1,'outside '+[i,x,y,...q]);
      return {x,y};
    });
    let area=0, prev=frame.at(-1); assert(prev);
    for(const p of frame) { area+=p.x*prev.y-prev.x*p.y; prev=p; }
    min=Math.min(min,Math.abs(area)/8); // twice signed area, frame [-1,1]²
  }
  console.log('Minimum projected string area',min);
  assert(min>=.5);
});
