#!/usr/bin/env node
// Zero-dependency local HTTP server for the Stellate Mac VST Downloader.
// Listens on port 8097 (override with PORT env, never uses 8089).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EXPLICIT_PORT = !!process.env.PORT;
let currentPort = Number(process.env.PORT || 8097);
const HOST = process.env.HOST || '127.0.0.1';
const DOWNLOADER_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DOWNLOADER_DIR, '..');
const DIST_DIR = path.join(DOWNLOADER_DIR, 'dist');
const MANIFEST_PATH = path.join(DIST_DIR, 'manifest.json');
const CATALOG_PATH = path.join(ROOT, 'plugins', 'catalog.json');

const USER_PLUGINS_ROOT = path.join(os.homedir(), 'Library', 'Audio', 'Plug-Ins');
const VST3_DIR = path.join(USER_PLUGINS_ROOT, 'VST3');
const AU_DIR = path.join(USER_PLUGINS_ROOT, 'Components');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.zip': 'application/zip',
  '.pkg': 'application/octet-stream',
};

function readJsonSafe(filePath) {
  try { return JSON.parse(fs.readFileSync(filePath, 'utf8')); }
  catch { return null; }
}

function getCatalog() {
  return readJsonSafe(MANIFEST_PATH) || readJsonSafe(CATALOG_PATH) || { version: '1.0.0', plugins: [] };
}

function dirSizeBytes(targetPath) {
  try {
    const st = fs.lstatSync(targetPath);
    if (st.isSymbolicLink()) return 0;
    if (st.isFile()) return st.size;
    if (!st.isDirectory()) return 0;
    let total = 0;
    for (const name of fs.readdirSync(targetPath)) {
      total += dirSizeBytes(path.join(targetPath, name));
    }
    return total;
  } catch {
    return 0;
  }
}

