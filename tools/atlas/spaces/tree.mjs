// ANY TREE AS A SPACE (docs/ZUI-SPACES.md). A space gives its things as a plain tree, with a name, a kind
// and a size each, and this gives what
// tools/atlas/server.mjs asks of an index: chunks, places, search, content and connections. The layout and
// the cutting are the repository's own
// (tools/atlas/index.mjs), so what is learned in one space holds in all of them. MIT
import crypto from 'node:crypto';
import path from 'node:path';
import {
  ChunkMap, ROOT_ASPECT, ROOT_ID, bucketOverflow, canTurn, compareByName, cutSubtree, layViews,
    layoutSubtree, makeNode, rollup, searchIn,
} from '../index.mjs';
import { tokenizeLines } from '../tokens.mjs';
import { sheetOf } from '../kinds.mjs';
import { named } from '../../../ui/lib/command-graph/json.js';

/** @typedef {import('../index.mjs').TreeNode} TreeNode */
/** @typedef {import('../index.mjs').Index} Index */
/** @typedef {import('../index.mjs').State} State */
/** @typedef {import('../../../ui/lib/atlas/index.js').Links} Links */

const GROUND = '#a5a49c';

/**
 * A thing in a space. `like` is one of the space's kinds of thing (its color and sign); `kind` is the word
 * for what it is.
 * `size` counts in the space's own unit. `words`: it has something to read. `when`: from and to, in years,
 * 0 being 1 BC.
 * `planned`: its parts are laid by the same plan as those of its neighbours, and shown with it from the
 * first.
 * `aside`: it tells of what it is in, so its box is small and last, however long it is.
 * @typedef {{ id: string, name: string, kind: string, like?: string, color?: string, size?: number, note?:
 * string, ordered?: boolean, planned?: boolean,
 *   aside?: boolean, words?: boolean, when?: [number, number], main?: boolean, kids?: Thing[] }} Thing
 * @typedef {{ id: string, name: string, color: string, main?: boolean }} Like
 * @typedef {{ from: string, to: string, kind: string, n?: number }} Join
 * @typedef {{ title: string, note?: string, unit?: string, credit?: string, likes: Like[], things: Thing[],
 * ordered?: boolean, joins?: Join[],
 *   read?: (id: string) => { text: string, end?: string, path?: string } | null | Promise<{ text: string, end?: string, path?: string } |
 * null>, root?: string }} Spec
 */

/** @param {Spec} spec @returns {Index & { links: ReturnType<typeof joined> }} */
export function indexTree(spec) {
  const t0 = performance.now();
  /** @type {Map<string, TreeNode>} */ const nodes = new Map();
  const likeOf = new Map(spec.likes.map((q, i) => [q.id, { ...q, rank: i }]));
  const top = makeNode({ id: ROOT_ID, name: spec.title, kind: 'system', color: GROUND, note: spec.note || '',
    depth: 0, layered: false });
  top.rect = { x: 0, y: 0, w: 1, h: 1 / ROOT_ASPECT };
  top.ordered = !!spec.ordered;
  nodes.set(ROOT_ID, top);

  /** @param {Thing} t @param {TreeNode} up */
  const add = (t, up) => {
    if (nodes.has(t.id)) throw Error('two things have the id ' + t.id);
    const like = likeOf.get(t.like || ''),
      rev = crypto.createHash('sha1').update(t.id + '|' + t.name + '|' + t.size).digest('base64url')
      .slice(0, 10);
    const n = makeNode({
      id: t.id, name: t.name, kind: t.kind, color: t.color || (like ? like.color : up.color), note: t.note,
        parent: up, product: up.product || t.id,
      role: t.like || up.role, main: t.main ?? !!(like && like.main), rank: like ? like.rank : 99,
        planned: t.planned, aside: t.aside, depth: up.depth + 1,
      layered: false, size: t.size || 0, hasContent: t.words, when: t.when, fileRev: rev,
        relPath: t.words && t.id.startsWith('f:') ? t.id.slice(2) : '',
    });
    n.ordered = !!t.ordered;
    nodes.set(t.id, n);
    up.children.push(n);
    for (const k of t.kids || []) add(k, n);
  };
  for (const t of spec.things) add(t, top);

  const sort = (/** @type {TreeNode} */ n) => {
    if (n.planned) n.children.sort((a, b) =>
      Number(a.aside) - Number(b.aside) || a.rank - b.rank);
    else if (!n.ordered) n.children.sort((a, b) =>
      Number(a.aside) - Number(b.aside) || compareByName(a, b));
    n.children.forEach(sort);
  };
  sort(top);
  bucketOverflow(top, nodes);
  rollup(top);
  layoutSubtree(top);

  /** @type {State['chunkBufs']} */ const chunkBufs = new Map();
  /** @type {State['chunkParent']} */ const chunkParent = new Map();
  /** @type {State['chunkNodes']} */ const chunkNodes = new Map();
  const chunks = new ChunkMap(chunkBufs);
  const state = { nodes, chunks, chunkBufs, chunkParent, chunkNodes };
  cutSubtree(top, null, 0, state);
  layViews(top, spec.likes, state);

  const list = [...nodes.values()].filter(n => !n.isGroup);
  /** @type {Map<string, string>} */ const low = new Map();
  const pathOf = (/** @type {string} */ id) => {
    const n = nodes.get(id);
    /** @type {string[]} */ const way = [];
    for (let c = /** @type {string | null | undefined} */ (n && (n.ownChunkId || n.chunkId)); c; c = chunkParent.get(c)) way.unshift(c);
    return way.length ? way : null;
  };

  /** @param {string} id @param {number} [from] @returns {ReturnType<Index['readContent']>} */
  async function readContent(id, from = 0) {
    const n = nodes.get(id);
    if (!n || !n.hasContent || !spec.read) return null;
    const got = await spec.read(id);
    if (!got) return null;
    // (a space may say which file its text is: then there may be a kind that can tell what it says)
    const sheet = got.path && !from ? await sheetOf({ path: got.path, text: got.text }) : null;
    const t = tokenizeLines(got.text.split('\n'), got.end || 'md', from, 2000);
    return { id, rev: n.fileRev, type: 'text', lines: t.lines, from: t.from, total: t.total, spans: t.spans,
      classes: t.classes, ...(sheet ? { sheet } : {}) };
  }

  const root = path.resolve(spec.root || '.');
  return {
    root, realRoot: root, rootId: ROOT_ID, fromGit: false, nodes, chunks, chunkBufs, chunkParent, chunkNodes,
    fileNodes: new Map(), commandToId: new Map(), buildMs: performance.now() - t0,
    get rev() { return chunkBufs.get(ROOT_ID)?.rev || ''; },
    /** the kinds there are, for a page's key: how many things there are of each */
    likes: () => spec.likes.map(q => {
      const l = list.filter(n => n.role === q.id && !n.children.length);
      return { id: q.id, name: q.name, color: q.color, n: l.length,
        size: l.reduce((a, n) => a + n.size, 0) };
    }).filter(q => q.n),
    /** what the page may say of the space: its unit, where it is from, and what it may be asked for */
    about: { title: spec.title, unit: spec.unit || '', credit: spec.credit || '', layers: [],
      turns: canTurn(top) },
    chunk: (/** @type {string} */ id) => chunks.get(id) || null,
    chunkBuf: (/** @type {string} */ id) => chunkBufs.get(id) || null,
    path: pathOf,
    search: (/** @type {string} */ q, limit = 30) =>
      searchIn(list, low, q, limit, id => pathOf(id) || [ROOT_ID]),
    updateFile: () => null,
    readContent,
    assetPath: () => null,
    picture: async () => null,
    resolveLiveId: (/** @type {unknown} */ ev) => named(ev) && typeof ev['id'] === 'string' ? ev['id'] : '',
    links: joined(nodes, spec.joins || []),
  };
}

