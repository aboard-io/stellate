// SPDX-License-Identifier: MIT
// Read-only score server (tools/scores/store.mjs + tools/feedback/serve.mjs) and commands (ui/os/app/scores.js) tests.
// Uses a tiny collection generated with our own MusicXML writer (ui/os/doc/musicxml.js).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { server } from '../tools/feedback/serve.mjs';
import { convert } from '../tools/scores/convert.mjs';

/** Minimal fetch-compatible client over node:http (unaffected by headless.js virtual setTimeout).
 * @param {string} url @param {{ method?: string, headers?: Record<string, string> }} [o] */
function req(url, o = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const q = http.request({
      host: u.hostname, port: u.port, path: u.pathname + u.search,
      method: o.method || 'GET', headers: o.headers || {}, agent: false,
    }, r => {
      const chunks = /** @type {Buffer[]} */ ([]);
      r.on('data', d => chunks.push(d));
      r.on('end', () => {
        const buf = Buffer.concat(chunks);
        const hdrs = new Headers();
        for (const [k, v] of Object.entries(r.headers)) if (v != null) hdrs.set(k, Array.isArray(v) ? v.join(', ') : v);
        resolve({
          ok: (r.statusCode || 0) >= 200 && (r.statusCode || 0) < 300,
          status: r.statusCode || 0,
          headers: hdrs,
          text: async () => buf.toString('utf8'),
          json: async () => JSON.parse(buf.toString('utf8')),
        });
      });
    });
    q.on('error', reject);
    q.end();
  });
}

const require = createRequire(import.meta.url);

/** Boot headless Stellate 88 once for command tests + MusicXML writing. */
const H = require('./headless.js').boot();
await H.ready;
const headlessFetch = globalThis.fetch;
const W = /** @type {any} */ (globalThis.window);
const { S88MusicXml: MX, S88C: C, S88App: A, S88: M, S88Schema: Schema } = W;

/** Build a minimal synthetic database with 36 scores (including pagination, duplicates, conflicts, tunes).
 * @param {string} dir */
