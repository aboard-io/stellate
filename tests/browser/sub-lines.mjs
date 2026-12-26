// The lines and groups of a Sub, made beside the notes (ui/daw-writing.js): two notes chosen and joined, one the other way,
// parted, and some of them grouped, each the pattern's own and one step of undo; and at a phone's size.
import assert from 'node:assert/strict';
import {chromium, home} from './site.mjs';
import {whole} from './room.mjs';
const b=await chromium.launch(), errors=[];
const open=async size=>{ const p=await b.newPage({viewport:size}); p.setDefaultTimeout(20000); p.on('pageerror',e=>errors.push(e.message)); await p.goto(home()); await whole(p);
  await p.evaluate(()=>{ window.S88Surface.visit('song',0); const g=window.S88Surface.page.g, s=S88.song, t=s.tracks.findIndex(x=>x.mode===0), i=g.patAt(0,t)>=0?0:s.sections.findIndex((_,q)=>g.patAt(q,t)>=0), at=['tracks',t,'patterns',g.patAt(i,t)]; window.where=at; g.U.t=t; g.U.k=i; g.U.tab='notes'; g.U.shut=false;
    S88Doc.dispatch([S88Ops.set([...at,'notes'],[[0,40],[4,44],[8,47],[12,42]].map(([s,n])=>S88.note({s,n,l:2}))),S88Ops.set([...at,'len'],16),S88Ops.set([...at,'subs'],[{s:0,len:16,lo:38,hi:50,sel:0,vars:[{rep:1,notes:[]}]}])],{label:'T'}); g.paint(); });
  await p.waitForTimeout(500); const k=n=>p.locator(`[data-k="${n}"]:visible`).first(); await k('more').click(); await k('More for these notes:subs').click(); await k('Its notes:LINKS').click(); await p.waitForTimeout(200); return {p,k}; };
const pattern=p=>p.evaluate(()=>{ const q=window.where.reduce((o,k)=>o[k],S88.song); return JSON.parse(JSON.stringify({notes:q.notes,groups:q.subs[0]?.vars[0].groups||[],ok:[...S88Schema.validate(S88.song)]})); });
/** notes chosen, as the pointer would leave them */
const choose=(p,l)=>p.evaluate(l=>{ const g=window.S88Surface.page.g; g.U.sel=l; g.paint(); },l).then(()=>p.waitForTimeout(150));
try {
  let {p,k}=await open({width:1440,height:900}); const names=async()=>(await pattern(p)).notes, pick=async(name,word)=>{ await k('w:'+name).selectOption({label:word}); await p.waitForTimeout(100); };
  await choose(p,[0,1]); assert.equal(await k('w:Join these two').isDisabled(),false); await k('w:Join these two').click(); let n=await names(); assert.deepEqual(n[1].lines,[{from:n[0].id,when:'PLAYS',then:'PLAY'}]); assert.equal(n[1].p,0,'it waits for the line');
  await choose(p,[0,2]); await pick('What the second does','then stays silent'); await k('w:Join these two').click(); n=await names(); assert.deepEqual(n[2].lines,[{from:n[0].id,when:'PLAYS',then:'STOP'}]); assert.equal(n[2].p,100,'it still plays by itself');
  await choose(p,[1,3]); await pick('What the first does','when it rests'); await pick('What the second does','then plays'); await k('w:Join these two').focus(); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); assert.equal(await p.evaluate(()=>document.activeElement.dataset.k),'w:Join these two'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); n=await names(); assert.deepEqual(n[3].lines,[{from:n[1].id,when:'RESTS',then:'PLAY'}],'by keyboard');
  assert.equal(await p.locator('[data-k^=unline]:visible').count(),3); await p.locator('[data-k^=unline]:visible').last().click(); await p.waitForTimeout(150); assert.equal((await names()).filter(x=>x.lines).length,2,'one parted'); for (let i=0;i<2;++i) { await p.locator('[data-k^=unline]:visible').first().click(); await p.waitForTimeout(150); }
  assert((await names()).every(x=>!x.lines&&x.p===100),'every line taken away');
  await choose(p,[0,2,3]); await pick('Which','In turn'); await k('w:Group these').click(); await p.waitForTimeout(150); let q=await pattern(p); assert.deepEqual(q.groups,[{how:'IN TURN',n:1}]); assert.deepEqual(q.notes.map(x=>x.group||0),[1,0,1,1]); assert.deepEqual(q.ok,[]);
  await p.evaluate(()=>S88Doc.undo()); assert.deepEqual((await pattern(p)).groups,[],'one step of undo'); await p.evaluate(()=>S88Doc.redo()); await p.evaluate(()=>window.S88Surface.page.g.paint()); await k('ungroup1').click(); await p.waitForTimeout(150); assert((await names()).every(x=>!x.group));
  await p.close();
  ({p,k}=await open({width:390,height:844})); await choose(p,[0,1]); await k('w:Join these two').click(); assert.equal((await pattern(p)).notes[1].lines.length,1,'on a phone'); assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]); console.log('sub-lines: ok');
} finally { await b.close(); }
