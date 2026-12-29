// SPDX-License-Identifier: MIT
// Share the manual's parser, Marked (MIT, https://github.com/markedjs/marked).
// Its UMD build exposes CommonJS in Node and globalThis.marked in browsers.
import * as markedModule from '../../ui/vendor/marked.js';
import { createHelp, vouch } from '../command-kit/index.mjs';
import { isNode, readText, optionalAsset } from '../shared/assets.mjs';
import { KitTypeError } from '../shared/errors.mjs';
import { assertDenseArray, assertNonEmptyString, assertRecord } from '../shared/validate.mjs';

/**
 * @typedef {import('../command-kit/index.js').Call} Call
 * @typedef {import('../command-kit/index.js').Found} Found
 * @typedef {import('../command-kit/index.js').HelpSource} HelpSource
 * @typedef {import('../command-kit/index.js').Hint} Hint
 * @typedef {import('./index.d.ts').PlayableDocCell} PlayableDocCell
 * @typedef {import('./index.d.ts').ParsedPlayableDoc} ParsedPlayableDoc
 * @typedef {import('./index.d.ts').ParsePlayableDocOptions} ParsePlayableDocOptions
 * @typedef {import('./index.d.ts').ChapterMatch} ChapterMatch
 * @typedef {import('./index.d.ts').ContextualHelpOptions} ContextualHelpOptions
 * @typedef {import('./index.d.ts').ContextualHelp} ContextualHelp
 * @typedef {import('./index.d.ts').KitSummary} KitSummary
 */

/** @typedef {{ type: string; raw: string; text?: string; depth?: number; lang?: string }} MarkedToken */
/** @type {{ lexer(src: string): readonly MarkedToken[] }} */
const marked = /** @type {{ default?: { lexer(src: string): readonly MarkedToken[] } }} */ (/** @type {unknown} */ (markedModule)).default
  ?? /** @type {{ marked: { lexer(src: string): readonly MarkedToken[] } }} */ (/** @type {unknown} */ (globalThis)).marked;
const NODE_PATH = 'node:path';
const NODE_URL = 'node:url';
const KITS_ROOT_URL = new URL('../', import.meta.url);

/** @param {URL} url */
const readTextOptional = url => optionalAsset(url, readText, null);

/**
 * Collect exported symbol names recursively across a Kit's local relative `.d.ts` barrels.
 * @param {URL} entryUrl
 * @param {Set<string>} [visited]
 * @param {Set<string>} [out]
 * @returns {Promise<Set<string>>}
 */
async function collectDtsExports(entryUrl, visited = new Set(), out = new Set()) {
  const key = entryUrl.href;
  if (visited.has(key)) return out;
  visited.add(key);
  const source = await readTextOptional(entryUrl);
  if (!source) return out;
  const text = source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, '');
  for (const m of text.matchAll(/export\s+(?:declare\s+)?(?:function|const|class|interface|type)\s+(\w+)/g)) {
    if (m[1]) out.add(m[1]);
  }
  for (const m of text.matchAll(/export\s+(?:type\s+)?\{([^}]+)\}(?:\s+from\s+['"]([^'"]+)['"])?/g)) {
    for (const part of (m[1] || '').split(',')) {
      const clean = part.trim().replace(/^type\s+/, '');
      if (!clean) continue;
      const asMatch = clean.split(/\s+as\s+/);
      const name = (asMatch[1] || asMatch[0] || '').trim();
      if (name) out.add(name);
    }
  }
  for (const m of text.matchAll(/export\s+\*\s+from\s+['"](\.[^'"]+)['"]/g)) {
    const spec = m[1] || '';
    if (/^\.\/[\w-]+\.(?:d\.ts|js)$/.test(spec)) {
      const targetUrl = new URL(spec.replace(/\.js$/, '.d.ts'), entryUrl);
      await collectDtsExports(targetUrl, visited, out);
    }
  }
  return out;
}

/**
 * Read top-level headings and closed SPL fences without evaluating the code.
 * Lines start at one and point to the opening fence. Each cell inherits the
 * ordered set of library imports up to and including its own `use` statements.
 * Returns a fresh parsed document.
 * @param {string} markdown
 * @param {ParsePlayableDocOptions} [opts={}]
 * @returns {ParsedPlayableDoc}
 */
