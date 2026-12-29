#!/usr/bin/env node
// Smooth jagged stepped-HOLD tempo lanes in ui/spl/scores/*.spl into continuous LINE/EARLY/LATE curves
// matching src/stellate88/Tempo.cpp while preserving abrupt HOLD shifts and note/play invariants.
//   node tools/scores/smooth-tempo.mjs [ID ...]
//   node tools/scores/smooth-tempo.mjs --check [ID ...]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { hashOf, heard, secondsOf, strokesOf } from '../import_midi.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCORES_DIR = path.join(ROOT, 'ui/spl/scores');
const INDEX_PATH = path.join(SCORES_DIR, 'index.json');
const REP_PATH = path.join(ROOT, 'tools/repertoire.json');

const r2 = x => Math.round(x * 100) / 100;
const r3 = x => Math.round(x * 1000) / 1000;
const clock = s => Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
const spaced = v => Array.isArray(v) ? '[' + v.map(spaced).join(', ') + ']'
  : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + spaced(x)).join(', ') + '}'
  : JSON.stringify(v);

/** Exact curve formulas from src/stellate88/Tempo.cpp TempoMap::tempoIn. */
export function evalTempoCurve(b0, b1, to, x) {
  if (to === 'HOLD') return b0;
  if (to === 'LATE') return b0 + (b1 - b0) * x * x;
  if (to === 'EARLY') return b0 + (b1 - b0) * x * (2 - x);
  return b0 + (b1 - b0) * x;
}

function stepDir(a, b) {
  if (a.to !== 'HOLD') return 0;
  const dt = b.bar - a.bar;
  if (dt < 0.05 || dt > 1.5) return 0;
  if (b.bpm === a.bpm) return 0;
  const rel = Math.abs(b.bpm - a.bpm) / Math.max(1e-9, a.bpm);
  if (rel > 0.25) return 0;
  return b.bpm > a.bpm ? 1 : -1;
}

function fitRun(run, bpmMin, bpmMax) {
  const n = run.length;
  const clampBpm = b => r2(Math.max(bpmMin, Math.min(bpmMax, b)));
  const fitSeg = (i, j) => {
    const a = run[i], b = run[j], span = b.bar - a.bar;
    let bestTo = 'LINE', bestErr = Infinity;
    for (const to of ['LINE', 'EARLY', 'LATE']) {
      let err = 0;
      for (let k = i + 1; k < j; k++) {
        const x = (run[k].bar - a.bar) / span;
        err = Math.max(err, Math.abs(evalTempoCurve(a.bpm, b.bpm, to, x) - run[k].bpm));
      }
      if (err < bestErr) { bestErr = err; bestTo = to; }
    }
    return { to: bestTo, err: bestErr };
  };

  const endTo = run[n - 1].to || 'HOLD';
  const tol = Math.max(2.5, 0.05 * Math.max(...run.map(p => p.bpm)));
  const whole = fitSeg(0, n - 1);
  if (whole.err <= tol) {
    return [
      { bar: r3(run[0].bar), bpm: clampBpm(run[0].bpm), to: whole.to },
      { bar: r3(run[n - 1].bar), bpm: clampBpm(run[n - 1].bpm), to: endTo },
    ];
  }

  const dp = Array(n).fill(null);
  dp[0] = { count: 0, maxErr: 0, prev: -1, to: 'HOLD' };
  for (let j = 1; j < n; j++) {
    for (let i = 0; i < j; i++) {
      const { to, err } = j === i + 1 ? { to: 'LINE', err: 0 } : fitSeg(i, j);
      if (err > tol && j > i + 1) continue;
      const candCount = dp[i].count + 1;
      const candErr = Math.max(dp[i].maxErr, err);
      if (!dp[j] || candCount < dp[j].count || (candCount === dp[j].count && candErr < dp[j].maxErr)) {
        dp[j] = { count: candCount, maxErr: candErr, prev: i, to };
      }
    }
  }

  const chain = [];
  for (let cur = n - 1; cur >= 0; cur = dp[cur].prev) chain.push(cur);
  chain.reverse();
  return chain.map((idx, k) => ({
    bar: r3(run[idx].bar),
    bpm: clampBpm(run[idx].bpm),
    to: k + 1 < chain.length ? dp[chain[k + 1]].to : endTo,
  }));
}

