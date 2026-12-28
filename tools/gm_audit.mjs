#!/usr/bin/env node
// Phase 4 GM-128, Channel 10 Drum Kit, and Surreal Hybrid end-to-end auditor.
// Executes SPL scripts via the real S88Spl interpreter, emits JSON descriptions,
// and verifies every single voice in the native C++ s88built_v2 audio engine.
import S88L10n from '../ui/lib/l10n/index.js';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function makeSplEnv() {
  const ctx = { console, Math, JSON, Date, Array, Object, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN, isFinite };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(Object.assign(ctx, { S88L10n }));
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui/os/core/spl.js'), 'utf8'), ctx);
  const libDir = path.join(ROOT, 'ui/spl/libraries');
  const libs = {};
  for (const f of fs.readdirSync(libDir)) {
    if (/(?<!\.test)\.spl$/.test(f)) libs[f.replace(/\.spl$/, '')] = fs.readFileSync(path.join(libDir, f), 'utf8');
  }
  return { spl: ctx.S88Spl, libs };
}

async function evalInstrumentSpl(env, src) {
  let captured = null;
  const session = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await env.spl.run(src, {
    song: () => ({ bpm: 120, tracks: [] }),
    has: id => id === 'design.instrument',
    check: () => [],
    exec: (id, args) => { if (id === 'design.instrument') captured = args.inst; return true; },
    whyNot: () => '',
    lib: name => env.libs[name] || null,
  }, session);
  if (!r || !r.ok) throw new Error('SPL error: ' + (r ? `line ${r.line}: ${r.error}` : 'unknown'));
  if (!captured) throw new Error('SPL script did not emit design.instrument');
  return typeof captured === 'string' ? captured : JSON.stringify(captured);
}

const env = makeSplEnv();
const lines = [];

// 1. All 128 General MIDI programs (0..127)
const namesSrc = `use "gm-bank"\nlet ns = gm_names()\ndesign.instrument inst=json(ns)`;
const gmNames = JSON.parse(await evalInstrumentSpl(env, namesSrc));
for (let p = 0; p < 128; p++) {
  const src = `use "instrument"\nuse "gm-bank"\nlet i = gm_program(${p})\ndesign.instrument inst=json(i)`;
  const json = await evalInstrumentSpl(env, src);
  lines.push(`GM ${String(p).padStart(3, '0')} ${gmNames[p]}\t${json}`);
}

// 2. Full 47-zone Channel 10 GM Drum Kit
{
  const src = fs.readFileSync(path.join(ROOT, 'ui/spl/instruments/gm-drums.spl'), 'utf8');
  const json = await evalInstrumentSpl(env, src);
  lines.push(`GM CH10 Drum Kit\t${json}`);
}

// 3. All 7 flagship surreal hybrids
const hybDir = path.join(ROOT, 'ui/spl/instruments/hybrids');
for (const f of fs.readdirSync(hybDir).filter(x => x.endsWith('.spl')).sort()) {
  const src = fs.readFileSync(path.join(hybDir, f), 'utf8');
  const json = await evalInstrumentSpl(env, src);
  lines.push(`HYBRID ${f.replace(/\.spl$/, '')}\t${json}`);
}

const manifestPath = path.join(os.tmpdir(), `s88_gm_manifest_${process.pid}.jsonl`);
fs.writeFileSync(manifestPath, lines.join('\n') + '\n');
console.log(`Generated ${lines.length} BUILT v2 instruments (128 GM + 1 Drum Kit [47 zones] + 7 Surreal Hybrids)`);

try {
  const bin = path.join(ROOT, 'build/s88built_v2');
  execFileSync(bin, [manifestPath], { cwd: ROOT, stdio: 'inherit' });
} finally {
  fs.rmSync(manifestPath, { force: true });
}
