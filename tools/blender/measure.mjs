// The ways to turn a knob, measured: NODE_PATH=$(npm root -g) node tools/blender/measure.mjs RENDERS [ms a run]
// Likeness: each way at 6x and 2 pixels a point, against the strip's own whole renders. Cost: N knobs all turning.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium, serve, root} from '../../tests/browser/site.mjs';
const from = process.argv[2], wait = Number(process.argv[3])||4000, site = await serve(root), args = ['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist'];
let browser = await chromium.launch({args}), page = await browser.newPage({viewport:{width:1100,height:900}});
await page.goto(site+'tools/blender/demo.html'); await page.waitForSelector('html[data-ready]',{state:'attached'});
console.log('dyeing', await page.evaluate(()=>S88Rendered.state.ms), 'ms;', (await page.evaluate(()=>S88Rendered.state.bytes)/1e6).toFixed(1), 'MB decoded if every picture of both sizes is on screen,', (await page.evaluate(()=>S88Rendered.state.small)/1e6).toFixed(1), 'MB up to 200%');
// ---- the pointer against the value, read from the page
for (const [i,name] of ['min','middle','max'].entries()) {
  await page.locator('#ends button').nth(i).click();
  console.log('pointer at', name, await page.evaluate(()=>[...document.querySelectorAll('#new .pn-knob')].map(k=>{ const d=k.dataset, u=S88HwControls.normFor(k.getAttribute('aria-valuenow'),d.hwMin,d.hwMax,d.hwCurve), m=new DOMMatrix(getComputedStyle(k.querySelector('.r3-ptr')).transform), a=Math.atan2(m.b,m.a)*180/Math.PI, off=Math.abs(((a-(-135+270*u))%360+540)%360-180); return off.toFixed(2); }).join(' ')), 'degrees off');
}
// ---- the module in parts against the module rendered whole, without its letters and lines
await page.locator('#ends button').nth(3).click(); await page.setViewportSize({width:1100,height:1100}); await page.evaluate(()=>scrollTo(0,0));
await page.addStyleTag({content:'#new svg,#new .pn-bar,#new .pn-fill{visibility:hidden!important}#new .pn-mod::after{display:none}#new,#whole{position:fixed!important;left:0;top:0;margin:0!important;z-index:99}.is-shot{z-index:100!important}'});
{ const pic = async s=>{ await page.evaluate(s=>{ document.querySelectorAll('.is-shot').forEach(e=>e.classList.remove('is-shot')); document.querySelector(s).classList.add('is-shot'); },s); return 'data:image/png;base64,'+(await page.locator(s).screenshot()).toString('base64'); }, a = await pic('#new'), b = await pic('#whole');
  console.log('module in parts, unlike the one render:', await page.evaluate(async([a,b])=>{ const px=async s=>{ const i=new Image(); i.src=s; await i.decode(); const c=document.createElement('canvas'); c.width=154; c.height=663; const g=c.getContext('2d'); g.drawImage(i,0,0,154,663); return g.getImageData(0,0,154,663).data; }; const p=await px(a),q=await px(b); let t=0,d=0; for(let i=0;i<p.length;i+=4) for(let k=0;k<3;++k){ t+=Math.abs(p[i+k]-q[i+k]); d+=p[i+k]-q[i+k]; } return (t/(p.length*0.75)).toFixed(2)+' of 255, brighter by '+(d/(p.length*0.75)).toFixed(2); },[a,b])); }
