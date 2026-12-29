/** Machine-readable error code for SDK boundary failures. */
export type KitErrorCode =
  | 'INVALID_TYPE'
  | 'OUT_OF_RANGE'
  | 'INVALID_FORMAT'
  | 'MISSING_FIELD'
  | 'UNKNOWN_FIELD'
  | 'DUPLICATE_VALUE'
  | 'UNKNOWN_VALUE'
  | 'CYCLE'
  | 'DISPOSED'
  | 'UNSUPPORTED_ENV'
  | 'UNSUPPORTED_OPERATION'
  | 'IO_ERROR'
  | 'SYNTAX_ERROR';

/** Structured error thrown by Stellate SDK kits at runtime boundaries. */
export interface KitErrorFields {
  readonly code: KitErrorCode;
  readonly path: string;
}

/** General SDK boundary error with code, path, and a plain sentence. */
export declare class KitError extends Error implements KitErrorFields {
  readonly code: KitErrorCode;
  readonly path: string;
  constructor(code: KitErrorCode, path: string, message: string, options?: ErrorOptions);
}

/** Type mismatch at an SDK boundary (extends TypeError). */
export declare class KitTypeError extends TypeError implements KitErrorFields {
  readonly code: KitErrorCode;
  readonly path: string;
  constructor(code: KitErrorCode, path: string, message: string, options?: ErrorOptions);
}

/** Range or numeric domain error at an SDK boundary (extends RangeError). */
export declare class KitRangeError extends RangeError implements KitErrorFields {
  readonly code: KitErrorCode;
  readonly path: string;
  constructor(code: KitErrorCode, path: string, message: string, options?: ErrorOptions);
}

/** Parse or syntax error at an SDK boundary (extends SyntaxError). */
export declare class KitSyntaxError extends SyntaxError implements KitErrorFields {
  readonly code: KitErrorCode;
  readonly path: string;
  constructor(code: KitErrorCode, path: string, message: string, options?: ErrorOptions);
}

/** Union of all typed SDK kit errors. */
export type AnyKitError = KitError | KitTypeError | KitRangeError | KitSyntaxError;

/** Type guard for any typed Stellate SDK error carrying code and path. */
export declare function isKitError(error: unknown): error is AnyKitError;

/** Run host work and retain its cause on failure. */
export declare function hostCall<T>(path: string, work: () => T | Promise<T>): Promise<T>;
