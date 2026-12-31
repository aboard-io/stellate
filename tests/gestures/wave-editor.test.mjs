// Keep hold of the very same elements across immutable edits and take arrivals.
import assert from 'node:assert/strict';
import { glass } from './glass.mjs';
import headless from '../headless.js';

/**
 * @typedef {{ media: number; at: number; lock?: number; slices?: number[]; marks?: number[][]; hits?: number[]; gain?: number; loopXfade?: number; passes?: number[] }} EditorClip
 * @typedef {{ mode?: number; clips?: EditorClip[]; comps?: { parts: { lane: number }[] }[] }} EditorTrack
 * @typedef {{ bpm?: number; tracks: EditorTrack[]; scenes: { pats: number[] }[] }} EditorSong
 * @typedef {{
 *   S88: {
 *     song: EditorSong;
 *     takes: { id: number; rate: number; frames: number }[];
 *     call(cmd: string, ...args: unknown[]): Promise<number>;
 *     refreshTakes(): Promise<void>;
 *     newTrack(i: number, opts: object): EditorTrack;
 *     onTakes(): void;
 *     audioInput(on:boolean):Promise<boolean>;
 *   };
 *   S88App: { U: { track: number } };
 *   S88Doc: { undo(): boolean };
 *   S88C: { exec(id: string, args: object): unknown };
 *   S88Clips: unknown;
 *   S88Ops: unknown;
 *   S88L10n: unknown;
 * }} WaveEditorGlobals
 * @typedef {{
 *   isConnected: boolean;
 *   textContent: string;
 *   nextElementSibling: GlassEl | null;
 *   style: { getPropertyValue(k: string): string };
 *   selectedIndex: number;
 *   dispatchEvent(e:object):void;
 *   click(): void;
 *   getAttribute(k: string): string | null;
 *   querySelector(s: string): GlassEl | null;
 *   querySelectorAll(s: string): GlassEl[];
 *   replaceChildren(): void;
 *   turn?(v: number, src: string): void;
 * }} GlassEl
 * @typedef {{
 *   S88DawClips: { editor(body: GlassEl, g: object, t: number): Promise<void> };
 *   S88DawFiles: { land(drop: object, files: { name: string }[], target: { kind: string; bar: number; t: number }): Promise<void> };
 *   S88Performance: { drawBounce(g: object, box: GlassEl): void };
 *   S88Rooms: { made: { recording(body: GlassEl, g: object): Promise<{ paint(): Promise<void>; close(): void }> } };
 * }} WaveEditorWin
 */
/** @param {unknown} v @returns {v is WaveEditorGlobals} */
function isEditorGlobals(v) {
  return typeof v === 'object' && v !== null && 'S88' in v && 'S88App' in v && 'S88Doc' in v && 'S88C' in v;
}
/** @param {unknown} v @returns {v is WaveEditorWin} */
function isEditorWin(v) {
  return typeof v === 'object' && v !== null && 'S88DawClips' in v && 'S88DawFiles' in v && 'S88Performance' in v && 'S88Rooms' in v;
}
const H=headless.boot(); await H.ready;
/** @type {unknown} */
const gAll=globalThis;
assert.ok(isEditorGlobals(gAll));
const {S88:M,S88App:A,S88Doc:D,S88C:C}=gAll;
/** @type {unknown[][]} */
const calls=[];
const ctxBase={
  fillText:(/** @type {unknown[]} */ ...args)=>calls.push(args),
  fillRect:(/** @type {unknown[]} */ ...args)=>calls.push(args)
};
const ctx=new Proxy(ctxBase,{get:(o,k)=>k in o ? Reflect.get(o,k) : (()=>{})});
const data=new Float32Array(96000).fill(.1);
const media=await M.call('audioPut',0,{rate:48000,name:'Test'},Buffer.from(data.buffer).toString('base64'));
assert.ok(media>0);
await M.refreshTakes();
/** @type {(v: { hits: number[] }) => void} */
let finish=()=>{};
const heard=new Promise(done=>{finish=done;});
/** @type {{ info(id: number): { id: number; rate: number; frames: number } | undefined; PEAK: number; picture(): Float32Array; heard(): Promise<{ hits: number[] }>; inside(_g: unknown, hits: number[]): number[]; part(): Promise<Float32Array>; ready(): Promise<void>; sync(): void; lost(): number[]; fromFile?: (f: { name: string }) => Promise<number> }} */
const TK={info:id=>M.takes.find(t=>t.id===id),PEAK:64,picture:()=>new Float32Array(1500),
  heard:()=>heard,inside:(_,hits)=>hits,part:async()=>data,ready:async()=>{},sync(){},lost:()=>[]};
