// The cabinets in the rack page (ui/rack-studio.js): every rack file opened as a room stands there as
// panels and is heard from the engine; and in each cabinet a cable is patched by hand, a control turned, a module added
// and moved, each undone in one step, and the rack is there again after a reload. ONLY=west-cabinet takes one.
// (the matrix cabinet has no cables: matrix.mjs works it; eurorack.mjs builds a case)
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium, root} from './site.mjs';
import {room} from './room.mjs';

const data=JSON.parse(readFileSync(join(root,'ui/spl/racks.json'),'utf8')), only=process.env.ONLY;
const WHOLE=['silverfish','walnut','quintet','field-case','orrery','snapper','basement','cricket','tandem','taproot','triphammer','chandelier','promenade','turnstile','vespers','wave-cube','bellwether','roundelay','brigade','spindrift','drone-lab', 'fourth-hand', 'sextant', 'stellate-85']; // (an instrument that is one module, with a panel of its own: classics.mjs)
const racks=data.racks.filter(r=>!only||r.id===only), cabinets=[...new Set(racks.map(r=>r.cabinet).filter(Boolean))].filter(id=>!['matrix-cabinet','eurorack',...WHOLE].includes(id)&&(!only||id===only));
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const errors=[]; let p=await room(browser,'rack:'+racks[0].id,{errors,viewport:{width:1440,height:1000}}); p.setDefaultTimeout(20000);
  const entry=()=>p.evaluate(()=>{ const s=S88.song, at=S88Racks.rackAt(s,S88RackStudio.state.track); return JSON.stringify(s.micro[at.design].graph); });
  const wires=async()=>JSON.parse(await entry()).wires.length;
  /** the loudest the page gets with a key held for up to three seconds */
  const heard=key=>p.evaluate(async n=>{
    const b=document.querySelector(`[data-rk-key="${n}"]`)||document.querySelector('[data-rk-key], [data-sb-midi]'), /* (a rack with a keyboard of its own begins where it likes) */ peak=()=>{ const w=S88Web.masterScope(); let m=0; for (const v of w||[]) m=Math.max(m,Math.abs(v)); return m; };
    b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,isPrimary:true})); let top=0; const end=performance.now()+3000;
    while (performance.now()<end&&(top<0.02||performance.now()<end-2400)) { await new Promise(r=>setTimeout(r,40)); top=Math.max(top,peak()); }
    document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true})); return top;
  },key);

  // every rack file, by its address
  for (const r of racks) {
    await p.enter('rack:'+r.id);
    await p.waitForFunction(()=>document.querySelector('[data-rk-module]')&&!S88RackStudio.state.busy).catch(()=>assert.fail(r.id+' did not open'));
    const got=await p.evaluate(()=>({design:S88.song.micro[S88Racks.rackAt(S88.song,S88RackStudio.state.track).design].name, mods:document.querySelectorAll('[data-rk-module]').length, cables:document.querySelectorAll('.rk-cable').length, whole:!!document.querySelector('.cl-face, .wh-sheet'), want:S88RackStudio.state.rack3.cables.length, bad:S88RackStudio.state.bad, patch:document.querySelector('[data-rk-sel="patch"]').value}));
    assert.equal(got.design,r.design,r.id); assert.equal(got.patch,r.id); assert(!got.bad,r.id); if (!got.whole) { assert(got.mods>=4,r.id+' panels '+got.mods); assert.equal(got.cables,got.want,r.id+' cables drawn'); } // (a whole instrument is one panel: rack-whole.mjs)
    if (r.id==='eurorack-sympathy') continue; // (an effect: silent until it hangs on a track, tests/rack-files.test.mjs)
    const level=await heard(48); assert(level>0.01&&level<=1,`${r.id} is heard: ${level}`);
  }

  // each cabinet worked by hand
  for (const id of cabinets) {
    await p.page.close(); p=await room(await browser.newContext({viewport:{width:1440,height:1000}}),'sys:eurorack',{errors}); p.setDefaultTimeout(20000); await p.waitForSelector(`[data-rk-tab="${id}"]`);
    await p.click(`[data-rk-tab="${id}"]`); await p.waitForFunction(()=>document.querySelector('.rk-cable')&&!S88RackStudio.state.busy);
    const was=await entry(), n=await wires(), undo=()=>p.page.getByRole('button',{name:'Undo',exact:true}).click();
    // a cable: from the output of a module nothing feeds (so no loop) to a free input, by two clicks, then by a drag
    const ends=await p.evaluate(()=>{ const m=S88RackStudio.state.rack3.modules, free=(x,dir)=>x.jacks.some(j=>j.dir===dir&&!j.wired), a=m.find(x=>x.face&&free(x,'out')&&!x.jacks.some(j=>j.dir==='in'&&j.wired)), b=[...m].reverse().find(x=>x!==a&&x.face&&free(x,'in'));
      const s=(x,dir)=>{ const j=x.jacks.find(q=>q.dir===dir&&!q.wired); return `[data-rk-jack="${dir}|${j.node}|${j.port}"]`; }; return a&&b?[s(a,'out'),s(b,'in')]:null; });
    assert(ends,id+' has two free jacks');
    await p.locator(ends[0]).click(); await p.locator(ends[1]).click();
    assert.equal(await wires(),n+1,id+' a cable by two clicks'); await undo(); assert.equal(await entry(),was,id+' one undo takes it out');
    await p.locator(ends[1]).dragTo(p.locator(ends[0])); assert.equal(await wires(),n+1,id+' a cable dragged from the input');
    // pulled out by its plug: clicked, then dropped on an empty place
    await p.locator(ends[1]).click(); await p.locator('.rk-note').click(); assert.equal(await wires(),n,id+' unplugged');
    await undo(); assert.equal(await wires(),n+1);
    // a knob: turned by hand, written once
    const knob=p.locator('.rk-case .pt-knob .pt-hit').nth(1), before=await entry(), depth=await p.evaluate(()=>S88Doc.history.length);
    await knob.scrollIntoViewIfNeeded(); const at=await knob.boundingBox(); await p.mouse.move(at.x+at.width/2,at.y+at.height/2); await p.mouse.down(); await p.mouse.move(at.x+at.width/2,at.y-20,{steps:6}); await p.mouse.move(at.x+at.width/2,at.y+at.height+30,{steps:8}); await p.mouse.up();
    await p.waitForTimeout(800); const turned=await entry(); assert.notEqual(turned,before,id+' a knob'); assert.equal(await p.evaluate(()=>S88Doc.history.length),depth+1,id+' one step for the whole turn');
    await undo(); assert.equal(await entry(),before,id+' the knob undone'); assert.equal(await p.locator('[data-rk-module]').count()>4,true);
    // a module in, moved and out again
    const count=await p.locator('[data-rk-module]').count(); await p.click('[data-rc-act="modules"]'); await p.fill('[data-rc-q]','ladder'); await p.keyboard.press('Enter');
    await p.waitForFunction(c=>document.querySelectorAll('[data-rk-module]').length===c+1,count); const with1=await entry();
    await p.click('[data-rk-act="left"]'); assert.notEqual(await entry(),with1,id+' moved left'); await p.click('[data-rk-act="down"]');
    // (the arrows go as far as the row does, and at its end say there is nowhere to go)
    const way=async w=>await p.getAttribute(`[data-rk-act="${w}"]`,'aria-disabled')==='false'; let far=0; while(await way('left')&&far<60) { const e=await entry(); await p.click('[data-rk-act="left"]'); assert.notEqual(await entry(),e,id+' an arrow that is lit moves it'); far++; }
    assert(far<60,id+' the row has an end'); { const e=await entry(); await p.click('[data-rk-act="left"]',{force:true}); assert.equal(await entry(),e,id+' at the end'); }
    // kept: the page opened again has the cable and the module
    await p.waitForTimeout(1200); const kept=await entry(); await p.again();
    // (the page may open at the rack itself, which has no tabs)
    const tab=p.locator(`[data-rk-tab="${id}"]`); await tab.or(p.locator('.rk-cable').first()).first().waitFor({state:'attached'}); if (await tab.count()) await tab.click(); await p.waitForSelector('.rk-cable',{state:'attached'});
    assert.equal(await entry(),kept,id+' is there after a reload'); assert.equal(await p.locator('[data-rk-module]').count(),count+1);
    assert((await heard(48))>0.01,id+' still sounds');
    await p.click('[data-rk-module].is-sel [data-rk-title]',{timeout:1}).catch(()=>{});
  }
  // on a phone the page stays inside its screen, and the cabinet scrolls in its own view
  await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(300);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log(`the cabinets in the browser: OK (${racks.length} racks, ${cabinets.length} worked)`);
} finally { await browser.close(); }
