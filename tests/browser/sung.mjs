// The notes sung in a recording, in the page's note editor (ui/daw-sung.js; docs/PITCH.md): a clip pressed, its notes found, put in
// tune, moved and timed by a hand, a finger and the keys. The engine's ear is a small fake here, which answers in the agreed shape.
// SHOTS=folder node tests/browser/run.mjs sung
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, home } from './site.mjs';

const shots = process.env.SHOTS; if (shots) await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];

/** an ear that hears a made-up tune: each note wavers, drifts and swells. window.ear says how it answers */
const fake = () => {
  const M = window.S88, call = M.call; window.ear = { say: 'notes', wait: 0, making: [], asked: 0 };
  const tune = [57, 59, 60, 62, 60, 59, 57, 64, 62, 60, 59, 60, 62, 57, 55, 57], out = [-0.23, 0.12, -0.3, 0.08, 0.02, -0.41, 0.18, -0.15, 0.33, -0.05, 0.21, -0.28];
  M.call = async (id, ...a) => {
    if (id === 'sungState') return window.ear.say === 'nothing at all' ? null : { ready: true, making: window.ear.making };
    if (id !== 'sungFind') return call(id, ...a);
    window.ear.asked++; if (window.ear.wait) await new Promise(ok => { window.ear.go = ok; });
    if (window.ear.say === 'nothing at all') return null;
    const { from, len } = a[0], rate = 44100, hop = 220, count = Math.floor(len / hop), semis = Array(count).fill(null), loud = Array(count).fill(-70), notes = [];
    for (let k = 0, at = 0.4; at < len / rate - 1; ++k) {
      const secs = 0.35 + (k * 7 % 5) * 0.14, was = tune[k % tune.length] + out[k % out.length], n = { a: Math.round(from + at * rate), b: Math.round(from + (at + secs) * rate), was }; notes.push(n);
      for (let i = Math.ceil((n.a - from) / hop); i < (n.b - from) / hop; ++i) { const u = (i * hop / rate - at) / secs, t = i * hop / rate; semis[i] = was + 0.28 * Math.sin(t * 35) * Math.min(1, u * 2) + 0.35 * (u - 0.5) - (u < 0.08 ? (0.08 - u) * 14 : 0); loud[i] = -14 - (k % 3) * 5 + 12 * Math.log10(Math.max(0.02, Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.02)))); }
      at += secs + (k % 4 === 3 ? 0.35 : 0.02);
    }
    if (window.ear.say === 'none') notes.length = 0;
    return { ok: true, notes, curve: { hop, from, semis, loud }, sure: 0.93, chords: window.ear.say === 'chords' ? 0.8 : 0.03 };
  };
};
/** the page, at the song, with the ear in it */
async function open(width, height, more = {}) {
  const p = await (await browser.newContext({ viewport: { width, height }, ...more })).newPage(); p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 500)));
  await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole && window.S88.takes.some(t => t.frames > 0), null, { timeout: 90000 }); await p.evaluate(fake);
  // (one long clip of the song's own recording, in the place of its phrases)
  await p.evaluate(() => { const s = window.S88.song, t = s.tracks.findIndex(q => q.mode === 4 && q.clips?.length), media = s.tracks[t].clips[0].media; window.S88Doc.dispatch([window.S88Ops.set(['tracks', t, 'clips'], [{ media, at: 16, from: 0, len: 44100 * 14, lock: 0, name: 'Verse' }])], { label: 'TEST' }); });
  await p.waitForFunction(() => window.S88Surface.map.items.filter(i => i.kind === 'clip').length === 1); return p;
}
/** the first clip there is: its track, and its place on it */
const which = p => p.evaluate(() => { const t = window.S88.song.tracks.findIndex(q => q.mode === 4 && q.clips?.length); return { t, id: `t${t}.c0` }; });
const notes = p => p.evaluate(() => { const t = window.S88.song.tracks.findIndex(q => q.mode === 4); return (window.S88.song.tracks[t].clips[0].sung || { notes: [] }).notes; });
const chosen = p => p.evaluate(() => window.S88App.U.sung?.sel || []), steps = p => p.evaluate(() => window.S88Doc.history.length);
/** where a note is on the window: its middle, and its ends */
const place = (p, i) => p.evaluate(i => { const A = window.S88App, c = window.S88C.ctx(), t = window.S88.song.tracks.findIndex(q => q.mode === 4), x = window.S88.song.tracks[t].clips[0], n = x.sung.notes[i], q = A.sung.spans(x, A.sung.geo(c, x), n)[0], cv = document.querySelector('.room .sung .neg'), r = cv.getBoundingClientRect(), s0 = Math.floor(x.at / 16) * 16, end = Math.ceil((A.sung.geo(c, x).end - 1e-6) / 16) * 16, k = r.width / (end - s0), keys = [...document.querySelectorAll('.room .sung .nekey')], N = window.S88Sung, p0 = N.pitch(n), row = keys.find(e => e.getAttribute('aria-label') === window.S88MusicLabels.noteName(Math.round(p0))).getBoundingClientRect(); return { x0: r.left + (q[0] - s0) * k, x1: r.left + (q[1] - s0) * k, x: r.left + ((q[0] + q[1]) / 2 - s0) * k, y: row.top + row.height / 2 - (p0 - Math.round(p0)) * row.height, h: row.height, step: k }; }, i);
/** a note brought to where a hand can reach it */
const show = async (p, i) => { const q = await place(p, i); await p.evaluate(q => { const e = document.querySelector('.room .sung'), r = e.getBoundingClientRect(); e.scrollLeft += q.x - (r.left + r.width / 2); e.scrollTop += q.y - (r.top + r.height / 2); }, q); await p.waitForTimeout(80); return place(p, i); };
const shot = (p, name) => shots && p.screenshot({ path: join(shots, 'sung-' + name + '.png') });
const sideways = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