const page=glass(['ui/kit/plain.js','ui/kit/hold.js','ui/kit/wave-view.js','ui/surface-bars.js','ui/daw-clips.js','ui/room-recording.js','ui/daw-files.js','ui/daw-performance.js'],{
  S88:M,S88App:A,S88Doc:D,S88C:C,S88Clips:gAll.S88Clips,S88Ops:gAll.S88Ops,
  S88L10n:gAll.S88L10n,S88Takes:TK,S88Rooms:{made:{},need:async()=>{}},
  devicePixelRatio:1,matchMedia:()=>({matches:true})
});
const {root,win}=page;
assert.ok(isEditorWin(win));
Object.assign(Object.getPrototypeOf(root),{clientWidth:360,clientHeight:160,getContext:()=>ctx});
/** @type {string[]} */
const said=[];
const body=page.el('div');
root.append(body);
/** @type {{ U: { t: number; k: number; tab: string; bouncing?: unknown }; nice(x: string): string; color(): string; bars(): number; secStart(): number; secBars(s: { bars: number }): number; say(x: string): number; paint(): Promise<void> }} */
const g={U:{t:0,k:0,tab:'notes'},nice:x=>x,color:()=>'#cc7733',bars:()=>2,secStart:()=>0,secBars:s=>s.bars,
  say:x=>said.push(x),paint:()=>win.S88DawClips.editor(body,g,0)};
