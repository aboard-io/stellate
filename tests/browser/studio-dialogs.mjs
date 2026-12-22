// The Studio's smaller dialogs: each opens at its address with the focus in it, keeps its controls on a phone's screen
// and closes on Escape; and what is chosen in them reaches the song and is drawn back.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
try {
  const context=await browser.newContext({viewport:{width:390,height:844},permissions:['microphone']}), p=await context.newPage(), errors=[];
  p.on('pageerror',e=>errors.push(e.message)); p.on('console',m=>{if(m.type()==='error'&&/render/i.test(m.text()))errors.push(m.text().split('\n')[0]);});
  p.setDefaultTimeout(20000);
  const dialog=p.locator('.raw-modal.dg');
  const open=async at=>{await p.goto('about:blank');await p.goto(studio('#/?over='+at));await dialog.waitFor();await p.waitForTimeout(400);};
  for(const at of ['meter','tuning','scope','style','cpu','machine','floppy','perform/looper','perform/dj','perform/zones']) {
    await open(at);
    assert(await dialog.evaluate(d=>d.contains(document.activeElement)),at+': the focus goes in');
    const off=await dialog.evaluate(d=>[...d.querySelectorAll('button,a,input,textarea,summary,[role=slider],canvas')].filter(e=>e.getClientRects().length&&!e.closest('.dg-degs')).filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth+1;}).map(e=>e.getAttribute('aria-label')||e.textContent));
    assert.deepEqual(off,[],at+': nothing off the screen');
    await p.keyboard.press('Escape'); await dialog.waitFor({state:'detached'});
    assert(!/over=/.test(await p.evaluate(()=>location.hash)),at+': its address goes too');
  }
  await p.setViewportSize({width:1280,height:800});
  const song=f=>p.evaluate(f), picked=name=>dialog.getByRole('button',{name});

  await open('meter'); await p.locator('.dg-tile',{hasText:'7/8'}).click(); await p.waitForFunction(()=>document.querySelectorAll('.dg-beat').length===7);
  await open('tuning'); await p.locator('.dg-tile',{hasText:'19 EQUAL'}).click(); await p.waitForFunction(()=>document.querySelectorAll('.dg-deg').length===20);
  assert.equal(await song(()=>S88.song.tuning.scale.length),19);

  await open('machine'); await picked(/Add a bus/).click(); await p.locator('.dg-route-cell').nth(1).click();
  await p.waitForFunction(()=>S88.song.tracks[0].out===1&&document.querySelectorAll('.dg-route-cell')[1].getAttribute('aria-checked')==='true');
  await picked(/Run send A later/).click(); await p.waitForFunction(()=>document.querySelector('.dg-chain-n').textContent==='B');

  await open('perform/zones'); await picked(/Give some keys/).click(); await p.locator('.dg-zone .p-slider').first().focus();
  await p.keyboard.press('ArrowRight'); await p.waitForFunction(()=>S88.song.zones?.[0].lo>0);
  assert.match(await p.locator('.dg-zone .p-slider').first().getAttribute('aria-valuetext'),/^C#-1$/);

  await open('perform/looper'); const main=p.locator('.dg-big'), state=s=>p.waitForFunction(s=>S88.looper.loops[S88.looper.sel].state===s,s);
  await main.click(); await state('REC'); await p.waitForTimeout(700); await main.click(); await state('PLAY');
  await p.locator('.dg-pair .p-slider').first().focus(); await p.keyboard.press('ArrowLeft'); await p.waitForFunction(()=>S88.looper.loops[S88.looper.sel].level<100);
  await main.click(); await state('DUB');
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
console.log('studio dialogs: ok');
