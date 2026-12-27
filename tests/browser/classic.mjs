// The Song view as someone meets it who knows another studio: play, stop, a loop drawn on the ruler, mute and solo, the browser,
// the dock with its three tabs, a clip opened by a double click, the mixer. PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, home, root } from './site.mjs';
const browser = await chromium.launch(), errors = [];
const river = readFileSync(join(root, 'ui/songs/band-river-road.json'), 'utf8');
const S0 = JSON.parse(readFileSync(join(root, 'ui/songs/new-river.json'), 'utf8')); // (its kit has long names)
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

  // ---- the frame: one bar, a head for every track with the same things on it, and none for what they go through, which the mixer has
  assert.equal(await p.locator('.head[data-t]').count(), await song(p, 's.tracks.length'));
  for (const what of ['.name', '.m', '.s', '.r', '.lvl', '.rg.thin:not(.pan)', '.rg.pan', '.lanes', '.more']) {
    assert.equal(await p.locator('.head[data-t] ' + what).count(), await song(p, 's.tracks.length'), 'every head has ' + what);
  }
  assert.equal(await p.locator('.head:not([data-t])').count(), 0);
  // the faders stand in one column, and one says how loud it is while the hand is on it
  assert.equal(await p.evaluate(() => new Set([...document.querySelectorAll('.head > .rg.thin:not(.pan)')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.width].map(Math.round).join(); })).size), 1);
  const loud = () => p.evaluate(() => { const e = document.querySelector('[data-k=lv1]'); return [getComputedStyle(e, '::after').opacity, e.getAttribute('aria-valuetext')]; });
  assert.equal((await loud())[0], '0');
  await k(p, 'lv1').hover();
  assert.equal((await loud())[0], '1'); assert.match((await loud())[1], /dB/);
  assert.match(await k(p, 'pn1').getAttribute('data-short'), /^(C|\d+[LR])$/);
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
  assert.match(await p.locator('.dkof').innerText(), /^Bass · \S/, 'one name: whose, and which');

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
  // (the copy is what is chosen, once the page has drawn it)
  { const [x] = await at(1, 36); await p.waitForFunction(x => { const r = document.querySelector('.cell.full[aria-pressed=true]')?.getBoundingClientRect(); return r && r.left <= x && x < r.right; }, x); }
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

  // ---- several clips: Shift adds one and takes one away, and the hand and the keys do the same to all, in one step of undo
  { const steps = () => p.evaluate(() => S88Doc.history.length), chosen = n => p.waitForFunction(n => document.querySelectorAll('.cell.full[aria-pressed=true]').length === n, n, { timeout: 4000 }).catch(async () => { throw new Error(n + ' clips should be chosen, not ' + await p.locator('.cell.full[aria-pressed=true]').count()); }), undo = () => p.keyboard.press('ControlOrMeta+z');
    const both = async () => [await clips(1), await clips(2)], was = await both(), n = await steps(), has = (l, a, b) => l.some(c => c[0] === a && c[1] === b);
    await k(p, 'c1.1').click();
    await k(p, 'c2.1').click({ modifiers: ['Shift'] });
    await k(p, 'c1.2').click({ modifiers: ['Shift'] });
    await k(p, 'c4.1').click({ modifiers: ['Shift'] });
    await chosen(4);
    await k(p, 'c4.1').click({ modifiers: ['Shift'] });
    await chosen(3); // (pressed again with Shift, it is let go)
    await drag(p, await at(1, 5), await at(1, 9));
    let [bass, guitar] = await both();
    assert.ok(!has(bass, 4, 8) && has(bass, 8, 12) && has(bass, 12, 16) && has(guitar, 8, 12) && !has(guitar, 4, 8), 'dragged by one of them, all have moved: ' + JSON.stringify([bass, guitar]));
    assert.equal(await steps(), n + 1, 'in one step');
    await chosen(3); // (and are chosen still)
    await undo();
    assert.deepEqual(await both(), was);
    // the keys
    await k(p, 'c1.1').click();
    await k(p, 'c1.2').click({ modifiers: ['Shift'] });
    await p.keyboard.press('ArrowRight');
    assert.ok(!has(await clips(1), 4, 8) && !has(await clips(2), 4, 8), 'the arrow takes both along');
    await undo();
    assert.deepEqual(await both(), was);
    await k(p, 'c1.1').click();
    await k(p, 'c1.2').click({ modifiers: ['Shift'] });
    await p.keyboard.press('ControlOrMeta+c');
    await p.mouse.click(...await bar(p, '.nums', 37));
    await p.keyboard.press('ControlOrMeta+v');
    assert.ok(has(await clips(1), 36, 40) && has(await clips(2), 36, 40), 'both are put down at the playhead');
    assert.equal(await steps(), n + 1);
    await undo();
    // all of them
    await k(p, 'c1.1').click();
    await p.keyboard.press('ControlOrMeta+a');
    await chosen(await p.locator('.cell.full').count());
    await k(p, 'c1.2').click({ button: 'right' });
    await p.locator('.pl-pop h4').waitFor();
    assert.equal(await p.locator('.pl-pop h4').innerText(), await p.locator('.cell.full').count() + ' clips');
    await p.keyboard.press('Escape');
    const before = Date.now();
    await p.keyboard.press('Delete');
    await p.waitForFunction(() => !document.querySelector('.cell.full'));
    assert.ok(Date.now() - before < 4000, 'and it did not take long: ' + (Date.now() - before) + ' ms');
    assert.equal(await steps(), n + 1);
    await undo();
    assert.deepEqual(await both(), was);
    await k(p, 'c1.1').click();
    await chosen(1); // (one press chooses one)
  }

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
  await p.waitForTimeout(500); // (it has come back to its height)
  const top = () => p.evaluate(() => document.querySelector('.dockhead').getBoundingClientRect().top), was = await top();
  await drag(p, [900, was], [900, was + 60]); // (over a short song it begins as high as it goes)
  await p.waitForFunction(y => Math.abs(document.querySelector('.dockhead').getBoundingClientRect().top - y) < 3, was + 60, { timeout: 5000 }).catch(async () => assert.fail(`the dock is made lower by its edge: ${was} -> ${await top()}`));
  await p.reload();
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(() => { S88Surface.visit('mix'); });
  await p.waitForTimeout(400);
  assert.ok(Math.abs(await top() - (was + 60)) < 3, 'and it is so again');

  // ---- a key is for where the hand is: in the dock, the mixer or the browser none of them changes the clip chosen in the song
  await k(p, 'c1.1').click();
  await pressed(p, 'c1.1');
  const kept = () => song(p, 'JSON.stringify([s.tracks.map(t => t.patterns), s.scenes, s.sections])');
  const KEYS = ['Delete', 'Backspace', 'ArrowRight', 'ArrowLeft', 'ControlOrMeta+x', 'ControlOrMeta+d'];
  const harmless = async (where, press) => {
    const was = await kept();
    await press();
    for (const key of KEYS) await p.keyboard.press(key);
    await p.waitForTimeout(60);
    assert.equal(await kept(), was, where + ': the clip is left alone');
  };
  await k(p, 'dock.devices').click();
  await harmless('Devices', () => p.locator('.dv .dvhead, .dv [data-card] header').first().click({ position: { x: 4, y: 4 } }));
  await k(p, 'dock.mixer').click();
  await harmless('Mixer', () => p.locator('.mxst .foot').nth(1).click());
  if (!await p.locator('.finder').isVisible()) await k(p, 'side').click();
  await harmless('Browser', () => p.locator('.finder button').first().focus());
  // (and back on the song they are the clip's again)
  await k(p, 'c1.1').click();
  await p.keyboard.press('Delete');
  await p.waitForFunction(() => S88Cells.clips(S88.song, 1)[0].from !== 64);
  await p.waitForFunction(() => document.querySelector('[data-k=undo]').getAttribute('aria-disabled') === 'false');
  await p.keyboard.press('ControlOrMeta+z');

  // ---- one clip of a part is given a name, and the clip beside it keeps its own
  await k(p, 'c1.1').click();
  await p.evaluate(() => { const at = S88Cells.clips(S88.song, 1)[0].from / 16; S88C.exec('cell.split', { t: 1, at: at + 2 }); });
  await p.waitForTimeout(150);
  const named = () => p.evaluate(() => S88Cells.of(S88.song, 1).slice(0, 2).map(c => c.name)), first = await named();
  await p.mouse.click(...await at(1, 4), { button: 'right' });
  await p.getByRole('menuitem', { name: /^Rename/ }).click();
  await p.locator('.pl-pop input').fill('Walk');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(150);
  assert.deepEqual(await named(), ['Walk', first[1]], 'only the clip that was named');
  await p.keyboard.press('ControlOrMeta+z');
  await p.keyboard.press('ControlOrMeta+z');

  // ---- a clip moved by a key keeps the keyboard, and so does Undo at its end
  await k(p, 'c1.1').focus();
  await p.keyboard.press('Enter');
  await k(p, 'c1.1').click();
  await p.keyboard.press('Alt+ArrowRight');
  await p.waitForTimeout(150);
  assert.ok(await p.evaluate(() => document.activeElement?.matches('.cell.full[aria-pressed=true]')), 'the clip still has the keyboard');
  await k(p, 'undo').focus();
  for (let i = 0; i < 80 && await k(p, 'undo').getAttribute('aria-disabled') === 'false'; ++i) await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(() => document.activeElement?.dataset.k), 'undo', 'nothing left to undo, and the keyboard is still there');

  // ---- a bus that is chosen and then gone leaves no page behind that cannot be drawn
  await p.evaluate(() => { S88C.exec('bus.add', { name: 'Band' }); S88Surface.page.g.U.tab = 'mix'; S88Surface.page.g.paint(); });
  await p.waitForTimeout(150);
  await p.locator('[data-k^=stbus]', { hasText: 'Band' }).click();
  await k(p, 'dock.devices').click();
  await p.waitForTimeout(100);
  await k(p, 'undo').click();
  await p.waitForTimeout(200);
  assert.equal(await U(p, 'bus'), null);
  assert.deepEqual(errors, [], 'the song is drawn without the bus');

  // ---- a long song close up: every picture is no wider than a browser draws, and is there wherever one scrolls
  await p.evaluate(() => { const s = structuredClone(S88.song); for (const x of s.sections) x.repeat = 8; S88Doc.load(s); S88App.nav.open('song'); });
  await p.waitForTimeout(200);
  for (let i = 0; i < 12; ++i) await p.evaluate(() => S88C.exec('song.zoom', { by: 1.5 }));
  await p.evaluate(() => { const b = document.querySelector('.surface'); b.scrollLeft = b.scrollWidth * 0.6; });
  await p.waitForTimeout(250);
  const cover = await p.evaluate(() => { const box = document.querySelector('.surface').getBoundingClientRect(), cv = document.querySelector('.track[data-t] canvas'), r = cv.getBoundingClientRect(); return { px: cv.width, all: document.querySelector('.track[data-t]').offsetWidth, left: r.left <= box.left + 330, right: r.right >= box.right - 60 }; });
  assert.ok(cover.px < 8192 && cover.left && cover.right, 'the clips in sight are drawn: ' + JSON.stringify(cover));

  // ---- the dock's edge falls between two tracks, wherever a hand puts it
  await p.evaluate(() => { S88Surface.visit('t1.sound'); document.querySelector('.surface').scrollTop = 0; });
  const cut = () => p.evaluate(() => { const s = document.querySelector('.surface'), end = s.getBoundingClientRect().bottom; return [...s.querySelectorAll('.head')].filter(e => { const r = e.getBoundingClientRect(); return r.top < end - 1 && r.bottom > end + 1; }).length; });
  await p.waitForTimeout(400);
  assert.equal(await cut(), 0, 'no track is cut by the dock');
  for (const by of [-70, 45]) {
    const r = await p.locator('.za-grip.tall').boundingBox(), y = r.y + r.height / 2;
    await p.mouse.move(r.x + 400, y); await p.mouse.down(); await p.mouse.move(r.x + 400, y + by, { steps: 4 }); await p.mouse.up();
    await p.waitForTimeout(400);
    assert.equal(await cut(), 0, 'nor after its edge was dragged by ' + by);
  }

  // ---- the menu of a part: beside the name of the chosen one, by the right button, and by Enter where the keyboard has gone to it
  await p.evaluate(() => { S88Surface.visit('song'); document.querySelector('.surface').scrollLeft = 0; });
  await p.waitForTimeout(300);
  await k(p, 'sec0').click();
  for (const ask of [() => k(p, 'sec0.menu').click(), () => p.locator('.parts [data-k=sec1]').click({ button: 'right' }), async () => { for (const key of ['Tab', 'Shift+Tab', 'Enter']) await p.keyboard.press(key); }]) {
    await ask();
    await p.locator('.pl-pop').getByRole('menuitem', { name: /^Rename/ }).waitFor();
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.pl-pop').count(), 0);
  }

  // ---- one letter for each thing a hand does all day, from the song and from each tab of the dock
  const said = () => p.evaluate(() => document.querySelector('.say')?.textContent || '');
  const inTall = on => p.waitForFunction(on => /tall/.test(S88Surface.app.shell.name) === on, on, { timeout: 5000 });
  for (const place of ['', 'notes', 'sound', 'mix']) {
    await p.evaluate(place => { const { g } = S88Surface.page; g.U.t = 1; g.U.bus = null; if (place) g.TR.openAt(place, 1); else { g.U.shut = true; g.paint(); } document.activeElement?.blur(); }, place);
    await tabIs(p, { '': '', notes: 'clip', sound: 'devices', mix: 'mixer' }[place]);
    for (const [key, what] of [['m', 'mute'], ['s', 'solo']]) {
      const was = await song(p, 's.tracks[1].' + what);
      await p.keyboard.press(key);
      assert.equal(!!await song(p, 's.tracks[1].' + what), !was, key + ' in ' + (place || 'the song'));
      await p.keyboard.press('ControlOrMeta+z');
      assert.equal(!!await song(p, 's.tracks[1].' + what), !!was);
    }
    await p.keyboard.press('x');
    await tabIs(p, place === 'mix' ? '' : 'mixer');
    await p.keyboard.press('Shift+x');
    await inTall(true);
    await tabIs(p, 'mixer');
    await p.keyboard.press('Shift+x');
    await inTall(false);
    await tabIs(p, 'mixer');
    await p.keyboard.press('x');
    await tabIs(p, '');
  }
  const sideOn = () => p.evaluate(() => document.querySelector('[data-k=side]')?.getAttribute('aria-pressed'));
  const side = await sideOn();
  await p.keyboard.press('b');
  await p.waitForFunction(was => document.querySelector('[data-k=side]')?.getAttribute('aria-pressed') !== was, side);
  await p.keyboard.press('b');
  await p.waitForFunction(was => document.querySelector('[data-k=side]')?.getAttribute('aria-pressed') === was, side);
  await p.evaluate(() => S88Surface.page.g.goBar(3));
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => S88Surface.page.g.where() < 0.1);
  await pressed(p, 'tr1.lanes', false);
  await p.keyboard.press('a');
  await pressed(p, 'tr1.lanes');
  // (a track that has no movement yet asks what is to move)
  await p.locator('.pl-pop').getByRole('menuitem', { name: 'Level', exact: true }).waitFor();
  await p.keyboard.press('Escape');
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.press('a');
  await pressed(p, 'tr1.lanes', false);
  await p.keyboard.press('ControlOrMeta+s');
  await p.waitForFunction(() => /Songs, Yours/.test(document.querySelector('.say')?.textContent || ''));
  // (and what is undone is said in plain words)
  await p.keyboard.press('m');
  await p.keyboard.press('ControlOrMeta+z');
  await p.waitForFunction(() => /^Undone: [a-z]/.test(document.querySelector('.say')?.textContent || ''));
  assert.doesNotMatch(await said(), /[A-Z]{3}/, 'no capitals: ' + await said());

  // ---- the browser is put away and comes back
  const browserOn = () => p.evaluate(() => !!document.querySelector('.finder')?.offsetWidth);
  const seen = await browserOn();
  await k(p, 'side').click();
  await p.waitForTimeout(200);
  assert.equal(await browserOn(), !seen);
  await p.context().close();

  // ---- a second visit, for what is heard and followed: each thing done, and seen to have been done
  {
  const q = await open({ viewport: { width: 1440, height: 900 } });
  const at = () => q.evaluate(() => S88Surface.page.g.where()), until = (f, a) => q.waitForFunction(f, a, { timeout: 15000 });
  const level = () => q.evaluate(() => Math.max(...[...document.querySelectorAll('.head[data-t] .lvl')].map(e => e.loud || 0)));
  // (what the song is said to be, without a menu)
  for (const [id, words] of [['start', /./], ['tempo-menu', /101/], ['metre-menu', /4\/4/], ['key-menu', /B major/]]) assert.match(await k(q, id).evaluate(e => e.textContent + (e.getAttribute('aria-label') || '')), words);
  assert.equal(await q.locator('.bar .lvl').count() > 0, true, 'and how loud all of it is');

  // the clocks, the playhead and the meters go and stop together
  await q.evaluate(() => S88Surface.page.g.goBar(4));
  await q.keyboard.press('Space');
  await until(() => Math.max(...[...document.querySelectorAll('.head[data-t] .lvl')].map(e => e.loud || 0)) > 0.05);
  await until(() => S88Surface.page.g.where() > 4.4);
  await q.keyboard.press('Space');
  await until(() => !S88Surface.page.g.playing());
  const stood = await at(), clock = () => q.evaluate(() => [...document.querySelectorAll('.bar .clock, .bar .pos')].map(e => e.textContent).join(' ')), said1 = await clock();
  // (the meters fall, as meters do, and are at rest within two seconds)
  await q.waitForTimeout(2500);
  assert.equal(await at(), stood, 'the playhead stands'); assert.equal(await clock(), said1); assert.ok(await level() < 0.02);

  // nothing blinks: whatever is made again has its clocks, meters and playhead in the same frame
  await q.evaluate(() => {
    const { port1, port2 } = new MessageChannel(), blank = window.blank = [];
    // (after all that a frame runs, as it is on the screen)
    port1.onmessage = () => {
      if (![...document.querySelectorAll('.bar .pos')].every(e => e.textContent)) blank.push('a clock');
      if (![...document.querySelectorAll('.surface .head2')].every(e => e.style.transform)) blank.push('the playhead');
      if (![...document.querySelectorAll('.lvl')].every(e => e.loud != null)) blank.push('a meter');
      if (window.blank === blank) requestAnimationFrame(() => port2.postMessage(0));
    };
    port2.postMessage(0);
  });
  for (const key of ['Space', 'm', 'm', 'x', 'x', 'b', 'b', 'Space', 'Enter']) { await q.keyboard.press(key); await q.waitForTimeout(250); }
  assert.deepEqual(await q.evaluate(() => { const b = window.blank; window.blank = null; return [...new Set(b)]; }), []);

  // what the mouse has pressed is not pressed again by Space, which plays; a control that the keyboard went to is
  await k(q, 'tr2.mute').click();
  await q.keyboard.press('Space');
  await until(() => S88Surface.page.g.playing());
  assert.equal(!!await song(q, 's.tracks[2].mute'), true, 'Space leaves Mute as the mouse set it');
  await q.keyboard.press('Space');
  await until(() => !S88Surface.page.g.playing());
  await q.keyboard.press('Tab');
  await q.keyboard.press('Shift+Tab');
  await q.keyboard.press('Space');
  assert.equal(!!await song(q, 's.tracks[2].mute'), false, 'by Tab, Space presses it');
  assert.equal(await q.evaluate(() => S88Surface.page.g.playing()), false);
  // also when the page is made again while it is held down, by Space or by the mouse
  const again = async () => assert.equal(await q.evaluate(async () => { const was = document.querySelector('[data-k="tr2.mute"]'); S88C.exec('track.pan', { t: 2, value: S88.song.tracks[2].pan + 1 }); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); return was.isConnected; }), false); // (a head is made again when its track has changed)
  await q.keyboard.down('Space'); await again(); await q.keyboard.up('Space');
  assert.equal(!!await song(q, 's.tracks[2].mute'), true, 'Space, the page made again under it');
  { const m = await q.evaluate(() => { const { x, y } = document.querySelector('[data-k="tr2.mute"]').getBoundingClientRect(); return { x, y }; }); await q.mouse.move(m.x + 5, m.y + 5); await q.mouse.down(); await again(); await q.mouse.up(); }
  assert.equal(!!await song(q, 's.tracks[2].mute'), false, 'the mouse, the page made again under it');
  assert.equal(await q.evaluate(() => S88Surface.page.g.playing()), false);

  // a loop is heard again: the playhead comes back by itself
  { const a = await bar(q, '.loops', 5); await drag(q, [a[0] - 3, a[1]], [a[0] + 3, a[1]]); }
  if (!(await loop(q)).on) await q.keyboard.press('l');
  const l = await loop(q);
  await q.evaluate(b => S88Surface.page.g.goBar(b), l.from);
  await q.keyboard.press('Space');
  await until(() => { const w = window, b = S88Surface.page.g.where(); const back = w.classicWas != null && b < w.classicWas - 0.3; w.classicWas = b; return back; });
  await q.keyboard.press('Space');
  await q.keyboard.press('l');

  // the wheel with Cmd makes the bars wider at the hand, and heads, ruler and clips stay in line however it is scrolled
  const nine = await bar(q, '.track[data-t="2"]', 9), under = () => q.evaluate(x => { const { g } = S88Surface.page, r = document.querySelector('.track[data-t="2"]').getBoundingClientRect(); return (x - r.left) / g.U.ppb; }, nine[0]);
  const before = await under(), narrow = await U(q, 'ppb');
  await q.mouse.move(...nine);
  await q.keyboard.down('ControlOrMeta');
  for (let i = 0; i < 4; ++i) { await q.mouse.wheel(0, -60); await q.waitForTimeout(60); }
  await q.keyboard.up('ControlOrMeta');
  await q.waitForTimeout(400);
  assert.ok(await U(q, 'ppb') > narrow * 1.2, 'the bars are wider');
  assert.ok(Math.abs(await under() - before) < 0.06, `bar 9 stays under the hand: ${before} ${await under()}`);
  await q.keyboard.down('Shift');
  await q.mouse.wheel(0, 240);
  await q.keyboard.up('Shift');
  await q.mouse.wheel(0, 200);
  await q.waitForTimeout(400);
  const lines = await q.evaluate(() => {
    const y = e => Math.round(e.getBoundingClientRect().top), x = e => e.getBoundingClientRect().left, out = [];
    for (const h of document.querySelectorAll('.head[data-t]')) out.push(Math.abs(y(h) - y(document.querySelector(`.track[data-t="${h.dataset.t}"]`))));
    const { g } = S88Surface.page, box = document.querySelector('.surface');
    return { rows: Math.max(...out), ruler: Math.abs(x(document.querySelector('.bars, [data-k=bars]')) - x(document.querySelector('.track[data-t="2"]'))), along: box.scrollLeft, down: box.scrollTop, ppb: g.U.ppb };
  });
  assert.ok(lines.rows <= 1 && lines.ruler <= 1, 'in line: ' + JSON.stringify(lines));
  assert.ok(lines.along > 0, 'Shift and the wheel go along the song');
  await k(q, 'fit').click();
  await q.evaluate(() => { document.querySelector('.surface').scrollTop = 0; });

  // a track that is not the chosen one is heard alone, and stays not chosen; one at a time is ready to record
  const chosen1 = await U(q, 't');
  await k(q, 'tr3.solo').click();
  assert.equal(!!await song(q, 's.tracks[3].solo'), true);
  assert.equal(await U(q, 't'), chosen1, 'to solo a track does not choose it');
  await k(q, 'tr3.solo').click();
  await k(q, 'tr1.arm').click(); await pressed(q, 'tr1.arm');
  await k(q, 'tr2.arm').click(); await pressed(q, 'tr2.arm'); await pressed(q, 'tr1.arm', false);
  await k(q, 'tr2.arm').click(); await pressed(q, 'tr2.arm', false);

  // a clip is cut at the playhead by a key; and a press where there is no clip opens nothing
  const cells = t => q.evaluate(t => S88Cells.clips(S88.song, t).map(c => [c.from / 16, c.to / 16].join('-')).join(' '), t), three = await cells(3);
  await q.locator('.track[data-t="3"] .cell.full').first().click();
  await q.evaluate(() => S88Surface.page.g.goBar(6));
  await q.keyboard.press('ControlOrMeta+e');
  assert.match(await cells(3), /^4-6 6-8 /, 'cut in two');
  await q.keyboard.press('ControlOrMeta+z');
  assert.equal(await cells(3), three);
  await q.mouse.click(...await bar(q, '.track[data-t="3"]', 2));
  await q.waitForTimeout(400);
  assert.equal(await tab(q), '', 'where nothing is, a clip is made and the dock stays shut');
  assert.notEqual(await cells(3), three);
  await q.keyboard.press('Escape');
  await q.keyboard.press('ControlOrMeta+z');
  assert.equal(await cells(3), three);
  await q.locator('.track[data-t="3"] .cell.full').first().dblclick();
  await tabIs(q, 'clip');
  await until(() => document.querySelector('.roll') && S88Surface.page.g.U.t === 3);

  // the devices of the singer, in the order that the sound goes; and an effect put in, turned off, moved and taken out
  await k(q, 'tr3').dblclick();
  await tabIs(q, 'devices');
  await q.locator('.dv [data-card]').first().waitFor();
  const cards = await q.evaluate(() => [...document.querySelectorAll('.dv [data-card]')].map(e => e.dataset.card.replace(/\d.*$/, '')));
  assert.equal(cards.filter(x => !x.startsWith('lyrics'))[0], 'device', cards.join()); assert.ok(cards[0].startsWith('lyrics'), 'the words first: ' + cards.join()); assert.equal(cards.filter(c => !['keys', 'record', 'loops'].includes(c)).at(-1), 'channelt', cards.join());
  const effects = t => song(q, `s.tracks[${t}].inserts.filter(x => x?.type && x.type !== 'OFF').map(x => x.type + (x.on === false || x.on === 0 || x.bypass ? ' off' : '')).join()`);
  await k(q, 'tr1').dblclick();
  await until(() => S88Surface.page.g.U.t === 1 && document.querySelector('[data-card^=device1]'));
  const had = await effects(1), n = had ? had.split(',').length : 0;
  await k(q, 'addfx').click();
  await q.locator('.pl-pop').getByRole('menuitem', { name: 'Phaser', exact: true }).click();
  await until(n => S88.song.tracks[1].inserts.filter(x => x?.type && x.type !== 'OFF').length === n + 1, n);
  const put = await effects(1);
  assert.match(put, /PHASER$/i);
  const phaser = name => q.evaluate(name => { const all = [...document.querySelectorAll('.dv [data-card^=fx1]')], e = all.find(e => /phaser/i.test(e.textContent)); if (name) e.querySelector(name).click(); return [all.indexOf(e), all.length]; }, name);
  await until(() => [...document.querySelectorAll('.dv [data-card^=fx1]')].some(e => /phaser/i.test(e.textContent)));
  await phaser('.power');
  assert.notEqual(await effects(1), put, 'turned off');
  await phaser('.power');
  assert.equal(await effects(1), put, 'and on');
  if (n) {
    await phaser('[data-k$=".earlier"]');
    assert.doesNotMatch(await effects(1), /PHASER$/i, 'one earlier');
    await q.keyboard.press('ControlOrMeta+z');
    assert.equal(await effects(1), put);
  }
  await until(() => /phaser/i.test([...document.querySelectorAll('.dv [data-card^=fx1]')].at(-1)?.textContent));
  await phaser('[data-k$=".remove"]');
  assert.equal(await effects(1), had);

  // The right button on a lane's name: the same menu as its three dots, and the list of lanes where it has none
  {
    const words = () => q.locator('.pl-pop [role^=menuitem]').allTextContents(), lane = name => q.locator('.left .rh').filter({ hasText: name });
    await k(q, 'tr1.lanes').click();
    if (!await lane('Pan').count()) { if (await q.locator('.pl-pop').count() === 0) await k(q, 'tr1.addlane').click(); await q.locator('.pl-pop [role^=menuitem]').filter({ hasText: /^Pan$/ }).click(); }
    await lane('Pan').locator('button:not(.lane-x)').last().click(); // (the very last puts the lane away)
    const dots = await words();
    await q.keyboard.press('Escape');
    await lane('Pan').locator('b').click({ button: 'right' });
    assert.deepEqual(await words(), dots);
    assert.ok(dots.length > 5, dots.join());
    await q.keyboard.press('Escape');
    await lane('Chords').locator('b').click({ button: 'right' });
    assert.ok((await words()).some(l => /^Tempo/.test(l)), (await words()).join());
    await q.keyboard.press('Escape');
    await k(q, 'undo').click();
    await k(q, 'tr1.lanes').click();
    await q.keyboard.press('Escape');
  }

  // The track that is chosen stands whole over the dock, also when it is chosen in the mixer
  {
    const whole = t => q.waitForFunction(t => {
      const box = document.querySelector('[data-in=main] .surface'), at = box.querySelector(`.head[data-t="${t}"]`).getBoundingClientRect(), all = box.getBoundingClientRect();
      return at.top >= box.querySelector('.rowtop').getBoundingClientRect().bottom - 1 && at.bottom <= all.top + box.clientHeight + 1;
    }, t, { timeout: 4000 });
    const last = await q.evaluate(() => window.S88.song.tracks.length - 1);
    if (!await q.locator('.mxst').count()) await k(q, 'dock.mixer').click();
    await k(q, 'stt' + last).click();
    await whole(last);
    await k(q, 'stt0').click();
    await whole(0);
    await k(q, 'dock.devices').click();
    await k(q, 'tr1').click();
    // (its pane has arrived, and has the front)
    await q.waitForFunction(() => /^t1\b/.test(window.S88Surface.app.state.front));
  }

  // F6 goes round the parts of the window, and out of the browser again; Shift goes the other way
  {
    const part = () => q.evaluate(() => { const e = document.activeElement; return e.closest('.finder') ? 'browser' : e.closest('.bar') ? 'bar' : e.closest('.za-f')?.dataset.in; });
    await k(q, 'tr1').focus();
    const round = [await part()];
    do { await q.keyboard.press('F6'); round.push(await part()); } while (round.at(-1) !== round[0] && round.length < 9);
    assert.equal(round.at(-1), round[0], round.join());
    for (const name of ['bar', 'browser', 'dock']) assert.ok(round.includes(name), round.join());
    assert.equal(new Set(round).size, round.length - 1, round.join());
    await q.keyboard.press('Shift+F6');
    assert.equal(await part(), round.at(-2));
  }

  // Song and Map are one song: the bar stands still between them, and what is chosen, the place and the loop go along
  {
    const bars = () => q.evaluate(() => Object.fromEntries([...document.querySelectorAll('header.bar [data-k]:not([data-k=side]), header.bar .lcd')].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.k || e.className, [r.x, r.y, r.width].map(Math.round).join()]; })));
    const same = async () => [await loop(q), await q.evaluate(() => { const g = S88Surface.page.g; return [g.U.t, g.where(), document.querySelector('.song').textContent]; })];
    await q.evaluate(() => { S88C.exec('transport.loopBars', { from: 4, to: 8 }); S88Surface.page.g.goBar(6); });
    assert.equal((await loop(q)).on, true);
    const song = await bars(), was = await same();
    await q.locator('header.bar').getByText('Map', { exact: true }).click();
    await until(() => /map/.test(S88Surface.app.shell.effective));
    assert.deepEqual(await bars(), song);
    assert.deepEqual(await same(), was);
    await q.locator('header.bar').getByText('Song', { exact: true }).click();
    await until(() => /classic/.test(S88Surface.app.shell.effective));
    assert.deepEqual(await bars(), song);
    assert.deepEqual(await same(), was);
    await q.evaluate(() => S88C.exec('transport.loopOff'));
  }

  // the strip and the head say the same, whichever of them is turned
  await q.evaluate(() => S88Surface.visit('mix'));
  await tabIs(q, 'mixer');
  await k(q, 'mx.menu').click();
  assert.deepEqual(await q.locator('.pl-pop [role=menuitem]').allTextContents(), ['Console', 'Balance levels', 'Compare from here', 'Add bus', 'New bus with an effect']);
  await q.keyboard.press('Escape');
  await q.locator('.mxst [data-k="tr2.mute"]').click();
  await until(() => [...document.querySelectorAll('[data-k="tr2.mute"]')].length === 2 && [...document.querySelectorAll('[data-k="tr2.mute"]')].every(e => e.getAttribute('aria-pressed') === 'true'));
  await q.keyboard.press('ControlOrMeta+z');
  const pan = () => q.evaluate(() => [document.querySelector('[data-k=mxpant2]'), document.querySelector('.head [data-k=pn2]')].map(e => (e.matches('[aria-valuetext]') ? e : e.querySelector('[aria-valuetext]') || e).getAttribute('aria-valuetext') || e.textContent));
  await k(q, 'pn2').focus();
  await q.keyboard.press('ArrowRight');
  await q.waitForTimeout(300);
  { const [a, b] = await pan(); assert.equal(a, b, 'the strip and the head say one pan'); }
  await q.keyboard.press('ControlOrMeta+z');

  // three points of the level are drawn, and the fader goes where they go
  await q.evaluate(() => { const { g } = S88Surface.page; g.U.shut = true; g.U.t = 1; g.paint(); document.activeElement?.blur(); });
  await q.keyboard.press('a');
  await q.locator('.pl-pop').getByRole('menuitem', { name: 'Level', exact: true }).click();
  await q.waitForFunction(() => { const l = S88.song.automation.at(-1); return l?.target.track === 1 && !l.points.length && document.querySelector(`.curve[data-lane="${l.id}"]`); });
  const lanes = () => song(q, 'JSON.stringify(s.automation)');
  const drawn = await lanes(), line = await q.evaluate(() => { const r = document.querySelector(`.curve[data-lane="${S88.song.automation.at(-1).id}"]`).getBoundingClientRect(); return [r.left, r.top, r.height, S88Surface.page.g.U.ppb]; });
  for (const [b, v] of [[4, 0.1], [5, 0.9], [6, 0.1]]) await q.mouse.click(line[0] + b * line[3], line[1] + line[2] * v);
  await q.waitForTimeout(200);
  assert.notEqual(await lanes(), drawn, 'the points are in the song');
  const fader = () => q.evaluate(() => { const e = document.querySelector('.head [data-k=lv1]'); return e.value ?? e.getAttribute('aria-valuenow'); });
  const still1 = await fader();
  await q.evaluate(() => S88Surface.page.g.goBar(4));
  await q.keyboard.press('Space');
  await until(was => { const e = document.querySelector('.head [data-k=lv1]'); return (e.value ?? e.getAttribute('aria-valuenow')) !== was; }, still1);
  await q.keyboard.press('Space');

  // a sound that is heard in the browser is not in the song until it is dropped on a track
  const patches = () => song(q, 'JSON.stringify(s.tracks.map(t => t.patch?.name))'), was18 = await patches(), kept18 = await song(q, 's.tracks.length');
  await q.evaluate(() => S88Surface.finder.open('patches:flute-model', ''));
  const found = q.locator('.finder .browser-lists [data-id="lib/sounds/patches:flute-model"]');
  await found.waitFor();
  await q.waitForTimeout(800);
  await found.hover();
  await q.waitForTimeout(800);
  assert.equal(await patches(), was18, 'to hear it changes nothing');
  { const to = await k(q, 'tr5').boundingBox(), x = to.x + 60, y = to.y + 14;
    await found.hover();
    await q.mouse.down();
    await q.mouse.move(400, y, { steps: 4 });
    for (let i = 0; i < 30 && !await q.locator('.dropmark').count(); ++i) { await q.mouse.move(x + i % 3, y); await q.waitForTimeout(100); }
    await q.locator('.dropmark').waitFor();
    await q.mouse.up(); }
  await until(was => JSON.stringify(S88.song.tracks.map(t => t.patch?.name)) !== was, was18);
  assert.match(await song(q, 's.tracks[5].patch.name'), /flute/i, 'dropped on the head of a track it is that track\'s');
  assert.equal(await song(q, 's.tracks.length'), kept18);
  await q.evaluate(() => S88App.undo());
  assert.equal(await patches(), was18);

  // a studio is a window over the song, and closing it gives the song back as it was
  await q.evaluate(() => { document.activeElement?.blur(); document.querySelector('.surface').scrollTop = 60; S88Surface.page.g.U.t = 4; S88Surface.page.g.U.shut = true; S88Surface.page.g.paint(); });
  const place1 = () => q.evaluate(() => [S88Surface.page.g.U.t, S88Surface.page.g.U.ppb, document.querySelector('.surface').scrollTop, S88Surface.page.g.U.shut].join()), whole1 = await song(q, 'JSON.stringify(s)');
  await q.waitForTimeout(300);
  const left = await place1();
  await q.evaluate(() => S88C.exec('go.place', { id: 'room:score/in' }));
  await q.locator('.room .r-score').waitFor();
  await q.keyboard.press('Escape');
  await q.locator('.room').waitFor({ state: 'detached' });
  await q.waitForTimeout(400);
  assert.equal(await place1(), left, 'the song is where it was');
  assert.equal(await song(q, 'JSON.stringify(s)'), whole1);

  // thirty tracks: every address of the dock comes back, no name is cut, and it plays on while the hand goes about
  await q.evaluate(() => { for (let i = 0; S88.song.tracks.length < 30 && i < 40; ++i) S88C.exec('track.add', { mode: 0 }); });
  await until(() => document.querySelectorAll('.head[data-t]').length === S88.song.tracks.length);
  assert.match(await q.evaluate(() => document.querySelector('.say').textContent), /^Added Poly 30$/, 'a name is said as it is written');
  const many = await song(q, 's.tracks.length');
  assert.ok(many >= 16, 'many tracks: ' + many);
  await q.locator('.head[data-t="0"] .name').click();
  await q.keyboard.press('Space');
  await until(() => S88Surface.page.g.playing());
  for (const [hash, shows, t] of [['t2.notes', 'clip', 2], [`t${many - 1}.sound`, 'devices', many - 1], ['mix', 'mixer', null], ['song', '', null]]) {
    await q.evaluate(h => { location.hash = h; }, hash);
    await tabIs(q, shows);
    if (t != null) assert.equal(await U(q, 't'), t, hash);
    await q.mouse.move(700, 300);
    await q.mouse.wheel(0, 300);
    await q.waitForTimeout(150);
    assert.equal(await q.evaluate(() => S88Surface.page.g.playing()), true, 'it plays on at ' + hash);
  }
  await q.keyboard.press('Space');
  const cut = await q.evaluate(() => [...document.querySelectorAll('.head .name, .head .nm')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
  assert.deepEqual(cut, [], 'no name of a track is cut');
  await q.context().close();
  }

  // ---- the rows of a kit have their names whole, on the desk and on a phone
  const kits = JSON.stringify(S0);
  for (const size of [{ viewport: { width: 1440, height: 900 } }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]) {
    const d = await open(size);
    await d.evaluate(j => { S88Doc.load(S88Schema.migrate(JSON.parse(j))); const { g } = S88Surface.page, t = S88.song.tracks.findIndex(t => t.mode === 3); g.TR.openCell(S88.song.sections.findIndex((_, k) => g.patAt(k, t) >= 0), t); }, kits);
    await d.locator('.nerow .nen').first().waitFor();
    await d.waitForTimeout(300);
    const names = await d.evaluate(() => [...document.querySelectorAll('.nerow .nen')].map(e => [e.textContent, e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1]));
    assert.ok(names.some(([n]) => n === 'Room open hat')); assert.deepEqual(names.filter(x => x[1]), []);
    await d.context().close();
  }

  // ---- a finger that scrolls the page over a fader, a knob or an effect changes nothing. Across, or after a rest, it turns it
  const f = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, '#mix'), cdp = await f.context().newCDPSession(f);
  const finger = async (from, to, rest = 0) => {
    const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await send('touchStart', ...from);
    if (rest) await f.waitForTimeout(rest);
    for (let i = 1; i <= 8; ++i) { await send('touchMove', from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8); await f.waitForTimeout(16); }
    await send('touchEnd');
    await f.waitForTimeout(200);
  };
  const whole = () => song(f, 'JSON.stringify([s.tracks, s.buses, s.master])');
  for (const [place, what] of [['mix', '[data-in=main] [role=slider]'], ['t1.sound', '[data-in=main] [role=slider]'], ['t1.sound', '[data-in=main] .mp-grab .mp-ring']]) {
    await f.evaluate(x => { S88Surface.visit(x); }, place);
    await f.waitForTimeout(700);
    const spots = await f.evaluate(q => [...document.querySelectorAll(q)].map(e => e.getBoundingClientRect()).filter(r => r.width && r.top > 200 && r.bottom < 780).slice(0, 4).map(r => [r.left + r.width / 2, r.top + r.height / 2]), what);
    assert.ok(spots.length, place + ' has controls in sight');
    for (const [x, y] of spots) {
      const was = await whole();
      for (const by of [-160, 90]) await finger([x, y], [x, y + by]);
      assert.equal(await whole(), was, `${place}: a finger that goes up and down the page turns nothing, at ${Math.round(x)}, ${Math.round(y)}`);
      await f.evaluate(() => { for (const e of document.querySelectorAll('[data-in=main] *')) if (e.scrollTop) e.scrollTop = 0; });
      await f.waitForTimeout(80);
    }
  }
  { const at = await f.evaluate(() => { const r = [...document.querySelectorAll('[data-in=main] .rg')].map(e => e.getBoundingClientRect()).find(r => r.width && r.top > 200 && r.bottom < 780); return [r.left + r.width / 2, r.top + r.height / 2]; }), was = await whole();
    await finger(at, [at[0] + 6, at[1] + 60], 400);
    assert.notEqual(await whole(), was, 'after a rest on it the finger has the knob'); }
  { await f.evaluate(() => { for (const e of document.querySelectorAll('[data-in=main] *')) if (e.scrollTop) e.scrollTop = 0; });
    const at = await f.evaluate(() => { const r = document.querySelector('[data-in=main] .mp-grab .mp-ring').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), was = await whole();
    await finger(at, [at[0] + 50, at[1]]);
    assert.notEqual(await whole(), was, 'a finger that goes across moves what is played, in the picture of the instrument'); }
  // ---- on a phone the clip and the devices say whose they are, and Fit has the clip in the window from end to end
  await f.evaluate(() => { S88Surface.visit('t1.notes'); });
  await f.waitForTimeout(500);
  assert.match(await f.locator('.dkline').innerText(), /^Bass · \S/);
  // (a clip of one bar is whole when it opens. A longer one is not)
  // (on a phone Fit is in the View menu)
  const fit = async () => { await k(f, 'notes:view').click(); return f.locator('.pl-pop').getByRole('menuitem', { name: /^Fit clip/ }); }, isFit = async () => { const x = await fit(), off = await x.isDisabled(); await f.keyboard.press('Escape'); return off; };
  assert.ok(await isFit());
  await f.evaluate(() => { S88Surface.visit('t5.notes'); });
  await f.waitForTimeout(500);
  assert.ok(await f.evaluate(() => { const r = document.querySelector('.roll'); return r.scrollWidth > r.clientWidth + 1; }), 'four bars go on past the side');
  await (await fit()).click();
  await f.waitForTimeout(200);
  assert.ok(await f.evaluate(() => { const r = document.querySelector('.roll'); return r.scrollWidth <= r.clientWidth + 1; }), 'the whole clip is in sight');
  assert.ok(await isFit());

  // ---- a part of the song has its menu by touch: chosen, and pressed again; or a rest on it. So has a track
  await f.evaluate(() => { S88Surface.visit('song'); });
  await f.waitForTimeout(400);
  const pop = f.locator('.pl-pop');
  await f.evaluate(() => { const { g } = S88Surface.page; g.U.k = 0; g.paint(); });
  await f.locator('.parts [data-k=sec1]').tap();
  assert.equal(await pop.count(), 0, 'one press chooses a part');
  const dots = f.locator('.parts [data-k="sec1.menu"]'), size = await dots.boundingBox();
  assert.ok(size.width >= 44 && size.height >= 44, 'its menu is as large as a finger: ' + JSON.stringify(size));
  await dots.tap();
  assert.equal(await pop.getByRole('menuitem', { name: /^Rename/ }).count(), 1);
  await f.keyboard.press('Escape');
  assert.equal(await f.evaluate(() => document.activeElement.dataset.k), 'sec1.menu', 'and the keyboard is back on it');
  for (const [what, name] of [['.parts [data-k=sec0]', /^Duplicate linked/], ['.head [data-k=tr1]', /^Duplicate/]]) {
    const r = await f.locator(what).boundingBox(), touchPoints = [{ x: r.x + 10, y: r.y + 9 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    await pop.getByRole('menuitem', { name }).waitFor();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await f.waitForTimeout(150);
    assert.equal(await pop.count(), 1, 'a finger that rested leaves the menu open as it goes');
    await f.keyboard.press('Escape');
  }
  // a long name of a song is whole, and a chord is as high as a finger
  const own = await f.evaluate(() => S88.song.name);
  await f.evaluate(() => { S88C.exec('song.name', { value: 'QUARTERLY RESULTS' }); });
  await f.waitForFunction(() => /Quarterly results/.test(document.querySelector('.rowtop .song')?.textContent));
  assert.equal(await f.evaluate(() => { const e = document.querySelector('.rowtop .song span'); return e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1; }), false);
  assert.ok((await f.evaluate(() => document.querySelector('.chd').closest('.xrow').offsetHeight)) >= 44);
  await f.evaluate(() => S88C.exec('edit.undo'));
  assert.equal(await f.evaluate(() => S88.song.name), own);
  // ---- Replace on a phone: what is typed is searched for at once, and plays nothing
  await f.evaluate(() => { S88Surface.visit('t1.sound'); });
  await k(f, 'instrument.menu').tap();
  await pop.getByRole('menuitem', { name: /^Replace/ }).tap();
  await f.keyboard.type('flute');
  await f.waitForFunction(() => document.activeElement === document.querySelector('.finder input') && document.activeElement.value === 'flute');
  assert.equal(await f.evaluate(() => S88Surface.page.g.playing()), false);
  // ---- on a phone nothing in the mixer crosses the border of what it is in, and the Map has the same mixer as the song
  {
    const crosses = (box, inside) => f.evaluate(([box, inside]) => [...document.querySelectorAll(box)].filter(e => e.checkVisibility()).flatMap(e => {
      const r = e.getBoundingClientRect();
      return [...e.querySelectorAll(inside)].filter(x => { const q = x.getBoundingClientRect(); return q.width && (q.left < r.left - 0.5 || q.right > r.right + 0.5 || q.bottom > r.bottom + 0.5); }).map(x => (e.dataset.card || e.className) + ': ' + (x.dataset.k || x.className || x.tagName));
    }), [box, inside]);
    const all = 'button, select, input, output, em, .pl-sl, .pl-fd, .foot';
    await f.evaluate(() => { location.hash = '#mix'; });
    await f.locator('.mxall.lines').waitFor();
    assert.deepEqual(await crosses('.mxln', all), []);
    const high = await f.locator('.mxln').evaluateAll(l => [...new Set(l.map(e => e.offsetHeight))]);
    assert.equal(high.length, 1, 'rows of ' + high);
    await k(f, 'stt0').tap();
    await f.locator('.mxone').waitFor();
    assert.deepEqual(await crosses('.mxone .mxst', all), []);
    const left = await f.locator('.mxone :is(.mxr.out em, .mxs .rg > b, .panr .rg > b)').evaluateAll(l => [...new Set(l.filter(e => e.offsetWidth).map(e => Math.round(e.getBoundingClientRect().left)))]);
    assert.equal(left.length, 1, 'names that begin at ' + left);
    await f.locator('.mxwrap button').first().tap();
    await k(f, 'mx.menu').tap(); await f.getByRole('menuitem', { name: 'Console', exact: true }).tap();
    await f.locator('.g-mod').first().waitFor();
    assert.deepEqual(await crosses('.g-mod', all), []);
    await f.locator('.mxwrap button').first().tap();
    await f.getByRole('button', { name: 'Map', exact: true }).tap();
    await f.waitForTimeout(600);
    await f.evaluate(() => { location.hash = '#mix'; });
    await f.locator('.mxall.lines').waitFor();
    await f.evaluate(() => { location.hash = '#t0.strip'; });
    await f.locator('.g-mod.strip').first().waitFor();
    await f.waitForTimeout(400);
    assert.deepEqual(await crosses('.g-mod.strip', all), []);
  }
  await f.context().close();

  assert.deepEqual(errors, [], 'no errors in the page');
  console.log('classic: ok');
} finally { await browser.close(); }
