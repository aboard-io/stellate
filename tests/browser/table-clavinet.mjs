// The clavinet on the Table by hand: a key held and drawn along, a string plucked and stopped, a switch, the mute. At both sizes.
//   SHOTS=folder WIDTH=390 node tests/browser/run.mjs table-clavinet     (either may be left out)
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root, site } from './site.mjs';
import { held, whole } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [], ID = 'lab:table'; await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  for (const [width, height] of [[1440, 900], [390, 844]].filter(q => !process.env.WIDTH || q[0] === +process.env.WIDTH)) {
    const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone }); page.on('pageerror', e => errors.push(String(e.stack || e.message).slice(0, 400)));
    await page.goto(site + '#' + ID + '/in@clavinet-funk'); await whole(page); const p = held(page, ID); await p.ready(); const rest = (ms = 400) => p.waitForTimeout(ms), shot = name => p.screenshot({ path: join(shots, `clavinet-${name}-${width}.png`) });
    await p.waitForFunction(() => S88App.tabletop()?.things.some(t => t.kind === 'clavinet')); await rest(1500); await shot('desk');
    /** a key, on the page */
    const at = (what, k) => p.place(([what, k]) => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), P = S88Table.page, q = P.room.at(P.stand.spot(0, P.stand.look('clavinet').spot(what, k))); return [r.left + q[0], r.top + q[1]]; }, [what, k]);
    const until = (k, bit, on) => p.waitForFunction(([k, bit, on]) => !!((S88.status?.tabletop?.more?.[1 + k - 29] || 0) & bit) === on, [k, bit, on], { timeout: 8000 });
    // as near as a hand goes: the middle of the keys, and a white key there is wide enough for a finger
    const near = step => p.evaluate(([step, wide]) => { // (what is where is known after a picture is drawn)
      const P = S88Table.page, r = P.room, L = P.stand.look('clavinet'), xy = k => r.at(P.stand.spot(0, L.spot('key', k))), a = xy(60), b = xy(62), w = Math.abs(b[0] - a[0]), v = r.state.view;
      if (step === 'zoom') { if (w >= wide) return false; r.zoom(a[0], a[1], Math.min(1.4, wide * 1.04 / w)); r.state.view = { ...r.state.goal }; r.state.goal = null; return true; }
      const m = r.floor(r.state.w / 2, r.state.h * 0.66), f = r.floor(a[0], a[1]); r.state.view = { ...v, x: v.x + f[0] - m[0], y: v.y + f[1] - m[1] }; return true;
    }, [step, phone ? 38 : 46]);
    for (let i = 0; i < 12 && await near('zoom'); ++i) await rest(250); await near('middle'); await rest(700);
    const wide = (await at('key', 62))[0] - (await at('key', 60))[0]; assert(wide >= 34, `a white key is ${wide.toFixed(1)} px wide`); await shot('near');
    // ---- a key: down while it is held, up as it is let go; drawn along, the next ones
    const c = await at('key', 60); await p.mouse.move(...c); await p.mouse.down(); await p.waitForFunction(() => { const b = S88.status?.tabletop?.more?.[1 + 60 - 29] || 0; return (b & 64) && (b & 63); }, null, { timeout: 8000 }); await rest(150); await shot('key'); const d = await at('key', 62); await p.mouse.move(...d, { steps: 4 }); await until(62, 64, true); await until(60, 64, false); await p.mouse.up(); await until(62, 64, false);
    // ---- the mute stands at the edge of the picture, and a second finger slides it while the first holds a key. One undo
    if (phone) {
      const mute = () => p.evaluate(() => S88App.tabletop().things[0].set.MUTE || 0), was = await mute(), b = await p.locator('.tb-pin').boundingBox(), k = await at('key', 64), cdp = await page.context().newCDPSession(page), touch = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) }), x = b.x + b.width / 2, low = b.y + b.height - 24;
      assert(b && b.width >= 44, 'the mute is at the edge'); await touch('touchStart', [k]); await until(64, 64, true); await touch('touchStart', [k, [x, low]]); await touch('touchMove', [k, [x, low - 40]]); await touch('touchMove', [k, [x, low - 90]]); await rest(300); assert(await mute() > was + 20, 'slid in: ' + await mute()); await until(64, 64, true); await shot('playing'); await touch('touchEnd', []); await until(64, 64, false); await p.evaluate(() => S88Doc.undo()); assert.equal(await mute(), was, 'one undo');
    }
    // ---- a string: plucked, and stopped by a finger that stays
    const found = await p.place(() => { // (one that is on the picture, and clear of the buttons over it)
      const c = document.querySelector('.tb canvas'), r = c.getBoundingClientRect(), P = S88Table.page, L = P.stand.look('clavinet');
      for (const k of [60, 58, 62, 64, 56, 66]) for (const a of [12, 20, 30, 45, 60]) { const o = L.on(k, L.long(k) * a / 100), q = P.room.at(P.stand.spot(0, [o[0], L.LEGS + 8.5, o[1]])), t = P.stand.touch(0, q[0], q[1]); if (t?.is === 'string' && t.key === k && document.elementFromPoint(r.left + q[0], r.top + q[1]) === c) return [r.left + q[0], r.top + q[1], k]; }
      return [0, 0, 0];
    }), s = found.slice(0, 2), k = found[2]; assert(k, 'a string is under a finger');
    await p.evaluate(() => { const was = S88.call; window.hands = []; S88.call = (n, ...a) => { if (n === 'tabletopHand') window.hands.push(a); return was.call(S88, n, ...a); }; });
    await p.mouse.move(...s); await p.mouse.down(); await rest(40); await p.mouse.up(); await rest(200); const plucks = await p.evaluate(() => window.hands.length); assert(plucks >= 1, 'plucked');
    await p.mouse.down(); await until(k, 128, true); await shot('finger'); await p.mouse.up(); await until(k, 128, false);
    // ---- the song plays it, and its keys move
    await p.evaluate(() => S88.play()); await p.waitForFunction(() => Array.from(S88.status?.tabletop?.more || []).slice(1).some(b => b & 64)); await rest(300); await shot('plays'); assert((await p.evaluate(() => S88.status.tabletop.things[0][0])) > 0.001, 'it sounds'); await p.evaluate(() => S88.stop());
    await page.close(); console.log(`ok   ${width}: a white key ${wide.toFixed(0)} px`);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
