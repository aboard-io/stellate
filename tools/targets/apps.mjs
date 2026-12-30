// A static preview with the same /daw/ link that production uses. Copy only
// reachable browser modules, keeping relative URLs for the kits' asset loaders.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript-api';
import { build as web } from './web.mjs';

/** @param {{root:string,out:string}} at */
export function build({ root, out }) {
  const stage = out + '.new-' + process.pid;
  const seen = new Set();
  /** @param {string} file */
  function copy(file) {
    if (seen.has(file)) return;
    seen.add(file);
    const source = path.join(root, file),
      dest = path.join(stage, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(source, dest);
    if (!file.endsWith('.js') && !file.endsWith('.mjs')) return;
    for (const { fileName } of ts.preProcessFile(fs.readFileSync(source, 'utf8'), true, false)
      .importedFiles) {
      if (fileName.startsWith('.') && !fileName.endsWith('.d.ts'))
        copy(path.join(path.dirname(file), fileName));
    }
  }
  try {
    fs.mkdirSync(stage, { recursive: true });
    for (const file of fs.readdirSync(path.join(root, 'apps'), { recursive: true, encoding: 'utf8' })) {
      if (/\.(css|html|mjs|json|svg)$/.test(file)) copy(path.join('apps', file));
    }
    for (const pack of fs.readdirSync(path.join(root, 'ui/fonts/smufl')))
      copy(path.join('ui/fonts/smufl', pack));
    for (const file of [
      'kits/app-kit/shell.css',
      'kits/manifest.json',
      'ui/lib/plain/theme.css',
      'ui/kit/plain.css',
      'ui/kit/hint.css',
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
    fs.writeFileSync(path.join(stage, 'index.html'), '<meta http-equiv="refresh" content="0; url=apps/">');
    const built = web({ root, out: path.join(stage, 'daw') });
    fs.rmSync(out, { recursive: true, force: true });
    fs.renameSync(stage, out);
    return built;
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}
