// Acid on a phone: it opens at its short address with something to play, sounds, keeps the work between visits, and gives
// it to the open song only when asked.
import assert from 'node:assert/strict';
import {phone,open,opened,ask,sounds,fits,named,done} from './loop-page.mjs';

const context=await phone(), page=await open(context,'acid'), button=(name,o={})=>page.locator('.lp').getByRole('button',{name,exact:true,...o});
assert.equal(new URL(page.url()).hash,'#/open/room/acid'); assert.equal(new URL(page.url()).search,'');
assert.equal(await ask(page,({pattern})=>pattern.notes.length),11,'the first line comes from acid.spl'); await fits(page); await named(page);

// a tap places a note, a second takes it away, a third brings it back at its pitch
const step=n=>page.locator('.is-bass .lp-step').nth(n-1), notes=()=>ask(page,({pattern})=>pattern.notes.map(x=>[x.s,x.n]).sort((a,b)=>a[0]-b[0]));
await step(2).tap(); assert.ok((await notes()).some(x=>x[0]===1));
await page.locator('.lp .lab-key').nth(7).tap(); const g=(await notes()).find(x=>x[0]===1)[1]; assert.equal(g%12,7,'the keys set the pitch');
await step(2).tap(); assert.ok(!(await notes()).some(x=>x[0]===1)); await step(2).tap(); assert.equal((await notes()).find(x=>x[0]===1)[1],g);
for (const [name,key] of [['Slide','g'],['Accent','a']]) { await button(name).tap(); assert.equal(await ask(page,({pattern},key)=>pattern.notes.find(x=>x.s===1)[key],key),1,name); }

// play, and change a note without a break
await button('Play').tap(); assert.ok(await sounds(page)>.01,'Acid is silent');
await step(5).tap(); assert.ok(await ask(page,({A})=>A.playing())); await page.waitForFunction(()=>document.querySelector('.is-bass .lp-step.now'));
await button('Stop').tap(); await page.waitForFunction(()=>!S88LoopStudio.kernel.S88App.playing());

// sections: a copy is its own, a repeat is not, and undo goes back through them
await button('Section').tap(); await fits(page); await button('Copy section').tap();
await step(3).tap(); await step(3).tap(); // (choose it, then rest it)
let two=await ask(page,({song,E})=>[0,1].map(i=>song.tracks[1].patterns[E.sceneOf(song,i).pats[1]].notes.length)); assert.equal(two[1],two[0]-1,'the copy changed alone');
await button('Repeat section').tap(); assert.equal(await ask(page,({song})=>song.sections[2].scene===song.sections[1].scene),true); await button('Unlink').tap();
assert.equal(await ask(page,({song})=>song.sections[2].scene!==song.sections[1].scene),true);
await button('Undo').tap(); await button('Undo').tap(); assert.equal(await ask(page,({song})=>song.sections.length),2);

// the second bass, and the kit
await page.locator('.lp-part').nth(1).tap(); assert.equal((await ask(page,({at})=>at)).t,2); await step(1).tap(); assert.equal((await notes()).length,1);
await page.locator('.lp-part').nth(2).tap(); await fits(page); await page.getByRole('button',{name:'Play Clap'}).tap(); assert.equal((await ask(page,({at})=>at)).pad,2);

// tomorrow it is all there
const work=({song})=>JSON.stringify([song.sections,song.scenes,song.bpm,song.tracks.slice(0,3).map(t=>[t.patterns,t.kit||t.patch])]), before=await ask(page,work); await page.waitForTimeout(400); await page.close();
const again=await open(context,'acid','#/open/room/acid'); assert.equal(await ask(again,work),before,'the draft came back');
assert.deepEqual(await ask(again,({at})=>[at.t,at.pad,at.section]),[0,2,1]);
// and in the open song when asked, with nothing of it there before
const main=()=>again.evaluate(()=>S88.song.tracks.map(t=>t.name).join()); assert.ok(!/303 A/.test(await main()));
await again.locator('.lp').getByRole('button',{name:'Keep as my song'}).tap(); await again.waitForFunction(()=>S88.song.tracks.some(t=>t.name==='303 A'));
assert.equal(await again.evaluate(()=>S88.song.sections.length),2); assert.equal(await again.evaluate(()=>S88LoopStudio.open),'','the page closed behind it');
await again.evaluate(()=>S88Doc.undo()); assert.ok(!/303 A/.test(await main()),'undo brings the old song back');
// start over asks twice
const third=await open(context,'acid'); await third.getByRole('button',{name:'Start over'}).tap(); assert.equal(await ask(third,({song})=>song.sections.length),2);
await third.getByRole('button',{name:'Tap again to start over'}).tap(); await third.waitForFunction(()=>S88LoopStudio.kernel.S88.song.sections.length===1);
// on a track (ui/host-window.js) the song is the track's: a new one starts fresh, and the draft here is neither read nor written
await third.locator('.is-bass .lp-step').nth(1).tap(); await third.waitForTimeout(400); const kept=()=>third.evaluate(()=>[localStorage.getItem('stellate.acid.draft'),localStorage.getItem('stellate.acid.draft.position')]), mine=await kept();
const line=()=>third.evaluate(()=>S88Hosts.at(S88.song,3)?.host.state.song?.tracks[1].patterns[0].notes.length);
await third.evaluate(()=>S88HostWindow.putStudio(3,'acid')); await opened(third,'acid'); await third.waitForFunction(()=>S88Hosts.at(S88.song,3)?.host.state.song); assert.equal(await line(),11,'a new track has the studio\'s own first line');
assert.equal(await third.getByRole('button',{name:/Keep as my song|Start over|out in Loss/}).count(),0);
await third.locator('.is-bass .lp-step').nth(4).tap(); await third.waitForFunction(()=>S88Hosts.at(S88.song,3).host.state.song.tracks[1].patterns[0].notes.length===12); await third.waitForTimeout(400);
assert.deepEqual(await kept(),mine,'the draft is as it was');
await done('acid-phone: a line written, played, copied, kept and brought into the song');
