// Test the assembled modules and command paths before opening their real
// pages. A missing browser must still fail the build.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const [dir, faces, ...ids] = process.argv.slice(2);
if (!dir) throw Error('page-check.mjs BAKED [SHOTS] [ID ...]');
const skip=process.env.S88_PLUGIN_PAGES==='skip-browser';
if(skip && (process.env.CI || process.env.GITHUB_ACTIONS ||
    process.env.APPLE_SIGN_IDENTITY || process.env.APPLE_INSTALLER_IDENTITY))
  throw Error('S88_PLUGIN_PAGES=skip-browser is forbidden in CI or with a signing identity');
const scripts = fileURLToPath(new URL('lab-page-check.mjs', import.meta.url));
execFileSync(process.execPath, [scripts, dir, ...ids], {stdio:'inherit'});
if(skip) {
  console.warn('WARNING: S88_PLUGIN_PAGES=skip-browser — BROWSER TESTS SKIPPED (local unsigned build)');
} else {
  process.env.S88_PAGE_DIR = dir;
  if (faces) process.env.SHOTS = faces;
  process.argv.splice(2, Infinity, ...ids);
  await import('../tests/browser/plugin-pages.mjs');
}
