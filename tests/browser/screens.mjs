// The screens of a song: Arrange is the first tab, then Clip, the instrument by name, FX and Mix. Each has the whole window, only
// the screen itself scrolls, and Escape goes back to Arrange from any of them. A clip is chosen by a press and opened by two, Cut
// takes the notes that are chosen, and a track is moved by its head.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--disable-audio-output'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
/** @type {string[]} */
const faults = [];
p.setDefaultTimeout(6000);
p.on('pageerror', (/** @type {Error} */ e) => faults.push(e.message));
await p.goto(home());
await p.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole, null, { timeout: 40000 });
await p.waitForTimeout(700);
const k = (/** @type {string} */ name) => p.locator(`[data-k="${name}"]`);
const now = () => p.evaluate(() => {
  /** @typedef {{ name: string, patterns: { notes: object[] }[] }} Track */
  const { U } = Reflect.get(window, 'S88Surface').page.g;
  /** @type {Track[]} */
  const tracks = Reflect.get(window, 'S88').song.tracks;
  return { t: U.t, tab: U.tab, shut: !!U.shut, chosen: U.sel?.length || 0, names: tracks.map(q => q.name).join(),
    notes: tracks[U.t]?.patterns.map(q => q.notes.length).join() };
});
const settle = () => p.waitForTimeout(250);

// ---- the tabs
await k('tr2').click();
await k('dock.devices').click();
await settle();
const name = await p.evaluate(() => Reflect.get(window, 'S88Surface').page.g.DV.nameOf(2));
assert.deepEqual(await p.locator('.dktabs [role=tab]').allTextContents(), ['Arrange', 'Clip', name, 'FX', 'Mix']);
assert.equal(await p.locator('[data-k="dock.mods"]').count(), 0, 'mods tab removed');
assert.equal(await p.locator('.body.dv :is([data-card^=lfos], [data-card=keys], [data-card=record], [data-card=loops])').count(), 0, 'the instrument, and nothing else');
await k('mover.3').click();
await settle();
assert.equal((await now()).tab, 'sound');
assert.equal(await p.locator('.body.dv [data-card^=lfos]').count(), 1, 'inline LFO opens on direct click');
await p.locator('[data-k="lfoto"]').waitFor();
await k('lfo.close').click();
await settle();
assert.equal(await p.locator('.body.dv [data-card^=lfos]').count(), 0, 'inline LFO closes cleanly');
await k('dock.fx').click();
await settle();
const had = await p.locator('.body.dv .lg-cell.occupied').count();
await p.locator('.body.dv .lg-empty').first().click();
await p.locator('[data-lab="VERBLAB"]').click();
await p.waitForTimeout(500);
assert.equal(await p.locator('.body.dv .lg-cell.occupied').count(), had + 1, 'one press adds a lab');
await p.keyboard.press('Meta+z');

// ---- Escape is the way back to Arrange, and the song is where it was
const song = () => p.locator('.za-f[data-in=main]:not(.rest) .surface');
for (const tab of ['clip', 'devices', 'fx', 'mixer']) {
  await k('dock.' + tab).click();
  await settle();
  assert.equal((await now()).shut, false, tab);
  assert.equal(await song().count(), 0, tab + ' has the whole screen');
  await p.keyboard.press('Escape');
  await settle();
  assert.equal((await now()).shut, true, 'back from ' + tab);
  await song().waitFor();
}

