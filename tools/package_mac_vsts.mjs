#!/usr/bin/env node
// Packs the built Mac plug-ins (plugins/plugins.cmake) for other people. It installs nothing.
//   node tools/package_mac_vsts.mjs [--build build/vst] [--out dist/plugins] [--only ID,ID] [--rehearse]
// It is all made in a new folder beside --out, which takes --out's place only when it is done, and only if --out is not there, is empty,
// or is what this script left there before with nothing added or changed (MARK, its files and their checksums). Anything else is left alone, and it stops.
// Into --out:
//   Stellate plug-ins.dmg    the one to give away: the installer, the remover and the source, in a window of their own
//   Stellate plug-ins source.zip   what they are built from, which their licence says must come with them
//   installer/               Stellate plug-ins.pkg by itself, a package for each plug-in, and the source beside them again
//   pages/                   the installer's pages and pictures, to look at in a browser
//   index.html               a page to download them from, with its pictures
//   manifest.json            every file's size and checksum
// Signing is ad hoc, and nothing is sent anywhere, unless the environment asks for more (tools/mac-sign.mjs says how). --rehearse goes through
// those steps signed ad hoc, and only says what Apple would be sent.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { downloadPage, GROUPS } from '../plugins/installer/page.mjs';
import { run, signer } from './mac-sign.mjs';
import { refused } from './out-folder.mjs';
import { dsStore, aliasTo, bookmarkTo, setIcon } from '../plugins/installer/dsstore.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PARTS = path.join(ROOT, 'plugins/installer'), NAME = 'Stellate plug-ins', FAMILY = 'com.stellate.vst';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const read = f => fs.readFileSync(f, 'utf8'), mb = n => (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB', sha = f => { const h = createHash('sha256'), fd = fs.openSync(f, 'r'), b = Buffer.alloc(1 << 22); for (let n; (n = fs.readSync(fd, b)); ) h.update(b.subarray(0, n)); fs.closeSync(fd); return h.digest('hex'); };
const sizeOf = p => { const s = fs.lstatSync(p); return s.isDirectory() ? fs.readdirSync(p).reduce((n, e) => n + sizeOf(path.join(p, e)), 0) : s.isSymbolicLink() ? 0 : s.size; };

/** the three formats: where the build leaves one, where it is installed, and what the installer says of it */
export const FORMATS = [
  { id: 'vst3', name: 'VST3', built: 'VST3', ext: 'vst3', to: 'Library/Audio/Plug-Ins/VST3', on: true, about: 'For most music programs: Ableton Live, Bitwig Studio, Cubase, REAPER, Studio One and others.' },
  { id: 'au', name: 'Audio Unit', built: 'AU', ext: 'component', to: 'Library/Audio/Plug-Ins/Components', on: true, about: 'For Logic Pro, GarageBand, MainStage, and others that use Audio Units.' },
  { id: 'app', name: 'App', built: 'Standalone', ext: 'app', to: 'Applications/Stellate', on: false, about: 'Runs on its own, without a music program. Play it from the screen or a MIDI keyboard.' },
];
const SOURCE = 'Stellate plug-ins source.zip', HAND = 'Stellate plug-ins, no installer.zip', MARK = '.made-by-package-mac-vsts.json';

