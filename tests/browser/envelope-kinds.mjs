// The kind of an envelope is on its line and is chosen in its window; there its points are moved, bent, added, taken away, waited at
// and gone round, by mouse, finger, keys and menu. Each reaches the engine's song, and one drag is one Undo.
//   node tests/browser/run.mjs envelope-kinds
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const b = await chromium.launch(), errors = [];
const open = async phone => {
  const p = await b.newPage(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(home('#song')); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(() => window.S88Surface.visit('t3.sound', 0)); await p.waitForSelector('[data-k^="envkind:3."]');
  return p;
};
const settle = p => p.waitForTimeout(90), env = (p, k = 0) => p.evaluate(k => { const s = window.S88.song.tracks[3].patch; return JSON.parse(JSON.stringify(k === 'menv' ? s.menv : s.ops[k].env)); }, k);
const kindNow = (p, k) => p.evaluate(k => window.S88D.envKind(JSON.parse(window.S88.songForEngine()).tracks[3].patch.ops[k || 0].env), k);
const undo = p => p.evaluate(() => window.S88C.exec('edit.undo'));
const cut = p => p.evaluate(() => [...document.querySelectorAll('.sb-tile b, .sb-tile small, .sb-tile, .en-places b, .en-acts button, .sb-side .rg b, .sb-side .rg output, .sb-side select')].filter(e => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || r.right > innerWidth + 1 || r.left < -1; }).map(e => e.textContent));
const point = (p, i) => p.locator(`.sb-big [data-point="${i}"]`);
const drag = async (p, i, dx, dy) => { const r = await point(p, i).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); for (let n = 1; n <= 5; ++n) await p.mouse.move(x + dx * n / 5, y + dy * n / 5); await p.mouse.up(); await settle(p); };

