// Every bar of the marimba and every key of the electric clavichord under a finger, where it is drawn: along the whole of it, close by. At both sizes.
//   ONLY=marimba WIDTH=390 node tests/browser/run.mjs table-bars     (either may be left out)
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';
import { held, whole } from './room.mjs';

const errors = [], ID = 'room', browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  for (const [kind, preset, low, high] of [['marimba', 'marimba-clay', 48, 84], ['clavkeys', 'clavkeys-funk', 29, 88]].filter(q => !process.env.ONLY || q[0] === process.env.ONLY)) for (const [width, height] of [[1440, 900], [390, 844]].filter(q => !process.env.WIDTH || q[0] === +process.env.WIDTH)) {
    const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone }); page.on('pageerror', e => errors.push(kind + ' ' + String(e.stack || e.message).slice(0, 400)));
    await page.goto(site + '#' + ID + '/in@' + preset); await whole(page); const p = held(page, ID); await p.ready(); await p.waitForFunction(k => S88App.tabletop()?.things.some(t => t.kind === k), kind); await p.waitForTimeout(1200);
    await p.evaluate(() => { const M = window.S88, was = M.liveNoteOn; window.downs = []; M.liveNoteOn = (t, n, v) => { window.downs.push(n); return was(t, n, v); }; });
    // along it, a view at a time: where each key in sight is drawn, and what the page finds there
    const found = {}, taps = [];
    for (let mid = low + 2; mid <= high + 4; mid += phone ? 5 : 12) {
      await p.evaluate(([kind, n, wide]) => { const P = S88Table.page, q = P.stand.look(kind).spot('key', n); P.stand.close(0, 'keys', kind === 'marimba' ? q[0] : q[2], wide); const r = P.room; if (r.state.goal) { r.state.view = { ...r.state.view, ...r.state.goal }; r.state.goal = null; } }, [kind, Math.min(high, mid), phone ? 22 : 46]); await p.waitForTimeout(350);
      const seen = await p.evaluate(([kind, low, high]) => {
        const P = S88Table.page, c = document.querySelector('.tb canvas'), r = c.getBoundingClientRect(), out = [];
        for (let n = low; n <= high; ++n) { const q = P.room.at(P.stand.spot(0, P.stand.look(kind).spot('key', n))); if (q[0] < 4 || q[1] < 4 || q[0] > r.width - 4 || q[1] > r.height - 4 || document.elementFromPoint(r.left + q[0], r.top + q[1]) !== c) continue; const t = P.stand.touch(0, q[0], q[1]); out.push([n, t && t.is === 'key' ? t.key : null, r.left + q[0], r.top + q[1]]); }
        return out;
      }, [kind, low, high]);
      for (const [n, key] of seen) { assert.equal(key, n, `${kind} ${width}: at ${n} is ${key}`); found[n] = true; }
      const near = seen.sort((a, b) => Math.abs(a[0] - mid) - Math.abs(b[0] - mid))[0]; if (!near) continue;
      const at = await p.at(near[2], near[3]); if (phone) await page.touchscreen.tap(...at); else await page.mouse.click(...at); await p.waitForTimeout(80); taps.push(near[0]);
    }
    const missed = []; for (let n = low; n <= high; ++n) if (!found[n]) missed.push(n); assert.deepEqual(missed, [], `${kind} ${width}: not in sight anywhere`);
    assert.deepEqual(await p.evaluate(() => window.downs), taps, `${kind} ${width}: what was tapped sounds`); assert(taps.length > 2);
    // (one sweep of a finger, seen in three places only: all that lies between sounds, one after another)
    if (!phone) {
      const near = await p.evaluate(kind => { const P = S88Table.page, L = P.stand.look(kind), r = document.querySelector('.tb canvas').getBoundingClientRect(), v = P.room, q = L.spot('key', 62); P.stand.close(0, 'keys', kind === 'marimba' ? q[0] : q[2], 46); if (v.state.goal) { v.state.view = { ...v.state.view, ...v.state.goal }; v.state.goal = null; } window.downs = []; return [r.left, r.top]; }, kind); await p.waitForTimeout(350);
      const sweep = await p.evaluate(([kind, x, y]) => [57, 60, 67].map(k => { const P = S88Table.page, q = P.room.at(P.stand.spot(0, P.stand.look(kind).spot('key', k))); return [x + q[0], y + q[1]]; }), [kind, ...near]), spots = [];
      for (const q of sweep) spots.push(await p.at(...q)); await page.mouse.move(...spots[0]); await page.mouse.down(); await page.mouse.move(...spots[1]); await page.mouse.move(...spots[2]); await page.mouse.up(); await p.waitForTimeout(150);
      const heard = await p.evaluate(() => window.downs), white = n => ![1, 3, 6, 8, 10].includes(n % 12); assert.deepEqual(heard.filter(white), [57, 59, 60, 62, 64, 65, 67], `${kind}: a sweep plays ` + heard); }
    await page.close(); console.log(`ok   ${kind} ${width}: ${high - low + 1} found, ${taps.length} tapped`);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
