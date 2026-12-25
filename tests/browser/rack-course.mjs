// The racks by keyboard: a cable taken, put in and let go; a module and a patch chosen by picture; every
// control named and inside a phone's screen.
import assert from 'node:assert/strict';
import {chromium} from './site.mjs';
import {room} from './room.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const errors=[], p=await room(browser,'rack:eurorack',{errors,viewport:{width:1280,height:900}}); p.setDefaultTimeout(20000);
  const here=()=>p.evaluate(()=>document.activeElement.getAttribute('aria-label')||''), focus=q=>p.locator(q).first().focus();
  const unnamed=box=>p.evaluate(q=>[...document.querySelectorAll(q+' button,'+q+' [role=slider],'+q+' select,'+q+' input')].filter(e=>e.offsetParent&&!(e.getAttribute('aria-label')||e.textContent.trim()||e.labels?.length)).length,box);

  // ---- the Eurorack: the keyboard's way, and its knobs' sizes, caps and colours
  await p.waitForFunction(()=>document.querySelector('.rc-rail .rk-mod')&&!S88RackStudio.state.busy);
  assert.equal(await unnamed('.rk-page'),0,'every control of the case has a name');
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.rk-mod')].filter(m=>m.querySelector('[data-rk-jack]')).map(m=>m.querySelectorAll('[data-rk-jack][tabindex="0"]').length).filter(n=>n!==1)),[],'one jack a module is a Tab stop');
  const worn=await p.evaluate(()=>['lg','md','sm'].map(z=>[...new Set([...document.querySelectorAll('.rc-rail .pt-knob.hw-sz-'+z)].map(k=>k.dataset.model+'/'+k.querySelector('.pt-seat').style.getPropertyValue('--cap')))].length)); assert(worn.every(n=>n>=2),'three sizes, each in more than one cap: '+worn);
  await p.click('[data-rc-act="modules"]'); await p.fill('[data-rc-q]','folder'); await p.waitForSelector('.rc-card .pt-knob.hw-sz-lg'); await p.click('[data-rc-act="modules"]');

  // ---- a cabinet
  await p.enter('rack:cabinet-15'); await p.waitForFunction(()=>document.querySelector('.rk-mod')&&!S88RackStudio.state.busy);
  assert.equal(await unnamed('.rk-page'),0,'every control of the cabinet has a name');
  const wires=()=>p.evaluate(()=>S88RackStudio.state.rack3.cables.length), n=await wires();
  const ends=await p.evaluate(()=>{ const m=S88RackStudio.state.rack3.modules, free=(x,dir)=>x.jacks.some(j=>j.dir===dir&&!j.wired), a=m.find(x=>x.face&&free(x,'out')&&!x.jacks.some(j=>j.dir==='in'&&j.wired)), b=[...m].reverse().find(x=>x!==a&&x.face&&free(x,'in')); const s=(x,dir)=>{ const j=x.jacks.find(q=>q.dir===dir&&!q.wired); return `[data-rk-jack="${dir}|${j.node}|${j.port}"]`; }; return [s(a,'out'),s(b,'in')]; });
  await focus(ends[0]); await p.keyboard.press('Enter'); await focus(ends[1]); await p.keyboard.press('Enter'); assert.equal(await wires(),n+1,'a cable by two Enters'); assert.match(await here(),/, input, from /);
  await p.keyboard.press('Delete'); assert.equal(await wires(),n,'and out by Delete');
  await p.click('[data-rk-sel="patch"]'); await p.waitForFunction(()=>document.querySelector('.rkk-modal .k-pick-opt svg')); await p.keyboard.press('Escape');
  const more=p.locator('[data-rk-act="more"]'); assert.equal(await more.getAttribute('aria-expanded'),'false');
  await more.click(); assert.equal(await more.getAttribute('aria-expanded'),'true'); assert.equal(await unnamed('.rk-page'),0,'every control in More has a name');
  await p.keyboard.press('Escape'); assert.equal(await more.getAttribute('aria-expanded'),'false'); assert.equal(await p.evaluate(()=>document.activeElement?.dataset.rkAct),'more','Escape returns focus to More');

  await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(300); assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'inside a phone');
  assert.deepEqual(errors,[]); console.log('the racks by keyboard: OK');
} finally { await browser.close(); }
