// First run and coming back through the bare URL.
import assert from 'node:assert/strict';
import {chromium,site} from './site.mjs';
const browser=await chromium.launch();
/** @type {string[]} */
const errors=[];
async function visit(p,url=site) {
  p.setDefaultTimeout(8000);
  await p.goto(url);
  await p.waitForFunction(()=>window.S88Surface?.whole);
}
const start='.s88-start';
async function returnTo(p) {
  await p.goto('about:blank');
  await visit(p);
  assert.equal(await p.locator(start).count(),0);
}
try {
  const p=await browser.newPage();
  p.on('pageerror', (/** @type {Error} */ e)=>errors.push(e.message));
  /** @param {string} text */
  const pick=text=>p.locator(start).getByText(text,{exact:true}).click();
  const menu=async()=>{
    await p.locator('.bar .song').click();
    await p.getByText('Start page',{exact:true}).click();
    await p.locator(start).waitFor();
  };
  const demos=[];
  p.on('request',r=>{if(r.url().endsWith('/songs/river.json')) demos.push(r.url());});
  await visit(p);
  assert.equal(demos.length,0);
  assert.equal(await p.locator('.start-choice').count(),25);
  assert.equal(await p.evaluate(()=>S88.song.name),'NEW SONG');
  await pick('Make the drop much bigger');
  const tour=k=>p.locator('.tcard [data-k='+k+']').click();
  await tour('tskip');
  await tour('tfirst');
  await tour('ttour');
  const original=await p.evaluate(()=>S88.song.id);
  for (const example of ['Only the drums','In 3/4','Both bars changed','The chorus uses']) {
    await tour('ttry');
    await p.locator('.tour-chart').waitFor();
    assert.ok((await p.locator('.tcard .tbody').innerText()).includes(example));
    assert.equal(await p.evaluate(()=>S88.song.id),original);
    await tour('tforward');
  }

  await p.getByText('Show me',{exact:true}).click();
  await p.locator('.draw [data-k=rowmenu0]').click();
  await p.getByRole('menuitem',{name:'Fill every beat',exact:true}).click();
  await p.getByText('Hold a low A',{exact:true}).waitFor();
  await returnTo(p);
  await p.getByText('Hold a low A',{exact:true}).waitFor();
  await menu();
  await pick('Write a minuet');
  await tour('tskip');
  await p.locator('.tcard [data-k=tstart]').waitFor();
  await menu();
  await pick('Make an acid house groove');
  await tour('tdismiss');
  await p.locator('.tcard [data-k=tstart]').waitFor();
  await returnTo(p);
  await menu();
  await pick('Write a minuet');
  await p.locator('.tcard [data-k=tstart]').click();
  // A lesson action must target its own instrument even without opening Notes first.
  const card=p.locator('.tcard');
  const skip=()=>card.locator('[data-k=tnext]').click();
  await card.getByText('Set 3/4 time',{exact:true}).click();
  await card.getByText('Set the tempo',{exact:true}).waitFor();
  assert.deepEqual(await p.evaluate(()=>S88.song.meter),{num:3,den:4});
  await skip(); await skip(); await skip();
  await card.locator('[data-k=tdo]').click();
  await card.getByText('Count through the gap',{exact:true}).waitFor();
  assert.deepEqual(await p.evaluate(()=>S88.song.tracks.map(t=>t.patterns[0].len)),[48,48,48,48]);
  assert.deepEqual(await p.evaluate(()=>S88.song.tracks.map((/** @type {{patterns:[{notes:unknown[]}]}} */ t)=>t.patterns[0].notes.length)),[0,0,3,0]);
  for (let i=0;i<4;i++) await skip();
  await card.getByText('Choose the strings',{exact:true}).waitFor();
  await card.locator('[data-k=tshow]').click();
  await p.locator('.draw [data-k=sound]').click();
  await p.locator('.finder input:visible').first().fill('String');
  /** @param {string} name */
  const variant=async name=>{await p.locator('.finder .row').filter({hasText:name}).first().click()};
  await variant('String section, cube');
  await p.waitForTimeout(900);
  assert.equal(await card.locator('h3').innerText(),'Choose the strings');
  await variant('String quartet, model');
  await card.getByText('Hold a common note',{exact:true}).waitFor();
  await p.locator('.bar [data-k=side]').click();
  await menu();
  await pick('Start with a few notes');
  await p.locator('.w-idea').waitFor();
  await returnTo(p);
  await p.locator('.w-idea').waitFor();
  await menu();
  await pick('Explore a minuet');
  await p.locator('.r-compose .w-list .on').waitFor();
  assert.match(await p.locator('.r-compose .w-list .on').first().innerText(),/minuet/i);
  await returnTo(p);
  await p.locator('.r-compose').waitFor();
  await menu();
  await pick('Start from scratch');
  await returnTo(p);
  assert.equal(await p.evaluate(()=>S88Surface.page.g.U.tab),'notes');
  await menu();
  await p.locator(start).getByText(/^Compose in 5\d\d genres$/).click();
  await p.locator('.r-compose .w-list').waitFor();
  await menu();
  await pick('Open a default song');
  await p.waitForFunction(()=>S88.song.name==='RIVER');
  assert.ok(demos.length);
  await returnTo(p);
  assert.equal(await p.evaluate(()=>S88.song.name),'RIVER');
  const phone=await browser.newPage({viewport:{width:390,height:844}});
  await visit(phone);
  assert.equal(await phone.locator(start).evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  await phone.getByText('Write a minuet',{exact:true}).click();
  await phone.locator('.tcard [data-k=ttour]').click();
  assert.ok(await phone.locator('.tcard').evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().bottom<=innerHeight));
  await phone.locator('.tcard [data-k=tprev]').click();
  await phone.locator('.tcard [data-k=tskip]').click();
  await phone.locator('.tcard [data-k=tshow]').waitFor();
  await phone.locator('.bar .song').click();
  await phone.getByText('Start page',{exact:true}).click();
  await phone.locator('.start-switch').getByText('Compose').click();
  await phone.getByText('Start a house track',{exact:true}).click();
  await phone.locator('.r-compose').waitFor();
  const shared=await browser.newPage();
  await visit(shared,site+'#map/at/lib');
  assert.equal(await shared.locator(start).count(),0);
  await returnTo(shared);
  assert.ok(await shared.evaluate(()=>/:map$/.test(S88Surface.app.shell.effective)));
  assert.deepEqual(errors,[]);
  console.log('Learn, Compose, lesson resume, editor, phone and map OK');
} finally {await browser.close();}
