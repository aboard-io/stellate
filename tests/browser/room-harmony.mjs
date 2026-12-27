// The chords' room and the tuning room, in the page: node tests/browser/room-harmony.mjs
// A chord is chosen, changed, added and dragged longer from the pictures, the voices move, a sound follows, and each is one Undo.
// A tuning is chosen, retuned by a drag and typed, for the song and for one sound.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(home());
await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
const ev = (f, a) => page.evaluate(f, a), chords = () => ev(() => S88.song.progs[0].chords), undo = async () => { await page.getByRole('button', { name: 'Undo', exact: true }).first().click(); await page.waitForTimeout(250); };
const visit = async id => { await ev(i => S88Surface.visit(i, 0), id); };

await visit('room:harmony/in');
await page.waitForSelector('.r-harmony .h-ch');
const first = JSON.stringify(await chords()), room = page.locator('.r-harmony');
if (await room.locator('[data-k=open-lattice]').count()) await room.locator('[data-k=open-lattice]').click(); await room.locator('.h-net').waitFor();
assert.equal(await page.locator('.h-circle .h-mark').count(), 36, 'the circle has every major, minor and diminished chord');
assert.ok(await page.locator('.h-circle .h-mark.on').count() === 1 && await page.locator('.h-net .h-mark.on').count() >= 1 && await page.locator('.h-fit.on').count() >= 1, 'the chord in hand is lit in all three');

// a chord of the circle is added after the one in hand, and lit everywhere
await page.locator('.h-circle [aria-label^="G,"]').click();
assert.equal((await chords()).length, 5);
await page.locator('.h-circle .h-mark.on[aria-label^="G"]').waitFor(); // (drawn on the next frame)
await undo(); assert.equal(JSON.stringify(await chords()), first, 'one Undo takes it out');

// the same press changes the chord instead, from the lattice
await page.locator('.room [data-k=ch1]').click();
await room.getByRole('button', { name: /^Replace / }).click();
await page.locator('.h-net [aria-label^="Em"]').first().focus(); await page.keyboard.press('Enter');
assert.equal((await chords())[1].q, 'MIN'); assert.equal((await chords()).length, 4);
await undo(); assert.equal(JSON.stringify(await chords()), first);

// its kind, its lowest note
await page.locator('.r-harmony [data-k=qSUS4]').click(); assert.equal((await chords())[1].q, 'SUS4'); await undo();
await room.locator('[aria-label=Inversion]').getByText('1st').click(); assert.equal((await chords())[1].inv, 1); await undo();

// one step at a time through its inversions, in the order of the lowest note: by the control on it, by the keys, and by a hand
const order = async () => ev(() => { const s = S88.song, c = s.progs[0].chords; return S88ChordWhy.inversions(c, s, 1, {}).map(v => v.inv); }), rising = await order(), invOf = async () => (await chords())[1].inv || 0;
await page.locator('.room [data-k=ch1]').click(); const from = rising.indexOf(await invOf()), way = from + 1 < rising.length ? 1 : -1;
await page.locator(`.room [data-k=${way > 0 ? 'up' : 'dn'}1]`).click(); assert.equal(await invOf(), rising[from + way], 'the next one there is'); await undo();
await page.locator('.room [data-k=ch1]').focus(); await page.keyboard.press(way > 0 ? 'ArrowUp' : 'ArrowDown'); assert.equal(await invOf(), rising[from + way]);
await page.locator('.room .h-slot[data-i="1"] small').filter({ hasText: /inversion|root/ }).waitFor(); // (noted on the chord, unless it is on its root)
await undo(); assert.equal(JSON.stringify(await chords()), first);
const held = await page.locator('.room [data-k=ch1]').boundingBox(); await page.mouse.move(held.x + 40, held.y + 30); await page.mouse.down();
await page.mouse.move(held.x + 40, held.y + 30 - way * 24, { steps: 6 }); await page.mouse.up(); assert.equal(await invOf(), rising[from + way]); await undo(); assert.equal(JSON.stringify(await chords()), first);
// what a turned chord says ends before the buttons on it, whichever chord and inversion it is; and the sounds that do not follow it are named beside a way to make them
const turnTo = (i, inv) => ev(([i, inv]) => { const l = structuredClone(S88.song.progs[0].chords); l[i].inv = inv; S88C.exec('prog.chords', { p: 0, chords: l }); }, [i, inv]);
// (As written is what somebody chose: a new song's notes are moved)
await ev(() => S88.song.tracks.forEach((q, t) => q.mode < 3 && S88C.exec('track.follow', { t, value: 0 })));
for (const i of [1, 2]) for (const inv of [1, 2, 3]) {
  await turnTo(i, inv); await page.locator(`.room [data-k=ch${i}]`).click(); await page.waitForTimeout(80);
  const spare = await ev(() => { const s = document.querySelector('.r-harmony .h-slot.on'), r = document.createRange(); r.selectNodeContents(s.querySelector('small')); return s.querySelector('.h-turns').getBoundingClientRect().left - r.getBoundingClientRect().right; });
  assert.ok(spare > 3, `chord ${i}, inversion ${inv}: ${spare}`); assert.match(await page.locator('.h-about .h-still').textContent(), /as written/);
  await undo();
}
assert.equal(JSON.stringify(await chords()), first); assert.equal(await page.locator('.h-still').count(), 0, 'a chord on its root says nothing of it');
// all of them at once, and what that changed is said; the reasons are there to read, with a kind of effect on each
await page.locator('[data-k=h-smooth]').click(); await page.locator('.h-slot.turned').first().waitFor(); assert.notEqual(JSON.stringify(await chords()), first); await undo(); assert.equal(JSON.stringify(await chords()), first);
const cards = await page.locator('.h-card').count(); assert.ok(cards >= 5 && cards <= 8); assert.equal(await page.locator('.h-take strong').count(), cards);
assert.ok(new Set(await page.locator('.h-what i').allTextContents()).size >= 3, 'chords for more than one effect');
// copied, taken out, and what runs past the end is said
await page.locator('.room [data-k=ch1]').focus(); await page.keyboard.press('ControlOrMeta+d'); assert.equal((await chords()).length, 5); await page.locator('.h-late').waitFor(); await page.locator('.h-past').waitFor(); await undo();
await page.locator('.room [data-k=ch1]').focus(); await page.keyboard.press('Delete'); assert.equal((await chords()).length, 3); await undo(); assert.equal(JSON.stringify(await chords()), first);

