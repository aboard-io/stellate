// Static site exporter for the system atlas: writes chunks, tokenized content,
// image assets, manifest.json, and a single compact search.json so ui/lib/atlas/source-http.js
// can browse and search the entire repository with no server.
// Usage: node tools/atlas/export.mjs <out-dir> [--root <repo-dir>]
// MIT
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex, safeId } from './index.mjs';
import { buildLinks } from './links.mjs';
import { readFileTimestamps } from './scope.mjs';
import { tokenizeLines } from './tokens.mjs';

/** @typedef {import('./index.mjs').Index} Index */
/** @typedef {import('./index.mjs').TreeNode} TreeNode */

const PAGE_LINES = 2000;

/** @param {string} id */
function derivedName(id) {
  if (id.startsWith('f:')) {
    const p = id.slice(2);
    const i = p.lastIndexOf('/');
    return i < 0 ? p : p.slice(i + 1);
  }
  if (id.startsWith('d:')) {
    const p = id.slice(2);
    const i = p.lastIndexOf('/');
    return i < 0 ? p : p.slice(i + 1);
  }
  if (id.startsWith('s:')) {
    const hash = id.indexOf('#');
    if (hash >= 0) {
      const sym = id.slice(hash + 1);
      const tilde = sym.lastIndexOf('~');
      return tilde > 0 && /^\d+$/.test(sym.slice(tilde + 1)) ? sym.slice(0, tilde) : sym;
    }
  }
  return '';
}

/** Run async work over `items` with bounded concurrency so large exports stay fast without FD exhaustion.
 * @template T @param {readonly T[]} items @param {number} concurrency @param {(item: T, i: number) => Promise<void>} fn */
async function pool(items, concurrency, fn) {
  let next = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      await fn(/** @type {T} */ (items[i]), i);
    }
  });
  await Promise.all(workers);
}

/**
 * Export the atlas index to `outDir` as static JSON and asset files.
 * @param {{ outDir: string, root?: string | undefined, index?: Index, links?: ReturnType<typeof buildLinks>, concurrency?: number }} opts
 */
