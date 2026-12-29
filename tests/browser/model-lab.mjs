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
  ['Flute, model', 'flute', 'breath', 'C5'],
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

async function exercise(viewport) {
  const page = await browser.newPage({ viewport, hasTouch: true });
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(7500);
  await page.goto(home('#t2.sound'));
  await whole(page);
  const lab = page.locator('.model-lab:visible');
  const mode = which => lab.locator('[data-mode="' + which + '"]').click();
  const state = () => page.evaluate(() => S88.song.tracks[2].patch.instrument);
  const undo = () => page.evaluate(() => S88Doc.undo());
  let saved;
  for (const [name, id, first, note] of presets) {
    await page.evaluate(name => {
      S88C.exec('preset.load', { for: 'patch', t: 2, name });
      const g = S88Surface.page.g;
      Object.assign(g.U, { t: 2, tab: 'sound', shut: false });
      g.paint();
    }, name);
    await page.locator('.model-lab[data-instrument="' + id + '"]:visible').waitFor();
    assert.equal((await state()).id, id);
    await lab.locator('.ml-figure img').evaluate(img => img.decode());
    assert.equal((await lab.locator('.ml-hear').innerText()).trim(), 'Hear ' + note);
    await mode('edit');
    assert.deepEqual(await lab.evaluate(measure), [], name + ' Edit');
    assert.doesNotMatch(await lab.innerText(), /model-lab-|fitted-lab-|undefined/);
    if (id === 'concert-grand') {
      assert.equal(await lab.locator('.ml-lesson h2').textContent(), 'Hammers');
      assert.match(await lab.locator('[data-param=strike] output').innerText(), /% of string/);
    }
    for (let section = 0; section < 4; section++) {
      await lab.locator('[data-part="' + section + '"]').click();
      assert.equal(await lab.getByRole('slider').count(), 2);
    }
    await mode('play');
    assert.equal(await lab.getByRole('slider').count(), 8);
    assert.deepEqual(await lab.evaluate(measure), [], name + ' Play');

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
    await slider.locator('output').tap();
    await slider.locator('input').fill('77');
    await page.keyboard.press('Enter');
    assert.deepEqual((await state()).controls, { ...values, [first]: 77 });
    assert.equal(await slider.getAttribute('aria-valuenow'), '77');
    if (id === 'concert-grand') saved = await page.evaluate(() => JSON.stringify(S88.song));
    await mode('spl');
    const decoded = await lab.locator('code').evaluate((code, id) =>
      S88InstrumentKit.readInstrumentState(code.textContent, S88InstrumentSpecs[id], S88Spl), id);
    assert.deepEqual(decoded, await state());
    await lab.locator('.ml-reset').click();
    assert.notEqual((await state()).controls[first], 77);
    await undo();
    assert.equal((await state()).controls[first], 77);
    await mode('play');
    assert.equal(await slider.getAttribute('aria-valuenow'), '77');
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
  await page.close();
}

try {
  await exercise({ width: 1440, height: 900 });
  await exercise({ width: 390, height: 844 });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
