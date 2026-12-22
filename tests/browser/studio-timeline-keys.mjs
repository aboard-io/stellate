// The timeline by keyboard: one stop for the ruler, one for the sections, one for the clips, and the arrows inside each.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1280,height:900}}), errors=[];
  page.setDefaultTimeout(15000); page.on('pageerror',e=>errors.push(e.message));
  await page.goto(studio()); await page.waitForFunction(()=>window.S88SplHome?.ui.ready&&document.querySelector('.track-cell[role=button]'),null,{timeout:60000});
  const here=()=>page.evaluate(()=>{const e=document.activeElement;return {c:e.classList[0],sec:e.dataset.sec,track:e.dataset.track,name:e.getAttribute('aria-label'),now:e.getAttribute('aria-valuenow')};});
  const stops=await page.evaluate(()=>['.track-cell','.scene-block','.ruler-bars'].map(c=>document.querySelectorAll('.raw-home-timeline '+c+'[tabindex="0"]').length));
  assert.deepEqual(stops,[1,1,1],'one stop each');

  await page.locator('.ruler-bars').focus();
  const now=Number((await here()).now);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Shift+ArrowRight');
  assert.equal(Number((await here()).now),now+5,'a bar, then four');
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>Math.floor(S88SplHome.barNow)),now+4,'the playhead went there');
  await page.keyboard.press('Home'); assert.equal((await here()).now,'1');

  await page.locator('.scene-block[tabindex="0"]').focus(); await page.keyboard.press('ArrowRight');
  assert.equal((await here()).sec,'1'); assert.match((await here()).name,/^Section 2 .*4 bars/);
  const bars=()=>page.evaluate(()=>S88.song.arrangement[1].bars??S88.song.arrangement[1].len);
  const was=await bars(); await page.keyboard.press('+'); await page.waitForTimeout(300);
  assert.equal(await bars(),was+1,'+ makes the section a bar longer');

  await page.locator('.track-cell[tabindex="0"]').focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  assert.deepEqual([(await here()).track,(await here()).sec],['1','2']); assert.match((await here()).name,/^BASS, .*: RIFF/i);
  await page.waitForTimeout(400); assert.equal((await here()).c,'track-cell','the focus stays through a render');
  await page.keyboard.press('Enter'); await page.waitForFunction(()=>S88SplHome.ui.editor,null,{timeout:8000});
  assert.deepEqual(errors,[]); console.log('studio-timeline-keys: ok');
} finally { await browser.close(); }
