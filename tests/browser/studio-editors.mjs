// The note editor, the chord editor and the transforms window: notes by keyboard and by finger, what a selection offers,
// a chord added from the circle by keyboard, a transform added on the window's first tab.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const b=await chromium.launch();
try {
  const errors=[];
  const open=async(hash,phone)=>{const c=await b.newContext(phone?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:800}}),p=await c.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));
    await p.goto(studio(hash));await p.waitForSelector('.raw-modal');await p.waitForTimeout(1000);return p;};
  const pick=async(p,button,line)=>{await p.locator(button).click();await p.locator('.raw-menu-item',{hasText:line}).first().click();await p.waitForTimeout(200);};

  let p=await open('#/?over=notes/3/2/1'); const notes=()=>p.locator('.ne-note').count(), n0=await notes();
  const steps=()=>p.locator('.ne-len-inp').inputValue();
  assert.equal(await p.locator('.ne-sel-bar').count(),0,'nothing selected, nothing offered');
  await p.locator('#ne-grid').focus(); for(let i=0;i<40&&!await p.evaluate(()=>document.activeElement.id==='ne-grid'&&document.activeElement.matches(':focus-visible'));i++)await p.keyboard.press('Tab');
  for(const k of ['Home','ArrowRight','ArrowUp','Enter'])await p.keyboard.press(k); await p.waitForTimeout(200);
  assert.equal(await notes(),n0+1,'Enter puts a note'); assert.equal(await p.locator('.ne-sel-bar').count(),1,'and it is selected');
  const len=()=>p.locator('.ne-sel-isl').nth(1).textContent(), l0=await len();
  await p.keyboard.press('Shift+ArrowRight'); await p.waitForTimeout(200); assert.notEqual(await len(),l0,'Shift with an arrow lengthens it');
  await p.keyboard.press('Enter'); await p.waitForTimeout(200); assert.equal(await notes(),n0,'Enter takes it away');
  await pick(p,'.ne-len .p-menu','16 steps'); assert.equal(await steps(),'16'); await pick(p,'.ne-len .p-menu','Twice as long'); assert.equal(await steps(),'32');
  await p.locator('.ne-head .ed-pop-sum').click(); await p.keyboard.press('Escape'); assert.equal(await p.locator('.ed-pop[open]').count(),0); assert.equal(await p.locator('.ne-modal').count(),1,'Escape closes the fold, not the editor');
  await p.context().close();

  // each note of a chord has a velocity of its own, set on the note, in the lane, or by key; one drag is one undo
  p=await open('#/?over=notes/3/3/1'); const vel=()=>p.evaluate(()=>{const e=S88SplHome.ui.editor;return S88.song.tracks[e.track].patterns[e.pat].notes.slice(0,4).map(n=>n.v??100);});
  const drag=async(q,dy,mod)=>{const r=await p.locator(q).boundingBox(),x=r.x+r.width/2,y=r.y+Math.min(8,r.height/2);if(mod)await p.keyboard.down(mod);await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+dy,{steps:5});await p.mouse.up();if(mod)await p.keyboard.up(mod);await p.waitForTimeout(300);};
  const v0=await vel(); await drag('.ne-note[data-note-idx="1"]',30,'Meta'); let v1=await vel(); assert.deepEqual(v1,[v0[0],v0[1]-30,v0[2],v0[3]],'Cmd and a drag: that note alone');
  await p.evaluate(()=>document.querySelector('#ne-grid').focus()); await p.keyboard.press('Meta+z'); await p.waitForTimeout(300); assert.deepEqual(await vel(),v0,'one undo');
  await p.keyboard.press('v'); await p.waitForTimeout(200); await drag('.ne-note[data-note-idx="2"]',-20); v1=await vel(); assert.deepEqual(v1,[v0[0],v0[1],v0[2]+20,v0[3]],'the velocity tool');
  assert.equal(await p.locator('.ne-note[data-note-idx="2"] .ne-note-num').textContent(),String(v1[2]));
  await drag('.ne-adj-stem[data-note-idx="3"]',12); const v2=await vel(); assert.deepEqual(v2.slice(0,3),v1.slice(0,3),'the lane moves one note of the chord'); assert.notEqual(v2[3],v1[3]);
  await p.context().close();

  p=await open('#/?over=notes/1/1/1'); const row=()=>p.locator('.ne-row').nth(1).locator('.ne-note').count();
  await pick(p,'.ne-row-menu >> nth=1','Fill every step'); assert.equal(await row(),32); await pick(p,'.ne-row-menu >> nth=1','Clear the row'); assert.equal(await row(),0);
  await p.context().close();

  p=await open('#/?section=5&over=chords/5/1'); const rows=()=>p.locator('.cof-row').count(), r0=await rows();
  await p.locator('.cof-svg [data-wkey]').first().focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); assert.equal(await rows(),r0+1,'a chord from the circle by keyboard');
  await p.locator('.ed-mode-sum').click(); await p.locator('.ed-mode-opt',{hasText:'LYDIAN'}).first().click(); await p.waitForTimeout(300); assert.match(await p.locator('.ed-mode-sum').textContent(),/LYDIAN/);
  await p.context().close();

  p=await open('#/?over=transforms/1/2/lanes'); await p.locator('.tf-tile').first().click(); await p.waitForTimeout(300); assert.equal(await p.locator('.tf-chip').count(),1);
  await p.context().close();

  p=await open('#/?over=notes/3/2/1',true); const at=()=>p.evaluate(()=>{const e=document.querySelector('.ne-body');return [e.scrollLeft,document.querySelectorAll('.ne-note').length,e.clientHeight/innerHeight];}), a0=await at();
  assert(a0[2]>.6,'the grid keeps most of a phone: '+a0[2]);
  const cdp=await p.context().newCDPSession(p),send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  const head=await p.locator('.ne-step-head').boundingBox(); await send('touchStart',300,head.y+15); for(let i=1;i<9;i++){await send('touchMove',300-i*25,head.y+15);await p.waitForTimeout(16);} await send('touchEnd'); await p.waitForTimeout(400);
  const a1=await at(); assert(a1[0]>a0[0],'a finger on the ruler moves the grid'); assert.equal(a1[1],a0[1],'and draws nothing');
  assert.deepEqual(errors,[]); console.log('ok   editors');
} finally { await b.close(); }
