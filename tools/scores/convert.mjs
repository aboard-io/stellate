#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Batch-convert PDMX MusicXML scores into one searchable SQLite database with compressed SPL.
//   node tools/scores/convert.mjs DATA [--jobs N] [--only TEXT] [--again] [--sample N] [--timeout MS]
// Worker threads (6 at most), resumable, fault-isolated, per-file time & memory limits.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { buildSummary, ensureIndexes, healDuplicates, makeWriter, openDb } from './db.mjs';
import { cleanText, fold, readCsv } from './text.mjs';

const MAX_JOBS = 6;
const DEFAULT_TIMEOUT_MS = 15000;
const WORKER_FILE = new URL('./worker.mjs', import.meta.url);
const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

/** Extract a safe score id from a CSV path like "./data/1/11/Qm....json". @param {string} p */
function idOf(p) {
  const base = path.basename(String(p || '')).replace(/\.(?:json|mxl|musicxml|xml)$/i, '');
  return ID_RE.test(base) ? base : '';
}

/** Find PDMX.csv inside DATA (down/PDMX.csv or PDMX.csv). @param {string} dataDir */
function findCsv(dataDir) {
  for (const rel of ['down/PDMX.csv', 'PDMX.csv']) {
    const full = path.join(dataDir, rel);
    if (fs.existsSync(full)) return full;
  }
  throw new Error('PDMX.csv not found in ' + dataDir);
}

/** Resolve a score file safely inside DATA (handles both DATA/mxl/... and DATA/mxl/mxl/...).
 * @param {string} dataDir @param {string} rel @param {boolean} nestedMxl */
