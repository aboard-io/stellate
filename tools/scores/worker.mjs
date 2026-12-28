// SPDX-License-Identifier: MIT
// Worker thread for converting MusicXML (.mxl/.musicxml/.xml) scores through STELLATE 88's own reader and SPL writer.
// All input files are treated strictly as untrusted data, never executed.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parentPort } from 'node:worker_threads';
import zlib from 'node:zlib';
import { cleanText, keyLabel, licenceLabel, tidyCredits, tidyGenres, tidyTags, tuneFromScore } from './text.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const UI = path.join(ROOT, 'ui');
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const require = createRequire(import.meta.url);

// Boot only the pure document/model/SPL modules (no WASM engine, no DOM).
const g = /** @type {any} */ (globalThis);
g.window = g;
for (const f of [
  'model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js',
  'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/sends-to-buses.js',
  'os/doc/schema.js', 'os/doc/edits.js', 'os/music/tuning-line.js',
  'os/doc/gm-table.js', 'os/doc/score-marks.js', 'os/doc/note-score.js',
  'os/doc/musicxml.js', 'os/core/spl.js', 'os/doc/song-spl.js',
]) require(path.join(UI, f));

const M = g.S88, S = g.S88Score, MX = g.S88MusicXml, Spl = g.S88SongSpl, Schema = g.S88Schema;
const LIB = {
  patches: JSON.parse(fs.readFileSync(path.join(UI, 'presets/patches.json'), 'utf8')),
  kits: JSON.parse(fs.readFileSync(path.join(UI, 'presets/kits.json'), 'utf8')),
};

/** Length of a song in seconds from its tempo map. @param {any} song */
function secondsOf(song) {
  const map = M.tempoMap({ ...song, play: undefined });
  const steps = (song.sections || []).reduce((/** @type {number} */ a, /** @type {any} */ s) => a + s.bars * (s.repeat || 1), 0) * 16;
  return map ? map.secs : steps * 15 / (song.bpm || 120);
}

/** Clean deduplicated instrument names from a song's tracks. @param {any} song */
function instrumentsOf(song) {
  const seen = new Set(), out = /** @type {string[]} */ ([]);
  for (const t of song.tracks || []) {
    if (t.playsInto >= 0) continue;
    let name = t.mode === 3 ? 'Drums' : String(t.patch?.name || t.name || '').trim();
    name = name.replace(/,\s*(model|sampled|built|6-op|sung)$/i, '').replace(/^GM\s+/i, '').trim();
    if (!name) continue;
    const k = name.toLowerCase();
    if (!seen.has(k)) { seen.add(k); out.push(name); }
  }
  return out.join(', ');
}

/** Classify why notes in !== notes out (or notes changed) for reporting.
 * @param {string[]} left @param {number} rawNotes @param {number} outNotes @param {boolean} pitchOk */
function classifyLoss(left, rawNotes, outNotes, pitchOk) {
  const reasons = /** @type {string[]} */ ([]);
  const joined = left.join(' | ');
  if (/64 scenes/.test(joined)) reasons.push('truncated (>64 scenes)');
  if (/64 patterns/.test(joined)) reasons.push('pattern/note limit');
  if (/Left out, for want of room/.test(joined)) reasons.push('parts dropped');
  if (/room for 16 sounds/.test(joined)) reasons.push('>16 parts joined');
  if (/16 pads/.test(joined)) reasons.push('drum kit >16 pads');
  if (/doubled note/.test(joined)) reasons.push('doubled notes');
  if (/cut to 256 steps/.test(joined)) reasons.push('note >256 steps');
  if (rawNotes !== outNotes && !reasons.length) reasons.push(outNotes < rawNotes ? 'unexplained note loss' : 'extra notes');
  else if (rawNotes === outNotes && !pitchOk && !reasons.length) reasons.push('pitch/onset shift');
  return reasons.join('; ');
}

/** Round-trip check: notes in (MusicXML score) === notes out (fromSong of built song).
 * @param {any} sc @param {any} song */
function roundTrip(sc, song) {
  const inNotes = sc.parts.flatMap((/** @type {any} */ p) => p.notes);
  const back = S.fromSong(song);
  const outNotes = back.parts.flatMap((/** @type {any} */ p) => p.notes);
  const rawNotes = inNotes.length, outCount = outNotes.length;
  if (!rawNotes || rawNotes !== outCount) return { rawNotes, outCount, kept: false, pitchOk: false };
  // Verify pitch multiset matches (and onset multiset shifted by upbeat pad matches within 0.03 beats).
  const inP = new Int32Array(128), outP = new Int32Array(128);
  let minIn = Infinity, minOut = Infinity;
  for (const x of inNotes) { inP[x.n & 127]++; if (x.t < minIn) minIn = x.t; }
  for (const x of outNotes) { outP[x.n & 127]++; if (x.t < minOut) minOut = x.t; }
  let pitchOk = true;
  for (let i = 0; i < 128; ++i) if (inP[i] !== outP[i]) { pitchOk = false; break; }
  if (!pitchOk) return { rawNotes, outCount, kept: false, pitchOk: false };
  const pad = Math.round((minOut - minIn) * 4) / 4;
  const a = inNotes.map((/** @type {any} */ x) => Math.round((x.t + pad) * 100) * 128 + (x.n & 127)).sort((u, v) => u - v);
  const b = outNotes.map((/** @type {any} */ x) => Math.round(x.t * 100) * 128 + (x.n & 127)).sort((u, v) => u - v);
  let onsetOk = true;
  for (let i = 0; i < a.length; ++i) {
    if ((a[i] & 127) !== (b[i] & 127) || Math.abs((a[i] >> 7) - (b[i] >> 7)) > 3) { onsetOk = false; break; }
  }
  return { rawNotes, outCount, kept: onsetOk, pitchOk: onsetOk };
}