/** The notices of everything of other people's that is inside. JUCE's own list says what it carries. */
export function notices(juce) {
  const mit = read(path.join(ROOT, 'LICENSE')); if (!/^\s*MIT License\n/.test(mit)) throw new Error('LICENSE is not the MIT licence, which the installer says our code has: nothing is packed');
  const parts = [['musl, for the mathematics', 'third_party/musl-math/COPYRIGHT'], ['PocketFFT', 'third_party/pocketfft/LICENSE.md'], ['dr_libs', 'third_party/dr_libs/LICENSE'], ['yyjson', 'third_party/yyjson/LICENSE'], ['Surge Tunings Library', 'third_party/surge-tunings/LICENSE.md']].map(([n, f]) => [n, read(path.join(ROOT, f))]);
  const credits = read(path.join(ROOT, 'ui/CREDITS.txt')), at = credits.search(/^\d+\. .*(CMU|Pronouncing)/m); if (at < 0) throw new Error('ui/CREDITS.txt no longer has the CMU dictionary'); parts.push(['CMU Pronouncing Dictionary', credits.slice(at).split(/\n(?=\d+\. )/)[0]]);
  const tabla = credits.split(/\n(?=\d+\. )/).find(s => /^\d+\. The tabla/.test(s)); if (!tabla) throw new Error('ui/CREDITS.txt no longer has the tabla\'s dataset'); parts.push(['Tabla strokes dataset', tabla]);
  const bodies = credits.split(/\n(?=\d+\. )/).find(s => /^\d+\. .*Box3D/.test(s)); if (!bodies) throw new Error('ui/CREDITS.txt no longer has Box3D'); parts.push(['Box3D, with Verstable and a sort', bodies]);
  const m = path.join(juce, 'modules'), from = [['Audio Unit SDK', 'juce_audio_plugin_client/AU/AudioUnitSDK/LICENSE.txt'], ['VST3 SDK', 'juce_audio_processors_headless/format_types/VST3_SDK/LICENSE.txt'], ['HarfBuzz', 'juce_graphics/fonts/harfbuzz/COPYING'], ['SheenBidi', 'juce_graphics/unicode/sheenbidi/LICENSE'], ['LunaSVG', 'juce_graphics/drawables/lunasvg/LICENSE'], ['PlutoVG', 'juce_graphics/drawables/lunasvg/plutovg/LICENSE'], ['libpng', 'juce_graphics/image_formats/pnglib/LICENSE'], ['libwebp', 'juce_graphics/image_formats/libwebp/COPYING'], ['Opus', 'juce_audio_formats/codecs/opus/opus/COPYING'], ['opusfile', 'juce_audio_formats/codecs/opus/opusfile/COPYING'], ['libopusenc', 'juce_audio_formats/codecs/opus/libopusenc/COPYING'], ['zlib', 'juce_core/zip/zlib/LICENSE']];
  for (const [n, f] of from) parts.push([n, read(path.join(m, f))]);
  parts.push(['Independent JPEG Group', 'This software is based in part on the work of the Independent JPEG Group.']);
  return { mit, agpl: read(path.join(m, 'juce_gui_extra/native/typescript/webview-interop/LICENSE-AGPL.md')), parts };
}
const page = (title, body) => `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>\n${read(path.join(PARTS, 'page.css'))}</style></head><body>\n${body}\n</body></html>\n`;
const picture = f => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`; // (inside the page: the installer shows a page without a folder to look in)

/** What a folder holds, as paths, less what the Finder leaves there. */
const inside = (dir, at = '') => fs.readdirSync(path.join(dir, at), { withFileTypes: true }).flatMap(e => { const rel = path.join(at, e.name); return e.isDirectory() ? inside(dir, rel) : e.name === '.DS_Store' ? [] : [rel]; });
/** What a file is: its checksum, or where it leads if it is a link. */
const print = f => (fs.lstatSync(f).isSymbolicLink() ? 'link to ' + fs.readlinkSync(f) : sha(f));
/** Why OUT may not be replaced; '' when it may. It only looks. */
export function taken(out) {
  let more = []; const no = refused(ROOT, out, () => { let list; try { list = JSON.parse(read(path.join(out, MARK))).files; } catch { return false; } more = inside(out).filter(f => f !== MARK && !(list && Object.hasOwn(list, f) && list[f] === print(path.join(out, f)))); return !more.length; });
  return no + (no && more.length ? ': ' + more.slice(0, 3).join(', ') : '');
}
/** MADE put in OUT's place. What was there is ours (taken), and goes only once the new one is in. */
export function settle(made, out) {
  const no = taken(out); if (no) throw new Error(`${out} is left as it is: ${no}`);
  fs.writeFileSync(path.join(made, MARK), JSON.stringify({ what: 'tools/package_mac_vsts.mjs made this folder, and replaces it', files: Object.fromEntries(inside(made).map(f => [f, print(path.join(made, f))])) }, null, 1) + '\n');
  const old = made + '-before', had = fs.existsSync(out); if (had) fs.renameSync(out, old); fs.renameSync(made, out); if (had) fs.rmSync(old, { recursive: true });
}

/** the pages: what it is, the licence, and what to do next */
function pages(dir, list, version, lic, from, small) {
  const one = list.length === 1 ? list[0] : null, dirs = `<table><tr><td>VST3</td><td><code>/Library/Audio/Plug-Ins/VST3</code></td></tr><tr><td>Audio Unit</td><td><code>/Library/Audio/Plug-Ins/Components</code></td></tr><tr><td>Apps</td><td><code>/Applications/Stellate</code></td></tr></table>`;
  const about = `<p class="soft">For macOS 11 or later, on Apple silicon and Intel. Works without the internet. Version ${esc(version)}.</p>`;
  fs.writeFileSync(path.join(dir, 'welcome.html'), page('Introduction', one
    ? `<div class="one"><img src="${picture(small)}" alt=""><div><h1>${esc(one.name)}</h1><p>${esc(one.tagline)}</p></div></div>\n<p style="margin-top:14px">${esc(one.about)}</p>\n<p>You can choose the formats in a later step: VST3, Audio Unit, or an app that runs on its own.</p>\n${about}`
    : `<img src="${picture(path.join(PARTS, 'art/welcome.png'))}" alt="Parts of six of the plug-ins">\n<h1>${list.length} instruments and effects</h1>\n<p>You can choose which to install in a later step, and in which format: VST3, Audio Unit, or an app that runs on its own.</p>\n${about}`));
  fs.writeFileSync(path.join(dir, 'license.html'), page('Licence', `<h1 style="margin-top:0">In short</h1>
