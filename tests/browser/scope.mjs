// With the new trace tap built separately, run from the project root with
// S88_ENGINE_DIR=build/mine node tests/browser/scope.mjs
import assert from 'node:assert/strict';
import {chromium,site} from './site.mjs';
import {held,whole} from './room.mjs';

const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  for (const width of [1440,390]) {
    const phone=width===390,errors=[];
    const page=await browser.newPage({viewport:{width,height:phone?844:900},hasTouch:phone,isMobile:phone});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(site+'#lab:table/in@snare-attack');
    await whole(page);
    const room=held(page,'lab:table');
    await room.ready();
    await room.waitForFunction(()=>S88App.tabletop()?.things.some(t=>t.kind==='scope'));
    // Start on a bare track so that earlier song notes cannot replace the riff.
    await page.evaluate(()=>{
      S88C.get('song.init').run();
      S88C.exec('tabletop.use',{t:0,preset:'snare-attack'});
    });
    await room.waitForFunction(()=>S88Table.page.room.state.guests.optics?.some(o=>
      o.kind==='monitor' && o.settings[0]===2 && o.keep?.light?.some(v=>v>.01)));
    await room.evaluate(()=>S88Table.page.choose('g2'));
    const open='[data-k="scope-panel"]';
    if(phone) await room.tap(open);else await room.click(open);
    const face=page.locator('dialog.bench88[open]');
    await face.waitFor();
    await page.waitForFunction(()=>document.querySelector('.bench88 .reading')?.textContent.includes('ms/div'));
    assert.deepEqual(await face.evaluate(el=>[el.scrollWidth<=el.clientWidth+1,
      [...el.querySelectorAll('button,select,input')].filter(q=>!q.closest('.fb')).every(q=>{
        const r=q.getBoundingClientRect();return r.height>=44 && r.width>=44;
      })]),[true,true]);
    const knob=face.locator('[data-knob=TIME]');
    await knob.press('ArrowLeft');
    await page.waitForFunction(()=>S88Bench.settings(S88VideoPatch.find(S88.song,2)).TIME===50);
    await face.locator('[data-knob=CURSORS]').press('End');
    await face.locator('canvas').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector('.bench88 .reading')?.textContent.includes('Hz'));
    const equal=await page.evaluate(async()=>{
      const frame=async n=>{
        const missing=[];
        S88VideoPlay.frame(2,n,missing);
        await Promise.all(missing);
        const result=S88VideoPlay.frame(2,n).stages;
        if(result.failed||!result.sweep.a.some(x=>Math.abs(x)>.001)) throw Error('Missing snare trace');
        return result.Out;
      };
      await frame(0);
      const next=await frame(1);
      S88VideoPlay.release();
      const seek=await frame(1);
      return next.every((v,i)=>v===seek[i]);
    });
    assert.ok(equal);
    await face.locator('[data-k=scope-hold]').click();
    await page.waitForFunction(()=>S88VideoPatch.find(S88.song,2).video?.hold!=null);
    await page.keyboard.press('Escape');
    await face.waitFor({state:'detached'});
    await page.evaluate(()=>{
      const watch=S88.watch;
      window.taps=0;
      S88.watch=(place,kind,fn,...args)=>{
        const stop=watch(place,kind,fn,...args);
        if(kind!=='trace') return stop;
        window.taps++;
        return ()=>{window.taps--;stop();};
      };
      S88C.exec('scope.open',{t:0});
    });
    await face.waitFor();
    await page.waitForFunction(()=>window.taps===1);
    await face.locator('nav button').first().click();
    await page.waitForFunction(()=>document.querySelector('.bench88 .reading')?.textContent.includes('↗'));
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>window.taps===0);
    assert.deepEqual(errors,[]);
    console.log('ok   scope',width,'glass, keyboard, targets, seek, hold, live tap and release');
    await page.close();
  }
} finally {await browser.close();}
