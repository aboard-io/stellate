// SPDX-License-Identifier: MIT
// Worker thread for converting MusicXML (.mxl/.musicxml/.xml) scores through STELLATE 88's own reader and SPL writer.
// Reopens the written SPL text and compares every note's pitch, onset and duration against the MusicXML input.
// All input files are treated strictly as untrusted data, never executed.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parentPort } from 'node:worker_threads';
import zlib from 'node:zlib';
import {
  cleanText, keyInfo, licenceLabel, pickTitleSubtitle,
  tidyCredits, tidyGenres, tidyTags, tuneFromScore,
} from './text.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const UI = path.join(ROOT, 'ui');
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const BATCH_XML_BYTES = 48 * 1024 * 1024;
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

const M = g.S88, S = g.S88Score, MX = g.S88MusicXml, Spl = g.S88Spl, SongSpl = g.S88SongSpl, Schema = g.S88Schema;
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

/** Reopen a plain song SPL script with a restricted song.put-only host (never executes anything else).
 * @param {string} src */
async function reopenSongSpl(src) {
  if (!SongSpl.alone(src)) throw new Error('Generated SPL is not a standalone song');
  /** @type {any} */ let data = null;
  const host = {
    song: () => ({}),
    has: (/** @type {string} */ id) => id === 'song.put',
    args: (/** @type {string} */ id, /** @type {any} */ given) => ({ args: given }),
    check: (/** @type {string} */ id, /** @type {any} */ a) => id === 'song.put' && a && typeof a.value === 'object' ? [] : ['bad song'],
    exec: (/** @type {string} */ id, /** @type {any} */ a) => { if (id !== 'song.put') return false; data = a.value; return true; },
    whyNot: () => 'bad song',
  };
  const res = await Spl.run(src, host);
  if (!res.ok || !data) throw new Error('SPL reopen failed: ' + (res.error || 'empty'));
  return SongSpl.build(data);
}

/** Classify why notes in !== matched notes out for reporting.
 * @param {string[]} left @param {number} rawNotes @param {number} outNotes @param {number} matched */
function classifyLoss(left, rawNotes, outNotes, matched) {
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
  else if (matched < rawNotes && !reasons.length) reasons.push('onset/duration shift');
  return reasons.join('; ');
}

/** True SPL round-trip check: compare MusicXML input notes against reopened SPL notes
 * by exact pitch, onset (within 0.035 beats after upbeat pad), and duration (within max(0.03, 2%)).
 * @param {any} sc @param {any} reopenedSong */
