// node tests/browser/map-cost.mjs
// WHAT THE MAP COSTS IN A WINDOW ON A 6K SCREEN, with the processor slowed four times: at rest, for a hand over it, a pan by 40 px,
// a zoom by 2 percent, and while a song plays. ms are of this machine, so they are only told. What is counted is held to a budget.
// docs/DRAWING.md says how to read it. W=3008 H=1692 D=2 SLOW=4 are the window, its density and how much slower.
// There is no graphics processor in a test browser: a program does its work, and hides what the page does. So nothing is filled
// here, but how much would be is counted. PIXELS=1 has them filled.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const { W = '3008', H = '1692', D = '2', SLOW = '4', PIXELS } = process.env;
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: +D });
const p = await context.newPage();
/** counts the calls of WebGL, and when `look` is on what a frame fills, from the marks that are sent (src/draw/webgl.js) */
await p.addInitScript(fill => {
  const q = WebGL2RenderingContext.prototype, F = window.FILL = { px: 0, calls: 0, look: false };
  const clips = new Float32Array(4 * 4096);
  let marks = new Float32Array(0), whole = new Uint32Array(0), from = 0;
  const heard = {
    bufferData(_, data, __, at, n) { if (F.look) { marks = data.slice(at, at + n); whole = new Uint32Array(marks.buffer); } },
    vertexAttribPointer(i, _, __, ___, ____, at) { if (!i) from = at / 4; },
    texSubImage2D(...a) { if (a[7] === WebGL2RenderingContext.FLOAT) clips.set(a[8].subarray(a[9], a[9] + a[4] * a[5] * 4), a[3] * 1024); },
    blitFramebuffer(x, y, x1, y1) { F.px += (x1 - x) * (y1 - y); },
    drawArraysInstanced(_, __, ___, n) {
      if (!F.look) return;
      for (let i = 0; i < n; ++i) {
        const k = from + i * 8, stroke = (whole[k + 6] >> 12 & 7) === 5, c = (whole[k + 7] >>> 16) * 4;
        let [x, y, x1, y1] = marks.subarray(k, k + 4);
        if (stroke) [x, y, x1, y1] = [Math.min(x, x1) - 2, Math.min(y, y1) - 2, Math.max(x, x1) + 2, Math.max(y, y1) + 2];
        else { x1 += x; y1 += y; }
        const [a, b, a1, b1] = c ? clips.subarray(c, c + 4) : [0, 0, innerWidth, innerHeight];
        F.px += Math.max(0, Math.min(x1, a1, innerWidth) - Math.max(x, a, 0))
          * Math.max(0, Math.min(y1, b1, innerHeight) - Math.max(y, b, 0)) * devicePixelRatio ** 2;
      }
    },
  };
  const none = fill ? [] : ['drawArraysInstanced', 'clear', 'blitFramebuffer'];
  for (const k of Object.getOwnPropertyNames(q)) {
    const f = Object.getOwnPropertyDescriptor(q, k)?.value;
    if (typeof f !== 'function') continue;
    q[k] = function (...a) { ++F.calls; heard[k]?.(...a); return none.includes(k) ? undefined : f.apply(this, a); };
  }
}, !!PIXELS);
p.on('pageerror', e => console.log('on the page: ' + e.message));
await p.goto(home('#map'));
await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
await p.waitForTimeout(4000);
await p.evaluate(() => { window.map = [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map; });
const cdp = await context.newCDPSession(p);
await cdp.send('Performance.enable');
await cdp.send('Emulation.setCPUThrottlingRate', { rate: +SLOW });
const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));

/** n steps of what a hand does, one in each frame. ms: what a frame of the map takes. script: what the page's own work takes for each
 * step. filled: how many windows of pixels the last frame fills
 * @param {string} name @param {'none' | 'hover' | 'pan' | 'zoom'} act @param {number} n */
async function run(name, act, n) {
  const a = await metrics();
  const r = await p.evaluate(async ([act, n]) => {
    const { stats, el } = map, had = stats.work.length, was = stats.frames;
    const at = { bubbles: true, cancelable: true, clientX: innerWidth * .5, clientY: innerHeight * .4 };
    FILL.calls = 0;
    for (let i = 0; i < n; ++i) {
      if (act === 'pan') el.dispatchEvent(new WheelEvent('wheel', { ...at, deltaX: i % 40 < 20 ? 40 : -40, deltaY: 1 }));
      if (act === 'zoom') el.dispatchEvent(new WheelEvent('wheel', { ...at, ctrlKey: true, deltaY: i % 60 < 30 ? -2 : 2 }));
      if (act === 'hover') el.dispatchEvent(new PointerEvent('pointermove', { ...at, clientX: at.clientX + i * 5 }));
      await new Promise(requestAnimationFrame);
    }
    const work = stats.work.slice(had).sort((a, b) => a - b), of = q => +(work[Math.floor((work.length - 1) * q)] || 0).toFixed(1);
    return { frames: stats.frames - was, 'ms p50': of(.5), 'ms p95': of(.95), 'ms most': of(1), calls: Math.round(FILL.calls / n) };
  }, [act, n]);
  const b = await metrics(), each = k => +((b[k] - a[k]) * 1000 / n).toFixed(1);
  const more = { script: each('ScriptDuration'), layout: each('LayoutDuration') };
  // (a frame more, that is looked at)
  const filled = !r.frames ? 0 : await p.evaluate(async () => {
    const was = map.stats.frames;
    Object.assign(FILL, { px: 0, look: true });
    // (while a song plays its own next frame is meant, and not one of all of the map)
    for (let i = 0; i < 4 && map.stats.frames === was; ++i) await new Promise(requestAnimationFrame);
    if (map.stats.frames === was) { map.wake(); await new Promise(requestAnimationFrame); }
    FILL.look = false;
    return +(FILL.px / (innerWidth * innerHeight * devicePixelRatio ** 2) / (map.stats.frames - was)).toFixed(2);
  });
  await p.waitForTimeout(400);
  return seen[name] = { ...r, ...more, filled };
}
/** @type {Record<string, any>} */ const seen = {};
const near = () => p.evaluate(() => { map.look({ x: .25, y: .1, z: map.view.z * 3 }); });
/** whether it takes the song to be playing @param {boolean} on */
const play = on => p.evaluate(on => { S88Surface.page.g.playing = () => on; map.wake(); }, on);

await run('rest', 'none', 60);
await run('hover', 'hover', 60);
await run('zoom, all in sight', 'zoom', 60);
await near();
await p.waitForTimeout(2000);
await run('pan', 'pan', 60);
await run('zoom', 'zoom', 60);
await p.waitForTimeout(1000);
await play(true);
await run('a song plays', 'none', 80);
await play(false);
await browser.close();
console.table(seen);
if (process.env.TOLD) process.exit(0);

assert.equal(seen.rest.frames, 0, 'nothing is drawn at rest');
assert.equal(seen.hover.frames, 0, 'or for a hand that only goes over it');
for (const [name, calls, filled] of /** @type {const} */ ([['zoom, all in sight', 900, 1.9], ['pan', 250, 2.2], ['zoom', 250, 2.2], ['a song plays', 30, 1.3]])) {
  assert(seen[name].calls <= calls, `${name}: ${seen[name].calls} calls of WebGL for a frame`);
  assert(seen[name].filled <= filled, `${name}: ${seen[name].filled} windows of pixels for a frame`);
}
