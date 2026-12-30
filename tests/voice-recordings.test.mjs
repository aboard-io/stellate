// River through the page's Plain controls, timeline hand and command history.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {boot} from './headless.js';
import {Node} from './lab-dom.mjs';

const need=createRequire(import.meta.url);
await boot().ready;
// DOM append converts non-nodes (including the number zero) to text.
class Element extends Node {
  append(/** @type {(Node|string|number)[]} */ ...children){
    super.append(...children.map(c=>c instanceof Node?c:String(c)));
  }
}
Object.assign(globalThis,{document:{getElementsByClassName:()=>[],createElement:(/** @type {string} */ tag)=>new Element(tag)},S88Daw:{plug(){}}});
for (const file of ['music-labels','kit/plain','kit/controls','daw-settings','daw-hands','daw-tracks','daw-voice']) need('../ui/'+file+'.js');

/**
 * @typedef {{at:number, pitch?:number}} Clip
 * @typedef {{arm?:number,monitor?:string,clips:Clip[]}} Track
 * @typedef {{openClip(c:object):void,hand:{clips(t:number):object[],keys(e:object):boolean}}} Timeline
 * @typedef {{acts:Node[],sections:[{body():Node,list:Node[]}]}} Card
 * @typedef {{S88:{song:{tracks:Track[]},start():void,audioInput(on:boolean):Promise<boolean>},
 * S88App:{U:{track:number,audio:{clip:number}}},S88Doc:{load(song:object):void,undo():void,seal():void,history:unknown[]},
 * S88C:{exec(id:string,args:object,o?:object):unknown},
 * S88DawSettings:(g:object)=>object, S88DawTracks:(g:object)=>Timeline,S88DawVoice:{recordings(g:object,t:number):[Card]}}} Page
 */
/** @param {unknown} value @returns {asserts value is Page} */
function checkPage(value){
  assert.ok(value && typeof value==='object' && 'S88DawTracks' in value && 'S88DawVoice' in value);
}
/** @type {unknown} */
const page=window;
checkPage(page);
const {S88:M,S88Doc:Doc,S88C:C,S88App:A,S88DawTracks:tracks,S88DawVoice:voice,S88DawSettings:settings}=page;
const t=8;
const row=()=>{const tr=M.song.tracks[t];assert.ok(tr);return tr;};
const armed=()=>M.song.tracks.flatMap((tr,i)=>tr.arm?[i]:[]);
function river(){
  Doc.load(JSON.parse(readFileSync('ui/songs/river.json','utf8')));
  Doc.seal();
  A.U.track=t;
  A.U.audio={clip:0};
  const U={t,tab:'sound',shut:true,tuneClip:t,toSounds(){}};
  const g={U,X:{},nice:String,color:()=>'',paint(){},enter(){},say(){},
    clipSpans:()=>row().clips.map(c=>({from:c.at/16,to:c.at/16+2})),
    act:(/** @type {string} */ id,/** @type {object} */ args,/** @type {string} */ merge)=>C.exec(id,args,{merge}),
    G:settings({nice:String})};
  const TR=tracks(g);
  const card=(i=t)=>voice.recordings({...g,TR},i)[0];
  const find=(/** @type {string} */ key)=>{
    const sec=card().sections[0], root=new Node('div');
    root.append(sec.body(),...sec.list);
    const el=root.querySelectorAll('*').find(n=>n.dataset.k===key);
    assert.ok(el,key);
    return el;
  };
  const press=(/** @type {string} */ key)=>Reflect.get(find(key),'onclick')();
  const monitor=(/** @type {number} */ selectedIndex)=>{
    const select=card().sections[0].list.flatMap(n=>n.querySelectorAll('select'))[0];
    assert.ok(select);
    return Reflect.get(select,'onchange')({target:{selectedIndex}});
  };
  return {U,TR,card,find,press,monitor};
}

test('1. Voice takes the only record arm and one undo restores its predecessor',()=>{
  const {press}=river();
  C.exec('io.track.arm',{t:0,value:true});
  Doc.seal();
  press('rec.arm');
  assert.deepEqual(armed(),[t]);
  Doc.undo();
  assert.deepEqual(armed(),[0]);
});

for(const key of ['rec.clip.2','rec.open']) test('2. Delete follows '+key+' out of Tune Notes',()=>{
  const {U,TR,press}=river();
  const before=row().clips.slice();
  TR.openClip(TR.hand.clips(t)[0] || assert.fail());
  Object.assign(U,{tab:'sound',tuneClip:t});
  if(key==='rec.open') A.U.audio.clip=2;
  press(key);
  assert.equal(TR.hand.keys({key:'Delete',target:{closest:()=>null}}),true);
  assert.deepEqual(row().clips,before.filter((_,i)=>i!==2));
  assert.equal(U.tab,'notes');
  assert.notEqual(U.tuneClip,t);
  Doc.undo();
  assert.deepEqual(row().clips,before);
});

