#!/usr/bin/env node
// Pack any Stellate 88 SDK kit into a standalone, self-contained .tgz tarball.
// Self-contained kits (like instrument-kit) are packed directly from kits/<id>.
// Kits with local repo dependencies (shared helpers, sibling kits, ui/lib/*, types/*, assets)
// are staged into a temporary directory with a self-contained _deps/ closure so zero imports
// escape the installed package root.
//
// Usage:
//   node tools/kits-pack.mjs <kit-id> [outDir]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const IMPORT_PATTERNS = [
  /(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\s+from\s+)?['"](\.[^'"]+)['"]/g,
  /import\(\s*['"](\.[^'"]+)['"]\s*\)/g,
  /require\(\s*['"](\.[^'"]+)['"]\s*\)/g,
  /new\s+URL\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g,
];

/**
 * Recursively collect all files under a directory.
 * @param {string} dir
 * @param {string[]} [out]
 * @returns {string[]}
 */
function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out.sort();
}

/**
 * Extract all relative specifiers referenced from a JS/MJS/D.TS file.
 * @param {string} source
 * @returns {string[]}
 */
function extractRelativeSpecs(source) {
  /** @type {Set<string>} */
  const specs = new Set();
  for (const rx of IMPORT_PATTERNS) {
    rx.lastIndex = 0;
    for (const m of source.matchAll(rx)) {
      if (m[1]) specs.add(m[1]);
    }
  }
  return [...specs];
}

/**
 * Resolve a relative specifier from a source file to existing repo file(s) or directory.
 * Includes matching .d.ts and .mjs/.js twins so both Node runtime and TypeScript succeed.
 * @param {string} fromFile
 * @param {string} spec
 * @returns {string[]}
 */
function resolveTargetPaths(fromFile, spec) {
  const raw = path.resolve(path.dirname(fromFile), spec);
  if (!raw.startsWith(ROOT + path.sep) && raw !== ROOT) return [];
  /** @type {Set<string>} */
  const found = new Set();

  /** @param {string} candidate */
  const addIfExists = candidate => {
    if (fs.existsSync(candidate)) found.add(candidate);
  };

  if (spec.endsWith('/')) {
    addIfExists(raw);
    return [...found];
  }

  addIfExists(raw);
  if (raw.endsWith('.js')) {
    const base = raw.slice(0, -3);
    addIfExists(base + '.d.ts');
    addIfExists(base + '.mjs');
  } else if (raw.endsWith('.mjs')) {
    const base = raw.slice(0, -4);
    addIfExists(base + '.d.ts');
  } else if (raw.endsWith('.d.ts')) {
    const base = raw.slice(0, -5);
    addIfExists(base + '.mjs');
    addIfExists(base + '.js');
  } else if (!path.extname(raw)) {
    addIfExists(raw + '.js');
    addIfExists(raw + '.mjs');
    addIfExists(raw + '.d.ts');
    addIfExists(path.join(raw, 'index.js'));
    addIfExists(path.join(raw, 'index.mjs'));
    addIfExists(path.join(raw, 'index.d.ts'));
  }

  return [...found];
}

/**
 * Collect the transitive local dependency closure outside kitDir.
 * @param {string} kitDir
 * @returns {{ externalFiles: Set<string>; externalDirs: Set<string> }}
 */
