// Unified repository typecheck gate (docs/TYPES.md).
// Checks kits, page (ui/), worklet, workers, tools, and tests under the full strict
// standard and enforces a shrinking per-file ledger (tools/types-ledger.json).
//   node tools/typecheck.mjs            check against ledger (fails on any regression)
//   node tools/typecheck.mjs --write    update tools/types-ledger.json from current counts
//   node tools/typecheck.mjs --summary  print error and `any` counts grouped by folder
import { baseline, checkOptions, escapes, newEscapes } from './type-policy.mjs';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEDGER_PATH = path.join(ROOT, 'tools/types-ledger.json');
const TSC_BIN = path.join(ROOT, 'node_modules/.bin/tsc');

const WORKER_FILES = new Set([
  'ui/sw.js',
  'site/retire.js',
  'ops/exe/moved/sw.js',
  'ui/alike-worker.js',
  'ui/doc-search-worker.js',
  'ui/export-worker.js',
  'ui/fit-worker.js',
  'ui/reference-meter-worker.js',
  'ui/sheets-worker.js',
  'ui/lib/glitch/worker.js',
]);

const WORKLET_FILES = new Set(['ui/worklet.js', 'ui/types/worklet.d.ts']);

const REFUSAL_TEST_RE = /^tests\/kits-consumer\.mts$/;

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
    || rel === 'ui/s88fit-drums.js'
    || rel === 'ui/vse88.js';
}

