// WHAT CODE IS MADE OF: which parts are functions, classes, constants and lists, and which part is in which.
// TypeScript's own native parser reads the text. Where it is not installed, `parts` gives null and a file is
// cut line by line instead (scanSymbols, in index.mjs). MIT
import { API } from 'typescript/sync';
import * as ast from 'typescript/ast';
import { parseExtraNode } from './adapters.mjs';

const CODE = new Set(['js', 'mjs', 'cjs', 'jsx', 'ts', 'mts', 'cts', 'tsx']);
const K = ast.SyntaxKind;

/** Inside a function only a part this large is a part of its own: a one-line helper is a line */
const LEAST = 240;
/** A constant is worth a place of its own from this many letters */
const CONSTANT = 160;

/** `// ---- names on the canvas`: how a person divides a long file */
const BANNER = /^[ \t]*(?:\/\/|\/\*+)[ \t]*(?:[-=─*#]{3,})[ \t]*([^\n]*?)[ \t]*(?:[-=─*]{3,})?[ \t]*(?:\*\/)?[ \t]*$/gm;

/**
 * @typedef {{
 *   name: string, kind: string, start: number, end: number, line: number, endLine: number,
 *   exported: boolean, parts: Part[],
 * }} Part  start, end: letters. line: from 0. endLine: the line after the last
 */
/** the nodes that can be a part, or hold one, told from each other by their kind
 * @typedef {ast.FunctionDeclaration | ast.ClassDeclaration | ast.ClassExpression | ast.InterfaceDeclaration | ast.TypeAliasDeclaration |
 *   ast.EnumDeclaration | ast.MethodDeclaration | ast.AccessorDeclaration | ast.ConstructorDeclaration | ast.VariableDeclaration |
 *   ast.PropertyAssignment | ast.PropertyDeclaration | ast.BinaryExpression | ast.ObjectLiteralExpression | ast.CallExpression} Whole */

export const isCode = (/** @type {string} */ ext) => CODE.has(ext);

/** @type {API | undefined} */
let api;
/** @returns {API} the parser, started when it is first wanted */
const parser = () => (api ||= new API({ cwd: '/' }));
/** Ends the parser's process, for a program that has read all it wanted */
export function rest() {
  api?.close();
  api = undefined;
}

/** The tree of a text, for as long as `use` runs
 * @template T @param {string} text @param {string} ext @param {(tree: ast.SourceFile) => T} use @returns {T} */
export function withTree(text, ext, use) {
  const lease = parser().createSourceFile(`/text.${ext}`, text);
  try {
    return use(lease.sourceFile);
  } finally {
    lease.dispose?.();
  }
}

/** The first words of a banner: up to its first full stop, colon or bracket */
function sectionName(/** @type {string} */ words) {
  const short = (words.split(/[.:(]\s|[.:]$/)[0] ?? '').trim();
  const name = short.length > 60 ? short.slice(0, 57).replace(/\s+\S*$/, '') + '…' : short;
  return name.slice(0, 1).toUpperCase() + name.slice(1);
}

/** What is inside brackets and casts that say nothing about it */
function bare(/** @type {ast.Node | undefined} */ node) {
  let n = node;
  while (n && (ast.isParenthesizedExpression(n) || ast.isAsExpression(n))) n = n.expression;
  return n;
}
/** @param {ast.Node | undefined} n @returns {n is ast.ArrowFunction | ast.FunctionExpression} */
const isFunction = n => !!n && (n.kind === K.ArrowFunction || n.kind === K.FunctionExpression);

/** What a text is made of, in its own order. null: it could not be read
 * @param {string} text @param {string} ext @returns {Part[] | null} */
export function parts(text, ext) {
  if (!CODE.has(ext)) return null;
  const starts = [0];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) starts.push(i + 1);
  const lineOf = (/** @type {number} */ at) => {
    let low = 0, high = starts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if ((starts[mid] ?? 0) <= at) low = mid;
      else high = mid - 1;
    }
    return low;
  };
  const skip = (/** @type {number} */ at) => ast.skipTrivia(text, at);
  const nameOf = (/** @type {ast.Node | undefined} */ n) => (n ? text.slice(skip(n.pos), n.end).replace(/^['"`]|['"`]$/g, '').slice(0, 72) : '');

  /** @returns {Part} */
  const part = (/** @type {string} */ name, /** @type {string} */ kind, /** @type {ast.Node} */ node) => {
    const start = skip(node.pos), end = Math.max(start, node.end);
    return { name, kind, start, end, line: lineOf(start), endLine: lineOf(Math.max(start, end - 1)) + 1, exported: false, parts: [] };
  };

  /** @param {ast.Node} n @returns {n is Whole} */
  const isWhole = n => n.kind === K.FunctionDeclaration || n.kind === K.ClassDeclaration || n.kind === K.ClassExpression
    || n.kind === K.InterfaceDeclaration || n.kind === K.TypeAliasDeclaration || n.kind === K.EnumDeclaration
    || n.kind === K.MethodDeclaration || n.kind === K.GetAccessor || n.kind === K.SetAccessor
    || n.kind === K.Constructor || n.kind === K.VariableDeclaration
    || n.kind === K.PropertyAssignment || n.kind === K.PropertyDeclaration
    || n.kind === K.BinaryExpression || n.kind === K.ObjectLiteralExpression || n.kind === K.CallExpression;

  /** @type {(n: ast.Node, into: Part[], top: boolean) => void} */
  const walk = (n, into, top) => {
    if (!isWhole(n)) {
      within(n, into, top);
      return;
    }
    const node = n;
    /** a named thing: a part of its own if it is large enough, and what is in it is in it */
    const take = (/** @type {string} */ name, /** @type {string} */ kind, /** @type {ast.Node} */ whole, /** @type {ast.Node | null | undefined} */ inside) => {
      const p = part(name, kind, whole);
      if (!name || (!top && p.end - p.start < LEAST)) {
        if (inside) within(inside, into, false);
        return;
      }
      into.push(p);
      if (inside) within(inside, p.parts, kind === 'class' || (top && kind === 'object'));
    };
    switch (node.kind) {
      case K.FunctionDeclaration:
        return take(nameOf(node.name) || 'default', 'function', node, node.body);
      case K.ClassDeclaration:
      case K.ClassExpression:
        return take(nameOf(node.name) || 'class', 'class', node, node);
      case K.InterfaceDeclaration:
      case K.TypeAliasDeclaration:
      case K.EnumDeclaration:
        return take(nameOf(node.name), 'type', node, null);
      case K.MethodDeclaration:
      case K.GetAccessor:
      case K.SetAccessor:
        return take(nameOf(node.name), 'method', node, node.body);
      case K.Constructor:
        return take('constructor', 'method', node, node.body);
      case K.VariableDeclaration: {
        const value = bare(node.initializer);
        if (isFunction(value)) return take(nameOf(node.name), 'function', node, value.body);
        const call = value && ast.isCallExpression(value) && isFunction(bare(value.expression));
        if (call) return take(nameOf(node.name), 'function', node, value);
        if (value && node.name?.kind === K.Identifier && node.end - skip(node.pos) >= CONSTANT) {
          const list = value.kind === K.ArrayLiteralExpression, object = value.kind === K.ObjectLiteralExpression;
          return take(nameOf(node.name), list ? 'list' : object ? 'object' : 'const', node, value);
        }
        break;
      }
      case K.PropertyAssignment:
      case K.PropertyDeclaration: {
        const value = bare(node.initializer);
        if (isFunction(value)) return take(nameOf(node.name), 'method', node, value.body);
        break;
      }
      case K.BinaryExpression: {
        const value = bare(node.right);
        if (node.operatorToken?.kind === K.EqualsToken && isFunction(value)) {
          return take(nameOf(node.left), 'function', node, value.body);
        }
        break;
      }
      case K.ObjectLiteralExpression: {
        if (parseExtraNode(node, { K, nameOf, part, within, into })) return;
        break;
      }
      case K.CallExpression: {
        // (a call that begins with a name, and has a function or an object, is called by that name:
        // e.g. `test('it loops', …)` is a test; adapters may recognize domain-specific calls)
        if (parseExtraNode(node, { K, nameOf, part, within, into })) return;
        const [first, ...others] = node.arguments || [];
        const named = first && (first.kind === K.StringLiteral || first.kind === K.NoSubstitutionTemplateLiteral);
        if (!named || !others.length) break;
        const what = nameOf(node.expression).split('.').pop() || '';
        const last = bare(others[others.length - 1]);
        if (isFunction(last) || last?.kind === K.ObjectLiteralExpression) {
          return take(nameOf(first), /^(test|it|describe)$/.test(what) ? 'test' : 'call', node, last);
        }
        break;
      }
    }
    within(node, into, top);
  };
  const within = (/** @type {ast.Node} */ node, /** @type {Part[]} */ into, /** @type {boolean} */ top) => {
    // (a whole file is often one function that is called at once: what is in that is still the top)
    const once = top && ast.isCallExpression(node) && isFunction(bare(node.expression));
    node.forEachChild(c => {
      const f = bare(c);
      if (once && isFunction(f)) within(f.body, into, true);
      else walk(c, into, top && f?.kind !== K.Block && !isFunction(f));
    });
  };

  /** @type {Part[]} */
  const out = [];
  try {
    withTree(text, ext, tree => within(tree, out, true));
  } catch {
    return null;
  }
  return sections(text, out, lineOf);
}

/** Puts what is after each banner in a section of its name, at every level
 * @param {string} text @param {Part[]} all @param {(at: number) => number} lineOf @returns {Part[]} */
function sections(text, all, lineOf) {
  /** @type {{ name: string, at: number }[]} */
  const banners = [];
  for (const m of text.matchAll(BANNER)) {
    const name = sectionName(m[1] ?? '');
    if (name) banners.push({ name, at: m.index });
  }
  if (!banners.length) return all;
  /** @type {(list: Part[], from: number, to: number) => Part[]} */
  const group = (list, from, to) => {
    const inside = (/** @type {number} */ at) => list.some(p => at > p.start && at < p.end);
    const mine = banners.filter(b => b.at >= from && b.at < to && !inside(b.at));
    for (const p of list) if (p.parts.length) p.parts = group(p.parts, p.start, p.end);
    const first = mine[0];
    if (!first || mine.length < 2) return list;
    /** @type {Part[]} */
    const out = list.filter(p => p.start < first.at);
    mine.forEach((b, i) => {
      const end = mine[i + 1]?.at ?? to;
      const held = list.filter(p => p.start >= b.at && p.start < end);
      const start = b.at + text.slice(b.at).search(/\S/);
      if (held.length) {
        out.push({ name: b.name, kind: 'section', start, end, line: lineOf(start), endLine: lineOf(end - 1) + 1, exported: false, parts: held });
      }
    });
    return out;
  };
  return group(all, 0, text.length);
}
