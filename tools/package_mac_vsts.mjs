#!/usr/bin/env node
// Packs the built Mac plug-ins (plugins/plugins.cmake) for other people. It installs nothing.
//   node tools/package_mac_vsts.mjs [--build build/native] [--out dist/plugins] [--only ID,ID] [--rehearse]
// It is all made in a new folder beside --out, which takes --out's place only when it is done, and only if --out is not there, is empty,
// or is what this script left there before with nothing added or changed (MARK, its files and their checksums). Anything else is left alone, and it stops.
// Into --out:
//   Stellate plug-ins.dmg    the one to give away: the installer, the remover and the source, in a window of their own
//   installer/               Stellate plug-ins.pkg by itself
//   pages/                   the installer's pages and pictures, to look at in a browser
//   index.html               a page to download them from, with its pictures
//   manifest.json            every file's size and checksum
// Signing is ad hoc, and nothing is sent anywhere, unless the environment asks for more (tools/mac-sign.mjs says how). --rehearse goes through
// those steps signed ad hoc, and only says what Apple would be sent.
import { pluginCredits } from './credits.mjs';
import { createHash } from 'node:crypto';
import {inflateSync} from 'node:zlib';
import {catalog, minimum} from '../plugins/installer/catalog.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { downloadPage } from '../plugins/installer/page.mjs';
import { run, signer } from './mac-sign.mjs';
import { refused } from './out-folder.mjs';
import { dsStore, aliasTo, bookmarkTo, setIcon } from '../plugins/installer/dsstore.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PARTS = path.join(ROOT, 'plugins/installer'), NAME = 'Stellate plug-ins', FAMILY = 'com.stellate.vst';
const esc = (/** @type {string} */ s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const read = (/** @type {string} */ f) => fs.readFileSync(f, 'utf8'), mb = (/** @type {number} */ n) => (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB', sha = (/** @type {string} */ f) => { const h = createHash('sha256'), fd = fs.openSync(f, 'r'), b = Buffer.alloc(1 << 22); for (let n; (n = fs.readSync(fd, b)); ) h.update(b.subarray(0, n)); fs.closeSync(fd); return h.digest('hex'); };
/** @type {(file:string)=>number} */
const sizeOf = p => { const s = fs.lstatSync(p); return s.isDirectory() ? fs.readdirSync(p).reduce((n, e) => n + sizeOf(path.join(p, e)), 0) : s.isSymbolicLink() ? 0 : s.size; };

/** the four formats: where the build leaves one, where it is installed, and what the installer says of it */
export const FORMATS = [
  { id: 'clap', name: 'CLAP', built: 'CLAP', ext: 'clap', to: 'Library/Audio/Plug-Ins/CLAP', on: true, about: 'For music programs that load CLAP plug-ins.' },
  { id: 'vst3', name: 'VST3', built: 'VST3', ext: 'vst3', to: 'Library/Audio/Plug-Ins/VST3', on: true, about: 'For music programs that load VST3 plug-ins.' },
  { id: 'au', name: 'Audio Unit', built: 'AU', ext: 'component', to: 'Library/Audio/Plug-Ins/Components', on: true, about: 'For music programs that load Audio Units.' },
  { id: 'app', name: 'App', built: 'Standalone', ext: 'app', to: 'Applications/Stellate', on: false, about: 'Runs on its own, without a music program. Choose an audio input for effects or a MIDI keyboard for instruments.' },
];
const SOURCE = 'Stellate plug-ins source.zip', MARK = '.made-by-package-mac-vsts.json';

/** The notices of everything of other people's that is inside. */
export function notices() {
  const mit = read(path.join(ROOT, 'LICENSE')); if (!/^\s*MIT License\n/.test(mit)) throw new Error('LICENSE is not the MIT license, which the installer says our code has: nothing is packed');
  /** @type {[string,string][]} */
  const parts = pluginCredits(ROOT).map((/** @type {{name:string,license:string,licenseText:string}} */ c)=>[c.name+' ('+c.license+')',c.licenseText]);
  const sections = read(path.join(ROOT,'ui/CREDITS.txt')).split(/\n(?=\d+\. )/);
  for (const [number,name] of /** @type {const} */ ([[1,'FluidR3 GM'],[8,'VocalSet'],[14,'Tabla strokes dataset'],[15,'CMU ARCTIC'],[23,'Wind measurements']])) {
    const body=sections.find(s=>s.startsWith(number+'. '));
    if (!body || !body.includes(name)) throw Error('Missing credit for '+name);
    // Only the grant is needed from the sample catalogue.
    parts.push([name,number===1 ? body.slice(body.indexOf('The licence (FluidR3')) : body.trim()]);
  }
  return {mit,parts};
}
export function licenseText() {
  const {mit,parts}=notices();
  return [mit,...parts.map(([title,body])=>title+'\n\n'+body)].join('\n\n')+'\n';
}
/** @param {string} title @param {string} body */
const page = (title, body) => `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>\n${read(path.join(PARTS, 'page.css'))}</style></head><body>\n${body}\n</body></html>\n`;
const picture = (/** @type {string} */ f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`; // (inside the page: the installer shows a page without a folder to look in)

/** What a folder holds, as paths, less what the Finder leaves there. */
/** @param {string} dir @returns {string[]} */
const inside = (dir, at = '') => fs.readdirSync(path.join(dir, at), { withFileTypes: true }).flatMap(e => { const rel = path.join(at, e.name); return e.isDirectory() ? inside(dir, rel) : e.name === '.DS_Store' ? [] : [rel]; });
/** What a file is: its checksum, or where it leads if it is a link. */
const print = (/** @type {string} */ f) => (fs.lstatSync(f).isSymbolicLink() ? 'link to ' + fs.readlinkSync(f) : sha(f));
/** Why OUT may not be replaced; '' when it may. It only looks. */
/** @param {string} out */
export function taken(out) {
  /** @type {string[]} */
  let more = []; const no = refused(ROOT, out, () => { let list; try { list = JSON.parse(read(path.join(out, MARK))).files; } catch { return false; } more = inside(out).filter(f => f !== MARK && !(list && Object.hasOwn(list, f) && list[f] === print(path.join(out, f)))); return !more.length; });
  return no + (no && more.length ? ': ' + more.slice(0, 3).join(', ') : '');
}
/** MADE put in OUT's place. What was there is ours (taken), and goes only once the new one is in. */
/** @param {string} made @param {string} out */
export function settle(made, out) {
  const no = taken(out); if (no) throw new Error(`${out} is left as it is: ${no}`);
  fs.writeFileSync(path.join(made, MARK), JSON.stringify({ what: 'tools/package_mac_vsts.mjs made this folder, and replaces it', files: Object.fromEntries(inside(made).map(f => [f, print(path.join(made, f))])) }, null, 1) + '\n');
  const old = made + '-before', had = fs.existsSync(out); if (had) fs.renameSync(out, old); fs.renameSync(made, out); if (had) fs.rmSync(old, { recursive: true });
}

/** the pages: what it is, the license, and what to do next */
/** @param {string} dir @param {PluginEntry[]} list @param {string} version @param {ReturnType<typeof notices>} lic */
function pages(dir, list, version, lic) {
  const dirs = '<table>'+FORMATS.map(f=>`<tr><td>${esc(f.name)}</td><td><code>/${esc(f.to)}</code></td></tr>`).join('')+'</table>';
  const about = `<p class="soft">For macOS ${minimum} or later. Works without the internet. Version ${esc(version)}.</p>`;
  fs.writeFileSync(path.join(dir, 'welcome.html'), page('Introduction',
    `<img src="${picture(path.join(PARTS, 'art/welcome.png'))}" alt="Plug-in icons">
<h1>${list.length} Stellate plug-ins</h1>
<p>${list.map(p=>esc(p.name)).join(' · ')}</p>
<p>Choose CLAP, VST3 or Audio Unit. Each format includes the whole collection in one bundle. Each plug-in has its own name and presets in your music program. Choose App to open the collection in Stellate.app. The installer replaces earlier copies of that format recorded by the Stellate installer. The installer log lists the files and receipts.</p>${about}`));
  fs.writeFileSync(path.join(dir, 'license.html'), page('License', `<h1 style="margin-top:0">In short</h1>
<p>You can use these plug-ins for anything, sell the music you make, and pass copies on.</p>
<p>Our code uses the MIT license. The other components keep their own licenses.</p>
<h2>Our own code</h2><pre>${esc(lic.mit)}</pre>
<h2>Other people’s work inside</h2>
${lic.parts.map(([n, t]) => `<h2>${esc(n)}</h2><pre>${esc(t.trim())}</pre>`).join('\n')}`));
  fs.writeFileSync(path.join(dir, 'conclusion.html'), page('Summary', `<h1 style="margin-top:0">Next</h1>
<p>Quit your music program if it is open, and open it again. Look for the plug-ins under the maker’s name, Stellate.</p>
<h2>Where the files are</h2>${dirs}
<p class="soft">A newer version that was there already is left as it is, and so is another maker’s plug-in of the same name.</p>
<p class="soft">If you installed for yourself only, the same folders are in your home folder.</p>
<p>Stellate.clap, Stellate.vst3 and Stellate.component each contain the complete collection. Stellate.app opens several windows with one audio and MIDI setup.</p>
<h2>Removal</h2><p>Open “Remove Stellate plug-ins” on the same disk to remove the installed bundles and app.</p>`));
}

/** Where a bundle has the sounds. A signature lets what is in a language's folder be missing, but not be something else: so a bundle
 * is whole in its package, without them, and again when the installer has linked them in */
export const BANK = 'Contents/Resources/en.lproj/Stellate.data';
/** the sounds out of a signed bundle, which must still pass: Apple refuses a package with one that does not
 * @param {string} at @param {{ verify(at: string): void }} sig */
export function lighten(at, sig) { fs.unlinkSync(path.join(at, BANK)); sig.verify(at); }

const suite = {id:'suite', name:'Stellate', target:'Stellate'};
/** @param {PluginEntry[]} list */
export const payloads = list => list.length ? FORMATS.map(f => ({p:suite,f})) : [];

// Share the remover's exact inventory and revalidation. Installer passes
// the installation location in $2 and target volume in $3. A component
// cleans only its own format after its replacement has arrived.
/** @param {string} format @param {string} [hash] @param {boolean} [before] */
export function upgradeScript(format,hash,before=false) {
  const part = FORMATS.find(f=>f.id===format);
  if (!part) throw Error('Unknown format');
  const code = read(path.join(PARTS,'remove.command'));
  const start = code.indexOf('enter() {'), end = code.indexOf('\nmine=()');
  if (start < 0 || end <= start) throw Error('Missing cleanup functions');
  // External symlinks fail strict signature verification. Restore the sealed
  // resource with a hard link before retiring older copies.
  if (hash && !/^[a-f0-9]{64}$/.test(hash)) throw Error('Invalid bank digest');
  const link = hash ? `
bank="$base/Library/Application Support/Stellate/${hash}/Stellate.data"
bundle="$base/${part.to}/Stellate.${part.ext}"
enter "$base" "${part.to}/Stellate.${part.ext}/${BANK}" || exit 1
if [[ ! -e Stellate.data ]]; then
  [[ ! -L Stellate.data && -f $bank && ! -L $bank ]] || exit 1
  [[ $(/usr/bin/shasum -a 256 < "$bank") == "${hash}  -" ]] || exit 1
  /bin/ln "$bank" Stellate.data || exit 1
fi
/usr/bin/codesign --verify --strict "$bundle" || exit 1
` : '';
  return `#!/bin/zsh -f
${code.slice(start,end)}
[[ $2 == /* && $3 == /* ]] || exit 1
base=\${2%/}
[[ -n $base ]] || base=\${3%/}
${link}old=()
for one in \${(f)"$(named "$base" ${format})"}; do
  ${before ? '[[ $one == com.stellate.vst.stellate.* ]] || continue' : ''}
  rel=\${one#* }
  if enter "$base" "$rel"; then no=$(why "$base" "$rel" "\${one%% *}"); else no="there is a link on the way to it"; fi
  if [[ -n $no ]]; then print -r -- "Left: $base/$rel: $no"
  else old+=("$one"); print -r -- "Replacing: $one"
  fi
done
(( $#old )) || exit 0
take "$base" "" "$old[@]"
`;
}

/** @typedef {{file:string,id:string,kb:number}} Component */
/** @param {PluginEntry[]} list @param {string} version @param {string} title @param {Record<string,Component>} pkgs */
export function distribution(list, version, title, pkgs) {
  const lines = [], choices = [], refs = [];
  const names = list.map(p=>p.name).join(', ');
  const data = pkgs.data;
  if (data) {
    const selected = FORMATS.map(f=>"choices['suite_"+f.id+"'].selected").join(' || ');
    lines.push('    <line choice="sounds"/>');
    choices.push(`  <choice id="sounds" visible="false" selected="${selected}"><pkg-ref id="${data.id}"/></choice>`);
    refs.push(`  <pkg-ref id="${data.id}" version="${version}" installKBytes="${data.kb}">data.pkg</pkg-ref>`);
  }
  for (const {p,f} of payloads(list)) {
    const key = p.id + '.' + f.id, k = pkgs[key];
    if (!k) throw Error(key);
    const label = f.name;
    const id = key.replace(/[.-]/g,'_');
    lines.push(`    <line choice="${id}"/>`);
    const description=esc(f.about+' Includes '+names+'.');
    choices.push(`  <choice id="${id}" title="${esc(label)}" description="${description}"`+
      ` start_selected="${f.on}"><pkg-ref id="${k.id}"/></choice>`);
    refs.push(`  <pkg-ref id="${k.id}" version="${version}" installKBytes="${k.kb}">${esc(path.basename(k.file))}</pkg-ref>`);
  }
  return `<?xml version="1.0" encoding="utf-8"?>
<installer-gui-script minSpecVersion="2">
  <title>${esc(title)}</title>
  <options customize="always" require-scripts="true" hostArchitectures="arm64,x86_64"/>
  <domains enable_anywhere="false" enable_currentUserHome="true" enable_localSystem="true"/>
  <volume-check><allowed-os-versions><os-version min="${minimum}"/></allowed-os-versions></volume-check>
  <background file="steps-light.tiff" alignment="bottomleft" scaling="none"/>
  <background-darkAqua file="steps-dark.tiff" alignment="bottomleft" scaling="none"/>
  <welcome file="welcome.html" mime-type="text/html"/>
  <license file="license.html" mime-type="text/html"/>
  <conclusion file="conclusion.html" mime-type="text/html"/>
  <choices-outline>
${lines.join('\n')}
  </choices-outline>
${choices.join('\n')}
${refs.join('\n')}
</installer-gui-script>
`;
}

// Include the working sources for rehearsal. Release signing requires a clean commit.
/** @param {string} file @param {string} work @param {boolean} signed */
function source(file, work, signed) {
  const git = (/** @type {string[]} */ ...args) => run('git',['--no-optional-locks','-C',ROOT,...args]);
  const commit = git('rev-parse','HEAD');
  const changed = !!git('status','--porcelain');
  if (changed && signed) throw Error('Commit the sources before signing');
  const top = path.join(work,'Stellate plug-ins source');
  const files = git('ls-files','-z').split('\0').filter(Boolean);
  // Local rehearsals can have new source files. Never archive ignored build
  // products, local settings, credentials or unrelated untracked files.
  if (changed) files.push(...git('ls-files','-zo','--exclude-standard','--',
    'plugins/installer/*.mjs','plugins/installer/*.json','tools/site-*.mjs',
    'site/media/plugins/*.webp','site/find-*.html','tests/site-*.test.mjs').split('\0').filter(Boolean));
  for (const name of files) {
    const src = path.join(ROOT,name), dest = path.join(top,'stellate',name);
    if (!fs.existsSync(src)) continue;
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    if (!fs.lstatSync(src).isFile()) throw Error('Expected a source file: '+name);
    fs.copyFileSync(src,dest);
  }
  fs.writeFileSync(path.join(top,'Read me.txt'),`Stellate plug-ins, ${commit}${changed?' with local changes':''}.

    cd stellate
    npm ci
    JOBS=4 tools/build-plugins.sh

See docs/TARGETS.md for build requirements and tests.
`);
  run('ditto',['-c','-k','--norsrc','--keepParent',top,file]);
  fs.rmSync(top,{recursive:true});
  return {commit,changed};
}

export async function pack({ build = 'build/native', out = 'dist/plugins', only = '', rehearse = false, sig = signer({ rehearse }) } = {}) {
  build = path.resolve(ROOT, build); out = path.resolve(ROOT, out);
  const version = catalog.version, want = only ? only.split(',') : null, list = catalog.plugins.filter(p => !want || want.includes(p.id));
  const cache = read(path.join(build,'CMakeCache.txt'));
  if (!/^S88_MAC_VSTS:BOOL=ON$/m.test(cache) || !minimum ||
      /^CMAKE_OSX_DEPLOYMENT_TARGET:[^=]+=(.+)$/m.exec(cache)?.[1]!==minimum)
    throw new Error('Expected a native build with the current deployment target');
  if (!list.length || (want && list.length !== new Set(want).size)) throw Error('Unknown plug-in in ' + only);
  const bundles = payloads(list);
  const lic = notices();
  const place = out, no = taken(place); if (no) throw new Error(`${place} is left as it is: ${no}. Give another folder with --out`); fs.mkdirSync(path.dirname(place), { recursive: true });
  const work = fs.mkdtempSync(path.join(path.dirname(place), 'stellate-pkg-'));
  /** @type {Record<string,Component>} */
  const made = {};
  const entries = list.map(p => {
    /** @type {Record<string,{bundle:string,bytes:number,folder:string}>} */
    const formats = {};
    return {...p,presetCount:0,formats};
  });
  out = fs.mkdtempSync(path.join(path.dirname(place), `.${path.basename(place)}-`)); fs.chmodSync(out, 0o755); const installer = path.join(out, 'installer'); fs.mkdirSync(installer);
  /** @param {string} file @param {PluginEntry[]} plugs @param {string} title @param {string} res */
  const product = (file, plugs, title, res) => { const xml = path.join(work, 'distribution.xml'); fs.writeFileSync(xml, distribution(plugs, version, title, made));
    run('xmllint', ['--noout', xml]); sig.product(['--distribution', xml, '--package-path', path.join(work, 'parts'), '--resources', res, '--identifier', `${FAMILY}.installer`, '--version', version], file); };
  try {
    const src = path.join(out,SOURCE);
    const from = source(src,work,sig.real);
    const bank = path.join(build,'plugin_data/suite/Stellate.data');
    const digest = sha(bank), bytes = fs.readFileSync(bank), start = bytes.indexOf(10)+1;
    const {ids,index} = JSON.parse(bytes.subarray(0,start).toString());
    if (JSON.stringify(ids)!==JSON.stringify(list.map(p=>p.id))) throw Error('Wrong products in bank');
    const counts=JSON.parse(read(path.join(PARTS,'presets.json')));
    for (const entry of entries) {
      const [offset,length] = index[entry.id+'/plugin.json'];
      const meta = JSON.parse(inflateSync(bytes.subarray(start+offset,start+offset+length)).toString());
      if (meta.id!==entry.id || meta.name!==entry.name || meta.version!==version || !meta.presets.length)
        throw Error('Stale bank for '+entry.id);
      if(counts[entry.id]!==meta.presets.length) throw Error('Stale installer count for '+entry.id);
      entry.presetCount = meta.presets.length;
    }
    fs.mkdirSync(path.join(work, 'parts'));
    /** @typedef {(p:typeof suite, f:typeof FORMATS[number])=>string} Location */
    /** @type {Location} */
    const root = (p, f) => path.join(work, 'root', `${p.id}.${f.id}`);
    /** @type {Location} */
    const placed = (p, f) => path.join(root(p, f), f.to, `${p.name}.${f.ext}`);
    for (const {p,f} of bundles) {
      const from = path.join(build, `${p.target}_artefacts/Release`, f.built, `${p.name}.${f.ext}`), at = placed(p, f); if (!fs.existsSync(path.join(from, 'Contents/MacOS'))) throw new Error('not built: ' + path.relative(ROOT, from));
      const bin = path.join(from, 'Contents/MacOS', p.name);
      const targets = [...run('vtool',['-show-build',bin]).matchAll(/minos (\S+)/g)];
      if (targets.length!==2 || targets.some(m=>m[1]!==minimum)) throw Error('Unexpected macOS target in '+bin);
      if (/@(?:loader_path|executable_path|rpath)/.test(run('otool', ['-L', bin])))
        throw Error('External dependency in ' + bin);
      if (sha(path.join(from,BANK))!==digest) throw Error('Mismatched bank in '+bin);
      if (read(path.join(from,'Contents/Resources/Licenses.txt'))!==licenseText())
        throw Error('Rebuild with current notices before packing '+p.name);
      fs.mkdirSync(path.dirname(at), { recursive: true });
      run('ditto', ['--noextattr', '--norsrc', from, at]);
      sig.bundle(at, f.id === 'app' ? path.join(PARTS, 'input.plist') : undefined);
    }
    if (sig.notary) { const zip = path.join(work, NAME + '.zip'), all = bundles.map(({p,f}) => placed(p,f)); run('ditto', ['-c', '-k', path.join(work, 'root'), zip]); sig.notarize(zip, all); fs.rmSync(zip); all.forEach(sig.assess); }
    const common = path.join(work,'common');
    const support = path.join(common,'Library/Application Support/Stellate',digest);
    fs.mkdirSync(support,{recursive:true});
    fs.copyFileSync(bank,path.join(support,'Stellate.data'));
    const data = {id:FAMILY+'.data.'+digest,file:path.join(work,'parts/data.pkg'),kb:Math.ceil(bytes.length/1024)};
    run('pkgbuild',['--root',common,'--identifier',data.id,'--version',version,'--install-location','/',
      '--min-os-version',minimum,'--compression','latest',data.file]);
    made.data=data;
    if (rehearse) {
      const listing = run('pkgutil',['--payload-files',data.file]);
      if (!listing.includes('/'+digest+'/Stellate.data')) throw Error('Missing shared sounds');
      console.log('data.pkg',listing.split('\n').find(line=>line.endsWith('/Stellate.data')));
    }
    for (const {p,f} of bundles) {
        const at = placed(p, f);
        const bin = path.join(at, 'Contents/MacOS', p.name), archs = run('lipo', ['-archs', bin]).split(' ').sort().join(' '); if (archs !== 'arm64 x86_64') throw new Error(`${p.name}.${f.ext} is for ${archs} only`);
        const says = run('plutil', ['-extract', 'CFBundleShortVersionString', 'raw', path.join(at, 'Contents/Info.plist')]); if (says !== version) throw new Error(`${p.name}.${f.ext} says version ${says}, the catalogue ${version}`);
        // always the folder it names: without this the installer would replace a copy it found somewhere else, such as a build folder. And
        // there, only an older one of ours: not a newer one, nor another maker's of the same name
        const plist = path.join(work, 'component.plist'); fs.writeFileSync(plist, `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><array><dict><key>RootRelativeBundlePath</key><string>${esc(path.join(f.to, `${p.name}.${f.ext}`))}</string><key>BundleIsRelocatable</key><false/><key>BundleIsVersionChecked</key><true/><key>BundleHasStrictIdentifier</key><true/><key>BundleOverwriteAction</key><string>upgrade</string></dict></array></plist>`);
        const id = `${FAMILY}.${p.id}.${f.id}`, file = path.join(work, 'parts', `${p.id}.${f.id}.pkg`);
        const scripts = fs.mkdtempSync(path.join(work,'scripts-'));
        // The old individual Stellate and the suite have the same filename,
        // but different IDs. Strict identifier checking protects unreceipted copies.
        fs.writeFileSync(path.join(scripts,'preinstall'),upgradeScript(f.id,undefined,true),{mode:0o755});
        fs.writeFileSync(path.join(scripts,'postinstall'),upgradeScript(f.id,digest),{mode:0o755});
        lighten(at, sig);
        run('pkgbuild', ['--scripts',scripts,'--root', root(p, f), '--component-plist', plist, '--identifier', id, '--version', version, '--install-location', '/', '--min-os-version', minimum, '--compression', 'latest', file]);
        if (rehearse) {
          const listing = run('pkgutil',['--payload-files',file]).split('\n');
          const folder = './'+f.to+'/'+p.name+'.'+f.ext;
          if (!listing.includes(folder+'/Contents/MacOS/'+p.name) ||
              !listing.includes(folder+'/Contents/Resources/Licenses.txt') ||
              listing.some(line=>line.endsWith('/Stellate.data'))) throw Error('Wrong payload in '+id);
          console.log(path.basename(file),folder);
        }
        const bytes = sizeOf(at); made[`${p.id}.${f.id}`] = { id, file, kb: Math.ceil(bytes / 1024) };
        for (const entry of entries)
          entry.formats[f.id] = { bundle: `${p.name}.${f.ext}`, bytes, folder: '/' + f.to };
        fs.rmSync(root(p, f), { recursive: true });
      }
    fs.writeFileSync(path.join(installer,'Licenses.txt'),licenseText());
    const res = path.join(work, 'res'); fs.mkdirSync(res); pages(res, list, version, lic);
    for (const s of ['light', 'dark']) { const two = path.join(PARTS, `art/steps-${s}.png`), a = path.join(work, 'one.png'), b = path.join(work, 'two.png'); run('sips', ['-Z', '206', two, '--out', a]); fs.copyFileSync(two, b); run('sips', ['-s', 'dpiWidth', '144', '-s', 'dpiHeight', '144', b]); run('tiffutil', ['-cathidpicheck', a, b, '-out', path.join(res, `steps-${s}.tiff`)]); }
    const whole = path.join(installer, NAME + '.pkg'); product(whole, list, NAME, res); sig.notarize(whole); sig.assess(whole);
    fs.cpSync(res, path.join(out, 'pages/all'), { recursive: true }); fs.copyFileSync(path.join(work, 'distribution.xml'), path.join(out, 'pages/all/distribution.xml'));
    const dmg = path.join(out, NAME + '.dmg'); disk(dmg, whole, src, work, sig, rehearse, list); sig.notarize(dmg); sig.assess(dmg);
    fs.mkdirSync(path.join(out, 'icons')); for (const p of list) fs.copyFileSync(
      path.join(ROOT,'site/media/plugins',p.id+'.webp'),path.join(out,'icons',p.id+'.webp'));
    fs.copyFileSync(path.join(PARTS, 'art/top.png'), path.join(out, 'top.png'));
    fs.writeFileSync(path.join(out, 'index.html'), downloadPage({ version, disk: { file: path.basename(dmg), bytes: fs.statSync(dmg).size }, source: { file: SOURCE, bytes: fs.statSync(src).size }, plugins: entries }));
    const files = Object.fromEntries([dmg, whole, src, path.join(installer,'Licenses.txt')].map(f => [path.relative(out, f), { bytes: fs.statSync(f).size, sha256: sha(f) }]));
    fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ version, vendor: catalog.vendor, bundlePrefix: catalog.bundlePrefix, date: new Date().toISOString().slice(0,10), minimum, notarized: sig.real && sig.notary && !rehearse, signed: sig.word, source: from, files, plugins: entries }, null, 1) + '\n');
    for (const [f, x] of Object.entries(files)) console.log(f, mb(x.bytes)); settle(out, place); return { version, files: Object.keys(files) };
  } finally { fs.rmSync(work, { recursive: true, force: true }); if (out !== place) fs.rmSync(out, { recursive: true, force: true }); } // (the new folder is still here only if something went wrong)
}

/** @param {boolean} source @returns {Record<string,[number,number]>} */
export function diskPositions(source) {
  const names = [`Install ${NAME}.pkg`, `Remove ${NAME}.command`, ...(source ? [SOURCE] : []), 'Licenses.txt'];
  return Object.fromEntries(names.map((name,i) => [name, [Math.round((i+.5)*680/names.length), 330]]));
}

// Only the upgrade hooks need the historical receipt inventory. The new
// remover lists the contents, but removes the four suite bundles as units.
/** @param {PluginEntry[]} list */
export function remover(list) {
  const code=read(path.join(PARTS,'remove.command'));
  const start=code.indexOf('  # Begin upgrade inventory');
  const end=code.indexOf('  # End upgrade inventory',start);
  const main=code.indexOf('\nmine=()');
  if(start<0 || end<=start || main<=end) throw Error('Missing upgrade inventory');
  const names=list.map(p=>p.name).join(', ').replaceAll("'", "'\\''");
  const intro="print -r -- 'Stellate plug-ins: "+names+"'\n";
  return code.slice(0,start)+'  local -a products=() revisions=()'+
    code.slice(code.indexOf('\n',end),main)+'\n'+intro+code.slice(main);
}

/** The disk image: the installer, the remover and the source under a picture of what is inside. */
/** @param {string} file @param {string} pkg @param {string} src @param {string} work
 * @param {ReturnType<typeof signer>} sig @param {boolean} rehearse @param {PluginEntry[]} list */
function disk(file, pkg, src, work, sig, rehearse, list) {
  const rw = path.join(work, 'rw.dmg'), mount = path.join(work, NAME), art = path.join(PARTS, 'art'), first = `Install ${NAME}.pkg`, second = `Remove ${NAME}.command`; if (fs.existsSync(mount)) throw new Error(mount + ' is there already: eject it first');
  // Rehearse without mounting a volume or invoking Finder services.
  if (rehearse) fs.mkdirSync(mount);
  else {
    run('hdiutil', ['create', '-size', Math.ceil((fs.statSync(pkg).size + fs.statSync(src).size) / 1e6 * 1.05 + 30) + 'm', '-fs', 'HFS+', '-volname', NAME, rw]); run('hdiutil', ['attach', rw, '-mountpoint',mount,'-nobrowse', '-noautoopen']);
  }
  try {
    fs.copyFileSync(path.join(path.dirname(pkg),'Licenses.txt'),path.join(mount,'Licenses.txt'));
    fs.copyFileSync(pkg,path.join(mount,first));
    fs.copyFileSync(src,path.join(mount,SOURCE));
    const remove=path.join(mount,second);
    fs.writeFileSync(remove,remover(list),{mode:0o755});
    if (sig.hard) sig.sign(remove);
    if (!rehearse) {
      const back = path.join(mount, '.background'); fs.mkdirSync(back); const pic = path.join(back, 'disk.tiff'), a = path.join(work, 'd1.png'), b = path.join(work, 'd2.png'); fs.copyFileSync(path.join(art, 'disk.png'), a); fs.copyFileSync(path.join(art, 'disk@2x.png'), b); run('sips', ['-s', 'dpiWidth', '144', '-s', 'dpiHeight', '144', b]); run('tiffutil', ['-cathidpicheck', a, b, '-out', pic]);
      setIcon(path.join(mount, first), path.join(art, 'package.png')); setIcon(mount, path.join(art, 'package.png'));
      fs.writeFileSync(path.join(mount, '.DS_Store'), dsStore({ size: [680, 440], icon: 96, text: 13, at: diskPositions(true), alias: aliasTo(pic, mount, NAME), bookmark: bookmarkTo(pic) }));
    }
  } finally { if (!rehearse) run('hdiutil', ['detach', mount]); }
  if (rehearse) run('hdiutil',['makehybrid','-hfs','-hfs-volume-name',NAME,'-o',rw,mount]);
  run('hdiutil', ['convert', rw, '-format', 'ULFO', '-o', file]); if (sig.hard) sig.sign(file);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), opt = (/** @type {string} */ n) => { const i = a.indexOf('--' + n); return i < 0 ? undefined : a[i + 1]; };
  await pack({ build: opt('build'), out: opt('out'), only: opt('only'), rehearse: a.includes('--rehearse') });
}
