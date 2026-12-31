// SPDX-License-Identifier: MIT
// ESTree from the Oxc parser shipped with Vite. Only follow values that reach display positions.
import { parseSync } from 'rolldown/utils';
import fs from 'node:fs';
import path from 'node:path';

const excluded = /^(?:video|vse88|atlas|vendor\/|lib\/(?:atlas|excalibur|rapier|glitch|l10n|command-graph)\/|spl\/|os\/|library-kinds\/|room\/hud\/demo\.(?:html|js)$|table\/things\.js$|sticky-data\.js$|house-ear\.js$|synthbook\/(?:record|ear)\.js$|later-index\.js$|s88engine\.js|s88fit(?:-drums)?\.js)/;
const kit = /^kit\/(?!plain\.js$|spl-builder\.js$|controls\.js$|cube\.js$|fx-measure\.js$|model-pictures\.js$)/;
const builderUI = 'kit/spl-builder.js';
const builderSDK = 'kits/spl-kit/builder.mjs';
const builderMain = 'apps/app-builder/main.mjs';
const developerDemos = new Set([
  'lib/index.html',
  'lib/audio-visuals/demo.html',
  'lib/music/demo.html',
  'lib/ops/demo.html',
  'lib/plain/demo.html',
  'lib/surface/demo.html',
]);

/** @param {string} file Relative to ui/. */
export function scannedUiFile(file) {
  return /\.(?:m?js|html)$/.test(file) && !excluded.test(file) && !kit.test(file) && !developerDemos.has(file);
}

