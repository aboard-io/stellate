// node tests/video-room.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { drawn } from './table/drawn.mjs';
const require=createRequire(import.meta.url);
const H=require('./headless.js').boot();
await H.ready;
for(const f of ['room/camera','room/optics','video-synth/vision']) require('../ui/'+f+'.js');
const {S88C:C,S88:M,S88Doc:doc,S88PictureBus:R,S88Tabletop:T,S88VideoPatch:P,
  S88RoomCamera:camera,S88Vision:V,S88RoomOptics:glass}=window;
const run=(id,args)=>assert.ok(C.exec(id,args),id);
const start=preset=>run('room.use',{t:0,preset});
const thing=slot=>P.find(M.song,slot);
const desk=()=>R.read(M.song);

test('Picture cables survive a room edit, one undo, and the disk',async()=>{
  start('afterimage');
  run('optics.cable',{slot:3,from:'camera:1'});
  assert.equal(V.channel(3),'camera:1');
  doc.undo();assert.equal(V.channel(3),'glitch');doc.redo();
  assert(!C.can('optics.cable',{slot:1,from:'film'}));
  assert(!C.can('optics.cable',{slot:3,from:'camera:0'}));
  run('room.set',{slot:3,key:'RISE',value:60});
  run('optics.cable',{port:'key',from:'clip:own:1234567890abcdef'});
  assert.deepEqual(window.S88Footage.idsOf(M.song),['1234567890abcdef']);
  run('optics.cable',{port:'key',from:'field:fe1212'});
  const png=await window.S88PNG.exportSong(doc.own(),M);
  assert.ok(doc.load(JSON.parse((await window.S88PNG.importSong(png)).json)));
  assert.equal(desk().key,'field:fe1212');
  assert.equal(V.channel(3),'camera:1');
  assert.deepEqual(window.S88Schema.validate(M.song),[]);
});

test('TV scales independently and its lens target stays at the tube center',()=>{
  start('afterimage');
  const width=slot=>T.sizeOf(thing(slot))[0];
  assert.equal(V.tuned(0),'camera:1');
  for(const key of ['BRIGHT','CONTRAST','COLOR','HOLD']) run('room.set',{slot:0,key,value:63});
  run('room.set',{slot:0,key:'SIZE',value:0});
  assert(width(0)<20);
  run('room.set',{slot:0,key:'SIZE',value:100});
  assert(width(0)>330&&width(3)<100);
  const q=camera.at(M.song).snapshot(0).cameras[1];
  assert.equal(q.on.slot,0);assert(Math.abs(q.to[2]-(340*9/32+5))<.01);
  const parts=drawn('screen');
  assert.equal(parts.filter(p=>p.name==='knob').length,5);
  assert(parts.find(p=>p.name==='face').points.length>100);
});

test('Two independent projectors, a movable cloth and a perspective depth map',()=>{
  start('projection');
  assert.equal(V.channel(1),'clip:cat');assert.equal(V.channel(2),'film');
  run('optics.cable',{slot:2,from:'clip:bert'});
  run('room.set',{slot:0,key:'SIZE',value:80});
  assert(T.sizeOf(thing(0))[0]>250);
  assert(drawn('cloth').length>=6 && drawn('projector').some(p=>p.name==='lens'));
  const q=glass.projector({model:[1,0,0,0,0,1,0,0,0,0,1,0,10,20,30,1],w:.5,h:.25});
  const at=(x,y,z)=>[0,1,2,3].map(i=>q.lens.vp[i]*x+q.lens.vp[i+4]*y+q.lens.vp[i+8]*z+q.lens.vp[i+12]);
  const a=at(5,22.5,40),b=at(0,25,50);
  assert.equal(a[0]/a[3],1);assert.equal(b[1]/b[3],1);
  assert(a[2]/a[3]<b[2]/b[3]);
});

test('Every glitch control accepts a track and recall never enables fast flashing',()=>{
  assert(new Set(R.presets.map(p=>p[0])).size>=24);
  for(const [name,line] of R.presets) {
    assert.match(line,/^[^.]+\.$/);
    run('optics.preset',{name});
    assert(!desk().fast);
    for(const key of Object.keys(desk().set)) assert(Object.hasOwn(R.defaults,key));
  }
  for(const key of Object.keys(R.defaults)){
    run('optics.set',{key,value:40});
    run('optics.move',{key,by:'LFO',track:0,deep:30,lfo:1});
    assert.equal(desk().moves[key].deep,30);
    run('optics.move',{key});
  }
  assert(!C.can('optics.set',{key:'FAST',value:100}));
  assert(!C.can('optics.move',{key:'DYE',by:'PITCH',track:200,deep:1}));
  assert(!C.can('optics.set',{key:'ECHO',value:-1}));
});

