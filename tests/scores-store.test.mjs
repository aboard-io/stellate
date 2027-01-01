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

/** Build a minimal synthetic database with 37 scores (pagination, duplicates and conflicts).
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
  // Add 30 distinct pieces so pagination (30 at a time) is exercised (each with its own melody).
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

test('HTTP score API: summary, shelf pages, GET-only, gzip q=0, SPL and commands', async t => {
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

  const shelf = at + '/scores/find?shelf=Unsorted&group=0&from=';
  const first = await req(shelf + '0').then(r => r.json());
  const last = await req(shelf + '30').then(r => r.json());
  // (a shelf read from end to end comes in large pages)
  assert.equal(first.items.length, 35);
  assert.equal(first.more, false);
  assert.equal(last.from, 30);
  assert.equal(last.more, false);
  assert.equal(last.items.length, 5);
  const ids = first.items.map((/** @type {{ id: string }} */ it) => it.id);
  assert.equal(new Set(ids).size, 35);
  assert.ok(!ids.includes('conflict1') && !ids.includes('bach1dup'));
  assert.equal((await req(at + '/scores/composers')).status, 404);
  const absent = await req(at + '/scores/find?shelf=Missing').then(r => r.json());
  assert.deepEqual(absent.items, []);
  assert.equal((await req(at + '/scores/..%2f..%2fetc%2fpasswd.spl')).status, 404);
  assert.equal((await req(at + '/scores/scores.sqlite')).status, 404);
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

  // ---- Browse and open through the app
  H.reset();
  A.scores.reset();
  // (with no server there are the scores that come with Stellate, and no others)
  assert.equal(await C.exec('scores.open', { id: 'bach1' }), false);
  const own = await A.scores.all();
  assert.equal(own.length, A.scores.works(await A.scores.builtIn()).length);
  A.scores.reset();

  const origFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = origFetch; A.scores.reset(); });
  globalThis.fetch = (/** @type {any} */ u, /** @type {any} */ o) => {
    const str = String(u);
    if (str.startsWith('/')) return req(at + str, o);
    if (/^https?:/.test(str)) return req(str, o);
    return headlessFetch(u, o);
  };

  assert.equal(await A.scores.check(), true);
  assert.deepEqual((await A.scores.shelf('Unsorted')).map((/** @type {{id:string}} */ it) => it.id), ids);
  assert.ok((await A.scores.all()).some((/** @type {{id:string}} */ it) => it.id === 'bach1'), 'and a server has its own among them');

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

test('a shelf follows more, rejects broken pages, and retries without mixing attempts', async t => {
  A.scores.reset();
  t.after(() => { globalThis.fetch = headlessFetch; A.scores.reset(); });
  const shelf = 'Songs and voices';
  const one = { id: 'one', shelf, title: 'First' }, two = { ...one, id: 'two', title: 'Second' };
  const last = { items: [two], from: 1, more: false };
  let tries = 0;
  const replies = [
    new Response('', { status: 503 }),
    Response.json({ ...last, items: [one], more: true }),
    Response.json({ ...last, items: [] }),
    Response.json({ ...last, items: [{ ...two, shelf: 'Carols' }] }),
    Response.json({ ...last, from: 0 }),
    Response.json(last),
  ];
  globalThis.fetch = async url => {
    const path = String(url);
    if (path === '/scores') return Response.json({ scores: 'stellate-scores', shelves: [{ name: shelf, count: 1 }] });
    const base = '/scores/find?shelf=Songs+and+voices&group=0&from=';
    if (path === base + '0') {
      ++tries;
      return Response.json({ items: [one], more: true, from: 0 });
    }
    assert.equal(path, base + '1');
    const response = replies.shift();
    if (!response) throw Error('unexpected page');
    return response;
  };
  assert(await A.scores.check());
  for (let i = 0; i < 5; ++i) await assert.rejects(A.scores.shelf(shelf));
  const result = A.scores.shelf(shelf);
  assert.equal(A.scores.shelf(shelf), result);
  assert.deepEqual(await result, [one, two]);
  assert.equal(A.scores.shelf(shelf), result);
  assert.equal(tries, 6);
});

