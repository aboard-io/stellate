// The Mac app (src/app): the engine, the page and a window, for both kinds of Mac.
//   node tools/build.mjs mac            into dist/mac: Stellate.app, Stellate.dmg to give away, and Stellate.zip for a release
//   S88_ARCHS=arm64 node tools/build.mjs mac       for this kind of Mac alone, which is twice as quick
// It is signed as tools/mac-sign.mjs says: ad hoc, unless this Mac has the certificates.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { signer } from '../mac-sign.mjs';

/** the page's files, as the apps have them @param {string} root */
export function pages(root) {
  execFileSync(process.execPath, [path.join(root, 'tools/build.mjs'), 'pages', '--if-changed'], { stdio: 'inherit' });
  return path.join(root, 'dist/pages');
}

/** @param {{ root: string, out: string }} o */
export async function build({ root, out }) {
  if (process.platform !== 'darwin') throw new Error('The Mac app is built on a Mac');
  const dir = path.join(root, 'build/mac'), archs = process.env.S88_ARCHS || 'arm64;x86_64', sig = signer();
  const go = (/** @type {string} */ c, /** @type {string[]} */ a) => execFileSync(c, a, { stdio: 'inherit' });
  const from = pages(root);
  go('cmake', ['-S', root, '-B', dir, '-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release', '-DS88_APP=ON', '-DS88_APP_TEST=OFF',
    '-DS88_PAGES=' + from, '-DCMAKE_OSX_ARCHITECTURES=' + archs, '-DCMAKE_OSX_DEPLOYMENT_TARGET=13.0']);
  go('cmake', ['--build', dir, '-j', String(Number(process.env.JOBS) || 6), '--target', 'StellatePages']);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const app = path.join(out, 'Stellate.app'), disk = path.join(out, 'Stellate.dmg');
  go('ditto', ['--noextattr', '--norsrc', path.join(dir, 'Stellate.app'), app]);
  sig.bundle(app, path.join(root, 'src/app/Mac.entitlements'));
  // the zip, which the apps that people have put in their own place (src/app/Update.mm). What Apple says of the app is fastened to it first
  const zip = path.join(out, 'Stellate.zip'), pack = () => go('ditto', ['-c', '-k', '--keepParent', app, zip]);
  pack();
  if (sig.notary) { sig.notarize(zip, [app]); sig.assess(app); fs.rmSync(zip); pack(); }
  // the disk image: the app, and a way to put it where apps go
  const tray = path.join(dir, 'tray');
  fs.rmSync(tray, { recursive: true, force: true });
  fs.mkdirSync(tray);
  go('ditto', [app, path.join(tray, 'Stellate.app')]);
  fs.symlinkSync('/Applications', path.join(tray, 'Applications'));
  go('hdiutil', ['create', '-quiet', '-ov', '-fs', 'HFS+', '-format', 'UDZO', '-volname', 'Stellate', '-srcfolder', tray, disk]);
  if (sig.real) sig.sign(disk);
  if (sig.notary) { sig.notarize(disk); sig.assess(disk); }
  return { version: sig.word };
}
