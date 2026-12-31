// node --import ./build/lab/port.mjs tests/browser/lab-pictures.mjs
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {loaded} from './fixtures/lab-patches.mjs';
process.env.S88_ENGINE_DIR ||= 'ui';
const {chromium,home}=await import('./site.mjs');
mkdirSync('build/lab',{recursive:true});
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const errors=[];
const frame=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
async function exercise(p,type,width) {
  const lab=p.locator('.ff-lab'),pic=lab.locator('.ff-pic');
  const t=await p.evaluate(type=>{
    const g=S88Surface.page.g,t=S88.song.tracks.findIndex(x=>x.mode===0);
    while(S88.song.tracks[t].inserts?.length && S88C.exec('insert.remove',{t,slot:0})!==false);
    S88C.exec('insert.add',{t,type});
    Object.assign(g.U,{t,tab:'effects',shut:false});g.paint();
    return t;
  },type);
  await p.waitForFunction(async ({type,t})=>JSON.parse(await S88.call('getSong')).tracks[t].inserts?.[0]?.type===type,{type,t});
  await p.locator('[data-k="tracks.'+t+'.inserts.0.open"]').first().click();
  await pic.locator('.lab-grip').first().waitFor();
  const plain=await p.evaluate(t=>S88.song.tracks[t].inserts[0].p.slice(),t);
  const set=async patch=>{
    await p.evaluate(({type,t,plain,patch})=>{
      const values=Object.assign(plain,patch);
      if(type==='LOOPLAB') {
        values.forEach((value,k)=>{
          if(value!==S88.song.tracks[t].inserts[0].p[k] &&
            S88C.exec('insert.param',{t,slot:0,k,value})===false) throw Error('refused '+k);
        });
      } else if(S88C.exec('insert.lab',{t,slot:0,type,p:values,recall:0})===false) throw Error('refused '+type);
      S88Surface.page.g.paint();
    },{type,t,plain,patch});
    await frame(p);
  };
  const shot=async mode=>{
    await lab.locator('.ff-body').evaluate(e=>e.scrollTop=0);
    await p.mouse.move(1,1);
    await frame(p);
    await p.screenshot({path:'build/lab/pic-'+type.slice(0,-3).toLowerCase()+'-'+width+'-'+mode+'.png'});
  };
  await shot('plain');
  await set(loaded[type]);
  await shot('loaded');
  const tabs=await pic.locator('[data-piece]').evaluateAll(els=>[...new Set(els.map(e=>e.dataset.piece))]);
  assert.equal(tabs.length,Math.min(4,await lab.locator('[data-k*=".part."]').count()),type);
  const choose=async i=>{
    const tab=lab.locator('[data-k$=".part.'+i+'"]');
    if(await tab.getAttribute(type==='DELAYLAB'?'aria-current':'aria-pressed')!=='true')
      await tab.evaluate(e=>e.click());
  };
  // Next paint after the actual pointermove, sampled in the page. Check
  // only the free axis of a constrained grip (e.g. the edge of a gap).
  const center=e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];};
  for(const playing of [false,true]) {
    await p.evaluate(on=>S88C.exec(on?'transport.play':'transport.stop',{}),playing);
    await p.waitForFunction(on=>!!S88.transport.playing===on,playing);
    if(playing) await pic.locator('.fs[data-word=live]').waitFor();
    const seen=new Set();
    for(const i of tabs) {
      await set(loaded[type]);await choose(i);
      await pic.scrollIntoViewIfNeeded();
      const names=await pic.locator('.fs-grip:visible').evaluateAll(es=>es.map(e=>e.dataset.k));
      for(const key of names) {
        if(seen.has(key)) continue;
        const g=pic.locator('.fs-grip[data-k="'+key+'"]');
        seen.add(key);
        const [x,y]=await g.evaluate(center),axis=await g.getAttribute('data-axis');
        if(type==='LOOPLAB') {
          const n=Number(await g.getAttribute('aria-valuenow'));
          await g.press(await g.getAttribute('aria-valuemax')==='64'?'Shift+ArrowRight':'ArrowRight');
          assert.equal(Number(await g.getAttribute('aria-valuenow')),n+1);
          continue;
        }
        const bounds=await pic.boundingBox();
        const sign=(v,a,n)=>v<a+n/2?1:-1;
        const dx=axis.includes('x')?sign(x,bounds.x,bounds.width)*5:0;
        const dy=axis.includes('y')?sign(y,bounds.y,bounds.height)*5:0;
        await p.mouse.move(x,y);await p.mouse.down();
        await g.evaluate(e=>{
          window.nextGrip=new Promise(resolve=>window.addEventListener('pointermove',ev=>{
            requestAnimationFrame(()=>{
              const r=e.getBoundingClientRect();
              resolve([r.x+r.width/2-ev.clientX,r.y+r.height/2-ev.clientY]);
            });
          },{once:true}));
        });
        await p.mouse.move(x+dx,y+dy);
        const [ex,ey]=await p.evaluate(()=>window.nextGrip);
        const label=[type,width,key,playing,ex,ey].join(' ');
        assert.ok(Math.hypot(dx?ex:0,dy?ey:0)<=2,label);
        const end=await g.evaluate(center);
        await p.mouse.up();
        for(const delay of [0,180]) {
          if(delay) await p.waitForTimeout(delay);
          await frame(p);
          const rest=await g.evaluate(center);
          assert.ok(Math.hypot(rest[0]-end[0],rest[1]-end[1])<=.5,label+', and stays there: '+rest+' was '+end); // (a value on a step settles by less than half a pixel)
        }
        await set(loaded[type]);await choose(i);
      }
    }
    assert.ok(seen.size>0);
    if(type==='LOOPLAB') assert.equal(seen.size,8);
  }
  await p.evaluate(()=>S88C.exec('transport.stop',{}));
  await p.waitForFunction(()=>!S88.transport.playing);
  await p.waitForTimeout(450);
  // Exercise the board controls directly. Compare visible SVG geometry,
  // ignoring the hover class and the separate moving marks.
  for(const i of tabs) {
    await set(loaded[type]);await choose(i);
    const failures=await lab.evaluate(async (root,{first,type,t})=>{
      const plot=()=>Array.from(root.querySelectorAll('.ff-pic svg path:not(.lab-live),.ff-pic svg text'),
        e=>[(e.getAttribute('class')?.match(/fs-\w+/g)||[]).join(' '),e.getAttribute('d'),e.getAttribute('opacity'),e.getAttribute('transform'),e.getAttribute('stroke-width'),e.textContent].join()).join('|');
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
      const query=k=>root.querySelector('.lab-flow [data-lab-setting="'+k+'"]');
      const keys=Array.from(root.querySelectorAll('.lab-flow [data-lab-setting]'),e=>e.dataset.labSetting);
      const errors=[];
      for(const k of keys) {
        const e=query(k);
        if(!e || (!first && !e.closest('.lab-bank') && type!=='LOOPLAB')) continue;
        if(type==='LOOPLAB' && [3,4,9,10].includes(Number(k)%12)) continue;
        const before=plot(),v=e.stands?.();
        const settings=S88.song.tracks[t].inserts[0].p.slice();
        if(v!=null) e.put(v>70?v-27:v+27,'picture'+k,true);
        else if(e.matches('button')) e.click();
        else e.querySelector('button[aria-pressed=false]').click();
        await frame();
        if(plot()===before) errors.push(type+' '+k+' '+e.ariaLabel);
        if(v!=null) query(k).put(v,'picture'+k,false,0);
        else {
          if(type==='LOOPLAB') S88C.exec('insert.param',{t,slot:0,k:+k,value:settings[k]});
          else S88C.exec('insert.lab',{t,slot:0,type,p:settings,recall:0});
          S88Surface.page.g.paint();
        }
        await frame();
      }
      return errors;
    },{first:i===tabs[0],type,t});
    assert.deepEqual(failures,[]);
  }
  console.log('ok',type,width);
}
try {
  for(const [width,height] of [[1440,1000],[390,844]]) for(const type of Object.keys(loaded).filter(x=>process.argv.length<3 || process.argv.includes(x))) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:width===390});
    page.on('pageerror',err=>errors.push(err.stack));
    try {
      await page.goto(home());
      await page.waitForFunction(()=>window.S88Surface?.whole && !!window.S88Web);
      await page.evaluate(()=>S88Web.ready());
      await exercise(page,type,width);
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
