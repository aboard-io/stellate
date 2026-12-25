// node tests/browser/classics-plots.mjs
// Also run node tests/browser/plugin-pages.mjs bucket worn-tape for the native faces.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  for (const width of [1280, 390]) {
    const phone = width === 390, errors = [];
    const context = await browser.newContext({
      viewport: { width, height: 860 }, hasTouch: phone, isMobile: phone,
    });
    const p = await room(context, 'rack:walnut', { errors });
    const cdp = phone && await context.newCDPSession(p.page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: x == null ? [] : [{ x, y }],
    });
    const history = () => p.evaluate(() => S88Doc.history.length);
    const undo = async () => {
      await p.evaluate(() => S88Doc.undo());
      await p.waitForTimeout(180);
    };
    const value = sel => p.locator(sel).first().getAttribute('aria-valuetext');
    const slider = async sel => {
      const el = p.locator(sel).first();
      assert.equal(await el.getAttribute('role'), 'slider');
      assert(await el.getAttribute('aria-label'));
      assert(await value(sel));
      const b = await el.boundingBox();
      assert(b.width >= 43.9 && b.height >= 43.9, sel + ' reach');
      return b;
    };
    async function pull(sel, dx, dy, check) {
      const el = p.locator(sel).first();
      await el.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center' }));
      await p.waitForTimeout(140);
      const b = await slider(sel), x = b.x + b.width / 2, y = b.y + b.height / 2;
      const before = await value(sel), steps = await history();
      const node = await el.elementHandle();
      await node.evaluate(e => {
        const art = e.closest('svg, .wx-stage');
        window.plotWatch = { art, scroll: document.scrollingElement.scrollTop, added: 0 };
        const watch = new MutationObserver(rows => {
          for (const r of rows) for (const n of r.addedNodes) if (n.nodeType === 1) ++plotWatch.added;
        });
        watch.observe(art, { subtree: true, childList: true });
        plotWatch.watch = watch;
      });
      if (phone) await touch('touchStart', x, y);
      else { await p.mouse.move(x, y); await p.mouse.down(); }
      for (let i = 1; i <= 8; i++) {
        const a = x + dx * i / 8, b = y + dy * i / 8;
        if (phone) await touch('touchMove', a, b);
        else await p.mouse.move(a, b);
        await p.waitForTimeout(25);
      }
      await p.waitForTimeout(80);
      assert.notEqual(await value(sel), before, sel);
      assert(await node.evaluate(e => {
        const w = window.plotWatch;
        w.watch.disconnect();
        return e.isConnected && w.art.isConnected && !w.added &&
          document.scrollingElement.scrollTop === w.scroll &&
          !!w.art.querySelector('.hw-tag.is-on, .wx-handle output:not([hidden])');
      }), sel + ' stays put with its value visible');
      await check();
      if (phone) await touch('touchEnd');
      else await p.mouse.up();
      assert.equal(await history(), steps + 1, sel + ' one gesture');
      await undo();
      assert.equal(await value(sel), before, sel + ' restored');
    }

    const cut = '[data-grip=cutoff]', knob = '[data-rk-node="walnut.i_cutoff"]';
    await p.waitForSelector(cut);
    await p.waitForTimeout(1300);
    const low = await value(knob);
    await pull(cut, 38, -14, async () => {
      assert.notEqual(await value(knob), low);
      assert(+await p.getAttribute('[data-rk-node="walnut.i_emphasis"]', 'aria-valuenow') > 0);
    });
    const original = await value(cut);
    await p.press(knob, 'PageUp');
    await p.waitForTimeout(100);
    assert.notEqual(await value(cut), original);
    await undo();
    for (const id of ['attack', 'decay', 'sustain', 'loud_attack', 'loud_decay', 'loud_sustain']) {
      const sel = '[data-grip=' + id + ']';
      await slider(sel);
      const was = await value(sel);
      await p.press(sel, 'End');
      await p.waitForTimeout(80);
      await p.press(sel, 'Home');
      await p.waitForTimeout(80);
      assert.equal(+await p.getAttribute(sel, 'aria-valuenow'), 0, id);
      assert(was);
    }

    await p.enter('lab:drone');
    await p.getByRole('radio', { name: 'Panel', exact: true }).click();
    await p.waitForSelector('.dl-wave .hw-grip');
    const rate = '.dl-lfo-row [data-key$=".rate"]', depth = '.dl-lfo-row [data-key$=".depth"]';
    const speed = await value(rate), amount = await value(depth);
    const down = +await p.getAttribute(depth, 'aria-valuenow') > 50 ? 17 : -17;
    await pull('.dl-wave .hw-grip', 28, down, async () => {
      assert.notEqual(await value(rate), speed);
      assert.notEqual(await value(depth), amount);
    });
    await p.click('[data-key=intime]');
    const sync = await value(rate);
    await pull('.dl-wave .hw-grip', -40, 0, async () => assert.notEqual(await value(rate), sync));

    await p.enter('lab:weather');
    const canopy = '.wx-handle';
    await p.locator('.wx-boot').last().click();
    await p.waitForTimeout(120);
    await pull(canopy, -145, 0, async () => {
      assert.equal(await p.locator('.wx-boot').first().getAttribute('aria-pressed'), 'true');
    });
    await p.press(canopy, 'ArrowLeft');
    assert.equal(await p.getAttribute(canopy, 'aria-valuenow'), '0');

    await p.enter('lab:radiophonic');
    const input = '.ws-three input[type=range]';
    const start = await p.locator(input).first().inputValue();
    await pull('.ws-cut [data-grip=begin]', 50, 0, async () => {
      assert.notEqual(await p.locator(input).first().inputValue(), start);
    });
    assert.equal(await p.locator('.ws-cut .hw-grip').count(), 6);
    await p.locator('.ws-cut [data-grip=end]').first().press('Home');
    assert(+await p.locator(input).nth(1).inputValue() > +start);

    await p.enter('lab:synthbook');
    await p.locator('.bk-notebook').click();
    const go = async id => {
      await p.evaluate(id => S88Synthbook.goTo(id), id);
      await p.waitForTimeout(150);
    };
    await go('system55');
    const ptr = '[data-sb-ptr=cutoff]', from = await p.getAttribute(ptr, 'x2');
    await pull(cut, 25, -12, async () => assert.notEqual(await p.getAttribute(ptr, 'x2'), from));
    await go('model-d');
    const attack = await value('[data-knob=fAtk]');
    await pull('[data-grip=fAtk]', 18, 0, async () => {
      assert.notEqual(await value('[data-knob=fAtk]'), attack);
    });
    await p.press('[data-knob=fAtk]', 'PageUp');
    assert.notEqual(await value('[data-grip=fAtk]'), attack);
    await undo();
    assert.equal(await value('[data-grip=fAtk]'), attack);
    await go('ppg');
    const index = '[data-sb-ptr=index]', old = await p.getAttribute(index, 'y2');
    await pull('[data-grip=index]', 0, -30, async () => {
      assert.notEqual(await p.getAttribute(index, 'y2'), old);
    });
    await go('cz101');
    const stage = '[data-grip=st0]', caps = '.sb-slider-cap';
    const heights = () => p.locator(caps).evaluateAll(els => els.slice(0, 2).map(e => e.getAttribute('y')));
    const before = await heights();
    await pull(stage, 24, 16, async () => {
      const after = await heights();
      assert.equal(after.length, 2);
      assert(after.every((v, i) => v !== before[i]));
    });
    await go('k5');
    assert.equal(await p.locator('.hw-grip').count(), 16);
    const partial = '[data-grip="harm.4"]';
    await slider(partial);
    await p.press(partial, 'End');
    assert.equal(await p.evaluate(() => S88LabStore.state('synthbook').sheets.k5['harm.4']), 1);
    await go('mellotron');
    assert.equal(await p.locator('.hw-grip').count(), 0);
    assert.deepEqual(errors, []);
    await context.close();
  }
} finally { await browser.close(); }
