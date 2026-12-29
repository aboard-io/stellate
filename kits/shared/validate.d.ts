/** JSON primitive value. */
export type JsonPrimitive = null | boolean | number | string;
/** JSON-serializable value. */
export type JsonValue = JsonPrimitive | readonly JsonValue[] | JsonObject;
/** Plain JSON object. */
export type JsonObject = { readonly [key: string]: JsonValue | undefined };

/** Normalize negative zero to positive zero. */
export declare function zeroPos(n: number): number;
/** True when value is a non-null, non-array object (including null-prototype maps). */
export declare function isRecord(value: unknown): boolean;
/** Assert value is a non-null, non-array object without an own __proto__ property. */
export declare function assertObject(value: unknown, path: string, label: string): void;
/** Assert value is a non-null, non-array object without __proto__ and return its own enumerable entries. */
export declare function readFields(value: unknown, path: string, label: string): ReadonlyMap<string, unknown>;
/** Read own enumerable entries of an optional object (empty map when undefined). */
export declare function readOptionalFields(value: unknown, path: string, label: string): ReadonlyMap<string, unknown>;
/** Read an own property from an unknown value without prototype lookup. */
export declare function ownProp(value: unknown, key: string): unknown;
/** Read an error's string `code` property if present (e.g. 'ENOENT'). */
export declare function errorCode(error: unknown): string | undefined;
/** Assert value is a finite number (rejects NaN, Infinity, non-numbers). */
export declare function assertFiniteNumber(value: unknown, path: string, label: string): number;
/** Assert value is a finite number within [min, max]. */
export declare function assertNumberInRange(value: unknown, min: number, max: number, path: string, label: string): number;
/** Assert value is a safe integer within [min, max]. */
export declare function assertSafeInteger(value: unknown, min: number, max: number, path: string, label: string): number;
/** Assert value is a non-empty, non-whitespace string. */
export declare function assertNonEmptyString(value: unknown, path: string, label: string): string;
/** Assert value is a dense (non-sparse) array. */
export declare function assertDenseArray(value: unknown, path: string, label: string): readonly unknown[];
/** Assert a value graph contains no circular object or array references. */
export declare function assertAcyclic(value: unknown, path: string): void;
/** Recursively freeze an object or array graph without failing on cycles. */
export declare function deepFreeze<T>(value: T): Readonly<T>;
