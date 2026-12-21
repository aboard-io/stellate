// Learn has its own document. Check the room, genre handoff and return path.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const browser=await chromium.launch();
let p;
try{
  p=await browser.newPage({viewport:{width:1320,height:850}});
  p.setDefaultTimeout(15000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(studio());
  const learn=p.locator('.learn-open'),panel=p.locator('.learn-panel');
  const song=()=>p.evaluate(()=>JSON.stringify(S88.song));
  await learn.waitFor();
  const original=await song();
  await learn.click();
  await panel.locator('[data-lesson="room-fux"]').click();
  const frame=panel.frameLocator('iframe');
  await frame.locator('canvas').waitFor();
  await p.frames().at(-1).waitForFunction(()=>window.S88State?.U?.room?.id==='fux',null,{timeout:60000});
  await frame.locator('output').waitFor({state:'detached'});
  await panel.locator('[data-back]').click();
  await panel.locator('[data-close]').click();
  await panel.waitFor({state:'detached'});
  assert.equal(await song(),original);
  // Keep the real lesson and its checks. Substitute an empty band for playback.
  await p.route('**/os/app/rooms.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      window.S88App.bandMake=async()=>{
        const s=structuredClone(S88.song);
        for(const t of s.tracks)for(const pattern of t.patterns)pattern.notes=[];
        return s;
      };`});
  });
  await p.locator('.energy-open').click();
  await p.getByLabel('Composer genre').selectOption('HOUSE');
  const canvas=p.locator('.energy-editor canvas');
  await canvas.press('ArrowUp');
  const before=await canvas.evaluate(c=>c.toDataURL());
  await p.locator('[data-coach]').click();
  await frame.locator('canvas').waitFor();
  await frame.locator('output').waitFor({state:'detached'});
  await p.frames().at(-1).waitForFunction(()=>window.S88State?.U?.room?.id==='genres',null,{timeout:60000});
  assert.deepEqual(await p.frames().at(-1).evaluate(()=>[S88State.U.room.id,S88State.U.room.genre]),['genres','HOUSE']);
  await panel.locator('[data-close]').click();
  await panel.waitFor({state:'detached'});
  assert.equal(await canvas.evaluate(c=>c.toDataURL()),before);
  await p.locator('.energy-editor [data-cancel]').click();
  assert.equal(await song(),original);
  for(const width of [925,740,410,390,375,366,360,320]){
    await p.setViewportSize({width,height:800});
    await p.waitForFunction(w=>innerWidth===w&&document.querySelector('.ds-console')?.classList.contains('pocket-top')===(w<=720),width);
    const toolbar=p.locator('.ds-console');
    console.log(width,await toolbar.evaluate(el=>[el.scrollWidth,el.clientWidth]));
    assert.ok(await toolbar.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await learn.click();
    await panel.locator('[data-close]').click();
  }
  assert.deepEqual(errors,[]);
}finally{await p?.unrouteAll({behavior:"ignoreErrors"});await browser.close();}
