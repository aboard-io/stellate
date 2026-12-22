// Every place in the Studio has an address: opening it, reloading it, and Back and Forward all go there; and the
// System Browser shows SPL and reports no mistakes in what ships.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const home=studio('index.html');
const browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:1280,height:900}}), errors=[];
  p.on('pageerror',e=>errors.push(e.message)); p.on('console',m=>{ if(m.type()==='error'&&/render/i.test(m.text())) errors.push(m.text().split('\n')[0]); });
  p.setDefaultTimeout(20000);
  const hash=()=>p.evaluate(()=>location.hash), settle=()=>p.waitForTimeout(500);
  const open=async h=>{ await p.goto('about:blank'); await p.goto(home+h); await p.waitForSelector('.raw-topbar, header'); await p.waitForFunction(()=>window.S88Routes&&location.hash.startsWith('#/')||location.hash===''); await settle(); };

  // each address, opened from nothing, is where the page is and stays
  const moved=[];
  for (const h of ['#/track/2','#/row/buses','#/video/2','#/video/2/change','#/video/1/thing/3','#/score?section=2&track=3','#/?view=sound','#/?rows=2.ops,3.sound','#/rack','#/components',
    '#/modules/songs/song:river','#/modules/manual','#/open/room/acid-line','#/open/lab/gravity','#/open/tutorial/acid',
    '#/source/effects/fuzz-2x/effect:FUZZ+2X','#/source/ui/ui-prim','#/source/ui/ui-prim/def:p_btn',
    '#/?over=scope','#/?over=cpu','#/?over=tuning','#/?over=floppy','#/?over=machine','#/?over=style','#/?over=meter','#/?over=voices','#/?over=perform/looper',
    '#/?section=5&over=chords/5/1','#/?section=5&over=notes/5/1/1','#/?over=transforms/1/2/lanes','#/track/2?over=scope']) {
    await open(h);
    const got=await hash();
    if (got!==h&&!(h==='#/modules/manual'&&got.startsWith(h+'/'))) moved.push(h+' became '+got);
    }
  assert.deepEqual(moved,[]);
  // addresses from before still arrive, at the names things have now
  for (const [was,now] of [['#/modules/songs/song:river.json','#/modules/songs/song:river'],['#/source/micro/fuzz-2x','#/source/effects/fuzz-2x'],['#/source/repertoire/maple-leaf-rag','#/source/repertoire/joplin-maple-leaf-rag']]) {
    await open(was); assert((await hash()).startsWith(now),was+' became '+await hash());
  }
  // moving about writes the address, and Back and Forward follow it
  await open('#/');
  await p.evaluate(()=>{window.kept=1;});
  for (const h of ['#/score','#/modules/racks','#/track/2']) { await p.evaluate(x=>{location.hash=x;},h); await p.waitForTimeout(900); }
  await p.goBack(); await settle(); assert((await hash()).startsWith('#/modules/racks'),await hash()); assert(await p.locator('.sys-mod-wrap').isVisible());
  await p.goBack(); await settle(); assert.equal(await hash(),'#/score');
  await p.goForward(); await settle(); assert((await hash()).startsWith('#/modules/racks'));
  assert.equal(await p.evaluate(()=>window.kept),1,'all of it without loading the page again');
  await p.locator('.sys-mod-row').nth(2).click(); await settle();
  assert((await hash()).split('/').length===4,'a click on a module: '+await hash());

  // STELLATE RACK is a program, so its source is not offered as SPL
  await open('#/modules/racks/sys:eurorack');
  assert.equal(await p.locator('[data-sys-act="spl"]').count(),0);

  // what ships is shown without a mistake marked in it
  const all=await p.evaluate(()=>Promise.all(['library-index.json','spl/scripts.json'].map(f=>fetch(f).then(r=>r.json()))).then(([x,s])=>[...['effects','examples','lessons','mangles','clip-mangles','panels'].flatMap(k=>s[k].map(i=>k+'/'+i.id)),...x.studios.slice(0,8).map(i=>'studios/'+i.id),...x.tutorials.map(i=>'tutorials/'+i.id)]));
  const wrong=[];
  for (const id of all) {
    await p.evaluate(x=>{location.hash='#/source/'+x;},id);
    await p.waitForFunction(()=>!/^# Loading/.test(document.getElementById('wb-code-area')?.value||'# Loading'));
    await p.waitForTimeout(120);
    const bar=await p.locator('#wb-parse-bar').innerText();
    if (/error|expected|missing|HTTP|has no/i.test(bar)||!(await p.locator('#wb-code-area').inputValue())) wrong.push(id+': '+bar.replace(/\s+/g,' ').slice(0,90));
  }
  assert.deepEqual(wrong,[]);
  assert.deepEqual(errors,[]);
  console.log('ok   links, '+all.length+' sources');
} finally { await browser.close(); }
