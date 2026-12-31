// Run the real Room, film cache, footage reader and VideoLab player. The lens
// records its pose on the canvas in place of rasterizing the Room.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import headless from './headless.js';
const H=headless.boot();
await H.ready;
const page=vm.createContext({...window,console,structuredClone,setTimeout:()=>0,clearTimeout(){}});
page.window=page;
/** @typedef {{eye:number[],rig:{shoulder:number[],elbow:number[],wrist:number[]}}} Pose */
/** @typedef {{width:number,height:number,pose?:Pose}} Frame */
function canvas(){
  /** @type {Frame} */
  const target={width:1280,height:720};
  const ctx={canvas:target,save(){},restore(){},translate(){},scale(){},rotate(){},fillRect(){},clearRect(){},
    drawImage(/** @type {Frame} */ source){if(source.pose) target.pose=source.pose;}};
  return Object.assign(target,{getContext:()=>ctx});
}
page.document={createElement:canvas};
page.S88RoomParts={load:async()=>{}};
page.S88TableStand={make:()=>({waits:false})};
page.S88TapeRoom={make:(/** @type {Frame} */ canvas)=>({canvas,gl:{isContextLost:()=>false},table(){}})};
for(const name of ['room/camera','os/video/footage','room/camera-film','video-player','video-motion']){
  vm.runInContext(readFileSync(new URL('../ui/'+name+'.js',import.meta.url),'utf8'),page,{filename:name});
}
/**
 * @typedef {{next:number,tracks:{id:number,signals:{source:string}[],clips:{id:number}[],stages:{x:number}[]}[]}} Lab
 * @typedef {{beat:number,lab:Lab}} Picture
 * @typedef {{v:number,videoLab:Lab,automation:{id:string,name:string,points:object[],target:{param:string,label:string}}[]}} DocumentSong
 * @param {vm.Context} w
 * @returns {asserts w is vm.Context & {
 *   S88C:{exec(id:string,args:object):boolean}, S88:{song:DocumentSong,heardSteps():number},
 *   S88RoomCamera:{gl():object,at(song:DocumentSong):{snapshot(n:number):{cameras:{2:Pose}}}},
 *   S88RoomFilm:{preview(slot:number):Frame}, S88Footage:{film(ref:string):{opened:Promise<void>,state:string}},
 *   S88Pictures:{render(song:DocumentSong,out:Frame,beat:number,playing:boolean):void,
 *     frame(out:Frame):Picture,source(f:Picture,c:object,ref:string,beat:number):void},
 *   S88VideoLab:{setting(song:DocumentSong,param:string):{value:number,label:string,part:number}},
 *   S88App:{sdk:{paramGet(target:{param:string}):{label:string}}},
 *   S88PictureMotion:{bind(song:DocumentSong,lab:Lab,work?:Lab):{step(f:{beat:number}):void,work:Lab}},
 *   S88Schema:{validate(song:DocumentSong):string[]}
 * }}
 */
function loaded(w){
  for(const key of ['S88C','S88','S88RoomCamera','S88RoomFilm','S88Footage','S88Pictures',
    'S88VideoLab','S88App','S88PictureMotion','S88Schema']) assert.ok(w[key],key);
}
loaded(page);
const {S88C:C,S88:M,S88RoomCamera:camera,S88RoomFilm:film,S88Pictures:player}=page;
M.heardSteps=()=>0;
assert.ok(C.exec('room.use',{t:0,preset:'crane-piano'}));
const ref='camera:2';
assert.ok(C.exec('video.track',{action:'add',source:ref,name:'Crane'}));
const layer=M.song.videoLab.tracks.at(-1);
assert.ok(layer);
const track=layer.id;
assert.ok(C.exec('video.signal',{track,socket:1,source:ref}));
const reel=page.S88Footage.film(ref);
await reel.opened;
assert.equal(reel.state,'ready');
/** @type {number[]} */
const widths=[];
camera.gl=()=>({take(/** @type {{canvas:Frame}} */ room,/** @type {object} */ _snapshot,
    /** @type {Pose} */ pose,/** @type {number} */ width){
  widths.push(width);
  room.canvas.pose=pose;
}});
const out=canvas(),socket=canvas();
function picture(){
  player.render(M.song,out,0,true);
  const frame=player.frame(out);
  const layer=frame.lab.tracks.at(-1);
  assert.ok(layer?.signals[1]);
  player.source(frame,socket.getContext(),layer.signals[1].source,frame.beat);
  const expected=camera.at(M.song).snapshot(0).cameras[2];
  assert.ok(expected.rig.elbow && expected.rig.shoulder && expected.rig.wrist);
  assert.deepEqual(out.pose,expected);
  assert.equal(socket.pose,out.pose);
  assert.equal(film.preview(2).pose,out.pose);
  return expected;
}
const before=picture();
assert.deepEqual(widths,[1280]);
assert.ok(C.exec('room.set',{slot:2,key:'ELBOW',value:83}));
assert.equal(film.preview(2).width,384);
const after=picture();
assert.notDeepEqual(before.eye,after.eye);
assert.notDeepEqual(before.rig.wrist,after.rig.wrist);
assert.deepEqual(widths,[1280,384]);
console.log('Crane move reached the track and socket. One draw in either viewer order.');

