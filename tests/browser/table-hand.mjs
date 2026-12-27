// THE HAND ON THE TABLE (docs/ROOM-PLAN.md, "Testing through the graph", 7): five gestures on six sorts of place, with a mouse at 1440 px and with
// fingers at 390. What is asked is only which commands a gesture runs, that it is one Undo, and that the view goes when nothing is done to a thing.
// What those commands then do is the graph's business (tools/room-proof.mjs).
//   WIDTH=390 PLACE=knob SHOTS=folder node tests/browser/run.mjs table-hand
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [], wrong = [], table = [];
await mkdir(shots, { recursive: true });
const launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
// what each should run. '' is no command at all; view: the picture itself must go
const VIEW = { runs: [''], view: true }, WANT = {
  press: { floor: [''], foot: ['', 'tabletop.choose'], body: ['', 'tabletop.choose'], knob: ['', 'tabletop.choose'], string: ['tabletop.pluck'], cord: ['', 'tabletop.choose'] },
  drag: { floor: VIEW, foot: ['tabletop.place', 'tabletop.move'], body: ['tabletop.set'], knob: ['tabletop.set'], string: ['tabletop.pluck'], cord: ['tabletop.string'] },
  throw: { floor: ['tabletop.throw'], foot: ['tabletop.throw'], body: ['tabletop.throw'], knob: ['tabletop.throw'], string: ['tabletop.throw'], cord: ['tabletop.throw'] },
  turn: { floor: VIEW, foot: VIEW, body: VIEW, knob: VIEW, string: VIEW, cord: VIEW },
  pinch: { floor: VIEW, foot: VIEW, body: VIEW, knob: VIEW, string: VIEW, cord: VIEW },
}, SOUNDS = new Set(['tabletop.pluck', 'tabletop.hit']), PLACES = Object.keys(WANT.press); // (a pluck is heard and is not written into the song)

