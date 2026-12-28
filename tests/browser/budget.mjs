// What flows between the engine and the page, and what the page does by itself, measured: at rest for ten seconds, and while a song
// plays. The budgets below fail when they are made worse (docs/REST.md). RING=0: with the engine in the worklet, as in Chrome and
// Firefox; else with the sound made ahead, as in Safari. SAB=0: a page without shared memory. PRINT=1: only the numbers.
//   node tests/browser/budget.mjs
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const REST = +(process.env.REST || 10), PLAY = +(process.env.PLAY || 10);

/** counts, from before the page's own scripts */
function count(o) {
  const N = window.COUNTS = { frames: {}, timers: {}, messages: {}, bytes: 0, marks: 0 }, add = (of, k) => { of[k] = (of[k] || 0) + 1; };
  const from = () => { const l = (new Error().stack || '').split('\n').slice(3).find(x => !/budget|COUNTS/.test(x)) || ''; return (/([\w./-]+\.js)[^:]*:(\d+)/.exec(l) || ['', '?', '']).slice(1).join(':').replace(/^.*\/\/[^/]*\//, ''); };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = f => { const at = from(); window.FRAME = performance.now(); return raf(t => { add(N.frames, at); f(t); }); };
  for (const k of ['setInterval', 'setTimeout']) { const was = window[k].bind(window); window[k] = (f, ms, ...a) => { const at = from(); return was(typeof f === 'function' ? (...x) => { add(N.timers, at + ' ' + (ms | 0)); f(...x); } : f, ms, ...a); }; }
  const size = (d, deep = 0) => { if (d == null) return 0; if (d instanceof ArrayBuffer) return d.byteLength; if (ArrayBuffer.isView(d)) return d.byteLength; if (typeof d === 'string') return d.length; if (typeof d === 'object' && deep < 4) return Object.values(d).reduce((a, x) => a + size(x, deep + 1), 0); return 8; };
  const heard = d => { const k = d && d.type || typeof d; add(N.messages, k); N.bytes += size(d); };
  for (const C of [MessagePort, Worker]) {
    const q = Object.getOwnPropertyDescriptor(C.prototype, 'onmessage');
    Object.defineProperty(C.prototype, 'onmessage', { ...q, set(f) { q.set.call(this, f && (e => { heard(e.data); f.call(this, e); })); } });
  }
  const join = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...a) { if (this instanceof AudioWorkletNode) (window.ENGINES ||= []).push(this); return join.call(this, to, ...a); };
  if (!o.sab) { delete window.SharedArrayBuffer; Object.defineProperty(window, 'crossOriginIsolated', { value: false }); }
  let ahead; Object.defineProperty(window, 'S88Ahead', { configurable: true, get: () => ahead, set: x => { ahead = x; x.wanted = () => o.ring && o.sab; } });
}

/** a page, its sound running and its banks in @param {{ ring: boolean, sab: boolean }} o */
export async function opened(o) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(count, o);
  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole && window.S88Web?.context?.(), null, { timeout: 45000 });
  await p.mouse.click(5, 5);
  await p.waitForFunction(() => S88Web.context().state === 'running');
  await p.evaluate(() => S88Web.banks());
  const cdp = await p.context().newCDPSession(p); await cdp.send('Performance.enable', { timeDomain: 'threadTicks' });
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  /** how often the worker of the sound made ahead woke, and the blocks it had to miss */
  const woke = () => p.evaluate(() => { const a = window.ENGINES.findLast(n => n.context === S88Web.context())?.ahead; return a ? [a.woke(), a.dry()] : [0, 0]; });
  /** what happens in so many seconds */
  const watch = async secs => {
    await p.evaluate(() => { for (const k of ['frames', 'timers', 'messages']) window.COUNTS[k] = Object.assign({}); window.COUNTS.bytes = 0; const N = window.COUNTS; Object.assign(window.COUNTS, N); });
    const a = await metrics(), u = await woke(); await p.waitForTimeout(secs * 1000); const b = await metrics(), v = await woke(), n = await p.evaluate(() => window.COUNTS);
    const all = x => Object.values(x).reduce((s, v) => s + v, 0), per = k => (b[k] - a[k]) / secs;
    return { frames: all(n.frames) / secs, timers: all(n.timers) / secs, messages: all(n.messages) / secs, kb: n.bytes / secs / 1000,
      script: per('ScriptDuration') * 1000, task: per('TaskDuration') * 1000, styles: per('RecalcStyleCount'), layouts: per('LayoutCount'), wakes: (v[0] - u[0]) / secs, missed: v[1] - u[1], from: n };
  };
  return { browser, p, errors, watch };
}
/** until the page rests, and the engine too: it sleeps ten seconds after the last thing it was told, and what loads late tells it something */
export const rested = p => p.waitForFunction(() => {
  const a = window.ENGINES?.findLast(n => n.context === S88Web.context())?.ahead, woke = a ? a.woke() : 0, now = performance.now();
  if (woke !== window.WOKE) { window.WOKE = woke; window.SINCE = now; }
  return now - window.FRAME > (a ? 11000 : 18000) && now - window.SINCE > 2000;
}, null, { timeout: 60000, polling: 200 });
const line = (k, x) => k.padEnd(16) + ['frames', 'timers', 'messages', 'kb', 'script', 'task', 'styles', 'layouts', 'wakes', 'missed'].map(q => q + ' ' + x[q].toFixed(q === 'script' ? 2 : 1)).join('  ');

if (process.argv[1].endsWith('budget.mjs')) {
  const o = { ring: process.env.RING !== '0', sab: process.env.SAB !== '0' }, { browser, p, errors, watch } = await opened(o);
  try {
    await p.mouse.move(700, 5); await rested(p);
    const rest = await watch(REST);
    console.log(line('rest, a second', rest)); if (process.env.PRINT) console.log(JSON.stringify(rest.from));
    await p.evaluate(() => S88.call('play')); await p.waitForTimeout(1500);
    const play = await watch(PLAY); console.log(line('playing', play)); if (process.env.PRINT) console.log(JSON.stringify(play.from));
    assert.ok(await p.evaluate(() => S88.transport.playing && S88.transport.posSteps > 8), 'it plays');
    await p.evaluate(() => S88.call('stop'));
    // the budgets: what a page may do. Lower one when it gets better
    assert.equal(rest.frames, 0, 'at rest no frame is asked for'); assert.equal(rest.messages, 0, 'at rest the engine says nothing');
    assert.equal(rest.styles + rest.layouts, 0, 'at rest the document does not change'); assert.ok(rest.timers < 1.5, 'at rest no timer but the clock\'s, once a second'); assert.ok(rest.script < 2.5, 'at rest under 2.5 ms of script a second (1.2 on a quiet machine): ' + rest.script);
    assert.equal(rest.wakes + rest.missed, 0, 'at rest the worker sleeps, and no block is missed');
    assert.ok(play.messages <= (o.sab ? 3 : 64), 'messages a second while it plays: ' + play.messages); assert.ok(play.kb <= (o.sab ? 1 : 110), 'KB a second while it plays: ' + play.kb);
    assert.ok(play.layouts <= 25, 'layouts a second while it plays, those of the two clocks: ' + play.layouts);
    // (Chromium gives what goes alone a layer in any case; Safari only for this, and would paint the window's picture for each move)
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.lvl-off, .lvl-top, .head2')].filter(e => !/transform/.test(getComputedStyle(e).willChange)).map(e => e.className)), [], 'what moves while it plays has a layer of its own');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}