<p>You can use ${one ? 'this plug-in' : 'these plug-ins'} for anything, sell the music you make, and pass copies on.</p>
<p>Our own code has the MIT licence. JUCE, the library that connects it to your music program, is used under the GNU Affero General Public License, version 3, so that licence covers the plug-ins as they are installed. Their source code comes with them: it is “${SOURCE}”, ${one ? 'in the same folder as this package' : 'on the disk image'}, and it is on the page you got ${one ? 'this' : 'them'} from. It is commit <code>${from.commit}</code>, with JUCE as it was used.</p>
<h2>Our own code</h2><pre>${esc(lic.mit)}</pre>
<h2>JUCE, and the plug-ins as a whole</h2><pre>${esc(lic.agpl)}</pre>
<h2>Other people’s work inside</h2>
${lic.parts.map(([n, t]) => `<h2>${esc(n)}</h2><pre>${esc(t.trim())}</pre>`).join('\n')}`));
  fs.writeFileSync(path.join(dir, 'conclusion.html'), page('Summary', `<h1 style="margin-top:0">Next</h1>
<p>Quit your music program if it is open, and open it again. ${one ? `Look for ${esc(one.name)}` : 'Look for the plug-ins'} under the maker’s name, Stellate.</p>
<h2>Where the files are</h2>${dirs}
<p class="soft">A newer version that was there already is left as it is, and so is another maker’s plug-in of the same name.</p>
<p class="soft">If you installed for yourself only, the same folders are in your home folder.</p>
<h2>To remove ${one ? 'it' : 'them'}</h2><p>${one ? 'Put the files above in the Trash.' : 'Open “Remove Stellate plug-ins” on the disk this came on, or put the files above in the Trash.'}</p>`));
}

/**
 * What the installer offers: the formats, then the plug-ins by kind, each with a line about it that shows when it is chosen. What is
 * put in is one part for each plug-in in each format: lines that are not shown, each on while its plug-in and its format both are.
 */
export function distribution(list, version, title, pkgs, small) {
  const lines = [], choices = [], refs = [], word = s => s.replace(/-/g, '_'), formats = FORMATS.filter(f => list.some(p => pkgs[`${p.id}.${f.id}`])), one = list.length === 1;
  const part = (p, f) => { const k = pkgs[`${p.id}.${f.id}`]; refs.push(`  <pkg-ref id="${k.id}" version="${version}" installKBytes="${k.kb}">${esc(path.basename(k.file))}</pkg-ref>`); return `<pkg-ref id="${k.id}"/>`; };
  if (one) for (const f of formats) { lines.push(`    <line choice="${f.id}"/>`); choices.push(`  <choice id="${f.id}" title="${esc(f.name)}" description="${esc(f.about)}" start_selected="${f.on}">${part(list[0], f)}</choice>`); }
  else {
    lines.push(`    <line choice="formats">\n${formats.map(f => `      <line choice="${f.id}"/>`).join('\n')}\n    </line>`);
    choices.push('  <choice id="formats" title="Formats" description="Choose what your music program uses. If you are not sure, leave this as it is."/>', ...formats.map(f => `  <choice id="${f.id}" title="${esc(f.name)}" description="${esc(f.about)}" start_selected="${f.on}"/>`));
    for (const [id, name, about, kinds] of GROUPS) { const l = list.filter(p => kinds.includes(p.category)); if (!l.length) continue;
      lines.push(`    <line choice="${id}">\n${l.map(p => `      <line choice="${word(p.id)}"/>`).join('\n')}\n    </line>`); choices.push(`  <choice id="${id}" title="${esc(name)}" description="${esc(about)}"/>`);
      for (const p of l) choices.push(`  <choice id="${word(p.id)}" title="${esc(p.name)}" description="${esc(`${p.tagline}. ${p.about} Takes ${mb(1024 * Math.max(...formats.map(f => pkgs[`${p.id}.${f.id}`].kb)))} in each format.`)}" start_selected="true"/>`); }
    for (const p of list) for (const f of formats) { const id = `${word(p.id)}_${f.id}`; lines.push(`    <line choice="${id}"/>`); choices.push(`  <choice id="${id}" title="${esc(`${p.name}, ${f.name}`)}" visible="false" start_selected="${f.on}" selected="choices.${word(p.id)}.selected &amp;&amp; choices.${f.id}.selected">${part(p, f)}</choice>`); }
  }
  return `<?xml version="1.0" encoding="utf-8"?>
