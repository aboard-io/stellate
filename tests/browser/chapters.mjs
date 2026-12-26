// The manual's chapters on the page: the figures, notes and tables of one are drawn, its headings are places, its links lead on, and
// the finder and the map's search find words that are only inside a chapter.
import assert from 'node:assert/strict'; import { chromium, home } from './site.mjs';
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = []; p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
const up = async at => { await p.goto('about:blank'); await p.goto(home(at)); await p.waitForFunction(() => window.S88Surface && window.S88Surface.whole, null, { timeout: 60000 }); };
try {
  await up('#manual.mixing'); await p.waitForSelector('.words.page figure img', { state: 'attached' }); // (it loads when it is scrolled to)
 
  await p.waitForFunction(() => { const i = document.querySelector('.words.page figure img'); i.scrollIntoView(); return i.naturalWidth > 100 && i.offsetWidth > 500; });
  assert(await p.locator('.words.page .wnote').count(), 'a note is a box'); assert(!/^>|\]\(/m.test(await p.locator('.words.page').innerText()), 'no Markdown is left as typed');
  const places = await p.locator('.words.page h2').count(); assert(places > 3); assert.equal(await p.locator('.read nav button').count(), places);
  await p.locator('.read nav button').nth(places - 1).click(); await p.waitForFunction(() => { const l = document.querySelectorAll('.words.page h2'), r = l[l.length - 1].getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; });
  const to = await p.evaluate(() => { const a = [...document.querySelectorAll('.words.page a')].find(a => /^[\w-]+\.md$/.test(a.getAttribute('href')) && a.getAttribute('href') !== 'mixing.md'); a.click(); return a.getAttribute('href').slice(0, -3); });
  await p.waitForFunction(t => location.hash.includes('manual.' + t), to);
  // a link to a script opens it
  await up('#manual.river');
  await p.locator('.words.page a[href^="#spl:songs/river"]').first().click();
  await p.waitForFunction(() => location.hash.startsWith('#spl:songs/river'));
  // a word that no title or heading has
  await up('#map/at/lib');
  await p.locator('#library-map .map-tools button').filter({ hasText: 'Find' }).click();
  await p.getByRole('searchbox', { name: 'Find on the map' }).fill('sidechain');
  await p.locator('.map-results button').filter({ hasText: /Manual/ }).first().waitFor();
  await up(''); await p.locator('button', { hasText: 'Library' }).first().click(); await p.keyboard.type('sidechain'); await p.locator('.pl', { hasText: /Glossary/ }).first().waitFor();
  assert.deepEqual(errors, []); console.log('the manual\'s chapters: ok');
} finally { await b.close(); }
