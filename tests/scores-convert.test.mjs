// SPDX-License-Identifier: MIT
// Batch converter tests (tools/scores/convert.mjs, worker.mjs, text.mjs, db.mjs):
// Builds a tiny synthetic PDMX-shaped collection using our own MusicXML writer (ui/os/doc/musicxml.js).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { convert } from '../tools/scores/convert.mjs';
import { openDb } from '../tools/scores/db.mjs';
import { fold, parseKeyQuery, parseTuneQuery, tidyCredits } from '../tools/scores/text.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const UI = path.join(ROOT, 'ui');

// Load our own MusicXML writer (no WASM).
const g = /** @type {any} */ (globalThis);
g.window = g;
for (const f of [
  'model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js',
  'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/sends-to-buses.js',
  'os/doc/schema.js', 'os/doc/edits.js', 'os/music/tuning-line.js',
  'os/doc/gm-table.js', 'os/doc/score-marks.js', 'os/doc/note-score.js',
  'os/doc/musicxml.js', 'os/core/spl.js', 'os/doc/song-spl.js',
]) require(path.join(UI, f));
const MX = g.S88MusicXml, SongSpl = g.S88SongSpl;

/** Build a valid minimal ZIP (.mxl) containing META-INF/container.xml and score.musicxml.
 * @param {string} xmlText @param {{ fakeFullSize?: number }} [o] */
function makeMxl(xmlText, o = {}) {
  const entries = [
    ['META-INF/container.xml', Buffer.from('<?xml version="1.0"?><container><rootfiles><rootfile full-path="score.musicxml"/></rootfiles></container>', 'utf8')],
    ['score.musicxml', Buffer.from(xmlText, 'utf8')],
  ];
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, raw] of entries) {
    const nb = Buffer.from(name, 'utf8'), comp = zlib.deflateRawSync(raw);
    const full = name === 'score.musicxml' && o.fakeFullSize ? o.fakeFullSize : raw.length;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(full, 22); lh.writeUInt16LE(nb.length, 26);
    locals.push(lh, nb, comp);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(full, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(offset, 42);
    centrals.push(ch, nb);
    offset += lh.length + nb.length + comp.length;
  }
  const cBuf = Buffer.concat(centrals), lBuf = Buffer.concat(locals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cBuf.length, 12); eocd.writeUInt32LE(lBuf.length, 16);
  return Buffer.concat([lBuf, cBuf, eocd]);
}

/** Generate MusicXML via our own writer from a compact note list.
 * @param {{ name: string, composer?: string, arranger?: string, encoder?: string, bpm?: number, fifths?: number, minor?: boolean, num?: number, den?: number, parts: { name: string, program: number, drums?: boolean, pitches: number[] }[] }} spec */
function makeXml(spec) {
  const parts = spec.parts.map((p, pi) => ({
    id: 't' + pi,
    name: p.name,
    program: p.program,
    drums: !!p.drums,
    notes: p.pitches.map((n, k) => ({ t: k, d: 1, n, v: 80 })),
  }));
  const end = Math.max(4, ...spec.parts.map(p => p.pitches.length));
  let { text } = MX.write({
    name: spec.name,
    tempos: [{ t: 0, bpm: spec.bpm || 120 }],
    meters: [{ t: 0, num: spec.num || 4, den: spec.den || 4 }],
    keys: [{ t: 0, fifths: spec.fifths || 0, minor: !!spec.minor }],
    marks: [],
    parts,
    end,
    left: [],
  });
  // Add identification creators/encoder cleanly right inside <identification>.
  const extra = [
    spec.composer ? `<creator type="composer">${spec.composer}</creator>` : '',
    spec.arranger ? `<creator type="arranger">${spec.arranger}</creator>` : '',
  ].filter(Boolean).join('');
  if (extra) text = text.replace('<identification>', '<identification>' + extra);
  if (spec.encoder) text = text.replace('<encoding>', `<encoding><encoder>${spec.encoder}</encoder>`);
  return text;
}