test('3. Input waits for the mic, denial leaves the song alone, repaint never requests it',async()=>{
  /** @type {boolean[]} */
  const calls=[];
  let allow=false;
  M.start=()=>{};
  M.audioInput=async on=>{calls.push(on);return allow;};
  const {monitor,card}=river();
  const was=row().monitor, n=Doc.history.length;
  card();
  assert.deepEqual(calls,[]);
  await monitor(2);
  assert.deepEqual(calls,[true]);
  assert.equal(row().monitor,was);
  assert.equal(Doc.history.length,n);
  allow=true;
  card();
  await monitor(2);
  assert.equal(row().monitor,'IN');
  card();
  assert.deepEqual(calls,[true,true]);
  await monitor(0);
  assert.equal(row().monitor,'OFF');
  assert.equal(calls.at(-1),false);
});

test('3. A stale grant cannot enable monitoring on a different selection',async()=>{
  const {U,monitor}=river();
  const n=Doc.history.length;
  let open=false;
  M.audioInput=async on=>{open=on;return on;};
  const pending=monitor(2);
  U.t=0;
  await pending;
  assert.equal(open,false);
  assert.equal(Doc.history.length,n);
});

test('4. River rows stay inside their list at desktop and phone widths',()=>{
  const {card}=river();
  const css=readFileSync('ui/daw-mixer.css','utf8');
  const rows=card().sections[0].body().querySelectorAll('li').length;
  const row=Number(/\.pl \.rec-row \{[^}]*min-height: (\d+)px/.exec(css)?.[1]);
  const tap=Number(/:is\(\.vp, \.lyr\) :is\(button,[^}]*min-height: (\d+)px/.exec(css)?.[1]);
  const line=Number(/\.rec-card \.rg-pile \{ --unit: (\d+)px/.exec(css)?.[1]);
  const cap=Number(/\.rec-list \{ max-height: (\d+)px/.exec(css)?.[1]);
  assert.ok(row>=44 && tap>=44 && rows===15);
  const needed=rows*Math.max(row,tap)+rows-1; // one separator between neighbours
  assert.ok(cap<needed);
  assert.match(css,/\.ly-list \{[^}]*overflow: auto/);
  for(const [w,h] of [[1440,900],[390,844],[320,568]]){
    assert.ok(w && h);
    if(w<640){
      assert.match(css,/\.phone \.rec-list \{[^}]*max-height: none; flex: none/);
      assert.match(css,/\.phone \.rec-card \.ly \{ height: auto/);
      assert.match(css,/\.pl \.rec-row, \.rec-card \.g-acts \{ flex-wrap: wrap; max-width: 100%/);
    }
    assert.ok(line>=tap);
    console.log(w,h,'Voice list minimum',needed,'row pitch',line);
  }
});

test('7. Real level and pitch sliders cover clip.set and keep cents through one undo',()=>{
  const {find}=river();
  C.exec('clip.set',{k:0,set:{gain:-40,pitch:36.25}});
  const level=find('rec.gain.8.0'), pitch=find('rec.pitch.8.0');
  assert.equal(level.dataset.now?.replace('−','-'),'-40 dB');
  assert.match(pitch.dataset.now||'',/\+36\.25/);
  for(const el of [level,pitch]) assert.ok(el.classList.contains('rg'));
  assert.notEqual(Reflect.get(level.style,'--c'),Reflect.get(pitch.style,'--c'));
  assert.deepEqual([level,pitch].map(el=>['min','max'].map(k=>Number(el.attrs['aria-value'+k]))),[[-60,24],[-48,48]]);
  Doc.seal();
  const put=Reflect.get(pitch,'put');
  put(37.2,'slide');put(38.75,'slide');
  assert.equal(row().clips[0]?.pitch,38.75);
  Doc.undo();
  assert.equal(row().clips[0]?.pitch,36.25);
});

test('10. Empty recordings offer each action once',()=>{
  const {card}=river();
  C.exec('track.add',{mode:4});
  const empty=card(M.song.tracks.length-1);
  assert.equal(empty.acts.length+empty.sections[0].body().querySelectorAll('button').length,2);
});

test('11. Plain renders no trailing zeros after switching reverse and mute off',()=>{
  const {press,find}=river();
  const before=find('rec.clip.0').textContent;
  for(const key of ['rec.rev','rec.mute']) {press(key);press(key);}
  assert.equal(find('rec.clip.0').textContent,before);
});
