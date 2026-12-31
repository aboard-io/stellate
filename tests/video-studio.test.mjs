// Full-size drawing gestures use the command host without DOM or a GPU.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const load=createRequire(import.meta.url);
const host=load('./headless.js');
assert.ok(host && typeof host==='object' && 'boot' in host && typeof host.boot==='function');
const H=host.boot();
await H.ready;
/** @typedef {{drawings:unknown,videoLab:{sheets:Record<number,{drawing:number,frames:object[][]}>}}} Song */
/** @typedef {{S88C:{exec(id:string,args:object):boolean,can(id:string,args:object):boolean,whyNot(id:string,a:object):string},
 * S88:{song:Song},S88Doc:{undo():void,redo():void,history:{ops:{op:string,path:(number|string)[],items?:unknown[]}[]}[]},
 * S88L:{songPNG():Promise<Uint8Array>},S88PNG:{importSong(p:Uint8Array):Promise<{json:string}>},S88Schema:{validate(s:Song):string[]},
 * S88VideoLab:{defaults(k:object):object,kinds:{words:object}},
 * S88App:{motion:{core:{KINDS:string[]}},drawings:{frameTo(p:Uint8Array):string,frameFrom(s:string):Uint8Array,picture(s:Song,k:number,t:number):{px:Uint8Array},nextPicture(s:object):number},
 * paint:{photo:{disk?:Map<string,object>,name:string},addresses(s:Song):number[],strokeOn(s:Song,a:object):Uint8Array,frameOf(s:Song,k:number,t:number):Uint8Array,
 * clip(s:Song,k:number):{n:number},typeset(i:number,size:number,text:string):{mask:Uint8Array},custom:{w:number}}}}} Studio */
/** @param {unknown} w @returns {asserts w is Studio} */
function loaded(w){
  assert.ok(w && typeof w==='object');
  for(const key of ['S88C','S88','S88App','S88Doc','S88Schema','S88VideoLab']) assert.ok(key in w);
}
/** @type {unknown} */
const studio=window;
loaded(studio);
const {S88C:C,S88:M,S88App:A,S88Doc:D,S88Schema:S}=studio;
const pt=A.paint;
/** @param {string} id */
function run(id,args={}){
  assert.ok(C.exec(id,args),id+' '+C.whyNot(id,args));
}
/** @param {string} id @param {object} args */
function undo(id,args){
  const before=M.song.drawings,lab=M.song.videoLab;
  run(id,args);
  const after=M.song.drawings;
  assert.deepEqual(S.validate(M.song),[],id);
  D.undo();assert.deepEqual(M.song.drawings,before,id);assert.deepEqual(M.song.videoLab,lab);
  D.redo();assert.deepEqual(M.song.drawings,after);
}
run('video.track',{action:'add',source:'paint:0'});
const stroke={tool:'brush',color:'#3300ff',width:.1,points:[0,0]};
for(const photo of ['data:image/svg+xml;base64,AAAA','file:///photo.png','data:image/png;base64,AAAA'])
  assert.ok(!C.can('video.paint',{slot:0,sheet:{frames:[[{...stroke,photo}]],period:1}}));