test('a reset retires pending shelf pages and their credits without evicting the new shelf', async t => {
  A.scores.reset();
  t.after(() => { globalThis.fetch = headlessFetch; A.scores.reset(); });
  const piece = { id: 'shared', shelf: 'Hymns', title: 'New', composer: 'Traditional' };
  const spl = W.S88SongSpl.write(M.initSong(1));
  /** @type {(r:Response)=>void} */
  let release = () => {};
  const pending = new Promise(resolve => { release = resolve; });
  globalThis.fetch = async () => pending;
  const stale = A.scores.shelf('Hymns');
  A.scores.reset();
  globalThis.fetch = async url => String(url) === '/scores' ? Response.json({ scores: 'stellate-scores' })
    : String(url).endsWith('.spl') ? new Response(spl) : Response.json({ items: [piece], more: false });
  assert(await A.scores.check());
  const current = A.scores.shelf('Hymns');
  await current;
  release(Response.json({ items: [{ ...piece, title: 'Stale' }], more: false }));
  await assert.rejects(stale);
  assert.equal(A.scores.shelf('Hymns'), current);
  const opened = await C.exec('scores.open', { id: piece.id });
  assert.match(opened.note, /^New — Traditional/);
});

for (const { prog, gain } of [{ prog: 6, gain: 10.6 }, { prog: 10, gain: 8.1 }]) {
  test(`opening legacy GM ${prog} pairs the velocity routes with their trim`, async () => {
    await W.S88L.presetsReady('patches');
    const patches = W.S88L.presets.patches;
    const current = W.S88GmTable.patch(prog, { patches });
    const song = M.initSong(1);
    const lead = song.tracks[0];
    lead.patch = { name: current.name, gain, slop: 0, mod: [{ src: 7, amt: 20 }] };
    W.S88Score.scoreSounds(song, patches);
    assert.deepEqual(lead.patch.mod, current.mod);
    assert.equal(lead.patch.gain, current.gain);
  });
}

test('a library part keeps its mix and articulation across a change of factory trim', async () => {
  const song = M.initSong(1);
  const lead = song.tracks[0];
  const mix = { level: 72, pan: -19, sends: [11, 17], joins: [1, 3] };
  Object.assign(lead, mix, { mode: 0, name: 'Solo', patch: { name: 'Trumpet, model', gain: 0.14 } });
  song.tracks.push({ ...lead, playsInto: 0, name: 'Staff 2' });
  await W.S88L.presetsReady('patches');
  const current = W.S88L.presets.patches.find((/** @type {{name:string}} */ p) => p.name === lead.patch.name);
  const patch = { ...current.patch, gain: 5 };
  W.S88Score.scoreSounds(song, [{ name: patch.name, patch }]);
  assert.equal(lead.patch.instrument.id, 'trumpet');
  assert.equal(lead.patch.gain, 3);
  assert.equal(patch.gain, 5);
  for (const [key, value] of Object.entries(mix)) assert.deepEqual(lead[key], value);
  assert.deepEqual(song.tracks[1].patch, lead.patch);
  assert.notEqual(song.tracks[1].patch, lead.patch);
});

test('staff names recover pitched models from piano and drum sample defaults', async () => {
  for (const [id, names] of Object.entries({
    trumpet: ['1st B♭ Trumpet', '2nd Bb Tpt.', 'b flat trumpets', 'Trompeten 1/2', 'Tromba in Si bemolle', 'Trompettes en si bémol'],
    'french-horn': ['Horns in F', 'Cors en Fa', 'Hörner', 'Corni I, II'],
    'kettle-drum': ['Timpani', 'Pauken', 'Timbales'],
    'bass-clarinet': ['Clarinette basse', 'Bassklarinette'],
    viola: ['Violas', 'Bratsche 2'], cello: ['Violoncelli', 'Violoncelle'],
  })) for (const name of names) {
    const song = M.initSong(1), part = song.tracks[0];
    Object.assign(part, { name, mode: 0, patch: { name: id === 'kettle-drum' ? 'Kick, sampled' : 'Grand piano, model' } });
    await W.S88Scores.refresh(song);
    assert.equal(part.patch.instrument.id, id, name);
  }
  for (const [name, program] of Object.entries({ 'Electric guitar': 27, 'Bass guitar': 33, 'Timpani': 47, '1st Bb Trumpet': 56 }))
    assert.equal(W.S88Score.guess(name), program);
});

