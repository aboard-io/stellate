// Minimal, strict Node.js built-in module declarations for tools/ and tests/.
// Avoids requiring @types/node while keeping zero `any` under the full strict standard.

declare namespace NodeJS {
  interface ErrnoException extends Error {
    errno?: number;
    code?: string;
    path?: string;
    syscall?: string;
  }
  interface ReadableStream {
    on(event: 'data', listener: (chunk: Uint8Array | string) => void): this;
    on(event: 'end' | 'close', listener: () => void): this;
    on(event: 'error', listener: (err: Error) => void): this;
    pipe<T>(dest: T): T;
    resume(): this;
    destroy(error?: Error): this;
    [Symbol.asyncIterator](): AsyncIterableIterator<Buffer>;
  }
  interface WritableStream {
    write(chunk: string | Uint8Array): boolean;
    end(chunk?: string | Uint8Array): void;
    on(event: 'error', listener: (err: Error) => void): this;
  }
  interface Process {
    on(event: 'exit', listener: (code: number) => void): this;
    readonly pid: number;
    readonly argv: string[];
    readonly execPath: string;
    readonly env: Record<string, string | undefined>;
    readonly versions: Readonly<Record<string, string | undefined>>;
    readonly stdout: WritableStream;
    readonly stderr: WritableStream;
    readonly platform: string;
    exitCode?: number | string | null | undefined;
    cwd(): string;
    exit(code?: number): never;
    memoryUsage(): { rss: number; heapTotal: number; heapUsed: number; external: number; arrayBuffers: number };
  }
}

declare const process: NodeJS.Process;
declare const global: typeof globalThis;
declare function setImmediate(callback: (...args: unknown[]) => void, ...args: unknown[]): unknown;
interface ImportMeta {
  readonly dirname: string;
  readonly filename: string;
}

interface Buffer extends Uint8Array {
  toString(encoding?: string, start?: number, end?: number): string;
  write(str: string, offset?: number, encoding?: string): number;
  writeUInt32LE(value: number, offset?: number): number;
  swap16(): this;
  writeBigUInt64BE(value: bigint, offset?: number): number;
  writeUInt32BE(value: number, offset?: number): number;
  writeUInt16LE(value: number, offset?: number): number;
  writeUInt16BE(value: number, offset?: number): number;
  writeInt16LE(value: number, offset?: number): number;
  writeInt16BE(value: number, offset?: number): number;
  readUInt8(offset?: number): number;
  readInt16BE(offset?: number): number;
  readUInt16BE(offset?: number): number;
  readInt32BE(offset?: number): number;
  readUInt32BE(offset?: number): number;
  readInt32LE(offset?: number): number;
  readUInt32LE(offset?: number): number;
  readUInt16LE(offset?: number): number;
  readInt16LE(offset?: number): number;
  readInt8(offset?: number): number;
  readFloatLE(offset?: number): number;
  copy(target: Uint8Array, targetStart?: number, sourceStart?: number, sourceEnd?: number): number;
  equals(otherBuffer: Uint8Array): boolean;
  indexOf(value: string | number | Uint8Array, byteOffset?: number, encoding?: string): number;
  subarray(start?: number, end?: number): Buffer;
}
declare const Buffer: {
  from(input: string | ArrayLike<number> | ArrayBufferView | ArrayBuffer, encoding?: string): Buffer;
  alloc(size: number, fill?: number | string): Buffer;
  allocUnsafe(size: number): Buffer;
  byteLength(str: string | ArrayBufferView | ArrayBuffer, encoding?: string): number;
  isBuffer(obj: unknown): obj is Buffer;
  concat(list: readonly Uint8Array[], totalLength?: number): Buffer;
};

