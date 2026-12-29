// Machine proofs for the Stellate 88 SDK kits (docs/TYPES.md):
//   1. Bidirectional .mjs <-> .d.ts compatibility (every export, parameter, return, both ways)
//   2. Public surface hygiene (no `any`, `Function`, bare `: object`, or undeclared cross-kit .d.ts imports)
//   3. Complete package.json & per-kit exports maps (every entry has `types` and `import`)
//   4. Handbook & SKILL.md code example compilation (generics inferred without explicit type args)
// Run via `npm run kits:check` or `node tools/kits-parity.mjs`.
import ts from 'typescript-api';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TSC_BIN = path.join(ROOT, 'node_modules/.bin/tsc');

/**
 * Recursively collect files matching a predicate under dir.
 * @param {string} dir
 * @param {(rel: string) => boolean} pred
 * @param {string[]} [out]
 * @returns {string[]}
 */
function walk(dir, pred, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, pred, out);
    else {
      const rel = path.relative(ROOT, full).replace(/\\/g, '/');
      if (pred(rel)) out.push(rel);
    }
  }
  return out.sort();
}

/**
 * 1. Check bidirectional .mjs <-> .d.ts compatibility for every .mjs/.d.ts pair under kits/.
 * Copies kits/ into a temp mirror inside the repo's parent resolution tree (temp folder with
 * symlinked ui/, types/, tools/, node_modules/) where every sibling `.d.ts` is renamed to
 * `*.decl.d.ts` so `tsc` infers types directly from `.mjs` without shadowing, then checks:
 *   - `.mjs` compiles with 0 errors under full strict flags
 *   - `keyof Impl === keyof Decl` (no extra or missing value exports)
 *   - For every export K: `Impl[K]` assignable to `Decl[K]` AND `Decl[K]` assignable to `Impl[K]`.
 * @returns {string[]}
 */
