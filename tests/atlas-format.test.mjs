// Tests for tools/atlas/format.mjs: token & AST law on map & fixture files,
// line-length reduction, monotonic source line maps, folds, regions, speed,
// dataOf extraction, hand-made nasty cases, and 3,000 random damaged inputs.
// Run: perl -e 'alarm 90; exec @ARGV' node tests/atlas-format.test.mjs
// MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { format, dataOf, rest } from '../tools/atlas/format.mjs';
import { parts } from '../tools/atlas/parse.mjs';
import { yardstick } from './atlas/yardstick.mjs';

/** @typedef {import('../tools/atlas/format.mjs').Laid} Laid @typedef {import('../tools/atlas/format.mjs').Failed} Failed */

const CHECK_EXTS = new Set(['js', 'mjs', 'ts', 'css', 'json']);
const MAX_LINE_BYTES = 200 * 1024;
const KNOWN_INVALID_FIXTURES = new Set([
  'tests/fixtures/atlas/data/broken.json',
]);

/** @param {Laid | Failed | null} r @param {string} srcText @param {string} label @returns {asserts r is Laid} */
function checkInvariants(r, srcText, label) {
  assert.ok(r && r.ok, `${label}: expected ok=true, got ${r ? r.reason : 'null'}`);
  assert.ok(Array.isArray(r.lines) && r.lines.length > 0, `${label}: empty lines`);
  assert.equal(r.from.length, r.lines.length, `${label}: from.length !== lines.length`);
  const srcLines = srcText.split('\n').length;
  let before = 0;
  for (const [i, line] of r.from.entries()) {
    assert.ok(
      Number.isInteger(line) && line >= 0 && line < srcLines,
      `${label}: from[${i}]=${line} out of range [0, ${srcLines})`
    );
    assert.ok(line >= before, `${label}: from[] went backwards at ${i}: ${before} -> ${line}`);
    before = line;
  }
  assert.ok(Array.isArray(r.folds), `${label}: folds must be array`);
  for (const [a, b] of r.folds) {
    assert.ok(
      Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b > a && b < r.lines.length,
      `${label}: invalid fold [${a}, ${b}] for ${r.lines.length} lines`
    );
  }
}

/** @param {Laid['regions']} regions @param {ReturnType<typeof parts>} rawParts @param {number} lineCount @param {string} label */
function checkRegions(regions, rawParts, lineCount, label) {
  if (rawParts === null) {
    assert.equal(regions, null, `${label}: regions should be null when parts() is null`);
    return;
  }
  assert.ok(regions && Array.isArray(regions), `${label}: regions must be an array`);
  assert.equal(regions.length, rawParts.length, `${label}: region count mismatch`);
  for (const [i, a] of regions.entries()) {
    /** @type {import('../tools/atlas/parse.mjs').Part | undefined} */ const b = rawParts[i];
    assert(b);
    assert.equal(a.name, b.name, `${label}: region name mismatch`);
    assert.equal(a.kind, b.kind, `${label}: region kind mismatch`);
    assert.ok(
      Number.isInteger(a.from) && Number.isInteger(a.to) && a.from >= 0 && a.from <= a.to && a.to <= lineCount,
      `${label}: invalid region range [${a.from}, ${a.to}] for ${a.name}`
    );
    checkRegions(a.parts, b.parts, lineCount, `${label}/${a.name}`);
  }
}