<installer-gui-script minSpecVersion="2">
  <title>${esc(title)}</title>
  <options customize="always" require-scripts="false" hostArchitectures="arm64,x86_64"/>
  <domains enable_anywhere="false" enable_currentUserHome="true" enable_localSystem="true"/>
  <volume-check><allowed-os-versions><os-version min="11.0"/></allowed-os-versions></volume-check>
  <background file="${small ? 'icon.png' : 'steps-light.tiff'}" alignment="bottomleft" scaling="none"/>
  <background-darkAqua file="${small ? 'icon.png' : 'steps-dark.tiff'}" alignment="bottomleft" scaling="none"/>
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

/** The source of what is in the packages, which their licence says must come with them: this commit, and JUCE as it was used. */
function source(file, juce, work, signed) {
  const git = (dir, ...a) => run('git', ['-C', dir, ...a]); let commit = ''; try { commit = git(ROOT, 'rev-parse', 'HEAD'); } catch { throw new Error('The source code goes with the plug-ins, and it is taken from git: pack from a clone'); }
  const changed = git(ROOT, 'status', '--porcelain', '--untracked-files=no') !== ''; if (changed && signed) throw new Error('Commit first: the source that goes with a signed build is the last commit');
  if (changed) console.warn('Not all is committed: the source that goes with this build is the last commit, without the changes since');
  const top = path.join(work, 'Stellate plug-ins source'), put = (dir, to, ...a) => { const tar = path.join(work, 'source.tar'); fs.mkdirSync(to, { recursive: true }); git(dir, 'archive', '-o', tar, 'HEAD', ...a); run('tar', ['-xf', tar, '-C', to]); fs.rmSync(tar); };
  put(ROOT, path.join(top, 'stellate')); put(juce, path.join(top, 'JUCE'), '--', '.', ':!examples');
  fs.writeFileSync(path.join(top, 'Read me.txt'), `The source code of the Stellate plug-ins, commit ${commit}, and of JUCE, which they are built with.

To build them you need a Mac with Xcode, CMake, Ninja and Node:

    cd stellate
    JUCE_DIR=../JUCE node tools/build.mjs plugins

They are built into stellate/dist/plugins. docs/TARGETS.md says more.
`);
  run('ditto', ['-c', '-k', '--norsrc', '--keepParent', top, file]); fs.rmSync(top, { recursive: true }); return { commit, changed };
}