const near = (a, b, e, why) => assert(Math.abs(a - b) <= e, `${why}: ${a} and ${b}`), wait = (p, ms = 250) => p.waitForTimeout(ms);
const pitch = async (p, i) => { const n = (await notes(p))[i]; return n.to ?? n.was; };
/** every control over the notes: none is off the window, and under a finger each is large enough */
const reach = (p, least) => p.evaluate(least => [...document.querySelectorAll('.room .nebar button, .room .nebar select, .room .sungbar [role=slider]')].filter(e => e.offsetWidth).map(e => [e.dataset.k || e.getAttribute('aria-label'), e.getBoundingClientRect()]).filter(([, r]) => r.height < least - 0.5 || r.width < least - 0.5 || r.left < 0 || r.right > innerWidth + 0.5).map(([k, r]) => [k, Math.round(r.width), Math.round(r.height), Math.round(r.left)]), least);

async function desktop() {
  const p = await open(1280, 820), { id } = await which(p), word = p.locator('.room .sung-word'), at0 = await steps(p);
  // an engine that has no ear yet: it is said, the page goes on, and the waveform is a press away
  await p.evaluate(() => { window.ear.say = 'nothing at all'; }); await p.locator('.it .clip').first().click(); await p.getByText('can’t listen for notes yet').waitFor(); assert.equal(await p.locator('[data-k=sungfind]').count(), 0); assert.equal(await p.locator('[data-k=sungwave]').count(), 1); await shot(p, 'cannot-1280');
  // chords, silence, a listen that is stopped, and then one that is not
  const ask = async say => { await p.evaluate(s => { window.ear.say = s; window.S88App.sung.of(window.S88.song.tracks.find(q => q.clips?.length).clips[0].media).why = ''; window.S88Surface.page.g.paint(); }, say); await p.locator('[data-k=sungfind]').click(); };
  await ask('chords'); await p.getByText('This sounds like chords').waitFor(); await shot(p, 'chords-1280'); await ask('none'); await p.getByText('No notes were found').waitFor();
  await p.evaluate(() => { window.ear.wait = 1; }); await ask('notes'); await p.getByRole('progressbar', { name: 'Listening' }).waitFor(); await shot(p, 'listening-1280'); await p.locator('[data-k=sungstop]').click(); await p.locator('[data-k=sungfind]').waitFor(); await p.evaluate(() => window.ear.go()); await wait(p); assert.deepEqual(await notes(p), []); assert.equal(await steps(p), at0, 'nothing was changed by any of it');
  await p.evaluate(() => { window.ear.wait = 0; }); await p.locator('[data-k=sungfind]').click(); await p.locator('.sung .neg').waitFor(); assert.equal((await notes(p)).length, 18); assert.equal(await steps(p), at0 + 1); await wait(p, 500); await shot(p, 'drawer-1280'); assert(await p.locator('.sung .neg').isVisible(), 'in the drawer, under the song');

  // the whole window: the same editor
  await p.evaluate(i => window.S88Surface.page.g.settle(i), id); await p.waitForFunction(() => document.querySelector('.room .sung')); await wait(p, 700); await shot(p, 'room-1280'); assert.deepEqual(await reach(p, 24), []); assert.match(await word.textContent(), /18 notes/);
  const found = await notes(p), hist = await steps(p);
  // a press chooses a note, and it says how far out it is
  let q = await show(p, 3); await p.mouse.click(q.x, q.y); assert.deepEqual(await chosen(p), [3]); await wait(p); assert.match(await word.textContent(), /^D4, 23 cents low$|^D4|^C4/); const said = await word.textContent(); await shot(p, 'chosen-1280');
  // up a step of the scale: the note lands on the key, by one step of undo, and comes back
  q = await show(p, 3); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x + 1, q.y - q.h, { steps: 4 }); await p.mouse.move(q.x + 1, q.y - q.h * 2, { steps: 4 }); await shot(p, 'dragging-1280'); await p.mouse.up(); await wait(p);
  const up = await pitch(p, 3); assert(up > found[3].was + 1 && Number.isInteger(up), 'it went up to a key: ' + up); assert.equal(await steps(p), hist + 1, 'a drag is one step'); assert.match(await word.textContent(), /in tune\. Sung as /); await shot(p, 'moved-1280');
  await p.evaluate(() => window.S88C.exec('edit.undo')); await wait(p); assert.deepEqual(await notes(p), found); assert.equal(await word.textContent(), said);
  // with Alt it is free of the keys
  q = await show(p, 3); await p.keyboard.down('Alt'); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x, q.y - q.h * 1.4, { steps: 6 }); await p.mouse.up(); await p.keyboard.up('Alt'); near(await pitch(p, 3), found[3].was + 1.4, 0.12, 'free'); await p.evaluate(() => window.S88C.exec('edit.undo')); await wait(p);
  // double click: the nearest right note
  q = await show(p, 5); await p.mouse.dblclick(q.x, q.y); await wait(p); assert.equal(await pitch(p, 5), Math.round(found[5].was)); await p.evaluate(() => window.S88C.exec('edit.undo')); await wait(p);
  // sideways, on the grid; and an end alone
  q = await show(p, 5); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x + q.step * 0.6, q.y, { steps: 5 }); await p.mouse.up(); await wait(p); let n = (await notes(p))[5]; assert(n.start > n.a, 'later'); near(n.end - n.start, n.b - n.a, 2, 'as long as it was'); await p.evaluate(() => window.S88C.exec('edit.undo')); await wait(p);
  q = await show(p, 5); await p.mouse.move(q.x0 + 2, q.y); await p.mouse.down(); await p.mouse.move(q.x0 + 2 + q.step, q.y, { steps: 5 }); await p.mouse.up(); await wait(p); n = (await notes(p))[5]; assert(n.start > n.a && n.end == null, 'its start alone'); await p.evaluate(() => window.S88C.exec('edit.undo')); await wait(p); assert.deepEqual(await notes(p), found);

  // the keys: found, moved, put right and let go, with no hand on it
  await p.locator('.room .sung .neg').focus(); await p.keyboard.press('Escape'); await p.keyboard.press('Home'); assert.deepEqual(await chosen(p), [0]); await p.keyboard.press('PageDown'); assert.deepEqual(await chosen(p), [1]); assert(await p.evaluate(() => document.activeElement.dataset.k === 'roll'), 'the keys stay there');
  await p.keyboard.press('Enter'); assert.equal(await pitch(p, 1), Math.round(found[1].was)); await p.keyboard.press('ArrowUp'); const higher = await pitch(p, 1); assert(higher > found[1].was + 0.5, "up a step: " + higher + " from " + found[1].was); await p.keyboard.press('Alt+ArrowUp'); near(await pitch(p, 1), higher + 0.1, 0.001, 'ten cents'); await p.keyboard.press('Shift+ArrowDown'); near(await pitch(p, 1), higher - 11.9, 0.001, 'an octave'); await wait(p); { const s = await place(p, 1), r = await p.locator('.room .sung').boundingBox(); assert(s.y > r.y && s.y < r.y + r.height, 'and it is seen'); } await p.keyboard.press('ArrowRight'); assert((await notes(p))[1].start != null || (await notes(p))[2].a - found[1].b < 2000);
  await p.keyboard.press('Backspace'); assert.equal((await notes(p)).length, 17); assert.deepEqual(await chosen(p), []); while (await steps(p) > hist) await p.evaluate(() => window.S88C.exec('edit.undo')); await wait(p); assert.deepEqual(await notes(p), found);

  { const s = await place(p, 0), r = await p.locator('.room .sung').boundingBox(); assert(s.y > r.y && s.y < r.y + r.height, 'the notes are still in front: ' + s.y); }
  // Tune, for all of them, and Vibrato: each one drag, one step
  const tune = p.locator('.room').getByRole('slider', { name: 'Tune' }), pull = async (l, dx) => { const r = await l.boundingBox(), x = r.x + 8, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y, { steps: 3 }); await p.mouse.move(x + dx, y, { steps: 3 }); await p.mouse.up(); await wait(p); };
  await pull(tune, 100); const half = +(await tune.getAttribute('aria-valuenow')); assert(half > 20 && half < 80, 'part of the way: ' + half); near((await pitch(p, 0)) - found[0].was, (57 - found[0].was) * half / 100, 0.02, 'as far as it says'); await pull(tune, 400); assert.equal(await tune.getAttribute('aria-valuenow'), '100'); assert((await notes(p)).every((n, i) => (n.to ?? n.was) === Math.round(found[i].was)), 'every note is right'); assert.equal(await steps(p), hist + 2); await shot(p, 'tuned-1280');
  await p.locator('.room').getByRole('slider', { name: 'Vibrato' }).focus(); await p.keyboard.press('Home'); await wait(p); assert((await notes(p)).every(n => n.vib === 0)); await shot(p, 'straight-1280');

  // the tools: cut, joined, softer; and what More has
  await p.evaluate(() => { window.S88App.U.roll.snap = 0; }); await p.locator('.room [data-k="tool:Scissors"]').click(); q = await show(p, 2); await p.mouse.click(q.x, q.y); await wait(p); assert.equal((await notes(p)).length, 19); await p.locator('.room [data-k="tool:Glue"]').click(); q = await show(p, 2); await p.mouse.click(q.x, q.y); await wait(p); assert.equal((await notes(p)).length, 18);
  await p.locator('.room [data-k="tool:Loudness"]').click(); q = await show(p, 2); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x, q.y + 40, { steps: 4 }); await p.mouse.up(); await wait(p); assert.equal((await notes(p))[2].gain, -10); await p.locator('.room [data-k="tool:Pointer"]').click();
  await p.locator('.room [data-k=sungmore]').click(); await shot(p, 'more-1280'); const tracks = await p.evaluate(() => window.S88.song.tracks.length); await p.getByRole('menuitem', { name: 'Add a harmony' }).click(); await p.getByRole('menuitem', { name: 'A third above' }).click(); await wait(p, 500); assert.equal(await p.evaluate(() => window.S88.song.tracks.length), tracks + 1); await p.evaluate(() => window.S88C.exec('edit.undo')); await wait(p, 500);
  // the waveform is still one press away
  await p.evaluate(i => window.S88Surface.page.g.settle(i), id); await p.waitForFunction(() => document.querySelector('.room .sung')); await wait(p, 500); await p.locator('.room [data-k=sungwave]').click(); await p.waitForFunction(() => document.querySelector('.r-recording')); await p.context().close();
}