/** Smooth dense stepped monotonic HOLD ramps in a song's tempo points. */
export function smoothTempoPoints(pts, bpmMin = 1, bpmMax = 1000) {
  if (!Array.isArray(pts) || pts.length < 2) return pts;
  const norm = pts
    .map((p, idx) => ({
      bar: r3(p.bar),
      bpm: r2(Math.max(bpmMin, Math.min(bpmMax, p.bpm))),
      to: p.to || 'HOLD',
      _idx: idx,
    }))
    .sort((a, b) => a.bar - b.bar || a._idx - b._idx)
    .map(({ _idx, ...p }) => p);
  if (norm.length < 3) return norm;
  const out = [];
  let i = 0;
  while (i < norm.length) {
    const dir = i + 1 < norm.length ? stepDir(norm[i], norm[i + 1]) : 0;
    if (!dir) {
      out.push({ ...norm[i], to: norm[i].to === 'HOLD' ? 'HOLD' : norm[i].to });
      i++;
      continue;
    }
    let j = i + 1;
    while (j + 1 < norm.length && stepDir(norm[j], norm[j + 1]) === dir) j++;

    // Trim plateau gaps at the edges of a dense run
    let start = i, end = j;
    if (end - start + 1 >= 3) {
      const dt0 = norm[start + 1].bar - norm[start].bar;
      const dt1 = norm[start + 2].bar - norm[start + 1].bar;
      if (dt0 >= 0.75 && dt0 > 2.5 * dt1) {
        out.push({ ...norm[start], to: 'HOLD' });
        start++;
      }
    }
    if (end - start + 1 >= 3) {
      const dtLast = norm[end].bar - norm[end - 1].bar;
      const dtPrev = norm[end - 1].bar - norm[end - 2].bar;
      if (dtLast >= 0.75 && dtLast > 2.5 * dtPrev) {
        end--;
      }
    }

    if (end - start + 1 >= 3) {
      out.push(...fitRun(norm.slice(start, end + 1), bpmMin, bpmMax));
      i = end + 1;
    } else {
      out.push({ ...norm[start] });
      i = start + 1;
    }
  }
  return out;
}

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

function replaceTempoBlock(source, formatted) {
  const re = /(?:^  |(?<=, ))tempo:\s*\[[\s\S]*?\],/m;
  if (!re.test(source)) throw new Error('Could not locate tempo block in data');
  return source.replace(re, (m) => m.startsWith('  ') ? formatted : formatted.trimStart());
}

async function main() {
  const argv = process.argv.slice(2);
  const check = argv.includes('--check');
  const only = new Set(argv.filter(a => !a.startsWith('--')));

  const H = createRequire(import.meta.url)('../../tests/headless.js').boot();
  await H.ready;
  const { S88: M, S88App: A, S88C: C, S88Doc: Doc, S88Schema: S, S88Spl: Spl } = globalThis.window;

  const rep = JSON.parse(fs.readFileSync(REP_PATH, 'utf8'));
  const repById = new Map(rep.map(e => [e.id, e]));
  const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
  const idxById = new Map(index.map(e => [e.id, e]));

  const files = fs.readdirSync(SCORES_DIR).filter(f => f.endsWith('.spl')).sort();
  let filesScanned = 0, filesChanged = 0, ptsBefore = 0, ptsAfter = 0, metaUpdated = 0;
  const stale = [];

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

    const song = M.song;
    const beforePts = song.tempo || [];
    const nonMonotonic = beforePts.some((p, k) => k > 0 && p.bar < beforePts[k - 1].bar);
    if (check && nonMonotonic) {
      stale.push(`${id}: tempo lane has non-monotonic bar order`);
    }
    const afterPts = smoothTempoPoints(beforePts, M.BPM_MIN, M.BPM_MAX);
    ptsBefore += beforePts.length;
    ptsAfter += afterPts.length;

    const tempoChanged = JSON.stringify(beforePts) !== JSON.stringify(afterPts);
    const repEntry = repById.get(id);
    const idxEntry = idxById.get(id);

    if (tempoChanged) {
      if (check) {
        stale.push(`${id}: tempo lane not smoothed (${beforePts.length} -> ${afterPts.length} pts)`);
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

      const song2 = M.song;
      const bad = S.validate(song2);
      assert.equal(bad.length, 0, `${id} schema errors: ${bad[0]}`);
      assert.equal(hashOf(heard(song2)), beforeOnsets, `${id} heard hash changed`);
      assert.equal(strokesOf(song2), beforeStrokes, `${id} strokes hash changed`);

      fs.writeFileSync(filePath, nextSrc);
      filesChanged++;

      const secs = Math.round(secondsOf(M, song2) * 10) / 10;
      if (repEntry && Math.abs(secs - repEntry.events.seconds) >= 0.05) {
        repEntry.events.seconds = secs;
        if (idxEntry) idxEntry.length = clock(secs);
        metaUpdated++;
      }
    } else if (repEntry) {
      const secs = Math.round(secondsOf(M, song) * 10) / 10;
      if (Math.abs(secondsOf(M, song) - repEntry.events.seconds) >= 0.1) {
        if (check) {
          stale.push(`${id}: repertoire seconds ${repEntry.events.seconds} differs from ${secs}`);
        } else {
          repEntry.events.seconds = secs;
          if (idxEntry) idxEntry.length = clock(secs);
          metaUpdated++;
        }
      }
    }
  }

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
