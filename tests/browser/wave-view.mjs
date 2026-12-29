// Real clip drawer, worker, cancellation and Recording on both sides of the dock breakpoint.
import assert from 'node:assert/strict';
import {chromium,home} from './site.mjs';
const browser=await chromium.launch();
try {
  for(const width of [1366,390]) {
    const phone=width<600;
    const p=await browser.newPage({viewport:{width,height:800},hasTouch:phone,isMobile:phone,contrast:'more'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(home());
    await p.waitForFunction(()=>window.S88Surface?.whole&&window.S88.takes.some(t=>t.frames>0),null,{timeout:90000});
    const visit=()=>p.evaluate(()=>window.S88Surface.visit('t8.notes'));
    await visit();
    const view=p.locator('.draw .wave-editor:visible').first(), wave=view.getByRole('application');
    const button=name=>view.getByRole('button',{name,exact:true});
    await wave.waitFor();
    const drag=async(a,b)=>{
      await wave.scrollIntoViewIfNeeded();
      const {x,y,width,height}=await wave.boundingBox();
      await p.mouse.move(x+width*a,y+height*.4);
      await p.mouse.down();
      await p.mouse.move(x+width*b,y+height*.6,{steps:5});
      await p.mouse.up();
    };
    const reach=async()=>assert.deepEqual(await view.evaluate(el=>Array.from(el.querySelectorAll('button,input[type=range]')).filter(b=>{
      const r=b.getBoundingClientRect();
      return r.width<43.9||r.height<43.9||r.right>innerWidth+1||r.left<0;
    }).map(b=>b.textContent||b.ariaLabel)),[]);
    for(const mode of ['Pan','Fade','Gain','Warp','Chop','Edit']){
      await button(mode).click();
      await reach();
      assert.ok(await wave.isVisible());
      assert.ok(await view.evaluate(el=>{
        const body=el.parentElement.getBoundingClientRect();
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
    assert.ok(await submit.evaluate(el=>getComputedStyle(el).color!==getComputedStyle(el).backgroundColor));
    await form.locator('input').last().fill('1.1');
    await submit.click();
    assert.match(await form.locator('output').innerText(),/range inside/);
    await form.getByRole('button',{name:'Cancel'}).click();
    await wave.waitFor();
    await button('Samples').click();
    await wave.press('ArrowRight');
    const steps=()=>p.evaluate(()=>window.S88Doc.history.length);
    const n=await steps();
    await button('Gain').click();
    await drag(.32,.5);
    await p.waitForFunction(()=>window.S88.song.tracks[8].clips.some(c=>c.gainEnv?.length));
    assert.equal(await steps(),n+1);
    assert.match(await view.locator('.wave-top > output').innerText(),/\d+\.\d.* s .*dB/);
    assert.doesNotMatch(await view.locator('.wave-top > output').innerText(),/ – /);
    await p.evaluate(()=>window.S88Doc.undo());
    await button('Chop').click();
    await reach();
    await drag(.25,.27);
    await view.locator('.wave-pads button').nth(1).waitFor();
    await wave.press('a');
    await p.evaluate(()=>window.S88Doc.undo());
    // Start a real track bounce. The dock stays usable while the job runs.
    const before=await p.evaluate(()=>JSON.stringify(window.S88.song));
    await p.evaluate(()=>{const g=window.S88Surface.page.g;window.S88Performance.quick(g,0,'track');});
    const job=p.locator('.bounce-job'), cancel=job.getByRole('button',{name:'Cancel'});
    await cancel.waitFor();
    assert.ok(await cancel.isEnabled());
    await p.waitForFunction(()=>document.querySelector('.bounce-job progress')?.value>0);
    await button('Edit').click();
    await cancel.click();
    await job.waitFor({state:'detached'});
    assert.equal(await p.evaluate(()=>JSON.stringify(window.S88.song)),before);
    assert.equal(await steps(),n);
    assert.ok(await p.evaluate(()=>{
      const g=window.S88Surface.page.g;
      return [window.S88Performance.trackItems(g,0),window.S88DawFiles.items(g)].every(menu=>{
        const buttons=menu.filter(item=>item&&/bounce/i.test(item.label));
        return buttons.length>=2&&buttons.every(item=>!item.icon);
      });
    }));
    await p.evaluate(()=>window.S88Surface.page.g.enter('room:recording'));
    const room=p.locator('.r-recording');
    await room.getByRole('button',{name:'Bounce',exact:true}).waitFor();
    await room.getByRole('button',{name:'Warp',exact:true}).first().click();
    await room.getByRole('button',{name:'Keep formants'}).waitFor();
    assert.ok(await room.locator('.rec-go label').evaluate(el=>{
      const text=document.createRange();
      text.selectNodeContents(el.firstChild);
      const a=text.getBoundingClientRect(),b=el.querySelector('select').getBoundingClientRect();
      return a.right+3<=b.left || a.bottom<=b.top;
    }));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    await p.close();
    console.log('Waveform, bounce and Recording',width);
  }
} finally {await browser.close();}
