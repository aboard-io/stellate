// The song and what is under it: a pressed clip shows its notes, Cut takes the notes that are chosen, a track is moved by its
// head, and the tabs are Clip, the instrument by name, FX and Mix.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--disable-audio-output'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const faults = [];
p.setDefaultTimeout(6000);
p.on('pageerror', e => faults.push(e.message));
await p.goto(home());
await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 40000 });
await p.waitForTimeout(700);
const k = name => p.locator(`[data-k="${name}"]`);
const now = () => p.evaluate(() => {
  const U = window.S88Surface.page.g.U, s = window.S88.song, t = s.tracks[U.t];
  return { t: U.t, tab: U.tab, shut: !!U.shut, chosen: U.sel?.length || 0, names: s.tracks.map(q => q.name).join(),
    notes: t.patterns.map(q => q.notes.length).join() };
});
const settle = () => p.waitForTimeout(250);

// ---- the tabs
await k('tr2').click();
await settle();
const name = await p.evaluate(() => window.S88Surface.page.g.DV.nameOf(2));
assert.deepEqual(await p.locator('.dktabs [role=tab]').allTextContents(), ['Clip', name, 'FX', 'Mix']);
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

// ---- a pressed clip shows its notes, whatever was open, and shut too
await k('dock.mixer').click();
await k('c10.2').click();
await settle();
assert.equal((await now()).tab, 'notes');
await k('dock.shut').click();
await settle();
await k('c10.2').click();
await settle();
assert.equal((await now()).shut, false);

// ---- Cut is for the notes that are chosen
await k('c2.1').click();
await settle();
const roll = await p.locator('.roll').boundingBox();
await p.mouse.click(roll.x + 300, roll.y + 60);
const whole = await now(), cut = whole.notes.replace(/^\d+/, '0');
const choose = async () => { await p.keyboard.press('Meta+a'); await settle(); assert.ok((await now()).chosen > 1, 'notes are chosen'); };
const undo = async () => { await p.keyboard.press('Meta+z'); await settle(); };
await choose();
const first = (await now()).notes, none = first.replace(/^\d+/, '0');
assert.ok(cut);
await k('tr0.mute').click();
await settle();
await p.keyboard.press('Meta+x');
await settle();
assert.equal((await now()).notes, none, 'after Mute was pressed on the way');
await undo();
await choose();
await k('snap').focus();
await p.keyboard.press('Meta+x');
await settle();
assert.equal((await now()).notes, none, 'after a menu was used');
await undo();
await choose();
await p.keyboard.press('Escape');
await settle();
const free = await now();
assert.deepEqual([free.chosen, free.shut], [0, false], 'Escape lets go of the notes, and leaves them open');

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
const m = await k('tr0.mute').boundingBox(), was = await p.evaluate(() => !!window.S88.song.tracks[0].mute);
await p.mouse.move(m.x + 4, m.y + 4);
await p.mouse.down();
await p.mouse.move(m.x + m.width - 4, m.y + m.height - 4, { steps: 3 });
await p.mouse.up();
await settle();
assert.equal(await p.evaluate(() => !!window.S88.song.tracks[0].mute), !was);
assert.deepEqual(faults, []);
await browser.close();
console.log('lower panel: all passed');
process.exit();