declare module 'node:fs' {
  export interface Dirent {
    readonly name: string;
    isDirectory(): boolean;
    isFile(): boolean;
    isSymbolicLink(): boolean;
  }
  export interface Stats {
    readonly size: number;
    readonly ino: number;
    readonly birthtimeMs: number;
    readonly mtimeMs: number;
    isDirectory(): boolean;
    isFile(): boolean;
    isSymbolicLink(): boolean;
  }
  export type PathLike = string | URL;
  export function realpathSync(p: PathLike): string;
  export function existsSync(p: PathLike): boolean;
  export function statSync(p: PathLike): Stats;
  export function statSync(p: PathLike, opts: { throwIfNoEntry: false }): Stats | undefined;
  export function lstatSync(p: PathLike): Stats;
  export function readFileSync(p: PathLike | number, encoding: 'utf8' | 'utf-8'): string;
  export function readFileSync(p: PathLike | number): Buffer;
  export function writeFileSync(p: PathLike, data: string | Uint8Array, encoding?: string | {mode?:number;flag?:string}): void;
  export function mkdirSync(p: PathLike, opts?: { recursive?: boolean; mode?: number }): string | undefined;
  export function mkdtempSync(prefix: string): string;
  export function rmSync(p: PathLike, opts?: { recursive?: boolean; force?: boolean }): void;
  export function appendFileSync(p: PathLike, data: string | Uint8Array, opts?: { mode?: number }): void;
  export function cpSync(src: PathLike, dest: PathLike, options: {recursive:boolean}): void;
  export function renameSync(src: PathLike, dest: PathLike): void;
  export function unlinkSync(p: PathLike): void;
  export function copyFileSync(src: PathLike, dest: PathLike): void;
  export function symlinkSync(target: PathLike, path: PathLike, type?: string): void;
  export function readdirSync(p: PathLike, opts: { withFileTypes: true; recursive?: boolean }): Dirent[];
  export function readdirSync(p: PathLike, opts?: { withFileTypes?: false; recursive?: boolean }): string[];
  export function createReadStream(p: PathLike, opts?: { start?: number; end?: number }): NodeJS.ReadableStream;
  const fsDefault: {
    realpathSync: typeof realpathSync;
    existsSync: typeof existsSync;
    statSync: typeof statSync;
    lstatSync: typeof lstatSync;
    readFileSync: typeof readFileSync;
    writeFileSync: typeof writeFileSync;
    mkdirSync: typeof mkdirSync;
    mkdtempSync: typeof mkdtempSync;
    rmSync: typeof rmSync;
    appendFileSync: typeof appendFileSync;
    cpSync: typeof cpSync;
    renameSync: typeof renameSync;
    unlinkSync: typeof unlinkSync;
    copyFileSync: typeof copyFileSync;
    symlinkSync: typeof symlinkSync;
    readdirSync: typeof readdirSync;
    createReadStream: typeof createReadStream;
  };
  export default fsDefault;
}

declare module 'node:fs/promises' {
  import type { Dirent, PathLike, Stats } from 'node:fs';
  export function readFile(p: PathLike, encoding: 'utf8' | 'utf-8'): Promise<string>;
  export function readFile(p: PathLike): Promise<Buffer>;
  export function writeFile(p: PathLike, data: string | Uint8Array): Promise<void>;
  export function mkdir(p: PathLike, opts?: { recursive?: boolean }): Promise<string | undefined>;
  export function rm(p: PathLike, opts?: { recursive?: boolean; force?: boolean }): Promise<void>;
  export function stat(p: PathLike): Promise<Stats>;
  export function readdir(p: PathLike, opts: { withFileTypes: true }): Promise<Dirent[]>;
  export function readdir(p: PathLike, opts?: { withFileTypes?: false }): Promise<string[]>;
}

declare module 'node:path' {
  export const sep: string;
  export function resolve(...paths: string[]): string;
  export function join(...paths: string[]): string;
  export function normalize(p: string): string;
  export function dirname(p: string): string;
  export function basename(p: string, suffix?: string): string;
  export function extname(p: string): string;
  export function relative(from: string, to: string): string;
  export function isAbsolute(p: string): boolean;
  export function parse(p: string): { root: string; dir: string; base: string; ext: string; name: string };
  export const posix: typeof pathDefault;
  const pathDefault: {
    sep: typeof sep;
    resolve: typeof resolve;
    join: typeof join;
    normalize: typeof normalize;
    dirname: typeof dirname;
    basename: typeof basename;
    extname: typeof extname;
    relative: typeof relative;
    isAbsolute: typeof isAbsolute;
    parse: typeof parse;
  };
  export default pathDefault;
}

