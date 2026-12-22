// Every picture script opened in the Studio: drawn, moving, and an effect or a wipe shown to change the picture it is given.
//   node tests/browser/pictures.mjs [name ...]      SHOTS=folder keeps a picture of each
import { readdirSync } from 'node:fs';
import { chromium, studio, root } from './site.mjs';
const names = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(root + 'ui/spl/pictures').filter(f => f.endsWith('.spl')).map(f => f.slice(0, -4));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1280, height: 860 } }); let bad = 0;
await page.goto(studio()); await page.waitForFunction(() => window.S88PicturePage && window.S88 && document.querySelector('.app > *:not(.loading)'), null, { timeout: 60000 });
for (const name of names) try {
  await page.evaluate(n => { location.hash = '#/open/picture/' + n; }, name);
  await page.waitForFunction(() => document.querySelector('.pic-screen[data-drawn]') || document.querySelector('.pic .is-bad'), null, { timeout: 30000 });
  const said = await page.locator('.pic .lr-say').innerText(); if (said) throw new Error(said);
  const seen = await page.evaluate(async name => { // (the frames a beat apart, and the same with the design taken off)
    const { cell, picture } = window.S88Songs, r = await cell(await (await fetch('spl/pictures/' + name + '.spl')).text()), { song, on } = window.S88PicturePage.dress(r.song, 'CUBE'), bare = JSON.parse(JSON.stringify(song));
    for (const c of bare.video.channels) c.fx = c.wprog = -1;
    const sum = async s => { const out = []; for (let i = 1; i < 16; i += 3) { const f = await picture(s, i); let n = 0; for (const x of f.px) n = (n * 31 + x) | 0; out.push(n); } return out; };
    const a = await sum(song), b = on ? await sum(bare) : null; return { moves: new Set(a).size > 1, changes: !on || a.some((x, i) => x !== b[i]) };
  }, name);
  if (process.env.SHOTS) { await page.waitForTimeout(900); await page.locator('.pic-screen').screenshot({ path: process.env.SHOTS + '/' + name + '.png' }); }
  if (!seen.moves && name !== 'title-card') throw new Error('it does not move'); if (!seen.changes) throw new Error('it changes nothing in the picture it is given');
  console.log('ok   ' + name);
} catch (e) { bad++; console.log('FAIL ' + name + ': ' + String(e.message || e).split('\n')[0]); }
await browser.close(); process.exit(bad ? 1 : 0);
