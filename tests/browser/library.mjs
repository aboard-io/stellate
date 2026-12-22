// Everything the Library lists is there and is SPL: every script of every folder opens in the editor's own terms and
// parses, every effect's script builds an effect, every example and a spread of the scores make a song.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 860 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
try {
  await p.goto(studio()); await p.waitForFunction(() => window.S88SplHome && window.S88?.song?.tracks);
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
  // every script on disk is in the browser's own lists
  const short = await p.evaluate(async () => { const S = await (await fetch('spl/scripts.json')).json(), rows = [...document.querySelectorAll('.wb-st-row')]; return { n: S.instruments.length, rows: rows.length }; });
  assert(short.n >= 29);
  await p.goto(studio('#/source/instruments')); await p.reload(); await p.waitForFunction(n => document.querySelectorAll('.wb-st-pane[data-pane="1"] .wb-st-row').length === n, short.n, { timeout: 20000 });
  // from the list to the timeline: a score opened by hand
  await p.goto(studio('#/source/repertoire/satie-gymnopedie-1')); await p.reload(); await p.waitForFunction(() => /Satie/.test(document.querySelector('#wb-code-area')?.value || ''), null, { timeout: 20000 });
  await p.locator('.p-btn', { hasText: 'OPEN SONG' }).first().click(); await p.waitForFunction(() => /GYMNOP/i.test(window.S88.song.name), null, { timeout: 40000 });
  await p.goto(studio('#/source/effects/float-delay')); await p.reload(); await p.waitForFunction(() => /^effect /m.test(document.querySelector('#wb-code-area')?.value || ''), null, { timeout: 20000 });
  await p.locator('.p-btn', { hasText: 'ADD TO TRACK' }).first().click(); await p.waitForFunction(() => (window.S88.song.micro || []).some(Boolean) && window.S88.song.tracks.some(t => (t.inserts || []).some(x => x.type === 'USER')), null, { timeout: 40000 });
  assert.deepEqual(errors, []); console.log('the library: ok');
} finally { await b.close(); }