function checkBidirectionalParity() {
  const errors = [];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's88-kits-parity-'));
  try {
    // Symlink sibling directories so relative imports (`../../ui/...`, `../../types/...`) resolve identically.
    for (const dir of ['ui', 'types', 'tools', 'library', 'node_modules', 'package.json']) {
      const src = path.join(ROOT, dir);
      if (fs.existsSync(src)) fs.symlinkSync(src, path.join(tmp, dir));
    }

    const kitFiles = walk(path.join(ROOT, 'kits'), rel => /\.(?:mjs|d\.ts|json)$/.test(rel));
    /** @type {Array<{ base: string; mjs: string; decl: string }>} */
    const pairs = [];
    const dtsSet = new Set(kitFiles.filter(f => f.endsWith('.d.ts')));

    for (const decl of dtsSet) {
      if (!kitFiles.includes(decl.replace(/\.d\.ts$/, '.mjs'))) {
        errors.push(decl + ': missing implementation');
      }
    }
    for (const rel of kitFiles) {
      const srcPath = path.join(ROOT, rel);
      const raw = fs.readFileSync(srcPath, 'utf8');
      if (rel.endsWith('.d.ts')) {
        // Keep a `.decl.d.ts` copy for every `.d.ts` file (and rewrite local relative `./x.js` and `../kit/x.js`
        // imports inside kits/ to `*.decl.js` so `.decl.d.ts` forms a self-contained declaration graph).
        const declRel = rel.replace(/\.d\.ts$/, '.decl.d.ts');
        const rewritten = raw.replace(
          /(from\s+['"]|import\(\s*['"])(\.\.?\/[^'"]+?)\.js(['"])/g,
          (whole, pre, target, post) => {
            const resolved = path.relative(ROOT, path.resolve(path.dirname(srcPath), target + '.d.ts')).replace(/\\/g, '/');
            if (dtsSet.has(resolved)) return `${pre}${target}.decl.js${post}`;
            return whole;
          },
        );
        const dest = path.join(tmp, declRel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, rewritten);
      } else if (rel.endsWith('.mjs')) {
        // Rewrite JSDoc `import('./foo.d.ts')` / `import('./foo.js')` type imports that point to a kit `.d.ts`
        // so they point to `.decl.d.ts`, while runtime ESM imports stay pointing to `.mjs`!
        const rewritten = raw.replace(
          /(import\(\s*['"])(\.\.?\/[^'"]+?)(?:\.d\.ts|\.js)(['"]\s*\))/g,
          (whole, pre, target, post) => {
            const resolved = path.relative(ROOT, path.resolve(path.dirname(srcPath), target + '.d.ts')).replace(/\\/g, '/');
            if (dtsSet.has(resolved)) return `${pre}${target}.decl.d.ts${post}`;
            return whole;
          },
        );
        const dest = path.join(tmp, rel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, rewritten);

        const twinDts = rel.replace(/\.mjs$/, '.d.ts');
        if (!dtsSet.has(twinDts)) errors.push(rel + ': missing declaration');
        else {
          pairs.push({
            base: rel.replace(/\.mjs$/, ''),
            mjs: rel,
            decl: twinDts.replace(/\.d\.ts$/, '.decl.js'),
          });
        }
      } else {
        const dest = path.join(tmp, rel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(srcPath, dest);
      }
    }

    // Generate bidirectional type-equality assertions for every .mjs <-> .d.ts pair.
    // Both assignments together prove:
    //   1. Exact export key equality (no missing or extra value exports either way)
    //   2. Mutual assignability for every export, parameter, and return type.
    const harnessLines = [
      // Callable assignment accepts extra optional arguments and discarded
      // returns. Compare the tuples and results as values as well.
      'type Signature<T> = T extends (...a: infer A) => infer R',
      '  ? [A, R, keyof Awaited<R>] : [T, keyof T];',
      // Test each key explicitly. Assigning two mapped types can make tsc
      // compare the original namespaces and skip their mapped signatures.
      'type Diff<T, U> = { [K in keyof T]: K extends keyof U',
      '  ? Signature<T[K]> extends Signature<U[K]> ? never : K',
      '  : K }[keyof T];',
      'type Check<D extends never> = D;',
      '',
    ];

    pairs.forEach((p, idx) => {
      harnessLines.push(`import type * as Impl_${idx} from './${p.mjs}';`);
      harnessLines.push(`import type * as Decl_${idx} from './${p.decl}';`);
      harnessLines.push(`declare const impl_${idx}: typeof Impl_${idx};`);
      harnessLines.push(`declare const decl_${idx}: typeof Decl_${idx};`);
      for (const [a, b] of [['Impl', 'Decl'], ['Decl', 'Impl']]) {
        const diff = `Diff<typeof ${a}_${idx}, typeof ${b}_${idx}>`;
        harnessLines.push(`export type Check${a}${idx} = Check<${diff}>;`);
      }
      harnessLines.push(`export const implToDecl_${idx}: typeof Decl_${idx} = impl_${idx};`);
      harnessLines.push(`export const declToImpl_${idx}: typeof Impl_${idx} = decl_${idx};`);
    });

    const harnessPath = path.join(tmp, '__parity.ts');
    fs.writeFileSync(harnessPath, harnessLines.join('\n') + '\n');

    const cfgPath = path.join(tmp, 'tsconfig.parity.json');
    fs.writeFileSync(cfgPath, JSON.stringify({
      compilerOptions: {
        allowJs: true,
        checkJs: true,
        noEmit: true,
        strict: true,
        noPropertyAccessFromIndexSignature: true,
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: true,
        noImplicitReturns: true,
        noFallthroughCasesInSwitch: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        useUnknownInCatchVariables: true,
        target: 'ES2022',
        lib: ['ES2022', 'DOM'],
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        skipLibCheck: false,
        types: [],
      },
      include: ['tools/types/node-builtins.d.ts', 'kits/**/*.mjs', 'kits/**/*.decl.d.ts', '__parity.ts'],
    }, null, 2));

    const res = spawnSync(TSC_BIN, ['-p', cfgPath], { cwd: tmp, encoding: 'utf8', maxBuffer: 1 << 28 });
    if (res.error) {
      errors.push(`parity: failed to run tsc: ${res.error.message}`);
    } else if (res.status !== 0) {
      // Report config/global errors and every diagnostic in kits/, __parity.ts, or our ui/lib .d.ts files.
      const rawLines = (res.stdout || res.stderr || '').split('\n');
      let keeping = false;
      let sawAnyDiagnostic = false;
      for (const line of rawLines) {
        if (/^error TS\d+:/.test(line)) {
          errors.push(`parity: ${line}`);
          sawAnyDiagnostic = true;
          keeping = false;
          continue;
        }
        const m = /^(.+?)\((\d+,\d+)\): error (TS\d+): (.*)$/.exec(line);
        if (m) {
          sawAnyDiagnostic = true;
          const file = (m[1] || '').replace(/\\/g, '/');
          keeping = file.includes('/kits/') || file.startsWith('kits/') || file.endsWith('__parity.ts')
            || /ui\/lib\/(?:music|ops|audio-visuals|plain)\/index\.d\.ts$/.test(file);
          if (keeping) {
            const short = file.includes('/kits/') ? 'kits/' + file.split('/kits/')[1] : path.basename(file);
            errors.push(`parity: ${short}(${m[2]}): ${m[3]}: ${m[4]}`);
          }
        } else if (keeping && /^\s+/.test(line) && line.trim()) {
          errors.push(`parity:   ${line.trim()}`);
        }
      }
      if (!sawAnyDiagnostic) {
        errors.push(`parity: tsc exited with status ${res.status}: ${(res.stderr || res.stdout || '').trim()}`);
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  return errors;
}

/**
 * 2. Verify public surface hygiene across kits/*.d.ts and Stellate-owned ui/lib/*.d.ts,
 * plus verify .d.ts cross-kit imports match kits/manifest.json `uses`.
 * @returns {string[]}
 */
function checkSurfaceHygiene() {
  const errors = [];
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'kits/manifest.json'), 'utf8'));
  /** @type {Map<string, { id: string; uses: string[] }>} */
  const byId = new Map(manifest.kits.map((/** @type {{ id: string; uses: string[] }} */ k) => [k.id, k]));

  const dtsFiles = [
    ...walk(path.join(ROOT, 'kits'), rel => rel.endsWith('.d.ts')),
    'ui/lib/music/index.d.ts',
    'ui/lib/ops/index.d.ts',
    'ui/lib/audio-visuals/index.d.ts',
    'ui/lib/plain/index.d.ts',
  ].filter(rel => fs.existsSync(path.join(ROOT, rel)));

  for (const rel of dtsFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, ' ');
    if (/(?<=[:<{,|&(\[\s])any\b(?![\w$:])|\bany\[\]/.test(code)) {
      errors.push(`${rel}: contains \`any\` in public declaration`);
    }
    if (/\bFunction\b/.test(code)) {
      errors.push(`${rel}: contains loose \`Function\` type in public declaration`);
    }
    if (/:\s*object\b|<\s*object\s*>/.test(code)) {
      errors.push(`${rel}: contains loose \`object\` type in public declaration`);
    }
    if (/\bRecord\s*<\s*(?:string|PropertyKey)\s*,\s*unknown\s*>|\[\s*\w+\s*:\s*string\s*\]\s*:\s*unknown\b/.test(code)) {
      errors.push(`${rel}: contains open unknown record type in public declaration`);
    }

    // Check cross-kit .d.ts imports against manifest.json `uses`
    if (rel.startsWith('kits/')) {
      const seg = rel.split('/')[1] || '';
      const kit = byId.get(seg);
      if (kit) {
        const dir = path.dirname(path.join(ROOT, rel));
        for (const m of src.matchAll(/(?:from\s+|import\(\s*)['"](\.[^'"]+)['"]/g)) {
          const spec = m[1] || '';
          const resolved = path.relative(ROOT, path.resolve(dir, spec)).replace(/\\/g, '/');
          if (resolved.startsWith('kits/')) {
            const other = resolved.split('/')[1] || '';
            if (other && other !== kit.id && byId.has(other) && !kit.uses.includes(other)) {
              errors.push(`${rel}: imports undeclared kit '${other}' (not in ${kit.id}.uses)`);
            }
          }
        }
      }
    }
  }
  return errors;
}

/**
 * 3. Verify package.json exports and every kits/<id>/package.json exports have matching types + import.
 * @returns {string[]}
 */
function checkExportsMaps() {
  const errors = [];
  const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  for (const [key, entry] of Object.entries(rootPkg.exports || {})) {
    if (!entry || typeof entry !== 'object') {
      errors.push(`package.json exports["${key}"] must be an object with types and import`);
      continue;
    }
    const rec = /** @type {Record<string, unknown>} */ (entry);
    for (const field of ['types', 'import']) {
      const target = rec[field];
      if (typeof target !== 'string' || !fs.existsSync(path.join(ROOT, target))) {
        errors.push(`package.json exports["${key}"].${field} missing or not found: ${String(target)}`);
      }
    }
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'kits/manifest.json'), 'utf8'));
  for (const k of manifest.kits) {
    const kpPath = path.join(ROOT, 'kits', k.id, 'package.json');
    if (!fs.existsSync(kpPath)) {
      errors.push('Missing ' + kpPath);
      continue;
    }
    const kp = JSON.parse(fs.readFileSync(kpPath, 'utf8'));
    if (!kp.exports || !kp.exports['.']) {
      errors.push(`kits/${k.id}/package.json must define exports["."]`);
      continue;
    }
    for (const [sub, entry] of Object.entries(kp.exports)) {
      const rec = /** @type {Record<string, unknown>} */ (entry);
      for (const field of ['types', 'import']) {
        const target = rec[field];
        if (typeof target !== 'string' || !fs.existsSync(path.join(ROOT, 'kits', k.id, target))) {
          errors.push(`kits/${k.id}/package.json exports["${sub}"].${field} missing or not found: ${String(target)}`);
        }
      }
    }
  }
  return errors;
}

/**
 * 4. Extract and compile every JS/TS code example in kits/*\/SKILL.md and docs/handbook/*.md
 * under strict TypeScript so generics are proven to infer without explicit type annotations.
 * @returns {{ errors: string[]; count: number }}
 */
function checkHandbookExamples() {
  const errors = [];
  const mdFiles = [
    ...walk(path.join(ROOT, 'kits'), rel => rel.endsWith('/SKILL.md')),
    ...walk(path.join(ROOT, 'docs/handbook'), rel => rel.endsWith('.md')),
  ];

  /** @type {Array<{ source: string; index: number; lang: string; code: string }>} */
  const examples = [];
  for (const rel of mdFiles) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    let idx = 0;
    for (const m of text.matchAll(/```(js|mjs|ts|mts)\n([\s\S]*?)```/g)) {
      const lang = m[1] || 'js';
      const body = (m[2] || '').trim();
      // Only compile executable SDK kit examples that import from kits or stellate88
      if (!/from\s+['"](?:\.{1,2}\/|stellate88\/)/.test(body)) continue;
      examples.push({ source: rel, index: ++idx, lang, code: body });
    }
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's88-examples-'));
  try {
    // Provide minimal stub declarations for repo-internal helpers used in doc examples (e.g. ./tools/spl_tests.mjs).
    fs.mkdirSync(path.join(tmp, 'tools'), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, 'tools/spl_tests.d.mts'),
      [
        "import type { InstrumentInterpreter } from 'stellate88/instrument-kit';",
        'export declare function language(): { S88Spl: InstrumentInterpreter };',
        '',
      ].join('\n'),
    );

    const files = [];
    for (const ex of examples) {
      const ext = ex.lang === 'ts' || ex.lang === 'mts' ? '.mts' : '.mjs';
      const slug = ex.source.replace(/[^\w]+/g, '_') + `_${ex.index}${ext}`;
      const rewritten = ex.code
        .replace(/from\s+['"](?:\.\.?\/)+kits\/index\.mjs['"]/g, "from 'stellate88/kits'")
        .replace(/from\s+['"]\.\/kits\/index\.mjs['"]/g, "from 'stellate88/kits'")
        .replace(/from\s+['"](?:\.\.?\/)+kits\/([\w-]+)\/index\.mjs['"]/g, "from 'stellate88/$1'")
        .replace(/from\s+['"]\.\/kits\/([\w-]+)\/index\.mjs['"]/g, "from 'stellate88/$1'")
        .replace(/from\s+['"]\.\/index\.mjs['"]/g, () => {
          const kitId = ex.source.split('/')[1] || 'kits';
          return `from 'stellate88/${kitId}'`;
        });
      const outPath = path.join(tmp, slug);
      fs.writeFileSync(outPath, `// Extracted from ${ex.source} #${ex.index}\n${rewritten}\nexport {};\n`);
      files.push(slug);
    }

    const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    /** @type {Record<string, string[]>} */
    const paths = {};
    for (const [sub, entry] of Object.entries(rootPkg.exports || {})) {
      const rec = /** @type {{ types?: string }} */ (entry);
      if (!rec.types) continue;
      const spec = 'stellate88/' + sub.replace(/^\.\//, '');
      paths[spec] = [path.join(ROOT, rec.types)];
    }

    const cfgPath = path.join(tmp, 'tsconfig.examples.json');
    fs.writeFileSync(cfgPath, JSON.stringify({
      compilerOptions: {
        allowJs: true,
        checkJs: true,
        strict: true,
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: true,
        noPropertyAccessFromIndexSignature: true,
        noImplicitReturns: true,
        noFallthroughCasesInSwitch: true,
        useUnknownInCatchVariables: true,
        noEmit: true,
        target: 'ES2022',
        lib: ['ES2022', 'DOM'],
        module: 'ESNext',
        moduleResolution: 'Bundler',
        skipLibCheck: false,
        types: [],
        paths,
      },
      include: [path.join(ROOT, 'tools/types/node-builtins.d.ts'), '*.mjs', '*.mts'],
    }, null, 2));

    const res = spawnSync(TSC_BIN, ['-p', cfgPath], { cwd: tmp, encoding: 'utf8', maxBuffer: 1 << 28 });
    if (res.error || (res.status !== 0 && !res.stdout && !res.stderr)) {
      errors.push('examples: compiler did not finish');
    } else if (res.status !== 0) {
      for (const line of (res.stdout || res.stderr || '').split('\n').filter(Boolean).slice(0, 40)) {
        errors.push(`example: ${line}`);
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  return { errors, count: examples.length };
}

// Page libraries are populated by side effects on globalThis. Check the
// declared members against the loaded values, even for untyped globals.
async function checkLibraries() {
  const files = ['music', 'ops', 'audio-visuals']
    .map(name => path.join(ROOT, 'ui/lib', name, 'index.d.ts'))
    .filter(file => fs.existsSync(file));
  const program = ts.createProgram(files, { types: [], target: ts.ScriptTarget.ES2022 });
  const checker = program.getTypeChecker();
  /** @type {string[]} */
  const errors = [];

  /** @param {ts.Symbol} symbol @param {unknown} value
   * @param {string} label @param {boolean} inspect */
  function verify(symbol, value, label, inspect) {
    if (symbol.flags & ts.SymbolFlags.Optional && value === undefined) return;
    const type = checker.getTypeOfSymbol(symbol);
    if (value == null) errors.push(label + ' is missing at runtime');
    else if (type.getCallSignatures().length) {
      if (typeof value !== 'function') errors.push(label + ' must be callable');
    } else if (checker.isArrayType(type)) {
      if (!Array.isArray(value)) errors.push(label + ' must be an array');
    } else if (inspect && typeof value === 'object') {
      for (const key of type.getProperties()) {
        verify(key, Reflect.get(value, key.name), label + '.' + key.name, false);
      }
    }
  }

  for (const file of files) {
    const source = program.getSourceFile(file);
    const module = source && checker.getSymbolAtLocation(source);
    if (!module) throw Error('Cannot read ' + file);
    const runtime = await import(file.replace(/\.d\.ts$/, '.mjs'));
    for (const symbol of checker.getExportsOfModule(module)) {
      if (!(symbol.flags & ts.SymbolFlags.Value)) continue;
      verify(symbol, runtime[symbol.name], path.relative(ROOT, file) + ' ' + symbol.name, true);
    }
  }
  return errors;
}

const t0 = Date.now();
const parityErrors = checkBidirectionalParity();
const hygieneErrors = checkSurfaceHygiene();
const exportErrors = checkExportsMaps();
const { errors: exampleErrors, count: exampleCount } = checkHandbookExamples();
const allErrors = [...await checkLibraries(), ...parityErrors, ...hygieneErrors, ...exportErrors, ...exampleErrors];

if (allErrors.length) {
  console.error(`kits parity failed (${allErrors.length} issue${allErrors.length === 1 ? '' : 's'}):`);
  for (const e of allErrors) console.error('  - ' + e);
  process.exit(1);
}
console.log(
  `kits parity: ok (${((Date.now() - t0) / 1000).toFixed(2)}s; bidirectional .mjs<->.d.ts checks passed, surface clean, exports maps valid, ${exampleCount} handbook examples compiled)`
);
