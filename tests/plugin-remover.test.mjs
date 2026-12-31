// The Mac plug-ins' remover (plugins/installer/remove.command) takes what the installer's records say it put there, and nothing else. It
// runs here on a disk and a home folder made for it. The script as it ships takes neither from outside, so what runs is a copy with those, and
// stand-ins for pkgutil and sudo, written into it. It touches nothing of this Mac's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import {createHash} from 'node:crypto';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { upgradeScript } from '../tools/package_mac_vsts.mjs';

const SCRIPT = path.resolve(import.meta.dirname, '../plugins/installer/remove.command'), skip = process.platform !== 'darwin' && 'a Mac only';

test('the remover takes only what the installer put there', { skip }, () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'stellate-remove-'))), root = path.join(dir, 'disk'), home = path.join(dir, 'home'), db = path.join(dir, 'db'), CLAP = 'Library/Audio/Plug-Ins/CLAP', VST3 = 'Library/Audio/Plug-Ins/VST3', AU = 'Library/Audio/Plug-Ins/Components', APPS = 'Applications/Stellate';
  try {
    for (const d of [root, home]) for (const f of [CLAP, VST3, AU, APPS]) fs.mkdirSync(path.join(d, f), { recursive: true });
    const bundle = (/** @type {string} */ at, /** @type {string} */ id) => { fs.mkdirSync(path.join(at, 'Contents/MacOS'), { recursive: true }); fs.writeFileSync(path.join(at, 'Contents/Info.plist'), `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>${id}</string><key>CFBundleExecutable</key><string>x</string><key>CFBundlePackageType</key><string>BNDL</string></dict></plist>`); fs.copyFileSync('/usr/bin/true', path.join(at, 'Contents/MacOS/x')); fs.copyFileSync(path.join(at,'Contents/Info.plist'),path.join(at,'seal')); return at; };
    const record = (/** @type {string} */ vol, /** @type {string} */ id, /** @type {string} */ rel) => { const d = path.join(db, encodeURIComponent(vol)); fs.mkdirSync(d, { recursive: true }); const up = rel.split('/').map((_, i, a) => a.slice(0, i + 1).join('/')); fs.writeFileSync(path.join(d, id), [...up, rel + '/Contents', rel + '/Contents/MacOS'].join('\n') + '\n'); };
    const verify = path.join(dir,'verify');
    fs.writeFileSync(verify, '#!/bin/zsh\nif [[ -d "$3" ]]; then /usr/bin/cmp -s "$3/seal" "$3/Contents/Info.plist"; else [[ $(cat "$3") == sealed ]]; fi\n', {mode:0o755});
    const installName = path.join(dir,'installName');
    fs.writeFileSync(installName, '#!/bin/zsh\necho "$2:"\necho "@loader_path/../../../${2:t}"\n', {mode:0o755});
    const fake = path.join(dir, 'pkgutil'); fs.writeFileSync(fake, `#!/bin/zsh\nvol=$(/usr/bin/python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1], safe=""))' "$2"); shift 2; cd "${db}/$vol" 2>/dev/null || exit 1\ncase $1 in --pkgs) ls;; --only-dirs|--only-files) cat "$3";; --forget) rm "$2";; esac\n`, { mode: 0o755 });
    const put = (/** @type {string} */ vol, /** @type {string} */ which, /** @type {string} */ f, /** @type {string} */ rel, id = 'com.stellate.vst.' + which) => { record(vol, `com.stellate.vst.${which}.${f}`, rel); return bundle(path.join(vol, rel), id); };
    // ours, in each place
    const ours = [put(root,'suite','app',APPS+'/Stellate.app','com.stellate.vst.suite.app'),
      put(root, 'suite', 'clap', CLAP + '/Stellate.clap'),
      put(root, 'suite', 'vst3', VST3 + '/Stellate.vst3'),
      put(root, 'suite', 'au', AU + '/Stellate.component'),
      put(root, 'silverfish', 'clap', CLAP + '/Silverfish.clap'), put(root, 'bucket', 'vst3', VST3 + '/Bucket.vst3'), put(root, 'bucket', 'au', AU + '/Bucket.component'), put(root, 'stellate-piano', 'app', APPS + '/Stellate Piano.app'), put(home, 'grains', 'vst3', VST3 + '/Grains.vst3')];
    const rev = '583db0dfc769c94f', runtime = 'Stellate-'+rev+'.dylib';
    const library = path.join(root,CLAP,runtime);
    fs.writeFileSync(library,'sealed');
    record(root,'com.stellate.vst.runtime.'+rev+'.clap',CLAP+'/'+runtime);
    const fakeName = put(root,'drone-lab','clap',CLAP+'/Wrong.clap');
    const unknown = put(root,'somebody','au',AU+'/Somebody.component');
    const unlisted = path.join(root,CLAP,'Stellate-1234567890abcdef.dylib');
    fs.writeFileSync(unlisted,'sealed');
    record(root,'com.stellate.vst.runtime.1234567890abcdef.clap',CLAP+'/'+path.basename(unlisted));
    const stale = put(root,'mod-lab','au',AU+'/Mod Lab.component');
    fs.rmSync(stale,{recursive:true});
    // not ours to take
    const other = put(root, 'walnut', 'vst3', VST3 + '/Walnut.vst3', 'org.other.walnut'), byHand = bundle(path.join(root, VST3, 'Orrery.vst3'), 'com.stellate.vst.orrery'), changed = put(root, 'quintet', 'vst3', VST3 + '/Quintet.vst3');
    fs.appendFileSync(path.join(changed, 'Contents/Info.plist'), '\n<!-- -->'); const away = bundle(path.join(dir, 'elsewhere/Hundred.vst3'), 'com.stellate.vst.hundred'), link = path.join(root, VST3, 'Hundred.vst3'); fs.symlinkSync(away, link); record(root, 'com.stellate.vst.hundred.vst3', VST3 + '/Hundred.vst3');
    const liar = bundle(path.join(root, 'Library/Precious.vst3'), 'com.stellate.vst.spring-tank'); record(root, 'com.stellate.vst.spring-tank.vst3', 'Library/Precious.vst3'); // (a record of some other place)
    const stranger = bundle(path.join(root, VST3, 'Stranger.vst3'), 'org.other.stranger');
    // (sudo: what is in "before" happens while the password is typed)
    const sudo = path.join(dir, 'sudo'), before = path.join(dir, 'before'), asked = path.join(dir, 'asked'), copy = path.join(dir, 'remove.command'); fs.writeFileSync(sudo, `#!/bin/zsh\necho "$1" >> "${asked}"\n[[ -e "${before}" ]] && { source "${before}" || exit 1; }\nexec "$@"\n`, { mode: 0o755 });
    let text = fs.readFileSync(SCRIPT, 'utf8'); for (const [a, b] of /** @type {const} */ ([['\nroot= ', `\nroot="${root}" `], ['/usr/sbin/pkgutil ', `"${fake}" `], ['/usr/bin/codesign ', `"${verify}" `], ['/usr/bin/otool ', `"${installName}" `], ['/usr/bin/sudo ', `"${sudo}" `]])) { assert(text.includes(a), a); text = text.replaceAll(a, b); } assert(!/pkgutil(?!["])|[^/"]sudo /.test(text.replace(/#.*/g, '')), 'each is named by its whole path'); fs.writeFileSync(copy, text);
    const run = (/** @type {string} */ say) => spawnSync('/bin/zsh', [copy], { input: say + '\n', encoding: 'utf8', env: { ...process.env, HOME: home } });

    // Run the actual package hook with stand-ins in an entirely separate volume.
    const volume=path.join(dir,'upgrade');
    for (const f of [CLAP,VST3,APPS]) fs.mkdirSync(path.join(volume,f),{recursive:true});
    const old=put(volume,'silverfish','clap',CLAP+'/Silverfish.clap');
    const otherFormat=put(volume,'silverfish','vst3',VST3+'/Silverfish.vst3');
    const wrong=put(volume,'walnut','clap',CLAP+'/Walnut.clap','org.other.walnut');
    const current=put(volume,'suite','clap',CLAP+'/Stellate.clap');
    const oldApp=put(volume,'silverfish','app',APPS+'/Silverfish.app');
    const currentApp=put(volume,'suite','app',APPS+'/Stellate.app','com.stellate.vst.suite.app');
    fs.writeFileSync(path.join(volume,CLAP,runtime),'sealed');
    record(volume,'com.stellate.vst.runtime.'+rev+'.clap',CLAP+'/'+runtime);
    const legacy=put(volume,'stellate','vst3',VST3+'/Stellate.vst3');
    const upgrade = (/** @type {string} */ format,before=false) => {
      const hook=upgradeScript(format,undefined,before).replaceAll('/usr/sbin/pkgutil ',`"${fake}" `)
        .replaceAll('/usr/bin/codesign ',`"${verify}" `).replaceAll('/usr/bin/otool ',`"${installName}" `);
      assert(!hook.includes('/usr/sbin/pkgutil'));
      return spawnSync('/bin/zsh',['-f','-c',hook,'postinstall','test.pkg',volume,'/'],{encoding:'utf8'});
    };
    assert.equal(upgrade('vst3',true).status,0);
    assert(!fs.existsSync(legacy) && fs.existsSync(otherFormat));
    const manual=bundle(legacy,'com.stellate.vst.stellate');
    assert.equal(upgrade('vst3',true).status,0);
    assert(fs.existsSync(manual));
    const upgraded=upgrade('clap');
    assert.equal(upgraded.status,0,upgraded.stdout+upgraded.stderr);
    assert.match(upgraded.stdout,/Removed: .*Silverfish.clap .*silverfish.clap/);
    assert(upgraded.stdout.includes(runtime) && upgraded.stdout.includes("another maker's"),upgraded.stdout);
    assert(!fs.existsSync(old) && !fs.existsSync(path.join(volume,CLAP,runtime)));
    assert(fs.existsSync(oldApp));
    assert.equal(upgrade('app').status,0);
    assert(!fs.existsSync(oldApp));
    for (const b of [current,currentApp,otherFormat,wrong]) assert(fs.existsSync(b));
    const digest = createHash('sha256').update('sounds').digest('hex');
    const support = 'Library/Application Support/Stellate/'+digest;
    fs.mkdirSync(path.join(root,support),{recursive:true});
    const data = path.join(root,support,'Stellate.data');
    fs.writeFileSync(data,'sounds');
    record(root,'com.stellate.vst.data.'+digest,support+'/Stellate.data');
    const no = run('n'); assert.match(no.stdout, /Nothing was removed/); for (const b of [...ours, other, byHand, changed, stranger]) assert(fs.existsSync(b), b);
    assert(no.stdout.includes(runtime) && no.stdout.includes('com.stellate.vst.runtime.'+rev+'.clap'),no.stdout);
    const r = run('y'); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /Removed\./); assert.equal(r.stderr, '');
    for (const b of [fakeName,unknown,unlisted]) assert(fs.existsSync(b));
    assert(!fs.existsSync(library));
    assert(!fs.existsSync(data));
    for (const key of ['runtime.'+rev+'.clap','mod-lab.au']) assert(!fs.existsSync(path.join(db,encodeURIComponent(root),'com.stellate.vst.'+key)));
    for (const b of ours) assert(!fs.existsSync(b), b + ' is gone'); for (const b of [other, byHand, changed, away, liar, stranger]) assert(fs.existsSync(path.join(b, 'Contents/MacOS/x')), b + ' is there'); assert(fs.lstatSync(link).isSymbolicLink());
    for (const [b, why] of /** @type {const} */ ([[other, "another maker's"], [byHand, 'no record'], [changed, 'has been changed'], [link, 'is a link to somewhere else']])) assert(r.stdout.split('\n').some(l => l.includes(b) && l.includes(why)), `${b}: ${why}\n${r.stdout}`);
    assert(!r.stdout.includes('Stranger') && !r.stdout.includes('Precious'));
    for (const d of [root, home]) for (const f of [CLAP, VST3, AU, APPS]) assert(fs.existsSync(path.join(d, f)), 'the folder stays: ' + f);
    const bin = fs.readdirSync(path.join(home, '.Trash')); assert.equal(bin.length, 1); assert(bin[0]); assert.deepEqual(fs.readdirSync(path.join(home, '.Trash', bin[0])), ['Grains.vst3'], 'only the home folder’s goes to its Trash');
    assert.match(run('y').stdout, /Nothing the Stellate installer put here was found/);

    // a folder on the way that is a link
    const again = put(root, 'bucket', 'vst3', VST3 + '/Bucket.vst3'), real = path.join(dir, 'moved'); fs.renameSync(path.join(root, VST3), real); fs.symlinkSync(real, path.join(root, VST3)); const l = run('y'); assert.match(l.stdout, /Bucket\.vst3: there is a link on the way/); assert(fs.existsSync(path.join(again, 'Contents')));
    fs.rmSync(path.join(root, VST3)); fs.renameSync(real, path.join(root, VST3)); assert.equal(fs.readFileSync(asked, 'utf8'), '/bin/zsh\n', 'one step as the administrator, and only when there is something to delete');

    // changed while the password is typed: its folder is a link to one with a plug-in of the same name; the bundle is another maker's; the record is gone
    const trap = path.join(dir, 'trap'), theirs = bundle(path.join(trap, 'Bucket.vst3'), 'com.stellate.vst.bucket'); fs.writeFileSync(before, `/bin/mv "${root}/${VST3}" "${real}" && /bin/ln -s "${trap}" "${root}/${VST3}"`);
    const s1 = run('y'); assert.equal(s1.status, 1); assert.match(s1.stdout, /Left: .*Bucket\.vst3: there is a link on the way/); assert(fs.existsSync(path.join(theirs, 'Contents/MacOS/x')) && fs.existsSync(path.join(real, 'Bucket.vst3/Contents/MacOS/x')), 'neither is deleted'); fs.rmSync(path.join(root, VST3)); fs.renameSync(real, path.join(root, VST3));
    fs.writeFileSync(before, `/bin/rm -rf "${again}" && /bin/cp -R "${stranger}" "${again}"`); const s2 = run('y'); assert.equal(s2.status, 1); assert.match(s2.stdout, /Left: .*Bucket\.vst3: it is another maker's/); assert(fs.existsSync(path.join(again, 'Contents/MacOS/x')));
    fs.rmSync(again, { recursive: true }); put(root, 'bucket', 'vst3', VST3 + '/Bucket.vst3'); fs.writeFileSync(before, `/bin/rm "${db}/${encodeURIComponent(root)}/com.stellate.vst.bucket.vst3"`); assert.match(run('y').stdout, /no record of it now/); assert(fs.existsSync(path.join(again, 'Contents/MacOS/x')));
    // no password
    put(root, 'bucket', 'vst3', VST3 + '/Bucket.vst3'); fs.writeFileSync(before, 'false'); const s3 = run('y'); assert.equal(s3.status, 1); assert.match(s3.stdout, /need an administrator's password/); assert(fs.existsSync(path.join(again, 'Contents/MacOS/x')));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('nothing outside the remover says which tools it runs', () => {
  const code = fs.readFileSync(SCRIPT, 'utf8').split('\n').filter(l => !l.startsWith('#')).join('\n'); assert(!/S88_/.test(code)); assert.deepEqual([...code.matchAll(/\$\{?([A-Z][A-Z_]+)/g)].map(m => m[1]), ['HOME']);
  for (const tool of ['sudo', 'pkgutil', 'rm', 'mv', 'mkdir', 'find', 'stat', 'codesign', 'plutil', 'date', 'zsh']) for (const m of code.replaceAll("echo \"These need", '').matchAll(new RegExp(`(.)\\b${tool} `, 'g'))) assert.equal(m[1], '/', `${tool} is not named by its whole path`);
});

test('the disk lists only the current suite and the upgrade knows prior receipts', {skip}, async()=>{
  const {catalog}=await import('../plugins/installer/catalog.mjs');
  const {remover,FORMATS}=await import('../tools/package_mac_vsts.mjs');
  const script=remover(catalog.plugins);
  const line=script.split('\n').find(s=>s.startsWith("print -r -- 'Stellate plug-ins: "));
  assert.equal(line,"print -r -- 'Stellate plug-ins: "+catalog.plugins.map(p=>p.name).join(', ')+"'");
  assert.equal(catalog.plugins.length,12);
  assert.doesNotMatch(script,/Silverfish|West Distributor|Stellate Piano/);
  const parsed=spawnSync('/bin/zsh',['-fn'],{input:script,encoding:'utf8'});
  assert.equal(parsed.status,0,parsed.stderr);
  for(const {id} of FORMATS) {
    const install=upgradeScript(id);
    assert.match(install,/silverfish Silverfish/);
    assert.match(install,/west-distributor West Distributor/);
    assert.match(install,/stellate-piano Stellate Piano/);
  }
});