test('song.put and reopening a saved score keep edits, revoicing and samples', async () => {
  await import('../ui/song-runner.js');
  const song = M.initSong(3);
  song.id = 'score-edited';
  for (const [i, name] of ['Violin, model', 'Grand piano, model', 'Cello, sampled'].entries()) {
    const preset = W.S88L.presets.patches.find((/** @type {{name:string}} */ p) => p.name === name);
    Object.assign(song.tracks[i], { mode: 0, name: 'Violin', patch: M.patch(structuredClone(preset.patch)) });
  }
  song.tracks[0].patch.cut = 55;
  song.tracks[0].patch.instrument.controls.pressure = 120;
  const opened = await W.S88Songs.run(W.S88SongSpl.write(song));
  assert.ok(opened.ok, opened.error);
  assert.ok(await C.exec('song.put', {value: W.S88SongSpl.plain(song)}));
  for (const s of [opened.song, M.song]) {
    assert.equal(s.tracks[0].patch.instrument.controls.pressure,120);
    assert.equal(s.tracks[0].patch.cut,55);
    assert.equal(s.tracks[1].patch.instrument.id,'concert-grand');
    assert.equal(s.tracks[2].patch.name,'Cello, sampled');
  }
});

test('factory and GM gains survive repeated library opens', async () => {
  for (const [name, gains] of Object.entries({
    'Blown bottle, model':[2.15,16], 'Cornett, model':[5.55], 'Pan pipes, model':[-.56,.2],
  })) for (const gain of gains) {
    const song = M.initSong(1), part = song.tracks[0];
    Object.assign(part,{mode:0,name:'Solo',patch:{name,gain}});
    for (let i=0;i<2;i++) {
      await W.S88Scores.refresh(song);
      assert.ok(part.patch.instrument, name);
      assert.equal(part.patch.gain,gain,name);
    }
  }
});

test('kit headings and sampled GM drums keep their percussion', async () => {
  for (const name of ['Tenor Drum','Percussion (Timpani / Snare)','Drum Kit (Timbales)','Timpani']) {
    const song = M.initSong(1), part = song.tracks[0];
    const patch = {name:'Kick, sampled', ops:[{type:'SAMPLE',sample:name==='Timpani'?'GM DRUMS':'Kick'}]};
    Object.assign(part,{mode:0,name,patch});
    await W.S88Scores.refresh(song);
    assert.equal(part.patch,patch,name);
    if (name!=='Timpani') assert.equal(W.S88Score.guess(name),128,name);
  }
});

for (const [group, cases] of Object.entries({
  registers: {'Horn Section':61,'Soprano Glockenspiel':9,'Alto Xylophone':13,'Tenor Banjo':105,'Baritone Guitar':24,
    'Alto in Eb':-1,'Tenor in Bb':-1,'Soprano in Bb':-1},
  compounds: {'Violin Bass':33,'Bass Guitar':33,'Electric Guitar':27,'Pan Flutes':75,'Pan Flute 1':75,'Basso Continuo':-1,Basses:-1},
  markings: {'Piano 8va':0,'Harp 8va':46,'Glockenspiel 8va':9,'Piano (Db)':0,'Nocturne (Cb)':-1,Va:41,Db:43},
  languages: {'Englisch Horn':69,'Corno inglés':69,'Corno di bassetto':71,'Cor de basset':71,'Saxophone baryton':67,
    'Sassofono soprano':64,'Sassofono contralto':65,'Sassofono baritono':67,Sopransaxophon:64,'Violon alto':41},
})) test('written staff names respect '+group, () => {
  for (const [name,expected] of Object.entries(cases)) {
    assert.equal(W.S88Score.staffProgram(name) ?? -1,expected,name);
    assert.equal(W.S88Score.guess(name),expected,name);
  }
});

