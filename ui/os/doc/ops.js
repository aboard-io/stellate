// STELLATE 88 song kernel: the operations. Every change to the song is one of three ops on a JSON path:
//   { op: 'set',    path, value }            put value at path (undefined removes the key); path [] replaces the song
//   { op: 'splice', path, at, n, items }     in the array at path: remove n items at `at`, put `items` there
//   { op: 'move',   path, at, n, to }        in the array at path: the n items at `at` moved before index `to` of the
//                                            array without them
// apply(doc, op) is pure: it copies only the containers along the path (structural sharing) and never touches doc.
// invert(doc, op) is the op that undoes op applied to doc. diff(a, b) is the ops that turn a into b (how edits made in
// place, by code that has not been converted to ops yet, come in). Defines window.S88Ops (and module.exports in node).
(function (root) {
'use strict';
const O = /** @type {S88OpsApi} */ ({});
/** @param {any} x @returns {x is Record<string, any>} */
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
/** @type {S88OpsApi['clone']} */
const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
O.clone = clone;
// What a room's page made (ui/room.html) holds that whole page for as long as anything here keeps it: a log of commands, a step to undo.
// So plain lists and objects from another page, or with any of it in them, are made again as this page's own. What is ours is left as it is
const plain = (/** @type {any} */ x) => { if (Array.isArray(x)) return true; const p = x && typeof x === 'object' ? Object.getPrototypeOf(x) : null; return !!p && Object.getPrototypeOf(p) === null && Object.prototype.hasOwnProperty.call(p, 'isPrototypeOf'); };
/** @type {(x: any, deep: number) => any} */
const again = (x, deep) => {
  if (!plain(x) || deep > 40) return x;
  if (Array.isArray(x)) return Array.from(x, v => again(v, deep + 1));
  /** @type {Record<string, any>} */ const out = {}; for (const k of Object.keys(x)) out[k] = again(x[k], deep + 1); return out;
};
/** is there anything of another page in it, however deep? @type {(x: any, seen: Set<any>) => boolean} */
const lent = (x, seen) => {
  if (!x || typeof x !== 'object' || seen.has(x) || !plain(x)) return false;
  if (!(x instanceof Object)) return true;
  seen.add(x);
  if (Array.isArray(x)) { for (const v of x) if (v && typeof v === 'object' && lent(v, seen)) return true; } else for (const k in x) { const v = x[k]; if (v && typeof v === 'object' && lent(v, seen)) return true; }
  return false;
};
O.ours = x => (x && typeof x === 'object' && lent(x, new Set()) ? again(x, 0) : x);
O.get = (doc, path) => { let o = doc; for (const k of path) { if (o == null) return undefined; o = o[k]; } return o; };
/** @param {any} op @param {string} why @returns {never} */
const fail = (op, why) => { throw new Error('op ' + op.op + ' ' + JSON.stringify(op.path) + ': ' + why); };

// a copy of doc with fn applied to the container at path (the spine copied, everything else shared)
/** @param {any} doc @param {Path} path @param {number} i @param {(c: any, last?: boolean) => any} fn @returns {any} */
function update(doc, path, i, fn) {
  if (i === path.length) return fn(doc);
  const k = path[i];
  if (Array.isArray(doc)) {
    if (typeof k !== 'number' || k < 0 || k >= doc.length) throw new Error('no index ' + k + ' at ' + JSON.stringify(path.slice(0, i)));
    const out = doc.slice(); out[k] = update(doc[k], path, i + 1, fn); return out;
  }
  if (isObj(doc)) {
    if (i === path.length - 1) { const out = Object.assign({}, doc); const v = fn(doc[k], true); if (v === undefined) delete out[k]; else out[k] = v; return out; }
    if (!(k in doc)) throw new Error('no key ' + k + ' at ' + JSON.stringify(path.slice(0, i)));
    const out = Object.assign({}, doc); out[k] = update(doc[k], path, i + 1, fn); return out;
  }
  throw new Error('not a container at ' + JSON.stringify(path.slice(0, i)));
}
/** @param {any} doc @param {Path} path @param {any} value @returns {any} */
const setIn = (doc, path, value) => {
  if (!path.length) return value;
  const parent = path.slice(0, -1), k = path[path.length - 1];
  return update(doc, parent, 0, c => {
    if (Array.isArray(c)) { const grows = typeof k === 'number' && typeof value === 'number' && k > c.length && k < 64 && (c.length || /^send/.test(String(parent[parent.length - 1]))) && c.every(x => typeof x === 'number'); // (a list of numbers, the sends: the ones between are 0)
      if (typeof k !== 'number' || k < 0 || (k > c.length && !grows)) throw new Error('no index ' + k); if (value === undefined) throw new Error('cannot remove an array index with set'); const out = c.slice(); while (grows && out.length < k) out.push(0); out[k] = value; return out; }
    if (!isObj(c)) throw new Error('not an object at ' + JSON.stringify(parent));
    const out = Object.assign({}, c); if (value === undefined) delete out[k]; else out[k] = value; return out;
  });
};

O.apply = (doc, op) => {
  if (!op || !Array.isArray(op.path)) throw new Error('not an op: ' + JSON.stringify(op));
  if (op.op === 'set') return setIn(doc, op.path, op.value);
  const arr = O.get(doc, op.path);
  if (!Array.isArray(arr)) fail(op, 'not an array');
  if (op.op === 'splice') {
    const at = op.at, n = op.n | 0, items = op.items || [];
    if (!(at >= 0 && at <= arr.length) || n < 0 || at + n > arr.length) fail(op, `out of range (at ${at} n ${n} of ${arr.length})`);
    const out = arr.slice(); out.splice(at, n, ...items); return setIn(doc, op.path, out);
  }
  if (op.op === 'move') {
    const { at, n, to } = op;
    if (!(at >= 0 && n >= 1 && at + n <= arr.length && to >= 0 && to <= arr.length - n)) fail(op, `out of range (at ${at} n ${n} to ${to} of ${arr.length})`);
    const span = arr.slice(at, at + n), rest = arr.slice(0, at).concat(arr.slice(at + n));
    rest.splice(to, 0, ...span); return setIn(doc, op.path, rest);
  }
  return fail(op, 'unknown op');
};
O.invert = (doc, op) => {
  if (op.op === 'set') { const up = op.path.slice(0, -1), list = op.path.length ? O.get(doc, up) : null; if (Array.isArray(list) && Number(op.path[op.path.length - 1]) >= list.length) return { op: 'set', path: up, value: list }; return { op: 'set', path: op.path, value: O.get(doc, op.path) }; }
  if (op.op === 'splice') { const arr = O.get(doc, op.path); return { op: 'splice', path: op.path, at: op.at, n: (op.items || []).length, items: arr.slice(op.at, op.at + (op.n | 0)) }; }
  if (op.op === 'move') return { op: 'move', path: op.path, at: op.to, n: op.n, to: op.at };
  return fail(op, 'unknown op');
};
O.applyAll = (doc, ops) => ops.reduce(O.apply, doc);
// the ops that undo ops applied to doc, in the order to apply them
O.invertAll = (doc, ops) => { const inv = []; let d = doc; for (const op of ops) { inv.push(O.invert(d, op)); d = O.apply(d, op); } return inv.reverse(); };

// ======================================================================= equality and diff
O.equal = (a, b) => {
  if (a === b) return true;
  if (Array.isArray(a)) { if (!Array.isArray(b) || a.length !== b.length) return false; for (let i = 0; i < a.length; ++i) if (!O.equal(a[i], b[i])) return false; return true; }
  if (isObj(a)) {
    if (!isObj(b)) return false;
    for (const k in a) if (a[k] !== undefined && !O.equal(a[k], b[k])) return false;
    for (const k in b) if (b[k] !== undefined && a[k] === undefined) return false;
    return true;
  }
  return typeof a === 'number' && typeof b === 'number' && isNaN(a) && isNaN(b);
};
// (nearly all of a song is as it was. That is seen first, for it takes no paths: a sixth of the time)
O.diff = (a, b, path = [], out = []) => {
  if (a === b) return out;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length === b.length) { for (let i = 0; i < a.length; ++i) if (!O.equal(a[i], b[i])) O.diff(a[i], b[i], path.concat(i), out); return out; }
    let p = 0; while (p < a.length && p < b.length && O.equal(a[p], b[p])) p++;
    let s = 0; while (s < a.length - p && s < b.length - p && O.equal(a[a.length - 1 - s], b[b.length - 1 - s])) s++;
    // the same count in the middle: recurse there; otherwise one splice
    out.push({ op: 'splice', path, at: p, n: a.length - p - s, items: clone(b.slice(p, b.length - s)) });
    return out;
  }
  if (isObj(a) && isObj(b)) {
    for (const k in b) { if (b[k] === undefined) continue; if (a[k] === undefined) out.push({ op: 'set', path: path.concat(k), value: clone(b[k]) }); else if (!O.equal(a[k], b[k])) O.diff(a[k], b[k], path.concat(k), out); }
    for (const k in a) if (a[k] !== undefined && b[k] === undefined) out.push({ op: 'set', path: path.concat(k), value: undefined });
    return out;
  }
  if (!O.equal(a, b)) out.push({ op: 'set', path, value: clone(b) });
  return out;
};
/** what is done from WAS to ITS, done to NOW, which has gone its own way since: what the engine recorded into the song it was sent
 * (bridge.js). THERE: where a place of WAS is in NOW, null when it is gone @type {S88OpsApi['follow']} */
