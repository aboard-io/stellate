// The song as it was left (ui/kept-song.js): the old page's last song is opened here once, or kept in the library beside one made here; and a
// song too large for the small store comes back too.
import assert from 'node:assert/strict';
import { chromium, home, site } from './site.mjs';
const b = await chromium.launch(); const fresh = async () => { const c = await b.newContext({ viewport: { width: 1200, height: 800 } }), p = await c.newPage(); await p.goto(new URL('icons/favicon-32.png', site).href); return p; };
const up = async p => { await p.goto('about:blank'); await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); }, name = p => p.evaluate(() => S88.song.name);
const old = (await (await fetch(new URL('songs/first-light.json', site))).json()), raw = JSON.stringify({ ...old, name: 'FROM BEFORE' });
try {
  let p = await fresh(); await p.evaluate(s => localStorage.setItem('s88.home.song.v1', s), raw); await up(p); assert.equal(await name(p), 'FROM BEFORE', 'opened');
  await p.evaluate(() => S88C.exec('song.name', { value: 'MADE HERE' }) || S88App.editBy([S88Ops.set(['name'], 'MADE HERE')], 'NAME')); await p.waitForTimeout(1200); await up(p); assert.equal(await name(p), 'MADE HERE', 'once only');
  p = await fresh(); await p.evaluate(s => { localStorage.setItem('s88.home.song.v1', s); localStorage.setItem('s88_daw_song', s.replace('FROM BEFORE', 'MINE')); }, raw); await up(p); assert.equal(await name(p), 'MINE'); assert.ok((await p.evaluate(async () => (await S88.files.listSongs()).map(x => x.name))).some(n => /FROM BEFORE/.test(n)), 'kept beside it');
  // a full small store
  await p.evaluate(() => { try { for (let i = 0; ; ++i) localStorage.setItem('fill' + i, 'x'.repeat(200000)); } catch { /* (full) */ } S88App.editBy([S88Ops.set(['name'], 'LARGE')], 'NAME'); return S88KeptSong.put({ ...S88.song, notes: 'y'.repeat(4000000) }); }); await p.waitForTimeout(1500); await p.evaluate(() => S88KeptSong.put({ ...S88.song, about: 'y'.repeat(4000000) }));
  await up(p); assert.equal(await name(p), 'LARGE'); console.log('The song is there again, from the old page too');
} finally { await b.close(); }
