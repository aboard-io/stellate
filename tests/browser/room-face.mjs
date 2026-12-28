// An instrument on its own face (ui/room-face.js) and the whole sound in the drawer (ui/daw-voice.js): a piano drawn, its
// microphones put up and undone; a rack as its real panel, a knob of it turned; the keys a sound plays. No page errors.
//   node tests/browser/run.mjs room-face
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = []; p.on('pageerror', e => errors.push(String(e.stack || e)));
  await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const ev = (f, a) => p.evaluate(f, a), song = () => ev(() => JSON.stringify([window.S88.song.tracks[2].patch, window.S88.song.micro, window.S88.song.zones])), undo = () => p.getByRole('button', { name: 'Undo', exact: true }).click(), room = p.locator('.r-face');
  const use = id => ev(async id => { const g = window.S88Surface.page.g; g.U.t = 2; g.U.tab = 'sound'; await g.browse.ready(); await g.browse.use(g.browse.get(id), 2); g.paint(); }, id);

  // the drawer: its keys, and the way in
  await use('patches:grand-piano-model'); let was = await song(); await p.locator('[data-k=all]').click(); await p.locator('[data-k=zoneadd]').click(); const end = p.locator('[data-k=zone0hi]'); await end.focus(); await p.keyboard.press('ArrowLeft'); assert.deepEqual(await ev(() => window.S88.song.zones), [{ t: 2, lo: 0, hi: 126 }]); await undo(); await undo(); assert.ok(await song() === was, 'undone');
  await p.locator('[data-k="instrument.menu"]').click(); await p.getByRole('menuitem', { name: /^Open / }).first().click(); await room.waitFor(); await p.waitForFunction(() => document.querySelectorAll('.r-face svg.mp .mp-grab').length > 0);

  // a modelled instrument: the pair of microphones
  await p.waitForTimeout(700); await room.getByRole('button', { name: 'Use two microphones' }).click(); assert.equal(await ev(() => window.S88.song.tracks[2].patch.micPair), 1); await undo(); assert.ok(await song() === was, 'undone');

  // the song plays: the drawing is not made again and again (a card of the drawer under it once asked for that at every frame)
  await ev(() => window.S88C.exec('transport.play')); await p.waitForTimeout(1500);
  assert.ok(await ev(() => new Promise(done => { let n = 0; const o = new MutationObserver(l => { n += l.length; }); o.observe(document.querySelector('.r-face .rbar'), { childList: true }); setTimeout(() => { o.disconnect(); done(n); }, 1000); })) < 4, 'it stands still while the song plays'); await ev(() => window.S88C.exec('transport.stop')); await p.waitForTimeout(300);

  // a rack: its real panel, and a knob by its module
  await use('rack:cabinet-15'); await p.waitForFunction(() => document.querySelectorAll('.r-face .rk-mod').length > 5, null, { timeout: 30000 }); was = await song(); await room.locator('[data-k=knobs]').click(); const knob = room.locator('.fc-strip [role=slider]').first(); await knob.focus(); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(200); assert.ok(await song() !== was, 'the knob turned'); await undo(); assert.ok(await song() === was, 'undone');
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500); assert.ok(await ev(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []); console.log('room-face: ok');
} finally { await b.close(); }