O.follow = (was, its, now, there = path => path) => {
  /** @type {Map<string, Path>} */ const notes = new Map();
  for (const op of O.diff(was, its)) {
    const { path } = op;
    if (path[0] === 'tracks' && path[2] === 'patterns' && path[4] === 'notes') { notes.set(path.slice(0, 5).join(), path.slice(0, 5)); continue; }
    // (what the screen has written there itself since stays)
    const to = there(path);
    if (!to || !O.equal(O.get(was, path), O.get(now, to))) continue;
    try { now = O.apply(now, { ...op, path: to }); } catch { /* its place is gone */ }
  }
  for (const path of notes.values()) {
    const to = there(path), here = to && O.get(now, to), a = O.get(was, path) || [], b = O.get(its, path) || [];
    if (!to || !Array.isArray(here)) continue;
    // (note by note, where the pattern has been changed here too)
    const text = (/** @type {any[]} */ l) => new Set(l.map(n => JSON.stringify(n))), old = text(a), young = text(b);
    const next = O.equal(here, a) ? b : here.filter(n => !old.has(JSON.stringify(n)) || young.has(JSON.stringify(n)));
    const have = text(next);
    now = O.apply(now, O.set(to, next === b ? O.clone(b) : next.concat(b.filter((/** @type {any} */ n) => !old.has(JSON.stringify(n)) && !have.has(JSON.stringify(n))))));
  }
  return now;
};
// shorthand for the composed edits
O.set = (path, value) => ({ op: 'set', path, value });
O.splice = (path, at, n, items) => ({ op: 'splice', path, at, n, items: items || [] });
O.insert = (path, at, ...items) => ({ op: 'splice', path, at, n: 0, items });
O.remove = (path, at, n = 1) => ({ op: 'splice', path, at, n, items: [] });
O.move = (path, at, n, to) => ({ op: 'move', path, at, n, to });
O.describe = op => op.op + ' ' + op.path.join('.') + (op.op === 'splice' ? ` @${op.at} -${op.n} +${(op.items || []).length}` : op.op === 'move' ? ` @${op.at} x${op.n} ->${op.to}` : '');

root.S88Ops = O;
if (typeof module !== 'undefined' && module.exports) module.exports = O;
})(typeof window !== 'undefined' ? window : globalThis);
