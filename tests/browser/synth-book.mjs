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
    const bar = await p.evaluate(() => innerHeight - document.querySelector('.bk-bar').getBoundingClientRect().bottom);
    assert(Math.abs(bar) < 1, 'the bar is under the thumb');
  }
  await keep('violin');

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
  assert.equal((await desk()).id, 'synth/analog/juno60');
  assert.equal(await p.evaluate(() => JSON.stringify(window.S88.song.labs?.synthbook?.page || 'juno60')), '"juno60"');
  await context.close();
}
try {
  await Promise.all(SIZES.map(book));
  assert.deepEqual(errors, []);
  console.log('synth book ok');
} finally { await browser.close(); }
