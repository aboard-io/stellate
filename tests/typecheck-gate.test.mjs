// Proves that the unified typecheck gate (tools/typecheck.mjs) catches planted faults:
// new errors, increased error/any counts, @ts-nocheck, @ts-ignore, illegal @ts-expect-error,
// noUncheckedIndexedAccess violations, and broken .d.ts files (skipLibCheck: false).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { evaluateLedger, runTypecheck, scanSource } from '../tools/typecheck.mjs';

test('scanSource detects JSDoc/TS any and directives without prose false positives', () => {
  const cleanJs = '// Use any note here, without annotations.\n/** @param {number} n */\nexport const f = n => n + 1;\n';
  assert.deepEqual(scanSource('ui/example.js', cleanJs), { any: 0, nocheck: 0, ignore: 0, expectError: 0 });

  const badJs = '// @ts-nocheck\n// @ts-ignore\n// @ts-expect-error\n/** @param {any} x @returns {Record<string, any>} */\nexport const g = x => x;\n';
  assert.deepEqual(scanSource('ui/example.js', badJs), { any: 2, nocheck: 1, ignore: 1, expectError: 1 });

  const refusalTs = '// @ts-expect-error bad call\nfn(123);\n';
  assert.deepEqual(scanSource('tests/kits-consumer.mts', refusalTs), { any: 0, nocheck: 0, ignore: 0, expectError: 0 });

  const badDts = 'export declare function h(x: any, y: any[]): Record<string, any>;\n';
  assert.deepEqual(scanSource('ui/types/bad.d.ts', badDts), { any: 3, nocheck: 0, ignore: 0, expectError: 0 });
});

test('evaluateLedger enforces ratchet and zero tolerance on new files and kits', () => {
  const ledger = {
    'ui/old.js': { errors: 5, any: 2 },
  };
  assert.equal(evaluateLedger({ 'ui/old.js': { errors: 5, any: 2 } }, ledger).failures.length, 0);
  assert.equal(evaluateLedger({ 'ui/old.js': { errors: 4, any: 2 } }, ledger).improved.length, 1);
  assert.equal(evaluateLedger({ 'ui/old.js': { errors: 0, any: 0 } }, ledger).cleared.length, 1);

  // Planted regressions
  assert.ok(evaluateLedger({ 'ui/old.js': { errors: 6, any: 2 } }, ledger).failures.length > 0);
  assert.ok(evaluateLedger({ 'ui/old.js': { errors: 5, any: 3 } }, ledger).failures.length > 0);
  assert.ok(evaluateLedger({ 'ui/old.js': { errors: 0, any: 2, nocheck: 1 } }, ledger).failures.length > 0);
  assert.ok(evaluateLedger({ 'ui/old.js': { errors: 5, any: 2, ignore: 1 } }, ledger).failures.length > 0);
  assert.ok(evaluateLedger({ 'ui/new.js': { errors: 1, any: 0 } }, ledger).failures.length > 0);
  assert.ok(evaluateLedger({ 'ui/new.js': { errors: 0, any: 1 } }, ledger).failures.length > 0);
  assert.ok(evaluateLedger({ 'kits/foo/index.mjs': { errors: 1, any: 0 } }, { 'kits/foo/index.mjs': { errors: 5, any: 0 } }).failures.length > 0);
});

test('runTypecheck fails end-to-end on planted faults in an isolated workspace', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's88-gate-test-'));
  try {
    const strictOpts = {
      allowJs: true,
      checkJs: true,
      noEmit: true,
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      noImplicitReturns: true,
      noFallthroughCasesInSwitch: true,
      noUnusedLocals: true,
      noUnusedParameters: true,
      useUnknownInCatchVariables: true,
      target: 'es2022',
      types: [],
      skipLibCheck: false,
    };
    const writeJson = (/** @type {string} */ rel, /** @type {unknown} */ data) => {
      const p = path.join(tmp, rel);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, JSON.stringify(data, null, 2));
    };
    const writeFile = (/** @type {string} */ rel, /** @type {string} */ text) => {
      const p = path.join(tmp, rel);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, text);
    };

    writeJson('tsconfig.all-ui.json', { compilerOptions: { ...strictOpts, lib: ['es2022', 'dom'] }, include: ['ui/types/*.d.ts', 'ui/clean.js'] });
    writeJson('tsconfig.worklet.json', { compilerOptions: { ...strictOpts, lib: ['es2022'] }, files: ['ui/types/worklet.d.ts', 'ui/worklet.js'] });
    writeJson('tsconfig.workers.json', { compilerOptions: { ...strictOpts, lib: ['es2022', 'webworker'] }, files: ['ui/sw.js'] });
    writeJson('tsconfig.tools.json', { compilerOptions: { ...strictOpts, lib: ['es2022'], module: 'nodenext', moduleResolution: 'nodenext' }, files: ['tools/clean.mjs'] });
    writeJson('tsconfig.tests.json', { compilerOptions: { ...strictOpts, lib: ['es2022'], module: 'nodenext', moduleResolution: 'nodenext' }, files: ['tests/clean.mjs'] });
    writeJson('tsconfig.kits.json', { compilerOptions: { ...strictOpts, allowJs: false, checkJs: false, lib: ['es2022'], module: 'nodenext', moduleResolution: 'nodenext' }, files: ['kits/clean.d.ts'] });

    writeFile('ui/types/worklet.d.ts', 'declare const S88WorkletReady: boolean;\n');
    writeFile('ui/worklet.js', 'export const ready = true;\n');
    writeFile('ui/sw.js', 'export const version = 1;\n');
    writeFile('ui/clean.js', '/** @param {number} a @returns {number} */\nexport function inc(a) { return a + 1; }\n');
    writeFile('tools/clean.mjs', 'export const ok = true;\n');
    writeFile('tests/clean.mjs', 'export const ok = true;\n');
    writeFile('kits/clean.d.ts', 'export declare const ok: boolean;\n');
    writeJson('tools/types-ledger.json', { schemaVersion: 1, files: {} });

    const ledgerPath = path.join(tmp, 'tools/types-ledger.json');
    const clean = await runTypecheck({ root: tmp, ledgerPath });
    assert.equal(clean.ok, true, 'baseline clean workspace should pass');

    // 1. Plant a noUncheckedIndexedAccess violation
    writeFile('ui/clean.js', '/** @param {number[]} xs @returns {number} */\nexport function first(xs) { return xs[0] + 1; }\n');
    const badIndex = await runTypecheck({ root: tmp, ledgerPath });
    assert.equal(badIndex.ok, false, 'noUncheckedIndexedAccess fault must fail');

    // 2. Plant an `any` annotation
    writeFile('ui/clean.js', '/** @param {any} x */\nexport function id(x) { return x; }\n');
    const badAny = await runTypecheck({ root: tmp, ledgerPath });
    assert.equal(badAny.ok, false, 'planted any must fail');

    // 3. Plant a `@ts-nocheck` directive
    writeFile('ui/clean.js', '// @ts-nocheck\nexport const x = 1;\n');
    const badNocheck = await runTypecheck({ root: tmp, ledgerPath });
    assert.equal(badNocheck.ok, false, 'planted @ts-nocheck must fail');

    // 4. Plant a broken .d.ts (proves skipLibCheck: false)
    writeFile('ui/clean.js', 'export const x = 1;\n');
    writeFile('ui/types/broken.d.ts', 'export interface Bad { x: NonExistentType; }\n');
    const badDts = await runTypecheck({ root: tmp, ledgerPath });
    assert.equal(badDts.ok, false, 'broken .d.ts must fail with skipLibCheck: false');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
