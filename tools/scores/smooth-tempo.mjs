#!/usr/bin/env node
// Smooth jagged stepped-HOLD tempo lanes in ui/spl/scores/*.spl into continuous LINE/EARLY/LATE curves
// matching src/stellate88/Tempo.cpp while preserving abrupt HOLD shifts and note/play invariants.
//   node tools/scores/smooth-tempo.mjs [ID ...]
//   node tools/scores/smooth-tempo.mjs --check [ID ...]
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashOf, heard, secondsOf, strokesOf } from '../import_midi.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCORES_DIR = path.join(ROOT, 'ui/spl/scores');
const INDEX_PATH = path.join(SCORES_DIR, 'index.json');
const REP_PATH = path.join(ROOT, 'tools/repertoire.json');

/**
 * @typedef {{bar: number, bpm: number, to: string}} Point
 * @typedef {{bpm: number, sections: {bars: number, repeat?: number}[], tempo?: Point[]}} Song
 * @typedef {{tempoMap(song: Song): {at(step: number): number}}} Clock
 * @typedef {(tempo: Point[]) => {ms: number, step: number}} Drift
 */

/** @param {number} s */
const clock = s => Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
/** @param {unknown} v @returns {string} */
const spaced = v => Array.isArray(v) ? '[' + v.map(spaced).join(', ') + ']'
  : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + spaced(x)).join(', ') + '}'
  : JSON.stringify(v);

// Read the source edition even on --check. Never fit an already fitted lane.
const BASE = 'dcf3d87b7';
/** @param {Point} p */
const cell = p => Math.round(16 * p.bar);
/** @param {string} id */
function originalLane(id) {
  const file = 'ui/spl/scores/' + id + '.spl';
  const src = execFileSync('git', ['show', BASE + ':' + file], { cwd: ROOT, encoding: 'utf8', maxBuffer: 8e6 });
  const lane = src.match(/\btempo:\s*\[([^\]]*)\]/)?.[1];
  assert.ok(lane, id + ': missing original tempo');
  const points = Array.from(lane.matchAll(/\{bar: ([\d.]+), bpm: ([\d.]+), to: "HOLD"\}/g),
    ([, bar, bpm]) => ({ bar: Number(bar), bpm: Number(bpm), to: 'HOLD' }));
  assert.equal(points.length, lane.split('bar:').length - 1, id);
  assert.ok(points.length, id);
  return points;
}

// Compare the whole clock, including drift carried forward from earlier runs.
// Check written positions too, since the player rounds them to sixteenths.
/** @param {Clock} M @param {Song} song @param {Point[]} source @returns {Drift} */
export function clockError(M, song, source) {
  const cells = song.sections.reduce((n, s) => n + s.bars * (s.repeat || 1) * 16, 0);
  const steps = Array.from({ length: cells + 1 }, (_, i) => i).concat(source.map(p => 16 * p.bar));
  const clocks = [song, { ...song, play: undefined }].map(s => {
    const before = M.tempoMap({ ...s, tempo: source });
    return { s, before: steps.map(x => before.at(x)) };
  });
  return tempo => {
    let ms = 0, step = 0;
    for (const { s, before } of clocks) {
      const after = M.tempoMap({ ...s, tempo });
      steps.forEach((x, i) => {
        const delta = 1000 * (after.at(x) - (before[i] ?? NaN));
        if (Math.abs(delta) > Math.abs(ms)) { ms = delta; step = x; }
      });
    }
    return { ms, step };
  };
}

