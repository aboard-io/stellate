// Notes and phrases played by an engine: this tree's, another git revision's, or a .wasm file's. No compiler is needed:
// every revision holds its own built engine (ui/s88engine.wasm).
//   node tools/listen/render.mjs JOBS.json [processes]
// JOBS: { sr, engine, jobs: [{ out, preset, op, notes: [[t, key, vel, off], ...], cc: [[t, number, value], ...], mods, mono, secs }] }
//   engine  "." (this tree), a git revision, or a path to a .wasm (played with this tree's presets)
//   preset  a factory patch's name, "kit:ID" (ui/model-kit.js) or "pad:KIT/PAD" (ui/presets/kits.json)
//   op      fields of the first operator changed; mods: routes added ({ src, dst, amt })
// Each job is played on a fresh engine with the mix left flat, both channels summed, and written as raw float32.
import { execFileSync, fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { resonator } from '../instruments/resonator.mjs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 1 << 30 });
const NEED = ['ui/s88engine.js', 'ui/s88engine.wasm', 'ui/os/core', 'ui/spl-bridge.js', 'ui/model.js', 'ui/model-tuning.js', 'ui/model-kit.js', 'ui/spl', 'ui/presets',
  'ui/samples.json', 'ui/samples.wav', 'ui/tables.json', 'ui/tables.wav'];

/** Where an engine is: { ui, wasm, rev, sha, stale }. A revision is laid out once, under build/listen/rev. */
export function engineAt(what = '.') {
  const hash = f => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 12);
  if (what === '.' || what.endsWith('.wasm')) {
    const ui = join(root, 'ui'), wasm = what === '.' ? join(ui, 's88engine.wasm') : resolve(what);
    if (!existsSync(wasm)) throw new Error('no engine at ' + wasm);
    let rev = '', stale = false;
    if (what === '.') {
      rev = git('rev-parse', '--short=8', 'HEAD').toString().trim();
      // (the engine file is built apart from its source: say so when the source has moved on since)
      const built = git('log', '-1', '--format=%H', '--', 'ui/s88engine.wasm').toString().trim();
      const dirtyWasm = git('status', '--porcelain', '--', 'ui/s88engine.wasm').toString().trim();
      const src = git('status', '--porcelain', '--', 'src/stellate88').toString().trim() || (built && git('diff', '--name-only', built, 'HEAD', '--', 'src/stellate88').toString().trim());
      const newest = s => Math.max(0, ...s.split('\n').map(l => join(root, l.replace(/^.. /, ''))).filter(existsSync).map(f => statSync(f).mtimeMs));
      stale = !!src && !(dirtyWasm && statSync(wasm).mtimeMs >= newest(src));
      if (src || dirtyWasm) rev += '+';
    }
    return { ui, wasm, rev: rev || what, sha: hash(wasm), stale };
  }
  const sha = git('rev-parse', '--verify', what + '^{commit}').toString().trim(), dir = join(root, 'build/listen/rev', sha.slice(0, 12));
  if (!existsSync(dir)) {
    const tmp = dir + '.' + process.pid;
    mkdirSync(tmp, { recursive: true });
    execFileSync('tar', ['-x', '-C', tmp], { input: git('archive', sha, ...NEED), maxBuffer: 1 << 30 });
    try { renameSync(tmp, dir); } catch { rmSync(tmp, { recursive: true, force: true }); } // (another process was first)
  }
  return { ui: join(dir, 'ui'), wasm: join(dir, 'ui/s88engine.wasm'), rev: sha.slice(0, 8), sha: hash(join(dir, 'ui/s88engine.wasm')), stale: false };
}

async function presetsOf(ui) {
  const read = f => readFileSync(join(ui, f)), json = f => JSON.parse(read(f));
  const patches = json('presets/patches.json'), kits = json('presets/kits.json');
  let kit;
  return async name => {
    if (name.startsWith('pad:')) {
      const [k, p] = name.slice(4).split('/');
      const pad = kits.find(q => q.name === k)?.kit.find(q => q.name === p);
      if (!pad) throw new Error('no pad ' + name);
      return pad;
    }
    if (!name.startsWith('kit:')) {
      const p = patches.find(q => q.name === name);
      if (!p) throw new Error('no preset ' + name);
      return p.patch;
    }
    if (!kit) {
      const window = {}, fetch = async f => ({ ok: true, text: async () => read(f).toString() });
      for (const f of ['os/core/spl.js', 'spl-bridge.js', 'model.js', 'model-tuning.js', 'model-kit.js'])
        runInNewContext(read(f).toString(), { window, fetch, performance, structuredClone, TextEncoder, TextDecoder, console });
      await window.S88SplBridge.ensureReady();
      kit = window.S88ModelKit.build(window.S88SplBridge.meta, window.S88SplBridge.physicalInstrument);
    }
    return (await kit.preset(name.slice(4))).patch;
  };
}

