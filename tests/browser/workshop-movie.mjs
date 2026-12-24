import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium,studio} from './site.mjs';
const b=await chromium.launch(),p=await b.newPage(),errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.setDefaultTimeout(16000);
const press=name=>p.locator('.ws').getByText(name,{exact:true}).click();
try {
  await p.goto(studio('#/open/lab/buchla-100'));
  await p.getByLabel('Loop name').fill('Copper');
  await p.locator('.b1').getByText('Keep loop',{exact:true}).click();
  await p.waitForFunction(()=>window.S88Workshop.takes.length===1);
  assert.equal(await p.evaluate(()=>window.S88Workshop.takes[0].data.length),Math.round(48000*240/112));
  await p.locator('.b1').getByText('Open Workshop',{exact:true}).click();
  await p.getByLabel('Deck 1 source').selectOption({index:1});
  await p.getByLabel('Mix name').fill('Splice');
  await press('Keep mix');await press('Film Lab');
  for(const id of ['film','glitch']){
    if(id==='glitch')await p.evaluate(()=>location.hash='#/open/lab/glitch');
    await p.locator('.ws-'+id+' select[aria-label="Soundtrack"]').selectOption({index:2});
    await p.getByText('Pause',{exact:true}).click();
    const [d]=await Promise.all([p.waitForEvent('download'),press('Print movie')]);
    const result=await p.evaluate(encoded=>{
      const movie=window.S88Mkv.read(Uint8Array.from(atob(encoded),x=>x.charCodeAt(0)));
      return [movie.tracks.length,movie.ms,window.S88Workshop.takes[1].data.length/48,movie.cuesOk];
    },readFileSync(await d.path()).toString('base64'));
    assert.equal(result[0],2);assert.ok(Math.abs(result[1]-result[2])<1);assert.ok(result[3]);
  }
  assert.deepEqual(errors,[]);console.log('Buchla loop to Workshop mix to Film and Glitch movies OK');
} catch(e){console.log(errors,await p.evaluate(()=>document.body.innerText.slice(-650)));throw e;}finally{await b.close();}