const one = async (width, places) => {
  const browser = await launch(); // (each its own: a browser draws all of its pages with one core)
  const phone = width === 390, p = await room(browser, 'lab:table', { errors, viewport: { width, height: phone ? 844 : 900 }, deviceScaleFactor: process.env.SHOTS ? 1 : 0.35, /* (the picture is not looked at, and it is drawn without a graphics card) */ hasTouch: phone }), { mouse, keyboard } = p.page, cdp = phone ? await p.page.context().newCDPSession(p.page) : null;
  const touch = (type, ...l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map((q, id) => ({ x: q[0], y: q[1], id })) }), wait = ms => p.page.waitForTimeout(ms), off = (a, x, y) => [a[0] + x, a[1] + y];
  await p.evaluate(() => {
    const run = (id, a) => { const why = S88C.whyNot?.(id, a); if (S88C.exec(id, a) === false) throw new Error(id + ': ' + why); };
    run('tabletop.use', { t: 0, preset: 'first' }); for (const t of [...S88App.tabletop().things]) if (!S88Tabletop.plain(t.kind)) run('tabletop.take', { slot: t.slot });
    run('tabletop.add', { kind: 'guitar', x: 0, y: 0 }); run('tabletop.add', { kind: 'fan', x: -170, y: 10 });
    const sent = window.sent = [], exec = S88C.exec; S88C.exec = function (id, a, ...more) { sent.push(id); return exec.call(this, id, a, ...more); };
  });
  await wait(3000);
  /** where each place is now, in the window */
  const find = place => p.place(place => {
    const s = S88App.tabletop(), { room: R, stand } = S88Table.page, r = document.querySelector('.tb canvas').getBoundingClientRect(), by = k => s.things.find(t => t.kind === k), put = a => a && [r.left + a[0], r.top + a[1]];
    const inside = a => a[0] > 24 && a[1] > 60 && a[0] < r.width - 24 && a[1] < r.height - 90, fan = by('fan'), guitar = by('guitar');
    if (place === 'string') { const grips = stand.grips(guitar.slot); for (const w of stand.wires(guitar.slot)) for (let f = 0.2; f < 0.9; f += 0.05) { const a = [0, 1].map(i => w.xy[i] * (1 - f) + w.to[i] * f); if (inside(a) && grips.every(g => Math.hypot(g.xy[0] - a[0], g.xy[1] - a[1]) > (g.part == null ? Math.max(24, g.r || 0) + 2 : 14))) return put(a); } return null; }
    if (place === 'knob') { const l = stand.grips(guitar.slot).filter(g => g.dial && !g.tap && inside(g.xy)); return put(l[0]?.xy); }
    if (place === 'cord') { for (let y = 70; y < r.height - 90; y += 5) for (let x = 30; x < r.width - 30; x += 9) if (stand.near(x, y, 5) >= 0 && !R.pick(x, y, 23) && !s.things.some(t => stand.grips(t.slot).some(g => Math.hypot(g.xy[0] - x, g.xy[1] - y) < 34))) return put([x, y]); return null; }
    const hit = (ok, xs, ys) => { for (const y of ys) for (const x of xs) if (inside([x, y]) && ok(x, y)) return put([x, y]); return null; }, m = R.middle('g' + fan.slot), foot = R.at([fan.x, 0, fan.y]), head = R.at([m[0], m[1] * 1.8, m[2]]);
    const free = (x, y) => !R.pick(x, y, 26) && stand.near(x, y, 26) < 0 && !s.things.some(t => stand.grips(t.slot).some(g => Math.hypot(g.xy[0] - x, g.xy[1] - y) < 40));
    const on = (x, y) => R.pick(x, y, 2)?.id === 'g' + fan.slot, xs = [0, -4, 4, -8, 8, -14, 14], h = foot[1] - head[1];
    if (place === 'foot') return hit(on, xs.map(d => foot[0] + d), [0.08, 0.14, 0.2, 0.02, 0.26].map(f => foot[1] - h * f));
    if (place === 'body') return hit(on, xs.map(d => foot[0] + d), [0.6, 0.7, 0.55, 0.8, 0.5].map(f => foot[1] - h * f));
    return hit(free, Array.from({ length: 12 }, (_, i) => r.width * (0.12 + i * 0.07)), Array.from({ length: 10 }, (_, i) => r.height * (0.8 - i * 0.06)));
  }, place);
  let rests = null; // (a knob thinner than a finger comes closer first, and is held once the finger has rested on it: ui/table/grip-hand.js)
  const path = async (...at) => { if (cdp) await touch('touchStart', at[0]); else { await mouse.move(...at[0]); await mouse.down(); } if (rests) { await rests(); await wait(900); } for (let i = 1; i < at.length; ++i) for (let k = 1; k <= 6; ++k) { const f = k / 6, q = [0, 1].map(j => at[i - 1][j] + (at[i][j] - at[i - 1][j]) * f); if (cdp) await touch('touchMove', q); else await mouse.move(...q); await wait(16); } await wait(60); if (cdp) await touch('touchEnd'); else await mouse.up(); };
  /** two fingers about a place: from so far apart to so far, and turned so far */
  const two = async (q, a, b, w) => { const at = (l, t) => [off(q, Math.cos(t) * l, Math.sin(t) * l), off(q, -Math.cos(t) * l, -Math.sin(t) * l)]; await touch('touchStart', at(a, 0)[0]); await touch('touchStart', ...at(a, 0)); for (let k = 1; k <= 8; ++k) { await touch('touchMove', ...at(a + (b - a) * k / 8, w * k / 8)); await wait(16); } await touch('touchEnd'); };
  const DO = {
    press: q => path(q), drag: (q, place) => path(q, off(q, place === 'cord' || place === 'body' || place === 'knob' ? 4 : 36, place === 'foot' ? 12 : place === 'cord' ? 60 : -46)),
    throw: async q => { const b = await p.locator('.tb-tray [data-k="throwball"]').boundingBox(); await path([b.x + b.width / 2, b.y + b.height / 2], q); },
    turn: async q => { if (cdp) return two(q, 42, 42, 0.8); await keyboard.down('Alt'); await path(q, off(q, 70, 0)); await keyboard.up('Alt'); },
    pinch: async q => { if (cdp) return two(q, 34, 80, 0); await mouse.move(...q); await mouse.wheel(0, -240); await wait(120); },
  };
  const now = () => p.evaluate(() => { const v = S88Table.page.room.state.view, { chosen, ...s } = S88App.tabletop(); return { view: [v.x, v.y, v.d, v.yaw, v.pitch], state: JSON.stringify(s), flying: !!S88TableThrow.flying?.() }; }), home = await p.evaluate(() => S88App.tabletop());
  for (const place of places) for (const what of Object.keys(DO)) {
    const say = t => wrong.push(`${width} px, ${what} on the ${place}: ${t}`);
    const still = async () => { await p.evaluate(() => new Promise(done => { let last = '', same = 0; const t0 = performance.now(), look = () => { const S = S88Table.page.room.state, v = JSON.stringify(S.view); same = !S.goal && v === last ? same + 1 : 0; last = v; if (same > 3 || performance.now() - t0 > 9000) done(same > 3); else requestAnimationFrame(look); }; requestAnimationFrame(look); })).then(ok => ok || say('the picture does not come to rest')); };
    await p.evaluate(() => { S88Table.page.choose('', true); S88Table.page.room.state.shown = false; S88Table.page.room.all(true); });
    await still();
    // (from afar a guitar's six strings are three pixels wide on a phone: one goes near them first)
    if (phone && place === 'string') { await p.evaluate(() => { const { room: R, stand } = S88Table.page, w = stand.wires(S88App.tabletop().things.find(t => t.kind === 'guitar').slot)[2]; R.zoom((w.xy[0] + w.to[0]) / 2, (w.xy[1] + w.to[1]) / 2, 5); }); await still(); }
    const q = await find(place); if (!q) { say('no such place is in the picture'); continue; }
    await p.evaluate(() => { window.sent.length = 0; }); const was = await now(); rests = phone && what === 'drag' && place === 'knob' ? still : null; await DO[what](q, place); rests = null; await wait(what === 'throw' ? 500 : 420); await p.waitForFunction(() => !S88TableThrow.flying(), null, { timeout: 12000 }).catch(() => say('what was thrown flies on')); const is = await now(), sent = [...new Set(await p.evaluate(() => window.sent))].filter(c => c.startsWith('tabletop.'));
    const want = WANT[what][place], runs = want.runs || want, did = sent.filter(c => c !== 'tabletop.choose'); table.push([width, what, place, sent.join(' ') || (is.view.some((v, i) => Math.abs(v - was.view[i]) > 1e-3) ? '(the view)' : '(nothing)')]); if (process.env.PRINT) console.log(table.at(-1).join('\t'));
    if (did.length > 1 || !(did.length ? runs.includes(did[0]) : runs.includes('') || runs.includes('tabletop.choose'))) say(`it runs ${sent.join(', ') || 'nothing'}, and ${runs.join(' or ') || 'nothing'} is meant`);
    if (want.view && !is.view.some((v, i) => Math.abs(v - was.view[i]) > 1e-3)) say('the picture stays where it is');
    if (did.some(c => !SOUNDS.has(c)) && is.state === was.state) say('it changes nothing'); if (!did.some(c => !SOUNDS.has(c)) && is.state !== was.state) say('the Table is another, and no command says so');
    if (is.state !== was.state) { await p.evaluate(() => S88Doc.undo()); await wait(120); if ((await now()).state !== was.state) { say('it is not one Undo'); await p.evaluate(s => { for (let i = 0; i < 9 && JSON.stringify({ ...S88App.tabletop(), chosen: 0 }) !== JSON.stringify({ ...s, chosen: 0 }); ++i) S88Doc.undo(); }, home); } }
    if (wrong.length && process.env.SHOTS) await p.page.screenshot({ path: join(shots, `hand-${width}-${what}-${place}.png`) });
  }
  await browser.close();
};
const only = process.env.WIDTH ? [+process.env.WIDTH] : [1440, 390], jobs = only.flatMap(w => (process.env.PLACE ? [[process.env.PLACE]] : [PLACES.slice(0, 2), PLACES.slice(2, 4), PLACES.slice(4)]).map(l => [w, l]));
await Promise.all(Array.from({ length: 3 }, async () => { while (jobs.length) await one(...jobs.shift()); }));
assert.deepEqual(wrong, []); assert.deepEqual(errors, []); console.log('ok');
