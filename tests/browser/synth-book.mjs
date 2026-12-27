// The Synth Book under the hand, on a phone and at a desk: the contents, a record, a pin held while the tune plays on in the
// engine, let go, and kept by a short press; a strange state; a relative; a synthesizer's chain and its drawing, and back; and
// the way in from the Library. PICTURES=folder keeps what each size looks like.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
const SIZES = [{ name: 'phone', width: 390, height: 844, isMobile: true, hasTouch: true }, { name: 'desk', width: 1280, height: 900 }];
async function book({ name, width, height, ...more }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: process.env.PICTURES ? 2 : 1, ...more });
  const p = await room(context, 'lab:synthbook', { errors });
  const keep = async what => { if (process.env.PICTURES) await p.page.screenshot({ path: join(process.env.PICTURES, `${name}-${what}.png`) }); };
  const desk = () => p.evaluate(() => { const D = window.S88SynthbookDesk; return { id: D.record && D.record.id, held: D.held, on: D.on, say: D.say }; });
  const level = () => p.evaluate(async () => {
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      await new Promise(r => setTimeout(r, 80));
      sum += (window.S88SynthbookDesk.wave() || [0]).reduce((s, v) => s + v * v, 0) / 2048;
    }
    return Math.sqrt(sum / 12);
  });
  await p.waitForSelector('.bk-card');
  await p.waitForSelector('.bk-thumb svg');
  await keep('contents');

  // a page that is drawn in its own way has a mark in the contents all the same
  const own = p.locator('.bk-thumb[data-bk-thumb*="model-d"], .bk-thumb[data-bk-thumb*="west"]');
  assert(await own.count() > 0);
  for (const el of await own.all()) {
    await el.scrollIntoViewIfNeeded();
    await el.locator('svg').waitFor();
  }

  // a record, and its layout
  await p.locator('.bk-card[data-bk-open="model/bowed/violin"]').click();
  await p.waitForSelector('.bk-figure svg');
  assert.equal((await desk()).id, 'model/bowed/violin');
  const side = await p.evaluate(() => [...document.querySelectorAll('.bk-left, .bk-right')].map(e => e.getBoundingClientRect().left));
  assert.equal(side[0] < side[1], name === 'desk', 'two pages at a desk, one column on a phone');
  assert.equal(await p.evaluate(() => { const b = document.querySelector('.bk'); return b.scrollWidth <= b.clientWidth; }), true, 'nothing sticks out');
  const small = await p.evaluate(() => [...document.querySelectorAll('.bk button')].map(b => [b.textContent.trim().slice(0, 30), b.getBoundingClientRect()]).filter(([, r]) => r.width && (r.width < 44 || r.height < 44)).map(([t]) => t));
  assert.deepEqual(small, [], 'every target is 44 px');
  if (name === 'phone') {
    const bar = await p.evaluate(() => document.querySelector('.bk-bar').getBoundingClientRect().top);
    assert(Math.abs(bar) < 1, 'the bar is at the top, and stays there');
  }
  await keep('violin');
  // whatever the bar says, the page stands still, and on a phone none of it is under the bar, the narrowest too
  if (name === 'phone') await p.page.setViewportSize({ width: 320, height });
  const { records } = await p.evaluate(() => window.S88SynthbookDesk.index());
  const under = [];
  for (const { id } of records) {
    await p.evaluate(i => window.S88SynthbookDesk.open(i), id);
    await p.waitForFunction(i => document.querySelector('.bk-top') && window.S88SynthbookDesk.record.id === i &&
      document.querySelector('.bk h1').textContent === window.S88SynthbookDesk.record.title, id);
    const [least, moved] = await p.evaluate(async () => {
      const D = window.S88SynthbookDesk, look = () => {
        const bar = document.querySelector('.bk-bar'), top = document.querySelector('.bk-top').getBoundingClientRect().top;
        return [getComputedStyle(bar).position === 'fixed' ? top - bar.getBoundingClientRect().bottom : 0, bar.offsetHeight];
      };
      const seen = [look()];
      for (const kind of ['defines', 'strange']) for (let i = 0; i < D.record[kind].length; i++) {
        D.held = { kind, i };
        D.told();
        seen.push(look());
      }
      D.letGo();
      return [Math.min(...seen.map(s => s[0])), new Set(seen.map(s => s[1])).size > 1];
    });
    if (least < -1 || moved) under.push([id, least, moved]);
  }
  assert.deepEqual(under, [], 'the bar covers nothing and keeps its size');
  await p.page.setViewportSize({ width, height });
  await p.evaluate(() => window.S88SynthbookDesk.open('model/plucked/koto'));
  await p.waitForSelector('.bk-figure svg');
  await p.waitForTimeout(300);
  await keep('koto');
  await p.evaluate(() => window.S88SynthbookDesk.open('model/bowed/violin'));
  await p.waitForFunction(() => document.querySelector('.bk h1').textContent === window.S88SynthbookDesk.record.title && document.querySelector('.bk-figure .bk-pin'));

  // played, a pin held and let go: the same engine goes on
  await p.locator('[data-bk-play]').click();
  await p.waitForFunction(() => { const w = window.S88SynthbookDesk.wave(); return w && w.some(v => Math.abs(v) > 0.003); }, null, { timeout: 60000 });
  const whole = await level(), pin = await p.locator('.bk-hold').first().boundingBox(), drawn = () => p.evaluate(() => document.querySelector('.bk-figure svg').getAttribute('aria-label'));
  const violin = await drawn();
  await p.mouse.move(pin.x + pin.width / 2, pin.y + pin.height / 2);
  await p.mouse.down();
  await p.waitForFunction(() => window.S88SynthbookDesk.held?.i === 0);
  await p.waitForTimeout(700);
  assert.equal(await p.locator('.bk-hold').first().getAttribute('aria-pressed'), 'true');
  assert.notEqual(await drawn(), violin, 'the body that was taken away is not drawn');
  const less = await level();
  await keep('held');
  await p.mouse.up();
  await p.waitForFunction(() => !window.S88SynthbookDesk.held);
  assert((await desk()).on, 'the tune goes on');
  assert(whole > 0.001 && less > 0.001, `both are heard: ${whole} ${less}`);
  assert(Math.abs(20 * Math.log10(less / whole)) < 9, `at about one loudness: ${whole} ${less}`);
  // a pin on the picture is the same pin after the picture is drawn again: it keeps the finger and the keyboard
  const head = await p.locator('.bk-figure .bk-pin').first().elementHandle(), before = await drawn();
  await head.click();
  await p.waitForFunction(() => window.S88SynthbookDesk.held?.kind === 'defines');
  await p.waitForFunction(was => document.querySelector('.bk-figure svg').getAttribute('aria-label') !== was || document.querySelector('.bk-stem.is-gone'), before);
  assert.equal(await head.evaluate(e => e.isConnected && document.activeElement === e), true, 'the pin is still there, and has the keyboard');
  await head.click();
  await p.waitForFunction(() => !window.S88SynthbookDesk.held);
  // a short press keeps it; another lets it go. The keyboard does the same
  await p.locator('.bk-hold').nth(1).click();
  await p.waitForFunction(() => window.S88SynthbookDesk.held?.i === 1);
  await p.locator('.bk-hold').nth(1).click();
  await p.waitForFunction(() => !window.S88SynthbookDesk.held);
  await p.locator('.bk-hold').nth(2).press('Enter');
  await p.waitForFunction(() => window.S88SynthbookDesk.held?.i === 2);
  await p.locator('[data-bk-strange="0"]').click();
  await p.waitForFunction(() => window.S88SynthbookDesk.held?.kind === 'strange');
  await p.locator('[data-bk-play]').click();
  assert.equal((await desk()).on, false);

  // a relative of the library is heard by itself: the book's own tune stops it, and so does shutting the book
  await p.evaluate(() => window.S88C.exec('library.hear', { id: 'patches:poly-synth' }));
  await p.waitForFunction(() => window.S88App.shelves.on === 'patches:poly-synth');
  await p.locator('[data-bk-play]').click();
  await p.waitForFunction(() => window.S88SynthbookDesk.on && !window.S88App.shelves.on);
  await p.locator('[data-bk-play]').click();

  // a relative, then a synthesizer: its chain, its drawing, and back
  await p.locator('.bk-kin [data-bk-open]').first().click();
  await p.waitForFunction(() => window.S88SynthbookDesk.record?.id !== 'model/bowed/violin');
  await p.evaluate(() => window.S88C.exec('synthbook.record', { value: 'page:juno60', stay: true }));
  await p.waitForSelector('.bk-chain.has-pins');
  await keep('synth');
  await p.locator('.bk-sketch').click();
  await p.waitForSelector('.sb-sheet .sb-slider');
  await p.locator('[data-sb-book]').click();
  await p.waitForSelector('.bk-chain.has-pins');
  assert.equal((await desk()).id, 'synth/analog/six-voice-chorus');
  assert.equal(await p.evaluate(() => JSON.stringify(window.S88.song.labs?.synthbook?.page || 'juno60')), '"juno60"');
  await context.close();
}
try {
  await Promise.all(SIZES.map(book));
  assert.deepEqual(errors, []);
  console.log('synth book ok');
} finally { await browser.close(); }
