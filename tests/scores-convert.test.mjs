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
import { fixMojibake, fold, ftsIndexText, parseKeyQuery, parseTuneQuery, pickTitleSubtitle, tidyCredits } from '../tools/scores/text.mjs';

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
 * @param {{ name: string, composer?: string, arranger?: string, lyricist?: string, encoder?: string, bpm?: number, fifths?: number, minor?: boolean, num?: number, den?: number, parts: { name: string, program: number, drums?: boolean, pitches?: number[], notes?: { t: number, d: number, n: number, v?: number }[] }[] }} spec */
function makeXml(spec) {
  const parts = spec.parts.map((p, pi) => ({
    id: 't' + pi,
    name: p.name,
    program: p.program,
    drums: !!p.drums,
    notes: p.notes
      ? p.notes.map(x => ({ t: x.t, d: x.d, n: x.n, v: x.v ?? 80 }))
      : (p.pitches || []).map((n, k) => ({ t: k, d: 1, n, v: 80 })),
  }));
  const end = Math.max(4, ...parts.map(p => Math.max(0, ...p.notes.map(x => x.t + x.d))));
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
  const extra = [
    spec.composer ? `<creator type="composer">${spec.composer}</creator>` : '',
    spec.arranger ? `<creator type="arranger">${spec.arranger}</creator>` : '',
  ].filter(Boolean).join('');
  if (extra) text = text.replace('<identification>', '<identification>' + extra);
  if (spec.encoder) text = text.replace('<encoding>', `<encoding><encoder>${spec.encoder}</encoder>`);
  if (spec.lyricist) {
    text = text.replace('<part-list>', `<credit><credit-type>lyricist</credit-type><credit-words>${spec.lyricist}</credit-words></credit><part-list>`);
  }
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
  for (const r of rows) lines.push(cols.map(c => q(r[c])).join(','));
  fs.mkdirSync(path.join(dir, 'down'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'down/PDMX.csv'), lines.join('\n') + '\n');
}

test('composer tidying, mojibake, umlaut aliases, key, subtitle and tune parsing', () => {
  assert.equal(tidyCredits({ composer: 'J.S. Bach' }).composer, 'Johann Sebastian Bach');
  assert.equal(tidyCredits({ composer: 'Bach, Johann Sebastian' }).composer, 'Johann Sebastian Bach');
  assert.equal(tidyCredits({ composer: 'Johann Sebastian Bach (1685-1750)' }).composer, 'Johann Sebastian Bach');
  assert.equal(tidyCredits({ composer: 'C.P.E. Bach' }).composer, 'Carl Philipp Emanuel Bach');
  assert.equal(tidyCredits({ composer: 'Frédéric CHOPIN (1810 - 1849)' }).composer, 'Frédéric Chopin');
  assert.equal(tidyCredits({ composer: 'F. ChopinOp.9 No.1' }).composer, 'Frédéric Chopin');
  assert.equal(tidyCredits({ composer: 'F. ChopinOp.9 No.1' }).opus, 'Op.9 No.1');
  assert.equal(tidyCredits({ composer: 'W. A. MozartKV 576' }).composer, 'Wolfgang Amadeus Mozart');
  assert.equal(tidyCredits({ composer: 'Composer: Fréderic Chopin' }).composer, 'Frédéric Chopin');
  assert.equal(tidyCredits({ composer: 'Handel George F.' }).composer, 'George Frideric Handel');
  assert.equal(tidyCredits({ composer: 'Georg Friedrich Haendel' }).composer, 'George Frideric Handel');
  assert.equal(tidyCredits({ composer: 'anon.' }).composer, 'Anonymous');
  assert.equal(tidyCredits({ composer: 'Tradicional' }).composer, 'Traditional');

  const split = tidyCredits({ composer: 'Johann Sebastian Bacharr. André Papillon' });
  assert.equal(split.composer, 'Johann Sebastian Bach');
  assert.equal(split.arranger, 'André Papillon');

  // Fault 7: explicit arranger inside lyricist credit
  const fromLyr = tidyCredits({ composer: 'Traditional', lyricist: 'Arr. Anders Arnholm' });
  assert.equal(fromLyr.arranger, 'Anders Arnholm');

  // Mojibake decoding only when certain (never corrupts genuine UTF-8 or "É…")
  assert.equal(fixMojibake('FÃ¼r Elise'), 'Für Elise');
  assert.equal(fixMojibake('Op. 9 No. 1 in Bâ™\u00ad minor'), 'Op. 9 No. 1 in B♭ minor');
  assert.equal(fixMojibake('DvoÅ™Ã¡k'), 'Dvořák');
  assert.equal(fixMojibake('Für Elise'), 'Für Elise');
  assert.equal(fixMojibake('É…'), 'É…');

  // German umlaut aliases for FTS indexing ("Für Elise" -> includes "fuer")
  assert.equal(fold('Für Elise — Dvořák'), 'fur elise — dvorak');
  assert.equal(ftsIndexText('Für Elise'), 'fur elise fuer');
  assert.equal(ftsIndexText('Georg Friedrich Händel'), 'georg friedrich handel haendel');

  // Distinguishing subtitle when CSV song_name is generic
  const ts = pickTitleSubtitle({
    csvSongName: 'Nocturnes Op.9',
    csvTitle: 'Op. 9 No. 1 in Bâ™\u00ad minor',
    xmlMeta: { title: 'Nocturne, Op. 9, No. 1 in B♭ minor' },
    composer: 'Frédéric Chopin',
  });
  assert.equal(ts.title, 'Nocturnes Op.9');
  assert.match(ts.subtitle, /No\. 1/);

  // Fault 6: key pitch class & mode preserve sharps/flats distinctly
  assert.deepEqual(parseKeyQuery('F# minor'), { pc: 6, mode: 'minor' });
  assert.deepEqual(parseKeyQuery('Gb minor'), { pc: 6, mode: 'minor' });
  assert.deepEqual(parseKeyQuery('F minor'), { pc: 5, mode: 'minor' });
  assert.deepEqual(parseKeyQuery('Dm'), { pc: 2, mode: 'minor' });
  assert.deepEqual(parseKeyQuery('Eb'), { pc: 3, mode: '' });

  // Fault 8: tune queries capped at 12 intervals (14+ notes still match 12 stored intervals)
  assert.equal(parseTuneQuery('C D E C')?.tokens, parseTuneQuery('G A B G')?.tokens);
  assert.equal(parseTuneQuery('C D E C')?.tokens, parseTuneQuery('+2 +2 -4')?.tokens);
  const long14 = parseTuneQuery('E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4');
  assert.equal(long14?.intervals.length, 12);
  assert.equal(long14?.tokens, parseTuneQuery('E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4')?.tokens);
});