// Stable stage IDs survive a reorder. The display follows the new grid
// position while the lane and wave still move the very same setting.
assert.ok(C.exec('video.stage',{track,action:'add',kind:'feedback'}));
const id=M.song.videoLab.next-1, param='vid.lab.'+track+'.stage.'+id+'.x';
const setting=()=>page.S88VideoLab.setting(M.song,param);
assert.equal(setting().part,0);
assert.ok(C.exec('auto.add',{param,points:[{bar:0,val:.25}]}));
assert.equal(M.song.automation.at(-1)?.target.label,setting().label);
assert.ok(C.exec('video.route',{track,target:param,by:'lfo',index:2,depth:.1}));
assert.ok(C.exec('video.stage',{track,action:'add',kind:'warp'}));
assert.ok(C.exec('video.stage',{track,action:'move',id,to:1}));
assert.equal(setting().part,1);
assert.match(setting().label,/2 Feedback X/i);
const lane=M.song.automation.at(-1);
assert.ok(lane);
assert.equal(lane.target.label,setting().label);
assert.equal(lane.name,setting().label.toUpperCase());
assert.equal(page.S88App.sdk.paramGet({param}).label,setting().label);
assert.equal(page.S88App.sdk.paramGet({param:'master'}).label,'MAIN');
const motion=page.S88PictureMotion.bind(M.song,M.song.videoLab);
for(const {beat,x} of [{beat:.25,x:.35},{beat:.75,x:.15}]){
  motion.step({beat});
  assert.equal(motion.work.tracks.at(-1)?.stages[1]?.x,x);
  assert.equal(setting().value,.5);
}
assert.equal(M.song.v,5);
assert.deepEqual(page.S88Schema.validate(M.song),[]);
console.log('VideoLab lane, label, part and LFO followed the stage after a move.');
assert.ok(C.exec('auto.remove',{id:lane.id}));
const rebound=page.S88PictureMotion.bind(M.song,M.song.videoLab,motion.work);
rebound.step({beat:0});
assert.equal(rebound.work.tracks.at(-1)?.stages[1]?.x,.5);
const clip=layer.clips[0];
assert.ok(clip);
const rate=(/** @type {number} */ id)=>'vid.lab.'+track+'.clip.'+id+'.rate';
assert.ok(C.exec('auto.add',{param:rate(clip.id),points:[{bar:0,val:.4}]}));
const original=M.song.automation.at(-1);
assert.ok(original);
for(const action of ['copy','split']){
  const next=M.song.videoLab.next;
  assert.ok(C.exec('video.clip',{action,track,id:clip.id,at:action==='copy'?4:2}));
  const copy=M.song.automation.at(-1);
  assert.ok(copy);
  assert.equal(copy.target.param,rate(next));
  assert.notEqual(copy.id,original.id);
  assert.deepEqual(copy.points,original.points);
  assert.notEqual(copy.points,original.points);
}
assert.equal(new Set(M.song.automation.map(l=>l.id)).size,M.song.automation.length);
