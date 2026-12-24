// Everything the library lists is there and is SPL: every script of every folder is on the page's own shelves and
// parses, every effect's script builds an effect, every example and a spread of the scores make a song.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 860 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
try {
  await p.goto(home()); await whole(p); await p.evaluate(() => window.S88Rooms.need('kernel.js', 'song-runner.js'));
  const bad = await p.evaluate(async () => {
    const S = await (await fetch('spl/scripts.json')).json(), scores = await (await fetch('spl/scores/index.json')).json(), out = [];
    const text = async path => { const r = await fetch(path); if (!r.ok) throw Error('missing'); return r.text(); };
    for (const [kind, list] of Object.entries(S)) for (const x of list) {
      try { if (!x.name || !x.about || /@/.test(x.about)) throw Error('no words: ' + x.about); await text(x.path); } catch (e) { out.push(kind + '/' + x.id + ': ' + e.message); }
    }
    const run = async (what, path, want) => { const r = await window.S88Songs.run(await text(path)); if (!r.ok) out.push(what + ': line ' + r.line + ' ' + r.error); else if (!want(r.song)) out.push(what + ': made nothing'); };
    for (const x of S.effects) await run('effect ' + x.id, x.path, s => (s.micro || []).some(Boolean));
    for (const x of S.examples) await run('example ' + x.id, x.path, s => s.tracks.length);
    for (const x of scores.filter((_, i) => i % 6 === 0 || i > 100)) await run('score ' + x.id, 'spl/scores/' + x.id + '.spl', s => s.tracks.some(t => t.patterns.some(q => q.notes && q.notes.length)));
    return out;
  });
  assert.deepEqual(bad, []);
  // the page's own library has every one of them, by the name it goes by there
  const short = await p.evaluate(async () => { const S = await (await fetch('spl/scripts.json')).json(), B = window.S88Surface.page.g.browse, all = B.shelves.flatMap(s => s.families.flatMap(f => f.items)), out = {};
    for (const [kind, list] of Object.entries(S)) { const no = list.filter(x => !all.some(e => e.src && e.src.path === x.path)); if (no.length) out[kind] = no.map(x => x.id); } return out; });
  assert.deepEqual(short, { studios: ['fux'] }); // (the course has it: ui/kit/shelf.js, TWIN)
  // chosen in it: a score is the song, an effect is on the sound in hand
  const use = async id => { assert(await p.evaluate(async id => { const g = window.S88Surface.page.g, e = g.browse.get(id); if (!e) throw new Error('no ' + id); return g.browse.use(e, g.U.t); }, id), id + ' is used'); };
  await use('rep:satie-gymnopedie-1'); await p.waitForFunction(() => /GYMNOP/i.test(window.S88.song.name), null, { timeout: 40000 });
  await p.evaluate(() => { window.S88Surface.page.g.U.t = 0; }); await use('effects:float-delay'); await p.waitForFunction(() => (window.S88.song.micro || []).some(Boolean) && window.S88.song.tracks[0].inserts.some(x => x.type === 'USER'), null, { timeout: 40000 });
  assert.deepEqual(errors, []); console.log('the library: ok');
} finally { await b.close(); }
