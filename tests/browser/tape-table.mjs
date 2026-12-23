// The Tape Table (ui/tape-table.js, ui/tape-room.js), on a real engine: a table set out and a chord put on it in the Studio's
// lab; the picture drawn and the tape moving; a head, a post and a log moved by hand, each one step of undo; the loss head;
// left, it is in the open song with its tape. Then on the DAW page over the song, by keyboard, and at a phone's size.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=metal', '--enable-gpu'] }), errors = [];
const open = async (path, o) => { const p = await b.newPage({ viewport: { width: 1440, height: 900 }, ...o }); p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400))); await p.goto(studio(path)); return p; };
const T = (p, f, a) => p.evaluate(([f, a]) => { const w = window.S88TapeTable.page().w; return new Function('w', 'a', 'return (' + f + ')(w, a)')(w, a); }, [String(f), a]);
const now = p => T(p, w => { const n = { ...w.S88App.tapeNow() }; delete n.tape; return n; }), table = p => T(p, w => JSON.parse(JSON.stringify(w.S88.song.tapeTable || null)));
const plays = p => p.waitForFunction(() => window.S88TapeTable.page().w.S88App.tapeNow().state === 'PLAY', null, { timeout: 60000 }), settle = p => p.waitForTimeout(150);
/** where a thing is in the window: found as the hand finds it */
const find = (p, id) => p.evaluate(id => { const R = window.S88TapeTable.page().room, c = document.querySelector('.tt-room').getBoundingClientRect(), hits = []; for (let y = 4; y < c.height; y += 6) for (let x = 4; x < c.width; x += 6) { const g = R.pick(x, y, 1); if (g && g.id === id) hits.push([x, y]); } if (!hits.length) return null; const m = [0, 1].map(i => hits.reduce((a, q) => a + q[i], 0) / hits.length), n = hits.sort((a, q) => Math.hypot(a[0] - m[0], a[1] - m[1]) - Math.hypot(q[0] - m[0], q[1] - m[1]))[0]; return [c.left + n[0], c.top + n[1]]; }, id);
const drag = async (p, from, dx, dy) => { await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move(from[0] + dx / 2, from[1] + dy / 2, { steps: 5 }); await p.mouse.move(from[0] + dx, from[1] + dy, { steps: 5 }); await p.mouse.up(); await settle(p); };
/** nothing past the page's edge, and every control inside its card */
const inside = async (p, why) => { assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), why + ': the page fits'); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.tt-set')].flatMap(c => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('button, .pl-knob, .pl-knob b, .pc-sl, .pl-seg')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.left < r.left + 3 || q.right > r.right - 3 || q.bottom > r.bottom - 1); }).map(e => e.textContent.slice(0, 20)); })), [], why + ': inside'); };
try {
  // ---- the Studio
  let p = await open('#/open/lab/tape-table'); await p.locator('.tt-room').waitFor({ timeout: 60000 });
  assert.equal(await table(p), null); assert.equal(await p.locator('.tt-card').count(), 4); await p.locator('[data-k="use.LOST"]').click(); await settle(p); assert.equal((await table(p)).name, 'LOST');
  await T(p, w => w.S88C.exec('tapeTable.bars', { value: 1 })); await p.locator('[data-k=chord]').click(); await plays(p); await p.waitForTimeout(1500);
  const a = await now(p); await p.waitForTimeout(1000); const z = await now(p); assert(z.laps > a.laps, 'it goes round'); assert(z.heads[0] > 0.003, 'the play head plays ' + z.heads);
  const pic = await p.evaluate(() => { const R = window.S88TapeTable.page().room; R.draw(performance.now() / 1000); const g = R.gl, w = g.drawingBufferWidth, h = g.drawingBufferHeight, u = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, u); let hot = 0; for (let i = 0; i < u.length; i += 4) if (u[i] > 170 && u[i] > u[i + 2] * 1.6) ++hot; return { hot: hot / (w * h), err: g.getError(), off: Math.abs(R.state.pos - window.S88TapeTable.page().w.S88App.tapeNow().pos) }; });
  assert(pic.hot > 0.004, 'the sound glows on the tape: ' + pic.hot); assert.equal(pic.err, 0); assert(pic.off < 0.08 || pic.off > 0.92, 'where the engine is: ' + pic.off);
  // a head along the tape, a post, a log turned by its ring: one step of undo each
  const t0 = await table(p); await drag(p, await find(p, 'h0'), 90, 0); let t = await table(p); assert(Math.abs(t.heads[0].at - t0.heads[0].at) > 0.01, 'the head moved'); assert.equal(await p.locator('[data-k="pick.h0"]').getAttribute('aria-pressed'), 'true');
  const undo = async () => { await p.keyboard.press('ControlOrMeta+z'); await settle(p); }; await undo(); assert.equal((await table(p)).heads[0].at, t0.heads[0].at, 'one step');
  const post = t0.things.findIndex(x => x.kind === 'POST'), log = t0.things.findIndex(x => x.kind === 'BIRCH'); await drag(p, await find(p, 't' + post), 40, 25); t = await table(p); assert(Math.hypot(t.things[post].x - t0.things[post].x, t.things[post].y - t0.things[post].y) > 1, 'the post moved'); await undo(); assert.deepEqual((await table(p)).things, t0.things);
  await p.locator(`[data-k="pick.t${log}"]`).click(); await settle(p); const ring = await p.evaluate(k => { const P = window.S88TapeTable.page(), s = P.w.S88.song.tapeTable.things[k], r = window.S88TapePath.radius(s) + 1.6, c = document.querySelector('.tt-room').getBoundingClientRect(); let best = null, d = 9; for (let y = 2; y < c.height; y += 3) for (let x = 2; x < c.width; x += 3) { const f = P.room.floor(x, y), e = f && Math.hypot(f[0] - s.x, f[1] - s.y - r); if (f && e < d) { d = e; best = [c.left + x, c.top + y]; } } return best; }, log);
  await drag(p, ring, 60, 0); assert.notEqual((await table(p)).things[log].turn || 0, t0.things[log].turn || 0, 'the log turned'); await undo();
  for (const e of ['tape', 'h1', 't' + log]) { await p.locator(`[data-k="pick.${e}"]`).click(); await settle(p); await inside(p, e); }
  // it wears, and Start again brings it back
  await T(p, (w, k) => { w.S88C.exec('tapeTable.press', { k, value: 100 }); w.S88C.exec('tapeTable.rough', { k, value: 100 }); w.S88C.exec('tapeTable.speed', { value: 38.1 }); }, log); await p.waitForFunction(() => window.S88TapeTable.page().w.S88App.tapeNow().left < 0.97, null, { timeout: 60000 });
  assert((await now(p)).heads[1] > 0, 'the loss head is heard'); await p.locator('[data-k=again]').click(); await p.waitForFunction(() => window.S88TapeTable.page().w.S88App.tapeNow().left > 0.985, null, { timeout: 5000 });
  assert.deepEqual(await T(p, w => w.S88C.argErrors), []);
  // left: in the open song, tape and all, and one undo takes it out
  await p.evaluate(() => { location.hash = '#/'; }); await p.waitForFunction(() => window.S88.song.tapeTable?.tape?.media > 0, null, { timeout: 30000 }).catch(() => {});
  const left = await p.evaluate(async () => { const t = window.S88.song.tapeTable; return t && { name: t.name, always: t.always, kept: (await window.S88.audioOut([t.tape.media])).filter(m => m.pcm).length }; }); assert.deepEqual(left, { name: 'LOST', always: 0, kept: 1 });
  await p.evaluate(() => window.S88Doc.undo()); assert.equal(await p.evaluate(() => !!window.S88.song.tapeTable), false); await p.close();

  // ---- the DAW page: the song recorded, by keyboard, and it is there after a reload
  p = await open('daw.html'); const ready = () => p.waitForFunction(() => window.S88Daw?.ready && document.querySelector('.draw'), null, { timeout: 60000 }); await ready();
  await p.locator('[data-k="Whole song:tape"]').click(); await p.locator('[data-k="use.BARK"]').click(); await settle(p); await T(p, w => w.S88C.exec('tapeTable.bars', { value: 1 }));
  await p.locator('[data-k=playSong]').click(); await p.waitForTimeout(400); await p.locator('[data-k=record]').click(); await plays(p); await p.locator('[data-k=playSong]').click();
  await p.locator('.tt-room').focus(); await p.keyboard.press('.'); const h0 = (await table(p)).heads[0].at; await p.keyboard.press('ArrowRight'); await settle(p); assert((await table(p)).heads[0].at > h0, 'an arrow moves the head'); await inside(p, 'the DAW page');
  await p.keyboard.press('Escape'); assert.equal(await p.locator('.tt-over').count(), 0); await p.waitForTimeout(2500); await p.reload(); await ready();
  await p.locator('[data-k="Whole song:tape"]').click(); await plays(p); await p.close();

  // ---- a phone, with less movement asked for
  p = await open('daw.html', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); await p.waitForFunction(() => window.S88Daw?.ready && document.querySelector('.draw'), null, { timeout: 60000 });
  await p.locator('[data-k="Whole song:tape"]').click(); await settle(p); await inside(p, 'the cards'); await p.locator('[data-k="use.PENDULUM"]').click(); await settle(p); await inside(p, 'a phone');
  for (const e of ['h0', 't4']) { await p.locator(`[data-k="pick.${e}"]`).click(); await settle(p); await inside(p, 'a phone, ' + e); } assert.equal(await p.evaluate(() => window.S88TapeTable.page().room.state.dust.length), 0);
  assert.deepEqual(errors, []); console.log('the Tape Table: every check passed');
} finally { await b.close(); }
