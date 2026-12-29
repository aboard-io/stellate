// The deployed page (tools/build.mjs web), what pwa-home.mjs does not ask: its manifest and icons, and offline the sound banks, the
// big voice model, a studio, a rack and a lab, and the other pages under their own names; and an update is said.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium, root, serve} from './site.mjs';

const sw=readFileSync(root+'dist/web/sw.js','utf8'), version=/VERSION = '(\w+)'/.exec(sw)[1];
let newer=false; // (then the server has the next release's worker)
const site=await serve(root+'dist/web',(path,data)=>newer&&/sw\.js$|build\.txt$/.test(path)?Buffer.from(data.toString().replaceAll(version,'2222222222222222')):data);

const browser=await chromium.launch();
try {
  const context=await browser.newContext({viewport:{width:1320,height:850}});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const up=()=>page.waitForFunction(()=>window.S88Surface?.whole,null,{timeout:60000});
  await page.goto(site);
  await up();
  const manifest=await page.evaluate(async()=>{
    const link=document.querySelector('link[rel=manifest]'), m=await (await fetch(link.href)).json();
    return {start:new URL(m.start_url,link.href).href, icons:await Promise.all(m.icons.map(async i=>(await fetch(new URL(i.src,link.href))).ok))};
  });
  assert.equal(manifest.start,site);
  assert(manifest.icons.length && manifest.icons.every(Boolean));
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js?editor=1'),null,{timeout:90000});
  const cold=await page.evaluate(async()=> (await (await caches.open('s88-'+document.documentElement.dataset.build)).keys()).map(r=>new URL(r.url).pathname));
  assert.ok(cold.length && !cold.some(/** @param {string} f */ f=>/\/cards\/(neural9-|vox-ml)/.test(f)), 'no unused neural card on startup');
  // Use a voice while online, then check its bytes again offline.
  assert.equal(await page.evaluate(async()=>(await (await fetch('cards/vox-ml.bin')).arrayBuffer()).byteLength),3594316);
  await page.evaluate(()=>window.S88C.exec('section.copy',{k:0}));
  await page.waitForTimeout(1500); // (the draft is written a moment after an edit)
  const scenes=await page.evaluate(()=>S88.song.sections.length);

  // no network: the page, its sound banks, the draft, three rooms
  await context.setOffline(true);
  await page.reload();
  await up();
  assert.equal(await page.evaluate(()=>S88.song.sections.length),scenes);
  assert.equal(await page.evaluate(async()=>{await S88Web.banks();return (await (await (await S88.bank('tables')).whole()).blob.slice(-4).arrayBuffer()).byteLength===4;}),true);
  assert.equal(await page.evaluate(async()=>(await (await fetch('cards/vox-ml.bin')).arrayBuffer()).byteLength),3594316,'the big voice model is there offline');
  for (const [id,sign] of [['studio:harmony-lab','.sr-sdk-panel'],['rack:cabinet-15','.rk-mod'],['lab:life','.lf-board']]) { await page.evaluate(i=>S88Surface.page.enter(i),id); await page.frameLocator('.room iframe').locator(sign).first().waitFor({timeout:40000}).catch(e=>{ throw new Error(id+' offline: '+e.message); }); await page.evaluate(()=>S88Surface.page.leave()); await page.waitForTimeout(500); }
  // the other pages have names of their own: the worker must not answer them with this one
  for (const [name,title] of [['script.html?sound',/Song scripts/]]) {
    const other=await context.newPage();
    await other.goto(site+name);
    assert.match(await other.title(),title);
    await other.close();
  }

  // a newer release takes over behind the open page
  await context.setOffline(false);
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.build),version);
  newer=true;
  await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
  await page.waitForFunction(()=>/Update ready/.test(document.title),null,{timeout:60000});
  assert.deepEqual(errors,[]);
  console.log('The page has its manifest, its sounds, rooms and the other pages offline, and says when an update is ready');
} finally { await browser.close(); }
