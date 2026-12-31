#!/usr/bin/env node
// STELLATE 88 Unified SPL CLI (`npm run spl -- <cmd> ...`)
// Subcommands:
//   run <file.spl> [--json]                  Execute an SPL script against ui/spl/libraries/
//   check <file.spl...> [--json]             Parse, type-check, and compile effects
//   fmt <file.spl...> [--write | --check]    One spelling (tools/spl-one.mjs), laid out one way (ui/os/core/spl-fmt.js)
//   lint [file-or-dir...] [--json]           What is wrong or left over, not run (ui/os/core/spl-lint.js): all of ui/spl, or these
//   asm <file.spl> [--json]                  Compile an effect and dump DSP-88 microcode & cycle cost
//   one [file-or-dir...] [--check|--diff|--write]   Put scripts, examples and templates in SPL's one spelling (tools/spl-one.mjs)
//   test [name or file...]                   Run the tests written in SPL (docs/SPL-TESTS.md)
//   lsp                                      Start stdio JSON-RPC 2.0 LSP server

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { verifySplFile } from './spl_verify.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB_ROOT = path.join(ROOT, 'ui/spl/libraries');

function loadRuntime() {
  const win = {};
  const ctx = vm.createContext({
    window: win, console, Math, Map, Set, Object, Array, String, Number, Boolean, RegExp, JSON, Error, Promise,
    Uint8Array, Uint16Array, Uint32Array, Int32Array, Float32Array, Float64Array, ArrayBuffer, DataView,
    parseInt, parseFloat, isFinite, isNaN,
  });
  for (const rel of ['ui/os/core/micro.js', 'ui/os/core/spl.js', 'ui/os/core/spl-fmt.js', 'ui/os/core/spl-bands.js', 'ui/os/core/spl-effect.js', 'ui/os/core/spl-game.js', 'ui/os/core/micro-note.js', 'ui/os/core/spl-mangle.js', 'ui/os/core/spl-lint.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  }
  win.S88Effect.setLibResolver(readLib);
  return win;
}

function readLib(name) {
  if (!name || name.includes('..') || name.startsWith('/')) return null;
  for (const rel of [name + '.spl', path.join('modular', name + '.spl'), path.join('labs', name + '.spl')]) {
    const p = path.join(LIB_ROOT, rel);
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
  }
  return null;
}

function runChild(scriptPath, args) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [scriptPath, ...args], { stdio: 'inherit' });
    child.on('exit', code => resolve(code ?? 1));
  });
}

function expandSplFiles(targets) {
  const out = [];
  const walk = p => {
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      for (const e of fs.readdirSync(p, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        walk(path.join(p, e.name));
      }
    } else if (p.endsWith('.spl')) out.push(p);
  };
  for (const t of targets) walk(path.resolve(t));
  return out;
}

const [, , cmd, ...rest] = process.argv;
const asJson = rest.includes('--json');
const files = rest.filter(a => !a.startsWith('--'));

if (!cmd || cmd === '--help' || cmd === '-h') {
  console.log([
    'Usage: spl <command> [args]',
    '  run <file.spl> [--json]',
    '  check <file.spl...> [--json]',
    '  fmt <file.spl...> [--write | --check]',
    '  lint [file-or-dir...] [--json]',
    '  asm <file.spl> [--json]',
    '  one [file-or-dir...] [--check | --diff | --write]',
    '  test [name or file...]',
    '  lsp',
  ].join('\n'));
  process.exit(0);
}

if (cmd === 'run') {
  if (!files[0]) { console.error('Usage: spl run <file.spl> [--json]'); process.exit(2); }
  const rt = loadRuntime();
  const abs = path.resolve(files[0]);
  const src = fs.readFileSync(abs, 'utf8');
  const song = { bpm: 120, tracks: [] };
  const r = await rt.S88Spl.run(src, {
    file: path.relative(process.cwd(), abs),
    song: () => song,
    here: () => ({ track: 0, pattern: 0, section: 0 }),
    has: id => id.startsWith('song.'),
    check: () => [],
    exec: (id, a) => { if (id === 'song.bpm') song.bpm = a.value; return true; },
    whyNot: () => '',
    lib: readLib,
  });
  if (asJson) {
    console.log(JSON.stringify(r, null, 2));
  } else {
    for (const line of r.out) console.log(line);
    if (!r.ok) {
      console.error(`ERROR line ${r.line}: ${r.error}`);
      if (r.stack) console.error(r.stack);
    }
  }
  process.exit(r.ok ? 0 : 1);
}

if (cmd === 'check') {
  if (!files.length) { console.error('Usage: spl check <file.spl...> [--json]'); process.exit(2); }
  const results = [];
  let ok = true;
  for (const f of expandSplFiles(files)) {
    const r = await verifySplFile(f, { rootDir: ROOT });
    results.push(r);
    if (!r.ok) ok = false;
  }
  if (asJson) console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2));
  else for (const r of results) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'} [${r.kind}] ${r.file}`);
    if (r.compile.error) console.log(`  ${r.compile.error}`);
    for (const d of r.diagnostics) console.log(`  ${d.severity.toUpperCase()} ${r.file}:${d.line}:${d.col} [${d.code}] ${d.message}`);
  }
  process.exit(ok ? 0 : 1);
}

