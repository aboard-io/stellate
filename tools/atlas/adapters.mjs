// Optional repository adapters loaded from tools/atlas/adapters/*.mjs when that folder is present.
// When the folder is absent (as in a standalone map release), the map runs with generic defaults alone. MIT
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** A symbol as a line-at-a-time reading finds it. @typedef {{ name: string, kind: string, line: number, endLine: number }} FoundSymbol */
/** A kind of file: a part of each product. main: it is what the product is made of
 * @typedef {{ id: string, name: string, color: string, main: boolean, dirs: string[] }} FileRole */
/** A first level of a repository's own. @typedef {{
 *   rootName: string,
 *   roles: FileRole[],
 *   productOf(rel: string): string,
 *   roleOf(rel: string): FileRole,
 *   folderRoleOf(dir: string): FileRole,
 *   skipFolderWrap(dir: string, role: FileRole): boolean,
 *   productMeta(key: string): { name: string, note?: string } | null
 * }} Layout */
/** @typedef {{ globToRegex(glob: string): RegExp }} LayoutHelpers */
/** @typedef {import('typescript/ast').Node} SyntaxNode */
/** @typedef {import('./parse.mjs').Part} Part */
/** @typedef {{ K: typeof import('typescript/ast').SyntaxKind, nameOf(node: SyntaxNode | undefined): string,
 *   part(name: string, kind: string, node: SyntaxNode): Part, within(node: SyntaxNode, into: Part[], top: boolean): void, into: Part[] }} ParseContext */
/** What a repository says of itself. All of it may be left out. @typedef {{
 *   extensions?: { scan?: string[], text?: string[], testRef?: string[], langs?: Record<string, string>,
 *     tokenModes?: Record<string, { mode: string, keywords?: string[] }> },
 *   kinds?: string[],
 *   cppIncludeRoots?: string[],
 *   layout?(root: string, files: string[], helpers: LayoutHelpers): Layout | null | undefined,
 *   scanSymbols?(text: string, relPath: string, ext: string, lines: string[]): FoundSymbol[] | null | undefined,
 *   parseNode?(node: SyntaxNode, ctx: ParseContext): boolean,
 *   links?: import('./links.mjs').LinkAdapter
 * }} Adapter */

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'adapters');
/** @type {Adapter[]} */
const loaded = [];
if (fs.existsSync(DIR)) {
  const names = fs.readdirSync(DIR).filter(f => f.endsWith('.mjs')).sort();
  for (const name of names) {
    /** @type {Adapter & { default?: Adapter }} */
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
export const extraLangs = {};
for (const a of adapters) Object.assign(extraLangs, a.extensions?.langs);

/** @type {Map<string, { mode: string, keywords?: Set<string> | undefined }>} */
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

/** Ask loaded adapters whether any recognizes `root` and supplies a custom top-level layout.
 * @param {string} root @param {string[]} files @param {LayoutHelpers} helpers @returns {Layout | null} */
export function layoutFor(root, files, helpers) {
  for (const a of adapters) {
    if (typeof a.layout !== 'function') continue;
    const hit = a.layout(root, files, helpers);
    if (hit) return hit;
  }
  return null;
}

/** Ask loaded adapters for additional symbols in a file.
 * @param {string} text @param {string} relPath @param {string} ext @param {string[]} lines */
export function scanExtraSymbols(text, relPath, ext, lines) {
  /** @type {FoundSymbol[]} */
  const out = [];
  for (const a of adapters) {
    if (typeof a.scanSymbols !== 'function') continue;
    const found = a.scanSymbols(text, relPath, ext, lines);
    if (found && found.length) out.push(...found);
  }
  return out;
}

/** Ask loaded adapters whether an AST node in tools/atlas/parse.mjs has a domain-specific part.
 * @param {SyntaxNode} node @param {ParseContext} ctx */
export function parseExtraNode(node, ctx) {
  for (const a of adapters) {
    if (typeof a.parseNode === 'function' && a.parseNode(node, ctx)) return true;
  }
  return false;
}
