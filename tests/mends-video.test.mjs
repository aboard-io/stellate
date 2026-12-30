import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { M, A, C, Doc, O } from './hosts-kit.mjs';
const read = f => readFileSync(new URL('../ui/'+f+'.js',import.meta.url),'utf8');
const noop = () => {};
function vision() {
  const calls = [], first = [], images = [];
  let count = 0;
  const canvas = () => ({ addEventListener:noop, getContext: () => ({
    save:noop,restore:noop,scale:noop,fillRect:noop, drawImage:img=>images.push(img)
  }) });
  const gl = new Proxy({
    canvas:canvas(), isContextLost:()=>false, getParameter:()=>[0,0,32,18],
    getUniformLocation:(_,name)=>name, uniform1i:(name,v)=>{if(name==='first')first.push(v);},
    createTexture:()=>++count
  },{get:(t,k)=>t[k] ?? (()=>true)});
  const song = { id:'one',bpm:120,tracks:[] };
  const W = { document:{createElement:canvas}, S88:{song,tempoMap:()=>({step:()=>48})},
    S88PictureBus:{read:()=>({on:true,in:'field:ffaaff'}),defaults:{},valid:()=>true},
    S88RoomCamera:{},S88App:{playing:()=>false}, S88Footage:{film:()=>({
      state:'ready',camera:true,waits:()=>false,shot(...args){calls.push(args);return W.shot;}
    })} };
  Function('window',read('video-synth/vision'))(W);
  const frame = (ref='film',opts={}) => W.S88Vision.render(gl,'tv1',32,18,ref,1,opts);
  return {W,gl,frame,first,calls,images};
}
test('stopped edits retain the store, another song resets it',()=>{
  const {W,frame,first}=vision();
  frame();
  W.S88.song={...W.S88.song};
  frame();
  W.S88.song={...W.S88.song,id:'two'};
  frame();
  assert.deepEqual(first,[1,0,1]);
});
test('lost contexts and empty targets skip the pass',()=>{
  const {W,gl,frame}=vision();
  assert.ok(!W.S88Vision.render(gl,'tv',0,18,'film',1));
  gl.isContextLost=()=>true;
  assert.ok(!frame());
});
test('camera discovery must not cache the missing shot',()=>{
  const {W,frame,images}=vision();
  W.S88RoomCamera.taking={};
  frame('camera:2');
  W.shot={image:'next'};
  frame('camera:2');
  assert.deepEqual(images,['next']);
});
test('printed camera requests the still at the mapped beat',()=>{
  const {frame,calls}=vision();
  frame('camera:2',{printing:true});
  assert.deepEqual(calls,[[12,32,18,false]]);
});
for(const kind of ['scope','videosynth','monitor']) test('Open panel for '+kind,async()=>{
  let result;
  const root={S88RoomParts:{async need(key){
    assert.equal(key,'videoPanel');
    root.S88VideoPanel={open:(slot,fn)=>{result=[slot,fn];}};
  }}};
  const code=read('room/hud/hud').split('function runPlateAction')[1].split('// ---- Live layout')[0];
  const run=(id,args)=>{result=[id,args];};
  const action=Function('root','table','T','sound','run','return function runPlateAction'+code)
    (root,()=>({}),{at:()=>({kind,slot:4}),kind:noop},null,run);
  await action({slot:4},{id:'act:panel'});
  assert.deepEqual(result,kind==='scope'?['scope.open',{scope:4}]:[4,run]);
});
test('the TV can be drawn without a pictures host',()=>{
  let look;
  Function('window','S88TableLook',read('table/things/screen/look'))({S88Host:{pictures:()=>null}},(_,l)=>{look=l;});
  look.draw({room:{gl:{}},part:noop,in:noop},{slot:0,v:()=>0});
});
for(const id of ['room.take','room.use','room.off']) test(id+' disconnects a removed source',()=>{
  assert.ok(C.exec('room.use',{t:0,preset:'afterimage'}));
  assert.ok(C.exec('optics.cable',{port:'in',from:'camera:1'}));
  Doc.dispatch([O.set(['optics','sways'],[[1,'AIM',1,50]])],{label:'MOVE'});
  C.exec('auto.add',{param:'vid.synth.1.cut',track:0});
  assert.ok(C.exec(id,id==='room.take'?{slot:1}:{t:0}));
  assert.ok(!M.song.optics.raster.in);
  assert.deepEqual(M.song.optics.sways,[]);
  assert.ok(!M.song.automation.some(l=>l.target.param==='vid.synth.1.cut'));
  Doc.undo();
  assert.equal(M.song.optics.raster.in,'camera:1');
});
test('a shelf screen never waits and deleted films release both resources',()=>{
  const code=read('table/stand');
  const start=code.indexOf('picture(name, film, o =');
  assert.ok(start>=0);
  const picture=code.slice(start,code.indexOf('    in(o, fn)',start));
  const dropped=[];
  const P={list:[],own:{kind:'screen',id:-1}},films=new Map();
  const room={mesh:()=>({drop:()=>dropped.push('mesh')}),film:()=>({end:()=>dropped.push('film')})};
  const make=Function('P','films','room','LOOKS','K','mul','at','R','COLOUR',
    'let waits=false,seen=0;return {get waiting(){return waits;},'+picture+'}');
  const screen=make(P,films,room,{screen:{face:noop}},null,noop,noop,{},{});
  screen.picture('face',null);
  assert.equal(screen.waiting,false);
  assert.match(code,/lookHooks.delete\(onLookRegistered\)[\s\S]*?headroom:/);
  P.own.id=1;
  screen.picture('face',null);
  const fn=code.slice(code.indexOf('function dropFilms('),code.indexOf('const G = {'));
  const drop=Function('films',fn+';return dropFilms')(films);
  drop([{kind:'screen',slot:1}]);
  assert.deepEqual(dropped,[]);
  drop([]);
  assert.deepEqual(dropped,['mesh','film']);
  drop();
  assert.equal(films.size,0);
});
test('Room watches TV revisions and closes picture wiring when leaving',()=>{
  const page=read('table/page');
  assert.match(page,/guests\?\.video.*S88VideoPlay\?\.revision/);
  assert.match(page,/S88PictureBay\?\.close/);
});
test('Picture Bay sleeps when hidden and closes a deleted channel',()=>{
  const tick=read('video-synth/bay').split('function tick(){')[1].split('box.onclose')[0];
  const box={open:true,close(){box.open=false;}},W={document:{hidden:true},requestAnimationFrame:noop};
  const run=Function('W','P','box','slot','s','d','V',
    'let raf;return function tick(){'+tick)(W,{find:noop},box,3,()=>({}),noop,{});
  run();
  assert.ok(box.open);
  W.document.hidden=false;run();
  assert.ok(!box.open);
});
test('stopped video drawer rests between edits',()=>{
  const code=read('daw-rows').split('let frames = 0;')[1].split('// ====')[0];
  let renders=0;
  const s={bpm:120},c={},p={scenes:[{}]};
  const draw=Function('vid','U','document','playing','project','clamp','V','M','S','vBars','VE','rt','window',
    'let frames=0;'+code+';return drawFrame')(2,{tab:'video'},{querySelector:()=>c},()=>false,
      ()=>p,v=>v,{vid_sel_scene:0},{tempoMap:noop},()=>s,()=>1,
      ()=>({renderFrame:()=>renders++}),{},{S88Video:{lyrics:noop},S88NewSchool:{clock:noop}});
  for(let i=0;i<120;i++) draw(0);
  assert.ok(renders>0 && renders<=5,String(renders));
});
test('projectors request depth, not a shaded copy of the instruments',()=>{
  assert.match(read('room/optics'),/scene\(q.eye,q.to,q.lens,shadow, *true\)/);
  assert.match(read('tape-room').split('function scene(eye')[1].slice(0,1300),/P.depth/);
});

