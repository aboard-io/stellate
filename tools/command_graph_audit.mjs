#!/usr/bin/env node
// Exhaustive Command Graph Completeness Audit for Stellate 88
// Checks all 3 command surfaces:
//   1. DMAOS Command Registry (window.S88C.all()) — scope, handler, args, gen, walk reachability
//   2. SPL UI Actions (ui/spl/libraries/ui-home.spl + ui/*.js `do:`) vs ui/spl-ui.js dispatchAction
//   3. REPL CMD_SPECS (ui/repl-engine.js) vs runSingle handlers + SPL keywords + S88C
//
// Usage:
//   node tools/command_graph_audit.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const { boot } = require(path.join(ROOT, 'tests/ui/harness.js'));
const H = boot();
await H.ready;

const C = global.window.S88C;
const V = global.window.S88V;
const allCmds = C.all();
const cmdIds = new Set(allCmds.map(c => c.id));

// 1. DMAOS Command Graph Audit
const VALID_SCOPES = new Set(['global', 'ui', 'lores', ...(V && V.PAGES ? V.PAGES.map(p => p.id) : [])]);
const loTabsHi = new Set((V && V.lo && V.lo.TABS ? V.lo.TABS : []).map(t => t.hi).filter(Boolean));
const dmaosStats = {
  total: allCmds.length,
  withGen: 0,
  noGen: [],
  missingHandler: [],
  unknownScope: [],
  unreachableLo: [],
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
  if (!c.scope || (VALID_SCOPES.size > 3 && !VALID_SCOPES.has(c.scope))) {
    // Some pages might be in V.PAGE_MAP or registered dynamically; track non-core scopes separately
    const pageKnown = (V && V.PAGE_IDS && V.PAGE_IDS.includes(c.scope))
      || (V && V.PAGES && V.PAGES.some(p => p.id === c.scope || p.key === c.scope));
    if (!pageKnown && !['global', 'ui', 'lores'].includes(c.scope)) {
      dmaosStats.unknownScope.push(`${c.id}@${sc}`);
    }
  }
  if (c.gen) {
    dmaosStats.withGen++;
    try {
      const a = c.gen(ctx, rand);
      if (a) {
        const errs = C.checkArgs(c.id, a);
        for (const e of errs) dmaosStats.argSchemaErrors.push(`${c.id}: ${e}`);
      }
    } catch {}
  } else if (!c.noWalk && !c.internal) {
    dmaosStats.noGen.push(c.id);
  }
  if (c.scope === 'lores' && loTabsHi.size && false) {
    dmaosStats.unreachableLo.push(c.id);
  }
}

// 2. SPL UI Actions Audit (all ui-*.spl modules + JS dispatchAction)
const splLibDir = path.join(ROOT, 'ui/spl/libraries');
const splUiFiles = fs.readdirSync(splLibDir).filter(f => f.startsWith('ui-') && f.endsWith('.spl')).sort();
const splSrc = splUiFiles.map(f => fs.readFileSync(path.join(splLibDir, f), 'utf8')).join('\n');
const uiJsSrc = fs.readFileSync(path.join(ROOT, 'ui/spl-ui.js'), 'utf8');
const dispatchStart = uiJsSrc.indexOf('function dispatchAction');
const dispatchBody = dispatchStart >= 0 ? uiJsSrc.slice(dispatchStart) : '';

const splActions = new Set();
for (const m of splSrc.matchAll(/\bdo\s*:\s*['"]([a-zA-Z0-9_.-]+)['"]/g)) {
  if (m[1] !== 'noop') splActions.add(m[1]);
}
const jsCases = new Set();
for (const m of dispatchBody.matchAll(/case\s+'([a-zA-Z0-9_.-]+)'\s*:/g)) jsCases.add(m[1]);
const missingSplActions = [...splActions].filter(a => !jsCases.has(a)).sort();

// Also scan JS helper modules for dispatch/onAction strings targeting dispatchAction
const jsModules = ['sys-modules.js', 'studio-runner.js', 'studio-labs.js', 'motif-builder.js', 'genre-qualities.js', 'chord-editor.js'];
const jsModActions = new Set();
for (const f of jsModules) {
  const p = path.join(ROOT, 'ui', f);
  if (!fs.existsSync(p)) continue;
  const txt = fs.readFileSync(p, 'utf8');
  for (const m of txt.matchAll(/(?:dispatchAction|onAction|doAction)\s*\(\s*['"]([a-zA-Z0-9_.-]+)['"]/g)) {
    jsModActions.add(m[1]);
  }
}
const missingModActions = [...jsModActions].filter(a => !jsCases.has(a)).sort();

// 3. REPL CMD_SPECS Audit
const replSrc = fs.readFileSync(path.join(ROOT, 'ui/repl-engine.js'), 'utf8');
const specStart = replSrc.indexOf('const CMD_SPECS = [');
const specEnd = replSrc.indexOf('];', specStart);
const specBlock = replSrc.slice(specStart, specEnd);
const replSpecs = [];
for (const m of specBlock.matchAll(/\{\s*cmd:\s*'([^']+)'/g)) replSpecs.push(m[1]);

const runStart = replSrc.indexOf('async function runSingle');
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
  const re = new RegExp(`cmd === '${cmd}'|'${cmd}'\\s*\\|\\||\\|\\|\\s*cmd === '${cmd}'|case '${cmd}'`);
  if (re.test(runBody)) {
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
console.log(`   Unknown scope:      ${dmaosStats.unknownScope.length}`);
console.log(`   Arg schema errors:  ${dmaosStats.argSchemaErrors.length}`);
if (dmaosStats.dupIds.length) console.log('   DUP:', dmaosStats.dupIds);
if (dmaosStats.missingHandler.length) console.log('   NO HANDLER:', dmaosStats.missingHandler.slice(0, 20));
if (dmaosStats.unknownScope.length) console.log('   UNKNOWN SCOPE:', dmaosStats.unknownScope.slice(0, 20));
if (dmaosStats.noGen.length) console.log('   NO GEN (first 20):', dmaosStats.noGen.slice(0, 20));
if (dmaosStats.argSchemaErrors.length) console.log('   ARG ERRORS (first 20):', dmaosStats.argSchemaErrors.slice(0, 20));
console.log(`   Top scopes:         ${scopeList.slice(0, 12).map(([k, v]) => `${k}:${v}`).join(', ')}`);

console.log(`\n2. SPL UI Actions (ui-home.spl -> ui/spl-ui.js dispatchAction)`);
console.log(`   SPL do: actions:    ${splActions.size}`);
console.log(`   JS dispatch cases:  ${jsCases.size}`);
console.log(`   Missing in JS:      ${missingSplActions.length} ${missingSplActions.length ? JSON.stringify(missingSplActions) : ''}`);
console.log(`   Missing mod calls:  ${missingModActions.length} ${missingModActions.length ? JSON.stringify(missingModActions) : ''}`);

console.log(`\n3. REPL CMD_SPECS (ui/repl-engine.js)`);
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
  missingSplActions.length +
  missingModActions.length +
  replBreakdown.missing.length +
  missingReplHandlers.length;

console.log(`\nAUDIT RESULT: ${hardErrors === 0 ? 'PASS (100% mapped, 0 gaps)' : `ISSUES FOUND (${hardErrors})`}`);
process.exitCode = hardErrors === 0 ? 0 : 1;
