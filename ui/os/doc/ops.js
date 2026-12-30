// STELLATE 88 song kernel: the operations. Every change to the song is one of three ops on a JSON path:
//   { op: 'set',    path, value }            put value at path (undefined removes the key); path [] replaces the song
//   { op: 'splice', path, at, n, items }     in the array at path: remove n items at `at`, put `items` there
//   { op: 'move',   path, at, n, to }        in the array at path: the n items at `at` moved before index `to` of the
//                                            array without them
// apply(doc, op) is pure: it copies only the containers along the path (structural sharing) and never touches doc.
// invert(doc, op) is the op that undoes op applied to doc. diff(a, b) is the ops that turn a into b (how edits made in
// place, by code that has not been converted to ops yet, come in). Defines window.S88Ops (and module.exports in node).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {unknown} x @returns {x is object} */
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
/** @param {object} o @param {string | number} k @returns {unknown} */
const getProp = (o, k) => Reflect.get(o, k);
/** @type {S88OpsApi['clone']} */
const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
// Only sound loaders produce replacement operations. A JSON field cannot
// promote an operator edit into a load.
const loads = new WeakSet();

// What a room's page made (ui/room.html) holds that whole page for as long as anything here keeps it: a log of commands, a step to undo.
// So plain lists and objects from another page, or with any of it in them, are made again as this page's own. What is ours is left as it is
/** @param {unknown} x @returns {boolean} */
const plain = x => {
  if (Array.isArray(x)) return true;
  const p = x && typeof x === 'object' ? Object.getPrototypeOf(x) : null;
  return !!p && Object.getPrototypeOf(p) === null && Object.prototype.hasOwnProperty.call(p, 'isPrototypeOf');
};
/** @template T @param {T} x @param {number} deep @returns {T} */
const again = (x, deep) => {
  if (!plain(x) || deep > 40) return x;
  if (Array.isArray(x)) {
    const out = Object.assign(x.slice(), x);
    for (let i = 0; i < out.length; ++i) out[i] = again(out[i], deep + 1);
    return out;
  }
  if (!isObj(x)) return x;
  const out = Object.assign({}, x);
  for (const k of Object.keys(x)) Reflect.set(out, k, again(getProp(x, k), deep + 1));
  if (loads.has(x)) {
    Object.freeze(getProp(out, 'path'));
    loads.add(Object.freeze(out));
  }
  return out;
};
/** is there anything of another page in it, however deep? @param {unknown} x @param {Set<object>} seen @returns {boolean} */
const lent = (x, seen) => {
  if (!x || typeof x !== 'object' || seen.has(x) || !plain(x)) return false;
  if (!(x instanceof Object)) return true;
  seen.add(x);
  if (Array.isArray(x)) {
    for (const v of x) if (v && typeof v === 'object' && lent(v, seen)) return true;
  } else {
    for (const k of Object.keys(x)) { const v = getProp(x, k); if (v && typeof v === 'object' && lent(v, seen)) return true; }
  }
  return false;
};
/** @type {S88OpsApi['ours']} */
const ours = x => (x && typeof x === 'object' && lent(x, new Set()) ? again(x, 0) : x);
/** @type {S88OpsApi['get']} */
const get = (doc, path) => {
  /** @type {unknown} */
  let o = doc;
  for (const k of path) {
    if (o == null || typeof o !== 'object') return undefined;
    o = Array.isArray(o) ? (typeof k === 'number' ? o[k] : undefined) : getProp(o, k);
  }
  return o;
};
/** @param {Op} op @param {string} why @returns {never} */
const fail = (op, why) => { throw new Error('op ' + op.op + ' ' + JSON.stringify(op.path) + ': ' + why); };

