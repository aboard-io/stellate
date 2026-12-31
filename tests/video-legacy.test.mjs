// Exercise the same open, undo and save boundaries as an imported song.
import assert from 'node:assert/strict';
import headless from './headless.js';
const H=headless.boot();
await H.ready;
/**
 * @typedef {{videoLab?:{tracks:{id:number,name:string,size:number,turn:number,opacity:number,
 *   stages:{kind:string,scan?:number}[],routes:{target:string}[],
 *   clips:{source:string,at:number,words?:{look:string,lyrics:number}}[]}[]},
 *   drawings?:{motion:{shapes:{keys:{x:number}[]}[]}[],clips:({fd?:string[]}|null)[]},
 *   automation?:{target:{param:string},points:{val:number}[]}[]}} Imported
 * @param {unknown} w
 * @returns {asserts w is {
 *   S88:{song:Imported},S88Doc:{own():object,errors:string[],undo():void,redo():void},
 *   S88Host:{said:string[]},S88Schema:{readSong(s:string):Imported,videoNotice(s:Imported):string},
 *   S88App:{setSong(s:object,name:string,options:object):boolean,
 *   sdk:{paramApply(t:object,v:number):void,paramSet(t:object,v:number):void,paramGet(t:object):{display:string}}}
 * }}
 */
function loaded(w){
  assert.ok(w && typeof w==='object');
  for(const key of ['S88','S88Doc','S88Host','S88Schema','S88App']) assert.ok(key in w,key);
}
loaded(window);
const {S88:M,S88Doc:doc,S88Host:host,S88Schema:schema,S88App:app}=window;
const before=JSON.stringify(doc.own());
const old=JSON.parse(before);
delete old.videoLab;
delete old.drawings;
const red=String.fromCharCode(250,1).repeat(256), blue=String.fromCharCode(250,2).repeat(256);
const pal=[0,0xf00,0x00f,...Array(253).fill(0)];
old.video={v:2,channels:[
  {gen:'CLIP',clip:0,blend:'KEY',zoom:512,fader:204,rotZ:40},
  {gen:'WORDS',text:'Night',look:'NEON',font:'SANS'}],
  clips:[{n:2,pal,data:btoa(red+blue)},null,{n:1,pal,fd:[btoa(blue)]}],
  cues:[{bar:0,ch:0,do:'CUT IN',slot:0},{bar:1,ch:0,do:'CUT IN',slot:2}],
  motion:[{slot:3,shapes:[{kind:'BOX',keys:[{t:0,x:71}]}]}],
  master:{scan:51,pulse:2},kara:{on:1,t:0,bars:1}};
old.tracks[0].patch.mod=[{src:2,amt:25,dst:'VID 1 FADER',via:0}];
old.tracks[0].patterns[0].lanes=[{dst:'VID 1 ROT X',vals:[1]}];
old.automation=['vid.hue','vid.bright'].map((param,i)=>({
  id:'a'+i,target:{track:0,param},points:[{bar:0,val:.25}]}));
const count=host.said.length;
assert.ok(app.setSong(old,'Night',{label:'OPEN'}),doc.errors.at(-1));
await Promise.resolve();
const notices=host.said.slice(count).filter(x=>x.includes('VideoLab'));
assert.equal(notices.length,1);
for(const what of [/pulses/,/bright/,/ROT X/]) assert.match(notices[0]||'',what);
assert.ok(old.video && !old.drawings);
const song=M.song;
const t=song.videoLab?.tracks.find(t=>t.name==='Channel 1');
assert.ok(t);
assert.equal(t.size,2);
assert.equal(Reflect.get(t.clips[0]||{},'key'),1);
assert.equal(t.turn,40);
assert.equal(t.opacity,.8);
assert.equal(t.stages.find(s=>s.kind==='analog')?.scan,.2);
assert.equal(t.routes[0]?.target,'vid.lab.'+t.id+'.opacity');
assert.deepEqual(t.clips.map(c=>[c.source,c.at]),[['drawing:0',0],['drawing:2',4]]);
assert.equal(song.videoLab?.tracks[0]?.clips[0]?.words?.look,'neon');
assert.equal(song.videoLab?.tracks.at(-1)?.clips[0]?.words?.lyrics,0);
assert.equal(song.drawings?.motion[0]?.shapes[0]?.keys[0]?.x,71);
const clips=song.drawings?.clips;
assert.equal(clips?.[1],null);
assert.equal(clips?.[0]?.fd?.[1],clips?.[2]?.fd?.[0]);
for(const [i,packed] of (clips?.[0]?.fd||[]).entries()){
  const pairs=atob(packed);
  let n=0;
  for(let k=0;k<pairs.length;k+=2){
    n+=pairs.charCodeAt(k);
    assert.equal(pairs.charCodeAt(k+1),i+1);
  }
  assert.equal(n,1920*1080);
}
assert.equal(clips?.[0]?.fd?.length,2);
assert.equal(song.automation?.length,1);
assert.match(song.automation?.[0]?.target.param||'',/^vid\.lab\.\d+\.stage\.\d+\.hue$/);
assert.equal(song.automation?.[0]?.points[0]?.val,.625);
const saved=JSON.stringify(doc.own());
for(const param of ['vid.hue','vid.bright','VID 4 ZOOM','vid.lab.999.x']){
  const target={param,track:0};
  app.sdk.paramApply(target,.01);
  app.sdk.paramSet(target,.01);
  assert.equal(app.sdk.paramGet(target).display,'–');
  assert.equal(JSON.stringify(doc.own()),saved);
}
doc.undo();
assert.equal(JSON.stringify(doc.own())===before,true);
doc.redo();
assert.equal(JSON.stringify(doc.own())===saved,true);
const reread=schema.readSong(saved);
assert.deepEqual(reread.videoLab,song.videoLab);
assert.deepEqual(reread.drawings,song.drawings);
assert.deepEqual(reread.automation,song.automation);
assert.equal(schema.videoNotice(reread),'');
console.log('Legacy video opened with one notice, one undo and a lossless second read.');
