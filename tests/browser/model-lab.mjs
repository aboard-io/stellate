// Open real presets in River's Sound dock. Run with node tests/browser/run.mjs model-lab.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';

const browser = await chromium.launch();
const errors = [];
const presets = [
  ['Grand piano, model', 'concert-grand', 'hardness', 'C4'],
  ['Nylon guitar, model', 'nylon-guitar', 'pick', 'C4'],
  ['Violin, model', 'violin', 'pressure', 'A4'],
  ['Gayageum, model', 'gayageum', 'pick', 'C4'],
  ['Santur, model', 'santur', 'mallet', 'E4'],
  ['Haegeum, model', 'haegeum', 'pressure', 'A4'],
  ['Gyil, model', 'gyil', 'mallet', 'C4'],
  ['Flute, model', 'flute', 'breath', 'C5'],
  ['Tine piano, model', 'tine-piano', 'hammer', 'C4'],
  ['Trombone, model', 'trombone', 'breath', 'C4'],
  ['Drawbar organ, model', 'drawbar-organ', 'bars', 'C4'],
  ['GM drums, built', 'gm-kit', 'skinslevel', 'hit'],
];

// A narrow drawer scrolls vertically. At desktop size all eight controls fit.
function measure(panel) {
  const frame = panel.getBoundingClientRect(), dock = panel.parentElement.getBoundingClientRect();
  const problems = [];
  if (Math.abs(frame.width - dock.width) > 2 || Math.abs(frame.height - dock.height) > 2) {
    problems.push([frame.width, frame.height, dock.width, dock.height]);
  }
  for (const e of panel.querySelectorAll('.ml-frame,.ff-body,.ml-detail,.lab-block,button,.rg')) {
    const rect = e.getBoundingClientRect();
    if (!rect.width) continue;
    if (rect.left < frame.left - 1 || rect.right > frame.right + 1 || e.scrollWidth > e.clientWidth + 1 ||
        (frame.width >= 960 && (rect.bottom > frame.bottom + 1 || e.scrollHeight > e.clientHeight + 1)) ||
        (e.matches('button,.rg') && Math.min(rect.width, rect.height) < 43.9)) {
      problems.push([e.className, rect.width, rect.height]);
    }
  }
  return problems;
}

// Mount the real face in a page of several sizes. Measuring here avoids hundreds of preset loads and audio resets.
async function allSizes(page, phone) {
  const sizes = phone ? [[390,844]] : [[1347,768], [1120,640], [960,600]];
  await page.evaluate(dimensions => {
    const dock = document.createElement('div');
    dock.className = 'pl';
    dock.style.cssText = 'position:fixed;left:0;top:0;z-index:9999';
    document.body.append(dock);
    const specs = Object.values(S88InstrumentSpecs);
    if (specs.length !== 170) throw Error('Expected 170 panels');
    try {
      for (const spec of specs) {
        const panel = S88ModelLab.face({
          spec, t: S88L10n.t, art: { hammer: 'art/instruments/hammer.svg' },
          source: values => S88InstrumentKit.instrumentToSpl({ id: spec.id, family: spec.family, controls: values }, spec),
        });
        dock.replaceChildren(panel);
        const get = s => panel.querySelector(s);
        for (const mode of ['edit', 'play', 'spl']) {
          get('[data-mode=' + mode + ']').click();
          const sections = mode === 'edit' ? 4 : 1;
          for (let i = 0; i < sections; i++) {
            if (mode === 'edit') get('[data-part="' + i + '"]').click();
            for (const [width,height] of dimensions) {
              Object.assign(dock.style, { width: width + 'px', height: height + 'px' });
              const fail = what => { throw Error([spec.id, mode, i, width, height, what].join(' ')); };
              const body = get('.ff-body');
              if (body.scrollWidth > body.clientWidth + 1) fail('horizontal scroll');
              const picture = get('.ml-figure, .mp-portrait').getBoundingClientRect();
              if (!picture.width || !picture.height) fail('hidden illustration');
              if (get('.ml-view').firstElementChild !== get('.ml-picture')) fail('reading order');
              if (mode === 'edit' && panel.querySelectorAll('.ml-section .ml-grip[role=slider]').length !== 2) fail('handles');
              for (const target of panel.querySelectorAll('button,select,.rg,.ml-grip,textarea')) {
                const r = target.getBoundingClientRect();
                if (Math.min(r.width, r.height) < 43.99) fail('target ' + Math.round(r.width) + ' x ' + Math.round(r.height) + ' ' + target.outerHTML.slice(0,100));
                if (r.left < -1 || r.right > width + 1) fail('target outside dock');
                if (target.scrollWidth > target.clientWidth + 1) fail('clipped ' + target.textContent);
              }
              for (const bar of panel.querySelectorAll('.rg')) {
                if (+bar.getAttribute('aria-valuemin') < 0 && +bar.style.getPropertyValue('--mid') !== .5)
                  fail('center ' + bar.dataset.param);
              }
            }
          }
        }
      }
    } finally {
      dock.remove();
    }
  }, sizes);
}

