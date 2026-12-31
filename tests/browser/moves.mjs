// What moves by itself on the page is right as well as cheap (ui/kit/frames.js, ui/mod-live.js, the clocks of ui/daw.js):
//   the clocks go on with a page that is late, and are as wide as their words after the window or the letters are others
//   a meter that comes back into view does not show a peak of before
//   the dot of the large LFO has its own look, and its lines are cleared when nothing moves any more
//   a scroll within one part of the song asks the page for no layout
//   modulation has one timer, and draws a mark once a frame
import assert from 'node:assert/strict';
import { chromium, home, readableArrange } from './site.mjs';
import { silent } from './silent.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errors = [], bad = [];
page.on('pageerror', e => errors.push(e.message));
const wait = ms => page.waitForTimeout(ms);
/** each is tried, and all that is wrong is told at once */
const check = async (what, go) => { try { await go(); console.log('ok  ', what); } catch (e) { bad.push(what); console.log('FAIL', what + ':', e.message.replace(/\s+/g, ' ').slice(0, 300)); } };
try {
  await silent(page);
  await page.addInitScript(readableArrange);
  // (the page's timers, frames and reads of a size are counted; and each frame can be made late)
  await page.addInitScript(() => {
    const T = window.TOLD = { timers: new Set(), late: 0, reads: 0, draws: 0 }, { setTimeout: set, clearTimeout: clear, requestAnimationFrame: raf } = window;
    window.setTimeout = (f, ms, ...a) => { const mine = /mod-live/.test(new Error().stack), id = set(() => { T.timers.delete(id); f(...a); }, ms); if (mine) T.timers.add(id); return id; };
    window.clearTimeout = id => { T.timers.delete(id); clear(id); };
    window.requestAnimationFrame = f => T.fast ? set(() => f(performance.now()), 3) : raf(t => { if (T.late) set(() => f(performance.now()), T.late); else f(t); });
    const { get } = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { if (/\bsecheld\b/.test(this.className)) ++T.reads; return get.call(this); } });
    const box = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () { if (/\b(pos|clock)\b/.test(this.className)) ++T.clocks; return box.call(this); };
    T.clocks = 0;
  });
  await page.goto(home('#song')); await page.waitForFunction(() => window.S88Surface?.whole); await wait(1500);
  /** @param {string} sel */
  const text = sel => page.evaluate(s => document.querySelector(s)?.textContent ?? '', sel);
  /** @param {string} sel */
  const width = sel => page.evaluate(s => { const e = document.querySelector(s); if (!(e instanceof HTMLElement)) throw Error('Missing '+s); const was = e.getBoundingClientRect().width, own = e.style.width, held = e.classList.contains('held'); e.classList.remove('held'); e.style.width = ''; const free = e.getBoundingClientRect().width; e.style.width = own; if (held) e.classList.add('held'); return [was, free]; }, sel);
  /** @param {string} why */
  const same = async (why, all = ['.pos', '.clock']) => { for (const c of all) { const [is = 0, free = 0] = await width(c); assert.ok(is > 0 && Math.abs(is - free) < 0.5, `${why}, ${c} is ${is} wide, and would be ${free}`); } };

  await check('a clock is as wide as its words when the window is another, though the words are the same', async () => {
    try {
      await same('at first'); await page.setViewportSize({ width: 1280, height: 900 }); await wait(1300); await same('in a narrower window');
      // (under 1,240 the bar keeps the place and leaves the time out)
      await page.setViewportSize({ width: 1100, height: 900 }); await wait(1300); await same('in a small window', ['.pos']); assert.equal(await page.evaluate(() => document.querySelector('.clock')), null); await page.setViewportSize({ width: 1440, height: 900 }); await wait(1300); await same('back');
      await page.addStyleTag({ content: '.lcd .pos, .lcd .clock { letter-spacing: 6px }' }); await page.evaluate(() => document.fonts.dispatchEvent(new Event('loadingdone'))); await wait(1300); await same('with other letters');
    } finally {
      await page.setViewportSize({ width: 1440, height: 900 });
    }
  });
  await check('a clock that is not shown is not measured each frame', async () => {
    await page.addStyleTag({ content: '.lcd .clock { display: none !important }' }); await page.evaluate(() => S88Surface.page.g.play()); await wait(800);
    const n = await page.evaluate(async () => { TOLD.clocks = 0; await new Promise(r => setTimeout(r, 1000)); return TOLD.clocks; });
    await page.evaluate(() => { S88Surface.page.g.play(); [...document.querySelectorAll('style')].at(-1).remove(); }); await wait(500); assert.ok(n <= 4, n + ' in a second');
  });
  await check('the time goes on when every frame finds another sixteenth', async () => {
    await page.evaluate(() => { TOLD.late = 170; S88Surface.page.g.play(); }); await wait(4000);
    const at = await page.evaluate(() => [document.querySelector('.clock').textContent, S88.transport.posSteps]), secs = Number(at[0].split(':').at(-1));
    await page.evaluate(() => { TOLD.late = 0; S88Surface.page.g.play(); }); await wait(600); assert.ok(secs > 1.5, `after four seconds it says ${at[0]}, at the step ${at[1]}`);
  });

  await check('a room that has the bar costs no frames while its music is stopped, and its clock goes when it plays', async () => {
    const got = await page.evaluate(async () => {
      const rest = ms => new Promise(r => setTimeout(r, ms)), { g } = S88Surface.page; let on = false, from = 0, n = 0;
      const lent = g.lendBar({ bpm: 120, metre: { num: 4, den: 4 }, playing: () => on, play() {}, steps: () => (on ? (performance.now() - from) * 8 / 1000 : 0) }), off = S88Frames.each(() => { ++n; return false; });
      await rest(5000); n = 0; await rest(2000); const idle = n; on = true; from = performance.now(); lent.changed(); await rest(1000); const says = document.querySelector('.clock').textContent; on = false; lent.changed(); lent.end(); off(); return { idle, says };
    });
    assert.ok(got.idle <= 4, got.idle + ' frames in two seconds'); assert.match(got.says, /^0:0(0\.[5-9]|1\.)/);
  });
  await check('a box that is in front again is known to be with the first frame after a rest', async () => {
    const got = await page.evaluate(async () => {
      const rest = ms => new Promise(r => setTimeout(r, ms)), e = document.querySelector('.surface .lvl'), box = e.parentElement; S88Frames.sees(e); box.style.visibility = 'hidden'; S88Frames.stir(); await rest(300); const hidden = S88Frames.sees(e);
      // (just after the look that a page at rest has once a second)
      await rest(2500); await new Promise(r => { const off = S88Frames.each(() => { off(); r(); return false; }); }); await rest(1700); let slept = 0; const off = S88Frames.each(() => { ++slept; return false; }); await rest(1100); const was = slept; while (slept === was) await rest(5); off();
      box.style.visibility = ''; S88Frames.stir(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return { hidden, now: S88Frames.sees(e) };
    });
    assert.deepEqual(got, { hidden: false, now: true });
  });
  await check('a meter that comes back into view has no peak of before', async () => {
    const got = await page.evaluate(async () => {
      const rest = ms => new Promise(r => setTimeout(r, ms)), e = document.querySelector('.surface .head .lvl') || document.querySelector('.surface .lvl'), line = e.querySelector('.lvl-top'), high = () => Number(line.style.opacity || 0) && 100 - Math.abs(parseFloat(line.style.transform.match(/-?[\d.]+(?=%)/)?.[0] || 0));
      const loudly = v => { S88.meters[e.dataset.m] = v; };
      for (let i = 0; i < 20; ++i) { loudly(0.9); S88Frames.stir(); await rest(16); } const loud = high();
      const box = e.parentElement, own = box.style.visibility; box.style.visibility = 'hidden'; await rest(400); loudly(0); for (let i = 0; i < 5; ++i) { S88Frames.stir(); await rest(500); }
      box.style.visibility = own; const seen = []; for (let i = 0; i < 25; ++i) { S88Frames.stir(); await rest(16); seen.push(high()); }
      return { loud, back: Math.max(...seen.slice(14)), last: seen.at(-1) };
    });
    assert.ok(got.loud > 50, 'it was loud: ' + got.loud); assert.ok(got.back < 5, 'it comes back with a peak of ' + got.back);
  });

  await check('a scroll within one part asks for no layout, and the name stays right', async () => {
    const got = await page.evaluate(async () => {
      const { g } = S88Surface.page, v = document.querySelector('.surface'), next = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      S88Surface.page.leave(); g.U.shut = true; g.U.zoom = 6; g.paint(); await next(); v.scrollLeft = 60; await next(); await next(); TOLD.reads = 0;
      for (let i = 0; i < 20; ++i) { v.scrollLeft = 60 + i * 4; await next(); } const within = TOLD.reads, held = v.querySelector('.secheld'), wrong = [];
      // (and wherever it is, it says what it says when it is made anew)
      for (let x = 0; x < v.scrollWidth - v.clientWidth; x += 137) { v.scrollLeft = x; await next(); const was = [held.hidden, held.textContent, held.className, held.style.transform].join(); v.querySelector('.secheld') === held || wrong.push('another'); g.holdName(v, true); const is = [held.hidden, held.textContent, held.className, held.style.transform].join(); if (was !== is && !held.hidden) wrong.push(x + ': ' + was + ' and ' + is); }
      g.U.zoom = 1; g.paint(); return { within, wrong };
    });
    assert.deepEqual(got.wrong, []); assert.ok(got.within <= 1, got.within + ' reads in 20 steps');
  });

  await check('one picture follows a scroll and matches every row drawn anew', async () => {
    const got = await page.evaluate(async () => {
      const { g } = S88Surface.page, v = document.querySelector('.surface'), next = () => new Promise(requestAnimationFrame), all = () => [...v.querySelectorAll('.lane > .song-picture canvas')], wrong = [];
      // (what is seen of each, wherever its picture begins: an edge between two dots can be rounded the other way)
      const seen = () => all().map(c => { const from = Math.round(v.scrollLeft - parseFloat(c.parentElement.style.left)); return [...c.getContext('2d').getImageData(from, 0, 700, c.height).data].join(); });
      g.U.shut = true; g.U.zoom = 6; g.paint(); await next(); await next(); v.scrollLeft = 0; await next(); await next(); let most = 0, was = all().map(c => c.parentElement.style.left);
      const step = async x => { v.scrollLeft = x; await next(); const now = all().map(c => c.parentElement.style.left); most = Math.max(most, now.filter((l, i) => l !== was[i]).length); was = now; };
      const right = async at => { const is = seen(); g.U.from = v.scrollLeft / g.barWide(v.parentElement); g.U.zoom = 5; g.paint(); await next(); await next(); g.U.zoom = 6; g.paint(); await next(); await next(); const fresh = seen(); is.forEach((x, i) => { const a = x.split(','), b = fresh[i].split(','), off = a.map((q, k) => Math.abs(q - b[k])).filter(Boolean); if (off.length > 40 || Math.max(0, ...off) > 40) wrong.push(`${at}, the track ${i}: ${off.length} are others, by ${Math.max(...off.slice(0, 999))}`); }); was = all().map(c => c.parentElement.style.left); };
      // (a zoom is no scroll: the pictures stay as they were made)
      let zoomed = 0; v.scrollLeft = 1500; await next(); await next(); for (const z of [5.5, 5, 5.5, 6]) { g.U.zoom = z; g.paint(); await next(); await next(); const l = all().map(c => c.parentElement.style.left).join(); for (let i = 0; i < 12; ++i) await next(); if (l !== all().map(c => c.parentElement.style.left).join()) ++zoomed; }
      v.scrollLeft = 0; await next(); await next(); was = all().map(c => c.parentElement.style.left);
      let x = 0; for (const [n, by] of [[70, 40], [30, -40], [9, 40], [40, -25], [60, 40]]) { for (let i = 0; i < 12; ++i) await step(x = Math.max(0, x + Math.sign(by))); for (let i = 0; i < n; ++i) await step(x = Math.max(0, x + by)); await right(x); x = v.scrollLeft; }
      g.U.zoom = 1; g.paint(); return { most, wrong, zoomed, of: all().length };
    });
    assert.equal(got.of, 1, 'one scrolling picture');
    assert.deepEqual(got.wrong, []); assert.equal(got.zoomed, 0, 'drawn again after a zoom'); assert.ok(got.most > 0 && got.most <= Math.ceil(got.of / 4), got.most + ' of ' + got.of + ' in one frame');
  });

  await page.evaluate(() => { const t = S88Surface.page.g.U.t = 2; S88C.exec('mod.add', { t }); S88Doc.dispatch([S88Ops.set(['tracks', t, 'patch', 'mod'], [{ src: S88Movers.LFOS[0], dst: 'CUTOFF', amt: 60 }]), S88Ops.set(['tracks', t, 'patch', 'lfo', 0], S88.lfo({ rate: 60, depth: 100 }))], { label: 'WAVE' }); S88Surface.visit('t2.sound'); }); await wait(1500);
  await check('modulation has one timer, and draws a mark once a frame', async () => {
    const got = await page.evaluate(async () => {
      const next = () => new Promise(r => setTimeout(r, 14)); let most = 0; TOLD.fast = true;
      for (let i = 0; i < 60; ++i) { S88Doc.dispatch([S88Ops.set(['tracks', 2, 'patch', 'lfo', 0, 'depth'], 40 + i)], { label: 'DEPTH', merge: 'x' }); await next(); most = Math.max(most, TOLD.timers.size); }
      TOLD.fast = false; const { marks } = S88ModLive; return { most, marks: marks.length };
    });
    assert.ok(got.marks > 0, 'something is marked'); assert.ok(got.most <= 1, got.most + ' timers at once');
  });
  await check('nothing is written again that is as it was', async () => {
    const got = await page.evaluate(async () => {
      const { g } = S88Surface.page, same = {}, eye = new MutationObserver(l => { for (const m of l) if (m.oldValue === m.target.getAttribute(m.attributeName)) { const k = m.attributeName + ' of ' + (m.target.className.baseVal ?? m.target.className); same[k] = (same[k] || 0) + 1; } });
      g.play(); await new Promise(r => setTimeout(r, 1000)); eye.observe(document.body, { subtree: true, attributes: true, attributeOldValue: true }); await new Promise(r => setTimeout(r, 1500)); eye.disconnect(); g.play(); await new Promise(r => setTimeout(r, 500));
      return Object.entries(same).filter(([, n]) => n > 10);
    });
    assert.deepEqual(got, []);
  });
  await check('another track in the place of one does not go on with its LFO', async () => {
    const [before, after] = await page.evaluate(async () => {
      const past = () => S88ModLive.lfo(2, -1, 0, performance.now()), is = past()?.phase, tr = S88.song.tracks[2]; S88Doc.dispatch([S88Ops.set(['tracks', 2], { ...tr, name: 'ANOTHER' })], { label: 'ANOTHER' }); return [is, past()?.phase];
    });
    assert.ok(before > 0.001, 'it was somewhere: ' + before); assert.equal(after, 0); await wait(300);
  });
  await check('a card that is made again and again is let go, also one that no frame has seen', async () => {
    const cdp = await page.context().newCDPSession(page); await cdp.send('HeapProfiler.enable');
    await page.evaluate(async () => {
      S88Moving.show(2, -1, 2); S88Surface.page.g.U.modOpen = { t: 2, pad: -1, src: 2 }; S88Surface.page.g.TR.openAt('sound', 2); window.CARDS = []; const was = S88.song.tracks[2].patch.lfo[0].shape, had = new WeakSet();
      for (let i = 0; i < 60; ++i) { S88Doc.dispatch([S88Ops.set(['tracks', 2, 'patch', 'lfo', 0, 'shape'], i % 4)], { label: 'S' + i }); S88Surface.page.g.paint(); await new Promise(r => setTimeout(r, 40)); for (const c of document.querySelectorAll('.lf-pic')) if (!had.has(c)) { had.add(c); CARDS.push(new WeakRef(c)); } }
      S88Doc.dispatch([S88Ops.set(['tracks', 2, 'patch', 'lfo', 0, 'shape'], was)], { label: 'S' }); await new Promise(r => setTimeout(r, 1200));
      // (eleven seconds later)
      const now = Performance.prototype.now; Performance.prototype.now = function () { return now.call(this) + 11000; }; S88Frames.stir(); await new Promise(r => setTimeout(r, 600)); Performance.prototype.now = now;
    });
    for (let i = 0; i < 4; ++i) { await cdp.send('HeapProfiler.collectGarbage'); await wait(150); }
    const [made, left] = await page.evaluate(() => [CARDS.length, CARDS.filter(w => w.deref() && !w.deref().isConnected).length]);
    assert.ok(made >= 60, made + ' made'); assert.ok(left <= 4, left + ' of ' + made + ' are still held');
  });
  await check('a setting that a line moves is followed, and the page is not searched for it each frame', async () => {
    const got = await page.evaluate(async () => {
      const { g } = S88Surface.page, X = g.X, was = X.played, ask = document.querySelectorAll, one = () => document.querySelector('.surface [data-k="tracks.0.pan"], .surface [data-song="tracks.0.pan"]'); let asks = 0, told = 0, v = 0, behind = 0, last = '';
      X.played = function* () { yield ['tracks.0.pan', v = (v + 1) % 60]; };
      document.querySelectorAll = function (q) { if (q.includes('tracks.0.pan')) ++asks; return ask.call(this, q); };
      // (and one that is made anew, as a paint may do, goes on from the next frame)
      g.play(); await new Promise(r => setTimeout(r, 300)); asks = 0;
      for (let i = 0; i < 110; ++i) { await new Promise(requestAnimationFrame); if (i === 50) { const e = one(), n = e.cloneNode(true); n.sees = x => { n.heard = x; }; e.replaceWith(n); await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); if (n.heard == null) ++behind; n.replaceWith(e); } const now = one().share + one().getAttribute('aria-valuenow'); if (now !== last) ++told; last = now; }
      g.play(); delete document.querySelectorAll; X.played = was; await new Promise(r => setTimeout(r, 300)); return { asks, told, behind };
    });
    assert.ok(got.told > 30, 'told ' + got.told + ' times'); assert.equal(got.behind, 0, 'a new one waits'); assert.ok(got.asks <= 14, got.asks + ' searches in two seconds');
  });
  await check('the dot of the large LFO has its own look', async () => {
    await page.evaluate(() => { S88Moving.show(2, -1, 2); S88Surface.page.g.U.modOpen = { t: 2, pad: -1, src: 2 }; S88Surface.page.g.TR.openAt('sound', 2); }); await page.waitForSelector('.lf-pic .run', { state: 'attached' }); await wait(600);
    const s = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.lf-pic .run'), '::before'); return [c.backgroundColor, c.width, c.boxShadow]; });
    assert.equal(s[0], 'rgb(28, 30, 33)'); assert.ok(parseFloat(s[1]) > 8, 'as large as a module says: ' + s[1]);
  });
  await check('less movement asked for: the timers stop, and no line of before is left', async () => {
    const lines = () => page.evaluate(() => [...document.querySelectorAll('.lf-pic canvas')].reduce((n, c) => n + (c.width ? c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 3 && v).length : 0), 0));
    await page.evaluate(() => S88Doc.dispatch([S88Ops.set(['tracks', 2, 'patch', 'lfo', 0, 'shape'], 6)], { label: 'CHANCE' })); await page.mouse.move(700, 500); await wait(900); assert.ok(await lines() > 0, 'a random one draws what it does');
    await page.emulateMedia({ reducedMotion: 'reduce' }); await wait(200);
    assert.equal(await lines(), 0); assert.equal(await page.evaluate(() => TOLD.timers.size), 0); assert.ok(await page.evaluate(() => document.querySelector('.lf-pic .run').hidden));
  });
  await check('a line is as sharp as the screen when that is another', async () => {
    await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.mouse.move(710, 500); await wait(500);
    const size = () => page.evaluate(() => { const c = document.querySelector('.lf-pic canvas'); return c.width / parseFloat(c.style.width); });
    assert.ok(Math.abs(await size() - 1) < 0.02); await page.evaluate(() => Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => 2 })); await page.mouse.move(720, 500); await wait(500); assert.ok(Math.abs(await size() - 2) < 0.02, 'it has ' + await size() + ' dots a px');
  });
  assert.deepEqual(errors, []); assert.deepEqual(bad, []);
} finally { await browser.close(); }
