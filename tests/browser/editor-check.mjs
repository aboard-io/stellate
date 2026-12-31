// The script's editor says at once that a command or an argument is not there, and by which name it might be meant.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const browser = await chromium.launch(), errors = [], page = await room(browser, 'room:script', { errors, viewport: { width: 1440, height: 900 } });
try {
  const area = '[data-k=script-text] .cm-content', told = () => page.evaluate(() => document.querySelector('.r-script').innerText), says = async (text, want) => { await page.fill(area, text); await page.waitForFunction(w => new RegExp(w).test(document.querySelector('.r-script').innerText), want, { timeout: 8000 }).catch(async () => { throw new Error('not said: ' + want + '\n' + (await told()).slice(0, 600)); }); console.log('ok   ' + want); };
  await page.fill(area, 'song.bpm value=91'); await page.waitForTimeout(300);
  await says('song.bpm value=90\nsong.bmp value=90', 'Did you mean song\\.bpm');
  await says('song.bpm valeu=90', 'Try value= instead of valeu=');
  await page.fill(area, 'song.bpm value=92'); await page.waitForFunction(() => !/Did you mean|instead of valeu/.test(document.querySelector('.r-script').innerText), null, { timeout: 8000 }); console.log('ok   a right one is let be');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
process.exit(0);
