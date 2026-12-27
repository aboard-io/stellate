// Pulse: pads to play, steps to paint, lengths of their own for each drum, swing, and the guide.
import assert from 'node:assert/strict';
import {phone,desk,open,ask,drag,frame,sounds,fits,named,done} from './loop-page.mjs';

const page=await open(await phone(),'pulse'), lp=page.locator('.lp'), button=name=>lp.getByRole('button',{name,exact:true}), list=name=>lp.getByRole('combobox',{name,exact:true});
const row=page.locator('.is-drum:not([hidden])'), step=n=>row.locator('.lp-step').nth(n-1), hits=pad=>ask(page,({pattern},pad)=>pattern.notes.filter(x=>x.n===pad).map(x=>x.s).sort((a,b)=>a-b),pad);
await fits(page); await named(page); assert.deepEqual(await hits(0),[0,6,10],'the first beat comes from pulse.spl');
await step(1).tap(); assert.deepEqual(await hits(0),[6,10]); await step(1).tap(); assert.deepEqual(await hits(0),[0,6,10]);
// a drag across paints, as one undo
await lp.getByRole('button',{name:'Play Bell'}).tap(); await frame(page); const r=await row.boundingBox(), w=r.width/8; await page.mouse.move(r.x+w/2,r.y+20); await page.mouse.down(); await page.mouse.move(r.x+w*3.5,r.y+22,{steps:6}); await page.mouse.up(); assert.deepEqual(await hits(7),[0,1,2,3]); await button('Undo').tap(); assert.deepEqual(await hits(7),[]);
// up and down is strength; Accent and Velocity
await lp.getByRole('button',{name:'Play Kick'}).tap(); await frame(page); const v=()=>ask(page,({pattern})=>{const x=pattern.notes.find(x=>x.n===0&&x.s===0);return [x.v,x.a];}); const [v0]=await v(); await drag(page,step(1),0,30); assert.ok((await v())[0]<v0);
await lp.getByRole('radio',{name:'Accent'}).tap(); await step(1).tap(); assert.equal((await v())[1],1); await lp.getByRole('radio',{name:'Velocity'}).tap(); await step(1).tap(); await fits(page); await lp.getByRole('slider',{name:/Step 1/}).focus(); const v1=(await v())[0]; await page.keyboard.press('ArrowRight'); assert.ok((await v())[0]>v1); await lp.getByRole('radio',{name:'Hit'}).tap();
// one drum shorter than the kit, against the engine's own count
await lp.getByRole('button',{name:'Play Hat'}).tap(); await list('Steps').selectOption('5'); assert.equal(await ask(page,({pattern})=>pattern.padSteps[3]),5); await frame(page); assert.equal(await row.locator('.lp-step:not([disabled])').count(),5);
await button('Play').tap(); assert.ok(await sounds(page)>.01,'Pulse is silent');
for (let i=0;i<12;i++) { const off=await ask(page,({M,pattern})=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>{ const s=M.playSteps[0], at=[...document.querySelectorAll('.is-drum:not([hidden]) .lp-step')].findIndex(b=>b.classList.contains('now')); ok(((M.trackState[0].pass*pattern.len+s)%5-at+5)%5); })))); assert.ok(off===0||off===1||off===4,'the light is '+off+' steps from the sound'); await page.waitForTimeout(170); }
// swing, mute, tempo while it plays
await lp.getByRole('slider',{name:'Swing'}).focus(); await page.keyboard.press('ArrowRight'); assert.ok(await ask(page,({song})=>song.swing)>50);
await lp.getByLabel('Tempo, beats a minute').fill('140'); await page.keyboard.press('Enter'); assert.equal(await ask(page,({song})=>song.bpm),140); await button('Mute Hat').tap(); assert.ok(await ask(page,({A,song})=>A.padOff(song.tracks[0],3))); await button('Mute Hat').tap();
// pads played in while it loops
await lp.getByRole('button',{name:'Play Rim'}).tap(); assert.deepEqual(await hits(6),[]); await button('Record taps').tap(); await page.waitForTimeout(300); await lp.getByRole('button',{name:'Play Rim'}).tap(); assert.equal((await hits(6)).length,1,'a tap became a hit'); await button('Record taps').tap(); await button('Stop').tap();
// a long pattern: more steps in pages, and the section grows to hold it
await list('Steps of the whole kit').selectOption('256'); assert.equal(await ask(page,({pattern})=>pattern.len),256); assert.equal(await ask(page,({song})=>song.sections[0].bars),16); await fits(page); await lp.getByRole('button',{name:'241–256'}).tap(); await step(16).tap(); assert.ok((await hits(6)).includes(255)); await button('Undo').tap(); await button('Undo').tap();

// the guide, on the player's own beat
await button('Make a variation').tap(); const next=button('Next'); await next.tap(); await fits(page); await button('Repeat section').tap(); assert.ok(await next.isDisabled(),'a repeat is not a copy'); await button('Unlink').tap(); await next.tap();
await lp.getByRole('button',{name:'Play Kick'}).tap(); await frame(page); await step(3).tap(); await next.tap(); await lp.getByRole('button',{name:/^Original/}).tap(); await page.waitForFunction(()=>/Original 1, played/.test(document.querySelector('.lp-guide').textContent),null,{timeout:20000}); await lp.getByRole('button',{name:/^Copy 2/}).tap(); await button('Finish').tap({timeout:20000}); await button('Stop').tap();
await page.close();
// on a desk every drum shows its steps
// (the room stands beside the sidebar: at 1280 the drums' card is too narrow for all of them)
const wide=await open(await desk({viewport:{width:1440,height:900}}),'pulse'); assert.equal(await wide.locator('.is-drum:not([hidden])').count(),8); await wide.locator('.is-drum').nth(5).locator('.lp-step').nth(2).click(); assert.ok(await ask(wide,({pattern})=>pattern.notes.some(x=>x.n===5&&x.s===2)));
await done('pulse-phone: pads, paint, strength, lengths, swing, taps, the guide');
