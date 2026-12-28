#!/usr/bin/env node
// STELLATE 88 SDK Headless Verifier (tools/sdk_verify.mjs):
// Closed-loop verification tool for humans and LLM agents authoring `use "sdk"` studios.
//
// Usage:
//   node tools/sdk_verify.mjs <file.spl>           Verify one SPL studio (it parses, fits the schema, opens and runs)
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

const { boot } = require(join(ROOT, 'tests/headless.js'));
const H = boot();
await H.ready;

const A = globalThis.window.S88App;
const C = globalThis.window.S88C;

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
const reports = [];
let failed = 0;

for (const fp of targets) {
  const src = readFileSync(fp, 'utf8');
  const rep = { file: fp.replace(ROOT + '/', ''), ok: true, parseError: null, schemaErrors: [] };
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
      if (A.room && A.room()) C.exec('studio.leave');
      await settle();
    } catch (e) {
      rep.ok = false;
      rep.parseError = String((e && e.message) || e);
    } finally {
      if (id && A.roomDropMine) A.roomDropMine(id);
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
  }
  console.log('\nsdk_verify: ' + (reports.length - failed) + ' of ' + reports.length + ' studio(s) verified');
}
process.exit(failed ? 1 : 0);