/** Convert one MusicXML file and its CSV metadata into a database row + compressed SPL.
 * @param {any} job */
export async function convertOne(job) {
  const t0 = performance.now();
  const csv = job.csv || {};
  const fallbackCredits = tidyCredits({ composer: csv.composer, artist: csv.artist, arranger: '' });
  const base = {
    id: job.id,
    title: cleanText(csv.title) || cleanText(csv.songName) || job.id,
    subtitle: cleanText(csv.subtitle),
    composerRaw: fallbackCredits.composerRaw,
    composer: fallbackCredits.composer,
    arrangerRaw: fallbackCredits.arrangerRaw,
    arranger: fallbackCredits.arranger,
    encoder: cleanText(csv.publisher),
    genres: tidyGenres(csv.genres),
    tags: tidyTags(csv.tags, csv.groups),
    rating: Number(csv.rating) || 0,
    nRatings: Number(csv.nRatings) || 0,
    views: Number(csv.views) || 0,
    licence: licenceLabel(csv.licence),
    licenceUrl: cleanText(csv.licenceUrl),
    licenceConflict: csv.licenceConflict ? 1 : 0,
    duplicateOf: csv.duplicateOf || null,
    sourcePath: job.relPath || '',
  };
  try {
    const stat = fs.statSync(job.file);
    if (stat.size > MAX_FILE_BYTES) throw new Error('File too large (' + Math.round(stat.size / 1048576) + ' MB)');
    const bytes = new Uint8Array(fs.readFileSync(job.file));
    const sc = await MX.open(bytes, path.basename(job.file));
    const xmlMeta = sc.meta || {};
    const { song, report } = S.toSong(sc, LIB);
    const bad = Schema.validate(song);
    if (bad.length) throw new Error('Invalid song: ' + bad[0]);
    const splText = Spl.write(song);
    const rt = roundTrip(sc, song);
    const credits = tidyCredits({
      composer: cleanText(csv.composer) || cleanText(xmlMeta.composer),
      artist: csv.artist,
      arranger: cleanText(xmlMeta.arranger),
    });
    const title = cleanText(csv.songName) || cleanText(xmlMeta.title) || cleanText(csv.title) || cleanText(sc.name) || job.id;
    const subtitle = cleanText(csv.subtitle) || cleanText(xmlMeta.subtitle);
    const encoder = cleanText(xmlMeta.encoder) || cleanText(csv.publisher);
    const tune = tuneFromScore(sc);
    const keySig = keyLabel(song.key || 0, song.scale || 'MAJOR');
    const metre = (song.meter?.num || 4) + '/' + (song.meter?.den || 4);
    const spl = zlib.gzipSync(Buffer.from(splText, 'utf8'), { level: 6 });
    const lossReason = classifyLoss(report.left || [], rt.rawNotes, rt.outCount, rt.pitchOk);
    return {
      ...base,
      status: 'ok',
      error: null,
      title,
      subtitle,
      composerRaw: credits.composerRaw,
      composer: credits.composer,
      arrangerRaw: credits.arrangerRaw,
      arranger: credits.arranger,
      encoder,
      keySig,
      metre,
      tempo: Math.round((song.bpm || 120) * 100) / 100,
      bars: sc.bars ? sc.bars.length : report.bars || 0,
      seconds: Math.round(secondsOf(song) * 10) / 10,
      parts: song.tracks.length,
      rawParts: sc.parts.length,
      notes: rt.outCount,
      rawNotes: rt.rawNotes,
      notesKept: rt.kept,
      lossReason,
      instruments: instrumentsOf(song),
      tune: tune.tune,
      tuneToks: tune.tokens,
      spl,
      ms: Math.round(performance.now() - t0),
    };
  } catch (e) {
    return {
      ...base,
      status: 'fail',
      error: String(/** @type {any} */ (e)?.message || e).slice(0, 300),
      ms: Math.round(performance.now() - t0),
    };
  }
}

if (parentPort) {
  parentPort.on('message', async job => {
    const res = await convertOne(job);
    parentPort.postMessage(res);
  });
}
