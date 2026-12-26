// Optional repository adapters loaded from tools/atlas/adapters/*.mjs when that folder is present.
// When the folder is absent (as in a standalone map release), the map runs with generic defaults alone. MIT
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'adapters');
/** @type {any[]} */
const loaded = [];
if (fs.existsSync(DIR)) {
  const names = fs.readdirSync(DIR).filter(f => f.endsWith('.mjs')).sort();
  for (const name of names) {
    const mod = await import(pathToFileURL(path.join(DIR, name)).href);
    const adapter = mod.default || mod;
    if (adapter && typeof adapter === 'object') loaded.push(adapter);
  }
}

export const adapters = Object.freeze(loaded);
export const extraScanExts = adapters.flatMap(a => a.extensions?.scan || []);
export const extraTextExts = adapters.flatMap(a => a.extensions?.text || []);
export const extraTestRefExts = adapters.flatMap(a => a.extensions?.testRef || []);
/** folders with kinds of files of a program's own (docs/ZUI-KINDS.md), so that they need not lie in the library's folder
 * @type {string[]} */
export const extraKinds = adapters.flatMap(a => a.kinds || []);
export const extraCppIncludeRoots = adapters.flatMap(a => a.cppIncludeRoots || []);

/** @type {Record<string, string>} */
export const extraLangs = Object.assign({}, ...adapters.map(a => a.extensions?.langs || {}));

/** @type {Map<string, { mode: string, keywords?: Set<string> }>} */
export const extraTokenModes = new Map();
for (const a of adapters) {
  const modes = a.extensions?.tokenModes;
  if (!modes) continue;
  for (const [ext, spec] of Object.entries(modes)) {
    extraTokenModes.set(ext, {
      mode: spec.mode,
      keywords: spec.keywords ? new Set(spec.keywords) : undefined,
    });
  }
}

/** Ask loaded adapters whether any recognizes `root` and supplies a custom top-level layout. */
export function layoutFor(root, files, helpers) {
  for (const a of adapters) {
    if (typeof a.layout !== 'function') continue;
    const hit = a.layout(root, files, helpers);
    if (hit) return hit;
  }
  return null;
}

/** Ask loaded adapters for additional symbols in a file. */
export function scanExtraSymbols(text, relPath, ext, lines) {
  const out = [];
  for (const a of adapters) {
    if (typeof a.scanSymbols !== 'function') continue;
    const found = a.scanSymbols(text, relPath, ext, lines);
    if (found && found.length) out.push(...found);
  }
  return out;
}

/** Ask loaded adapters whether an AST node in tools/atlas/parse.mjs has a domain-specific part. */
export function parseExtraNode(node, ctx) {
  for (const a of adapters) {
    if (typeof a.parseNode === 'function' && a.parseNode(node, ctx)) return true;
  }
  return false;
}
