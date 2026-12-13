// An old cached toolkit and a new loop player must recover before opening a draft.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const url=new URL('?studio=acid',process.argv[2]||'http://127.0.0.1:8196/').href;
const browser=await (process.env.WEBKIT?webkit:chromium).launch();
try {
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);
  await p.waitForSelector('#blank');
  await p.locator('#blank').tap();
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('stellate.acid.draft'))?.sections.length===2);
  const draft=await p.evaluate(()=>localStorage.getItem('stellate.acid.draft'));
  const fresh=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await fresh.addInitScript(data=>{if(!localStorage.getItem('stellate.acid.draft'))localStorage.setItem('stellate.acid.draft',data);},draft);
  fresh.on('pageerror',e=>errors.push(e.message));
  let injected=0;
  await fresh.route('**/studio.js',async route=>{
    if(injected || route.request().serviceWorker()) return route.continue();
    injected++;
    const original=await route.fetch();
    await route.fulfill({response:original,body:(await original.text())+'\ndelete window.S88StartLoop;delete window.S88Chords.rootNames;'});
  });
  await fresh.goto(url,{waitUntil:'commit'});
  await fresh.waitForSelector('#acid #jump1',{timeout:18000});
  assert.equal(injected,1);
  assert.equal(await fresh.locator('#s88-trouble').count(),0);
  await fresh.locator('#harmony').tap();
  await fresh.locator('#addChord').tap();
  await fresh.waitForSelector('#addChord0');
  assert.deepEqual(await fresh.evaluate(()=>[S88.song.sections.length,typeof S88Chords.rootNames]),[2,'function']);
  assert.deepEqual(errors,[]);
  console.log('Mismatched studio recovered, kept both sections and opened the chord picker');
} finally {await browser.close()}
