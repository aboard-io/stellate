// S88_ENGINE_DIR=build/engine node tests/family-proof.mjs [patch|kit|rack] [name pattern]
// A dry run of the actual device setters. Each end is compared to the saved
// value on a fresh performance, never to the other end or a running oscillator.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { A,C,Doc,Hosts,M,O,R,engine,file,init,lib,root } from './hosts-kit.mjs';
import { glass } from './gestures/glass.mjs';
import * as K from '../kits/instrument-kit/spec.mjs';
import patches from '../ui/presets/patches.json' with {type:'json'};
import kits from '../ui/presets/kits.json' with {type:'json'};

await init(1);
const fresh=JSON.stringify(M.song);
const player=await engine(M.song,false,128,false,32000,true);
const ui={t:0,pad:0,open:new Set()};
const view=glass(['ui/kit/plain.js','ui/daw-devices.js'],{
  innerWidth:1360,S88:M,S88App:A,S88C:window.S88C,S88Ops:O,S88Hosts:Hosts,S88InstrumentKit:K,
  S88DawTracks:{},S88DawMixing:()=>({}),S88L10n:{fromKey:String,t:String}
});
const h=Reflect.get(view.win,'S88Plain').h;
/** @type {((value:number,id:string)=>void)[]} */
const setters=[];
const dock=Reflect.get(view.win,'S88DawDevices')({
  U:ui,TR:{midiInto:()=>-1},nice:String,color:String,tint:String,edit:A.editBy,
  /** @param {string} _label @param {unknown[]} _path @param {{set:typeof setters[number]}} options */
  K(_label,_path,options){setters.push(options.set);return h('div')},
  D:{
    /** @param {HTMLElement} body @param {object[]} cards */
    lay(body,cards){cards.forEach(()=>body.append(h('div')))}
  }
});
/** @param {number[]} notes @param {number} hold */
function listen(notes,hold){
  player.restart(Hosts.expand(M.song));
  for(const n of notes)player.call('noteOn',0,n,110);
  const a=player.stereo(hold);
  for(const n of notes)player.call('noteOff',0,n,64);
  const b=player.stereo(.144);
  const both=new Float32Array((a.l.length+b.l.length)*2);
  let at=0;
  for(const x of [a.l,a.r,b.l,b.r]){both.set(x,at);at+=x.length}
  return both;
}
/** @param {Float32Array} a @param {Float32Array} [b] */
function difference(a,b){
  let peak=0,sum=0;
  for(let i=0;i<a.length;i++){
    const d=Number(a[i])-(b?Number(b[i]):0);
    peak=Math.max(peak,Math.abs(d)); sum+=d*d;
  }
  assert.ok(Number.isFinite(peak));
  return {peak,rms:Math.sqrt(sum/a.length)};
}
let total=0,quiet=0,failed=0,passed=0;
/** @param {string} group @param {string} name @param {number} pad */
function prove(group,name,pad){
  const drum=group==='kit', rack=group==='rack';
  ui.pad=pad;
  const track=M.song.tracks[0], patch=drum?track.kit[pad]:track.patch;
  const sound=rack?{...patch,graph:M.song.micro[Hosts.at(M.song,0).design].graph}:drum?{kit:track.kit}:patch;
  assert.equal(JSON.stringify(K.projectNativeSound(sound)),JSON.stringify(sound),'native round trip');
  const id=K.instrumentId(sound);
  assert.ok(id);
  const notes=drum?[pad]:id==='gm-kit'?[38,42,60]:[rack?60:K.instrumentRegistry[id]?.preview??60];
  const hold=/slow-satellite|roundelay-suspended/.test(name)?2.48:
    Math.max(.304,Math.max(...(patch.ops??[]).map((/** @type {{env:{a:number}}} */ o)=>o.env.a))/1000+.36);
  let reference=listen(notes,hold);
  if(!drum && difference(reference).peak<.025)for(const n of [48,60,72,36]){
    notes[0]=n;reference=listen(notes,hold);
    if(difference(reference).peak>.025)break;
  }
  const saved=JSON.stringify(M.song);
  assert.ok(Doc.load(JSON.parse(saved)));
  const restored=M.song.tracks[0];
  assert.equal(JSON.stringify(drum?restored.kit:restored.patch),JSON.stringify(drum?track.kit:patch),'reopen');
  assert.equal(difference(reference,listen(notes,hold)).peak,0,'reopened audio');
  const panel=K.instrumentPanel(drum?{kit:[patch]}:sound);
  assert.equal(panel.length,8);
  setters.length=0;
  dock.draw(view.root);
  assert.equal(setters.length,panel.filter(d=>!d.reason).length);
  let j=0;
  for(const {binding:b,value,reason} of panel){
    if(reason){quiet++;console.log('QUIET',group,name,pad,b.index,reason);continue}
    const set=setters[j++];assert.ok(set);
    const ends=[b.min,b.max];
    if(value<(b.min+b.max)/2)ends.reverse();
    let heard=false;
    for(const v of ends){
      if(v===value)continue;
      const before=JSON.stringify(M.song);
      set(v,b.key);
      assert.notEqual(JSON.stringify(M.song),before,b.target+' refused');
      const d=difference(reference,listen(notes,hold));
      Doc.undo();
      assert.deepEqual(M.song,JSON.parse(before),'undo');
      if(d.peak>.005 && d.rms>.0005){heard=true;break}
    }
    if(heard)passed++;
    else {failed++;console.log('DEAD',group,name,pad,b.index,b.target)}
  }
  if(++total%25===0)console.log('tested',total,passed,failed);
}
// Supplying a historical bank proves the three withdrawn settings as song
// data. No historical patches are copied into the working bank or test data.
const retired=['Answered piano','Touch matrix','Touch coupled'];
if (process.argv[2]==='legacy') {
  const file=process.argv[3];
  assert.ok(file,'Pass the previous patches.json');
  /** @type {typeof patches} */
  const old=JSON.parse(readFileSync(file,'utf8'));
  for (const name of retired) {
    const saved=old.find(p=>p.name===name);
    assert.ok(saved);
    const song=JSON.parse(fresh);
    Object.assign(song.tracks[0],{mode:0,patch:M.patch(saved.patch)});
    assert.ok(Doc.load(song));
    prove('legacy',name,0);
  }
  console.log('legacy',{total,passed,quiet,failed});
  process.exit(failed?1:0);
}
const pattern=new RegExp(process.argv[3]??'','i');
for(const group of ['patch','kit','rack']){
  if(process.argv[2] && process.argv[2]!==group)continue;
  const before=total, previous=passed, muted=quiet;
  const list=group==='rack'?readdirSync(new URL('ui/spl/racks/',root)).filter(x=>x.endsWith('.spl')).map(x=>({name:x.slice(0,-4)})):group==='kit'?kits:patches;
  for(const {name} of list){
    if(!pattern.test(name))continue;
    try {
      assert.ok(Doc.load(JSON.parse(fresh)));
      if(group==='rack'){
        const r=await R.run(file(name),{lib});assert.ok(r.ok && r.built.length,r.error);
        for(const built of r.built){
          assert.ok(Doc.load(JSON.parse(fresh)));
          assert.ok(Doc.dispatch(R.mountOps(M.song,0,built,{notes:false}),{label:name}));
          prove(group,name,0);
        }
      }else{
        if(group==='patch')C.exec('track.mode',{v:0});
        const args={for:group,name,t:0};
        assert.ok(C.exec('preset.load',args),C.whyNot('preset.load',args));
        prove(group,name,0);
        if(group==='kit')prove(group,name,1);
      }
    }catch(e){failed++;console.log('ERROR',group,name,e instanceof Error?e.message.slice(0,130):String(e))}
  }
  if (!process.argv[3]) assert.equal(total-before,group==='rack'?569:group==='kit'?214:544);
  console.log(group,{total:total-before,passed:passed-previous,quiet:quiet-muted,failed});
}
process.exit(failed?1:0);
