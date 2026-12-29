#!/usr/bin/env node
// Stellate 88 16-Kit SDK validator & LLM progressive-disclosure inspector.
//   node tools/kits.mjs --check          validate manifests, DAG, browser ESM, .mjs/.d.ts parity, templates + SPL
//   node tools/kits.mjs inspect          print compact table of all 16 Kits by layer
//   node tools/kits.mjs inspect <id>     print one Kit's SKILL.md and full inlined .d.ts surface
//   node tools/kits.mjs inspect --json   emit machine-readable catalog for tooling/LLMs
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyze as analyzeSpl } from './spl/analyzer.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'kits/manifest.json');
const PKG_PATH = path.join(ROOT, 'package.json');
const TEMPLATES_DIR = path.join(ROOT, 'library/studio-templates');
const TEMPLATES_INDEX_PATH = path.join(TEMPLATES_DIR, 'index.json');

const stripComments = src =>
  src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');

const stripCommentsAndStrings = src =>
  src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g, m => (m[0] === '/' ? '' : '""'));

/** @param {string} dir @returns {string[]} */
function walkMjs(dir) {
  if (!fs.existsSync(dir)) return [];
  /** @type {string[]} */
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkMjs(full));
    else if (ent.name.endsWith('.mjs')) out.push(full);
  }
  return out.sort();
}

/** @param {string} src @returns {string[]} */
function extractImports(src) {
  const clean = stripComments(src);
  /** @type {string[]} */
  const specs = [];
  const re = /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const m of clean.matchAll(re)) {
    const spec = m[1] || m[2];
    if (spec) specs.push(spec);
  }
  return specs;
}

/** Detect static top-level `import ... from 'node:...'` / `export ... from 'node:...'` / `import 'node:...'`. */
function findStaticNodeImports(src) {
  const clean = stripComments(src);
  /** @type {string[]} */
  const hits = [];
  const fromRe = /^\s*(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"](node:[^'"]+)['"]/gm;
  for (const m of clean.matchAll(fromRe)) hits.push(m[1]);
  return [...new Set(hits)];
}

/** Resolve a TS import specifier (handling `.js` -> `.d.ts` mapping for external JS barrels). */
function resolveDtsTarget(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  if (fs.existsSync(base) && base.endsWith('.d.ts')) return base;
  if (base.endsWith('.js')) {
    const dts = base.slice(0, -3) + '.d.ts';
    if (fs.existsSync(dts)) return dts;
  }
  if (fs.existsSync(base)) return base;
  return null;
}

/** Collect exported runtime/type names recursively across `.d.ts` (and fallback `.js` exports if needed). */
function collectDtsExports(filePath, visited = new Set(), out = new Set()) {
  if (!filePath || visited.has(filePath) || !fs.existsSync(filePath)) return out;
  visited.add(filePath);
  const src = stripComments(fs.readFileSync(filePath, 'utf8'));

  // Direct declarations (skip type-only interfaces/types for runtime matching? Keeping all is fine; check is runtime ⊆ dts)
  for (const m of src.matchAll(/\bexport\s+(?:declare\s+)?(?:async\s+)?(?:function|const|let|var|class|enum|interface|type)\s+(\w+)/g)) {
    out.add(m[1]);
  }
  // Namespace re-exports: `export * as Name from '...'`
  for (const m of src.matchAll(/\bexport\s+\*\s+as\s+(\w+)\s+from\s+['"][^'"]+['"]/g)) {
    out.add(m[1]);
  }
  // Named re-exports / lists: `export { a, b as c } [from '...']`
  for (const m of src.matchAll(/\bexport\s+\{([^}]+)\}(?:\s+from\s+['"]([^'"]+)['"])?/g)) {
    for (const part of m[1].split(',')) {
      const clean = part.trim().replace(/^type\s+/, '');
      if (!clean) continue;
      const asMatch = clean.split(/\s+as\s+/);
      out.add((asMatch[1] || asMatch[0]).trim());
    }
  }
  // Star re-exports: `export * from '...'`
  for (const m of src.matchAll(/\bexport\s+\*\s+from\s+['"]([^'"]+)['"]/g)) {
    const target = resolveDtsTarget(filePath, m[1]);
    if (target) collectDtsExports(target, visited, out);
  }
  return out;
}

