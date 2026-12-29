// What the page reads before a song plays: a budget of data, and what may not be in it. The lists come whole, their entries'
// contents packed and a moment later, the library and the manual when the finder opens (ui/drawers.js, ui/surface.js).
// SHOW=1 prints every file. (River's singer has a net of 2 MB, which comes because the song has her: it is not counted)
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const READ = 1000e3, PARSED = 950e3, LATER = 600e3; // bytes (including the 169 KB recording), characters of JSON (a text parsed again, as the song is for its copies, counts once), and the bytes that come by themselves after it
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), errors = [];
page.on('pageerror', e => errors.push(String(e.stack || e)));
const got = /** @type {Map<string, number>} */ (new Map()), wait = [];
page.on('response', r => { const f = new URL(r.url()).pathname.slice(1); if (/\.(json|bin|mp3|spl|md|txt)$/.test(f) && !f.startsWith('cards/singer-')) wait.push(r.body().then(b => got.set(f, (got.get(f) || 0) + b.length), () => {})); });
await page.addInitScript(() => {
  window.__data = { parsed: 0, back: 0 }; const seen = new Set(), count = s => { if (!seen.has(s)) { seen.add(s); window.__data.parsed += s.length; } }, parse = JSON.parse, json = Response.prototype.json;
  JSON.parse = function (s, ...a) { count(String(s)); return parse.call(this, s, ...a); };
  Response.prototype.json = async function () { const t = await this.text(); count(t); return parse(t); };
  // (the recording is drawn from the parts that go into the engine, and is not read back out of it)
  let web; Object.defineProperty(window, 'S88Web', { configurable: true, get: () => web, set(w) { web = w; let take = w.takePart; Object.defineProperty(w, 'takePart', { configurable: true, get: () => take && ((...a) => { window.__data.back++; return take(...a); }), set(f) { take = f; } }); } });
});
await page.goto(home('#song'));
await page.waitForFunction(() => window.S88Surface?.ready, null, { timeout: 60000 });
await page.evaluate(() => window.S88C.exec('transport.play'));
await page.waitForFunction(() => window.S88.transport?.playing, null, { timeout: 20000 });
await Promise.all(wait);
const first = new Map(got), sum = m => [...m.values()].reduce((a, b) => a + b, 0), at = await page.evaluate(() => ({ ...window.__data }));
if (process.env.SHOW) for (const [f, n] of [...first].sort((a, b) => b[1] - a[1])) console.log(String(n).padStart(8), f);
assert.ok(first.size > 8, 'the files are counted');
assert.ok(sum(first) < READ, `${sum(first)} bytes of data read before the song plays, more than ${READ}: SHOW=1 says of what`);
assert.ok(at.parsed < PARSED, `${at.parsed} characters parsed before the song plays, more than ${PARSED}`);

// by itself: the packed contents, and nothing whole
await page.waitForFunction(() => window.S88Drawers.NAMES.every(n => window.S88Drawers.open().bytes[n] > 0), null, { timeout: 30000 });
await page.waitForTimeout(1500); await Promise.all(wait);
assert.deepEqual([...got.keys()].filter(f => /^cards\/(player-|neural9-|vox-ml)/.test(f)), [], 'River needs only its singers');
assert.ok(sum(got) - sum(first) < LATER, `${sum(got) - sum(first)} bytes came after it, more than ${LATER}`);
const never = ['genres.json', 'presets/patches.json', 'presets/kits.json', 'presets/ops.json'], asked = ['presets/library.json', 'library-index.json', 'docs/index.json', 'docs/book.json', 'spl/scripts.json', 'spl/scores/index.json'];
assert.deepEqual([...never, ...asked].filter(f => got.has(f)), [], 'read before anybody asked for it');
assert.equal((await page.evaluate(() => window.__data)).back, 0, 'the recording is read back out of the engine');

// the finder: every list, and still not the files the drawers are made of
await page.evaluate(() => window.S88Surface.page.g.find(''));
await page.waitForFunction(() => window.S88Surface.whole, null, { timeout: 30000 });
await page.waitForFunction(() => { const s = window.S88Surface.page.g.browse.shelves; return ['sounds', 'genres', 'studios'].every(id => s.find(x => x.id === id)?.n > 100); }, null, { timeout: 20000 });
assert.deepEqual(never.filter(f => got.has(f)), []);
assert.deepEqual(errors, []);
console.log(`start-data: ${Math.round(sum(first) / 1000)} KB read and ${Math.round(at.parsed / 1000)}K characters parsed before a song plays; ${Math.round((sum(got)) / 1000)} KB with what comes after`);
await browser.close();
