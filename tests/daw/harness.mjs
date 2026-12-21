import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { expect } from 'vitest';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const UI_DIR = path.join(ROOT, 'ui');

const COOP_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.spl': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.tsv': 'text/tab-separated-values; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.wav': 'audio/wav',
};

const WORKLET_BLOB_SHIM = `
if (window.AudioWorklet && AudioWorklet.prototype.addModule) {
  const _origAddModule = AudioWorklet.prototype.addModule;
  AudioWorklet.prototype.addModule = async function(url, opts) {
    try {
      return await _origAddModule.call(this, url, opts);
    } catch (err) {
      const res = await fetch(url);
      if (!res.ok) throw err;
      const code = await res.text();
      const blob = new Blob([code], { type: 'application/javascript' });
      return _origAddModule.call(this, URL.createObjectURL(blob), opts);
    }
  };
}
`;

export function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

let sharedBrowser = null;
let viteServer = null;
let resolvedServerMode = null; // { mode: 'url' | 'offline', url: string }

export async function getBrowser() {
  if (sharedBrowser && sharedBrowser.isConnected()) return sharedBrowser;
  const executablePath = findChromeExecutable();
  sharedBrowser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--autoplay-policy=no-user-gesture-required'],
  });
  return sharedBrowser;
}

async function attachOfflineRoutes(context, baseUrl) {
  const prefix = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
  await context.addInitScript(WORKLET_BLOB_SHIM);
  await context.route(prefix + '**', async (route) => {
    const rawUrl = route.request().url();
    const withoutOrigin = rawUrl.startsWith(prefix) ? rawUrl.slice(prefix.length) : '';
    const rel = decodeURIComponent(withoutOrigin.split('?')[0].split('#')[0]) || 'index.html';
    if (rel === 'api/local-samples/cds') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json; charset=utf-8',
        headers: COOP_HEADERS,
        body: JSON.stringify({ cds: [] }),
      });
      return;
    }
    const target = path.resolve(UI_DIR, rel);
    if (!target.startsWith(UI_DIR + path.sep) && target !== UI_DIR) {
      await route.fulfill({ status: 403, body: 'forbidden' });
      return;
    }
    if (fs.existsSync(target) && fs.statSync(target).isFile()) {
      const ext = path.extname(target).toLowerCase();
      await route.fulfill({
        status: 200,
        contentType: MIME_TYPES[ext] || 'application/octet-stream',
        headers: COOP_HEADERS,
        body: fs.readFileSync(target),
      });
      return;
    }
    await route.fulfill({ status: 404, body: 'not found: ' + rel });
  });
}

export async function startViteOrOffline() {
  if (resolvedServerMode) return resolvedServerMode;
  if (process.env.DAW_URL) {
    resolvedServerMode = { mode: 'url', url: process.env.DAW_URL };
    return resolvedServerMode;
  }
  const offlineUrl = 'http://localhost:8089/';
  try {
    viteServer = await createServer({
      configFile: path.join(ROOT, 'vite.config.mjs'),
      server: { host: '127.0.0.1', port: 0, strictPort: false },
      logLevel: 'silent',
    });
    await viteServer.listen();
    const addr = viteServer.httpServer?.address();
    const url = addr && typeof addr === 'object' ? `http://127.0.0.1:${addr.port}/` : null;
    if (!url) throw new Error('Vite did not bind a port');

    // Probe whether headless Chrome can reach loopback (sandboxes may return ERR_ACCESS_DENIED)
    const browser = await getBrowser();
    const probeCtx = await browser.newContext();
    const probePage = await probeCtx.newPage();
    try {
      await probePage.goto(url, { waitUntil: 'domcontentloaded', timeout: 8000 });
      resolvedServerMode = { mode: 'url', url };
      return resolvedServerMode;
    } catch (err) {
      const msg = String(err?.message || err);
      if (/ERR_ACCESS_DENIED|ERR_CONNECTION_REFUSED|EACCES|EPERM/i.test(msg)) {
        await viteServer.close().catch(() => {});
        viteServer = null;
        resolvedServerMode = { mode: 'offline', url: offlineUrl };
        return resolvedServerMode;
      }
      throw err;
    } finally {
      await probeCtx.close().catch(() => {});
    }
  } catch (err) {
    if (viteServer) {
      await viteServer.close().catch(() => {});
      viteServer = null;
    }
    const msg = String(err?.message || err);
    if (/EPERM|EACCES|ERR_ACCESS_DENIED|ERR_CONNECTION_REFUSED/i.test(msg)) {
      resolvedServerMode = { mode: 'offline', url: offlineUrl };
      return resolvedServerMode;
    }
    throw err;
  }
}

