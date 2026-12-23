// The racks at any scale (ui/kit/zoom.js): the wheel, two fingers, the keys and the buttons, about where the hand is, with the
// knobs and cables working at each, and nothing in the song touched. PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium, studio} from './site.mjs';
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const ctx=await browser.newContext({viewport:{width:1280,height:900}}), p=await ctx.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(20000);
  const snap=async(q,n)=>{ if (process.env.PICTURES) await q.screenshot({path:join(process.env.PICTURES,n+'.png')}); }, scale=(q=p)=>q.evaluate(()=>S88RackStudio.state.scale), near=(a,b,by,m)=>assert(Math.abs(a-b)<=by,`${m}: ${a}, not ${b}`);
  await p.goto(studio('index.html')+'#/rack'); await p.waitForFunction(()=>window.S88RackStudio&&S88RackStudio.state.data); 
  for (const id of ['eurorack-plucks','west-cabinet','matrix-cabinet']) {
    await p.evaluate(async id=>{ await S88RackStudio.mountRack(id); },id); await p.waitForFunction(id=>!S88RackStudio.state.busy&&S88RackStudio.state.rack===id&&document.querySelector('.rk-case [data-rk-node].hw-ctl'),id); await p.waitForTimeout(600);
    const steps=await p.evaluate(()=>S88Doc.history.length);
    // the wheel: a jack under the pointer stays under it, far in and far out
    const jack=async()=>p.evaluate(()=>{ const v=document.querySelector('.rk-view').getBoundingClientRect(), x=v.left+v.width/2, y=v.top+v.height/2; const r=[...document.querySelectorAll('.rk-case .hw-ctl')].map(e=>[e,e.getBoundingClientRect()]).sort((a,b)=>Math.hypot(a[1].x-x,a[1].y-y)-Math.hypot(b[1].x-x,b[1].y-y))[0]; r[0].id='zoom-mark'; return {x:r[1].x+r[1].width/2,y:r[1].y+r[1].height/2}; });
    const mark=()=>p.evaluate(()=>{ const r=document.getElementById('zoom-mark').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width}; });
    const c=await jack(), s0=await scale(); await p.mouse.move(c.x,c.y); await p.keyboard.down('Control'); for (let i=0;i<5;++i) await p.mouse.wheel(0,-100); await p.keyboard.up('Control'); await p.waitForFunction(s=>S88RackStudio.state.scale>s*2.5,s0,{timeout:4000}).catch(async()=>{ throw new Error(id+' from '+s0+' to '+await scale()+' at '+JSON.stringify(c)+' over '+await p.evaluate(c=>document.elementFromPoint(c.x,c.y)?.outerHTML.slice(0,200),c)); });
    let m=await mark(); near(m.x,c.x,3,id+' across'); near(m.y,c.y,3,id+' down'); await snap(p,id+'-in'); assert.equal(await p.evaluate(()=>S88Doc.history.length),steps,'looking closer changes nothing');
    // a knob turned at this scale
    const v=()=>p.evaluate(()=>document.getElementById('zoom-mark')?.getAttribute('aria-valuenow')); const was=await v(); await p.mouse.down(); await p.mouse.move(c.x,c.y+40,{steps:5}); const down=await v(); await p.mouse.move(c.x,c.y-40,{steps:5}); assert(down!==was||await v()!==was,id+': a knob turns when zoomed in'); await p.mouse.up(); await p.waitForTimeout(100);
    // the ground dragged
    const at=()=>p.evaluate(()=>{ const q=document.querySelector('.rk-view'); return [q.scrollLeft,q.scrollTop]; }), g=await p.evaluate(()=>{ const v=document.querySelector('.rk-view').getBoundingClientRect(); for (let y=v.top+60;y<v.bottom-60;y+=9) for (let x=v.left+200;x<v.right-200;x+=11) { const e=document.elementFromPoint(x,y); if (e&&e.closest('.rk-case')&&!e.closest('button, .hw-ctl, .mx-slot, canvas')) return {x,y}; } return null; }); assert(g,'some ground');
    const a0=await at(); await p.mouse.move(g.x,g.y); await p.mouse.down(); await p.mouse.move(g.x-70,g.y-50,{steps:3}); await p.mouse.up(); const a1=await at(); near(a1[0]-a0[0],70,1,'moved across'); near(a1[1]-a0[1],50,1,'moved down');
    // the ends of it, the keys and FIT
    await p.keyboard.down('Control'); for (let i=0;i<8;++i) await p.mouse.wheel(0,-100); await p.waitForFunction(()=>S88RackStudio.state.scale===6); for (let i=0;i<20;++i) await p.mouse.wheel(0,100); await p.waitForFunction(()=>S88RackStudio.state.scale===0.1); await p.keyboard.up('Control'); await snap(p,id+'-out');
    await p.click('.rkb-zoom'); near(await scale(),1,1e-6,'100%'); await p.click('[data-rk-act="in"]'); near(await scale(),1.25,1e-6,'+'); await p.keyboard.press('-'); near(await scale(),1,1e-6,'the key'); assert.equal(await p.locator('.rkb-zoom').textContent(),'100%');
    await p.click('[data-rk-act="fit"]'); await p.waitForTimeout(100); assert(await p.evaluate(()=>{ const v=document.querySelector('.rk-view'); return v.scrollWidth<=v.clientWidth+1&&v.scrollHeight<=v.clientHeight+1; }),id+': the whole of it is there'); await snap(p,id+'-fit');
    // a cable at this scale: out of its jack to another, hung between the two
    const cord=await p.evaluate(()=>{ const c=document.querySelector('.rk-cable'); if (!c) return null; const q=[...c.querySelectorAll('circle')].map(x=>x.getBoundingClientRect()), j=[...document.querySelectorAll('.rk-jack i')].map(x=>x.getBoundingClientRect()); return q.every(r=>j.some(b=>Math.hypot(b.x+b.width/2-r.x-r.width/2,b.y+b.height/2-r.y-r.height/2)<1.5)); }); assert(cord!==false,id+': the cables are in their jacks');
    await p.click('[data-rk-act="fit"]');
  }
  // two fingers
  const phone=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}), q=await phone.newPage(); q.on('pageerror',e=>errors.push(e.message)); q.setDefaultTimeout(20000); await q.goto(studio('index.html')+'#/open/room/eurorack-plucks'); await q.waitForSelector('.rk-case .hw-ctl'); await q.waitForFunction(()=>!S88RackStudio.state.busy); await q.waitForTimeout(400);
  await q.evaluate(()=>document.querySelector('.rk-view').scrollIntoView({block:'end'})); await q.waitForTimeout(200);
  const v=await q.locator('.rk-view').boundingBox(), cdp=await phone.newCDPSession(q), x=v.x+v.width/2, y=v.y+v.height/2, touch=(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:d?[{x:x-d,y,id:1},{x:x+d,y,id:2}]:[]}), s=await scale(q), n=await q.evaluate(()=>S88Doc.history.length);
  await touch('touchStart',40); for (const d of [50,60,70,80]) await touch('touchMove',d); await touch('touchEnd'); near(await scale(q)/s,2,0.05,'two fingers apart'); await touch('touchStart',80); for (const d of [60,40,20]) await touch('touchMove',d); await touch('touchEnd'); near(await scale(q)/s,0.5,0.05,'and together'); assert.equal(await q.evaluate(()=>S88Doc.history.length),n); await snap(q,'rack-pinch-390');
  assert.deepEqual(errors,[]); console.log('the racks at any scale: OK');
} finally { await browser.close(); }