export async function pack({ build = 'build/vst', out = 'dist/plugins', only = '', rehearse = false, sig = signer({ rehearse }) } = {}) {
  build = path.resolve(ROOT, build); out = path.resolve(ROOT, out);
  const catalog = JSON.parse(read(path.join(ROOT, 'plugins/catalog.json'))), version = catalog.version, want = only ? only.split(',') : null, list = catalog.plugins.filter(p => !want || want.includes(p.id));
  const juce = (read(path.join(build, 'CMakeCache.txt')).match(/^(?:FETCHCONTENT_SOURCE_DIR_JUCE|juce_SOURCE_DIR):\w+=(.+)$/m) || [])[1] || path.join(build, '_deps/juce-src'), lic = notices(juce);
  const place = out, no = taken(place); if (no) throw new Error(`${place} is left as it is: ${no}. Give another folder with --out`); fs.mkdirSync(path.dirname(place), { recursive: true });
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'stellate-pkg-')), made = /** @type {Record<string, any>} */ ({}), entries = [];
  out = fs.mkdtempSync(path.join(path.dirname(place), `.${path.basename(place)}-`)); fs.chmodSync(out, 0o755); const singles = path.join(out, 'installer'); fs.mkdirSync(singles);
  const product = (file, plugs, title, res, small) => { const xml = path.join(work, 'distribution.xml'); fs.writeFileSync(xml, distribution(plugs, version, title, made, small));
    run('xmllint', ['--noout', xml]); sig.product(['--distribution', xml, '--package-path', path.join(work, 'parts'), '--resources', res, '--identifier', plugs.length === 1 ? `${FAMILY}.${plugs[0].id}.installer` : `${FAMILY}.installer`, '--version', version], file); };
  try {
    // the source first: every licence page says which commit it is, and it lies beside every package
    const src = path.join(out, SOURCE), from = source(src, juce, work, sig.real); fs.linkSync(src, path.join(singles, SOURCE));
    fs.mkdirSync(path.join(work, 'parts')); const root = (p, f) => path.join(work, 'root', `${p.id}.${f.id}`), placed = (p, f) => path.join(root(p, f), f.to, `${p.name}.${f.ext}`), ent = path.join(work, 'app.entitlements');
    fs.writeFileSync(ent, '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>com.apple.security.device.audio-input</key><true/></dict></plist>');
    // each is copied, and the copy signed, never the build's own. An effect's app hears the microphone: the one entitlement any of them needs
    for (const p of list) for (const f of FORMATS) {
      const from = path.join(build, `${p.target}_artefacts/Release`, f.built, `${p.name}.${f.ext}`), at = placed(p, f); if (!fs.existsSync(path.join(from, 'Contents/MacOS'))) throw new Error('not built: ' + path.relative(ROOT, from));
      fs.mkdirSync(path.dirname(at), { recursive: true }); run('ditto', ['--noextattr', '--norsrc', from, at]); sig.bundle(at, f.id === 'app' && p.kind === 'effect' ? ent : undefined);
    }
    if (sig.notary) { const zip = path.join(work, NAME + '.zip'), all = list.flatMap(p => FORMATS.map(f => placed(p, f))); run('ditto', ['-c', '-k', path.join(work, 'root'), zip]); sig.notarize(zip, all); fs.rmSync(zip); all.forEach(sig.assess); }
    if (!sig.installer) { byHand(path.join(out, HAND), list, placed, work, lic); const x = path.join(out, HAND); fs.rmSync(singles, { recursive: true }); fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ version, vendor: catalog.vendor, bundlePrefix: catalog.bundlePrefix, signed: sig.word, source: from, files: { [HAND]: { bytes: fs.statSync(x).size, sha256: sha(x) }, [SOURCE]: { bytes: fs.statSync(src).size, sha256: sha(src) } } }, null, 1) + '\n'); settle(out, place); return { version, files: [HAND, SOURCE] }; }
    for (const p of list) {
      const entry = { id: p.id, name: p.name, category: p.category, accent: p.accent, tagline: p.tagline, formats: {}, artifacts: {} };
      for (const f of FORMATS) {
        const at = placed(p, f);
        const bin = path.join(at, 'Contents/MacOS', p.name), archs = run('lipo', ['-archs', bin]).split(' ').sort().join(' '); if (archs !== 'arm64 x86_64') throw new Error(`${p.name}.${f.ext} is for ${archs} only`);
        const says = run('plutil', ['-extract', 'CFBundleShortVersionString', 'raw', path.join(at, 'Contents/Info.plist')]); if (says !== version) throw new Error(`${p.name}.${f.ext} says version ${says}, the catalogue ${version}`);
        // always the folder it names: without this the installer would replace a copy it found somewhere else, such as a build folder. And
        // there, only an older one of ours: not a newer one, nor another maker's of the same name
        const plist = path.join(work, 'component.plist'); fs.writeFileSync(plist, `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><array><dict><key>RootRelativeBundlePath</key><string>${esc(path.join(f.to, `${p.name}.${f.ext}`))}</string><key>BundleIsRelocatable</key><false/><key>BundleIsVersionChecked</key><true/><key>BundleHasStrictIdentifier</key><true/><key>BundleOverwriteAction</key><string>upgrade</string></dict></array></plist>`);
        const id = `${FAMILY}.${p.id}.${f.id}`, file = path.join(work, 'parts', `${p.id}.${f.id}.pkg`); run('pkgbuild', ['--root', root(p, f), '--component-plist', plist, '--identifier', id, '--version', version, '--install-location', '/', '--min-os-version', '11.0', '--compression', 'latest', file]);
        const bytes = sizeOf(at); made[`${p.id}.${f.id}`] = { id, file, kb: Math.ceil(bytes / 1024) }; entry.formats[f.id] = { bundle: `${p.name}.${f.ext}`, bytes, folder: '/' + f.to };
        fs.rmSync(root(p, f), { recursive: true });
      }
      const res = path.join(work, 'res-' + p.id); fs.mkdirSync(res); run('sips', ['-Z', '256', path.join(ROOT, 'plugins/icons', p.id + '.png'), '--out', path.join(work, 'small.png')]); run('sips', ['-Z', '128', path.join(work, 'small.png'), '--out', path.join(res, 'icon.png')]);
      pages(res, [p], version, lic, from, path.join(work, 'small.png')); const pkg = path.join(singles, `${p.name}.pkg`); product(pkg, [p], p.name, res, true); entry.artifacts.pkg = { file: 'installer/' + path.basename(pkg), bytes: 0, sha256: '' };
      if (p === list[0]) { fs.cpSync(res, path.join(out, 'pages/one'), { recursive: true }); fs.copyFileSync(path.join(work, 'distribution.xml'), path.join(out, 'pages/one/distribution.xml')); }
      entries.push(entry); console.log(p.name.padEnd(20), 'universal,', FORMATS.map(f => f.name + ' ' + mb(entry.formats[f.id].bytes)).join(', '));
    }
    // the packages to Apple, all at once; what is said of each comes after, because the ticket is in the file
    const checked = () => { const all = fs.readdirSync(singles).filter(f => f.endsWith('.pkg')).map(f => path.join(singles, f)); if (sig.notary) { const zip = path.join(work, 'Stellate packages.zip'), dir = path.join(work, 'packages'); fs.mkdirSync(dir); for (const f of all) fs.copyFileSync(f, path.join(dir, path.basename(f))); run('ditto', ['-c', '-k', dir, zip]); fs.rmSync(dir, { recursive: true }); sig.notarize(zip, all); fs.rmSync(zip); all.forEach(sig.assess); } for (const e of entries) { const f = path.join(out, e.artifacts.pkg.file); Object.assign(e.artifacts.pkg, { bytes: fs.statSync(f).size, sha256: sha(f) }); } };
    if (list.length < 2) { checked(); settle(out, place); return { version, files: ['installer', SOURCE] }; } // (one by itself: its own package, and the source)
    const res = path.join(work, 'res'); fs.mkdirSync(res); pages(res, list, version, lic, from);
    for (const s of ['light', 'dark']) { const two = path.join(PARTS, `art/steps-${s}.png`), a = path.join(work, 'one.png'), b = path.join(work, 'two.png'); run('sips', ['-Z', '206', two, '--out', a]); fs.copyFileSync(two, b); run('sips', ['-s', 'dpiWidth', '144', '-s', 'dpiHeight', '144', b]); run('tiffutil', ['-cathidpicheck', a, b, '-out', path.join(res, `steps-${s}.tiff`)]); }
    const whole = path.join(singles, NAME + '.pkg'); product(whole, list, NAME, res, false); checked();
    fs.cpSync(res, path.join(out, 'pages/all'), { recursive: true }); fs.copyFileSync(path.join(work, 'distribution.xml'), path.join(out, 'pages/all/distribution.xml'));
    const dmg = path.join(out, NAME + '.dmg'); disk(dmg, whole, src, work, sig); sig.notarize(dmg); sig.assess(dmg);
    fs.mkdirSync(path.join(out, 'icons')); for (const p of list) run('sips', ['-Z', '192', path.join(ROOT, 'plugins/icons', p.id + '.png'), '--out', path.join(out, 'icons', p.id + '.png')]); fs.copyFileSync(path.join(PARTS, 'art/top.png'), path.join(out, 'top.png'));
    fs.writeFileSync(path.join(out, 'index.html'), downloadPage({ version, disk: { file: path.basename(dmg), bytes: fs.statSync(dmg).size }, source: { file: SOURCE, bytes: fs.statSync(src).size }, plugins: entries.map(e => ({ ...e, pkg: e.artifacts.pkg })) }));
    const files = Object.fromEntries([dmg, whole, src].map(f => [path.relative(out, f), { bytes: fs.statSync(f).size, sha256: sha(f) }]));
    fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ version, vendor: catalog.vendor, bundlePrefix: catalog.bundlePrefix, signed: sig.word, source: from, files, plugins: entries }, null, 1) + '\n');
    for (const [f, x] of Object.entries(files)) console.log(f, mb(x.bytes)); settle(out, place); return { version, files: Object.keys(files) };
  } finally { fs.rmSync(work, { recursive: true, force: true }); if (out !== place) fs.rmSync(out, { recursive: true, force: true }); } // (the new folder is still here only if something went wrong)
}

