import assert from 'node:assert/strict';
import {chromium,home} from './site.mjs';
const browser=await chromium.launch();
try {
  for(const width of [1200,390]){
    const p=await browser.newPage({viewport:{width,height:840}}),errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,480));});
    await p.goto(home('#t0.notes'));
    await p.waitForFunction(()=>window.S88Surface?.whole && document.querySelector('.draw'));
    await p.evaluate(()=>window.S88Performance.bounce(window.S88Surface.page.g,0));
    const form=p.locator('.bounce-form:visible').first();
    await form.waitFor({timeout:4000});
    assert.ok(await form.evaluate(x=>x.clientWidth>=x.scrollWidth &&
      [...x.querySelectorAll('select,input,button')].every(n=>n.getBoundingClientRect().height>=44)));
    const choose=async(key,label)=>{
      const button=form.locator('[name='+key+']');
      await button.click();
      await p.getByRole('menuitemradio',{name:label,exact:true}).click();
      assert.equal((await button.innerText()).trim(),label);
    };
    await choose('what','Selection');
    await choose('tail','No tail');
    await choose('to','New track');
    const n=await p.evaluate(()=>S88.song.tracks.length);
    await form.locator('[type=submit]').click();
    await p.waitForFunction(n=>S88.song.tracks.length>n||document.querySelector('.bounce-form output')?.textContent&&!document.querySelector('.bounce-form [type=submit]').disabled,n);
    assert.ok(await p.evaluate(n=>S88.song.tracks.length===n+1 && S88.song.tracks[1].clips[0].media>0,n),
      await p.evaluate(()=>document.querySelector('.bounce-form output')?.textContent));
    assert.deepEqual(errors,[]);
    console.log(width,'drawer and worker OK');
    await p.close();
  }
} finally {await browser.close();}