// an edge is dragged: many moves, one Undo
const edge = await page.locator('.room [data-k=edge0]').boundingBox();
await page.mouse.move(edge.x + 5, edge.y + 30); await page.mouse.down(); await page.mouse.move(edge.x + 60, edge.y + 30, { steps: 5 }); await page.mouse.move(edge.x + 260, edge.y + 30, { steps: 8 }); await page.mouse.up();
assert.ok((await chords())[0].beats > 4, 'longer'); await undo(); assert.equal(JSON.stringify(await chords()), first);
// a chord is dragged to another place
const a = await page.locator('.room [data-k=ch0]').boundingBox(), b = await page.locator('.room [data-k=ch2]').boundingBox();
await page.mouse.move(a.x + 40, a.y + 20); await page.mouse.down(); await page.mouse.move(b.x + 40, b.y + 20, { steps: 10 }); await page.mouse.up();
assert.equal((await chords())[2].deg, JSON.parse(first)[0].deg); await undo(); assert.equal(JSON.stringify(await chords()), first);
// a voice is dragged
await page.locator('.room [data-k=ch1]').click();
const v = page.locator('.h-note.on[role=slider]').first(), box = await v.boundingBox();
await page.mouse.move(box.x + 60, box.y + 3); await page.mouse.down(); await page.mouse.move(box.x + 60, box.y - 25, { steps: 6 }); await page.mouse.up();
assert.ok((await chords())[1].voicing || (await chords())[1].inv, 'its own voicing'); await undo(); assert.equal(JSON.stringify(await chords()), first);

// a sound stops following, and the chords are heard round without the song changing
const at = await ev(() => { const t = S88.song.tracks.findIndex(q => q.mode < 3); S88C.exec('track.follow', { t, value: 1 }); return t; });
const sound = async v => { const menu = !await page.locator(`[data-k=fo${at}]`).count(); if (menu) await room.locator('[data-k=fo-rest]').click(); await page.locator(`[data-k=fo${at}]`).selectOption(v); if (menu) await page.keyboard.press('Escape'); };
await sound('3'); assert.equal(await ev(i => S88.song.tracks[i].follow, at), 'CHORD TONES'); await undo();
// a sound that played as written, one bar round and round, is put to follow: the notes are moved by the chords
{ await ev(t => S88C.exec('track.follow', { t, value: 0 }), at); await sound('1'); assert.equal(await ev(i => S88.song.tracks[i].follow, at), 'DEGREE'); await undo(); await undo(); }
const before = await ev(() => JSON.stringify(S88.song));
await page.locator('[data-k=h-loop]').click(); await page.waitForSelector('.h-slot.now'); await page.locator('[data-k=h-loop]').click(); assert.equal(await ev(() => JSON.stringify(S88.song)), before);
// this part gets chords of its own
const n = await ev(() => S88.song.progs.length); await page.locator('[data-k=h-shared]').click(); await page.locator('.pl-pop button', { hasText: 'Make unique' }).click(); assert.equal(await ev(() => S88.song.progs.length), n + 1);
await page.locator('[data-k=qAUG]').click(); assert.equal(await ev(() => S88.song.progs.filter(p => p.chords.some(c => c.q === 'AUG')).length), 1); await undo(); await undo();
await page.keyboard.press('Escape');