function resolveScore(dataDir, rel, nestedMxl) {
  const clean = cleanText(rel).replace(/^\.\//, '');
  if (!clean) return '';
  const cand = nestedMxl && clean.startsWith('mxl/') ? path.resolve(dataDir, 'mxl', clean) : path.resolve(dataDir, clean);
  if (cand.startsWith(dataDir + path.sep)) return cand;
  return '';
}

/** Parse CLI flags. @param {string[]} argv */
function parseArgs(argv) {
  const opts = { data: '', jobs: Math.min(MAX_JOBS, Math.max(1, os.cpus().length - 2)), only: '', again: false, sample: 0, timeout: DEFAULT_TIMEOUT_MS };
  for (let i = 0; i < argv.length; ++i) {
    const a = argv[i];
    if (a === '--jobs' && argv[i + 1]) opts.jobs = Math.min(MAX_JOBS, Math.max(1, Number(argv[++i]) || 1));
    else if (a === '--only' && argv[i + 1]) opts.only = argv[++i];
    else if (a === '--again') opts.again = true;
    else if (a === '--sample' && argv[i + 1]) opts.sample = Math.max(0, Number(argv[++i]) || 0);
    else if (a === '--timeout' && argv[i + 1]) opts.timeout = Math.max(500, Number(argv[++i]) || DEFAULT_TIMEOUT_MS);
    else if (!a.startsWith('--') && !opts.data) opts.data = a;
  }
  return opts;
}

/** Run the batch conversion. Exported for tests as well as CLI.
 * @param {{ data: string, jobs?: number, only?: string, again?: boolean, sample?: number, timeout?: number, quiet?: boolean }} o */
export async function convert(o) {
  const dataDir = fs.realpathSync(o.data);
  const jobs = Math.min(MAX_JOBS, Math.max(1, o.jobs || 1));
  const timeout = Math.max(500, o.timeout || DEFAULT_TIMEOUT_MS);
  const csvFile = findCsv(dataDir);
  const dbFile = path.join(dataDir, 'scores.sqlite');
  const db = openDb(dbFile);
  const writeRow = makeWriter(db);

  // Load already-processed ids for resumability.
  const doneIds = new Set();
  if (!o.again) {
    for (const r of /** @type {any[]} */ (db.prepare('SELECT id FROM scores').all())) doneIds.add(r.id);
  }

  // Read CSV and build job list.
  const nestedMxl = fs.existsSync(path.join(dataDir, 'mxl', 'mxl'));
  const filter = fold(o.only || '');
  const allRows = /** @type {any[]} */ ([]);
  readCsv(csvFile, row => {
    const id = idOf(row.path || row.mxl);
    if (!id) return;
    if (filter) {
      const hay = fold([id, row.title, row.song_name, row.composer_name, row.artist_name, row.mxl].join(' '));
      if (!hay.includes(filter)) return;
    }
    const relPath = cleanText(row.mxl);
    const file = resolveScore(dataDir, relPath, nestedMxl);
    const bestId = idOf(row.best_unique_arrangement || '');
    const isBest = row.is_best_unique_arrangement === 'True' || !bestId || bestId === id;
    allRows.push({
      id,
      file,
      relPath,
      csv: {
        title: row.title,
        songName: row.song_name,
        subtitle: row.subtitle,
        composer: row.composer_name,
        artist: row.artist_name,
        publisher: row.publisher,
        genres: row.genres,
        groups: row.groups,
        tags: row.tags,
        rating: row.rating,
        nRatings: row.n_ratings,
        views: row.n_views,
        licence: row.license,
        licenceUrl: row.license_url,
        licenceConflict: row.license_conflict === 'True',
        duplicateOf: isBest ? null : bestId,
      },
    });
  });

  // Spread sample evenly across the CSV when --sample N is requested.
  let selected = allRows;
  if (o.sample && o.sample < allRows.length) {
    selected = [];
    const step = allRows.length / o.sample;
    for (let i = 0; i < o.sample; ++i) selected.push(allRows[Math.floor(i * step)]);
  }
  const queue = selected.filter(j => !doneIds.has(j.id));

  let stopping = false;
  const onStop = () => { stopping = true; };
  process.on('SIGINT', onStop);
  process.on('SIGTERM', onStop);

  const t0 = performance.now();
  let next = 0, processed = 0, okCount = 0, failCount = 0, keptCount = 0;
  const lossReasons = new Map(), failReasons = new Map();
  let pending = /** @type {any[]} */ ([]);

  const flush = () => {
    if (!pending.length) return;
    db.exec('BEGIN');
    try {
      for (const r of pending) writeRow(r);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    pending = [];
  };

  const record = (/** @type {any} */ r) => {
    pending.push(r);
    ++processed;
    if (r.status === 'ok') {
      ++okCount;
      if (r.notesKept) ++keptCount;
      else if (r.lossReason) {
        for (const k of r.lossReason.split('; ')) lossReasons.set(k, (lossReasons.get(k) || 0) + 1);
      }
    } else {
      ++failCount;
      const key = String(r.error || 'unknown').replace(/:\s.*$/, '').slice(0, 80);
      failReasons.set(key, (failReasons.get(key) || 0) + 1);
    }
    if (pending.length >= 250) flush();
    if (!o.quiet && processed % 1000 === 0) {
      const secs = (performance.now() - t0) / 1000;
      const rate = processed / Math.max(0.01, secs);
      const eta = (queue.length - processed) / Math.max(0.01, rate);
      console.log(`${processed}/${queue.length}  ok=${okCount} fail=${failCount} exact=${keptCount}  ${rate.toFixed(1)}/s  eta=${(eta / 60).toFixed(1)}m`);
    }
  };

  // Worker pool with per-file timeout and crash/OOM recovery.
  const workers = Math.min(jobs, Math.max(1, queue.length));
  if (queue.length) {
    await new Promise(done => {
      let active = 0;
      const runSlot = () => {
        if (stopping || next >= queue.length) {
          if (active === 0) done(undefined);
          return;
        }
        ++active;
        const w = new Worker(WORKER_FILE, {
          resourceLimits: { maxOldGenerationSizeMb: 512, maxYoungGenerationSizeMb: 64 },
        });
        let cur = /** @type {any} */ (null);
        let timer = /** @type {any} */ (null);
        let dead = false;

        const clearTimer = () => { if (timer) { clearTimeout(timer); timer = null; } };
        const failJob = (/** @type {string} */ reason) => {
          if (!cur) return;
          const j = cur; cur = null;
          record({
            id: j.id, status: 'fail', error: reason, title: cleanText(j.csv?.title) || j.id,
            licence: j.csv?.licence || '', licenceUrl: j.csv?.licenceUrl || '',
            licenceConflict: j.csv?.licenceConflict ? 1 : 0, duplicateOf: j.csv?.duplicateOf || null,
            sourcePath: j.relPath || '', ms: timeout,
          });
        };
        const dispatch = () => {
          clearTimer();
          if (dead) return;
          while (next < queue.length && !stopping) {
            const j = queue[next++];
            if (!j.file || !fs.existsSync(j.file)) {
              record({
                id: j.id, status: 'fail', error: 'missing mxl file',
                title: cleanText(j.csv?.title) || j.id,
                licenceConflict: j.csv?.licenceConflict ? 1 : 0,
                duplicateOf: j.csv?.duplicateOf || null, sourcePath: j.relPath || '', ms: 0,
              });
              continue;
            }
            cur = j;
            timer = setTimeout(() => {
              dead = true;
              failJob('timeout (' + timeout + ' ms)');
              w.terminate();
            }, timeout);
            w.postMessage(j);
            return;
          }
          w.terminate();
        };

        w.on('message', res => {
          if (dead) return;
          clearTimer();
          cur = null;
          if (res.spl) res.spl = Buffer.from(res.spl);
          record(res);
          dispatch();
        });
        w.on('error', err => {
          dead = true;
          clearTimer();
          failJob('worker error: ' + String(err?.message || err).slice(0, 120));
        });
        w.on('exit', code => {
          clearTimer();
          if (cur) failJob(code ? 'worker exited (' + code + ', memory/crash)' : 'worker stopped');
          --active;
          if (!stopping && next < queue.length) runSlot();
          else if (active === 0) done(undefined);
        });
        dispatch();
      };
      for (let i = 0; i < workers; ++i) runSlot();
    });
  }

  flush();
  process.off('SIGINT', onStop);
  process.off('SIGTERM', onStop);

  // Finalise indexes, heal duplicates pointing to failed/missing rows, optimise FTS5 and cache summary.
  ensureIndexes(db);
  const healed = healDuplicates(db);
  if (processed > 0) {
    db.exec("INSERT INTO scores_fts(scores_fts) VALUES('optimize');");
    db.exec("INSERT INTO scores_tune_fts(scores_tune_fts) VALUES('optimize');");
  }
  const summary = buildSummary(db);
  db.prepare('INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)').run('summary', JSON.stringify(summary));
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  db.close();

  const elapsedSec = (performance.now() - t0) / 1000;
  const rate = processed / Math.max(0.001, elapsedSec);
  const dbBytes = fs.statSync(dbFile).size;
  const topOf = (/** @type {Map<string, number>} */ m) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);

  const report = {
    dbFile,
    dbBytes,
    selected: selected.length,
    skipped: selected.length - queue.length,
    processed,
    ok: okCount,
    failed: failCount,
    exactNotes: keptCount,
    healedDuplicates: healed,
    stopped: stopping,
    elapsedSec: Math.round(elapsedSec * 100) / 100,
    scoresPerSec: Math.round(rate * 100) / 100,
    hoursForAll: Math.round((254077 / Math.max(0.01, rate)) / 36) / 100,
    lossReasons: topOf(lossReasons),
    failReasons: topOf(failReasons),
    summary,
  };

  if (!o.quiet) {
    console.log(`\nDone: ${processed} processed (${okCount} ok, ${failCount} failed, ${report.skipped} skipped) in ${report.elapsedSec}s`);
    console.log(`Speed: ${report.scoresPerSec} scores/s (all 254k: ~${report.hoursForAll} h), DB size: ${(dbBytes / 1048576).toFixed(2)} MB`);
    if (okCount) console.log(`Round-trip exact notes: ${keptCount}/${okCount} (${(keptCount * 100 / okCount).toFixed(1)}%)`);
    if (report.lossReasons.length) console.log('Top loss reasons:', report.lossReasons.map(([k, n]) => `${k} (${n})`).join(', '));
    if (report.failReasons.length) console.log('Top errors:', report.failReasons.map(([k, n]) => `${k} (${n})`).join(', '));
  }
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.data) {
    console.error('Usage: node tools/scores/convert.mjs DATA [--jobs N] [--only TEXT] [--again] [--sample N]');
    process.exit(2);
  }
  await convert(opts);
}
