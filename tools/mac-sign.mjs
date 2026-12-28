// Signing for other people's Macs, and Apple's check (notarizing). Off unless asked for: with none of these set, a build is signed ad hoc
// and nothing is sent anywhere. All of it is read from the environment, and none of it is printed.
//   APPLE_SIGN_IDENTITY       "Developer ID Application: ..." (or the certificate's SHA-1): the plug-ins, the apps and the disk image
//   APPLE_INSTALLER_IDENTITY  "Developer ID Installer: ...": the packages. An installer cannot be made for others without it
//   NOTARY_PROFILE            a keychain profile (xcrun notarytool store-credentials). Use this: the key and its ids stay in the keychain
//   APPLE_API_KEY_PATH, APPLE_API_KEY_ID, APPLE_API_ISSUER_ID   an App Store Connect key, for a machine with no such profile. notarytool
//                             takes these only as arguments, so whoever can list this machine's processes sees them while it runs (the
//                             key's path, not the key)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const NAMES = ['APPLE_SIGN_IDENTITY', 'APPLE_INSTALLER_IDENTITY', 'NOTARY_PROFILE', 'APPLE_API_KEY_PATH', 'APPLE_API_KEY_ID', 'APPLE_API_ISSUER_ID'];
// what is inside a bundle is signed with no entitlements, but for these, by their exact place in the app, which have their own: the process that opens other
// makers' plug-ins (docs/PLUGIN-HOSTING.md). The app around it has none of them, and never opens one itself
export const INNER = /** @type {Record<string, string>} */ ({ 'Contents/Helpers/s88-plugin-host.app': path.resolve(import.meta.dirname, '../src/host/s88-plugin-host.entitlements') });
/** @typedef {(cmd: string, args: string[]) => string} Run */

/** a command's output. A command that fails says so without its arguments, some of which are not to be seen
 * @type {Run} */
export const run = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }).trim(); } catch (e) { throw new Error(`${cmd}: ${String(e.stderr || '').trim()}\n${String(e.stdout || '').trim()}`.trim()); } };

/** What is asked for, what cannot be done, and the steps. REHEARSE does it all ad hoc, and only says what Apple would be sent.
 * @param {{ env?: Record<string, string|undefined>, run?: Run, rehearse?: boolean, say?: (line: string) => void }} [o] */
