// The Eurorack builder in the browser (ui/rack-case.js): a case chosen, modules found and put in by mouse, finger and
// keyboard, dragged along the rails, patched with cords, a module written in SPL, the rack saved by name and as SPL, and the
// same sound after a reload. PICTURES=folder keeps pictures at both sizes.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from './site.mjs';
import {room} from './room.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const errors=[], p=await room(await browser.newContext({viewport:{width:1280,height:900}}),'sys:eurorack',{errors}); p.setDefaultTimeout(20000);
  const snap=async(q,n)=>{ if (process.env.PICTURES) await q.screenshot({path:join(process.env.PICTURES,n+'.png')}); }, busy=q=>q.waitForFunction(()=>!S88RackStudio.state.busy);
  const g=(q=p)=>q.evaluate(()=>{ const at=S88Racks.rackAt(S88.song,S88RackStudio.state.track); return at&&S88.song.micro[at.design].graph; }), place=async n=>(await g()).case.mods[n], steps=()=>p.evaluate(()=>S88Doc.history.length), note=()=>p.locator('.rk-note span').first().textContent();
  const render=()=>p.evaluate(async()=>{ const t=S88RackStudio.state.track,e=await S88Web.offline(48000); await e.call('setSong',S88.songForEngine()); await e.call('noteOn',t,57,100); const out=[]; let sum=0; for (let b=0;b<400;++b) { const [l]=e.process(128); for (let i=0;i<128;++i) sum+=l[i]*l[i]; out.push(l[7]); } if (e.free) e.free(); return {out,rms:Math.sqrt(sum/51200)}; });
  await p.waitForSelector('.rc-start'); const songs=await p.evaluate(()=>JSON.stringify(S88.song)); await snap(p,'eurorack-start-1280');
  assert.equal(await p.locator('[data-rc-patch]').count(),22); assert.equal(await p.evaluate(()=>JSON.stringify(S88.song)),songs,'looking changes nothing');

  // an empty case, its size, and what is in it to begin with
  await p.click('[data-rc-empty="2"]'); await p.waitForSelector('.rc-rail .rk-mod'); await p.waitForSelector('.rc-drawer .rc-mini'); assert.equal((await g()).case.rows,2); assert.equal(await p.locator('.rc-rail').count(),2);
  const undo=()=>p.page.getByRole('button',{name:'Undo',exact:true}).click();
  await p.click('[data-rc-act="case"]'); await p.fill('[data-rc-size="hp"]','60'); await p.locator('[data-rc-size="hp"]').press('Enter'); assert.equal((await g()).case.hp,60); await undo(); assert.equal((await g()).case.hp,84); await p.click('[data-rc-act="modules"]');

  // the drawer: found by a word, with its panel and what it takes; dragged to a place; clicked in where there is room
  await p.fill('[data-rc-q]','ladder'); const card=p.locator('.rc-card').first(); assert.match(await card.textContent(),/LADDER/); await p.waitForFunction(()=>/7 HP/.test(document.querySelector('.rc-card .rc-facts').textContent));
  const c=await card.boundingBox(), rail=await p.locator('.rc-rail').nth(1).boundingBox(), hp=rail.width/84; let n=await steps();
  await p.mouse.move(c.x+30,c.y+40); await p.mouse.down(); await p.mouse.move(c.x-100,c.y+90,{steps:4}); await p.mouse.move(rail.x+hp*24,rail.y+rail.height/2,{steps:6}); assert.equal(await p.locator('.rc-mark').count(),1,'where it will go'); await snap(p,'eurorack-drag-1280'); await p.mouse.up(); await p.waitForSelector('.rc-rail [data-rk-module="LADDER"]');
  assert.deepEqual([(await place('LADDER')).row,(await place('LADDER')).x],[1,20]); assert.equal(await steps(),n+1); assert.match(await p.locator('[data-rc-use="1"]').textContent(),/HP 7 of 84/);
  await p.fill('[data-rc-q]','envelope'); await p.locator('.rc-card',{has:p.locator('b',{hasText:/^ENVELOPE$/})}).click(); await p.waitForSelector('.rc-rail [data-rk-module="ENVELOPE"]'); await busy(p);

  // moved along the rail by the mouse and by the keyboard
  const t=await p.locator('[data-rk-title="LADDER"]').boundingBox(); await p.mouse.move(t.x+20,t.y+8); await p.mouse.down(); await p.mouse.move(t.x+20+hp*10,t.y+12,{steps:6}); await p.mouse.up(); assert.equal((await place("LADDER")).x,30);
  await p.locator('[data-rk-title="LADDER"]').click(); await p.locator('[data-rk-title="LADDER"]').focus(); await p.keyboard.press('ArrowRight'); assert.equal((await place("LADDER")).x,31); await p.keyboard.press('ArrowUp'); assert.equal((await place('LADDER')).row,0); assert.equal(await p.evaluate(()=>document.activeElement.dataset.rkTitle),'LADDER');

  // patched: the oscillator through the ladder, the envelope on its cutoff
  const jack=(m,n2)=>p.locator(`[data-rk-mod="${m}"]`).filter({has:p.locator('span',{hasText:new RegExp('^'+n2+'$')})}).first(), cord=async(a,b)=>{ await a.scrollIntoViewIfNeeded(); const x=await a.locator('i').boundingBox(); await p.mouse.move(x.x+x.width/2,x.y+x.height/2); await p.mouse.down(); const y=await b.locator('i').boundingBox(); await p.mouse.move((x.x+y.x)/2,(x.y+y.y)/2+20,{steps:3}); await p.mouse.move(y.x+y.width/2,y.y+y.height/2,{steps:5}); await p.mouse.up(); };
  const was=await render(); assert(was.rms>0.01); await cord(jack('OSCILLATOR','SAW'),jack('LADDER','IN')); assert.match(await note(),/OSCILLATOR SAW into LADDER IN/); await cord(jack('LADDER','OUT'),jack('VCA','IN 1')); assert.match(await note(),/LADDER OUT into VCA IN 1/);
  const now=await render(); assert(now.rms>0.01&&now.out.some((v,i)=>Math.abs(v-was.out[i])>0.01),'the ladder is heard');
  // under a held key a module is moved without a sound of its own; a cable taken out starts the key again
  { const struck=()=>p.evaluate(()=>window.struck); await p.evaluate(()=>{ window.struck=0; const on=S88.noteOn; S88.noteOn=(...a)=>{ ++window.struck; return on(...a); }; });
    await p.click('[data-rk-act="hold"]'); await p.locator('[data-rk-key="57"]').first().click(); const held=await struck(); assert(held>0,'the key is heard'); const x0=(await place('LADDER')).x;
    await p.locator('[data-rk-title="LADDER"]').focus(); await p.keyboard.press('ArrowRight'); assert.equal((await place('LADDER')).x,x0+1); assert.equal(await struck(),held,'moved, and not struck again'); await p.keyboard.press('ArrowLeft');
    await cord(jack('OSCILLATOR','SAW'),jack('VCA','IN 1')); assert(await struck()>held,'another patch is struck');
    // (an undo makes again only the panels it changes: the case and the others are the elements they were)
    await p.evaluate(()=>{ window.were=[...document.querySelectorAll('.rk-case, .rc-at')]; }); await undo(); const gone=await p.evaluate(()=>window.were.map(e=>e.isConnected)); assert(gone[0]&&gone.filter(x=>!x).length<=2,'kept '+gone); await p.click('[data-rk-act="hold"]'); }
  // a place with no room says so
  n=await steps(); await p.locator('[data-rk-title="LADDER"]').focus(); await p.keyboard.press('ArrowUp'); assert.equal(await steps(),n);

  // a module of one's own, as it is typed
  await p.click('[data-rc-act="write"]'); await p.waitForSelector('.rc-made .rc-mini'); const src=await p.inputValue('[data-rc-src]'); await p.fill('[data-rc-src]',src.replace('# @module TWO TONE','# @module')); await p.waitForSelector('.rc-made .is-bad'); assert(await p.locator('[data-rc-act="put"]').isDisabled());
  await p.fill('[data-rc-src]',src.replace('TWO TONE','MY TONE')); await p.waitForFunction(()=>/MY TONE/.test((document.querySelector('.rc-made .rc-mini')||{}).textContent||'')&&!document.querySelector('[data-rc-act="put"]').disabled); await snap(p,'eurorack-own-1280'); await p.click('[data-rc-act="put"]'); await p.waitForSelector('.rc-rail [data-rk-module="MY TONE"]'); assert((await g()).case.own['MY TONE']); await busy(p);

  // saved by name, passed on as SPL, and there after a reload with the same sound
  // (in a narrow bar Case and Save are in More)
  const save=async()=>{ if(!await p.locator('[data-rc-act="spl"]').first().isVisible()) await p.click('[data-rk-act="more"]'); await p.click('[data-rc-act="spl"]'); };
  await save(); await p.fill('[data-rc-name]','FIRST CASE'); await p.click('[data-rc-act="save"]'); await p.waitForSelector('[data-rc-load]'); const spl=await p.inputValue('[data-rc-spl]'); assert.match(spl,/let instrument =/);
  const kept=JSON.stringify((await g()).case), a=await render(); await p.waitForTimeout(1200); await p.again(); await p.waitForSelector('.rc-rail [data-rk-module="MY TONE"]'); await busy(p); assert.equal(JSON.stringify((await g()).case),kept); const b=await render(); assert(a.out.every((v,i)=>Math.abs(v-b.out[i])<1e-3),'the same sound');
  await p.click('[data-rk-sel="patch"]'); await p.fill('.rkk-modal .k-pick-search','acid'); await p.locator('.rkk-modal [role=option]').first().click(); await p.waitForSelector('[data-rk-module="ACID BOX"]'); await busy(p); await save(); await p.fill('[data-rc-spl]',spl); await p.click('[data-rc-act="use"]'); await p.waitForSelector('.rc-rail [data-rk-module="MY TONE"]'); assert.equal(JSON.stringify((await g()).case),kept,'the same case from its SPL');
  // as an instrument on its own face
  await p.evaluate(()=>{ setTimeout(()=>S88SplHome.act({do:'open_instrument',track:S88RackStudio.state.track})); }); // (the frame closes under it) await p.page.waitForSelector('.r-face .rc-rail .rk-mod'); await snap(p,'eurorack-window-1280');
  await p.enter('rack:eurorack-plucks'); await p.waitForSelector('[data-rk-module="LOW PASS GATE"]'); await busy(p); await p.waitForTimeout(400); await snap(p,'eurorack-1280');

  // a finger on a phone
  const phone=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}), q=await room(phone,'sys:eurorack',{errors}); q.setDefaultTimeout(20000); await q.waitForSelector('.rc-start'); await snap(q,'eurorack-start-390'); await q.locator('[data-rc-empty="0"]').tap(); await q.waitForSelector('.rc-drawer .rc-mini'); await busy(q);
  await q.locator('.rc-card',{has:q.locator('b',{hasText:/^ACID BOX$/})}).tap(); await q.waitForSelector('.rc-rail [data-rk-module="ACID BOX"]'); await busy(q); await q.waitForTimeout(300); await snap(q,'eurorack-390'); assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no wider than the phone');
  assert.deepEqual(errors,[]); console.log('the Eurorack builder in the browser: OK');
} finally { await browser.close(); }
