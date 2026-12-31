import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
/** @type {string[]} */
const errors = [];
page.on('pageerror', (/** @type {Error} */ e) => errors.push(String(e)));
await page.addInitScript('window.studyPage = window');
await page.goto(home());
await page.waitForFunction(() => window.studyPage.S88Surface?.whole, null, { timeout: 60000 });
const song = () => page.evaluate(() => JSON.stringify(window.studyPage.S88.song)), undo = async () => { await page.getByRole('button', { name: 'Undo', exact: true }).first().click(); await page.waitForTimeout(250); };
const first = await song();
const visit = async () => {
  await page.evaluate(() => window.studyPage.S88Surface.visit('room:compose?world=1/in', 0));
  await page.waitForSelector('.w-world');
};
await visit();
assert.equal(await page.locator('.w-world section').count(), 16);
for (const key of await page.locator('.w-world [data-k^="open-"]').evaluateAll((/** @type {HTMLElement[]} */ es) => es.map(e => e.dataset.k?.slice(5)))) {
  const study = await page.evaluate(async (/** @type {string} */ key) => (await fetch('songs/tunings/' + key + '.json')).json(), key);
  assert.deepEqual(await page.evaluate((/** @type {StudySong} */ s) => window.studyPage.S88Schema.validate(s), study), [], key);
}
await page.locator('[data-k=open-hijaz]').click();
await page.waitForFunction(() => window.studyPage.S88.song.name === 'Lanterns at the Port');
const dance = JSON.parse(await song());
// The built-in Hijaz scale uses semitone steps, so no tuning override is needed.
assert.equal(dance.key, 2);
assert.equal(dance.scale, '0 1 4 5 7 8 10');
assert.deepEqual(dance.tracks.map((/** @type {StudyTrack} */ t) => t.name), ['Qanun','Oud','Violin','World kit']);
await undo();
assert.equal(await song(), first);
await visit();
await page.locator('[data-k="hear-world/rai"]').click();
await page.waitForFunction(() => window.studyPage.S88Audition.page.on && window.studyPage.S88Audition.page.peak() > 0.01, null, { timeout: 30000 });
assert.equal(await song(), first);
await page.locator('[data-k=open-rai]').click();
await page.waitForFunction(() => window.studyPage.S88.song.name === 'Night Bus to Oran');
const full = JSON.parse(await song());
assert.equal(full.sections.length, 7);
assert.equal(full.tuning.name, 'Bayati');
assert(full.tracks[0].patterns[0].notes.length);
await undo();
assert.equal(await song(), first);
await visit();
await page.locator('[data-k=lead-rai]').click();
await page.waitForFunction(() => window.studyPage.S88.song.tuning?.name === 'Bayati');
const backing = JSON.parse(await song());
assert(backing.tracks[0].patterns.every((/** @type {StudyPattern} */ p) => !p.notes.length));
assert.deepEqual(backing.tracks.slice(1), full.tracks.slice(1));
await undo();
assert.equal(await song(), first);
await page.setViewportSize({ width: 390, height: 844 });
await visit();
await page.waitForFunction(() => {
  const el = document.querySelector(".w-world");
  return el && el.getBoundingClientRect().right <= innerWidth && el.scrollWidth <= el.clientWidth + 1;
});
await page.locator('[data-k=empty-rai]').click();
await page.waitForFunction(() => window.studyPage.S88.song.tuning?.name === 'Bayati');
const blank = JSON.parse(await song());
assert.deepEqual(blank.tuning, full.tuning);
assert.deepEqual(blank.sections, full.sections);
assert.deepEqual(blank.tracks.map((/** @type {StudyTrack} */ t) => t.name), full.tracks.map((/** @type {StudyTrack} */ t) => t.name));
assert(blank.tracks.every((/** @type {StudyTrack} */ t) => t.patterns.every((/** @type {StudyPattern} */ p) => !p.notes.length)));
assert.deepEqual(errors, []);
await browser.close();
console.log('World studies OK');
