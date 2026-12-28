// Route through the same named Room as the library. Pan must win over the
// playable bars only when requested, including when the entire view is keys.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const errors = [];
  for (const width of [970,390]) {
    const phone = width < 600, height = phone ? 844 : 620;
    const p = await room(browser,'room/marimba-clay',{errors,viewport:{width,height},hasTouch:phone,reducedMotion:'reduce'});
    await p.waitForFunction(()=>S88App.tabletop()?.things.some(t=>t.kind==='marimba') && S88Table.page.room.state.view.lens>1);
    const button = id => p.locator('[data-hud="'+id+'"]');
    const press = id => phone ? button(id).tap() : button(id).click();
    const rect = () => p.evaluate(()=>S88Table.page.room.projectBox(0));
    const snapshot = () => p.evaluate(()=>JSON.stringify(S88App.tabletop()));
    const initial = await snapshot(), box = await rect();
    assert(box.minX>0 && box.minY>0 && box.maxX<width && box.maxY<height);
    await press('minus');
    await p.waitForFunction(w=>S88Table.page.room.projectBox(0).w<w*.93,box.w);
    await press('overview');
    await p.waitForFunction(w=>Math.abs(S88Table.page.room.projectBox(0).w-w)<2,box.w);
    await p.evaluate(()=>{
      window.strikes=[];
      S88.liveNoteOn=(_track,n)=>window.strikes.push(n);
    });
    const spot = () => p.place(()=>{
      const {stand,room}=S88Table.page;
      const [x,y]=room.at(stand.spot(0,stand.look('marimba').spot('key',60)));
      return [x,y];
    });
    await press('pan');
    const [x,y]=await spot();
    await p.mouse.move(x,y); await p.mouse.down();
    await p.mouse.move(x+42,y,{steps:3}); await p.mouse.up();
    await p.waitForFunction(left=>S88Table.page.room.projectBox(0).minX>left+10,box.minX);
    assert.deepEqual(await p.evaluate(()=>window.strikes),[]);
    assert.equal(await snapshot(),initial);
    await press('pan');
    const where=await spot();
    if (phone) await p.touchscreen.tap(...where); else await p.mouse.click(...where);
    assert.deepEqual(await p.evaluate(()=>window.strikes),[60]);
    console.log('Marimba navigation and playing OK',width);
    await p.page.close();
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
