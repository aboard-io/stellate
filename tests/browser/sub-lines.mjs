// The lines and groups of a SUB, drawn in the note editor by dragging, by two clicks and by keyboard (ui/kit/sub-lines.js).
// SHOTS=folder keeps pictures.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const b=await chromium.launch(), errors=[], shots=process.env.SHOTS;
const open=async phone=>{const c=await b.newContext(phone?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:800}}),p=await c.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/kit |SPL/.test(m.text()))errors.push(m.text());});
  await p.goto(studio('#/?over=notes/3/2/1'));await p.waitForSelector('#ne-grid');
  await p.evaluate(()=>{const e=S88SplHome.ui.editor,at=['tracks',e.track,'patterns',e.pat];
    S88Doc.dispatch([S88Ops.set([...at,'notes'],[[0,40],[4,44],[8,47],[12,42]].map(([s,n])=>S88.note({s,n,l:2}))),S88Ops.set([...at,'subs'],[{s:0,len:16,lo:38,hi:50,sel:0,vars:[{rep:1,notes:[]}]}])]);});
  await p.waitForSelector('.ne-subs-dock');await p.waitForTimeout(500);return p;};
const pattern=p=>p.evaluate(()=>{const e=S88SplHome.ui.editor,q=S88.song.tracks[e.track].patterns[e.pat];return{notes:q.notes,groups:q.subs[0]?.vars[0].groups||[],ok:S88Schema.validate(S88.song)};});
const press=async(p,name)=>{await p.locator('.ne-subs-dock').getByRole('button',{name,exact:true}).or(p.locator('.ne-subs-dock').getByRole('radio',{name,exact:true})).first().click();await p.waitForTimeout(200);};
const drag=async(p,ids)=>{const at=async i=>{const r=await p.locator(`.nl-hit[data-i="${i}"]`).boundingBox();return[r.x+r.width/2,r.y+r.height/2];};const pts=[];for(const i of ids)pts.push(await at(i));await p.mouse.move(...pts[0]);await p.mouse.down();for(const q of pts.slice(1))await p.mouse.move(...q,{steps:8});await p.mouse.up();await p.waitForTimeout(250);};
try {
  let p=await open(); const named=async()=>(await pattern(p)).notes;
  await press(p,'Let some notes decide which others play'); assert.equal(await p.locator('.nl-hit').count(),4,'each note can be chosen');
  await drag(p,[0,1]); let n=await named(); assert.deepEqual(n[1].lines,[{from:n[0].id,when:'PLAYS',then:'PLAY'}]); assert.equal(n[1].p,0,'it waits for the line'); assert.equal(await p.locator('.nl-line.is-play').count(),1);
  await press(p,'STOP'); await p.locator('.nl-hit[data-i="0"]').click(); assert.equal(await p.locator('.nl-hit.is-from').count(),1); await p.locator('.nl-hit[data-i="2"]').click(); await p.waitForTimeout(200);
  n=await named(); assert.deepEqual(n[2].lines,[{from:n[0].id,when:'PLAYS',then:'STOP'}],'two clicks'); assert.equal(n[2].p,100,'it still plays by itself');
  await press(p,'PLAY IF NOT'); await p.locator('.nl-hit[data-i="1"]').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(150); await p.locator('.nl-hit[data-i="3"]').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  n=await named(); assert.deepEqual(n[3].lines,[{from:n[1].id,when:'RESTS',then:'PLAY'}],'by keyboard'); assert.equal(await p.evaluate(()=>document.activeElement.dataset.i),'3','the focus stays');
  if(shots) await p.screenshot({path:shots+'/lines.png'});
  await drag(p,[1,3]); n=await named(); assert.equal(n[3].lines,undefined,'the same line again takes it away'); assert.equal(n[3].p,100);
  await press(p,'Take away every line in this variant'); assert.equal(await p.locator('.nl-line').count(),0); assert((await named()).every(x=>!x.lines&&x.p===100));
  await press(p,'GROUP'); await drag(p,[3,0]); await p.locator('.nl-hit[data-i="2"]').click(); await p.waitForTimeout(200); let q=await pattern(p); assert.deepEqual(q.notes.map(x=>[x.group||0,x.place||0]),[[1,2],[0,0],[1,3],[1,1]],'dragged over, then clicked, in that order');
  await press(p,'IN TURN'); await p.locator('.nl-hit[data-i="1"]').click(); await p.waitForTimeout(200); await press(p,'Play one more each time'); q=await pattern(p);
  assert.deepEqual(q.groups,[{how:'IN TURN',n:2}]); assert.equal(q.notes[1].place,4); assert.deepEqual(await p.locator('.nl-mark').allTextContents(),['A1','A2','A3','A4']); assert.deepEqual([...q.ok],[]);
  if(shots) await p.screenshot({path:shots+'/group.png'});
  await press(p,'Back to the notes'); assert.equal(await p.locator('.nl-hit').count(),0); assert.equal(await p.locator('.nl-turn').count(),1,'still drawn'); assert.equal(await p.evaluate(()=>S88SplHome.ui.editor.tool),'draw');
  await p.evaluate(()=>S88Doc.undo()); await p.waitForTimeout(200); assert.deepEqual((await pattern(p)).groups,[{how:'IN TURN',n:1}],'one step of undo'); await p.context().close();
  p=await open(true); await press(p,'Let some notes decide which others play'); await p.locator('.nl-hit[data-i="0"]').tap(); await p.locator('.nl-hit[data-i="1"]').tap(); await p.waitForTimeout(200); assert.equal((await pattern(p)).notes[1].lines.length,1,'two taps on a phone');
  if(shots) await p.screenshot({path:shots+'/lines-phone.png'});
  assert(await p.locator('.ne-lines-dock').getByRole('button',{name:'Back to the notes'}).evaluate(e=>{const r=e.getBoundingClientRect();return r.right<=innerWidth&&r.bottom<=innerHeight&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e||e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),'DONE can be reached on a phone');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)); assert.deepEqual(errors,[]); console.log('sub-lines: ok');
} finally { await b.close(); }
