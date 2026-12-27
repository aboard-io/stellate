// SPL v2 language, composable DSP, SSA-lite optimizer, formatter, codemod, CLI, and LSP tests.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rewriter } from '../tools/spl-one.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB_ROOT = path.join(ROOT, 'ui/spl/libraries');

const win = {};
const ctx = vm.createContext({
  window: win, console, Math, Map, Set, Object, Array, String, Number, Boolean, RegExp, JSON, Error, Promise,
  Uint8Array, Uint16Array, Uint32Array, Int32Array, Float32Array, Float64Array, ArrayBuffer, DataView,
  parseInt, parseFloat, isFinite, isNaN,
});
for (const rel of ['ui/os/core/micro.js', 'ui/os/core/spl.js', 'ui/os/core/spl-fmt.js', 'ui/os/core/spl-bands.js', 'ui/os/core/spl-effect.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
}
const SP = win.S88Spl;
const FMT = win.S88SplFmt;
const FX = win.S88Effect;
const MC = win.S88Micro;

const readRealLib = name => {
  if (!name || name.includes('..') || name.startsWith('/')) return null;
  for (const rel of [name + '.spl', path.join('modular', name + '.spl')]) {
    const p = path.join(LIB_ROOT, rel);
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
  }
  return null;
};
FX.setLibResolver(readRealLib);

let failures = 0;
let passed = 0;
const check = (ok, what) => {
  if (ok) { passed++; console.log('ok   ' + what); }
  else { failures++; console.error('FAIL ' + what); }
};

const mkHost = (extraLibs = {}, file = 'test.spl') => ({
  file,
  song: () => ({ bpm: 120, tracks: [{ name: 'A' }, { name: 'B' }] }),
  here: () => ({ track: 0, pattern: 0, section: 0 }),
  has: id => /^(song|track)\./.test(id),
  check: () => [],
  exec: () => true,
  whyNot: () => '',
  lib: name => Object.prototype.hasOwnProperty.call(extraLibs, name) ? extraLibs[name] : readRealLib(name),
});

const run = (src, extraLibs = {}, file = 'main.spl') => SP.run(src, mkHost(extraLibs, file));

// ---------------------------------------------------------------- 1. Pipe operator |
{
  const mods = {
    mathmod: 'export def scale(x, k, offset = 0)\n  return x * k + offset\nend',
  };
  const r = await run(`
use "mathmod" as mm
def add1(x)
  return x + 1
end
def test_pipe()
  let calls = 0
  def bump()
    calls = calls + 1
    return 3
  end
  def dup(a, b)
    return a * 10 + b
  end
  say -4 | abs | sqrt
  say 2 + 3 | add1 | mm.scale(10, 5)
  say [1, 2, 3] | map(_, n => n * 2)
  say [60, 64, 67, 72] | map(n => n + 12) | filter(n => n <= 79)
  say true ? 4 | add1 : 9 | add1
  say bump() | dup(_, _)
  say calls
end
test_pipe()
`, mods);
  check(r.ok && JSON.stringify(r.out) === JSON.stringify(['2', '65', '[2, 4, 6]', '[72, 76, 79]', '5', '33', '1']),
    'pipe operator |, _ placeholder (single eval), member calls, precedence: ' + JSON.stringify(r.ok ? r.out : r.error));
}

// ---------------------------------------------------------------- 2. Namespaced modules, nested paths & export
{
  const libs = {
    a: 'def _priv(x)\n  return x * 2\nend\nexport def run_a(x)\n  return _priv(x) + 1\nend',
    b: 'def _priv(x)\n  return x * 10\nend\nexport def run_b(x)\n  return _priv(x) + 2\nend',
    legacy: 'def _hidden()\n  return 99\nend\ndef shown(x)\n  return x + 5\nend',
    'nested/sub': 'export def ping(v)\n  return v * 3\nend',
  };
  const r = await run(`
use "a" as a
use "b" as b
use "legacy" as leg
use "nested/sub" as ns
say a.run_a(4)
say b.run_b(4)
say leg.shown(10)
say keys(a)
say keys(leg)
say ns.ping(7)
`, libs);
  check(r.ok && JSON.stringify(r.out) === JSON.stringify(['9', '42', '15', '["run_a"]', '["shown"]', '21']),
    'use ... as, export hiding private helpers, isolated helper collisions, nested path: ' + JSON.stringify(r.ok ? r.out : r.error));

  const badPriv = await run('use "a"\nsay _priv(2)', libs);
  check(!badPriv.ok && /no function _priv/.test(badPriv.error), 'flat use hides non-exported def when library has export: ' + badPriv.error);

  const badTraversal = SP.parse('use "../secret"');
  const badLeading = SP.parse('use "/abs/path"');
  check(!badTraversal.ok && !badLeading.ok, 'use rejects .. traversal and leading /');

  const realEu = await run('use "euclid" as eu\nsay len(eu.euclid(8, 3, 0))');
  check(realEu.ok && realEu.out[0] === '8', 'use "euclid" as eu works with real repo library: ' + JSON.stringify(realEu));

  const realNested = await run('use "modular/east" as east\nsay len(keys(east)) > 0');
  check(realNested.ok && realNested.out[0] === 'true', 'use "modular/east" as east works with real nested repo library: ' + JSON.stringify(realNested));
}

// ---------------------------------------------------------------- 3. First-class closures, lambdas & direct calls
{
  const r = await run(`
def make_adder(base)
  let acc = base
  def add(x)
    acc = acc + x
    return acc
  end
  return add
end
let inc = make_adder(10)
say inc(5)
say inc(2)

let sq = x => x * x
let add = (a, b) => a + b
let forty2 = () => 42
let fns = [sq, x => x + 1, () => 9]
say fns[0](6)
say fns[1](6)
say fns[2]()
say add(4, 5)
say forty2()
say fns[1](29)
say make_adder(100)(7)

# Closure-in-loop captures distinct per-iteration value
let makers = []
for i in 0..3
  push(makers, () => i * 10)
end
say [makers[0](), makers[1](), makers[2]()]
`);
  check(r.ok && JSON.stringify(r.out) === JSON.stringify(['15', '17', '36', '7', '9', '9', '42', '30', '107', '[0, 10, 20]']),
    'nested def closures, lambdas, direct calls, per-iteration loop closure: ' + JSON.stringify(r.ok ? r.out : r.error));
}

// ---------------------------------------------------------------- 4. Default args, named args & spread
{
  const r = await run(`
def chord(root, quality = "MAJ7", inv = 0)
  return f"{root}:{quality}:{inv}"
end
say chord(60)
say chord(60, inv=1)
say chord(60, inv=2, quality="MIN7")
let a = [1, 2]
let b = [3, 4]
say [...a, 12, ...b]
let base = { cutoff: 500, res: 0.4 }
let merged = { ...base, cutoff: 900, mode: "LP" }
say merged.cutoff
say merged.res
say merged.mode
`);
  check(r.ok && JSON.stringify(r.out) === JSON.stringify(['60:MAJ7:0', '60:MAJ7:1', '60:MIN7:2', '[1, 2, 12, 3, 4]', '900', '0.4', 'LP']),
    'default args, named args, list spread, map spread: ' + JSON.stringify(r.ok ? r.out : r.error));

  const badKw = await run('def f(a, b = 1)\n  return a + b\nend\nsay f(1, nope=2)');
  const dupKw = await run('def f(a, b = 1)\n  return a + b\nend\nsay f(1, a=2)');
  check(!badKw.ok && /takes no nope/.test(badKw.error), 'named arg rejects unknown parameter');
  check(!dupKw.ok && /twice/.test(dupKw.error), 'named arg rejects duplicate parameter');
}

// ---------------------------------------------------------------- 5. Ranges, destructuring, comprehensions & f-strings
{
  const r = await run(`
let excl = 0..5
let steps = 0..6 by 2
let sumFor = 0
for i in 0..4
  sumFor = sumFor + i
end
let sumInc = 0
for i in 4..0 by -1
  sumInc = sumInc + i
end
let [first, second, ...rest] = [10, 20, 30, 40]
let { cutoff, res: resonance } = { cutoff: 800, res: 0.7 }
let notes = [60, 64, 67, 72, 75]
let shifted = [n + 12 for n in notes if n < 72]
let track = 3
let name = "Bass"
let fmsg = f"Track {track}: {name} {{ok}}"
let plain = "Turn {knob} up"
say excl
say steps
say sumFor
say sumInc
say f"{first},{second},{rest}"
say f"{cutoff},{resonance}"
say shifted
say fmsg
say plain
`);
  check(r.ok && JSON.stringify(r.out) === JSON.stringify([
    '[0, 1, 2, 3, 4]', '[0, 2, 4]', '6', '10', '10,20,[30, 40]', '800,0.7', '[72, 76, 79]', 'Track 3: Bass {ok}', 'Turn {knob} up',
  ]), 'ranges, by, destructuring, list comprehensions, f-strings & literal plain strings: ' + JSON.stringify(r.ok ? r.out : r.error));

  const leak = await run('let xs = [n * 2 for n in 0..3]\nsay n');
  check(!leak.ok && /no name n/.test(leak.error), 'comprehension loop var does not leak');
}

// ---------------------------------------------------------------- 6. Optional type hints
{
  const r = await run(`
def phrase(root: num, name: str = "A") -> list
  return [root, name]
end
say phrase(60)
say phrase(64, "B")
`);
  check(r.ok && JSON.stringify(r.out) === JSON.stringify(['[60, "A"]', '[64, "B"]']), 'valid optional type hints parse and execute');

  const badArg = await run('def phrase(root: num, name: str = "A") -> list\n  return [root, name]\nend\nsay phrase("not-a-num")');
  const badRet = await run('def bad() -> num\n  return "oops"\nend');
  const badDef = await run('def bad(x: num = "oops")\n  return x\nend');
  check(!badArg.ok && / wants num, not str|to return num, not str/.test(badArg.error), 'type hint catches mismatched literal argument: ' + badArg.error);
  check(!badRet.ok && / wants num, not str|to return num, not str/.test(badRet.error), 'type hint catches mismatched literal return: ' + badRet.error);
  check(!badDef.ok && / wants num, not str|to return num, not str/.test(badDef.error), 'type hint catches mismatched default value: ' + badDef.error);
}

// ---------------------------------------------------------------- 7. Exact file:line stack traces
{
  const libs = {
    boomlib: 'export def explode(x)\n  let y = 1 / x\n  return y\nend',
  };
  const r = await run(`use "boomlib" as bl
def middle(v)
  return bl.explode(v)
end
say middle(0)
`, libs, 'song-driver.spl');
  check(!r.ok && r.stack && r.stack.includes('boomlib') && r.stack.includes(':2') && r.stack.includes('middle') && r.stack.includes('song-driver.spl:5'),
    'runtime error includes exact file:line stack trace:\n' + r.stack);
}

// ---------------------------------------------------------------- 8. Composable dsp modules + ui/spl/libraries/dsp.spl
{
  const dualSrc = `
effect "DUAL POLE PIPE"
  knob CUT1 = 20
  knob CUT2 = 60
  dsp ladder(x, cut = 0.25)
    state y = 0
    y = y + cut * (x - y)
    return y
  end
  left = left | ladder(CUT1) | ladder(CUT2)
  right = right | ladder(CUT1) | ladder(CUT2)
end
`;
  const manualSrc = `
effect "MANUAL DUAL POLE"
  knob CUT1 = 20
  knob CUT2 = 60
  state yL1 = 0
  state yL2 = 0
  state yR1 = 0
  state yR2 = 0
  yL1 = yL1 + CUT1 * (left - yL1)
  yL2 = yL2 + CUT2 * (yL1 - yL2)
  yR1 = yR1 + CUT1 * (right - yR1)
  yR2 = yR2 + CUT2 * (yR1 - yR2)
  left = yL2
  right = yR2
end
`;
  const b1 = FX.from(dualSrc);
  const b2 = FX.from(manualSrc);
  const sr = 48000, n = 256;
  const inL = new Float32Array(n), inR = new Float32Array(n);
  inL[0] = 1.0; inR[0] = 0.5;
  for (let i = 1; i < n; ++i) { inL[i] = Math.sin(i * 0.1); inR[i] = Math.cos(i * 0.08); }
  const knobs = Array(16).fill(50); knobs[0] = 20; knobs[1] = 60;
  const o1 = MC.machine(b1.prog, sr).run(inL, inR, knobs, 120, 0, 0);
  const o2 = MC.machine(b2.prog, sr).run(inL, inR, knobs, 120, 0, 0);
  let maxErr = 0;
  for (let i = 0; i < n; ++i) {
    maxErr = Math.max(maxErr, Math.abs(o1.L[i] - o2.L[i]), Math.abs(o1.R[i] - o2.R[i]));
  }
  check(maxErr < 1e-6, `chained dsp pipe allocates independent stateful filters matching manual dual-pole (maxErr=${maxErr})`);

  const libFxSrc = `
use "dsp" as dsp
effect "DSP LIB SHOWCASE"
  knob TONE = 35
  knob DRIVE = 60
  knob WIDTH = 75
  let dryL = left | dsp.dcblock(0.995) | dsp.onepole(TONE) | dsp.softsat(1 + DRIVE * 2)
  let dryR = right | dsp.dcblock(0.995) | dsp.onepole(TONE) | dsp.softsat(1 + DRIVE * 2)
  let w = WIDTH * 2
  left = dryL | dsp.stereoWidth(dryR, w)
  right = dryR | dsp.stereoWidth(dryL, w)
end
`;
  const builtLib = FX.from(libFxSrc, false, { lib: readRealLib });
  const oLib = MC.machine(builtLib.prog, sr).run(inL, inR, [35, 60, 75, ...Array(13).fill(50)], 120, 0, 0);
  let allFinite = true, energy = 0;
  for (let i = 0; i < n; ++i) {
    if (!Number.isFinite(oLib.L[i]) || !Number.isFinite(oLib.R[i])) allFinite = false;
    energy += oLib.L[i] * oLib.L[i] + oLib.R[i] * oLib.R[i];
  }
  check(allFinite && energy > 0.1, `ui/spl/libraries/dsp.spl imported via use "dsp" as dsp + | compiles and runs cleanly (energy=${energy.toFixed(3)})`);

  // Verify stereoWidth math directly (WIDTH=0 -> mono)
  const monoOut = MC.machine(builtLib.prog, sr).run(inL, inR, [100, 0, 0, ...Array(13).fill(50)], 120, 0, 0);
  let lrDiff = 0;
  for (let i = 0; i < n; ++i) lrDiff = Math.max(lrDiff, Math.abs(monoOut.L[i] - monoOut.R[i]));
  check(lrDiff < 1e-5, `dsp.stereoWidth with width=0 collapses to mono (lrDiff=${lrDiff})`);
}

// ---------------------------------------------------------------- 9. SSA-lite optimizer instruction reduction
{
  const base = MC.NK + 10;
  const rA = base, rB = base + 1, rC = base + 2, rD = base + 3, rE = base + 4, rDead = base + 5, rInv = base + 6, rOut = base + 7, rState = base + 8, rCopy = base + 9;
  const pre = [['KSET', rA, 0, 0, 2], ['KSET', rB, 0, 0, 3]];
  const preLines = [1, 1];
  const body = [
    ['KADD', rC, rA, rB],       // constant fold -> KSET 5, then lifted to pre!
    ['KMOV', rCopy, 0, 0],      // non-constant copy of knob 0 -> copy propagated into rInv, then eliminated!
    ['KMOV', rD, rC, 0],        // constant fold -> KSET 5, then eliminated!
    ['KMULI', rE, rD, 0, 1],    // identity -> KSET 5, then eliminated!
    ['KSET', rDead, 0, 0, 999], // dead code -> eliminated!
    ['KADD', rInv, rCopy, rE],  // invariant (knob 0 + lifted rE) -> lifted to pre!
    ['KADD', rOut, rInv, rState], // depends on state rState -> stays in body
    ['BK', 2, rOut, 0],
  ];
  const bodyLines = [2, 2, 3, 4, 5, 6, 7, 8];
  const post = [];
  const stats = FX.ssaOptimize(pre, preLines, body, bodyLines, post, new Set([rState]), []);
  check(stats.after < stats.before && stats.folded > 0 && stats.propagated > 0 && stats.lifted > 0 && stats.eliminated > 0,
    'SSA-lite optimizer folds, propagates, lifts loop-invariants, and eliminates dead ops: ' + JSON.stringify(stats));
}

// ---------------------------------------------------------------- 10. S88SplFmt idempotency
{
  const messy = `# header comment
use   "euclid"   as   eu
def   foo( a:num , b:num=1 )->num
let x=a+b*2 # inline
let y=x|abs|sqrt
let xs=[... [1,2], 3]
let m={a:1,b:2}
if x>0
say f"val={x}"
else
song.bpm  value=120
end
return   y
end


mangle TEST
  note = pitch + 1
end
`;
  const f1 = FMT.format(messy);
  const f2 = FMT.format(f1);
  check(f1 === f2 && f1.includes('x | abs | sqrt') && f1.includes('song.bpm value=120') && f1.includes('note = pitch + 1') && f1.includes('# inline'),
    'S88SplFmt formats SPL v2 canonically and is strictly idempotent');
}

// ---------------------------------------------------------------- 11. tools/spl-one.mjs: what is written two ways is put into one
{
  // (a registry of one command)
  const words = { 'track.level': { t: 'track', value: 'value' } };
  const one = rewriter({ get: id => words[id], wordOf: (id, k) => words[id][k] || k, keyOfWord: (id, w) => Object.keys(words[id]).find(k => words[id][k] === w) });
  const old = `let fn = dbl
let a = call(fn, 5)
let rs = range(1, 5)
let r3 = range(0, n + 1, 2)
let total = sum(range(4)) + range(3)[1]
let m = "Val {raw}: " + str(a) + "!"
let s = 2 + 3 + " BARS"
# call(fn, 9) stays, track.level t=1 does not
repeat len(rs) as i
  track.level t=i value=range(3)[0]
end`, now = `let fn = dbl
let a = fn(5)
let rs = 1..5
let r3 = 0..n + 1 by 2
let total = sum(0..4) + (0..3)[1]
let m = f"Val {{raw}}: {a}!"
let s = f"{2 + 3} BARS"
# call(fn, 9) stays, track.level track=1 does not
for i in 0..len(rs)
  track.level track=i value=(0..3)[0]
end`;
  check(one(old) === now && one(now) === now, 'spl-one: two spellings become one, and one stays: ' + one(old).split('\n').filter((l, i) => l !== now.split('\n')[i]).join(' / '));
}

// ---------------------------------------------------------------- 12. tools/spl-cli.mjs subcommands
{
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 's88-spl-cli-'));
  const scriptPath = path.join(tmpDir, 'demo.spl');
  const fxPath = path.join(tmpDir, 'fx.spl');
  fs.writeFileSync(scriptPath, 'use "dsp" as dsp\nsay 0..4 | map(x => x * 2)\n'.replace('use "dsp" as dsp\n', ''));
  fs.writeFileSync(fxPath, 'use "dsp" as dsp\neffect "CLI TEST"\n  knob TONE = 40\n  left = left | dsp.onepole(TONE)\n  right = right | dsp.onepole(TONE)\nend\n');
  const runCli = args => new Promise(resolve => {
    const ch = spawn(process.execPath, [path.join(ROOT, 'tools/spl-cli.mjs'), ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    ch.stdout.on('data', d => { out += d; });
    ch.stderr.on('data', d => { err += d; });
    ch.on('exit', code => resolve({ code, out, err }));
  });
  const cRun = await runCli(['run', scriptPath]);
  const cFmt = await runCli(['fmt', scriptPath, '--check']);
  const cAsm = await runCli(['asm', fxPath, '--json']);
  const cCheck = await runCli(['check', fxPath, '--json']);
  const cOne = await runCli(['one', scriptPath, '--check']);
  check(cRun.code === 0 && cRun.out.trim() === '[0, 2, 4, 6]', 'spl-cli run works: ' + cRun.out.trim());
  check(cFmt.code === 0, 'spl-cli fmt --check works');
  const asmJson = cAsm.code === 0 ? JSON.parse(cAsm.out) : null;
  check(asmJson && asmJson.instructions > 0 && asmJson.cost > 0 && asmJson.ssa, 'spl-cli asm outputs microcode, cost, and SSA stats');
  const checkJson = cCheck.code === 0 ? JSON.parse(cCheck.out) : null;
  check(checkJson && checkJson.ok === true, 'spl-cli check verifies dsp-importing effect');
  check(cOne.code === 0, 'spl-cli one --check works: ' + cOne.out + cOne.err);
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

// ---------------------------------------------------------------- 13. tools/spl-lsp.mjs JSON-RPC 2.0 stdio round-trip
{
  const lsp = spawn(process.execPath, [path.join(ROOT, 'tools/spl-lsp.mjs')], { stdio: ['pipe', 'pipe', 'pipe'] });
  const received = [];
  let buf = Buffer.alloc(0);
  const waiters = [];
  const notifyWaiters = () => {
    for (let i = waiters.length - 1; i >= 0; --i) {
      if (waiters[i].pred()) {
        const w = waiters.splice(i, 1)[0];
        w.resolve(received.find(w.match));
      }
    }
  };
  lsp.stdout.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    for (;;) {
      const end = buf.indexOf('\r\n\r\n');
      if (end < 0) break;
      const m = /Content-Length:\s*(\d+)/i.exec(buf.slice(0, end).toString('ascii'));
      if (!m) break;
      const len = Number(m[1]);
      if (buf.length < end + 4 + len) break;
      const msg = JSON.parse(buf.slice(end + 4, end + 4 + len).toString('utf8'));
      buf = buf.slice(end + 4 + len);
      received.push(msg);
      notifyWaiters();
    }
  });
  const sendRpc = obj => {
    const body = Buffer.from(JSON.stringify(obj), 'utf8');
    lsp.stdin.write(`Content-Length: ${body.length}\r\n\r\n`);
    lsp.stdin.write(body);
  };
  const waitFor = (match, timeoutMs = 4000) => new Promise((resolve, reject) => {
    const found = received.find(match);
    if (found) return resolve(found);
    const timer = setTimeout(() => reject(new Error('LSP timeout waiting for message')), timeoutMs);
    waiters.push({ match, pred: () => received.some(match), resolve: v => { clearTimeout(timer); resolve(v); } });
  });

  const uri = 'file:///virtual/test-lsp.spl';
  sendRpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { rootUri: null, capabilities: {} } });
  const initRes = await waitFor(m => m.id === 1);
  sendRpc({ jsonrpc: '2.0', method: 'initialized', params: {} });

  // Open broken doc -> expect diagnostic
  sendRpc({ jsonrpc: '2.0', method: 'textDocument/didOpen', params: { textDocument: { uri, languageId: 'spl', version: 1, text: 'let x = (\n' } } });
  const diagBad = await waitFor(m => m.method === 'textDocument/publishDiagnostics' && m.params.diagnostics.length > 0);

  // Fix doc -> expect 0 diagnostics
  const goodText = 'def   greet(name: str) -> str\nreturn f"hi {name}"\nend\nsay greet("S88")';
  received.length = 0;
  sendRpc({ jsonrpc: '2.0', method: 'textDocument/didChange', params: { textDocument: { uri, version: 2 }, contentChanges: [{ text: goodText }] } });
  const diagGood = await waitFor(m => m.method === 'textDocument/publishDiagnostics');

  sendRpc({ jsonrpc: '2.0', id: 2, method: 'textDocument/completion', params: { textDocument: { uri }, position: { line: 3, character: 4 } } });
  const compRes = await waitFor(m => m.id === 2);

  sendRpc({ jsonrpc: '2.0', id: 3, method: 'textDocument/hover', params: { textDocument: { uri }, position: { line: 3, character: 6 } } });
  const hoverRes = await waitFor(m => m.id === 3);

  sendRpc({ jsonrpc: '2.0', id: 4, method: 'textDocument/definition', params: { textDocument: { uri }, position: { line: 3, character: 6 } } });
  const defRes = await waitFor(m => m.id === 4);

  sendRpc({ jsonrpc: '2.0', id: 5, method: 'textDocument/formatting', params: { textDocument: { uri }, options: { tabSize: 2 } } });
  const fmtRes = await waitFor(m => m.id === 5);

  sendRpc({ jsonrpc: '2.0', id: 6, method: 'shutdown', params: null });
  await waitFor(m => m.id === 6);
  sendRpc({ jsonrpc: '2.0', method: 'exit' });
  await new Promise(resolve => lsp.once('exit', resolve));

  check(initRes?.result?.capabilities?.documentFormattingProvider === true, 'LSP initialize returns capabilities');
  check(diagBad?.params?.diagnostics?.length === 1, 'LSP publishDiagnostics reports syntax error');
  check(diagGood?.params?.diagnostics?.length === 0, 'LSP publishDiagnostics clears error on fix');
  check(Array.isArray(compRes?.result?.items) && compRes.result.items.some(i => i.label === 'greet'), 'LSP completion returns local defs & symbols');
  check(hoverRes?.result?.contents?.value?.includes('name: str'), 'LSP hover shows typed def signature');
  check(defRes?.result?.range?.start?.line === 0, 'LSP definition jumps to def declaration');
  check(fmtRes?.result?.length === 1 && fmtRes.result[0].newText.includes('  return f"hi {name}"'), 'LSP formatting formats document via S88SplFmt');
}

