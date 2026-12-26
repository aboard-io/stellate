// The DAW page's rows (ui/daw-rows.js): the chords, a part stretched, a transition, the tempo, the feel, a sound's level drawn over
// the song (played with no step of undo, put back at rest, and in the export), and the video.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
const k = s => p.locator(`[data-k="${s}"]`), ev = (f, a) => p.evaluate(f, a), settle = () => p.waitForTimeout(150), item = n => p.locator('.pl-pop [role^=menuitem]').filter({ hasText: n }).first().click();
const drag = async (x, y, x2, y2) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + x2) / 2, (y + y2) / 2, { steps: 4 }); await p.mouse.move(x2, y2, { steps: 4 }); await p.mouse.up(); await settle(); };
const mid = async l => { const r = await l.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; }, undo = async () => { await p.getByRole('button', { name: 'Undo', exact: true }).click(); await settle(); };
const song = () => ev(() => JSON.stringify({ ...window.S88.song, curScene: 0, tracks: window.S88.song.tracks.map(t => ({ ...t, cur: 0 })) }));
try {
  await p.goto(home('#t0.notes')); await p.waitForFunction(() => window.S88Surface?.whole && document.querySelector('.draw'), null, { timeout: 60000 }); await settle();
  const start = await song(), ppb = await ev(() => document.querySelector('[data-k=sec2]').offsetWidth + 2) / await ev(() => window.S88.song.sections[2].bars);
  const same = async why => assert.ok((await song()) === start, why);
  // a part, stretched by its edge: one step
  const bars = await ev(() => window.S88.song.sections[2].bars); let [x, y] = await mid(k('grip2')); await drag(x, y, x + ppb * 3, y);
  assert.equal(await ev(() => window.S88.song.sections[2].bars), bars + 3); await undo(); await same('stretching is one step');
  // a transition, chosen, lengthened and taken out
  await k('tn2').click(); await p.getByRole('button', { name: 'Filter drop' }).click(); await settle(); assert.equal(await ev(() => window.S88.song.sections[2].transition.mode), 'FILTER DROP');
  assert.equal(await ev(() => window.S88App.playing()), true, 'it is heard'); await p.locator('.pl-pop [aria-label="Transition length"] button').nth(3).click(); await settle(); assert.equal(await ev(() => window.S88.song.sections[2].transition.length), '2 BARS');
  await p.getByRole('button', { name: 'Remove', exact: true }).click(); await settle(); assert.equal(await ev(() => window.S88.song.sections[2].transition), null); await k('play').click(); await settle(); for (let i = 0; i < 3; i++) await undo(); await same('three steps');
  // the bars made wider: the chords are named one at a time
  assert.ok(await p.locator('.chd.many').count() > 0); for (let i = 0; i < 4; i++) { await k('wide').click(); await settle(); } assert.equal(await p.locator('.chd.many').count(), 0); assert.ok(await p.locator('.chd').count() > 20); for (let i = 0; i < 4; i++) { await k('narrow').click(); await settle(); }
  // the tempo: a point put on its line
  await k('rows').click(); await item('Tempo'); await settle(); let r = await p.locator('.curve').first().boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + 12); await settle(); assert.equal(await ev(() => window.S88.song.tempo.length), 1); assert.ok(await ev(() => window.S88.song.tempo[0].bpm > window.S88.song.bpm)); await undo(); await same('a tempo point is one step'); await k('rows').click(); await item('Tempo'); await settle();
  // a pause in the tempo: its far end is a step, two points at one bar. One goes up and down, both go along, and it stays a step
  {
    const was = await ev(() => { const s = window.S88.song, had = JSON.stringify(s.tempo) || ''; s.tempo = [{ bar: 0, bpm: 100, to: 'LINE' }, { bar: 3.75, bpm: 100, to: 'LINE' }, { bar: 4, bpm: 20, to: 'LINE' }, { bar: 4, bpm: 100, to: 'LINE' }]; window.S88Daw.paint(); return had; }); await settle();
    const dots = p.locator('.curve').first().locator('.dotp'), tempo = () => ev(() => window.S88.song.tempo.map(q => [q.bar, Math.round(q.bpm)]));
    [x, y] = await mid(dots.nth(3)); await drag(x, y, x, y + 14); let t = await tempo(); assert.deepEqual(t.map(q => q[0]), [0, 3.75, 4, 4]); assert.equal(t[2][1], 20); assert.ok(t[3][1] < 95, 'the speed after it: ' + t[3][1]);
    [x, y] = await mid(dots.nth(3)); await drag(x, y, x + ppb * 2, y); t = await tempo(); assert.deepEqual(t.map(q => q[0]), [0, 3.75, 6, 6], 'the step goes along whole'); assert.equal(t[2][1], 20);
    await undo(); await undo(); await ev(had => { if (had) window.S88.song.tempo = JSON.parse(had); else delete window.S88.song.tempo; window.S88Daw.paint(); }, was); await settle();
  }
  // the feel: drawn, and one step however long the drag
  await k('rows').click(); await item('Feel'); await settle(); [x, y] = await mid(p.locator('.curve .dotp').first()); await drag(x, y, x, y - 18); assert.notEqual(await song(), start, 'the parts follow the line'); await undo(); await same('the feel is one step'); await k('rows').click(); await item('Feel'); await settle();
  // the bass's level, drawn: a flat line at what it is, one point pulled down
  const was = await ev(() => window.S88.song.tracks[1].level);
  await ev(() => { window.S88Daw.ui.t = 1; window.S88Daw.paint(); }); await settle(); await k('rows').click(); await p.getByRole('menuitem', { name: /^Bass/ }).click(); await p.getByRole('menuitem', { name: 'Level', exact: true }).click(); await settle();
  const pts = () => ev(() => window.S88.song.automation.at(-1).points.map(q => [q.bar, Math.round(q.val * 100)])); assert.deepEqual((await pts()).map(q => q[1]), [Math.round(was), Math.round(was)]);
  [x, y] = await mid(p.locator('.curve .dotp').first()); await drag(x, y, x, y + 60); assert.equal((await pts())[0][1], 0); const drawn = await song();
  await ev(() => { window.steps = 0; window.S88Doc.listeners.push((w, o, rec) => { if (rec && rec.length) window.steps++; }); }); await k('home').click().catch(() => {}); await k('play').click(); await p.waitForFunction(() => window.S88App.playing()); await p.waitForTimeout(1200);
  assert.ok(await ev(() => window.S88.song.tracks[1].level) < was, 'it moves'); await k('play').click(); await p.waitForTimeout(400); assert.equal(await ev(() => window.S88.song.tracks[1].level), was, 'and comes back'); assert.equal(await ev(() => window.steps), 0, 'with no step of undo'); assert.ok(await song() === drawn);
  assert.ok(await ev(() => window.S88ExportPage.plan(window.S88.song, { mix: true, tail: 0 }).auto.length) > 5, 'export plays it'); await undo(); await undo(); await same('a lane is two steps');
  // the video: composed to fit, a scene stretched, something taken out of it, undone
  await k('rows').click(); await item('Video'); await k('vs1').waitFor({ timeout: 30000 }); assert.equal(await p.locator('.vsc').count(), await ev(() => window.S88.song.sections.length));
  await k('vs1').click(); await settle(); const vb = await k('vs1').boundingBox(); [x, y] = [vb.x + vb.width - 1, vb.y + 28]; await drag(x, y, x + ppb * 2, y); assert.ok((await k('vs1').boundingBox()).width > vb.width + ppb * 1.5); await undo(); assert.equal((await k('vs1').boundingBox()).width, vb.width);
  await p.waitForFunction(() => { const c = document.querySelector('.stage'); return c && c.getContext('2d') && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 < 3 && v > 60); }, null, { timeout: 20000 });
  const n = await p.locator('.vth').count(); await p.locator('.vth button[aria-label^=Remove]').first().click(); await settle(); assert.equal(await p.locator('.vth').count(), n - 1); await undo(); assert.equal(await p.locator('.vth').count(), n); await same('the video is beside the song');
  await p.setViewportSize({ width: 390, height: 844 }); await settle(); assert.equal(await ev(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(errors, []); console.log('the rows of the DAW: ok');
} catch (e) { console.error(errors.join('\n')); throw e; } finally { await b.close(); }
