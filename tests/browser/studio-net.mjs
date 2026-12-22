// The editor of a patch of models, on units as the engine describes them: what it writes is the patch's own form.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const b=await chromium.launch();
try {
  const p=await b.newPage({viewport:{width:1280,height:900}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
  await p.goto(studio('index.html')+'#/'); await p.waitForFunction(()=>window.S88SplHome&&S88SplHome.ui.ready&&window.S88Net,null,{timeout:60000}); await p.addScriptTag({url:'kit/net-sample.js'});
  await p.evaluate(()=>{ const el=window.el=document.createElement('div'); el.style.cssText='position:fixed;inset:0;z-index:9999;background:#fff'; document.body.append(el);
    window.spec={name:'net',units:S88NetSample,net:{v:2,slots:[{unit:'reed'},{unit:'bow'},{unit:'string'}],cables:[['note.press','reed.breath',.3]]},check:async n=>({ok:n.slots.length<4,why:'Too many',slots:n.slots.length}),on:(n,d)=>{ spec.net=n; window.done=d; S88Kit.update(el,spec); }}; S88Kit.mount(el,spec); });
  const net=()=>p.evaluate(()=>spec.net), press=async(...ks)=>{ for (const k of ks) { await p.locator('.kn-map [data-k="'+k+'"]').focus(); await p.keyboard.press('Enter'); } };
  // two players cannot be joined; a player and a string can, and hold is the kind for two mechanical ports
  await press('ports1.hair'); assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.kn .kp-so.is-open')].map(x=>x.dataset.k).filter(k=>/^ports[01]/.test(k))),[]);
  await press('ports2.contact'); assert.deepEqual((await net()).joints,[['bow.hair','string.contact','hold']]);
  // its kind and its amount are written in the joint
  await p.locator('.kn-side [data-k="Kindspring"]').click(); assert.equal((await net()).joints[0][2],'spring');
  await p.locator('.kn-side .kp-set input').press('ArrowLeft'); assert.equal((await net()).joints[0][3].amount,.99);
  // a cable to an input that is not on the box yet: it asks which
  await press('outnote.slide','ins2.+'); await p.locator('.kn-side select[aria-label="Which input"]').selectOption('tune'); await p.locator('.kn-side [data-k="join"]').click();
  assert.deepEqual((await net()).cables.at(-1),['note.slide','string.tune',.3]); assert.equal(await p.locator('.kn-map [data-k="ins2.tune"]').count(),1);
  // an input is set in its own unit; a unit's cables and joints leave with it
  await p.locator('.kn-side select[aria-label="Unit in hand"]').selectOption('s2'); await p.locator('.kn-side [data-k="vtune"]').press('ArrowRight'); assert((await net()).slots[2].set.tune>0);
  await p.locator('.kn-side [data-k="del"]').click(); assert.deepEqual((await net()).joints,[]); assert.deepEqual((await net()).cables,[['note.press','reed.breath',.3]]);
  // a unit is added by name, twice under two names, and the engine's word is shown
  for (let i=0;i<2;i++) { await p.locator('.kn-bar [data-k="add"]').click(); await p.keyboard.type('body'); await p.keyboard.press('Enter'); }
  assert.deepEqual((await net()).slots.slice(2).map(s=>[s.name,s.unit]),[[undefined,'body'],['body 2','body']]); await p.waitForFunction(()=>document.querySelector('.kn-say').textContent==='Too many');
  // a cube: two corners, a place between them, and what moves it; a corner's edits stay in the corner
  await p.locator('.kn-bar [data-k="cube"]').click(); let n=await net(); assert.equal(n.cube.length,2); assert.equal(n.slots,undefined);
  await p.locator('.kn-side select[aria-label="Unit in hand"]').selectOption('s0'); await p.locator('.kn-side [data-k="del"]').click(); n=await net(); assert.deepEqual(n.cube.map(c=>c.slots.length),[4,3]);
  await p.locator('.kn-pad').click({position:{x:48,y:10}}); assert(Math.abs((await net()).place[0]-.5)<.03); await p.locator('.kn-axes select').selectOption('note.slide'); assert.deepEqual((await net()).paths,[['note.slide','x',1]]);
  await p.setViewportSize({width:390,height:844}); assert.equal(await p.evaluate(()=>[...document.querySelectorAll('.kn *')].filter(x=>x.getBoundingClientRect().right>391&&x.checkVisibility()&&!x.closest('svg')).length),0);
  assert.deepEqual(errors,[]);
  console.log('ok: the patch editor: joints, cables, inputs, units, a cube, at 390 px too');
} finally { await b.close(); }