async function pull(page, grip, phone) {
  await grip.scrollIntoViewIfNeeded();
  const box = await grip.boundingBox();
  const x = box.x + box.width/2, y = box.y + box.height/2;
  if (phone) {
    const session = await page.context().newCDPSession(page);
    const send = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [{ x, y }]);
    await send('touchMove', [{ x: x + 19, y: y - 18 }]);
    await send('touchEnd', []);
    await session.detach();
  } else {
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+19, y-18, { steps: 5 });
    await page.mouse.up();
  }
}

async function exercise(viewport) {
  const page = await browser.newPage({ viewport, hasTouch: true });
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(7500);
  await page.goto(home('#t2.sound'));
  await whole(page);
  const lab = page.locator('.model-lab:visible');
  const mode = which => lab.locator('[data-mode="' + which + '"]').click();
  const state = () => page.evaluate(() => S88.song.tracks[2].patch.instrument);
  // The panel follows the song on the next frame.
  const undo = () => page.evaluate(async () => {
    S88Doc.undo();
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
  });
  let saved;
  for (const [name, id, first, note] of presets) {
    await page.evaluate(name => {
      S88C.exec('preset.load', { for: 'patch', t: 2, name });
      const g = S88Surface.page.g;
      Object.assign(g.U, { t: 2, tab: 'sound', shut: false });
      g.paint();
    }, name);
    // (its card is what a track opens at; All settings is the lab)
    await page.locator('.model-lab:visible, .dv button:visible:has-text("All settings")').first().waitFor();
    if (!await lab.count()) await page.locator('.dv button:visible', { hasText: 'All settings' }).first().click();
    await page.locator('.model-lab[data-instrument="' + id + '"]:visible').waitFor();
    assert.equal((await state()).id, id);
    if (await lab.locator('.ml-figure img').count()) await lab.locator('.ml-figure img').evaluate(img => img.decode());
    assert.equal((await lab.locator('.ml-hear').innerText()).trim(), 'Hear ' + note);
    await mode('edit');
    assert.deepEqual(await lab.evaluate(measure), [], name + ' Edit');
    assert.doesNotMatch(await lab.innerText(), /model-lab-|fitted-lab-|undefined/);
    if (id === 'concert-grand') {
      assert.equal(await lab.locator('.ml-lesson h2').textContent(), 'Hammers');
      assert.match(await lab.locator('[data-param=strike] output').innerText(), /% of string/);
    }
    if (id === 'gm-kit') {
      const zone = lab.locator('.ml-zone');
      assert.equal(await zone.locator('option').count(), 47);
      for (const [note, kind] of [[42,'disc'], [63,'drum'], [81,'triangle'], [38,'drum']]) {
        await zone.selectOption(String(note));
        assert.equal(await lab.locator('.ml-section').getAttribute('data-kind'), kind);
      }
    }
    if (id === 'concert-grand' || id === 'violin') {
      const [one,two] = Object.keys((await state()).controls);
      const grip = lab.locator('.ml-section .ml-grip').first();
      const prior = await state();
      await pull(page, grip, viewport.width === 390);
      for (const k of [one,two]) assert.notEqual((await state()).controls[k], prior.controls[k], k);
      await undo();
      assert.deepEqual(await state(), prior, 'two axes are one undo');
      await grip.press('ArrowRight');
      assert.equal((await state()).controls[one], prior.controls[one] + 1);
      await grip.press('Shift+ArrowUp');
      assert.equal((await state()).controls[one], prior.controls[one] + 11);
      assert.equal(await grip.getAttribute('aria-valuetext'),
        await lab.locator('[data-param="' + one + '"]').getAttribute('aria-valuetext'));
      await undo();
      if ((await state()).controls[one] !== prior.controls[one]) await undo();
      assert.deepEqual(await state(), prior);
    }
    for (let section = 0; section < 4; section++) {
      await lab.locator('[data-part="' + section + '"]').click();
      const projected = await lab.locator('.ml-pointer').count() ? 2 : 0;
      // (beside the microphones', which stand in every view: model-mics.mjs)
      assert.equal(await lab.locator('[role=slider]:not(.ml-mics *, .mp-grab)').count(), 4 + projected);
      assert.equal(await lab.locator('.rg[role=slider]:not(.ml-mics *)').count(), 2);
      assert.equal(await lab.locator('.ml-grip[role=slider][tabindex="0"]').count(), 2 + projected);
      assert.deepEqual(await lab.evaluate(measure), [], name + ' section ' + section);
    }
    await mode('play');
    assert.equal(await lab.locator('.rg[role=slider]:not(.ml-mics *)').count(), 8);
    assert.deepEqual(await lab.evaluate(measure), [], name + ' Play');

    if (id === 'concert-grand') {
      await page.evaluate(() => {
        const at = ['tracks', 2, 'patch', 'mod', 0];
        const route = { ...S88Ops.get(S88.song, at), src: 2, dst: 'OP A TABLE X', amt: 10 };
        S88Doc.dispatch([S88Ops.set(at, route)], { label: 'Test band' });
        S88Surface.page.g.paint();
        S88ModLive.wake();
      });
      await lab.locator('[data-param=hardness] .mv-far').waitFor({ state: 'visible' });
      await lab.locator('[data-param=hardness] .mv-now').waitFor({ state: 'attached' });
      await undo();
    }
    const slider = lab.locator('[data-param="' + first + '"]');
    const values = (await state()).controls;
    if (id === 'concert-grand' && viewport.width > 960) {
      const { x, y, width, height } = await slider.evaluate(el => el.getBoundingClientRect().toJSON());
      await page.mouse.move(x + width * .25, y + height / 2);
      await page.mouse.down();
      await page.mouse.move(x + width * .65, y + height / 2, { steps: 8 });
      await page.mouse.up();
      assert.notEqual((await state()).controls[first], values[first]);
      await undo();
      assert.deepEqual((await state()).controls, values, 'a drag is one undo');
    }
    const typed = id === 'gm-kit' ? 67 : 77;
    await slider.locator('output').tap();
    await slider.locator('input').fill(String(typed));
    await page.keyboard.press('Enter');
    assert.deepEqual((await state()).controls, { ...values, [first]: typed });
    assert.equal(await slider.getAttribute('aria-valuenow'), String(typed));
    if (id === 'concert-grand') saved = await page.evaluate(() => JSON.stringify(S88.song));
    await mode('spl');
    const editor = lab.locator('textarea.ml-source');
    const decoded = await editor.evaluate((code, id) =>
      S88InstrumentKit.readInstrumentState(code.value, S88InstrumentSpecs[id], S88Spl), id);
    assert.deepEqual(decoded, await state());
    if (id === 'concert-grand') {
      const draft = await editor.inputValue();
      const apply = lab.locator('.ml-apply');
      await editor.fill(draft + '\nlet broken = @');
      await apply.click();
      await lab.locator('.ml-error:not(:empty)').waitFor();
      assert.match(await lab.locator('.ml-error').innerText(), /line \d+/);
      assert.deepEqual(await state(), decoded);
      await editor.fill(draft.replace('"def":77', '"def":45').replace('"def":64', '"def":32'));
      await apply.click();
      await page.waitForFunction(() => S88.song.tracks[2].patch.instrument.controls.hardness === 45);
      assert.equal((await state()).controls.strike, 32);
      await undo();
      assert.deepEqual(await state(), decoded);
    }
    await lab.locator('.ml-reset').click();
    assert.notEqual((await state()).controls[first], typed);
    await undo();
    assert.equal((await state()).controls[first], typed);
    await mode('play');
    assert.equal(await slider.getAttribute('aria-valuenow'), String(typed));
    await undo();
    assert.deepEqual((await state()).controls, values);
  }
  await page.evaluate(json => {
    S88C.exec('song.load', { song: JSON.parse(json), fresh: true });
    const g = S88Surface.page.g;
    Object.assign(g.U, { t: 2, tab: 'sound', shut: false });
    g.paint();
  }, saved);
  assert.equal((await state()).controls.hardness, 77);
  await mode('play');
  assert.equal(await lab.locator('[data-param=hardness]').getAttribute('aria-valuenow'), '77');
  await allSizes(page, viewport.width === 390);
  await page.close();
}

try {
  await exercise({ width: 1440, height: 900 });
  await exercise({ width: 390, height: 844 });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
