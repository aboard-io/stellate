// The blue things in the pictures of four panels (ui/kit/classic-hands.js), by hand and by key: an oscillator put out of tune, a filter closed, TUNE and
// KNOCK, a walker moved, the gate pulled, a shutter opened, each one step back; and the pictures against what sounds: a figure for a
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
    const take = i => q.p.click(`[data-cd-arm="${i}"]`); // (a press on a voice takes it in hand, and the four handles are its own)
    await take(2); await q.pull('[data-cd-lean="1"]', 30, 0, 'lean32', v => v > 10); await take(4); await q.pull('[data-cd-drop]', -20, 0, 'arm5', v => v < -3); await take(0); await q.key('[data-cd-lean="0"]', 'ArrowUp', 'lean11', 1);
    const leans = () => q.p.evaluate(() => S88Hosts.params(S88.song, S88RackStudio.state.track).filter(x => /i_lean/.test(x.node)).map(x => x.value)), was = await leans(), d = await q.depth(); await q.p.click('[data-ch-act="tune"]'); assert((await leans()).every(v => v === 0), 'all eighteen upright'); await q.p.click('[data-ch-act="knock"]'); assert(new Set(await leans()).size > 6, 'knocked'); assert.equal(await q.depth(), d + 2); await q.undo(); await q.undo(); assert.deepEqual(await leans(), was);
    // KEYS is one slider over the unit's two switches: a third, two thirds, both
    const keys = async () => await q.val('key_third') + 2 * await q.val('key_two'); assert.equal(await keys(), 3); await q.pull('[data-cd-keys]', -88, 0, 'key_two', v => v === 0, async () => assert.equal(await keys(), 1)); await q.pull('[data-cd-keys]', -44, 0, 'key_third', v => v === 0, async () => assert.equal(await keys(), 2));
    const lit = () => q.p.evaluate(() => document.querySelectorAll('[data-cd-arm][data-lit="1"]').length); assert.equal(await lit(), 0, 'dark at rest'); await q.play([48, 55, 60]); assert.equal(await lit(), 3, 'three keys, three voices'); await q.shot('chandelier'); await q.rest(); assert.equal(await lit(), 0, 'and out again');
  },
  promenade: async q => {
    await q.pull('[data-pr-late]', 80, 0, 'late', v => v > 6.5); await q.pull('[data-pr-stride]', 40, 0, 'stride', v => v > 2.5);
    const x = s => q.p.locator(s + ' .ch-bead').boundingBox().then(b => b.x + b.width / 2), px = await q.p.evaluate(() => { const b = document.querySelector('.ch-promenade svg'); return b.getBoundingClientRect().width / b.viewBox.baseVal.width; }); assert(Math.abs(await x('[data-pr-stride]') - await x('[data-pr-late]') - 19.6 * px * await q.val('stride')) < 1.5, 'the handle of the depth is where the delay goes to');
    await q.pull('[data-pr-apart]', -30, 0, 'apart', v => v < 0.6);
    const drawn = () => q.p.evaluate(() => +document.querySelector('[data-pr-sheet]').dataset.dpFrames), still = async () => { let a = await drawn(); for (let i = 0; i < 12; ++i) { await q.wait(300); const b = await drawn(); if (a === b) return true; a = b; } return false; }; assert(await still(), 'nothing is drawn when nothing sounds'); await q.play([48]); const b = await drawn(); await q.wait(400); assert(await drawn() > b + 3, 'the copies move while it sounds'); await q.shot('promenade'); await q.rest();
    const d = await q.depth(); await q.p.click('[data-cl-pick$="i_walkers.v"][data-to="3"]'); await q.wait(150); assert.equal(await q.val('walkers'), 3); assert.equal(await q.depth(), d + 1); await q.undo();
  },
  turnstile: async q => {
    await q.pull('[data-tn-gate]', 40, -20, 'cutoff', v => v > 440);
    const key = await q.p.evaluate(() => { const b = document.querySelector('.ch-turnstile svg'); return 6.7 * b.getBoundingClientRect().width / b.viewBox.baseVal.width; }), semis = async () => 12 * (await q.val('octave1') - 2) + await q.val('freq1'), was = await semis(), said = () => q.p.locator('[data-tn-one="0"]').getAttribute('aria-valuetext');
    assert.equal(await said(), 'C4'); await q.pull('[data-tn-one="0"]', 7 * key, 2, 'octave1', v => v === 3, async () => { assert(Math.abs(await semis() - was - 7) < 1e-6, 'carried seven keys up: ' + await semis()); assert.equal(await said(), 'G4'); }); assert(Math.abs(await semis() - was) < 1e-6, 'one step back'); await q.key('[data-tn-one="0"]', 'ArrowUp', 'octave1', 1); const four = () => q.p.evaluate(() => [...document.querySelectorAll('[data-tn-one]')].map(e => e.getAttribute('aria-valuetext'))); assert.deepEqual(await four(), ['C4', 'C4', 'C3', 'C3'], 'at rest they stand at middle C'); await q.play([48, 52, 55, 60]); const l = await four(); assert.deepEqual(l.map((t, i) => (i > 1 ? t[0] + (+t[1] + 1) : t)).sort(), ['C3', 'C4', 'E3', 'G3'], 'an oscillator on each key: ' + l); await q.shot('turnstile'); await q.rest(); assert.deepEqual(await four(), ['C4', 'C4', 'C3', 'C3']);
  },
  vespers: async q => {
    assert(await q.val('through') > 0, 'the bands are in at the first key'); const knob = (k, v) => q.p.evaluate(([k, v]) => { const t = S88RackStudio.state.track, x = S88Hosts.params(S88.song, t).find(x => x.node?.endsWith('.i_' + k)); S88C.exec('track.knobs', { t, set: { [x.key]: v * (x.scale || 1) } }, { label: k }); }, [k, v]); await knob('through', 0); await q.wait(200);
    await q.pull('[data-vs="0"] [data-vs-cord]', 0, -40, 'shutter1', v => v > 0.5, async () => assert.equal(await q.val('through'), 0.8, 'the first pull brings the bands in')); assert.equal(await q.val('through'), 0, 'and one step back takes them out'); await q.undo(); const d = await q.depth(); await q.p.click('[data-ch-act="EE"]'); assert.equal(await q.val('shutter8'), 0.95); assert.equal(await q.depth(), d + 1);
    // CHANT has the shutters: a hand takes them back, or it would not be heard
    await knob('chant', 1); await q.wait(200); await q.pull('[data-vs="0"] [data-vs-cord]', 0, -40, 'chant', v => v === 0); await q.undo();
    const light = () => q.p.evaluate(() => { const c = document.querySelector('[data-vs-tubes]'), l = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < l.length; i += 4) n += l[i]; return n / l.length; }); await q.wait(600); const dim = await light(); await q.play([48, 55, 60, 64]); const now = await light(); assert(now > dim * 1.15, 'the tubes glow as it sounds: ' + dim + ' ' + now); await q.shot('vespers'); await q.undo();
  },
};
/** on a phone the drawing is laid another way: one pull there of each */
const PHONE = {
  'field-case': across,
  chandelier: async q => { await q.p.click('[data-cd-arm="5"]'); await q.pull('[data-cd-drop]', -20, 0, 'arm6', v => v < -3); }, promenade: async q => { await q.pull('[data-pr-late]', 60, 0, 'late', v => v > 7); await q.pull('[data-pr-stride]', 30, 0, 'stride', v => v > 2.5); },
  turnstile: q => q.pull('[data-tn-one="3"]', 40, 2, 'freq4', () => true), vespers: q => q.pull('[data-vs="9"] [data-vs-cord]', 0, -40, 'shutter10', v => v > 0.4),
};
const one = async (id, jobs, view) => {
  const errors = [], c = await browser.newContext({ serviceWorkers: 'block', ...view }), p = await room(c, 'rack:' + id, { errors }); await p.waitForSelector(id === 'field-case' ? '.cl-face .cl-turned' : '.cl-face .ch-grip'); await p.waitForFunction(() => !S88RackStudio.state.busy); await p.waitForTimeout(500);
  const val = k => p.evaluate(k => { const x = S88Hosts.params(S88.song, S88RackStudio.state.track).find(x => x.node?.endsWith('.i_' + k)); return x.value / (x.scale || 1); }, k), depth = () => p.evaluate(() => S88Doc.history.length), undo = async () => { await p.evaluate(() => S88Doc.undo()); await p.waitForTimeout(150); }, wait = ms => p.waitForTimeout(ms);
  const quiet = async () => { await p.waitForFunction(() => !S88True.sounds(S88RackStudio.state.track), null, { timeout: 15000 }); await wait(300); }; // (a pull is heard when nothing sounds: wait till that has died away)
  const q = { p, val, depth, undo, wait, quiet, shot: async n => { if (pics) await p.page.screenshot({ path: join(pics, n + '-hands.png') }); },
    async pull(sel, dx, dy, k, ok, then) { const b = await p.locator(sel + ' .ch-bead').boundingBox(), was = await val(k), d = await depth(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 6 }); await p.mouse.up(); await wait(80); const now = await val(k); assert(ok(now), `${id} ${k}: ${was} to ${now}`); assert.equal(await depth(), d + 1, k + ': one step');
      const c = await p.locator(sel + ' .ch-bead').boundingBox(); assert(Math.hypot(c.x - b.x - dx, c.y - b.y - dy) < 14 || dx && dy, `${k}: it stays under the hand, ${Math.round(c.x - b.x)},${Math.round(c.y - b.y)} for ${dx},${dy}`); if (then) await then(); await undo(); assert(Math.abs(await val(k) - was) < 1e-6, k + ' undone'); await quiet(); },
    async key(sel, key, k, by) { const was = await val(k); await p.locator(sel).focus(); await p.keyboard.press(key); assert(Math.abs(await val(k) - was - by) < 1e-6, k + ' by key'); await undo(); },
    play: async notes => { await p.evaluate(l => { for (const n of l) S88.noteOn(S88RackStudio.state.track, n, 110); }, notes); q.down = notes; await wait(900); }, rest: async () => { await p.evaluate(l => { for (const n of l) S88.noteOff(S88RackStudio.state.track, n); }, q.down); await wait(2600); } };
  await jobs[id](q); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.ch-grip')].filter(e => !e.getAttribute('aria-label') || !e.getAttribute('aria-valuetext')).length), 0); assert.deepEqual(errors, []); assert.deepEqual(await p.evaluate(() => [...(S88L10n.missing?.keys() || [])].filter(k => /panel-/.test(k))), []); await c.close(); console.log(id, view.isMobile ? 'phone' : 'desk', 'ok');
};
try { for (const id of Object.keys(JOBS)) if (!only || id === only) await Promise.all([one(id, JOBS, { viewport: { width: 1440, height: 1000 } }), one(id, PHONE, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })]); } finally { await browser.close(); }
