// The page's engine and its SPL instruments in node, for a test that plays one sound at a time.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { banks } from './banks.mjs';

/** @typedef {{ kind: string, set: { model: number } }} Part @typedef {{ parts: Part[] }} Graph */
/** @typedef {{ type: string, wave?: number, level?: number, inst?: Graph }} Op */
/** @typedef {{ name: string, ops: [Op, ...Op[]] }} Sound */
/** @typedef {{ name: string, model: number }} Model */
/** @typedef {{ physPresets: Model[] }} Meta */
/** @typedef {{ ensureReady(): Promise<boolean>, physicalInstrument(model: number): Promise<Graph>, meta: Meta }} Bridge */
/** @typedef {{ kits: { name: string }[], build(meta: Meta, make: Bridge['physicalInstrument']): { preset(name: string): Promise<{ kit: Sound[], patch: Sound }> } }} ModelKit */
/** @typedef {{ S88SplBridge?: Bridge, S88ModelKit?: ModelKit }} Page */
/** @typedef {{ _malloc(n: number): number, _free(p: number): void, HEAPU8: Uint8Array, HEAPF32: Float32Array, UTF8ToString(p: number): string, _s88_call(a: number, b: number): number, _s88_init(sr: number, n: number): void, _s88_process(n: number): void, _s88_out_left(): number, _s88_out_right(): number }} Engine */

/** @param {string} path */
export const read = path => readFileSync(new URL('../ui/' + path, import.meta.url));
/** @type {Page} */
const window = {};
/** a page file, run where only these stand @param {string} file */
function load(file) {
  runInNewContext(read(file).toString(), { window, console, performance, structuredClone, TextEncoder, TextDecoder,
    fetch: async (/** @type {string} */ path) => ({ ok: true, text: async () => read(path).toString() }) });
}
export async function instruments() {
  load('os/core/spl.js');
  load('spl-bridge.js');
  const bridge = window.S88SplBridge;
  if (!bridge) throw Error('The SPL bridge did not load');
  await bridge.ensureReady();
  return bridge;
}
export function modelKit() {
  for (const file of ['model.js', 'model-tuning.js', 'model-kit.js']) load(file);
  if (!window.S88ModelKit) throw Error('The model kit did not load');
  return window.S88ModelKit;
}

const at = resolve(process.env['S88_ENGINE_DIR'] || fileURLToPath(new URL('../ui', import.meta.url)), 's88engine');
/** @type {(opts: { wasmBinary: Uint8Array }) => Promise<Engine>} */
const create = (await import(pathToFileURL(at + '.js').href)).default;
const wasmBinary = readFileSync(at + '.wasm');
export async function engine() {
  const e = await create({ wasmBinary });
  e._s88_init(48000, 128);
  banks(e, create);
  /** @param {string} s */
  function put(s) {
    const bytes = new TextEncoder().encode(s + '\0'), ptr = e._malloc(bytes.length);
    e.HEAPU8.set(bytes, ptr);
    return ptr;
  }
  return {
    /** @param {string} name @param {...unknown} args @returns {unknown} */
    call(name, ...args) {
      const cmd = put(name), data = put(JSON.stringify(args)), result = JSON.parse(e.UTF8ToString(e._s88_call(cmd, data)));
      e._free(cmd);
      e._free(data);
      return result;
    },
    /** the next block, left and right: read it before the one after */
    block() {
      e._s88_process(128);
      const [l, r] = [e._s88_out_left() >> 2, e._s88_out_right() >> 2];
      return { left: e.HEAPF32.subarray(l, l + 128), right: e.HEAPF32.subarray(r, r + 128) };
    },
  };
}
