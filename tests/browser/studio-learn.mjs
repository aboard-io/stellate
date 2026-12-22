// Learn inside the Studio: every lesson opens, draws itself and the song is left alone.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1320,height:850}}), errors=[];
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(studio());
  await page.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:60000});
  const song=()=>page.evaluate(()=>JSON.stringify(S88.song)), original=await song();
  await page.locator('button[title^="Songs, sounds, rooms"]').click();
  await page.locator('[data-sys-cat="learn"]').click();
  const lessons=await page.locator('.sys-mod-row').evaluateAll(rows=>rows.map(r=>r.dataset.sysUid).filter(u=>!u.startsWith('doc:'))); // (docs.mjs opens the documents)
  assert(lessons.length>=10,'the lessons are listed');
  for (const uid of lessons) {
    if (uid==='learn:cof') continue; // (it opens the chord editor, tests/daw)
    if (uid.startsWith('tut:')) continue; // (a card under the timeline: tests/browser/tutorials.mjs)
    await page.locator('[data-sys-uid="'+uid+'"]').click();
    await page.locator('[data-sys-act="run"]').click();
    const host=page.locator('#sys-modules-app-host,.sys-tut-wrap,.sys-ear-wrap').first();
    await host.waitFor().catch(()=>assert.fail(uid+' did not open'));
    await page.waitForFunction(()=>{
      const el=document.querySelector('#sys-modules-app-host,.sys-tut-wrap,.sys-ear-wrap');
      return el&&!/^\s*Loading/.test(el.textContent)&&el.querySelector('button')&&el.textContent.trim().length>20;
    },null,{timeout:10000}).catch(()=>assert.fail(uid+' drew nothing'));
    await page.locator('[data-sys-ws="back"]').click();
    await page.locator('.sys-mod-row').first().waitFor();
  }
  assert.equal(await song(),original);
  assert.deepEqual(errors,[]);
  console.log('studio-learn: ok');
} finally { await browser.close(); }
