// The Script room is served from ui/ alone. Expose just the builder's
// browser dependencies under that root, also on a site in a subdirectory.
import { readFileSync } from 'node:fs';

export const builderFiles = [
  'kits/manifest.json', 'kits/spl-kit/builder.mjs', 'kits/instrument-kit/workshop.mjs',
  'kits/shared/assets.mjs', 'kits/shared/errors.mjs', 'kits/shared/validate.mjs',
];

/** @param {string} file */
export function builderAsset(file) {
  const data = readFileSync(new URL('../../' + file, import.meta.url));
  return file.endsWith('/workshop.mjs')
    ? Buffer.from(data.toString('utf8').replaceAll('../../ui/presets/', '../../presets/'))
    : data;
}

/** @param {import('node:http').IncomingMessage} req @param {import('node:http').ServerResponse} res */
export function serveBuilder(req, res) {
  const file = new URL(req.url || '/', 'http://localhost').pathname.slice(1);
  if (!builderFiles.includes(file)) return false;
  res.setHeader('Content-Type', file.endsWith('.json') ? 'application/json' : 'text/javascript');
  res.end(builderAsset(file));
  return true;
}
