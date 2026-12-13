// Run against a local ui/ server with node tests/acid-phone.mjs [URL].
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:8088/';
const browser = await chromium.launch();
try {
  const phone = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors = [];
  phone.on('pageerror', e => errors.push(e.message));
  const tap = id => phone.locator('#acid '+id).tap({timeout:5000});
  const notes = () => phone.evaluate(() => S88C.ctx().pat.notes);
  const ready = () => phone.waitForSelector('#acid');
  await phone.goto(url);
  await ready();
  assert.deepEqual(await notes(),[]);
  assert.equal(await phone.evaluate(() => S88C.ctx().tr.patch.name),'ACID BOX');
  await tap('#grid button:first-child');
  await tap('#up');
  await tap('#slide');
  await tap('#accent');
  await tap('#tie');
  const [n] = await notes();
  assert.deepEqual([n.g,n.a,n.l],[1,1,2]);
  await tap('#faster');
  await phone.locator('#cut').focus();
  await phone.keyboard.press('ArrowRight');
  assert.deepEqual(await phone.evaluate(()=>[S88.song.bpm,S88C.ctx().tr.patch.cut]),[121,47]);
  await tap('#play');
  await phone.waitForSelector('#grid .playing',{timeout:5000});
  await tap('#drums');
  await tap('[data-pad="2"]');
  await tap('#grid button:first-child');
  assert.equal((await notes())[0].n,2);
  await tap('#undo');
  assert.deepEqual(await notes(),[]);
  await tap('#redo');
  assert.equal((await notes())[0].n,2);
  await tap('#play');
  await phone.reload();
  await ready();
  assert.deepEqual(await notes(),[n]);
  for (const name of ['ACID','ACID 2']) {
    await tap('#save');
    await phone.waitForFunction(name=>document.querySelector('#status').textContent===name+' in Files', name,{timeout:6000});
  }
  await phone.setViewportSize({width:320,height:568});
  assert.equal(await phone.evaluate(()=>{const r=document.querySelector('#acid');return r.scrollWidth<=r.clientWidth}),true);
  phone.once('dialog',d=>d.accept());
  await tap('#fresh');
  await phone.waitForFunction(()=>!S88C.ctx().pat.notes.length);
  assert.equal(await phone.evaluate(async()=>(await S88.files.listSongs()).length),2);
  await tap('#grid button:first-child');
  const line = await notes();
  await tap('#full');
  await phone.waitForFunction(()=>!S88BootScreen.showing() && S88V.U.lo.tab==='notes');
  assert.deepEqual(await notes(),line);
  assert.deepEqual(errors,[]);
  await phone.goto(url+'?lores=1');
  await phone.waitForFunction(()=>window.S88V?.ready);
  assert.equal(await phone.locator('#acid').count(),0);
  console.log('Acid phone checks passed');
} finally { await browser.close(); }
