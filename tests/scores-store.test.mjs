// SPDX-License-Identifier: MIT
// Read-only score server (tools/scores/store.mjs + query-worker.mjs + tools/feedback/serve.mjs) and commands (ui/os/app/scores.js) tests.
// Uses a tiny collection generated with our own MusicXML writer (ui/os/doc/musicxml.js).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { listen, connection } from './scores-http.mjs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { server } from '../tools/feedback/serve.mjs';
import { convert } from '../tools/scores/convert.mjs';
import { acceptsGzip } from '../tools/scores/store.mjs';

/** Minimal fetch-compatible client over node:http (unaffected by headless.js virtual setTimeout).
 * @param {string} url @param {{ method?: string, headers?: Record<string, string> }} [o] */
function req(url, o = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const q = http.request({
      host: u.hostname, port: u.port, path: u.pathname + u.search,
      method: o.method || 'GET', headers: o.headers || {}, ...connection(u),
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
          raw: buf,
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

/** Build a minimal synthetic database with 37 scores (pagination, cursors, sharp/flat keys, duplicates, conflicts, tunes).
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
      parts: [{ name: 'Piano', program: 0, pitches: [76, 75, 76, 75, 76, 71, 74, 72, 69, 60, 64, 69, 71, 64] }],
    },
    {
      id: 'fsharp1', title: 'Prelude in F# minor', composer: 'F. Chopin', encoder: 'P. Note',
      genres: 'classical', tags: 'prelude', rating: 4.75, views: 1800, fifths: 3, minor: true,
      parts: [{ name: 'Piano', program: 0, pitches: [66, 68, 69, 73, 71, 69, 68, 66] }],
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
  // Add 30 distinct pieces so pagination (30 at a time) & cursors are exercised (each with its own melody).
  for (let i = 1; i <= 30; ++i) {
    specs.push({
      id: 'etude' + i,
      title: 'Study No. ' + String(i).padStart(2, '0'),
      composer: i % 2 ? 'Frédéric Chopin' : 'Carl Czerny',
      encoder: 'Editor ' + i,
      genres: 'classical',
      tags: 'study-piano',
      rating: 4.0 - i * 0.02,
      views: 100 + i * 10,
      fifths: -4,
      minor: true,
      parts: [{ name: 'Piano', program: 0, pitches: [60, 60 + (i % 7) + 1, 65 + (i % 5), 62, 67 - (i % 4), 60 + (i % 9), 64, 60] }],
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

test('Accept-Encoding gzip weight parsing', () => {
  assert.equal(acceptsGzip('gzip, deflate'), true);
  assert.equal(acceptsGzip('gzip;q=0'), false);
  assert.equal(acceptsGzip('gzip; q=0.0, br; q=1.0'), false);
  assert.equal(acceptsGzip('gzip;q=0, *;q=1'), false);
  assert.equal(acceptsGzip('*;q=0.5'), true);
  assert.equal(acceptsGzip(''), false);
});

test('serve.mjs without STELLATE_SCORES changes nothing', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-nosrv-'));
  const fb = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-fb-'));
  t.after(() => { fs.rmSync(root, { recursive: true, force: true }); fs.rmSync(fb, { recursive: true, force: true }); });
  fs.writeFileSync(path.join(root, 'index.html'), 'hi');
  const prev = process.env.STELLATE_SCORES;
  delete process.env.STELLATE_SCORES;
  t.after(() => { if (prev !== undefined) process.env.STELLATE_SCORES = prev; });

  const s = server(root, { dir: fb });
  const at = await listen(s);
  t.after(() => { s.close(); s.closeAllConnections(); });

  const r1 = await req(at + '/scores');
  assert.equal(r1.status, 404);
  const r2 = await req(at + '/');
  assert.equal(r2.headers.get('x-stellate-scores'), null);
});

test('HTTP score API: summary, search, sharp keys, 14-note tune, cursors, Fuer Elise, GET-only, gzip q=0, SPL and commands', async t => {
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
  const at = await listen(s);
  t.after(() => { s.close(); s.closeAllConnections(); });

  // Fault 10: strictly GET only — HEAD, POST, PUT, DELETE all return 405 with Allow: GET.
  for (const method of ['HEAD', 'POST', 'PUT', 'DELETE']) {
    const resp = await req(at + '/scores', { method });
    assert.equal(resp.status, 405, method + ' must be 405');
    assert.equal(resp.headers.get('allow'), 'GET');
  }
  assert.equal((await req(at + '/scores/bach1.spl', { method: 'HEAD' })).status, 405);

  // /scores summary
  const sum = await req(at + '/scores').then(r => r.json());
  assert.equal(sum.scores, 'stellate-scores');
  assert.equal(sum.counts.total, 37);
  assert.equal(sum.counts.ok, 37);
  assert.equal(sum.counts.conflicts, 1);
  assert.equal(sum.counts.duplicates, 1);
  assert.equal(sum.counts.available, 35);
  assert.ok(sum.composers.some((/** @type {any} */ c) => c.name === 'Frédéric Chopin'));
  assert.ok(sum.genres.some((/** @type {any} */ g) => g.name === 'Classical'));
  assert.ok(sum.instruments.some((/** @type {any} */ i) => /piano/i.test(i.name)));

  // Fault 5: Pagination via both numeric `from` AND keyset `cursor`, plus from=10030 returns empty with more=false!
  const page1 = await req(at + '/scores/find?sort=title').then(r => r.json());
  assert.equal(page1.items.length, 30);
  assert.equal(page1.more, true);
  assert.ok(page1.next, 'page1 must return a keyset cursor');
  assert.ok(!page1.items.some((/** @type {any} */ x) => x.id === 'bach1dup'));
  assert.ok(!page1.items.some((/** @type {any} */ x) => x.id === 'conflict1'));

  const page2From = await req(at + '/scores/find?sort=title&from=30').then(r => r.json());
  assert.equal(page2From.items.length, 5);
  assert.equal(page2From.more, false);

  const page2Cursor = await req(at + '/scores/find?sort=title&cursor=' + encodeURIComponent(page1.next)).then(r => r.json());
  assert.deepEqual(page2Cursor.items.map((/** @type {any} */ x) => x.id), page2From.items.map((/** @type {any} */ x) => x.id));
  assert.equal(page2Cursor.more, false);

  const pastCap = await req(at + '/scores/find?from=10030').then(r => r.json());
  assert.equal(pastCap.items.length, 0);
  assert.equal(pastCap.more, false);

  // Licence conflict found ONLY with conflict=1.
  const noConf = await req(at + '/scores/find?q=disputed').then(r => r.json());
  assert.equal(noConf.items.length, 0);
  const withConf = await req(at + '/scores/find?q=disputed&conflict=1').then(r => r.json());
  assert.equal(withConf.items.length, 1);
  assert.equal(withConf.items[0].id, 'conflict1');

  // Words in any order, accents/case ignored, beginnings found, AND German "Fuer Elise" alias!
  const anyOrder = await req(at + '/scores/find?q=minor+fug').then(r => r.json());
  assert.deepEqual(anyOrder.items.map((/** @type {any} */ x) => x.id), ['bach1']);
  const noAccent = await req(at + '/scores/find?q=fur+elise').then(r => r.json());
  assert.deepEqual(noAccent.items.map((/** @type {any} */ x) => x.id), ['beeth1']);
  const withUmlaut = await req(at + '/scores/find?q=' + encodeURIComponent('Für Elise')).then(r => r.json());
  assert.deepEqual(withUmlaut.items.map((/** @type {any} */ x) => x.id), ['beeth1']);
  const fuerElise = await req(at + '/scores/find?q=Fuer+Elise').then(r => r.json());
  assert.deepEqual(fuerElise.items.map((/** @type {any} */ x) => x.id), ['beeth1']);
  const prefix = await req(at + '/scores/find?q=beeth').then(r => r.json());
  assert.deepEqual(prefix.items.map((/** @type {any} */ x) => x.id), ['beeth1']);

  // Fault 6: F# minor vs F minor are completely distinct!
  const fSharp = await req(at + '/scores/find?key=' + encodeURIComponent('F# minor')).then(r => r.json());
  assert.deepEqual(fSharp.items.map((/** @type {any} */ x) => x.id), ['fsharp1']);
  const fNat = await req(at + '/scores/find?key=' + encodeURIComponent('F minor')).then(r => r.json());
  assert.ok(!fNat.items.some((/** @type {any} */ x) => x.id === 'fsharp1'));
  assert.equal(fNat.items.length, 30); // the 30 F minor studies (fifths = -4, minor = true)

  // Other filters: composer, key, parts, with, sort.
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

  // Fault 8: Tune search in any key, including 14+ note queries capped at 12 intervals!
  const byNotes = await req(at + '/scores/find?tune=' + encodeURIComponent('C D E C')).then(r => r.json());
  assert.deepEqual(byNotes.items.map((/** @type {any} */ x) => x.id), ['frere']);
  const byIntervals = await req(at + '/scores/find?tune=' + encodeURIComponent('+2 +2 -4')).then(r => r.json());
  assert.deepEqual(byIntervals.items.map((/** @type {any} */ x) => x.id), ['frere']);
  const byElise14 = await req(at + '/scores/find?tune=' + encodeURIComponent('C5 B4 C5 B4 C5 G4 Bb4 Ab4 F4 Ab3 C4 F4 G4 C4')).then(r => r.json());
  assert.deepEqual(byElise14.items.map((/** @type {any} */ x) => x.id), ['beeth1']);

  // Security: SQLi, path traversal, overlong params, bad cursor never fail or leak.
  assert.equal((await req(at + '/scores/..%2f..%2fetc%2fpasswd.spl')).status, 404);
  assert.equal((await req(at + '/scores/scores.sqlite')).status, 404);
  const sqli = await req(at + '/scores/find?q=' + encodeURIComponent("'; DROP TABLE scores; --") + '&sort=rating;DROP').then(r => r.json());
  assert.ok(Array.isArray(sqli.items));
  const badCur = await req(at + '/scores/find?cursor=not_valid_json_cursor').then(r => r.json());
  assert.deepEqual(badCur.items, []);

  // Fault 10: /scores/ID.spl honours Accept-Encoding q-values (gzip;q=0 returns plain text, gzip returns gzipped)
  const splNoGz = await req(at + '/scores/bach1.spl', { headers: { 'Accept-Encoding': 'gzip;q=0' } });
  assert.equal(splNoGz.status, 200);
  assert.equal(splNoGz.headers.get('content-encoding'), null);
  const splText = await splNoGz.text();
  assert.match(splText, /song\.put value=data/);

  const splGz = await req(at + '/scores/bach1.spl', { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(splGz.status, 200);
  assert.equal(splGz.headers.get('content-encoding'), 'gzip');
  assert.equal(zlib.gunzipSync(splGz.raw).toString('utf8'), splText);

  const noteHdr = decodeURIComponent(splNoGz.headers.get('x-stellate-score-note') || '');
  assert.match(noteHdr, /Fugue in D minor/);
  assert.match(noteHdr, /Johann Sebastian Bach/);
  assert.match(noteHdr, /M\. Scriber/);
  assert.match(noteHdr, /PDMX/);
  assert.match(noteHdr, /Public Domain/);

  // ---- Commands (ui/os/app/scores.js): unchanged, must continue working seamlessly
  H.reset();
  A.scores.reset();
  assert.equal(C.can('scores.find'), false);
  assert.equal(C.can('scores.open', { id: 'bach1' }), false);
  assert.match(C.whyNot('scores.find'), /no score library/i);

  const origFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = origFetch; A.scores.reset(); });
  globalThis.fetch = (/** @type {any} */ u, /** @type {any} */ o) => {
    const str = String(u);
    if (str.startsWith('/')) return req(at + str, o);
    if (/^https?:/.test(str)) return req(str, o);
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
  assert.deepEqual(Schema.validate(M.song), []);
});

test('A long score title fits the song and keeps its full credit',async t => {
  const title = 'An evening on the far side of the lake';
  const spl = W.S88SongSpl.write(M.initSong(1));
  t.after(() => { globalThis.fetch = headlessFetch; A.scores.reset(); });
  A.scores.reset();
  globalThis.fetch = async u => String(u).endsWith('.spl')
    ? new Response(spl,{headers:{'x-stellate-score-note':encodeURIComponent(title)}})
    : Response.json({scores:'stellate-scores'});
  assert(await A.scores.check());
  const opened = await C.exec('scores.open',{id:'long'});
  assert.equal(opened.name,title.slice(0,24));
  assert.equal(opened.note,title);
});
