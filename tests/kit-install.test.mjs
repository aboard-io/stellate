// Install the tarball in a clean consumer. A link to the source would let
// imports escape into the checkout and hide missing package files.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('InstrumentKit works from its npm package alone', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'instrument-consumer-'));
  const root = path.resolve(import.meta.dirname, '..');
  const opts = { cwd, stdio: 'inherit' };
  try {
    const tar = execFileSync('npm', [
      'pack', '--offline', '--cache', cwd, '--ignore-scripts', '--loglevel=error',
      path.join(root, 'kits/instrument-kit'),
    ], { cwd, encoding: 'utf8' }).trim();
    fs.writeFileSync(path.join(cwd, 'package.json'), '{"private":true,"type":"module"}');
    execFileSync('npm', ['install', '--offline', '--cache', cwd, '--ignore-scripts',
      '--no-audit', '--no-fund', './' + tar], opts);
    const example = `
      import { createInstrument, instrumentToSpl } from '@stellate/instrument-kit';
      const state = createInstrument({
        family: 'model', id: 'bell',
        controls: [{ key: 'tone', min: 0, max: 10, def: 4 }]
      }, { tone: 7 });
      if (!instrumentToSpl(state).includes('tone: 7')) throw Error('lost edit');
    `;
    fs.writeFileSync(path.join(cwd, 'play.mjs'), example);
    fs.writeFileSync(path.join(cwd, 'check.mts'), example + `
      // @ts-expect-error No such control in this instrument.
      state.controls.pitch = 2;
    `);
    execFileSync(process.execPath, ['play.mjs'], opts);
    execFileSync(path.join(root, 'node_modules/.bin/tsc'), [
      '--strict', '--module', 'NodeNext', '--target', 'ES2022',
      '--noUncheckedIndexedAccess', '--exactOptionalPropertyTypes',
      '--skipLibCheck', 'false', '--allowJs', '--checkJs', '--noEmit',
      'check.mts', 'play.mjs',
    ], opts);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
});
