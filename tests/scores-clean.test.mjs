// SPDX-License-Identifier: MIT
// Tests for tools/scores/clean.mjs, clean-rules.mjs, shelves, work grouping, catalogue order and STELLATE_SCORES_PUBLIC=1.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { listen, connection } from './scores-http.mjs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { server } from '../tools/feedback/serve.mjs';
import { classifyShelf, cleanDatabase, extractCatalogue, extractTuneCodes, formatTitle, isBrokenText, repairText } from '../tools/scores/clean.mjs';
import { makeWriter, openDb, resolveDuplicates } from '../tools/scores/db.mjs';
import { openScores } from '../tools/scores/store.mjs';
import { extractPieceNum } from '../tools/scores/works.mjs';

/** Minimal HTTP helper. @param {string} url */
function req(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const q = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method: 'GET', ...connection(u) }, r => {
      const ch = /** @type {Buffer[]} */ ([]);
      r.on('data', d => ch.push(d));
      r.on('end', () => {
        const buf = Buffer.concat(ch);
        resolve({ status: r.statusCode || 0, text: () => buf.toString('utf8'), json: () => JSON.parse(buf.toString('utf8')) });
      });
    });
    q.on('error', reject);
    q.end();
  });
}

/** Checksum all score_spl rows ordered by id. @param {string} dbFile */
function splChecksum(dbFile) {
  const db = openDb(dbFile, { readOnly: true });
  const h = crypto.createHash('sha256');
  for (const r of /** @type {any[]} */ (db.prepare('SELECT id, spl FROM score_spl ORDER BY id').all())) {
    h.update(r.id); h.update('\0'); h.update(r.spl); h.update('\0');
  }
  db.close();
  return h.digest('hex');
}

test('clean helpers: title case, trailing articles, tune codes, broken text, catalogue sort', () => {
  assert.equal(formatTitle('Rogue (The)'), 'The Rogue');
  assert.equal(formatTitle('FLOWERS OF EDINBURGH, THE'), 'The Flowers of Edinburgh');
  assert.equal(formatTitle('CONCERTO IN D MINOR RV 565'), 'Concerto in D minor RV 565');
  assert.equal(formatTitle('fuga in g minor bwv 578'), 'Fuga in G minor BWV 578');
  assert.equal(formatTitle("o'carolan's concerto"), "O'Carolan's Concerto");
  assert.equal(formatTitle('SONATA NO. II'), 'Sonata No. II');
  assert.equal(formatTitle('WHITE LADY SETT (tune 4)'), 'White Lady Sett (Tune 4)');

  const tc = extractTuneCodes('Waterman. VWMLa.054');
  assert.equal(tc.text, 'Waterman');
  assert.deepEqual(tc.codes, ['VWMLa.054']);

  assert.equal(isBrokenText('ã¾ãçã'), true);
  assert.equal(isBrokenText('ØÙØÙ'), true);
  assert.equal(repairText('Broken Doll March (åããäººå½ããã¼ã)'), 'Broken Doll March');
  assert.equal(repairText('Sayed Darwish Ø³ÙØ ØØÙÙØ'), 'Sayed Darwish');

  const c1 = extractCatalogue('Prelude BWV 2', '', '', 'Johann Sebastian Bach');
  const c2 = extractCatalogue('Prelude BWV 10', '', '', 'Johann Sebastian Bach');
  const c3 = extractCatalogue('Prelude BWV 846', '', '', 'Johann Sebastian Bach');
  assert.ok(c1.catSort < c2.catSort && c2.catSort < c3.catSort, 'natural BWV catalogue order');
  const o1 = extractCatalogue('Nocturne Op. 9 No. 2', '', '', 'Frédéric Chopin');
  const o2 = extractCatalogue('Etude Op. 10 No. 1', '', '', 'Frédéric Chopin');
  assert.ok(o1.catSort < o2.catSort, 'natural Op. catalogue order');
});

