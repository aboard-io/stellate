// Effects as modules of a rack, in the browser (ui/os/core/rack-fx.js): found in the drawer by kind, put in, turned, patched
// with a cord, refused when the rack has its four heavy ones, at the desk and on a phone. SHOTS=folder keeps the pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from './site.mjs';
import {room} from './room.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const busy=q=>q.waitForFunction(()=>!S88RackStudio.state.busy);
const snap=async(q,n)=>{ if (process.env.SHOTS) await q.screenshot({path:join(process.env.SHOTS,n+'.png')}); };
const nodes=q=>q.evaluate(()=>S88.song.micro[S88Racks.rackAt(S88.song,S88RackStudio.state.track).design].graph.nodes.map(n=>n.id));
const card=(q,name)=>q.locator('.rc-card',{has:q.locator('b',{hasText:new RegExp('^'+name+'$')})}).first();
const flat=q=>q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
/** the cards on the screen have their panels */
const drawn=async q=>{ await q.locator('.rc-list').hover({trial:true}); await q.waitForFunction(()=>document.querySelectorAll('.rc-card .rc-mini').length>=4); await q.waitForTimeout(400); };
try {
  for (const [size,o] of [[1280,{viewport:{width:1280,height:900}}],[390,{viewport:{width:390,height:844},hasTouch:true,isMobile:true}]]) {
    const errors=[], q=await room(await browser.newContext(o),'sys:eurorack',{errors}); q.setDefaultTimeout(20000);
    const press=async l=>{ await l.scrollIntoViewIfNeeded(); if (size===390) await l.tap(); else await l.click(); };
    await press(q.locator('[data-rc-empty="4"], [data-rc-empty="3"]').last()); await q.waitForSelector('.rc-rail .rk-mod'); await busy(q);
    if (!await q.locator('.rc-drawer').count()) await press(q.locator('[data-rc-act="modules"]').first());

    // the drawer: Effects, their shelves in order, and one shelf
    await press(q.locator('[data-rc-group="EFFECT"]')); await q.locator('.rc-drawer').scrollIntoViewIfNeeded(); await drawn(q); await snap(q,`fx-drawer-${size}`);
    const count=await q.locator('.rc-card').count(); assert.equal(count,await q.evaluate(()=>S88RackFx.defs(S88.song).length));
    assert(await q.locator('.rc-kind').count()>=10); assert(await flat(q));
    await press(q.locator('[data-rc-kind="drive"]')); await drawn(q); assert.equal(await q.locator('.rc-kind').count(),1); await snap(q,`fx-drive-${size}`);

    // put in: a hall, a filter, a string machine, each with what it says
    for (const name of ['HALL','PHASER','MAGNETIC TAPE','COMPRESSOR']) { await q.fill('[data-rc-q]',name); await press(card(q,name)); await q.waitForSelector(`.rc-rail [data-rk-module="${name}"]`); await busy(q); }
    const box=await q.locator('.rc-rail [data-rk-module="HALL"]').first(); assert.match(await box.textContent(),/PRE-DELAY.*MIX.*OUT L/);
    await box.scrollIntoViewIfNeeded(); await snap(q,`fx-rack-${size}`); assert(await flat(q));

    // the fifth heavy one is refused, in words, and nothing is put in
    for (const name of ['SPRING','AMP','FUZZ']) { await q.fill('[data-rc-q]',name); await press(card(q,name)); await q.waitForSelector(`.rc-rail [data-rk-module="${name}"]`); await busy(q); }
    const had=await nodes(q); await snap(q,`fx-six-${size}`); await q.fill('[data-rc-q]','EIGHT STRINGS'); await press(card(q,'EIGHT STRINGS')); await q.waitForTimeout(500); await snap(q,`fx-full-${size}`); await q.waitForFunction(()=>[document,parent.document].some(d=>/four heavy effects/.test(d.body.innerText))); assert.deepEqual(await nodes(q),had);
    await snap(q,`fx-full-${size}`);
    assert.deepEqual(errors,[]);
  }
  console.log('effects as modules in the browser: OK');
} finally { await browser.close(); }
