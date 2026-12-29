#!/usr/bin/env node
// STELLATE 88 SPL Closed-Loop Verifier (LLM & Human Authoring Tool)
// Verifies any .spl file through:
//   1. Span-preserving Lexer + Recursive-Descent AST Parser + Static Domain Analyzer
//   2. Real SPL Engine Compiler / Runtime (DSP-88 bytecode for effects, JSON graph for BUILT instruments,
//      room spec evaluation for studios, core S88Spl.parse for all scripts)
//   3. Real 48 kHz Audio Safety & Acoustic Probe (zero NaN/Inf, peak ceiling, non-silent response)
//      plus optional --audition out.wav export for DSP-88 programs. Native effects only expose controls here.
//
// Usage:
//   node tools/spl_verify.mjs <file.spl> [--json] [--audition out.wav]

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { analyze } from './spl/analyzer.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let RUNTIME = null;
function loadSplRuntime() {
  if (RUNTIME) return RUNTIME;
  const win = {};
  const ctx = vm.createContext({
    window: win,
    console,
    Math,
    Float32Array,
    Float64Array,
    Int32Array,
    Uint32Array,
    Uint8Array,
    Uint16Array,
    ArrayBuffer,
    DataView,
    Map,
    Set,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    JSON,
    Error,
    Promise,
    parseInt,
    parseFloat,
    isFinite,
    isNaN,
  });
  for (const rel of ['ui/os/core/micro.js', 'ui/os/core/spl.js', 'ui/os/core/spl-bands.js', 'ui/os/core/spl-effect.js']) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  win.S88Effect.setLibResolver(readLib);
  RUNTIME = win;
  return RUNTIME;
}

function readLib(name) {
  if (!name || name.includes('..') || name.startsWith('/')) return null;
  for (const rel of [name + '.spl', path.join('modular', name + '.spl')]) {
    const p = path.join(ROOT, 'ui/spl/libraries', rel);
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
  }
  return null;
}

/** Write a stereo 16-bit PCM WAV file from Float32Array L/R buffers. */
function writeWav(filePath, L, R, sr = 48000) {
  const n = Math.min(L.length, R.length);
  const dataBytes = n * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < n; ++i) {
    const l = Math.max(-1, Math.min(1, L[i]));
    const r = Math.max(-1, Math.min(1, R[i]));
    buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
  }
  fs.writeFileSync(filePath, buf);
}

/** Probe a compiled DSP-88 effect program for NaN/Inf, blowup, peak, RMS, and wet difference. */
function probeEffectAudio(rt, prog, auditionPath) {
  const sr = 48000;
  const n = Math.floor(sr * 0.75); // 750 ms test probe (covers beat-synced delays & echoes)
  const inL = new Float32Array(n);
  const inR = new Float32Array(n);
  // Test signal: initial impulse + stereo 220/330 Hz harmonic tone burst + gentle decay
  inL[0] = 0.8; inR[0] = 0.8;
  for (let i = 1; i < n; ++i) {
    const t = i / sr;
    const env = i < sr * 0.2 ? Math.min(1, i / 200) : Math.exp(-(i - sr * 0.2) / (sr * 0.05));
    inL[i] = 0.35 * env * (Math.sin(2 * Math.PI * 220 * t) + 0.3 * Math.sin(2 * Math.PI * 660 * t));
    inR[i] = 0.35 * env * (Math.sin(2 * Math.PI * 220 * t + 0.4) + 0.3 * Math.sin(2 * Math.PI * 440 * t));
  }
  const knobs = (prog.params || prog.knobs || []).map(k => (typeof k === 'object' && k.def != null ? k.def : 50));
  while (knobs.length < 16) knobs.push(50);

  const mach = rt.S88Micro.machine(prog, sr);
  const out = mach.run(inL, inR, knobs, 120, 0, 0);
  const outL = out.L, outR = out.R;

  let nanCount = 0, peak = 0, sumSq = 0, diffSq = 0;
  for (let i = 0; i < n; ++i) {
    const l = outL[i], r = outR[i];
    if (!Number.isFinite(l) || !Number.isFinite(r)) { nanCount++; continue; }
    const a = Math.max(Math.abs(l), Math.abs(r));
    if (a > peak) peak = a;
    sumSq += 0.5 * (l * l + r * r);
    const dl = l - inL[i], dr = r - inR[i];
    diffSq += 0.5 * (dl * dl + dr * dr);
  }
  const rms = Math.sqrt(sumSq / n);
  const wetDiffRms = Math.sqrt(diffSq / n);
  const peakDb = peak > 1e-9 ? +(20 * Math.log10(peak)).toFixed(2) : -Infinity;
  const rmsDb = rms > 1e-9 ? +(20 * Math.log10(rms)).toFixed(2) : -Infinity;

  const issues = [];
  if (nanCount > 0) issues.push(`Output contains ${nanCount} NaN/Inf samples.`);
  if (peak > 16.0) issues.push(`Output blew up (peak ${peak.toFixed(2)}, ${peakDb} dB). Check feedback gain.`);
  if (rms < 1e-6) issues.push(`Output is silent (RMS < -120 dB).`);

  if (auditionPath && nanCount === 0) writeWav(auditionPath, outL, outR, sr);

  return {
    ok: issues.length === 0,
    sampleRate: sr,
    frames: n,
    nanCount,
    peak: +peak.toFixed(4),
    peakDb,
    rmsDb,
    wetDiffRms: +wetDiffRms.toFixed(5),
    audition: auditionPath || null,
    issues,
  };
}