if (cmd === 'lint') {
  const rt = loadRuntime(), S = rt.S88Spl;
  const graph = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/spl/commands.json'), 'utf8')), ids = Object.keys(graph);
  // (a function that only a test has, by its name in the two files that make them)
  const natives = ['ui/os/core/spl-test.js', 'ui/os/app/spl-test.js'].flatMap(f =>
    [...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/^    (\w+): (?:native\(|\{$)/gm)].map(m => m[1]));
  // (a factory effect as a function: ui/os/app/spl.js's lib)
  const lib = name => {
    const fx = /^fx-([a-z][a-z0-9]*)$/.exec(name)?.[1];
    return fx ? 'def fx_' + fx + '()\nend\n' : readLib(name);
  };
  const list = expandSplFiles(files.length ? files : [path.join(ROOT, 'ui/spl')]);
  const out = [];
  for (const f of list) {
    const src = fs.readFileSync(f, 'utf8'), file = path.relative(process.cwd(), f);
    if (/^effect\s/m.test(src) && !/^design\./m.test(src)) {
      const p = S.parse(src);
      if (!p.ok) out.push({ file, line: p.line, rule: 'parse', bad: true, text: p.error });
      continue; // (what an effect does with a sample is the effect compiler's to say: spl check)
    }
    for (const x of rt.S88SplLint.lint(src, { parse: S.parse, command: id => graph[id], commands: () => ids, lib, natives: f.endsWith('.test.spl') ? natives : /\/studios\//.test(f) ? ['genre', 'form'] : [], builtins: S.FUNCS, near: S.nearby }))
      out.push({ file, ...x });
  }
  if (asJson) console.log(JSON.stringify(out, null, 2));
  else {
    for (const x of out) console.log(`${x.file}:${x.line} ${x.bad ? 'error' : 'tidy'} [${x.rule}] ${x.text}`);
    console.log(`${list.length} scripts, ${out.filter(x => x.bad).length} errors, ${out.filter(x => !x.bad).length} to tidy`);
  }
  process.exit(out.length ? 1 : 0);
}

if (cmd === 'fmt') {
  if (!files.length) { console.error('Usage: spl fmt <file.spl...> [--write | --check]'); process.exit(2); }
  const write = rest.includes('--write'), check = rest.includes('--check');
  const rt = loadRuntime();
  const list = expandSplFiles(files);
  const { rewriteFile, rewriter } = await import('./spl-one.mjs'), { words } = await import('./spl/words.mjs'), one = rewriter(words);
  let dirty = 0;
  for (const f of list) {
    const src = fs.readFileSync(f, 'utf8');
    const out = rt.S88SplFmt.format(rewriteFile(f, src, one));
    if (write) {
      if (out !== src) { fs.writeFileSync(f, out); dirty++; }
    } else if (check) {
      if (out !== src) { console.error(`unformatted: ${path.relative(process.cwd(), f)}`); dirty++; }
    } else {
      process.stdout.write(out);
    }
  }
  if (check && dirty > 0) process.exit(1);
  if (write) console.log(`formatted ${dirty}/${list.length} file(s)`);
  process.exit(0);
}

if (cmd === 'asm') {
  if (!files[0]) { console.error('Usage: spl asm <file.spl> [--json]'); process.exit(2); }
  const rt = loadRuntime();
  const abs = path.resolve(files[0]);
  const src = fs.readFileSync(abs, 'utf8');
  try {
    const built = rt.S88Effect.from(src, false, { lib: readLib });
    const listing = rt.S88Micro.listing(built.prog);
    const info = {
      name: built.name,
      instructions: (built.prog.code || []).length,
      cost: built.prog.cost,
      registers: built.registers,
      ssa: built.ssaStats || null,
      listing,
    };
    if (asJson) console.log(JSON.stringify(info, null, 2));
    else {
      console.log(`; ${info.name} — ${info.instructions} ops, cost ${info.cost} cycles, regs ${info.registers.used}/${info.registers.capacity}`);
      if (info.ssa) console.log(`; SSA: before=${info.ssa.before} after=${info.ssa.after} folded=${info.ssa.folded} propagated=${info.ssa.propagated} lifted=${info.ssa.lifted} eliminated=${info.ssa.eliminated}`);
      console.log(listing);
    }
    process.exit(0);
  } catch (e) {
    console.error(`ASM ERROR${e.line ? ' line ' + e.line : ''}: ${e.message || e}`);
    process.exit(1);
  }
}

if (cmd === 'one') {
  // every script and example in the one spelling (tools/spl-one.mjs)
  process.exit(await runChild(path.join(ROOT, 'tools/spl-one.mjs'), process.argv.slice(3)));
}

if (cmd === 'test') {
  // the tests written in SPL, all of them or those named (docs/SPL-TESTS.md)
  process.exit(await runChild(path.join(ROOT, 'tools/spl-test.mjs'), process.argv.slice(3)));
}

if (cmd === 'lsp') {
  const code = await runChild(path.join(ROOT, 'tools/spl-lsp.mjs'), []);
  process.exit(code);
}

console.error(`Unknown subcommand: ${cmd}`);
process.exit(2);
