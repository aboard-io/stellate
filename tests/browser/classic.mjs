// The Song view as someone meets it who knows another studio: play, stop, a loop drawn on the ruler, mute and solo, the browser,
// the dock with its three tabs, a clip opened by a double click, the mixer. PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, home, root } from './site.mjs';
const browser = await chromium.launch(), errors = [];
const river = readFileSync(join(root, 'ui/songs/band-river-road.json'), 'utf8');
const picture = (p, name) => process.env.PICTURES && p.screenshot({ path: join(process.env.PICTURES, 'classic-' + name + '.png') });
const open = async (options, hash = '#song') => {
  const p = await (await browser.newContext(options)).newPage();
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  await p.goto(home(hash));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(j => S88Doc.load(S88Schema.migrate(JSON.parse(j))), river);
  await p.waitForTimeout(500);
  return p;
};
const song = (p, f) => p.evaluate(`(s => ${f})(S88.song)`), U = (p, k) => p.evaluate(k => S88Surface.page.g.U[k], k);
const k = (p, id) => p.locator(`[data-k="${id}"]`);
const tab = p => p.evaluate(() => document.querySelector('.dktabs [aria-selected=true]')?.dataset.k?.slice(5) || '');
const pressed = (p, id, on = true) => p.waitForFunction(([id, on]) => document.querySelector(`[data-k="${id}"]`)?.getAttribute('aria-pressed') === String(on), [id, on], { timeout: 5000 });
const tabIs = (p, id) => p.waitForFunction(id => (document.querySelector('.dktabs [aria-selected=true]')?.dataset.k || '') === (id && 'dock.' + id), id, { timeout: 5000 });
/** from one point of the page to another, held down */
const drag = async (p, from, to, more = {}) => {
  await p.mouse.move(...from);
  if (more.key) await p.keyboard.down(more.key);
  await p.mouse.down();
  await p.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 3 });
  await p.mouse.move(...to, { steps: 3 });
  await p.mouse.up();
  if (more.key) await p.keyboard.up(more.key);
  await p.waitForTimeout(120);
};
/** the middle of bar N (from 1) on something that lies along the bars */
const bar = (p, sel, n) => p.evaluate(([sel, n]) => {
  const r = document.querySelector(sel).getBoundingClientRect(), g = S88Surface.page.g;
  return [r.left + (n - 0.5) * g.U.ppb, r.top + r.height / 2];
}, [sel, n]);
const loop = p => p.evaluate(() => ({ on: S88App.barLoop.on(), ...S88App.barLoop.range() }));
try {
  const p = await open({ viewport: { width: 1440, height: 900 } });

  // ---- the frame: one bar, a head for every track with the same things on it, and the rows of what they go through
  assert.equal(await p.locator('.head[data-t]').count(), await song(p, 's.tracks.length'));
  for (const what of ['.name', '.m', '.s', '.r', '.lvl', '.pl-sl:not(.pan)', '.pl-sl.pan', '.lanes', '.more']) {
    assert.equal(await p.locator('.head[data-t] ' + what).count(), await song(p, 's.tracks.length'), 'every head has ' + what);
  }
  assert.equal(await p.locator('.head[data-bus=master]').count(), 1);
  assert.equal(await tab(p), '', 'the dock is closed where only the song is asked for');

  // ---- play and stop, by the button and by the space bar; back to the start
  await k(p, 'play').click();
  await p.waitForFunction(() => S88.transport.playing);
  await p.waitForFunction(() => document.querySelector('.pos').textContent !== '1.1.1');
  await p.keyboard.press('Space');
  await p.waitForFunction(() => !S88.transport.playing);
  await k(p, 'start').click();
  await p.waitForFunction(() => document.querySelector('.pos').textContent === '1.1.1');

  // ---- the ruler: a press goes there, and the loop is drawn, moved, made longer and turned off by hand
  await p.mouse.click(...await bar(p, '.nums', 9));
  await p.waitForFunction(() => document.querySelector('.pos').textContent === '9.1.1');
  await drag(p, await bar(p, '.loops', 13), await bar(p, '.loops', 16));
  assert.deepEqual(await loop(p), { on: true, from: 12, to: 16 });
  await drag(p, await bar(p, '.lp', 2), await bar(p, '.lp', 6));
  assert.deepEqual(await loop(p), { on: true, from: 16, to: 20 }, 'the loop is moved by its middle');
  const end = await p.locator('.lp [data-end=to]').boundingBox(), wide = await U(p, 'ppb');
  await drag(p, [end.x + 5, end.y + 7], [end.x + 5 + 4 * wide, end.y + 7]);
  assert.deepEqual(await loop(p), { on: true, from: 16, to: 24 }, 'and made longer at its end');
  await picture(p, 'loop');
  await k(p, 'play').click();
  await p.waitForFunction(() => S88.transport.playing && parseInt(document.querySelector('.pos').textContent) === 17);
  await k(p, 'play').click();
  await k(p, 'loop').click();
  assert.deepEqual(await loop(p), { on: false, from: 16, to: 24 }, 'off, it stays where it is');

  // ---- mute and solo
  await k(p, 'tr2.mute').click();
  assert.ok(await song(p, 's.tracks[2].mute'));
  await k(p, 'tr2.solo').click();
  assert.ok(await song(p, 's.tracks[2].solo'));
  await pressed(p, 'tr2.mute');

  // ---- a clip: one click chooses it and opens nothing, two open it under the song
  await k(p, 'c1.1').click();
  assert.equal(await tab(p), '');
  await pressed(p, 'c1.1');
  await k(p, 'c1.1').dblclick();
  await tabIs(p, 'clip');
  assert.match(await p.locator('.dkof').innerText(), /Bass/);

  // ---- the hand moves it along the bars, copies it with Alt, makes it shorter by its end, and puts it on another track
  await k(p, 'dock.shut').click();
  await p.waitForFunction(() => document.querySelector('.surface').offsetHeight > 500);
  const clips = t => p.evaluate(t => S88Cells.clips(S88.song, t).map(c => [c.from / 16, c.to / 16]), t), start = await clips(1);
  const at = async (t, bar) => p.evaluate(([t, bar]) => { const r = document.querySelector(`.track[data-t="${t}"]`).getBoundingClientRect(); return [r.left + (bar + 0.5) * S88Daw.ui.ppb, r.top + r.height / 2]; }, [t, bar]);
  assert.deepEqual(start.slice(0, 3), [[4, 8], [8, 12], [12, 16]]);
  await drag(p, await at(1, 5), await at(1, 33));
  assert.ok((await clips(1)).some(c => c[0] === 32 && c[1] === 36) && !(await clips(1)).some(c => c[0] === 4), 'moved');
  await picture(p, 'moved');
  await p.keyboard.down('Alt');
  await drag(p, await at(1, 33), await at(1, 37));
  await p.keyboard.up('Alt');
  assert.ok((await clips(1)).some(c => c[0] === 32) && (await clips(1)).some(c => c[0] === 36), 'copied');
  { const c = await p.locator('.cell.full[aria-pressed=true]').boundingBox(), wide = await U(p, 'ppb'); await drag(p, [c.x + c.width - 3, c.y + 30], [c.x + c.width - 3 - 2 * wide, c.y + 30]); }
  assert.ok((await clips(1)).some(c => c[0] === 36 && c[1] === 38), 'its end trimmed by two bars');
  await drag(p, await at(1, 36), await at(2, 0));
  assert.deepEqual((await clips(2))[0], [0, 2], 'on the track below, at the start');
  await p.keyboard.press('Delete');
  assert.deepEqual((await clips(2))[0], [2, 4], 'and taken away');
  await k(p, 'c2.1').click();
  await p.keyboard.press('ControlOrMeta+c');
  await p.mouse.click(...await bar(p, '.nums', 1));
  await p.keyboard.press('ControlOrMeta+v');
  assert.deepEqual((await clips(1))[0], [0, 4], 'copied and pasted at the playhead');
  for (let i = 0; i < 6; ++i) await p.keyboard.press('ControlOrMeta+z');
  assert.deepEqual(await clips(1), start, 'and all of it undone');

  // ---- the head of a track opens its devices; the third tab is the mixer; Close closes all three
  await p.locator('.head[data-t="3"] .tile').dblclick();
  await tabIs(p, 'devices');
  assert.equal(await U(p, 't'), 3);
  await k(p, 'dock.mixer').click();
  await tabIs(p, 'mixer');
  await k(p, 'dock.whole').click();
  await p.waitForFunction(() => !document.querySelector('.surface')?.offsetWidth || document.querySelector('.surface').closest('.rest'));
  await k(p, 'dock.whole').click();
  await p.waitForFunction(() => document.querySelector('.surface')?.offsetWidth);

  // ---- the dock is as high as a hand left it, also in the next visit
  const top = () => p.evaluate(() => document.querySelector('.dockhead').getBoundingClientRect().top), was = await top();
  await drag(p, [900, was], [900, was - 60]);
  assert.ok(Math.abs(await top() - (was - 60)) < 3, 'the dock is made higher by its edge');
  await p.reload();
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(() => { S88Surface.visit('mix'); });
  await p.waitForTimeout(400);
  assert.ok(Math.abs(await top() - (was - 60)) < 3, 'and it is so again');

  // ---- the browser is put away and comes back
  const browserOn = () => p.evaluate(() => !!document.querySelector('.finder')?.offsetWidth);
  const seen = await browserOn();
  await k(p, 'side').click();
  await p.waitForTimeout(200);
  assert.equal(await browserOn(), !seen);
  await p.context().close();

  assert.deepEqual(errors, [], 'no errors in the page');
  console.log('classic: ok');
} finally { await browser.close(); }
