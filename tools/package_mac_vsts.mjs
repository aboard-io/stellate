#!/usr/bin/env node
// Packages all built Stellate Mac VST3 & AU bundles:
//   1. Ad-hoc codesigns (or uses APPLE_SIGN_IDENTITY if set)
//   2. Measures exact installed bundle sizes & architecture
//   3. Builds ditto .zip archives (VST3 & AU) and .pkg installer per plugin
//   4. Computes SHA-256 digests and writes downloader/dist/manifest.json
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD_DIR = path.join(ROOT, 'build-vsts');
const CATALOG_PATH = path.join(ROOT, 'plugins', 'catalog.json');
const DIST_DIR = path.join(ROOT, 'downloader', 'dist');
const SIGN_ID = process.env.APPLE_SIGN_IDENTITY || '-';

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();
}

function dirSizeBytes(targetPath) {
  let total = 0;
  const st = fs.lstatSync(targetPath);
  if (st.isSymbolicLink()) return 0;
  if (st.isFile()) return st.size;
  if (!st.isDirectory()) return 0;
  for (const entry of fs.readdirSync(targetPath)) {
    total += dirSizeBytes(path.join(targetPath, entry));
  }
  return total;
}

function sha256File(filePath) {
  const hash = createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function findBundle(targetName, formatDir, ext, productName) {
  const artefactsRoot = path.join(BUILD_DIR, `${targetName}_artefacts`);
  if (!fs.existsSync(artefactsRoot)) return null;
  const candidates = [
    path.join(artefactsRoot, formatDir, `${productName}.${ext}`),
    path.join(artefactsRoot, 'Release', formatDir, `${productName}.${ext}`),
    path.join(artefactsRoot, 'RelWithDebInfo', formatDir, `${productName}.${ext}`),
    path.join(artefactsRoot, 'Debug', formatDir, `${productName}.${ext}`),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  // Fallback recursive search inside target's artefacts directory
  const stack = [artefactsRoot];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory() && entry.name.endsWith(`.${ext}`)) return full;
      if (entry.isDirectory() && !entry.name.endsWith('.app') && !entry.name.endsWith('.vst3') && !entry.name.endsWith('.component')) {
        stack.push(full);
      }
    }
  }
  return null;
}

function binaryArch(bundlePath) {
  const macosDir = path.join(bundlePath, 'Contents', 'MacOS');
  if (!fs.existsSync(macosDir)) return 'unknown';
  const files = fs.readdirSync(macosDir);
  if (!files.length) return 'unknown';
  const bin = path.join(macosDir, files[0]);
  try {
    const out = run('lipo', ['-archs', bin]);
    return out.includes(' ') ? 'universal' : out || 'unknown';
  } catch {
    return 'unknown';
  }
}

