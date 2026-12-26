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
  // the faders stand in one column, down to the master, and one says how loud it is while the hand is on it
  assert.equal(await p.evaluate(() => new Set([...document.querySelectorAll('.head > .pl-sl:not(.pan)')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.width].map(Math.round).join(); })).size), 1);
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
  const top = () => p.evaluate(() => document.querySelector('.dockhead').getBoundingClientRect().top), was = await top();
  await drag(p, [900, was], [900, was - 60]);
  assert.ok(Math.abs(await top() - (was - 60)) < 3, 'the dock is made higher by its edge');
  await p.reload();
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(() => { S88Surface.visit('mix'); });
  await p.waitForTimeout(400);
  assert.ok(Math.abs(await top() - (was - 60)) < 3, 'and it is so again');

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

  // ---- a group that is chosen and then gone leaves no page behind that cannot be drawn
  await p.evaluate(() => { S88C.exec('group.add', { name: 'Band' }); });
  await p.waitForTimeout(150);
  await k(p, 'hdgroup0').click().catch(() => p.locator('.head[data-bus=group0]').click());
  await k(p, 'dock.devices').click();
  await p.waitForTimeout(100);
  await k(p, 'undo').click();
  await p.waitForTimeout(200);
  assert.equal(await U(p, 'bus'), null);
  assert.deepEqual(errors, [], 'the song is drawn without the group');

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

  // ---- the menu of a part: beside the name of the chosen one, by the right button, and by Enter on what is chosen
  await p.evaluate(() => { S88Surface.visit('song'); document.querySelector('.surface').scrollLeft = 0; });
  await p.waitForTimeout(300);
  await k(p, 'sec0').click();
  for (const ask of [() => k(p, 'sec0.menu').click(), () => p.locator('.parts [data-k=sec1]').click({ button: 'right' }), () => p.locator('.parts [data-k=sec1]').press('Enter')]) {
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
  const whole = () => song(f, 'JSON.stringify([s.tracks, s.groups, s.fx, s.master])');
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
  { const at = await f.evaluate(() => { const r = [...document.querySelectorAll('[data-in=main] :is(.pl-knob, .pc-fd, .pc-sl)')].map(e => e.getBoundingClientRect()).find(r => r.width && r.top > 200 && r.bottom < 780); return [r.left + r.width / 2, r.top + r.height / 2]; }), was = await whole();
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
  await k(f, 'zoomfit').click();
  await f.waitForTimeout(200);
  assert.ok(await f.evaluate(() => { const r = document.querySelector('.roll'); return r.scrollWidth <= r.clientWidth + 1; }), 'the whole clip is in sight');
  assert.equal(await k(f, 'zoomfit').getAttribute('aria-disabled'), 'true');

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
  for (const [what, name] of [['.parts [data-k=sec0]', /^Repeat it/], ['.head [data-k=tr1]', /^Duplicate/]]) {
    const r = await f.locator(what).boundingBox(), touchPoints = [{ x: r.x + 10, y: r.y + 9 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    await pop.getByRole('menuitem', { name }).waitFor();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await f.waitForTimeout(150);
    assert.equal(await pop.count(), 1, 'a finger that rested leaves the menu open as it goes');
    await f.keyboard.press('Escape');
  }
  // ---- Replace on a phone: what is typed is searched for at once, and plays nothing
  await f.evaluate(() => { S88Surface.visit('t1.sound'); });
  await k(f, 'instrument.menu').tap();
  await pop.getByRole('menuitem', { name: /^Replace/ }).tap();
  await f.keyboard.type('flute');
  await f.waitForFunction(() => document.activeElement === document.querySelector('.finder input') && document.activeElement.value === 'flute');
  assert.equal(await f.evaluate(() => S88Surface.page.g.playing()), false);
  await f.context().close();

  assert.deepEqual(errors, [], 'no errors in the page');
  console.log('classic: ok');
} finally { await browser.close(); }
