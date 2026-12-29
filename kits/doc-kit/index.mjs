// SPDX-License-Identifier: MIT
// Share the manual's parser, Marked (MIT, https://github.com/markedjs/marked).
// Its UMD build exposes CommonJS in Node and globalThis.marked in browsers.
import * as markedModule from '../../ui/vendor/marked.js';
import { createHelp, vouch } from '../command-kit/index.mjs';
import { isNode, readText, optionalAsset } from '../shared/assets.mjs';

const marked = markedModule.default ?? globalThis.marked;
const NODE_PATH = 'node:path';
const NODE_URL = 'node:url';
const KITS_ROOT_URL = new URL('../', import.meta.url);

const readTextOptional = url => optionalAsset(url, readText);

/** Collect exported symbol names recursively across a Kit's local relative `.d.ts` barrels. */
async function collectDtsExports(entryUrl, visited = new Set(), out = new Set()) {
  const key = entryUrl.href;
  if (visited.has(key)) return out;
  visited.add(key);
  const source = await readTextOptional(entryUrl);
  if (!source) return out;
  // Re-export specifiers can carry their own TSDoc, including commas and
  // example exports. Only count the actual names in the declaration file.
  const text = source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, '');
  for (const m of text.matchAll(/export\s+(?:declare\s+)?(?:function|const|class|interface|type)\s+(\w+)/g)) {
    out.add(m[1]);
  }
  for (const m of text.matchAll(/export\s+(?:type\s+)?\{([^}]+)\}(?:\s+from\s+['"]([^'"]+)['"])?/g)) {
    for (const part of m[1].split(',')) {
      const clean = part.trim().replace(/^type\s+/, '');
      if (!clean) continue;
      const asMatch = clean.split(/\s+as\s+/);
      out.add((asMatch[1] || asMatch[0]).trim());
    }
  }
  for (const m of text.matchAll(/export\s+\*\s+from\s+['"](\.[^'"]+)['"]/g)) {
    const spec = m[1];
    // Only recurse into local siblings inside the same Kit directory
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
 */
export function parsePlayableDoc(markdown, opts = {}) {
  const text = String(markdown ?? '');
  const headings = [];
  const cells = [];
  const imports = new Set();
  let title = opts.title;
  let heading = '';
  let line = 1;

  for (const token of marked.lexer(text)) {
    const start = line;
    line += token.raw.split('\n').length - 1;
    if (token.type === 'heading') {
      heading = token.text;
      if (token.depth === 1 && !title) title = heading;
      headings.push({ level: token.depth, heading, line: start });
      continue;
    }
    if (token.type !== 'code' || !token.lang) continue;
    const [language, ...flags] = token.lang.trim().split(/\s+/);
    if (language.toLowerCase() !== 'spl') continue;

    // Markdown permits an unfinished fence at EOF. Never offer it for playback.
    const fence = token.raw.trimStart().match(/^[`~]+/)?.[0];
    if (!fence || !new RegExp(`\\n {0,3}${fence[0]}{${fence.length},}\\s*$`).test(token.raw)) continue;
    for (const match of token.text.matchAll(/^\s*use\s+"([^"]+)"/gim)) imports.add(match[1]);
    cells.push({ index: cells.length, line: start, flags, code: token.text, uses: [...imports], heading });
  }
  return { id: opts.id || '', title: title || opts.id || 'Untitled', headings, cells, text };
}

function normalize(text) {
  return String(text ?? '').normalize('NFKC').toLowerCase();
}

/**
 * Create a contextual help engine combining CommandKit's createHelp() with searchable Markdown docs.
 * Answers `helpFor(commandId, args)` with live `can`, `why`, `way`, `next`, and related doc chapters.
 */
export function createContextualHelp({ graph, docs = [], locale } = {}) {
  if (!graph || !graph.registry) {
    throw new TypeError('createContextualHelp requires a CommandKit engine or HelpSource { graph }');
  }
  const chapters = docs.map((input, i) => {
    const doc = typeof input === 'string' ? parsePlayableDoc(input, { id: `doc-${i}` }) : input;
    const headings = doc.headings.map(h => h.heading).join(' ');
    return { doc, searchText: normalize(`${doc.title} ${headings} ${doc.text}`) };
  });
  const help = createHelp(graph);

  const relatedDocs = query => {
    const terms = new Set(normalize(query).match(/[\p{L}\p{M}\p{N}]+/gu));
    if (!terms.size) return [];
    const matches = [];
    for (const { doc, searchText } of chapters) {
      let score = 0;
      for (const term of terms) if (searchText.includes(term)) score++;
      if (score) matches.push({
        id: doc.id, title: doc.title, headings: doc.headings.slice(0, 5), cells: doc.cells.length, score,
      });
    }
    return matches.sort((a, b) => b.score - a.score).slice(0, 5);
  };

  return {
    helpFor(commandId, args = {}) {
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
        exists: !!entry,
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
      const commands = help.find(String(query || ''));
      const chapters = relatedDocs(query);
      return { query: String(query || ''), commands, chapters };
    },
    next: () => help.next(),
    close: () => help.close(),
    vouch,
  };
}

/**
 * Generate a compact LLM summary object from a Kit ID (`'room-kit'`) or directory path (Node).
 * Recursively resolves local relative `export * from './...'` barrels in `index.d.ts`.
 */
export async function generateKitSummary(kitIdOrDir) {
  const input = String(kitIdOrDir || '').replace(/\/+$/, '');
  let baseUrl;
  let fallbackName = input;
  if (/^[a-z0-9-]+$/.test(input)) {
    baseUrl = new URL(`${input}/`, KITS_ROOT_URL);
  } else if (isNode) {
    const [path, urlLib] = await Promise.all([import(NODE_PATH), import(NODE_URL)]);
    const dir = path.resolve(input);
    fallbackName = path.basename(dir);
    baseUrl = urlLib.pathToFileURL(dir + path.sep);
  } else {
    baseUrl = new URL(`${input}/`, KITS_ROOT_URL);
  }

  const pkgText = await readTextOptional(new URL('package.json', baseUrl));
  const skill = (await readTextOptional(new URL('SKILL.md', baseUrl))) || '';
  const pkg = pkgText ? JSON.parse(pkgText) : { name: fallbackName };
  const exportsSet = await collectDtsExports(new URL('index.d.ts', baseUrl));
  const firstLine = skill.split('\n').find(l => l.trim() && !l.startsWith('#')) || '';
  return {
    name: pkg.name,
    version: pkg.version || '0.0.0',
    summary: firstLine.trim(),
    exports: [...exportsSet],
    skillLines: skill ? skill.split('\n').length : 0,
  };
}