export function parsePlayableDoc(markdown, opts = {}) {
  if (typeof markdown !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'markdown', 'Markdown source must be a string.');
  }
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'Parse options');
  if (safeOpts['id'] !== undefined && typeof safeOpts['id'] !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'opts.id', 'opts.id must be a string.');
  }
  if (safeOpts['title'] !== undefined && typeof safeOpts['title'] !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'opts.title', 'opts.title must be a string.');
  }
  /** @type {Array<{ level: number; heading: string; line: number }>} */
  const headings = [];
  /** @type {PlayableDocCell[]} */
  const cells = [];
  /** @type {Set<string>} */
  const imports = new Set();
  let title = typeof safeOpts['title'] === 'string' && safeOpts['title'] ? safeOpts['title'] : undefined;
  let heading = '';
  let line = 1;

  for (const token of marked.lexer(markdown)) {
    const start = line;
    line += token.raw.split('\n').length - 1;
    if (token.type === 'heading') {
      heading = token.text ?? '';
      if (token.depth === 1 && !title) title = heading;
      headings.push({ level: token.depth ?? 1, heading, line: start });
      continue;
    }
    if (token.type !== 'code' || !token.lang) continue;
    const [language, ...flags] = token.lang.trim().split(/\s+/);
    if (!language || language.toLowerCase() !== 'spl') continue;

    const fence = token.raw.trimStart().match(/^[`~]+/)?.[0];
    if (!fence || !new RegExp(`\\n {0,3}${fence[0]}{${fence.length},}\\s*$`).test(token.raw)) continue;
    const body = token.text ?? '';
    for (const match of body.matchAll(/^\s*use\s+"([^"]+)"/gim)) {
      if (match[1]) imports.add(match[1]);
    }
    cells.push({ index: cells.length, line: start, flags, code: body, uses: [...imports], heading });
  }
  const id = typeof safeOpts['id'] === 'string' ? safeOpts['id'] : '';
  return { id, title: title || id || 'Untitled', headings, cells, text: markdown };
}

/** @param {string} text */
function normalize(text) {
  return text.normalize('NFKC').toLowerCase();
}

/**
 * Create a contextual help engine combining CommandKit's createHelp() with searchable Markdown docs.
 * Answers `helpFor(commandId, args)` with live `can`, `why`, `way`, `next`, and related doc chapters.
 * @param {ContextualHelpOptions} opts
 * @returns {ContextualHelp}
 */
export function createContextualHelp(opts) {
  const safeOpts = assertRecord(opts, 'opts', 'Contextual help options');
  const graph = /** @type {HelpSource | undefined} */ (safeOpts['graph']);
  if (!graph || typeof graph !== 'object' || !graph.registry) {
    throw new KitTypeError('INVALID_TYPE', 'opts.graph', 'createContextualHelp requires a CommandKit engine or HelpSource { graph }.');
  }
  const rawDocs = safeOpts['docs'] !== undefined ? assertDenseArray(safeOpts['docs'], 'opts.docs', 'Docs') : [];
  const locale = safeOpts['locale'] !== undefined
    ? /** @type {{ has?(id: string): boolean; t(id: string): string }} */ (assertRecord(safeOpts['locale'], 'opts.locale', 'Locale'))
    : undefined;

  const chapters = rawDocs.map((input, i) => {
    /** @type {ParsedPlayableDoc} */
    let doc;
    if (typeof input === 'string') {
      doc = parsePlayableDoc(input, { id: `doc-${i}` });
    } else {
      const rec = assertRecord(input, `opts.docs[${i}]`, `Doc ${i}`);
      if (typeof rec['title'] !== 'string' || typeof rec['text'] !== 'string' || !Array.isArray(rec['headings']) || !Array.isArray(rec['cells'])) {
        throw new KitTypeError('INVALID_TYPE', `opts.docs[${i}]`, `Doc ${i} must be a ParsedPlayableDoc.`);
      }
      doc = /** @type {ParsedPlayableDoc} */ (/** @type {unknown} */ (rec));
    }
    const headingText = doc.headings.map(h => h.heading).join(' ');
    return { doc, searchText: normalize(`${doc.title} ${headingText} ${doc.text}`) };
  });
  const help = createHelp(graph);

  /**
   * @param {string} query
   * @returns {ChapterMatch[]}
   */
  const relatedDocs = query => {
    const terms = new Set(normalize(query).match(/[\p{L}\p{M}\p{N}]+/gu));
    if (!terms.size) return [];
    /** @type {ChapterMatch[]} */
    const matches = [];
    for (const { doc, searchText } of chapters) {
      let score = 0;
      for (const term of terms) if (searchText.includes(term)) score++;
      if (score) {
        matches.push({
          id: doc.id,
          title: doc.title,
          headings: doc.headings.slice(0, 5).map(h => ({ ...h })),
          cells: doc.cells.length,
          score,
        });
      }
    }
    return matches.sort((a, b) => b.score - a.score).slice(0, 5);
  };

  return {
    helpFor(commandId, args = {}) {
      assertNonEmptyString(commandId, 'commandId', 'Command ID');
      const entry = graph.registry.commands.get(commandId);
      const can = graph.can ? graph.can(commandId, args) : true;
      const enabled = can === true;
      const why = enabled ? '' : String(can);
      const way = enabled ? [] : help.way(commandId, args);
      const next = help.next();
      const docLabel = entry?.command?.label || commandId;
      const docText = entry?.command?.doc || '';
      const localized = locale?.has?.(commandId) ? locale.t(commandId) : docLabel;
      return {
        id: commandId,
        exists: Boolean(entry),
        label: localized,
        doc: docText,
        enabled,
        why,
        way,
        next,
        docs: relatedDocs(commandId + ' ' + docLabel),
      };
    },
    search(query) {
      if (typeof query !== 'string') {
        throw new KitTypeError('INVALID_TYPE', 'query', 'Search query must be a string.');
      }
      const commands = help.find(query);
      const matchedChapters = relatedDocs(query);
      return { query, commands, chapters: matchedChapters };
    },
    next: () => help.next(),
    close: () => help.close(),
    vouch,
  };
}

/**
 * Generate a compact LLM summary object from a Kit ID (`'room-kit'`) or directory path (Node).
 * Recursively resolves local relative `export * from './...'` barrels in `index.d.ts`.
 * @param {string} kitIdOrDir
 * @returns {Promise<KitSummary>}
 */
export async function generateKitSummary(kitIdOrDir) {
  const input = assertNonEmptyString(kitIdOrDir, 'kitIdOrDir', 'Kit ID or directory').replace(/\/+$/, '');
  /** @type {URL} */
  let baseUrl;
  let fallbackName = input;
  if (/^[a-z0-9-]+$/.test(input)) {
    baseUrl = new URL(`${input}/`, KITS_ROOT_URL);
  } else if (isNode) {
    const [pathLib, urlLib] = await Promise.all([
      /** @type {Promise<{ resolve(p: string): string; basename(p: string): string; sep: string }>} */ (import(NODE_PATH)),
      /** @type {Promise<{ pathToFileURL(p: string): URL }>} */ (import(NODE_URL)),
    ]);
    const dir = pathLib.resolve(input);
    fallbackName = pathLib.basename(dir);
    baseUrl = urlLib.pathToFileURL(dir + pathLib.sep);
  } else {
    baseUrl = new URL(`${input}/`, KITS_ROOT_URL);
  }

  const pkgText = await readTextOptional(new URL('package.json', baseUrl));
  const skill = (await readTextOptional(new URL('SKILL.md', baseUrl))) || '';
  const pkg = /** @type {{ name?: string; version?: string }} */ (pkgText ? JSON.parse(pkgText) : { name: fallbackName });
  const exportsSet = await collectDtsExports(new URL('index.d.ts', baseUrl));
  const firstLine = skill.split('\n').find(l => l.trim() && !l.startsWith('#')) || '';
  return {
    name: pkg.name || fallbackName,
    version: pkg.version || '0.0.0',
    summary: firstLine.trim(),
    exports: [...exportsSet],
    skillLines: skill ? skill.split('\n').length : 0,
  };
}
