// Zero-dependency pure-JS ZIP reader/writer for DAW interchange (.dawproject, .mxl, stems).
// Supports synchronous stored (method 0) read/write and asynchronous deflate-raw (method 8)
// via CompressionStream/DecompressionStream in browsers and node:zlib in Node. CRC32 verified.
// Defines S88Zip.
(function (root) {
'use strict';

const enc = new TextEncoder(), dec = new TextDecoder();
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}

/** @param {Uint8Array} bytes @param {number} [seed] */
function crc32(bytes, seed = 0) {
  let c = (~seed) >>> 0;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (~c) >>> 0;
}

const toBytes = v => v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : enc.encode(String(v == null ? '' : v));
const normName = s => String(s || '').replace(/\\/g, '/').replace(/^\/+/, '');
const nodeZlib = () => { try { return /** @type {any} */ (globalThis).process && typeof require === 'function' ? require('z' + 'lib') : null; } catch { return null; } };

function dosStamp(when = new Date()) {
  const d = when instanceof Date ? when : new Date();
  const time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((d.getSeconds() >> 1) & 31);
  const date = (Math.max(0, d.getFullYear() - 1980) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
  return { time, date };
}

function pack(prepared, when = new Date()) {
  const { time, date } = dosStamp(when), locals = [], centrals = [];
  let offset = 0;
  for (const e of prepared) {
    const nm = enc.encode(e.name), data = e.comp;
    const lh = new Uint8Array(30 + nm.length), lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034B50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, e.method, true);
    lv.setUint16(10, time, true);
    lv.setUint16(12, date, true);
    lv.setUint32(14, e.crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, e.rawLen, true);
    lv.setUint16(26, nm.length, true);
    lh.set(nm, 30);
    locals.push(lh, data);

    const ch = new Uint8Array(46 + nm.length), cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014B50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, e.method, true);
    cv.setUint16(12, time, true);
    cv.setUint16(14, date, true);
    cv.setUint32(16, e.crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, e.rawLen, true);
    cv.setUint16(28, nm.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nm, 46);
    centrals.push(ch);

    offset += lh.length + data.length;
    if (offset > 0xFFFFFFFF) throw new Error('ZIP archive exceeds 4 GB limit');
  }
  const cdSize = centrals.reduce((a, b) => a + b.length, 0);
  const eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054B50, true);
  ev.setUint16(8, prepared.length, true);
  ev.setUint16(10, prepared.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const total = offset + cdSize + eocd.length, out = new Uint8Array(total);
  let p = 0;
  for (const part of locals) { out.set(part, p); p += part.length; }
  for (const part of centrals) { out.set(part, p); p += part.length; }
  out.set(eocd, p);
  return out;
}

/** Synchronous stored (method 0) ZIP writer.
 * @param {{name:string, data:Uint8Array|ArrayBuffer|string}[]} entries @param {Date} [when] */
function write(entries, when) {
  const prep = (entries || []).map(e => {
    const raw = toBytes(e.data);
    return { name: normName(e.name), method: 0, crc: crc32(raw), rawLen: raw.length, comp: raw };
  });
  return pack(prep, when);
}

async function deflateRaw(bytes) {
  const z = nodeZlib();
  if (z && z.deflateRawSync) return new Uint8Array(z.deflateRawSync(bytes));
  if (typeof CompressionStream === 'function') {
    try {
      const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(s).arrayBuffer());
    } catch { return null; }
  }
  return null;
}

