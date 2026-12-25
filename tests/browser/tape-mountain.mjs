// The Tape Mountain (ui/tape-mountain.js, ui/tape-hill.js), on a real engine in its lab: a mountain set out and a chord
// put on its tape; the picture drawn, the summit small and far; a loudspeaker carried by hand to a microphone until it howls, and
// away; a head slid, one step of undo each; by keyboard; what was left is in the open song; and at a phone's size.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=metal', '--enable-gpu'] }), errors = [];
const open = async o => { const p = await room(b, 'lab:tape-mountain', { errors, viewport: { width: 1440, height: 900 }, ...o }); await p.locator('.tm-room').waitFor({ timeout: 60000 }); return p; };
const T = (p, f, a) => p.evaluate(([f, a]) => { const w = window.S88TapeMountain.page().w; return new Function('w', 'a', 'return (' + f + ')(w, a)')(w, a); }, [String(f), a]);
const now = p => T(p, w => { const n = { ...w.S88App.tapeNow() }; delete n.tape; return n; }), table = p => T(p, w => JSON.parse(JSON.stringify(w.S88.song.tapeTable || null))), settle = p => p.waitForTimeout(150);
const where = (p, id) => p.place(id => { const c = document.querySelector('.tm-room').getBoundingClientRect(), q = window.S88TapeMountain.page().room.where(id); return [c.left + q[0], c.top + q[1], q[2]]; }, id);
/** a place on the ground in the window */
const ground = (p, x, y) => p.place(([x, y]) => { const R = window.S88TapeMountain.page().room, c = document.querySelector('.tm-room').getBoundingClientRect(); let best = null, d = 1e9; for (let v = 2; v < c.height; v += 1) for (let u = 2; u < c.width; u += 9) { const f = R.floor(u, v, 48), e = f && Math.hypot(f[0] - x, f[1] - y); if (f && e < d) { d = e; best = [c.left + u, c.top + v]; } } return best; }, [x, y]);
const drag = async (p, a, z) => { await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move((a[0] + z[0]) / 2, (a[1] + z[1]) / 2, { steps: 6 }); await p.mouse.move(z[0], z[1], { steps: 6 }); await p.mouse.up(); await settle(p); };
const inside = async (p, why) => { assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), why + ': the page fits'); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.tm-set')].flatMap(c => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('button, .pl-knob, .pl-knob b, .pc-sl, .pl-seg')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.left < r.left + 3 || q.right > r.right - 3 || q.bottom > r.bottom - 1); }).map(e => e.textContent.slice(0, 20)); })), [], why + ': inside'); };
const undo = async p => { await p.keyboard.press('ControlOrMeta+z'); await settle(p); }, still = p => p.waitForFunction(() => { const r = window.S88TapeMountain.page().room.state; return r.shown && !r.goal; });
try {
  let p = await open(); assert.equal(await table(p), null); assert.equal(await p.locator('.tm-card').count(), 4); await p.locator('[data-k="use.HOWL"]').click(); await settle(p); assert.equal((await table(p)).name, 'HOWL');
  await p.locator('[data-k=chord]').click(); await p.waitForFunction(() => window.S88TapeMountain.page().w.S88App.tapeNow().state === 'PLAY', null, { timeout: 90000 }); await still(p); await p.waitForTimeout(600);
  const a = await now(p); await p.waitForTimeout(800); const z = await now(p); assert(z.laps > a.laps, 'it goes round'); assert(z.speakers[0] > 0.01 && z.mics[0] > 0.005, 'heard in the air: ' + z.speakers + ' ' + z.mics); assert.equal(await p.evaluate(() => window.S88TapeMountain.page().room.gl.getError()), 0);
  const near = await where(p, 'h0'), top = await where(p, 't3'); assert(top[2] > near[2] * 3 && top[1] < near[1] - 100, 'the summit is far, and up: ' + top + ' / ' + near);
  // the loudspeaker carried away by hand, and up to the microphone
  const t0 = await table(p); await drag(p, await where(p, 's0'), await ground(p, -330, 185)); let t = await table(p); assert(Math.hypot(t.air.speakers[0].x + 330, t.air.speakers[0].y - 185) < 40, 'carried: ' + JSON.stringify(t.air.speakers[0])); assert.equal(await p.locator('[data-k="pick.s0"]').getAttribute('aria-pressed'), 'true'); await undo(p); assert.deepEqual((await table(p)).air, t0.air, 'one step');
  await T(p, w => w.S88C.exec('tapeAir.speakerMove', { k: 0, x: -480, y: 185 })); await p.waitForTimeout(3000); const far = (await now(p)).mics[0]; await T(p, w => { w.S88C.exec('tapeAir.speakerMove', { k: 0, x: -40, y: 185 }); w.S88C.exec('tapeAir.amp', { value: 100 }); }); await p.waitForTimeout(4000); const howl = (await now(p)).mics[0]; assert(howl > far * 3 && howl <= 1, 'near, it howls: ' + far + ' / ' + howl);
  await T(p, w => { w.S88C.exec('tapeAir.amp', { value: 0 }); w.S88C.exec('tapeAir.speakerMove', { k: 0, x: -330, y: 60 }); }); await settle(p);
  const h0 = (await table(p)).heads[1].at, h = await where(p, 'h1'); await drag(p, h, [h[0] + 60, h[1]]); t = await table(p); assert(t.heads[1].at > h0, 'the head slid'); await undo(p); assert.equal((await table(p)).heads[1].at, h0);
  // by keyboard: chosen, moved, turned, taken away and put back; the view gone to it and out again
  await p.locator('[data-k="pick.s0"]').click(); await p.locator('.tm-room').focus(); const s0 = (await table(p)).air.speakers[0]; await p.keyboard.press('ArrowRight'); await p.keyboard.press(']'); await settle(p); t = await table(p); assert(t.air.speakers[0].x > s0.x); assert.notEqual(t.air.speakers[0].turn, s0.turn);
  await p.keyboard.press('Enter'); await still(p); assert((await where(p, 's0'))[2] < 400, 'gone to'); await p.keyboard.press('0'); await still(p); await p.keyboard.press('Delete'); await settle(p); assert.equal((await table(p)).air.speakers.length, 0); await undo(p); assert.equal((await table(p)).air.speakers.length, 1);
  await p.locator('[data-k=add]').click(); await p.getByRole('menuitem', { name: 'Microphone' }).or(p.locator('.pl-pop button', { hasText: 'Microphone' })).first().click(); await settle(p); assert.equal((await table(p)).air.mics.length, 2);
  for (const e of ['tape', 'hill', 'h1', 's0', 'm1']) { await p.locator(`[data-k="pick.${e}"]`).click(); await settle(p); await inside(p, e); } assert.deepEqual(await T(p, w => w.S88C.argErrors), []);
  await p.out(); await p.page.waitForFunction(() => window.S88.song.tapeTable?.tape?.media > 0, null, { timeout: 60000 }); assert.deepEqual(await p.page.evaluate(() => { const t = window.S88.song.tapeTable; return [t.name, !!t.hill, t.air.mics.length]; }), ['HOWL', true, 2]); await p.close();

  p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); await inside(p, 'the cards'); await p.locator('[data-k="use.MOUNTAIN"]').click(); await settle(p);
  for (const e of ['tape', 'hill', 's1', 'm0', 'h0']) { await p.locator(`[data-k="pick.${e}"]`).click(); await settle(p); await inside(p, 'a phone, ' + e); } assert.equal(await p.evaluate(() => window.S88TapeMountain.page().room.state.rings.length), 0, 'nothing moves that need not');
  // with no WebGL 2 there is no picture, and the rest works: a mountain (or a table) is chosen, and what is on it is there to set
  for (const [id, card, pick] of [['lab:tape-mountain', 'use.HOWL', '.tm-picks button'], ['lab:tape-table', 'use.PENDULUM', '[data-k^="pick."]']]) {
    const page = await b.newPage({ viewport: { width: 1300, height: 800 } }); await page.addInitScript(() => { const was = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === 'webgl2' ? null : was.call(this, k, ...a); }; });
    p = await room(b, id, { errors, page }); await p.locator(`[data-k="${card}"]`).click({ timeout: 30000 }); await p.locator(pick).first().waitFor(); assert.ok(await p.locator(pick).count() > 2, id); await p.locator(pick).nth(2).click(); await settle(p); await page.close();
  }
  assert.deepEqual(errors, []); console.log('the Tape Mountain: every check passed');
} finally { await b.close(); }