/** Read a `.d.ts` entry plus any local sibling `.d.ts` files referenced via `export * from './...'`. */
function collectLocalDtsSections(entryPath, kitDir) {
  const sections = [];
  const visited = new Set();
  const visit = file => {
    if (visited.has(file) || !fs.existsSync(file)) return;
    visited.add(file);
    const text = fs.readFileSync(file, 'utf8').trim();
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    sections.push({ rel, text });
    for (const m of stripComments(text).matchAll(/\bexport\s+\*\s+from\s+['"](\.\/[^'"]+)['"]/g)) {
      const next = resolveDtsTarget(file, m[1]);
      if (next && next.startsWith(kitDir + path.sep)) visit(next);
    }
  };
  visit(entryPath);
  return sections;
}

function readManifest() {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
}

function inspect(arg) {
  const manifest = readManifest();
  if (arg === '--json') {
    const kits = manifest.kits.map(k => {
      const kitDir = path.join(ROOT, 'kits', k.id);
      const typesPath = path.join(ROOT, k.types);
      const exportsList = [...collectDtsExports(typesPath)].sort();
      const dtsFiles = collectLocalDtsSections(typesPath, kitDir).map(s => s.rel);
      return { ...k, exports: exportsList, dtsFiles };
    });
    console.log(JSON.stringify({ ...manifest, kits }, null, 2));
    return 0;
  }
  if (!arg) {
    console.log('Stellate 88 SDK — 16 Kits (node tools/kits.mjs inspect <kit-id>)\n');
    console.log('LAYER  ID            NAME          OPT  USES                                        ABOUT');
    console.log('-----  ------------  ------------  ---  ------------------------------------------  -----');
    for (const k of manifest.kits) {
      const uses = k.uses.length ? k.uses.join(', ') : '—';
      console.log(
        `${String(k.layer).padEnd(5)}  ${k.id.padEnd(12)}  ${k.name.padEnd(12)}  ${(k.optional ? 'yes' : 'no').padEnd(3)}  ${uses.padEnd(42)}  ${k.about}`
      );
    }
    return 0;
  }
  const kit = manifest.kits.find(k => k.id === arg || k.name.toLowerCase() === arg.toLowerCase());
  if (!kit) {
    console.error(`Unknown kit: ${arg}`);
    console.error(`Available: ${manifest.kits.map(k => k.id).join(', ')}`);
    return 1;
  }
  const kitDir = path.join(ROOT, 'kits', kit.id);
  const skillPath = path.join(ROOT, kit.skill);
  const typesPath = path.join(ROOT, kit.types);
  console.log(`# ${kit.name} (${kit.id}) — Layer ${kit.layer}${kit.optional ? ' [optional]' : ''} | Env: ${kit.env.join(', ')}`);
  console.log(`Entry: ${kit.entry} | Types: ${kit.types} | Uses: ${kit.uses.join(', ') || '(none)'}\n`);
  if (fs.existsSync(skillPath)) {
    console.log(fs.readFileSync(skillPath, 'utf8').trim());
  }
  if (fs.existsSync(typesPath)) {
    const sections = collectLocalDtsSections(typesPath, kitDir);
    console.log('\n## TypeScript Surface');
    for (const sec of sections) {
      console.log(`\n### \`./${sec.rel}\`\n\`\`\`ts\n${sec.text}\n\`\`\``);
    }
  }
  return 0;
}

