// Verify the metadata after incremental builds too. A default app plist
// in a component can look valid until a host tries to register the unit.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const catalog = JSON.parse(fs.readFileSync(new URL('catalog.json', import.meta.url), 'utf8'));
const binaries = process.argv.slice(2);
if (!binaries.length) throw new Error('No plug-in bundles');
for (const file of binaries) {
  const contents = path.resolve(path.dirname(file), '..');
  const resources = path.join(contents, 'Resources');
  const plist = JSON.parse(execFileSync('plutil', ['-convert', 'json', '-o', '-',
    path.join(contents, 'Info.plist')], { encoding: 'utf8' }));
  const runtime = fs.readFileSync('runtime.txt', 'utf8').trim();
  const links = execFileSync('otool', ['-L', file], {encoding: 'utf8'});
  if (!links.includes('@loader_path/../../../' + runtime + ' (') ||
      !fs.statSync(path.resolve(contents, '../..', runtime)).isFile())
    throw new Error('Wrong shared library in ' + file);
  const data = JSON.parse(fs.readFileSync(path.join(resources, 'plugin.json'), 'utf8'));
  const product = catalog.plugins.find((/** @type {any} */ p) => p.id === data.id);
  const input = data.kind === 'effect' && path.extname(path.dirname(contents)) === '.app';
  if (Boolean(plist.NSMicrophoneUsageDescription) !== input) throw new Error('Wrong input permission in ' + file);
  if (!product || path.basename(file) !== product.name || plist.CFBundleExecutable !== product.name ||
      plist.CFBundleIdentifier !== catalog.bundlePrefix + '.' + product.id ||
      plist.CFBundleShortVersionString !== catalog.version)
    throw new Error('Wrong product identity in ' + file);
  for (const name of ['plugin.html', 'bank.txt', plist.CFBundleIconFile]) {
    if (!name || !fs.statSync(path.join(resources, name)).isFile())
      throw new Error('Missing bundle resource in ' + file);
  }
  if (path.extname(path.dirname(contents)) !== '.component') continue;
  const unit = plist.AudioComponents?.[0];
  if (unit?.manufacturer !== 'Stlt' || unit.subtype !== product.code ||
      unit.type !== (product.kind === 'effect' ? 'aufx' : 'aumu') ||
      !unit.factoryFunction || unit.resourceUsage)
    throw new Error('Wrong Audio Unit registration in ' + file);
  const symbols = execFileSync('nm', ['-gU', file], { encoding: 'utf8' });
  if (!symbols.includes(' _' + unit.factoryFunction + '\n'))
    throw new Error('Missing Audio Unit factory in ' + file);
}
// Reproduce single-product removal in a disposable folder. The survivor
// must load in a fresh process with no other bundle available.
const claps = binaries.filter(f => f.endsWith('.clap/Contents/MacOS/' + path.basename(f)));
if (claps.length >= 2) {
  const dir = fs.mkdtempSync(path.resolve('remove-one-'));
  try {
    const runtime = fs.readFileSync('runtime.txt', 'utf8').trim();
    fs.copyFileSync(runtime, path.join(dir, runtime));
    const [first, second] = claps.slice(0, 2).map(file => {
      const root = path.resolve(file, '../../..');
      const copy = path.join(dir, path.basename(root));
      fs.cpSync(root, copy, { recursive: true });
      return copy;
    });
    fs.rmSync(first, { recursive: true });
    execFileSync(path.resolve('clap-check'), [path.join(second, 'Contents/MacOS', path.basename(claps[1]))]);
    console.log('Loaded', path.basename(second), 'after removing', path.basename(first));
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}
console.log(binaries.length, 'bundles checked');
