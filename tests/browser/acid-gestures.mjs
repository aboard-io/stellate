// The big moves in Acid: a note dragged to its pitch, the filter pushed about, its moves recorded or drawn, and all of it
// from the keyboard. Each drag is one undo step.
import assert from 'node:assert/strict';
import {phone,desk,open,ask,drag,frame,sounds,fits,named,done} from './loop-page.mjs';

const page=await open(await desk(),'acid'), lp=page.locator('.lp'), button=name=>lp.getByRole('button',{name,exact:true}), step=n=>page.locator('.is-bass .lp-step').nth(n-1);
const depth=()=>ask(page,({w})=>w.S88Doc.history.length), note=s=>ask(page,({pattern},s)=>pattern.notes.find(x=>x.s===s)?.n??null,s), cut=()=>ask(page,({song})=>[song.tracks[1].patch.cut,song.tracks[1].patch.res]);
await named(page);
// up is higher, in the key; one undo
let was=await depth(); await drag(page,step(1),0,-48); assert.ok(await note(0)>36); assert.ok(await ask(page,({M,song,pattern})=>M.inScale(pattern.notes.find(x=>x.s===0).n,song))); assert.equal(await depth(),was+1,'one step');
await button('Undo').click(); assert.equal(await note(0),36);
// the filter: across and up
const pad=page.locator('.lp-xy'), [c0,r0]=await cut(); was=await depth(); await drag(page,pad,110,-60); const [c1,r1]=await cut(); assert.ok(c1>c0&&r1>r0,'cutoff and resonance'); assert.equal(await depth(),was+1);
await pad.focus(); await page.keyboard.press('ArrowLeft'); assert.ok((await cut())[0]<c1,'the arrows move it too');
// a slider is one step too, and its arrows work
const drive=lp.getByRole('slider',{name:'Drive'}); await drive.focus(); const d0=await ask(page,({song})=>song.tracks[1].patch.drive); await page.keyboard.press('ArrowRight'); assert.ok(await ask(page,({song})=>song.tracks[1].patch.drive)>d0);
// the keyboard writes a line
await step(1).focus(); await page.keyboard.press('ArrowRight'); assert.equal((await ask(page,({at})=>at)).s,1); await page.keyboard.press('Enter'); const n1=await note(1); assert.ok(n1!=null); await page.keyboard.press('ArrowUp'); assert.equal(await note(1),n1+1);
await page.keyboard.press('s'); assert.equal(await ask(page,({pattern})=>pattern.notes.find(x=>x.s===1).g),1); await frame(page); assert.match(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),/^Step 2, .*slide/); await page.keyboard.press('Delete'); assert.equal(await note(1),null);

// record: the section loops, and a held slide writes a value a step
await button('Record moves').click(); assert.ok(await sounds(page)>.01); await page.waitForFunction(()=>S88LoopStudio.kernel.S88App.playStep(1)>=0);
const box=await pad.boundingBox(); await page.mouse.move(box.x+40,box.y+box.height-30); await page.mouse.down(); for (let i=1;i<=14;i++) { await page.mouse.move(box.x+40+i*22,box.y+box.height-30-i*6); await page.waitForTimeout(125); } await page.mouse.up();
await button('Stop recording').click(); await button('Stop').click();
const lanes=()=>ask(page,({pattern})=>pattern.lanes.map(l=>l.vals)); let curves=await lanes(); assert.equal(curves.length,2,'a curve for each'); assert.ok(new Set(curves[0].filter(v=>v>=0)).size>5,'it moved');
await button('Undo').click(); assert.equal((await lanes()).length,0,'a take is one undo'); await button('Redo').click(); assert.equal((await lanes()).length,2);
// a slider moves the whole curve; Clear takes the moves away
const top=Math.max(...curves[0]); await frame(page); await lp.getByRole('slider',{name:/^Cutoff/}).focus(); for (let i=0;i<5;i++) await page.keyboard.press('ArrowLeft'); assert.ok(Math.max(...(await lanes())[0])<top); await button('Clear moves').click(); assert.equal((await lanes()).length,0);
// drawn: points where the hand goes, a line between
await page.getByText('Draw a curve').click(); await drag(page,page.locator('.lp-curve'),120,-40); curves=await lanes(); assert.equal(curves.length,1); assert.ok(curves[0].every(v=>v>=0)); await button('Clear this curve').click(); assert.equal((await lanes()).length,0);
await page.close();
// the same under a finger
const small=await open(await phone(),'acid'); await small.getByText('Draw a curve').tap(); await fits(small); await drag(small,small.locator('.lp-xy'),80,-40); assert.ok((await ask(small,({song})=>song.tracks[1].patch.cut))>46);
await done('acid-gestures: notes, filter, take, curve, keyboard');
