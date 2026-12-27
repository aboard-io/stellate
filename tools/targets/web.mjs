// The web target: STELLATE as an installable web app, a deployable copy of ui/ for a site of its own (docs/IPHONE.md).
//   node tools/build.mjs web   (S88_LANG=fr S88_STRINGS=strings.fr.json: in French, ui/spl/CONTRIBUTING.md)
// Copies ui/ (but the icon sheet, a tool) and writes the service worker's list of files and its version into the
// copy's sw.js: every file in the tree, and a hash of all their bytes, so each deployment that changes anything is a
// new version the phones fetch whole. ui/ itself is not touched (its sw.js is the 'dev' one, network first).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { Script } from 'node:vm';
import { loadList } from '../os_files.mjs';
import { bundle, offline } from './web-bundle.mjs';

/** @param {{ root: string, out: string, target?: { inApp?: boolean } }} at @returns {{ version: string }} */
export function build({ root: ROOT, out: OUT, target }) {
  const UI = path.join(ROOT, 'ui');
  // In an app (the target "pages", cmake/app-pages.cmake) every file is there already: no service worker and nothing for
  // one, no sounds packed for the way, no old addresses. The browser's engine stays: song scripts run on it (ui/kernel.js).
  const inApp = !!(target && target.inApp);
  const SKIP = new Set(['sw.js', 'spl/strings.json', ...(inApp ? ['sheet.html'] : [])]); // sw.js is written below; the words are for translators
  // A translated deploy: S88_LANG=fr S88_STRINGS=strings.fr.json (the translator's {id: text} for ui/spl/strings.json).
  // tools/spl_strings.mjs --build writes the translated scripts and the catalog, pictures and voices made from them,
  // and the copy takes each of those in place of the English.
  const OVER = process.env.S88_STRINGS ? fs.mkdtempSync(path.join(os.tmpdir(), 's88-lang-')) : '';
  if (OVER) execFileSync(process.execPath, [path.join(ROOT, 'tools/spl_strings.mjs'), '--build', process.env.S88_LANG || 'xx', path.resolve(process.env.S88_STRINGS), OVER], { stdio: 'inherit' });
  // (S88_ENGINE_DIR: the engine built there, as the tests take it. An engine older than the page is refused)
  const ENGINE = process.env.S88_ENGINE_DIR ? path.resolve(ROOT, process.env.S88_ENGINE_DIR) : UI;
  try { execFileSync(process.execPath, [path.join(import.meta.dirname, 'engine-now.mjs'), ENGINE], { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' }); }
  catch (e) { throw new Error(String(/** @type {any} */ (e).stderr || e).trim()); }
  const from = (/** @type {string} */ rel) => /^s88engine\.(js|wasm)$/.test(rel) ? path.join(ENGINE, rel) : OVER && fs.existsSync(path.join(OVER, rel)) ? path.join(OVER, rel) : path.join(UI, rel);
  const NEEDED = ['index.html', 'script.html', 'manifest.webmanifest', 's88engine.wasm', 's88engine.js', 'worklet.js', 'web-backend.js', 'compute.js', 'samples.wav', 'tables.wav', 'icons/icon-192.png', 'icons/icon-512.png'];

  const files = [];
  const walk = d => { for (const f of fs.readdirSync(path.join(UI, d)).sort()) { if (f.startsWith('.')) continue; const rel = d ? d + '/' + f : f; if (fs.statSync(path.join(UI, rel)).isDirectory()) walk(rel); else if (!SKIP.has(rel)) files.push(rel); } };
  walk('');
  const missing = NEEDED.filter(f => !files.includes(f));
  if (missing.length) { throw new Error('ui/ is missing ' + missing.join(', ')); }

  const generated = new Map();
  const studioPage = fs.readFileSync(path.join(UI, 'index.html'), 'utf8');
  // The hidden page songs and loops play on (ui/script.html) has its list of scripts written in, one download sooner.
  const kernel = fs.readFileSync(path.join(UI, 'script.html'), 'utf8'), kernelPage = kernel.replace('null; /* @FILES */', JSON.stringify({ os: loadList }) + ';');
  if (kernelPage === kernel) throw new Error('The marker in ui/script.html was not found');
  // Addresses on home screens and in older links: acid.html, and machine.html?studio=pulse, lead to that studio.
  const moved = (/** @type {string} */ studio) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>STELLATE 88</title><script>
{ const id = new URLSearchParams(location.search).get('studio') || '${studio}'; location.replace('./' + (id ? '#studio:' + encodeURIComponent(id) + '/in' : '')); }
</script></head><body><a href="./">Open STELLATE 88</a></body></html>
`;
  if (!inApp) for (const [name, studio] of [['acid.html', 'acid'], ['machine.html', '']]) { generated.set(name, Buffer.from(moved(studio))); files.push(name); }

  const romHash = crypto.createHash('sha256');
  // Three finite differences make smooth 16-bit waveforms compressible.
  // Work on every word, including the header, so decoding restores the exact
  // original file without needing a WAV parser. Keep WAVs for older browsers.
  if (!inApp) for (const name of ['samples.wav','tables.wav']) {
    const data=fs.readFileSync(path.join(UI,name));
    if (data.length%2) throw Error('Expected whole 16-bit words in '+name);
    const view=new DataView(data.buffer,data.byteOffset,data.length);
    for (let pass=0;pass<3;pass++) for (let i=data.length-2;i>=2;i-=2)
      view.setUint16(i,view.getUint16(i,true)-view.getUint16(i-2,true),true);
    const packed=gzipSync(data);
    romHash.update(packed);
    generated.set(name+'.bin',packed);
    files.push(name+'.bin');
  }
  const stamp = inApp ? '' : romHash.digest('hex').slice(0,16); // (none: the WAVs themselves are read)
  const model = fs.readFileSync(path.join(UI,'model.js'),'utf8');
  if (!inApp) generated.set('model.js',Buffer.from(model.replace("const romStamp = ''; /* @ROM */", "const romStamp = '"+stamp+"';")));

  // the pages' scripts, styles and first data in a few files (web-bundle.mjs)
  generated.set('script.html', Buffer.from(kernelPage));
  const read = (/** @type {string} */ rel) => generated.get(rel) ?? fs.readFileSync(from(rel));
  for (const [name, data] of bundle({ files: [...files], read, core: ['model.js', 'midi-io.js', 'sound-buffer.js', 'sound-carry.js', 'rehearsal.js', 'web-backend.js', 'bridge.js', ...loadList], maps: !inApp })) { generated.set(name, data); if (!files.includes(name)) files.push(name); }

  const hash = crypto.createHash('sha256');
  fs.rmSync(OUT, { recursive: true, force: true });
  let bytes = 0;
  for (const rel of files) {
    const data = read(rel);
    hash.update(rel + '\0' + data.length + '\0'); hash.update(data); bytes += data.length;
    fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true });
    fs.writeFileSync(path.join(OUT, rel), data);
  }
  const sw = fs.readFileSync(path.join(UI, 'sw.js'), 'utf8');
  hash.update(sw);
  const version = hash.digest('hex').slice(0, 16);
  // Stamp the pages after hashing them. The running Studio can now compare its own build with the one that took
  // control in the background, and what a page loads is asked for by this build, past a copy the browser keeps.
  if (!studioPage.includes('data-build="dev"')) throw new Error('Missing build marker in index.html');
  // (and which engine and which commit it is, for who reads of a fault: ui/faults.js)
  const git = (/** @type {string[]} */ ...a) => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
  const own = fs.existsSync(path.join(ROOT, '.git')), commit = process.env.S88_COMMIT || (own ? git('rev-parse', 'HEAD') : '');
  const engine = /s88engine\.wasm\?v=(\w+)/.exec(read('web-backend.js').toString('utf8'))?.[1] || '';
  const made = `${engine} ${(commit || version).slice(0, 9)}${own && !process.env.S88_COMMIT && git('status', '--porcelain', '--untracked-files=no') ? '+' : ''}`.trim();
  for (const rel of files.filter(f => f.endsWith('.html'))) {
    const page = read(rel).toString('utf8'), stamped = page.replaceAll('@BUILD@', version).replace('data-build="dev"', 'data-build="' + version + '" data-made="' + made + '"');
    if (stamped !== page) fs.writeFileSync(path.join(OUT, rel), stamped);
  }
  if (inApp) { if (OVER) fs.rmSync(OVER, { recursive: true, force: true }); return { version }; }
  // The worker caches each chapter and the search index on first use.
  const assets = ['./', ...files.filter(f => !/^docs\/.*\.md$|^docs\/search\.json$|^cards\/(gm|archive)\.|\.js\.map$|^lib\/rapier\//.test(f))]; // (the Table's physics is fetched when the Table is opened; the sample cards, 9 and 4 MB, are fetched when they are put in, then kept; the small ones, the voice's and the players' models, install with the rest)
  const packs = offline(OUT, assets.filter(f => f !== './' && !/^(samples|tables)\.wav(\.bin)?$/.test(f))); // (the two sound ROMs: the worker keeps the copy the engine has just fetched)
  const out = sw.replace("const ROM = ''; /* @ROM */", "const ROM = '"+stamp+"';")
    .replace(/const VERSION = 'dev'; \/\* @VERSION \*\//, `const VERSION = '${version}'; /* @VERSION */`)
    .replace(/const ASSETS = \[\]; \/\* @ASSETS \*\//, `const ASSETS = ${JSON.stringify(assets)}; /* @ASSETS */`)
    .replace('const PACKS = []; /* @PACKS */', `const PACKS = ${JSON.stringify(packs)}; /* @PACKS */`);
  new Script(out,{filename:'sw.js'});
  if (!out.includes(stamp) || !generated.get('model.js').includes(stamp) || !out.includes(version) || !out.includes('"index.html"') || !out.includes('offline-0.bin')) { throw new Error('The markers in ui/sw.js were not found'); }
  fs.writeFileSync(path.join(OUT, 'sw.js'), out);
  fs.writeFileSync(path.join(OUT, '.nojekyll'), ''); // GitHub Pages: serve the files as they are
  if (OVER) fs.rmSync(OVER, { recursive: true, force: true });
  return { version };
}