async function check() {
  const manifest = readManifest();
  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  const errors = [];
  const byId = new Map(manifest.kits.map(k => [k.id, k]));

  // 1. Files, package.json, root exports, layer ordering
  for (const k of manifest.kits) {
    const dir = path.join(ROOT, 'kits', k.id);
    for (const rel of [`kits/${k.id}/package.json`, k.entry.replace(/^\.\//, ''), k.types.replace(/^\.\//, ''), k.skill.replace(/^\.\//, '')]) {
      if (!fs.existsSync(path.join(ROOT, rel))) errors.push(`missing file: ${rel}`);
    }
    const exp = pkg.exports?.[`./${k.id}`];
    if (!exp) errors.push(`missing package.json export: ./${k.id}`);
    else {
      if (exp.import !== k.entry) errors.push(`export ./${k.id}.import (${exp.import}) !== manifest.entry (${k.entry})`);
      if (exp.types !== k.types) errors.push(`export ./${k.id}.types (${exp.types}) !== manifest.types (${k.types})`);
    }
    const kpPath = path.join(dir, 'package.json');
    if (fs.existsSync(kpPath)) {
      const kp = JSON.parse(fs.readFileSync(kpPath, 'utf8'));
      if (kp.type !== 'module') errors.push(`kits/${k.id}/package.json must set "type": "module"`);
    }
    for (const u of k.uses) {
      const dep = byId.get(u);
      if (!dep) errors.push(`${k.id} uses unknown kit: ${u}`);
      else if (dep.layer > k.layer) errors.push(`${k.id} (layer ${k.layer}) may not depend on higher-layer ${u} (layer ${dep.layer})`);
    }
  }
  if (!pkg.exports?.['./kits']) errors.push('missing package.json export: ./kits');

  // 2. Acyclic dependency graph (DFS)
  const state = new Map();
  const visit = (id, stack) => {
    const s = state.get(id);
    if (s === 2) return;
    if (s === 1) { errors.push(`cycle detected: ${[...stack, id].join(' -> ')}`); return; }
    state.set(id, 1);
    const k = byId.get(id);
    if (k) for (const u of k.uses) visit(u, [...stack, id]);
    state.set(id, 2);
  };
  for (const k of manifest.kits) visit(k.id, []);

  // 3. Import boundaries, browser ESM purity (no static node:*), Layer 0 global purity
  const umbrellaPath = path.join(ROOT, 'kits/index.mjs');
  if (fs.existsSync(umbrellaPath)) {
    const staticNode = findStaticNodeImports(fs.readFileSync(umbrellaPath, 'utf8'));
    if (staticNode.length) errors.push(`kits/index.mjs contains static Node-only imports: ${staticNode.join(', ')}`);
  }

  for (const k of manifest.kits) {
    const dir = path.join(ROOT, 'kits', k.id);
    const isBrowser = Array.isArray(k.env) && k.env.includes('browser');
    for (const file of walkMjs(dir)) {
      const rel = path.relative(ROOT, file).replace(/\\/g, '/');
      const src = fs.readFileSync(file, 'utf8');
      if (isBrowser) {
        const staticNode = findStaticNodeImports(src);
        if (staticNode.length) {
          errors.push(`${rel} (browser-capable kit ${k.id}) contains static Node-only imports: ${staticNode.join(', ')}`);
        }
      }
      for (const spec of extractImports(src)) {
        if (!spec.startsWith('.')) continue;
        const resolved = path.resolve(path.dirname(file), spec);
        const relTarget = path.relative(ROOT, resolved).replace(/\\/g, '/');
        if (relTarget.startsWith('apps/')) {
          errors.push(`${rel} imports forbidden app path: ${relTarget}`);
        }
        if (/^ui\/daw/.test(relTarget) || /^ui\/room-/.test(relTarget)) {
          if (k.layer < 3) errors.push(`${rel} (layer ${k.layer}) imports app script: ${relTarget}`);
        }
        if (relTarget.startsWith('kits/')) {
          const otherId = relTarget.split('/')[1];
          if (otherId && otherId !== k.id && byId.has(otherId) && !k.uses.includes(otherId)) {
            errors.push(`${rel} imports undeclared kit '${otherId}' (not in ${k.id}.uses)`);
          }
        }
      }
      if (k.layer === 0 && !(k.id === 'command-kit' && file.endsWith('adapter.mjs'))) {
        const codeOnly = stripCommentsAndStrings(src);
        if (/\b(?:window|globalThis)\.S88\b/.test(codeOnly)) {
          errors.push(`${rel} (Layer 0) must not reference window.S88 or globalThis.S88`);
        }
      }
    }
  }

  // 4. Runtime .mjs <-> .d.ts export parity across all 16 Kits + umbrella kits/index.mjs
  const parityTargets = [
    { id: 'kits (umbrella)', entry: umbrellaPath, types: path.join(ROOT, 'kits/index.d.ts') },
    ...manifest.kits.map(k => ({
      id: k.id,
      entry: path.join(ROOT, k.entry.replace(/^\.\//, '')),
      types: path.join(ROOT, k.types.replace(/^\.\//, '')),
    })),
  ];
  for (const target of parityTargets) {
    if (!fs.existsSync(target.entry) || !fs.existsSync(target.types)) continue;
    try {
      const mod = await import(pathToFileURL(target.entry).href);
      const runtimeKeys = Object.keys(mod).filter(n => n !== 'default');
      const dtsNames = collectDtsExports(target.types);
      const missing = runtimeKeys.filter(n => !dtsNames.has(n));
      if (missing.length) {
        errors.push(`${target.id} runtime exports missing from .d.ts: ${missing.join(', ')}`);
      }
    } catch (e) {
      errors.push(`${target.id} failed to import in Node: ${e?.message || e}`);
    }
  }

  // 5. Validate Studio Templates, index.json sync, library.json refs, and SPL analyzer (0 errors, 0 warnings)
  let templateCount = 0;
  if (fs.existsSync(TEMPLATES_DIR)) {
    const files = fs.readdirSync(TEMPLATES_DIR).filter(f => f.endsWith('.json') && f !== 'index.json').sort();
    templateCount = files.length;
    if (!fs.existsSync(TEMPLATES_INDEX_PATH)) {
      errors.push('missing library/studio-templates/index.json');
    } else {
      const idx = JSON.parse(fs.readFileSync(TEMPLATES_INDEX_PATH, 'utf8'));
      const idxFiles = (Array.isArray(idx) ? idx : []).map(e => e.file || `${e.id}.json`).sort();
      if (JSON.stringify(idxFiles) !== JSON.stringify(files)) {
        errors.push(`library/studio-templates/index.json (${idxFiles.join(', ')}) does not match directory (${files.join(', ')})`);
      }
    }
    const roomKitEntry = path.join(ROOT, 'kits/room-kit/index.mjs');
    if (!fs.existsSync(roomKitEntry)) {
      errors.push('missing kits/room-kit/index.mjs required to validate studio templates');
    } else {
      const RoomKit = await import(pathToFileURL(roomKitEntry).href);
      const [consoles, mics, lib] = await Promise.all([
        RoomKit.loadConsoles(),
        RoomKit.loadMics(),
        RoomKit.loadLibraryIndex(),
      ]);
      for (const f of files) {
        const tpl = JSON.parse(fs.readFileSync(path.join(TEMPLATES_DIR, f), 'utf8'));
        const res = RoomKit.validateStudioTemplate(tpl, { consoles, mics, libraryById: lib.byId });
        if (!res.ok) errors.push(`library/studio-templates/${f}: ${res.errors.join('; ')}`);
        const spl = RoomKit.templateToSpl(tpl);
        const analysis = analyzeSpl(spl, { rootDir: ROOT, filePath: f });
        const diags = analysis?.diagnostics || [];
        for (const d of diags) {
          errors.push(`library/studio-templates/${f} templateToSpl ${d.severity} ${d.code}: ${d.message}`);
        }
      }
    }
  }

  if (errors.length) {
    console.error(`kits check failed (${errors.length} issue${errors.length === 1 ? '' : 's'}):`);
    for (const e of errors) console.error('  - ' + e);
    return 1;
  }
  console.log(`kits check: ok (16 kits, acyclic DAG, browser ESM clean, .mjs/.d.ts parity ok, ${templateCount} studio templates + SPL valid)`);
  return 0;
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === '--check' || cmd === 'check') process.exitCode = await check();
else if (cmd === 'inspect') process.exitCode = inspect(arg);
else {
  console.log('Usage: node tools/kits.mjs --check | inspect [kit-id | --json]');
  process.exitCode = 1;
}
