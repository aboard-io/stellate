// What these tests use of Node, and no more, so that they can be checked without a package of types. MIT
declare module 'node:test' {
  /** f may take its time: the test is over when what it gives has come */
  const test: (name: string, f: () => void | Promise<void>) => void;
  export default test;
}
declare module 'node:assert/strict' {
  /** (NoInfer: what is awaited must be what the thing can be, so a comparison that can never hold is an error here) */
  interface Assert {
    (value: unknown, message?: string): asserts value;
    ok(value: unknown, message?: string): asserts value;
    equal<const T>(actual: T, expected: NoInfer<T>, message?: string): void;
    strictEqual<const T>(actual: T, expected: NoInfer<T>, message?: string): void;
    deepEqual<const T>(actual: T, expected: NoInfer<T>, message?: string): void;
    /** (a text that is not there does not match) */
    match(value: string | undefined, pattern: RegExp, message?: string): void;
    doesNotMatch(value: string, pattern: RegExp, message?: string): void;
    throws(f: () => unknown, wanted: RegExp | (abstract new (...args: never) => Error)): void;
  }
  const assert: Assert;
  export default assert;
}
declare module 'node:fs' {
  const fs: {
    readFileSync(path: URL | string, encoding: 'utf8'): string;
    writeFileSync(path: string, text: string): void;
    existsSync(path: string): boolean;
    mkdirSync(path: string, o?: { recursive: true }): void;
    mkdtempSync(start: string): string;
    symlinkSync(to: string, at: string, kind: 'dir'): void;
    rmSync(path: string, o: { recursive: true, force: true }): void;
  };
  export default fs;
}
declare module 'node:path' {
  const path: Record<'join' | 'resolve' | 'relative' | 'dirname' | 'basename', (...parts: string[]) => string>;
  export default path;
}
declare module 'node:os' {
  const os: { tmpdir(): string };
  export default os;
}
declare module 'node:child_process' {
  export function spawnSync(file: string, args: readonly string[], o: { cwd: string, encoding: 'utf8', env: Record<string, string | undefined> }): { status: number | null, stdout: string, stderr: string };
}
declare const process: { readonly execPath: string, readonly env: Record<string, string | undefined> };
interface ImportMeta { readonly dirname: string }
declare module 'node:module' {
  export function createRequire(from: string): (name: string) => unknown;
}
