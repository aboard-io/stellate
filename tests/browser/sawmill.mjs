// node tests/browser/run.mjs sawmill     PICTURES=folder keeps what it looks like
// (the engine's rows are fed here, as tests/browser/furnace.mjs does: what they say is held to it by tests/sawmill.cpp)
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [];
async function page(name, viewport, touch) {
  const p = await browser.newPage({ viewport, hasTouch: touch, deviceScaleFactor: process.env.PICTURES ? 2 : 1 });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(home(''));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const t = await p.evaluate(() => {
    const t = window.S88.song.tracks.findIndex(x => x.mode === 0), C = window.S88C;
    while (window.S88.song.tracks[t].inserts?.length) if (C.exec('insert.remove', { t, slot: 0 }) === false) break;
    C.exec('insert.add', { t, type: 'SAWMILL' });
    const g = window.S88Surface.page.g, M = window.S88, call = M.call.bind(M);
    M.call = (n, ...a) => (n === 'insertListen' ? true : call(n, ...a));
    M.watch = (place, kind, receive) => { const d = { live: true, in: new Float32Array(16).fill(-20), out: new Float32Array(16).fill(-18) }, c = setInterval(() => receive(d), 33); return () => clearInterval(c); };
    Object.assign(g.U, { t, tab: 'effects', shut: false });
    g.paint();
    return t;
  });
  const key = k => p.locator('[data-k="tracks.' + t + '.inserts.0.' + k + '"]').first(), pic = k => p.locator('.ff [data-k="pic.tracks.' + t + '.inserts.0.' + k + '"]').first();
  const settings = () => p.evaluate(t => window.S88.song.tracks[t].inserts[0].p.slice(), t), undo = () => p.evaluate(() => window.S88Doc.undo());
  const set = (k, value) => p.evaluate(([t, k, value]) => { window.S88C.exec('insert.param', { t, slot: 0, k, value }); window.S88Surface.page.g.paint(); }, [t, k, value]);
  const preset = name => p.evaluate(([t, name]) => { const s = window.S88FxFace.sheetOf(window.S88.song.tracks[t].inserts[0], window.S88.song), q = s.presets.find(q => q.name === name); s.params.forEach(x => window.S88C.exec('insert.param', { t, slot: 0, k: x.k, value: q.values[x.k] ?? x.def }, { merge: 'preset' + name })); window.S88Surface.page.g.paint(); }, [t, name]);
  const keep = async what => { if (process.env.PICTURES && what !== 'held') { await p.mouse.move(2, 2); await p.waitForTimeout(120); } if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}-${what}.jpg`, quality: 70, type: 'jpeg' }); };
  /** two bars of a kit go through it, then the place goes round slowly. how: what the engine says at a place in the bar */
  const play = how => p.evaluate(([t, how]) => {
    const M = window.S88, x = M.song.tracks[t].inserts[0], say = window.S88Sawmill; clearInterval(window.feed); let k = 0;
    const loud = i => { const q = i / 8, s = Math.floor(q), u = q - s, hit = { 0: 1, 2: .2, 4: .8, 6: .2, 7: .7, 8: .2, 10: .9, 12: .8, 14: .25 }[s] || .03; return hit * Math.exp(-u * (hit > .5 ? 2.4 : 5)) * (.75 + .25 * Math.sin(i * 7)); };
    window.feed = setInterval(() => {
      k += 3; const now = k % 128, phase = now / 128, m = Array(16).fill(0), step = Math.floor(phase * 16);
      m[0] = phase; m[1] = -1; m[6] = now; m[15] = step; for (let i = 0; i < 8; ++i) m[7 + i] = loud((now - i + 128) % 128);
      if (how === 'repeat' && phase > .78) { m[1] = .75 + (phase - .75) % .125; m[2] = 1; m[3] = 2; m[4] = .75; m[5] = 1; }
      if (how === 'slices') { const s = say.slice(x.p[27 + 4 * step]); if (s !== step + 1) { m[2] = s ? 2 : 3; m[1] = s ? (Math.abs(s) - 1 + (s < 0 ? 1 - (phase * 16 - step) : phase * 16 - step)) / 16 : -1; } }
      (M.status ||= {}).mix ||= {}; M.status.mix.insertNow = [[t, 0, 100, ...x.p, ...m]];
    }, 30);
  }, [t, how]);
  await key('open').click(); await pic('size').waitFor();
  return { p, t, key, pic, settings, undo, set, keep, play, preset };
}
async function drag(p, e, dx, dy, to) {
  await e.scrollIntoViewIfNeeded(); const r = await e.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (to) { const q = await to.boundingBox(); dx = q.x + q.width / 2 - x; dy = q.y + q.height / 2 - y; }
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, { steps: 6 }); await p.mouse.up();
}
try {
  await Promise.all([['desk', { width: 1440, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]].map(async ([name, size, touch]) => {
    const { p, key, pic, settings, undo, set, keep, play, preset } = await page(name, size, touch), start = await settings();
    const fits = async () => {
      // (at the desk everything of the part in hand is in sight, down to Mix)
      if (!touch) { const low = await p.locator('.ff .fn-always .ff-c:visible').evaluateAll(es => Math.max(...es.map(e => e.getBoundingClientRect().bottom))); assert(low <= size.height, 'Mix is in sight: ' + low); }
      assert(await p.locator('.ff').evaluate(e => e.scrollWidth <= e.clientWidth + 1), 'nothing runs off the side');
      const small = await p.locator('.ff :is(.sw-grip, .sw-slice, .sw-step, .sw-now, .fn-tabs button):visible' + (touch ? ', .ff .pl-pick:visible, .ff .ff-seg button:visible' : '')).evaluateAll((es, least) => es.map(e => [e.dataset.k, e.getBoundingClientRect()]).filter(([, r]) => r.width < least || r.height < least).map(([k, r]) => k + ' ' + r.width + ' ' + r.height), touch ? 43.5 : 35.5);
      assert.deepEqual(small, []);
    };
    await play('repeat'); await p.waitForTimeout(1600); await fits(); await keep('repeats');
    // the piece's end, the run's beginning and its end are dragged; one gesture, one Undo
    await drag(p, pic('size'), -(size.width > 700 ? 40 : 24), 0); let now = await settings(); assert(now[2] < start[2], 'a shorter piece'); assert.deepEqual(now.filter((_, k) => k !== 2), start.filter((_, k) => k !== 2)); await undo(); assert.deepEqual(await settings(), start);
    await drag(p, pic('from'), -(await p.locator('.ff .fs-sawmill').boundingBox()).width / 4, 0); now = await settings(); assert.equal(now[7], 10, 'a beat earlier'); await undo(); assert.deepEqual(await settings(), start);
    { const e = await pic('size').boundingBox(); await p.mouse.move(e.x + e.width / 2, e.y + e.height / 2); await p.mouse.down(); await p.mouse.move(e.x + 60, e.y + 20, { steps: 4 }); assert.notDeepEqual(await settings(), start); await p.keyboard.press('Escape'); await p.mouse.up(); assert.deepEqual(await settings(), start, 'Escape puts it back'); }
    await set(7, 0); await drag(p, pic('to'), (await p.locator('.ff .fs-sawmill').boundingBox()).width / 4, 0); now = await settings(); assert.equal(now[8], 43, 'half a bar long'); await undo(); await undo(); assert.deepEqual(await settings(), start);
    for (const [k, i] of [['size', 2], ['from', 7], ['to', 8]]) { const e = pic(k), was = (await settings())[i]; await e.focus(); assert(await e.getAttribute('aria-label') && await e.getAttribute('aria-valuetext'), k); await e.press('ArrowUp'); assert((await settings())[i] > was); await undo(); }
    // the button: on while it is held, however it is let go
    const button = key('p.1'), at = () => p.evaluate(() => [window.S88Doc.canUndo(), window.S88Doc.canRedo()]); await set(9, 60); await undo(); const was = await at(); assert(was[1]);
    await button.scrollIntoViewIfNeeded(); const b = await button.boundingBox(); await p.mouse.move(b.x + 40, b.y + 20); await p.mouse.down(); assert.equal((await settings())[1], 100); await keep('held'); assert((await p.locator('.ff .ff-live, .ff').first().innerText()).includes('While you hold it'));
    await p.mouse.move(b.x + 40, b.y - 200); await p.mouse.up(); assert.equal((await settings())[1], 0); assert.deepEqual(await at(), was, 'it was played, not edited: Undo and Redo are as they were');
    await button.focus(); await p.keyboard.down(' '); assert.equal((await settings())[1], 100); await p.keyboard.up(' '); assert.equal((await settings())[1], 0); assert.equal(await button.getAttribute('aria-pressed'), 'false');
    // something else is turned meanwhile, and undone after: it does not hold again
    await p.keyboard.down(' '); await set(9, 70); await p.keyboard.up(' '); assert.deepEqual((await settings()).slice(9, 10), [70]); await undo(); now = await settings(); assert.deepEqual([now[1], now[9]], [0, 100], 'undone, it does not hold again');
    // found held (a song that was kept so), the button lets go. The face goes away under the hand: it lets go
    await set(1, 100); await p.waitForFunction(k => document.querySelector(k)?.textContent === 'Let go', '.ff .sw-now'); await button.click(); assert.equal((await settings())[1], 0); await undo();
    await button.focus(); await p.keyboard.down(' '); assert.equal((await settings())[1], 100); await p.evaluate(() => window.S88FxFace.close()); assert.equal((await settings())[1], 0, 'the face is gone, and nothing is held'); await p.keyboard.up(' '); await key('open').click(); await pic('size').waitFor();
    // slices
    await preset('Turned break'); await play('slices'); await pic('step1').waitFor(); await p.waitForTimeout(500); await fits(); await keep('slices');
    now = await settings(); await drag(p, pic('slice5'), 0, 0, pic('step2')); let then = await settings(); assert.equal(then[27 + 4], await p.evaluate(() => window.S88Sawmill.sliceAt(5)), 'the slice is on the step it was dragged to'); assert.equal(then.filter((v, k) => v !== now[k]).length, 1); await undo(); assert.deepEqual(await settings(), now);
    await drag(p, pic('step9'), 0, 0, pic('step4')); then = await settings(); assert.equal(then[27 + 12], now[27 + 32]); await undo();
    await drag(p, pic('slice3'), 0, -500); assert.deepEqual(await settings(), now, 'let go outside, nothing changes');
    { const e = await pic('slice3').boundingBox(), to = await pic('step2').boundingBox(); await p.mouse.move(e.x + 20, e.y + 20); await p.mouse.down(); await p.mouse.move(to.x + 20, to.y + 20, { steps: 4 }); await p.keyboard.press('Escape'); await p.mouse.up(); assert.deepEqual(await settings(), now, 'Escape puts the slice back'); }
    await pic('step6').focus(); await p.keyboard.press('-'); assert.equal((await settings())[27 + 20], await p.evaluate(() => window.S88Sawmill.sliceAt(-6))); await key('p.' + (27 + 20)).waitFor(); await undo();
    await key('ready').selectOption({ index: 2 }); then = await settings(); assert.deepEqual(await p.evaluate(q => Array.from({ length: 16 }, (_, i) => window.S88Sawmill.slice(q[27 + 4 * i])), then), [1, 2, 3, 4, 3, 4, 3, 4, 5, 6, 7, 8, 7, 8, 15, 16]); await undo(); assert.deepEqual(await settings(), now);
    // nothing that moves asks for a layout: the lines go by a transform, the art stays the same
    const quiet = await p.evaluate(async () => { const art = document.querySelector('.ff .fs-art'), saw = document.querySelector('.ff .sw-saw'); let made = 0, moved = new Set(), sides = 0; const o = new MutationObserver(() => ++made), s = new MutationObserver(() => { moved.add(saw.style.transform); if (saw.style.left || saw.style.top) ++sides; }); o.observe(art, { childList: true, subtree: true }); s.observe(saw, { attributes: true }); await new Promise(r => setTimeout(r, 900)); o.disconnect(); s.disconnect(); return [made, moved.size, sides]; });
    assert.equal(quiet[0], 0); assert(quiet[1] > 8, 'the place it reads from is seen moving'); assert.equal(quiet[2], 0);
    await set(26, 40); await p.waitForTimeout(100); await fits(); await set(25, 100); await p.waitForTimeout(300); await fits(); await keep('thirty-two'); await set(25, 0); await p.waitForTimeout(200); await fits();
    // a waltz: twelve slices, and the bar is twelve sixteenths long
    await preset('Turned break'); await p.evaluate(() => { window.S88C.exec('song.meter', { num: 3, den: 4 }); window.S88Surface.page.g.paint(); }); await p.waitForTimeout(250); await fits(); assert.equal(await p.locator('.ff .sw-step:visible').count(), 12); await keep('waltz');
    await preset('Pickup into the bar'); await p.waitForTimeout(250); await fits(); await keep('waltz-repeats'); await p.evaluate(() => { window.S88C.exec('song.meter', { num: 4, den: 4 }); window.S88Surface.page.g.paint(); });
    for (const q of ['Build over a bar', 'Rise for two bars', 'Hold and run up']) { await preset(q); await p.waitForTimeout(250); await fits(); await keep(q.toLowerCase().replace(/ /g, '-')); }
    for (const part of ['length', 'each', 'end']) { await key('part.' + part).click(); await p.waitForTimeout(60); await fits(); if (part === 'each') await keep('each'); }
    if (touch) { await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(200); assert(await p.locator('.ff').evaluate(e => e.scrollWidth <= e.clientWidth + 1)); }
    assert(await p.evaluate(() => { const b = [...document.querySelectorAll('.ff *')].filter(e => getComputedStyle(e).backgroundColor === 'rgb(29, 91, 255)'); return b.every(e => e.closest('.sw-grip, .sw-slice, .sw-step, [role=slider], .rg')); }), 'only what a hand moves is blue');
  }));
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