declare module 'node:os' {
  export function availableParallelism(): number;
  export function tmpdir(): string;
  export function homedir(): string;
  export function cpus(): readonly { model: string; speed: number }[];
  export function userInfo(): { uid: number; gid: number };
  const osDefault: { userInfo: typeof userInfo; tmpdir: typeof tmpdir; cpus: typeof cpus };
  export default osDefault;
}

declare module 'worker_threads' {
  export const parentPort: { postMessage(value: unknown): void } | null;
  export const workerData: unknown;
  export class Worker {
    constructor(filename: URL, options: { workerData: unknown; argv: string[] });
    once(event: 'message', listener: (value: unknown) => void): this;
    once(event: 'error', listener: (error: Error) => void): this;
    once(event: 'exit', listener: (code: number) => void): this;
  }
}

declare module 'node:url' {
  export function fileURLToPath(url: string | URL): string;
  export function pathToFileURL(p: string): URL;
}

declare module 'node:module' {
  export function createRequire(filename: string | URL): {
    (id: string): unknown;
    resolve(id: string): string;
  };
}

declare module 'node:child_process' {
  export interface SpawnSyncOptions {
    input?: string | Uint8Array;
    env?: NodeJS.Process["env"];
    timeout?: number;
    cwd?: string;
    encoding?: 'utf8' | 'utf-8';
    maxBuffer?: number;
    stdio?: string | readonly string[];
  }
  export interface SpawnSyncResult {
    status: number | null;
    stdout: string;
    stderr: string;
    error?: Error;
  }
  export interface ChildProcess {
    readonly stdin: NodeJS.WritableStream;
    readonly stdout: NodeJS.ReadableStream;
    readonly stderr: NodeJS.ReadableStream;
    kill(signal?: string | number): boolean;
    on(event: 'error', listener: (err: Error) => void): this;
    on(event: 'close', listener: (code: number | null) => void): this;
  }
  export function spawn(
    command: string,
    args?: readonly string[],
    opts?: { cwd?: string; env?: NodeJS.Process["env"]; stdio?: string | readonly string[] }
  ): ChildProcess;
  export function spawnSync(command: string, args?: readonly string[], opts?: SpawnSyncOptions): SpawnSyncResult;
  export function execFile(
    command: string,
    args?: readonly string[],
    opts?: SpawnSyncOptions | ((err: Error | null, stdout: string, stderr: string) => void),
    cb?: (err: Error | null, stdout: string, stderr: string) => void
  ): ChildProcess;
  export function execFileSync(command: string, args: readonly string[] | undefined, opts: SpawnSyncOptions & { encoding: 'utf8' | 'utf-8' }): string;
  export function execFileSync(command: string, args?: readonly string[], opts?: SpawnSyncOptions): Buffer;
  export function execSync(command: string, opts?: SpawnSyncOptions): string;
}

declare module 'node:zlib' {
  export function createGzip(options?: { level?: number }): NodeJS.ReadableStream & NodeJS.WritableStream;
  export function crc32(data: Uint8Array, value?: number): number;
  export function deflateRawSync(buf: Uint8Array | string): Buffer;
  export function inflateRawSync(buf: Uint8Array): Buffer;
  export function gzipSync(buf: Uint8Array | string, options?: {level?:number}): Buffer;
  export function gunzipSync(buf: Uint8Array): Buffer;
  export function deflateSync(buf: Uint8Array | string, options?: {level:number}): Buffer;
  export function inflateSync(buf: Uint8Array): Buffer;
}