function roundTrip(sc, reopenedSong) {
  const inNotes = sc.parts.flatMap((/** @type {any} */ p) => p.notes);
  const back = S.fromSong(reopenedSong);
  const outNotes = back.parts.flatMap((/** @type {any} */ p) => p.notes);
  const rawNotes = inNotes.length, outCount = outNotes.length;
  if (!rawNotes || !outCount) return { rawNotes, outCount, matched: 0, kept: false };

  // Compute upbeat padding applied by toSong (from bar 0 if incomplete, else min onset shift).
  let pad = 0;
  const bars = sc.bars;
  if (bars && bars.length > 1 && bars[0].full > bars[0].len + 1e-6) {
    const up = (bars[0].full - bars[0].len) * 4;
    if (Math.abs(up - Math.round(up)) < 1e-6) pad = Math.round(up) / 4;
  } else {
    let minIn = Infinity, minOut = Infinity;
    for (const x of inNotes) if (x.t < minIn) minIn = x.t;
    for (const x of outNotes) if (x.t < minOut) minOut = x.t;
    const diff = minOut - minIn;
    if (diff > 0.05 && diff <= 8) pad = Math.round(diff * 4) / 4;
  }

  // Bucket notes by exact MIDI pitch (0..127) and match (onset, duration) 1-to-1.
  /** @type {any[][]} */ const inBy = Array.from({ length: 128 }, () => []);
  /** @type {any[][]} */ const outBy = Array.from({ length: 128 }, () => []);
  for (const x of inNotes) inBy[x.n & 127].push(x);
  for (const x of outNotes) outBy[x.n & 127].push(x);

  const ONSET_TOL = 0.035;
  let matched = 0;
  for (let p = 0; p < 128; ++p) {
    const a = inBy[p], b = outBy[p];
    if (!a.length || !b.length) continue;
    a.sort((u, v) => u.t - v.t || u.d - v.d);
    b.sort((u, v) => u.t - v.t || u.d - v.d);
    const used = new Uint8Array(b.length);
    let lo = 0;
    for (let i = 0; i < a.length; ++i) {
      const ta = a[i].t + pad, da = a[i].d;
      const durTol = Math.max(0.03, da * 0.02);
      while (lo < b.length && b[lo].t < ta - ONSET_TOL) ++lo;
      let bestK = -1, bestErr = Infinity;
      for (let k = lo; k < b.length && b[k].t <= ta + ONSET_TOL; ++k) {
        if (used[k]) continue;
        const dt = Math.abs(b[k].t - ta);
        const dd = Math.abs(b[k].d - da);
        if (dd <= durTol) {
          const err = dt + dd;
          if (err < bestErr) { bestErr = err; bestK = k; }
        }
      }
      if (bestK >= 0) { used[bestK] = 1; ++matched; }
    }
  }
  const kept = rawNotes > 0 && matched === rawNotes && outCount === rawNotes;
  return { rawNotes, outCount, matched, kept };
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
    csvGroup: csv.csvGroup || null,
    sourcePath: job.relPath || '',
  };
  try {
    const stat = fs.statSync(job.file);
    if (stat.size > MAX_FILE_BYTES) throw new Error('File too large (' + Math.round(stat.size / 1048576) + ' MB)');
    const bytes = new Uint8Array(fs.readFileSync(job.file));
    const sc = await MX.open(bytes, path.basename(job.file), { maxBytes: job.maxBytes || BATCH_XML_BYTES });
    const xmlMeta = sc.meta || {};
    // Recover a default piano before grouping staves or shortening their labels.
    for (const part of sc.parts) {
      if (part.drums || part.program > 0) continue;
      const program = S.staffProgram(part.name);
      if (program > 0 && program < 128) part.program = program;
    }
    const { song, report } = S.toSong(sc, LIB);
    S.scoreSounds(song, LIB.patches, sc.name);
    const bad = Schema.validate(song);
    if (bad.length) throw new Error('Invalid song: ' + bad[0]);
    const splText = SongSpl.write(song);
    // Reopen written SPL back into a song and validate before comparing events.
    const reopened = await reopenSongSpl(splText);
    const badBack = Schema.validate(reopened);
    if (badBack.length) throw new Error('Invalid reopened song: ' + badBack[0]);
    const rt = roundTrip(sc, reopened);

    const credits = tidyCredits({
      composer: cleanText(csv.composer) || cleanText(xmlMeta.composer),
      artist: csv.artist,
      arranger: cleanText(xmlMeta.arranger),
      lyricist: cleanText(xmlMeta.lyricist),
    });
    const { title, subtitle } = pickTitleSubtitle({
      csvSongName: csv.songName,
      csvTitle: csv.title,
      csvSubtitle: csv.subtitle,
      xmlMeta,
      scName: sc.name,
      relPath: job.relPath,
      id: job.id,
      composer: credits.composer,
      composerRaw: credits.composerRaw,
      composerOpus: credits.opus,
    });
    const encoder = cleanText(xmlMeta.encoder) || cleanText(csv.publisher);
    const tune = tuneFromScore(sc);
    const key = keyInfo(song.key || 0, song.scale || 'MAJOR');
    const metre = (song.meter?.num || 4) + '/' + (song.meter?.den || 4);
    const spl = zlib.gzipSync(Buffer.from(splText, 'utf8'), { level: 6 });
    const lossReason = classifyLoss(report.left || [], rt.rawNotes, rt.outCount, rt.matched);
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
      keySig: key.label,
      keyPc: key.pc,
      keyMode: key.mode,
      metre,
      tempo: Math.round((song.bpm || 120) * 100) / 100,
      bars: sc.bars ? sc.bars.length : report.bars || 0,
      seconds: Math.round(secondsOf(song) * 10) / 10,
      parts: song.tracks.length,
      rawParts: sc.parts.length,
      notes: rt.outCount,
      rawNotes: rt.rawNotes,
      matchedNotes: rt.matched,
      notesKept: rt.kept,
      lossReason,
      instruments: instrumentsOf(song),
      tune: tune.tune,
      tuneOpen: tune.open,
      tuneMid: tune.mid,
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