// ---- likeness
const url = f => 'data:image/png;base64,'+readFileSync(f).toString('base64');
await page.evaluate(async()=>{ await S88Rendered.load(n=>`parts/${n}.webp`,['#ffffff']); document.body.innerHTML='<div id="s" class="r3 is-near" style="position:relative;width:576px;height:576px;background:#dfe3e6;overflow:hidden"></div>'; });
const diff = (a,b,inside)=>page.evaluate(async([a,b,inside])=>{ const px=async s=>{ const i=new Image(); i.src=s; await i.decode(); const c=document.createElement('canvas'); c.width=c.height=576; const g=c.getContext('2d'); g.fillStyle='#dfe3e6'; g.fillRect(0,0,576,576); g.drawImage(i,0,0); return g.getImageData(0,0,576,576).data; }; const p=await px(a),q=await px(b); let n=0,t=0; for(let y=0;y<576;++y) for(let x=0;x<576;++x){ const r=Math.hypot(x-288,y-288)/12; if(inside?r>10:r>24) continue; const k=(y*576+x)*4; t+=(Math.abs(p[k]-q[k])+Math.abs(p[k+1]-q[k+1])+Math.abs(p[k+2]-q[k+2]))/3; ++n; } return t/n; },[a,b,inside]);
const sum = {turned:[],layers:[],shader:[],nearest:[]};
for (const f of [0,9,23,42,64,77,90,111,127]) {
  const t = -135+270*f/127, real = url(join(from,'strip',String(f).padStart(3,'0')+'.png'));
  const shot = async()=>'data:image/png;base64,'+(await page.locator('#s').screenshot()).toString('base64');
  await page.evaluate(([t])=>{ const s=document.querySelector('#s'); s.innerHTML='<div class="w-at" style="left:288px;top:288px;transform:scale(12)">'+S88Rendered.knob('#1f5fcc')+'</div>'; const k=s.querySelector('.r3-knob'); k.style.setProperty('--r3-top','var(--r3-top-ffffff)'); S88Rendered.turn(k,t); },[t]);
  await page.waitForTimeout(150); const layers = await shot();
  await page.evaluate(async([t])=>{ const s=document.querySelector('#s'); s.innerHTML='<canvas width="576" height="576"></canvas>'; const r=await S88Rendered.Shader(s.firstChild,n=>`parts/${n}.webp`); r.draw([{x:288,y:288,size:12,turn:t,colour:'#ffffff'}]); },[t]);
  await page.waitForTimeout(150); const shader = await shot();
  await page.evaluate(([src,t])=>{ document.querySelector('#s').innerHTML=`<img src="${src}" style="transform:rotate(${t-(-135+270*64/127)}deg)">`; },[url(join(from,'strip/064.png')),t]);
  await page.waitForTimeout(150); const turned = await shot();
  for (const [n,s] of [['turned',turned],['layers',layers],['shader',shader]]) sum[n].push([await diff(real,s,false),f]);
}
await browser.close();
for (const [n,l] of Object.entries(sum)) if (l.length) console.log('unlike the whole render, of 255:', n.padEnd(8), 'mean', (l.reduce((a,b)=>a+b[0],0)/l.length).toFixed(2), 'worst', Math.max(...l.map(x=>x[0])).toFixed(2));
// ---- cost
for (const [n,zoom] of [[120,1],[400,1],[40,3]]) for (const way of ['svg','strip','layers','shader']) {
  browser = await chromium.launch({args}); page = await browser.newPage({viewport:{width:1500,height:1000},deviceScaleFactor:2});
  const cdp = await browser.newBrowserCDPSession(), cpu = async()=>Object.fromEntries((await cdp.send('SystemInfo.getProcessInfo')).processInfo.map(p=>[p.type+p.id,p.cpuTime]));
  await page.goto(`${site}tools/blender/demo.html?bench=${way}&n=${n}&zoom=${zoom}`); await page.waitForSelector('html[data-ready]',{state:'attached'}); await page.waitForTimeout(800);
  const a = await cpu(); await page.evaluate(()=>{ BENCH.gaps.length=0; }); await page.waitForTimeout(wait); const g = await page.evaluate(()=>BENCH.gaps.slice()), b = await cpu();
  const used = t=>Object.keys(b).filter(k=>k.startsWith(t)).reduce((s,k)=>s+b[k]-(a[k]||0),0)*1000/g.length; g.sort((x,y)=>x-y);
  console.log(`${n} knobs at ${zoom*100}%`, way.padEnd(7), 'frames a second', (1000*g.length/g.reduce((x,y)=>x+y,0)).toFixed(0), ' worst 5% gap', g[Math.floor(g.length*0.95)].toFixed(1), 'ms  CPU a frame: page', used('renderer').toFixed(1), 'GPU process', used('GPU').toFixed(1), 'ms');
  await browser.close();
}
