// The deployed Studio (tools/build_pwa.mjs): installable, whole offline, its draft kept, its lessons too; and an open
// page says so when a newer release has taken over.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium, root, serve} from './site.mjs';

const sw=readFileSync(root+'build/pages/sw.js','utf8'), version=/VERSION = '(\w+)'/.exec(sw)[1];
let newer=false; // (then the server has the next release's worker)
const site=await serve(root+'build/pages',(path,data)=>newer&&/sw\.js$/.test(path)?Buffer.from(sw.replaceAll(version,'2222222222222222')):data);

const browser=await chromium.launch();
try {
  const context=await browser.newContext({viewport:{width:1320,height:850}});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const up=()=>page.waitForFunction(()=>window.S88SplHome?.ui.ready&&document.querySelector('.row-track'),null,{timeout:60000});
  await page.goto(site);
  await up();
  const manifest=await page.evaluate(async()=>{
    const link=document.querySelector('link[rel=manifest]'), m=await (await fetch(link.href)).json();
    return {start:new URL(m.start_url,link.href).href, icons:await Promise.all(m.icons.map(async i=>(await fetch(new URL(i.src,link.href))).ok))};
  });
  assert.equal(manifest.start,site);
  assert(manifest.icons.length && manifest.icons.every(Boolean));
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js?editor=1'),null,{timeout:90000});
  await page.locator('button[title^="Add section"]').first().click();
  await page.waitForTimeout(1500); // (the draft is written a moment after an edit)
  const scenes=await page.evaluate(()=>S88.song.sections.length);

  // no network: the page, its sound banks, the draft, a lesson
  await context.setOffline(true);
  await page.reload();
  await up();
  assert.equal(await page.evaluate(()=>S88.song.sections.length),scenes);
  assert.equal(await page.evaluate(async()=>{await S88Web.banks();return (await S88.tableBytes()).byteLength>0;}),true);
  assert.equal(await page.evaluate(async()=>(await (await fetch('cards/vox-ml.bin')).arrayBuffer()).byteLength),3594316,'the big voice model is there offline');
  await page.locator('button[title^="Songs, sounds, rooms"]').click();
  await page.locator('[data-sys-cat="learn"]').click();
  await page.locator('[data-sys-uid="course:counterpoint"]').click();
  await page.locator('[data-sys-act="run"]').click();
  await page.waitForFunction(()=>{const el=document.querySelector('#sys-modules-app-host');return el?.querySelector('button')&&!/^\s*Loading/.test(el.textContent);},null,{timeout:20000});
  // the other pages have names of their own: the worker must not answer them with the Studio
  for (const [name,title] of [['components.html',/Component/],['script.html?sound',/Song scripts/]]) {
    const other=await context.newPage();
    await other.goto(site+name);
    assert.match(await other.title(),title);
    assert.equal(await other.locator('script',{hasText:'spl-ui.js'}).count(),0,name+' is its own page');
    await other.close();
  }

  // a newer release takes over behind the open page
  await context.setOffline(false);
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.build),version);
  newer=true;
  await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
  await page.waitForFunction(()=>/Update ready/.test(document.title),null,{timeout:60000});
  assert.deepEqual(errors,[]);
  console.log('The Studio installs, opens offline with its draft and lessons, and says when an update is ready', site);
} finally { await browser.close(); }