declare module 'node:vm' {
  export interface Context extends Record<string, unknown> {}
  export function createContext(sandbox?: Record<string, unknown>): Context;
  export function runInContext(code: string, context: Context, opts?: { filename?: string } | string): unknown;
  export function runInNewContext(code: string, sandbox?: Record<string, unknown>, opts?: { filename?: string } | string): unknown;
  export function runInThisContext(code: string, opts?: { filename?: string } | string): unknown;
  export class Script {
    constructor(code: string, opts?: { filename?: string });
    runInContext(context: Context): unknown;
    runInNewContext(sandbox?: Record<string, unknown>): unknown;
  }
}

declare module 'node:http' {
  // Vite's Connect request subclasses the Node request.
  export class IncomingMessage { constructor(socket: import('node:net').Socket); }
  export interface IncomingMessage extends NodeJS.ReadableStream {
    readonly url?: string;
    readonly method?: string;
    readonly statusCode?: number;
    readonly headers: Record<string, string | string[] | undefined>;
  }
  export type OutgoingHttpHeader = number | string | string[];
  export interface OutgoingHttpHeaders { [name: string]: OutgoingHttpHeader | undefined }
  // (a class, as a test may answer with one of its own)
  export class ServerResponse { constructor(req: IncomingMessage); }
  export interface ServerResponse {
    statusCode: number;
    readonly headersSent: boolean;
    on(event: 'close', listener: () => void): this;
    destroy(error?: Error): this;
    setHeader(name: string, value: string | number | readonly string[]): void;
    writeHead(statusCode: number, headers?: OutgoingHttpHeaders | OutgoingHttpHeader[]): this;
    writeHead(statusCode: number, statusMessage?: string, headers?: OutgoingHttpHeaders | OutgoingHttpHeader[]): this;
    write(chunk: string | Uint8Array): boolean;
    end(data?: string | Uint8Array): this;
  }
  export interface ClientRequest extends NodeJS.WritableStream {
    on(event: 'error', listener: (err: Error) => void): this;
    on(event: 'response', listener: (res: IncomingMessage) => void): this;
    on(event: 'upgrade', listener: (res: IncomingMessage, socket: unknown, head: Buffer) => void): this;
    destroy(err?: Error): this;
  }
  export interface Server {
    listen(port?: number, host?: string, cb?: () => void): this;
    listen(options: { port?: number; host?: string; backlog?: number }, cb?: () => void): this;
    address(): { port: number; address: string; family: string } | string | null;
    close(cb?: () => void): this;
    closeAllConnections(): void;
    once(event: 'error', listener: (error: Error) => void): this;
    on(event: 'upgrade', listener: (req: IncomingMessage, socket: import('node:stream').Duplex, head: Buffer) => void): this;
    on(event: 'connection', listener: (socket: import('node:stream').Duplex) => void): this;
    on(event: 'request', listener: (req: IncomingMessage, res: ServerResponse) => void): this;
    on(event: 'error', listener: (error: Error) => void): this;
    on(event: 'close', listener: () => void): this;
  }
  export function createServer(options: { keepAliveTimeout?: number }, handler?: (req: IncomingMessage, res: ServerResponse) => void): Server;
  export function createServer(handler?: (req: IncomingMessage, res: ServerResponse) => void): Server;
  export function get(options: { host?: string; port?: number; path?: string; agent?: false }, cb?: (res: IncomingMessage) => void): ClientRequest;
  export function get(url: string | URL, cb?: (res: IncomingMessage) => void): ClientRequest;
  export function request(url: string | URL | { hostname?: string; host?: string; port?: number; path?: string; method?: string; headers?: Record<string, string | number | readonly string[]> }, cb?: (res: IncomingMessage) => void): ClientRequest;
}

declare module 'node:crypto' {
  export interface Hash {
    update(data: string | Uint8Array): this;
    digest(encoding: 'hex' | 'base64'): string;
    digest(): Buffer;
  }
  export function createHash(algorithm: string): Hash;
  export function randomBytes(size: number): Buffer;
}

