// Shared runtime boundary validators for Stellate 88 SDK kits (MIT).
import { KitRangeError, KitTypeError } from './errors.mjs';

/**
 * Normalize negative zero to positive zero.
 * @param {number} n
 * @returns {number}
 */
export function zeroPos(n) {
  return Object.is(n, -0) ? 0 : n;
}

/**
 * True when value is a non-null, non-array object (including null-prototype maps).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Assert value is a non-null, non-array object without an own __proto__ property.
 * @param {unknown} value
 * @param {string} path
 * @param {string} label
 * @returns {void}
 */
export function assertObject(value, path, label) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new KitTypeError('INVALID_TYPE', path, `${label} must be an object.`);
  }
  if (Object.hasOwn(value, '__proto__')) {
    throw new KitTypeError('UNKNOWN_FIELD', path ? `${path}.__proto__` : '__proto__', `${label} must not define an own __proto__ property.`);
  }
}

/**
 * Assert value is a non-null, non-array object without __proto__ and return its own enumerable entries.
 * @param {unknown} value
 * @param {string} path
 * @param {string} label
 * @returns {ReadonlyMap<string, unknown>}
 */
export function readFields(value, path, label) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new KitTypeError('INVALID_TYPE', path, `${label} must be an object.`);
  }
  if (Object.hasOwn(value, '__proto__')) {
    throw new KitTypeError('UNKNOWN_FIELD', path ? `${path}.__proto__` : '__proto__', `${label} must not define an own __proto__ property.`);
  }
  return new Map(Object.entries(value));
}

/**
 * Read own enumerable entries of an optional object (empty map when undefined).
 * @param {unknown} value
 * @param {string} path
 * @param {string} label
 * @returns {ReadonlyMap<string, unknown>}
 */
export function readOptionalFields(value, path, label) {
  return value === undefined ? new Map() : readFields(value, path, label);
}

/**
 * Read an own property from an unknown value without prototype lookup.
 * @param {unknown} value
 * @param {string} key
 * @returns {unknown}
 */
export function ownProp(value, key) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  return Object.hasOwn(value, key) ? Reflect.get(value, key) : undefined;
}

/**
 * Read an error's string `code` property if present (e.g. 'ENOENT').
 * @param {unknown} error
 * @returns {string | undefined}
 */
export function errorCode(error) {
  if (typeof error !== 'object' || error === null) return undefined;
  const code = Reflect.get(error, 'code');
  return typeof code === 'string' ? code : undefined;
}

/**
 * Assert value is a finite number (rejects NaN, Infinity, non-numbers).
 * @param {unknown} value
 * @param {string} path
 * @param {string} label
 * @returns {number}
 */
export function assertFiniteNumber(value, path, label) {
  if (typeof value !== 'number') {
    throw new KitTypeError('INVALID_TYPE', path, `${label} must be a number.`);
  }
  if (!Number.isFinite(value)) {
    throw new KitRangeError('OUT_OF_RANGE', path, `${label} must be a finite number.`);
  }
  return zeroPos(value);
}

/**
 * Assert value is a finite number within [min, max].
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 * @param {string} path
 * @param {string} label
 * @returns {number}
 */
export function assertNumberInRange(value, min, max, path, label) {
  const n = assertFiniteNumber(value, path, label);
  if (n < min || n > max) {
    throw new KitRangeError('OUT_OF_RANGE', path, `${label} must be between ${min} and ${max}.`);
  }
  return n;
}

/**
 * Assert value is a safe integer within [min, max].
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 * @param {string} path
 * @param {string} label
 * @returns {number}
 */
export function assertSafeInteger(value, min, max, path, label) {
  const n = assertFiniteNumber(value, path, label);
  if (!Number.isSafeInteger(n)) {
    throw new KitRangeError('OUT_OF_RANGE', path, `${label} must be a safe integer.`);
  }
  if (n < min || n > max) {
    throw new KitRangeError('OUT_OF_RANGE', path, `${label} must be an integer between ${min} and ${max}.`);
  }
  return n;
}

/**
 * Assert value is a non-empty, non-whitespace string.
 * @param {unknown} value
 * @param {string} path
 * @param {string} label
 * @returns {string}
 */
export function assertNonEmptyString(value, path, label) {
  if (typeof value !== 'string') {
    throw new KitTypeError('INVALID_TYPE', path, `${label} must be a string.`);
  }
  if (!value.trim()) {
    throw new KitTypeError('INVALID_FORMAT', path, `${label} must not be blank.`);
  }
  return value;
}

/**
 * Assert value is a dense (non-sparse) array.
 * @param {unknown} value
 * @param {string} path
 * @param {string} label
 * @returns {readonly unknown[]}
 */
export function assertDenseArray(value, path, label) {
  if (!Array.isArray(value)) {
    throw new KitTypeError('INVALID_TYPE', path, `${label} must be an array.`);
  }
  for (let i = 0; i < value.length; i++) {
    if (!Object.hasOwn(value, i)) {
      throw new KitTypeError('INVALID_TYPE', `${path}[${i}]`, `${label} must not contain sparse holes.`);
    }
  }
  return value;
}

/**
 * Assert a value graph contains no circular object or array references.
 * @param {unknown} value
 * @param {string} path
 * @returns {void}
 */
export function assertAcyclic(value, path) {
  /** @type {Set<object>} */
  const stack = new Set();
  /** @param {unknown} node @param {string} at */
  const visit = (node, at) => {
    if (typeof node !== 'object' || node === null) return;
    if (stack.has(node)) {
      throw new KitTypeError('CYCLE', at, 'Input contains a circular reference.');
    }
    stack.add(node);
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        if (Object.hasOwn(node, i)) visit(node[i], `${at}[${i}]`);
      }
    } else {
      for (const [k, v] of Object.entries(node)) {
        visit(v, at ? `${at}.${k}` : k);
      }
    }
    stack.delete(node);
  };
  visit(value, path);
}

/**
 * Recursively freeze an object or array graph without failing on cycles.
 * @template T
 * @param {T} value
 * @returns {Readonly<T>}
 */
export function deepFreeze(value) {
  /** @type {Set<object>} */
  const seen = new Set();
  /** @param {unknown} node */
  const freeze = node => {
    if (typeof node !== 'object' || node === null || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) freeze(item);
    } else if (!ArrayBuffer.isView(node)) {
      for (const item of Object.values(node)) freeze(item);
    }
    if (!Object.isFrozen(node)) Object.freeze(node);
  };
  freeze(value);
  return value;
}
