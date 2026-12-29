/** Normalize negative zero to positive zero. */
export declare function zeroPos(n: number): number;
/** True when value is a non-null, non-array object (including null-prototype maps). */
export declare function isRecord(value: unknown): value is Record<string, unknown>;
/** Assert value is a non-null, non-array object without an own __proto__ property. */
export declare function assertRecord(value: unknown, path: string, label: string): Record<string, unknown>;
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