run('video.paint',{slot:0,sheet:{frames:[[stroke]],period:1}});
undo('video.art',{track:1,id:2,action:'paint'});
assert.ok(M.song.videoLab.sheets[0]);
assert.deepEqual(M.song.videoLab.sheets[0].frames,[[stroke]]);
const slot=M.song.videoLab.sheets[0].drawing;
run('paint.slot',{value:pt.addresses(M.song).indexOf(slot)});
const pts=[[1400,1032],[1440,1010],[1500,1050]];
for(const [i,tool] of ['DRAW','LINE','CURVE','BOX','SOLIDBOX','OVAL','SOLIDOVAL','SHAPE','AIRBRUSH','SHADE','DITHER','GRADIENT','FILL'].entries()){
  run('paint.fg',{value:10+i});
  const pixels=pt.strokeOn(M.song,{tool,pts});
  assert.ok(pixels?.some(Boolean),tool);
}
undo('paint.stroke',{tool:'SOLIDBOX',pts,fg:5});
assert.equal(pt.frameOf(M.song,slot,0)[1040*1920+1490],5);
run('paint.grab',{pts});
run('paint.fg',{value:3});
for(const op of ['FlipX','FlipY','Turn','Double','Halve','Outline','Colour','Handle']) run('paint.brush'+op);
const brush=pt.custom;
run('paint.brushTurn',{});
assert.notEqual(pt.custom,brush);
run('paint.brushUndo',{});
assert.equal(pt.custom,brush);
run('paint.onion',{});run('paint.onion',{});
run('paint.move.steps',{value:3});
undo('paint.move.draw',{});
assert.equal(pt.clip(M.song,slot).n,3);
undo('paint.addFrame',{});
const add=D.history.at(-1)?.ops;
assert.ok(add);
assert.ok(add.some(o=>o.op==='splice' && o.path.join('.')==='drawings.clips.'+slot+'.fd' && o.items?.length===1));
assert.ok(!add.some(o=>o.path.length<4));
const saved=await studio.S88PNG.importSong(await studio.S88L.songPNG());
assert.deepEqual(JSON.parse(saved.json).drawings,M.song.drawings);
const noisy=Uint8Array.from({length:1920*1080},(_,i)=>i%251);
const raw=A.drawings.frameTo(noisy);
assert.ok(raw.length<noisy.length*1.34);
assert.deepEqual(A.drawings.frameFrom(raw),noisy);
undo('paint.removeFrame',{});
undo('paint.colour',{k:1,value:0xf31});
undo('paint.beats',{value:3});
const wrapped=A.drawings.picture(M.song,slot,8).px;
assert.ok(A.drawings.picture(M.song,slot,-4).px.every((v,i)=>v===wrapped[i]));
undo('paint.cycleAdd',{});
undo('paint.cycleSet',{key:'rate',k:0,value:19});
run('paint.bg',{value:5});
undo('paint.cycleFrom',{k:0});
undo('paint.gun',{gun:0,value:9});
run('paint.pick',{pts});
for(let i=0;i<20;i++){
  run('paint.text.face',{value:i});
  assert.ok(pt.typeset(i,40,'LAB').mask.some(Boolean));
}
run('paint.text.words',{value:'Test'});
run('paint.text.brush',{});
assert.ok(pt.custom.w>0);
const disk=JSON.parse(readFileSync('ui/photos/index.json','utf8'));
assert.equal(disk.length,38);
for(const p of disk) assert.equal(readFileSync('ui/photos/'+p.file).toString('ascii',1,4),'PNG');
pt.photo.disk=new Map([['sample',{name:'sample',read:()=>({w:1,h:1,data:new Uint8ClampedArray([63,0,0,255])})}]]);
run('paint.photo.disk',{id:'sample'});
assert.equal(pt.photo.name,'SAMPLE');
run('paint.photo.drop',{});
run('paint.photo.take',{});
run('paint.photo.set',{key:'dither',value:1});
run('paint.photo.set',{key:'bright',value:20});
undo('paint.photo.keep',{});
undo('video.art',{track:1,id:2,action:'motion'});
for(const kind of A.motion.core.KINDS) undo('motion.add',{kind});
run('motion.pick',{value:4});
undo('motion.text',{value:'Café'});
undo('motion.set',{key:'face',value:8});
run('motion.at',{value:8});
undo('motion.key',{x:90,y:60});
undo('motion.ease',{value:3});
undo('motion.path',{pts:[[1,1],[120,90],[220,120]]});
undo('motion.track',{value:1});
undo('motion.wait',{});
undo('motion.set',{key:'pitch',value:1});
undo('motion.set',{key:'vel',value:80});
assert.equal(A.drawings.picture(M.song,slot,4).px.length,1920*1080*4);
run('video.stage',{action:'add',track:1,kind:'paint'});
run('video.set',{address:'vid.lab.1.stage.3.sheet',value:3});
undo('video.art',{track:1,id:3,action:'motion'});
assert.notEqual(M.song.videoLab.sheets[3]?.drawing,slot);
const reserved={videoLab:{tracks:[{clips:[{source:'drawing:8'}],signals:[{source:'drawing:9'}]}]}};
assert.equal(A.drawings.nextPicture(reserved),10);
const fake={S88App:A};
runInNewContext(readFileSync('ui/video-art.js','utf8'),{window:fake,Intl});
/** @param {unknown} w @returns {asserts w is {S88PictureArt:{detect(t:Float32Array,r:number):{hz:number}|null,words(f:object,ctx:object,style:object,b:number):void}}} */
function hasArt(w){assert.ok(w && typeof w==='object' && 'S88PictureArt' in w);}
hasArt(fake);
const art=fake.S88PictureArt;
const tone=Float32Array.from({length:2048},(_,i)=>Math.sin(i*440*2*Math.PI/48000));
assert.ok(Math.abs((art.detect(tone,48000)?.hz??0)-440)<1);
assert.equal(art.detect(tone.fill(0),48000),null);
const singer={sections:[{bars:2,scene:'a'}],scenes:[{id:'a',pats:[0]}],
  tracks:[{patterns:[{len:8,notes:[{s:0,n:60,l:2,w:'sun-'},{s:2,n:62,l:1,w:'rise'}]}]}]};
/** @type {[string,string][]} */
const ink=[];
const ctx=new Proxy({fillStyle:"",measureText:(/** @type {string} */ t)=>({width:t.length*50}),fillText(/** @type {string} */ t){ink.push([t,this.fillStyle]);},
  createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>Reflect.get(o,k)??(()=>{})});
const style={...studio.S88VideoLab.defaults(studio.S88VideoLab.kinds.words),face:'sans-serif',lyrics:0,bars:1};
art.words({song:singer,w:1920,h:1080,beat:.5},ctx,style,0);
assert.equal(ink.map(([c])=>c).join(''),'sunrise');
assert.equal(ink.findIndex(([,color])=>color==='#ffca35'),3);
for(const look of ['chrome','airbrush','neon','shadow']){
  ink.length=0;
  art.words({w:1920,h:1080},ctx,{...style,look,lyrics:-1,text:'Été/مرحبا'},0);
  assert.deepEqual(ink.map(([c])=>c),['Été','مرحبا']);
}
console.log('HD tools, frames, palette, photo, fly, Motion, lyrics, titles and undo passed');
