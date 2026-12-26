// The wheel tie and the big wave's two axes, at phone width. No sound required.
import assert from 'node:assert/strict';
import {chromium} from './site.mjs';
import {room} from './room.mjs';
const browser = await chromium.launch(), errors = [];
try {
  const p = await room(await browser.newContext({viewport: {width: 375, height: 812}, isMobile: true, hasTouch: true}), 'lab:drone', {errors});
  await p.getByRole('radio', {name: 'Panel', exact: true}).click();
  const mode = v => p.locator('.dl-clock [data-v="' + v + '"]').click();
  const field = key => p.locator('[data-key="lfo1.' + key + '"]');
  const read = () => p.evaluate(() => S88DroneLab.runtime.state.lfos[0]);
  await mode('time');
  assert.ok((await read()).div);
  await mode('wheel');
  assert.equal(await field('rate').count() + await field('div').count(), 0);
  for (const [k, v] of [['wheel', '2'], ['over', '5'], ['under', '7']]) await field(k).selectOption(v);
  const start = await read();
  assert.equal(start.div, 0);
  assert.match(await p.locator('.dl-pegs').nth(1).locator('.dl-tied').innerText(), /LFO 1/);
  assert.match(await p.locator('.dl-period').innerText(), /8 holes .* s per turn .* s per LFO cycle/);
  for (const width of [390, 1280, 375]) {
    await p.setViewportSize({width, height: 812});
    await p.waitForFunction(phone => document.querySelector('.dl-holes').children[7].getBoundingClientRect().top > document.querySelector('.dl-holes').children[0].getBoundingClientRect().top === phone, width < 400); // (its own page is laid out a moment after the window)
    const rows = await p.locator('.dl-holes').evaluateAll(groups => groups.map(group => {
      const rects = [...group.children].map(b => b.getBoundingClientRect());
      return {left: rects[0].left, first: rects.filter(r => r.top === rects[0].top).length, count: rects.length};
    }));
    assert.equal(new Set(rows.map(r => r.left)).size, 1);
    assert.ok(rows.every(r => r.count !== 8 || r.first === (width < 400 ? 4 : 8)));
    if (width < 400) assert.ok((await p.locator('.dl-rack').boundingBox()).height <= 88);
    else assert.ok((await p.locator('.dl-clock').boundingBox()).width < 320);
  }
  const grip = p.locator('[data-grip="lfo1"]');
  await grip.evaluate(e => e.scrollIntoView({block: 'center'}));
  const drag = async (dx, dy) => {
    const b = await grip.locator('.hw-reach').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, {steps: 5}); await p.mouse.up();
    return read();
  };
  const a = await drag(40, 0), b = await drag(0, 18);
  assert.ok(a.over / a.under > 5 / 7 && a.depth === start.depth && a.rate === start.rate);
  assert.ok(b.depth < a.depth && a.over === b.over && a.under === b.under);
  await grip.press('ArrowLeft');
  const c = await read();
  assert.ok(c.over / c.under < b.over / b.under);
  assert.equal(await field('over').inputValue(), String(c.over));
  assert.equal(await field('under').inputValue(), String(c.under));
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const damper = p.locator('[data-ctl="pulse.follower"]');
  assert.ok(await damper.isHidden());
  await p.locator('[data-key="peg0.1"]').click();
  assert.ok(await damper.isVisible());
  const bar = p.locator('[data-ctl="pulse.bar"]');
  assert.ok(await bar.isHidden());
  await p.locator('[data-key="peg1.1"]').click();
  assert.ok(await bar.isVisible());
  const small = await p.locator('.dl-clock button, .dl-gears select, .dl-wave .hw-reach, .dl-hole, .dl-pulse .hw-ctl, .dl-lfo button').evaluateAll(es =>
    es.filter(e => e.getClientRects().length).filter(e => { const r = e.getBoundingClientRect(); return r.width < 43.99 || r.height < 43.99; }).map(e => e.outerHTML.slice(0, 100)));
  assert.deepEqual(small, []);
  await p.locator('[data-key="peg1.1"]').click();
  assert.ok(await bar.isHidden());
  await p.locator('[data-key="peg0.1"]').click();
  assert.ok(await damper.isHidden());
  await mode('free');
  assert.equal((await read()).wheel, 0);
  assert.equal(await p.locator('.dl-gears').count(), 0);
  assert.equal(await field('rate').count(), 1);
  await mode('wheel');
  await p.getByRole('radio', {name: 'Machine', exact: true}).click();
  await p.waitForFunction(() => S88DroneMachine.state.wheels[0].tied?.includes(1));
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