/**
 * Verify an SPL file end-to-end.
 * @param {string} filePath
 * @param {{ audition?: string | null, rootDir?: string }} [opts]
 */
export async function verifySplFile(filePath, opts = {}) {
  const rootDir = opts.rootDir || ROOT;
  const abs = path.isAbsolute(filePath) ? filePath : path.resolve(rootDir, filePath);
  const src = fs.readFileSync(abs, 'utf8');
  return verifySplSource(src, { filePath: path.relative(rootDir, abs), rootDir, audition: opts.audition || null });
}

export async function verifySplSource(src, opts = {}) {
  const rootDir = opts.rootDir || ROOT;
  const filePath = opts.filePath || '<inline.spl>';
  const staticRes = analyze(src, { rootDir, filePath });
  const rt = loadSplRuntime();

  const compile = { ok: true, details: {}, error: null };
  let audio = null;

  // Always verify against the production S88Spl.parse
  const coreParsed = rt.S88Spl.parse(src);
  if (!coreParsed.ok) {
    compile.ok = false;
    compile.error = `line ${coreParsed.line}: ${coreParsed.error}`;
  }

  if (compile.ok && staticRes.kind === 'effect') {
    try {
      const built = rt.S88Effect.from(src, false, { lib: readLib });
      const prog = built.prog;
      compile.details = {
        name: prog.name || built.name,
        instructions: (prog.code || []).length,
        knobs: (prog.params || prog.knobs || []).length,
        delayLines: (prog.lines || []).length,
      };
      if (built.face?.native) {
        // The JS program is a pass-through stub. Only the native engine can
        // render the effect. Never label a dry probe as an audition.
        compile.details.native = built.face.native;
        if (opts.audition) {
          throw new Error(`Audition ${built.face.native} in the native engine. The SPL verifier can only check its controls.`);
        }
      } else {
        audio = probeEffectAudio(rt, prog, opts.audition || null);
        if (!audio.ok) compile.ok = false;
      }
    } catch (e) {
      compile.ok = false;
      compile.error = e.line ? `line ${e.line}: ${e.message}` : String(e.message || e);
    }
  } else if (compile.ok && staticRes.kind === 'instrument') {
    try {
      let capturedInst = null;
      const session = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
      const res = await rt.S88Spl.run(src, {
        song: () => ({ bpm: 120, tracks: [] }),
        has: id => id === 'design.instrument',
        check: () => [],
        exec: (id, args) => {
          if (id === 'design.instrument') { capturedInst = args.inst; return true; }
          return true;
        },
        whyNot: () => '',
        lib: readLib,
      }, session);
      if (!res.ok) {
        compile.ok = false;
        compile.error = `line ${res.line}: ${res.error}`;
      } else {
        let inst = capturedInst || session.vars.get('i') || session.vars.get('k');
        if (typeof inst === 'string') {
          try { inst = JSON.parse(inst); } catch { /* keep raw */ }
        }
        if (!inst || (!Array.isArray(inst.parts) && !Array.isArray(inst.zones))) {
          compile.ok = false;
          compile.error = 'Instrument script did not build a valid instrument map.';
        } else {
          compile.details = {
            name: inst.instrument,
            parts: Array.isArray(inst.parts) ? inst.parts.length : 0,
            zones: Array.isArray(inst.zones) ? inst.zones.length : 0,
            joins: (inst.joins || []).length,
            controls: (inst.controls || []).map(c => c.name),
            range: inst.range || null,
          };
        }
      }
    } catch (e) {
      compile.ok = false;
      compile.error = String(e.message || e);
    }
  } else if (compile.ok && staticRes.kind === 'studio') {
    try {
      const mockGenre = {
        name: 'HOUSE', family: 'CLUB', mode: 'AEO', subj: 'AEO', meter: '4/4', bpm: 124, swing: 0,
        chord: 'MINOR', plan: 'ABAB', keys: 'STAB', chant: '', cycles: [[0, 5, 3, 4]], kin: [],
        pulse: { name: '4/4', steps: 16, beat: 4, starts: [0, 4, 8, 12] },
        drums: { K: 'x...x...x...x...', S: '....x.......x...' },
        themes: ['1...1...1...1...'], who: ['BASS', 'KEYS', 'LEAD'], swingPercent: 50,
      };
      const session = { vars: new Map([['genre', mockGenre], ['form', [{ name: 'VERSE', lead: true, parts: [0, 1, 2, 3] }]]]), defs: Object.create(null), loaded: new Set(), rng: 88 };
      const res = await rt.S88Spl.run(src, {
        song: () => ({ bpm: 120, tracks: [] }),
        has: () => false,
        check: () => [],
        exec: () => false,
        whyNot: () => 'A room declares; it runs no commands.',
        lib: readLib,
      }, session);
      if (!res.ok) {
        compile.ok = false;
        compile.error = `line ${res.line}: ${res.error}`;
      } else {
        const room = session.vars.get('room');
        if (!room || typeof room.title !== 'string' || !Array.isArray(room.lesson)) {
          compile.ok = false;
          compile.error = 'Studio must declare `let room` with `title`, `surface`, and `lesson` array.';
        } else {
          compile.details = {
            title: room.title,
            surface: room.surface,
            setup: room.setup || null,
            knobs: (room.knobs || []).length,
            steps: room.lesson.length,
          };
        }
      }
    } catch (e) {
      compile.ok = false;
      compile.error = String(e.message || e);
    }
  }

  const ok = staticRes.ok && compile.ok && (!audio || audio.ok);
  return {
    ok,
    file: filePath,
    kind: staticRes.kind,
    meta: staticRes.meta,
    diagnostics: staticRes.diagnostics,
    compile,
    audio,
  };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const audIdx = args.indexOf('--audition');
  const audition = audIdx >= 0 ? args[audIdx + 1] : null;
  const files = args.filter((a, i) => !a.startsWith('--') && (audIdx < 0 || i !== audIdx + 1));

  if (!files.length) {
    console.error('Usage: node tools/spl_verify.mjs <file.spl...> [--json] [--audition out.wav]');
    process.exit(2);
  }

  const results = [];
  let allOk = true;
  for (const f of files) {
    const r = await verifySplFile(f, { audition });
    results.push(r);
    if (!r.ok) allOk = false;
  }

  if (asJson) {
    console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2));
  } else {
    for (const r of results) {
      console.log(`${r.ok ? 'PASS' : 'FAIL'} [${r.kind}] ${r.file}`);
      if (r.compile.details && Object.keys(r.compile.details).length) {
        console.log('  compile:', JSON.stringify(r.compile.details));
      }
      if (r.compile.error) console.log('  compile error:', r.compile.error);
      if (r.audio) {
        console.log(`  audio: peak=${r.audio.peakDb} dB, rms=${r.audio.rmsDb} dB, wetDiff=${r.audio.wetDiffRms}, nan=${r.audio.nanCount}`);
        for (const iss of r.audio.issues) console.log('  audio issue:', iss);
      }
      for (const d of r.diagnostics) {
        console.log(`  ${d.severity.toUpperCase()} ${r.file}:${d.line}:${d.col} [${d.code}] ${d.message}${d.hint ? ' -> ' + d.hint : ''}`);
      }
    }
  }
  process.exit(allOk ? 0 : 1);
}
