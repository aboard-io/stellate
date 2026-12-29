// SPDX-License-Identifier: MIT
// Share the manual's parser, Marked (MIT, https://github.com/markedjs/marked).
// Its UMD build exposes CommonJS in Node and globalThis.marked in browsers.
import * as markedModule from '../../ui/vendor/marked.js';
import { createHelp, vouch } from '../command-kit/index.mjs';
import { isNode, readText, optionalAsset } from '../shared/assets.mjs';
import { KitError, KitTypeError } from '../shared/errors.mjs';
import { assertDenseArray, assertNonEmptyString, assertObject, readFields, readOptionalFields } from '../shared/validate.mjs';

/**
 * @typedef {import('../command-kit/index.js').Call} Call
 * @typedef {import('../command-kit/index.js').Found} Found
 * @typedef {import('../command-kit/index.js').HelpSource} HelpSource
 * @typedef {import('../command-kit/index.js').Hint} Hint
 * @typedef {import('./index.d.ts').DocHeading} DocHeading
 * @typedef {import('./index.d.ts').PlayableDocCell} PlayableDocCell
 * @typedef {import('./index.d.ts').ParsedPlayableDoc} ParsedPlayableDoc
 * @typedef {import('./index.d.ts').ParsePlayableDocOptions} ParsePlayableDocOptions
 * @typedef {import('./index.d.ts').ChapterMatch} ChapterMatch
 * @typedef {import('./index.d.ts').ContextualHelpOptions} ContextualHelpOptions
 * @typedef {import('./index.d.ts').ContextualHelp} ContextualHelp
 * @typedef {import('./index.d.ts').KitSummary} KitSummary
 */

/** @typedef {{ type: string; raw: string; text?: string; depth?: number; lang?: string }} MarkedToken */
/** @typedef {{ lexer(src: string): readonly MarkedToken[] }} MarkedApi */

/**
 * @param {unknown} value
 * @returns {value is MarkedApi}
 */
function isMarkedApi(value) {
  return typeof value === 'object' && value !== null && typeof Reflect.get(value, 'lexer') === 'function';
}

/** @returns {MarkedApi} */
function resolveMarked() {
  const fromDefault = Reflect.get(markedModule, 'default');
  if (isMarkedApi(fromDefault)) return fromDefault;
  if (isMarkedApi(markedModule)) return markedModule;
  const fromGlobal = Reflect.get(globalThis, 'marked');
  if (isMarkedApi(fromGlobal)) return fromGlobal;
  throw new KitError('IO_ERROR', 'marked', 'Marked markdown lexer failed to initialize.');
}

const marked = resolveMarked();
const KITS_ROOT_URL = new URL('../', import.meta.url);

/** @param {URL} url */
const readTextOptional = url => optionalAsset(url, readText, null);

/**
 * Validate a pre-parsed playable document object at the runtime boundary.
 * @param {unknown} value
 * @param {string} path
 * @returns {ParsedPlayableDoc}
 */
