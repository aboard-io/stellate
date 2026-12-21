// STELLATE 88 as an installable web app: a deployable copy of ui/ for a site of its own (GitHub Pages; see
// docs/IPHONE.md and .github/workflows/pages.yml).
//   node tools/build_pwa.mjs [outDir=build/pages]   (S88_LANG=fr S88_STRINGS=strings.fr.json: in French, ui/spl/README.md)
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
import { fileURLToPath } from 'node:url';
import { loadList, optional, phone } from './os_files.mjs';
import { lite } from './minify_lite.mjs'; // (whole-line comments and indentation out: a sixth of the bundle; FULL=1 keeps them)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UI = path.join(ROOT, 'ui');
const OUT = path.resolve(ROOT, process.argv[2] || 'build/pages');
const SKIP = new Set(['sheet.html', 'sw.js', 'spl/strings.json']); // the icon sheet is a tool; sw.js is written below; the words are for translators
// A translated deploy: S88_LANG=fr S88_STRINGS=strings.fr.json (the translator's {id: text} for ui/spl/strings.json).
// tools/spl_strings.mjs --build writes the translated scripts and the catalog, pictures and voices made from them,
// and the copy takes each of those in place of the English.
const OVER = process.env.S88_STRINGS ? fs.mkdtempSync(path.join(os.tmpdir(), 's88-lang-')) : '';
if (OVER) execFileSync(process.execPath, [path.join(ROOT, 'tools/spl_strings.mjs'), '--build', process.env.S88_LANG || 'xx', path.resolve(process.env.S88_STRINGS), OVER], { stdio: 'inherit' });
const from = (/** @type {string} */ rel) => OVER && fs.existsSync(path.join(OVER, rel)) ? path.join(OVER, rel) : path.join(UI, rel);
const NEEDED = ['index.html', 'machine.html', 'manifest.webmanifest', 's88engine.wasm', 's88engine.js', 'worklet.js', 'web-backend.js', 'compute.js', 'samples.wav', 'tables.wav', 'icons/icon-192.png', 'icons/icon-512.png'];

const files = [];
const walk = d => { for (const f of fs.readdirSync(path.join(UI, d)).sort()) { if (f.startsWith('.')) continue; const rel = d ? d + '/' + f : f; if (fs.statSync(path.join(UI, rel)).isDirectory()) walk(rel); else if (!SKIP.has(rel)) files.push(rel); } };
walk('');
const missing = NEEDED.filter(f => !files.includes(f));
if (missing.length) { console.error('build_pwa: ui/ is missing ' + missing.join(', ') + (missing.some(f => f.startsWith('s88engine')) ? ' (wasm/build.sh makes the engine)' : '')); process.exit(1); }

// The machine's page (machine.html) gets its scripts in a few bundles, in the packages' exact order. Optional ones
// load from their own URL (Band resolves assets relative to document.currentScript). The Studio's page (index.html)
// goes as it is, so the files it loads one by one stay in the offline list too.
const html = fs.readFileSync(path.join(UI, 'machine.html'), 'utf8');
const studioPage = fs.readFileSync(path.join(UI, 'index.html'), 'utf8');
const separate = new Set(optional);
const scripts = [], bundled = new Set(), generated = new Map();
let group = [];
function flush() {
  if (!group.length) return;
  const name = 'dmaos-' + generated.size + '.js';
  const read = (/** @type {string} */ file) => { const s = fs.readFileSync(from(file),'utf8'); return process.env.FULL ? s : lite(s).code; };
  const source = group.map(file => '// ' + file + '\n' + read(file)).join('\n;\n');
  new Script(source, {filename:name}); // reject conflicting declarations before deployment
  generated.set(name, Buffer.from(source));
  scripts.push(name);
  group = [];
}
for (const file of loadList) {
  if (separate.has(file)) { flush(); scripts.push(file); }
  else { group.push(file); bundled.add(file); }
}
flush();
// Start the downloads together. The existing loader controls execution and error reporting.
const bundles = [...generated.keys()];
// Ship the loop player with the toolkit and theory it calls. A cached
// shell can no longer combine a new player with an old chord API.
const loop=fs.readFileSync(path.join(UI,'studios/loop.js'),'utf8');
const studioCode=phone.map(file=>fs.readFileSync(from(file),'utf8')).join('\n;\n')+
  '\n;window.S88StartLoop=()=>{\n'+loop+'\n};\n';
