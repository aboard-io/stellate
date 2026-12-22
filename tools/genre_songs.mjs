// The band with the factory's genres and sounds, for the tools that build songs from every genre.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
export const ROOT = join(import.meta.dirname, '..');
export const read = f => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));
export function band(doc) {
  globalThis.window ??= {};
  require(join(ROOT, 'ui/model.js'));
  const B = require(join(ROOT, 'ui/stellate.js'));
  B.usePresets({ patches: read('ui/presets/patches.json'), kits: read('ui/presets/kits.json') });
  B.setGenres(doc || read('ui/genres.json'));
  return B;
}
