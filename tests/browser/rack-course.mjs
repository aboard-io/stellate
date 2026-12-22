// The racks and the courses by keyboard: a cable taken, put in and let go; a module and a patch chosen by picture; every
// control named and inside a phone's screen.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const p=await browser.newPage({viewport:{width:1280,height:900}}), errors=[];
  p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(20000);
  const open=async hash=>{ await p.goto('about:blank'); await p.goto(studio('index.html')+hash); await p.waitForFunction(()=>window.S88SplHome?.ui.ready); };
  const here=()=>p.evaluate(()=>document.activeElement.getAttribute('aria-label')||''), focus=q=>p.locator(q).first().focus();
  const unnamed=box=>p.evaluate(q=>[...document.querySelectorAll(q+' button,'+q+' [role=slider],'+q+' select,'+q+' input')].filter(e=>e.offsetParent&&!(e.getAttribute('aria-label')||e.textContent.trim()||e.labels?.length)).length,box);

  // ---- the Eurorack
  await open('#/rack'); await p.waitForSelector('.er-module');
  assert.equal(await unnamed('.rk-page'),0,'every control of the rack has a name');
  const cables=()=>p.evaluate(()=>S88Eurorack.getRig().cables.length), was=await cables();
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.er-module')].map(m=>m.querySelectorAll('[data-er-jack][tabindex="0"]').length)),[1,1,1,1],'one jack a module is a Tab stop');
  await focus('[data-er-jack="mst:div4_out"]'); await p.keyboard.press('Enter'); assert(await p.locator('.is-holding-out').count(),'a cable in hand');
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.erJack),'mst:div4_out','the keyboard stays where it was');
  await focus('[data-er-jack="df1:trig_in"], .er-mod-dfam [data-er-dir="in"]:not(.is-patched)'); const to=await p.evaluate(()=>document.activeElement.dataset.erJack); await p.keyboard.press('Enter');
  assert.equal(await cables(),was+1,'put in with Enter'); assert.match(await here(),/from S88-MASTER/); assert.equal(await p.evaluate(()=>document.activeElement.dataset.erJack),to);
  await p.keyboard.press('Delete'); assert.equal(await cables(),was,'Delete pulls it out');
  await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); assert.equal(await p.locator('.is-holding-in').count(),0,'Escape lets go');
  await p.keyboard.press('ArrowDown'); assert.notEqual(await p.evaluate(()=>document.activeElement.dataset.erJack),to,'the arrows go to the next jack');
  await p.keyboard.press('Tab'); assert.equal(await p.evaluate(()=>S88Eurorack.getRig().flipped||false),false,'Tab moves on; it does not turn the rack round');
  await p.click('[data-er-add]'); await p.waitForSelector('.rkk-modal svg'); await p.keyboard.press('Escape'); assert.equal(await p.locator('.rkk-modal').count(),0); assert(await p.evaluate(()=>document.activeElement.matches('[data-er-add]')),'the window gives the keyboard back');
  await p.click('[data-er-add]'); await p.click('.rkk-modal [role=option]:has-text("BOOM BOX")'); assert.equal(await p.locator('.er-module').count(),5);
  await p.click('[data-er-preset]'); await p.click('.rkk-modal [role=option]:has-text("ACID")'); assert.equal(await p.locator('.er-mod-acid303').count(),1,'a patch by its picture');

  // ---- a cabinet
  await open('#/open/room/cabinet-15'); await p.waitForFunction(()=>document.querySelector('.rk-mod')&&!S88RackStudio.state.busy);
  assert.equal(await unnamed('.rk-page'),0,'every control of the cabinet has a name');
  const wires=()=>p.evaluate(()=>S88RackStudio.state.rack3.cables.length), n=await wires();
  const ends=await p.evaluate(()=>{ const m=S88RackStudio.state.rack3.modules, free=(x,dir)=>x.jacks.some(j=>j.dir===dir&&!j.wired), a=m.find(x=>x.face&&free(x,'out')&&!x.jacks.some(j=>j.dir==='in'&&j.wired)), b=[...m].reverse().find(x=>x!==a&&x.face&&free(x,'in')); const s=(x,dir)=>{ const j=x.jacks.find(q=>q.dir===dir&&!q.wired); return `[data-rk-jack="${dir}|${j.node}|${j.port}"]`; }; return [s(a,'out'),s(b,'in')]; });
  await focus(ends[0]); await p.keyboard.press('Enter'); await focus(ends[1]); await p.keyboard.press('Enter'); assert.equal(await wires(),n+1,'a cable by two Enters'); assert.match(await here(),/, input, from /);
  await p.keyboard.press('Delete'); assert.equal(await wires(),n,'and out by Delete');
  await p.click('[data-rk-sel="patch"]'); await p.waitForFunction(()=>document.querySelector('.rkk-modal .k-pick-opt svg')); await p.keyboard.press('Escape');

  await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(300); assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'inside a phone');
  assert.deepEqual(errors,[]); console.log('the racks and courses by keyboard: OK');
} finally { await browser.close(); }
