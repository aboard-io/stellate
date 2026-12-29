// The menu of effects (ui/daw-effects.js), used wherever an effect is chosen: every effect has a sign of its own and its whole name,
// all is within the window, it is searched by typing, gone through with the arrows, and one is heard while the song stays as it was.
import assert from 'node:assert';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
/** @type {string[]} */
const errors = [];
const opened = async (options, place = 't6.effects') => {
  const page = await (await browser.newContext(options)).newPage();
  page.on('pageerror', (/** @type {Error} */ e) => errors.push(e.message));
  await page.goto(home('#song'));
  await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
  await page.evaluate(id => window.S88Surface.visit(id, 0), place);
  return page;
};
const types = page => page.evaluate(() => window.S88.song.tracks[6].inserts.map(x => x.type));
/** what is not whole: a name that is cut, a thing outside the window, a list that goes sideways */
const cut = page => page.evaluate(() => {
  const list = document.querySelector('.fxm-list'), box = document.querySelector('.pl-pop').getBoundingClientRect(), out = [];
  if (box.left < 0 || box.top < 0 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) out.push('the menu');
  if (list.scrollWidth > list.clientWidth) out.push('sideways');
  for (const b of list.querySelectorAll('[role^=menuitem]')) if (b.scrollWidth > b.clientWidth) out.push(b.textContent);
  return out;
});

const desk = await opened({ viewport: { width: 1440, height: 900 } });
const plus = desk.locator('[data-k=addfx]').first(), menu = desk.locator('.pl-pop'), item = name => menu.getByRole('menuitem', { name, exact: true }).first();
await plus.click();
assert.deepEqual(await cut(desk), []);
assert.equal(await desk.evaluate(() => document.activeElement.type), 'search');
const signs = await menu.locator('.fxm-cols .fxm-r').evaluateAll(all => all.filter(r => r.dataset.fx).map(r => [r.dataset.fx, r.querySelector('i').innerHTML]));
assert.deepEqual(signs.map(([name]) => name).sort(),
  await desk.evaluate(() => S88.offeredInserts().map(x => x.name).sort()));
assert.equal(await menu.locator('.fxm-cols h4').first().innerText().then(s => s.toLowerCase()), 'labs');
assert.deepEqual(signs.filter(([, svg]) => !svg).map(q => q[0]), []);
assert.equal(new Set(signs.map(q => q[1])).size, signs.length, 'two effects have one sign');

// the arrows, in both directions; a letter goes to the search
await desk.keyboard.press('ArrowDown');
const at = () => desk.evaluate(() => document.activeElement.closest('.fxm-r')?.dataset.fx);
assert.equal(await at(), 'FUZZLAB');
await desk.keyboard.press('ArrowRight');
assert.notEqual(await at(), 'FUZZLAB');
await desk.keyboard.press('ArrowDown');
await desk.keyboard.press('ArrowLeft');
assert.equal(await at(), 'FILTERLAB');

// Space plays it, on an engine of its own
const song = () => desk.evaluate(() => JSON.stringify(window.S88.song)), before = await song();
await desk.keyboard.press(' ');
await desk.waitForFunction(() => window.S88Audition.page.peak() > 0.001, null, { timeout: 60000 });
assert.equal(await menu.locator('.playing').first().getAttribute('data-fx'), 'FILTERLAB');
assert.equal(await song(), before);
await desk.keyboard.type('distort');
assert.equal(await desk.locator('.fxm input').inputValue(), 'distort');
assert.ok(await item('Fuzzlab').isVisible());
await desk.keyboard.press('Escape');
assert.equal(await desk.locator('.fxm input').inputValue(), '');
await desk.keyboard.type('phaser');
await desk.keyboard.press('Enter');
assert.equal(await menu.count(), 0);
await desk.waitForFunction(() => !window.S88Audition.page.on);
assert.ok((await types(desk)).includes('MODLAB'));