/** Without a certificate for packages: the plug-ins themselves in one zip, a folder for each format, and where each goes. */
function byHand(file, list, placed, work, lic) {
  const dir = path.join(work, 'hand', NAME), goes = FORMATS.map(f => `${f.name}: put what you want from “${f.name}” in ${f.id === 'app' ? '/Applications' : '/' + f.to}`);
  for (const f of FORMATS) { fs.mkdirSync(path.join(dir, f.name), { recursive: true }); for (const p of list) fs.renameSync(placed(p, f), path.join(dir, f.name, `${p.name}.${f.ext}`)); }
  fs.writeFileSync(path.join(dir, 'Where they go.txt'), `${goes.join('\n')}\n\nThen open your music program again.\n\nThey are free software, under the AGPL. Their source is “${SOURCE}”, beside this file where you got it.\n`);
  fs.writeFileSync(path.join(dir, 'Licences.txt'), [['Our own code', lic.mit], ['JUCE, and so the plug-ins as a whole', lic.agpl], ...lic.parts].map(([n, t]) => `${n}\n\n${t}`).join('\n\n----------\n\n') + '\n'); run('ditto', ['-c', '-k', '--norsrc', '--noextattr', '--keepParent', dir, file]); console.log(HAND, mb(fs.statSync(file).size));
}

