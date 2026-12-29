// Unified repository typecheck gate (docs/TYPES.md).
// Checks kits, page (ui/), worklet, workers, tools, and tests under the full strict
// standard and enforces a shrinking per-file ledger (tools/types-ledger.json).
//   node tools/typecheck.mjs            check against ledger (fails on any regression)
//   node tools/typecheck.mjs --write    update tools/types-ledger.json from current counts
//   node tools/typecheck.mjs --summary  print error and `any` counts grouped by folder
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEDGER_PATH = path.join(ROOT, 'tools/types-ledger.json');
const TSC_BIN = path.join(ROOT, 'node_modules/.bin/tsc');

const WORKER_FILES = new Set([
  'ui/sw.js',
  'ui/alike-worker.js',
  'ui/doc-search-worker.js',
  'ui/export-worker.js',
  'ui/fit-worker.js',
  'ui/reference-meter-worker.js',
  'ui/sheets-worker.js',
  'ui/lib/glitch/worker.js',
]);

const WORKLET_FILES = new Set(['ui/worklet.js', 'ui/types/worklet.d.ts']);

const SKIP_DIRS = new Set([
  'node_modules', '.git', 'build', 'dist', 'vendor', 'docs', 'excalibur', 'rapier',
]);

const REFUSAL_TEST_RE = /^tests\/(?:kits-consumer|kits-refusal|.*refusal.*)\.m?ts$/;

/** @param {string} rel @returns {boolean} */
function isExcludedUi(rel) {
  return rel.startsWith('ui/vendor/')
    || rel.startsWith('ui/docs/')
    || rel.startsWith('ui/lib/atlas/')
    || rel.startsWith('ui/lib/command-graph/')
    || rel.startsWith('ui/lib/excalibur/')
    || rel.startsWith('ui/lib/rapier/')
    || rel === 'ui/os/core/command-graph.js'
    || rel === 'ui/s88engine.js'
    || rel === 'ui/s88fit.js'
    || rel === 'ui/vse88.js';
}

/** @param {string} rel @returns {'kits' | 'worklet' | 'workers' | 'ui' | 'tools' | 'tests' | null} */
export function scopeOf(rel) {
  if (rel.startsWith('kits/')) return 'kits';
  if (WORKLET_FILES.has(rel)) return 'worklet';
  if (WORKER_FILES.has(rel)) return 'workers';
  if (rel.startsWith('ui/') && !isExcludedUi(rel)) return 'ui';
  if (rel.startsWith('tools/')) return 'tools';
  if (rel.startsWith('tests/')) return 'tests';
  return null;
}

/** @param {string} dir @param {string} root @param {string[]} out @returns {string[]} */
function walkFiles(dir, root, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue;
      const relDir = path.relative(root, full).replace(/\\/g, '/') + '/';
      if (relDir.startsWith('ui/lib/atlas/') || relDir.startsWith('ui/lib/command-graph/')) continue;
      walkFiles(full, root, out);
    } else if (/\.(?:js|mjs|ts|mts)$/.test(ent.name)) {
      const rel = path.relative(root, full).replace(/\\/g, '/');
      if (scopeOf(rel)) out.push(rel);
    }
  }
  return out;
}

/**
 * Count `any` annotations and suppression directives in a JS/TS/d.ts file.
 * In `.js`/`.mjs`, counts `any` only inside JSDoc type expressions (`@type`, `@param`, etc.)
 * so prose comments do not produce false positives.
 * @param {string} rel
 * @param {string} text
 * @returns {{ any: number, nocheck: number, ignore: number, expectError: number }}
 */