declare module 'node:stream' {
  export class Readable {}
  export class Writable {}
  export class Duplex {
    destroyed?: boolean;
    writableEnded?: boolean;
    on(event: 'data', listener: (chunk: Buffer) => void): this;
    on(event: 'end' | 'close', listener: () => void): this;
    on(event: 'error', listener: (err: Error) => void): this;
    once(event: 'end' | 'close' | 'drain', listener: () => void): this;
    once(event: 'error', listener: (err: Error) => void): this;
    write(chunk: string | Uint8Array): boolean;
    end(chunk?: string | Uint8Array): this;
    destroy(err?: Error): this;
    resume(): this;
  }
  export class PassThrough {}
}

declare module 'node:net' {
  export interface AddressInfo { address: string; family: string; port: number }
  import { Duplex } from 'node:stream';
  export class Socket extends Duplex {
  }
}

declare module 'node:util' {
  export function promisify<T extends (...args: never[]) => unknown>(fn: T): (...args: unknown[]) => Promise<unknown>;
  export function inspect(obj: unknown, opts?: Record<string, unknown>): string;
}

declare module 'node:assert' {
  export * from 'node:assert/strict';
  import assertDefault from 'node:assert/strict';
  export default assertDefault;
}

declare module 'node:assert/strict' {
  export function ok(value: unknown, message?: string | Error): asserts value;
  export function equal<T>(actual: unknown, expected: T, message?: string | Error): asserts actual is T;
  export function notEqual(actual: unknown, expected: unknown, message?: string | Error): void;
  export function deepEqual<T>(actual: unknown, expected: T, message?: string | Error): asserts actual is T;
  export function notDeepEqual(actual: unknown, expected: unknown, message?: string | Error): void;
  export function match(str: string, regexp: RegExp, message?: string | Error): void;
  export function doesNotMatch(str: string, regexp: RegExp, message?: string | Error): void;
  export type ErrorMatcher = RegExp | (abstract new (...args: never[]) => Error) | Record<string, unknown> | ((err: unknown) => boolean);
  export function throws(fn: () => unknown, error?: ErrorMatcher, message?: string): void;
  export function rejects(fn: Promise<unknown> | (() => Promise<unknown>), error?: ErrorMatcher, message?: string): Promise<void>;
  export function fail(message?: string | Error): never;
  const assertDefault: {
    (value: unknown, message?: string | Error): asserts value;
    ok: typeof ok;
    equal: typeof equal;
    notEqual: typeof notEqual;
    deepEqual: typeof deepEqual;
    notDeepEqual: typeof notDeepEqual;
    match: typeof match;
    doesNotMatch: typeof doesNotMatch;
    throws: typeof throws;
    rejects: typeof rejects;
    fail: typeof fail;
  };
  export default assertDefault;
}

declare module 'node:test' {
  export function after(fn: () => void | Promise<unknown>): void;
  export interface TestOptions {
    skip?: boolean | string;
    timeout?: number;
  }
  export interface TestContext {
    after(fn: () => void | Promise<unknown>): void;
    diagnostic(message: string): void;
    skip(message?: string): void;
    test(name: string, fn: (t: TestContext) => void | Promise<void>): Promise<void>;
    test(name: string, options: TestOptions, fn: (t: TestContext) => void | Promise<void>): Promise<void>;
    readonly mock: {
      timers: { enable(o?: object): void; tick(ms: number): void; reset(): void };
      method(obj: object, name: string, fn: (...args: unknown[]) => unknown): void;
    };
  }
  export function test(name: string, options: TestOptions, fn: (t: TestContext) => void | Promise<void>): void;
  export function test(name: string, fn: (t: TestContext) => void | Promise<void>): void;
  export default test;
}

declare module 'node:timers' {
  export const setTimeout: typeof globalThis.setTimeout;
  export const clearTimeout: typeof globalThis.clearTimeout;
  export const setInterval: typeof globalThis.setInterval;
  export const clearInterval: typeof globalThis.clearInterval;
}

declare module 'node:perf_hooks' {
  export const performance: typeof globalThis.performance;
}
