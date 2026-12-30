// Run against the combined static artifact. The offline worker may own only /daw/.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium,root,serve} from './site.mjs';

const origin = await serve(join(root,'dist/website'));
const browser = await chromium.launch({args:['--mute-audio']});
try {
  const page = await browser.newPage({reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);
  const pages = await page.locator('#find a').evaluateAll(links=>links.map(a=>a.href));
  assert.equal(pages.length,9);
  assert.match(await page.locator('h1').innerText(), /Play a\s+round\./);
  assert.deepEqual(await page.locator('.shortcuts .pl-b').evaluateAll(as=>as.map(a=>a.href).sort()),[...pages].sort());
  await page.evaluate(()=>window.scrollTo({top:600,behavior:'instant'}));
  assert.equal((await page.locator('.mast').boundingBox()).y,0);
  const cues = await page.locator('.chapters button').evaluateAll(bs=>bs.map(b=>Number(b.dataset.time)));
  // Match each marker to the first rendered frame of the measure in the 2/4 cut.
  const seconds = bar => Math.round(bar * 120 / 126 * 50) / 50;
  assert.deepEqual(cues,[0,8,12,28,32,44,52,60,68,76,80,92,106.5].map(seconds));
  const song = await page.locator('#film a[download]').evaluate(async a => (await fetch(a.href)).json());
  assert.equal(song.tracks.length,32);
  assert.equal(song.sections.reduce((n,s)=>n+s.bars*2,0),112);
  assert.equal(song.bpm,126);
  assert(song.tracks.some(t=>t.inserts?.some(f=>f.type==='LOOPLAB' && f.on)));
  if (await page.locator('video').evaluate(v=>v.canPlayType('video/mp4; codecs="avc1.640028"'))) {
    await page.locator('video').evaluate(v=>{v.preload='metadata';v.load();});
    await page.waitForFunction(()=>document.querySelector('video').duration>0);
    assert(Math.abs(await page.locator('video').evaluate(v=>v.duration)-seconds(112)) < .04);
  }
  const sounds = page.locator('[data-audio]');
  assert.equal(await sounds.count(),4);
  if (await page.locator('audio').evaluate(a=>a.canPlayType('audio/mp4; codecs="mp4a.40.2"'))) {
    for (const button of await sounds.all()) {
      await button.click();
      await page.waitForFunction(()=>document.querySelector('audio').currentTime>0);
      assert.equal(await page.locator('[data-audio][aria-pressed=true]').count(),1);
    }
  }
  await page.locator('.chapters button[data-try="#code"]').click();
  await page.locator('.try[href="#code"]').waitFor();
  assert(await page.locator('audio').evaluate(a=>a.paused));
  await page.locator('.try').click();
  assert(await page.locator('video').evaluate(v=>v.paused));
  await page.setViewportSize({width:375,height:720});
  await page.locator('.chapter-select select').selectOption(String(seconds(28)));
  await page.locator('.try[href*="#tut:drop"]').waitFor();
  await page.locator('video').evaluate(v=>v.pause());
  await page.locator('.find-toggle').click();
  assert.equal(await page.locator('.shortcuts a:visible').count(),9);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.shortcuts a:visible').count(),0);
  await page.locator('.switcher select').selectOption({index:4});
  assert.match(await page.locator('.tour-open').getAttribute('href'),/room\/trio-room/);
  await page.locator('.shot').click();
  await page.waitForSelector('dialog[open] .zoomed');
  assert(await page.locator('.zoom-pane').evaluate(e=>e.scrollWidth>e.clientWidth));
  await page.keyboard.press('Escape');
  assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await page.setViewportSize({width:1280,height:720});
  const racks = await page.locator('#rack-list a').evaluateAll(links=>links.map(a=>a.href));
  assert(racks.length && racks.every(h=>h.startsWith(locationOf('rack:'))));
  function locationOf(id) {return origin+'daw/#'+id;}
  const example = await page.locator('#rack-list summary .description').first().innerText();
  assert(example.length>10);
  const apps = await page.locator('.examples a').evaluateAll(links=>links.map(a=>a.href));
  assert.equal(new Set(apps).size,5);
  await page.locator('#speed').fill('122');
  const source = await page.locator('#spl').textContent();
  assert.match(source,/180, 122\)/);
  await page.locator('#code a[href*="room:script"]').click();
  await page.locator('.r-script textarea').click({timeout:60000});
  await page.keyboard.press('ControlOrMeta+a');
  await page.evaluate(text=>document.execCommand('insertText',false,text),source);
  await page.click('[data-k=script-run]');
  await page.waitForFunction(()=>window.S88.song.bpm===122);
  assert.equal(await page.locator('[data-k="spl.speed"]').getAttribute('aria-valuenow'),'122');
  await page.goto(origin+'find-app.html');
  assert.deepEqual(await page.locator('.result[href^="apps/"]').evaluateAll(as=>as.map(a=>a.href)),apps);
  for (const url of apps) {
    await page.goto(url);
    await page.locator('.ak-shell #play.pl-b svg').first().waitFor();
  }
  for (const url of pages) {
    await page.goto(url);
    assert.equal(await page.locator('.shortcuts a[aria-current=page]').evaluate(a=>a.href),url);
    assert(await page.locator('.result').evaluateAll((rows,base)=>rows.length>0 && rows.every(row=>
      row.querySelector('p')?.textContent.trim() && (row.href.startsWith(base+'daw/#') || row.href.startsWith(base+'apps/') || row.href.startsWith('https://github.com/aboard-io/stellate'))),origin),url);
    await page.locator('input').fill('zzzzzzzz');
    assert.equal(await page.locator('.result:visible').count(),0);
    await page.locator('.filters button').click();
    assert(await page.locator('.result:visible').count());
  }
  await page.goto(origin+'find-instrument.html');
  await page.evaluate(()=>scrollTo(0,2200));
  await page.locator('.filters input').fill('piano');
  assert(await page.evaluate(()=>document.querySelector('.result:not([hidden])').getBoundingClientRect().top>=document.querySelector('.filters').getBoundingClientRect().bottom-1));
  const piano = page.locator('[data-address="gm:acoustic-grand"]');
  const copy = await piano.locator('p').innerText();
  assert.equal(await piano.evaluate(a=>a.href),locationOf('gm:acoustic-grand'));
  await piano.click();
  await page.waitForFunction(()=>window.S88Surface?.whole,null,{timeout:60000});
  const row = page.locator('.finder [data-item="gm:acoustic-grand"]').first();
  await row.hover();
  await page.waitForFunction(copy=>document.querySelector('.hint.on')?.textContent.includes(copy),copy);
  assert.equal(await row.getAttribute('aria-description'),copy);
  const scope = await page.evaluate(async()=> (await navigator.serviceWorker.ready).scope);
  assert.equal(scope,origin+'daw/');
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForFunction(()=>window.S88Surface?.whole,null,{timeout:60000});
  await page.context().setOffline(false);
  await page.goto(origin);
  assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller),null);
  assert.deepEqual(errors,[]);
  console.log('Website directories, descriptions, studio deep link and offline scope OK');
} finally { await browser.close(); }