test('Arrange cuts camera, still and film clips and the insert reads a song lane',()=>{
  start('afterimage');
  run('optics.film',{i:0,slot:1,at:0,len:1});
  run('film.put',{i:0,thing:{kind:'PHOTO',photo:'the-moon.png',at:1,len:1}});
  run('film.put',{i:0,thing:{kind:'CLIP',clip:'cat',at:2,len:1}});
  const shots=window.S88App.film.shotAt(M.song,0).objects;
  for(const ref of ['camera:1','the-moon.png','cat']) assert(shots.some(o=>(o.photo===ref||o.clip===ref)));
  run('optics.preset',{name:'Shell'});
  run('auto.add',{track:0,param:'vid.glitch.turn',points:[{bar:0,val:.1},{bar:1,val:.9}]});
  assert.equal(V.settings(M.song,0,()=>{}).TURN,10);
  assert(Math.abs(V.settings(M.song,240/M.song.bpm,()=>{}).TURN-90)<1e-6);
  doc.undo();assert.equal(V.settings(M.song,0,()=>{}).TURN,58);
});

test('A live camera watching itself draws once and sees exactly the previous picture',async()=>{
  start('afterimage');
  const seen=[];
  const document={head:{append:s=>s.onload()},createElement:()=>({
    getContext(){return {drawImage:src=>{this.frame=src.frame;}};}
  })};
  const w={document,S88:M,S88Tabletop:T,S88RoomCamera:{...camera,gl:()=>({
    take(room,q){
      const old=film.shot(q.frame*10)?.image.frame;
      seen.push(old);room.canvas.frame=q.frame;
    }
  })},S88TapeRoom:{make:canvas=>({canvas,gl:{isContextLost:()=>false},table(){}})},
  S88TableStand:{make:()=>({waits:false})},setTimeout(){},clearTimeout(){}};
  vm.runInNewContext(readFileSync('ui/room/camera-film.js','utf8'),{window:w,setTimeout(){},clearTimeout(){}});
  const film=w.S88RoomFilm.film('camera:1');await film.opened;
  for(const f of [0,1,1,2,5]) film.shot(camera.beatOf(f,M.song.bpm),320,180,true);
  assert.deepEqual(seen,[undefined,0,1,2]);
  const beat=(/** @type {number} */ f)=>camera.beatOf(f,M.song.bpm);
  const startAt=seen.length;
  for(let i=6;i<12;i++){
    const first=film.shot(beat(i),i%2?384:720,i%2?216:1280,true);
    for(const [w,h] of [[800,800],[384,216],[720,1280],[1280,720]])
      assert.equal(film.shot(beat(i),w,h,true).image,first.image);
  }
  assert.equal(seen.length-startAt,6);
  assert.equal(film.shot(beat(12),640,360,true).w,640);
  film.shot(beat(13),384,216,true);
  assert.equal(film.shot(beat(14),384,216,true).w,384);
  assert.equal(seen.length-startAt,9);
  film.shot(beat(0),1920,1080,false);
  const warmed=seen.length;
  for(let i=1;i<=12;i++){
    const print=film.shot(beat(i),1920,1080,false);
    assert.equal(film.shot(beat(i),384,216,true).image,print.image);
    assert.equal(film.shot(beat(i),1080,1920,false).image,print.image);
  }
  assert.deepEqual(seen.slice(warmed),Array.from({length:12},(_,i)=>i));
  console.log('9 live fields, 9 draws. 12 consecutive print fields, 12 draws including previews.');
});

test('Movie output swaps textures once per field, limits steps and frees memory',()=>{
  start('afterimage');
  run('optics.preset',{name:'Shell'});
  run('optics.cable',{port:'in',from:'dry'});
  const passes=[],inputs=[],deleted=[],uniforms={};
  let next=0,unit=0,dest,blits=0;
  const gl=new Proxy({
    TEXTURE0:0,canvas:{addEventListener(){}},
    getShaderParameter:()=>true,getProgramParameter:()=>true,
    getUniformLocation:(_,name)=>name,
    getParameter:k=>k==='VIEWPORT'?[0,0,320,180]:null,
    createTexture:()=>++next,deleteTexture:k=>deleted.push(k),
    activeTexture:i=>unit=i,bindTexture:(_,id)=>inputs[unit]=id,
    uniform1f:(name,v)=>uniforms[name]=v,
    framebufferTexture2D:(_,a,t,id)=>dest=id,
    drawArrays(){
      assert(!inputs.includes(dest));
      passes.push({dest,past:inputs[2],limit:uniforms.limit});
    },
    blitFramebuffer:()=>blits++
  },{get:(o,k)=>o[k]??(k===k.toUpperCase()?k:()=>{})});
  const canvas={width:320,height:180,getContext:k=>k==='webgl2'?gl:{drawImage(){}}};
  const w={S88:M,S88App:window.S88App,S88Automation:window.S88Automation,S88PictureBus:R,
    document:{createElement:()=>({...canvas})}};
  vm.runInNewContext(readFileSync('ui/video-synth/vision.js','utf8'),{window:w,setTimeout(){},clearTimeout(){}});
  const frame=(sec,reset=false)=>w.S88Vision.master(canvas,sec,{making:true,song:M.song,reset},[]);
  frame(0,true);frame(.04);frame(.04);
  assert.equal(passes.length,2);
  assert.equal(blits,3);
  assert.equal(passes[0].dest,passes[1].past);
  assert.equal(passes[1].dest,passes[0].past);
  assert(passes[1].limit*25<1.5);
  run('optics.flashes',{on:true});
  frame(.08);assert.equal(passes[2].limit,1);
  run('optics.flashes',{on:false});
  w.S88Vision.release(gl);assert.equal(new Set(deleted).size,5);
});