test('still camera discovery never fades up from black',()=>{
  const {W,frame,first}=vision();
  W.S88RoomCamera.taking={still:true};
  frame('camera:2');W.shot={image:'other'};frame('camera:2');
  assert.deepEqual(first,[1,1]);
});
test('transition buffers follow the output shape',()=>{
  const {W,gl}=vision(),sizes=[];
  W.S88NewSchool={clock:()=>({level:()=>0})};
  W.S88VideoEngine={filmProject:()=>({scenes:[{}]}),setShape:noop,still:noop,
    resolveAtBar:()=>({inTrans:true}),change:(a,b)=>sizes.push([a.width,b.height])};
  const out=gl.canvas;
  for(const [width,height] of [[32,18],[18,32]]){
    Object.assign(out,{width,height});
    W.S88Vision.source(W.S88.song,'dry',1,out,noop);
  }
  assert.deepEqual(sizes,[[32,18],[18,32]]);
});
test('Glitch lanes belong to the master and survive track deletion',async()=>{
  await C.exec('song.init',{},{confirmed:true});
  await C.exec('auto.add',{track:0,param:'vid.glitch.bend',label:'Glitch Bend'});
  const {target}=M.song.automation[0];
  assert.deepEqual([target.module,target.lo,target.hi],['master',0,100]);
  await C.exec('track.remove',{t:0},{confirmed:true});
  assert.deepEqual(M.song.automation[0].target,target);
});