/** @param {Point[]} points @param {Drift} error */
export function smoothTempoPoints(points, error) {
  // Reserve both sides of any pronounced change, including a small
  // approach with a large rebound. Also protect the outer edges of plateaus.
  /** @type {Set<number>} */
  const blocked = new Set();
  const edges = points.slice(1).map((b, i) => {
    const a = points[i];
    if (!a) throw Error('Missing tempo point');
    const span = cell(b) - cell(a);
    if (Math.max(a.bpm, b.bpm) > 1.12 * Math.min(a.bpm, b.bpm)) {
      blocked.add(i);
      for (const dir of [-1, 1]) {
        let j = i + dir;
        while (points[j] && points[j]?.bpm === points[j + 1]?.bpm) j += dir;
        blocked.add(j);
      }
    }
    return { key: [a.bpm, span, b.bpm].join('/'), dir: a.to === 'HOLD' && span > 0 && span <= 12 ? Math.sign(b.bpm - a.bpm) : 0 };
  });
  // Decide a repeated transition once. Only combine adjacent steps which
  // always occur together, so a different lead-in cannot change a reprise.
  /** @type {Map<string, [number, ...number[]]>} */
  const occurrences = new Map();
  edges.forEach(({ key }, i) => {
    const starts = occurrences.get(key);
    if (starts) starts.push(i);
    else occurrences.set(key, [i]);
  });
  /** @type {Map<number, string>} */
  const curves = new Map();
  /** @type {Set<number>} */
  const removed = new Set();
  const lane = () => points.flatMap((p, i) => {
    if (removed.has(i)) return [];
    const to = curves.get(i);
    return [to === undefined ? p : { ...p, to }];
  });
  for (const starts of occurrences.values()) {
    const first = starts[0], dir = edges[first]?.dir;
    if (!dir || starts.some(i => blocked.has(i) || removed.has(i))) continue;
    let n = 1;
    for (;;) {
      const edge = edges[first + n];
      if (edge?.dir !== dir) break;
      const key = edge.key;
      if (occurrences.get(key)?.length !== starts.length ||
          starts.some(i => blocked.has(i + n) || edges[i + n]?.key !== key)) break;
      n++;
    }
    // Prefer the longest admissible span, then the least drift.
    for (; n >= 2; n--) {
      for (const i of starts) for (let k = 1; k < n; k++) removed.add(i + k);
      let best, limit = 20;
      for (const to of ['LINE', 'LATE', 'EARLY']) {
        for (const i of starts) curves.set(i, to);
        const drift = Math.abs(error(lane()).ms);
        if (drift <= limit) { limit = drift; best = to; }
      }
      if (best) {
        for (const i of starts) curves.set(i, best);
        break;
      }
      for (const i of starts) {
        curves.delete(i);
        for (let k = 1; k < n; k++) removed.delete(i + k);
      }
    }
  }
  return lane();
}

/** @param {Point[]} pts */
function formatTempoField(pts) {
  const items = pts.map(p => `{bar: ${p.bar}, bpm: ${p.bpm}, to: ${JSON.stringify(p.to)}}`);
  const single = '  tempo: [' + items.join(', ') + '],';
  if (single.length <= 112) return single;
  const lines = [''];
  for (const item of items) {
    const at = lines.length - 1;
    if (lines[at] && 4 + lines[at].length + 2 + item.length + 1 <= 112) lines[at] += ', ' + item;
    else if (!lines[at]) lines[at] = item;
    else lines.push(item);
  }
  return '  tempo: [\n' + lines.map(l => '    ' + l + ',\n').join('') + '  ],';
}

/** @param {string} source @param {string} formatted */
function replaceTempoBlock(source, formatted) {
  const re = /(?:^  |(?<=, ))tempo:\s*\[[\s\S]*?\],/m;
  if (!re.test(source)) throw new Error('Could not locate tempo block in data');
  return source.replace(re, (m) => m.startsWith('  ') ? formatted : formatted.trimStart());
}

