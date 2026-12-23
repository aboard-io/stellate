// The packed panels held to their rule, measured in the browser: NODE_PATH=$(npm root -g) node tools/blender/check.mjs
// No word over another, over a knob, a cap wherever it can go, a scale mark, a screw or an edge; the matrix lines level
// from module to module; the smallest place to take hold of; how full each panel is, before and now.
import {chromium, serve, root} from '../../tests/browser/site.mjs';
const site = await serve(root), browser = await chromium.launch(), page = await browser.newPage({viewport:{width:1200,height:900},deviceScaleFactor:2});
await page.goto(site+'tools/blender/demo.html'); await page.waitForSelector('html[data-ready]',{state:'attached'});
const got = await page.evaluate(()=>{
  const P = S88Panel, bad = [], out = [], PEN = P.PEN/2, all = window.CABINET||null; let least = 1e9, pairs = 0;
  for (const m of document.querySelectorAll('#cabinet .pn-mod')) {
    const R = m.getBoundingClientRect(), name = m.dataset.name, box = e=>{ const r = e.getBoundingClientRect(); return [r.left-R.left,r.top-R.top,r.right-R.left,r.bottom-R.top]; }, fat = b=>[b[0]-PEN,b[1]-PEN,b[2]+PEN,b[3]+PEN];
    const words = [], solids = [], marks = [], hit = (a,b,by=0)=>a[0]<b[2]+by&&b[0]<a[2]+by&&a[1]<b[3]+by&&b[1]<a[3]+by, W = R.width, H = R.height, used = [];
    m.querySelectorAll('[data-t]').forEach(e=>words.push([e.dataset.t,fat(box(e))]));
    const named = e=>e.getAttribute('aria-label').slice(name.length+1);
    m.querySelectorAll('.pn-ctl,.pn-sw').forEach(e=>{
      const n = named(e), p = e.classList.contains('pn-sw')?e.querySelector('.pn-ink path'):e.querySelector('.pn-name path'), b = p.getAttribute('d')?fat(box(p)):null; if (b) { words.push([n,b]); used.push(b); }
      const ends = e.querySelector('.pn-ends'); if (ends) { // two numbers in one path
        const o = box(e), a = ends.getAttribute('d').match(/[MLC][^MLC]*/g).map(q=>q.slice(1).split(' ').map(t=>t.split(',').map(Number))).flat(), mid = (o[2]-o[0])/2; for (const side of [-1,1]) { const q = a.filter(t=>Math.sign(t[0]-mid)===side), w = fat([o[0]+Math.min(...q.map(t=>t[0])),o[1]+Math.min(...q.map(t=>t[1])),o[0]+Math.max(...q.map(t=>t[0])),o[1]+Math.max(...q.map(t=>t[1]))]); words.push([n+' end',w]); used.push(w); } }
      const says = e.querySelector('.pn-says'); if (says&&says.getAttribute('d')) { const s = fat(box(says)), o = box(e); if (s[0]<o[0]-0.5||s[2]>o[2]+0.5) bad.push(name+': the readout of '+n+' is wider than its cell'); }
      const seat = e.querySelector('.pn-seat'); if (seat) { const c = box(seat), r = +e.dataset.r; solids.push([n+' knob',[c[0]-r,c[1]-r,c[0]+r,c[1]+r],[c[0],c[1],r]]); used.push([c[0],c[1],r+6]);
        const o = box(e); for (const d of e.querySelector('.pn-ink path').getAttribute('d').split('M').slice(1)) { const q = d.split('L').map(t=>t.split(',').map(Number)); marks.push([n+' mark',fat([c[0]+Math.min(q[0][0],q[1][0]),c[1]+Math.min(q[0][1],q[1][1]),c[0]+Math.max(q[0][0],q[1][0]),c[1]+Math.max(q[0][1],q[1][1])])]); } }
      const rail = e.querySelector('.pn-rail'); if (rail) { const r = box(rail), x = (r[0]+r[2])/2; solids.push([n+' cap',[x-9,r[1]-4,x+9,r[3]+4]]); used.push([x-9,r[1]-4,x+9,r[3]+4]); }
      const sw = e.classList.contains('pn-sw')&&e.querySelector('i'); if (sw) { const k = +e.style.getPropertyValue('--k'), o = box(sw), c = [o[0],o[1]]; solids.push([n+' switch',[c[0]-7*k,c[1]-12*k,c[0]+7*k,c[1]+12*k]]); used.push([c[0]-7*k,c[1]-12*k,c[0]+7*k,c[1]+12*k]); }
    });
    const y0 = P.STRIP+P.HEAD, h = P.BODY+P.FOOT; m.querySelectorAll('.pn-ink:not(.pn-ctl .pn-ink) [data-t]').forEach(e=>{ const b = fat(box(e)); if (b[1]>y0&&b[3]<y0+h) used.push(b); });
    m.querySelectorAll('.pn-panel > svg').forEach(e=>used.push(box(e)));
    m.querySelectorAll('.pn-screw').forEach(e=>{ const b = box(e), c = [(b[0]+b[2])/2,(b[1]+b[3])/2]; solids.push(['screw',[c[0]-4.4,c[1]-4.4,c[0]+4.4,c[1]+4.4]]); });
    m.querySelectorAll('.pn-mx').forEach(e=>{ const b = box(e), x = (b[0]+b[2])/2, a = e.dataset.side==='a', ys = Array.from({length:11},(_,l)=>b[1]+P.lineY(e.dataset.side,l)); solids.push([named(e)+' switch',[x-5.8,Math.min(...ys)-4.6,x+5.8,Math.max(...ys)+4.6]]); least = Math.min(least,b[2]-b[0]); if (x-5.8<0||x+5.8>W) bad.push(name+': a cap over the edge'); });
    for (const [n,b] of words) if (b[0]<0.5||b[2]>W-0.5||b[1]<0||b[3]>H) bad.push(name+': '+n+' over the edge '+b.map(v=>v.toFixed(1)));
    words.forEach(([n,a],i)=>{ words.slice(i+1).forEach(([k,b])=>{ ++pairs; if (hit(a,b)) bad.push(`${name}: ${n} over ${k}`); }); solids.forEach(([k,b,c])=>{ ++pairs; if (c?Math.hypot(Math.max(a[0]-c[0],0,c[0]-a[2]),Math.max(a[1]-c[1],0,c[1]-a[3]))<c[2]:hit(a,b)) bad.push(`${name}: ${n} over the ${k}`); }); marks.forEach(([k,b])=>{ ++pairs; if (hit(a,b)) bad.push(`${name}: ${n} over a ${k}`); }); });
    solids.forEach(([n,a,c],i)=>solids.slice(i+1).forEach(([k,b,d])=>{ ++pairs; if (c&&d?Math.hypot(c[0]-d[0],c[1]-d[1])<c[2]+d[2]:hit(a,b)) bad.push(`${name}: ${n} over ${k}`); }));
    const q = P.fill(used.map(b=>b.length===3?[b[0],b[1]-y0,b[2]]:[b[0],b[1]-y0,b[2],b[3]-y0]),W,h), rs = [...m.querySelectorAll('.pn-knob')].map(e=>2*e.dataset.r);
    out.push([name,Math.round(W),q.share,q.blank,q.square,rs.length?[Math.min(...rs),Math.max(...rs)]:[]]);
  }
  // the lines: each module's, level with the first's, and end to end
  let off = 0; for (const row of document.querySelectorAll('#cabinet .pn-row')) { const ms = [...row.querySelectorAll('.pn-lines')], of = s=>[...s.querySelectorAll('.pn-faint path')].map(p=>p.getBoundingClientRect()), first = of(ms[0]); ms.forEach((s,i)=>of(s).forEach((r,l)=>{ off = Math.max(off,Math.abs(r.top-first[l].top)); if (i) off = Math.max(off,Math.abs(r.left-of(ms[i-1])[l].right)); })); }
  return {bad,out,least,off,pairs,high:P.HIGH,line:P.LINE};
});
// a point on every line of the narrowest slot takes that line
const slots = await page.evaluate(()=>{ let wrong = 0, n = 0; for (const e of document.querySelectorAll('#new .pn-mx')) for (let l=0;l<=10;++l) { for (const d of [-5,0,5]) { ++n; if (S88Panel.lineAt(e.dataset.side,S88Panel.lineY(e.dataset.side,l)+d)!==l) ++wrong; } } return [wrong,n]; });
const {readFileSync} = await import('node:fs'), was = Object.fromEntries(JSON.parse(readFileSync(new URL('cabinet.json',import.meta.url),'utf8')).map(m=>[m.name,m.was]));
await browser.close();
let a = 0, b = 0;
for (const [n,w,s,q,sq,r] of got.out) { const o = was[n]; a += o.w; b += w; console.log(n.padEnd(16),`${o.w} -> ${w} wide`.padEnd(18),`used ${(100*o.share).toFixed(0)}% -> ${(100*s).toFixed(0)}%`.padEnd(20),`largest blank ${o.blank.join('x')} -> ${q.w}x${q.h}`.padEnd(38),`blank square ${o.square} -> ${sq}`.padEnd(24),r.length?`knobs ${r.join(' to ')}`:''); }
console.log(`all together ${a} -> ${b} wide, a row 798 -> ${got.high} high`);
console.log(`matrix: smallest hold ${got.least} x ${got.line} px at 100%; points on the wrong line ${slots.join(' of ')}; lines off level or apart by at most ${got.off.toFixed(3)} px`);
console.log(got.bad.length?got.bad.join('\n'):`nothing over anything else, nothing cut off (${got.pairs} pairs)`); process.exitCode = got.bad.length?1:0;