/** Write a PDMX-shaped CSV file. @param {string} dir @param {any[]} rows */
function writeCsv(dir, rows) {
  const cols = [
    'path', 'mxl', 'rating', 'n_ratings', 'n_views', 'license', 'license_url', 'license_conflict',
    'genres', 'groups', 'tags', 'song_name', 'title', 'subtitle', 'artist_name', 'composer_name',
    'publisher', 'best_unique_arrangement', 'is_best_unique_arrangement',
  ];
  const q = (/** @type {any} */ v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lines = [cols.join(',')];
  for (const r of rows) {
    lines.push(cols.map(c => q(r[c])).join(','));
  }
  fs.mkdirSync(path.join(dir, 'down'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'down/PDMX.csv'), lines.join('\n') + '\n');
}

test('composer tidying, accent folding, key and tune parsing', () => {
  assert.equal(tidyCredits({ composer: 'J.S. Bach' }).composer, 'Johann Sebastian Bach');
  assert.equal(tidyCredits({ composer: 'Bach, Johann Sebastian' }).composer, 'Johann Sebastian Bach');
  assert.equal(tidyCredits({ composer: 'Johann Sebastian Bach (1685-1750)' }).composer, 'Johann Sebastian Bach');
  assert.equal(tidyCredits({ composer: 'C.P.E. Bach' }).composer, 'Carl Philipp Emanuel Bach');
  assert.equal(tidyCredits({ composer: 'Frédéric CHOPIN (1810 - 1849)' }).composer, 'Frédéric Chopin');
  assert.equal(tidyCredits({ composer: 'Handel George F.' }).composer, 'George Frideric Handel');
  assert.equal(tidyCredits({ composer: 'W.A. Mozart (1756-1791)' }).composer, 'Wolfgang Amadeus Mozart');
  assert.equal(tidyCredits({ composer: 'anon.' }).composer, 'Anonymous');
  assert.equal(tidyCredits({ composer: 'Tradicional' }).composer, 'Traditional');
  const split = tidyCredits({ composer: 'Johann Sebastian Bacharr. André Papillon' });
  assert.equal(split.composer, 'Johann Sebastian Bach');
  assert.equal(split.arranger, 'André Papillon');
  assert.equal(fold('Für Elise — Dvořák'), 'fur elise — dvorak');
  assert.deepEqual(parseKeyQuery('Dm'), { exact: true, text: 'd minor' });
  assert.deepEqual(parseKeyQuery('Eb'), { exact: false, tonic: 'eb' });
  assert.equal(parseTuneQuery('C D E C')?.tokens, parseTuneQuery('G A B G')?.tokens);
  assert.equal(parseTuneQuery('C D E C')?.tokens, parseTuneQuery('+2 +2 -4')?.tokens);
});

test('batch converts synthetic collection, joins >16 parts, resists bad files and resumes', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scores-conv-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'mxl'), { recursive: true });

  // 1. Clean Bach fugue (.mxl)
  const xml1 = makeXml({
    name: 'Fugue in D minor', composer: 'J.S. Bach', encoder: 'Alice', bpm: 108, fifths: -1, minor: true, num: 4, den: 4,
    parts: [
      { name: 'Violin', program: 40, pitches: [62, 64, 65, 67, 69, 67, 65, 64, 62, 61, 62, 64, 65, 62] },
      { name: 'Cello', program: 42, pitches: [50, 50, 52, 53, 55, 57, 50, 45] },
    ],
  });
  fs.writeFileSync(path.join(dir, 'mxl/id1.mxl'), makeMxl(xml1));

  // 2. Duplicate of id1 with lower rating, plus XXE-style entity attempt in title (must stay literal data)
  const xml2 = makeXml({
    name: 'Fugue Copy', composer: 'Bach, Johann Sebastian', bpm: 108, fifths: -1, minor: true,
    parts: [{ name: 'Piano', program: 0, pitches: [62, 64, 65, 67] }],
  }).replace('<score-partwise', '<!DOCTYPE score-partwise [<!ENTITY xxe "LEAKED">]><score-partwise')
    .replace('Fugue Copy', 'Fugue &xxe; Copy');
  fs.writeFileSync(path.join(dir, 'mxl/id2.mxl'), makeMxl(xml2));

  // 3. 20-part orchestral score (>16 tracks -> joined like-with-like, 0 notes dropped)
  const bigParts = Array.from({ length: 20 }, (_, i) => ({
    name: 'Part ' + (i + 1),
    program: i < 4 ? 40 : i < 8 ? 56 : i < 12 ? 73 : i < 16 ? 0 : 42,
    pitches: [60 + (i % 12), 62 + (i % 12), 64 + (i % 12), 65 + (i % 12)],
  }));
  fs.writeFileSync(path.join(dir, 'mxl/idBig.mxl'), makeMxl(makeXml({ name: 'Big Symphony', composer: 'L.v. Beethoven', parts: bigParts })));

  // 4. Damaged zip (bad file must not end batch)
  fs.writeFileSync(path.join(dir, 'mxl/idBad.mxl'), Buffer.from('not a zip at all'));

  // 5. Zip bomb header (declared 100 MB uncompressed size -> rejected by size limit)
  fs.writeFileSync(path.join(dir, 'mxl/idBomb.mxl'), makeMxl(xml1, { fakeFullSize: 100 * 1024 * 1024 }));

  // 6. Orphan duplicate whose canonical (idBad) fails -> should be healed to canonical!
  fs.writeFileSync(path.join(dir, 'mxl/idOrphan.mxl'), makeMxl(makeXml({
    name: 'Survivor', composer: 'Frédéric CHOPIN', parts: [{ name: 'Piano', program: 0, pitches: [60, 62, 64, 60] }],
  })));

  writeCsv(dir, [
    { path: './data/id1.json', mxl: './mxl/id1.mxl', rating: 4.9, n_ratings: 12, n_views: 500, license: 'publicdomain', license_url: 'https://creativecommons.org/publicdomain/mark/1.0/', license_conflict: 'False', genres: 'classical', tags: 'fugue-baroque', song_name: 'Fugue in D minor', title: 'Fugue in D minor', composer_name: 'J.S. Bach', artist_name: 'Johann Sebastian Bach', best_unique_arrangement: './data/id1.json', is_best_unique_arrangement: 'True' },
    { path: './data/id2.json', mxl: './mxl/id2.mxl', rating: 3.0, n_ratings: 2, n_views: 20, license: 'cc-zero', license_url: 'https://creativecommons.org/publicdomain/zero/1.0/', license_conflict: 'True', genres: 'classical', tags: 'fugue', song_name: 'Fugue Copy', title: 'Fugue Copy', composer_name: 'Bach, Johann Sebastian', best_unique_arrangement: './data/id1.json', is_best_unique_arrangement: 'False' },
    { path: './data/idBig.json', mxl: './mxl/idBig.mxl', rating: 4.5, n_ratings: 5, n_views: 150, license: 'publicdomain', license_conflict: 'False', genres: 'classical', song_name: 'Big Symphony', title: 'Big Symphony', composer_name: 'L.v. Beethoven', best_unique_arrangement: './data/idBig.json', is_best_unique_arrangement: 'True' },
    { path: './data/idBad.json', mxl: './mxl/idBad.mxl', rating: 4.0, n_ratings: 1, n_views: 10, license: 'publicdomain', license_conflict: 'False', song_name: 'Broken', title: 'Broken', composer_name: 'anon.', best_unique_arrangement: './data/idBad.json', is_best_unique_arrangement: 'True' },
    { path: './data/idBomb.json', mxl: './mxl/idBomb.mxl', rating: 1.0, n_ratings: 1, n_views: 5, license: 'publicdomain', license_conflict: 'False', song_name: 'Bomb', title: 'Bomb', composer_name: 'anon.', best_unique_arrangement: './data/idBomb.json', is_best_unique_arrangement: 'True' },
    { path: './data/idOrphan.json', mxl: './mxl/idOrphan.mxl', rating: 4.2, n_ratings: 3, n_views: 80, license: 'publicdomain', license_conflict: 'False', genres: 'classical', song_name: 'Survivor', title: 'Survivor', composer_name: 'Frédéric CHOPIN', best_unique_arrangement: './data/idBad.json', is_best_unique_arrangement: 'False' },
  ]);

  const rep = await convert({ data: dir, jobs: 2, quiet: true });
  assert.equal(rep.processed, 6);
  assert.equal(rep.ok, 4);
  assert.equal(rep.failed, 2);
  assert.equal(rep.healedDuplicates, 1);

  const db = openDb(path.join(dir, 'scores.sqlite'), { readOnly: true });
  t.after(() => db.close());

  const s1 = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('id1'));
  assert.equal(s1.composer, 'Johann Sebastian Bach');
  assert.equal(s1.composer_raw, 'J.S. Bach');
  assert.equal(s1.encoder, 'Alice');
  assert.equal(s1.key_sig, 'D minor');
  assert.equal(s1.metre, '4/4');
  assert.equal(s1.notes_kept, 1);
  assert.equal(s1.notes, 22);
  assert.equal(s1.tune, '2 1 2 2 -2 -2 -1 -2 -1 1 2 1');
  assert.equal(s1.duplicate_of, null);

  // Entity expansion must stay off: "LEAKED" must never appear in id2's SPL or title.
  const s2 = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('id2'));
  const spl2 = zlib.gunzipSync(Buffer.from(/** @type {any} */ (db.prepare('SELECT spl FROM score_spl WHERE id = ?').get('id2')).spl)).toString('utf8');
  assert.ok(!spl2.includes('LEAKED'));
  assert.equal(s2.composer, 'Johann Sebastian Bach');
  assert.equal(s2.licence_conflict, 1);
  assert.equal(s2.duplicate_of, 'id1');

  // 20-part score joined into <= 16 tracks with notes kept and join reason recorded.
  const sBig = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('idBig'));
  assert.ok(sBig.parts <= 16);
  assert.equal(sBig.raw_parts, 20);
  assert.equal(sBig.composer, 'Ludwig van Beethoven');
  assert.match(sBig.loss_reason, />16 parts joined/);

  // Bad files recorded with reasons.
  const sBad = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('idBad'));
  const sBomb = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('idBomb'));
  assert.equal(sBad.status, 'fail');
  assert.ok(sBad.error);
  assert.equal(sBomb.status, 'fail');
  assert.match(sBomb.error, /too big/i);

  // Orphan duplicate healed to canonical when idBad failed.
  const sOrph = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('idOrphan'));
  assert.equal(sOrph.duplicate_of, null);
  assert.equal(sOrph.composer, 'Frédéric Chopin');

  // Compressed SPL is plain song.put SPL.
  const spl1 = zlib.gunzipSync(Buffer.from(/** @type {any} */ (db.prepare('SELECT spl FROM score_spl WHERE id = ?').get('id1')).spl)).toString('utf8');
  assert.equal(SongSpl.alone(spl1), true);

  // Resumable: running again skips all 6; --again reconverts; --only filters.
  const rep2 = await convert({ data: dir, jobs: 2, quiet: true });
  assert.equal(rep2.processed, 0);
  assert.equal(rep2.skipped, 6);

  const repOnly = await convert({ data: dir, jobs: 1, only: 'beethoven', again: true, quiet: true });
  assert.equal(repOnly.processed, 1);
  assert.equal(repOnly.ok, 1);
});
