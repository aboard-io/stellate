// The code editor says at once that a command or an argument is not there, and by which name it might be meant.
import assert from 'node:assert';
import {chromium, studio} from './site.mjs';
const browser = await chromium.launch(), page = await browser.newPage({viewport:{width:1440,height:900}}), errors = []; page.on('pageerror', e => errors.push(String(e)));
await page.goto(studio('#/source/songs/necklaces')); await page.waitForFunction(() => window.S88SplHome?.ui.ready && document.querySelector('#wb-code-area')?.value, null, {timeout:60000});
const area = '#wb-code-area', says = async (text, want) => { await page.fill(area, text); await page.waitForFunction(w => new RegExp(w).test(document.body.innerText), want, {timeout:8000}); console.log('ok   ' + want); };
await page.fill(area, 'song.bpm value=91'); await page.waitForFunction(() => performance.getEntriesByName(new URL('spl/commands.json', location.href).href).length, null, {timeout:8000}); await page.waitForTimeout(300);
await says('song.bpm value=90\nsong.bmp value=90', 'Did you mean song\\.bpm');
await says('song.bpm valeu=90', 'Try value= instead of valeu=');
await page.fill(area, 'song.bpm value=92'); await page.waitForFunction(() => !/Did you mean|instead of valeu/.test(document.body.innerText), null, {timeout:8000}); console.log('ok   a right one is let be');
assert.deepEqual(errors, []); await browser.close();
