// node tests/browser/effect-labs.mjs
import assert from 'node:assert/strict';
// Worklet module fetches can bypass page.route. Serve the actual files at the origin.
process.env.S88_ENGINE_DIR ||= 'ui';
const { chromium, home } = await import('./site.mjs');
const b = await chromium.launch({args:['--disable-audio-output']}), errors = [];
async function shoot(type, width, height) {
  const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 500 });
  p.setDefaultTimeout(8000);
  p.on('pageerror', err => { errors.push(err.message); console.error(String(err.stack).slice(0,420)); });
  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole && !!window.S88Web, null, { timeout: 45000 });
  await p.evaluate(()=>window.S88Web.ready());
  const t = await p.evaluate(type => {
    const t = S88.song.tracks.findIndex(x => x.mode === 0), g = S88Surface.page.g;
    while (S88.song.tracks[t].inserts?.length && S88C.exec('insert.remove',{t,slot:0}) !== false);
    S88C.exec('insert.add',{ t, type });
    Object.assign(g.U,{t,tab:'effects',shut:false});
    g.paint();
    return t;
  }, type);
  await p.waitForFunction(async ({t,type})=>{
    const song=JSON.parse(await S88.call('getSong'));
    return song.tracks[t]?.inserts?.[0]?.type===type;
  },{t,type},{polling:150});
  const shot = async name => {
    await p.waitForTimeout(400);
    await p.screenshot({ path: 'build/lab/' + type.toLowerCase() + '-' + width + '-' + name + '.png' });
  };
  try {
    await p.locator('[data-k="tracks.' + t + '.inserts.0.open"]').first().click();
    await p.locator('.lab .rg').first().waitFor();
    await shot('preset');
    const lab=p.locator('.ff-lab');
    if(type==='DELAYLAB' && width===1440) {
      // The picture is a square and the modules stand beside it in three columns, in a short, wide window too.
      for(const size of [{width:1693,height:475},{width:1440,height:768},{width,height}]){
        await p.setViewportSize(size);
        await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        const board=await lab.evaluate(root=>{
          const body=root.querySelector('.ff-body');
          const columns=[...root.querySelectorAll('.lab-path-delay > .lab-column')];
          const boxes=columns.map(c=>c.firstElementChild.getBoundingClientRect());
          const view=root.querySelector('.lab-view').getBoundingClientRect();
          return {
            modules:columns.map(c=>[...c.children].map(e=>e.dataset.section)),
            aligned:boxes.every(b=>Math.abs(b.top-boxes[0].top)<1) && view.right<=boxes[0].left,
            square:Math.abs(view.width-view.height)<2,
            fits:body.scrollWidth<=body.clientWidth+1 && columns.every(e=>e.scrollHeight<=e.clientHeight+1 && e.scrollWidth<=e.clientWidth+1)
          };
        });
        assert.deepEqual(board,{modules:[['Input','Pattern'],['Taps','Duck'],['Output','Feedback']],aligned:true,square:true,fits:true},JSON.stringify(size));
      }
    }
    if(width===1440 || width===1350) {
      // Everything is inside the lab from side to side, and only its page scrolls.
      const outside=await lab.evaluate(root=>{
        const frame=root.getBoundingClientRect();
        return [...root.querySelectorAll('.lab *')].filter(e=>{
          const r=e.getBoundingClientRect(), style=getComputedStyle(e);
          return e.matches('.rg,.lab-tabs,.lab-taps,.lab-block') && r.height && (r.left<frame.left-1 || r.right>frame.right+1)
            || /auto|scroll/.test(style.overflowY) && e.scrollHeight>e.clientHeight+1;
        }).map(e=>e.className);
      });
      assert.deepEqual(outside,[],type);
    }
    const audit=async()=>{
      const errors=await lab.evaluate((root,phone)=>{
        const bad=[];
        if(root.querySelector('select,[aria-haspopup="menu"],[role=listbox],.ff-wider,.ff-more')) bad.push('menu');
        for(const e of root.querySelectorAll('button,[role=slider],input,[role=button]')) {
          const name=e.getAttribute('aria-label'), help=e.getAttribute('aria-description');
          if(!name?.trim() || !help?.match(/\w.*[.!?]$/) || /colour|centre|undefined/i.test(name+help))
            bad.push(e.outerHTML.slice(0,180));
          const b=e.getBoundingClientRect();
          if(phone && b.width && (b.width<43.9 || b.height<43.9)) bad.push(name+' '+b.width+'×'+b.height);
        }
        if(root.querySelector('.lab-path-loop')) {
          for(const e of root.querySelectorAll('button,[role=slider]'))
            if(!e.hasAttribute('data-lab-help')) bad.push('missing help '+e.ariaLabel);
          if(!phone) for(const e of root.querySelectorAll('.lab-column'))
            if(e.scrollHeight>e.clientHeight+1) bad.push(e.className+' scrolls');
        }
        if(root.querySelectorAll('.lab-keys').length>1) bad.push('duplicate keys');
        for(const row of root.querySelectorAll('.lab-row[role=group]')) {
          const widths=[...row.children].map(e=>e.getBoundingClientRect().width);
          if(Math.max(...widths)-Math.min(...widths)>1) bad.push('uneven choices');
        }
        for(const e of root.querySelectorAll('.ff-body,.lab-flow,.lab-column,.lab-block,.lab-waves,.lab-row'))
          if(e.scrollWidth>e.clientWidth+1) bad.push(e.className+' overflows by '+(e.scrollWidth-e.clientWidth)+': '+[...e.querySelectorAll('*')].filter(x=>x.getBoundingClientRect().right>e.getBoundingClientRect().right+2).slice(0,4).map(x=>x.outerHTML.slice(0,90)));
        return bad;
      },width===390);
      assert.deepEqual(errors,[],type+' '+width+' '+errors.join(', '));
    };
    await audit();
    const chips=lab.locator('.ff-head .lab-waves .mvchip');
    const picture=lab.locator('.ff-pic'), slot=await picture.boundingBox();
    const locations=()=>lab.locator('.lab-flow [data-lab-setting]').evaluateAll(list=>list.map(e=>e.getBoundingClientRect().toJSON()));
    const start=await locations();
    // What opens in the picture's place covers it. It may be longer, never smaller, and it does not scroll by itself.
    const covers=async (/** @type {string} */ what)=>{
      const at=await lab.locator(what).boundingBox();
      assert.ok(at.x<=slot.x+1 && Math.abs(at.y-slot.y)<1 && at.width>=slot.width-1 && at.height>=slot.height-1,what+' '+JSON.stringify([at,slot]));
      assert.ok(await lab.locator(what).evaluate((/** @type {Element} */ e)=>e.scrollHeight<=e.clientHeight+1),what+' scrolls by itself');
    };
    assert.equal(await lab.locator('.lab-motion,.lab-shelf').count(),0);
    if(type==='LOOPLAB') {
      // The insert has four recorders and no local source bank.
      assert.equal(await chips.count(),0);
      assert.equal(await picture.locator('.loop-deck').count(),4);
      assert.equal(await picture.locator('.fs-grip').count(),8);
      assert.equal(await lab.locator('.loop-length button').count(),5);
      const machines=lab.locator('.lab-reference .lab-row button');
      assert.equal(await machines.count(),6);
      const art=await machines.evaluateAll(es=>es.map(e=>e.querySelector('svg path').getAttribute('d')));
      assert.equal(new Set(art).size,6);
      for(const machine of await machines.all()) {
        await machine.click();
        assert.equal(await machine.getAttribute('aria-pressed'),'true');
      }
      await lab.locator('.ff-body').evaluate(e=>e.scrollTop=0);
    } else {
      assert.equal((await chips.first().boundingBox()).height,width===390?45:30);
      assert.equal(await chips.count(),7);
      for (const i of [4,6,0]) {
        await chips.nth(i).click();
        assert.equal(await chips.nth(i).getAttribute('aria-pressed'),'true');
        assert.equal(await picture.isVisible(),false);
        assert.equal(await lab.locator('.lab-motion').count(),1);
        await covers('.lab-motion');
        assert.deepEqual(await locations(),start);
        await audit();
      }
      await chips.first().click();
      assert.ok(await picture.isVisible());
    }
    const browse=lab.locator('.lab-presets [aria-expanded]');
    await browse.click();
    await covers('.lab-shelf');
    // (on a phone a long list stands over the controls, and the one page scrolls)
    if(width!==390) assert.deepEqual(await locations(),start);
    await audit();
    await p.keyboard.press('Escape');
    assert.ok(await picture.isVisible());
    if (type==='FILTERLAB') {
      await lab.locator('.fs-grip[data-song$=".18"]').click();
    } else if (type==='FREQLAB'||type==='DELAYLAB'||type==='VERBLAB'||type==='MODLAB'||type==='PITCHLAB'||type==='BEATLAB') {
      const grip=lab.locator(type==='BEATLAB'?'.fs-grip[data-song$=".186"]':type==='PITCHLAB'?'.fs-grip[data-song$=".213"]':type==='VERBLAB'?'.fs-grip[data-song$=".5"]':'.fs-grip[data-song$=".11"]');
      const box=await grip.boundingBox();
      assert.ok(box.width>=44 && box.height>=(width===390?44:28),JSON.stringify(box));
      await grip.focus();
      await grip.press('ArrowRight');
      await grip.press('ArrowDown');
      assert.equal(await grip.evaluate(el=>el===document.activeElement),true);
      if(type==='BEATLAB') {
        const repeat=lab.getByRole('button',{name:'Repeat now',exact:true});
        await repeat.press('Space');
        const cells=lab.locator('.lab-cells button');
        assert.equal(await cells.count(),16);
        await cells.first().click();
        assert.equal(await cells.first().getAttribute('aria-valuenow'),'100');
        await cells.first().press('ArrowDown');
        assert.equal(await cells.first().getAttribute('aria-valuenow'),'99');
        await shot('steps');
      }
      if(type==='PITCHLAB') {
        await lab.locator('.ff-pic .fs-note').first().waitFor({state:'attached'}); // (a level line has no height)
        assert.match(await lab.innerText(),/55 ms/);
        await lab.locator('.lab-bank [data-k$=".p.4:100"]').click();
        assert.equal(await lab.locator('.lab-scale button').count(),12);
        const key=lab.locator('.lab-scale button').first();
        const rect=await key.boundingBox();
        assert.ok(rect.width>=(width===390?44:24) && rect.height>=(width===390?44:24),JSON.stringify(rect));
        await key.click();
        assert.equal(await key.getAttribute('aria-pressed'),'false');
        await lab.locator('[data-k$=".p.214:100"]').click();
        const restore=lab.getByRole('button',{name:'Restore this note'});
        await restore.waitFor();
        await shot('chosen');
        await restore.click();
        assert.equal(await restore.count(),0);
      }
      if(type==='MODLAB') {
        assert.equal(await lab.locator('.lab-tabs select').count(),0);
        assert.equal(await grip.evaluate(e=>getComputedStyle(e.parentElement).touchAction),'pan-y');
        for(const [value,name] of [['33','notches'],['58','rotor'],['8','copies']]) {
          await lab.locator('[data-k$=".p.9:'+value+'"]').click();
          await audit();
          await shot(name);
          if(name==='notches') {
            const response=lab.locator('.ff-pic path.fs-out').first();
            assert.match(await response.getAttribute('d'),/^M[^Q]{700}/);
          }
        }
      }
    }
    if(type==='FILTERLAB' || type==='FUZZLAB') {
      const bank=lab.locator('.lab-model-picker');
      await bank.locator('summary').click();
      assert.equal(await bank.locator('button').count(),type==='FILTERLAB'?58:29);
      await audit();
      const last=bank.locator('button').last(), name=await last.getAttribute('aria-label');
      await last.click();
      assert.equal(await bank.locator('summary').getAttribute('aria-label') || await bank.locator('summary').innerText(),name);
      assert.equal(await bank.getAttribute('open'),null);
    }
    const second=lab.locator('[data-k$=".part.1"]');
    await second.click();
    if(type==='DELAYLAB') {
      assert.equal(await lab.locator('.lab-taps button').count(),16);
      assert.equal(await lab.locator('.lab-slot').count(),4);
      assert.equal(await second.getAttribute('aria-current'),'true');
      const tape=lab.locator('.lab-tap-colour [data-k$=".214:33"]');
      await lab.locator('.lab-bank summary').click();
      await tape.click();
      assert.match(await lab.locator('.lab-bank summary').innerText(),/Tape/);
      const firstSlot=lab.locator('.lab-slot').first();
      await firstSlot.locator('summary').click();
      await firstSlot.locator('button').nth(1).click();
      assert.match(await firstSlot.locator('summary').innerText(),/Filter/);
      assert.equal(await tape.getAttribute('aria-pressed'),'true');
      await lab.locator('[data-k$=".part.0"]').click();
      assert.equal(await lab.locator('.lab-tap-colour [data-k$=".213:0"]').getAttribute('aria-pressed'),'true');
      await second.click();
      assert.equal(await tape.getAttribute('aria-pressed'),'true');
      const on=await second.getAttribute('aria-pressed');
      await second.click();
      assert.notEqual(await second.getAttribute('aria-pressed'),on);
    } else {
      assert.equal(await second.getAttribute('aria-pressed'),'true');
      await lab.locator('[data-k$=".part.0"]').click();
    }
    await audit();
    if(type==='LOOPLAB') {
      for(const grip of await picture.locator('.fs-grip').all()) {
        const n=Number(await grip.getAttribute('aria-valuenow'));
        await grip.press(await grip.getAttribute('aria-valuemax')==='64'?'Shift+ArrowRight':'ArrowRight');
        // (the picture is drawn in the next frame, which can come after the key is answered)
        for(let i=0;i<20 && Number(await grip.getAttribute('aria-valuenow'))===n;i++) await p.waitForTimeout(50);
        assert.equal(Number(await grip.getAttribute('aria-valuenow')),n+1);
        assert(await grip.evaluate(e=>e===document.activeElement));
      }
      await audit();
      await shot('levels');
    } else for (const target of [lab.locator('.fs-grip:visible').first(),lab.locator('.lab-input .rg').first()]) {
      await lab.locator('.ff-body').evaluate(e=>e.scrollTop=0);
      await target.scrollIntoViewIfNeeded();
      const from=await chips.nth(2).boundingBox(), to=await target.boundingBox();
      await p.mouse.move(from.x+from.width/2,from.y+from.height/2);
      await p.mouse.down();
      await p.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:10});
      await p.mouse.up();
      assert.equal(await p.evaluate(t=>{
        const x=S88.song.tracks[t].inserts[0];
        return x.p[S88.LABS[x.type].matrix];
      },t),3);
      const wire=lab.locator('.lab-wire').first();
      await wire.waitFor();
      await audit();
      await shot('route');
      await wire.getByRole('button',{name:'Remove',exact:true}).click();
      assert.equal(await lab.locator('.lab-wire').count(),0);
    }
    if(type==='DELAYLAB') {
      const taps=lab.locator('.lab-taps button'), grains=lab.locator('.lab-grains');
      const value=k=>p.evaluate(([t,k])=>S88.song.tracks[t].inserts[0].p[k],[t,k]);
      assert.equal(await grains.count(),0);
      await lab.locator('[data-k$=".p.14:33"]').click();
      await taps.nth(2).click();
      await lab.locator('[data-k$=".p.19:67"]').click();
      assert.deepEqual(await Promise.all([9,14,19].map(value)),[100,33,67]);
      assert.match(await taps.nth(1).getAttribute('aria-label'),/Grain/);
      assert.match(await taps.nth(2).getAttribute('aria-label'),/Reverse/);
      await picture.locator('[data-fields="210 211 212"]').first().waitFor({state:'attached'});
      assert.equal(await grains.getByRole('slider').count(),3);
      const density=grains.getByRole('slider',{name:'Density'});
      await density.locator('output').click();
      await density.locator('input').fill('3x');
      await p.keyboard.press('Enter');
      assert(Math.abs(await value(211)-100*(3-.5)/3.5)<.02,'density uses grains per window');
      await audit();
      await shot('grain');
      // Check all three addresses in both directions, including their route names.
      for(const [i,label] of ['Grain size','Density','Scatter'].entries()) {
        await lab.locator('.lab').evaluate((el,i)=>el.dropWave(i+1,210+i),i);
        const wire=lab.locator('.lab-wire').nth(i);
        assert.equal(await value(113+3*i),48.25+i);
        assert((await wire.getByRole('slider').getAttribute('aria-label')).includes(label));
      }
    }
    console.log('ok   '+type+' '+width);
  } catch (e) { await shot('error'); throw e; }
  finally { await p.close(); }
}
async function rack(width,type) {
  const {room}=await import('./room.mjs');
  const context=await b.newContext({viewport:{width,height:844},hasTouch:width===390});
  try {
    const q=await room(context,'sys:eurorack',{errors});
    await q.locator('[data-rc-empty="4"], [data-rc-empty="3"]').last().click();
    await q.waitForSelector('.rc-rail .rk-mod');
    await q.waitForFunction(()=>!S88RackStudio.state.busy);
    if(!await q.locator('.rc-drawer').count())
      await q.locator('[data-rc-act="modules"]').first().click();
    await q.locator('[data-rc-group="EFFECT"]').click();
    await q.fill('[data-rc-q]',type);
    await q.locator('.rc-card',{has:q.locator('b',{hasText:type})}).first().click();
    await q.locator('[data-rk-lab="'+type+'"]').first().click();
    const lab=context.pages()[0].locator('.ff-lab:visible').last(); // (it lies over the whole page, and not only over the rack)
    const rate=lab.locator('[data-lab-setting="0"]').locator('xpath=descendant-or-self::*[@role="slider"]').first();
    await rate.waitFor();
    const box=await rate.boundingBox();
    assert.ok(box.width>=44 && box.height>=(width===390?44:28),JSON.stringify(box));
    const before=Number(await rate.getAttribute('aria-valuenow'));
    await rate.press('ArrowRight');
    assert.ok(Number(await rate.getAttribute('aria-valuenow'))>before);
    await q.waitForTimeout(450);
    assert.doesNotMatch(await lab.innerText(),/Live meter unavailable/);
    assert.ok(await lab.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    assert.ok(await rate.getAttribute('aria-description'));
    await q.screenshot({path:'build/lab/'+type.toLowerCase()+'-'+width+'-rack.png'});
  } finally { await context.close(); }
}
try {
  const only=process.argv.slice(2); // (names of labs: these alone, and no racks)
  if(!only.length) for(const width of [1440,390]) for(const type of ['MODLAB','PITCHLAB','BEATLAB']) await rack(width,type);
  for (const type of only.length?only:['DELAYLAB','FUZZLAB','FILTERLAB','LIMITLAB','FREQLAB','VERBLAB','MODLAB','PITCHLAB','BEATLAB','LOOPLAB']) for (const [w,h] of type==='LOOPLAB'?[[1440,900],[1350,900],[390,844]]:[[1440,1000],[390,844]]) await shoot(type,w,h);
  assert.deepEqual(errors,[]);
} finally { await b.close(); }
