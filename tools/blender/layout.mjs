// A module as the Studio lays it out, for the Blender pictures and their demo: where each part is, what it stands at, and
// the module's own markup.  NODE_PATH=$(npm root -g) node tools/blender/layout.mjs [part of a module's name] [a rack]
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium, studio} from '../../tests/browser/site.mjs';

const here = fileURLToPath(new URL('.', import.meta.url)), want = process.argv[2]||'1004', rack = process.argv[3]||'matrix-cabinet-brass';
const LINES = ['#d3281f','#c85a00','#8f6b00','#2f7d14','#007a5e','#0070a8','#2b4fd8','#7a2fd0','#c01c80','#14171b'];
// a knob's cap, or a slider's, says what it moves, and two that go together share one (WIDTH and PULSE LVL): the colours are ui/kit/rack-faces.js's. What none of these names keeps the module's
const CAPS = [[/^FINE/,'white'],[/^(TUNE|RATE|FREQ)/,'blue'],[/^WIDTH/,'yellow'],[/^PWM/,'orange'],[/^FM|AMT/,'violet'],
  [/^SINE/,'sky'],[/^TRI/,'green'],[/^SQUARE/,'silver'],[/^SAW/,'red'],[/^PULSE/,'yellow']];
const browser = await chromium.launch(), page = await browser.newPage({viewport:{width:1600,height:1100}});
await page.goto(studio('index.html')+'#/open/room/'+rack);
await page.waitForFunction(()=>document.querySelector('.mx-slot')&&!S88RackStudio.state.busy,null,{timeout:40000}); await page.waitForTimeout(500);
const got = await page.evaluate(([want,caps])=>{
  const m = [...document.querySelectorAll('.mx-mod')].find(x=>x.querySelector('.rk-title').textContent.includes(want)), R = m.getBoundingClientRect(), k = S88RackStudio.state.scale;
  const C = S88RackFaces.COLOURS; m.querySelectorAll('.hw-ctl').forEach(k=>{ const f = caps.find(c=>new RegExp(c[0]).test(k.querySelector('.hw-lbl').textContent)); if (f) k.dataset.cap = C[f[1]]; });
  const mid = e=>{ const r = e.getBoundingClientRect(); return {x:+((r.left+r.width/2-R.left)/k).toFixed(2), y:+((r.top+r.height/2-R.top)/k).toFixed(2), w:+(r.width/k).toFixed(2), h:+(r.height/k).toFixed(2)}; };
  const all = (s,f)=>[...m.querySelectorAll(s)].map(f), colour = getComputedStyle(m.querySelector('.rk-mod')).getPropertyValue('--rk-cap').trim();
  return {size:[R.width/k,R.height/k].map(Math.round), colour, html:m.outerHTML,
    knobs:all('.hw-knob',e=>({...mid(e.querySelector('.hw-knob-cap')), ...(e.dataset.cap?{colour:e.dataset.cap}:{}), turn:+/rotate\(([-\d.]+)/.exec(e.querySelector('.hw-knob-rotor').getAttribute('transform'))[1]})),
    sliders:all('.hw-slider',e=>({colour:e.dataset.cap, slot:mid(e.querySelector('.hw-sl-slot')), cap:mid(e.querySelector('.hw-sl-cap'))})),
    switches:all('.rk-sw',e=>({...mid(e.querySelector('i')), on:e.classList.contains('is-on')})),
    matrix:all('.mx-slot',e=>({...mid(e), top:e.closest('.is-a')?3:61, cap:mid(e.querySelector('i')), line:+e.dataset.mxLine, out:e.classList.contains('is-out')}))};
},[want,CAPS.map(([re,c])=>[re.source,c])]);
await browser.close();
const [W,H] = got.size, plate = 213, slots = [], caps = [];
for (const s of got.sliders) { slots.push({x:s.slot.x,y:s.slot.y,w:4.6,h:s.slot.h+6,r:2.3}); caps.push({kind:'slider',x:s.cap.x,y:s.cap.y,colour:s.colour||got.colour}); }
for (const s of got.switches) { slots.push({x:s.x,y:s.y,w:14,h:24,r:1.5}); caps.push({kind:'thumb',x:s.x,y:s.y+(s.on?-6.2:6.2),colour:got.colour}); }
for (const s of got.matrix) { const top = s.y-s.h/2+s.top; slots.push({x:s.x,y:top+74.5,w:3.8,h:149,r:1.9}); caps.push({kind:'matrix',x:s.x,y:s.cap.y,colour:s.line?LINES[s.line-1]:s.out?'#4b5159':'#f4f4f2'}); }
const screws = [[9,plate+15],[W-9,plate+15],[9,plate+361],[W-9,plate+361]].map(([x,y])=>({x,y}));
writeFileSync(join(here,`module-${want}.json`), JSON.stringify({size:got.size,colour:got.colour,knobs:got.knobs,slots,caps,screws})+'\n');
writeFileSync(join(here,`module-${want}.html`), got.html+'\n');
console.log(want, got.size, got.knobs.length+' knobs', caps.length+' caps');
