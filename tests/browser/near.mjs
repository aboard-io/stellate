// THE NEAR VIEW of a thing on the Table (page.json's `near`), and crowded grips that one finger magnifies, chooses from and draws. At both sizes.
//   SHOTS=folder ONLY=guitar WIDTH=390 node tests/browser/run.mjs near.mjs     (each of the three may be left out)
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root, site } from './site.mjs';
import { held, whole } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [], ID = 'lab:table', only = process.env.ONLY;
// each: its table, its kind, two that are crowded (or null), and its strings from the first to the last (or null)
const ALL = [['guitar-screw', 'guitar', ['PEG3', 'PEG2'], [40, 45, 50, 55, 59, 64]], ['cello-saw', 'cello', ['PEGC', 'PEGG'], [36, 43, 50, 57]]];
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const one = async (preset, kind, crowd, strings, width, height) => {
  const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone }); page.on('pageerror', e => errors.push(kind + ' ' + String(e.stack || e.message).slice(0, 400)));
  await page.goto(site + '#' + ID + '/in@' + preset); await whole(page); const p = held(page, ID); await p.ready();
  const still = async () => { await p.waitForTimeout(150); await p.waitForFunction(() => !S88Table.page.room.state.goal); await p.waitForTimeout(150); }, shot = name => p.screenshot({ path: join(shots, `${kind}-${name}-${width}.png`) });
  const far = () => p.evaluate(() => S88Table.page.room.state.view.d), title = () => p.locator('.tb-title').count(), canvas = f => p.place(([f, k]) => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), P = S88Table.page, s = S88App.tabletop().things.find(t => t.kind === k).slot, q = new Function('P', 's', 'r', 'return ' + f)(P, s, r); return [r.left + q[0], r.top + q[1]]; }, [f, kind]);
  // ---- alone, it is opened near: where it is touched is in the middle
  await p.waitForFunction(() => document.querySelector('.tb-title')); await still(); const near = await far(); await shot('near');
  const at = await p.evaluate(k => { const P = S88Table.page, t = S88App.tabletop().things.find(q => q.kind === k), xy = P.stand.gripAt(t.slot, S88Tabletop.kind(k).near.at), { w, h } = P.room.state; return [xy[0] / w, xy[1] / h]; }, kind);
  assert(Math.abs(at[0] - 0.5) < 0.12 && Math.abs(at[1] - 0.5) < 0.16, `${kind}: in the middle: ${at}`);
  // ---- what is framed stands over the things to throw, and the name of what sounds out of sight beside them
  const clear = await p.evaluate(k => {
    const P = S88Table.page, t = S88App.tabletop().things.find(q => q.kind === k), n = S88Tabletop.kind(k).near, c = document.querySelector('.tb canvas').getBoundingClientRect(), tray = document.querySelector('.tb-tray').getBoundingClientRect();
    return tray.top - c.top - P.stand.gripAt(t.slot, [n.at[0], n.at[1] - n.high / 2, n.at[2]])[1]; }, kind); if (phone) assert(clear > -8, `${kind}: ${clear} px between what is framed and what covers it`);
  const over = await p.evaluate(async () => { const P = S88Table.page, was = P.stand.loud; P.stand.loud = () => 1; await new Promise(ok => setTimeout(ok, 600)); P.room.state.view.d += 1e-4; await new Promise(ok => setTimeout(ok, 2500)); const box = e => e.getBoundingClientRect(), names = [...document.querySelectorAll('.tb-marks .edge span')].map(box), them = [...document.querySelectorAll('.tb-tray button')].map(box).filter(b => b.width); P.stand.loud = was; return [names.length, names.some(a => them.some(b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom))]; });
  assert(over[0] > 0 && !over[1], `${kind}: names over the buttons: ${over}`);
  // ---- its name goes back, two presses come here again, and a press outside goes back too
  await p.locator('.tb-title').click(); await still(); const all = await far(); assert(all > near * 1.8, `${kind}: ${near} and all of it ${all}`); assert.equal(await title(), 0);
  const [x, y] = await canvas('P.stand.gripAt(s, [P.stand.size(s)[0] * 0.12, P.stand.size(s)[2] * 0.24, 6])'); await page.mouse.dblclick(x, y); await still(); assert(Math.abs(await far() / near - 1) < 0.05, `${kind}: pressed twice, ${await far()}`); assert.equal(await title(), 1);
  const out = await p.place(([k]) => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), P = S88Table.page, s = S88App.tabletop().things.find(t => t.kind === k).slot; for (let y = 0.3; y < 0.75; y += 0.05) for (const x of [0.02, 0.06, 0.97, 0.93]) { const q = [r.width * x, r.height * y]; if (!P.stand.sees(s, ...q) && P.stand.grips(s).every(g => Math.hypot(g.xy[0] - q[0], g.xy[1] - q[1]) > 40)) return [r.left + q[0], r.top + q[1]]; } return null; }, [kind]);
  assert(out, kind + ': there is something beside it'); await p.waitForTimeout(400); await page.mouse.click(...out); await still(); assert(await far() > near * 1.8, `${kind}: a press outside goes back`); assert.equal(await title(), 0);
  // ---- crowded: one finger comes down on them, waits until they are apart, goes to the other, rests and draws
  if (crowd && phone) {
    const xy = id => canvas(`P.stand.grips(s).find(g => g.dial === '${id}').xy`), val = id => p.evaluate(([k, id]) => { const t = S88App.tabletop().things.find(q => q.kind === k); return S88Tabletop.value(t, id); }, [kind, id]), had = [await val(crowd[0]), await val(crowd[1])];
    const a = await xy(crowd[0]), b = await xy(crowd[1]), apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); assert(apart(a, b) < 40, `${kind}: ${apart(a, b)} px apart`);
    const cdp = await page.context().newCDPSession(page), T = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1], id: 1 }] : [] });
    // the finger's moves are made in the page, one after the other: a machine that draws this without a graphics card takes seconds over a picture, and a finger that rests has hold of what it rests on
    const finger = drag => p.evaluate(async ([k, [one, two], drag]) => {
      const P = S88Table.page, c = document.querySelector('.tb canvas'), r = c.getBoundingClientRect(), s = S88App.tabletop().things.find(t => t.kind === k).slot, xy = id => P.stand.grips(s).find(g => g.dial === id).xy, wait = ms => new Promise(ok => setTimeout(ok, ms)); c.setPointerCapture = () => {};
      const send = (type, q) => c.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: r.left + q[0], clientY: r.top + q[1] })), a = xy(one); send('pointerdown', a);
      if (!drag) { await wait(20); send('pointerup', a); return a; } let on = 0; while (P.room.state.goal) { send('pointermove', [a[0] + (on ^= 1) * 9, a[1]]); await wait(30); }
      const to = xy(two); for (let i = 1; i < 5; ++i) send('pointermove', [a[0] + (to[0] - a[0]) * i / 4, a[1] + (to[1] - a[1]) * i / 4]); await wait(1200); for (let i = 1; i < 6; ++i) send('pointermove', [to[0], to[1] + 12 * i]); send('pointerup', [to[0], to[1] + 60]); return to;
    }, [kind, crowd, drag]);
    // lifted at once: closer, and nothing done
    await finger(false); await still(); const c = await xy(crowd[0]), d = await xy(crowd[1]); await shot('crowd'); assert(apart(c, d) >= 44, `${kind}: then ${apart(c, d)}`); assert(apart(a, c) < 30, `${kind}: under the finger still: ${a} ${c}`); assert.deepEqual([await val(crowd[0]), await val(crowd[1])], had);
    await p.evaluate(() => S88Table.page.room.all()); await still(); await finger(true); await p.waitForTimeout(200); await shot('drawn');
    assert.equal(await val(crowd[0]), had[0], `${kind}: the one that was only passed`); assert(await val(crowd[1]) < had[1] - 5, `${kind}: ${crowd[1]} ${had[1]} to ${await val(crowd[1])}`);
    await p.evaluate(() => S88Doc.undo()); assert.equal(await val(crowd[1]), had[1], 'one undo');
  }
  // ---- strings: a tap plucks the one under it, and a finger drawn across plucks each as it passes, once
  if (strings) {
    await p.evaluate(k => { const P = S88Table.page; P.nearTo?.(S88App.tabletop().things.find(q => q.kind === k).slot); }, kind); await p.evaluate(k => S88Table.page.stand.goNear(S88App.tabletop().things.find(q => q.kind === k).slot), kind); await still();
    const hits = await p.evaluate(async ([k, keys]) => {
      const P = S88Table.page, c = document.querySelector('.tb canvas'), r = c.getBoundingClientRect(), s = S88App.tabletop().things.find(t => t.kind === k).slot, was = S88.call, out = []; c.setPointerCapture = () => {};
      S88.call = (n, ...a) => { if (n === 'tabletopHand') out.push([a[3], a[4], a[5], a[6]]); return was.call(S88, n, ...a); };
      const wait = ms => new Promise(ok => setTimeout(ok, ms)), send = (type, q) => c.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: r.left + q[0], clientY: r.top + q[1] }));
      const w = P.stand.wires(s), at = (q, f) => [q.xy[0] + (q.to[0] - q.xy[0]) * f, q.xy[1] + (q.to[1] - q.xy[1]) * f], f = 0.72, one = w.find(q => q.key === keys[1]); send('pointerdown', at(one, f)); await wait(60); send('pointerup', at(one, f)); await wait(500); const tapped = out.splice(0);
      const a = at(w[0], f), b = at(w[w.length - 1], f), d = [b[0] - a[0], b[1] - a[1]]; send('pointerdown', [a[0] - d[0] * 0.25, a[1]]); for (let i = 1; i <= 24; ++i) { send('pointermove', [a[0] + d[0] * (i / 16 - 0.25), a[1] + d[1] * (i / 16 - 0.25)]); await wait(12); } send('pointerup', [b[0] + d[0] * 0.25, b[1]]); await wait(100); S88.call = was; return { tapped, drawn: out };
    }, [kind, strings]);
    assert.deepEqual(hits.tapped.map(q => q.slice(0, 2)), [['PLUCK', strings[1]]], kind + ': a tap ' + JSON.stringify(hits.tapped)); assert.deepEqual(hits.drawn.map(q => q[1]), strings, kind + ': drawn across ' + JSON.stringify(hits.drawn)); assert(hits.drawn.every(q => Math.abs(q[2] - 0.72) < 0.08), JSON.stringify(hits.drawn));
  }
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await page.close(); console.log('ok   ' + kind + ' ' + width);
};
try {
  await Promise.all(ALL.filter(q => !only || q[1] === only).flatMap(q => [[1440, 900], [390, 844]].filter(w => !process.env.WIDTH || w[0] === +process.env.WIDTH).map(w => one(...q, ...w))));
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
