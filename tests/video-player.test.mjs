import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const V=createRequire(import.meta.url)('../ui/os/doc/video-lab.js');
/** @param {unknown} v @returns {asserts v is {kinds:Record<string,object>,defaults(row:object|undefined):object}} */
function check(v) {
  assert.ok(v && typeof v==='object' && 'kinds' in v && 'defaults' in v && typeof v.defaults==='function');
}
check(V);
/** @type {unknown[][]} */
const calls=[];
function canvas() {
  const ctx={stroke(){},fillText(){},save(){},restore(){},fillRect(){},clearRect(){},rotate(){},scale(){},
    translate(/** @type {number[]} */ ...args){calls.push(['place',...args]);},
    drawImage(/** @type {unknown} */ image){if(typeof image==='string')calls.push([image]);}};
  const cv={width:800,height:450,getContext:()=>ctx};
  Object.assign(ctx,{canvas:cv});
  return cv;
}
const page={S88VideoLab:V,S88:{tempoMap:()=>null},
  S88Footage:{film:(/** @type {string} */ id)=>({secs:100,
    shot(/** @type {unknown[]} */ ...a){calls.push([id,...a]);return {image:'live'};},
    at(/** @type {number} */ sec){calls.push([id,sec]);return {image:'recorded'};}
  })}};
const context={window:page,document:{createElement:canvas}};
runInNewContext(readFileSync(new URL('../ui/video-player.js',import.meta.url),'utf8'),context);
const clip={at:2,len:12,offset:1,rate:2,fadeIn:0,fadeOut:0,warp:[[2,3]],loop:5};
const a={id:1,x:.25,y:.5,mute:0,solo:0,clips:[{...clip,source:'clip:cat'}],signals:[],stages:[],routes:[]};
const b={...a,id:2,x:.75,clips:[{...clip,source:'camera:3'}]};
const song={bpm:120,videoLab:{shape:'wide',tracks:[a,b]}};
const dest=canvas();
function draw(beat=4) {
  calls.length=0;
  runInNewContext('window.S88Pictures.render(song,dest,beat,true)',{...context,song,dest,beat});
  return calls.slice();
}
assert.deepEqual(draw(),[['cat',1],['recorded'],['camera:3',4,800,450,true],['live'],['place',200,225],['place',600,225]]);
assert.deepEqual(draw(),draw());
b.solo=1;
assert.deepEqual(draw().filter(x=>x[0]==='place'),[['place',600,225]]);
b.mute=1;
assert.deepEqual(draw(14),[['place',200,225]]);
console.log('VideoLab live and recorded clocks, bounds, stacking, mute and solo passed');

// A recording GL checks lifetimes and framebuffer hazards. Real compile/link
// diagnostics come from build/videolook.mjs on the reviewer's device.
let created=0,draws=0,active=0;
/** @type {Map<unknown,unknown>} */
const targets=new Map();
/** @type {unknown[]} */
const samplers=[];
/** @type {unknown} */
let bound;
const device={
  canvas:dest, TEXTURE0:0,
  checkFramebufferStatus:()=>1,isContextLost:()=>false,getShaderParameter:()=>true,getProgramParameter:()=>true,
  createTexture:()=>++created,createFramebuffer:()=>++created,createShader:()=>++created,
  activeTexture(/** @type {number} */ slot){active=slot;},
  bindFramebuffer(/** @type {unknown} */ _,/** @type {unknown} */ fb){bound=fb;},
  bindTexture(/** @type {unknown} */ _,/** @type {unknown} */ t){samplers[active]=t;},
  framebufferTexture2D(/** @type {unknown[]} */ ...args){targets.set(bound,args[3]);},
  drawArrays(){assert.ok(!samplers.includes(targets.get(bound)),'feedback loop');draws++;}
};
const gl=new Proxy(device,{get:(a,k)=>Reflect.get(a,k)??(typeof k==='string'&&k===k.toUpperCase()?1:()=>{})});
const gpu={...context,Intl,Path2D:class {},document:{createElement:()=>({...canvas(),addEventListener(){},
  getContext:(/** @type {string} */ key)=>key==='webgl2'?gl:canvas().getContext()})}};
for(const file of ['kit/lettering','video-art','video-passes','video-render'])
  runInNewContext(readFileSync(new URL('../ui/'+file+'.js',import.meta.url),'utf8'),gpu);