export function scanSource(rel, text) {
  let any = 0;
  let nocheck = 0;
  let ignore = 0;
  let expectError = 0;
  const isTs = /\.m?ts$/.test(rel);
  const allowExpectError = REFUSAL_TEST_RE.test(rel);

  // Match comment directives only inside real comments (line or block), never inside string literals.
  const commentRe = /\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;
  const anyTypeRe = /(?:^|[\s:({<,|&\[])any(?=$|[\s)}>.,|&\[\]?])/g;
  const jsdocTagRe = /@(?:type|param|returns?|typedef|template|extends|implements|satisfies|callback|prop(?:erty)?)\s*\{([^}]*)\}/g;

  for (const m of text.matchAll(commentRe)) {
    const c = m[0];
    if (/@ts-nocheck\b/.test(c)) nocheck++;
    if (/@ts-ignore\b/.test(c)) ignore++;
    if (!allowExpectError && /@ts-expect-error\b/.test(c)) expectError++;
    if (!isTs && c.startsWith('/**')) {
      for (const tag of c.matchAll(jsdocTagRe)) {
        const expr = tag[1] || '';
        const hits = expr.match(anyTypeRe);
        if (hits) any += hits.length;
      }
    }
  }

  if (isTs) {
    // Strip comments and strings, then count `any` type tokens in TS/d.ts code.
    const code = text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g, ' ');
    const hits = code.match(/(?<=[:<{,|&(\[\s])any\b(?![\w$:])|\bany\[\]/g);
    if (hits) any += hits.length;
  }

  return { any, nocheck, ignore, expectError };
}

/**
 * Run one tsc invocation asynchronously and return its parsed per-file error counts.
 * @param {string} label
 * @param {string[]} args
 * @param {string} cwd
 * @returns {Promise<{ label: string, ok: boolean, ms: number, fatal: string, counts: Map<string, number>, samples: Map<string, string[]> }>}
 */
function runTsc(label, args, cwd = ROOT) {
  const t0 = Date.now();
  return new Promise(resolve => {
    const child = spawn(TSC_BIN, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += String(chunk); });
    child.stderr.on('data', chunk => { stderr += String(chunk); });
    child.on('error', err => {
      resolve({ label, ok: false, ms: Date.now() - t0, fatal: err.message, counts: new Map(), samples: new Map() });
    });
    child.on('close', code => {
      const counts = new Map();
      const samples = new Map();
      const fatalLines = [];
      for (const line of stdout.split('\n')) {
        const fm = /^(\S+?)\((\d+),\d+\): error (TS\d+): (.*)$/.exec(line);
        if (fm) {
          const rel = path.relative(cwd, path.resolve(cwd, fm[1] || '')).replace(/\\/g, '/');
          counts.set(rel, (counts.get(rel) || 0) + 1);
          const list = samples.get(rel) || [];
          if (list.length < 3) list.push(`L${fm[2]} ${fm[3]}: ${fm[4]}`);
          samples.set(rel, list);
        } else if (/^error TS\d+:/.test(line)) {
          fatalLines.push(line);
        }
      }
      const fatal = fatalLines.length ? fatalLines.join('\n') : (code !== 0 && counts.size === 0 ? (stderr || stdout).trim() : '');
      resolve({ label, ok: code === 0, ms: Date.now() - t0, fatal, counts, samples });
    });
  });
}

/**
 * Compare current per-file metrics against a saved ledger.
 * Pure function exported for direct unit testing.
 * @typedef {{ errors: number, any: number, nocheck?: number, ignore?: number, expectError?: number }} FileEntry
 * @param {Record<string, FileEntry>} current
 * @param {Record<string, FileEntry>} ledger
 * @returns {{ failures: string[], improved: string[], cleared: string[] }}
 */
export function evaluateLedger(current, ledger) {
  const failures = [];
  const improved = [];
  const cleared = [];
  const fields = /** @type {const} */ (['errors', 'any', 'nocheck', 'ignore', 'expectError']);

  for (const [file, now] of Object.entries(current).sort(([a], [b]) => a.localeCompare(b))) {
    const base = ledger[file];
    const isKit = file.startsWith('kits/');
    if (isKit) {
      const nonzero = fields.filter(f => (now[f] || 0) > 0).map(f => `${f}=${now[f]}`);
      if (nonzero.length) failures.push(`${file} (kits must be at the standard): ${nonzero.join(', ')}`);
      continue;
    }
    if (!base) {
      const nonzero = fields.filter(f => (now[f] || 0) > 0).map(f => `${f}=${now[f]}`);
      if (nonzero.length) failures.push(`${file} (new or standard file must have 0): ${nonzero.join(', ')}`);
      continue;
    }
    let regressed = false;
    let better = false;
    for (const f of fields) {
      const nv = now[f] || 0;
      const bv = base[f] || 0;
      if (nv > bv) {
        failures.push(`${file}: ${f} increased ${bv} -> ${nv}`);
        regressed = true;
      } else if (nv < bv) {
        better = true;
      }
    }
    const allZero = fields.every(f => (now[f] || 0) === 0);
    if (!regressed && allZero) cleared.push(file);
    else if (!regressed && better) improved.push(file);
  }
  for (const file of Object.keys(ledger).sort()) {
    if (!Object.hasOwn(current, file)) cleared.push(file);
  }
  return { failures, improved, cleared };
}

/** @param {FileEntry} e @returns {FileEntry | null} */
function compactEntry(e) {
  const out = { errors: e.errors, any: e.any };
  if (e.nocheck) out.nocheck = e.nocheck;
  if (e.ignore) out.ignore = e.ignore;
  if (e.expectError) out.expectError = e.expectError;
  if (!out.errors && !out.any && !out.nocheck && !out.ignore && !out.expectError) return null;
  return out;
}

/** @param {string} file @returns {string} */
function folderOf(file) {
  const parts = file.split('/');
  if (parts[0] === 'ui' && parts.length >= 3) {
    if (parts[1] === 'kit' && parts[2] === 'classics') return 'ui/kit/classics';
    if (parts[1] === 'room' && parts[2] === 'hud') return 'ui/room/hud';
    if (parts[1] === 'os' && parts.length >= 4) return `ui/os/${parts[2]}`;
    return `${parts[0]}/${parts[1]}`;
  }
  return parts[0] || '.';
}

export async function runTypecheck({ root = ROOT, ledgerPath = LEDGER_PATH, write = false, summary = false } = {}) {
  if (!fs.existsSync(TSC_BIN)) {
    throw new Error('TypeScript compiler not found at node_modules/.bin/tsc (run npm ci)');
  }
  const t0 = Date.now();
  const workletFlags = [
    '-p', 'tsconfig.worklet.json',
    '--noUncheckedIndexedAccess',
    '--exactOptionalPropertyTypes',
    '--noImplicitReturns',
    '--noFallthroughCasesInSwitch',
    '--noUnusedLocals',
    '--noUnusedParameters',
    '--useUnknownInCatchVariables',
    '--skipLibCheck', 'false',
  ];
  const jobs = [
    runTsc('kits', ['-p', 'tsconfig.kits.json'], root),
    runTsc('ui', ['-p', 'tsconfig.all-ui.json'], root),
    runTsc('worklet', workletFlags, root),
    runTsc('workers', ['-p', 'tsconfig.workers.json'], root),
    runTsc('tools', ['-p', 'tsconfig.tools.json'], root),
    runTsc('tests', ['-p', 'tsconfig.tests.json'], root),
  ];

  const trackedFiles = [
    ...walkFiles(path.join(root, 'kits'), root),
    ...walkFiles(path.join(root, 'ui'), root),
    ...walkFiles(path.join(root, 'tools'), root),
    ...walkFiles(path.join(root, 'tests'), root),
  ].sort();

  const results = await Promise.all(jobs);
  const fatals = results.filter(r => r.fatal);
  if (fatals.length) {
    for (const f of fatals) console.error(`typecheck [${f.label}] failed to run:\n${f.fatal}`);
    return { ok: false, exitCode: 1 };
  }

  /** @type {Record<string, FileEntry>} */
  const current = {};
  /** @type {Map<string, string[]>} */
  const samples = new Map();
  const byScope = new Map(results.map(r => [r.label, r]));

  for (const rel of trackedFiles) {
    const scope = scopeOf(rel);
    const res = scope ? byScope.get(scope) : undefined;
    const errors = res?.counts.get(rel) || 0;
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    const scanned = scanSource(rel, text);
    current[rel] = { errors, ...scanned };
    const s = res?.samples.get(rel);
    if (s) samples.set(rel, s);
  }

  // Also catch any tsc errors reported on files outside trackedFiles (e.g. kits consumer tests).
  for (const r of results) {
    for (const [rel, count] of r.counts) {
      if (r.label === 'kits' && !Object.hasOwn(current, rel)) {
        current[rel] = { errors: count, any: 0, nocheck: 0, ignore: 0, expectError: 0 };
        const s = r.samples.get(rel);
        if (s) samples.set(rel, s);
      }
    }
  }

  if (summary) {
    /** @type {Map<string, { files: number, clean: number, errors: number, any: number, nocheck: number }>} */
    const groups = new Map();
    for (const [file, e] of Object.entries(current)) {
      const g = folderOf(file);
      const row = groups.get(g) || { files: 0, clean: 0, errors: 0, any: 0, nocheck: 0 };
      row.files++;
      if (!e.errors && !e.any && !e.nocheck && !e.ignore && !e.expectError) row.clean++;
      row.errors += e.errors;
      row.any += e.any;
      row.nocheck += e.nocheck || 0;
      groups.set(g, row);
    }
    console.log('FOLDER                  FILES   CLEAN    ERRORS     ANY  NOCHECK');
    console.log('----------------------  -----   -----   -------   -----  -------');
    for (const [g, r] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      console.log(
        `${g.padEnd(22)}  ${String(r.files).padStart(5)}   ${String(r.clean).padStart(5)}   ${String(r.errors).padStart(7)}   ${String(r.any).padStart(5)}  ${String(r.nocheck).padStart(7)}`
      );
    }
  }

  if (write) {
    /** @type {Record<string, FileEntry>} */
    const nextLedger = {};
    for (const [file, e] of Object.entries(current).sort(([a], [b]) => a.localeCompare(b))) {
      if (file.startsWith('kits/')) continue;
      const c = compactEntry(e);
      if (c) nextLedger[file] = c;
    }
    const totals = Object.values(nextLedger).reduce(
      (acc, e) => ({
        files: acc.files + 1,
        errors: acc.errors + e.errors,
        any: acc.any + e.any,
        nocheck: acc.nocheck + (e.nocheck || 0),
        ignore: acc.ignore + (e.ignore || 0),
      }),
      { files: 0, errors: 0, any: 0, nocheck: 0, ignore: 0 },
    );
    const payload = { schemaVersion: 1, files: nextLedger };
    fs.writeFileSync(ledgerPath, JSON.stringify(payload, null, 2) + '\n');
    console.log(
      `types ledger written (${((Date.now() - t0) / 1000).toFixed(2)}s): `
      + `${trackedFiles.length - totals.files} at standard, ${totals.files} in ledger `
      + `(${totals.errors} errors, ${totals.any} any, ${totals.nocheck} @ts-nocheck)`
    );
    return { ok: true, exitCode: 0 };
  }

  if (!fs.existsSync(ledgerPath)) {
    console.error(`Missing ${path.relative(root, ledgerPath)}. Run: node tools/typecheck.mjs --write`);
    return { ok: false, exitCode: 1 };
  }
  const saved = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
  const ledger = /** @type {Record<string, FileEntry>} */ (saved.files || {});
  const { failures, improved, cleared } = evaluateLedger(current, ledger);
  const secs = ((Date.now() - t0) / 1000).toFixed(2);
  const atStandard = trackedFiles.filter(f => !compactEntry(current[f])).length;

  if (failures.length) {
    console.error(`typecheck failed (${failures.length} regression${failures.length === 1 ? '' : 's'}, ${secs}s):`);
    for (const msg of failures.slice(0, 40)) {
      const file = msg.split(/[: ]/)[0] || '';
      console.error('  - ' + msg);
      const s = samples.get(file);
      if (s) for (const line of s) console.error('      ' + line);
    }
    if (failures.length > 40) console.error(`  ... and ${failures.length - 40} more`);
    return { ok: false, exitCode: 1, failures };
  }

  const notes = [];
  if (cleared.length) notes.push(`${cleared.length} reached standard`);
  if (improved.length) notes.push(`${improved.length} improved`);
  const tail = notes.length ? ` (${notes.join(', ')} — run node tools/typecheck.mjs --write to tighten ledger)` : '';
  console.log(
    `typecheck: ok (${secs}s; ${atStandard}/${trackedFiles.length} files at standard, ${Object.keys(ledger).length} in ledger)${tail}`
  );
  return { ok: true, exitCode: 0 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const write = process.argv.includes('--write');
  const summary = process.argv.includes('--summary');
  const res = await runTypecheck({ write, summary });
  process.exitCode = res.exitCode;
}
