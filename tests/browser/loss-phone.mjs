// Loss on a phone: Acid recorded into loops, each turn a copy of the last through a machine, kept between visits with its
// sound, and brought into the open song. Acid's own draft is never touched.
import assert from 'node:assert/strict';
import {phone,open,moved,ask,frame,fits,named,done} from './loop-page.mjs';

const context=await phone(); let page=await open(context,'loss');
const button=name=>page.locator('.lp').getByRole('button',{name,exact:true}), list=name=>page.locator('.lp').getByRole('combobox',{name,exact:true}), slider=name=>page.locator('.lp').getByRole('slider',{name,exact:true}), loop=(k=0)=>ask(page,({A},k)=>{const l=A.loopOf(k);return {state:l.state,generation:l.generation,steps:l.steps,peak:l.peak,frames:l.frames};},k), when=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:30000});
// nothing to record yet: it says what to do, and opens Acid
await frame(page); await fits(page); await named(page); assert.match(await page.locator('.lp').innerText(),/Make something in Acid or Pulse first/);
await button('Open Acid').tap(); await moved(page,'acid'); await page.locator('.is-bass .lp-step').nth(1).tap(); await page.waitForTimeout(400);
const draft=await page.evaluate(()=>localStorage.getItem('stellate.acid.draft'));
await button('Wear it out in Loss').tap(); await moved(page,'loss'); await when(()=>S88LoopStudio.at.from==='Acid'); await frame(page); await fits(page); await named(page);
await button('Back to Acid').tap(); await moved(page,'acid'); await button('Wear it out in Loss').tap(); await moved(page,'loss'); await when(()=>S88LoopStudio.at.from==='Acid'); await frame(page);
// a short loop from the beat, by its name
await list('How long').selectOption('4'); assert.equal(await ask(page,({song})=>song.loss[0].length),4);
await button('Capture 1 beat').tap(); await when(()=>S88LoopStudio.kernel.S88App.loopOf(0).state==='PLAY'); await when(()=>S88LoopStudio.kernel.S88App.loopOf(0).peak>.001); assert.equal((await loop()).steps,4);
// aged: copies of copies, and back to the first
await frame(page); await button('Age the tape').tap(); await when(()=>S88LoopStudio.kernel.S88App.loopOf(0).generation>=2); await frame(page); await fits(page); assert.match(await page.locator('.lp-deck').first().innerText(),/copy \d/);
await button('Hear the original').tap(); assert.equal(await ask(page,({song})=>song.loss[0].listen),1); await button('Hear the original').tap(); assert.equal(await ask(page,({song})=>song.loss[0].listen),0);
await button('Freeze this pass').tap(); assert.equal(await ask(page,({song})=>song.loss[0].copy),0);
// a second loop of another length beside it
await page.locator('.lp-deck').nth(1).tap(); await frame(page); await slider('ACID A').focus(); await page.keyboard.press('End'); await list('How long').selectOption('6'); await frame(page); await page.locator('.lp').getByRole('button',{name:/^Capture/}).first().tap(); await when(()=>S88LoopStudio.kernel.S88App.loopOf(1).state==='PLAY'); assert.equal((await loop(1)).steps,6); assert.equal((await loop(0)).state,'PLAY');
await slider('Loop volume').focus(); await page.keyboard.press('Home'); assert.equal(await ask(page,({A})=>A.loopOf(1).level),0);
// an effect inside the loop
await page.getByText('Effects in the loop').tap(); await list('Add an effect to each copy').selectOption({index:1}); assert.equal(await ask(page,({song})=>song.loss[1].inserts.length),1); await fits(page);
await button('Stop').tap(); await when(()=>!S88LoopStudio.kernel.S88App.playing()); const was=await loop(); assert.equal(was.state,'STOP'); await page.waitForTimeout(2500);
assert.equal(await page.evaluate(()=>localStorage.getItem('stellate.acid.draft')),draft,'the Acid draft is as it was');
// another day
await page.close(); page=await open(context,'loss'); await when(()=>S88LoopStudio.kernel.S88App.loopOf(0).frames>0); let l=await loop(); assert.deepEqual([l.steps,l.generation],[4,was.generation],'the loop came back with its copies');
await frame(page); await button('Play the loop').tap(); await when(()=>S88LoopStudio.kernel.S88App.loopOf(0).peak>.001);
await button('Stop').tap(); await when(()=>!S88LoopStudio.kernel.S88App.playing()); await page.waitForTimeout(300);
// into the open song, sound and all; and gone when erased
await button('Keep as my song').tap(); const whole=fn=>page.page.waitForFunction(fn,null,{timeout:30000}); await whole(()=>S88.song.loops?.length); await whole(()=>S88.looper?.loops?.[0]?.frames>0);
await page.close(); page=await open(context,'loss'); await when(()=>S88LoopStudio.kernel.S88App.loopOf(0).frames>0); await frame(page); await button('Erase').tap(); await button('Tap again to erase').tap(); await when(()=>S88LoopStudio.kernel.S88App.loopOf(0).state==='EMPTY');
await done('loss-phone: captured, copied, kept, brought into the song');
