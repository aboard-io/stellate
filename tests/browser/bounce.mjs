import assert from 'node:assert/strict';
import {chromium,home} from './site.mjs';
const browser=await chromium.launch();
try {
  for(const width of [1200,390]){
    const p=await browser.newPage({viewport:{width,height:840}});
    /** @type {string[]} */
    const errors=[];
    p.on('pageerror',(/** @type {Error} */ e)=>{errors.push(e.message);console.error(e.stack?.slice(0,480));});
    await p.goto(home('#t0.notes'));
    await p.waitForFunction(()=>{
      const s=Reflect.get(window,'S88Surface');
      return Boolean(s && typeof s==='object' && 'whole' in s && s.whole && document.querySelector('.draw'));
    });
    await p.evaluate(()=>{
      const perf=Reflect.get(window,'S88Performance'), surf=Reflect.get(window,'S88Surface');
      if(perf && typeof perf==='object' && 'bounce' in perf && typeof perf.bounce==='function' && surf && typeof surf==='object' && 'page' in surf)
        perf.bounce(surf.page.g,0);
    });
    const form=p.locator('.bounce-form:visible').first();
    await form.waitFor({timeout:4000});
    assert.ok(await form.evaluate((/** @type {Element} */ x)=>x.clientWidth>=x.scrollWidth &&
      [...x.querySelectorAll('select,input,button')].every(n=>n.getBoundingClientRect().height>=44)));
    const choose=async(/** @type {string} */ key,/** @type {string} */ label)=>{
      const button=form.locator('[name='+key+']');
      await button.click();
      await p.getByRole('menuitemradio',{name:label,exact:true}).click();
      assert.equal((await button.innerText()).trim(),label);
    };
    await choose('what','Selection');
    await choose('tail','No tail');
    await choose('to','New track');
    const n=await p.evaluate(()=>{
      const m=Reflect.get(window,'S88');
      return m && typeof m==='object' && 'song' in m ? m.song.tracks.length : 0;
    });
    await form.locator('[type=submit]').click();
    await p.waitForFunction((/** @type {number} */ count)=>{
      const m=Reflect.get(window,'S88');
      const tracks=m && typeof m==='object' && 'song' in m ? m.song.tracks.length : 0;
      const btn=document.querySelector('.bounce-form [type=submit]');
      return tracks>count||Boolean(document.querySelector('.bounce-form output')?.textContent&&btn instanceof HTMLButtonElement&&!btn.disabled);
    },n);
    assert.ok(await p.evaluate((/** @type {number} */ count)=>{
      const m=Reflect.get(window,'S88');
      return Boolean(m && typeof m==='object' && 'song' in m && m.song.tracks.length===count+1 && m.song.tracks[1]?.clips?.[0]?.media>0);
    },n),
      await p.evaluate(()=>document.querySelector('.bounce-form output')?.textContent || ''));
    assert.deepEqual(errors,[]);
    console.log(width,'drawer and worker OK');
    await p.close();
  }
} finally {await browser.close();}
