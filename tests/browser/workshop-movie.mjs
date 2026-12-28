import assert from 'node:assert/strict';
import {chromium} from './site.mjs';
import {room} from './room.mjs';
const b=await chromium.launch(),errors=[],p=await room(b,'lab:radiophonic',{errors});
p.setDefaultTimeout(16000);
const press=name=>p.locator('.ws').getByText(name,{exact:true}).click();
try {
  await p.evaluate(()=>window.S88LabTakes.keep('Copper',Float32Array.from({length:Math.round(48000*240/112)},(_,i)=>Math.sin(i/30)*.4)));
  await p.getByLabel('Deck 1 source').selectOption({index:1});
  await p.getByLabel('Mix name').fill('Splice');
  await press('Keep mix');await p.waitForFunction(()=>window.S88LabTakes.list.length===2);
  assert.deepEqual(errors,[]);console.log('A loop to a Workshop mix OK');
} catch(e){console.log(errors,await p.evaluate(()=>document.body.innerText.slice(-650)));throw e;}finally{await b.close();}