export async function exportStatic(opts) {
  const t0 = performance.now();
  const outDir = path.resolve(opts.outDir);
  const index = opts.index || buildIndex(opts.root);
  const conc = opts.concurrency || 32;

  const chunksDir = path.join(outDir, 'chunks');
  const contentDir = path.join(outDir, 'content');
  const assetsDir = path.join(outDir, 'assets');
  await fsp.mkdir(chunksDir, { recursive: true });
  await fsp.mkdir(contentDir, { recursive: true });
  await fsp.mkdir(assetsDir, { recursive: true });

  // 1. Write all chunks directly from their pre-serialized buffers.
  const chunkIds = [...index.chunks.keys()];
  /** @type {Map<string, number>} */ const chunkIndex = new Map();
  chunkIds.forEach((id, i) => chunkIndex.set(id, i));

  await pool(chunkIds, conc, async id => {
    const entry = index.chunkBuf(id);
    if (!entry) return;
    // (what is in a JSON file is made on a server alone. In an export it opens as text, so its parts are not promised)
    const c = index.chunk(id), lazy = c ? c.ids.map((k, i) => ((c.more[i] ?? 0) & 1) && !index.chunks.has(k)) : [];
    const raw = c && lazy.some(Boolean) ? JSON.stringify({ ...c, more: c.more.map((m, i) => lazy[i] ? m & ~1 : m) }) : entry.raw;
    await fsp.writeFile(path.join(chunksDir, safeId(id) + '.json'), raw);
  });

  // 2. Write file content pages (images copied to assets/; text tokenized in 2000-line pages).
  // Symbols share their parent file's content pages via line ranges in search.json to avoid duplicating text.
  const files = [...index.fileNodes.values()].filter(n => n.hasContent);
  /** the parts of each file that have lines of their own @type {Map<string, TreeNode[]>} */
  const partsIn = new Map();
  for (const n of index.nodes.values()) if (n.relPath && n.endLine > n.startLine && !n.isGroup) {
    const l = partsIn.get(n.relPath);
    if (l) l.push(n);
    else partsIn.set(n.relPath, [n]);
  }
  /** @type {Map<string, [number, number]>} */
  const laidRange = new Map();
  let contentFiles = 0;
  let assetFiles = 0;
  /** where each picture is, by what it is of @type {Record<string, string>} */ const pics = {};

  await pool(files, conc, async node => {
    const key = safeId(node.id);
    if (node.pic && node.kind !== 'image') { // (its picture goes along; the sound itself only when it is small)
      const q = await index.picture(node.id), asset = index.assetPath(node.id);
      /** @type {string | undefined} */ let file;
      if (asset && node.size <= 4096) { file = `assets/${key}.${asset.ext}`; await fsp.copyFile(asset.abs, path.join(outDir, file)); ++assetFiles; }
      if (q) { await fsp.writeFile(path.join(assetsDir, key + '.p.svg'), q.svg); pics[node.id] = `assets/${key}.p.svg`; ++assetFiles; }
      await fsp.writeFile(path.join(contentDir, key + '.0.json'), JSON.stringify(q ? { id: node.id, rev: node.fileRev, type: q.sort === 'audio' ? 'audio' : 'image', url: pics[node.id], file, note: q.note } : { id: node.id, rev: node.fileRev, type: 'none', url: file }));
      ++contentFiles;
      return;
    }
    if (node.kind === 'image') {
      const asset = index.assetPath(node.id);
      if (!asset) return;
      const assetName = `${key}.${asset.ext}`;
      await fsp.copyFile(asset.abs, path.join(assetsDir, assetName));
      ++assetFiles;
      pics[node.id] = 'assets/' + assetName;
      const meta = await index.readContent(node.id, 0);
      if (!meta) return;
      meta.url = 'assets/' + assetName;
      await fsp.writeFile(path.join(contentDir, key + '.0.json'), JSON.stringify(meta));
      ++contentFiles;
      return;
    }

    const abs = path.join(index.root, node.relPath);
    /** @type {string} */ let text;
    try { text = await fsp.readFile(abs, 'utf8'); } catch { return; }
    // (laid out for reading, as the server gives it. Its parts are then other lines than in the file)
    const easy = index.layOut?.(node, text), laid = easy && easy.laid;
    if (easy) for (const s of partsIn.get(node.relPath) || []) {
      const at = easy.regionOf(s);
      if (at) laidRange.set(s.id, at);
    }
    const allLines = laid ? laid.lines : text.split('\n');
    const ext = path.extname(node.relPath).slice(1).toLowerCase();
    const pages = Math.max(1, Math.ceil(allLines.length / PAGE_LINES));
    for (let p = 0; p < pages; ++p) {
      const from = p * PAGE_LINES;
      const tok = tokenizeLines(allLines, ext, from, PAGE_LINES);
      const payload = {
        id: node.id,
        rev: node.fileRev,
        type: 'text',
        lines: tok.lines,
        from: tok.from,
        total: tok.total,
        spans: tok.spans,
        classes: tok.classes,
        ...(laid ? { nums: laid.from.slice(tok.from, tok.from + tok.lines.length) } : {}),
        ...(laid && laid.data && !p ? { data: laid.data } : {}),
      };
      await fsp.writeFile(path.join(contentDir, `${key}.${p}.json`), JSON.stringify(payload));
      ++contentFiles;
    }
  });

  // 3. Build one compact search + path + scope + symbol-range index.
  const up = chunkIds.map(id => {
    const p = index.chunkParent.get(id);
    return p ? (chunkIndex.get(p) ?? -1) : -1;
  });
  /** @type {string[]} */ const kinds = [];
  /** @type {Map<string, number>} */ const kindMap = new Map();
  /** @type {string[]} */ const ids = [];
  /** @type {string[]} */ const names = [];
  /** @type {number[]} */ const kind = [];
  /** @type {number[]} */ const chunk = [];
  /** @type {number[]} */ const parent = [];
  /** @type {number[]} */ const age = [];
  /** @type {number[]} */ const churn = [];
  /** @type {number[]} */ const tests = [];
  /** @type {number[]} */ const ts = [];
  /** flat triples [itemIdx, startLine, endLine] for symbols @type {number[]} */ const ranges = [];

  const tsMap = readFileTimestamps(index);
  /** @type {TreeNode[]} */ const itemList = [];
  /** @type {Map<string, number>} */ const itemIndexById = new Map();

  for (const n of index.nodes.values()) {
    if (n.isGroup) continue;
    const itemIdx = ids.length;
    itemIndexById.set(n.id, itemIdx);
    itemList.push(n);
    ids.push(n.id);
    const derived = derivedName(n.id);
    names.push(derived === n.name ? '' : n.name);
    let ki = kindMap.get(n.kind);
    if (ki === undefined) { ki = kinds.length; kinds.push(n.kind); kindMap.set(n.kind, ki); }
    kind.push(ki);
    const ci = chunkIndex.get(n.ownChunkId || n.chunkId) ?? 0;
    chunk.push(ci);
    age.push(Math.round((n.age || 0) * 100));
    churn.push(Math.round((n.churn || 0) * 100));
    tests.push(Math.round((n.tests || 0) * 100));
    const fileTsMs = n.relPath ? (tsMap.get(n.relPath) || 0) : 0;
    ts.push(fileTsMs ? Math.floor(fileTsMs / 1000) : 0);
    if (n.endLine > n.startLine) {
      ranges.push(itemIdx, ...(laidRange.get(n.id) || [n.startLine, n.endLine]));
    }
  }

  // Record nearest non-group parent item index for static scope `within` and `under` counts.
  for (const item of itemList) {
    let p = item.parent;
    while (p && p.isGroup) p = p.parent;
    parent.push(p ? itemIndexById.get(p.id) ?? -1 : -1);
  }

  const searchJson = JSON.stringify({
    v: 1,
    root: index.rootId,
    chunks: chunkIds,
    up,
    kinds,
    ids,
    names,
    kind,
    chunk,
    parent,
    layers: { age, churn, tests },
    ts,
    ranges,
  });
  await fsp.writeFile(path.join(outDir, 'search.json'), searchJson);

  // 4. Write links.json (full graph) and links-between.json (module-level summary).
  const linksIndex = opts.links || buildLinks(index);
  const linksAllJson = JSON.stringify(linksIndex.all());
  const linksBetweenJson = JSON.stringify(linksIndex.between());
  await Promise.all([
    fsp.writeFile(path.join(outDir, 'links.json'), linksAllJson),
    fsp.writeFile(path.join(outDir, 'links-between.json'), linksBetweenJson),
  ]);

  // 5. Write manifest.json so source-http.js auto-detects static mode.
  const manifest = {
    v: 1,
    mode: 'static',
    root: index.rootId,
    rev: index.rev,
    chunks: chunkIds.length,
    nodes: index.nodes.size,
    pics,
    links: true,
  };
  await fsp.writeFile(path.join(outDir, 'manifest.json'), JSON.stringify(manifest));

  return {
    outDir,
    chunks: chunkIds.length,
    nodes: index.nodes.size,
    contentFiles,
    assetFiles,
    searchBytes: Buffer.byteLength(searchJson, 'utf8'),
    linksBytes: Buffer.byteLength(linksAllJson, 'utf8'),
    linksBetweenBytes: Buffer.byteLength(linksBetweenJson, 'utf8'),
    ms: performance.now() - t0,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let outDir = '';
  /** @type {string | undefined} */ let root;
  for (let i = 0; i < args.length; ++i) {
    const arg = args[i] ?? '';
    if (arg === '--root' && args[i + 1]) root = args[++i];
    else if (arg.startsWith('--root=')) root = arg.slice(7);
    else if (!outDir && !arg.startsWith('-')) outDir = arg;
  }
  if (!outDir) {
    console.error('usage: node tools/atlas/export.mjs <dir> [--root <repo>]');
    process.exit(1);
  }
  const res = await exportStatic({ outDir, root });
  console.log(`atlas export: ${res.chunks} chunks, ${res.contentFiles} content, ${res.assetFiles} assets, search ${(res.searchBytes / 1024).toFixed(1)} KB in ${res.ms.toFixed(0)} ms -> ${res.outDir}`);
}
