#!/usr/bin/env node
// The one build command (docs/TARGETS.md). targets/targets.json lists what can be built.
//   node tools/build.mjs --list
//   node tools/build.mjs web                 into dist/web, with what it is in dist/web.json beside it
//   node tools/build.mjs web --out DIR       into DIR instead
//   node tools/build.mjs pages --if-changed  only if ui/ or a tool is newer than what is there
//   node tools/build.mjs web --check         built, then opened in a browser and played, online and off
// A target's own file (its "build") exports build({ root, out, target, version }) and returns { version?, files }.
// It publishes nothing: that is tools/deploy.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { refused, refusedFile, replace } from './out-folder.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = JSON.parse(fs.readFileSync(path.join(root, 'targets/targets.json'), 'utf8'));
const stop = (/** @type {string} */ why) => { console.error('build: ' + why); process.exit(2); };

let plugins = '', id = '', dir = '', check = false, ifChanged = false;
for (let a = process.argv.slice(2), i = 0; i < a.length; ++i) {
  if (a[i] === '--list') { for (const [k, t] of Object.entries(list.targets)) console.log(k.padEnd(12) + t.does); process.exit(0); }
  else if (a[i] === '--check') check = true;
  else if (a[i] === '--if-changed') ifChanged = true;
  else if (a[i] === '--plugins') {
    const folder = a[++i];
    plugins = path.resolve(root, folder && !folder.startsWith('-') ? folder : stop('--plugins needs a folder'));
  }
  else if (a[i] === '--out') dir = a[++i] || stop('--out needs a folder');
  else if (a[i]?.startsWith('-') || id) stop('not understood: ' + a[i]);
  else id = a[i] || '';
}
if (plugins && id!=='website') stop('--plugins is for website');
const names = Object.keys(list.targets).join(', ');
if (!id) stop('name a target: ' + names);
const target = Object.hasOwn(list.targets, id) ? list.targets[id] : stop('no target ' + id + '. There is: ' + names);
const out = path.resolve(root, dir || target.out);
// (the folder is emptied first. A build leaves OUT.json beside it, which says that it is ours to empty)
const beside = out + '.json', notOurs = () => refusedFile(root, beside, t => { const was = JSON.parse(t); return was.target === id && !!was.files; });
const other = notOurs(); if (other) stop(`will not write ${beside}: ${other}`);
const no = refused(root, out, () => fs.existsSync(beside));
if (no) stop(`will not build into ${out}: ${no}`);
if (check && path.resolve(root, target.out) !== out) stop('--check opens the build in ' + target.out + ', so leave out --out');
const missing = (target.needs || []).filter((/** @type {string} */ f) => !fs.existsSync(path.join(root, f)));
if (missing.length) stop('missing ' + missing.join(', ') + (missing.some((/** @type {string} */ f) => /s88engine/.test(f)) ? ' (wasm/build.sh makes the engine)' : ''));

/** whether anything that the build is made of is newer than TIME: a file, or a folder, which is newer when a file has left it
 * @param {string} at @param {number} time @returns {boolean} */
const newer = (at, time) => { const is = fs.statSync(at); return is.mtimeMs > time || is.ctimeMs > time || is.isDirectory() && fs.readdirSync(at).some(f => !f.startsWith('.') && newer(path.join(at, f), time)); };
const began = new Date();
// A changed external installer, or leaving it out, changes the same website target.
const releaseChange = plugins || (id==='website' && fs.existsSync(path.join(out,'downloads')));
if (ifChanged && !releaseChange && fs.existsSync(out) && fs.existsSync(beside) && ![...(['apps','website'].includes(id) ? ['apps', 'kits'] : []), 'ui', ...(id === 'website' ? ['site', 'plugins/catalog.json','plugins/installer','tools/build-plugins.sh','tools/site-plugins.mjs','tools/site-locales', 'tools/site-find.mjs', 'tools/site-racks.mjs', 'tools/site-languages.mjs', 'tools/site-copy.mjs'] : []), 'tools/build.mjs', 'tools/targets', 'tools/atlas', 'tools/os_files.mjs', 'targets'].some(f => newer(path.join(root, f), fs.statSync(beside).mtimeMs))) process.exit(0);

const git = (/** @type {string[]} */ ...a) => { try { return execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
const { build } = await import(pathToFileURL(path.join(root, target.build)).href);
const made = await build({ root, out, target, plugins, version: list.version });

// what was built, beside it: every file's size and checksum
const files = /** @type {Record<string, { bytes: number, sha256: string }>} */ ({});
const walk = (/** @type {string} */ d) => { for (const e of fs.readdirSync(path.join(out, d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
  const rel = d ? d + '/' + e.name : e.name; if (e.isDirectory()) { walk(rel); continue; }
  const data = fs.readFileSync(path.join(out, rel)); files[rel] = { bytes: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') }; } };
walk('');
const own = fs.existsSync(path.join(root, '.git')), bytes = Object.values(files).reduce((n, f) => n + f.bytes, 0); // (a copy of a commit with no .git: the deploy says which)
const what = { target: id, version: list.version, build: made.version || '', commit: process.env.S88_COMMIT || (own ? git('rev-parse', 'HEAD') : ''), changed: own ? !!git('status', '--porcelain', '--untracked-files=no') : false, bytes, files };
const late = notOurs(); if (late) stop(`will not write ${beside}: ${late}`);
replace(beside, JSON.stringify(what, null, 1) + '\n');
fs.utimesSync(beside, began, began); // (what was written meanwhile is newer than this)
console.log(`build: ${id} ${list.version}, ${Object.keys(files).length} files, ${(bytes / 1048576).toFixed(1)} MB, build ${what.build} -> ${path.relative(root, out).startsWith('..') ? out : path.relative(root, out)}`);

if (check) for (const c of target.checks || []) {
  const r = spawnSync(process.execPath, [path.join(root, 'tests/browser', c)], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) { console.error('build: ' + c + ' failed'); process.exit(1); }
}
