// Exercise the track menu, the expanded editor and both processors while playing River.
import assert from 'node:assert/strict';
process.env.S88_ENGINE_DIR ||= 'ui';
const {chromium,home}=await import('./site.mjs');
const b = await chromium.launch(), errors = [];
try {
  const p = await b.newPage({viewport:{width:1350,height:900}});
  p.setDefaultTimeout(14000);
  p.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole);
  const globalLoops = () => p.evaluate(() => [S88.song.loss,S88.looper.loops.map(l => l.state)]);
  const before = await globalLoops();
  await p.evaluate(() => S88Surface.visit('t3.effects',0));
  await p.locator('[data-k=addfx]').first().click();
  await p.locator('[data-fx=LOOPLAB] [role=menuitem]').first().click();
  const lab=p.locator('.ff-lab'), cards=lab.locator('.loop-deck'), one=cards.first().locator('button').first(), track = p.locator('.ll-bar select');
  const take = i=>cards.nth(i).locator('button').last().click();
  const click = key => p.locator('[data-k="looplab-'+key+'"]').first().click();
  await one.waitFor();
  assert.equal(await cards.count(),4);
  assert.equal(await lab.locator('.ff-pic .fs-grip').count(),4);
  assert.equal(await lab.locator('.loop-steps button').count(),64);
  assert.equal(await lab.locator('select,.ff-more,.ff-wider,[aria-haspopup=menu]').count(),0);
  for(const width of [1440,1350]) {
    await p.setViewportSize({width,height:900});
    await p.waitForFunction(()=>document.querySelector('.ff-pic .lab-grip'));
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    assert.deepEqual(await lab.evaluate(root=>{
      const frame=root.getBoundingClientRect();
      return [...root.querySelectorAll('.ff-body,.lab-column,button,[role=slider]')].filter(e=>{
        const r=e.getBoundingClientRect();
        return r.width && (r.bottom>frame.bottom+1 || r.right>frame.right+1 ||
          r.left<frame.left-1 || r.top<frame.top-1 || e.scrollHeight>e.clientHeight+1);
      }).map(e=>e.ariaLabel||e.className);
    }),[],String(width));
  }
  assert.equal(await p.locator('.ff input[type=range]').count(),0);
  const models=lab.locator('.lab-reference button');
  const hint=async i=>p.locator('.hint.on').filter({hasText:await models.nth(i).getAttribute('aria-description')}).waitFor();
  await models.first().hover();
  await hint(0);
  await models.first().press('Tab');
  await hint(1);
  await lab.locator('.lab-presets [aria-expanded]').click();
  await lab.getByRole('button',{name:'Four decays',exact:true}).click();
  assert.deepEqual(await p.evaluate(() => S88.song.tracks[3].inserts[0].p.filter((_,i)=>i%12===2)),[2,4,3,5]);
  const cells=lab.locator('.loop-steps button');
  const length=n=>cells.nth(n-1).click();
  await length(63);
  await cells.nth(62).press('ArrowRight');
  assert.equal(await cells.last().getAttribute('aria-pressed'),'true');
  const center=async cell=>{const r=await cell.boundingBox();return [r.x+r.width/2,r.y+r.height/2];};
  await p.mouse.move(...await center(cells.first()));
  await p.mouse.down();
  await p.mouse.move(...await center(cells.nth(6)),{steps:6});
  await p.mouse.up();
  assert.equal(await cells.nth(6).getAttribute('aria-pressed'),'true');
  for (let i=0;i<4;i++) {
    await cards.nth(i).locator('button').first().click();
    await length(i===1?8:4);
  }
  await one.click();
  assert.deepEqual(await p.evaluate(()=>S88.song.tracks[3].inserts[0].p.filter((_,i)=>i%12===1)),[4,8,4,4]);
  await click('together');
  await p.waitForFunction(() => S88.status.mix.insertNow.some(r => r[0]===3 && [53,57,61,65].every(i=>r[i]>0)));
  await p.locator('.ff [data-k$=".p.7"]').click();
  await p.screenshot({path:'build/shots/looplab.png'});
  await p.locator('.ff-close').click();
  await p.locator('.fst-name[data-k="tracks.3.inserts.0.open"]').waitFor();
  await p.evaluate(()=>S88Surface.page.enter('room:looplab'));
  await track.selectOption('4/-1');
  await click('add');
  assert.equal(await p.locator('.ll-panel .ff-lab .loop-deck').count(),4);
  await lab.getByRole('button',{name:'Machine · Film'}).click();
  await length(8);
  await take(0);
  await p.waitForFunction(() => S88.status.mix.insertNow.some(r => r[0]===4 && r[53]>0));
  const read = () => p.evaluate(() => S88.status.mix.insertNow.filter(r=>r.length===67).map(r=>[r[0],r[53],r[57]]));
  const [pad,texture] = await read();
  assert.equal(pad[0],3);
  assert.equal(texture[0],4);
  assert.equal(texture[2],0);
  await p.waitForFunction(n => S88.status.mix.insertNow.some(r => r[0]===4 && r[53]>n),texture[1]);
  const [later] = await read();
  assert.equal(later[1],pad[1]);
  assert(later[2]>pad[2]);
  await track.selectOption('3/0');
  await click('reset');
  await p.waitForFunction(() => !S88.status.mix.insertNow.find(r=>r[0]===3)[53]);
  await take(0);
  await p.waitForSelector('.loop-deck[data-deck="0"][data-state=dubbing]');
  await take(0);
  await click('undo');
  await p.locator('.ff [data-k$=".p.6"]').click();
  await p.locator('.ff [role=slider][data-k$=".mix"]').press('End');
  assert.deepEqual(await p.evaluate(()=>S88.song.tracks.slice(3,5).map(t=>[t.inserts[0].mix,t.inserts[0].p[6]])),[[100,1],[50,0]]);

  await click('stop-one');
  await p.waitForSelector('.loop-deck[data-deck="0"][data-state=stopped]');
  await take(0);
  await p.waitForSelector('.loop-deck[data-deck="0"][data-state=playing]');
  await click('clear');
  assert.equal(await lab.locator('[data-k=looplab-clear].confirm').count(),1);
  assert.equal(await cards.first().getAttribute('data-state'),'playing');
  await click('clear');
  await p.waitForSelector('.loop-deck[data-deck="0"][data-state=empty]');
  assert.deepEqual(await globalLoops(),before);
  await p.evaluate(() => S88Surface.visit('t4.effects',0));
  await p.locator('.fst-name[data-k="tracks.4.inserts.0.open"]').click();
  await p.waitForSelector('.loop-deck[data-deck="0"][data-state=playing]');
  await p.setViewportSize({width:390,height:820});
  assert(await lab.locator('.ff-body').evaluate(el=>el.scrollWidth<=el.clientWidth));
  assert.deepEqual(errors,[]);
  console.log('Looplab: Pad and Texture inserts, four decays, freeze, undo, reverse, wet, clear and phone layout passed');
} finally { await b.close(); }