test('batch: musical dedup, clean-over-conflict, SPL reopen + duration check, credit, subtitles, safety and resume', async t => {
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

  // 2. Same-music duplicate of id1 with licence_conflict=True and HIGHER rating (must still fold behind clean id1!), plus XXE entity
  const xml2 = makeXml({
    name: 'Fugue Copy', composer: 'Bach, Johann Sebastian', bpm: 108, fifths: -1, minor: true,
    parts: [{ name: 'Piano', program: 0, pitches: [62, 64, 65, 67] }],
  }).replace('<score-partwise', '<!DOCTYPE score-partwise [<!ENTITY xxe "LEAKED">]><score-partwise')
    .replace('Fugue Copy', 'Fugue &xxe; Copy');
  fs.writeFileSync(path.join(dir, 'mxl/id2.mxl'), makeMxl(xml2));

  // 3. Fault 1: Different piece erroneously placed in id1's CSV group (must NOT fold behind id1!)
  const xmlDiff = makeXml({
    name: 'Nocturne, Op. 9, No. 2', composer: 'F. ChopinOp.9 No.2', fifths: 3, minor: true,
    parts: [{ name: 'Piano', program: 0, pitches: [70, 79, 77, 79, 77, 75, 70, 79, 72, 84, 79, 82, 80, 79] }],
  });
  fs.writeFileSync(path.join(dir, 'mxl/idDiff.mxl'), makeMxl(xmlDiff));

  // 4. Fault 4: Score with an 80-beat sustained note clipped to 64 beats -> SPL reopen must detect duration loss (notes_kept = 0)
  const xmlClip = makeXml({
    name: 'Long Drone', composer: 'Trad.', lyricist: 'Arr. Anders Arnholm',
    parts: [{ name: 'Organ', program: 19, notes: [{ t: 0, d: 80, n: 60 }, { t: 80, d: 4, n: 67 }] }],
  });
  fs.writeFileSync(path.join(dir, 'mxl/idClip.mxl'), makeMxl(xmlClip));

  // 5. 20-part orchestral score (>16 tracks -> joined like-with-like, notes kept)
  const bigParts = Array.from({ length: 20 }, (_, i) => ({
    name: 'Part ' + (i + 1),
    program: i < 4 ? 40 : i < 8 ? 56 : i < 12 ? 73 : i < 16 ? 0 : 42,
    pitches: [60 + (i % 12), 62 + (i % 12), 64 + (i % 12), 65 + (i % 12)],
  }));
  fs.writeFileSync(path.join(dir, 'mxl/idBig.mxl'), makeMxl(makeXml({ name: 'Big Symphony', composer: 'L.v. Beethoven', parts: bigParts })));

  // 6. Damaged zip & zip bomb header
  fs.writeFileSync(path.join(dir, 'mxl/idBad.mxl'), Buffer.from('not a zip at all'));
  fs.writeFileSync(path.join(dir, 'mxl/idBomb.mxl'), makeMxl(xml1, { fakeFullSize: 100 * 1024 * 1024 }));

  // 7. Clean lower-rated copy of a conflicted higher-rated piece -> clean MUST win as canonical!
  const xmlClean = makeXml({
    name: 'FÃ¼r Elise', composer: 'L. van Beethoven',
    parts: [{ name: 'Piano', program: 0, pitches: [76, 75, 76, 75, 76, 71, 74, 72, 69, 60, 64, 69, 71] }],
  });
  fs.writeFileSync(path.join(dir, 'mxl/idConfHi.mxl'), makeMxl(xmlClean));
  fs.writeFileSync(path.join(dir, 'mxl/idCleanLo.mxl'), makeMxl(xmlClean));

  writeCsv(dir, [
    { path: './data/id1.json', mxl: './mxl/id1.mxl', rating: 4.5, n_ratings: 12, n_views: 500, license: 'publicdomain', license_url: 'https://creativecommons.org/publicdomain/mark/1.0/', license_conflict: 'False', genres: 'classical', tags: 'fugue-baroque', song_name: 'Fugue in D minor', title: 'Fugue in D minor', composer_name: 'J.S. Bach', artist_name: 'Johann Sebastian Bach', best_unique_arrangement: './data/id1.json', is_best_unique_arrangement: 'True' },
    { path: './data/id2.json', mxl: './mxl/id2.mxl', rating: 5.0, n_ratings: 2, n_views: 20, license: 'cc-zero', license_url: 'https://creativecommons.org/publicdomain/zero/1.0/', license_conflict: 'True', genres: 'classical', tags: 'fugue', song_name: 'Fugue Copy', title: 'Fugue Copy', composer_name: 'Bach, Johann Sebastian', best_unique_arrangement: './data/id1.json', is_best_unique_arrangement: 'False' },
    { path: './data/idDiff.json', mxl: './mxl/idDiff.mxl', rating: 4.1, n_ratings: 3, n_views: 90, license: 'publicdomain', license_conflict: 'False', genres: 'classical', song_name: 'Nocturnes Op.9', title: 'Nocturnes Op.9', composer_name: 'F. ChopinOp.9 No.2', best_unique_arrangement: './data/id1.json', is_best_unique_arrangement: 'False' },
    { path: './data/idClip.json', mxl: './mxl/idClip.mxl', rating: 4.0, n_ratings: 1, n_views: 30, license: 'publicdomain', license_conflict: 'False', song_name: 'Long Drone', title: 'Long Drone', composer_name: 'Trad.', best_unique_arrangement: './data/idClip.json', is_best_unique_arrangement: 'True' },
    { path: './data/idBig.json', mxl: './mxl/idBig.mxl', rating: 4.5, n_ratings: 5, n_views: 150, license: 'publicdomain', license_conflict: 'False', genres: 'classical', song_name: 'Big Symphony', title: 'Big Symphony', composer_name: 'L.v. Beethoven', best_unique_arrangement: './data/idBig.json', is_best_unique_arrangement: 'True' },
    { path: './data/idBad.json', mxl: './mxl/idBad.mxl', rating: 4.0, n_ratings: 1, n_views: 10, license: 'publicdomain', license_conflict: 'False', song_name: 'Broken', title: 'Broken', composer_name: 'anon.', best_unique_arrangement: './data/idBad.json', is_best_unique_arrangement: 'True' },
    { path: './data/idBomb.json', mxl: './mxl/idBomb.mxl', rating: 1.0, n_ratings: 1, n_views: 5, license: 'publicdomain', license_conflict: 'False', song_name: 'Bomb', title: 'Bomb', composer_name: 'anon.', best_unique_arrangement: './data/idBomb.json', is_best_unique_arrangement: 'True' },
    { path: './data/idConfHi.json', mxl: './mxl/idConfHi.mxl', rating: 5.0, n_ratings: 50, n_views: 9000, license: 'publicdomain', license_conflict: 'True', song_name: 'FÃ¼r Elise', title: 'FÃ¼r Elise', composer_name: 'L. van Beethoven', best_unique_arrangement: './data/idConfHi.json', is_best_unique_arrangement: 'True' },
    { path: './data/idCleanLo.json', mxl: './mxl/idCleanLo.mxl', rating: 3.5, n_ratings: 2, n_views: 40, license: 'publicdomain', license_conflict: 'False', song_name: 'FÃ¼r Elise', title: 'FÃ¼r Elise', composer_name: 'L. van Beethoven', best_unique_arrangement: './data/idConfHi.json', is_best_unique_arrangement: 'False' },
  ]);

  const outDb = path.join(dir, 'scores2.sqlite');
  const rep = await convert({ data: dir, out: outDb, jobs: 2, quiet: true });
  assert.equal(rep.processed, 9);
  assert.equal(rep.ok, 7);
  assert.equal(rep.failed, 2);

  const db = openDb(outDb, { readOnly: true });
  t.after(() => db.close());

  const s1 = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('id1'));
  assert.equal(s1.composer, 'Johann Sebastian Bach');
  assert.equal(s1.key_sig, 'D minor');
  assert.equal(s1.key_pc, 2);
  assert.equal(s1.key_mode, 'minor');
  assert.equal(s1.notes_kept, 1);
  assert.equal(s1.matched_notes, 22);
  assert.equal(s1.duplicate_of, null);

  // Entity expansion must stay off; same-music conflict duplicate folds behind clean id1.
  const s2 = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('id2'));
  const spl2 = zlib.gunzipSync(Buffer.from(/** @type {any} */ (db.prepare('SELECT spl FROM score_spl WHERE id = ?').get('id2')).spl)).toString('utf8');
  assert.ok(!spl2.includes('LEAKED'));
  assert.equal(s2.duplicate_of, 'id1');

  // Fault 1: Different melody in same CSV group is NOT folded; subtitle preserves XML detail; key_pc=6 (F# minor).
  const sDiff = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('idDiff'));
  assert.equal(sDiff.duplicate_of, null);
  assert.equal(sDiff.composer, 'Frédéric Chopin');
  assert.equal(sDiff.title, 'Nocturnes Op.9');
  assert.match(sDiff.subtitle, /No\. 2/);
  assert.equal(sDiff.key_sig, 'F# minor');
  assert.equal(sDiff.key_pc, 6);
  assert.equal(sDiff.key_mode, 'minor');

  // Fault 4 & 7: Clipped 80-beat note is caught after SPL reopen (matched_notes = 1/2, notes_kept = 0); lyricist arranger kept.
  const sClip = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('idClip'));
  assert.equal(sClip.raw_notes, 2);
  assert.equal(sClip.matched_notes, 1);
  assert.equal(sClip.notes_kept, 0);
  assert.match(sClip.loss_reason, /note >256 steps/);
  assert.equal(sClip.arranger, 'Anders Arnholm');

  // Fault 1: Clean lower-rated copy beats conflicted higher-rated copy, and mojibake is decoded.
  const sClean = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('idCleanLo'));
  const sConf = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('idConfHi'));
  assert.equal(sClean.duplicate_of, null);
  assert.equal(sClean.title, 'Für Elise');
  assert.equal(sConf.duplicate_of, 'idCleanLo');

  // 20-part score joined into <= 16 tracks.
  const sBig = /** @type {any} */ (db.prepare('SELECT * FROM scores WHERE id = ?').get('idBig'));
  assert.ok(sBig.parts <= 16);
  assert.equal(sBig.raw_parts, 20);
  assert.match(sBig.loss_reason, />16 parts joined/);

  // Bad files recorded with reasons.
  assert.equal(/** @type {any} */ (db.prepare('SELECT status FROM scores WHERE id = ?').get('idBad')).status, 'fail');
  assert.match(/** @type {any} */ (db.prepare('SELECT error FROM scores WHERE id = ?').get('idBomb')).error, /too big/i);

  // Compressed SPL is plain song.put SPL.
  const spl1 = zlib.gunzipSync(Buffer.from(/** @type {any} */ (db.prepare('SELECT spl FROM score_spl WHERE id = ?').get('id1')).spl)).toString('utf8');
  assert.equal(SongSpl.alone(spl1), true);

  // Resumable: running again skips all 9; --only filters.
  const rep2 = await convert({ data: dir, out: outDb, jobs: 2, quiet: true });
  assert.equal(rep2.processed, 0);
  assert.equal(rep2.skipped, 9);

  const repOnly = await convert({ data: dir, out: outDb, jobs: 1, only: 'beethoven', again: true, quiet: true });
  assert.equal(repOnly.processed, 3);
  assert.equal(repOnly.ok, 3);
});