for (const phone of [false, true]) {
  const p = await open(phone), press = s => (phone ? p.tap(s) : p.click(s)), was = await env(p);
  await press('[data-k^="envkind:3."]'); assert.equal(await p.locator('.sb [data-k^="envelopekind:"]').count(), 6);
  for (const kind of ['AD', 'DAHDSR', 'CURVE', 'LOOP', 'DRAWN']) {
    await press(`[data-k="envelopekind:${kind}"]`); await settle(p); assert.equal(await kindNow(p), kind, 'the engine is sent it');
    assert.equal(await p.getAttribute(`[data-k="envelopekind:${kind}"]`, 'aria-checked'), 'true'); assert.deepEqual(await cut(p), [], 'nothing is cut: ' + kind);
    assert.equal((await p.textContent('[data-k^="envkind:3."]')).trim(), (await p.textContent(`[data-k="envelopekind:${kind}"] b`)).trim(), 'the line says it');
  }
  await press('[data-k="envelopekind:ADSR"]'); await settle(p); assert.deepEqual(await env(p), was, 'back to what it was left with');
  // a drawn one: its points
  await press('[data-k="envelopekind:DRAWN"]'); await settle(p); let e = await env(p); const n = e.pts.length;
  await press('.sb [data-k="env.add"]'); await settle(p); e = await env(p); assert.equal(e.pts.length, n + 1, 'a point more'); assert.equal(e.sus, 3, 'where it waits goes along');
  await press('.sb [data-k="env.remove"]'); await settle(p); assert.equal((await env(p)).pts.length, n);
  await press('.sb [data-k="env.ls"]'); await settle(p); assert.equal((await env(p)).loop, 'REPEAT'); assert.equal(await kindNow(p), 'LOOP');
  await press('.sb [data-k="env.beats"]'); await settle(p); e = await env(p); assert.equal(e.beats, 1);
  assert.ok(await p.evaluate(() => { const s = window.S88.song, a = s.tracks[3].patch.ops[0].env.pts[1][0], q = JSON.parse(window.S88.songForEngine()).tracks[3].patch.ops[0].env.pts[1][0]; return Math.abs(q - a * 60 / s.bpm) < 0.01; }), 'beats go to the engine as ms');
  await press('[data-k="envelopestart:bounce"]'); await settle(p); assert.equal((await env(p)).pts.length, 6); assert.equal((await env(p)).beats, undefined);
  // its words do not run into each other, and no ring lies on a point
  assert.deepEqual(await p.evaluate(() => { const l = [...document.querySelectorAll('.sb-big s')].filter(x => x.dataset.n).map(x => x.getBoundingClientRect().left).sort((a, b) => a - b); return l.filter((x, i) => i && x - l[i - 1] < 48); }), [], 'the times stand apart');
  assert.equal(await p.evaluate(() => { const at = q => [...document.querySelectorAll('.sb-big ' + q)].map(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); return at('i.bend').some(a => at('i:not(.bend)').some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < 15)); }), false, 'a ring keeps clear of the points');
  if (phone) { // a finger that rests on a point asks for its menu
    const r = await point(p, 2).boundingBox(), c = await p.context().newCDPSession(p), at = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await p.waitForTimeout(700); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await settle(p);
    assert.equal(await p.locator('.pl-pop').count(), 1, 'its menu'); await p.close(); continue;
  }
  // ---- by mouse and keys
  await press('[data-k="envplace.op1"]'); await settle(p); const other = await env(p, 0);
  await press('[data-k="envelopestart:swell"]'); await settle(p); assert.deepEqual(await env(p, 0), other, 'one layer alone');
  e = await env(p, 1); await drag(p, 1, 0, 40); let now = await env(p, 1); assert.ok(now.pts[1][1] < e.pts[1][1] - 5, 'a point is dragged down'); await undo(p); await settle(p); assert.deepEqual(await env(p, 1), e, 'one drag is one step');
  await drag(p, 0, -60, 0); now = await env(p, 1); assert.ok(now.pts[0][0] < e.pts[0][0] && now.pts[0][1] === 100); assert.equal(now.pts[0][0] + now.pts[1][0], e.pts[0][0] + e.pts[1][0], 'the next point stays');
  await drag(p, 'bend0', 0, -30); assert.ok((await env(p, 1)).pts[0][2] > now.pts[0][2], 'a line is bent');
  await point(p, 0).focus(); now = await env(p, 1); await p.keyboard.press('ArrowDown'); await settle(p); assert.equal((await env(p, 1)).pts[0][1], now.pts[0][1] - 1);
  await p.keyboard.press('Delete'); await settle(p); assert.equal((await env(p, 1)).pts.length, now.pts.length - 1, 'taken away by key');
  { const r = await p.locator('.sb-big .rg-shape').boundingBox(), c = (await env(p, 1)).pts.length; await p.mouse.dblclick(r.x + 30, r.y + 30); await settle(p); assert.equal((await env(p, 1)).pts.length, c + 1, 'a double click puts a point there'); }
  await point(p, 1).click({ button: 'right' }); await p.getByRole('menuitem', { name: 'Loop to here' }).click(); await settle(p); now = await env(p, 1); assert.deepEqual([now.loop, now.ls, now.le], ['REPEAT', 0, 1], 'from its menu');
  await p.selectOption('.sb [data-k="env.loop"]', { index: 2 }); await settle(p); assert.equal((await env(p, 1)).loop, 'ALTERNATE');
  await press('[data-k="envplace.menv"]'); await settle(p); await press('[data-k="envelopekind:AD"]'); await settle(p); assert.equal(await p.evaluate(() => window.S88D.envKind(window.S88.song.tracks[3].patch.menv)), 'AD', 'the free one too');
  await p.keyboard.press('Escape'); assert.equal(await p.locator('.sb').count(), 0);
  // a drum
  await p.evaluate(() => { window.S88Daw.ui.pad = 1; window.S88Surface.visit('t0.sound', 0); }); await press('[data-k^="envkind:0.1"]'); await press('[data-k="envelopekind:LOOP"]'); await settle(p);
  assert.deepEqual(await p.evaluate(() => [1, 0].map(i => window.S88D.envKind(window.S88.song.tracks[0].kit[i].ops[0].env))), ['LOOP', 'ADSR']);
  await p.close();
}
assert.deepEqual(errors, []);
await b.close();
console.log('envelope kinds: every kind, its points, bends and loops, wide and on a phone');
