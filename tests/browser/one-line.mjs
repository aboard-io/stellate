// A song in one line at the prompt (room:script), in the page: a line makes a song and shows its parts, a changed line takes over
// at the bar while it plays, the arrow brings lines back, an error keeps the line and says what would have worked, words are
// completed, the examples stand in the library. PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const pics = process.env.PICTURES, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  for (const [name, w, h] of [['desk', 1440, 900], ['phone', 390, 844]]) {
    const errors = [], page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: w < 500 }), p = await room(browser, 'room:script', { errors, page }); p.setDefaultTimeout(20000);
    const box = p.locator('#spl-line'), shot = async n => { if (pics) await p.screenshot({ path: join(pics, 'one-line-' + name + '-' + n + '.png') }); }, said = () => p.locator('.log > div').last().innerText();
    const type = async t => { const n = await p.locator('.log > .l-in').count(); await box.fill(t); await box.press('Enter'); await p.waitForFunction(k => document.querySelectorAll('.log > .l-in').length > k && document.querySelector('.log > div:last-child').className !== 'l-in', n); };
    await p.getByRole('button', { name: 'Acid', exact: true }).click(); assert.match(await box.innerText(), /^Am 126 AAaB <[a-g ]+>; acid:/, 'the prompt offers one'); await shot('offers');
    await box.press('Enter'); await p.waitForSelector('.lnp'); assert.equal(await p.evaluate(() => S88.song.tracks.map(t => t.name).join()), 'Acid,Pad,Stab,Drums'); assert.equal(await p.locator('.lnp svg').count(), 4); await shot('made');
    // it plays, and a changed line takes its place without stopping
    await type('play'); await p.waitForFunction(() => S88App.playing()); const was = await p.evaluate(() => S88Doc.history.length);
    await box.press('ArrowUp'); await box.press('ArrowUp'); assert.match(await box.innerText(), /^Am 126/, 'the arrow brings it back'); await type((await box.innerText()).replace('a1 e2 b1', 'a1 g2 b1'));
    assert.match(await said(), /takes over at the next bar/); assert(await p.evaluate(() => S88App.playing()), 'it plays on'); assert.equal(await p.evaluate(() => S88Doc.history.length), was + 1, 'one Undo');
    // one part, by its name in the picture
    await p.locator('.lnp button', { hasText: 'Drums' }).last().click(); assert.match(await box.innerText(), /^drums:k8/); await type('drums:k(5,16) h2'); assert.equal(await p.evaluate(() => S88.song.tracks.length), 4); await type('stop');
    // wrong: the line stays, and what would do is said
    await type('Am 120;bas:0 xQ;drums:k8'); assert.match(await said(), /x8|rest is|rhythm/); assert.match(await box.innerText(), /xQ/); assert.equal((await p.locator('.con').innerText()).split('is no rhythm').length, 2, 'said once'); await shot('wrong');
    // completion
    await box.fill('Am 126;ha'); assert((await p.locator('.sug button').allInnerTexts()).includes('harp:')); await box.fill('Am 126;bass:0 '); assert((await p.locator('.sug button').allInnerTexts()).includes('x8')); await shot('words');
    await type('Am 100 <Am E7>; organ:[0,2,4]; violin:e5 c b'); assert.match(await said(), /b after c5 is b5.*b4/, 'a leap that was not meant is said'); await box.fill('minuet'); await box.fill(''); await type('lines'); await shot('lines'); assert((await p.locator('.log button.link').count()) >= 12);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'never sideways'); assert.deepEqual(errors, []); await page.close(); console.log('ok   ' + name);
  }
} finally { await browser.close(); }