test('cleanDatabase: composers, non-composers, nothing titles, scraps, works, shelves, living, idempotency & STELLATE_SCORES_PUBLIC=1', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-clean-'));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-clean-web-'));
  const fb = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-clean-fb-'));
  t.after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(fb, { recursive: true, force: true });
  });
  fs.writeFileSync(path.join(root, 'index.html'), 'ok');

  const rawDb = path.join(dir, 'scores.sqlite');
  const cleanDb = path.join(dir, 'scores.clean.sqlite');
  const cleanDb2 = path.join(dir, 'scores.clean2.sqlite');
  const spl = zlib.gzipSync(Buffer.from('song.put value={name:"X",bpm:120,tracks:[]}\n', 'utf8'));

  const db = openDb(rawDb);
  const w = makeWriter(db);
  const mk = (/** @type {any} */ o) => ({
    status: 'ok', title: 'Piece', subtitle: '', composerRaw: '', composer: '', arrangerRaw: '', arranger: '',
    encoder: '', genres: 'Classical', tags: '', keySig: 'C major', keyPc: 0, keyMode: 'major', metre: '4/4',
    tempo: 120, bars: 32, seconds: 60, parts: 2, rawParts: 2, notes: 120, rawNotes: 120, matchedNotes: 120,
    notesKept: true, lossReason: '', instruments: 'Grand piano', rating: 4.5, nRatings: 10, views: 200,
    licence: 'Public Domain', licenceUrl: '', licenceConflict: 0, csvGroup: o.id,
    tune: '', tuneToks: '', tuneOpen: '', tuneMid: '', sourcePath: '', ms: 10, spl, ...o,
  });

  // 1. Composer rules (examples from prompt)
  w(mk({ id: 'bartok1', title: 'Mikrokosmos', composerRaw: 'Bartók Béla Sz. 107', tune: '1 2 3 4 5 6 7 8', tuneOpen: '1 2 3 4 5 6 7 8' }));
  w(mk({ id: 'coup1', title: 'Titel', subtitle: 'Rondo / HS.dGJ.085', composerRaw: 'Couperin François (1668-1733)', tags: 'rondo' }));
  w(mk({ id: 'corr1', title: 'Suite', composerRaw: 'Corrette Michel (1707-1795)' }));
  w(mk({ id: 'rein1', title: 'St. Peter', composerRaw: 'Alexander Robert Reinagle ca.', genres: 'Religious' }));
  w(mk({ id: 'rein2', title: 'Sonata in D', composerRaw: 'Alexander Reinagle' })); // distinct person!
  w(mk({ id: 'bruck1', title: 'Locus Iste', composerRaw: 'Anton Bruckner Edited by Alexander Reuter', instruments: 'Soprano, Alto' }));
  w(mk({ id: 'hold1', title: 'Coronation', composerRaw: 'A MajorOliver Holden 1800', genres: 'Religious' }));
  w(mk({ id: 'bachAttr', title: 'Minuet in G', composerRaw: 'Attributed to J. S. Bach' }));
  w(mk({ id: 'bach2', title: 'Chorale BWV 2', composerRaw: 'J.S. Bach' }));
  w(mk({ id: 'bach10', title: 'Cantata BWV 10', composerRaw: 'Johann Sebastian Bach' }));
  w(mk({ id: 'banch1', title: 'Canzona', composerRaw: 'Adriano Banchieri Bolognese' }));
  w(mk({ id: 'attw1', title: 'Teach Me O Lord', composerRaw: 'Attwood', genres: 'Religious' }));
  w(mk({ id: 'layb1', title: 'Old Melody', composerRaw: 'Arranged by W. B. Laybourn', genres: 'Folk' }));
  w(mk({ id: 'arrDot1', title: 'Dusk', composerRaw: 'Arr. Rahil Lakhman' }));
  w(mk({ id: 'tchaiArr', title: 'Swan Lake', composerRaw: 'Tchaikovsky (1840 - 1893)Arranged by Iddo Landau' }));
  w(mk({ id: 'subArrNoTitle', title: 'Untitled', subtitle: 'Arranged for Guitar', composerRaw: '' }));
  w(mk({ id: 'monoUnsorted', title: 'Evening Sketch', composerRaw: '', genres: '', parts: 1, instruments: 'Grand piano' }));
  w(mk({ id: 'monoDance', title: 'WHITE LADY SETT (tune 4)', composerRaw: '', genres: '', parts: 1, instruments: 'Grand piano' }));
  w(mk({ id: 'hashTitle', title: '54e077cbb9f033d3b0140008d09c788edc3eef33', composerRaw: '' }));
  w(mk({ id: 'cpdlDash', title: 'O Almighty God', composerRaw: 'O Almighty God - Barcrofte', genres: 'Classical', instruments: 'Soprano, Alto' }));
  w(mk({ id: 'marais1', title: 'Marche pour les Matelots', composerRaw: 'Marin Marais 1706', genres: 'Classical' }));
  w(mk({ id: 'josh1', title: 'Modern Piece', composerRaw: 'Joshua Albert' }));
  w(mk({ id: 'circaOnly', title: 'Old Piece', composerRaw: 'c. 1774' }));

  // 2. Non-composers, handles, broken text, nothing titles, scraps
  w(mk({ id: 'junkComp', title: 'Mystery Jig. JWDM.52', composerRaw: "'A Reel'", genres: 'Folk' }));
  w(mk({ id: 'userComp', title: 'My Synth Track', composerRaw: 'nom123456', genres: 'Electronic' }));
  w(mk({ id: 'noTitle', title: 'Untitled', subtitle: '', composerRaw: 'Composer' }));
  w(mk({ id: 'broken1', title: 'ã¾ãçã', subtitle: '', composerRaw: 'ØÙØÙ' }));
  w(mk({ id: 'scrap1', title: 'Tiny Fragment', composerRaw: 'J.S. Bach', notes: 5, rawNotes: 5, matchedNotes: 5, bars: 2, seconds: 3 }));

  // 3. Many settings of one tune (Flowers of Edinburgh) -> work grouping + Traditional corroboration
  w(mk({ id: 'fl1', title: 'FLOWERS OF EDINBURGH, THE', composerRaw: 'Traditional', genres: 'Folk', rating: 4.9, views: 900, tune: '2 2 1 2 -2 -1 2 2 3 -3 -2 -1', tuneOpen: '2 2 1 2 -2 -1 2 2 3 -3 -2 -1' }));
  w(mk({ id: 'fl2', title: 'Flowers of Edinburgh. ET.14', composerRaw: '', genres: 'Folk', rating: 4.2, views: 100, tune: '2 2 1 2 0 -2 -1 2 2 3 -3 -2', tuneOpen: '2 2 1 2 0 -2 -1 2 2 3 -3 -2' }));
  w(mk({ id: 'fl3', title: 'Flowers of Edinburgh (The)', composerRaw: '', genres: 'Folk', rating: 3.5, views: 50, tune: '0 2 2 1 2 -2 -1 2 2 3 -3 -2', tuneOpen: '0 2 2 1 2 -2 -1 2 2 3 -3 -2' }));

  // 4. Living / post-1956 scores (must be completely blocked under STELLATE_SCORES_PUBLIC=1)
  w(mk({ id: 'toby1', title: 'Megalovania', composerRaw: 'Toby Fox', genres: 'Soundtrack', rating: 5.0, views: 99999 }));
  w(mk({ id: 'popUnk', title: 'Neon Nights', composerRaw: '', genres: 'Pop', rating: 4.0 }));

  resolveDuplicates(db);
  db.close();

  const beforeSha = splChecksum(rawDb);
  cleanDatabase(rawDb, cleanDb, { quiet: true, every: true });
  const afterSha = splChecksum(cleanDb);
  assert.equal(afterSha, beforeSha, 'score_spl checksum must be identical before and after cleaning');

  // Verify idempotency: running cleanDatabase a second time gives identical cleaned fields.
  cleanDatabase(cleanDb, cleanDb2, { quiet: true, every: true });
  const d1 = openDb(cleanDb, { readOnly: true });
  const d2 = openDb(cleanDb2, { readOnly: true });
  t.after(() => { d1.close(); d2.close(); });
  const dump = (/** @type {any} */ x) => x.prepare('SELECT id, title, subtitle, composer, arranger, hidden, hide_reason, work, work_versions, shelf, catalogue, cat_sort, living FROM scores ORDER BY id').all();
  assert.deepEqual(dump(d1), dump(d2), 'clean.mjs must be strictly repeatable/idempotent');

  const get = (/** @type {string} */ id) => /** @type {any} */ (d1.prepare('SELECT * FROM scores WHERE id = ?').get(id));

  // Composer assertions
  assert.equal(get('bartok1').composer, 'Béla Bartók');
  assert.equal(get('bartok1').catalogue, 'Sz. 107');
  assert.equal(get('bartok1').living, 0);

  assert.equal(get('coup1').composer, 'François Couperin');
  assert.equal(get('coup1').title, 'Rondo');
  assert.match(get('coup1').subtitle, /De Gruijtters Carillon Book/);
  assert.equal(get('coup1').shelf, 'Early music');
  assert.equal(get('coup1').living, 0);

  assert.equal(get('corr1').composer, 'Michel Corrette');
  assert.equal(get('rein1').composer, 'Alexander Robert Reinagle');
  assert.equal(get('rein2').composer, 'Alexander Reinagle'); // NOT collapsed into nephew!
  assert.equal(get('bruck1').composer, 'Anton Bruckner');
  assert.equal(get('bruck1').arranger, 'Alexander Reuter');
  assert.equal(get('bruck1').living, 1); // modern unverified editor/arranger -> errs on living=1!
  assert.equal(get('hold1').composer, 'Oliver Holden');
  assert.equal(get('hold1').shelf, 'Hymns');
  assert.equal(get('hold1').living, 0);
  assert.equal(get('bachAttr').composer, 'Attributed to Johann Sebastian Bach');
  assert.equal(get('banch1').composer, 'Adriano Banchieri');
  assert.equal(get('attw1').composer, 'Thomas Attwood');
  assert.equal(get('layb1').composer, 'Unknown composer');
  assert.equal(get('layb1').arranger, 'W. B. Laybourn');
  assert.equal(get('arrDot1').composer, 'Unknown composer');
  assert.equal(get('arrDot1').arranger, 'Rahil Lakhman');
  assert.equal(get('tchaiArr').composer, 'Pyotr Ilyich Tchaikovsky');
  assert.equal(get('tchaiArr').arranger, 'Iddo Landau');
  assert.equal(get('subArrNoTitle').hidden, 1);
  assert.equal(get('subArrNoTitle').hide_reason, 'no title');
  assert.equal(get('monoUnsorted').shelf, 'Unsorted');
  assert.equal(get('monoDance').title, 'White Lady Sett (Tune 4)');
  assert.equal(get('monoDance').shelf, 'Dance tunes');
  assert.equal(get('hashTitle').hidden, 1);
  assert.equal(get('hashTitle').hide_reason, 'no title');
  assert.equal(get('cpdlDash').composer, 'Barcrofte');
  assert.equal(get('marais1').composer, 'Marin Marais');
  assert.equal(get('josh1').composer, 'Joshua Albert');
  assert.equal(get('circaOnly').composer, 'Unknown composer');

  // Non-composers, tune codes, Traditional evidence, hidden scraps/no-title/broken
  assert.equal(get('junkComp').title, 'Mystery Jig');
  assert.match(get('junkComp').subtitle, /JWDM\.52/);
  assert.equal(get('junkComp').composer, 'Traditional');
  assert.equal(get('junkComp').shelf, 'Dance tunes');
  assert.equal(get('junkComp').living, 0);

  assert.equal(get('userComp').composer, 'Unknown composer');
  assert.equal(get('userComp').living, 1);
  assert.equal(get('noTitle').hidden, 1);
  assert.equal(get('noTitle').hide_reason, 'no title');
  assert.equal(get('broken1').hidden, 1);
  assert.equal(get('broken1').hide_reason, 'broken text');
  assert.equal(get('scrap1').hidden, 1);
  assert.equal(get('scrap1').hide_reason, 'scrap');

  // Work grouping & Traditional corroboration
  assert.equal(get('fl1').title, 'The Flowers of Edinburgh');
  assert.equal(get('fl2').title, 'The Flowers of Edinburgh');
  assert.equal(get('fl2').alias, 'Flowers of Edinburgh');
  assert.match(get('fl2').subtitle, /ET\.14/);
  assert.equal(get('fl3').title, 'The Flowers of Edinburgh');
  assert.equal(get('fl3').composer, 'Traditional');
  assert.equal(get('fl1').work, get('fl2').work);
  assert.equal(get('fl1').work, get('fl3').work);
  assert.equal(get('fl1').work_versions, 3);
  assert.equal(get('fl1').work_best, 1);
  assert.equal(get('fl2').work_best, 0);

  // Living flags
  assert.equal(get('toby1').living, 1);
  assert.equal(get('toby1').shelf, 'Film and games');
  assert.equal(get('popUnk').living, 1);
  assert.equal(get('popUnk').shelf, 'Pop and jazz');

  // ---- HTTP server tests: normal mode vs STELLATE_SCORES_PUBLIC=1
  const sAll = server(root, { dir: fb, scores: cleanDb, publicOnly: false });
  const atAll = await listen(sAll);
  t.after(() => { sAll.close(); sAll.closeAllConnections(); });

  // Summary includes shelves
  const sum = (await req(atAll + '/scores')).json();
  assert.equal(sum.publicOnly, false);
  assert.equal(sum.shelves.length, 13);
  assert.ok(sum.shelves.find((/** @type {any} */ x) => x.name === 'Dance tunes').count >= 4);

  // Hidden rows excluded by default, returned with all=1
  const noScraps = (await req(atAll + '/scores/find?q=Tiny+Fragment')).json();
  assert.equal(noScraps.items.length, 0);
  const withAll = (await req(atAll + '/scores/find?q=Tiny+Fragment&all=1')).json();
  assert.equal(withAll.items.length, 1);
  assert.equal(withAll.items[0].hidden, true);

  // Work grouping shows ONE line with versions=3, and work=... expands all 3!
  const flGroup = (await req(atAll + '/scores/find?q=Flowers+of+Edinburgh')).json();
  assert.equal(flGroup.items.length, 1);
  assert.equal(flGroup.items[0].id, 'fl1');
  assert.equal(flGroup.items[0].versions, 3);
  const flAll = (await req(atAll + '/scores/find?work=' + encodeURIComponent(flGroup.items[0].work))).json();
  assert.equal(flAll.items.length, 3);

  // Composers within a shelf & works within a composer in catalogue order (BWV 2 before BWV 10)
  const hymnComps = (await req(atAll + '/scores/composers?shelf=Hymns')).json();
  assert.ok(hymnComps.items.some((/** @type {any} */ c) => c.name === 'Oliver Holden'));
  const bachCat = (await req(atAll + '/scores/find?composer=Johann+Sebastian+Bach&sort=catalogue')).json();
  assert.deepEqual(bachCat.items.map((/** @type {any} */ x) => x.id), ['bach2', 'bach10']);

  // Normal mode can open living=1 score (toby1)
  assert.equal((await req(atAll + '/scores/toby1.spl')).status, 200);

  // ---- STELLATE_SCORES_PUBLIC=1 mode: neither lists, finds nor opens living=1 scores, whatever is asked!
  const prevPub = process.env.STELLATE_SCORES_PUBLIC;
  process.env.STELLATE_SCORES_PUBLIC = '1';
  t.after(() => { if (prevPub === undefined) delete process.env.STELLATE_SCORES_PUBLIC; else process.env.STELLATE_SCORES_PUBLIC = prevPub; });
  const sPub = server(root, { dir: fb, scores: cleanDb });
  const atPub = await listen(sPub);
  t.after(() => { sPub.close(); sPub.closeAllConnections(); });

  const sumPub = (await req(atPub + '/scores')).json();
  assert.equal(sumPub.publicOnly, true);
  assert.equal(sumPub.counts.living, 0);
  assert.equal(sumPub.shelves.find((/** @type {any} */ x) => x.name === 'Film and games').count, 0);

  // Neither lists, finds (even with all=1 & conflict=1!), nor opens by ID!
  assert.equal((await req(atPub + '/scores/find?q=Megalovania')).json().items.length, 0);
  assert.equal((await req(atPub + '/scores/find?q=Megalovania&all=1&conflict=1')).json().items.length, 0);
  assert.equal((await req(atPub + '/scores/find?composer=Toby+Fox&all=1')).json().items.length, 0);
  assert.equal((await req(atPub + '/scores/toby1.spl')).status, 404, 'STELLATE_SCORES_PUBLIC=1 must refuse living score by ID');
  assert.equal((await req(atPub + '/scores/popUnk.spl')).status, 404, 'STELLATE_SCORES_PUBLIC=1 must refuse unknown pop score by ID');
  assert.equal((await req(atPub + '/scores/fl2.spl')).status, 200, 'STELLATE_SCORES_PUBLIC=1 still serves pre-1956 PD scores');
});