test('The Room cabinet has a clear labeled target at each dial, button and fader',()=>{
  start('afterimage');
  let look;
  const w={S88:M,S88Tabletop:T,S88PictureBus:R,S88RoomCamera:camera,S88Host:{pictures:()=>V},
    S88TableLook:(_,l)=>look=l};
  w.window=w;
  vm.createContext(w);
  for(const f of ['room/synth-look-parts','room/synth-look','room/synth-look-console','room/desk','table/things/glitch/look'])
    vm.runInContext(readFileSync('ui/'+f+'.js','utf8'),w,{filename:f});
  const t={kind:'glitch',slot:2,keep:{},px:12};
  look.draw({in(o,f){f();},part(){}},t);
  const controls=t.keep.panel.controls;
  assert.equal(new Set(controls.map(q=>q.key)).size,controls.length);
  assert.deepEqual(controls.filter(q=>q.kind==='slider').map(q=>q.label).join(), 'ECHO,MIX');
  for(const key of Object.keys(R.defaults)) assert(controls.some(q=>q.label===key));
  for(const q of controls) for(const dx of [-2,2]) for(const dz of [-2,2]){
    const line={from:[q.x+dx,80-q.z-dz,117.5],dir:[0,0,-1]};
    assert.equal(w.S88RoomDesk.under(t,line,true,1100)?.p,q,q.label);
  }
});

test('Bringing the rig follows the new slots and unplugging a camera is one undo',()=>{
  start('projection');
  run('room.bring',{preset:'afterimage'});
  const things=M.song.tracks[P.table(M.song)].host.state.things;
  const cam=things.find(t=>t.kind==='camera').slot;
  const tv=things.find(t=>t.kind==='screen').slot;
  assert.equal(V.tuned(tv),'camera:'+cam);
  assert.equal(camera.at(M.song).snapshot(0).cameras[cam].on.slot,tv);
  run('optics.cable',{slot:2,from:'camera:'+cam});
  run('optics.cable',{port:'in',from:'camera:'+cam});
  run('room.take',{slot:cam});
  assert.equal(V.channel(2),'film');assert(!desk().in);
  doc.undo();assert.equal(desk().in,'camera:'+cam);assert.equal(V.channel(2),desk().in);
});

test('A TV reads the editor’s default edit even before the first saved cut',()=>{
  const scene={name:'First picture'},film={scenes:[scene]},painted=[];
  const w={S88:M,S88PictureBus:R,S88Video:{project:()=>film},
    S88NewSchool:{clock:()=>({level:()=>0})},
    S88VideoEngine:{W:384,H:216,setShape(){},resolveAtBar:()=>({sceneIdx:0,localFrac:0}),
      still:(canvas,sc,f,sec,cv,opts)=>painted.push([sc.name,opts.liveCamera,opts.beat])}};
  vm.runInNewContext(readFileSync('ui/video-synth/vision.js','utf8'),{window:w});
  const out={width:256,height:144,getContext:()=>({save(){},fillRect(){},scale(){},restore(){}})};
  w.S88Vision.source(M.song,'film',0,out,()=>{});
  assert.deepEqual(painted,[[scene.name,true,0]]);
});

test('The camera, lab and TVs can lose the device together, even while compiling',()=>{
  const gl={isContextLost:()=>true};
  const w={S88RoomCamera:{},S88PictureShaders:{},document:{createElement:()=>({
    addEventListener(){},getContext:()=>gl
  })}};
  for(const file of ['room/camera-gl','video-render'])
    vm.runInNewContext(readFileSync('ui/'+file+'.js','utf8'),{window:w,document:w.document});
  /** @param {unknown} scope
   * @returns {asserts scope is {S88RoomCamera:{gl(g:object):unknown},
   * S88PictureGPU:{draw(f:object):unknown,television(f:object,s:object):unknown}}} */
  function ready(scope){
    assert(scope && typeof scope==='object' && 'S88RoomCamera' in scope && 'S88PictureGPU' in scope);
  }
  ready(w);
  const check=()=>{
    assert.equal(w.S88RoomCamera.gl(gl),null);
    assert.equal(w.S88PictureGPU.draw({}),null);
    assert.equal(w.S88PictureGPU.television({},{}),undefined);
    for(const id of ['tv1','tv2']) assert.equal(V.render(gl,id,320,180,'film',0),null);
  };
  check();
  let lost=false;
  Object.assign(gl,{isContextLost:()=>lost,createProgram:()=>({}),createShader(){lost=true;return null;}});
  check();
  lost=false;
  assert.equal(w.S88PictureGPU.draw({}),null);
  lost=false;
  assert.equal(V.render(gl,'tv1',320,180,'film',0),null);
});
