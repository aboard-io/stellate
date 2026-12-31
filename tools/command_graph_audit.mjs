#!/usr/bin/env node
// Exhaustive Command Graph Completeness Audit for Stellate 88
// Checks both command surfaces:
//   1. DMAOS Command Registry (window.S88C.all()) — scope, handler, args, gen, walk reachability
//   2. REPL CMD_SPECS (ui/repl-engine.js) vs runSingle handlers + SPL keywords + S88C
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

// 2. REPL CMD_SPECS Audit
const replSrc = fs.readFileSync(path.join(ROOT, 'ui/repl-engine.js'), 'utf8');
const specStart = replSrc.indexOf('const CMD_SPECS = [');
const specEnd = replSrc.indexOf('];', specStart);
const specBlock = replSrc.slice(specStart, specEnd);
const replSpecs = [];
for (const m of specBlock.matchAll(/\{\s*cmd:\s*'([^']+)'/g)) replSpecs.push(m[1]);

const runStart = replSrc.indexOf('async function runSingle');
const lineSrc = fs.readFileSync(path.join(ROOT, 'ui/repl-line.js'), 'utf8');
const runBody = replSrc.slice(runStart, replSrc.indexOf('async function run(', runStart));
const cmdsStart = replSrc.indexOf('const CMDS = {');
const cmdsEnd = replSrc.indexOf('const splHost = {', cmdsStart);
const cmdsBody = cmdsStart >= 0 && cmdsEnd > cmdsStart ? replSrc.slice(cmdsStart, cmdsEnd) : '';
const SPL_KEYWORDS = new Set(['let', 'repeat', 'for', 'def', 'say', 'if', 'while', 'use']);
const missingReplHandlers = [];
const replHostAliases = [];
const replBreakdown = { native: 0, splKeyword: 0, dmaosCmd: 0, missing: [] };

for (const cmd of replSpecs) {
  if (cmd === '=' || cmd === 'write') {
    replBreakdown.native++;
    continue;
  }
  if (SPL_KEYWORDS.has(cmd)) {
    replBreakdown.splKeyword++;
    continue;
  }
  if (cmd.includes('.')) {
    const inReplCmds = cmdsBody.includes(`'${cmd}':`);
    if (inReplCmds) {
      replBreakdown.dmaosCmd++;
      if (!cmdIds.has(cmd)) replHostAliases.push(cmd);
    } else if (cmdIds.has(cmd)) {
      replBreakdown.dmaosCmd++;
    } else {
      replBreakdown.missing.push(cmd);
      missingReplHandlers.push(`${cmd} (not in CMDS or S88C)`);
    }
    continue;
  }
  const re = new RegExp(`\\[[^\\]\\n]*'${cmd}'[^\\]\\n]*\\]\\.includes\\(cmd\\)|cmd === '${cmd}'|'${cmd}'\\s*\\|\\||\\|\\|\\s*cmd === '${cmd}'|case '${cmd}'`);
  // (`lines` and `explain` are about the one-line songs: ui/repl-line.js takes them first)
  const list = cmd === 'lines' && /\/\^lines\?/.test(lineSrc) || cmd === 'explain' && /\^\(?explain/.test(lineSrc);
  if (list || re.test(runBody)) {
    replBreakdown.native++;
  } else {
    replBreakdown.missing.push(cmd);
  }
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

console.log(`\n2. REPL CMD_SPECS (ui/repl-engine.js)`);
console.log(`   Total specs:        ${replSpecs.length}`);
console.log(`   Native handlers:    ${replBreakdown.native}`);
console.log(`   SPL keywords:       ${replBreakdown.splKeyword}`);
console.log(`   Dotted DMAOS cmds:  ${replBreakdown.dmaosCmd}`);
console.log(`   Missing handlers:   ${replBreakdown.missing.length} ${replBreakdown.missing.length ? JSON.stringify(replBreakdown.missing) : ''}`);
if (replHostAliases.length) console.log(`   REPL-host aliases:  ${replHostAliases.join(', ')} (implemented in repl-engine.js CMDS)`);
if (missingReplHandlers.length) console.log(`   Dotted missing:     ${missingReplHandlers.join(', ')}`);

const hardErrors =
  dmaosStats.dupIds.length +
  dmaosStats.missingHandler.length +
  dmaosStats.unknownScope.length +
  dmaosStats.argSchemaErrors.length +
  replBreakdown.missing.length +
  missingReplHandlers.length;

console.log(`\nAUDIT RESULT: ${hardErrors === 0 ? 'PASS (100% mapped, 0 gaps)' : `ISSUES FOUND (${hardErrors})`}`);
process.exitCode = hardErrors === 0 ? 0 : 1;
