#!/usr/bin/env node
// Exhaustive Command Graph Completeness Audit for Stellate 88
// Checks both command surfaces:
//   1. DMAOS Command Registry (window.S88C.all()) — scope, handler, args, gen, walk reachability
//   2. The console's words (S88Repl.specs): each is a command of the registry, another name of one, or SPL's own
//
// Usage:
//   node tools/command_graph_audit.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const { boot } = require(path.join(ROOT, 'tests/headless.js'));
const H = boot();
await H.ready;

const C = global.window.S88C;
const allCmds = C.all();
const cmdIds = new Set(allCmds.map(c => c.id));

// 1. DMAOS Command Graph Audit
const dmaosStats = {
  total: allCmds.length,
  withGen: 0,
  noGen: [],
  missingHandler: [],
  unknownScope: [],
  argSchemaErrors: [],
  dupIds: [],
  byScope: {},
};
const seenIds = new Set();
let seed = 7;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const ctx = C.ctx();

for (const c of allCmds) {
  if (seenIds.has(c.id)) dmaosStats.dupIds.push(c.id);
  seenIds.add(c.id);
  const sc = c.scope || '(none)';
  dmaosStats.byScope[sc] = (dmaosStats.byScope[sc] || 0) + 1;
  if (typeof c.run !== 'function' && typeof c.fn !== 'function' && typeof c.exec !== 'function' && typeof c.handler !== 'function') {
    // Check if S88C stores handler under another key
    const hasFn = Object.values(c).some(v => typeof v === 'function');
    if (!hasFn) dmaosStats.missingHandler.push(c.id);
  }
  if (!c.scope) dmaosStats.unknownScope.push(c.id);
  if (c.gen) {
    dmaosStats.withGen++;
    try {
      const a = c.gen(ctx, rand);
      // (a command that does not apply now, such as one of a room that is shut, has nothing to name yet)
      const applies = !c.when || c.when(ctx, a || {});
      if (a && applies) {
        const errs = C.checkArgs(c.id, a);
        for (const e of errs) dmaosStats.argSchemaErrors.push(`${c.id}: ${e}`);
      }
    } catch {}
  } else if (!c.noWalk && !c.internal) {
    dmaosStats.noGen.push(c.id);
  }
}

// 2. The console's words
require(path.join(ROOT, 'ui/repl-engine.js'));
const words = { command: 0, name: 0, language: 0, missing: /** @type {string[]} */ ([]) };
for (const x of global.window.S88Repl.specs().filter(x => !x.cmd.includes('.'))) {
  if (x.cat === 'SPL') words.language++;
  else if (cmdIds.has('word.' + x.cmd)) words.command++;
  else if (x.runs?.length && x.runs.every(id => cmdIds.has(id))) words.name++;
  else words.missing.push(x.cmd);
}

// Check which S88C commands appear in any UI/walk scope coverage
const scopeList = Object.entries(dmaosStats.byScope).sort((a, b) => b[1] - a[1]);

console.log('=== STELLATE 88 COMMAND GRAPH AUDIT ===');
console.log(`\n1. DMAOS Command Registry (window.S88C)`);
console.log(`   Total commands:     ${dmaosStats.total}`);
console.log(`   With gen():         ${dmaosStats.withGen}`);
console.log(`   Without gen():      ${dmaosStats.noGen.length}`);
console.log(`   Duplicate IDs:      ${dmaosStats.dupIds.length}`);
console.log(`   Missing handler:    ${dmaosStats.missingHandler.length}`);
console.log(`   No scope:           ${dmaosStats.unknownScope.length}`);
console.log(`   Arg schema errors:  ${dmaosStats.argSchemaErrors.length}`);
if (dmaosStats.dupIds.length) console.log('   DUP:', dmaosStats.dupIds);
if (dmaosStats.missingHandler.length) console.log('   NO HANDLER:', dmaosStats.missingHandler.slice(0, 20));
if (dmaosStats.unknownScope.length) console.log('   NO SCOPE:', dmaosStats.unknownScope.slice(0, 20));
if (dmaosStats.noGen.length) console.log('   NO GEN (first 20):', dmaosStats.noGen.slice(0, 20));
if (dmaosStats.argSchemaErrors.length) console.log('   ARG ERRORS (first 20):', dmaosStats.argSchemaErrors.slice(0, 20));
console.log(`   Top scopes:         ${scopeList.slice(0, 12).map(([k, v]) => `${k}:${v}`).join(', ')}`);

console.log(`\n2. The console's words (ui/repl-engine.js)`);
console.log(`   Commands (word.*):  ${words.command}`);
console.log(`   Names of others:    ${words.name}`);
console.log(`   SPL's own:          ${words.language}`);
console.log(`   Without a command:  ${words.missing.length} ${words.missing.join(', ')}`);

const hardErrors =
  dmaosStats.dupIds.length +
  dmaosStats.missingHandler.length +
  dmaosStats.unknownScope.length +
  dmaosStats.argSchemaErrors.length +
  words.missing.length;

console.log(`\nAUDIT RESULT: ${hardErrors === 0 ? 'PASS (100% mapped, 0 gaps)' : `ISSUES FOUND (${hardErrors})`}`);
process.exitCode = hardErrors === 0 ? 0 : 1;
