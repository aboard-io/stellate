// A static preview with the same /daw/ link that production uses. Copy only
// reachable browser modules, keeping relative URLs for the kits' asset loaders.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript-api';
import { engineFiles, pageOnly } from './engine-files.mjs';
import { build as web } from './web.mjs';

/** Collect the same files for --check and for the static site.
 * @param {string} root */
function appFiles(root) {
  const engine = path.resolve(root, process.env.S88_ENGINE_DIR || 'ui');
  /** @type {Map<string,string>} */
  const seen = new Map();
  /** @param {string} file */
  function copy(file) {
    if (seen.has(file)) return;
    const source = /^ui\/s88engine\.(js|wasm)$/.test(file)
      ? path.join(engine, path.basename(file)) : path.join(root, file);
    if (!fs.statSync(source).isFile()) throw new Error('Missing app asset ' + file);
    seen.set(file, source);
    if (!file.endsWith('.js') && !file.endsWith('.mjs')) return;
    for (const { fileName } of ts.preProcessFile(fs.readFileSync(source, 'utf8'), true, false)
      .importedFiles) {
      if (fileName.startsWith('.') && !fileName.endsWith('.d.ts'))
        copy(path.join(path.dirname(file), fileName));
    }
  }
  for (const file of fs.readdirSync(path.join(root, 'apps'), { recursive: true })) {
    if (/\.(css|html|mjs|json|svg|spl)$/.test(file)) copy(path.join('apps', file));
  }
  for (const pack of fs.readdirSync(path.join(root, 'ui/fonts/smufl')))
    copy(path.join('ui/fonts/smufl', pack));
  for (const file of [
    'kits/app-kit/shell.css',
    'kits/manifest.json',
    'ui/lib/plain/theme.css',
    'ui/kit/plain.css',
    'ui/kit/hint.css',
    'ui/lib/l10n/fluent.js',
    'ui/lib/l10n/catalog.js',
    'ui/lib/l10n/catalog-en.js',
    'ui/lib/l10n/index.js',
    'ui/kit/spl-builder.css',
    'ui/kit/spl-builder.js',
    'ui/wb-ide.js',
    'ui/spl/libraries/app.spl',
    'ui/presets/patches.json',
    'ui/presets/inserts.json',
    'ui/kit/instrument-specs.js',
    'ui/kit/model-pictures.css',
    'ui/s88engine.wasm',
    'ui/genres.json',
  ])
    copy(file);
  return seen;
}

/** @param {string} root @param {string} stage */
export function copyApps(root, stage) {
  fs.mkdirSync(stage, { recursive: true });
  const release = engineFiles(root);
  for (const [file, source] of appFiles(root)) {
    const pinned = file === 'apps/render.mjs' || file.startsWith('ui/s88engine.');
    const dest = path.join(stage, pinned ? release.name(file) : file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const ui = file.startsWith('ui/') ? file.slice(3) : '';
    if (release.pageScripts.includes(ui)) {
      const script = release.link(fs.readFileSync(source));
      fs.writeFileSync(path.join(stage,release.name(file)),script);
      fs.writeFileSync(dest,pageOnly(script));
    } else if (file === 'apps/audio.mjs' || file === 'apps/render.mjs' || release.callers.includes(ui)) {
      fs.writeFileSync(dest, release.link(fs.readFileSync(source)));
    } else fs.copyFileSync(source, dest);
  }
}

/** @param {{root:string,out:string}} at */
export function build({ root, out }) {
  const stage = out + '.new-' + process.pid;
  try {
    copyApps(root, stage);
    fs.writeFileSync(path.join(stage, 'index.html'), '<meta http-equiv="refresh" content="0; url=apps/">');
    const built = web({ root, out: path.join(stage, 'daw') });
    fs.rmSync(out, { recursive: true, force: true });
    fs.renameSync(stage, out);
    return built;
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename && process.argv.includes('--check')) {
  const root = path.resolve(import.meta.dirname, '../..');
  const files = appFiles(root);
  const { APP_TEMPLATES, blueprintToAppBundle } = await import('../../kits/spl-kit/builder.mjs');
  for (const { blueprint } of APP_TEMPLATES) {
    const bundle = blueprintToAppBundle(blueprint);
    const imports = ts.preProcessFile(bundle.files['main.mjs'], true, false).importedFiles;
    const urls = [...bundle.files['index.html'].matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]);
    for (const url of [...urls, ...imports.map(i => i.fileName)]) {
      if (!url || Object.hasOwn(bundle.files, url.replace(/^\.\//, ''))) continue;
      if (!files.has(path.join('apps', blueprint.meta.id, url))) throw new Error('Missing bundle dependency ' + url);
    }
  }
  console.log(files.size + ' app assets and ' + APP_TEMPLATES.length + ' starter bundles checked');
}
