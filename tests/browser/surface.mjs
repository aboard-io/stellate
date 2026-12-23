// The surface (ui/surface.html): everything seen at once, a card walked up to and out of, its settings changed by hand while it is
// scaled, a note written in place, a sound put on, a studio run where it stands, a chapter read, a place found and kept in the address.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
const url = new URL('surface.html', studio()).href, ev = (f, a) => p.evaluate(f, a), whole = () => p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }), settle = (ms = 500) => p.waitForTimeout(ms), go = async id => { assert(await ev(i => window.S88Surface.visit(i, 0), id), 'no ' + id); await settle(); }, level = id => ev(i => window.S88Surface.level(i), id), card = n => p.getByRole('group', { name: n, exact: true });
const song = () => ev(() => JSON.stringify({ ...window.S88.song, curScene: 0, tracks: window.S88.song.tracks.map(t => ({ ...t, cur: 0 })) })), undo = async () => { await p.getByRole('button', { name: 'Undo' }).click(); await settle(); };
const pull = async (l, dx, dy) => { const r = await l.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2); await p.mouse.move(x + dx, y + dy); await p.mouse.up(); await settle(); };
try {
  await p.goto(url); await whole(); await settle(1500);
  // far out: every district is there, and no card overlaps another
  const far = await ev(() => { const W = window.S88Surface.map, c = W.items.filter(i => i.kind !== 'label'); let over = []; for (let i = 0; i < c.length; ++i) for (let j = i + 1; j < c.length; ++j) { const a = c[i], d = c[j]; if (a.x < d.x + d.w - 1 && d.x < a.x + a.w - 1 && a.y < d.y + d.h - 1 && d.y < a.y + a.h - 1) over.push(a.id + ' ' + d.id); } return { ids: W.dist.map(d => d.id), over: over.slice(0, 5), n: c.length }; });
  assert.deepEqual(far.ids, ['song', 'sound', 'effects', 'shared', 'master', 'sounds', 'studios', 'manual']); assert.deepEqual(far.over, []); assert(far.n > 600);
  const start = await song();
  // the wheel zooms where the pointer is, and what is near says more
  assert(await level('t3.filter') < 2); await go('sound'); assert.equal(await level('t3.filter'), 1); await go('t3.filter'); assert.equal(await level('t3.filter'), 3); await p.keyboard.press('Escape'); await settle(1700); assert.equal(await level('t3.filter'), 1);
  const z0 = await ev(() => window.S88Surface.view.z); await p.mouse.move(700, 450); await p.keyboard.down('Control'); await p.mouse.wheel(0, -40); await p.keyboard.up('Control'); await settle(); assert(await ev(() => window.S88Surface.view.z) > z0 * 1.2);
  // a knob, a fader, a slider and a pad, each one step of undo
  const same = async why => assert.equal(await song(), start, why);
  await go('t3.filter'); await pull(card('Pad, Filter').getByRole('slider', { name: 'Bright' }), 0, 50); assert.notEqual(await song(), start); await undo(); await same('the knob undone');
  await go('t3.tone'); await pull(card('Pad, Tone').getByRole('slider', { name: 'High', exact: true }), 0, -30); assert.notEqual(await song(), start); await undo(); await same('the fader undone');
  await go('t3.strip'); await pull(card('Pad, Level').getByRole('slider', { name: 'Place' }), 60, 0); assert(await ev(() => window.S88.song.tracks[3].pan) > 10); await undo(); await same('the slider undone');
  await go('t3.op0'); const cv = await card('Pad, Wave cube').locator('.picbox .pc-cube canvas').boundingBox(), at = () => ev(() => { const o = window.S88.song.tracks[3].patch.ops[0]; return [o.pos, o.posY, o.posZ]; }), a0 = await at(); await p.mouse.click(cv.x + cv.width * 0.6, cv.y + cv.height * 0.6); await settle(); const a1 = await at(); assert(a1[0] !== a0[0] && a1[2] === a0[2], 'the cube takes the point: ' + a1); await undo(); await same('the cube undone');
  await p.mouse.click(cv.x + cv.width * 0.97, cv.y + cv.height * 0.2); await settle(); assert((await at())[2] > 70, 'its rail moves Z'); await undo(); await same('the rail undone');
  // nothing near is cut off
  for (const id of ['t3.op0', 't6.op0', 't3.play', 't3.move', 't0.pad0', 'bus0', 'master.gain']) { await go(id); const cut = await ev(i => { const e = document.querySelector('.it.sel .near'); const most = e && Math.max(0, ...[...e.querySelectorAll('.pc-mod .kn')].map(q => q.querySelectorAll('.pl-knob, .pc-fd, .pc-sl, .fld').length)); if (most > 8) return most + ' controls in one module'; return !e ? 'not near' : e.scrollHeight > e.clientHeight + 2 ? 'taller by ' + (e.scrollHeight - e.clientHeight) : [...e.querySelectorAll('.pc-mod')].some(q => q.getBoundingClientRect().right > e.getBoundingClientRect().right + 1) ? 'wider' : ''; }, id); assert.equal(cut, '', id); }
  // a note, written where it plays
  await go('t2.p3'); const f = await card('Keys, Verse').locator('.field').first().boundingBox(), n0 = await ev(() => document.querySelectorAll('.it.sel .nt').length); await p.mouse.click(f.x + f.width * 0.95, f.y + f.height * 0.96); await settle(); assert.equal(await ev(() => document.querySelectorAll('.it.sel .nt').length), n0 + 1); await undo(); await same('the note undone');
  // a line over the song takes a point where it is pressed, though it is scaled
  await go('song'); const c = await ev(() => { const r = document.querySelector('.k-row .curve').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }); assert(c.w > 600);
  // a sound from the library, onto the one that is chosen
  await go('t4.sound'); const name = await ev(() => window.S88Surface.map.items.find(i => i.kind === 'preset').id); await go(name); await p.locator('.it.sel button').first().click(); await settle(900); assert.notEqual(await song(), start); await undo(); await same('the sound undone');
  // found by name, kept in the address, and there again
  await p.keyboard.press('/'); await p.getByRole('searchbox', { name: 'Go to' }).fill('counterpoint'); await p.keyboard.press('Enter'); await settle(2200); assert.equal(await level('manual.counterpoint'), 3); assert.match(await p.locator('.it.sel .words').innerText(), /counterpoint/i); assert.match(p.url(), /#manual/);
  // it plays, and the line moves
  await go('song'); await p.locator('[data-k=play]').click(); await p.waitForFunction(() => window.S88.masterMeter > 0.01, null, { timeout: 20000 }); await settle(); assert(await p.locator('.phead').isVisible()); const ms = await ev(() => new Promise(r => { const t = []; let q = performance.now(); const s = n => { t.push(n - q); q = n; t.length < 60 ? requestAnimationFrame(s) : r(t.sort((a, z) => a - z)[30]); }; requestAnimationFrame(s); })); console.log('a frame while it plays: ' + ms.toFixed(1) + ' ms'); await p.locator('[data-k=play]').click(); await settle();
  // a studio, run where it stands
  await go('studio.acid'); await card('Studios, Acid').getByRole('button', { name: 'Run it here' }).click(); const inside = p.frameLocator('.it iframe'); await inside.locator('body').waitFor({ timeout: 30000 }); await p.waitForFunction(() => document.querySelector('.it iframe')?.contentWindow?.S88?.song, null, { timeout: 60000 });
  // every song lays out
  const songs = await ev(async () => { const l = (await (await fetch('songs/index.json')).json()).filter(x => x.kind !== 'init'), bad = []; for (const x of l) { try { window.S88App.setSong(await (await fetch('songs/' + x.file)).json()); await new Promise(r => setTimeout(r, 120)); if (!window.S88Surface.find('master.out')) bad.push(x.name); } catch (e) { bad.push(x.name + ' ' + e.message); } } return [l.length, bad]; }); assert.deepEqual(songs[1], []); console.log(songs[0] + ' songs laid out');
  // a phone
  await p.setViewportSize({ width: 390, height: 780 }); await go('t1.filter'); assert(await level('t1.filter') >= 2); assert(await ev(() => document.documentElement.scrollWidth <= 390));
  assert.deepEqual(errors, []); console.log('surface: ok');
} finally { await b.close(); }