function parseDocInput(value, path) {
  const fields = readFields(value, path, 'ParsedPlayableDoc');
  const title = fields.get('title');
  const text = fields.get('text');
  const rawHeadings = fields.get('headings');
  const rawCells = fields.get('cells');
  if (typeof title !== 'string' || typeof text !== 'string' || !Array.isArray(rawHeadings) || !Array.isArray(rawCells)) {
    throw new KitTypeError('INVALID_TYPE', path, `${path} must be a ParsedPlayableDoc.`);
  }
  const rawId = fields.get('id');
  const id = typeof rawId === 'string' ? rawId : '';
  /** @type {DocHeading[]} */
  const headings = rawHeadings.map((h, hi) => {
    const hf = readFields(h, `${path}.headings[${hi}]`, 'Doc heading');
    const hText = hf.get('heading');
    const level = hf.get('level');
    const line = hf.get('line');
    return {
      level: typeof level === 'number' ? level : 1,
      heading: typeof hText === 'string' ? hText : '',
      line: typeof line === 'number' ? line : 1,
    };
  });
  /** @type {PlayableDocCell[]} */
  const cells = rawCells.map((c, ci) => {
    const cf = readFields(c, `${path}.cells[${ci}]`, 'Playable doc cell');
    const flagsRaw = cf.get('flags');
    const usesRaw = cf.get('uses');
    return {
      index: typeof cf.get('index') === 'number' ? Number(cf.get('index')) : ci,
      line: typeof cf.get('line') === 'number' ? Number(cf.get('line')) : 1,
      flags: Array.isArray(flagsRaw) ? flagsRaw.map(String) : [],
      code: typeof cf.get('code') === 'string' ? String(cf.get('code')) : '',
      uses: Array.isArray(usesRaw) ? usesRaw.map(String) : [],
      heading: typeof cf.get('heading') === 'string' ? String(cf.get('heading')) : '',
    };
  });
  return { id, title, headings, cells, text };
}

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
  const safeOpts = readOptionalFields(opts, 'opts', 'Parse options');
  const rawId = safeOpts.get('id');
  const rawTitle = safeOpts.get('title');
  if (rawId !== undefined && typeof rawId !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'opts.id', 'opts.id must be a string.');
  }
  if (rawTitle !== undefined && typeof rawTitle !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'opts.title', 'opts.title must be a string.');
  }
  /** @type {DocHeading[]} */
  const headings = [];
  /** @type {PlayableDocCell[]} */
  const cells = [];
  /** @type {Set<string>} */
  const imports = new Set();
  let title = typeof rawTitle === 'string' && rawTitle ? rawTitle : undefined;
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
  const id = typeof rawId === 'string' ? rawId : '';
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
  assertObject(opts, 'opts', 'Contextual help options');
  const graph = opts.graph;
  if (!graph || typeof graph !== 'object' || !graph.registry) {
    throw new KitTypeError('INVALID_TYPE', 'opts.graph', 'createContextualHelp requires a CommandKit engine or HelpSource { graph }.');
  }
  const rawDocs = opts.docs !== undefined ? assertDenseArray(opts.docs, 'opts.docs', 'Docs') : [];
  if (opts.locale !== undefined) {
    assertObject(opts.locale, 'opts.locale', 'Locale');
    if (typeof opts.locale.t !== 'function') {
      throw new KitTypeError('INVALID_TYPE', 'opts.locale.t', 'Locale must provide a t() function.');
    }
  }
  const locale = opts.locale;

  const chapters = rawDocs.map((input, i) => {
    const doc = typeof input === 'string'
      ? parsePlayableDoc(input, { id: `doc-${i}` })
      : parseDocInput(input, `opts.docs[${i}]`);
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
      import('node:path'),
      import('node:url'),
    ]);
    const dir = pathLib.resolve(input);
    fallbackName = pathLib.basename(dir);
    baseUrl = urlLib.pathToFileURL(dir + pathLib.sep);
  } else {
    baseUrl = new URL(`${input}/`, KITS_ROOT_URL);
  }

  const pkgText = await readTextOptional(new URL('package.json', baseUrl));
  const skill = (await readTextOptional(new URL('SKILL.md', baseUrl))) || '';
  /** @type {unknown} */
  const rawPkg = pkgText ? JSON.parse(pkgText) : null;
  const pkgFields = rawPkg ? readFields(rawPkg, 'package.json', 'Package manifest') : new Map();
  const pkgName = pkgFields.get('name');
  const pkgVersion = pkgFields.get('version');
  const exportsSet = await collectDtsExports(new URL('index.d.ts', baseUrl));
  const firstLine = skill.split('\n').find(l => l.trim() && !l.startsWith('#')) || '';
  return {
    name: typeof pkgName === 'string' && pkgName ? pkgName : fallbackName,
    version: typeof pkgVersion === 'string' && pkgVersion ? pkgVersion : '0.0.0',
    summary: firstLine.trim(),
    exports: [...exportsSet],
    skillLines: skill ? skill.split('\n').length : 0,
  };
}