const kinds=Object.keys(V.kinds);
for(const kind of kinds){
  const src=String(runInNewContext('window.S88PictureShaders.fragment(kind)',{...gpu,kind}));
  assert.match(src,/^#version 300 es/);
  assert.doesNotMatch(src,/undefined/);
  for(const key of src.match(/\bu_\w+/g)||[])assert.ok(src.includes('uniform float '+key+';'),key);
}
for(let i=0;i<kinds.length;i+=8){
  /** @type {object[]} */
  const stages=kinds.slice(i,i+8).map((kind,k)=>({...V.defaults(V.kinds[kind]),kind,on:1,id:k+2,wet:.7,cross:k?2:0}));
  const track={...a,signals:[{source:'self'},{source:'feedback'}],stages};
  const doc={tracks:[track]};
  const f={lab:doc,w:800,h:450,frame:0,beat:0,playing:true,dry:[canvas().getContext()]};
  const test={...gpu,f};
  const plan=()=>JSON.stringify(runInNewContext('window.S88PictureGPU.plan(f.lab)',test));
  assert.equal(plan(),plan());
  const render=()=>runInNewContext('window.S88PictureGPU.draw(f)',test);
  draws=0;render();
  assert.equal(draws,stages.length+7);
  const first=created;
  render();
  assert.equal(draws,stages.length+7);
  f.frame++;render();
  assert.equal(created,first);
  assert.equal(draws,2*(stages.length+7));
}
console.log('All eleven passes, cross and history bindings, guard, repeated frames and allocation counts passed');

runInNewContext(readFileSync(new URL('../ui/video-motion.js',import.meta.url),'utf8'),{
  window:Object.assign(page,{S88Automation:{on:()=>true,place:()=>.25},
    S88NewSchool:{clock:()=>({read:()=>[{pitch:64,age:1,velocity:.8}]})},
    S88VideoListen:{read:()=>({level:.5,bands:[.75,.25,0]})}}),structuredClone});
for(const [by,expected] of Object.entries({beat:.75,lfo:.25,band:.625,level:.5,note:.25+32/127,envelope:.25+.4*Math.exp(-5/4)})){
  const target='vid.lab.1.opacity';
  const moving={...a,opacity:1,routes:[{target,by,track:0,index:by==='band'?0:2,depth:.5}]};
  const doc={tracks:[moving]};
  const values=runInNewContext(`const path=window.S88PictureMotion.bind({automation:[{target:{param:target}}]},doc);
    [0,1,0].map(beat=>{path.step({beat,frame:0});return path.work.tracks[0].opacity;})`,{...context,doc,target});
  assert.ok(Array.isArray(values));
  assert.ok(Math.abs(values[0]-Number(expected))<1e-9,by);
  assert.equal(values[0],values[2]);
  assert.equal(moving.opacity,1);
}
console.log('Normalized lanes precede six motion sources and never overwrite the song');

// Zero-width strokes still need bearings. Test real advances, including
// the space, using the demo text and every built-in face.
runInNewContext(`
  for(const face of window.S88PictureArt.faces){
    const at=[];
    const ctx={...canvas().getContext(),translate(x,y){if(y===0) at.push(x)}};
    const style={...window.S88VideoLab.defaults(window.S88VideoLab.kinds.words),
      text:'LIGHT WHEEL',face};
    window.S88PictureArt.words({w:960,h:540},ctx,style,0);
    const centers=at.filter((_,i)=>i%2);
    assert.equal(centers.length,style.text.length);
    let right=-Infinity;
    for(const [i,x] of centers.entries()){
      const w=window.S88Type.draw(style.text[i],{face,size:100}).w;
      assert.ok(x-w/2-right>=9,face+' '+i);
      right=x+w/2;
    }
  }
`,{...gpu,canvas,assert});
const singer={sections:[{bars:2,scene:'a'}],scenes:[{id:'a',pats:[0]}],
  tracks:[{patterns:[{len:8,notes:[{s:0,l:2,w:'one'},{s:4,l:1,w:'two'}]}]}]};
const demo=JSON.parse(readFileSync(new URL('../ui/songs/light-wheel.json',import.meta.url),'utf8'));
assert.ok(demo.tracks[1].host.state.things.some((/** @type {{kind:string;slot:number}} */ q)=>q.kind==='camera'&&q.slot===7));
runInNewContext(`for(const [name,...specs] of window.S88VideoLab.presets){
  const track={...demo.videoLab.tracks[0],stages:specs.map((s,i)=>({...s,on:1,cross:0,id:i+2}))};
  const plan=()=>window.S88PictureGPU.plan({tracks:[track]});
  assert.equal(JSON.stringify(plan()),JSON.stringify(plan()));
  assert.equal(plan()[0].passes.length,specs.length,name);
}`,{...context,demo,assert});
assert.equal(runInNewContext(`const art=window.S88PictureArt;
  JSON.stringify([art.letters("e\\u0301🙂"),[0,.5,1,2].map(n=>art.lyric(singer,0,n)),
    [-.01,0,.49,.5,1].map(n=>art.index(n,.5,2))])`,{...context,singer}),
  JSON.stringify([['é','🙂'],['one','','two','one'],[1,0,0,1,0]]));
console.log('Graphemes, lyric rests, repeated notes and drawing frame boundaries passed');

// Exact inputs may need another attempt. Keep every feedback texture at
// its original position until all the promises have settled.
const movie={...song,videoLab:{shape:'tall',tracks:[{...a,signals:[{source:'self'}],
  clips:[{...clip,source:'photo:shot.png'}],stages:[{kind:'feedback',id:8,on:1,wet:1,cross:0}]}]}};
let decoded=0;
const photo={naturalWidth:0,complete:false,decode:async()=>{decoded++;}};
const job={...gpu,movie,canvas:canvas(),waits:[]};
Object.assign(page,{S88VideoEngine:{getPhoto:()=>photo}});
const exact=()=>runInNewContext('window.S88Pictures.render(movie,canvas,4,false,waits,true)',job);
draws=0;
exact();
assert.equal(decoded,1);
assert.equal(draws,0);
assert.equal(job.waits.length,1);
await Promise.all(job.waits);
job.waits.length=0;
photo.naturalWidth=1080;
exact();
assert.equal(draws,7);
exact();
assert.equal(draws,7);
assert.equal(runInNewContext('window.S88Pictures.needsFilm(movie.videoLab)',job),false);
assert.equal(runInNewContext('window.S88Pictures.needsFilm({tracks:[{clips:[],signals:[{source:"film"}]}]})',job),true);
assert.equal(runInNewContext('window.S88Pictures.size("tall").join("x")',job),'1080x1920');
assert.equal(runInNewContext('window.S88Pictures.size("square").join("x")',job),'1080x1080');
console.log('An exact frame waits for its photo, advances once and retains its output');

for(const reduced of [true,false]){
  const target=canvas();
  let attempts=0;
  Object.assign(page,{matchMedia:()=>({matches:reduced}),S88PictureGPU:{
    draw(){attempts++;return reduced?target:null;}
  }});
  const task={...context,song,target};
  runInNewContext('for(const t of [4,4,5,6]) window.S88Pictures.render(song,target,t,true)',task);
  assert.equal(attempts,1);
}
console.log('Reduced motion and unavailable WebGL hold the first picture');

// A TV passes playing=false. The viewer must still hold until an explicit
// seek, and the export must fail if it cannot obtain a completed picture.
runInNewContext(`
  const monitor=canvas(),nested=canvas(),pictures=window.S88Pictures;
  let attempts=0,prior,seen;
  nested.getContext().drawImage=image=>seen=image;
  window.matchMedia=()=>({matches:true});
  window.S88PictureGPU={
    draw(f){
      attempts++;
      if(attempts===2) pictures.render(song,nested,4,false);
      return canvas();
    }
  };
  pictures.render(song,monitor,4,false);
  prior=pictures.frame(monitor).out.canvas;
  pictures.render(song,monitor,5,false);
  assert.equal(attempts,1);
  pictures.seek(monitor);
  pictures.render(song,monitor,6,true);
  assert.equal(attempts,2);
  assert.equal(seen,prior);
  window.S88PictureGPU={draw:()=>null};
  assert.throws(()=>pictures.render(song,canvas(),1,false,[],true),/WebGL2/);
`,{...context,canvas,assert,song:{bpm:120,videoLab:{shape:'wide',tracks:[{...a,clips:[]}]}}});
console.log('TV reduced motion, playback seek, nested monitor and absent export device passed');
