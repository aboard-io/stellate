import assert from 'node:assert/strict';
import headless from './headless.js';
/**
 * @typedef {{ s: number; n: number; v: number; l: number; o?: number }} GestureNote
 * @typedef {{ media: number; at: number; name?: string; lock?: number; len?: number; splitLoop?: number; hits?: number[]; slices?: number[] }} GestureClip
 * @typedef {{ mode: number; clips?: GestureClip[]; patterns: { name: string; len: number; notes: GestureNote[] }[] }} GestureTrack
 * @typedef {{ bpm: number, tracks: GestureTrack[], scenes: { pats: number[] }[],
 * sections: { pc?: number[] }[] }} GestureSong
 * @typedef {{
 *   S88: {
 *     song: GestureSong;
 *     call(cmd: string, ...args: unknown[]): Promise<number>;
 *     refreshTakes(): Promise<void>;
 *     newTrack(i: number, opts: object): GestureTrack;
 *     note(n: GestureNote): GestureNote;
 *   };
 *   S88Doc: { load(s: GestureSong): boolean; undo(): boolean; redo(): boolean; dispatch(ops: unknown[]): boolean; history: unknown[] };
 *   S88C: { exec(id: string, args: object): Promise<unknown> | unknown };
 *   S88App: { U: { audio: { clip: number } } };
 *   S88Ops: { clone<T>(x: T): T; set(path: (string | number)[], value: unknown): unknown };
 * }} ClipGestureGlobals
 */
/** @param {unknown} v @returns {v is ClipGestureGlobals} */
function isClipGestureGlobals(v) {
  return typeof v === 'object' && v !== null && 'S88' in v && 'S88Doc' in v && 'S88C' in v && 'S88App' in v && 'S88Ops' in v;
}
const H=headless.boot();
await H.ready;
/** @type {unknown} */
const g=globalThis;
assert.ok(isClipGestureGlobals(g));
const {S88:M,S88Doc:D,S88C:C,S88App:A,S88Ops:O}=g;
const rate=48000, frames=120000;
const beats=Array.from({length:20},(_,i)=>i*6000+(i%2?240:0));
const pair=new Float32Array(frames*2);
for(const [i,at] of beats.entries()) for(let n=0;n<1000;n++)
  pair[2*(at+n)]=pair[2*(at+n)+1]=Math.cos(n*.12)*Math.exp(-n/250)*(i%2?.25:.8);
const media=await M.call('audioPut',0,{name:'Beat',rate},Buffer.from(pair.buffer).toString('base64'));
await M.refreshTakes();
const song=O.clone(M.song);
song.bpm=120;
song.tracks=[M.newTrack(0,{mode:4,clips:[{media,at:2,lock:0},{media,at:24,name:'Loop',lock:0}]}),
  ...[0,3].map((mode,i)=>M.newTrack(i+1,{mode,patterns:[{name:'A',len:16,notes:[0,1,2].map(s=>M.note({s,n:mode?3:66,v:80,l:.75}))}]}))];
song.scenes.forEach(s=>s.pats=[0,0,0]);
// The replacement tracks have no alternate sounds from the original song.
for (const section of song.sections) delete section.pc;
assert.ok(D.load(song));
A.U.audio={clip:1};
const current=()=>{
  const clip=M.song.tracks[0]?.clips?.[A.U.audio.clip];
  assert.ok(clip);
  return clip;
};
const run=(/** @type {string} */ id,/** @type {object} */ args)=>C.exec(id,{t:0,...args});
await run('clip.move',{at:0});
await run('clip.move',{at:48});
assert.ok(D.undo());
assert.equal(current().name,'Loop');
assert.ok(D.undo());
assert.equal(current().at,24);
await run('clip.range',{action:'cut',from:12000,end:24000});
await run('clip.range',{action:'paste',from:1000});
D.undo();D.undo();
assert.equal(current().at,24);
assert.equal(current().name,'Loop');
D.redo();D.redo();
assert.equal(current().len,12000);
D.undo();D.undo();
for(const dest of [1,2]){
  const before=M.song, n=D.history.length;
  assert.ok(await run('clip.slice',{by:'transients',to:'groove',dest,amount:50}));
  assert.equal(M.song.tracks.length,3);
  const notes=M.song.tracks[dest]?.patterns[0]?.notes;
  assert.ok(notes && notes[0] && notes[1]);
  assert.ok(Math.abs((notes[1].o??0)-2)<.01);
  assert.ok(notes[1].v<80 && notes[0].v>80);
  assert.equal(notes[1].n,dest===1?66:3);
  assert.equal(notes[1].l,.75);
  assert.equal(D.history.length,n+1);
  D.undo();assert.deepEqual(M.song,before);
}
// A 32nd-note destination needs twice the offset in hundredths of
// a step. The second 32nd is a sixteenth, the first is between hits.
assert.ok(D.dispatch([O.set(['tracks',1,'div'],2)]));
assert.ok(await run('clip.slice',{by:'transients',to:'groove',dest:1,amount:100}));
const fast=M.song.tracks[1]?.patterns[0]?.notes;
assert.ok(fast && fast[1] && fast[2]);
assert.equal(fast[1].v,80);
assert.ok(Math.abs((fast[2].o??0)-8)<.01);
D.undo();D.undo();
await run('clip.range',{action:'ripple',from:12000,end:24000});
D.undo();assert.equal(current().at,24);
assert.ok(await run('clip.set',{set:{loops:3}}));
assert.ok(await run('clip.split',{at:47}));
assert.equal((M.song.tracks[0]?.clips||[]).filter(c=>c.splitLoop).length,4);
D.undo();D.undo();
assert.ok(await run('clip.slice',{by:'transients',to:'clips'}));
const split=(M.song.tracks[0]?.clips||[]).filter(c=>c.media===media && c.at>=24);
assert.ok(split.length>16);
assert.ok(split.every(c=>!c.hits?.length),'finding split positions must not change warp settings');
D.undo();
assert.ok(await run('clip.slice',{by:'transients',best:16}));
const slices=current().slices;
const beat18=beats[18];
assert.ok(slices && beat18 !== undefined);
assert.equal(slices.length,15);
assert.ok(slices.includes(beat18));
assert.ok(slices.every((x,i,l)=>!i||x>(l[i-1]??-Infinity)));
console.log('Move, cut/paste, undo and redo, pitched and drum groove, strongest 16');
