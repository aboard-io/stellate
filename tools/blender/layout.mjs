// The Matrix Cabinet as the Studio has it: every module's slots and controls (cabinet.json, which panel.js packs), one
// module's own markup, and the packed 1004 as numbers for Blender.  NODE_PATH=$(npm root -g) node tools/blender/layout.mjs
// It also measures how full each panel is now, with the same count panel.js uses for its own.
import {writeFileSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium, studio} from '../../tests/browser/site.mjs';
import './type.js'; import './panel.js';

const here = fileURLToPath(new URL('.', import.meta.url)), rack = 'matrix-cabinet-brass';
// a cap says what it moves, and two that go together share a colour (WIDTH and PULSE): the colours are ui/kit/rack-faces.js's. What none of these names keeps the module's
const CAPS = [[/^FINE|^LEVEL|^GAIN/,'white'],[/^(TUNE|RATE|FREQ|CUTOFF|TRANSPOSE)/,'blue'],[/^WIDTH|^SAW PULSE/,'yellow'],[/^PWM|^RES|^DRIVE/,'orange'],[/^FM|AMT|^MODULATE/,'violet'],
  [/^SINE|^LAG|^SPEED|^RELEASE/,'sky'],[/^TRI|^SUSTAIN/,'green'],[/^SQUARE|^IN \d/,'silver'],[/^SAW|^ATTACK/,'red'],[/^PULSE|^DECAY/,'yellow'],[/^A\d/,'red'],[/^B\d/,'yellow'],[/^C\d/,'sky']];
const browser = await chromium.launch(), page = await browser.newPage({viewport:{width:1600,height:1100}});
await page.goto(studio('index.html')+'#/open/room/'+rack);
const ready = ()=>page.waitForFunction(()=>document.querySelector('.mx-slot')&&!S88RackStudio.state.busy,null,{timeout:40000}); await ready(); await page.waitForTimeout(500);
// (the one matrix module the cabinet does not hold)
if (!await page.evaluate(()=>[...document.querySelectorAll('.mx-mod .rk-title')].some(t=>/1046/.test(t.textContent)))) { await page.click('[data-rk-sel="add"]'); await page.fill('.rkk-modal .k-pick-search','1046'); await page.waitForTimeout(400); await page.keyboard.press('Enter'); await page.waitForTimeout(1500); await ready(); }
await page.addScriptTag({path:join(here,'type.js')}); await page.addScriptTag({path:join(here,'panel.js')});
const got = await page.evaluate(caps=>{
  const k = S88RackStudio.state.scale, C = S88RackFaces.COLOURS;
  return [...document.querySelectorAll('.mx-mod')].map(m=>{
    const mod = m.querySelector('.rk-mod'), R = mod.getBoundingClientRect(), name = m.querySelector('.rk-title').textContent, job = getComputedStyle(mod).getPropertyValue('--rk-cap').trim(), boxes = [];
    const box = r=>[(r.left-R.left)/k,(r.top-R.top)/k,(r.right-R.left)/k,(r.bottom-R.top)/k], ink = e=>{ const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); if (q.width) boxes.push(box(q)); };
    const slot = s=>({name:s.querySelector('b').textContent, out:s.classList.contains('is-out'), line:+s.dataset.mxLine});
    const c = [...m.querySelectorAll('.hw-ctl,.rk-sw')].map(e=>{
      const label = (e.getAttribute('aria-label')||'').replace(/: (on|off)$/i,''), n = (label.startsWith(name)?label.slice(name.length):label).trim(), d = e.dataset, hit = caps.find(q=>new RegExp(q[0]).test(n)), colour = hit?C[hit[1]]:job;
      e.querySelectorAll('.hw-lbl,.hw-val,.rkf-ends b,:scope > span').forEach(t=>{ if (!t.children.length&&t.textContent) ink(t); });
      if (e.classList.contains('rk-sw')) { boxes.push(box(e.querySelector('i').getBoundingClientRect())); return {kind:'switch',name:n,label,job,on:e.classList.contains('is-on')}; }
      const slider = e.classList.contains('hw-slider'), g = e.querySelector(slider?'.hw-sl-marks':'.hw-knob-svg').getBoundingClientRect(); if (slider) { boxes.push(box(g)); boxes.push(box(e.querySelector('.hw-sl-cap').getBoundingClientRect())); } else { const b = box(g); boxes.push([(b[0]+b[2])/2,(b[1]+b[3])/2,(b[2]-b[0])/2]); }
      e.querySelectorAll('.hw-knob-svg text').forEach(ink); const at = e.closest('.rk-row')?.querySelector('em .rkf-ends')||e.querySelector('.rkf-ends')||e.parentNode.querySelector('.rkf-ends'), text = [...e.querySelectorAll('.hw-knob-svg text')], ends = text.length===2?text.map(t=>t.textContent):at&&[...at.querySelectorAll('b')].map(b=>b.textContent), a = v=>+e.getAttribute('aria-value'+v);
      if (ends&&slider) ends.reverse(); if (ends&&parseFloat(ends[0].replace('−','-'))>parseFloat(ends[1])) ends.reverse();
      return {kind:slider?'slider':'knob',name:n,label,job,colour,min:a('min'),max:a('max'),value:a('now'),text:e.getAttribute('aria-valuetext'),step:+d.hwStep,def:+d.hwDef,curve:d.hwCurve,unit:d.hwUnit,notches:+d.hwNotches||0,...(ends&&ends.length===2?{ends}:{})};
    });
    m.querySelectorAll('.rk-row em,.rkf-col').forEach(ink); const top = m.querySelector('.rk-body').getBoundingClientRect(), y0 = (top.top-R.top)/k, h = R.height/k-y0, q = S88Panel.fill(boxes.map(b=>b.length===3?[b[0],b[1]-y0,b[2]]:[b[0],b[1]-y0,b[2],b[3]-y0]),R.width/k,h);
    return {name,job,row:+m.closest('.rk-rail').dataset.rkRow,a:[...m.querySelectorAll('.is-a .mx-slot')].map(slot),b:[...m.querySelectorAll('.is-b .mx-slot')].map(slot),c,was:{w:Math.round(R.width/k),share:+q.share.toFixed(3),blank:[q.blank.w,q.blank.h],square:q.square},html:/1004 OSC 1/.test(name)?m.outerHTML:undefined};
  });
},CAPS.map(([re,c])=>[re.source,c]));
await browser.close();
const one = got.find(m=>m.html); writeFileSync(join(here,'module-1004.html'),one.html+'\n'); for (const m of got) delete m.html;
writeFileSync(join(here,'cabinet.json'),'[\n'+got.map(m=>JSON.stringify(m)).join(',\n')+'\n]\n');
writeFileSync(join(here,'module-1004.json'),JSON.stringify(globalThis.S88Panel.parts(one))+'\n');
for (const m of got) { const q = globalThis.S88Panel.pack(m); console.log(m.name.padEnd(16), `slots ${m.a.length}/${m.b.length}`.padEnd(12), `controls ${m.c.length}`.padEnd(12), `width ${m.was.w} -> ${q.W} (slots need ${q.least})`.padEnd(38), q.rows.map(r=>r.cells.length+(r.r?'k'+(2*r.r).toFixed(0):r.slide?'s':'w')+'x'+r.h.toFixed(0)).join(' ')); }