test('collection splitting: Op. 25 in order with Cello+No. 7 joined, Winterreise apart, whole cycle apart, single pieces intact', async t => {
  // Unit checks for catalog and piece numbers
  assert.equal(extractPieceNum('Études Op.25', '"Thirds" — Étude Op. 25 No. 6 in G♯ minor', extractCatalogue('Études Op.25', '"Thirds" — Étude Op. 25 No. 6 in G♯ minor', '', 'Frédéric Chopin')).num, 6);
  assert.equal(extractPieceNum('24 Caprices Op.1', 'for D Clarinet — Caprice 24', null).num, 24);
  assert.equal(extractPieceNum('Lieder', 'Lied VI', null).num, 6);
  assert.equal(extractPieceNum('For Children Sz.42', 'For Children Nr 13 , Sz 42 Book 2 (after Slovakian Folksongs)', null).book, 2);
  assert.equal(extractPieceNum('For Children Sz.42', 'For Children Nr 13 , Sz 42 Book 2 (after Slovakian Folksongs)', null).num, 13);
  assert.equal(extractPieceNum('Beauty and the Beast', 'Viola — #9 Be Our Guest', null).num, 9);
  assert.equal(extractPieceNum('Piano Sonata No.14 Op.27 No.2', 'Moonlight Sonata Op. 27 No. 2', extractCatalogue('Piano Sonata No.14 Op.27 No.2', 'Moonlight Sonata Op. 27 No. 2', '', 'Ludwig van Beethoven')).num, 0);
  assert.equal(extractPieceNum('Mass in C minor K.427/417a', '', extractCatalogue('Mass in C minor K.427/417a', '', '', 'Wolfgang Amadeus Mozart')).num, 0);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-works-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const rawDb = path.join(dir, 'scores.sqlite');
  const cleanDb = path.join(dir, 'scores.clean.sqlite');
  const cleanDb2 = path.join(dir, 'scores.clean2.sqlite');
  const spl = zlib.gzipSync(Buffer.from('song.put value={name:"X",bpm:120,tracks:[]}\n', 'utf8'));

  const db = openDb(rawDb);
  const w = makeWriter(db);
  const mk = (/** @type {any} */ o) => ({
    status: 'ok', title: 'Piece', subtitle: '', composerRaw: '', composer: '', arrangerRaw: '', arranger: '',
    encoder: '', genres: 'Classical', tags: '', keySig: 'C major', keyPc: 0, keyMode: 'major', metre: '4/4',
    tempo: 120, bars: 64, seconds: 120, parts: 2, rawParts: 2, notes: 1200, rawNotes: 1200, matchedNotes: 1200,
    notesKept: true, lossReason: '', instruments: 'Grand piano', rating: 4.5, nRatings: 10, views: 200,
    licence: 'Public Domain', licenceUrl: '', licenceConflict: 0, csvGroup: o.id,
    tune: '', tuneToks: '', tuneOpen: '', tuneMid: '', sourcePath: '', ms: 10, spl, ...o,
  });

  // 1. Chopin Op. 25: whole cycle + separate études + "Cello" joined with No. 7 by tune + unnumbered match + standalone
  const tOp25_1 = '0 -7 4 -9 5 4 3 -7 4 -9 5 4 3 -7 4 -9';
  const tOp25_2 = '0 1 -2 1 3 -2 -1 1 -2 1 6 1 -2 1 3 -2';
  const tOp25_5 = '0 -7 12 -9 12 -8 8 -10 9 -9 12 -8 8 -10';
  const tOp25_6 = '1 -1 1 -1 1 -1 1 -1 1 -1 1 -1';
  const tOp25_7a = '0 0 0 0 3 -7 0 0 6 -6 4 0 -2 1 -3 2 5 -1';
  const tOp25_7b = '12 3 -7 6 -6 4 -2 1 -3 2 5 -1 2'; // pickup + no repeated zeros
  const tOp25_11 = '2 1 -4 4 3 -2 -1 5 -7 2 3 -5 1 2';
  const tOp25_unk = '-5 7 -3 2 -8 4 1 -6 3 -2 9 -4 2';

  w(mk({ id: 'op25_whole', title: 'Études Op.25', subtitle: 'No. 1 - "Aeolian Harp"', composerRaw: 'Frédéric Chopin', bars: 919, notes: 24625, rawNotes: 24625, matchedNotes: 24625, tune: tOp25_1, tuneOpen: tOp25_1 }));
  w(mk({ id: 'op25_1', title: 'Études Op.25', subtitle: 'Op. 25 No. 1 "Aeolian Harp"', composerRaw: 'Frédéric Chopin', bars: 49, notes: 1450, rawNotes: 1450, matchedNotes: 1450, tune: tOp25_1, tuneOpen: tOp25_1 }));
  w(mk({ id: 'op25_2', title: 'Études Op.25', subtitle: '"The Bees" — Étude Op. 25 No. 2 in F minor', composerRaw: 'Frédéric Chopin', bars: 70, notes: 1203, rawNotes: 1203, matchedNotes: 1203, tune: tOp25_2, tuneOpen: tOp25_2 }));
  w(mk({ id: 'op25_5', title: 'Études Op.25', subtitle: '"Wrong Note" — Étude Op. 25 No. 5 in E minor', composerRaw: 'Frédéric Chopin', bars: 139, notes: 2098, rawNotes: 2098, matchedNotes: 2098, tune: tOp25_5, tuneOpen: tOp25_5 }));
  w(mk({ id: 'op25_5_unnum', title: 'Études Op.25', subtitle: 'Guitar Arrangement in E minor', composerRaw: 'Frédéric Chopin', parts: 1, bars: 135, notes: 620, rawNotes: 620, matchedNotes: 620, rating: 4.1, tune: '0 0 -7 12 -9 12 -8 8 -10 9 -9 12', tuneOpen: '0 0 -7 12 -9 12 -8 8 -10 9 -9 12 -8 8 -10' }));
  w(mk({ id: 'op25_6', title: 'Études Op.25', subtitle: '"Thirds" — Étude Op. 25 No. 6 in G♯ minor', composerRaw: 'Frédéric Chopin', bars: 63, notes: 2505, rawNotes: 2505, matchedNotes: 2505, tune: tOp25_6, tuneOpen: tOp25_6 }));
  w(mk({ id: 'op25_7_num', title: 'Études Op.25', subtitle: 'Op. 25 No. 7', composerRaw: 'Frédéric Chopin', bars: 69, notes: 1581, rawNotes: 1581, matchedNotes: 1581, rating: 4.8, tune: tOp25_7a, tuneOpen: tOp25_7a }));
  w(mk({ id: 'op25_7_cello', title: 'Études Op.25', subtitle: '"Cello"', composerRaw: 'Frédéric Chopin', bars: 71, notes: 1490, rawNotes: 1490, matchedNotes: 1490, rating: 4.2, tune: tOp25_7b, tuneOpen: tOp25_7b }));
  w(mk({ id: 'op25_11', title: 'Études Op.25', subtitle: '"Winter Wind" — Étude Op. 25 No. 11', composerRaw: 'Frédéric Chopin', bars: 96, notes: 3174, rawNotes: 3174, matchedNotes: 3174, tune: tOp25_11, tuneOpen: tOp25_11 }));
  w(mk({ id: 'op25_lone', title: 'Études Op.25', subtitle: 'Piano Solo', composerRaw: 'Frédéric Chopin', bars: 58, notes: 1100, rawNotes: 1100, matchedNotes: 1100, tune: tOp25_unk, tuneOpen: tOp25_unk }));

  // 2. Schubert Winterreise D. 911: songs apart & in order
  w(mk({ id: 'wint_4', title: 'Winterreise D.911', subtitle: 'Erstarrung — No. 4', composerRaw: 'Franz Schubert', bars: 109, tune: '5 3 -1 -2 -1 1 2 -7 4 -2 3', tuneOpen: '5 3 -1 -2 -1 1 2 -7 4 -2 3' }));
  w(mk({ id: 'wint_2', title: 'Winterreise D.911', subtitle: 'Die Wetterfahne — No. 2', composerRaw: 'Franz Schubert', bars: 52, tune: '8 -1 -2 -1 3 1 2 -2 -1 -2 3', tuneOpen: '8 -1 -2 -1 3 1 2 -2 -1 -2 3' }));
  w(mk({ id: 'wint_13', title: 'Winterreise D.911', subtitle: 'Die Post — No. 13', composerRaw: 'Franz Schubert', bars: 94, tune: '3 5 -5 -3 3 5 -5 -3 3 4 -2', tuneOpen: '3 5 -5 -3 3 5 -5 -3 3 4 -2' }));
  w(mk({ id: 'wint_20', title: 'Winterreise D.911', subtitle: 'Der Wegweiser — No. 20', composerRaw: 'Franz Schubert', bars: 84, tune: '2 1 -3 2 1 2 -2 -1 4 -3 -2', tuneOpen: '2 1 -3 2 1 2 -2 -1 4 -3 -2' }));

  // 3. Bach Goldberg Variations BWV 988: whole cycle apart from Aria despite identical opening tune
  const tAria = '0 2 -2 2 2 -2 -2 -1 -2 -2 -7 5 -2 2 -2';
  w(mk({ id: 'bwv988_whole', title: 'Goldberg-Variationen BWV 988', subtitle: 'BWV 988', composerRaw: 'J.S. Bach', bars: 1942, notes: 22919, rawNotes: 22919, matchedNotes: 22919, tune: tAria, tuneOpen: tAria }));
  w(mk({ id: 'bwv988_aria', title: 'Goldberg-Variationen BWV 988', subtitle: 'BWV 988', composerRaw: 'J.S. Bach', bars: 64, notes: 997, rawNotes: 997, matchedNotes: 997, tune: tAria, tuneOpen: tAria }));
  w(mk({ id: 'bwv988_var2', title: 'Goldberg-Variationen BWV 988', subtitle: 'BWV 988', composerRaw: 'J.S. Bach', bars: 64, notes: 1104, rawNotes: 1104, matchedNotes: 1104, tune: '5 4 -2 -2 4 3 -2 -1 3 5 -17 4', tuneOpen: '5 4 -2 -2 4 3 -2 -1 3 5 -17 4' }));

  // Matching passages beyond the deliberately different pickups. A shared
  // title, composer or voice label no longer suffices without musical evidence.
  const tElise = '-1 1 -1 1 -5 3 -2 -3 -9 4 5 2';
  w(mk({ tuneMid: '1 -3 5 -7 6 -1 2 -5 4 1 -5 1 2 3 4', id: 'elise1', title: 'Für Elise WoO 59', subtitle: 'Für Elise — Bagatelle für Klavier (a-Moll) WoO 59', composerRaw: 'Ludwig van Beethoven', bars: 127, rating: 4.9, tune: tElise, tuneOpen: tElise }));
  w(mk({ tuneMid: '1 -3 5 -7 6 -1 2 -5 4 1 -5 1 2 3 4', id: 'elise2', title: 'Für Elise WoO 59', subtitle: 'Bagatelle nr. 25 in A minor - WoO59 for solo guitar', composerRaw: 'Ludwig van Beethoven', bars: 125, rating: 4.4, parts: 1, tune: '-1 1 -1 1 -5 3 -2 -3 -17 5 3', tuneOpen: '-1 1 -1 1 -5 3 -2 -3 -17 5 3' }));
  w(mk({ tuneMid: '1 -3 5 -7 6 -1 2 -5 4 1 -5 1 2 3 4', id: 'elise3', title: 'Für Elise WoO 59', subtitle: 'Arr. Mac Collins', composerRaw: 'Ludwig van Beethoven', bars: 151, rating: 4.2, parts: 4, tune: '-1 1 -1 1 -2 10 -5 2 3 -8 -1 1', tuneOpen: '-1 1 -1 1 -2 10 -5 2 3 -8 -1 1' }));
  w(mk({ tuneMid: '1 -3 5 -7 6 -1 2 -5 4 1 -5 1 2 3 4', id: 'elise4', title: 'Für Elise WoO 59', subtitle: 'Arreglo Für Elise', composerRaw: 'Ludwig van Beethoven', bars: 60, rating: 3.8, parts: 9, tune: '1 2 2 -9 10 -1 -2 -9 11 -2 -2', tuneOpen: '1 2 2 -9 10 -1 -2 -9 11 -2 -2' }));

  w(mk({ tuneMid: '2 3 -5 -2 -3 5 4 1 -2 3 1 2 3 -3 1', id: 'foe1', title: 'Flowers of Edinburgh', subtitle: 'The Flowers of Edinburgh (hornpipe) 1746', composerRaw: 'Traditional', genres: 'Folk', parts: 1, bars: 38, rating: 4.8, tune: '-3 -2 0 2 3 0 2 2 -4 4 3 -2', tuneOpen: '-3 -2 0 2 3 0 2 2 -4 4 3 -2' }));
  w(mk({ tuneMid: '2 3 -5 -2 -3 5 4 1 -2 3 1 2 3 -3 1', id: 'foe2', title: 'Flowers of Edinburgh', subtitle: 'Flowers of Edinburgh. ET.14', composerRaw: 'Traditional', genres: 'Folk', parts: 1, bars: 36, rating: 4.3, tune: '-7 2 2 -4 5 -1 1 2 2 -4 4 3', tuneOpen: '-7 2 2 -4 5 -1 1 2 2 -4 4 3' }));
  w(mk({ tuneMid: '2 3 -5 -2 -3 5 4 1 -2 3 1 2 3 -3 1', id: 'foe3', title: 'Flowers of Edinburgh', subtitle: 'Flowers of Edinburgh. VWMLa.082', composerRaw: '', genres: 'Folk', parts: 1, bars: 74, rating: 4.0, tune: '2 2 -4 5 0 2 2 0 0 3 -2 -1', tuneOpen: '2 2 -4 5 0 2 2 0 0 3 -2 -1' }));

  // Single Renaissance madrigal with voice-part subtitles stays one line
  w(mk({ tuneMid: '-2 -3 -4 5 6 -7 1 2 3 4 5 -3 -4 -5', id: 'arc1', title: 'Il bianco e dolce cigno', subtitle: 'Il bianco e dolce cigno - Jacques Arcadelt', composerRaw: 'Jacques Arcadelt', parts: 4, bars: 46, notes: 1200, rawNotes: 1200, matchedNotes: 1200, rating: 4.7, tune: '0 0 2 0 2 -4 0 2 2 1 -1 -4', tuneOpen: '0 0 2 0 2 -4 0 2 2 1 -1 -4' }));
  w(mk({ tuneMid: '-2 -3 -4 5 6 -7 1 2 3 4 5 -3 -4 -5', id: 'arc2', title: 'Il bianco e dolce cigno', subtitle: 'Cantus', composerRaw: 'Jacques Arcadelt', parts: 1, bars: 46, notes: 300, rawNotes: 300, matchedNotes: 300, rating: 4.0, tune: '0 0 2 0 2 -4 0 2 2 1 -1 -4', tuneOpen: '0 0 2 0 2 -4 0 2 2 1 -1 -4' }));
  w(mk({ tuneMid: '-2 -3 -4 5 6 -7 1 2 3 4 5 -3 -4 -5', id: 'arc3', title: 'Il bianco e dolce cigno', subtitle: 'Altus', composerRaw: 'Jacques Arcadelt', parts: 1, bars: 46, notes: 290, rawNotes: 290, matchedNotes: 290, rating: 3.9, tune: '0 2 -2 0 -3 2 1 -1 2 -2 -3', tuneOpen: '0 2 -2 0 -3 2 1 -1 2 -2 -3' }));

  resolveDuplicates(db);
  db.close();

  const beforeSha = splChecksum(rawDb);
  cleanDatabase(rawDb, cleanDb, { quiet: true, every: true });
  assert.equal(splChecksum(cleanDb), beforeSha, 'score_spl checksum unchanged');
  cleanDatabase(cleanDb, cleanDb2, { quiet: true, every: true });

  const d1 = openDb(cleanDb, { readOnly: true });
  const d2 = openDb(cleanDb2, { readOnly: true });
  t.after(() => { d1.close(); d2.close(); });
  const dump = (/** @type {any} */ x) => x.prepare('SELECT id, title, subtitle, work, work_versions, work_best, catalogue, cat_sort FROM scores ORDER BY id').all();
  assert.deepEqual(dump(d1), dump(d2), 'repeatable/idempotent');

  const get = (/** @type {string} */ id) => /** @type {any} */ (d1.prepare('SELECT * FROM scores WHERE id = ?').get(id));

  // Chopin Op. 25 checks
  assert.equal(get('op25_whole').title, 'Études Op.25', 'title preserved');
  assert.equal(get('op25_whole').subtitle, 'No. 1 - "Aeolian Harp"', 'subtitle preserved');
  assert.notEqual(get('op25_whole').work, get('op25_1').work, 'whole-cycle file stands apart from No. 1');
  assert.equal(get('op25_whole').catalogue, 'Op. 25');
  assert.equal(get('op25_1').catalogue, 'Op. 25 No. 1');
  assert.equal(get('op25_2').catalogue, 'Op. 25 No. 2');
  assert.equal(get('op25_5').catalogue, 'Op. 25 No. 5');
  assert.equal(get('op25_6').catalogue, 'Op. 25 No. 6');
  assert.equal(get('op25_7_num').catalogue, 'Op. 25 No. 7');
  assert.equal(get('op25_7_cello').catalogue, 'Op. 25 No. 7');
  assert.equal(get('op25_11').catalogue, 'Op. 25 No. 11');

  // "Cello" and No. 7 joined as one piece in 2 versions; unnumbered No. 5 finds No. 5; standalone stays alone
  assert.equal(get('op25_7_num').work, get('op25_7_cello').work, '"Cello" and No. 7 are one work');
  assert.equal(get('op25_7_num').work_versions, 2);
  assert.equal(get('op25_5').work, get('op25_5_unnum').work, 'unnumbered row finds No. 5 via opening tune');
  assert.equal(get('op25_5').work_versions, 2);
  assert.equal(get('op25_lone').work_versions, 1, 'unnumbered row with no matching tune stands alone');
  assert.notEqual(get('op25_lone').work, get('op25_5').work);

  // Winterreise songs apart and numbered
  const wintWorks = new Set(['wint_2', 'wint_4', 'wint_13', 'wint_20'].map(id => get(id).work));
  assert.equal(wintWorks.size, 4, 'all 4 Winterreise songs are separate works');
  assert.equal(get('wint_2').catalogue, 'D. 911 No. 2');
  assert.equal(get('wint_20').catalogue, 'D. 911 No. 20');
  assert.ok(get('wint_2').cat_sort < get('wint_4').cat_sort && get('wint_4').cat_sort < get('wint_13').cat_sort && get('wint_13').cat_sort < get('wint_20').cat_sort, 'Winterreise songs sort in order');

  // Bach Goldberg Variations: whole cycle apart from Aria despite identical opening tune
  assert.notEqual(get('bwv988_whole').work, get('bwv988_aria').work, 'whole Goldberg Variations apart from Aria');
  assert.notEqual(get('bwv988_aria').work, get('bwv988_var2').work, 'distinct variations stand apart');

  // Single pieces remain one line
  assert.equal(new Set(['elise1', 'elise2', 'elise3', 'elise4'].map(id => get(id).work)).size, 1, 'Für Elise stays one line');
  assert.equal(get('elise1').work_versions, 4);
  assert.equal(new Set(['foe1', 'foe2', 'foe3'].map(id => get(id).work)).size, 1, 'Flowers of Edinburgh stays one line');
  assert.equal(get('foe1').work_versions, 3);
  assert.equal(new Set(['arc1', 'arc2', 'arc3'].map(id => get(id).work)).size, 1, 'single madrigal with Cantus/Altus parts stays one line');
  assert.equal(get('arc1').work_versions, 3);

  // Store query verification: Chopin Op. 25 returns separate lines in catalogue order, counts follow
  const store = openScores(cleanDb, { publicOnly: false });
  t.after(() => store.close());

  const chopinList = store.find({ composer: 'Frédéric Chopin', sort: 'catalogue' });
  assert.deepEqual(
    chopinList.items.map((/** @type {any} */ x) => x.id),
    ['op25_whole', 'op25_1', 'op25_2', 'op25_5', 'op25_6', 'op25_7_num', 'op25_11', 'op25_lone'],
    'Chopin Op. 25 lists whole cycle then No. 1, 2, 5, 6, 7 (with Cello), 11, standalone in catalogue order'
  );
  assert.equal(chopinList.items.find((/** @type {any} */ x) => x.id === 'op25_7_num').versions, 2);

  const eliseList = store.find({ q: 'Fur Elise' });
  assert.equal(eliseList.items.length, 1);
  assert.equal(eliseList.items[0].versions, 4);

  const sum = store.summary();
  assert.equal(sum.counts.works, 18, '/scores works count matches split works (8 Chopin + 4 Winterreise + 3 BWV988 + 1 Elise + 1 Flowers + 1 Arcadelt)');
});

