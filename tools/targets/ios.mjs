// The iPhone and iPad app (src/app), for the simulator: dist/ios/Stellate.app.
//   node tools/build.mjs ios
//   xcrun simctl install booted dist/ios/Stellate.app && xcrun simctl launch booted io.github.ftrain.stellate
// For a phone it has to be signed by an Apple account, which Xcode does: docs/IPHONE.md.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pages } from './mac.mjs';

/** @param {{ root: string, out: string }} o */
export async function build({ root, out }) {
  if (process.platform !== 'darwin') throw new Error('The iPhone app is built on a Mac, with Xcode');
  const dir = path.join(root, 'build/ios'), go = (/** @type {string} */ c, /** @type {string[]} */ a) => execFileSync(c, a, { stdio: 'inherit' });
  go('cmake', ['-S', root, '-B', dir, '-G', 'Xcode', '-DCMAKE_SYSTEM_NAME=iOS', '-DCMAKE_OSX_DEPLOYMENT_TARGET=16.0', '-DS88_APP=ON', '-DS88_PAGES=' + pages(root)]);
  go('xcodebuild', ['-quiet', '-project', path.join(dir, 'emuvst.xcodeproj'), '-scheme', 'Stellate', '-configuration', 'Release', '-sdk', 'iphonesimulator',
    '-destination', 'generic/platform=iOS Simulator', 'build']);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  go('ditto', [path.join(dir, 'Release-iphonesimulator/Stellate.app'), path.join(out, 'Stellate.app')]);
  return {};
}
