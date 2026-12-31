// Choose a maqam before opening the theory library, then draw on its altered key.
import assert from 'node:assert/strict';
import {chromium, site} from './site.mjs';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({viewport:{width:1320,height:856}, reducedMotion:'reduce'});
  /** @type {string[]} */
  const errors = [];
  p.on('pageerror',(/** @type {Error} */ e)=>errors.push(e.message));
  p.setDefaultTimeout(10000);
  await p.goto(site+'#map');
  await p.waitForFunction(()=>Reflect.get(window,'S88Surface')?.whole);
  const t = await p.evaluate(async()=>{
    const C = Reflect.get(window, 'S88C'), S88 = Reflect.get(window, 'S88');
    /** @type {[string, object][]} */
    const setup = [['song.init',{}], ['scale.write',{text:'D Bayati'}],
      ['track.addPreset',{name:'Cello, model',kind:'patch'}]];
    for (const [id,args] of setup) {
      const r = await C.run(id,args);
      if(!r.ok) return r.why;
    }
    const t = S88.song.tracks.length-1;
    const cell = await C.run('cell.newNotes',{k:0,t,open:false,len:16,notes:[{n:62,s:0,l:2}]});
    return cell.ok ? t : cell.why;
  });
  assert.equal(typeof t, 'number', String(t));
  const trackIdx = Number(t);
  const fold = p.locator('[data-k="ne:pitches"]');
  await p.waitForFunction((/** @type {number} */ t)=>Reflect.get(window,'S88Surface').app.thing('t'+t+'.notes') != null,trackIdx);
  await p.evaluate((/** @type {number} */ t)=>Reflect.get(window,'S88Surface').app.run('place.open',{id:'t'+t+'.notes'}).ok,trackIdx);
  await fold.waitFor();
  assert.match(await fold.innerText(),/Bayati/i);
  assert.match(await p.locator('[data-k="key-menu"]').innerText(),/Bayati/i);
  const e = p.locator('.nekey[data-pitch="64"]');
  assert.match((await e.textContent()) ?? '',/E4.*−50¢/);
  await fold.click();
  await p.locator('[data-k="ne:pitches"][aria-pressed=true]').waitFor();
  assert.equal(await p.locator('.nekey[data-pitch="63"]').count(),0);
  await e.scrollIntoViewIfNeeded();
  const key = await e.boundingBox(), roll = await p.locator('.neg[data-k=roll]').boundingBox();
  assert.ok(key && roll);
  await p.mouse.click(roll.x+roll.width*.28,key.y+key.height/2);
  await p.waitForFunction(()=>Reflect.get(window,'S88').song.tracks.at(-1).patterns.some((/** @type {{ notes: { n: number }[] }} */ p)=>p.notes.some(n=>n.n===64)));
  assert.equal(await p.evaluate(()=>Reflect.get(window,'S88').song.tuning.scale[1]),150);
  await fold.click();
  await p.locator('.nekey[data-pitch="63"]').waitFor({state:'attached'});
  assert.deepEqual(errors,[]);
  console.log('Bayati at first use, tuned note entry and chromatic return OK');
} finally {await browser.close();}
