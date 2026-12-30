// The phone's visible instruments and microphones. Use the real Room display
// list and WebGL batcher, counting one pass at the driver boundary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { patches } from '../synth-look-data.mjs';
import { init, M, Doc, O } from '../hosts-kit.mjs';

const need = createRequire(import.meta.url);
await init(2);
for (const file of ['table/piano-life','table/throw-hand','table/play-map','table/things/piano/look','room/synth','table/things/synth/look'])
  need('../../ui/'+file+'.js');
const Stand = Reflect.get(window,'S88TableStand'), T = Reflect.get(window,'S88Tabletop');
const S = Reflect.get(window,'S88RoomSynth'), Batch = Reflect.get(window,'S88TapeBatch');
const materials = Reflect.get(window,'S88TapeMaterials');
const b = readFileSync('ui/table/things/piano/case.bin');
Stand.LOOKS.piano.take(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
const look = Reflect.get(window,'S88SynthLook').make('orrery',(await patches('orrery'))[0]);
assert.equal(look.lies.keys.length,85);
// Supply the compiled rack without mounting its page or live DOM displays.
Reflect.set(window,'S88RoomPanel',{ key:()=> 'orrery' });
Reflect.set(window,'S88RoomLive',{ tend:()=>null, behind(){} });
S.sets.set('orrery',{look});
Doc.dispatch([O.set(['tracks',0,'stands'],0)]);

/** @typedef {[{i: {length:number}},Float32Array,number] & {joint?:boolean}} Row */
/** @typedef {{solids(x:number,z:number,small:()=>boolean):Row[]}} Guests */
for (const kind of ['piano','synth']) test(kind+' keyboard has bounded draws and moves only the played action',()=>{
  let calls=0, triangles=0, bytes=0, store=0, uploads=0;
  const gl = new Proxy({
    /** @param {number} _ @param {number} n @param {number} _t @param {number} _o @param {number} c */
    drawElementsInstanced(_,n,_t,_o,c){ calls++; triangles+=n*c/3; },
    /** @param {number} _ @param {number} _l @param {number} _t @param {number} w @param {number} h */
    texStorage2D(_,_l,_t,w,h){ store=w*h*16; },
    /** @param {unknown[]} a */
    texSubImage2D(...a){ const data=a.at(-1); assert(ArrayBuffer.isView(data)); bytes+=data.byteLength; },
    bufferData(){ uploads++; }
  },{ get:(o,k)=>Reflect.get(o,k) || (()=>({})) });
  const batch = Batch.make(gl);
  /** @type {Guests | undefined} */
  let guests;
  const stand = Stand.make({ guests(/** @type {Guests} */ g){ guests=g; },mesh:batch.mesh,
    state:{w:390,h:844,unit:1100,view:{d:235,yaw:0}},eye:()=>[0,145,215] },T);
  stand.table(T.state({things:[{kind,slot:0,x:0,y:0,turn:0,set:{},...(kind==='synth'?{box:look.size}:{})}],mics:[]}));
  const more=Array(600).fill(0), now={things:[[0,0,0]],more}, chord=[60,64,67];
  /** @type {number[][]} */
  const held=[[]];
  M.status={heldNotes:held,tabletop:now};
  let frame=0;
  /** @type {Float32Array[]} */
  let rest=[];
  /** @type {Float32Array[]} */
  let previous=[];
  for (const play of [false,true]) {
    const times=[];
    let traffic=0, count=0;
    for (let i=-50;i<240;i++) {
      const on=play && (i&15)<8;
      held[0]=on?chord:[];
      for (const k of chord) {
        more[1+k-21]=on?95:0;
        more[1+290+k-21]=on?255:0;
      }
      calls=triangles=bytes=uploads=0;
      const start=performance.now();
      stand.now(now,++frame/60,1/60,!play);
      assert(guests);
      const rows=guests.solids(0,0,()=>false);
      batch.set(rows,(/** @type {number} */ m)=>materials.CLEAR.includes(m)||m===101);
      for(const clear of [false,true]) batch.each(clear,{u:()=>0},(/** @type {()=>void} */ go)=>go());
      if (i<0) continue;
      times.push(performance.now()-start);
      traffic+=bytes;
      assert.equal(uploads,0);
      assert(calls>0 && calls<=(kind==='piano'?3:6));
      assert.equal(triangles,rows.reduce((s,r)=>s+r[0].i.length/3,0));
      assert(triangles<(kind==='piano'?86000:35000));
      if (i===0 || i===1) {
        count=new Set(rows.map(r=>r[2])).size;
        const action=rows.filter(r=>r.joint).map(r=>r[1]);
        if (!play) {
          assert(action.length>=(kind==='piano'?88:85));
          rest=action.map(m=>m.slice());
        } else {
          assert.equal(action.length,rest.length);
          const moved=action.filter((m,k)=>m.some((v,j)=>v!==rest[k]?.[j]));
          assert.equal(moved.length,kind==='piano'?15:3);
          if (i===1) assert.equal(action.filter((m,k)=>m!==previous[k]).length,moved.length);
        }
        previous=action;
      }
    }
    times.sort((a,b)=>a-b);
    console.log({kind,play,calls,triangles,materials:count,store,bytes:traffic/times.length,median:times[120],p95:times[228]});
    if (!play) assert.equal(traffic,0);
    else assert(traffic>0 && traffic/times.length <= (kind==='piano'?24576:5120));
  }
  batch.end();
});