async function inflateRaw(bytes) {
  const z = nodeZlib();
  if (z && z.inflateRawSync) return new Uint8Array(z.inflateRawSync(bytes));
  if (typeof DecompressionStream === 'function') {
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  throw new Error('This runtime cannot decompress deflate-raw ZIP entries');
}

/** Async ZIP writer (uses deflate-raw when smaller unless entry.store is true).
 * @param {{name:string, data:Uint8Array|ArrayBuffer|string, store?:boolean}[]} entries @param {Date} [when] */
async function writeAsync(entries, when) {
  const prep = [];
  for (const e of entries || []) {
    const raw = toBytes(e.data), name = normName(e.name), crc = crc32(raw);
    if (!e.store && raw.length >= 64 && !/\.(wav|flac|mp3|m4a|ogg|png|zip|gz)$/i.test(name)) {
      const d = await deflateRaw(raw);
      if (d && d.length < raw.length) {
        prep.push({ name, method: 8, crc, rawLen: raw.length, comp: d });
        continue;
      }
    }
    prep.push({ name, method: 0, crc, rawLen: raw.length, comp: raw });
  }
  return pack(prep, when);
}

function parseDirectory(bytes, opts = {}) {
  const u = toBytes(bytes), v = new DataView(u.buffer, u.byteOffset, u.byteLength);
  if (u.length < 22) throw new Error('Not a valid ZIP archive (too short)');
  let eocd = -1;
  const minPos = Math.max(0, u.length - 65557);
  for (let i = u.length - 22; i >= minPos; i--) {
    if (v.getUint32(i, true) === 0x06054B50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Not a valid ZIP archive (missing end of central directory)');
  const count = v.getUint16(eocd + 10, true);
  if (opts.maxEntries && count > opts.maxEntries) throw new Error('ZIP archive has too many entries');
  const cdOffset = v.getUint32(eocd + 16, true);
  const entries = [];
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (p + 46 > u.length || v.getUint32(p, true) !== 0x02014B50) throw new Error('Corrupt ZIP central directory');
    const method = v.getUint16(p + 10, true);
    const crc = v.getUint32(p + 16, true);
    const compSize = v.getUint32(p + 20, true);
    const rawSize = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const localOff = v.getUint32(p + 42, true);
    if (p + 46 + nameLen > u.length || localOff + 30 > u.length || v.getUint32(localOff, true) !== 0x04034B50) throw new Error('Corrupt ZIP local header');
    const name = normName(dec.decode(u.subarray(p + 46, p + 46 + nameLen)));
    const lNameLen = v.getUint16(localOff + 26, true);
    const lExtraLen = v.getUint16(localOff + 28, true);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    if (dataStart + compSize > u.length) throw new Error('Truncated ZIP entry: ' + name);
    if (opts.maxBytes && (rawSize > opts.maxBytes || compSize > opts.maxBytes)) throw new Error('ZIP entry is too big: ' + name);
    entries.push({ name, method, crc, compSize, rawSize, slice: u.subarray(dataStart, dataStart + compSize) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

/** Synchronous ZIP reader (supports method 0 stored, and method 8 in Node via zlib).
 * @param {Uint8Array|ArrayBuffer} bytes @returns {Map<string, Uint8Array>} */
function read(bytes) {
  const out = new Map(), z = nodeZlib();
  for (const e of parseDirectory(bytes)) {
    if (e.name.endsWith('/')) continue;
    let raw;
    if (e.method === 0) raw = e.slice.slice();
    else if (e.method === 8 && z && z.inflateRawSync) raw = new Uint8Array(z.inflateRawSync(e.slice));
    else throw new Error('Entry "' + e.name + '" uses compression method ' + e.method + '; use readAsync()');
    const got = crc32(raw);
    if (got !== e.crc) throw new Error('CRC32 mismatch in ZIP entry: ' + e.name);
    out.set(e.name, raw);
  }
  return out;
}

/** Async ZIP reader (supports method 0 stored and method 8 deflate-raw everywhere).
 * @param {Uint8Array|ArrayBuffer} bytes @param {{maxBytes?:number, maxEntries?:number, skipZeroCrc?:boolean}} [opts] @returns {Promise<Map<string, Uint8Array>>} */
async function readAsync(bytes, opts = {}) {
  const out = new Map();
  for (const e of parseDirectory(bytes, opts)) {
    if (e.name.endsWith('/')) continue;
    let raw;
    if (e.method === 0) raw = e.slice.slice();
    else if (e.method === 8) raw = await inflateRaw(e.slice);
    else throw new Error('Unsupported ZIP compression method ' + e.method + ' in ' + e.name);
    if (opts.maxBytes && raw.length > opts.maxBytes) throw new Error('ZIP entry is too big: ' + e.name);
    const got = crc32(raw);
    if (got !== e.crc && !(opts.skipZeroCrc && e.crc === 0)) throw new Error('CRC32 mismatch in ZIP entry: ' + e.name);
    out.set(e.name, raw);
  }
  return out;
}

const isZip = bytes => {
  const u = toBytes(bytes);
  return u.length >= 4 && u[0] === 0x50 && u[1] === 0x4B && (u[2] === 0x03 || u[2] === 0x05 || u[2] === 0x07);
};

const api = { crc32, isZip, write, writeAsync, read, readAsync, parseDirectory };
root.S88Zip = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