async function main() {
  const argv = process.argv.slice(2);
  const check = argv.includes('--check');
  const only = new Set(argv.filter(a => !a.startsWith('--')));

  const { boot } = await import('../../tests/headless.js');
  const H = boot();
  await H.ready;
  /**
   * @type {Window & Partial<{
   *   S88: Clock & {song: Song}, S88App: {splHost: object},
   *   S88C: {exec(id: string, args: object, options: {confirmed: boolean}): Promise<unknown>},
   *   S88Doc: {begin(): void, end(): void}, S88Schema: {validate(song: Song): string[]},
   *   S88Spl: {run(src: string, host: object): Promise<{ok: boolean, line?: number, error?: string}>}
   * }>}
   */
  const host = globalThis.window;
  const { S88: M, S88App: A, S88C: C, S88Doc: Doc, S88Schema: S, S88Spl: Spl } = host;
  if (!M || !A || !C || !Doc || !S || !Spl) throw Error('Incomplete headless score host');

  /** @type {{id: string, events: {seconds: number}}[]} */
  const rep = JSON.parse(fs.readFileSync(REP_PATH, 'utf8'));
  const repById = new Map(rep.map(e => [e.id, e]));
  /** @type {{id: string, length: string}[]} */
  const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
  const idxById = new Map(index.map(e => [e.id, e]));

  const files = fs.readdirSync(SCORES_DIR).filter(f => f.endsWith('.spl')).sort();
  let filesScanned = 0, filesChanged = 0, ptsBefore = 0, ptsAfter = 0, metaUpdated = 0;
  const stale = [], report = [];

  for (const f of files) {
    const id = f.slice(0, -4);
    if (only.size && !only.has(id)) continue;
    const filePath = path.join(SCORES_DIR, f);
    const src = fs.readFileSync(filePath, 'utf8');
    if (!/\btempo:\s*\[/m.test(src)) continue;
    filesScanned++;

    await C.exec('song.init', {}, { confirmed: true });
    H.frames(1);
    Doc.begin();
    let res;
    try { res = await Spl.run(src, A.splHost); } finally { Doc.end(); }
    assert.ok(res.ok, `${id} line ${res.line}: ${res.error}`);

    /** @type {Song} */
    const song = M.song;
    assert.deepEqual(S.validate(song), [], id);
    const beforePts = originalLane(id);
    const error = clockError(M, song, beforePts);
    const afterPts = smoothTempoPoints(beforePts, error);
    const worst = error(afterPts);
    assert.ok(Math.abs(worst.ms) <= 20, id);
    report.push({ id, ...worst, curves: afterPts.filter(p => p.to !== 'HOLD').length });
    ptsBefore += beforePts.length;
    ptsAfter += afterPts.length;

    const tempoChanged = JSON.stringify(song.tempo) !== JSON.stringify(afterPts);
    const repEntry = repById.get(id);
    const idxEntry = idxById.get(id);

    if (tempoChanged) {
      if (check) {
        stale.push(`${id}: tempo lane differs from fit of ${BASE} (${beforePts.length} -> ${afterPts.length} pts)`);
        continue;
      }
      const beforeOnsets = hashOf(heard(song));
      const beforeStrokes = strokesOf(song);
      const nextSrc = replaceTempoBlock(src, formatTempoField(afterPts));

      await C.exec('song.init', {}, { confirmed: true });
      H.frames(1);
      Doc.begin();
      let res2;
      try { res2 = await Spl.run(nextSrc, A.splHost); } finally { Doc.end(); }
      assert.ok(res2.ok, `${id} smoothed line ${res2.line}: ${res2.error}`);

      /** @type {Song} */
      const song2 = M.song;
      const bad = S.validate(song2);
      assert.equal(bad.length, 0, `${id} schema errors: ${bad[0]}`);
      assert.equal(hashOf(heard(song2)), beforeOnsets, `${id} heard hash changed`);
      assert.equal(strokesOf(song2), beforeStrokes, `${id} strokes hash changed`);

      fs.writeFileSync(filePath, nextSrc);
      filesChanged++;
    }
    const secs = Math.round(secondsOf(M, M.song) * 10) / 10;
    if (repEntry && (secs !== repEntry.events.seconds || idxEntry?.length !== clock(secs))) {
      if (check) stale.push(`${id}: expected ${secs} seconds (${clock(secs)})`);
      else {
        repEntry.events.seconds = secs;
        if (!idxEntry) throw Error(id + ': missing score index entry');
        idxEntry.length = clock(secs);
        metaUpdated++;
      }
    }
  }

  assert.equal(filesScanned, only.size || 120, 'Missing tempo lanes');
  console.log('score,step,drift_ms,curves');
  for (const r of report.sort((a, b) => Math.abs(b.ms) - Math.abs(a.ms)))
    console.log([r.id, r.step, r.ms.toFixed(4), r.curves].join(','));
  if (check) {
    if (stale.length) {
      for (const s of stale) console.log('FAIL:', s);
      process.exitCode = 1;
      return;
    }
    console.log(`OK: ${filesScanned} scores checked (${ptsBefore} tempo points), all smooth and valid`);
    return;
  }

  if (metaUpdated) {
    fs.writeFileSync(REP_PATH, '[\n' + rep.map(e => '  ' + spaced(e)).join(',\n') + '\n]\n');
    fs.writeFileSync(INDEX_PATH, JSON.stringify(index, null, 1) + '\n');
  }
  console.log(JSON.stringify({ filesScanned, filesChanged, ptsBefore, ptsAfter, metaUpdated }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