async function buildTinyLibrary(dir) {
  fs.mkdirSync(path.join(dir, 'mxl'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'down'), { recursive: true });

  const makeXml = (/** @type {any} */ s) => {
    let { text } = MX.write({
      name: s.title,
      tempos: [{ t: 0, bpm: s.bpm || 120 }],
      meters: [{ t: 0, num: s.num || 4, den: s.den || 4 }],
      keys: [{ t: 0, fifths: s.fifths || 0, minor: !!s.minor }],
      marks: [],
      parts: s.parts.map((/** @type {any} */ p, /** @type {number} */ i) => ({
        id: 'p' + i, name: p.name, program: p.program, drums: !!p.drums,
        notes: p.pitches.map((/** @type {number} */ n, /** @type {number} */ k) => ({ t: k, d: 1, n, v: 84 })),
      })),
      end: Math.max(4, ...s.parts.map((/** @type {any} */ p) => p.pitches.length)),
      left: [],
    });
    const creators = [
      s.composer ? `<creator type="composer">${s.composer}</creator>` : '',
      s.arranger ? `<creator type="arranger">${s.arranger}</creator>` : '',
    ].filter(Boolean).join('');
    if (creators) text = text.replace('<identification>', '<identification>' + creators);
    if (s.encoder) text = text.replace('<encoding>', `<encoding><encoder>${s.encoder}</encoder>`);
    return text;
  };

  const specs = [
    {
      id: 'bach1', title: 'Fugue in D minor', composer: 'J.S. Bach', encoder: 'M. Scriber',
      genres: 'classical', tags: 'baroque-counterpoint', rating: 4.9, views: 4000, fifths: -1, minor: true,
      parts: [
        { name: 'Violin', program: 40, pitches: [62, 64, 65, 62, 69, 67, 65, 64] },
        { name: 'Cello', program: 42, pitches: [50, 52, 53, 50] },
      ],
    },
    {
      id: 'bach1dup', title: 'Fugue in D minor', composer: 'Bach, Johann Sebastian', encoder: 'Dup',
      genres: 'classical', tags: 'baroque', rating: 3.1, views: 40, fifths: -1, minor: true,
      duplicateOf: 'bach1',
      parts: [{ name: 'Piano', program: 0, pitches: [62, 64, 65, 62] }],
    },
    {
      id: 'beeth1', title: 'Für Elise', composer: 'L. van Beethoven', encoder: 'K. Editor',
      genres: 'classical', tags: 'piano-bagatelle', rating: 4.8, views: 9500, fifths: 0, minor: true, num: 3, den: 8,
      parts: [{ name: 'Piano', program: 0, pitches: [76, 75, 76, 75, 76, 71, 74, 72, 69] }],
    },
    {
      id: 'twinkleC', title: 'Twinkle Variations', composer: 'W.A. Mozart', encoder: 'W. Copy',
      genres: 'classical', tags: 'theme', rating: 4.7, views: 2100, fifths: 0, minor: false,
      parts: [{ name: 'Flute', program: 73, pitches: [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60] }],
    },
    {
      id: 'frere', title: 'Frère Jacques', composer: 'Trad.', encoder: 'Folk Collector',
      genres: 'folk', tags: 'round-canon', rating: 4.6, views: 1200, fifths: 1, minor: false,
      parts: [
        { name: 'Flute', program: 73, pitches: [67, 69, 71, 67, 67, 69, 71, 67] },
        { name: 'Clarinet', program: 71, pitches: [62, 64, 66, 62] },
        { name: 'Bassoon', program: 70, pitches: [55, 57, 59, 55] },
        { name: 'French Horn', program: 60, pitches: [60, 62, 64, 60] },
      ],
    },
    {
      id: 'conflict1', title: 'Disputed Rag', composer: 'Scott Joplin', encoder: 'Uploader',
      genres: 'jazz', tags: 'ragtime', rating: 5.0, views: 8000, fifths: -2, minor: false, conflict: true,
      parts: [{ name: 'Piano', program: 0, pitches: [70, 72, 74, 77] }],
    },
  ];
  // Add 30 more pieces so pagination (30 at a time) is exercised.
  for (let i = 1; i <= 30; ++i) {
    specs.push({
      id: 'etude' + i,
      title: 'Study No. ' + i,
      composer: i % 2 ? 'Frédéric Chopin' : 'Carl Czerny',
      encoder: 'Editor ' + i,
      genres: 'classical',
      tags: 'study-piano',
      rating: 4.0 - i * 0.02,
      views: 100 + i * 10,
      fifths: 0,
      minor: false,
      parts: [{ name: 'Piano', program: 0, pitches: [60, 62, 64, 65, 67] }],
    });
  }

  const csvCols = [
    'path', 'mxl', 'rating', 'n_ratings', 'n_views', 'license', 'license_url', 'license_conflict',
    'genres', 'groups', 'tags', 'song_name', 'title', 'subtitle', 'artist_name', 'composer_name',
    'publisher', 'best_unique_arrangement', 'is_best_unique_arrangement',
  ];
  const esc = (/** @type {any} */ v) => /[",\n]/.test(String(v ?? '')) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v ?? '');
  const lines = [csvCols.join(',')];
  for (const s of specs) {
    fs.writeFileSync(path.join(dir, `mxl/${s.id}.musicxml`), makeXml(s));
    const best = s.duplicateOf || s.id;
    const row = /** @type {Record<string, any>} */ ({
      path: `./data/${s.id}.json`,
      mxl: `./mxl/${s.id}.musicxml`,
      rating: s.rating,
      n_ratings: 10,
      n_views: s.views,
      license: s.id === 'frere' ? 'cc-zero' : 'publicdomain',
      license_url: s.id === 'frere' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : 'https://creativecommons.org/publicdomain/mark/1.0/',
      license_conflict: s.conflict ? 'True' : 'False',
      genres: s.genres,
      groups: '',
      tags: s.tags,
      song_name: s.title,
      title: s.title,
      subtitle: '',
      artist_name: '',
      composer_name: s.composer,
      publisher: s.encoder,
      best_unique_arrangement: `./data/${best}.json`,
      is_best_unique_arrangement: s.duplicateOf ? 'False' : 'True',
    });
    lines.push(csvCols.map(c => esc(row[c])).join(','));
  }
  fs.writeFileSync(path.join(dir, 'down/PDMX.csv'), lines.join('\n') + '\n');
  await convert({ data: dir, jobs: 2, quiet: true });
  return path.join(dir, 'scores.sqlite');
}

test('serve.mjs without STELLATE_SCORES changes nothing', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-nosrv-'));
  const fb = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-fb-'));
  t.after(() => { fs.rmSync(root, { recursive: true, force: true }); fs.rmSync(fb, { recursive: true, force: true }); });
  fs.writeFileSync(path.join(root, 'index.html'), 'hi');
  const prev = process.env.STELLATE_SCORES;
  delete process.env.STELLATE_SCORES;
  t.after(() => { if (prev !== undefined) process.env.STELLATE_SCORES = prev; });

  const s = server(root, { dir: fb });
  await new Promise(ok => s.listen(0, '127.0.0.1', () => ok(undefined)));
  t.after(() => { s.close(); s.closeAllConnections(); });
  const at = `http://127.0.0.1:${/** @type {any} */ (s.address()).port}`;

  const r1 = await req(at + '/scores');
  assert.equal(r1.status, 404);
  const r2 = await req(at + '/');
  assert.equal(r2.headers.get('x-stellate-scores'), null);
});