export async function closeBrowser() {
  if (sharedBrowser) {
    await sharedBrowser.close().catch(() => {});
    sharedBrowser = null;
  }
  if (viteServer) {
    await viteServer.close().catch(() => {});
    viteServer = null;
  }
  resolvedServerMode = null;
}

export async function waitFrames(page, n = 3) {
  await page.evaluate(
    (count) =>
      new Promise((resolve) => {
        let i = 0;
        const step = () => {
          if (++i >= count) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    n,
  );
}

export async function openDaw({
  viewport = { width: 1280, height: 800 },
  isMobile = false,
  hasTouch = false,
} = {}) {
  const modeInfo = await startViteOrOffline();
  const browser = await getBrowser();
  const context = await browser.newContext({ viewport, isMobile, hasTouch });
  if (modeInfo.mode === 'offline') {
    await attachOfflineRoutes(context, modeInfo.url);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];

  page.on('pageerror', (err) => pageErrors.push(String(err?.message || err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (!/favicon/i.test(txt)) consoleErrors.push(txt);
    }
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !/favicon/i.test(res.url())) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.goto(modeInfo.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.waitForSelector('.timeline .lane-row', { timeout: 25000 });
  await waitFrames(page, 3);

  return {
    mode: modeInfo.mode,
    url: modeInfo.url,
    context,
    page,
    pageErrors,
    consoleErrors,
    failedRequests,
    close: async () => {
      await context.close().catch(() => {});
    },
  };
}

export function assertCleanErrors(daw, label = 'DAW') {
  expect(daw.pageErrors, `${label} pageerror(s)`).toEqual([]);
  expect(daw.consoleErrors, `${label} console.error(s)`).toEqual([]);
  expect(daw.failedRequests, `${label} failed request(s)`).toEqual([]);
}

export function assertContained(child, parent, label, tol = 1.5) {
  expect(child.left, `${label} left`).toBeGreaterThanOrEqual(parent.left - tol);
  expect(child.top, `${label} top`).toBeGreaterThanOrEqual(parent.top - tol);
  expect(child.right, `${label} right`).toBeLessThanOrEqual(parent.right + tol);
  expect(child.bottom, `${label} bottom`).toBeLessThanOrEqual(parent.bottom + tol);
}

export async function assertNoTextSelection(page, label = 'drag') {
  const sel = await page.evaluate(() => String(window.getSelection ? window.getSelection() : ''));
  expect(sel, `${label} should not select text`).toBe('');
}

export async function openNoteEditor(page, trackIdx = 3, secIdx = 0) {
  const row = page.locator(`.row-track[data-track="${trackIdx}"]`);
  const count = await row.count();
  if (count > 0) {
    const cell = row.locator('.track-cell').nth(secIdx);
    await cell.scrollIntoViewIfNeeded();
    await cell.click();
  } else {
    const fallback = page.locator('.row-track').nth(trackIdx).locator('.track-cell').nth(secIdx);
    await fallback.scrollIntoViewIfNeeded();
    await fallback.click();
  }
  await page.waitForSelector('.ne-modal .ne-grid', { timeout: 10000 });
  await waitFrames(page, 4);
}
