// Stellate 88 DocKit — Layer 3 (MIT)
// Living documentation & contextual help: combines CommandKit createHelp (why/way/next/vouch),
// playable Markdown + SPL cell parsing (ui/docs/documents.md), and universal Kit summary generation.
// Zero static node:* imports; works natively in both browsers and Node.
import { createHelp, vouch } from '../command-kit/index.mjs';

const IS_NODE = typeof process !== 'undefined' && !!process.versions?.node;
const NODE_FS = 'node:fs';
const NODE_PATH = 'node:path';
const NODE_URL = 'node:url';
const KITS_ROOT_URL = new URL('../', import.meta.url);

async function readTextOptional(url) {
  try {
    if (IS_NODE) {
      const fs = await import(NODE_FS);
      return fs.existsSync(url) ? fs.readFileSync(url, 'utf8') : null;
    }
    const res = await fetch(url);
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

/** Collect exported symbol names recursively across a Kit's local relative `.d.ts` barrels. */
async function collectDtsExports(entryUrl, visited = new Set(), out = new Set()) {
  const key = entryUrl.href;
  if (visited.has(key)) return out;
  visited.add(key);
  const text = await readTextOptional(entryUrl);
  if (!text) return out;
  for (const m of text.matchAll(/export\s+(?:declare\s+)?(?:function|const|class|interface|type)\s+(\w+)/g)) {
    out.add(m[1]);
  }
  for (const m of text.matchAll(/export\s+\{([^}]+)\}(?:\s+from\s+['"]([^'"]+)['"])?/g)) {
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
    if (spec.startsWith('./')) {
      const targetUrl = new URL(spec, entryUrl);
      await collectDtsExports(targetUrl, visited, out);
    }
  }
  return out;
}

/**
 * Parse a playable Markdown document into sections and fenced SPL cells (` ```spl [flags] `).
 * Tracks `use "..."` imports declared in preceding cells so cells can be executed independently.
 */
export function parsePlayableDoc(markdown, opts = {}) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  let title = opts.title || '';
  /** @type {Array<{ level: number, heading: string, line: number }>} */
  const headings = [];
  /** @type {Array<{ index: number, line: number, flags: string[], code: string, uses: string[], heading: string }>} */
  const cells = [];
  /** @type {string[]} */
  const seenUses = [];
  let currentHeading = '';
  let inFence = false;
  let fenceFlags = [];
  let fenceStart = 0;
  let fenceLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!inFence) {
      const hm = /^(#{1,6})\s+(.+)$/.exec(line);
      if (hm) {
        const level = hm[1].length;
        const heading = hm[2].trim();
        if (level === 1 && !title) title = heading;
        currentHeading = heading;
        headings.push({ level, heading, line: i + 1 });
        continue;
      }
      const fm = /^```spl(?:\s+(.*))?\s*$/i.exec(line);
      if (fm) {
        inFence = true;
        fenceFlags = fm[1] ? fm[1].trim().split(/\s+/).filter(Boolean) : [];
        fenceStart = i + 1;
        fenceLines = [];
      }
    } else if (/^```\s*$/.test(line)) {
      const code = fenceLines.join('\n');
      for (const um of code.matchAll(/^\s*use\s+"([^"]+)"/gm)) {
        if (!seenUses.includes(um[1])) seenUses.push(um[1]);
      }
      cells.push({
        index: cells.length,
        line: fenceStart,
        flags: fenceFlags,
        code,
        uses: [...seenUses],
        heading: currentHeading,
      });
      inFence = false;
      fenceFlags = [];
      fenceLines = [];
    } else {
      fenceLines.push(line);
    }
  }
  return {
    id: opts.id || '',
    title: title || opts.id || 'Untitled',
    headings,
    cells,
    text: String(markdown || ''),
  };
}

/**
 * Create a contextual help engine combining CommandKit's createHelp() with searchable Markdown docs.
 * Answers `helpFor(commandId, args)` with live `can`, `why`, `way`, `next`, and related doc chapters.
 */
export function createContextualHelp({ graph, docs = [], locale } = {}) {
  if (!graph || !graph.registry) {
    throw new TypeError('createContextualHelp requires a CommandKit engine or HelpSource { graph }');
  }
  const help = createHelp(graph);
  const parsedDocs = docs.map((d, i) => (typeof d === 'string' ? parsePlayableDoc(d, { id: `doc-${i}` }) : d));

  const relatedDocs = query => {
    const terms = String(query || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3);
    if (!terms.length) return [];
    return parsedDocs
      .map(d => {
        const hay = (d.title + ' ' + d.headings.map(h => h.heading).join(' ') + ' ' + d.text).toLowerCase();
        const score = terms.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0);
        return { id: d.id, title: d.title, headings: d.headings.slice(0, 5), cells: d.cells.length, score };
      })
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  };

  return {
    helpFor(commandId, args = {}) {
      const entry = graph.registry.commands.get(commandId);
      const can = graph.can ? graph.can(commandId, args) : true;
      const enabled = can === true;
      const why = enabled ? '' : String(can);
      const way = enabled ? [] : (help.way ? help.way(commandId, args) : null);
      const next = help.next ? help.next() : [];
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
      const commands = help.find ? help.find(String(query || '')) : [];
      const chapters = relatedDocs(query);
      return { query: String(query || ''), commands, chapters };
    },
    next: () => (help.next ? help.next() : []),
    vouch: (...args) => vouch(...args),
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
  } else if (IS_NODE) {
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
