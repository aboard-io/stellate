// The song overview (#/overview): every track one line on one screen, a press goes to the place, Enter opens its notes,
// and more tracks than a song may have today still fit.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const b=await chromium.launch();
try {
  const p=await b.newPage({viewport:{width:1280,height:900}}), errors=[]; p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(20000);
  const hash=()=>p.evaluate(()=>location.hash);
  await p.goto(studio('index.html')+'#/'); await p.waitForFunction(()=>window.S88SplHome?.ui.ready); await p.waitForTimeout(1200);
  await p.keyboard.press('o'); await p.waitForSelector('.k-ov-cell'); assert.match(await hash(),/^#\/overview/);
  const n=await p.evaluate(()=>[window.S88.song.tracks.length,document.querySelectorAll('.k-ov-row:not(.k-ov-video)').length]); assert.equal(n[0],n[1]);
  await p.locator('.k-ov-cell[data-key="7:2"]').click(); await p.waitForFunction(()=>location.hash==='#/?section=8&track=3');
  await p.waitForTimeout(500); const c=await p.locator('.track-cell[data-sec="7"][data-track="2"]').boundingBox(); assert(c.x>=0&&c.x<1280&&c.y>0&&c.y<900,'the place is on the screen');
  await p.keyboard.press('o'); await p.waitForSelector('.k-ov-cell'); await p.locator('.k-ov-cell[data-key="7:2"]').focus();
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown'); assert.equal(await p.evaluate(()=>document.activeElement.dataset.key),'8:3');
  await p.keyboard.press('Enter'); await p.waitForFunction(()=>/over=notes\/9\/4/.test(location.hash));
  await p.keyboard.press('Escape'); await p.waitForFunction(()=>document.activeElement?.dataset?.key==='8:3');
  await p.keyboard.press('Escape'); await p.waitForFunction(()=>!/overview/.test(location.hash));
  await p.keyboard.press('o'); await p.waitForSelector('.k-ov-cell');
  const few=await p.evaluate(()=>{const s=structuredClone(window.S88.song);while(s.tracks.length<24)s.tracks.push(structuredClone(s.tracks[s.tracks.length%8]));s.scenes.forEach(x=>{while(x.pats.length<24)x.pats.push(x.pats[x.pats.length%8]);});const O=window.S88Overview,t=performance.now();O.busy(s);window.S88.song=s;return performance.now()-t;});
  await p.waitForFunction(()=>document.querySelectorAll('.k-ov-row:not(.k-ov-video)').length===24);
  const fit=await p.evaluate(()=>{const e=document.querySelector('.k-ov');return e.scrollHeight-e.clientHeight;}); assert(fit<=30,'24 tracks on one screen, over by '+fit);
  assert(few<120,'reading 24 tracks took '+few+' ms');
  assert.deepEqual(errors,[]); console.log('ok   overview');
} finally { await b.close(); }
