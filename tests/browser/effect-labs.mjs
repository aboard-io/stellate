// node tests/browser/effect-labs.mjs
import assert from 'node:assert/strict';
// Worklet module fetches can bypass page.route. Serve the actual files at the origin.
process.env.S88_ENGINE_DIR ||= 'build/mine';
const { chromium, home } = await import('./site.mjs');
const b = await chromium.launch(), errors = [];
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
    await p.screenshot({ path: 'build/shots/' + type.toLowerCase() + '-' + width + '-' + name + '.png' });
  };
  try {
    await p.locator('[data-k="tracks.' + t + '.inserts.0.open"]').first().click();
    await p.locator('.lab .rg').first().waitFor();
    await shot('preset');
    const lab=p.locator('.ff:has(.lab)');
    if(width===390) {
      const buttons=lab.locator('.lab-waves button:visible, .lab .ff-name:visible');
      assert.ok(await buttons.count()>=4);
      for(const b of await buttons.all()) {
        const rect=await b.boundingBox();
        assert.ok(rect.width>=44 && rect.height>=44,await b.getAttribute('aria-label'));
      }
    }
    if (type==='FILTERLAB') {
      assert.ok(await lab.locator('.lab-front .rg b').filter({hasText:'Resonance'}).evaluate(e=>e.scrollWidth<=e.clientWidth));
      await lab.locator('.fs-grip[data-song$=".18"]').click();
    } else if (type==='FREQLAB'||type==='DELAYLAB'||type==='VERBLAB'||type==='MODLAB'||type==='PITCHLAB'||type==='BEATLAB') {
      const grip=lab.locator(type==='BEATLAB'?'.fs-grip[data-song$=".186"]':type==='PITCHLAB'?'.fs-grip[data-song$=".213"]':type==='VERBLAB'?'.fs-grip[data-song$=".5"]':'.fs-grip[data-song$=".11"]');
      const box=await grip.boundingBox();
      assert.ok(box.width>=44 && box.height>=44);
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
        assert.equal(await cells.first().getAttribute('aria-pressed'),'true');
        await shot('steps');
      }
      if(type==='PITCHLAB') {
        await lab.locator('.ff-pic .fs-note').first().waitFor();
        assert.match(await lab.innerText(),/55 ms/);
        await lab.locator('.lab-pane select[data-k$=".p.4"]').selectOption({index:3});
        assert.equal(await lab.locator('.lab-scale button').count(),12);
        const key=lab.locator('.lab-scale button').first();
        const rect=await key.boundingBox();
        assert.ok(rect.width>=44 && rect.height>=44);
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
        const part=lab.locator('.lab-pane select[data-k$=".p.9"]');
        for(const [value,name] of [['33','notches'],['58','rotor'],['8','copies']]) {
          await part.selectOption(value);
          await shot(name);
          if(name==='notches') {
            const response=lab.locator('.ff-pic path.fs-out').first();
            assert.match(await response.getAttribute('d'),/^M[^Q]{700}/);
          }
        }
        await lab.locator('.lab-tabs button').filter({hasText:'+'}).click();
      } else if(await lab.locator('.lab-tabs select').count())
        await lab.locator('.lab-tabs select').selectOption('1');
      else await lab.locator('.lab-tabs button').filter({hasText:'+'}).click();
    } else if (type==='LIMITLAB') await lab.locator('.lab-tabs button').filter({hasText:'B ·'}).click();
    else await lab.locator('.lab-marks button').nth(1).click();
    await lab.locator('.lab-tabs [aria-pressed=true]').filter({hasText:'B ·'}).waitFor();
    for (const target of [lab.locator('.fs-grip:visible').first(),lab.locator('.lab-front .rg').first()]) {
      const from=await lab.locator('.lab-waves button').nth(2).boundingBox(), to=await target.boundingBox();
      await p.mouse.move(from.x+from.width/2,from.y+from.height/2);
      await p.mouse.down();
      await p.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:10});
      await p.mouse.up();
      assert.equal(await p.evaluate(t=>{
        const x=S88.song.tracks[t].inserts[0];
        return x.p[S88.LABS[x.type].matrix];
      },t),3);
      await p.evaluate(()=>S88Doc.undo());
    }
    await p.locator('.ff-wider').click();
    await p.locator('.lab-pane.matrix').waitFor();
    await p.locator('.lab-pane.matrix button').filter({ hasText: 'Add route' }).click();
    await p.locator('.lab-wire').first().waitFor();
    await shot('matrix');
    assert.equal(await p.locator('.ff-body').evaluate(e => e.scrollWidth>e.clientWidth+1),false);
    await p.locator('.lab-wire button').filter({ hasText: 'Remove' }).first().click();
    assert.equal(await p.locator('.lab-wire').count(),0);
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
    const lab=q.locator('.ff:has(.lab)');
    const rate=lab.locator('.lab-front [data-lab-setting="0"] [role="slider"]');
    await rate.waitFor();
    const box=await rate.boundingBox();
    assert.ok(box.width>=44 && box.height>=44);
    const before=Number(await rate.getAttribute('aria-valuenow'));
    await rate.press('ArrowRight');
    assert.ok(Number(await rate.getAttribute('aria-valuenow'))>before);
    await q.waitForTimeout(450);
    assert.doesNotMatch(await lab.innerText(),/Live meter unavailable/);
    assert.ok(await lab.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    assert.ok(await lab.evaluate(e=>e.querySelector('.ff-say').getBoundingClientRect().bottom
      <= e.getBoundingClientRect().bottom+1));
    await q.screenshot({path:'build/shots/'+type.toLowerCase()+'-'+width+'-rack.png'});
  } finally { await context.close(); }
}
try {
  for(const width of [1440,390]) for(const type of ['MODLAB','PITCHLAB','BEATLAB']) await rack(width,type);
  for (const type of ['FUZZLAB','FILTERLAB','LIMITLAB','FREQLAB','DELAYLAB','VERBLAB','MODLAB','PITCHLAB','BEATLAB']) for (const [w,h] of [[1440,900],[390,844]]) await shoot(type,w,h);
  assert.deepEqual(errors,[]);
} finally { await b.close(); }