export function signer({ env = process.env, run: call = run, rehearse = false, say = line => console.log(line) } = {}) {
  const has = Object.fromEntries(NAMES.map(n => [n, (env[n] || '').trim()])), secrets = NAMES.map(n => [has[n], n]).filter(([v]) => v && v !== '-').sort((a, b) => b[0].length - a[0].length);
  const clean = (/** @type {string} */ text) => secrets.reduce((t, [v, n]) => t.replaceAll(v, `(${n})`), text), go = /** @type {Run} */ ((c, a) => { try { return call(c, a); } catch (e) { throw new Error(clean(String(e && e.message || e))); } });
  const app = rehearse ? '-' : has.APPLE_SIGN_IDENTITY || '-', real = app !== '-', key = ['APPLE_API_KEY_PATH', 'APPLE_API_KEY_ID', 'APPLE_API_ISSUER_ID'], some = key.filter(n => has[n]);
  let pkg = rehearse ? '' : has.APPLE_INSTALLER_IDENTITY, installer = true, notary = /** @type {string[]|null} */ (null);
  if (has.NOTARY_PROFILE) notary = ['--keychain-profile', has.NOTARY_PROFILE];
  else if (some.length) { const no = key.filter(n => !has[n]); if (no.length) throw new Error(`To have Apple check it, ${no.join(' and ')} must be set too`); if (!fs.existsSync(has.APPLE_API_KEY_PATH)) throw new Error('There is no file at APPLE_API_KEY_PATH'); notary = ['--key', has.APPLE_API_KEY_PATH, '--key-id', has.APPLE_API_KEY_ID, '--issuer', has.APPLE_API_ISSUER_ID]; }
  if (rehearse) { notary = ['(credentials)']; say('A rehearsal: signed ad hoc, and nothing is sent to Apple.'); }
  else if (!real) { if (pkg || notary) throw new Error('APPLE_SIGN_IDENTITY is not set. Packages and Apple’s check need the plug-ins signed with a “Developer ID Application” certificate first'); }
  else {
    const list = go('security', ['find-identity', '-v']).split('\n').map(l => /^\s*\d+\) ([0-9A-F]{40}) "(.*)"/.exec(l)).filter(m => !!m), find = (/** @type {string} */ id) => list.filter(m => m[1] === id.toUpperCase() || m[2] === id);
    const mine = find(app); if (!mine.length || !mine[0][2].startsWith('Developer ID Application:')) throw new Error('The certificate in APPLE_SIGN_IDENTITY is not on this Mac, or is not a “Developer ID Application” one');
    if (mine.length > 1) throw new Error('More than one certificate on this Mac has the name in APPLE_SIGN_IDENTITY. Give the SHA-1 of the one to use instead (security find-identity -v)');
    const pk = pkg ? find(pkg) : []; if (pkg && pk.length === 1 && !pk[0][2].startsWith('Developer ID Installer:')) throw new Error('APPLE_INSTALLER_IDENTITY is not a “Developer ID Installer” certificate'); if (pk.length > 1) throw new Error('More than one certificate on this Mac has the name in APPLE_INSTALLER_IDENTITY. Give its SHA-1 instead');
    if (!pk.length) {
      const there = list.some(m => m[2].startsWith('Developer ID Installer:')); pkg = ''; installer = false;
      say(there && !has.APPLE_INSTALLER_IDENTITY ? 'APPLE_INSTALLER_IDENTITY is not set. This Mac has a “Developer ID Installer” certificate: name it there to have the installer.' : 'The “Developer ID Installer” certificate is missing from this Mac.');
      say('Without it these cannot be made for other people: the installer, the package for each plug-in, and the disk image that holds them.');
      say('What will be made: the plug-ins signed, in one zip, to be put in their folders by hand.');
    }
    if (!notary) say('Nothing will be sent to Apple: neither NOTARY_PROFILE nor APPLE_API_KEY_PATH is set. Other Macs will refuse to open what Apple has not checked.');
  }
  const hard = real || rehearse, stamp = real ? ['--timestamp'] : [], apple = (/** @type {string[]} */ a) => { if (rehearse) { say('  would run: xcrun ' + a.map(x => (path.isAbsolute(x) ? path.basename(x) : x)).join(' ')); return 'status: Accepted'; } return go('xcrun', a); };
  const sign = (/** @type {string} */ at, /** @type {string[]} */ more = []) => go('codesign', ['--force', '--sign', app, ...stamp, ...more, at]);
  return {
    real, hard, installer, notary: !!notary, sign,
    /** an installer, signed if there is a certificate for one: productbuild with ARGS, into FILE @param {string[]} args @param {string} file */
    product(args, file) { go('productbuild', [...args, ...(pkg ? ['--sign', pkg, '--timestamp'] : []), file]); },
    word: real ? notary ? 'Developer ID, checked by Apple' : 'Developer ID' : 'ad hoc',
    /** a plug-in or an app: what is inside it first, then itself with the entitlements it needs
     * @param {string} at @param {string} [entitlements] a file */
    bundle(at, entitlements) {
      const runtime = hard ? ['--options', 'runtime'] : [];
      for (const inner of within(at)) { const own = INNER[path.relative(at, inner)]; sign(inner, [...runtime, ...(own ? ['--entitlements', own] : [])]); }
      sign(at, [...runtime, ...(entitlements ? ['--entitlements', entitlements] : [])]); go('codesign', ['--verify', '--strict', '--deep', at]);
    },
    /** FILE (a zip, a package or a disk image) sent to Apple and waited for; then what Apple said is fastened to each of STAPLE
     * @param {string} file @param {string[]} [staple] */
    notarize(file, staple = [file]) {
      if (!notary) return; say(`${rehearse ? 'Not sent' : 'Sent'} to Apple: ${path.basename(file)}`);
      const text = clean(apple(['notarytool', 'submit', file, ...notary, '--wait'])); if (!/status: Accepted/.test(text)) throw new Error(`Apple did not accept ${path.basename(file)}:\n${text}`);
      for (const s of staple) { apple(['stapler', 'staple', s]); apple(['stapler', 'validate', s]); }
    },
    /** as a Mac that downloaded it would judge it @param {string} at */
    assess(at) {
      if (!notary) return; const how = at.endsWith('.pkg') ? ['--type', 'install'] : at.endsWith('.dmg') ? ['--type', 'open', '--context', 'context:primary-signature'] : at.endsWith('.app') ? ['--type', 'execute'] : null; if (!how) return; // (there is no such question about a plug-in: its ticket is looked at when it is fastened)
      if (rehearse) say(`  would run: spctl --assess ${how.join(' ')} ${path.basename(at)}`); else go('spctl', ['--assess', ...how, at]);
    },
  };
}

/** the programs and bundles inside a bundle, the innermost first @param {string} at @returns {string[]} */
export function within(at) {
  const out = /** @type {string[]} */ ([]), main = path.join(at, 'Contents/MacOS'), own = fs.existsSync(main) ? fs.readdirSync(main).sort((a, b) => Number(a === path.parse(at).name) - Number(b === path.parse(at).name)).pop() : '';
  const walk = (/** @type {string} */ dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) { walk(f); if (/\.(framework|app|appex|bundle|xpc|vst3|component)$/.test(e.name)) out.push(f); } else if (e.isFile() && f !== path.join(main, own || '')) { const fd = fs.openSync(f, 'r'), b = Buffer.alloc(4); fs.readSync(fd, b, 0, 4, 0); fs.closeSync(fd); if (['cafebabe', 'cffaedfe', 'cefaedfe'].includes(b.toString('hex'))) out.push(f); } } };
  walk(at); return out;
}
