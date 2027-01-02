// Exercise the real Room commands, shelf and Plain dialog without a browser.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {boot} from './headless.js';
import {Node} from './lab-dom.mjs';
import {song} from '../tools/turns.mjs';

const need=createRequire(import.meta.url);
await boot().ready;
class Element extends Node {
  get isConnected(){return body.contains(this);}
  getBoundingClientRect(){return {width:330,height:450,top:320};}
  /** @param {string} q */
  querySelector(q){
    if(q==='button[aria-pressed=true]') return this.querySelectorAll('button').find(b=>b.attrs['aria-pressed']==='true');
    return super.querySelector(q);
  }
}
const body=new Element('body'), opener=new Element('button');
body.append(opener);
const doc={body,activeElement:opener,createElement:(/** @type {string} */ tag)=>new Element(tag),
  querySelector:()=>null,addEventListener(){},removeEventListener(){}};
Object.assign(globalThis,{Node,document:doc,innerWidth:640,innerHeight:500,
  DOMRect:class {left=320;top=250;bottom=251;},S88Hold:{rests(){}},S88SynthLook:{paint:String}});
for(const file of ['kit/plain','music-labels','daw-tracks','mod-bar','kit/fx-shapes','kit/fx-face',
  'kit/widgets','kit/fx-labs','room/desk','room/machine']) need('../ui/'+file+'.js');
/** @param {unknown} host
 * @returns {asserts host is {
 * S88:{labBank:object|undefined,insert:(data:object)=>object,song:{tracks:{inserts:{ir:string}[]}[]}},
 * S88Doc:{load:(data:object)=>void,undo:()=>void},S88C:{exec:(id:string,args:object)=>unknown},
 * S88L:{presetsReady:()=>Promise<unknown>},S88App:{shelve:(name:string,list:object[])=>boolean,labSounds:{write:(unit:object)=>string}},
 * S88RoomDesk:{panel:(song:object,bank?:number,page?:number)=>{wing:{pages:object[],dirty?:boolean,
 * pageName:string,controls:{key:string,perform:(run:(id:string,args:object)=>void)=>void}[]}}},
 * S88RoomMachine:{presetRevision:number}
 * }} */
function check(host) {
  assert(host && typeof host==='object' && 'S88RoomDesk' in host && 'S88App' in host);
}
/** @type {unknown} */
const host=globalThis;
check(host);
const {S88:M,S88Doc:D,S88C:C,S88L:L,S88RoomDesk:desk,S88App:A,S88RoomMachine:machine}=host;
const type='VERBLAB', full=M.labBank;
const x=M.insert({type,cell:0});
D.load(song({inserts:[x]}));
C.exec('track.select',{t:0});
const unit=()=>{
  const x=M.song.tracks[0]?.inserts[0];
  assert(x);
  return x;
};
const saved=A.labSounds.write({...unit(),ir:'My stairs'});
A.shelve('s88.labs.'+type,[{name:'Damaged',value:'?'},{name:'My room',value:saved}]);
Object.assign(globalThis,{getComputedStyle:()=>({}),matchMedia:()=>({matches:false})}); const page=desk.panel(M.song).wing.pages.length-1;
const panel=()=>desk.panel(M.song,0,page).wing;
const run=(/** @type {string} */ id,/** @type {object} */ args)=>assert.notEqual(C.exec(id,args),false);
const controls=panel().controls;
const press=(list=controls,key='all')=>{
  const button=list.find(q=>q.key==='wing.presets.'+key);
  assert(button);
  button.perform(run);
};
const pick=(/** @type {string} */ label)=>{
  const button=body.querySelectorAll('button').find(b=>b.attrs['aria-label']===label);
  assert(button,label);
  button.focus();
  Reflect.get(button,'onclick')();
};
const hold=()=>{
  M.labBank=undefined;
  let finish=()=>{};
  const pending=new Promise(resolve=>{finish=()=>resolve(true);});
  L.presetsReady=()=>pending;
  const wing=panel();
  return {wing,async deliver(){M.labBank=full;finish();await pending;}};
};
const late=hold();
press(late.wing.controls);
const dialog=body.querySelector('.desk-presets');
assert.equal(dialog?.attrs.role,'dialog');
pick('Saved');
const mine=body.querySelector('.lab-pick-btn');
assert(mine);
mine.focus();
await late.deliver();
assert.equal(doc.activeElement.attrs['aria-label'],'My room');
assert.equal(body.querySelectorAll('.lab-pick-btn').length,1);
assert.equal(Reflect.get(dialog.style,'top'),'42px');
pick('My room');
assert.equal(unit().ir,'My stairs');
assert.equal(doc.activeElement,opener);
assert.equal(panel().pageName,'My room');
press(panel().controls);
pick('Small room');
assert.equal(unit().ir,'');
assert.equal(panel().pageName,'Small room');
D.undo();
assert.equal(unit().ir,'My stairs');
press(panel().controls,'prev');
assert.equal(unit().ir,'');
press(panel().controls,'next');
assert.equal(unit().ir,'My stairs');
press(panel().controls);
const box=body.querySelector('.desk-presets');
assert(box);
Reflect.get(box,'onkeydown')({key:'Escape',preventDefault(){},stopPropagation(){}});
assert.equal(doc.activeElement,opener);
const stale=hold(), revision=machine.presetRevision;
D.load(song({inserts:[M.insert({type:'BEATLAB',cell:0})]}));
await stale.deliver();
assert(!stale.wing.dirty);
assert.equal(machine.presetRevision,revision);
console.log('ok   late shelf, dialog focus, saved IR, stepping, undo and stale page');
