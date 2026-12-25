// SHOTS=folder node tests/browser/run.mjs ant-farm
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || 'SHOTS';
await mkdir(shots,{ recursive:true });
const browser = await chromium.launch({ args:['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
try {
  for (const width of [390,1280]) {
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
        buttons.length,buttons.every(r => r.width >= 44 && r.height >= 44 && r.bottom <= stage.top),
        b.width >= 44 && b.height >= 44 && b.bottom <= stage.bottom];
    });
    assert.deepEqual(size,[true,true,true,phone ? 4 : 5,true,true]);
    const data = key => p.locator('.af').getAttribute('data-'+key);
    const mode = name => p.waitForFunction(name =>
      document.querySelector('.af').dataset.mode === name,name);
    const target = { t:Number(await data('track')), p:Number(await data('pattern')) };
    assert(await p.evaluate(a => S88C.can('ants.keep',a),target));
    assert.match(await p.locator('#af-account').textContent(),/Mr Pike.*step/i);
    const notes = preview => p.evaluate(({ t,p,preview }) => {
      const s = preview ? JSON.parse(S88.songForEngine()) : S88.song;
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
    const result = await notes(true);
    await part('original').click();
    assert.deepEqual(await notes(true),original);
    await part('original').click();
    assert.deepEqual(await notes(true),result);
    await part('keep').click();
    await mode('kept');
    assert.deepEqual(await notes(false),result);
    await p.keyboard.press('ControlOrMeta+z');
    await mode('original');
    assert.deepEqual(await notes(false),original);
    assert.deepEqual(await notes(true),original);
    await part('original').click();
    await p.evaluate(() => { S88.start(); S88.flush(); S88App.transport('PLAY'); });
    await p.waitForFunction(() => !!document.querySelector('[id^=af-road][opacity="1"]'));
    await shot('walk');
    await p.evaluate(() => S88App.transport('STOP'));
    await part('on').click();
    assert(await p.getByRole('menuitemradio',{ name:'DRUMS' }).isDisabled());
    await p.keyboard.press('Escape');
    await p.out();
    assert.deepEqual(await p.page.evaluate(({ t,p }) =>
      JSON.parse(S88.songForEngine()).tracks[t].patterns[p].notes,target),original);
    await p.close();
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
