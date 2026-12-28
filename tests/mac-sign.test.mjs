// Signing and Apple's check (tools/mac-sign.mjs), with stand-ins for security, codesign, notarytool, stapler and spctl: nothing is signed with
// a certificate, and nothing leaves this machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { INNER, signer } from '../tools/mac-sign.mjs';

const APP = 'Developer ID Application: Example (ABCDE12345)', PKG = 'Developer ID Installer: Example (ABCDE12345)', one = 'A'.repeat(40), two = 'B'.repeat(40), three = 'C'.repeat(40);
const has = (/** @type {string[][]} */ ...l) => l.map(([h, n], i) => `  ${i + 1}) ${h} "${n}"`).join('\n') + `\n     ${l.length} valid identities found`;
/** @param {Record<string, string>} env @param {string} list @param {(cmd: string, a: string[]) => string|undefined} [answer] */
const made = (env, list = has([one, APP]), answer = () => undefined, more = {}) => { const ran = /** @type {string[][]} */ ([]), said = /** @type {string[]} */ ([]); const s = signer({ env, say: l => said.push(l), run: (c, a) => { ran.push([c, ...a]); const x = answer(c, a); return x ?? (c === 'security' ? list : a[0] === 'notarytool' ? 'status: Accepted' : ''); }, ...more }); return { s, ran, said }; };

