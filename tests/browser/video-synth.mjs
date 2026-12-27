import assert from 'node:assert/strict';
import {chromium,site} from './site.mjs';
import {held,whole} from './room.mjs';

const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try {
  for (const width of [1440,390]) {
    const phone=width===390;
    const page=await browser.newPage({viewport:{width,height:phone?844:900},hasTouch:phone,isMobile:phone});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(site+'#lab:table/in@drum-petals');
    await whole(page);
    const p=held(page,'lab:table');
    await p.ready();
    await p.waitForFunction(()=>S88App.tabletop()?.things.some(t=>t.kind==='videosynth'));
    await p.waitForFunction(()=>S88Table.page.room.state.guests.optics?.some(o=>
      o.kind==='monitor' && o.keep?.light?.some(v=>v>.01)));
    await p.evaluate(()=>S88Table.page.choose('g2'));
    const click=async selector=>phone?p.tap(selector):p.click(selector);
    await click('[data-k="video-panel"]');
    const dialog=p.locator('.vs-desk');
    assert.equal(await dialog.locator('canvas').count(),8);
    await p.waitForFunction(()=>{
      const c=document.querySelector('.vs-desk header canvas');
      return c?.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4!==3&&v>80);
    });
    const bad=await dialog.evaluate(box=>[...box.querySelectorAll('button,input,select,.rg')].filter(e=>{
      const r=e.getBoundingClientRect();
      return r.width<44 || r.height<44 || e.scrollWidth>e.clientWidth+1;
    }).map(e=>e.textContent));
    assert.deepEqual(bad,[]);
    const dial=dialog.locator('[data-k="RATE"]');
    const rate=()=>p.evaluate(()=>S88Tabletop.value(S88Tabletop.at(S88App.tabletop(),2),'RATE'));
    const before=await rate();
    await dial.press('ArrowRight');
    assert.ok(await rate()>before);
    await dial.press('Control+z');
    assert.equal(await rate(),before);
    await click('[data-send="In"]');
    await click('[data-socket="Scan"]');
    assert.equal(await p.evaluate(()=>S88VideoPatch.find(S88.song,2).video.wire.Scan),'In');
    assert.ok(await dialog.locator('header canvas').evaluate(e=>{
      const r=e.getBoundingClientRect();
      return r.x>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight;
    }));
    await dialog.getByText('Pictures',{exact:true}).click();
    await dialog.getByText('Iris',{exact:true}).click();
    await dialog.getByText('Close',{exact:true}).click();
    await p.evaluate(()=>S88Table.page.choose('g3'));
    await click('[data-k="video-panel"]');
    await dialog.locator('[data-k="HOLD"]').press('End');
    assert.equal(await p.evaluate(()=>S88VideoPatch.find(S88.song,3).set.HOLD),100);
    await page.close();
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
