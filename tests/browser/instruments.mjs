// THE INSTRUMENTS on the Table by hand (ui/table/grip-hand.js): what is blue on them is drawn, tapped, hit and carried. At both sizes.
//   SHOTS=folder ONLY=trombone WIDTH=390 node tests/browser/run.mjs instruments.mjs     (each of the three may be left out)
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root, site } from './site.mjs';
import { held, whole } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [], ID = 'lab:table';
// each: its table; its kind; what is drawn; a choice; where it is hit (or null); something done to it
const ALL = [['trombone-water', 'trombone', 'SLIDE', 'MUTE', true, ['marble', 12, 50]],
  ['clavinet-funk', 'clavinet', 'MUTE', 'OTHER', true, null],
  ['clarinet-water', 'clarinet', 'WATER', 'PARTS', true, ['marble', 8, 50, 25]],
  ['saxophone-snare', 'saxophone', 'WATER', 'PARTS', true, ['hole', 8, 30]],
  ['cello-saw', 'cello', 'PLACE', 'BOW', true, ['pencil', 10, 40]],
  ['guitar-screw', 'guitar', 'PLACE', 'CAPO', true, ['screw', 2, 40]],
  ['snare-coins', 'snare', 'PLACE', null, true, ['coin', 10, 40, 30]],
  ['marimba-clay', 'marimba', 'PLACE', null, true, ['clay', 30, 30]]], only = process.env.ONLY;
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  for (const [preset, kind, drawn, choice, hit, done] of ALL.filter(q => !only || q[1] === only)) for (const [width, height] of [[1440, 900], [390, 844]].filter(q => !process.env.WIDTH || q[0] === +process.env.WIDTH)) {
    const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone }); page.on('pageerror', e => errors.push(kind + ' ' + String(e.stack || e.message).slice(0, 400)));
    await page.goto(site + '#' + ID + '/in@' + preset); await whole(page); const p = held(page, ID); await p.ready();
    const shot = name => p.screenshot({ path: join(shots, `${kind}-${name}-${width}.png`) }), rest = (ms = 500) => p.waitForTimeout(ms), undo = () => p.evaluate(() => S88Doc.undo()), still = async () => { await rest(400); await p.waitForFunction(() => !S88Table.page.room.state.goal); await rest(200); };
    await p.waitForFunction(k => S88App.tabletop()?.things.some(t => t.kind === k), kind); await rest(2000); await shot('first'); await p.evaluate(() => S88Table.page.room.all(true)); await still(); // (one that stands alone is opened near: tests/browser/near.mjs)
    const slot = await p.evaluate(k => S88App.tabletop().things.find(t => t.kind === k).slot, kind), it = () => p.evaluate(s => JSON.parse(JSON.stringify(S88App.tabletop().things.find(t => t.slot === s))), slot);
    // a crowd of blue things under one fingertip: a tap goes closer, and nothing is changed by it
    if (phone) {
      const crowd = () => p.place(([k]) => { const c = document.querySelector('.tb canvas').getBoundingClientRect(), g = S88Table.page.stand.grips(k).filter(q => q.dial), d = (a, b) => Math.hypot(a.xy[0] - b.xy[0], a.xy[1] - b.xy[1]); let one = g[0], least = 1e9; for (const a of g) for (const b of g) if (a !== b && d(a, b) < least) { least = d(a, b); one = a; } return [c.left + one.xy[0], c.top + one.xy[1], c.left + one.xy[0] + least, c.top + one.xy[1]]; }, [slot]);
      const a = await crowd(), had = JSON.stringify(await it()); if (a[2] - a[0] < 40) { await page.touchscreen.tap(a[0], a[1]); await still(); const b = await crowd(); assert(b[2] - b[0] >= 44, `${kind}: ${Math.round(a[2] - a[0])} px apart, then ${Math.round(b[2] - b[0])}`); assert.equal(JSON.stringify(await it()), had, 'going closer changes nothing'); await shot('closer'); await p.evaluate(() => S88Table.page.room.all()); await still(); }
    }
    // two fingers that pinch, the first of them on what is hit: closer, nothing done to it, and nothing left held
    if (phone && hit) {
      const c = await p.place(([k]) => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), g = S88Table.page.stand.grips(k), q = g.find(x => x.part != null), free = [[0, 70], [0, -70], [70, 0], [-70, 0], [60, 60], [-60, 60]].find(d => g.every(x => Math.hypot(x.xy[0] - q.xy[0] - d[0], x.xy[1] - q.xy[1] - d[1]) > 34) && !S88Table.page.stand.touch(k, q.xy[0] + d[0], q.xy[1] + d[1])); return free && [r.left + q.xy[0], r.top + q.xy[1], ...free]; }, [slot]);
      if (c) {
        const far = () => p.evaluate(() => S88Table.page.room.state.view.d), had = JSON.stringify(await it()), d = await far(), cdp = await page.context().newCDPSession(page), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }), b = [c[0] + c[2], c[1] + c[3]];
        const keys = await p.evaluate(k => !!S88TableStand.LOOKS[k].touch, kind); if (!keys) await T('touchStart', [[c[0], c[1]]]); await T('touchStart', [[c[0], c[1]], b]); for (let i = 1; i < 5; ++i) await T('touchMove', [[c[0], c[1]], [b[0] + c[2] * i / 5, b[1] + c[3] * i / 5]]); await T('touchEnd', []); await rest(300);
        if (!keys) assert(await far() < d * 0.8, `${kind}: a pinch goes closer`); // (on keys, two fingers are a chord)
        assert.equal(await p.evaluate(() => (S88.status?.tabletop?.more || []).some(v => v & 64)), false, `${kind}: a key is left down`); assert.equal(JSON.stringify(await it()), had); assert.equal(await p.evaluate(() => S88Plain.dragging), false); await p.evaluate(() => S88Table.page.room.all()); await still();
      }
    }
    // near enough for a finger: the grips are on the picture, and apart
    for (let i = 0; i < 4; ++i) { const more = await p.evaluate(s => { const P = S88Table.page, r = P.room, g = P.stand.grips(s), m = [0, 1].map(k => g.reduce((q, x) => q + x.xy[k], 0) / g.length), w = Math.max(...g.map(x => Math.abs(x.xy[0] - m[0]) * 2.6 / r.state.w), ...g.map(x => Math.abs(x.xy[1] - m[1]) * 2.6 / r.state.h)), gap = Math.min(...g.filter(q => q.lies == null).flatMap((a, i, l) => l.slice(i + 1).map(b => Math.hypot(a.xy[0] - b.xy[0], a.xy[1] - b.xy[1])))); if (w > 0.8 || (w > 0.3 && gap > 36)) return false; r.zoom(m[0], m[1], Math.min(1.5, 0.95 / w)); r.state.view = { ...r.state.goal }; r.state.goal = null; return true; }, slot); if (!more) break; await rest(350); }
    for (let i = 0; i < 6 && !await p.evaluate(([s, id]) => { const r = S88Table.page.room, q = S88Table.page.stand.grips(s).find(x => x.dial === id).xy, { w, h } = r.state; if (q[0] > 12 && q[1] > 56 && q[0] < w - 60 && q[1] < h - 12) return true; r.zoom(w / 2, h / 2, 0.85); r.state.view = { ...r.state.goal }; r.state.goal = null; return false; }, [slot, drawn]); ++i) await rest(350); // (and what is drawn next is on it)
    await rest(700); await shot('near');
    const grip = f => p.place(([s, what]) => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), g = S88Table.page.stand.grips(s).find(q => (what[0] === 'dial' ? q.dial === what[1] : what[0] === 'lies' ? q.lies === what[1] : q.part != null)); const to = g.to || (g.way && S88Table.page.stand.gripAt(s, g.way(what[2] ?? 80))); return [r.left + g.xy[0], r.top + g.xy[1], ...(to ? [to[0] - g.xy[0], to[1] - g.xy[1]] : [])]; }, [slot, f]).then(q => (q.length > 2 ? [q[0], q[1], q[0] + q[2], q[1] + q[3]] : q)); // (where it is, and where it can go)
    const drag = async (a, b) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 5 }); await p.mouse.move(...b, { steps: 5 }); await rest(120); await p.mouse.up(); await rest(300); };
    // ---- drawn, one undo
    const was = (await it()).set[drawn], d = await grip(['dial', drawn]), l = Math.hypot(d[2] - d[0], d[3] - d[1]) || 1, k = Math.min(1, 70 / l); await drag([d[0], d[1]], [d[0] + (d[2] - d[0]) * k, d[1] + (d[3] - d[1]) * k]);
    const now = (await it()).set[drawn]; assert(now > (was || 0) + 8, `${kind} ${drawn}: ${was} to ${now}`); await shot('drawn'); await undo(); assert.equal((await it()).set[drawn], was, 'one undo');
    if (choice) { const c = await grip(['dial', choice]), had = (await it()).set[choice] || 0; await p.mouse.click(c[0], c[1]); await rest(); assert.notEqual((await it()).set[choice] || 0, had, choice); await shot('choice'); await undo(); }
    // ---- hit: it rings, and the song is as it was
    if (hit) { const before = JSON.stringify(await it()), c = await grip(['part']); await p.evaluate(() => { const was = S88.call; window.hits = []; S88.call = (n, ...a) => { if (n === 'tabletopHand') window.hits.push(a); return was.call(S88, n, ...a); }; }); await p.mouse.move(c[0], c[1]); await p.mouse.down(); await rest(400); await p.mouse.up(); await rest(200); const hits = await p.evaluate(() => window.hits); assert.equal(hits.length, 1, 'hit once'); assert.equal(hits[0][3], 'HIT'); assert(hits[0][6] > 0.5, 'hard: ' + hits[0]); assert.equal(JSON.stringify(await it()), before); }
    // ---- done to it, carried, taken away
    if (done) {
      await p.evaluate(([s, [what, key, along]]) => S88C.exec('tabletop.lay', { slot: s, what, key, along }), [slot, done]); await rest(); const n = (await it()).lies.length - 1; assert.equal((await it()).lies[n][0], done[0]); await shot('done');
      const c = await grip(['lies', n, done[2] - (done[3] || 6)]); await drag([c[0], c[1]], [c[2], c[3]]); const at = (await it()).lies[n][2]; assert(Math.abs(at - done[2]) > 1, 'carried to ' + at); await undo(); await undo(); assert.equal(((await it()).lies || []).length, n);
    }
    await p.evaluate(() => S88.play()); await p.waitForFunction(s => S88.status.tabletop?.things?.[s]?.[0] > 0.001, slot, { timeout: 15000 }); /* (it sounds: not at one moment, which may lie between two notes) */ await rest(2600); await shot('plays'); await p.evaluate(() => S88.stop());
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await page.close(); console.log('ok   ' + kind + ' ' + width);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