/** The disk image: the installer, the remover and the source under a picture of what is inside. */
function disk(file, pkg, src, work, sig) {
  const rw = path.join(work, 'rw.dmg'), mount = '/Volumes/' + NAME, art = path.join(PARTS, 'art'), first = `Install ${NAME}.pkg`, second = `Remove ${NAME}.command`; if (fs.existsSync(mount)) throw new Error(mount + ' is there already: eject it first');
  run('hdiutil', ['create', '-size', Math.ceil((fs.statSync(pkg).size + fs.statSync(src).size) / 1e6 * 1.05 + 30) + 'm', '-fs', 'HFS+', '-volname', NAME, rw]); run('hdiutil', ['attach', rw, '-nobrowse', '-noautoopen']);
  try {
    fs.copyFileSync(pkg, path.join(mount, first)); fs.copyFileSync(src, path.join(mount, SOURCE)); fs.copyFileSync(path.join(PARTS, 'remove.command'), path.join(mount, second)); fs.chmodSync(path.join(mount, second), 0o755); if (sig.hard) sig.sign(path.join(mount, second));
    const back = path.join(mount, '.background'); fs.mkdirSync(back); const pic = path.join(back, 'disk.tiff'), a = path.join(work, 'd1.png'), b = path.join(work, 'd2.png'); fs.copyFileSync(path.join(art, 'disk.png'), a); fs.copyFileSync(path.join(art, 'disk@2x.png'), b); run('sips', ['-s', 'dpiWidth', '144', '-s', 'dpiHeight', '144', b]); run('tiffutil', ['-cathidpicheck', a, b, '-out', pic]);
    setIcon(path.join(mount, first), path.join(art, 'package.png')); setIcon(mount, path.join(art, 'package.png'));
    fs.writeFileSync(path.join(mount, '.DS_Store'), dsStore({ size: [680, 440], icon: 96, text: 13, at: { [first]: [150, 330], [second]: [340, 330], [SOURCE]: [530, 330] }, alias: aliasTo(pic, mount, NAME), bookmark: bookmarkTo(pic) }));
  } finally { run('hdiutil', ['detach', mount]); }
  run('hdiutil', ['convert', rw, '-format', 'ULFO', '-o', file]); if (sig.hard) sig.sign(file);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf('--' + n); return i < 0 ? undefined : a[i + 1]; };
  await pack({ build: opt('build'), out: opt('out'), only: opt('only'), rehearse: a.includes('--rehearse') });
}