// a copy of doc with fn applied to the container at path (the spine copied, everything else shared)
/** @template D @param {D} doc @param {Path} path @param {number} i @param {(c: unknown, last?: boolean) => unknown} fn @returns {D} */
function update(doc, path, i, fn) {
  if (i === path.length) {
    if (Array.isArray(doc)) {
      const next = fn(doc);
      if (Array.isArray(next)) {
        const out = Object.assign(doc.slice(), doc);
        out.splice(0, out.length, ...next);
        return out;
      }
      throw new Error('not an array at ' + JSON.stringify(path));
    }
    if (isObj(doc)) {
      const next = fn(doc);
      if (isObj(next)) {
        const out = Object.assign({}, doc);
        for (const k of Object.keys(out)) if (!(k in next)) Reflect.deleteProperty(out, k);
        for (const k of Object.keys(next)) Reflect.set(out, k, getProp(next, k));
        return out;
      }
      throw new Error('not an object at ' + JSON.stringify(path));
    }
    throw new Error('not a container at ' + JSON.stringify(path));
  }
  const k = path[i];
  if (k === undefined) throw new Error('missing path segment at ' + i);
  if (Array.isArray(doc)) {
    if (typeof k !== 'number' || k < 0 || k >= doc.length) throw new Error('no index ' + k + ' at ' + JSON.stringify(path.slice(0, i)));
    const out = Object.assign(doc.slice(), doc); out[k] = update(doc[k], path, i + 1, fn); return out;
  }
  if (isObj(doc)) {
    if (i === path.length - 1) {
      const out = Object.assign({}, doc);
      const v = fn(getProp(doc, k), true);
      if (v === undefined) Reflect.deleteProperty(out, k); else Reflect.set(out, k, v);
      return out;
    }
    if (!(k in doc)) throw new Error('no key ' + k + ' at ' + JSON.stringify(path.slice(0, i)));
    const out = Object.assign({}, doc);
    Reflect.set(out, k, update(getProp(doc, k), path, i + 1, fn));
    return out;
  }
  throw new Error('not a container at ' + JSON.stringify(path.slice(0, i)));
}
/** @template D @param {D} doc @param {Path} path @param {unknown} value @returns {D} */
const setIn = (doc, path, value) => {
  const parent = path.slice(0, -1), k = path[path.length - 1];
  if (k === undefined) return doc;
  return update(doc, parent, 0, c => {
    if (Array.isArray(c)) {
      const grows = typeof k === 'number' && typeof value === 'number' && k > c.length && k < 64 && (c.length || /^send/.test(String(parent[parent.length - 1]))) && c.every(x => typeof x === 'number');
      if (typeof k !== 'number' || k < 0 || (k > c.length && !grows)) throw new Error('no index ' + k);
      if (value === undefined) throw new Error('cannot remove an array index with set');
      const out = c.slice(); while (grows && out.length < k) out.push(0); out[k] = value; return out;
    }
    if (!isObj(c)) throw new Error('not an object at ' + JSON.stringify(parent));
    const out = Object.assign({}, c);
    if (value === undefined) Reflect.deleteProperty(out, k); else Reflect.set(out, k, value);
    return out;
  });
};

/** @type {S88OpsApi['apply']} */
const apply = (doc, op) => {
  if (!op || !Array.isArray(op.path)) throw new Error('not an op: ' + JSON.stringify(op));
  if (op.op === 'set') return op.path.length ? setIn(doc, op.path, op.value) : op.value;
  const arr = get(doc, op.path);
  if (!Array.isArray(arr)) fail(op, 'not an array');
  if (op.op === 'splice') {
    const at = op.at, n = op.n | 0, items = op.items || [];
    if (!(at >= 0 && at <= arr.length) || n < 0 || at + n > arr.length) fail(op, `out of range (at ${at} n ${n} of ${arr.length})`);
    const out = arr.slice(); out.splice(at, n, ...items); return op.path.length ? setIn(doc, op.path, out) : out;
  }
  if (op.op === 'move') {
    const { at, n, to } = op;
    if (!(at >= 0 && n >= 1 && at + n <= arr.length && to >= 0 && to <= arr.length - n)) fail(op, `out of range (at ${at} n ${n} to ${to} of ${arr.length})`);
    const span = arr.slice(at, at + n), rest = arr.slice(0, at).concat(arr.slice(at + n));
    rest.splice(to, 0, ...span); return op.path.length ? setIn(doc, op.path, rest) : rest;
  }
  return fail(op, 'unknown op');
};
/** @type {S88OpsApi['invert']} */
const invert = (doc, op) => {
  if (op.op === 'set') {
    const up = op.path.slice(0, -1), list = op.path.length ? get(doc, up) : null;
    if (Array.isArray(list) && Number(op.path[op.path.length - 1]) >= list.length) return { op: 'set', path: up, value: list };
    return { op: 'set', path: op.path, value: get(doc, op.path) };
  }
  if (op.op === 'splice') {
    const arr = get(doc, op.path);
    return { op: 'splice', path: op.path, at: op.at, n: (op.items || []).length, items: Array.isArray(arr) ? arr.slice(op.at, op.at + (op.n | 0)) : [] };
  }
  if (op.op === 'move') return { op: 'move', path: op.path, at: op.to, n: op.n, to: op.at };
  return fail(op, 'unknown op');
};
/** @type {S88OpsApi['applyAll']} */
const applyAll = (doc, ops) => ops.reduce(apply, doc);
/** @type {S88OpsApi['invertAll']} */
const invertAll = (doc, ops) => { /** @type {Op[]} */ const inv = []; let d = doc; for (const op of ops) { inv.push(invert(d, op)); d = apply(d, op); } return inv.reverse(); };

