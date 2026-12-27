// SHOTS=folder node tests/browser/run.mjs ant-farm
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots');
await mkdir(shots,{ recursive:true });
const browser = await chromium.launch({ args:['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
try {
  for (const width of [390,1440]) {
    const phone = width === 390;
    const p = await room(browser,'lab:ant-farm',{
      errors, viewport:{ width,height:820 }, isMobile:phone, hasTouch:phone,
      reducedMotion:phone ? 'reduce' : 'no-preference',
    });
    const shot = name => p.screenshot({ path:join(shots,`ant-farm-${name}-${width}.png`) });
    const part = id => p.locator('.af [data-k="'+id+'"]');
    const plan = p.getByRole('button',{ name:'New plan',exact:true });
    await p.waitForSelector('#af-carrier');
    const size = await p.evaluate(() => {
      const stage = document.querySelector('.af-stage').getBoundingClientRect();
      const buttons = [...document.querySelectorAll('.af-bar button')]
        .map(e => e.getBoundingClientRect()).filter(b => b.width);
      const b = document.querySelector('.af-plan').getBoundingClientRect();
      return [document.documentElement.scrollWidth <= innerWidth,
        document.documentElement.scrollHeight <= innerHeight, stage.height > innerHeight*.7,
        buttons.length,buttons.every(r => Math.min(r.width, r.height) >= (matchMedia('(pointer: coarse)').matches ? 43.9 : 41.9) && r.bottom <= stage.top),
        Math.min(b.width, b.height) >= (matchMedia('(pointer: coarse)').matches ? 43.9 : 41.9) && b.bottom <= stage.bottom];
    });
    assert.deepEqual(size,[true,true,true,phone ? 4 : 5,true,true]);
    const data = key => p.locator('.af').getAttribute('data-'+key);
    const mode = name => p.waitForFunction(name =>
      document.querySelector('.af').dataset.mode === name,name);
    const select = async name => {
      await part('on').click();
      await p.getByRole('menuitemradio',{ name,exact:true }).click();
    };
    await select('LEAD');
    const target = { t:Number(await data('track')), p:Number(await data('pattern')) };
    assert(await p.evaluate(a => S88C.can('ants.keep',a),target));
    assert.match(await p.locator('#af-account').textContent(),/Mr Pike.*notes/i);
    const notes = preview => p.evaluate(({ t,p,preview }) => {
      const s = preview ? S88.previewPattern(S88.song) : S88.song;
      return s.tracks[t].patterns[p].notes;
    },{ ...target,preview });
    const original = await notes(false), first = await notes(true);
    assert.notDeepEqual(first,original);
    await shot('plan');
    if (phone) await plan.tap();
    else await plan.click();
    assert.notDeepEqual(await notes(true),first);
    assert.deepEqual(await notes(false),original);
    await p.keyboard.press('ControlOrMeta+z');
    await p.waitForFunction(() => document.querySelector('.af').dataset.seed === '7');
    await mode('original');
    assert.deepEqual(await notes(true),original);
    await part('original').click();
    assert.deepEqual(await notes(true),first);
    await plan.press('Space');
    assert.equal(await data('seed'),'8');
    await plan.press('Enter');
    assert.equal(await data('seed'),'9');
    if (phone) await part('more').tap();
    await part('policy').click();
    await p.getByRole('menuitemradio',{ name:'Longer tea breaks' }).click();
    if (phone) {
      await shot('more');
      await part('more').tap();
    }
    assert.match(await part('policy').textContent(),/^Policy:/);
    const result = await notes(true);
    // (closing More makes the stage taller, and it is drawn again for that)
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => setTimeout(done,100))));
    const svg = await p.locator('.af-print svg').elementHandle();
    await part('original').click();
    assert.deepEqual(await notes(true),original);
    await part('original').click();
    assert.deepEqual(await notes(true),result);
    await p.evaluate(() => new Promise(requestAnimationFrame));
    assert(await svg.evaluate(el => el.isConnected));
    await part('keep').click();
    await mode('kept');
    await p.evaluate(() => S88Doc.dispatch([S88Ops.set(['key'],5)],{ history:false }));
    await p.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await data('mode'),'kept');
    assert.deepEqual(await notes(false),result);
    await p.keyboard.press('ControlOrMeta+z');
    await mode('original');
    assert.deepEqual(await notes(false),original);
    assert.deepEqual(await notes(true),original);
    await p.evaluate(() => S88C.exec('ants.plan',{}));
    await p.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await data('mode'),'original');
    await p.evaluate(() => S88Doc.dispatch([S88Ops.set(['key'],2)],{ history:false }));
    await p.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await data('mode'),'original');
    await select('PAD');
    await p.waitForSelector('#af-plank');
    await p.evaluate(() => {
      window.reads = [];
      const stage = document.querySelector('.af-stage');
      for (const k of ['clientWidth','clientHeight']) {
        const { get } = Object.getOwnPropertyDescriptor(Element.prototype,k);
        Object.defineProperty(stage,k,{ get() { reads.push(k); return get.call(this); } });
      }
      for (const k of ['getTotalLength','getPointAtLength']) {
        const fn = SVGGeometryElement.prototype[k];
        SVGGeometryElement.prototype[k] = function(...args) {
          reads.push(k);
          return fn.apply(this,args);
        };
      }
      new MutationObserver(() => reads.push('speech')).observe(
        document.querySelector('.af [role=status]'),{ childList:true,subtree:true });
      S88.start();
      S88.flush();
      S88App.transport('PLAY');
    });
    await p.waitForFunction(() => !!document.querySelector('[id^=af-road][opacity="1"]'));
    await shot('walk');
    assert.deepEqual(await p.evaluate(() => reads.slice(0,3)),[]);
    await p.evaluate(() => S88App.transport('STOP'));
    await part('on').click();
    assert(await p.getByRole('menuitemradio',{ name:'DRUMS' }).isDisabled());
    await p.keyboard.press('Escape');
    await p.evaluate(() => {
      Object.defineProperty(document,'hidden',{ configurable:true,value:true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert(!await p.evaluate(() => S88.previewing()));
    await p.evaluate(() => { delete document.hidden; });
    await mode('original');
    await part('original').click();
    await p.evaluate(() => {
      let s = S88Ops.clone(S88.song);
      for (let i=s.tracks.length-1; i>=0; i--)
        if (i !== 5) s = S88Ops.applyAll(s,S88Edits.removeTrack(s,i));
      S88Doc.load(s);
    });
    await mode('original');
    assert(!await p.evaluate(() => S88.previewing()));
    await p.out();
    assert(!await p.page.evaluate(() => S88.previewing()));
    await p.close();
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
