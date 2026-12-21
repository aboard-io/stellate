// The deployed Studio (tools/build_pwa.mjs): installable, whole offline, its draft kept, its Learn frame too; and an open
// page says so when a newer release has taken over.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium, site, studio} from './site.mjs';

const browser=await chromium.launch();
try {
  const context=await browser.newContext({viewport:{width:1320,height:850}});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const up=()=>page.waitForFunction(()=>window.S88SplHome?.ui.ready&&document.querySelector('.row-track'),null,{timeout:60000});
  await page.goto(studio());
  await up();
  const manifest=await page.evaluate(async()=>{
    const link=document.querySelector('link[rel=manifest]'), m=await (await fetch(link.href)).json();
    return {start:new URL(m.start_url,link.href).href, icons:await Promise.all(m.icons.map(async i=>(await fetch(new URL(i.src,link.href))).ok))};
  });
  assert.equal(manifest.start,studio());
  assert(manifest.icons.length && manifest.icons.every(Boolean));
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js?editor=1'),null,{timeout:90000});
  await page.getByRole('button',{name:'Insert Scene',exact:true}).first().click();
  await page.waitForTimeout(1500); // (the draft is written a moment after an edit)
  const scenes=await page.evaluate(()=>S88.song.sections.length);

  // no network: the page, its sound banks, the draft, a lesson
  await context.setOffline(true);
  await page.reload();
  await up();
  assert.equal(await page.evaluate(()=>S88.song.sections.length),scenes);
  assert.equal(await page.evaluate(async()=>{await S88Web.banks();return (await S88.tableBytes()).byteLength>0;}),true);
  await page.locator('.learn-open').click();
  await page.locator('.learn-panel [data-lesson="room-fux"]').click();
  await page.waitForFunction(()=>[...document.querySelectorAll('.learn-panel iframe')].some(f=>f.contentWindow.S88State?.U?.room?.id==='fux'),null,{timeout:60000});

  // a newer release takes over behind the open page
  await context.setOffline(false);
  const sw=readFileSync(new URL('../../build/pages/sw.js',import.meta.url),'utf8');
  await page.locator('.learn-panel [data-back]').click();
  await page.locator('.learn-panel [data-close]').click();
  const build=await page.evaluate(()=>document.documentElement.dataset.build);
  assert(sw.includes(build));
  await context.route('**/sw.js*',route=>route.fulfill({contentType:'text/javascript',body:sw.replaceAll(build,'2222222222222222')}));
  await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
  await page.waitForFunction(()=>/Update ready/.test(document.title),null,{timeout:60000});
  assert.deepEqual(errors,[]);
  console.log('The Studio installs, opens offline with its draft and lessons, and says when an update is ready', site);
} finally { await browser.close(); }
