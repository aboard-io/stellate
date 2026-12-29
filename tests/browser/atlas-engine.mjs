// The zoomable engine on a page (ui/lib/atlas/), driven by a real wheel, real fingers and real keys over its made-up space, and measured: the
// numbers of docs/ZUI.md, 6. Nothing here looks at a picture except to ask how sharp the edges of the letters are.
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';
/** @typedef {import('./site.mjs').Page} Page */
/** @typedef {[x: number, y: number]} Point */
const browser = await chromium.launch({ args: process.env['CI'] ? [] : ['--use-angle=metal', '--enable-gpu'] }), /** @type {string[]} */ errors = [], url = site + 'lib/atlas/demo.html', /** @type {string[]} */ say = [];
const open = async (o = {}, q = '') => { const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...o }), p = await c.newPage(); p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400))); p.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); }); await p.goto(url + q); await p.waitForFunction(() => window.map && map.ready); await rest(p); return p; };
const rest = async (/** @type {Page} */ p) => { await p.waitForFunction(() => !map.moving && !map.space.size.going, null, { timeout: 15000 }); await p.waitForTimeout(60); };
const state = (/** @type {Page} */ p) => p.evaluate(() => ({ s: map.lock.state, id: map.lock.id, v: map.view }));
const file = (/** @type {Page} */ p) => p.evaluate(() => { const l = map.scene.shown.filter(s => s.kind === 'file' && s.w > 20 && s.h > 20 && s.x > 0 && s.y > 0 && s.x + s.w < 1440 && s.y + s.h < 900); return l[l.length >> 1] || null; });
/** go down until files are to be seen */
const down = async (/** @type {Page} */ p) => { for (let i = 0; i < 6; ++i) { const f = await file(p); if (f && f.w > 60) return f; await p.evaluate(() => { const l = map.scene.shown.filter(s => s.kind === 'folder' && s.depth === Math.max(...map.scene.shown.filter(q => q.kind === 'folder').map(q => q.depth))), s = l.sort((a, b) => b.w * b.h - a.w * a.h)[0]; if (!s) throw Error('there is no folder'); return map.go(s.id, { ms: 0 }); }); await rest(p); } return file(p); };
try {
  for (const q of ['', '?canvas']) { const p = await open({}, q), why = (q || 'webgl') + ': ', kind = await p.evaluate(() => map.draw.stats.kind); assert.equal(kind, q ? 'canvas' : 'webgl2');
    // what is under the pointer stays there, through a wheel, a pinch on a trackpad and a turn back
    // Each step is measured against what is loaded at that step: headings keep a size to be read at, so a deeper level that
    // arrives half way changes the coordinate, and never the picture. Then the thing itself, as it was drawn.
    // A heading and a frame's margin keep their size while what they are on grows, so near them a thing slides a little on the
    // screen, and never the point that the eye turns on. A thing with nothing of that kind over it does not slide at all.
    /** @type {[at: Point, most: number][]} */
    const spots = [[[760, 300], 0.5], [[500, 380], 2.5], [[640, 420], 2.5], [[1100, 400], 2.5]];
    for (const [at, most] of spots) {
    await p.mouse.move(...at);
    let off = 0, drawn = 0, looks = 0;
    for (let i = 0; i < 60; ++i) {
      /** @type {[x: number, y: number, d: number, look: boolean]} */
      const stepArg = [...at, i < 40 ? -7 : 9, i % 4 === 3];
      const r = await p.evaluate(([x, y, d, look]) => new Promise((/** @type {(r: { step: number, drawn: number, looked?: boolean }) => void} */ done) => {
        const under = () => map.scene.shown
          .filter(s => s.id && s.x <= x && s.x + s.w >= x && s.y <= y && s.y + s.h >= y)
          .sort((a, b) => b.depth - a.depth)[0];
        const step = () => {
          const u = look ? under() : undefined, w = S88AtlasMath.toWorld(map.view, x, y);
          const across = u ? (x - u.x) / u.w : 0, along = u ? (y - u.y) / u.h : 0;
          document.querySelector('.atlas')?.dispatchEvent(new WheelEvent('wheel', {
            deltaY: d, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true,
          }));
          const s = S88AtlasMath.toScreen(map.view, w.x, w.y), step = Math.hypot(s.x - x, s.y - y);
          if (!u) return done({ step, drawn: 0 });
          requestAnimationFrame(() => requestAnimationFrame(() => {
            const n = map.scene.shown.find(s => s.id === u.id);
            const moved = n ? Math.hypot(n.x + across * n.w - x, n.y + along * n.h - y) : 0;
            // (once it goes in to a thing by itself, it is the map that moves and not the hand)
            const held = /^(free|approach)$/.test(map.lock.state);
            done({ step, drawn: held ? moved : 0, looked: held && !!n });
          }));
        };
        if (look) requestAnimationFrame(step); else step();
      }), stepArg);
      off = Math.max(off, r.step);
      drawn = Math.max(drawn, r.drawn);
      looks += r.looked ? 1 : 0;
    }
    assert(off < 0.01, why + 'the anchor moves ' + off);
    assert(looks >= 8, why + 'a thing is under the finger only ' + looks + ' times');
    assert(drawn < most, why + at + ': the thing under the finger moves ' + drawn);
    say.push(why + 'anchor ' + off.toExponential(1) + ' px, the thing drawn ' + drawn.toFixed(2) + ' px');
    await p.waitForTimeout(250); if ((await state(p)).s !== 'free') await p.keyboard.press('Escape'); await rest(p); await p.keyboard.press('0'); await rest(p);
    }
    // a tour: the work of a frame, no hole, no more held than allowed
    const t = await p.evaluate(async () => { const M = map, st = M.stats; st.work.length = 0; st.holes = 0; let seed = 3; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, /** @type {number[]} */ glyphs = [], /** @type {number[]} */ calls = []; for (let i = 0; i < 24; ++i) { const l = M.scene.shown.filter(s => s.depth && s.w > 40 && s.kind === 'folder'), s = l[Math.floor(R() * l.length)]; if (i % 4 === 3 || !s) M.home(); else M.go(s.id); await new Promise(r => setTimeout(r, 60)); while (M.moving) { glyphs.push(M.draw.stats.glyphs || 0); calls.push(M.draw.stats.calls); await new Promise(r => requestAnimationFrame(r)); } } const w = [...st.work].sort((a, b) => a - b); return { n: w.length, mid: w[w.length >> 1], p95: w[Math.floor(w.length * 0.95)] ?? NaN, max: w[w.length - 1], holes: st.holes, held: M.space.size, glyphs: Math.max(...glyphs), calls: Math.max(...calls) }; });
    say.push(why + JSON.stringify(t)); assert(t.p95 < 16.7, why + 'a frame is ' + t.p95 + ' ms of work'); assert.equal(t.holes, 0, why + 'frames with a hole'); assert(t.held.chunks <= 401); if (!q) assert(t.calls < 250, why + t.calls + ' calls'); await rest(p);
    // press: it locks, at 1, on whole pixels, soon; Escape goes back to the same view
    const f = await down(p); assert(f, why + 'a file'); const v0 = (await state(p)).v, t0 = Date.now(); await p.mouse.click(f.x + f.w / 2, f.y + f.h / 2); await p.waitForFunction(() => map.lock.state === 'locked'); const ms = Date.now() - t0; say.push(why + 'press to locked ' + ms + ' ms'); assert(ms < 450, why + 'slow to lock: ' + ms);
    const k = await p.evaluate(() => { const e = document.querySelector('.atlas-body pre'), lock = document.querySelector('.atlas-lock'); if (!e || !lock) throw Error('missing lock'); const r = e.getBoundingClientRect(); let s = 1; for (let /** @type {Element | null} */ q = e; q; q = q.parentElement) { const m = new DOMMatrix(getComputedStyle(q).transform); s *= m.a; } const b = lock.getBoundingClientRect(); return { s, x: b.x, y: b.y, w: b.width, h: b.height, ok: r.width > 100 }; }); assert.deepEqual([k.s, k.x % 1, k.y % 1, k.w, k.h], [1, 0, 0, 1440, 900], why + 'not at 1: ' + JSON.stringify(k)); assert(/^#in\//.test(await p.evaluate(() => location.hash)), 'the address says it is locked');
    // in it, a wheel scrolls it and not the map
    await p.mouse.move(700, 500); await p.mouse.wheel(0, 400); await p.waitForTimeout(150); assert((await p.evaluate(() => document.querySelector('.atlas-body')?.scrollTop ?? 0)) > 100, why + 'the wheel does not scroll in it'); assert.equal((await state(p)).s, 'locked');
    await p.keyboard.press('Escape'); await p.waitForFunction(() => map.lock.state === 'free'); await rest(p); const v1 = (await state(p)).v; assert(Math.abs(v1.z / v0.z - 1) < 1e-6 && Math.hypot(v1.x - v0.x, v1.y - v0.y) * v0.z < 1, why + 'it comes back elsewhere'); assert.equal(await p.locator('.atlas-body').count(), 0, 'it is left in the page');
    // Back undoes a lock too
    await p.mouse.click(f.x + f.w / 2, f.y + f.h / 2); await p.waitForFunction(() => map.lock.state === 'locked'); await p.goBack(); await p.waitForFunction(() => map.lock.state === 'free'); await rest(p);
    // near by the wheel: it locks once and does not flap; a small pull gives and comes back, a long one leaves
    const pinch = (/** @type {number} */ d, /** @type {number} */ n) => { /** @type {[d: number, n: number, x: number, y: number]} */ const arg = [d, n, f.x + f.w / 2, f.y + f.h / 2]; return p.evaluate(async ([d, n, x, y]) => { for (let i = 0; i < n; ++i) { document.querySelector('.atlas')?.dispatchEvent(new WheelEvent('wheel', { deltaY: d, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, 12)); } }, arg); };
    await p.evaluate(() => { window.log = []; let was = ''; const l = () => { if (map.lock.state !== was) log.push(was = map.lock.state); requestAnimationFrame(l); }; l(); }); await pinch(-8, 60); await p.waitForTimeout(700); assert.equal((await state(p)).s, 'locked', why + 'coming near does not lock: ' + await p.evaluate(() => log.join())); assert.equal((await p.evaluate(() => log.filter(s => s === 'locked').length)), 1, 'it flaps');
    await pinch(8, 5); const g = await p.evaluate(() => { const el = document.querySelector('.atlas-lock'); if (!el) throw Error('missing lock'); return new DOMMatrix(getComputedStyle(el).transform).a; }); assert(g < 0.99 && g > 0.88, why + 'it does not give: ' + g); await p.waitForTimeout(500); assert.equal((await state(p)).s, 'locked', why + 'a small pull leaves'); assert.equal(await p.evaluate(() => { const el = document.querySelector('.atlas-lock'); if (!el) throw Error('missing lock'); return new DOMMatrix(getComputedStyle(el).transform).a; }), 1);
    await pinch(9, 9); assert(await p.locator('.atlas-hint').isVisible(), why + 'it does not say it will leave'); await p.waitForTimeout(900); assert.equal((await state(p)).s, 'free', why + 'a long pull does not leave'); const c = await p.evaluate(() => { const at = map.scene.of(map.chosen || ''); if (!at) throw Error('what was left is not drawn'); return S88AtlasMath.cover(at, map.size); }); assert(Math.abs(c - 0.62) < 0.08, why + 'left at ' + c);
    // keys alone: everything can be reached and left
    await p.keyboard.press('0'); await rest(p); await p.locator('.atlas').focus(); for (let i = 0; i < 24 && (await state(p)).s === 'free'; ++i) { await p.keyboard.press(i ? 'Enter' : 'ArrowRight'); await rest(p); } assert.equal((await state(p)).s, 'locked', why + 'keys cannot lock'); await p.keyboard.press('Escape'); await rest(p); assert.equal((await state(p)).s, 'free'); for (let i = 0; i < 6; ++i) { await p.keyboard.press('Escape'); await rest(p); } assert(Math.abs((await state(p)).v.z / await p.evaluate(() => { map.home(); return 1; }) ) > 0);
    if (process.env['SHOTS']) { await rest(p); await p.screenshot({ path: `${process.env['SHOTS']}/home${q ? '-canvas' : ''}.png` }); await p.evaluate(() => map.go('r.1')); await rest(p); await p.screenshot({ path: `${process.env['SHOTS']}/near${q ? '-canvas' : ''}.png` }); await down(p); const f2 = await file(p); if (f2) { await p.evaluate(id => map.go(id, { ms: 0 }), f2.id); await rest(p); await p.screenshot({ path: `${process.env['SHOTS']}/text${q ? '-canvas' : ''}.png` }); } }
    await p.context().close(); }
  // sharp while it moves: the steepest edge in a line of letters, in the middle of a zoom and at rest, is the same edge
  { const p = await open({ deviceScaleFactor: 2 }), sharp = () => p.evaluate(() => new Promise((/** @type {(r: [number, number]) => void} */ r) => requestAnimationFrame(() => { const c = document.querySelector('.atlas-cv'), s = document.createElement('canvas'); if (!(c instanceof HTMLCanvasElement)) throw Error('no canvas'); s.width = 900; s.height = 500; const x = s.getContext('2d'); if (!x) throw Error('no 2d'); map.look(map.view); requestAnimationFrame(() => { x.drawImage(c, c.width / 2 - 450, c.height / 2 - 250, 900, 500, 0, 0, 900, 500); const d = x.getImageData(0, 0, 900, 500).data, /** @type {number[]} */ g = [], at = (/** @type {number} */ i) => d[i] ?? 0; for (let y = 0; y < 500; ++y) for (let i = 1; i < 900; ++i) { const a = 4 * (y * 900 + i), e = Math.abs(at(a) - at(a - 4)) + Math.abs(at(a + 1) - at(a - 3)) + Math.abs(at(a + 2) - at(a - 2)); if (e > 60) g.push(e); } g.sort((a, b) => b - a); r([g.length, g[Math.floor(g.length * 0.2)] || 0]); }); }))); const f = await down(p); assert(f, 'a file'); await p.evaluate(id => map.go(id, { ms: 0, share: 1 }), f.id); await rest(p); await p.evaluate(() => map.look(S88AtlasMath.zoomTo(map.view, map.view.z * 2, 700, 450))); await p.waitForTimeout(300); const a = await sharp(), /** @type {number[]} */ b = []; for (const k of [1.07, 1.19, 0.93, 1.31]) { await p.evaluate(k => map.look(S88AtlasMath.zoomTo(map.view, map.view.z * k, 700, 450)), k); b.push((await sharp())[1]); } say.push('edges at rest ' + a + ', in motion ' + b); assert(a[0] > 200, 'no letters to measure'); assert(Math.min(...b) > a[1] * 0.85, 'letters are softer in motion'); await p.context().close(); }
  // two real fingers on a phone: a pinch follows them, one finger glides, a tap locks, a big pinch leaves
  { const p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }), cdp = await p.context().newCDPSession(p), touch = (/** @type {'touchStart' | 'touchMove' | 'touchEnd'} */ type, /** @type {Point[]} */ l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) }), move = async (/** @type {Point[]} */ a, /** @type {Point[]} */ b, n = 10) => { await touch('touchStart', a); for (let i = 1; i <= n; ++i) { await touch('touchMove', a.map((q, j) => { const to = b[j]; if (!to) throw Error('a finger goes nowhere'); return [q[0] + (to[0] - q[0]) * i / n, q[1] + (to[1] - q[1]) * i / n]; })); await p.waitForTimeout(16); } };
    const v0 = (await state(p)).v, A0 = await p.evaluate(() => {
      // (the point between the fingers is what the eye turns on. It never moves, whatever arrives on the way)
      window.log = [];
      /** @type {Map<number, { x: number, y: number }>} */
      const at = new Map();
      /** @type {{ x: number, y: number } | null} */ let held = null;
      const between = () => { const [a, b] = [...at.values()]; return a && b && { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
      const put = (/** @type {PointerEvent} */ e) => { at.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
      addEventListener('pointerdown', put, true);
      addEventListener('pointermove', e => { const m = between(); held = m ? S88AtlasMath.toWorld(map.view, m.x, m.y) : null; put(e); }, true);
      addEventListener('pointermove', () => { const m = between(); if (!m || !held) return; const s = S88AtlasMath.toScreen(map.view, held.x, held.y); log.push(String(Math.hypot(s.x - m.x, s.y - m.y))); });
      return S88AtlasMath.toWorld(map.view, 150, 400);
    }); await move([[150, 400], [240, 400]], [[60, 420], [330, 420]]);
    const slips = (await p.evaluate(() => log)).map(Number); assert(slips.length >= 10 && Math.max(...slips) < 0.01, 'the point between the fingers slips: ' + slips);
    // (a finger is beside that point, so a heading over it moves it a little, as with the wheel)
    const s = await p.evaluate(a => S88AtlasMath.toScreen(map.view, a.x, a.y), A0); assert(Math.hypot(s.x - 60, s.y - 420) < 2.5, 'a finger slips: ' + JSON.stringify(s)); await touch('touchEnd', []); assert((await state(p)).v.z > v0.z * 2.5); await rest(p);
    const v1 = (await state(p)).v; await move([[200, 600]], [[200, 420]], 6); await touch('touchEnd', []); const v2 = (await state(p)).v; await p.waitForTimeout(200); const v3 = (await state(p)).v; assert(Math.abs((v2.y - v1.y) * v1.z - 180) < 40, 'one finger: ' + (v2.y - v1.y) * v1.z); assert(v3.y > v2.y, 'it does not glide'); await rest(p);
    let /** @type {import('./page.js').Shown | null} */ f = null; for (let i = 0; i < 6 && !f; ++i) { f = await p.evaluate(() => map.scene.shown.find(s => s.kind === 'file' && s.w > 50 && s.h > 50 && s.x > 0 && s.y > 0 && s.x + s.w < 390 && s.y + s.h < 844) || null); if (!f) { await p.evaluate(() => { const l = map.scene.shown.filter(s => s.kind === 'folder').sort((a, b) => b.depth - a.depth || b.w * b.h - a.w * a.h); if (!l[0]) throw Error('there is no folder'); return map.go(l[0].id, { ms: 0 }); }); await rest(p); } } assert(f, 'a file on a phone'); await touch('touchStart', [[f.x + f.w / 2, f.y + f.h / 2]]); await touch('touchEnd', []); await p.waitForFunction(() => map.lock.state === 'locked'); await p.waitForTimeout(100); await move([[180, 500], [220, 500]], [[150, 500], [250, 500]]); await touch('touchEnd', []); await p.waitForTimeout(400); assert.equal((await state(p)).s, 'locked', 'a pinch in does nothing'); await move([[60, 500], [330, 500]], [[160, 500], [230, 500]]); await touch('touchEnd', []); await p.waitForTimeout(700); assert.equal((await state(p)).s, 'free', 'a big pinch leaves'); await p.context().close(); }
  // an address opens the thing, locked; less motion gets it all at once; a slow source leaves no hole
  { const p = await open(); await p.goto('about:blank'); await p.goto(url + '#in/r.2.1.3.4'); await p.waitForFunction(() => window.map && map.lock.state === 'locked', null, { timeout: 15000 }); assert.equal((await state(p)).id, 'r.2.1.3.4'); await p.context().close(); const s = await open({ reducedMotion: 'reduce' }), f = await down(s); assert(f, 'a file'); await s.mouse.click(f.x + f.w / 2, f.y + f.h / 2); await s.waitForTimeout(80); assert.equal((await state(s)).s, 'locked', 'less motion is not at once'); await s.context().close(); }
  { const p = await open({}, '?slow'); await p.evaluate(async () => { for (const id of ['r.3', 'r.0.2', 'r.5']) { map.go(id); await new Promise(r => setTimeout(r, 900)); } }); assert.equal(await p.evaluate(() => map.stats.holes), 0, 'a hole with a slow source'); await p.context().close(); }
  // a graphics processor that says it can and cannot: the map is there all the same, on a canvas
  { const c = await browser.newContext(), p = await c.newPage(); await p.addInitScript(() => { const G = WebGL2RenderingContext.prototype, was = G.getProgramParameter; G.getProgramParameter = function (/** @type {WebGLProgram} */ p, /** @type {number} */ q) { return q === this.LINK_STATUS ? false : was.call(this, p, q); }; });
    await p.goto(url); await p.waitForFunction(() => window.map?.ready && map.scene.shown.length > 3); assert.equal(await p.evaluate(() => map.draw.stats.kind), 'canvas'); await c.close(); }
  // a lost graphics context comes back
  { const p = await open(); await p.evaluate(async () => { const cv = document.querySelector('.atlas-cv'); const e = cv instanceof HTMLCanvasElement ? cv.getContext('webgl2')?.getExtension('WEBGL_lose_context') : null; if (!e) throw Error('WebGL cannot be lost here'); e.loseContext(); await new Promise(r => setTimeout(r, 100)); e.restoreContext(); await new Promise(r => setTimeout(r, 200)); }); assert(await p.evaluate(() => map.draw.stats.lost === 1 && map.draw.stats.rects > 5), 'the picture does not come back'); await p.context().close(); }
  assert.deepEqual(errors, []); console.log(say.join('\n'));
} catch (e) { console.log(say.join('\n')); console.log(errors.join('\n')); throw e; } finally { await browser.close(); }