new Script(studioCode,{filename:'studio.js'});
generated.set('studio.js',Buffer.from(studioCode));
// Older HTML requests the separate player. Use its own bundle's entry
// point or recover the worker before touching the user's draft.
generated.set('studios/loop.js',Buffer.from(`
if (window.S88StartLoop) window.S88StartLoop();
else window.studioReady=(async()=>{
  const sw=navigator.serviceWorker;
  if(!sw) throw Error('Reload to update the studio.');
  document.getElementById('studio-progress').textContent='Updating the studio';
  const updated=new Promise(resolve=>sw.addEventListener('controllerchange',resolve,{once:true}));
  const registration=await sw.register('${html.match(/'((?:sw\.js)\?studio-\d+)'/)[1]}',{updateViaCache:'none'});
  await registration.update();
  await Promise.race([updated,new Promise((_,reject)=>setTimeout(()=>reject(Error('Reconnect and reload to update the studio.')),30000))]);
  location.reload();
  await new Promise(()=>{});
})();
`));
const preload = `for (const file of studio?['studio.js']:${JSON.stringify(bundles)}) {
    const link=document.createElement('link');
    link.rel='preload'; link.as='script'; link.href=file; document.head.append(link);
  }`;
const lists = JSON.stringify({ os: scripts, optional, phone: ['studio.js'] });
const machine = html.replace('null; /* @FILES */', lists + ';').replace('  const progress =', preload + '\n  const progress =');
if (!machine.includes(lists) || !machine.includes(preload)) throw new Error('The markers in ui/machine.html were not found');
files.push(...bundles,'studio.js');

const romHash = crypto.createHash('sha256');
// Three finite differences make smooth 16-bit waveforms compressible.
// Work on every word, including the header, so decoding restores the exact
// original file without needing a WAV parser. Keep WAVs for older browsers.
for (const name of ['samples.wav','tables.wav']) {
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
const stamp = romHash.digest('hex').slice(0,16);
const model = fs.readFileSync(path.join(UI,'model.js'),'utf8');
generated.set('model.js',Buffer.from(model.replace("const romStamp = ''; /* @ROM */", "const romStamp = '"+stamp+"';")));

const hash = crypto.createHash('sha256');
fs.rmSync(OUT, { recursive: true, force: true });
let bytes = 0;
for (const rel of files) {
  const data = rel === 'machine.html' ? Buffer.from(machine) : generated.get(rel) ?? fs.readFileSync(from(rel));
  hash.update(rel + '\0' + data.length + '\0'); hash.update(data); bytes += data.length;
  fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true });
  fs.writeFileSync(path.join(OUT, rel), data);
}
const sw = fs.readFileSync(path.join(UI, 'sw.js'), 'utf8');
hash.update(sw);
const version = hash.digest('hex').slice(0, 16);
// Stamp the pages after hashing the templates. The running studio can now
// compare its own build with the one that took control in the background.
// acid.html is the machine's page at an address older links use.
const stamped = (page, name) => {
  const shell = page.replace('data-build="dev"', 'data-build="' + version + '"');
  if (shell === page) throw new Error('Missing build marker in ' + name);
  return shell;
};
// The Studio's page asks for its scripts by build; its styles and its modules' imports are tagged here to match.
const tagged = (text, re) => text.replace(re, (_, name, end) => name + '?v=' + version + end);
fs.writeFileSync(path.join(OUT, 'index.html'), tagged(stamped(studioPage, 'index.html'), /(href="studio\/css\/[\w-]+\.css)(")/g));
for (const rel of files.filter(f => /^studio\/[\w-]+\.js$/.test(f)))
  fs.writeFileSync(path.join(OUT, rel), tagged(fs.readFileSync(path.join(OUT, rel), 'utf8'), /^((?:import|\} from) .*?'\.\/[\w-]+\.js)(';)$/gm));
for (const file of ['machine.html', 'acid.html']) fs.writeFileSync(path.join(OUT, file), stamped(machine, 'machine.html'));
const assets = ['./', ...files.filter(f => !f.startsWith('cards/')).filter(f => (!bundled.has(f) || studioPage.includes(f) || ['os/app/looper.js','os/app/desk.js','os/app/studios.js','os/core/micro.js'].includes(f)))]; // (a card, THE GM CARD's 9 MB, is fetched when it is put in, then kept: not installed with the rest)
const out = sw.replace("const ROM = ''; /* @ROM */", "const ROM = '"+stamp+"';")
  .replace(/const VERSION = 'dev'; \/\* @VERSION \*\//, `const VERSION = '${version}'; /* @VERSION */`)
  .replace(/const ASSETS = \[\]; \/\* @ASSETS \*\//, `const ASSETS = ${JSON.stringify(assets)}; /* @ASSETS */`);
new Script(out,{filename:'sw.js'});
if (!out.includes(stamp) || !generated.get('model.js').includes(stamp) || !out.includes(version) || !out.includes('"index.html"')) { console.error('build_pwa: the markers in ui/sw.js were not found'); process.exit(1); }
fs.writeFileSync(path.join(OUT, 'sw.js'), out);
fs.writeFileSync(path.join(OUT, '.nojekyll'), ''); // GitHub Pages: serve the files as they are
if (OVER) fs.rmSync(OVER, { recursive: true, force: true });
console.log(`build_pwa: ${files.length + 2} files, ${(bytes / 1048576).toFixed(1)} MB, version ${version} -> ${path.relative(ROOT, OUT) || OUT}`);
