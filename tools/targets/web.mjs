// The web target: STELLATE as an installable web app, a deployable copy of ui/ for a site of its own (docs/IPHONE.md).
//   node tools/build.mjs web   (S88_LANG=fr S88_STRINGS=strings.fr.json: in French, ui/spl/CONTRIBUTING.md)
// Copies ui/ (but the icon sheet, a tool) and writes the service worker's list of files and its version into the
// copy's sw.js: every file in the tree, and a hash of all their bytes, so each deployment that changes anything is a
// new version the phones fetch whole. ui/ itself is not touched (its sw.js is the 'dev' one, network first).
import { builderFiles, builderAsset } from './builder.mjs';
import { engineFiles } from './engine-files.mjs';
import { banks } from './banks.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { Script } from 'node:vm';
import { loadList } from '../os_files.mjs';
import { bundle, offline, installAsset, NAMED } from './web-bundle.mjs';

/** The copy is written beside OUT and put in its place whole, so a page that is open from there never finds half of a release
 * @param {{ root: string, out: string, was?: string, target?: { inApp?: boolean } }} at @returns {{ version: string }} */
export function build(at) {
  const next = at.out + '.new-' + process.pid;
  try { const made = write({ ...at, out: next, was: at.was ?? at.out }); fs.rmSync(at.out, { recursive: true, force: true }); fs.renameSync(next, at.out); return made; }
  finally { fs.rmSync(next, { recursive: true, force: true }); }
}
/** @param {{ root: string, out: string, was: string, target?: { inApp?: boolean } }} at @returns {{ version: string }} */
function write({ root: ROOT, out: OUT, was, target }) {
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
  const NEEDED = ['index.html', 'script.html', 'manifest.webmanifest', 's88engine.wasm', 's88engine.js', 'worklet.js', 'sound-ahead.js', 'status.js', 'web-backend.js', 'compute.js', 'samples.wav', 'tables.wav', 'icons/icon-192.png', 'icons/icon-512.png'];

  const files = [];
  const walk = d => { for (const f of fs.readdirSync(path.join(UI, d)).sort()) { if (f.startsWith('.')) continue; const rel = d ? d + '/' + f : f; if (fs.statSync(path.join(UI, rel)).isDirectory()) walk(rel); else if (!SKIP.has(rel)) files.push(rel); } };
  walk('');
  const missing = NEEDED.filter(f => !files.includes(f));
  if (missing.length) { throw new Error('ui/ is missing ' + missing.join(', ')); }

  const generated = new Map();
  for (const file of builderFiles) {
    files.push(file);
    generated.set(file, builderAsset(file));
  }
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

  // the sound banks in parts (banks.mjs). In an app the WAVs themselves are read
  const cut = inApp ? null : banks(f => fs.readFileSync(path.join(UI, f))), stamp = cut?.parts.stamp || '';
  for (const [name, data] of cut?.files || []) { generated.set(name, data); files.push(name); }
  if (cut) {
    const model = fs.readFileSync(path.join(UI, 'model.js'), 'utf8'), mark = '/** @type {BankParts | null} */ (null); /* @ROM */';
    if (!model.includes(mark)) throw new Error('The marker for the banks was not found in ui/model.js');
    generated.set('model.js', Buffer.from(model.replace(mark, '/** @type {BankParts | null} */ (' + JSON.stringify(cut.parts) + ');')));
  }

  // the pages' scripts, styles and first data in a few files (web-bundle.mjs)
  generated.set('script.html', Buffer.from(kernelPage));
  const read = (/** @type {string} */ rel) => generated.get(rel) ?? fs.readFileSync(from(rel));
  const engine = /s88engine\.js\?v=(\w+)/.exec(read('web-backend.js').toString('utf8'))?.[1] || '';
  const release = inApp ? null : engineFiles(ROOT);
  if (release) {
    for (const file of [...release.callers,...release.files]) {
      if (file.endsWith('.js') && file !== 's88engine.js') generated.set(file,release.link(read(file)));
    }
  }
  for (const [name, data] of bundle({ files: [...files], read, core: ['model.js', 'midi-io.js', 'sound-buffer.js', 'sound-ahead.js', 'status.js', 'sound-carry.js', 'rehearsal.js', 'web-backend.js', 'bridge.js', ...loadList], maps: !inApp })) { generated.set(name, data); if (!files.includes(name)) files.push(name); }

  if (release) for (const file of release.files) {
    const pinned = release.name(file);
    generated.set(pinned,read(file));
    if (release.pageScripts.includes(file)) {
      // Keep their ordinary page URLs unavailable to old workers.
      generated.set(file,Buffer.concat([Buffer.from("if (typeof document === 'undefined') throw Error('Reload Studio');\n"),read(file)]));
      files.push(pinned);
    } else files[files.indexOf(file)] = pinned;
  }

  const hash = crypto.createHash('sha256');
  // (a page of the last release that is open now asks for its own packs by their names: they stay until the next)
  const last = /** @type {[string, Buffer][]} */ ([]);
  if (!inApp && fs.existsSync(path.join(was, 'build.txt'))) for (const f of fs.readFileSync(path.join(was, 'build.txt'), 'utf8').split('\n')) if (NAMED.test(f) && !files.includes(f) && fs.existsSync(path.join(was, f))) last.push([f, fs.readFileSync(path.join(was, f))]);
  for (const [f, data] of last) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, f), data); }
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
  const made = `${engine} ${(commit || version).slice(0, 9)}${own && !process.env.S88_COMMIT && git('status', '--porcelain', '--untracked-files=no') ? '+' : ''}`.trim();
  for (const rel of files.filter(f => f.endsWith('.html'))) {
    const page = read(rel).toString('utf8'), stamped = page.replaceAll('@BUILD@', version).replace('data-build="dev"', 'data-build="' + version + '" data-made="' + made + '"');
    if (stamped !== page) fs.writeFileSync(path.join(OUT, rel), stamped);
  }
  if (inApp) { if (OVER) fs.rmSync(OVER, { recursive: true, force: true }); return { version }; }
  // which release the site has, for a page that has been open a while (S88Later.same), and which files are its own by name
  fs.writeFileSync(path.join(OUT, 'build.txt'), [version, ...files.filter(f => NAMED.test(f)), ''].join('\n')); files.push('build.txt');
  const assets = ['./', ...files.filter(installAsset)];
  const packs = offline(OUT, assets.filter(f => f !== './' && !/^(samples|tables)\.wav$|^banks\//.test(f))); // (the sound banks' parts: the worker fetches each by itself, past those the page has just had)
  const worker = sw.replace("const ROM = ''; /* @ROM */", "const ROM = '"+stamp+"';")
    .replace(/const VERSION = 'dev'; \/\* @VERSION \*\//, `const VERSION = '${version}'; /* @VERSION */`)
    .replace(/const ASSETS = \[\]; \/\* @ASSETS \*\//, `const ASSETS = ${JSON.stringify(assets)}; /* @ASSETS */`)
    .replace('const PACKS = []; /* @PACKS */', `const PACKS = ${JSON.stringify(packs)}; /* @PACKS */`);
  new Script(worker,{filename:'sw.js'});
  if (!worker.includes(stamp) || !generated.get('model.js').includes(stamp) || !worker.includes(version) || !worker.includes('"index.html"') || !worker.includes('offline-0.bin')) { throw new Error('The markers in ui/sw.js were not found'); }
  fs.writeFileSync(path.join(OUT, 'sw.js'), worker);
  fs.writeFileSync(path.join(OUT, '.nojekyll'), ''); // GitHub Pages: serve the files as they are
  if (OVER) fs.rmSync(OVER, { recursive: true, force: true });
  return { version };
}