const attr = /^(aria-(label|description|valuetext)|ariaLabel|placeholder|title|alt|innerText|textContent)$/;
const copy = /^(label|tip|tooltip|head|about|caption|recap|feel|rhythm|ask|say|says|words|desc|text)$/;
const first = /^(say|toast|alert|confirm|prompt|createTextNode|fillText|strokeText|button|btn)$/;
const controls = /^(K|pick|num|toggle|field|select|big|reading|action|lamp|notesRow|mod|busEditor)$/;
/** @type {Record<string, string[]>} */
const local = {
  'room-decks.js': ['eq'],
  'room-face.js': ['b', 'one', 'E'],
  'room-neuron.js': ['b', 'add', 'q', 'E'],
  'room-learn.js': ['B'],
  'room-harmony.js': ['view'],
  'room-recording.js': ['text', 'list'],
  'daw-notes.js': ['it'],
  'daw-rows.js': ['name', 'f'],
  'daw.js': ['env', 'pickOne']
};
const screen = /^(?:room|surface|daw|finder|library-view)/;
// In these files every text that looks like words is reported, wherever it stands. Text that is not for reading, or is
// kept in the song, is listed in tools/l10n-data.txt.
const strict = /^(?:(?:room-|surface|daw|finder|library-view|browse|home|rooms|audition).*|kit\/(?:plain|controls))\.js$/;
const wordy = /^\d+ [a-z]{2}|(?:^|[^A-Za-z-])[A-Z][a-z]|[a-z] [a-z]|^ [a-z]|^[a-z]+, |%$/;
const markup = /^\s*[<.#]|^color-mix|gradient\(|^\d+ \d+px|Avenir|^use strict$/;
// calls whose arguments are names, and properties and assignments that hold styles or keys
const plumbing = new RegExp('^(?:querySelector(?:All)?|closest|matches|test|exec|getElementById|getItem|setItem|removeItem|setProperty|' +
  'addEventListener|warn|info|error|act|run|get|has|includes|indexOf|startsWith|endsWith|split|join|icon|need|load|import|fetch|set|' +
  't|msg|replace|match|add|toggle|remove|setAttribute|patternOf|preset|presetNamed|patchFrom)$');
const keyed = /^(?:class|cls|style|d|viewBox|transform|k|key|id|data-k|gridArea|grid-template-columns|font|fill|stroke|path|src|href|rel|icon|html|tag|type|kind|args)$/;
const drawnBy = /^(?:cssText|className|innerHTML|d|font|fillStyle|strokeStyle|gridTemplateColumns|transform|background|width|left|cursor)$/;
const human = /\p{L}/u;

/** @param {string} file @param {string} text */
export function suggest(file, text) {
  const area = (path.basename(file).split('.')[0] || '').replace(/^(daw|room)-/, '');
  const slug = text.toLowerCase().match(/[a-z0-9]+/g)?.slice(0, 6).join('-') || 'label';
  return (area + '-' + slug).replace(/[^a-zA-Z0-9-]/g, '-');
}

/** @param {object} n @param {(node: object, parent?: object) => void} visit @param {object} [parent] */
export function walk(n, visit, parent) {
  if (!n || typeof n !== 'object' || !('type' in n) || !n.type) return;
  visit(n, parent);
  for (const child of Object.values(n)) {
    if (Array.isArray(child)) {
      for (const item of child) walk(item, visit, n);
    } else if (child && typeof child === 'object' && 'type' in child) walk(child, visit, n);
  }
}

const isObj = (/** @type {unknown} */ n) => typeof n === 'object' && n !== null;
const prop = (/** @type {unknown} */ n) => isObj(n) ? (Reflect.get(n, 'name') ?? Reflect.get(n, 'value')) : undefined;
const name = (/** @type {unknown} */ n) => prop(isObj(n) ? (Reflect.get(n, 'property') || n) : undefined);
const literal = (/** @type {unknown} */ n) => isObj(n) && Reflect.get(n, 'type') === 'Literal' && typeof Reflect.get(n, 'value') === 'string';
const plus = (/** @type {unknown} */ n) => isObj(n) && Reflect.get(n, 'type') === 'BinaryExpression' && Reflect.get(n, 'operator') === '+';

/** What an expression in a program may be, where the program itself says so: a choice between two, a table or a list of
 * its own, a constant, and what a function of its own is called with. A message id read this way is checked like one that
 * stands in the call, in every branch. Gives back nothing where some of it cannot be known (an id put together with +,
 * something from another file).
 * @param {object} program */
function reader(program) {
  const up = new Map(), scopes = new Map(), names = new Map();
  const holds = /^(?:Program|BlockStatement|For\w*Statement|CatchClause|FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/;
  const isFn = (/** @type {unknown} */ n) => isObj(n) && /Function/.test(String(Reflect.get(n, 'type') || ''));
  const scopeOf = (/** @type {unknown} */ n) => {
    let cur = n;
    while (isObj(cur) && !holds.test(String(Reflect.get(cur, 'type') || ''))) cur = up.get(cur);
    return cur;
  };
  const bind = (/** @type {unknown} */ at, /** @type {unknown} */ id, /** @type {object} */ what) => {
    if (!scopes.has(at)) scopes.set(at, new Map());
    scopes.get(at).set(id, what);
  };
  walk(program, (n, parent) => {
    up.set(n, parent);
    if (n.type === 'Identifier') names.set(n.name, [...(names.get(n.name) || []), n]);
  });
  walk(program, (n, parent) => {
    if (n.type === 'VariableDeclarator') {
      if (n.id.type === 'Identifier') bind(scopeOf(parent), n.id.name, { init: n.init });
      else if (parent.type === 'VariableDeclaration' && up.get(parent)?.type === 'ForOfStatement' && up.get(parent).left === parent) {
        const right = up.get(parent).right;
        if (n.id.type === 'ArrayPattern') n.id.elements.forEach((x, k) => x?.type === 'Identifier' && bind(scopeOf(parent), x.name, { of: right, item: k }));
        else if (n.id.type === 'ObjectPattern') n.id.properties.forEach(p => p.value?.type === 'Identifier' && bind(scopeOf(parent), p.value.name, { of: right, prop: prop(p.key) }));
        else walk(n.id, x => { if (x.type === 'Identifier') bind(scopeOf(parent), x.name, {}); });
      } else walk(n.id, x => { if (x.type === 'Identifier') bind(scopeOf(parent), x.name, {}); });
    }
    if (!isFn(n)) return;
    if (n.type === 'FunctionDeclaration') bind(scopeOf(parent), n.id.name, { fn: n });
    n.params.forEach((q, i) => {
      const id = q.type === 'AssignmentPattern' ? q.left : q;
      if (id.type === 'Identifier') bind(n, id.name, { fn: n, param: i, init: q.right });
      else walk(id, x => { if (x.type === 'Identifier') bind(n, x.name, {}); });
      if (id.type === 'ArrayPattern') id.elements.forEach((x, k) => x?.type === 'Identifier' && bind(n, x.name, { fn: n, param: i, item: k }));
      if (id.type === 'ObjectPattern') id.properties.forEach(p => p.value?.type === 'Identifier' && bind(n, p.value.name, { fn: n, param: i, prop: prop(p.key) }));
    });
  });
  const find = (/** @type {unknown} */ id, /** @type {unknown} */ from) => {
    for (let at = up.get(from); at; at = up.get(at)) if (scopes.get(at)?.has(id)) return scopes.get(at).get(id);
  };
  /** @param {unknown[]} list @param {unknown[]} seen @returns {unknown[] | null} */
  const all = (list, seen) => {
    const out = [];
    for (const n of list) {
      const got = n && values(n, seen);
      if (!got) return null;
      out.push(...got);
    }
    return out;
  };
  /** @param {unknown} arrExpr @param {number | undefined} item @param {unknown} key @param {unknown[]} seen @returns {unknown[] | null} */
  const elem = (arrExpr, item, key, seen) => {
    const lists = values(arrExpr, seen);
    if (!lists?.every(x => Reflect.get(Object(x), 'type') === 'ArrayExpression')) return null;
    const each = all(lists.flatMap(x => Reflect.get(Object(x), 'elements') || []), seen);
    if (!each) return null;
    if (item !== undefined) return each.every(x => Reflect.get(Object(x), 'type') === 'ArrayExpression' && Reflect.get(Object(x), 'elements')[item]) ? all(each.map(x => Reflect.get(Object(x), 'elements')[item]), seen) : null;
    if (key !== undefined) return each.every(x => Reflect.get(Object(x), 'type') === 'ObjectExpression') ? all(each.flatMap(x => (Reflect.get(Object(x), 'properties') || []).filter((/** @type {unknown} */ p) => Reflect.get(Object(p), 'type') === 'Property' && !Reflect.get(Object(p), 'computed') && prop(Reflect.get(Object(p), 'key')) === key).map((/** @type {unknown} */ p) => Reflect.get(Object(p), 'value'))), seen) : null;
    return each;
  };
  /** a use of a name that is reached only when the name holds something: if (line) say(msg(line))
   * @param {unknown} n */
  const guarded = n => {
    for (let child = n, at = up.get(n); at && !isFn(at); child = at, at = up.get(at)) {
      if (/^(?:If|Conditional)/.test(at.type) && at.consequent === child && at.test.name === Reflect.get(Object(n), 'name')) return true;
      if (at.type === 'LogicalExpression' && at.operator === '&&' && at.right === child && at.left.name === Reflect.get(Object(n), 'name')) return true;
    }
    return false;
  };
  /** what the parameter of a function in this file is given
   * @param {{ fn: object, param: number, item?: number, prop?: unknown, init?: unknown }} binding
   * @param {unknown[]} seen
   * @param {boolean} may
   * @returns {unknown[] | null} */
  function given({ fn, param, item, prop: pkey, init }, seen, may) {
    const at = up.get(fn), given = init ? [init] : [];
    if (at.type === 'CallExpression' && at.arguments[0] === fn && param === 0 && /^(?:map|forEach|flatMap|some|every|find)$/.test(name(at.callee))) {
      return elem(at.callee.object, item, pkey, seen);
    }
    if (item !== undefined || pkey !== undefined) return null;
    const id = fn.id || at.type === 'VariableDeclarator' && at.id;
    if (!id?.name) return null;
    for (const n of names.get(id.name)) {
      const call = up.get(n);
      if (n === id || call.type === 'MemberExpression' && call.property === n && !call.computed ||
          call.type === 'Property' && call.key === n && call.value !== n || find(n.name, n) !== find(id.name, id === fn.id ? fn : id)) continue;
      if (call.type !== 'CallExpression' || call.callee !== n) return null;
      if (call.arguments[param]) given.push(call.arguments[param]);
      else if (!init && !may) return null;
    }
    return given.length ? all(given, seen) : null;
  }
  /** @param {object} n @param {object[]} [seen] */
  function values(n, seen = []) {
    if (seen.includes(n)) return [];
    seen = [...seen, n];
    if (['Literal', 'ObjectExpression', 'ArrayExpression'].includes(n.type)) return [n];
    if (n.type === 'ParenthesizedExpression') return values(n.expression, seen);
    if (n.type === 'ConditionalExpression') return all([n.consequent, n.alternate], seen);
    if (n.type === 'LogicalExpression') return all(n.operator === '&&' ? [n.right] : [n.left, n.right], seen);
    if (n.type === 'CallExpression') {
      if (n.callee.object?.name === 'Object' && name(n.callee) === 'freeze') return values(n.arguments[0], seen);
      if (n.callee.type === 'MemberExpression' && /^(?:filter|slice)$/.test(name(n.callee))) return values(n.callee.object, seen);
      if (n.callee.type === 'MemberExpression' && name(n.callee) === 'concat') return all([n.callee.object, ...n.arguments], seen);
      if (n.callee.type === 'MemberExpression' && name(n.callee) === 'find') return elem(n.callee.object, undefined, undefined, seen);
      if (n.callee.type === 'Identifier') {
        const b = find(n.callee.name, n.callee), fn = b && (b.fn || (isFn(b.init) && b.init));
        if (fn && b.param === undefined) {
          if (fn.body.type !== 'BlockStatement') return values(fn.body, seen);
          const rets = [];
          walk(fn.body, x => { if (x !== fn && x.type === 'ReturnStatement' && x.argument) rets.push(x.argument); });
          if (rets.length) return all(rets, seen);
        }
      }
      return null;
    }
    if (n.type === 'Identifier') {
      const b = find(n.name, n);
      if (!b) return null;
      if (b.of) return elem(b.of, b.item, b.prop, seen);
      if (b.param !== undefined) {
        const may = guarded(n), got = given(b, seen, may);
        return may && got ? got.filter(x => x.type !== 'Literal' || x.value !== null) : got;
      }
      // (a variable that is given something later may be any of them)
      const later = (names.get(n.name) || []).map(x => up.get(x))
        .filter(x => x.type === 'AssignmentExpression' && x.left.name === n.name && find(n.name, x.left) === b);
      if (later.some(x => x.operator !== '=')) return null;
      const got = b.init || later.length ? all([...(b.init ? [b.init] : []), ...later.map(x => x.right)], seen) : null;
      return guarded(n) && got ? got.filter(x => x.type !== 'Literal' || (x.value !== null && x.value !== '')) : got;
    }
    if (n.type !== 'MemberExpression') return null;
    const from = values(n.object, seen);
    if (!from) return null;
    const key = !n.computed ? n.property.name : n.property.type === 'Literal' ? String(n.property.value) : null;
    const parts = [];
    for (const x of from) {
      if (x.type === 'ArrayExpression') {
        if (key !== null && !/^\d+$/.test(key)) return null;
        parts.push(...(key === null ? x.elements : [x.elements[+key]]));
      } else if (x.type === 'ObjectExpression') {
        if (x.properties.some(q => q.type !== 'Property' || q.computed)) return null;
        parts.push(...x.properties.filter(q => key === null || String(prop(q.key)) === key).map(q => q.value));
      } else return null;
    }
    return parts.length ? all(parts, seen) : null;
  }
  return {
    up,
    /** the texts it may be, or nothing where some of them cannot be known */
    texts(n) {
      const got = values(n);
      return got?.length && got.every(literal) ? [...new Set(got.map(x => x.value))] : null;
    },
    /** literal AST nodes used as message ids, so lookup tables of ids are not reported as raw display text
     * @param {object} n */
    idNodes(n) {
      const got = values(n);
      return got?.length && got.every(literal) ? got : [];
    },
    /** Is the first thing this call gives its function used as an internal key (data-k) and NOT also in a display position?
     * @param {object} call */
    keyed(call) {
      const b = call.callee.type === 'Identifier' && find(call.callee.name, call.callee);
      const fn = b && (b.fn || isFn(b.init) && b.init);
      if (!fn || b.param !== undefined || fn.params[0]?.type !== 'Identifier') return false;
      const pname = fn.params[0].name;
      const paramBinding = find(pname, fn.params[0]);
      /** @param {object} node */
      const refsParam = node => {
        let hit = false;
        walk(node, (x, parent) => {
          if (hit || Reflect.get(x, 'type') !== 'Identifier' || Reflect.get(x, 'name') !== pname) return;
          const pType = parent ? Reflect.get(parent, 'type') : null;
          if (pType === 'MemberExpression' && Reflect.get(parent, 'property') === x && !Reflect.get(parent, 'computed')) return;
          if (pType === 'Property' && Reflect.get(parent, 'key') === x && !Reflect.get(parent, 'computed') && Reflect.get(parent, 'value') !== x) return;
          if (find(pname, x) === paramBinding) hit = true;
        });
        return hit;
      };
      let inKey = false, inDisplay = false;
      walk(fn.body, n => {
        const nType = Reflect.get(n, 'type');
        if (nType === 'Property' && !Reflect.get(n, 'computed')) {
          const k = prop(Reflect.get(n, 'key'));
          const val = Reflect.get(n, 'value');
          if (k === 'data-k' && val && refsParam(val)) inKey = true;
          if ((attr.test(k) || copy.test(k)) && val && refsParam(val)) inDisplay = true;
        }
        if (nType === 'AssignmentExpression' && attr.test(name(Reflect.get(n, 'left'))) && Reflect.get(n, 'right') && refsParam(Reflect.get(n, 'right'))) inDisplay = true;
        if (nType === 'CallExpression') {
          const cfn = name(Reflect.get(n, 'callee'));
          /** @type {object[]} */
          const args = Reflect.get(n, 'arguments') || [];
          if (/^(h|el|element|makeElement|node)$/.test(cfn) && literal(args[0])) {
            for (const ch of args.slice(2)) {
              const cType = ch ? Reflect.get(ch, 'type') : null;
              if (cType === 'Identifier' && Reflect.get(ch, 'name') === pname && find(pname, ch) === paramBinding) inDisplay = true;
              else if ((plus(ch) || cType === 'TemplateLiteral' || cType === 'ConditionalExpression' || cType === 'LogicalExpression') && ch && refsParam(ch)) inDisplay = true;
            }
          }
          if (cfn === 'setAttribute' && attr.test(String(args[0] ? Reflect.get(args[0], 'value') ?? '' : '')) && args[1] && refsParam(args[1])) inDisplay = true;
          if (/^(append|prepend|replaceChildren)$/.test(cfn) && args.some(ch => ch && Reflect.get(ch, 'type') === 'Identifier' && Reflect.get(ch, 'name') === pname && find(pname, ch) === paramBinding)) inDisplay = true;
        }
      });
      return inKey && !inDisplay;
    },
  };
}

/** @param {string} file @param {string} src
 * @param {ReadonlySet<string>} captions State values with captions in the builder UI. */
export function scan(file, src, captions = new Set()) {
  /** @type {Set<string>} */
  const mapped = new Set();
  /** @type {Array<{ file: string, line: number, start: number, end: number, text: string, kind: string, parts?: unknown[], id: string }>} */
  const found = [];
  /** @type {Array<{ file: string, line: number, id: string | null, keys: string[], fn: string }>} */
  const uses = [];
  const seen = new Set();
  const line = (/** @type {number} */ pos) => src.slice(0, pos).split('\n').length;
  const msgIdStarts = new Set();
  /** @type {(start: number, end: number, text: string, kind: string, parts?: unknown[]) => void} */
  const report = (start, end, text, kind, parts) => {
    if (seen.has(start) || !human.test(text) || /^\s*(?:<svg|[.#][\w.-]+ .*\{)/.test(text)) return;
    seen.add(start);
    found.push({ file, line: line(start), start, end, text, kind, ...(parts ? { parts } : {}), id: suggest(file, text) });
  };
  /** @param {string} source @param {number} offset */
  function script(source, offset) {
    const { program, errors } = parseSync(file + '.js', source, { sourceType: 'unambiguous' });
    if (errors.length) throw Error(file + ' ' + errors[0]?.message);
    const raw = (/** @type {{ start: number, end: number }} */ n) => source.slice(n.start, n.end);
    const aliases = new Map([['msg', 't']]);
    if (file === builderUI) aliases.set('t', 't');
    if (file === 'video-engine.js') aliases.set('words', 't'); // (it draws on a page with no messages too)
    const owners = new Set(['S88L10n']);
    /** @type {Array<[number, number]>} */
    const covered = [];
    /** @type {object[]} */
    const prose = [];
    const read = reader(program);
    // Engine and starter data keep their original tokens. Only accept a
    // display mapping whose value is a literal Fluent ID checked by this scan.
    const tableName = file === 'model.js' ? 'mangleLabels' : file === builderUI ? 'captions' : null;
    /** @type {object[]} */
    const engineLabels = [];
    /** @param {object} pair */
    function engineLabel(pair) {
      const param = read.up.get(pair), params = read.up.get(param);
      const field = read.up.get(params), row = read.up.get(field);
      const list = read.up.get(row), assign = read.up.get(list);
      const value = Reflect.get(pair, 'value')?.value;
      return prop(field?.key) === 'params' && assign?.type === 'AssignmentExpression' &&
        raw(assign.left) === 'M.MANGLES' && typeof value === 'string';
    }
    /** @param {object | undefined} node */
    function enclosingFunction(node) {
      for (let at = read.up.get(node); at; at = read.up.get(at)) {
        if (/Function/.test(at.type)) return at.id?.name;
      }
    }
    const l10nMethods = ['t', 'el', 'fromKey', 'fromSource'];
    /** @param {object | null | undefined} x @returns {object | null | undefined} */
    const unwrapInit = x => {
      let cur = x;
      while (cur && typeof cur === 'object') {
        const t = Reflect.get(cur, 'type');
        if (t === 'ChainExpression' || t === 'ParenthesizedExpression') cur = Reflect.get(cur, 'expression');
        else if (t === 'LogicalExpression' && (Reflect.get(cur, 'operator') === '||' || Reflect.get(cur, 'operator') === '??')) cur = Reflect.get(cur, 'left');
        else break;
      }
      return cur;
    };
    /** @type {Set<{ start: number; end: number }>} */
    const wrapperBodies = new Set();
    /** @param {object} n */
    function alias(n) {
      const rawInit = Reflect.get(n, 'init');
      if (!rawInit) return;
      const init = unwrapInit(rawInit);
      if (!init) return;
      const id = Reflect.get(n, 'id');
      const idName = id ? Reflect.get(id, 'name') : null;
      const initType = String(Reflect.get(init, 'type') || '');
      if (idName && aliases.has(idName) && /Function/.test(initType)) {
        wrapperBodies.add({ start: Number(Reflect.get(init, 'start')), end: Number(Reflect.get(init, 'end')) });
      }
      if (owners.has(name(init))) {
        if (idName) owners.add(idName);
        /** @type {Array<{ key: object; value: { name: string } }>} */
        const props = (id && Reflect.get(id, 'properties')) || [];
        for (const pair of props) {
          if (l10nMethods.includes(prop(pair.key))) aliases.set(pair.value.name, prop(pair.key));
        }
      }
      if (owners.has(name(Reflect.get(init, 'object'))) && l10nMethods.includes(name(init))) {
        if (idName) aliases.set(idName, name(init));
      }
      if (initType === 'Identifier' && aliases.has(String(Reflect.get(init, 'name'))) && idName) {
        const mapped = aliases.get(String(Reflect.get(init, 'name')));
        if (mapped) aliases.set(idName, mapped);
      }
    }
    function display(n, kind) {
      if (!n) return;
      if (n.type === 'ConditionalExpression') {
        display(n.consequent, kind);
        display(n.alternate, kind);
      } else if (n.type === 'LogicalExpression') {
        if (n.operator !== '&&') display(n.left, kind);
        display(n.right, kind);
      } else if (n.type === 'ArrayExpression') {
        for (const child of n.elements) display(child, kind);
      } else if (literal(n) || plus(n) || n.type === 'TemplateLiteral') {
        /** @type {Array<string | { expr: string }>} */
        const parts = [];
        function split(x) {
          if (literal(x)) parts.push(x.value);
          else if (plus(x)) {
            split(x.left);
            parts.push(literal(x.right) ? x.right.value : { expr: raw(x.right) });
          } else if (x.type === 'TemplateLiteral') {
            x.quasis.forEach((q, i) => {
              parts.push(q.value.cooked);
              if (x.expressions[i]) parts.push({ expr: raw(x.expressions[i]) });
            });
          } else parts.push({ expr: raw(x) });
        }
        split(n);
        if (!parts.some(p => typeof p === 'string' && human.test(p))) {
          if (plus(n)) {
            display(n.left, kind);
            display(n.right, kind);
          }
          return;
        }
        const text = parts.map(p => typeof p === 'string' ? p : '{' + p.expr + '}').join('');
        covered.push([n.start, n.end]);
        report(offset + n.start, offset + n.end, text, kind, parts);
      }
    }
    walk(program, (n, parent) => {
      if (n.type === 'VariableDeclarator') {
        alias(n);
        if (/^(label|title|hint|placeholder|tooltip|message)$/.test(n.id.name)) display(n.init, n.id.name);
      }
      // Also show likely prose in the screen's lesson and option tables for manual review.
      if (screen.test(file) && literal(n) && parent.key !== n &&
          !parent.operator &&
          /[A-Z][a-z]+ [a-z]{2}/.test(n.value) && !/[#<>{}\n/]/.test(n.value)) prose.push(n);
      if (n.type === 'VariableDeclarator' && n.init?.type === 'ArrayExpression') {
        if (file === 'room-first.js' && n.id.name === 'lessons') {
          for (const row of n.init.elements) row.elements.slice(0, 4).forEach(x => display(x, 'lesson'));
        }
        if (file === 'daw-rows.js' && n.id.name === 'ROWS') {
          for (const row of n.init.elements) display(row.elements[1], 'row');
        }
      }
      if (n.type === 'AssignmentExpression' && attr.test(name(n.left))) display(n.right, name(n.left));
      if (n.type === 'Property' && !n.computed) {
        if (file === 'model.js' && prop(n.key) === 'about' && literal(n.value) && source.slice(Math.max(0, n.start - 200), n.start).includes('"folder":')) return;
        const k = prop(n.key);
        if (file === 'model.js' && k === 'label' && engineLabel(n)) {
          engineLabels.push(Reflect.get(n, 'value'));
          return;
        }
        if (file === builderSDK && k === 'name' && /^[A-Za-z]+Kit$/.test(Reflect.get(n, 'value')?.value) &&
            enclosingFunction(parent) === 'fallbackKits') {
          covered.push([Reflect.get(n, 'start'), Reflect.get(n, 'end')]);
          return;
        }
        if (file === builderSDK && /^(name|summary|message|errors)$/.test(k)) display(Reflect.get(n, 'value'), k);
        if (file === builderSDK && k === 'value' && read.up.get(n).properties.some((/** @type {object} */ p) =>
          prop(Reflect.get(p, 'key')) === 'kind' && /^(text|field)$/.test(Reflect.get(p, 'value').value))) display(Reflect.get(n, 'value'), k);
        if (file === builderSDK && k === 'options') {
          for (const option of Reflect.get(n, 'value').elements || []) {
            if (option && !captions.has(option.value)) display(option, 'option');
          }
        }
        if (k === 'label' && literal(n.value) && parent.properties.some(p =>
          prop(p.key) === 'insert' && p.value.value === n.value.value)) return;
        const heading = screen.test(file) && /^(name|note|of|why)$/.test(k);
        if (attr.test(k) || copy.test(k) || heading) display(n.value, k);
      }
      if (n.type !== 'CallExpression' && n.type !== 'NewExpression') return;
      const fn = name(n.callee);
      const a = n.arguments;
      const method = n.callee.type === 'Identifier' ? aliases.get(fn)
        : owners.has(name(n.callee.object)) && l10nMethods.includes(fn) ? fn : null;
      if (method) {
        const nStart = Number(Reflect.get(n, 'start')), nEnd = Number(Reflect.get(n, 'end'));
        const inWrapper = [...wrapperBodies].some(w => nStart >= w.start && nEnd <= w.end);
        const callee = Reflect.get(n, 'callee');
        if (inWrapper && callee && Reflect.get(callee, 'type') !== 'Identifier') return;
        const i = method === 'el' ? 1 : 0;
        const args = method === 'fromSource' ? null : a[i + 1];
        const props = args ? Reflect.get(args, 'properties') : null;
        /** @type {string[]} */
        const keys = Array.isArray(props) ? props.map((/** @type {{ key: object }} */ p) => prop(p.key) || '?') : (args ? ['?'] : []);
        if (a[i]) for (const node of read.idNodes(a[i])) {
          msgIdStarts.add(offset + Number(Reflect.get(node, 'start')));
          if (tableName) {
            const pair = read.up.get(node), table = read.up.get(pair), decl = read.up.get(table);
            if (pair?.value === node && !pair.computed && decl?.id?.name === tableName) mapped.add(prop(pair.key));
          }
        }
        const ids = a[i] && read.texts(a[i]);
        if (ids) for (const id of ids) uses.push({ file, line: line(offset + nStart), id, keys, fn: method });
        else if (method === 't' || method === 'el') uses.push({ file, line: line(offset + nStart), id: null, keys, fn: method });
        return;
      }
      if (fn === 'setAttribute' && attr.test(a[0]?.value)) display(a[1], a[0].value);
      if (/^(h|el|element|makeElement|node)$/.test(fn) && literal(a[0])) {
        a.slice(2).forEach(x => {
          if (file === builderUI && fn === 'el' && /^(app\.spl|use "app")$/.test(x.value)) return;
          display(x, 'child');
        });
      }
      if (/^(el|node)$/.test(fn) && !literal(a[0]) && literal(a[1])) display(a[3], 'child');
      if (/^(append|prepend|replaceChildren)$/.test(fn)) a.forEach(x => display(x, 'child'));
      if ((first.test(fn) || fn === 'choice' || fn === 'group') && !read.keyed(n)) display(a[0], fn);
      if ((file === builderSDK || file === builderMain) && /^(Error|BuilderError)$/.test(fn)) display(a[0], 'error');
      if (file === builderUI && /^(logAction|svgEl)$/.test(fn)) display(a[fn === 'svgEl' ? 2 : 0], fn);
      if (!screen.test(file)) return;
      if (fn === 'toggle' && n.callee.object) return;
      if (fn === 'pick' && /room-(sight|compose)/.test(file)) return;
      if (fn === 'busEditor') display(a[1], fn);
      else if (controls.test(fn) && !read.keyed(n)) display(a[0], fn);
      if (file === 'daw-writing.js' && /^(c|loud)$/.test(fn)) {
        display(a[0], fn);
        display(a[fn === 'c' ? 3 : 2], 'title');
      }
      if (local[file]?.includes(fn)) display(a[0], fn);
      if (file === 'room-compose.js' && fn === 'card') {
        for (const i of [0, 1, 3]) display(a[i], fn);
      }
      if (/^(choice|list|group|one)$/.test(fn)) {
        const pairs = a[fn === 'one' ? 2 : 1]?.elements || [];
        for (const pair of pairs) display(pair?.elements?.[1], 'option');
      }
      if (/^(ask|fld)$/.test(fn)) display(a[1], fn);
      if (fn === 'Error') display(a[0], 'error');
    });
    for (const n of engineLabels) {
      const text = Reflect.get(n, 'value');
      if (!mapped.has(text) && !/^K[1-4]$/.test(text)) display(n, 'label');
    }
    for (const n of prose) {
      if (!covered.some(([a, b]) => n.start >= a && n.end <= b)) display(n, 'prose');
    }
    /** a text that is not for reading, by where it stands */
    function structural(n, up) {
      const parent = up.get(n);
      if (parent.type === 'Property' && parent.key === n || parent.type === 'MemberExpression' || parent.type === 'SwitchCase') return true;
      if (parent.type === 'BinaryExpression' && /^(?:[!=]==?|in)$/.test(parent.operator)) return true;
      for (let child = n, at = parent; at; child = at, at = up.get(at)) {
        if (at.type === 'Property' && at.value === child && keyed.test(prop(at.key))) return true;
        if (at.type === 'AssignmentExpression' && drawnBy.test(name(at.left))) return true;
        if (at.type === 'CallExpression') return at.arguments.includes(child) && plumbing.test(name(at.callee));
        if (/Function|Statement|Declarator/.test(at.type)) return false;
      }
      return false;
    }
    if (strict.test(file) || file === builderUI || file === builderSDK || file === builderMain) {
      const up = read.up;
      walk(program, n => {
        const text = literal(n) ? n.value : n.type === 'TemplateLiteral' ? n.quasis.map(q => q.value.cooked).join('{}') : '';
        const call = up.get(n);
        if (literal(n) && call?.arguments?.[0] === n && name(call.callee) === 'Error' && up.get(call)?.type === 'ThrowStatement') {
          if (file === 'kit/controls.js' && /^Missing (equalizer|filter) plot$/.test(text)) return;
          if (file === builderUI && text.startsWith('S88SplBuilder.mount requires options.splKit ')) return;
        }
        if (!wordy.test(text) || markup.test(text) || seen.has(offset + n.start)) return;
        if (covered.some(([a, b]) => n.start >= a && n.end <= b) || structural(n, up)) return;
        if (file === builderUI || file === builderSDK) {
          // Exact sung text stored in starter state, shared with the corresponding field.
          if (file === builderSDK && call.type === 'VariableDeclarator' &&
              (call.id.name === 'chant' && text === 'lux aeterna' || call.id.name === 'verse' && text === 'o glass heart')) return;
          // Style values, keyboard events, internal validator arguments and
          // executable source emitted by the SPL and bundle serializers.
          const owner = up.get(call);
          if (prop(call?.key) === 'font-family' || text === '%' && (call.operator === '+' && name(owner.left) === 'top' || name(call.callee) === 'isOp')) return;
          if (text === 'Enter' && call.type === 'ArrayExpression' && name(up.get(owner)?.callee) === 'includes') return;
          if (call.type === 'CallExpression' && /^(readFields|readOptionalFields|assertNonEmptyString)$/.test(name(call.callee)) && call.arguments[2] === n) return;
          const lines = call.type === 'ConditionalExpression' ? owner : call;
          if (lines.type === 'ArrayExpression' && up.get(lines)?.id?.name === 'lines' &&
              /^(?:def build_app|let \w+ = |return app_def\()/.test(text)) return;
          if (call.type === 'ArrayExpression' && owner?.type === 'MemberExpression' && up.get(up.get(owner))?.id?.name === 'mainMjs' &&
              /^\s*(?:import |(?:export )?const |if \()/.test(text)) return;
          for (let at = call; at; at = up.get(at)) {
            if (at.type === 'Property') {
              const k = prop(at.key);
              if (/^(voiceA|voiceB|preset)$/.test(k) && /^(?:None|[\w ]+, (?:model|sampled|sung|FM)|Slow FM drone)$/.test(text)) return;
              if (/^(value|options|mode|resonator)$/.test(k) && (file === builderUI ? mapped : captions).has(text)) return;
              break;
            }
            if (/Function|Statement|Declarator/.test(at.type)) break;
          }
          if (text === 'None' && call.type === 'ArrayExpression' && owner?.type === 'ConditionalExpression' && owner.test.left?.name === 'slot') return;
        }
        if (/[A-Za-z]/.test(text) || text === '%') {
          const start = offset + Number(Reflect.get(n, 'start')), end = offset + Number(Reflect.get(n, 'end'));
          found.push({ file, line: line(start), start, end, text, kind: 'loose', id: suggest(file, text) });
        }
      });
    }
  }
  if (file.endsWith('.html')) {
    const tokens = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>([\s\S]*?)<\/\1>|<[^>]*>|[^<]+/gi;
    for (const m of src.matchAll(tokens)) {
      if (m[1]) {
        if (/^script$/i.test(m[1]) && !/type=["']application\//.test(m[0])) {
          script(m[2] || '', m.index + m[0].indexOf('>') + 1);
        }
      } else if (m[0].startsWith('<')) {
        if (m[0].startsWith('<!--')) continue;
        for (const a of m[0].matchAll(/\s(aria-label|alt|title|placeholder)\s*=\s*(["'])(.*?)\2/gi)) {
          const pos = m.index + a.index + a[0].indexOf(a[2] || '"') + 1;
          report(pos, pos + (a[3] || '').length, a[3] || '', a[1] || '');
        }
      } else report(m.index, m.index + m[0].length, m[0].trim(), 'html');
    }
  } else script(src, 0);
  return { found: found.filter(x => !msgIdStarts.has(x.start)), uses, mapped };
}

/** The scripts of the older controls (ui/kit) whose text the scan does not read, though they do say messages. */
export const unread = (/** @type {string} */ f) => /^kit\/.*\.m?js$/.test(f) && kit.test(f);

export function inventory() {
  const ui = new URL('../ui/', import.meta.url);
  const files = fs.readdirSync(ui, { recursive: true }).sort()
    .filter(scannedUiFile);
  /** @type {ReadonlySet<string>} */
  let captions = new Set();
  const result = files.map(f => {
    const item = scan(f, fs.readFileSync(new URL(f, ui), 'utf8'));
    if (f === builderUI) captions = item.mapped;
    return item;
  });
  for (const file of [builderSDK, builderMain, 'apps/app-builder/index.html']) {
    result.push(scan(file, fs.readFileSync(new URL('../' + file, ui), 'utf8'), captions));
  }
  // the Mac plug-ins' own pages
  const own = new URL('../plugins/ui/', import.meta.url);
  for (const f of fs.readdirSync(own).sort().filter(f => /\.(?:js|html)$/.test(f))) result.push(scan('plugins/' + f, fs.readFileSync(new URL(f, own), 'utf8')));
  // Rack commands, presets, and generated Room things also run headless. Check their message references.
  for (const f of ['os/core/hosts.js', 'os/app/modular.js', 'os/app/args.js', 'table/things.js']) {
    result.push({ found: [], uses: scan(f, fs.readFileSync(new URL(f, ui), 'utf8')).uses });
  }
  // (the film engine and videotape are not in the pass, but they say messages)
  for (const f of ['video-engine.js', 'videotape.js']) {
    result.push({ found: [], uses: scan(f, fs.readFileSync(new URL(f, ui), 'utf8')).uses });
  }
  return { found: result.flatMap(x => x.found), uses: result.flatMap(x => x.uses) };
}