test('world instrument names select their own panels before and after GM conversion', async () => {
  for (const [id, labels] of Object.entries({
    santur:['Santur','Santoor'], gayageum:['Gayageum','Kayagum'], haegeum:['Haegeum','Haegum'],
    gyil:['Gyil'], janggu:['Janggu','Changgu'], qanun:['Qānūn','Kanun'], oud:['Oud'],
  })) for (const name of labels) {
    const song = M.initSong(1);
    Object.assign(song.tracks[0],{name,mode:0,patch:{name:'Grand piano, model'}});
    await W.S88Scores.refresh(song);
    assert.equal(song.tracks[0].patch.instrument.id,id,name);
    const score = {name,tempos:[],meters:[],keys:[],marks:[],end:4,left:[],
      parts:[{id:'1',name,program:W.S88Score.staffProgram(name),notes:[{t:0,d:1,n:60,v:90}]}]};
    const converted = W.S88Score.toSong(score,W.S88L.presets).song;
    assert.equal(converted.tracks[0].patch.instrument.id,id,name);
  }
});

test('a solo generic staff uses its title before the default piano becomes a named patch', async () => {
  await W.S88L.presetsReady('patches');
  const part = {id:'1',name:'Part 1',program:0,notes:[{t:0,d:1,n:60,v:90}]};
  const score = {name:'Song for Santur',tempos:[],meters:[],keys:[],marks:[],end:4,left:[],parts:[part]};
  const instrument = () => W.S88Score.toSong(score,W.S88L.presets).song.tracks[0].patch.instrument.id;
  assert.equal(instrument(),'santur');
  part.name = 'Violin';
  assert.equal(instrument(),'violin');
  part.name = 'Part 1';
  part.program = 56;
  assert.equal(instrument(),'trumpet');
});

test('cold score open starts the patch drawer while the score is downloading', async t => {
  const original = W.S88L.presetsReady;
  A.scores.reset();
  let downloading = false, overlap = false;
  t.after(() => { W.S88L.presetsReady = original; globalThis.fetch = headlessFetch; A.scores.reset(); });
  globalThis.fetch = async u => {
    if (!String(u).endsWith('.spl')) return Response.json({scores:'stellate-scores'});
    downloading = true;
    await Promise.resolve();
    downloading = false;
    return new Response(W.S88SongSpl.write(M.initSong(1)));
  };
  W.S88L.presetsReady = (/** @type {string} */ kind) => {
    if (kind==='patches' && downloading) overlap = true;
    return original(kind);
  };
  assert.ok(await A.scores.check());
  assert.ok(await C.exec('scores.open',{id:'cold'}));
  assert.ok(overlap);
});

test('ten shipped scores and a dense choir keep their instruments and mix through refresh and SPL', async () => {
  await import('../ui/song-runner.js');
  const ids = ['arbeau-belle-qui','josquin-el-grillo','tallis-if-ye-love-me','milan-pavan',
    'greensleeves','bach-kommst-du','bach-o-haupt','mozart-nachtmusik','grieg-anitra','adeste-fideles'];
  for (const id of [...ids,'spem-in-alium']) {
    const big = id === 'spem-in-alium';
    const src = fs.readFileSync(new URL('../ui/spl/' + (big ? 'songs/' : 'scores/') + id + '.spl', import.meta.url), 'utf8');
    const opened = await W.S88Songs.run(src);
    assert.ok(opened.ok, id + ' ' + opened.error);
    const s = opened.song;
    if (big) {
      assert.equal(s.tracks.length,16);
      for (const tr of s.tracks) { tr.level=80; tr.pan=0; }
    }
    await W.S88Scores.refresh(s);
    assert.deepEqual(Schema.validate(s), [], id);
    if (big) assert.ok(s.tracks.some((/** @type {{level:number,pan:number}} */ tr)=>tr.level<60 && tr.pan!==0));
    const saved = W.S88SongSpl.write(s);
    const snapshot = structuredClone(s);
    await W.S88Scores.refresh(s);
    assert.deepEqual(s,snapshot,id+' second open');
    const reopened = await W.S88Songs.run(saved);
    assert.ok(reopened.ok,id+' '+reopened.error);
    await W.S88Scores.refresh(reopened.song);
    assert.deepEqual(W.S88SongSpl.plain(reopened.song),W.S88SongSpl.plain(snapshot),id+' SPL round trip');
  }
});
