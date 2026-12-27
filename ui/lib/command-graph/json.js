// @ts-check
// WHAT CAN BE WRITTEN DOWN: plain JSON, frozen, and checked against a schema. State, input and answers are only this. MIT
import { near } from './faults.js';
/** @typedef {import('./index.js').Schema} Schema */

/** what has been through here, and is shared from then on @type {WeakSet<object>} */ const known = new WeakSet();

/** A frozen copy, which shares what is known already. It throws a sentence when something in it is not plain
 * @param {any} v @param {string} [at] @param {object[]} [up] @returns {any} */
function plain(v, at = 'it', up = []) {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'number') {
    if (Number.isFinite(v)) return v;
    throw Error(`${at} is ${v}. Give a number that JSON has`);
  }
  if (typeof v !== 'object') throw Error(`${at} is ${what(v)}. Give plain JSON: text, numbers, true, false, null, lists and objects`);
  if (known.has(v)) return v;
  if (up.includes(v)) throw Error(`${at} has itself in it. Give a tree, with ids in place of the way back`);
  const way = [...up, v];
  /** @type {any} */ let out;
  if (Array.isArray(v)) out = Array.from(v, (q, i) => plain(q === undefined ? null : q, `${at}[${i}]`, way));
  else {
    const p = Object.getPrototypeOf(v);
    if (p !== null && Object.getPrototypeOf(p) !== null) {
      throw Error(`${at} is a ${v.constructor?.name || 'made thing'}. Give a plain object with what is in it`);
    }
    out = {};
    for (const k of Object.keys(v)) {
      if (v[k] === undefined) continue;
      // (`__proto__` as a name is only a name)
      Object.defineProperty(out, k, { value: plain(v[k], `${at}.${k}`, way), enumerable: true });
    }
  }
  Object.freeze(out);
  known.add(out);
  return out;
}

/** the same, whatever the order of the names @param {any} a @param {any} b @returns {boolean} */
function same(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const k = Object.keys(a);
  return k.length === Object.keys(b).length && k.every(q => Object.hasOwn(b, q) && same(a[q], b[q]));
}

/** @param {any} v */
const what = v => v === null ? 'null' : Array.isArray(v) ? 'a list' : v === undefined ? 'nothing'
  : typeof v === 'string' ? `the text ${JSON.stringify(v.length > 40 ? v.slice(0, 40) + '…' : v)}`
  : typeof v === 'object' ? 'an object' : typeof v === 'function' ? 'a function' : String(v);
/** @param {Schema} s */
const kind = s => s.enum ? 'one of ' + s.enum.map(v => JSON.stringify(v)).join(', ')
  : { object: 'an object', array: 'a list', string: 'text', number: 'a number', integer: 'a whole number',
    boolean: 'true or false', null: 'null' }[/** @type {string} */ (s.type)] || 'something';

/** What is wrong with a value, as a sentence that says what to give, or ''.
 * @param {Schema | undefined} s @param {any} v @param {string} [at] @returns {string} */
function wrong(s, v, at = '') {
  if (!s) return '';
  const me = at ? `"${at}"` : 'The input', wants = `${me} is ${what(v)}. Give ${kind(s)}`;
  if (s.enum) return s.enum.some(q => same(q, v)) ? '' : wants;
  switch (s.type) {
    case undefined: return '';
    case 'null': return v === null ? '' : wants;
    case 'boolean': return typeof v === 'boolean' ? '' : wants;
    case 'string': {
      if (typeof v !== 'string') return wants;
      if (v.length < (s.minLength ?? 0)) return `${me} is too short. Give at least ${letters(s.minLength || 0)}`;
      if (v.length > (s.maxLength ?? Infinity)) return `${me} is ${letters(v.length)} long. Give at most ${s.maxLength}`;
      return '';
    }
    case 'number': case 'integer': {
      if (typeof v !== 'number' || !Number.isFinite(v) || s.type === 'integer' && !Number.isInteger(v)) return wants;
      const low = s.minimum ?? -Infinity, over = s.exclusiveMinimum ?? -Infinity, high = s.maximum ?? Infinity;
      if (v >= low && v > over && v <= high) return '';
      const from = over >= low && over > -Infinity ? `over ${over}` : low > -Infinity ? `from ${low}` : '';
      return `${me} is ${v}. Give ${kind(s)} ${[from, high < Infinity ? `${from ? 'to' : 'up to'} ${high}` : ''].filter(Boolean).join(' ')}`;
    }
    case 'array': {
      if (!Array.isArray(v)) return wants;
      if (v.length < (s.minItems ?? 0)) return `${me} has ${v.length} in it. Give at least ${s.minItems}`;
      if (v.length > (s.maxItems ?? Infinity)) return `${me} has ${v.length} in it. Give at most ${s.maxItems}`;
      for (let i = 0; i < v.length; ++i) {
        const w = wrong(s.items, v[i], `${at || 'the list'}[${i}]`);
        if (w) return w;
      }
      return '';
    }
    default: {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return wants;
      const names = Object.keys(s.properties || {}), dot = at ? at + '.' : '';
      for (const k of s.required || []) {
        if (v[k] === undefined) return `"${dot}${k}" is missing. Give ${kind(s.properties?.[k] || {})}`;
      }
      for (const k of Object.keys(v)) {
        if (!Object.hasOwn(s.properties || {}, k)) {
          if (s.additionalProperties === true) continue;
          const n = near(k, names);
          return `There is no "${dot}${k}". ` + (n ? `Write "${n}"` : names.length ? `It takes ${names.join(', ')}` : 'It takes nothing');
        }
        const w = wrong(s.properties?.[k], v[k], dot + k);
        if (w) return w;
      }
      return '';
    }
  }
}
const letters = (/** @type {number} */ n) => n === 1 ? '1 letter' : n + ' letters';