async function phone() {
  const p = await open(390, 844, { isMobile: true, hasTouch: true, deviceScaleFactor: 2, reducedMotion: 'reduce' }), { id } = await which(p), cdp = await p.context().newCDPSession(p), send = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  await p.evaluate(i => window.S88Surface.page.g.settle(i), id); await p.locator('.room [data-k=sungfind]').waitFor(); await wait(p, 600); await shot(p, 'start-390'); await p.locator('.room [data-k=sungfind]').tap(); await p.waitForFunction(() => document.querySelector('.room .sung')); await wait(p, 700); await shot(p, 'room-390');
  assert(await sideways(p), 'the page does not go sideways'); assert.deepEqual(await reach(p, 44), []);
  // one finger takes a note at once
  const found = await notes(p); let q = await show(p, 1); await send('touchStart', [q.x, q.y]); for (let i = 1; i <= 6; ++i) await send('touchMove', [q.x, q.y - q.h * 2 * i / 6]); await shot(p, 'dragging-390'); await send('touchEnd'); await wait(p, 400); assert((await pitch(p, 1)) > found[1].was + 0.6, 'moved by a finger'); await p.evaluate(() => window.S88C.exec('edit.undo')); await wait(p);
  // two move the page and make it larger, and what the first began is taken back
  q = await show(p, 1); const before = await p.evaluate(() => [document.querySelector('.room .sung .neg').offsetWidth, document.querySelector('.room .sung').scrollTop]); await send('touchStart', [q.x, q.y]); await send('touchMove', [q.x, q.y - 20]); await send('touchStart', [q.x, q.y - 20], [q.x + 60, q.y + 60]); for (let i = 1; i <= 8; ++i) await send('touchMove', [q.x - i * 5, q.y - 20 - i * 5], [q.x + 60 + i * 5, q.y + 60 + i * 5]); await send('touchEnd'); await wait(p, 500);
  assert.deepEqual(await notes(p), found, 'the notes are as they were'); assert((await p.evaluate(() => document.querySelector('.room .sung .neg').offsetWidth)) > before[0] * 1.3, 'larger'); assert(await p.evaluate(() => !!document.querySelector('.room .sung')), 'and still here'); await shot(p, 'near-390'); await p.context().close();
}

try { await desktop(); await phone(); assert.deepEqual(errors, []); console.log('sung notes: ok'); } finally { await browser.close(); }
