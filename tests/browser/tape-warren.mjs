// The Tape Warren (ui/tape-warren.js, ui/tape-page.js), on a real engine: a page set out and a chord put on it in the Studio's
// lab; the ribbon drawn where the engine has the tape, the rabbits doing what the heads and logs do; a rabbit, a post and a log
// moved by hand, each one step of undo; the loss head; Hold; left, it is in the open song with its tape. Then on the DAW page
// over the song, by keyboard, and at a phone's size.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=metal', '--enable-gpu'] }), errors = [];
const open = async (path, o) => { const p = await b.newPage({ viewport: { width: 1440, height: 900 }, ...o }); p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400))); await p.goto(studio(path)); return p; };
const T = (p, f, a) => p.evaluate(([f, a]) => { const w = window.S88TapeWarren.page().w; return new Function('w', 'a', 'return (' + f + ')(w, a)')(w, a); }, [String(f), a]);
const now = p => T(p, w => { const n = { ...w.S88App.tapeNow() }; delete n.tape; return n; }), table = p => T(p, w => JSON.parse(JSON.stringify(w.S88.song.tapeWarren || null)));
const plays = p => p.waitForFunction(() => window.S88TapeWarren.page().w.S88App.tapeNow().state === 'PLAY', null, { timeout: 60000 }), settle = p => p.waitForTimeout(150);
/** where a thing is in the window, and what is said and shown there */
const find = (p, id) => p.evaluate(id => { const e = window.S88TapeWarren.page().pic.node(id) || document.querySelector(`.tp-sheet [data-id="${id}"]`), r = (e.querySelector('.tp-sign') || e).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id);
const shown = (p, id) => p.evaluate(id => window.S88TapeWarren.page().pic.node(id).key, id), choose = async (p, id) => { await p.evaluate(id => window.S88TapeWarren.page().pic.node(id).focus(), id); await p.keyboard.press('Enter'); await settle(p); };
const drag = async (p, from, dx, dy) => { await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move(from[0] + dx / 2, from[1] + dy / 2, { steps: 5 }); await p.mouse.move(from[0] + dx, from[1] + dy, { steps: 5 }); await p.mouse.up(); await settle(p); };
/** nothing past the page's edge, and every control inside its card */
const inside = async (p, why) => { assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), why + ': the page fits'); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.tt-set')].flatMap(c => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('button, .pl-knob, .pl-knob b, .pc-sl, .pl-seg')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.left < r.left + 3 || q.right > r.right - 3 || q.bottom > r.bottom - 1); }).map(e => e.textContent.slice(0, 20)); })), [], why + ': inside'); };
try {
  // ---- the Studio
  let p = await open('#/open/lab/tape-warren'); await p.locator('.tp-sheet').waitFor({ timeout: 60000 });
  assert.equal(await table(p), null); assert.equal(await p.locator('.tt-card').count(), 4); await p.locator('[data-k="use.LOST"]').click(); await settle(p); assert.equal((await table(p)).name, 'LOST');
  await T(p, w => w.S88C.exec('tapeWarren.bars', { value: 1 })); await p.locator('[data-k=chord]').click(); await plays(p); await p.waitForTimeout(1500);
  const a = await now(p); await p.waitForTimeout(1000); const z = await now(p); assert(z.laps > a.laps, 'it goes round'); assert(z.heads[0] > 0.003, 'the play head plays ' + z.heads);
  const pic = await p.evaluate(() => { const P = window.S88TapeWarren.page(), R = P.pic; R.draw(performance.now() / 1000); const c = R.canvas, u = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let gold = 0, brown = 0; for (let i = 0; i < u.length; i += 4) { if (u[i] === 233 && u[i + 1] === 171) ++gold; if (u[i] === 122 && u[i + 1] === 65) ++brown; } const off = R.state.pos - P.w.S88App.tapeNow().pos; return { gold, brown, off: Math.abs(off - Math.round(off)) }; });
  assert(pic.gold > 500 && pic.brown > pic.gold, 'the tape and the sound on it: ' + JSON.stringify(pic)); assert(pic.off < 0.08, 'where the engine is: ' + pic.off);
  // a head along the tape, a post, a log turned by its ring: one step of undo each
  const t0 = await table(p); await drag(p, await find(p, 'h0'), -90, 0); let t = await table(p); assert(Math.abs(t.heads[0].at - t0.heads[0].at) > 0.01, 'the head moved'); assert.deepEqual(await p.evaluate(() => { const e = window.S88TapeWarren.page().pic.node('h0'); return [e.getAttribute('aria-pressed'), e.getAttribute('aria-label')]; }), ['true', 'Head 1, Play']);
  const undo = async () => { await p.keyboard.press('ControlOrMeta+z'); await settle(p); }; await undo(); assert.equal((await table(p)).heads[0].at, t0.heads[0].at, 'one step');
  const post = t0.things.findIndex(x => x.kind === 'POST'), log = t0.things.findIndex(x => x.kind === 'BIRCH'); await drag(p, await find(p, 't' + post), 40, 25); t = await table(p); assert(Math.hypot(t.things[post].x - t0.things[post].x, t.things[post].y - t0.things[post].y) > 1, 'the post moved'); await undo(); assert.deepEqual((await table(p)).things, t0.things);
  await drag(p, await find(p, 't' + log), 0, -20); assert.notEqual((await table(p)).things[log].y, t0.things[log].y, 'the log moved with its rabbit'); await undo();
  for (const e of ['tape', 'h1', 't' + log]) { await choose(p, e); await inside(p, e); }
  await choose(p, 't' + log); await p.keyboard.press(']'); await settle(p); assert.equal((await table(p)).things[log].turn, 5, 'a bracket turns the log'); await undo();
  // Hold: nothing wears, the log stands still and its rabbit rests
  const crank = await shown(p, 't' + log); await p.waitForTimeout(700); assert.notEqual(await shown(p, 't' + log), crank, 'the rabbit turns the log'); await p.locator('[data-k=hold]').click(); await p.waitForTimeout(400); const h1 = await now(p), k1 = await shown(p, 't' + log); await p.waitForTimeout(700); const h2 = await now(p);
  assert.equal(h2.turns[log], h1.turns[log]); assert.equal(h2.left, h1.left); assert(h2.laps > h1.laps); assert.equal(await shown(p, 't' + log), k1); await p.locator('[data-k=hold]').click(); await settle(p);
  // it wears, and Start again brings it back
  await T(p, (w, k) => { w.S88C.exec('tapeWarren.press', { k, value: 100 }); w.S88C.exec('tapeWarren.rough', { k, value: 100 }); w.S88C.exec('tapeWarren.speed', { value: 38.1 }); }, log); await p.waitForFunction(() => window.S88TapeWarren.page().w.S88App.tapeNow().left < 0.97, null, { timeout: 60000 });
  assert((await now(p)).heads[1] > 0, 'the loss head is heard'); await p.locator('[data-k=again]').click(); await p.waitForFunction(() => window.S88TapeWarren.page().w.S88App.tapeNow().left > 0.985, null, { timeout: 5000 });
  assert.deepEqual(await T(p, w => w.S88C.argErrors), []);
  // left: in the open song, tape and all, and one undo takes it out
  await p.evaluate(() => { location.hash = '#/'; }); await p.waitForFunction(() => window.S88.song.tapeWarren?.tape?.media > 0, null, { timeout: 30000 }).catch(() => {});
  const left = await p.evaluate(async () => { const t = window.S88.song.tapeWarren; return t && { name: t.name, always: t.always, kept: (await window.S88.audioOut([t.tape.media])).filter(m => m.pcm).length }; }); assert.deepEqual(left, { name: 'LOST', always: 0, kept: 1 });
  await p.evaluate(() => window.S88Doc.undo()); assert.equal(await p.evaluate(() => !!window.S88.song.tapeWarren), false); await p.close();

  // ---- the DAW page: the song recorded, by keyboard, and it is there after a reload
  p = await open('daw.html'); const ready = () => p.waitForFunction(() => window.S88Daw?.ready && document.querySelector('.draw'), null, { timeout: 60000 }); await ready();
  await p.locator('[data-k="Whole song:tape"]').click(); await p.locator('[data-k="use.BARK"]').click(); await settle(p); await T(p, w => w.S88C.exec('tapeWarren.bars', { value: 1 }));
  await p.locator('[data-k=playSong]').click(); await p.waitForTimeout(400); await p.locator('[data-k=record]').click(); await plays(p); await p.locator('[data-k=playSong]').click();
  await p.locator('.tp-sheet [data-id=h0]').focus(); const h0 = (await table(p)).heads[0].at; await p.keyboard.press('ArrowRight'); await settle(p); assert((await table(p)).heads[0].at > h0, 'an arrow moves the head'); await inside(p, 'the DAW page');
  await p.keyboard.press('Escape'); assert.equal(await p.locator('.tt-over').count(), 0); await p.waitForTimeout(2500); await p.reload(); await ready();
  await p.locator('[data-k="Whole song:tape"]').click(); await plays(p); await p.close();

  // ---- a phone, with less movement asked for
  p = await open('daw.html', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); await p.waitForFunction(() => window.S88Daw?.ready && document.querySelector('.draw'), null, { timeout: 60000 });
  await p.locator('[data-k="Whole song:tape"]').click(); await settle(p); await inside(p, 'the cards'); await p.locator('[data-k="use.PENDULUM"]').click(); await settle(p); await inside(p, 'a phone');
  for (const e of ['h0', 't3', 'h1', 'splice', 'dust', 'tape']) { await choose(p, e); await p.waitForTimeout(100); await inside(p, 'a phone, ' + e); const x = await find(p, e); assert(x[0] > 0 && x[0] < 390, 'a phone reaches ' + e + ' ' + x); }
  assert.equal(await p.evaluate(() => window.S88TapeWarren.page().pic.state.flakes.length), 0);
  assert.deepEqual(errors, []); console.log('the Tape Warren: every check passed');
} finally { await b.close(); }