// ---------------------------------------------------------------- an effect in a script that uses libraries, as the page runs one
{
  FX.setLibResolver(null); // (the page has none: the script's own libraries are at hand)
  const page = (src, libs = {}) => SP.run(src, { ...mkHost(libs), has: () => true });
  const effect = body => 'effect "X"\n  knob DRIVE = 40\n  for x in stereo\n    x = ' + body + '\n  end\nend\nsay "made"';
  const twice = { mine: 'export def twice(x)\n  return x * 2\nend\nexport def saturate(x)\n  return 0\nend' };
  let r = await page('use "widgets"\nuse "euclid"\n' + effect('x * DRIVE'));
  check(r.ok && r.out[0] === 'made', 'an effect stands in a script that uses libraries for something else: ' + (r.error || ''));
  r = await page('use "mine"\n' + effect('twice(x) * DRIVE'), twice);
  check(r.ok, 'and it can call what they have: ' + (r.error || ''));
  const made = lib => { const k = FX.from('use "mine"\n' + effect('saturate(x)'), false, { lib: () => lib }).prog.code; return JSON.stringify(k); };
  check(made(twice.mine) === made('export def other(x)\n  return x\nend'), 'the chip\'s own operations are not replaced by a library\'s');
  r = await page('use "nowhere"\n' + effect('x * DRIVE'));
  check(!r.ok && r.line === 1 && /no library nowhere/.test(r.error), 'a library that is not there is said at its line: ' + r.line + ' ' + r.error);
  FX.setLibResolver(readRealLib);
}

console.log(`\nspl-v2: ${passed} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
