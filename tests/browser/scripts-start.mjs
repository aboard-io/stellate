// What is run by the time a song is on screen and playing, on a desk and on a phone: nothing that was to wait (ui/later.js), and no
// more scripts than these. When a file is named here, either stop using it so early, or say in tools/later.json that every song does.
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';

const MOST = { scripts: 224, bytes: 5_600_000 };
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  // each file that waits is run, and what it made is of the kind that stood in for it (tools/later.mjs reads most of the page's from their text)
  {
    const page = await browser.newPage({ serviceWorkers: 'block' }); await page.goto(site + '?demo=river#song'); await page.waitForFunction(() => window.S88Surface?.whole);
    assert.deepEqual(await page.evaluate(() => S88LaterIndex.files.flatMap(f => { S88Later.need(f.file, 'test'); return Object.entries(f.names).flatMap(([n, k]) => {
      const at = n.split('.'), last = at.pop(), d = Object.getOwnPropertyDescriptor(at.reduce((o, i) => o[i], window), last), v = d?.value;
      const is = !d || d.get?.later ? 'not there' : d.get ? 'p' : typeof v === 'function' ? /^class\b/.test(Function.prototype.toString.call(v)) ? 'p' : 'f' : Array.isArray(v) ? 'a' : v && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v)) ? 'o' : 'p';
      return is === k ? [] : [`${f.file}: ${n} is ${is}, and the index says ${k}`]; }); })), []);
    await page.close(); console.log('what stands in for each file is of its kind');
  }
  for (const [name, size] of Object.entries({ desk: { viewport: { width: 1440, height: 900 } }, phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } })) {
    const page = await browser.newPage({ ...size, serviceWorkers: 'block' }), faults = [];
    page.on('pageerror', e => faults.push(e.message));
    await page.goto(site + '?demo=river#song');
    await page.waitForFunction(() => document.querySelector('#daw') && !document.querySelector('.loading'));
    const early = await page.evaluate(() => S88Later.log.filter(x => x.by !== 'next').map(x => x.file + ' (for ' + x.by + ')'));
    assert.deepEqual(early, [], name + ': these waited, and were wanted before the song was on screen');
    await page.waitForFunction(() => window.S88Surface?.whole);
    const play = await page.evaluate(async () => { const n = S88Later.log.length; await S88C.exec('transport.play'); await new Promise(ok => setTimeout(ok, 1500)); return S88Later.log.slice(n).filter(x => !/^(next|gently)$|Library|splBackdrops|S88Pix|\.vid$|\.art$|Chapter/.test(x.by)).map(x => x.file + ' (for ' + x.by + ')'); });
    assert.deepEqual(play, [], name + ': these waited, and were wanted as it began to play');
    const [scripts, bytes] = await page.evaluate(() => { const later = S88Later.log.map(x => '/' + x.file), l = performance.getEntriesByType('resource').filter(r => /\.m?js(\?|$)/.test(r.name) && !later.some(f => r.name.includes(f))); return [l.length, l.reduce((a, r) => a + r.decodedBodySize, 0)]; });
    console.log(`${name}: ${scripts} scripts, ${Math.round(bytes / 1024)} KB`);
    assert.ok(scripts <= MOST.scripts && bytes <= MOST.bytes, `${name}: more than ${MOST.scripts} scripts or ${MOST.bytes} bytes`);
    assert.deepEqual(faults, []);
    await page.close();
  }
  console.log('scripts-start: ok');
} finally { await browser.close(); }
