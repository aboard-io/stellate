// node tests/video-lab.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const loadModule = createRequire(import.meta.url);
/**
 * @typedef {{id:number, source:string, fadeIn:number, words?:{lyrics:number,text:string}}} Clip
 * @typedef {{tracks:{signals:{source:string}[], routes:{track:number,target:string}[],
 *    stages:{zoom?:number,cross:number}[], clips:Clip[]}[]}} Lab
 * @typedef {{
 *   S88:{song:{videoLab?:Lab},songForEngine():string},
 *   S88C:{get(op:string):unknown,exec(op:string,args:object,options?:object):boolean,can(op:string,args:object):boolean},
 *   S88Doc:{undo():void,redo():void},
 *   S88VideoLab:{presets:[string,...{kind:string}[]][],kinds:object,opacity(c:Clip,at:number):number,sourceBeat(c:Clip,at:number):number},
 *   S88Schema:{readSong(song:unknown):object,validate(song:object):string[]},
 *   S88SongSpl:{write(song:object):string}, S88Footage:{idsOf(song:object):string[]},
 *   S88App:{splHost:object}, S88Spl:{run(src:string,host:object):Promise<{ok:boolean,error?:string}>}
 * }} Studio
 */
/** @param {unknown} w @returns {asserts w is Studio} */
function loaded(w) {
  assert.ok(w && typeof w === 'object');
  for (const k of ['S88','S88C','S88Doc','S88VideoLab','S88Schema','S88SongSpl','S88Footage','S88App','S88Spl']) {
    assert.ok(k in w, k);
  }
}
const host = loadModule('./headless.js');
assert.ok(host && typeof host === 'object' && 'boot' in host && typeof host.boot === 'function');
/** @type {unknown} */
const H = host.boot();
assert.ok(H && typeof H === 'object' && 'ready' in H);
await H.ready;
/** @type {unknown} */
const studio = window;
loaded(studio);
const { S88C:C, S88:M, S88Doc:D, S88VideoLab:V, S88Schema:S, S88SongSpl:F, S88Spl, S88App } = studio;
const lab = () => {
  const value = M.song.videoLab;
  assert.ok(value);
  return value;
};
const first = () => {
  const t = lab().tracks[0];
  assert.ok(t);
  return t;
};
const picture = () => {
  const c = first().clips[0];
  assert.ok(c);
  return c;
};
/** @param {string} op @param {object} args */
function run(op, args) {
  const before = M.song.videoLab;
  assert.ok(C.exec('video.' + op, args), op + JSON.stringify(args));
  const after = lab();
  assert.deepEqual(S.validate(M.song), []);
  D.undo();
  assert.deepEqual(M.song.videoLab, before);
  D.redo();
  assert.deepEqual(lab(), after);
}
/** @param {string} action @param {object} args */
const edit = (action, args) => run('clip', { track:1, id:2, action, ...args });
/** @param {string} source */
async function script(source) {
  const result = await S88Spl.run(source, S88App.splHost);
  assert.ok(result.ok, result.error);
}
const engine = M.songForEngine();
run('track',{action:'add',source:'photo:handshake.png',name:'Photo'});
assert.equal(picture().source,'photo:handshake.png');
D.undo();
assert.ok(!C.get('vid.fader') && !C.get('design.pixel'));

await script(`video.track action="add" name="Room"
video.clip action="add" track=1 source="camera:3" at=4 length=12
video.stage action="add" track=1 kind="feedback"
video.set address="vid.lab.1.stage.3.zoom" value=1.15
video.signal track=1 socket=3 source="scope:2"
video.route track=1 target="vid.lab.1.stage.3.zoom" by="level" audio=0 depth=0.3`);
assert.equal(first().stages[0]?.zoom, 1.15);
assert.equal(first().signals[3]?.source, 'scope:2');
assert.equal(M.songForEngine(), engine);
run('set',{address:'vid.lab.1.mix',value:.42});
run('set',{address:'vid.lab.1.power',value:0});
assert.ok(!C.can('video.set',{address:'vid.lab.1.mix',value:1.5}));
run('set',{address:'vid.lab.1.power',value:1});
const beforeMove = lab();
assert.ok(C.exec('track.move', {from:0,to:1}));
assert.equal(first().routes[0]?.track, 1);
D.undo();
assert.deepEqual(lab(), beforeMove);
run('clip', {track:1, action:'add', source:'words'});
run('set', {address:'vid.lab.1.clip.4.words.text', value:'River'});
run('set', {address:'vid.lab.1.clip.4.words.lyrics', value:0});
assert.ok(C.exec('track.remove', {t:0}, {confirmed:true}));
assert.equal(first().routes.length, 0);
assert.equal(first().clips[1]?.words?.lyrics, -1);
assert.equal(first().clips[1]?.words?.text, 'River');
D.undo();
assert.equal(first().clips[1]?.words?.lyrics, 0);
D.undo(); D.undo(); D.undo();
assert.deepEqual(lab(), beforeMove);
run('set', {address:'vid.lab.shape', value:'tall'});
run('track', {action:'add', name:'Ink'});
run('signal', {track:1, socket:1, source:'track:4'});
run('track', {action:'move', track:4, to:0});
assert.equal(lab().tracks[1]?.signals[1]?.source, 'track:4');
run('track', {action:'remove', track:4});
assert.equal(first().signals[1]?.source, '');
run('stage', {action:'add', track:1, kind:'color'});
run('set', {address:'vid.lab.1.stage.5.cross', value:3});
assert.ok(!C.can('video.stage', {action:'move', track:1, id:5, to:0}));
assert.ok(!C.can('video.set', {address:'vid.lab.1.stage.3.cross', value:5}));
assert.ok(!C.can('video.set', {address:'vid.lab.1.stage.3.zoom', value:0}));
assert.ok(!C.can('video.signal', {track:1, socket:4, source:'self'}));
assert.ok(!C.can('video.signal', {track:1, socket:0, source:'track:777'}));
assert.ok(!C.can('video.clip', {track:1, action:'add', source:'camera:-3'}));
run('stage', {action:'remove', track:1, id:3});
assert.equal(first().stages[0]?.cross, 0);
assert.equal(first().routes.length, 0);
D.undo();