function main() {
  if (!fs.existsSync(CATALOG_PATH)) {
    throw new Error(`Missing catalog: ${CATALOG_PATH}`);
  }
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  fs.mkdirSync(DIST_DIR, { recursive: true });
  const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'stellate-pkg-'));

  const manifest = {
    version: catalog.version,
    vendor: catalog.vendor,
    bundlePrefix: catalog.bundlePrefix,
    generatedAt: new Date().toISOString(),
    signedWith: SIGN_ID === '-' ? 'ad-hoc' : SIGN_ID,
    installTargets: {
      vst3: '~/Library/Audio/Plug-Ins/VST3',
      au: '~/Library/Audio/Plug-Ins/Components',
      pkgVst3: '/Library/Audio/Plug-Ins/VST3',
      pkgAu: '/Library/Audio/Plug-Ins/Components',
    },
    plugins: [],
  };

  try {
    for (const p of catalog.plugins) {
      const vst3Path = findBundle(p.target, 'VST3', 'vst3', p.name);
      const auPath = findBundle(p.target, 'AU', 'component', p.name);
      if (!vst3Path && !auPath) {
        console.warn(`SKIP ${p.id}: no built VST3/AU bundle found under ${BUILD_DIR}/${p.target}_artefacts`);
        continue;
      }

      const entry = {
        ...p,
        arch: 'unknown',
        bundleNameVst3: vst3Path ? path.basename(vst3Path) : null,
        bundleNameAu: auPath ? path.basename(auPath) : null,
        artifacts: {},
      };

      const stagePluginDir = path.join(stageRoot, p.id);
      const stageVst3Parent = path.join(stagePluginDir, 'Library', 'Audio', 'Plug-Ins', 'VST3');
      const stageAuParent = path.join(stagePluginDir, 'Library', 'Audio', 'Plug-Ins', 'Components');

      if (vst3Path) {
        run('codesign', ['--force', '--deep', '--sign', SIGN_ID, vst3Path]);
        const installedBytes = dirSizeBytes(vst3Path);
        entry.arch = binaryArch(vst3Path);
        const zipName = `${p.id}-mac-vst3.zip`;
        const zipPath = path.join(DIST_DIR, zipName);
        if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
        run('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', vst3Path, zipPath]);
        const zipBytes = fs.statSync(zipPath).size;
        entry.artifacts.vst3 = {
          file: `dist/${zipName}`,
          bundleName: path.basename(vst3Path),
          installedBytes,
          zipBytes,
          sha256: sha256File(zipPath),
        };
        fs.mkdirSync(stageVst3Parent, { recursive: true });
        run('ditto', [vst3Path, path.join(stageVst3Parent, path.basename(vst3Path))]);
      }

      if (auPath) {
        run('codesign', ['--force', '--deep', '--sign', SIGN_ID, auPath]);
        const installedBytes = dirSizeBytes(auPath);
        if (entry.arch === 'unknown') entry.arch = binaryArch(auPath);
        const zipName = `${p.id}-mac-au.zip`;
        const zipPath = path.join(DIST_DIR, zipName);
        if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
        run('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', auPath, zipPath]);
        const zipBytes = fs.statSync(zipPath).size;
        entry.artifacts.au = {
          file: `dist/${zipName}`,
          bundleName: path.basename(auPath),
          installedBytes,
          zipBytes,
          sha256: sha256File(zipPath),
        };
        fs.mkdirSync(stageAuParent, { recursive: true });
        run('ditto', [auPath, path.join(stageAuParent, path.basename(auPath))]);
      }

      const pkgName = `${p.id}-mac.pkg`;
      const pkgPath = path.join(DIST_DIR, pkgName);
      if (fs.existsSync(pkgPath)) fs.unlinkSync(pkgPath);
      run('pkgbuild', [
        '--root', stagePluginDir,
        '--identifier', `${catalog.bundlePrefix}.${p.id}.pkg`,
        '--version', catalog.version,
        '--install-location', '/',
        pkgPath,
      ]);
      entry.artifacts.pkg = {
        file: `dist/${pkgName}`,
        bytes: fs.statSync(pkgPath).size,
        sha256: sha256File(pkgPath),
      };

      const vMb = entry.artifacts.vst3 ? (entry.artifacts.vst3.installedBytes / 1048576).toFixed(2) : '-';
      const aMb = entry.artifacts.au ? (entry.artifacts.au.installedBytes / 1048576).toFixed(2) : '-';
      const vzMb = entry.artifacts.vst3 ? (entry.artifacts.vst3.zipBytes / 1048576).toFixed(2) : '-';
      const azMb = entry.artifacts.au ? (entry.artifacts.au.zipBytes / 1048576).toFixed(2) : '-';
      const pMb = (entry.artifacts.pkg.bytes / 1048576).toFixed(2);
      console.log(`OK ${p.id.padEnd(18)} arch=${entry.arch.padEnd(6)} VST3=${vMb}MB (zip ${vzMb}MB)  AU=${aMb}MB (zip ${azMb}MB)  PKG=${pMb}MB`);

      manifest.plugins.push(entry);
    }
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }

  const manifestPath = path.join(DIST_DIR, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`\nWrote ${manifestPath} (${manifest.plugins.length} plugins).`);
}

main();
