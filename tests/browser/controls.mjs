// The controls panel (ui/controls-panel.js, #lab:controls): the acid voice under eight knobs, on a phone and on a desk, by
// hand, by keyboard and by what it says aloud. SHOTS=folder keeps the pictures.
//   node tests/browser/run.mjs controls
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const SHOTS = process.env.SHOTS, errors = [], b = await chromium.launch(); if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const acid = readFileSync(new URL('../../ui/spl/racks/silverfish.spl', import.meta.url), 'utf8');
const wait = ms => new Promise(ok => { setTimeout(ok, ms); });
try {
  for (const width of [390, 1280]) {
    const phone = width === 390, p = await room(b, 'lab:controls', { errors, viewport: { width, height: phone ? 844 : 1150 }, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce' });
    const at = k => p.locator('[data-k="' + k + '"]'), view = () => p.evaluate(() => { const v = S88ControlSurface.view(); return { path: v.path, title: v.title, page: v.page, shows: v.shows, row: v.row, mode: v.mode, root: v.root, knobs: v.knobs.map(k => k && [k.name, k.at, k.long]), steps: v.steps.map(s => s && s.on), t: v.track.t, playing: v.playing }; });
    const run = (id, args) => p.evaluate(([i, a]) => { S88C.exec(i, a); }, [id, args]), shot = async (name, ms = 3200) => { if (!SHOTS) return; await p.page.setViewportSize({ width, height: 1700 }); await wait(ms); await p.locator('.cp').screenshot({ path: SHOTS + '/controls-' + name + '-' + width + '.png' }); await p.page.setViewportSize({ width, height: phone ? 844 : 1150 }); await wait(100); };
    await at('controls').waitFor(); await p.evaluate(async src => { await S88App.splRun(src); }, acid);
    await at('track').selectOption('1'); await run('controls.open', { path: 'Track > Sound' }); await wait(150);

    // the acid voice's own knobs are first, each a slider with a name and a value
    assert.deepEqual((await view()).knobs.slice(0, 5).map(k => k[0]), ['Cutoff', 'Reso', 'Env', 'Decay', 'Accent']);
    assert.deepEqual([await at('knob-0').getAttribute('aria-label'), await at('knob-0').getAttribute('aria-valuetext')], ['Sound, Cutoff', '520 Hz']);
    // nothing sideways, and nothing too small for a finger
    const small = () => p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.cp button, .cp select, .cp summary, .cp [role=slider]')].filter(e => e.checkVisibility({ visibilityProperty: true })).map(e => [e.dataset.k || e.textContent, e.getBoundingClientRect()]).filter(([, r]) => Math.min(r.width, r.height) < (matchMedia('(pointer: coarse)').matches ? 43.9 : 41.9) || r.right > innerWidth + 0.5).map(([k, r]) => k + ' ' + r.width + ' by ' + r.height)]);
    assert.deepEqual(await small(), [0]); await shot('sound');

    // on a phone, the page's own bar has Play, and Undo and Redo are in its song menu; Keyboard help is hidden; Back, Menu and Where stand in one row
    if (phone) {
      for (const k of ['undo', 'redo', 'play', 'keys']) assert.equal(await at(k).isVisible(), false, k + ' hidden on phone');
      const ys = await Promise.all(['back', 'menu', 'where'].map(async k => (await at(k).boundingBox()).y));
      assert.ok(Math.max(...ys) - Math.min(...ys) < 2, 'Back, Menu, Where in one row: ' + ys);
    } else {
      assert.equal(await at('keys').isVisible(), true, 'Keyboard help at top on desk');
      await at('keys').click(); assert.equal(await p.locator('.cp-help').isVisible(), true);
      await p.page.keyboard.press('Escape'); assert.equal(await p.locator('.cp-help').isVisible(), false);
    }

    // a hand on a knob: up is more, the whole drag is one step of undo, and the screen shows it alone
    const box = await at('knob-0').boundingBox(), x = box.x + box.width / 2, y = box.y + 30, song = () => p.evaluate(() => JSON.stringify(S88C.ctx().s)), before = await song();
    await p.page.mouse.move(x, y); await p.page.mouse.down(); await p.page.mouse.move(x, y - 20, { steps: 4 }); await p.page.mouse.move(x, y - 60, { steps: 4 });
    assert.match(await p.locator('.cp-screen').getAttribute('aria-label'), /Cutoff [\d.]+ k?Hz/); await shot('turning', 100);
    await p.page.mouse.up(); await wait(50); assert.notEqual(await song(), before);
    if (phone) { await p.page.locator('.bar [data-k=side]').click(); await p.page.locator('.of-song [data-k="edit.undo"]').click(); await p.page.locator('.bar [data-k=side]').click(); } else await at('undo').click();
    assert.equal(await song(), before, 'one undo');

    // by the keyboard: turn, ends, pages, the menu, and back
    await at('knob-3').focus(); await p.page.keyboard.press('End'); assert.equal((await view()).knobs[3][1], 1); await p.page.keyboard.press('ArrowDown'); assert.ok((await view()).knobs[3][1] < 1);
    await p.page.keyboard.press(']'); assert.equal((await view()).page, 1); await p.page.keyboard.press('['); assert.equal((await view()).page, 0);
    await p.page.keyboard.press('m'); assert.equal((await view()).shows, 'menu'); await wait(100); assert.equal(await p.evaluate(() => document.activeElement.className), 'cp-row', 'the focus is on the menu'); await shot('menu');
    await p.page.keyboard.press('ArrowDown'); await p.page.keyboard.press('ArrowDown'); assert.equal((await view()).row, 2); const name = await p.evaluate(() => document.activeElement.textContent);
    await p.page.keyboard.press('Enter'); assert.equal((await view()).title, name, 'a place is opened');
    await p.page.keyboard.press('w'); await wait(120); assert.match(await p.locator('.cp-voice').textContent(), new RegExp('^Track 2.*' + name)); await shot('where', 100);
    for (let i = 0; i < 9 && !((await view()).root && (await view()).shows === 'menu'); ++i) await p.page.keyboard.press('Escape');
    assert.equal((await view()).root, true); assert.ok(await at('controls').isVisible(), 'the room is still open'); assert.ok(await at('back').isDisabled());

    // steps, pads, and the things of a place
    await run('controls.open', { path: 'Track > Sound' }); await wait(120); const was = (await view()).steps[9]; await at('step-9').click(); assert.equal((await view()).steps[9], !was); assert.equal(await at('step-9').getAttribute('aria-pressed'), String(!was)); await at('step-9').focus(); await p.page.keyboard.press('ArrowRight'); assert.equal(await p.evaluate(() => document.activeElement.dataset.k), 'step-10');
    await at('pad-0').focus(); await p.page.keyboard.down('Enter'); assert.equal(await at('pad-0').getAttribute('data-down'), 'true'); await p.page.keyboard.up('Enter'); assert.equal(await at('pad-0').getAttribute('data-down'), null);
    await run('controls.open', { path: 'Track' }); await at('pads-actions').click(); assert.deepEqual(await small(), [0]);
    assert.deepEqual(await p.locator('.cp-pad:not([hidden])').allTextContents(), ['Add free track', 'Keep what I just played', 'Freeze track', 'Unfreeze track', 'Bounce in place', 'Add track', 'Duplicate track']);
    await shot('actions'); await at('pads-play').click();
    await at('track').selectOption('0'); await run('controls.open', { path: 'Track > Sound' }); await at('pad-1').click(); assert.match(await at('step-0').getAttribute('aria-label'), /Snare/); await shot('drums');

    // the smaller surfaces (on desk, Undo/Redo/Play hide when the surface does not need them)
    for (const [id, n] of [['four', 4], ['one', 1]]) { await at('layout-' + id).click(); assert.equal(await p.locator('.cp-knob').count(), n); assert.equal(await at('layout-' + id).getAttribute('aria-pressed'), 'true'); assert.equal(await p.locator('.cp-pad').count(), 0); if (!phone) assert.equal(await at('undo').isVisible(), false); assert.deepEqual(await small(), [0]); await shot(id); }
    await at('layout-move').click(); assert.equal(await p.locator('.cp-pad').count(), 32); if (!phone) assert.equal(await at('undo').isVisible(), true);
    await p.page.context().close();
  }
  assert.deepEqual(errors, []); console.log('controls: all passed');
} finally { await b.close(); }
