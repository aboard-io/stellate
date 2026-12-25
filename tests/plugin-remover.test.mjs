// The Mac plug-ins' remover (plugins/installer/remove.command) takes what the installer's records say it put there, and nothing else. It
// runs here on a disk and a home folder made for it, with a stand-in for pkgutil. It touches nothing of this Mac's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const SCRIPT = path.resolve(import.meta.dirname, '../plugins/installer/remove.command'), skip = process.platform !== 'darwin' && 'a Mac only';

test('the remover takes only what the installer put there', { skip }, () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'stellate-remove-'))), root = path.join(dir, 'disk'), home = path.join(dir, 'home'), db = path.join(dir, 'db'), VST3 = 'Library/Audio/Plug-Ins/VST3', AU = 'Library/Audio/Plug-Ins/Components', APPS = 'Applications/Stellate';
  try {
    for (const d of [root, home]) for (const f of [VST3, AU, APPS]) fs.mkdirSync(path.join(d, f), { recursive: true });
    const bundle = (/** @type {string} */ at, /** @type {string} */ id) => { fs.mkdirSync(path.join(at, 'Contents/MacOS'), { recursive: true }); fs.writeFileSync(path.join(at, 'Contents/Info.plist'), `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>${id}</string><key>CFBundleExecutable</key><string>x</string><key>CFBundlePackageType</key><string>BNDL</string></dict></plist>`); fs.copyFileSync('/usr/bin/true', path.join(at, 'Contents/MacOS/x')); execFileSync('codesign', ['--force', '--sign', '-', at], { stdio: 'ignore' }); return at; };
    const record = (/** @type {string} */ vol, /** @type {string} */ id, /** @type {string} */ rel) => { const d = path.join(db, encodeURIComponent(vol)); fs.mkdirSync(d, { recursive: true }); const up = rel.split('/').map((_, i, a) => a.slice(0, i + 1).join('/')); fs.writeFileSync(path.join(d, id), [...up, rel + '/Contents', rel + '/Contents/MacOS'].join('\n') + '\n'); };
    const fake = path.join(dir, 'pkgutil'); fs.writeFileSync(fake, `#!/bin/zsh\nvol=$(/usr/bin/python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1], safe=""))' "$2"); shift 2; cd "${db}/$vol" 2>/dev/null || exit 1\ncase $1 in --pkgs) ls;; --only-dirs) cat "$3";; --forget) rm "$2";; esac\n`, { mode: 0o755 });
    const put = (/** @type {string} */ vol, /** @type {string} */ which, /** @type {string} */ f, /** @type {string} */ rel, id = 'com.stellate.vst.' + which) => { record(vol, `com.stellate.vst.${which}.${f}`, rel); return bundle(path.join(vol, rel), id); };
    // ours, in each place
    const ours = [put(root, 'bucket', 'vst3', VST3 + '/Bucket.vst3'), put(root, 'bucket', 'au', AU + '/Bucket.component'), put(root, 'stellate-piano', 'app', APPS + '/Stellate Piano.app'), put(home, 'grains', 'vst3', VST3 + '/Grains.vst3')];
    // not ours to take
    const other = put(root, 'walnut', 'vst3', VST3 + '/Walnut.vst3', 'org.other.walnut'), byHand = bundle(path.join(root, VST3, 'Orrery.vst3'), 'com.stellate.vst.orrery'), changed = put(root, 'quintet', 'vst3', VST3 + '/Quintet.vst3');
    fs.appendFileSync(path.join(changed, 'Contents/Info.plist'), '\n<!-- -->'); const away = bundle(path.join(dir, 'elsewhere/Hundred.vst3'), 'com.stellate.vst.hundred'), link = path.join(root, VST3, 'Hundred.vst3'); fs.symlinkSync(away, link); record(root, 'com.stellate.vst.hundred.vst3', VST3 + '/Hundred.vst3');
    const liar = bundle(path.join(root, 'Library/Precious.vst3'), 'com.stellate.vst.spring-tank'); record(root, 'com.stellate.vst.spring-tank.vst3', 'Library/Precious.vst3'); // (a record of some other place)
    const stranger = bundle(path.join(root, VST3, 'Stranger.vst3'), 'org.other.stranger');
    const run = (/** @type {string} */ say) => spawnSync('/bin/zsh', [SCRIPT], { input: say + '\n', encoding: 'utf8', env: { ...process.env, S88_ROOT: root, S88_HOME: home, S88_PKGUTIL: fake } });

    const no = run('n'); assert.match(no.stdout, /Nothing was removed/); for (const b of [...ours, other, byHand, changed, stranger]) assert(fs.existsSync(b), b);
    const r = run('y'); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /Removed\./); assert.equal(r.stderr, '');
    for (const b of ours) assert(!fs.existsSync(b), b + ' is gone'); for (const b of [other, byHand, changed, away, liar, stranger]) assert(fs.existsSync(path.join(b, 'Contents/MacOS/x')), b + ' is there'); assert(fs.lstatSync(link).isSymbolicLink());
    for (const [b, why] of [[other, "another maker's"], [byHand, 'no record'], [changed, 'has been changed'], [link, 'is a link']]) assert(r.stdout.split('\n').some(l => l.includes(b) && l.includes(why)), `${b}: ${why}\n${r.stdout}`);
    assert(!r.stdout.includes('Stranger') && !r.stdout.includes('Precious'));
    for (const d of [root, home]) for (const f of [VST3, AU, APPS]) assert(fs.existsSync(path.join(d, f)), 'the folder stays: ' + f);
    const bin = fs.readdirSync(path.join(home, '.Trash')); assert.equal(bin.length, 1); assert.deepEqual(fs.readdirSync(path.join(home, '.Trash', bin[0])), ['Grains.vst3'], 'only the home folder’s goes to its Trash');
    assert.match(run('y').stdout, /Nothing the Stellate installer put here was found/);

    // a folder on the way that is a link
    const again = put(root, 'bucket', 'vst3', VST3 + '/Bucket.vst3'), real = path.join(dir, 'moved'); fs.renameSync(path.join(root, VST3), real); fs.symlinkSync(real, path.join(root, VST3)); const l = run('y'); assert.match(l.stdout, /VST3 is a link/); assert(fs.existsSync(path.join(again, 'Contents')));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
