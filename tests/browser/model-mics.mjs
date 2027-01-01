// The microphones in Model Lab (ui/kit/model-lab.js, ui/kit/model-pictures.js): every modelled instrument has them, in the card
// and in the lab. They are dragged, moved by keys, set and taken down, one step of undo for each. Sources opens its page.
// PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, home } from './site.mjs';
const browser = await chromium.launch();
/** @typedef {Awaited<ReturnType<typeof browser.newPage>>} Page */
/** @typedef {{ name: string, patch?: { instrument?: { id?: string } } }} Preset */
/** @type {string[]} */
const errors = [];
const open = async (/** @type {{ width: number, height: number }} */ viewport) => {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(12000); p.on('pageerror', (/** @type {Error} */ e) => errors.push(String(e.stack).slice(0, 300)));
  await p.goto(home('#t2.sound')); await p.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole && Reflect.get(window, 'S88InstrumentSpecs'), null, { timeout: 45000 });
  return p;
};
const put = (/** @type {Page} */ p, /** @type {string} */ name) => p.evaluate((/** @type {string} */ name) => { Reflect.get(window, 'S88C').exec('preset.load', { for: 'patch', t: 2, name }); const { g } = Reflect.get(window, 'S88Surface').page; Object.assign(g.U, { t: 2, tab: 'sound', shut: false }); g.paint(); }, name);

/** what a hand does with them, on one instrument */
async function hands() {
  const p = await open({ viewport: { width: 1440, height: 900 } }.viewport), patch = () => p.evaluate(() => { const q = Reflect.get(window, 'S88').song.tracks[2].patch; return Object.fromEntries(['micPair', 'micLX', 'micLY', 'micRX', 'micRY', 'micHeight', 'micPattern'].map(k => [k, q[k]])); });
  const undo = async () => { await p.evaluate(() => Reflect.get(window, 'S88Doc').undo()); await p.waitForTimeout(150); }, steps = () => p.evaluate(() => Reflect.get(window, 'S88Doc').history.length);
  await put(p, 'Grand piano, model');
  await p.locator('.dv button', { hasText: 'All settings' }).first().click();
  const lab = p.locator('.model-lab:visible'); await lab.waitFor();
  const lamp = lab.locator('[data-k=mics]'), L = lab.locator('.mp-grab[data-g=L]').first(), R = lab.locator('.mp-grab[data-g=R]').first();
  const centre = async (/** @type {typeof L} */ at) => { const b = await at.locator('.mp-ring').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  // down until they are asked for, so a sound is what it was; and one press puts them up
  assert.ok(!(await patch()).micPair); assert.equal(await lamp.getAttribute('aria-pressed'), 'false');
  await lamp.click(); assert.equal((await patch()).micPair, 1); assert.equal(await lamp.getAttribute('aria-pressed'), 'true');
  const was = await patch(), n = await steps();
  // one goes where it is put, under the hand, in one step
  const a = await centre(L); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(a[0] + 40, a[1] - 24, { steps: 6 });
  const held = await patch(); assert.notDeepEqual([held.micLX, held.micLY], [was.micLX, was.micLY], 'it moves while it is held');
  await p.mouse.up(); await p.waitForTimeout(150);
  const b = await centre(L); assert.ok(Math.hypot(b[0] - a[0] - 40, b[1] - a[1] + 24) < 8, 'under the hand: ' + [b[0] - a[0], b[1] - a[1]]);
  assert.equal(await steps(), n + 1); await undo(); assert.deepEqual(await patch(), was);
  // by keys
  await R.focus(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150); assert.notDeepEqual(await patch(), was); await undo(); assert.deepEqual(await patch(), was);
  // what they pick up, and how far off they are
  await lab.locator('[data-hears="2"]').click(); assert.equal((await patch()).micPattern, 2);
  await lab.locator('.ml-mics .rg').focus(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100); assert.equal((await patch()).micHeight, (was.micHeight ?? 32) + 1);
  // moving one that is down puts them up
  await lamp.click(); assert.ok(!(await patch()).micPair); await R.focus(); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150); assert.equal((await patch()).micPair, 1);
  if (process.env.PICTURES) await p.screenshot({ path: join(process.env.PICTURES, 'mics-piano.png') });
  // Sources is a page about this instrument
  await lab.locator('.ml-sources').click();
  await p.waitForFunction(() => /sources/.test(location.hash) && /piano/i.test(document.querySelector('.words.page, .read')?.textContent || ''));
  await p.close();
}
/** they are on every instrument, a third of them on each page */
async function every(/** @type {number} */ part, /** @type {number} */ of) {
  const p = await open({ width: 1440, height: 900 });
  const [bad, seen] = await p.evaluate(async (/** @type {[number, number]} */ [part, of]) => {
    const all = await fetch('presets/patches.json').then(r => r.json()), frame = () => new Promise(ok => requestAnimationFrame(ok)), { g } = Reflect.get(window, 'S88Surface').page;
    /** @type {Preset[]} */
    const list = (all.patches || all).filter((/** @type {Preset} */ x) => x.patch?.instrument || /, (model|built)$/.test(x.name));
    /** @type {string[]} */
    const bad = [];
    /** @type {string[]} */
    const seen = [];
    const ids = new Set();
    for (const x of list) {
      const id = x.patch?.instrument?.id || x.name; if (ids.has(id)) continue; ids.add(id);
      if (ids.size % of !== part) continue;
      Reflect.get(window, 'S88C').exec('preset.load', { for: 'patch', t: 2, name: x.name });
      const is = Reflect.get(window, 'S88').song.tracks[2].patch?.instrument?.id; if (!is) continue;
      Object.assign(g.U, { t: 2, tab: 'sound', shut: false }); g.paint(); await frame(); await frame();
      seen.push(is);
      // (the pair is drawn when the photograph has come)
      const face = () => document, wants = { 'no switch': () => [...face().querySelectorAll('[data-k=mics], .mp-mics')].some(e => e.getClientRects().length), 'no left': () => face().querySelector('.mp-grab[data-g=L]'), 'no right': () => face().querySelector('.mp-grab[data-g=R]') };
      const lacks = () => Object.entries(wants).filter(([, there]) => !there()).map(([what]) => what);
      for (let i = 0; i < 40 && lacks().length; i++) await new Promise(ok => setTimeout(ok, 50));
      if (lacks().length) bad.push(is + ': ' + lacks());
    }
    return [bad, seen];
  }, [part, of]);
  assert.deepEqual(bad, []);
  await p.close();
  return seen;
}
try {
  const [, ...parts] = await Promise.all([hands(), every(0, 2), every(1, 2)]), all = new Set(parts.flat());
  console.log(all.size + ' instruments have their microphones');
  assert.ok(all.size > 100, 'only ' + all.size);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
