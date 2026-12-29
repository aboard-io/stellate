import assert from 'node:assert/strict';
import {chromium,home} from './site.mjs';
const browser=await chromium.launch(), errors=[];
try {
  for (const width of [1366,390]) {
    const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<500});
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,480));});
    p.setDefaultTimeout(6000);
    await p.goto(home());
    await p.waitForFunction(()=>window.S88Surface?.whole && !!window.S88Web,null,{timeout:35000});
    const t=await p.evaluate(()=>{
      const g=S88Surface.page.g, t=S88.song.tracks.findIndex(tr=>tr.mode===0);
      S88C.exec('grid.load',{t,data:'{"inserts":[],"joins":[]}'});
      Object.assign(g.U,{t,tab:'effects',shut:false});
      g.paint();
      return t;
    });
    const board=p.locator('.lg-board:visible').first();
    const shot=async name=>p.screenshot({path:'build/'+name+width+'.png'});
    try {
      await board.waitFor();
      assert.equal(await board.locator('.lg-cell').count(),15);
      const cell=i=>board.locator('[data-cell="'+i+'"]');
      for(const [i,type] of [[0,'FILTERLAB'],[1,'VERBLAB'],[6,'DELAYLAB']]) {
        await cell(i).click();
        await p.locator('.lg-choose [data-lab="'+type+'"]').click();
      }
      await p.waitForTimeout(450);
      await shot('grid');
      await board.screenshot({path:'build/board'+width+'.png'});
      const size=await board.evaluate(e=>[e.clientWidth,e.scrollWidth,e.querySelector('.lg-field').getBoundingClientRect().height]);
      console.log(width,size);
      assert.ok(size[1]<=size[0]+1);
      const seams=board.locator('.lg-seam');
      assert.equal(await seams.count(),3);
      await seams.last().click();
      await p.locator('.lg-way').click();
      await p.locator('[data-kind=all]').click();
      assert.ok(await p.evaluate(t=>S88.song.tracks[t].joins.some(j=>j.from===6&&j.to===1),t));
      await seams.first().click();
      await shot('join');
      await p.locator('[data-kind=lows]').click();
      await cell(6).locator('.lg-open').click();
      await p.locator('.lg-send').first().waitFor();
      await p.locator('.lg-send [data-send="2"]').first().click();
      await shot('send');
      assert.equal(await p.evaluate(t=>S88.song.tracks[t].inserts[2].send,t),2);
    } catch(e) {await shot('fail');throw e;}
    await p.close();
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
