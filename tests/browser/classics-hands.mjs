// The blue things in the pictures of four panels (ui/kit/classic-hands.js), by hand and by key: a candle leant, an arm lowered, TUNE and
// KNOCK, a walker moved, the gate pulled, a shutter opened, each one step back; and the pictures against what sounds: a flame for a
// voice, a key for an oscillator, light behind the shutters, and all of it still when nothing sounds.
//   node tests/browser/classics-hands.mjs       PICTURES=folder keeps pictures; ONLY=chandelier takes one
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const only = process.env.ONLY, pics = process.env.PICTURES, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
/** the sliders that lie across: the handle goes with the hand, and is where its groove is filled to */
const across = async q => {
  const at = () => q.p.evaluate(() => { const e = document.querySelector('.cl-turned'), r = x => e.querySelector(x).getBoundingClientRect(), c = r('.hw-sl-cap'), f = r('.hw-sl-fill'), l = r('.hw-sl-rail'); return { cap: (c.left + c.width / 2 - l.left) / l.width, fill: [f.left, f.right].map(x => (x - l.left) / l.width) }; });
  const right = (o, why) => { assert(Math.abs(o.fill[0]) < 0.03 && Math.abs(o.fill[1] - o.cap) < 0.03, why + ': ' + JSON.stringify(o)); }, was = await at(); right(was, 'at rest');
  const b = await q.p.locator('.cl-turned').first().boundingBox(), d = await q.depth(), y = b.y + b.height / 2, x = b.x + b.width / 2; await q.p.mouse.move(x, y); await q.p.mouse.down(); await q.p.mouse.move(x + b.width * 0.35, y, { steps: 6 });
  const now = await at(); right(now, 'pulled'); assert(now.cap > was.cap + 0.1, 'the handle has moved: ' + JSON.stringify([was, now])); await q.p.mouse.up(); await q.wait(80); right(await at(), 'let go'); assert.equal(await q.depth(), d + 1, 'one step'); await q.shot('field-case'); await q.undo(); right(await at(), 'undone');
};
const JOBS = {
  'field-case': across,
  chandelier: async q => {
    await q.pull('[data-cd-arm="2"] [data-cd-lean="1"]', 24, 0, 'lean32', v => v > 10); await q.pull('[data-cd-arm="4"] [data-cd-drop]', 0, 20, 'arm5', v => v < -3); await q.key('[data-cd-arm="0"] [data-cd-lean="0"]', 'ArrowRight', 'lean11', 1);
    const leans = () => q.p.evaluate(() => S88Hosts.params(S88.song, S88RackStudio.state.track).filter(x => /i_lean/.test(x.node)).map(x => x.value)), was = await leans(), d = await q.depth(); await q.p.click('[data-ch-act="tune"]'); assert((await leans()).every(v => v === 0), 'all eighteen upright'); await q.p.click('[data-ch-act="knock"]'); assert(new Set(await leans()).size > 6, 'knocked'); assert.equal(await q.depth(), d + 2); await q.undo(); await q.undo(); assert.deepEqual(await leans(), was);
    const lit = () => q.p.evaluate(() => [...document.querySelectorAll('[data-cd-arm]')].filter(a => [...a.querySelectorAll('[data-cd-flame]')].some(f => f.getAttribute('opacity') === '1')).length); assert.equal(await lit(), 0, 'dark at rest'); await q.play([48, 55, 60]); assert.equal(await lit(), 3, 'three keys, three arms'); await q.shot('chandelier'); await q.rest(); assert.equal(await lit(), 0, 'and out again');
  },
  promenade: async q => {
    await q.pull('[data-pr-late]', 80, 0, 'late', v => v > 6.5); await q.pull('[data-pr-stride]', 40, 0, 'stride', v => v > 2.5); await q.pull('[data-pr-apart]', 0, -14, 'apart', v => v < 0.6);
    const at = () => q.p.evaluate(() => document.querySelector('[data-pr-walker="0"]').getAttribute('transform')), a = await at(); await q.wait(300); assert.equal(await at(), a, 'nobody walks when nothing sounds'); await q.play([48]); const b = await at(); await q.wait(400); assert.notEqual(await at(), b, 'they walk while it sounds'); await q.shot('promenade'); await q.rest();
    const d = await q.depth(); await q.p.click('[data-cl-pick$="i_walkers.v"][data-to="3"]'); await q.wait(150); assert.equal(await q.p.evaluate(() => [...document.querySelectorAll('[data-pr-walker]')].filter(g => g.getAttribute('visibility') === 'visible').length), 3); assert.equal(await q.depth(), d + 1); await q.undo();
  },
  turnstile: async q => {
    await q.pull('[data-tn-gate]', 40, -20, 'cutoff', v => v > 600);
    const key = await q.p.evaluate(() => document.querySelector('.tn-key').getBoundingClientRect().width * 1.075), semis = async () => 12 * (await q.val('octave1') - 2) + await q.val('freq1'), was = await semis(), said = () => q.p.locator('[data-tn-one="0"]').getAttribute('aria-valuetext');
    assert.equal(await said(), 'C4'); await q.pull('[data-tn-one="0"]', 7 * key, 2, 'octave1', v => v === 3, async () => { assert(Math.abs(await semis() - was - 7) < 1e-6, 'carried seven keys up: ' + await semis()); assert.equal(await said(), 'G4'); }); assert(Math.abs(await semis() - was) < 1e-6, 'one step back'); await q.key('[data-tn-one="0"]', 'ArrowUp', 'octave1', 1); const down = () => q.p.evaluate(() => [...document.querySelectorAll('.tn-key.is-down')].map(e => +e.dataset.tnKey).sort((a, b) => a - b).join()); assert.equal(await down(), ''); await q.play([48, 52, 55, 60]); assert.equal(await down(), '48,52,55,60', 'an oscillator on each key'); await q.shot('turnstile'); await q.rest(); assert.equal(await down(), '');
  },
  vespers: async q => {
    assert.equal(await q.val('through'), 0); await q.pull('[data-vs="0"] [data-vs-cord]', 0, -40, 'shutter1', v => v > 0.5, async () => assert.equal(await q.val('through'), 0.8, 'the first pull brings the shutters in')); assert.equal(await q.val('through'), 0, 'and one step back takes them out'); const d = await q.depth(); await q.p.click('[data-ch-act="EE"]'); assert.equal(await q.val('shutter8'), 0.95); assert.equal(await q.depth(), d + 1);
    const light = () => q.p.evaluate(() => Math.max(...[...document.querySelectorAll('.vs-light')].map(e => +e.getAttribute('opacity')))); await q.wait(150); assert(await light() < 0.11, 'dark at rest'); await q.play([48, 55, 60, 64]); assert(await light() > 0.2, 'light behind them'); await q.shot('vespers'); await q.undo();
  },
};
/** on a phone the drawing is laid another way: one pull there of each */
const PHONE = {
  'field-case': across,
  chandelier: q => q.pull('[data-cd-arm="5"] [data-cd-drop]', 0, 20, 'arm6', v => v < -3), promenade: async q => { await q.pull('[data-pr-late]', 60, 0, 'late', v => v > 7); await q.pull('[data-pr-stride]', 30, 0, 'stride', v => v > 2.5); },
  turnstile: q => q.pull('[data-tn-one="3"]', 40, 2, 'freq4', () => true), vespers: q => q.pull('[data-vs="9"] [data-vs-cord]', 0, -40, 'shutter10', v => v > 0.4),
};
const one = async (id, jobs, view) => {
  const errors = [], c = await browser.newContext({ serviceWorkers: 'block', ...view }), p = await room(c, 'rack:' + id, { errors }); await p.waitForSelector(id === 'field-case' ? '.cl-face .cl-turned' : '.cl-face .ch-grip'); await p.waitForFunction(() => !S88RackStudio.state.busy); await p.waitForTimeout(500);
  const val = k => p.evaluate(k => { const x = S88Hosts.params(S88.song, S88RackStudio.state.track).find(x => x.node?.endsWith('.i_' + k)); return x.value / (x.scale || 1); }, k), depth = () => p.evaluate(() => S88Doc.history.length), undo = async () => { await p.evaluate(() => S88Doc.undo()); await p.waitForTimeout(150); }, wait = ms => p.waitForTimeout(ms);
  const quiet = async () => { await p.waitForFunction(() => !S88True.sounds(S88RackStudio.state.track), null, { timeout: 15000 }); await wait(300); }; // (a pull is heard when nothing sounds: wait till that has died away)
  const q = { p, val, depth, undo, wait, quiet, shot: async n => { if (pics) await p.page.screenshot({ path: join(pics, n + '-hands.png') }); },
    async pull(sel, dx, dy, k, ok, then) { const b = await p.locator(sel + ' .ch-bead').boundingBox(), was = await val(k), d = await depth(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 6 }); await p.mouse.up(); await wait(80); const now = await val(k); assert(ok(now), `${id} ${k}: ${was} to ${now}`); assert.equal(await depth(), d + 1, k + ': one step');
      const c = await p.locator(sel + ' .ch-bead').boundingBox(); assert(Math.hypot(c.x - b.x - dx, c.y - b.y - dy) < 14 || dx && dy || /^lean/.test(k) && c.x > b.x + 3, `${k}: it stays under the hand, ${Math.round(c.x - b.x)},${Math.round(c.y - b.y)} for ${dx},${dy}`); if (then) await then(); await undo(); assert(Math.abs(await val(k) - was) < 1e-6, k + ' undone'); await quiet(); },
    async key(sel, key, k, by) { const was = await val(k); await p.locator(sel).focus(); await p.keyboard.press(key); assert(Math.abs(await val(k) - was - by) < 1e-6, k + ' by key'); await undo(); },
    play: async notes => { await p.evaluate(l => { for (const n of l) S88.noteOn(S88RackStudio.state.track, n, 110); }, notes); q.down = notes; await wait(900); }, rest: async () => { await p.evaluate(l => { for (const n of l) S88.noteOff(S88RackStudio.state.track, n); }, q.down); await wait(2600); } };
  await jobs[id](q); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.ch-grip')].filter(e => !e.getAttribute('aria-label') || !e.getAttribute('aria-valuetext')).length), 0); assert.deepEqual(errors, []); assert.deepEqual(await p.evaluate(() => [...(S88L10n.missing?.keys() || [])].filter(k => /panel-/.test(k))), []); await c.close(); console.log(id, view.isMobile ? 'phone' : 'desk', 'ok');
};
try { for (const id of Object.keys(JOBS)) if (!only || id === only) await Promise.all([one(id, JOBS, { viewport: { width: 1440, height: 1000 } }), one(id, PHONE, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })]); } finally { await browser.close(); }