// what was used is at the top the next time, for another track too
await desk.evaluate(() => window.S88Surface.visit('t5.effects', 0));
await plus.click();
assert.equal(await menu.locator('.fxm-late .fxm-r').first().getAttribute('data-fx'), 'MODLAB');
await desk.keyboard.press('Escape');
assert.equal(await menu.count(), 0);

// A search for duck sets up the kick as the key, including on a phone.
/**
 * @typedef {{ first(): DuckControl, click(): Promise<void>, fill(value:string):Promise<void>,
 * innerText():Promise<string>, tap():Promise<void>, press(key:string):Promise<void> }} DuckControl
 * @param {{ evaluate<T>(read:()=>T):Promise<T>, locator(selector:string):DuckControl }} page
 */
async function duck(page, tap = false) {
  await page.evaluate(() => {
    if (!('S88Surface' in window) || !window.S88Surface || typeof window.S88Surface !== 'object' ||
        !('visit' in window.S88Surface) || typeof window.S88Surface.visit !== 'function') throw Error('Missing surface');
    window.S88Surface.visit('t1.effects', 0);
  });
  await page.locator('[data-k=addfx]').first().click();
  const field = page.locator('.fxm input');
  await field.fill('duck');
  const top = page.locator('.fxm-r [role=menuitem]').first();
  assert.match(await top.innerText(), /make room for the kick/i);
  if (tap) await top.tap();
  else await field.press('Enter');
  assert.ok(await page.evaluate(() => {
    /** @param {Window} w @returns {w is Window & { S88: {song:{tracks:{inserts:{type:string,key?:number,keyPad?:number}[]}[]}} }} */
    const hasSong = w => 'S88' in w && !!w.S88 && typeof w.S88 === 'object' && 'song' in w.S88;
    return hasSong(window) && window.S88.song.tracks[1]?.inserts.some(x =>
      x.type === 'LIMITLAB' && x.key === 0 && x.keyPad === 0);
  }));
}
await duck(desk);

// the effects that all share have the same menu, whole in the window at its right edge too
await desk.evaluate(() => window.S88Surface.visit('song', 0));
await desk.locator('[data-k="dock.mixer"]').click();
await desk.locator('[data-k="mx.menu"]').click();
await item('New bus with an effect').click();
await menu.locator('.fxm-r[data-fx=PITCHLAB]').hover();
assert.deepEqual(await cut(desk), []);
const shared = () => desk.evaluate(() => window.S88.song.buses.map(b => b.inserts.map(x => x.type).join())), was = await shared();
await desk.keyboard.type('spring');
await desk.keyboard.press('Enter');
assert.deepEqual(await shared(), [...was, 'VERBLAB']);

// on a phone it is a sheet, with rows for a finger; one that a finger rests on is heard, and not added
const phone = await opened({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await phone.locator('[data-k=addfx]').first().tap();
assert.deepEqual(await cut(phone), []);
const box = await phone.locator('.pl-pop').boundingBox();
assert.deepEqual([box.x, box.width, Math.round(box.y + box.height)], [0, 390, 844]);
assert.ok((await phone.locator('.fxm-r').evaluateAll(all => Math.min(...all.map(r => r.offsetHeight)))) >= 44);
assert.notEqual(await phone.evaluate(() => document.activeElement.type), 'search');
const had = await types(phone), row = await phone.locator('.fxm-r[data-fx=FILTERLAB]').boundingBox();
const touch = await phone.context().newCDPSession(phone), point = { x: row.x + 40, y: row.y + 20 };
await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
await phone.waitForSelector('.fxm-r.playing[data-fx=FILTERLAB]');
await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await phone.waitForTimeout(200);
assert.equal(await phone.locator('.pl-pop').count(), 1);
assert.deepEqual(await types(phone), had);
await phone.locator('.fxm-r[data-fx=FILTERLAB] [role=menuitem]').tap();
assert.ok((await types(phone)).includes('FILTERLAB'));

await duck(phone, true);
assert.deepEqual(errors, []);
await browser.close();
console.log('effect-menu: ok');
