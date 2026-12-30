// Real clip drawer, worker, cancellation and Recording on both sides of the dock breakpoint.
import assert from 'node:assert/strict';
import {chromium,home} from './site.mjs';
const browser=await chromium.launch();
try {
  for(const width of [1366,390]) {
    const phone=width<600;
    const p=await browser.newPage({viewport:{width,height:800},hasTouch:phone,isMobile:phone,contrast:'more'});
    /** @type {string[]} */
    const errors=[];
    p.on('pageerror',(/** @type {Error} */ e)=>errors.push(e.message));
    await p.goto(home());
    await p.waitForFunction(()=>{
      const surf=Reflect.get(window,'S88Surface'), m=Reflect.get(window,'S88');
      return Boolean(surf?.whole && m?.takes?.some((/** @type {{ frames: number }} */ t)=>t.frames>0));
    },null,{timeout:90000});
    const visit=()=>p.evaluate(()=>Reflect.get(window,'S88Surface').visit('t8.notes'));
    await visit();
    const view=p.locator('.draw .wave-editor:visible').first(), wave=view.getByRole('application');
    const button=(/** @type {string} */ name)=>view.getByRole('button',{name,exact:true});
    await wave.waitFor();
    const drag=async(/** @type {number} */ a,/** @type {number} */ b)=>{
      await wave.scrollIntoViewIfNeeded();
      const box=await wave.boundingBox();
      assert.ok(box);
      const {x,y,width:bw,height}=box;
      await p.mouse.move(x+bw*a,y+height*.4);
      await p.mouse.down();
      await p.mouse.move(x+bw*b,y+height*.6,{steps:5});
      await p.mouse.up();
    };
    const reach=async()=>assert.deepEqual(await view.evaluate((/** @type {Element} */ el)=>Array.from(el.querySelectorAll('button,input[type=range]')).filter(b=>{
      const r=b.getBoundingClientRect();
      return r.width<43.9||r.height<43.9||r.right>innerWidth+1||r.left<0;
    }).map(b=>b.textContent||b.getAttribute('aria-label'))),[]);
    for(const mode of ['Pan','Fade','Gain','Warp','Chop','Edit']){
      await button(mode).click();
      await reach();
      assert.ok(await wave.isVisible());
      assert.ok(await view.evaluate((/** @type {Element} */ el)=>{
        const parent=el.parentElement;
        if(!parent) return false;
        const body=parent.getBoundingClientRect();
        return [...el.querySelectorAll('[role=application],button,[role=slider]')].every(b=>{
          const r=b.getBoundingClientRect();
          return r.top>=body.top-1 && r.bottom<=Math.min(body.bottom,innerHeight)+1;
        });
      }),mode+' fits the visible dock');
    }
    await drag(.15,.45);
    assert.match(await view.locator('.wave-top > output').innerText(),/ – /);
    await button('Options…').click();
    const form=p.locator('.bounce-form:visible');
    await form.waitFor();
    assert.equal(await form.locator('select').count(),0);
    assert.match(await form.locator('[name=what]').innerText(),/Selection/);
    assert.match(await form.locator('input').first().inputValue(),/^\d+\.\d/);
    const submit=form.locator('[type=submit]');
    await submit.hover();
    assert.ok(await submit.evaluate((/** @type {Element} */ el)=>getComputedStyle(el).color!==getComputedStyle(el).backgroundColor));
    await form.locator('input').last().fill('1.1');
    await submit.click();
    assert.match(await form.locator('output').innerText(),/range inside/);
    await form.getByRole('button',{name:'Cancel'}).click();
    await wave.waitFor();
    await button('Samples').click();
    await wave.press('ArrowRight');
    const steps=()=>p.evaluate(()=>Reflect.get(window,'S88Doc').history.length);
    const n=await steps();
    await button('Gain').click();
    await drag(.32,.5);
    await p.waitForFunction(()=>Reflect.get(window,'S88').song.tracks[8].clips.some((/** @type {{ gainEnv?: unknown[] }} */ c)=>c.gainEnv?.length));
    assert.equal(await steps(),n+1);
    assert.match(await view.locator('.wave-top > output').innerText(),/\d+\.\d.* s .*dB/);
    assert.doesNotMatch(await view.locator('.wave-top > output').innerText(),/ – /);
    await p.evaluate(()=>Reflect.get(window,'S88Doc').undo());
    await button('Chop').click();
    await reach();
    await drag(.25,.27);
    await view.locator('.wave-pads button').nth(1).waitFor();
    await wave.press('a');
    await p.evaluate(()=>Reflect.get(window,'S88Doc').undo());
    // Start a real track bounce. The dock stays usable while the job runs.
    const before=await p.evaluate(()=>JSON.stringify(Reflect.get(window,'S88').song));
    await p.evaluate(()=>{const g=Reflect.get(window,'S88Surface').page.g;Reflect.get(window,'S88Performance').quick(g,0,'track');});
    const job=p.locator('.bounce-job'), cancel=job.getByRole('button',{name:'Cancel'});
    await cancel.waitFor();
    assert.ok(await cancel.isEnabled());
    await p.waitForFunction(()=>{
      const prog=document.querySelector('.bounce-job progress');
      return prog instanceof HTMLProgressElement && prog.value>0;
    });
    await button('Edit').click();
    await cancel.click();
    await job.waitFor({state:'detached'});
    assert.equal(await p.evaluate(()=>JSON.stringify(Reflect.get(window,'S88').song)),before);
    assert.equal(await steps(),n);
    assert.ok(await p.evaluate(()=>{
      const g=Reflect.get(window,'S88Surface').page.g;
      return [Reflect.get(window,'S88Performance').trackItems(g,0),Reflect.get(window,'S88DawFiles').items(g)].every((/** @type {({ label: string; icon?: string } | false | null | undefined)[]} */ menu)=>{
        const buttons=menu.filter((item)=>Boolean(item&&/bounce/i.test(item.label)));
        return buttons.length>=2&&buttons.every(item=>Boolean(item&&!item.icon));
      });
    }));
    await p.evaluate(()=>Reflect.get(window,'S88Surface').page.g.enter('room:recording'));
    const room=p.locator('.r-recording');
    await room.getByRole('button',{name:'Bounce',exact:true}).waitFor();
    await room.getByRole('button',{name:'Warp',exact:true}).first().click();
    await room.getByRole('button',{name:'Keep formants'}).waitFor();
    assert.ok(await room.locator('.rec-go label').evaluate((/** @type {Element} */ el)=>{
      const first=el.firstChild, sel=el.querySelector('select');
      if(!first || !sel) return false;
      const text=document.createRange();
      text.selectNodeContents(first);
      const a=text.getBoundingClientRect(),b=sel.getBoundingClientRect();
      return a.right+3<=b.left || a.bottom<=b.top;
    }));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    await p.close();
    console.log('Waveform, bounce and Recording',width);
  }
} finally {await browser.close();}