const ALONE = new Set(['WIND', 'BRASS', 'PHYS', 'STRUCK', 'GUITAR', 'PIANO', 'BUILT', 'OFF']); // (kinds that need no samples or tables)

async function player(eng, sr) {
  const Engine = createRequire(import.meta.url)(join(eng.ui, 's88engine.js')), wasmBinary = readFileSync(eng.wasm), preset = await presetsOf(eng.ui), B = 128;
  let lib;
  return async job => {
    const m = await Engine({ wasmBinary, print() {}, printErr() {} });
    const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
    const source = await preset(job.preset);
    const patch = job.op ? resonator(source, job.op) : structuredClone(source);
    for (const r of job.mods ?? []) { const i = patch.mod.findIndex(q => !q.src || q.dst === 'OFF'); if (i < 0) throw new Error('no free route in ' + job.preset); patch.mod[i] = r; }
    if ((patch.ops ?? []).some(o => o && !ALONE.has(o.type ?? 'OFF'))) {
      lib ??= ['samples', 'tables'].map(f => [readFileSync(join(eng.ui, f + '.json'), 'utf8'), readFileSync(join(eng.ui, f + '.wav'))]);
      for (const [i, [json, bytes]] of lib.entries()) {
        const j = str(json), p = m._malloc(bytes.length);
        m.HEAPU8.set(bytes, p); (i ? m._s88_load_tables : m._s88_load_library)(j, p, bytes.length); m._free(p); m._free(j);
      }
    }
    m._s88_init(sr, B);
    const a = str('setSong'), b = str(JSON.stringify([JSON.stringify({ v: 5, mix: { monoBass: 0, comp: 0, tape: 0, limiter: 0, dither: 0 }, tracks: [{ mode: job.mono ? 1 : 0, midiCh: 1, sends: [0, 0, 0], patch }], machine: { dac: 'CLEAN' } }), 1]));
    if (m.UTF8ToString(m._s88_call(a, b)) === 'false') throw new Error('the song does not load: ' + job.preset);
    for (let i = 0; i < 16; ++i) m._s88_process(B);
    const ev = [];
    for (const [t, k, v, off] of job.notes) ev.push([t, 0x90, k, Math.max(1, Math.min(127, Math.round(v)))], [off, 0x80, k, 64]);
    for (const [t, n, v] of job.cc ?? []) ev.push([t, 0xB0, n, Math.round(v)]);
    ev.sort((p, q) => p[0] - q[0]);
    const n = Math.ceil(job.secs * sr / B), out = new Float32Array(n * B);
    for (let i = 0, e = 0; i < n; ++i) {
      while (e < ev.length && ev[e][0] * sr < (i + 1) * B) { const [t, s, x, y] = ev[e++]; m._s88_midi(Math.max(0, Math.min(B - 1, Math.floor(t * sr - i * B))), s, x, y); }
      m._s88_process(B);
      const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
      for (let k = 0; k < B; ++k) out[i * B + k] = .5 * (m.HEAPF32[l + k] + m.HEAPF32[r + k]);
    }
    return out;
  };
}

/** Every job rendered and written; `procs` engines at once. */
export async function render({ sr = 48000, engine = '.', jobs }, procs = 3) {
  const eng = engineAt(engine);
  if (procs > 1 && jobs.length > 3) {
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(procs, jobs.length) }, () => new Promise((ok, no) => {
      const c = fork(fileURLToPath(import.meta.url), ['--worker'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
      let left = false;
      const give = () => { const part = jobs.slice(next, next + 8); next += part.length; if (part.length) c.send({ sr, eng, jobs: part }); else { left = true; c.disconnect(); } };
      c.on('message', r => { if (r.error) { c.kill(); no(new Error(r.error)); } else give(); });
      c.on('exit', code => left ? ok() : no(new Error('a renderer stopped (' + code + ')')));
      give();
    })));
  } else await part(sr, eng, jobs);
  return eng;
}
let kept;
async function part(sr, eng, jobs) {
  kept ??= await player(eng, sr);
  for (const j of jobs) writeFileSync(j.out, Buffer.from((await kept(j)).buffer));
}

if (process.argv[2] === '--worker') process.on('message', ({ sr, eng, jobs }) => part(sr, eng, jobs).then(() => process.send({ ok: 1 }), e => process.send({ error: e.message })));
else if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--engine') console.log(JSON.stringify(engineAt(process.argv[3])));
  else console.log(JSON.stringify(await render(JSON.parse(readFileSync(process.argv[2], 'utf8')), +(process.argv[3] ?? 3))));
}
