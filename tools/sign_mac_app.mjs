#!/usr/bin/env node
// Signs STELLATE 88.app and its nested s88-plugin-host.app helper on macOS.
// Usage: node tools/sign_mac_app.mjs [--app path/to/STELLATE\ 88.app]
//
// Signing identity comes from the environment (APPLE_SIGN_IDENTITY or S88_CODESIGN_IDENTITY).
// When unset, signs ad hoc ("-") so nothing touches a personal certificate or keychain.
// The com.apple.security.cs.disable-library-validation entitlement is placed on
// s88-plugin-host.app alone — never on STELLATE 88.app.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { run, within } from './mac-sign.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_ENTITLEMENTS = path.join(ROOT, 'cmake', 'stellate88-app.entitlements');
const HELPER_ENTITLEMENTS = path.join(ROOT, 'cmake', 's88-plugin-host.entitlements');
const DISABLE_LIB_VAL = 'com.apple.security.cs.disable-library-validation';

/** @param {string} appPath @returns {string} */
function resolveAppPath(appPath) {
  if (appPath) return path.resolve(ROOT, appPath);
  const candidates = [
    path.join(ROOT, 'build/juce/STELLATE88_artefacts/Standalone/STELLATE 88.app'),
    path.join(ROOT, 'build/juce/STELLATE88_artefacts/Release/Standalone/STELLATE 88.app'),
    path.join(ROOT, 'build/juce/STELLATE88_artefacts/Debug/Standalone/STELLATE 88.app'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0] ?? '';
}

/** @param {Record<string, string | undefined>} env @returns {string} */
export function resolveIdentity(env = process.env) {
  const id = (env.APPLE_SIGN_IDENTITY || env.S88_CODESIGN_IDENTITY || '').trim();
  return id || '-';
}

/** @param {string} target @param {string} identity @param {string[]} extra @param {(cmd: string, args: string[]) => string} call */
function codesign(target, identity, extra, call) {
  const args = ['--force', '--sign', identity, '--options', 'runtime'];
  if (identity !== '-') args.push('--timestamp');
  args.push(...extra, target);
  call('codesign', args);
}

/**
 * Signs STELLATE 88.app + Helpers/s88-plugin-host.app inside-out and verifies
 * both signatures and entitlement separation.
 * @param {{ app?: string; env?: Record<string, string | undefined>; call?: (cmd: string, args: string[]) => string }} [opts]
 */
export function signMacApp({ app = '', env = process.env, call = run } = {}) {
  const appPath = resolveAppPath(app);
  if (!fs.existsSync(path.join(appPath, 'Contents', 'MacOS'))) {
    throw new Error('App bundle not found: ' + appPath);
  }
  const helperPath = path.join(appPath, 'Contents', 'Helpers', 's88-plugin-host.app');
  if (!fs.existsSync(path.join(helperPath, 'Contents', 'MacOS', 's88-plugin-host'))) {
    throw new Error('Helper bundle not found: ' + helperPath);
  }
  const identity = resolveIdentity(env);
  const mode = identity === '-' ? 'ad hoc' : 'environment identity';

  // 1. Sign nested helper inside-out with helper-only entitlements.
  for (const inner of within(helperPath)) {
    codesign(inner, identity, [], call);
  }
  codesign(helperPath, identity, ['--entitlements', HELPER_ENTITLEMENTS], call);

  // 2. Sign any other nested binaries/bundles inside the main app, skipping the helper subtree.
  const helperPrefix = helperPath + path.sep;
  for (const inner of within(appPath)) {
    if (inner === helperPath || inner.startsWith(helperPrefix)) continue;
    codesign(inner, identity, [], call);
  }

  // 3. Sign main app with its own entitlements (no disable-library-validation).
  codesign(appPath, identity, ['--entitlements', APP_ENTITLEMENTS], call);

  // 4. Verify signatures and confirm entitlement separation.
  call('codesign', ['--verify', '--strict', helperPath]);
  call('codesign', ['--verify', '--deep', '--strict', appPath]);

  const helperEnt = call('codesign', ['-d', '--entitlements', '-', '--xml', helperPath]);
  if (!helperEnt.includes(DISABLE_LIB_VAL)) {
    throw new Error('Helper bundle is missing ' + DISABLE_LIB_VAL);
  }
  const appEnt = call('codesign', ['-d', '--entitlements', '-', '--xml', appPath]);
  if (appEnt.includes(DISABLE_LIB_VAL)) {
    throw new Error('Main app bundle must not carry ' + DISABLE_LIB_VAL);
  }
  if (!appEnt.includes('com.apple.security.device.audio-input')) {
    throw new Error('Main app bundle is missing com.apple.security.device.audio-input');
  }

  return { appPath, helperPath, mode };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const appFlag = args.indexOf('--app');
  const appArg = appFlag >= 0 ? (args[appFlag + 1] || '') : (args.find(a => !a.startsWith('-')) || '');
  const res = signMacApp({ app: appArg });
  console.log(`Signed (${res.mode}) and verified:`);
  console.log('  app:   ', res.appPath);
  console.log('  helper:', res.helperPath);
}