/** the connections of a space, asked for as tools/atlas/links.mjs has those of a repository
 * @param {Map<string, TreeNode>} nodes @param {Join[]} joins */
function joined(nodes, joins) {
  const good = joins.filter(j => j.from !== j.to && nodes.has(j.from) && nodes.has(j.to)),
    rev = String(good.length);
  /** @type {Map<string, Join[]>} */ const at = new Map();
  for (const j of good) for (const id of [j.from, j.to]) {
    const l = at.get(id);
    if (l) l.push(j);
    else at.set(id, [j]);
  }
  /** @param {Iterable<Join, unknown, unknown>} list by columns, as they are sent @returns {Links} */
  const table = list => {
    const sorted = [...list].sort((a, b) => a.from < b.from ? -1 : a.from > b.from ? 1 : a.to < b.to ? -1
      : a.to > b.to ? 1 : 0);
    const ids = [...new Set(sorted.flatMap(j => [j.from, j.to]))],
      kinds = [...new Set(sorted.map(j => j.kind))], place = new Map(ids.map((id, i) => [id, i]));
    const at = (/** @type {string} */ id) => /** @type {number} */ (place.get(id));
    return {
      v: 1, rev, ids, kinds, from: sorted.map(j => at(j.from)), to: sorted.map(j => at(j.to)),
        n: sorted.map(j => j.n || 1),
      kind: sorted.map(j => kinds.indexOf(j.kind)),
    };
  };
  /** @param {string} id */
  const forNode = id => {
    const n = nodes.get(id);
    if (!n) return null;
    /** @type {Set<Join>} */ const found = new Set();
    /** @type {Set<string>} */ const inside = new Set(), todo = [n];
    for (let q = todo.pop(); q; q = todo.pop()) {
      inside.add(q.id);
      todo.push(...q.children);
    }
    for (const q of inside) for (const j of at.get(q) || []) if (!inside.has(j.from) ||
      !inside.has(j.to)) found.add(j);
    return table(found);
  };
  /** @param {string[]} [mods] */
  const between = mods => {
    const want = new Set(mods && mods.length ? mods : nodes.get(ROOT_ID)?.children.map(n => n.id));
    const holds = (/** @type {string} */ id) => { let n = nodes.get(id) ?? null;
      while (n && !want.has(n.id)) n = n.parent; return n ? n.id : ''; };
    /** @type {Map<string, Join>} */ const sum = new Map();
    for (const j of good) {
      const from = holds(j.from), to = holds(j.to), k = from + '|' + to + '|' + j.kind, was = sum.get(k);
      if (!from || !to || from === to) continue;
      if (was) was.n = (was.n || 1) + (j.n || 1);
      else sum.set(k, { from, to, kind: j.kind, n: j.n || 1 });
    }
    return table(sum.values());
  };
  return { rev, count: good.length, all: () => table(good), forNode, between,
    updateFile: () => ({ changed: false }) };
}
