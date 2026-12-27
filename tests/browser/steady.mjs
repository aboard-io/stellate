// The page stays as it is while it is left alone, while it plays and while its dock and its rooms are opened and closed: at rest it
// draws no frame, and what was closed is let go. Without a sound card (silent.mjs). Under a minute.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { silent } from './silent.mjs';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), wrong = [];
page.on('pageerror', e => wrong.push(e.message));
await silent(page);
await page.addInitScript(() => { const ask = window.requestAnimationFrame.bind(window); window.FRAMES = 0; window.requestAnimationFrame = f => { ++window.FRAMES; return ask(f); }; });
await page.goto(home('#song'));
await page.waitForFunction(() => window.S88Surface?.whole && window.S88Daw?.ready, null, { timeout: 60000 });
const c = await page.context().newCDPSession(page); await c.send('Performance.enable'); await c.send('HeapProfiler.enable');
const wait = ms => page.waitForTimeout(ms);
/** what there is after a collection: MB of JavaScript, elements, listeners */
const there = async () => {
  for (let i = 0; i < 3; ++i) { await c.send('HeapProfiler.collectGarbage'); await wait(120); }
  const m = Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  return { mb: m.JSHeapUsedSize / 1e6, nodes: m.Nodes, listeners: m.JSEventListeners };
};
const more = (a, b) => ({ mb: +(b.mb - a.mb).toFixed(1), nodes: b.nodes - a.nodes, listeners: b.listeners - a.listeners });
const say = (what, x) => console.log(what.padEnd(26), JSON.stringify(x));

// at rest: no frame is asked for
await wait(6000);
const frames = await page.evaluate(async () => { const n = window.FRAMES; await new Promise(r => setTimeout(r, 2000)); return window.FRAMES - n; });
say('frames in 2 s of rest', frames); assert.ok(frames <= 2, `${frames} frames were asked for at rest`);

// playing, once all that is made at the first Play is there
const play = () => page.evaluate(() => { window.S88C.exec('transport.play'); });
await play(); await wait(5000); const p0 = await there(); await wait(8000); const played = more(p0, await there());
say('8 s of play', played); assert.ok(played.mb < 2 && played.nodes < 400, 'a song that plays leaves something behind');

// the dock's pages, each opened before it is counted
const tabs = () => page.evaluate(async () => { for (const t of ['notes', 'devices', 'mixer', 'notes']) { window.S88Daw.ui.shut = false; window.S88Daw.ui.tab = t; window.S88Daw.paint(); await new Promise(r => setTimeout(r, 250)); } });
for (let i = 0; i < 2; ++i) await tabs(); const d0 = await there(); for (let i = 0; i < 5; ++i) await tabs(); const dock = more(d0, await there());
say('5 times round the dock', dock); assert.ok(dock.mb < 2 && dock.nodes < 800 && dock.listeners < 800, 'the dock leaves something behind');

// a room is let go when it is closed
for (const room of ['rack:west-208', 'lab:weather', 'studio:chance-bells']) {
  await page.evaluate(() => { window.LEFT = []; });
  for (let i = 0; i < 2; ++i) {
    await page.evaluate(r => { location.hash = '#' + r + '/in'; }, room);
    // (yes or no: the element itself, handed over, would hold the room)
    await page.waitForFunction(() => !!document.querySelector('iframe')?.contentWindow?.document.querySelector('#room > *'), null, { timeout: 20000 }); await wait(800);
    await page.evaluate(() => { window.LEFT.push(new WeakRef(document.querySelector('iframe').contentWindow.document)); location.hash = '#song'; }); await wait(900);
  }
  await there(); const alive = await page.evaluate(() => window.LEFT.filter(x => x.deref()).length);
  say(room, alive ? alive + ' of 2 still there' : 'let go'); assert.equal(alive, 0, room + ' is still there after it was closed');
}
assert.deepEqual(wrong, []);
console.log('ok   the page stays as it is'); await browser.close();