/** @param {string} rel @returns {'kits' | 'worklet' | 'workers' | 'ui' | 'tools' | 'tests' | 'kitJS' | 'web' | 'apps' | null} */
export function scopeOf(rel) {
  if (rel.startsWith('apps/')) return 'apps';
  if (rel.startsWith('site/') && !WORKER_FILES.has(rel)) return 'web';
  if (rel === 'tests/kits-consumer.mts' || rel.startsWith('types/')) return 'kits';
  if (rel === 'tests/kits-consumer-js.mjs') return 'kitJS';
  if (rel.startsWith('kits/')) return rel.endsWith('.mjs') ? 'kitJS' : 'kits';
  if (WORKLET_FILES.has(rel)) return 'worklet';
  if (WORKER_FILES.has(rel) || /^ui\/[^/]+-worker\.js$/.test(rel)) return 'workers';
  if (rel.startsWith('ui/') && !isExcludedUi(rel)) return 'ui';
  if (rel.startsWith('tools/')) return 'tools';
  if (rel.startsWith('tests/')) return 'tests';
  return null;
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
  const counts = { any: 0, nocheck: 0, ignore: 0, expectError: 0 };
  if (!/any|@ts-|\{\s*\*/.test(text)) return counts;
  for (const hit of escapes(rel, text)) {
    if (hit === 'any') counts.any++;
    if (hit === '@ts-nocheck') counts.nocheck++;
    if (hit === '@ts-ignore') counts.ignore++;
    if (hit === '@ts-expect-error' && !REFUSAL_TEST_RE.test(rel)) counts.expectError++;
  }
  return counts;
}

/**
 * Run one tsc invocation asynchronously and return its parsed per-file error counts.
 * @param {string} label
 * @param {string[]} args
 * @param {string} cwd
 * @returns {Promise<{ label: string, ok: boolean, files: Set<string>, ms: number, fatal: string, counts: Map<string, number>, samples: Map<string, string[]> }>}
 */
function runTsc(label, args, cwd = ROOT) {
  const t0 = Date.now();
  return new Promise(resolve => {
    /** @type {Set<string>} */
    const files = new Set();
    const child = spawn(TSC_BIN, [...args, '--pretty', 'false', '--listFiles'], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += String(chunk); });
    child.stderr.on('data', chunk => { stderr += String(chunk); });
    child.on('error', err => {
      resolve({ label, files, ok: false, ms: Date.now() - t0, fatal: err.message, counts: new Map(), samples: new Map() });
    });
    child.on('close', code => {
      const counts = new Map();
      const samples = new Map();
      const fatalLines = [];
      for (const line of stdout.split('\n')) {
        const fm = /^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/.exec(line);
        if (fm) {
          const rel = path.relative(cwd, path.resolve(cwd, fm[1] || '')).replace(/\\/g, '/');
          counts.set(rel, (counts.get(rel) || 0) + 1);
          const list = samples.get(rel) || [];
          if (list.length < 3) list.push(`L${fm[2]} ${fm[3]}: ${fm[4]}`);
          samples.set(rel, list);
        } else if (path.isAbsolute(line)) {
          files.add(path.relative(cwd, line.trim()).replaceAll('\\', '/'));
        } else if (/^error TS\d+:/.test(line)) {
          fatalLines.push(line);
        }
      }
      const fatal = fatalLines.length ? fatalLines.join('\n') : (
        code === null || (code !== 0 && !counts.size)
          ? stderr.trim() || 'Unexpected compiler exit ' + code : ''
      );
      resolve({ label, files, ok: code === 0, ms: Date.now() - t0, fatal, counts, samples });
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
  /** @type {FileEntry} */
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
  root = fs.realpathSync(root);
  const policy = baseline(root);
  const projects = new Map([
    ['kits', 'tsconfig.kits.json'], ['ui', 'tsconfig.all-ui.json'],
    ['worklet', 'tsconfig.worklet.json'], ['workers', 'tsconfig.workers.json'],
    ['tools', 'tsconfig.tools.json'], ['tests', 'tsconfig.tests.json'],
  ]);
  for (const name of ['web', 'apps']) {
    const config = 'tsconfig.' + name + '.json';
    if (fs.existsSync(path.join(root, config))) projects.set(name, config);
  }
  if (fs.existsSync(path.join(root, 'tsconfig.kits.impl.json'))) {
    projects.set('kitJS', 'tsconfig.kits.impl.json');
  }
  if (fs.existsSync(path.join(root, 'tsconfig.worklet.strict.json'))) {
    projects.set('worklet', 'tsconfig.worklet.strict.json');
  }
  const problems = [...projects.values()].flatMap(config => checkOptions(root, config));
  for (const config of ['tsconfig.kits.js.json', 'tsconfig.kits.bundler.json']) {
    if (fs.existsSync(path.join(root, config))) problems.push(...checkOptions(root, config));
  }
  const results = await Promise.all([...projects].map(([name, config]) =>
    runTsc(name, ['-p', config], root)));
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

  // Only exact generator outputs can use the static language bundle's declaration.
  // A modified copy fails --check and a new script still needs a checked project.
  /** @type {Set<string>} */
  const generated = new Set();
  if (projects.has('web')) {
    const names = execFileSync(process.execPath, ['tools/site-languages.mjs', '--check', '--list'],
      { cwd: root, encoding: 'utf8' });
    for (const name of names.trim().split('\n')) generated.add('site/lang/' + name);
  }
  const sources = new Set(policy.files.map(file =>
    generated.has(file) ? 'site/lang.d.ts' : file));
  for (const rel of sources) {
    if (isExcludedUi(rel)) continue;
    const scope = scopeOf(rel);
    const changed = !policy.changed || policy.changed.has(rel);
    // Pre-existing third-party sources and unowned scripts are outside the
    // migration. A new path (including a rename) must always have an owner.
    if (!scope && !changed) continue;
    const owner = scope && byScope.get(scope);
    const res = owner && owner.files.has(rel) ? owner
      : results.find(r => r.files.has(rel) && (rel.endsWith('.d.ts') || !scope));
    if (!res) {
      if (changed || (scope && /\.m?[jt]s$/.test(rel))) {
        problems.push(rel + ': outside the checked projects');
      }
      continue;
    }
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    if (rel.startsWith('kits/')) {
      for (const escape of escapes(rel, text)) {
        problems.push(rel + ': kit must have zero unchecked types: ' + escape.slice(0, 100));
      }
    } else if (changed && !rel.startsWith('types/')) {
      for (const escape of newEscapes(rel, policy.old(rel), text)) {
        if (escape.startsWith('@ts-')) continue;
        problems.push(rel + ': new unchecked type: ' + escape.slice(0, 100));
      }
    }
    current[rel] = { errors: res.counts.get(rel) || 0, ...scanSource(rel, text) };
    const sample = res.samples.get(rel);
    if (sample) samples.set(rel, sample);
  }
  const trackedFiles = Object.keys(current);
  // Declarations must agree in every compilation context. Only external
  // package declarations are outside our control.
  for (const result of results) {
    for (const [rel, count] of result.counts) {
      if (rel.split('/').includes('node_modules')) continue;
      if (result.label === 'kits' || /\.d\.[cm]?ts$/.test(rel)
          || rel.startsWith('kits/') || rel.startsWith('tsconfig')) {
        problems.push(rel + ': ' + count + ' errors in ' + result.label);
        samples.set(rel, result.samples.get(rel) || []);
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

  const saved = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
  if (saved.schemaVersion !== 1 || !saved.files || Array.isArray(saved.files)
      || typeof saved.files !== 'object') throw new Error('Invalid type ledger');
  /** @type {Record<string, FileEntry>} */
  const ledger = saved.files;
  const ceiling = policy.saved ? JSON.parse(policy.saved).files : {};
  const head = policy.head ? JSON.parse(policy.head).files : {};
  for (const [file, entry] of Object.entries(ledger)) {
    const allowed = ['errors', 'any', 'nocheck', 'ignore', 'expectError'];
    if (!Object.hasOwn(ceiling, file) || !Object.hasOwn(head, file) || !entry
        || !Number.isInteger(entry.errors) || !Number.isInteger(entry.any)
        || Object.entries(entry).some(([k,v]) =>
          !allowed.includes(k) || !Number.isSafeInteger(v) || v < 0)) {
      problems.push(file + ': invalid or added ledger entry');
    }
  }
  const { failures, improved, cleared } = evaluateLedger(current, ledger);
  failures.push(...problems, ...evaluateLedger(ledger, ceiling).failures);
  if (policy.head !== policy.saved) failures.push(...evaluateLedger(ledger, head).failures);
  const secs = ((Date.now() - t0) / 1000).toFixed(2);
  const atStandard = Object.values(current).filter(e => !compactEntry(e)).length;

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

  if (write) {
    /** @type {Record<string, FileEntry>} */
    const nextLedger = {};
    for (const [file, e] of Object.entries(current).sort(([a], [b]) => a.localeCompare(b))) {
      if (file.startsWith('kits/')) continue;
      const c = compactEntry(e);
      if (c) nextLedger[file] = c;
    }
    const payload = { schemaVersion: 1, files: nextLedger };
    fs.writeFileSync(ledgerPath, JSON.stringify(payload, null, 2) + '\n');
    console.log('types ledger tightened:', Object.keys(nextLedger).length, 'files');
    return { ok: true, exitCode: 0 };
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
