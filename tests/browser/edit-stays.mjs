// An edit stays. The engine says thirty times a second how it stands, and the page writes into the song what a host has moved by
// itself. A status that was made just before the engine had an edit still says the old value: that is no change of the engine's,
// and must not be written over the edit (ui/bridge.js).
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { silent } from './silent.mjs';

const browser = await chromium.launch(), page = await (await browser.newContext()).newPage();
await silent(page);
await page.goto(home('#song'));
await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 25000 });
await page.waitForTimeout(1500);
// (at another moment of the thirtieth of a second each time)
const lost = await page.evaluate(async () => {
  const out = [];
  for (let i = 0; i < 40; ++i) {
    const value = 20 + i;
    S88C.exec('track.level', { t: 2, value });
    await new Promise(done => setTimeout(done, 230 + i * 7));
    if (S88.song.tracks[2].level !== value) out.push(`${value} was written over with ${S88.song.tracks[2].level}`);
  }
  return out;
});
assert.deepEqual(lost, []);
console.log('ok   40 edits, and all of them stay');
await browser.close();
