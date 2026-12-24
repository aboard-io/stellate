// STELLATE 85, the 8-bit studio (ui/stellate-85.js), at its own address: its four screens, notes and chords drawn and
// refused, drums, step entry, words, playing, undo, the piece kept in the song, its four tracks moved out, every demo sounding, and a phone.
import assert from 'node:assert/strict';
import {chromium} from './site.mjs';
import {room} from './room.mjs';
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const errors=[], p=await room(browser,'lab:stellate-85',{errors,viewport:{width:1280,height:1300}}); p.on('console',m=>{ // (a lab whose tile has no photograph yet is no fault of this one)
  if (m.type()==='error'&&!/kit\/shelf/.test(m.location().url)) errors.push(m.text().split('\n')[0]); });
  p.setDefaultTimeout(20000);
  await p.waitForSelector('.s5-song');
  const k=key=>p.locator(`.s5 [data-k="${key}"]`), notes=t=>p.evaluate(t=>{const S=S88Stellate85.runtime;return S.p.pats[S.pat].notes[t];},t), kept=()=>p.evaluate(()=>S88.song.s85||null);
  assert.equal(await kept(),null,'opening it changes nothing in the song');
  const name=()=>p.evaluate(()=>S88Stellate85.runtime.p.name); assert.equal(await name(),'LAUNCH WINDOW'); await p.keyboard.press('4');
  await k('new').click(); assert.equal((await kept()).name,await name()); assert.equal((await kept()).tracks.length,4);

  // where a step and a key are on the screen
  const spot=(s,n)=>p.place(([s,n])=>{const S=S88Stellate85.runtime,c=document.querySelector('.s5-roll'),b=c.getBoundingClientRect(),R=24,cols=Math.min(64,S.p.pats[S.pat].len);return [b.left+38+(s+0.4)*(b.width-38)/cols,b.top+18+(S.low[S.t]+R-1-n)*15+8];},[s,n]);
  const tap=async(s,n)=>p.mouse.click(...await spot(s,n));

  // a chord on FM, a fifth voice refused, a note dragged longer and moved, and undone
  await k('cell-0-1').click(); await k('chord').selectOption({label:'MAJOR 7'}); await tap(0,48);
  assert.deepEqual((await notes(1)).map(q=>[q.s,q.n,q.l]),[[0,48,4],[0,52,4],[0,55,4],[0,59,4]]);
  await k('chord').selectOption({label:'1 NOTE'}); await tap(2,45);
  assert.equal((await notes(1)).length,4); assert.match(await p.locator('.s5-say').innerText(),/four voices/);
  const drag=async(a,b)=>{ await p.mouse.move(...await spot(...a)); await p.mouse.down(); await p.mouse.move(...await spot(...b),{steps:4}); await p.mouse.up(); };
  await drag([8,48],[13,48]); assert.deepEqual((await notes(1)).at(-1),{s:8,n:48,l:6});
  await drag([9,48],[10,50]); assert.deepEqual((await notes(1)).find(q=>q.s===9),{s:9,n:50,l:6});
  await k('undo').click(); await k('undo').click(); assert.equal((await notes(1)).length,4); await k('redo').click(); assert.equal((await notes(1)).length,5);

  // DRUMS: a tap is a hit, then a loud one, then none; a drag puts one every so many steps; a key plays a pad
  await k('track-3').click(); const pad=(s,n)=>p.place(([s,n])=>{const b=document.querySelector('.s5-roll').getBoundingClientRect();return [b.left+66+(s+0.5)*(b.width-66)/16,b.top+18+(7-n)*32+16];},[s,n]);
  await p.mouse.click(...await pad(2,1)); assert.deepEqual(await notes(3),[{s:2,n:1,l:1}]); await p.mouse.click(...await pad(2,1)); assert.deepEqual(await notes(3),[{s:2,n:1,l:1,a:1}]); await p.mouse.click(...await pad(2,1)); assert.deepEqual(await notes(3),[]);
  await p.mouse.move(...await pad(0,0)); await p.mouse.down(); await p.mouse.move(...await pad(15,0),{steps:5}); await p.mouse.up(); assert.deepEqual((await notes(3)).map(q=>[q.s,q.n]),[[0,0],[4,0],[8,0],[12,0]]);
  assert.deepEqual(await p.evaluate(()=>S88S85.clean({pats:[{len:16,notes:[[{s:0,n:36,l:1,h:1},{s:4,n:67,l:1,h:1},{s:8,n:60,l:2}],[],[]]}]}).pats[0].notes.map(n=>n.map(q=>[q.s,q.n]))),[[[8,60]],[],[],[[0,0],[4,1]]],'a piece of three tracks: its hits are drums');

  // SPEECH by step entry from the typing keyboard, and its words
  await k('track-2').click(); await k('step').click(); await p.evaluate(()=>document.activeElement.blur());
  for (const key of ['a','d','g']) await p.keyboard.press(key);
  assert.deepEqual((await notes(2)).map(q=>[q.s,q.n]),[[0,48],[4,52],[8,55]]);
  await k('words').fill('hello you'); await k('words').press('Enter');
  await p.waitForFunction(()=>{const S=S88Stellate85.runtime;return S.p.pats[S.pat].notes[2].every(q=>q.w);});
  await p.evaluate(()=>document.activeElement.blur()); await p.keyboard.press('3'); await k('digit-0').focus(); await p.keyboard.press('ArrowRight'); assert.equal((await kept()).tracks[2].code,await k('code').inputValue());

  // the keyboard alone: a note put in and taken out
  await p.keyboard.press('2'); await k('roll').focus(); const before=(await notes(2)).length; for (let i=0;i<20;++i) await p.keyboard.press('ArrowRight');
  await p.keyboard.press('Enter'); assert.equal((await notes(2)).length,before+1); await p.keyboard.press('Enter'); assert.equal((await notes(2)).length,before);

  // it plays, on its own, and the song's own transport stays still
  await p.evaluate(()=>document.activeElement.blur()); await p.keyboard.press('Space');
  await p.waitForFunction(()=>{const r=S88Stellate85.runtime.run;return r&&r.status&&r.status.transport.playing&&r.status.meters.some(x=>x>0.001);});
  assert.equal(await k('play').innerText(),'STOP'); await p.keyboard.press('Space'); assert.equal(await k('play').innerText(),'PLAY');

  // every demo opens and is heard, within full scale
  for (const [id] of await p.evaluate(()=>S88Stellate85.DEMOS)) {
    const was=await name(); await k('view-file').click(); await k('demo-'+id).click(); await p.waitForFunction(n=>S88Stellate85.runtime.p.name!==n,was);
    await k('play').click();
    const peak=await p.evaluate(async()=>{const S=S88Stellate85.runtime;let top=0;for(let i=0;i<150;++i){await new Promise(r=>setTimeout(r,20));const r=S.run;if(!r)continue;const w=new Float32Array(1024);r.scope.getFloatTimeDomainData(w);for(const x of w)top=Math.max(top,Math.abs(x));}return top;});
    await k('play').click(); assert(peak>0.02&&peak<=1,id+' peaks at '+peak);
  }

  await p.waitForFunction(()=>!document.querySelector('.s5-meter i.on')); // the meters fall when it stops

  // the song: a place added, given a new pattern, moved and taken out
  const chain=()=>p.evaluate(()=>S88Stellate85.runtime.p.chain), order=await chain(), pats=await p.evaluate(()=>S88Stellate85.runtime.p.pats.length);
  await k('place-0').click(); await k('place-add').click(); assert.deepEqual(await chain(),[order[0],...order]); await k('place-pat').selectOption('new'); assert.deepEqual(await chain(),[order[0],pats,...order.slice(1)]);
  await k('place-back').click(); assert.equal((await chain())[0],pats); await k('place-del').click(); assert.deepEqual(await chain(),order);

  // KEEP IN SONG: four ordinary tracks, in one step of undo
  const tracks=()=>p.evaluate(()=>S88.song.tracks.map(t=>t.name)), had=(await tracks()).length;
  await p.evaluate(()=>{const s=S88S85.newSong(S88S85.blank(),S88Edits);s.s85=JSON.parse(JSON.stringify(S88.song.s85));if(!S88Doc.load(s,{undoable:true,label:'ROOM'})) throw new Error('no room made');});
  const base=(await tracks()).length; await k('view-file').click(); await k('keep').click(); const after=await tracks();
  assert.equal(after.length,base+4,await p.locator('.s5-say').innerText()); assert.deepEqual(after.slice(-4).map(n=>n.split(' ')[0]),['CHIP','FM','SPEECH','DRUMS']);
  await k('undo').click(); assert.equal((await tracks()).length,base); assert(had>0);

  // the piece is in the song when the page opens again, and in the song written as SPL
  const mine=JSON.stringify(await kept()); assert.equal(await p.evaluate(()=>{const v=JSON.parse(JSON.stringify(S88.song));return JSON.stringify(S88S85.clean(v.s85));}),mine);
  await p.waitForTimeout(1500); await p.again(); await p.waitForSelector('.s5-song'); assert.equal(JSON.stringify(await kept()),mine);
  // closed while it plays, it stops
  await k('play').click(); await p.waitForFunction(()=>S88Stellate85.runtime.run?.scope); await p.evaluate(()=>{ window.parent.wasHeard=S88Stellate85.runtime.run.scope; });
  const peak=()=>p.page.evaluate(()=>{ const w=new Float32Array(1024); window.wasHeard.getFloatTimeDomainData(w); return Math.max(...w.map(Math.abs)); });
  { let top=0; for (let i=0;i<60&&top<0.02;++i) { top=await peak(); await p.waitForTimeout(50); } assert(top>=0.02,'it plays before it is closed'); }
  await p.out(); await p.waitForTimeout(1000); assert(await peak()<0.001,'and not after');
  await p.close();

  // a phone: a bar at a time, nothing off the side, every button big enough
  const c=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}), q=await room(c,'lab:stellate-85',{errors});
  await q.waitForSelector('.s5-song');
  for (const v of ['song','file','sound','notes']) { await q.locator(`[data-k="view-${v}"]`).tap();
  const size=await q.evaluate(()=>({wide:document.documentElement.scrollWidth,out:[...document.querySelectorAll('.s5 *')].filter(e=>e.getBoundingClientRect().right>391&&!e.closest('.s5-lanes')).length,small:[...document.querySelectorAll('.s5 button:not(.s5-keys button):not(.s5-head button), .s5 select')].filter(e=>e.getBoundingClientRect().height<30).map(e=>e.textContent)}));
  assert(size.wide<=390); assert.equal(size.out,0); assert.deepEqual(size.small,[]); }
  await q.locator('[data-k="page-1"]').tap(); assert.equal(await q.evaluate(()=>S88Stellate85.runtime.page),1);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
