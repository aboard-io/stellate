// Run against the combined static artifact. The offline worker may own only /daw/.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium,root,serve} from './site.mjs';

const origin = await serve(join(root,'dist/website'));
const browser = await chromium.launch({args:['--mute-audio']});
try {
  /** @type {import("playwright-core").Page} */
  const page = await browser.newPage({reducedMotion:'reduce'});
  /** @type {string[]} */
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);
  const pages = await page.locator('#find a').evaluateAll(links=>links.map(a=>a instanceof HTMLAnchorElement ? a.href : ""));
  assert.equal(pages.length,9);
  assert.match(await page.locator('h1').innerText(), /Play a\s+round\./);
  assert.deepEqual(await page.locator('.shortcuts .pl-b').evaluateAll(as=>as.map(a=>a instanceof HTMLAnchorElement ? a.href : "").sort()),[...pages].sort());
  await page.evaluate(()=>window.scrollTo({top:600,behavior:'instant'}));
  assert.equal((await page.locator('.mast').boundingBox())?.y,0);
  const cues = await page.locator('.chapters button').evaluateAll(bs=>bs.map(b=>Number(b.getAttribute('data-time') ?? undefined)));
  assert.equal(cues[0],0);
  assert(cues.length>1 && cues.slice(1).every((time,i)=>time>(cues[i] ?? NaN)));
  if (await page.locator('video').evaluate(v=>v instanceof HTMLVideoElement && v.canPlayType('video/mp4; codecs="avc1.640028"'))) {
    await page.locator('video').evaluate(v=>{if (!(v instanceof HTMLVideoElement)) throw Error('Missing video');v.preload='metadata';v.load();});
    await page.waitForFunction(()=>(document.querySelector('video')?.duration ?? 0)>0);
    assert((cues.at(-1) ?? NaN)<await page.locator('video').evaluate(v=>v instanceof HTMLVideoElement ? v.duration : NaN));
  }
  const racks = await page.locator('#rack-list a').evaluateAll(links=>links.map(a=>a instanceof HTMLAnchorElement ? a.href : ""));
  assert(racks.length && racks.every(h=>h.startsWith(locationOf('rack:'))));
  /** @param {string} id */
  function locationOf(id) {return origin+'daw/#'+id;}
  const example = await page.locator('#rack-list summary .description').first().innerText();
  assert(example.length>10);
  for (const url of pages) {
    await page.goto(url);
    assert.equal(await page.locator('.shortcuts a[aria-current=page]').evaluate(a=>a instanceof HTMLAnchorElement ? a.href : ""),url);
    assert(await page.locator('.result').evaluateAll((rows,base)=>rows.length>0 && rows.every(row=>row instanceof HTMLAnchorElement &&
      row.querySelector('p')?.textContent.trim() && (row.href.startsWith(base+'daw/#') || row.href.startsWith('https://github.com/aboard-io/stellate'))),origin),url);
    await page.locator('input').fill('zzzzzzzz');
    assert.equal(await page.locator('.result:visible').count(),0);
    await page.locator('.filters button').click();
    assert(await page.locator('.result:visible').count());
  }
  await page.goto(origin+'find-instrument.html');
  const piano = page.locator('[data-address="gm:acoustic-grand"]');
  const copy = await piano.locator('p').innerText();
  assert.equal(await piano.evaluate(a=>a instanceof HTMLAnchorElement ? a.href : ""),locationOf('gm:acoustic-grand'));
  function studioReady() {
    const surface = 'S88Surface' in window && window.S88Surface;
    return surface && typeof surface === 'object' && 'whole' in surface && surface.whole;
  }
  await piano.click();
  await page.waitForFunction(studioReady,null,{timeout:60000});
  const row = page.locator('.finder [data-item="gm:acoustic-grand"]').first();
  await row.hover();
  await page.waitForFunction(copy=>document.querySelector('.hint.on')?.textContent.includes(copy),copy);
  assert.equal(await row.getAttribute('aria-description'),copy);
  const scope = await page.evaluate(async()=> (await navigator.serviceWorker.ready).scope);
  assert.equal(scope,origin+'daw/');
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForFunction(studioReady,null,{timeout:60000});
  await page.context().setOffline(false);
  await page.goto(origin);
  assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller),null);
  assert.deepEqual(errors,[]);
  console.log('Website directories, descriptions, studio deep link and offline scope OK');
} finally { await browser.close(); }