function scanInstalled() {
  const catalog = getCatalog();
  const installed = {};
  for (const p of catalog.plugins || []) {
    const vName = p.bundleNameVst3 || (p.artifacts && p.artifacts.vst3 && p.artifacts.vst3.bundleName) || `${p.name}.vst3`;
    const aName = p.bundleNameAu || (p.artifacts && p.artifacts.au && p.artifacts.au.bundleName) || `${p.name}.component`;
    const vPath = path.join(VST3_DIR, vName);
    const aPath = path.join(AU_DIR, aName);
    const hasV = fs.existsSync(vPath);
    const hasA = fs.existsSync(aPath);
    if (hasV || hasA) {
      installed[p.id] = {
        vst3: hasV ? { path: vPath, bundleName: vName, bytes: dirSizeBytes(vPath) } : null,
        au: hasA ? { path: aPath, bundleName: aName, bytes: dirSizeBytes(aPath) } : null,
      };
    }
  }
  return {
    vst3Dir: VST3_DIR,
    auDir: AU_DIR,
    installed,
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1024 * 64) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function safeJoin(base, rel) {
  const resolved = path.resolve(base, rel);
  if (!resolved.startsWith(base + path.sep) && resolved !== base) return null;
  return resolved;
}

function resolveStatic(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  if (clean === '/' || clean === '/index.html') return path.join(DOWNLOADER_DIR, 'index.html');

  // Allow direct browser preview of plugin UIs (e.g. /plugins/ui/modeled-plugin.html)
  if (clean.startsWith('/plugins/')) {
    const rel = clean.slice('/plugins/'.length);
    const inPlugins = safeJoin(path.join(ROOT, 'plugins'), rel);
    if (inPlugins && fs.existsSync(inPlugins) && fs.statSync(inPlugins).isFile()) return inPlugins;
    // Fallback shared assets from ../ui/ (matches BinaryData mapping in plugins.cmake)
    if (rel.startsWith('ui/')) {
      const uiRel = rel.slice('ui/'.length);
      const inUi = safeJoin(path.join(ROOT, 'ui'), uiRel);
      if (inUi && fs.existsSync(inUi) && fs.statSync(inUi).isFile()) return inUi;
    }
    return null;
  }

  // Direct catalog fallback
  if (clean === '/catalog.json') return CATALOG_PATH;

  const inDownloader = safeJoin(DOWNLOADER_DIR, clean.replace(/^\/+/, ''));
  if (inDownloader && fs.existsSync(inDownloader) && fs.statSync(inDownloader).isFile()) return inDownloader;
  return null;
}

function handleInstall(body) {
  const catalog = getCatalog();
  const plugin = (catalog.plugins || []).find((p) => p.id === body.id);
  if (!plugin) return { status: 404, data: { ok: false, error: `Unknown plugin: ${body.id}` } };
  const formats = Array.isArray(body.formats) && body.formats.length ? body.formats : ['vst3', 'au'];
  const actions = [];

  for (const fmt of formats) {
    if (fmt !== 'vst3' && fmt !== 'au') continue;
    const art = plugin.artifacts && plugin.artifacts[fmt];
    if (!art || !art.file) {
      actions.push({ format: fmt, ok: false, error: `No packaged ${fmt.toUpperCase()} artifact found` });
      continue;
    }
    const zipPath = safeJoin(DOWNLOADER_DIR, art.file);
    if (!zipPath || !fs.existsSync(zipPath)) {
      actions.push({ format: fmt, ok: false, error: `Archive missing: ${art.file}` });
      continue;
    }
    const targetDir = fmt === 'vst3' ? VST3_DIR : AU_DIR;
    const destBundle = path.join(targetDir, art.bundleName);
    fs.mkdirSync(targetDir, { recursive: true });
    if (fs.existsSync(destBundle)) {
      fs.rmSync(destBundle, { recursive: true, force: true });
    }
    execFileSync('ditto', ['-x', '-k', zipPath, targetDir]);
    if (!fs.existsSync(destBundle)) {
      actions.push({ format: fmt, ok: false, error: `Extraction did not produce ${destBundle}` });
      continue;
    }
    actions.push({
      format: fmt,
      ok: true,
      bundleName: art.bundleName,
      path: destBundle,
      bytes: dirSizeBytes(destBundle),
    });
  }

  return {
    status: actions.some((a) => a.ok) ? 200 : 400,
    data: { ok: actions.every((a) => a.ok), id: plugin.id, actions, ...scanInstalled() },
  };
}

function handleUninstall(body) {
  const catalog = getCatalog();
  const plugin = (catalog.plugins || []).find((p) => p.id === body.id);
  if (!plugin) return { status: 404, data: { ok: false, error: `Unknown plugin: ${body.id}` } };
  const formats = Array.isArray(body.formats) && body.formats.length ? body.formats : ['vst3', 'au'];
  const actions = [];

  for (const fmt of formats) {
    if (fmt !== 'vst3' && fmt !== 'au') continue;
    const bundleName = fmt === 'vst3'
      ? (plugin.bundleNameVst3 || `${plugin.name}.vst3`)
      : (plugin.bundleNameAu || `${plugin.name}.component`);
    const targetDir = fmt === 'vst3' ? VST3_DIR : AU_DIR;
    const destBundle = safeJoin(targetDir, bundleName);
    if (!destBundle) {
      actions.push({ format: fmt, ok: false, error: 'Invalid bundle path' });
      continue;
    }
    if (fs.existsSync(destBundle)) {
      fs.rmSync(destBundle, { recursive: true, force: true });
      actions.push({ format: fmt, ok: true, removed: true, path: destBundle });
    } else {
      actions.push({ format: fmt, ok: true, removed: false, path: destBundle });
    }
  }

  return { status: 200, data: { ok: true, id: plugin.id, actions, ...scanInstalled() } };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${HOST}:${currentPort}`}`);

  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, port: currentPort, version: getCatalog().version });
    }
    if (req.method === 'GET' && url.pathname === '/api/installed') {
      return sendJson(res, 200, scanInstalled());
    }
    if (req.method === 'POST' && url.pathname === '/api/install') {
      const body = await readBody(req);
      const out = handleInstall(body);
      return sendJson(res, out.status, out.data);
    }
    if (req.method === 'POST' && url.pathname === '/api/uninstall') {
      const body = await readBody(req);
      const out = handleUninstall(body);
      return sendJson(res, out.status, out.data);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    }

    const filePath = resolveStatic(url.pathname);
    if (!filePath) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const stat = fs.statSync(filePath);
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': ext === '.zip' || ext === '.pkg' ? 'public, max-age=300' : 'no-store',
    };
    if (ext === '.pkg' || ext === '.zip') {
      headers['Content-Disposition'] = `attachment; filename="${path.basename(filePath)}"`;
    }
    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

let portAttempts = 0;
server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE' && !EXPLICIT_PORT && portAttempts < 10) {
    portAttempts += 1;
    currentPort += 1;
    server.listen(currentPort, HOST);
    return;
  }
  console.error(err);
  process.exit(1);
});

server.listen(currentPort, HOST, () => {
  const addr = server.address();
  const boundPort = typeof addr === 'object' && addr ? addr.port : currentPort;
  currentPort = boundPort;
  console.log(`Stellate Mac VST Downloader listening at http://${HOST}:${boundPort}`);
  console.log(`  VST3 target: ${VST3_DIR}`);
  console.log(`  AU target:   ${AU_DIR}`);
});
