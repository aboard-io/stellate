// Is this engine the one the page is written for? node tools/targets/engine-now.mjs [folder]   (ui, or S88_ENGINE_DIR)
// An engine built from older sources still plays, but takes ten times the memory: it reads whole sound files into its heap, or makes room at once
// for all it could ever hold. A build does not go out with one (tools/targets/web.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const MB = 2 ** 20, START = 64;
/** What is wrong with it, or nothing. @param {string} dir @returns {Promise<string>} */
export async function engineIs(dir) {
  const base = path.resolve(dir, 's88engine'), make = createRequire(import.meta.url)(base + '.js');
  if (typeof make.pieces !== 'function') return 'it cannot take a sound file in pieces (S88Engine.pieces)';
  const m = await make({ wasmBinary: fs.readFileSync(base + '.wasm') });
  if (typeof m._s88_heap !== 'function') return 'it cannot say how much memory it has (_s88_heap)';
  m._s88_init(48000, 128);
  const has = m.HEAPU8.byteLength / MB;
  return has === START ? '' : 'it starts with ' + has + ' MB, not ' + START;
}
if (process.argv[1] === import.meta.filename) {
  const dir = process.argv[2] || process.env.S88_ENGINE_DIR || path.resolve(import.meta.dirname, '../../ui'), why = await engineIs(dir);
  if (why) { console.error('The engine in ' + dir + ' is not the current one: ' + why + '. Build it with wasm/build.sh, or name the folder of a current one in S88_ENGINE_DIR.'); process.exit(1); }
  console.log('The engine in ' + dir + ' is the current one'); process.exit(0);
}
