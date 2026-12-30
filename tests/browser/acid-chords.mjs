// Acid's key and chords, the changes and effects on a part, and the envelopes.
import assert from 'node:assert/strict';
import {phone,open,ask,fits,named,sounds,done} from './loop-page.mjs';

const page=await open(await phone(),'acid'), lp=page.locator('.lp'), button=name=>lp.getByRole('button',{name,exact:true}), list=name=>lp.getByRole('combobox',{name,exact:true}), chords=()=>ask(page,({A,song,E,at})=>A.progOfScene(song,E.sceneOf(song,at.section)).chords.map(c=>[c.root||c.deg,c.q,c.beats]));
await page.getByText('Key and chords').tap(); await list('Key').selectOption('9'); await list('Scale').selectOption('MINOR'); assert.deepEqual(await ask(page,({song})=>[song.key,song.scale]),[9,'MINOR']);
await list('Add a chord').selectOption({index:1}); await list('Add a chord').selectOption({index:4}); assert.equal((await chords()).length,2); await fits(page); await named(page);
await list('Quality').selectOption({index:1}); await lp.getByRole('button',{name:'More Beats'}).dispatchEvent('click'); let c=await chords(); assert.equal(c[1][2],5,'five beats');
await page.locator('.lp-chordkeys .lab-key').nth(6).tap(); assert.notEqual((await chords())[1][0],c[1][0],'another root');
await list('ACID A follows the chords').selectOption({index:1}); assert.notEqual(await ask(page,({song})=>song.tracks[1].follow),'OFF');
// a copied section shares its chords until it is given its own
await button('Section').tap(); await button('Copy section').tap(); await button('Give this section its own chords').tap(); await button('Remove chord').tap();
assert.equal((await chords()).length,1); await page.locator('.lp-chips .lp-chip').first().tap(); assert.equal((await chords()).length,2);
// changes, effects and envelopes
await lp.locator('summary',{hasText:'Changes'}).tap(); await button('Jump').tap(); assert.deepEqual(await ask(page,({pattern})=>pattern.mangles.map(m=>m.type)),['OCTAVE']); await fits(page); await button('Jump').tap(); assert.equal(await ask(page,({pattern})=>pattern.mangles.length),0);
await lp.locator('summary',{hasText:'Effects'}).tap(); await list('Add an effect').selectOption({index:1}); await page.waitForFunction(()=>S88LoopStudio.kernel.S88.song.tracks[1].inserts.length===1); await fits(page);
await button('Play').tap(); assert.ok(await sounds(page)>.01,'silent through an effect'); await lp.getByRole('button',{name:/^Take off/}).tap(); assert.equal(await ask(page,({song})=>song.tracks[1].inserts.length),0); await button('Stop').tap();
await lp.locator('summary',{hasText:'Envelopes'}).tap(); const decay=lp.getByRole('slider',{name:'Decay'}), d0=await ask(page,({song})=>song.tracks[1].patch.menv.d); await decay.focus(); await page.keyboard.press('ArrowRight'); assert.ok(await ask(page,({song})=>song.tracks[1].patch.menv.d)>d0);
await lp.getByRole('radio',{name:'Volume env'}).tap(); await lp.getByRole('slider',{name:'Release'}).focus(); const r0=await ask(page,({song})=>song.tracks[1].patch.ops[0].env.r); await page.keyboard.press('ArrowRight'); assert.ok(await ask(page,({song})=>song.tracks[1].patch.ops[0].env.r)>r0);
await done('acid-chords: key, chords, changes, effects, envelopes');