test('Hymns and Carols need song evidence, and larger forms take precedence', () => {
  const shelf = (title, composer = '', extra = {}) => classifyShelf({
    title, composer, parts: 4, bars: 24, genres: 'Religious', instruments: 'Grand piano', ...extra,
  }, { hasTuneCode: false, collection: '', deathYear: null });
  for (const [title, composer, subtitle = ''] of [
    ['Kyrie from Mass in B Minor', 'Johann Sebastian Bach', 'Kyrie I from BWV 232'],
    ['Petite Messe Solennelle', 'Gioachino Rossini', 'Kyrie'],
    ['Marseilles Hymn', 'Claude Joseph Rouget de Lisle', 'La Marseillaise'],
    ['The Battle Cry of Freedom', 'George Frederick Root'],
    ['Choral Fantasy Op. 80', 'Ludwig van Beethoven'],
    ['Chandos Anthem No. 4', 'George Frideric Handel', 'O worship the Lord'],
    ['Chester', 'William Billings'],
    ['Sweet and low', 'Joseph Barnby'],
    ['Agnus Dei', 'John Stainer'],
    ['10 Sanctus', 'Wolfgang Amadeus Mozart', 'Requiem'],
    ['The Lord Is My Shepherd', 'John Stainer', 'Motet on Psalm 23'],
    ['Ein feste Burg ist unser Gott BWV 80', 'Johann Sebastian Bach'],
    ['Come Thou Fount of Every Blessing', 'Robert Lowry', 'Cantata'],
    ['Chorale Prelude on Nicaea', 'John Bacchus Dykes'],
    ['Variations on a hymn', 'Lowell Mason', 'New Britain'],
    ['Silent Night', 'Franz Gruber', 'Christmas Oratorio'],
    ['O Come All Ye Faithful', 'John Francis Wade', 'Concert fantasia'],
  ]) {
    assert.ok(!['Hymns', 'Carols'].includes(shelf(title, composer, { subtitle, tags: 'religious, choral' })), title);
  }
  assert.equal(shelf('Ein feste Burg (3vv-2CLIV)', 'Michael Praetorius', {
    metre: '4/2', instruments: 'Soprano, Alto, Viola',
  }), 'Early music');
  assert.equal(shelf('Chorale from Jupiter', 'Gustav Holst'), 'Keyboard');
  assert.equal(shelf('Christmas Oratorio', '', { tags: 'christmas, aria', instruments: 'Soprano' }), 'Songs and voices');
  assert.equal(shelf('Chorale Prelude', '', { instruments: 'Pipe organ' }), 'Keyboard');
  assert.equal(shelf('New Britain'), 'Hymns');
  assert.equal(shelf('A new song', '', { subtitle: 'Tune: Nicaea', genres: '' }), 'Hymns');
  assert.equal(shelf('Psalm Tune', '', { genres: 'Classical' }), 'Hymns');
  assert.equal(shelf('Jesus Lover of My Soul', 'Charles Wesley', { genres: 'Classical' }), 'Hymns');
  assert.equal(shelf('Ach lieben Christen seid getrost', 'Johann Sebastian Bach', { subtitle: 'BWV 256' }), 'Hymns');
  assert.equal(shelf('Away in a manger (Gabriel)', 'Charles Hutchinson Gabriel'), 'Carols');
  assert.equal(shelf('Stille Nacht heilige Nacht H.145', 'Franz Gruber'), 'Carols');
});