// ---- nothing in a screen scrolls by itself: at a desk the cards stand in rows, and the page goes down
const inner = () => p.evaluate(() => {
  const out = [];
  for (const e of document.querySelector('.za-f[data-in=main]:not(.rest, [hidden])')?.querySelectorAll('*') ?? []) {
    const c = getComputedStyle(e), over = /auto|scroll/;
    if (!(over.test(c.overflowY) && e.scrollHeight - e.clientHeight > 2 || over.test(c.overflowX) && e.scrollWidth - e.clientWidth > 2)) continue;
    if (!e.matches('.body, .mxwrap') || e.parentElement?.closest('.body, .mxwrap')) out.push(e.className);
  }
  return out;
});
/** @type {[number, { tab: string, stage?: boolean, stageMode?: string }][]} */
const places = [[0, { tab: 'sound' }], [1, { tab: 'sound' }], [6, { tab: 'sound' }], [7, { tab: 'sound' }], [0, { tab: 'effects' }], [0, { tab: 'chords' }], [0, { tab: 'mix' }], [0, { tab: 'mix', stage: true, stageMode: 'cube' }]];
for (const [w, h] of [[1440, 1000], [1024, 700]]) {
  await p.setViewportSize({ width: w, height: h });
  for (const [t, u] of places) {
    await p.evaluate((/** @type {{ t: number, tab: string, stage?: boolean, stageMode?: string }} */ u) => { const { g } = Reflect.get(window, 'S88Surface').page; Object.assign(g.U, { bus: null, shut: false, stage: false }, u); g.paint(); }, { t, ...u });
    await p.waitForTimeout(400);
    assert.deepEqual(await inner(), [], JSON.stringify([w, t, u]));
  }
}
await p.setViewportSize({ width: 1440, height: 1000 });
await p.evaluate(() => { Reflect.get(window, 'S88Surface').page.g.U.stage = false; });
await p.keyboard.press('Escape');
await settle();

// ---- a press chooses a clip, and two open it
await k('c10.2').click();
await settle();
assert.equal((await now()).shut, true);
await k('c10.2').dblclick();
await settle();
assert.deepEqual([(await now()).tab, (await now()).shut], ['notes', false]);
await p.keyboard.press('Escape');
await settle();

// ---- Cut is for the notes that are chosen
await k('c2.1').dblclick();
await settle();
const roll = await p.locator('.roll').boundingBox();
await p.mouse.click(roll.x + 300, roll.y + 60);
const whole = await now(), cut = whole.notes.replace(/^\d+/, '0');
const choose = async () => { await p.keyboard.press('Meta+a'); await settle(); assert.ok((await now()).chosen > 1, 'notes are chosen'); };
const undo = async () => { await p.keyboard.press('Meta+z'); await settle(); };
await choose();
const first = (await now()).notes, none = first.replace(/^\d+/, '0');
assert.ok(cut);
await k('snap').focus();
await p.keyboard.press('Meta+x');
await settle();
assert.equal((await now()).notes, none, 'after a menu was used');
await undo();
await p.keyboard.press('Meta+a');
await p.keyboard.press('Escape');
await settle();
const free = await now();
assert.equal(free.shut, true, 'Escape goes to the song, also while notes are chosen');

// ---- a track by its head
const from = await p.locator('.head[data-t="1"] .tile').boundingBox(), to = await p.locator('.head[data-t="4"]').boundingBox();
const before = (await now()).names.split(','), after = [...before];
after.splice(4, 0, ...after.splice(1, 1));
await p.mouse.move(from.x + 12, from.y + 12);
await p.mouse.down();
await p.mouse.move(from.x + 14, to.y + to.height * .7, { steps: 6 });
assert.equal(await p.locator('.guide.lies').count(), 1);
await p.mouse.up();
await settle();
assert.deepEqual((await now()).names.split(','), after);
assert.equal((await now()).t, 4, 'the chosen track goes along');
await undo();
assert.deepEqual((await now()).names.split(','), before, 'one undo');
await p.locator('.head[data-t="1"] .name').focus();
await p.keyboard.press('Alt+ArrowDown');
await settle();
assert.equal((await now()).names.split(',')[2], before[1], 'and by the keys');

// ---- Mute is pressed by a hand that slides
await p.locator('.head[data-t="0"] .name').click();
await settle();
const m = await k('tr0.mute').boundingBox(), was = await p.evaluate(() => !!Reflect.get(window, 'S88').song.tracks[0].mute);
await p.mouse.move(m.x + 4, m.y + 4);
await p.mouse.down();
await p.mouse.move(m.x + m.width - 4, m.y + m.height - 4, { steps: 3 });
await p.mouse.up();
await settle();
assert.equal(await p.evaluate(() => !!Reflect.get(window, 'S88').song.tracks[0].mute), !was);
assert.deepEqual(faults, []);
await browser.close();
console.log('screens: all passed');
process.exit();
