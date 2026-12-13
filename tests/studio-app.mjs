// Run with the same ui/ server as acid-phone.mjs.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1200,height:860}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.argv[2] || 'http://localhost:8088/');
  await page.waitForFunction(()=>window.S88V?.ready);
  await page.evaluate(async()=>{await S88V.ready; S88BootScreen.input();});
  const song=()=>page.evaluate(()=>JSON.stringify(S88.song));
  const before=await song();
  const player=page.frameLocator('.studio-preview iframe');
  const close=async()=>{
    await page.locator('.studio-preview > button').click();
    await page.waitForSelector('.studio-preview',{state:'detached'});
  };
  const launch=()=>page.evaluate(()=>S88C.exec('spl.open',{name:'studios/acid',preview:true}));
  await launch();
  await player.locator('#acid #drums').waitFor();
  if (process.env.STUDIO_SHOT) await page.screenshot({path:process.env.STUDIO_SHOT});
  await player.locator('#acid #drums').click();
  await player.locator('[data-pad="3"]').click();
  await close();
  const draft=()=>page.evaluate(()=>localStorage.getItem('stellate.acid.draft'));
  const saved=await draft();
  assert(saved);
  const src=await page.evaluate(async()=>(await S88App.splOpen('studios/acid')).src);
  const run=source=>page.evaluate(source=>S88App.splRun(source),source);
  for (const invalid of [src.replace('"cut"','"res"'),src.replace('"slide"','"song.init"'),src+'\nsong.init']) {
    const result=await run(invalid);
    assert(!result.ok,result.error);
    assert.equal(await page.locator('.studio-preview').count(),0);
  }
  const custom=src.replace('"ACID"','"TEST"').replace('tone("cut", "Cutoff")','tone("drive", "Drive")')
    .replace('padbutton(0, "Kick")','padbutton(1, "Snare")').replace('stepbutton("tie", "Tie")','').replace(', ]',']');
  const result=await run(custom);
  assert(result.ok,result.error);
  await player.locator('#preview #drive').waitFor();
  assert.equal(await player.locator('h1').textContent(),'TEST');
  assert.equal(await player.locator('#switches button').count(),2);
  assert.equal(await player.locator('#cut').count(),0);
  await player.locator('#drums').click();
  assert.equal(await player.locator('#kit [aria-pressed=true]').textContent(),'Snare');
  await close();
  assert.equal(await draft(),saved);
  assert.equal(await song(),before);
  await launch();
  await player.locator('#acid #kit').waitFor();
  assert.equal(await player.locator('#kit [aria-pressed=true]').textContent(),'Hat');
  page.once('dialog',d=>d.dismiss());
  await player.locator('#full').click();
  assert.equal(await song(),before);
  page.once('dialog',d=>d.accept());
  await player.locator('#full').click();
  await page.waitForSelector('.studio-preview',{state:'detached'});
  assert.deepEqual(await page.evaluate(()=>[S88.song.name,S88C.ctx().t]),['ACID',0]);
  await page.evaluate(()=>S88C.exec('edit.undo'));
  assert.equal(await song(),before);
  assert.deepEqual(errors,[]);
  console.log('Studio launch, isolation, SPL controls and draft recall passed');
} finally { await browser.close(); }
