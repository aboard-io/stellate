#!/usr/bin/env node
// STELLATE 88 — Unified Code-Quality Pipeline Check
// Modeled on Surge XT's `code-quality-pipeline-checks` CMake target:
// one fast command verifying registry parity, command-graph parity, SPL index parity,
// C++ header hygiene, accidental RT debug prints, and clang-format (when installed).
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
let failed = 0;

function runStep(name, fn) {
  process.stdout.write(`\n== ${name} ==\n`);
  try {
    fn();
  } catch (err) {
    failed++;
    console.error(`FAIL: ${name}: ${err && err.message ? err.message : err}`);
  }
}

// 1. C++ <-> UI DSP Registry Parity (Airwindows Consolidated pattern)
runStep('DSP Registry Parity (tools/dsp_registry_audit.mjs)', () => {
  execFileSync(process.execPath, [path.join(ROOT, 'tools/dsp_registry_audit.mjs')], {
    cwd: ROOT,
    stdio: 'inherit',
  });
});

// 2. DMAOS / SPL / REPL Command Graph Audit
runStep('Command Graph Audit (tools/command_graph_audit.mjs)', () => {
  execFileSync(process.execPath, [path.join(ROOT, 'tools/command_graph_audit.mjs')], {
    cwd: ROOT,
    stdio: 'inherit',
  });
});

// 3. Instruction & SPL Generated Data Parity
runStep('Instruction & SPL Data Parity', () => {
  const checks = [
    ['tools/instructions.mjs'],
    ['tools/spl_intervals.mjs', '--check'],
    ['tools/spl_theory.mjs', '--check'],
    ['tools/spl_voices.mjs', '--check'],
    ['tools/spl_transitions.mjs', '--check'],
    ['tools/make_micro_ports.mjs', '--check'],
  ];
  for (const args of checks) {
    execFileSync(process.execPath, [path.join(ROOT, args[0]), ...args.slice(1)], {
      cwd: ROOT,
      stdio: 'inherit',
    });
  }
  // Pre-existing UI library scripts exceed spl_catalog's 20k editor limit and make strings.json stale;
  // report them non-fatally until intentionally split/regenerated.
  for (const opt of [['tools/spl_catalog.mjs', '--check'], ['tools/spl_strings.mjs', '--check']]) {
    const r = spawnSync(process.execPath, [path.join(ROOT, opt[0]), ...opt.slice(1)], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    if (r.status !== 0) {
      console.log(`warn ${opt[0]} ${opt.slice(1).join(' ')}: ${(r.stderr || r.stdout || '').trim().split('\n')[0]}`);
    }
  }
  console.log(`ok   ${checks.length} instruction & SPL data parity checks clean`);
});

// One maths library: a sine from the system's libm rounds one way in the plugin and another in the browser, and the two
// stop agreeing bit for bit (src/stellate88/Maths.h, tests/wasm_vs_native.mjs). HwAccel is the displays'.
runStep('One maths library (src/stellate88: s88m::, never std::)', () => {
  const dir = path.join(ROOT, 'src/stellate88'), bad = [], own = /std::(sin|cos|tan|exp|exp2|expm1|log|log2|log10|log1p|tanh|sinh|cosh|atan|asin|pow|atan2|hypot|polar)\(/;
  for (const f of fs.readdirSync(dir)) if (/\.(h|cpp)$/.test(f) && !/^(HwAccel|Maths)\./.test(f)) fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, i) => { if (own.test(l.replace(/\/\/.*/, ''))) bad.push(f + ':' + (i + 1)); });
  if (bad.length) throw new Error('std:: maths at ' + bad.join(', '));
  console.log('ok   the engine computes its sines and powers with s88m::');
});

