// The service worker keys by path, and apps/ runs outside its scope. Put
// the identity of the whole engine group in the paths in both places.
// A request from an old page can miss, but cannot get a different build.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {basename, join, resolve} from 'node:path';

const pageScripts = ['kit/fx-measure.js','sound-ahead.js','status.js'];
const files = ['s88engine.js','s88engine.wasm','compute.js','export-worker.js','alike-worker.js',
  'clockin.js','worklet.js',...pageScripts];
const callers = ['web-backend.js','export-page.js','alike-page.js','kit/fx-pictures.js'];

// Keep ordinary module imports working, but never serve a newer engine
// to an old worker at the unversioned page URL.
/** @param {Buffer} script */
export function pageOnly(script) {
  return Buffer.concat([Buffer.from("if (typeof document === 'undefined') throw Error('Reload Studio');\n"),script]);
}

/** @param {string} root */
export function engineFiles(root) {
  const hash = createHash('sha256');
  const engine = resolve(root, process.env.S88_ENGINE_DIR || 'ui');
  for (const file of [...files,...callers,'render.mjs','audio.mjs']) {
    const dir = file.startsWith('s88engine.') ? engine : join(root,file.endsWith('.mjs') ? 'apps' : 'ui');
    hash.update(file).update(readFileSync(join(dir,file)));
  }
  const stamp = '-' + hash.digest('hex').slice(0,16);
  const name = (/** @type {string} */ file) => file.replace(/\.[^.]+$/,stamp+'$&');
  // Only rewrite literal asset references, before bundles and their hashes.
  const link = (/** @type {Buffer} */ source) => {
    let text = source.toString('utf8');
    for (const file of [...files,'render.mjs']) {
      const base = basename(file);
      for (const prefix of ["'", "'../", "'../ui/", "'./"]) {
        const at = prefix + base;
        text = text.replaceAll(at+"?", prefix+name(base)+"?");
        // The loading meter uses the logical wasm name without a tag.
        if (base === 's88engine.wasm' && prefix === "'")
          text = text.replaceAll(at+"' + engineTag", prefix+name(base)+"' + engineTag");
        else text = text.replaceAll(at+"'", prefix+name(base)+"'");
      }
    }
    return Buffer.from(text);
  };
  return {files, callers, pageScripts, name, link};
}