// ---- tuning
await visit('room:tuning/in');
await page.waitForSelector('.r-tuning .t-dot');
await page.locator('[data-k=kJUST]').click(); assert.equal(await ev(() => S88.song.tuning.name), 'JUST');
await page.locator('[data-k=h4]').click(); assert.match(await page.locator('.t-mid b').innerText(), /^386\.3/);
const dot = await page.locator('[data-k=dot4]').boundingBox();
await page.mouse.move(dot.x + 12, dot.y + 12); await page.mouse.down(); await page.mouse.move(dot.x + 8, dot.y + 40, { steps: 8 }); await page.mouse.up();
const third = await ev(() => S88.song.tuning.scale[3]); assert.ok(third > 390 && third < 498, 'the step went round: ' + third);
await undo(); assert.equal(await ev(() => S88.song.tuning.name), 'JUST', 'one Undo');
await page.locator('[data-k=c7]').focus(); await page.keyboard.press('Enter'); await page.locator('.t-row .rg input').fill('5/4'); await page.keyboard.press('Enter'); assert.ok(await ev(() => S88.song.tuning.scale[6] > S88.song.tuning.scale[5]), 'no step goes past the one below'); await undo();
await page.locator('[data-k=c7]').focus(); await page.keyboard.press('Enter'); await page.locator('.t-row .rg input').fill('3/2'); await page.keyboard.press('Enter'); assert.ok(Math.abs(await ev(() => S88.song.tuning.scale[6]) - 701.955) < 0.01);
await page.locator('.r-tuning .tu-type').fill('9/8 5/4 4/3 3/2 5/3 15/8'); await page.locator('.r-tuning [data-k="tuning:write"]').click(); assert.equal(await ev(() => S88.song.tuning.scale.length), 7);
await page.locator('.r-tuning .tu-type').fill('9/8 hello'); await page.locator('.r-tuning [data-k="tuning:write"]').click(); assert.match(await page.locator('.r-tuning .t-line .ch-says').innerText(), /hello/);
await page.locator('.r-tuning [data-k=edo]').focus(); await page.keyboard.press('ArrowRight'); assert.equal(await ev(() => S88.song.tuning.scale.length), 13, 'one more even step');
await page.locator('.r-tuning [data-k=ref69-415]').click(); assert.deepEqual(await ev(() => S88.song.ref), { n: 69, hz: 415 }); await undo();
await page.locator('.t-file').setInputFiles({ name: 'five.scl', mimeType: 'text/plain', buffer: Buffer.from('! five.scl\n!\nFive notes\n 5\n!\n 9/8\n 5/4\n 3/2\n 5/3\n 2/1\n') });
await page.waitForFunction(() => S88.song.tuning.scale.length === 5);
await page.getByRole('button', { name: 'One sound' }).click();
await page.locator('[data-k=kPELOG]').click(); assert.equal(await ev(() => S88.song.tracks.filter(t => t.tuning && t.tuning.name === 'PELOG').length), 1); assert.equal(await ev(() => S88.song.tuning.scale.length), 5);
await page.locator('[data-k=back]').click(); assert.equal(await ev(() => S88.song.tracks.filter(t => t.tuning).length), 0);

// a phone: nothing wider than the screen
await page.setViewportSize({ width: 390, height: 844 });
for (const id of ['tuning', 'harmony']) { await page.keyboard.press('Escape'); await visit('room:' + id + '/in'); await page.waitForSelector('.r-' + id + ' .rcard'); assert.ok(await ev(k => { const e = document.querySelector('.r-' + k); return e.scrollWidth <= e.clientWidth + 1; }, id), id + ' fits a phone'); }
// under a finger: the chords in the dock, every control on a chord as big as a finger, and a tap turns it
{
  const f = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); f.on('pageerror', e => errors.push(String(e)));
  await f.goto(home()); await f.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); await f.evaluate(() => S88App.nav.open('chords'));
  await f.locator('.r-harmony.phone [data-k=ch1]').tap({ position: { x: 20, y: 20 } }); await f.locator('.h-slot.on[data-i="1"]').waitFor();
  assert.ok(await f.evaluate(() => [...document.querySelectorAll('.r-harmony :is(.pl-b, .h-turns button, .pl-seg button)')].every(e => { const r = e.getBoundingClientRect(); return !r.width || r.width >= 44 && r.height >= 44; })), 'a finger can press each');
  const inv = () => f.evaluate(() => S88.song.progs[0].chords[1].inv || 0), was = await inv(); await f.locator('.h-turns button:not(:disabled)').first().tap(); await f.waitForTimeout(200); assert.notEqual(await inv(), was);
  assert.match(await f.locator('.h-slot.on small').innerText(), /inversion|root/); // (and it is noted on the chord)
  assert.ok(await f.evaluate(() => [...document.querySelectorAll('.h-slot b, .h-card .h-what b, .h-lows b')].every(e => !e.clientWidth || e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).display === 'inline')), 'no name is cut');
  await f.close();
}
assert.deepEqual(errors, []);
await browser.close();
console.log('the chords and the tuning, in their rooms');
