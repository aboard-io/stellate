// BALANCE THE MIX in the Studio: SMART MIX listens in an engine of its own while the page goes on, sets the faders as one
// undo step, and says so; a fader thrown away comes back to where it was.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium, studio, root} from './site.mjs';
const b=await chromium.launch(), text=readFileSync(join(root,'ui/songs/'+(process.env.SONG||'band-acid-house')+'.json'),'utf8');
try {
  const p=await b.newPage({viewport:{width:1280,height:860}}), errors=[], said=[];
  p.on('pageerror',e=>errors.push(e.message)); p.on('console',m=>{ if (/SMART MIX|smartMix/.test(m.text())) said.push(m.text()); });
  await p.goto(studio('#/')); await p.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:90000}); await p.evaluate(()=>S88Web.banks());
  await p.evaluate(t=>{ const s=JSON.parse(t); S88Doc.dispatch([S88Ops.set([],s)],{label:'SONG'}); },text).catch(async()=>p.evaluate(t=>S88SplHome.load&&S88SplHome.load(JSON.parse(t)),text));
  const levels=()=>p.evaluate(()=>S88.song.tracks.map(t=>t.level));
  const go=()=>p.evaluate(async()=>{ const t=performance.now(); let n=0, worst=0, last=t; const id=setInterval(()=>{ const x=performance.now(); worst=Math.max(worst,x-last); last=x; ++n; },50); await S88SplHome.act({do:'mix_smart_mix'}); clearInterval(id); return {secs:(performance.now()-t)/1000, worst}; });
  const was=await levels(), one=await go(), first=await levels();
  console.log('     listened and set in '+one.secs.toFixed(1)+' s, the page never stopped for more than '+Math.round(one.worst)+' ms', was, first);
  assert.notDeepEqual(first,was); assert(one.worst<1500,'the page goes on');
  await p.evaluate(()=>S88Doc.undo()); assert.deepEqual(await levels(),was,'one undo step');
  await p.evaluate(()=>S88Doc.dispatch([S88Ops.set(['tracks',0,'level'],15)],{label:'LEVEL'})); await go();
  const again=await levels(); again.forEach((x,t)=>assert(Math.abs(20*Math.log10(x/first[t]))<1,'fader '+t+': '+x+', was '+first[t]));
  assert.deepEqual(said,[],'it listened'); assert.deepEqual(errors,[]); console.log('ok   the mix balanced by ear');
} finally { await b.close(); }