/** what is left out gets its default @param {Schema | undefined} s @param {any} v @returns {any} */
function filled(s, v) {
  if (v === undefined) return s?.default;
  if (!s?.properties || !v || typeof v !== 'object' || Array.isArray(v)) return v;
  const out = { ...v };
  for (const [k, q] of Object.entries(s.properties)) {
    const n = filled(q, v[k]);
    if (n !== undefined) out[k] = n;
  }
  return out;
}

/** Numbers from 0 to 1 that look like chance, and are the same for the same seed (mulberry32) @param {number} seed */
const chance = seed => () => { let t = seed = seed + 0x6d2b79f5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };

/** The least and the most that a number may be, where the schema says. Of whole numbers the least is one that it may be; of others what it must be
 * over is only the edge @param {Schema} s @returns {[least: number | undefined, most: number | undefined]} */
function range(s) {
  const over = s.exclusiveMinimum, whole = s.type === 'integer', l = [s.minimum, over].filter(n => n !== undefined).map(n => !whole ? n : n === over ? Math.floor(n) + 1 : Math.ceil(n));
  return [l.length ? Math.max(...l) : undefined, whole && s.maximum !== undefined ? Math.floor(s.maximum) : s.maximum];
}

/** Input that a schema takes, by chance. word: a text for a name
 * @param {Schema | undefined} s @param {() => number} rnd @param {(name: string) => string} [word] @param {string} [name]
 * @returns {any} */
function made(s, rnd, word = () => 'x', name = '') {
  if (!s) return {};
  if (s.enum) return s.enum[Math.floor(rnd() * s.enum.length)];
  const count = (/** @type {number} */ a, /** @type {number} */ b) => a + Math.floor(rnd() * (b - a + 1));
  switch (s.type) {
    case 'null': case undefined: return null;
    case 'boolean': return rnd() < 0.5;
    case 'string': return word(name).slice(0, s.maxLength ?? 400).padEnd(s.minLength ?? 0, 'x');
    case 'array': {
      const n = count(s.minItems ?? 0, Math.min(s.maxItems ?? 4, (s.minItems ?? 0) + 4));
      return Array.from({ length: n }, () => made(s.items, rnd, word, name));
    }
    case 'number': case 'integer': {
      const [least, most] = range(s), lo = least ?? Math.min(-1000, (most ?? 0) - 1000), hi = most ?? Math.max(1000, lo + 1000);
      // (from the top down, for the chance is never 1: so what is over the least is never the least)
      const x = hi - rnd() * (hi - lo);
      return s.type === 'integer' ? Math.min(hi, Math.max(lo, Math.round(x))) : x;
    }
    default: {
      const o = /** @type {Record<string, any>} */ ({});
      for (const [k, q] of Object.entries(s.properties || {})) {
        if (s.required?.includes(k) || rnd() < 0.5) o[k] = made(q, rnd, word, k);
      }
      return o;
    }
  }
}

/** A deeply frozen copy of plain objects and lists, sharing what is already frozen here. Cycles are kept safely.
 * @param {any} v @param {WeakMap<object, any>} [seen] @returns {any} */
function frozen(v, seen = new WeakMap()) {
  if (!v || typeof v !== 'object' || known.has(v)) return v;
  if (seen.has(v)) return seen.get(v);
  if (Array.isArray(v)) {
    /** @type {any[]} */ const out = [];
    seen.set(v, out);
    for (let i = 0; i < v.length; ++i) out[i] = frozen(v[i], seen);
    Object.freeze(out);
    known.add(out);
    return out;
  }
  const p = Object.getPrototypeOf(v);
  if (p !== null && Object.getPrototypeOf(p) !== null) return v;
  /** @type {Record<string, any>} */ const out = {};
  seen.set(v, out);
  for (const k of Object.keys(v)) {
    Object.defineProperty(out, k, { value: frozen(v[k], seen), enumerable: true });
  }
  Object.freeze(out);
  known.add(out);
  return out;
}

export { chance, filled, frozen, made, plain, range, same, wrong };