function collectExternalClosure(kitDir) {
  /** @type {Set<string>} */
  const visited = new Set();
  /** @type {Set<string>} */
  const externalFiles = new Set();
  /** @type {Set<string>} */
  const externalDirs = new Set();
  /** @type {string[]} */
  const queue = walkFiles(kitDir);

  while (queue.length > 0) {
    const file = queue.shift();
    if (!file || visited.has(file)) continue;
    visited.add(file);

    const isInsideKit = file.startsWith(kitDir + path.sep);
    if (!isInsideKit) externalFiles.add(file);

    if (!/\.(?:mjs|js|cjs|d\.ts)$/.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');

    // Include sibling .d.ts when a .mjs/.js file is visited, and vice versa.
    if (!isInsideKit) {
      for (const twin of resolveTargetPaths(file, './' + path.basename(file))) {
        if (!visited.has(twin) && fs.statSync(twin).isFile()) queue.push(twin);
      }
    }

    for (const spec of extractRelativeSpecs(text)) {
      const targets = resolveTargetPaths(file, spec);
      for (const target of targets) {
        const stat = fs.statSync(target);
        if (stat.isDirectory()) {
          if (!target.startsWith(kitDir + path.sep)) {
            const relDir = path.relative(ROOT, target).replace(/\\/g, '/');
            // Skip repo-wide scan directories that are optional/dynamic at runtime
            if (relDir === 'kits' || relDir === 'instruments' || relDir === 'parts') continue;
            externalDirs.add(target);
            if (relDir === 'library/studio-templates') {
              for (const f of walkFiles(target)) {
                if (f.endsWith('.json')) externalFiles.add(f);
              }
            } else if (relDir === 'ui/spl/scores') {
              const idx = path.join(target, 'index.json');
              if (fs.existsSync(idx)) externalFiles.add(idx);
            }
          }
          continue;
        }
        if (!visited.has(target)) queue.push(target);
      }
    }
  }

  // Preserve nearest sub-package.json (e.g. ui/lib/atlas/package.json, ui/lib/command-graph/package.json,
  // kits/<dep>/package.json) so ESM/CommonJS resolution inside _deps/ matches the repo exactly.
  for (const file of [...externalFiles]) {
    let dir = path.dirname(file);
    while (dir.startsWith(ROOT + path.sep) && dir !== ROOT) {
      const pkg = path.join(dir, 'package.json');
      if (fs.existsSync(pkg)) {
        externalFiles.add(pkg);
        break;
      }
      dir = path.dirname(dir);
    }
  }

  return { externalFiles, externalDirs };
}

/**
 * Rewrite relative specifiers in a kit file that escape kitDir so they point into ./_deps/<rel>.
 * @param {string} source
 * @param {string} origFile
 * @param {string} kitDir
 * @param {string} stageDir
 * @returns {string}
 */
function rewriteEscapingSpecifiers(source, origFile, kitDir, stageDir) {
  const relInKit = path.relative(kitDir, origFile);
  const stagedFile = path.join(stageDir, relInKit);
  const stagedDir = path.dirname(stagedFile);

  /** @param {string} spec */
  const rewrite = spec => {
    const resolved = path.resolve(path.dirname(origFile), spec);
    if (resolved.startsWith(kitDir + path.sep) || resolved === kitDir) return spec;
    if (!resolved.startsWith(ROOT + path.sep) && resolved !== ROOT) return spec;
    const repoRel = path.relative(ROOT, resolved);
    const destPath = path.join(stageDir, '_deps', repoRel);
    let next = path.relative(stagedDir, destPath).replace(/\\/g, '/');
    if (!next.startsWith('.')) next = './' + next;
    if (spec.endsWith('/') && !next.endsWith('/')) next += '/';
    return next;
  };

  let out = source;
  out = out.replace(
    /((?:import|export)\s+(?:type\s+)?(?:[^'";]*?\s+from\s+)?['"])(\.[^'"]+)(['"])/g,
    (_m, pre, spec, post) => `${pre}${rewrite(spec)}${post}`
  );
  out = out.replace(
    /(import\(\s*['"])(\.[^'"]+)(['"]\s*\))/g,
    (_m, pre, spec, post) => `${pre}${rewrite(spec)}${post}`
  );
  out = out.replace(
    /(new\s+URL\(\s*['"])(\.[^'"]+)(['"]\s*,\s*import\.meta\.url\s*\))/g,
    (_m, pre, spec, post) => `${pre}${rewrite(spec)}${post}`
  );
  return out;
}

/**
 * Pack one kit into a self-contained npm tarball in `outDir` and return its tarball filename.
 * @param {string} kitId
 * @param {string} outDir
 * @returns {string}
 */
export function packKit(kitId, outDir) {
  const kitDir = path.join(ROOT, 'kits', kitId);
  if (!fs.existsSync(path.join(kitDir, 'package.json'))) {
    throw new Error(`Unknown kit "${kitId}" (missing kits/${kitId}/package.json).`);
  }
  const { externalFiles } = collectExternalClosure(kitDir);
  if (externalFiles.size === 0) {
    return execFileSync('npm', [
      'pack', '--offline', '--cache', outDir, '--ignore-scripts', '--loglevel=error', kitDir,
    ], { cwd: outDir, encoding: 'utf8' }).trim();
  }

  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), `s88-pack-${kitId}-`));
  try {
    // Copy kit's own files, rewriting escaping relative specifiers into ./_deps/...
    for (const file of walkFiles(kitDir)) {
      const rel = path.relative(kitDir, file);
      const dest = path.join(stageDir, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (/\.(?:mjs|js|d\.ts)$/.test(file)) {
        const text = fs.readFileSync(file, 'utf8');
        fs.writeFileSync(dest, rewriteEscapingSpecifiers(text, file, kitDir, stageDir));
      } else {
        fs.copyFileSync(file, dest);
      }
    }

    // Mirror repo root's typeless package.json inside _deps/ so Node auto-detects CJS vs ESM identically.
    const depsRoot = path.join(stageDir, '_deps');
    fs.mkdirSync(depsRoot, { recursive: true });
    fs.writeFileSync(path.join(depsRoot, 'package.json'), '{}\n');

    // Copy all external closure files preserving exact relative repo layout under _deps/.
    for (const file of externalFiles) {
      const rel = path.relative(ROOT, file);
      const dest = path.join(depsRoot, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(file, dest);
    }

    return execFileSync('npm', [
      'pack', '--offline', '--cache', outDir, '--ignore-scripts', '--loglevel=error', stageDir,
    ], { cwd: outDir, encoding: 'utf8' }).trim();
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const kitId = process.argv[2];
  const outDir = path.resolve(process.argv[3] || process.cwd());
  if (!kitId) {
    console.error('Usage: node tools/kits-pack.mjs <kit-id> [outDir]');
    process.exit(1);
  }
  const tar = packKit(kitId, outDir);
  console.log(tar);
}
