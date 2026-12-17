#!/usr/bin/env node
// STELLATE 88 SDK Headless Verifier (tools/sdk_verify.mjs):
// Closed-loop verification tool for humans and LLM agents authoring `use "sdk"` studios.
//
// Usage:
//   node tools/sdk_verify.mjs <file.spl>           Verify one SPL studio (parse, schema, PIXEL/MODERN/LO-RES lints)
//   node tools/sdk_verify.mjs --all                Verify every `use "sdk"` studio in ui/spl/studios/
//   node tools/sdk_verify.mjs --spec               Print the live single-page LLM SDK prompt specification
//   node tools/sdk_verify.mjs --json <file.spl>    Output machine-readable JSON diagnostics for agent loops
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const wantJson = args.includes('--json');
const wantAll = args.includes('--all');
const wantSpec = args.includes('--spec');
const files = args.filter(a => !a.startsWith('--'));

if (!wantSpec && !wantAll && !files.length) {
  console.log('Usage:\n  node tools/sdk_verify.mjs <file.spl>\n  node tools/sdk_verify.mjs --all\n  node tools/sdk_verify.mjs --spec\n  node tools/sdk_verify.mjs --json <file.spl>');
  process.exit(0);
}

const { boot } = require(join(ROOT, 'tests/ui/harness.js'));
const H = boot();
await H.ready;

const A = globalThis.window.S88App;
const C = globalThis.window.S88C;
const G = globalThis.window.S88G;
const K = globalThis.window.S88K;
const V = globalThis.window.S88V;
const U = globalThis.window.S88State.U;

if (wantSpec) {
  process.stdout.write(A.sdk.llmSpec() + '\n');
  process.exit(0);
}

const targets = wantAll
  ? readdirSync(join(ROOT, 'ui/spl/studios'))
      .filter(f => f.endsWith('.spl'))
      .map(f => join(ROOT, 'ui/spl/studios', f))
      .filter(p => /^\s*use\s+"sdk"/m.test(readFileSync(p, 'utf8')))
  : files.map(f => resolve(process.cwd(), f));

const settle = async () => { for (let i = 0; i < 6; ++i) await Promise.resolve(); };
const collectLints = () => {
  const lint = [...K.lint.entries()].map(([k, v]) => k + ':' + v.text);
  const ov = [...K.overlapCheck()];
  const bnd = K.boundsCheck ? [...K.boundsCheck()] : [];
  const txt = K.textCheck ? [...K.textCheck(H.texts || [], K.hits || [])] : [];
  return { lint, overlap: ov, bounds: bnd, text: txt, total: lint.length + ov.length + bnd.length + txt.length };
};

const reports = [];
let failed = 0;

for (const fp of targets) {
  const src = readFileSync(fp, 'utf8');
  const rep = { file: fp.replace(ROOT + '/', ''), ok: true, parseError: null, schemaErrors: [], lints: {} };
  let room = null;
  try {
    room = await A.readRoom(src);
  } catch (e) {
    rep.ok = false;
    rep.parseError = String((e && e.message) || e);
  }
  if (room) {
    const val = A.sdk.validateSpec(room);
    if (!val.ok) {
      rep.ok = false;
      rep.schemaErrors = val.errors;
    }
    let id = '';
    try {
      id = await A.roomRun(src);
      await settle();
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false);
        H.frames(2);
        const l = collectLints();
        if (l.total) { rep.ok = false; rep.lints[look] = l; }
      }
      C.exec('view.lores', { on: 1 });
      H.frames(2);
      const lo = collectLints();
      if (lo.total) { rep.ok = false; rep.lints.lores = lo; }
      C.exec('view.lores', { on: 0 });
      if (A.room && A.room()) C.exec('room.leave');
      await settle();
    } catch (e) {
      rep.ok = false;
      rep.parseError = String((e && e.message) || e);
    } finally {
      if (id && A.roomDropMine) A.roomDropMine(id);
      if (U.lo.on) C.exec('view.lores', { on: 0 });
      H.frames(1);
    }
  }
  if (!rep.ok) failed++;
  reports.push(rep);
}

if (wantJson) {
  console.log(JSON.stringify({ ok: failed === 0, count: reports.length, reports }, null, 2));
} else {
  for (const r of reports) {
    console.log((r.ok ? 'OK   ' : 'FAIL ') + r.file);
    if (r.parseError) console.log('     parse: ' + r.parseError);
    for (const e of r.schemaErrors) console.log('     schema ' + e.path + ': ' + e.message);
    for (const [mode, l] of Object.entries(r.lints)) {
      console.log('     lint(' + mode + '): ' + JSON.stringify(l));
    }
  }
  console.log('\nsdk_verify: ' + (reports.length - failed) + ' of ' + reports.length + ' studio(s) verified');
}
process.exit(failed ? 1 : 0);
