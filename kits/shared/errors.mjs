// Shared typed boundary errors for Stellate 88 SDK kits (MIT).
// Every error carries a machine-readable code, a field path, and a plain sentence.

/**
 * @typedef {import('./errors.d.ts').KitErrorCode} KitErrorCode
 * @typedef {import('./errors.d.ts').AnyKitError} AnyKitError
 */

const KIT_ERROR_CODES = new Set([
  'INVALID_TYPE',
  'OUT_OF_RANGE',
  'INVALID_FORMAT',
  'MISSING_FIELD',
  'UNKNOWN_FIELD',
  'DUPLICATE_VALUE',
  'UNKNOWN_VALUE',
  'CYCLE',
  'DISPOSED',
  'UNSUPPORTED_ENV',
  'UNSUPPORTED_OPERATION',
  'IO_ERROR',
  'SYNTAX_ERROR',
]);

/** General SDK boundary error with code, path, and a plain sentence. */
export class KitError extends Error {
  /** @readonly @type {KitErrorCode} */
  code;
  /** @readonly @type {string} */
  path;
  /**
   * @param {KitErrorCode} code
   * @param {string} path
   * @param {string} message
   * @param {ErrorOptions} [options]
   */
  constructor(code, path, message, options) {
    super(message, options);
    this.name = 'KitError';
    this.code = code;
    this.path = path;
  }
}

/** Type mismatch at an SDK boundary (extends TypeError). */
export class KitTypeError extends TypeError {
  /** @readonly @type {KitErrorCode} */
  code;
  /** @readonly @type {string} */
  path;
  /**
   * @param {KitErrorCode} code
   * @param {string} path
   * @param {string} message
   * @param {ErrorOptions} [options]
   */
  constructor(code, path, message, options) {
    super(message, options);
    this.name = 'KitTypeError';
    this.code = code;
    this.path = path;
  }
}

/** Range or numeric domain error at an SDK boundary (extends RangeError). */
export class KitRangeError extends RangeError {
  /** @readonly @type {KitErrorCode} */
  code;
  /** @readonly @type {string} */
  path;
  /**
   * @param {KitErrorCode} code
   * @param {string} path
   * @param {string} message
   * @param {ErrorOptions} [options]
   */
  constructor(code, path, message, options) {
    super(message, options);
    this.name = 'KitRangeError';
    this.code = code;
    this.path = path;
  }
}

/** Parse or syntax error at an SDK boundary (extends SyntaxError). */
export class KitSyntaxError extends SyntaxError {
  /** @readonly @type {KitErrorCode} */
  code;
  /** @readonly @type {string} */
  path;
  /**
   * @param {KitErrorCode} code
   * @param {string} path
   * @param {string} message
   * @param {ErrorOptions} [options]
   */
  constructor(code, path, message, options) {
    super(message, options);
    this.name = 'KitSyntaxError';
    this.code = code;
    this.path = path;
  }
}

/**
 * Type guard for any typed Stellate SDK error carrying code and path.
 * @param {unknown} error
 * @returns {error is AnyKitError}
 */
export function isKitError(error) {
  if (!(error instanceof Error)) return false;
  return 'code' in error && typeof error.code === 'string'
    && KIT_ERROR_CODES.has(error.code)
    && 'path' in error && typeof error.path === 'string';
}

/**
 * Preserve the original rejection, including non-Error throws.
 * @template T
 * @param {string} path
 * @param {() => T | Promise<T>} work
 * @returns {Promise<T>}
 */
export async function hostCall(path, work) {
  try {
    return await work();
  } catch (cause) {
    if (isKitError(cause)) throw cause;
    const detail = cause instanceof Error ? ': ' + cause.message : '';
    throw new KitError('IO_ERROR', path, path + ' failed' + detail + '.', { cause });
  }
}