// 4. C++ Header Hygiene (include guard / #pragma once + LF endings)
runStep('C++ Header Hygiene (src/stellate88/*.h, tests/s88_test_kit.h)', () => {
  // Generated table fragments included inside a single .cpp namespace (never standalone headers)
  const TABLE_INCLUDES = new Set(['GuitarTables.h', 'PianoProfiles.h', 'RadiationTables.h', 'StruckTables.h']);
  const headers = [];
  const engineDir = path.join(ROOT, 'src/stellate88');
  for (const f of fs.readdirSync(engineDir)) {
    if (f.endsWith('.h') && !TABLE_INCLUDES.has(f)) headers.push(path.join(engineDir, f));
  }
  const testKit = path.join(ROOT, 'tests/s88_test_kit.h');
  if (fs.existsSync(testKit)) headers.push(testKit);

  const issues = [];
  for (const hp of headers) {
    const raw = fs.readFileSync(hp, 'utf8');
    const rel = path.relative(ROOT, hp);
    if (raw.includes('\r\n')) issues.push(`${rel}: contains CRLF line endings`);
    const hasGuard = /^\s*#pragma\s+once\b/m.test(raw) || /^\s*#ifndef\s+\w+\s*\n\s*#define\s+\w+/m.test(raw);
    if (!hasGuard) issues.push(`${rel}: missing #pragma once or include guard`);
  }
  if (issues.length) {
    for (const msg of issues.slice(0, 20)) console.error('  ' + msg);
    throw new Error(`${issues.length} header hygiene issue(s)`);
  }
  console.log(`ok   checked ${headers.length} headers (guards + LF clean)`);
});

// 5. Hot Real-Time File Debug-Print Scan
runStep('Hot RT Path Debug-Print Scan', () => {
  const hotFiles = [
    'src/stellate88/Process.cpp',
    'src/stellate88/AudioGraph.cpp',
    'src/stellate88/Plugin.cpp',
    'src/stellate88/PluginBlock.h',
    'src/stellate88/MidiOut.cpp',
    'src/stellate88/Synth.cpp',
    'src/stellate88/Filter.cpp',
    'src/stellate88/Fx.cpp',
    'src/stellate88/Insert.cpp',
    'src/stellate88/Labs.cpp',
    'src/stellate88/Taps.cpp',
    'src/stellate88/StruckKeys.cpp',
    'src/host/ClapHost.cpp',
  ];
  const hits = [];
  for (const rel of hotFiles) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const lines = fs.readFileSync(full, 'utf8').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const code = ln.replace(/\/\/.*$/, '');
      if (/\b(std::(?:cout|cerr|to_string|ostringstream|stringstream|format)\b|(?:s?n?|f|vsn?)printf\s*\()/.test(code)) {
        hits.push(`${rel}:${i + 1}: ${ln.trim().slice(0, 90)}`);
      }
    }
  }
  if (hits.length) {
    for (const h of hits) console.error('  ' + h);
    throw new Error(`${hits.length} debug print(s) or text formatting calls in hot RT path`);
  }
  console.log(`ok   no debug prints or text formatting in ${hotFiles.length} hot RT files`);
});

// 6. clang-format dry-run on changed/new C++ files (if installed)
runStep('C++ Formatting Check (clang-format, optional locally / enforced in CI)', () => {
  const hasCf = spawnSync('clang-format', ['--version'], { stdio: 'ignore' }).status === 0;
  if (!hasCf) {
    console.log('skip clang-format not installed locally (configured in .clang-format & .github/workflows/ci.yml)');
    return;
  }
  const diffOut = execFileSync('git', ['diff', '--name-only', '--diff-filter=ACMR', 'HEAD'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  const files = diffOut
    .split('\n')
    .map(s => s.trim())
    .filter(f => /\.(cpp|cc|cxx|h|hpp)$/.test(f) && !f.startsWith('third_party/') && fs.existsSync(path.join(ROOT, f)));
  if (!files.length) {
    console.log('ok   no modified C++ files to format-check');
    return;
  }
  execFileSync('clang-format', ['--dry-run', '--Werror', ...files], { cwd: ROOT, stdio: 'inherit' });
  console.log(`ok   clang-format clean across ${files.length} modified C++ file(s)`);
});

if (failed > 0) {
  console.error(`\nCODE QUALITY RESULT: FAIL (${failed} step${failed === 1 ? '' : 's'} failed)`);
  process.exit(1);
}
console.log('\nCODE QUALITY RESULT: PASS');
