// The Mac plug-ins' icons, each cut from the plug-in's own face: plugins/icons/ID.png (1024 square, as macOS draws an app's).
//   node plugins/icons.mjs BANK [ID ...]     BANK: where plugins/bake.mjs and plugins/page.mjs have been run
// Run again when a face has changed, and look at what comes out. `--faces DIR` keeps the whole faces too, for the installer and the docs.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url'; import { launch } from './browser.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), f = args.indexOf('--faces'), faces = f >= 0 ? args.splice(f, 2)[1] : '', [bank, ...only] = args; if (!bank) { console.error('node plugins/icons.mjs BANK [--faces DIR] [ID ...]'); process.exit(2); }
/** @type {PluginEntry[]} */
const catalog = JSON.parse(fs.readFileSync(path.join(HERE, 'catalog.json'), 'utf8')).plugins;
/** @type {Record<string,string>} */
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', txt: 'text/plain' };
// where to cut: the middle of a square and its side, in the page's own pixels. pre: something to do first
/** @type {Record<string,[number,number,number]>} */
const CUT = {
  'west-distributor': [206, 712, 128], 'drone-lab': [392, 384, 240], silverfish: [199, 142, 116], walnut: [694, 246, 216], quintet: [966, 214, 176], 'field-case': [214, 238, 210], orrery: [592, 332, 356], hundred: [126, 140, 122], 'boom-machine': [148, 176, 158], 'club-machine': [157, 218, 84],
};
/** @type {Record<string,[number,number,number]>} */
const VIEW = { 'stellate-piano': [0.47, 0.5, 1.0], 'stellate-guitar': [0.66, 0.47, 0.86], 'stellate-strings': [0.62, 0.46, 0.66], 'stellate-brass': [0.52, 0.42, 0.78], 'stellate-winds': [0.55, 0.42, 0.9], 'stellate-struck': [0.3, 0.45, 0.74] };
/** the preset an icon shows, where it is not the first */
/** @type {Record<string,string>} */
const SHOW = { 'stellate-winds': 'Alto sax' };
const server = http.createServer((q, r) => { const p = decodeURIComponent(q.url?.split('?')[0] || '').slice(1), i = p.indexOf('/'), id = p.slice(0, i), n = p.slice(i + 1), to = n === 'bank.txt' ? path.join(bank, id, n) : path.join(bank, id, 'page', n.replaceAll('/', '__')); if (!fs.existsSync(to)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[n.split('.').pop() || ''] || 'application/octet-stream' }); r.end(fs.readFileSync(to)); }).listen(0);
const browser = await launch(); const address=server.address(); if (!address || typeof address==="string") throw Error("No server address"); fs.mkdirSync(path.join(HERE, 'icons'), { recursive: true });
for (const e of catalog) {
  if (only.length && !only.includes(e.id)) continue;
  const [w, h] = e.size, page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 4 }); await page.goto(`http://localhost:${address.port}/${e.id}/plugin.html`); await page.waitForFunction('window.S88Ready');
  await page.evaluate('S88Page.pretend = t => 0.3 * (0.5 + 0.5 * Math.sin(t / 170)) * (0.6 + 0.4 * Math.sin(t / 610))'); await page.waitForTimeout(1500);
  const show = SHOW[e.id];
  if (faces) { fs.mkdirSync(faces, { recursive: true }); await page.screenshot({ path: path.join(faces, e.id + '.png'), scale: 'device' }); }
  if (show) { await page.evaluate(n => window.S88Page.pick(window.S88Plugin.presets.indexOf(n)), show); await page.waitForTimeout(2500); }
  if (e.kind === 'effect') { await page.close(); continue; } // lab-icons.mjs
  let cut = CUT[e.id]; if (!cut) { const b = await page.locator('.md-pics > .mp').boundingBox(), v = VIEW[e.id]; if (!v || !b) throw Error(e.id); cut = [b.x + b.width * v[0], b.y + b.height * v[1], b.height * v[2]]; await page.addStyleTag({ content: '.mp .mp-say, .mp text, .mp .mp-rule, .mp .mp-grab:has(.mp-mic), .mp .mp-off, .mp .mp-mic { display: none !important } .mp { --screen-bg: var(--paper) !important; border-radius: 0 !important }' }); await page.evaluate(c => document.documentElement.style.setProperty('--paper', c), mixed(e.accent)); await page.waitForTimeout(300); }
  const [x, y, s] = cut, shot = await page.screenshot({ clip: { x: x - s / 2, y: y - s / 2, width: s, height: s } });
  await page.setViewportSize({ width: 256, height: 256 }); await page.setContent(`<style>*{margin:0}body{background:transparent;width:256px;height:256px}i{position:absolute;left:25px;top:23px;width:206px;height:206px;border-radius:46px;background:${mixed(e.accent)} url(data:image/png;base64,${shot.toString('base64')}) center/cover;box-shadow:0 3px 5px rgba(0,0,0,.32),0 0 1px rgba(0,0,0,.5)}i::after{content:"";position:absolute;inset:0;border-radius:46px;box-shadow:inset 0 1.200px 0 rgba(255,255,255,.55),inset 0 -1.200px 0 rgba(0,0,0,.2)}</style><i></i>`); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(HERE, 'icons', e.id + '.png'), omitBackground: true }); await page.close(); console.log(e.id);
}
await browser.close(); server.close();
/** the accent, made light: what a drawn instrument stands on */
/** @param {string} hex */
function mixed(hex) { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v * 0.55 + 255 * 0.45)).join(',')})`; }