test('shelf browse promotes one setting per familiar song before paging and respects explicit sorts', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-songs-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'songs.sqlite');
  const db = openDb(file);
  const add = db.prepare("INSERT INTO scores(id,status,shelf,title,subtitle,rating,work) VALUES (?,'ok',?,?,?,?,?)");
  for (let i = 0; i < 32; i++) add.run('h'+i, 'Hymns', 'Hymn '+i, '', 5, 'w'+i);
  add.run('a', 'Hymns', 'Amazing Grace', '', 1, 'a');
  add.run('b', 'Hymns', 'Amazing Grace (Other)', '', 0, 'b');
  add.run('c', 'Hymns', 'Evening Hymn', 'Tune: Eventide', 0, 'c');
  add.run('d', 'Carols', 'Another Carol', '', 5, 'd');
  add.run('e', 'Carols', 'Silent Night', '', 1, 'e');
  db.close();
  const store = openScores(file);
  t.after(() => store.close());
  const first = store.find({ shelf: 'Hymns' });
  assert.deepEqual(first.items.slice(0, 3).map(r => r.id), ['a', 'c', 'h0']);
  const second = store.find({ shelf: 'Hymns', cursor: first.next });
  assert.equal(new Set([...first.items, ...second.items].map(r => r.id)).size, 35);
  assert.equal(second.items.at(-1).id, 'b');
  assert.equal(store.find({ shelf: 'Carols' }).items[0].id, 'e');
  assert.equal(store.find({ shelf: 'Carols', sort: 'rating' }).items[0].id, 'd');
});