test('with nothing asked for it is ad hoc, and asks nobody', () => {
  const { s, ran, said } = made({}); assert(!s.real && !s.hard && !s.notary && s.installer); s.notarize('/x/a.dmg'); s.assess('/x/a.dmg'); s.sign('/x/a'); assert.deepEqual(ran, [['codesign', '--force', '--sign', '-', '/x/a']]); assert.deepEqual(said, []);
});
test('what is missing is said before anything is made', () => {
  const { s, said } = made({ APPLE_SIGN_IDENTITY: APP, NOTARY_PROFILE: 'p' }); assert.equal(s.installer, false); assert.match(said.join('\n'), /“Developer ID Installer” certificate is missing from this Mac/); assert.match(said.join('\n'), /cannot be made for other people: the installer/);
  assert.match(made({ APPLE_SIGN_IDENTITY: APP }, has([one, APP], [two, PKG])).said.join('\n'), /APPLE_INSTALLER_IDENTITY is not set/);
  for (const [env, why, list] of /** @type {[Record<string, string>, RegExp, string?][]} */ ([[{ NOTARY_PROFILE: 'p' }, /APPLE_SIGN_IDENTITY is not set/], [{ APPLE_INSTALLER_IDENTITY: PKG }, /APPLE_SIGN_IDENTITY is not set/], [{ APPLE_SIGN_IDENTITY: 'Developer ID Application: Other' }, /not on this Mac/], [{ APPLE_SIGN_IDENTITY: PKG }, /not a “Developer ID Application” one/, has([two, PKG])], [{ APPLE_SIGN_IDENTITY: APP }, /More than one/, has([one, APP], [three, APP])], [{ APPLE_SIGN_IDENTITY: APP, APPLE_API_KEY_ID: 'k' }, /APPLE_API_KEY_PATH and APPLE_API_ISSUER_ID/], [{ APPLE_SIGN_IDENTITY: APP, APPLE_API_KEY_ID: 'k', APPLE_API_ISSUER_ID: 'i', APPLE_API_KEY_PATH: '/no/such.p8' }, /no file at APPLE_API_KEY_PATH/]])) assert.throws(() => made(env, list), e => why.test(e.message) && !Object.values(env).some(v => v.length > 1 && e.message.includes(v)), String(why));
});
test('each step, in order, with the runtime, the time and the credentials', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stellate-sign-')), app = path.join(dir, 'Bucket.app'), key = path.join(dir, 'AuthKey_secret.p8');
  try {
    for (const f of ['Contents/MacOS/Bucket', 'Contents/MacOS/helper', 'Contents/Frameworks/A.framework/A', 'Contents/Resources/a.txt']) { const at = path.join(app, f); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, f.endsWith('.txt') ? 'words' : Buffer.from('cafebabe00000002', 'hex')); } fs.writeFileSync(key, '');
    const env = { APPLE_SIGN_IDENTITY: one, APPLE_INSTALLER_IDENTITY: PKG, APPLE_API_KEY_PATH: key, APPLE_API_KEY_ID: 'KEYID99', APPLE_API_ISSUER_ID: 'issuer-77' }, { s, ran, said } = made(env, has([one, APP], [three, APP], [two, PKG]));
    ran.length = 0; s.product(['--version', '1'], '/x/a.pkg'); assert.deepEqual(ran, [['productbuild', '--version', '1', '--sign', PKG, '--timestamp', '/x/a.pkg']]); ran.length = 0; s.bundle(app, '/e.plist'); const signs = ran.filter(r => r.includes('--sign')), order = signs.map(r => path.relative(app, r[r.length - 1]));
    assert.equal(order[order.length - 1], ''); assert(order.indexOf('Contents/Frameworks/A.framework/A') < order.indexOf('Contents/Frameworks/A.framework')); assert(order.includes('Contents/MacOS/helper') && !order.includes('Contents/MacOS/Bucket') && order.length === 4);
    for (const r of signs) assert(r.includes('--timestamp') && r.includes('runtime') && r.includes(one)); assert.deepEqual(signs.map(r => r.includes('--entitlements')), [false, false, false, true]); assert.deepEqual(ran[ran.length - 1], ['codesign', '--verify', '--strict', '--deep', app]);
    ran.length = 0; s.notarize('/x/a.zip', ['/x/one', '/x/two']); s.assess('/x/a.pkg'); s.assess('/x/a.dmg'); s.assess('/x/a.vst3');
    assert.deepEqual(ran.map(r => r.slice(0, 3).join(' ')), ['xcrun notarytool submit', 'xcrun stapler staple', 'xcrun stapler validate', 'xcrun stapler staple', 'xcrun stapler validate', 'spctl --assess --type', 'spctl --assess --type']); assert.deepEqual(ran[0].slice(3), ['/x/a.zip', '--key', key, '--key-id', 'KEYID99', '--issuer', 'issuer-77', '--wait']);
    // refused, or failing: it stops, fastens nothing, and shows no credential
    for (const answer of [() => `status: Invalid ${key} KEYID99`, () => { throw new Error(`xcrun: no such key ${key} KEYID99 issuer-77`); }]) { const q = made(env, has([one, APP], [two, PKG]), (c, a) => (a[0] === 'notarytool' ? answer() : undefined)); q.ran.length = 0; assert.throws(() => q.s.notarize('/x/a.zip'), e => !/KEYID99|issuer-77|AuthKey/.test(e.message + e.stack)); assert.equal(q.ran.length, 1); }
    assert(!/KEYID99|issuer-77|AuthKey|Example/.test(said.join('\n')));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('the process of a plug-in has entitlements of its own, and the app around it has not', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stellate-sign-')), app = path.join(dir, 'STELLATE 88.app'), helper = 'Contents/Helpers/s88-plugin-host.app', own = INNER['Contents/Helpers/s88-plugin-host.app'];
  try {
    // (something of that name in another place is not it)
    for (const f of ['Contents/MacOS/STELLATE 88', helper + '/Contents/MacOS/s88-plugin-host', 'Contents/Resources/s88-plugin-host.app/Contents/MacOS/s88-plugin-host']) { const at = path.join(app, f); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, Buffer.from('cffaedfe', 'hex')); }
    const { s, ran } = made({ APPLE_SIGN_IDENTITY: APP }); ran.length = 0; s.bundle(app);
    const signs = ran.filter(r => r.includes('--sign')); assert.deepEqual(signs.filter(r => r.includes('--entitlements')).map(r => [r[r.indexOf('--entitlements') + 1], r[r.length - 1]]), [[own, path.join(app, helper)]]);
    assert.equal(signs[signs.length - 1].at(-1), app); assert(signs.every(r => r.includes('runtime'))); assert.match(fs.readFileSync(own, 'utf8'), /cs\.disable-library-validation<\/key>\s*<true\/>/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('a rehearsal signs ad hoc and sends nothing, whatever is set', () => {
  const { s, ran, said } = made({ APPLE_SIGN_IDENTITY: APP, APPLE_INSTALLER_IDENTITY: PKG, NOTARY_PROFILE: 'mine' }, undefined, undefined, { rehearse: true }); s.sign('/x/a', ['--options', 'runtime']); s.notarize('/x/a.dmg'); s.assess('/x/a.dmg');
  s.product([], '/x/a.pkg'); assert.deepEqual(ran, [['codesign', '--force', '--sign', '-', '--options', 'runtime', '/x/a'], ['productbuild', '/x/a.pkg']]); assert.match(said.join('\n'), /would run: xcrun notarytool submit a\.dmg/); assert(!said.join('\n').includes('mine'));
});
test('a signing command that fails shows no certificate, whichever it is', () => {
  const { s } = made({ APPLE_SIGN_IDENTITY: APP, APPLE_INSTALLER_IDENTITY: PKG, NOTARY_PROFILE: 'mine-99' }, has([one, APP], [two, PKG]), (c, a) => { if (c === 'security') return undefined; throw new Error(`${c}: could not use ${APP} ${PKG} mine-99 ${a.join(' ')}`); });
  for (const f of [() => s.product(['--version', '1'], '/x/a.pkg'), () => s.sign('/x/a'), () => s.notarize('/x/a.pkg'), () => s.assess('/x/a.pkg')]) assert.throws(f, e => /could not use/.test(e.message) && !/Example|mine-99/.test(e.message + e.stack));
  const code = fs.readFileSync(path.resolve(import.meta.dirname, '../tools/package_mac_vsts.mjs'), 'utf8'); assert(!/run\('(productbuild|codesign|productsign|xcrun|spctl|security)'/.test(code), 'the packager signs only through the signer');
});