const turn=async()=>{await new Promise(setImmediate);page.wait(32);await new Promise(setImmediate);};
const button=(/** @type {string} */ name)=>{
  const el=body.querySelector('[aria-label="'+name+'"]');
  assert.ok(el,name);
  return el;
};
// A drop after Undo uses the existing row, even when a clip is selected.
const river=JSON.stringify(M.song),tone={name:'My tone.wav'},bad={name:'Broken.mp3'};
TK.fromFile=async f=>{if(f===bad) throw Error();return media;};
const drop={U:{t:0},say:g.say,paint(){}};
const land=win.S88DawFiles.land;
await land(drop,[tone,bad,tone],{kind:'row',bar:20,t:-1});
assert.equal(M.song.tracks.length,10);
assert.equal(M.song.tracks[9]?.clips?.length,2);
assert.match(said.at(-1)||'',/can.t read Broken.mp3/);
assert.ok(D.undo());
assert.equal(JSON.stringify(M.song)===river,true);
drop.U.t=A.U.track=8;
await land(drop,[tone],{kind:'row',bar:0,t:8});
assert.equal(said.at(-1),'My tone starts at bar 1');
assert.equal(M.song.tracks[8]?.clips?.length,16);
assert.ok(D.undo());
assert.equal(JSON.stringify(M.song)===river,true);
said.length=0;
A.U.track=0;
const clip=()=>{
  const c=M.song.tracks[0]?.clips?.[0];
  assert.ok(c);
  return c;
};
H.write(s=>{
  s.bpm=120;
  s.tracks=[M.newTrack(0,{mode:4,clips:[{media,at:0,lock:0,slices:[12000,24000]}]})];
  s.scenes.forEach(x=>x.pats=[0]);
});
await g.paint(); await turn();
const cv=button('Stereo waveform');
button('Warp').click();
const pitch=body.querySelector('[role=slider]');
assert.ok(pitch);
const hand=page.hand('touch').down(cv,100,40);
finish({hits:[1800,13000]});
await turn();
for(let i=0;i<5;i++) await g.paint();
assert.ok(cv.isConnected&&pitch.isConnected);
hand.move(135,55).up();await turn();
assert.ok(cv===button('Stereo waveform'));
assert.ok(clip().marks?.length&&clip().hits?.length,JSON.stringify([clip(),said]));
const saved=JSON.stringify(clip());
const edit=page.hand('touch').down(cv,130,36).move(220,40);
page.hand('touch').down(cv,50,30).up();
edit.up();await turn();
assert.equal(JSON.stringify(clip()),saved,'second touch cancels the warp');
button('Gain').click();
const gain=body.querySelector('[role=slider]');
assert.ok(gain);
assert.equal(gain.style.getPropertyValue('--c'),g.color());
assert.equal(gain.style.getPropertyValue('--n'),'0.5000');
assert.equal(gain.getAttribute('aria-valuetext'),'0 dB');
const slide=page.hand('touch').down(gain,100,20).move(115,20);
await g.paint();
assert.ok(gain.isConnected);
slide.up();await turn();
assert.equal(clip().gain,12);
assert.ok(gain===body.querySelector('[role=slider]'));
button('Fade').click();
const blend=body.querySelector('[role=slider]');
assert.ok(blend && blend.turn);
assert.equal(blend.getAttribute('aria-valuetext'),'0 ms');
blend.turn(.1,'test');await turn();
assert.equal(clip().loopXfade,2400);
assert.equal(blend.getAttribute('aria-valuetext'),'50 ms');
assert.ok(calls.some(([txt,_x,y])=>txt==='L'&&typeof y==='number'&&y>42)&&calls.some(([txt])=>txt==='0 dB'));
button('Chop').click();calls.length=0;button('Groove').click();await turn();
assert.equal(button('Chop').getAttribute('aria-pressed'),'true');
assert.equal(calls.filter(([,y,w,h])=>y===21&&w===12&&h===10).length,2);
const box=page.el('div');root.append(box);
button('Options…').click();
win.S88Performance.drawBounce(g,box);
const cancelBtn=box.querySelectorAll('button').find((/** @type {GlassEl} */ b)=>b.textContent==='Cancel');
assert.ok(cancelBtn);
cancelBtn.click();
assert.equal(g.U.tab,'notes');
assert.ok(!g.U.bouncing);
body.replaceChildren();
H.write(s=>{const tr0=s.tracks[0]; if(tr0) tr0.clips=[{media,at:0,lock:0,passes:[24000]}];});
assert.ok(C.exec('comp.make',{t:0,k:0,len:4}));
const room=await win.S88Rooms.made.recording(body,g);
g.paint=room.paint;
await turn();
const io=body.querySelector('.rec-io'),lanes=body.querySelector('.rec-lanes'),lane=lanes?.querySelectorAll('canvas')[1];
assert.ok(io && lanes && lane);
assert.ok(io.querySelector('.rec-b')&&io.querySelector('.rec-meter')&&io.querySelector('[data-k="rec.Hear yourself"]')&&io.nextElementSibling===body.querySelector('.rec-editor'));
const swipe=page.hand('touch').down(lane,90,20).move(180,20);
for(let i=0;i<5;i++) M.onTakes();
assert.ok(lane.isConnected);
swipe.move(270,20).up();await turn();
assert.ok(lane===lanes.querySelectorAll('canvas')[1]);
assert.ok(M.song.tracks[0]?.comps?.[0]?.parts.some(p=>p.lane===1));
assert.deepEqual(said,[]);
/** @type {boolean[]} */
const mic=[];
M.audioInput=async on=>{mic.push(on);return on;};
function hear(/** @type {number} */ i){
  const select=body.querySelector('[data-k="rec.Hear yourself"]');
  assert.ok(select);
  select.selectedIndex=i;
  select.dispatchEvent({type:'change'});
}
hear(2); await turn();
assert.match(body.querySelector('.rec-say')?.textContent||'',/Wear headphones/);
assert.deepEqual(mic,[true]);
hear(1); await turn();
assert.deepEqual(mic,[true,false]);
hear(2); await turn();
room.close();
assert.deepEqual(mic,[true,false,true,false]);
assert.deepEqual(said,[]);
body.replaceChildren();
const again=await win.S88Rooms.made.recording(body,g);
g.paint=again.paint;
assert.match(body.querySelector('[data-k="rec.Hear yourself"] option[selected]')?.textContent||'',/Off/);
hear(2);
again.close();
await turn();
assert.deepEqual(mic,[true,false,true,false,true,false]);
body.replaceChildren();
const take=await win.S88Rooms.made.recording(body,{...g,playing:()=>false});
g.paint=take.paint;
body.querySelector('.rec-b')?.click();
await turn();
assert.deepEqual(mic,[true,false,true,false,true,false,true]);
H.engAudio(.08);
await turn();
assert.match(body.querySelector('[data-k="rec.Input"] option[selected]')?.textContent||'',/The computer’s input/);
assert.ok(Number(body.querySelector('.rec-meter')?.getAttribute('aria-valuenow')??-60)>-60);
take.close();
H.engAudio(.1);
H.engAudio(.1);
assert.deepEqual(mic,[true,false,true,false,true,false,true,false]);
console.log('Warp, Groove, Gain, Cancel, lane swipe and microphone handoff');