assert.ok(!C.can('video.clip', {action:'warp', track:1, id:2, points:[[2,4],[3,1]]}));
run('set', {address:'vid.lab.1.clip.2.source', value:'words'});
run('route', {track:1, target:'vid.lab.1.clip.2.words.size', by:'beat', depth:.5});
run('set', {address:'vid.lab.1.clip.2.source', value:'camera:3'});
assert.equal(picture().words, undefined);
assert.equal(first().routes.length, 1);
D.undo(); D.undo(); D.undo();
run('route', {track:1, target:'vid.lab.1.clip.2.rate', by:'beat', depth:.5});
edit('fade', {fadeIn:6, fadeOut:4});
edit('warp', {points:[[2,3],[6,4],[10,11]]});
edit('slip', {by:-1});
edit('loop', {len:5});
const original = picture();
edit('split', {at:8});
const right = first().clips[1];
assert.ok(right);
assert.equal(first().routes[2]?.target, 'vid.lab.1.clip.' + right.id + '.rate');
assert.equal(V.opacity(right, 8), 0);
for (let i = 0; i < 12; i += .25) {
  /** @type {number} */
  const gain = i < 4 ? V.opacity(picture(), i) : V.opacity(right, i-4);
  assert.equal(gain, V.opacity(original,i));
  const result = i < 4 ? V.sourceBeat(picture(), i) : V.sourceBeat(right, i-4);
  assert.ok(Math.abs(result - V.sourceBeat(original,i)) < 1e-9);
}
D.undo();
edit('stretch', {len:24});
assert.equal(V.sourceBeat(picture(), 9), V.sourceBeat(original,4.5));
edit('trim', {at:7, len:14});
assert.equal(V.sourceBeat(picture(), 6), V.sourceBeat(original,4.5));
edit('move', {at:8});
edit('fade', {fadeIn:1, fadeOut:2});
edit('copy', {at:20});
edit('crossfade', {other:first().clips[1]?.id});
assert.equal(first().clips[1]?.fadeIn, 2);
run('clip', {action:'add', track:1, source:'clip:own:1234567890abcdef'});
assert.deepEqual(studio.S88Footage.idsOf(M.song), ['1234567890abcdef']);
const saved = lab();
assert.equal(M.songForEngine(), engine);
await script(F.write(M.song));
assert.deepEqual(lab(), saved);
const bad = structuredClone(saved);
bad.tracks.push(first());
assert.throws(() => S.readSong({...M.song, videoLab:bad}));
for (const kind of Object.keys(V.kinds)) {
  run('stage', {action:'add', track:1, kind});
  D.undo();
}
while (first().stages.length < 8) run('stage', {action:'add', track:1, kind:'tile'});
assert.ok(!C.can('video.stage', {action:'add', track:1, kind:'tile'}));
run('stage', {action:'move', track:1, id:5, to:3});
assert.equal(first().stages[3]?.cross, 3);
const stroke={tool:'line',points:[0,0,.5,1],color:'#0022ff',width:.01};
run('paint',{slot:0,sheet:{frames:[[stroke],[]],period:.25}});
assert.ok(!C.can('video.paint',{slot:0,sheet:{frames:[[stroke]],period:0}}));
const lane='vid.lab.1.stage.3.zoom';
assert.ok(C.exec('auto.add',{param:lane,module:'master',points:[{bar:0,val:.4}]}));
assert.ok(JSON.stringify(M.song).includes('"param":"'+lane+'"'));
run('stage',{track:1,id:3,action:'remove'});
assert.ok(!JSON.stringify(M.song).includes('"param":"'+lane+'"'));
D.undo();
assert.ok(JSON.stringify(M.song).includes('"param":"'+lane+'"'));
assert.equal(new Set(V.presets.map(x=>x[0])).size,24);
for(const [name,...effects] of V.presets) {
  run('preset',{name,track:1});
  assert.equal(first().stages.length,effects.length);
  assert.ok(effects.every(x=>Object.hasOwn(V.kinds,x.kind)));
}
const dir = new URL('../ui/songs/', import.meta.url);
const songs = readdirSync(dir).filter(f => f !== 'index.json' && f.endsWith('.json'));
let migrated = 0;
for (const file of songs) {
  const song = S.readSong(readFileSync(new URL(file,dir),'utf8'));
  assert.deepEqual(S.validate(song), [], file);
  assert.ok(!('video' in song && song.video), file);
  if (!('videoLab' in song && song.videoLab)) continue;
  migrated++;
  const data = readFileSync(new URL(file, dir), 'utf8');
  for (const [,photo] of data.matchAll(/"photo:([^"]+)"/g)) {
    assert.ok(existsSync(new URL('../photos/' + photo, dir)), photo);
  }
}
assert.equal(migrated, 7);
console.log('VideoLab commands, undo, clocks, engine, SPL and', songs.length, 'songs passed');
