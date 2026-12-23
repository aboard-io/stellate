import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium,studio} from './site.mjs';
const b=await chromium.launch(),p=await b.newPage({viewport:{width:1280,height:930}}),errors=[];
p.setDefaultTimeout(10000);
p.on('pageerror',e=>errors.push(e.message));
const press=name=>p.locator('.ws').getByText(name,{exact:true}).click();
async function print(){
  const [file]=await Promise.all([p.waitForEvent('download'),press('Print WAV')]);
  const data=readFileSync(await file.path());
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.readUInt32LE(4)+8,data.length);
  assert.ok(data.length>48000 && data.subarray(44).some(v=>v!==0));
}
async function keep(name){
  await press('Keep notes');
  await p.waitForFunction(name=>window.S88.song.tracks.some(t=>t.patterns.some(p=>p.name===name&&p.notes.length)),name);
}
const open=id=>p.evaluate(id=>location.hash='#/open/lab/'+id,id);
try {
  await p.goto(studio('#/open/lab/buchla-100'));
  await p.locator('.ws-plates button').first().click();
  await press('Start clock');await p.locator('.ws-seq .lit').first().waitFor();await press('Stop clock');
  await press('Save patch');
  assert.ok(await p.evaluate(()=>window.S88.song.series100));
  await print();await keep('SERIES 100');
  await open('radiophonic');await press('Play mix');await press('Stop');await p.locator('.ws').getByText('Reverse').first().click();await print();
  await open('chord-harp');const box=await p.locator('.ws-strings').boundingBox();
  await p.mouse.move(box.x+3,box.y+15);await p.mouse.down();await p.mouse.move(box.x+box.width-3,box.y+15,{steps:8});await p.mouse.up();
  await p.getByText(/16 notes/).first().waitFor();await keep('CHORD HARP');
  await open('graphical');await press('Rhythmicon');await press('Play');await press('Stop');await press('Keep discs in video');
  assert.equal(await p.evaluate(()=>window.S88Video.project().scenes[0].objects.at(-1).patch[0].port),'GLOW');
  await keep('GRAPHICAL');
  assert.deepEqual(errors,[]);console.log('Clock, saved patch, WAVs, harp, Rhythmicon and song patterns OK');
} catch(e){console.log(errors,await p.evaluate(()=>document.body.innerText.slice(-450)));throw e;}finally{await b.close();}