// ======================================================================= equality and diff
/** @type {S88OpsApi['equal']} */
const equal = (a, b) => {
  if (a === b) return true;
  if (Array.isArray(a)) { if (!Array.isArray(b) || a.length !== b.length) return false; for (let i = 0; i < a.length; ++i) if (!equal(a[i], b[i])) return false; return true; }
  if (isObj(a)) {
    if (!isObj(b)) return false;
    for (const k of Object.keys(a)) { const av = getProp(a, k); if (av !== undefined && !equal(av, getProp(b, k))) return false; }
    for (const k of Object.keys(b)) if (getProp(b, k) !== undefined && getProp(a, k) === undefined) return false;
    return true;
  }
  return typeof a === 'number' && typeof b === 'number' && isNaN(a) && isNaN(b);
};
/** @type {S88OpsApi['diff']} */
const diff = (a, b, path = [], out = []) => {
  if (a === b) return out;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length === b.length) { for (let i = 0; i < a.length; ++i) if (!equal(a[i], b[i])) diff(a[i], b[i], path.concat(i), out); return out; }
    let p = 0; while (p < a.length && p < b.length && equal(a[p], b[p])) p++;
    let s = 0; while (s < a.length - p && s < b.length - p && equal(a[a.length - 1 - s], b[b.length - 1 - s])) s++;
    out.push({ op: 'splice', path, at: p, n: a.length - p - s, items: clone(b.slice(p, b.length - s)) });
    return out;
  }
  if (isObj(a) && isObj(b)) {
    for (const k of Object.keys(b)) {
      const bv = getProp(b, k), av = getProp(a, k);
      if (bv === undefined) continue;
      if (av === undefined) out.push({ op: 'set', path: path.concat(k), value: clone(bv) });
      else if (!equal(av, bv)) diff(av, bv, path.concat(k), out);
    }
    for (const k of Object.keys(a)) if (getProp(a, k) !== undefined && getProp(b, k) === undefined) out.push({ op: 'set', path: path.concat(k), value: undefined });
    return out;
  }
  if (!equal(a, b)) out.push({ op: 'set', path, value: clone(b) });
  return out;
};
/** @type {S88OpsApi['follow']} */
const follow = (was, its, now, there = path => path) => {
  /** @type {Map<string, Path>} */ const notes = new Map();
  for (const op of diff(was, its)) {
    const { path } = op;
    if (path[0] === 'tracks' && path[2] === 'patterns' && path[4] === 'notes') { notes.set(path.slice(0, 5).join(), path.slice(0, 5)); continue; }
    const to = there(path);
    if (!to || !equal(get(was, path), get(now, to))) continue;
    try { now = apply(now, { ...op, path: to }); } catch { /* its place is gone */ }
  }
  for (const path of notes.values()) {
    const to = there(path), here = to && get(now, to), rawA = get(was, path), rawB = get(its, path);
    const a = Array.isArray(rawA) ? rawA : [], b = Array.isArray(rawB) ? rawB : [];
    if (!to || !Array.isArray(here)) continue;
    const text = (/** @type {unknown[]} */ l) => new Set(l.map(n => JSON.stringify(n))), old = text(a), young = text(b);
    const next = equal(here, a) ? b : here.filter(n => !old.has(JSON.stringify(n)) || young.has(JSON.stringify(n)));
    const have = text(next);
    now = apply(now, set(to, next === b ? clone(b) : next.concat(b.filter(n => !old.has(JSON.stringify(n)) && !have.has(JSON.stringify(n))))));
  }
  return now;
};
/** @type {S88OpsApi['set']} */
const set = (path, value) => ({ op: 'set', path, value });
/** @type {S88OpsApi['splice']} */
const splice = (path, at, n, items) => ({ op: 'splice', path, at, n, items: items || [] });
/** @type {S88OpsApi['insert']} */
const insert = (path, at, ...items) => ({ op: 'splice', path, at, n: 0, items });
/** @type {S88OpsApi['remove']} */
const remove = (path, at, n = 1) => ({ op: 'splice', path, at, n, items: [] });
/** @type {S88OpsApi['move']} */
const move = (path, at, n, to) => ({ op: 'move', path, at, n, to });
/** @type {S88OpsApi['describe']} */
const describe = op => op.op + ' ' + op.path.join('.') + (op.op === 'splice' ? ` @${op.at} -${op.n} +${(op.items || []).length}` : op.op === 'move' ? ` @${op.at} x${op.n} ->${op.to}` : '');

/** @param {Path} path */
function soundBoundary(path) {
  if (!path.length) return true;
  if (path[0] !== 'tracks') return false;
  if (path.length === 1) return true;
  if (!Number.isInteger(path[1])) return false;
  if (path.length === 2) return true;
  const unit = path[2] === 'units';
  if (unit && typeof path[3] !== 'string') return false;
  const field = unit ? 4 : 2;
  if (path.length === field + 1) return ['patch','kit','sounds'].includes(String(path[field]));
  return path.length === field + 2 && path[field] === 'kit' && Number.isInteger(path[field+1]);
}
/** @type {S88OpsApi['replaceSound']} */
const replaceSound = (path,value) => {
  // Only a document, track, sound bank, patch, kit or pad can be loaded.
  // Keep a caller's shared path from redirecting a marked op to a field.
  const op = set(path.slice(), value);
  if (soundBoundary(path)) {
    Object.freeze(op.path);
    loads.add(Object.freeze(op));
  }
  return op;
};
/** @type {S88OpsApi} */
const O = { replaceSound, isSoundLoad: (/** @type {Op} */ op) => loads.has(op), clone, ours, get, apply, invert, follow, applyAll, invertAll, equal, diff, set, splice, insert, remove, move, describe };
root.S88Ops = O;
if (typeof module !== 'undefined' && module.exports) module.exports = O;
})(typeof window !== 'undefined' ? window : globalThis);