test('HTTP score API: summary, search, tune, conflicts, duplicates, security, SPL and commands', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-lib-'));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-web-'));
  const fb = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-fb2-'));
  t.after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(fb, { recursive: true, force: true });
  });
  fs.writeFileSync(path.join(root, 'index.html'), 'ok');
  const dbFile = await buildTinyLibrary(dir);

  const s = server(root, { dir: fb, scores: dbFile });
  await new Promise(ok => s.listen(0, '127.0.0.1', () => ok(undefined)));
  t.after(() => { s.close(); s.closeAllConnections(); });
  const at = `http://127.0.0.1:${/** @type {any} */ (s.address()).port}`;

  // GET only: POST/PUT/DELETE refused with 405.
  assert.equal((await req(at + '/scores', { method: 'POST' })).status, 405);
  assert.equal((await req(at + '/scores/find', { method: 'DELETE' })).status, 405);
  assert.equal((await req(at + '/scores/bach1.spl', { method: 'PUT' })).status, 405);

  // /scores summary
  const sum = await req(at + '/scores').then(r => r.json());
  assert.equal(sum.scores, 'stellate-scores');
  assert.equal(sum.counts.total, 36);
  assert.equal(sum.counts.ok, 36);
  assert.equal(sum.counts.conflicts, 1);
  assert.equal(sum.counts.duplicates, 1);
  assert.equal(sum.counts.available, 34);
  assert.ok(sum.composers.some((/** @type {any} */ c) => c.name === 'Frédéric Chopin'));
  assert.ok(sum.genres.some((/** @type {any} */ g) => g.name === 'Classical'));
  assert.ok(sum.instruments.some((/** @type {any} */ i) => /piano/i.test(i.name)));

  // Pagination: 30 at a time, duplicates folded, licence conflict hidden by default.
  const page1 = await req(at + '/scores/find').then(r => r.json());
  assert.equal(page1.items.length, 30);
  assert.equal(page1.more, true);
  assert.ok(!page1.items.some((/** @type {any} */ x) => x.id === 'bach1dup'));
  assert.ok(!page1.items.some((/** @type {any} */ x) => x.id === 'conflict1'));
  const page2 = await req(at + '/scores/find?from=30').then(r => r.json());
  assert.equal(page2.items.length, 4);
  assert.equal(page2.more, false);

  // Licence conflict found ONLY with conflict=1.
  const noConf = await req(at + '/scores/find?q=disputed').then(r => r.json());
  assert.equal(noConf.items.length, 0);
  const withConf = await req(at + '/scores/find?q=disputed&conflict=1').then(r => r.json());
  assert.equal(withConf.items.length, 1);
  assert.equal(withConf.items[0].id, 'conflict1');

  // Words in any order, accents and case ignored, beginnings of words found.
  const anyOrder = await req(at + '/scores/find?q=minor+fug').then(r => r.json());
  assert.deepEqual(anyOrder.items.map((/** @type {any} */ x) => x.id), ['bach1']);
  const noAccent = await req(at + '/scores/find?q=fur+elise').then(r => r.json());
  assert.deepEqual(noAccent.items.map((/** @type {any} */ x) => x.id), ['beeth1']);
  const prefix = await req(at + '/scores/find?q=beeth').then(r => r.json());
  assert.deepEqual(prefix.items.map((/** @type {any} */ x) => x.id), ['beeth1']);

  // Filters: composer, key, parts, with, sort.
  const byComp = await req(at + '/scores/find?composer=bach').then(r => r.json());
  assert.deepEqual(byComp.items.map((/** @type {any} */ x) => x.id), ['bach1']);
  const byKey = await req(at + '/scores/find?key=dm').then(r => r.json());
  assert.deepEqual(byKey.items.map((/** @type {any} */ x) => x.id), ['bach1']);
  const byParts = await req(at + '/scores/find?parts=4').then(r => r.json());
  assert.deepEqual(byParts.items.map((/** @type {any} */ x) => x.id), ['frere']);
  const byWith = await req(at + '/scores/find?with=cello').then(r => r.json());
  assert.deepEqual(byWith.items.map((/** @type {any} */ x) => x.id), ['bach1']);
  const byViews = await req(at + '/scores/find?sort=views').then(r => r.json());
  assert.equal(byViews.items[0].id, 'beeth1');

  // Tune search in ANY key (Frère Jacques is in G major: G A B G -> +2 +2 -4, searched as C D E C and as intervals!).
  const byNotes = await req(at + '/scores/find?tune=' + encodeURIComponent('C D E C')).then(r => r.json());
  assert.deepEqual(byNotes.items.map((/** @type {any} */ x) => x.id), ['frere']);
  const byIntervals = await req(at + '/scores/find?tune=' + encodeURIComponent('+2 +2 -4')).then(r => r.json());
  assert.deepEqual(byIntervals.items.map((/** @type {any} */ x) => x.id), ['frere']);
  const byTwinkle = await req(at + '/scores/find?tune=' + encodeURIComponent('D4 D4 A4 A4 B4 B4 A4')).then(r => r.json());
  assert.deepEqual(byTwinkle.items.map((/** @type {any} */ x) => x.id), ['twinkleC']);

  // Security: SQLi, path traversal, overlong params never fail or leak.
  assert.equal((await req(at + '/scores/..%2f..%2fetc%2fpasswd.spl')).status, 404);
  assert.equal((await req(at + '/scores/scores.sqlite')).status, 404);
  const sqli = await req(at + '/scores/find?q=' + encodeURIComponent("'; DROP TABLE scores; --") + '&sort=rating;DROP').then(r => r.json());
  assert.ok(Array.isArray(sqli.items));
  const overlong = await req(at + '/scores/find?q=' + 'a'.repeat(5000)).then(r => r.json());
  assert.ok(Array.isArray(overlong.items));

  // /scores/ID.spl
  const splResp = await req(at + '/scores/bach1.spl');
  assert.equal(splResp.status, 200);
  const splText = await splResp.text();
  assert.match(splText, /song\.put value=data/);
  const noteHdr = decodeURIComponent(splResp.headers.get('x-stellate-score-note') || '');
  assert.match(noteHdr, /Fugue in D minor/);
  assert.match(noteHdr, /Johann Sebastian Bach/);
  assert.match(noteHdr, /M\. Scriber/);
  assert.match(noteHdr, /PDMX/);
  assert.match(noteHdr, /Public Domain/);

  // ---- Commands (ui/os/app/scores.js): when false without server, true with server, opens song with credit in song.note
  H.reset();
  A.scores.reset();
  assert.equal(C.can('scores.find'), false);
  assert.equal(C.can('scores.open', { id: 'bach1' }), false);
  assert.match(C.whyNot('scores.find'), /no score library/i);

  // Point fetch at our live test server and check availability.
  const origFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = origFetch; A.scores.reset(); });
  globalThis.fetch = (/** @type {any} */ u, /** @type {any} */ o) => {
    const s = String(u);
    if (s.startsWith('/')) return req(at + s, o);
    if (/^https?:/.test(s)) return req(s, o);
    return headlessFetch(u, o);
  };

  assert.equal(await A.scores.check(), true);
  assert.equal(C.can('scores.find'), true);
  const found = await C.exec('scores.find', { composer: 'bach' });
  assert.equal(found.items.length, 1);
  assert.equal(found.items[0].id, 'bach1');

  const opened = await C.exec('scores.open', { id: 'bach1' });
  assert.equal(opened.id, 'bach1');
  assert.equal(M.song.tracks.length, 2);
  assert.match(M.song.note || '', /Fugue in D minor/);
  assert.match(M.song.note || '', /Johann Sebastian Bach/);
  assert.match(M.song.note || '', /M\. Scriber/);
  assert.match(M.song.note || '', /PDMX/);
  assert.match(M.song.note || '', /Public Domain/);
  assert.deepEqual(Schema.validate(M.song), []);
});