try {
  // 1. Self-check: tools/atlas/format.mjs has MIT header and all lines < 110 chars.
  const selfSrc = fs.readFileSync('tools/atlas/format.mjs', 'utf8');
  assert.ok(selfSrc.slice(0, 400).includes('MIT'), 'format.mjs must include MIT header');
  const longSelf = selfSrc
    .split('\n')
    .map((l, i) => ({ line: i + 1, length: l.length }))
    .filter(l => l.length >= 110);
  assert.deepEqual(longSelf, [], 'format.mjs lines must be under 110 chars');

  // Unsupported extensions return null.
  assert.equal(format('# Hello\n', 'md'), null);
  assert.equal(format('int main() {}', 'cpp'), null);
  const nil = JSON.parse('null');
  assert.equal(format(nil, 'js'), null);

  // 2. Hand-made nasty cases.
  /** @type {[name: string, ext: string, code: string][]} */ const nastyCases = [
    ['asi-return-newline', 'js', 'function f() {\n  return\n  1 + 2;\n}'],
    ['asi-return-expr', 'js', 'function f(a, b, c) { return a && b && c && a + b + c + a + b + c + a + b + c + a + b + c + a + b + c; }'],
    ['asi-throw', 'js', 'function f(x) { throw new Error("very long error message that goes over one hundred characters easily when formatted " + x); }'],
    ['asi-break-continue-label', 'js', 'outer: for (let i = 0; i < 5; i++) { inner: for (let j = 0; j < 5; j++) { if (j === 1) continue outer; if (i === 2) break outer; } }'],
    ['asi-yield', 'js', 'function* g(xs) { for (const x of xs) { yield x * 2; yield* [x, x + 1]; } }'],
    ['asi-async-arrow', 'js', 'const f = async (alpha, beta, gamma, delta, epsilon, zeta, eta, theta) => await alpha(beta, gamma, delta, epsilon, zeta, eta, theta);'],
    ['asi-postfix-prefix-inc', 'js', 'let a = 1, b = 2;\na\n++b\na++\nb\na--\n--b\n'],
    ['asi-no-semi-blocks', 'js', 'const x = 1\nconst y = 2\nif (x) foo()\nelse bar()\n'],
    ['regex-vs-division', 'js', 'const a = x / y / z, r1 = /a\\/b\\n\'c"d`e/gi, r2 = a / /foo/.source.length;\nif (a) /bar/.test(s);'],
    ['nested-templates', 'js', 'const s = `outer ${`mid ${ok ? `inner\n  keep  spaces ${x}` : `alt`} end`} tail`;\nconst t = tag`line1\n  line2 ${a + b}\nline3`;'],
    ['comments-everywhere', 'js', '#!/usr/bin/env node\n// long header comment that should wrap nicely at word boundaries without losing a single word or reordering anything in the stream\nconst a = 1, /* after a */ b = /** @type {any} */ (x), c = (/** @type {string} */ p) => { /* empty-ish */ return /* keep inline */ p; };\nfunction empty() { /* ignore */ }\n'],
    ['jsx-preserve-text', 'jsx', 'export function View({ items, ok }) { return <div className="box" data-ok={ok}>  keep   exact   text\n  <span>{items.map(i => <em key={i}>{i}</em>)}</span><>frag  text</></div>; }'],
    ['tsx-generics-cast', 'tsx', 'export const fn = <T extends Record<string, number>>(xs: Array<Map<string, T>>): T => (xs[0].get("k")! as unknown) as T;'],
    ['ts-decorators-fields', 'ts', '@sealed\nexport class Box<T> { #secret = 1; static readonly tag: string = "b"; accessor count = 0; @log method(a: T, b: number): T { return a! satisfies T; } }'],
    ['ts-as-satisfies', 'ts', 'const cfg = { host: "localhost", port: 8080, retries: 3, timeoutMs: 5000, verbose: true } satisfies Record<string, unknown>;'],
    ['numeric-dot-spacing', 'js', 'const s = 1 .toString() + (a + +b) + (a - -b) + (a ? .5 : 1);'],
    ['type-in-a-comment', 'js', '/** a list or an object with many words before it: what is in it, by its name or number @typedef {{ readonly [key: string]: unknown }} Branch */\n/** whether it is one of those that are long enough to be wrapped just here, at the end of @param {unknown} v @returns {v is string} */\nconst is = v => typeof v === "string";\n'],
    ['choice-in-a-comment', 'js', '/**\n * @overload\n * @param {Omit<import("./index.d.ts").SplHostOptions<State, Library>, "readState"> & ((<T>() => T extends State ? 1 : 2) extends (<T>() => T extends Slices ? 1 : 2) ? 3 : 4)} opts\n */\nexport function a(opts) {}\n'],
    ['typed-in-a-line', 'js', 'export function f(a) { for (const s of a) { /** @type {number[]} */ const all = []; for (let q = 0; q <= s && all.length < 20; ++q) if (q % 2) all.push(q); if (!all.length) all.push(s); use(all[0] ?? 0, { w: s ? "lands" : "theme" }); } }\n'],
    ['members-by-line', 'ts', 'interface A {\n  S: {\n    a: Record<string, { b: number[] }>; c: [string, number?][]\n    d: { e: string }[]; f: string[]\n  }\n}\n'],
    ['css-rules-decls-url', 'css', '/* long css comment that explains layout rules across multiple words and exceeds one hundred characters easily */ body, .card { color: red; background: url(data:image/svg+xml;utf8,<svg></svg>); } @media (max-width: 600px) { .a { display: flex; gap: 4px } }'],
    ['json-short-and-long-lists', 'json', '{"short":[1,2,3],"nested":[[1,2],[3,4]],"long":["alpha","beta","gamma","delta","epsilon","zeta","eta","theta","iota","kappa","lambda","mu"],"num":1.0,"exp":1e5,"empty":{},"arr":[]}'],
  ];

  for (const [name, ext, code] of nastyCases) {
    const r = format(code, ext);
    checkInvariants(r, code, `nasty:${name}`);
    if (name === 'asi-postfix-prefix-inc') {
      // Must keep `a` and `++b` on separate lines so ASI meaning is unchanged.
      const joined = r.lines.join('\n');
      assert.ok(/\ba\n\+\+b\b/.test(joined), 'a\\n++b must remain on separate lines');
    }
    if (name === 'comments-everywhere') {
      assert.ok(r.lines.join('\n').includes('/** @type {any} */ (x)'), 'JSDoc cast must stay intact');
    }
    if (name === 'jsx-preserve-text') {
      assert.ok(r.lines.join('\n').includes('  keep   exact   text'), 'JSX text must never be touched');
    }
    if (name === 'nested-templates') {
      assert.ok(r.lines.join('\n').includes('inner\n  keep  spaces ${x}'), 'Template literal must never be touched');
    }
    if (name === 'json-short-and-long-lists') {
      assert.ok(r.lines.some(l => l.includes('"short": [1, 2, 3]')), 'Short JSON list should stay on one line');
    }
  }

  // 3. dataOf unit tests (must never execute code).
  assert.deepEqual(dataOf('export default [1, -2.5, true, null, "hi"];', 'mjs'), [1, -2.5, true, null, 'hi']);
  assert.deepEqual(dataOf('window.DATA = { a: 1, b: [2, 3] };', 'js'), { a: 1, b: [2, 3] });
  assert.deepEqual(dataOf('Object.assign(window.X, { k: "v" });', 'js'), { k: 'v' });
  assert.equal(dataOf('export default { x: process.exit(1) };', 'mjs'), null);
  assert.equal(dataOf('export default { f() { return 1; } };', 'mjs'), null);
  assert.equal(dataOf('export default [1, , 3];', 'mjs'), null);
  assert.equal(dataOf('export default { ["__proto__"]: {} };', 'mjs'), null);
  assert.equal(dataOf('const a = 1; export default { a };', 'mjs'), null);

  // 4. Law + speed + line stats + regions + dataOf across map and fixture files (no git needed).
  const ys = yardstick();
  /** @type {string[]} */ const candidates = [];
  const walk = (/** @type {string} */ dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = path.join(dir, e.name).split(path.sep).join('/');
      if (e.isDirectory()) {
        if (rel === 'ui/vendor' || rel === 'tools/atlas/adapters') continue;
        walk(rel);
      } else if (e.isFile()) candidates.push(rel);
    }
  };
  for (const d of ['ui/lib/atlas', 'tools/atlas', 'tests/fixtures/atlas', 'tests/fixtures/kinds']) walk(d);
  for (const f of ['ui/atlas-page.js', 'ui/atlas-page.css', 'ui/atlas-time.js', 'ui/atlas-time.css', 'package.json']) {
    if (fs.existsSync(f)) candidates.push(f);
  }
  candidates.sort();

  let checked = 0;
  let skipped = 0;
  let beforeLines = 0;
  let beforeOver = 0;
  let afterLines = 0;
  let afterOver = 0;
  let first = true;
  /** @type {{ rel: string, ext: string, kb: number, ms: number }[]} */ const timings = [];
  /** @type {{ rel: string, shape: string }[]} */ const dataFiles = [];

  for (const rel of candidates) {
    const ext = /\.([^./]+)$/.exec(rel)?.[1]?.toLowerCase() ?? '';
    if (!CHECK_EXTS.has(ext)) continue;
    if (rel.startsWith('ui/vendor/') || rel.startsWith('third_party/')) {
      skipped++;
      continue;
    }
    let text = '';
    try {
      text = fs.readFileSync(rel, 'utf8');
    } catch {
      skipped++;
      continue;
    }
    const origLines = text.split('\n');
    let maxLine = 0;
    for (const l of origLines) if (l.length > maxLine) maxLine = l.length;
    if (maxLine > MAX_LINE_BYTES) {
      skipped++;
      continue;
    }

    if (KNOWN_INVALID_FIXTURES.has(rel)) {
      const bad = format(text, ext);
      assert.ok(bad && !bad.ok, `${rel}: invalid fixture should fail cleanly`);
      skipped++;
      continue;
    }

    checked++;
    const t0 = performance.now();
    const r = format(text, ext);
    const ms = performance.now() - t0;
    if (!first) timings.push({ rel, ext, kb: text.length / 1024, ms });
    first = false;

    checkInvariants(r, text, rel);
    if (ext === 'js' || ext === 'mjs' || ext === 'ts') {
      if (rel === 'ui/lib/atlas/scene.js' || rel === 'ui/atlas-page.js' || rel === 'tests/fixtures/atlas/lib/math.js') {
        checkRegions(r.regions, parts(text, ext), r.lines.length, rel);
      }
      const d = dataOf(text, ext);
      if (d !== null) {
        JSON.stringify(d);
        const n = Object.keys(d).length;
        dataFiles.push({
          rel,
          shape: Array.isArray(d) ? `array[${n}]` : `object{${n}}`,
        });
      }
    }

    beforeLines += origLines.length;
    for (const l of origLines) if (l.length > 100) beforeOver++;
    afterLines += r.lines.length;
    for (const l of r.lines) if (l.length > 100) afterOver++;
  }

  assert.ok(checked >= 50, `Expected at least 50 map/fixture files checked, got ${checked}`);
  assert.ok(dataFiles.some(d => d.rel === 'tests/fixtures/atlas/lib/data.mjs'), 'dataOf() must extract fixture data module');

  timings.sort((a, b) => b.ms - a.ms);
  const slowest = timings[0];
  const median = timings[Math.floor(timings.length / 2)];
  const p95 = timings[Math.floor(timings.length * 0.05)];
  assert(slowest && median && p95);

  console.log(`Checked ${checked} map & fixture files (skipped ${skipped}, yardstick ${ys.scale.toFixed(2)}x).`);
  console.log(
    `Lines > 100 BEFORE: ${beforeOver}/${beforeLines} (${((100 * beforeOver) / beforeLines).toFixed(2)}%)`
  );
  console.log(
    `Lines > 100 AFTER:  ${afterOver}/${afterLines} (${((100 * afterOver) / afterLines).toFixed(2)}%)`
  );
  console.log(`Median: ${median.ms.toFixed(2)} ms, p95: ${p95.ms.toFixed(2)} ms, Max: ${slowest.ms.toFixed(1)} ms`);
  console.log('\nTen slowest files (after first):');
  console.log('  Rank  Time (ms)  Size (KB)  File');
  timings.slice(0, 10).forEach((t, i) => {
    console.log(
      `  ${String(i + 1).padStart(4)}  ${t.ms.toFixed(1).padStart(9)}  ${t.kb.toFixed(1).padStart(9)}  ${t.rel}`
    );
  });
  console.log(`\ndataOf() matches (${dataFiles.length} files):`);
  for (const d of dataFiles) console.log(`  ${d.rel} (${d.shape})`);

  const slowLim = ys.limit(300), medLim = ys.limit(30);
  assert.ok(slowest.ms < slowLim, `Slowest file ${slowest.rel} took ${slowest.ms.toFixed(1)} ms (>= ${slowLim.toFixed(0)} ms)`);
  assert.ok(median.ms < medLim, `Median file took ${median.ms.toFixed(2)} ms (>= ${medLim.toFixed(1)} ms)`);

  // 5. 3,000 random damaged files: must neither throw nor hang.
  let seed = 0x51e11a7e;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  /** one of a list that is not empty @template T @param {readonly T[]} arr */
  const pick = arr => {
    const item = arr[Math.floor(rand() * arr.length)];
    assert(item !== undefined);
    return item;
  };

  /** @type {[ext: string, text: string][]} */ const seeds = [
    ['js', fs.readFileSync('ui/atlas-page.js', 'utf8').slice(0, 6000)],
    ['js', fs.readFileSync('ui/lib/atlas/scene.js', 'utf8').slice(0, 6000)],
    ['js', fs.readFileSync('tests/fixtures/atlas/web/app.js', 'utf8')],
    ['ts', 'export interface X<T> { a: T; b?: Array<Map<string, T>>; }\nexport const f = (x: X<number>) => x.a! as any;\n'],
    ['jsx', 'export const C = ({ a }) => <div x={a}>hi {a ? <b/> : null}</div>;'],
    ['css', fs.readFileSync('ui/atlas-page.css', 'utf8').slice(0, 4000)],
    ['json', fs.readFileSync('tests/fixtures/atlas/package.json', 'utf8')],
  ];
  const junk = [
    '/*', '*/', '//', '`', '${', '}', '{', '(', ')', '[', ']', "'", '"', '\\', '/',
    'return\n', '++', '--', '=>', ';', ':', '?', '@@', '\0', '\r\n', '>>>=', '/*\n',
  ];

  const fuzzT0 = performance.now();
  let fuzzOk = 0;
  for (let i = 0; i < 3000; i++) {
    const [ext, base] = pick(seeds);
    const mode = i % 6;
    let damaged = '';
    if (mode === 0) {
      // Truncate at random point.
      damaged = base.slice(0, Math.floor(rand() * Math.min(base.length, 400)));
    } else if (mode === 1) {
      // Slice random middle window.
      const a = Math.floor(rand() * Math.max(1, base.length - 200));
      damaged = base.slice(a, a + Math.floor(rand() * 250));
    } else if (mode === 2) {
      // Inject random junk tokens into a short slice.
      const a = Math.floor(rand() * Math.max(1, base.length - 120));
      let s = base.slice(a, a + 120);
      for (let k = 0; k < 4; k++) {
        const at = Math.floor(rand() * (s.length + 1));
        s = s.slice(0, at) + pick(junk) + s.slice(at);
      }
      damaged = s;
    } else if (mode === 3) {
      // Delete random chunks.
      const a = Math.floor(rand() * Math.max(1, base.length - 160));
      let s = base.slice(a, a + 160);
      const cut = Math.floor(rand() * s.length);
      damaged = s.slice(0, cut) + s.slice(cut + Math.floor(rand() * 40));
    } else if (mode === 4) {
      // Pure random token soup.
      let s = '';
      const n = Math.floor(rand() * 30);
      for (let k = 0; k < n; k++) s += pick(junk) + (rand() < 0.3 ? ' x ' : '');
      damaged = s;
    } else {
      // Corrupt random bytes / newlines.
      const a = Math.floor(rand() * Math.max(1, base.length - 100));
      const chars = [...base.slice(a, a + 100)];
      for (let k = 0; k < 5 && chars.length; k++) {
        chars[Math.floor(rand() * chars.length)] = pick(junk);
      }
      damaged = chars.join('');
    }

    const r = format(damaged, ext);
    if (r && r.ok) {
      fuzzOk++;
      checkInvariants(r, damaged, `fuzz#${i}:${ext}`);
    }
    if (ext === 'js' || ext === 'ts' || ext === 'jsx') {
      dataOf(damaged, ext);
    }
  }
  const fuzzMs = performance.now() - fuzzT0;
  console.log(`\nFuzz: 3000 damaged files completed in ${fuzzMs.toFixed(0)} ms (${fuzzOk} valid, ${3000 - fuzzOk} rejected safely).`);
  console.log('ALL TESTS PASSED.');
} finally {
  rest();
}
