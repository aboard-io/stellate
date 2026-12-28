// The sound taken away, as an iPhone does it, and a Play after that: it is heard again. And a part pressed while the song plays: it goes there.
//   node tests/browser/sound-returns.mjs [ADDRESS OF A BUILT PAGE]
import assert from 'node:assert/strict';
import { webkit, home } from './site.mjs';
import { silent } from './silent.mjs';
const browser = await webkit.launch(), errors = [];
/** the silent sound card, which can die: its clock stands still, and it still says that it runs. soft: until it is stopped and started; hard: for good.
 *  shy: what resume() answers without a tap is nothing, ever */
const mortal = () => {
  const C = window.AudioContext, die = window.DIE = { how: '', shy: false }, tapped = () => performance.now() - (window.TAP ?? -1e9) < 1000;
  for (const t of ['touchend', 'click']) addEventListener(t, () => { window.TAP = performance.now(); }, true);
  const up = C.prototype.resume, down = C.prototype.suspend, state = Object.getOwnPropertyDescriptor(C.prototype, 'state').get;
  C.prototype.suspend = async function () { if (this.dead === 'soft') this.dead = ''; return down.call(this); };
  C.prototype.resume = function () { return die.shy && state.call(this) !== 'running' && !tapped() ? new Promise(() => {}) : up.call(this); };
  window.kill = how => { for (const c of window.SILENT.contexts) c.dead = how; };
};
async function open() {
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  p.on('pageerror', e => errors.push(e.message)); await silent(p); await p.addInitScript(mortal);
  await p.goto(process.argv[2] ? process.argv[2] + '/?demo=river' : home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); await p.evaluate(() => document.querySelector('.s88-start')?.close()); await p.waitForTimeout(1500);
  // (what is asked of a dead sound's worklet is not answered, and its clock is still)
  await p.evaluate(() => { window.steps = () => window.S88.heardSteps?.() || 0; });
  return p;
}
const play = p => p.locator('[data-k="play"]').first(), steps = p => p.evaluate(() => window.steps());
const goes = async (p, why) => { await p.waitForFunction(() => S88.status.transport.playing, null, { timeout: 8000 }); const a = await steps(p); await p.waitForTimeout(900); const b = await steps(p); assert.ok(b > a + 2, `${why}: ${a} to ${b}`); };
try {
  { // a part, while it plays
    const p = await open(); await play(p).tap(); await goes(p, 'it plays');
    await p.evaluate(() => S88C.exec('transport.locate', { bar: 20 })); await p.waitForFunction(() => window.steps() >= 320, null, { timeout: 12000 });
    await p.evaluate(() => { dispatchEvent(Object.assign(new Event('touchmove'), { touches: [], changedTouches: [] })); document.querySelector('.surface').scrollLeft = 0; }); await p.waitForTimeout(5000);
    assert.equal(await p.evaluate(() => document.querySelector('.surface').scrollLeft), 0, 'whoever looks at the beginning is left there');
    const part = p.locator('.parts [data-k="sec0"]'); await part.tap();
    assert.equal(await part.getAttribute('aria-pressed'), 'true'); assert.ok(await p.evaluate(() => !document.querySelector('.menu')), 'no menu is in the way');
    await p.waitForFunction(() => window.steps() < 64, null, { timeout: 8000 }); await goes(p, 'and on from there');
    await p.waitForFunction(() => !document.querySelector('.sec.next')); console.log('ok a part pressed while the song plays'); await p.context().close();
  }
  for (const how of ['soft', 'hard']) { // stopped, the sound dies, and Play
    const p = await open(); await play(p).tap(); await goes(p, 'it plays'); await play(p).tap(); await p.waitForTimeout(600);
    await p.evaluate(h => window.kill(h), how); await play(p).tap();
    await goes(p, how); assert.equal(await p.evaluate(() => S88Glitches.list.filter(r => r.kind === 'stood').length), 1, 'and it is in the log');
    assert.equal(await p.evaluate(() => window.SILENT.contexts.length), how === 'hard' ? 2 : 1); console.log('ok the sound died, ' + how); await p.context().close();
  }
  { // away, and back to a browser that does not answer: the next tap does it
    const p = await open(); await play(p).tap(); await goes(p, 'it plays'); await play(p).tap(); await p.waitForTimeout(1500);
    await p.evaluate(async () => { DIE.shy = true; const see = s => { Object.defineProperty(document, 'visibilityState', { value: s, configurable: true }); Object.defineProperty(document, 'hidden', { value: s === 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }; see('hidden'); await new Promise(r => setTimeout(r, 300)); see('visible'); });
    await p.waitForTimeout(1200); assert.equal(await p.evaluate(() => S88Web.context().state), 'suspended');
    await play(p).tap(); await goes(p, 'after it was away'); console.log('ok away and back'); await p.context().close();
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
