// What the browser scripts share: Playwright, and the pages they open. A script run alone serves ui/ for itself; given
// an address (node tests/browser/acid-phone.mjs http://localhost:8088/) it uses the site there. The service worker's
// scripts (pwa-*.mjs) take a deployed copy, dist/web, which tools/build.mjs web writes.
import {existsSync, readFileSync, statSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';

// (require, not import: it finds a Playwright installed globally through NODE_PATH)
export const {chromium, webkit, devices} = createRequire(import.meta.url)('playwright-core');
// Pixel comparisons after presentation need a readable canvas. WebGL
// discards the back buffer, so exercise Atlas's plain target in these tests.
export function readableArrange() {
  const proto = HTMLCanvasElement.prototype;
  proto.getContext = new Proxy(proto.getContext, {
    apply(get, canvas, args) {
      if (args[0] === 'webgl2' && canvas.parentElement?.classList.contains('song-picture')) return null;
      return Reflect.apply(get, canvas, args);
    }
  });
}
// No test opens the sound device: it is the one that somebody at this computer listens to, and a page that opens it makes it late.
// What a page plays is still made and can be measured.
/** in every page a write in a song throws (ui/os/doc/store.js) */
const FROZEN = () => { /** @type {any} */ (window).S88_FROZEN = true; };
async function guarded(/** @type {Promise<any>} */ opened) {
  const b = await opened, make = b.newContext?.bind(b);
  if (!make) { await b.addInitScript(FROZEN); return b; }
  b.newContext = async (/** @type {any[]} */ ...a) => { const c = await make(...a); await c.addInitScript(FROZEN); return c; };
  const page = b.newPage.bind(b);
  b.newPage = async (/** @type {any[]} */ ...a) => { const p = await page(...a); await p.addInitScript(FROZEN); return p; };
  return b;
}
/** which browser: CHROME_PATH, else Playwright's own, else (that one not downloaded) the Chrome of this computer */
const CHROME = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' };
for (const how of ['launch', 'launchPersistentContext']) {
  const plain = chromium[how].bind(chromium);
  chromium[how] = (...a) => {
    const at = how === 'launch' ? 0 : 1, o = a[at] || {};
    a[at] = { ...(o.executablePath || o.channel ? {} : CHROME), ...o, args: ['--disable-audio-output', ...(o.args || [])] };
    return guarded(plain(...a));
  };
}
export const root = fileURLToPath(new URL('../../', import.meta.url));

const TYPES = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.mp4':'video/mp4', '.m4a':'audio/mp4', '.jpg':'image/jpeg', '.json':'application/json',
  '.wasm':'application/wasm', '.webmanifest':'application/manifest+json', '.svg':'image/svg+xml', '.png':'image/png'};

/** serve a folder on a free port; its address. The server never holds the script open. `change` may rewrite a file on
 * its way out: a newer release, say. */
export async function serve(dir, change = (/** @type {string} */ path, /** @type {Buffer} */ data) => data) {
  const server = createServer((req,res)=>{
    const path = normalize(decodeURIComponent(new URL(req.url,'http://x').pathname));
    let file = join(dir,path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file,'index.html');
    if (!existsSync(file)) { res.writeHead(404).end(); return; }
    // A chapter jump needs the same byte-range support as the media host.
    if (['.mp4','.m4a'].includes(extname(file))) {
      const data = change(path,readFileSync(file));
      const range = /^bytes=(\d+)-(\d*)$/.exec(typeof req.headers.range === 'string' ? req.headers.range : '');
      const start = range ? Number(range[1]) : 0;
      const end = range?.[2] ? Math.min(Number(range[2]),data.length-1) : data.length-1;
      if (start>end) { res.writeHead(416,{'Content-Range':'bytes */'+data.length}).end(); return; }
      if (range) res.setHeader('Content-Range',`bytes ${start}-${end}/${data.length}`);
      res.writeHead(range ? 206 : 200,{'Content-Type':extname(file)==='.m4a' ? 'audio/mp4' : 'video/mp4','Accept-Ranges':'bytes','Content-Length':end-start+1,'Cache-Control':'no-cache'});
      res.end(data.subarray(start,end+1));
      return;
    }
    res.writeHead(200,{'Content-Type':TYPES[extname(file)]||'application/octet-stream','Cache-Control':'no-cache',
      'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'});
    res.end(change(path, readFileSync(file)));
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  server.unref();
  return 'http://127.0.0.1:'+server.address().port+'/';
}

const given = /^https?:/.test(process.argv[2]||'') ? process.argv[2] : null;
/** the site the script tests: ui/ as it stands, or the deployed copy for a pwa-* script */
// (S88_ENGINE_DIR=build: with the engine built there, as the node tests take it)
const engine = process.env.S88_ENGINE_DIR ? join(root, process.env.S88_ENGINE_DIR) : null;
const built = (/** @type {string} */ path, /** @type {Buffer} */ data) => (/^[\\/]s88engine\.(js|wasm)$/.test(path) ? readFileSync(join(/** @type {string} */ (engine), path)) : data);
export const site = given || await serve(join(root, /[\\/]pwa-/.test(process.argv[1]) ? 'dist/web' : 'ui'), engine ? built : undefined);
/** the page that opens: the song, the library and everything else on one plane */
// Editor fixtures use the known tracks and recording in River. Use site for a new user.
export const home = (at='') => {
  const url = new URL('./'+at,site);
  url.searchParams.set('demo','river');
  return url.href;
};
/** @typedef {import('playwright-core').Page} Page */
/** @typedef {import('playwright-core').Browser} Browser */
/** A row of the menu that is open, by its name, wherever in the menu it is: what has more than eight rows has them in smaller menus (docs/HIG.md 19)
 * @param {import('playwright-core').Page | import('playwright-core').Frame} p @param {string | RegExp} name */
export async function row(p, name) {
  const pop = p.locator('.pl-pop'), hit = pop.locator('button:not(.has-sub)').filter({ hasText: name }), groups = pop.locator(':scope > button.has-sub');
  await pop.waitFor();
  if (await hit.count()) return hit.first();
  for (let i = 0, n = await groups.count(); i < n; ++i) {
    await groups.nth(i).click();
    await p.waitForTimeout(60);
    if (await hit.count()) return hit.first();
    const back = pop.locator('.pl-sub-back');
    if (await back.count()) await back.click();
  }
  throw new Error('no row of the menu is called ' + name + ': ' + (await pop.locator('button').allTextContents()).join(', '));
}
