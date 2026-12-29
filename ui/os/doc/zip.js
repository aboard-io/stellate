// Zero-dependency pure-JS ZIP reader/writer for DAW interchange (.dawproject, .mxl, stems).
// Supports synchronous stored (method 0) read/write and asynchronous deflate-raw (method 8)
// via CompressionStream/DecompressionStream in browsers and node:zlib in Node. CRC32 verified.
// Defines S88Zip.
(function (/** @type {typeof globalThis} */ root) {
'use strict';

const enc = new TextEncoder(), dec = new TextDecoder();
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}

/** @param {Uint8Array} bytes @param {number} [seed] @returns {number} */
function crc32(bytes, seed = 0) {
  let c = (~seed) >>> 0;
  for (let i = 0; i < bytes.length; i++) c = (CRC_TABLE[(c ^ (bytes[i] ?? 0)) & 0xFF] ?? 0) ^ (c >>> 8);
  return (~c) >>> 0;
}

/** @param {Uint8Array | ArrayBuffer | ArrayBufferView | string | null | undefined} v @returns {Uint8Array} */
const toBytes = v => v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : enc.encode(String(v == null ? '' : v));
/** @param {unknown} s @returns {string} */
const normName = s => String(s || '').replace(/\\/g, '/').replace(/^\/+/, '');
/** @typedef {{ deflateRawSync?: ((b: Uint8Array) => Uint8Array) | undefined; inflateRawSync?: ((b: Uint8Array, o?: { maxOutputLength?: number }) => Uint8Array) | undefined }} NodeZlibLike */
/** @returns {NodeZlibLike | null} */
const nodeZlib = () => {
  try {
    if (!Reflect.get(globalThis, 'process') || typeof require !== 'function') return null;
    /** @type {unknown} */
    const mod = require('z' + 'lib');
    if (!mod || typeof mod !== 'object') return null;
    const deflateRawSync = Reflect.get(mod, 'deflateRawSync');
    const inflateRawSync = Reflect.get(mod, 'inflateRawSync');
    return {
      deflateRawSync: typeof deflateRawSync === 'function' ? b => new Uint8Array(deflateRawSync(b)) : undefined,
      inflateRawSync: typeof inflateRawSync === 'function' ? (b, o) => new Uint8Array(inflateRawSync(b, o)) : undefined,
    };
  } catch { return null; }
};

/** @param {Date} [when] */
function dosStamp(when = new Date()) {
  const d = when instanceof Date ? when : new Date();
  const time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((d.getSeconds() >> 1) & 31);
  const date = (Math.max(0, d.getFullYear() - 1980) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
  return { time, date };
}

/** @typedef {{ name: string; method: number; crc: number; rawLen: number; comp: Uint8Array }} PreparedZipEntry */
/** @param {PreparedZipEntry[]} prepared @param {Date} [when] @returns {Uint8Array} */
function pack(prepared, when = new Date()) {
  const { time, date } = dosStamp(when);
  /** @type {Uint8Array[]} */ const locals = [];
  /** @type {Uint8Array[]} */ const centrals = [];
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
 * @param {ZipWriteEntry[]} entries @param {Date} [when] @returns {Uint8Array} */
function write(entries, when) {
  const prep = (entries || []).map(e => {
    const raw = toBytes(e.data);
    return { name: normName(e.name), method: 0, crc: crc32(raw), rawLen: raw.length, comp: raw };
  });
  return pack(prep, when);
}

/** @param {Uint8Array} bytes @returns {Promise<Uint8Array | null>} */
async function deflateRaw(bytes) {
  const z = nodeZlib();
  if (z && z.deflateRawSync) return new Uint8Array(z.deflateRawSync(bytes));
  if (typeof CompressionStream === 'function') {
    try {
      const s = new Blob([bytes.slice()]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(s).arrayBuffer());
    } catch { return null; }
  }
  return null;
}

/** @param {ZipDirectoryEntry} e @returns {Uint8Array} */
function inflateSync(e) {
  const z = nodeZlib();
  if (!z || !z.inflateRawSync) throw new Error('This archive needs asynchronous reading');
  try {
    return z.inflateRawSync(e.slice, { maxOutputLength: Math.max(1, e.rawSize) });
  } catch {
    throw new Error('The ZIP entry is damaged or too big');
  }
}

/** @param {ZipDirectoryEntry} e @returns {Promise<Uint8Array>} */
async function inflateRaw(e) {
  if (nodeZlib()) return inflateSync(e);
  if (typeof DecompressionStream !== 'function')
    throw new Error('This device cannot unpack the archive');
  // Keep the input chunks small too. A decoder may emit all the output
  // for one chunk before the consumer gets a chance to cancel it.
  let at = 0;
  /** @type {ReadableStream<Uint8Array<ArrayBuffer>>} */
  const input = new ReadableStream({
    pull(controller) {
      if (at >= e.slice.length) { controller.close(); return; }
      controller.enqueue(e.slice.slice(at, at + 4096));
      at += 4096;
    }
  });
  const reader = input.pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const raw = new Uint8Array(e.rawSize);
  let used = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return raw.subarray(0, used);
      if (used + value.length > raw.length) {
        await reader.cancel();
        throw new Error();
      }
      raw.set(value, used);
      used += value.length;
    }
  } catch {
    throw new Error('The ZIP entry is damaged or too big');
  }
}

/** Async ZIP writer (uses deflate-raw when smaller unless entry.store is true).
 * @param {ZipWriteEntry[]} entries @param {Date} [when] @returns {Promise<Uint8Array>} */
async function writeAsync(entries, when) {
  /** @type {PreparedZipEntry[]} */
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

/** @param {Uint8Array | ArrayBuffer | ArrayBufferView | string} bytes @param {ZipReadOptions} [opts] @returns {ZipDirectoryEntry[]} */
function parseDirectory(bytes, opts = {}) {
  const u = toBytes(bytes), v = new DataView(u.buffer, u.byteOffset, u.byteLength);
  if (u.length < 22) throw new Error('Not a valid ZIP archive (too short)');
  let eocd = -1;
  const minPos = Math.max(0, u.length - 65557);
  for (let i = u.length - 22; i >= minPos; i--) {
    if (v.getUint32(i, true) !== 0x06054B50 ||
        i + 22 + v.getUint16(i + 20, true) !== u.length) continue;
    if (v.getUint32(i + 16, true) + v.getUint32(i + 12, true) !== i) continue;
    eocd = i;
    break;
  }
  if (eocd < 0) throw new Error('Not a valid ZIP archive (missing end of central directory)');
  const count = v.getUint16(eocd + 10, true);
  if (count === 65535 || v.getUint32(eocd + 4, true) || v.getUint16(eocd + 8, true) !== count)
    throw new Error('This ZIP format is not supported');
  if (count > (opts.maxEntries ?? 4096)) throw new Error('ZIP archive has too many entries');
  const cdOffset = v.getUint32(eocd + 16, true);
  /** @type {ZipDirectoryEntry[]} */ const entries = [];
  /** @type {Set<string>} */ const names = new Set();
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (p + 46 > eocd || v.getUint32(p, true) !== 0x02014B50) throw new Error('Corrupt ZIP central directory');
    const method = v.getUint16(p + 10, true);
    const crc = v.getUint32(p + 16, true);
    const compSize = v.getUint32(p + 20, true);
    const rawSize = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const localOff = v.getUint32(p + 42, true);
    if (p + 46 + nameLen > eocd || localOff + 30 > cdOffset || v.getUint32(localOff, true) !== 0x04034B50) throw new Error('Corrupt ZIP local header');
    const name = normName(dec.decode(u.subarray(p + 46, p + 46 + nameLen)));
    const lNameLen = v.getUint16(localOff + 26, true);
    const lExtraLen = v.getUint16(localOff + 28, true);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const end = dataStart + compSize;
    if (!name || name.includes('\0') || name.split('/').includes('..') ||
        names.has(name) || end > cdOffset || rawSize === 0xffffffff ||
        v.getUint16(p + 34, true) || v.getUint16(localOff + 8, true) !== method ||
        normName(dec.decode(u.subarray(localOff + 30, localOff + 30 + lNameLen))) !== name)
      throw new Error('Invalid ZIP entry');
    names.add(name);
    entries.push({ name, method, crc, compSize, rawSize, localOff, end,
      slice: u.subarray(dataStart, end) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  if (p !== eocd) throw new Error('Corrupt ZIP directory');
  let end = 0;
  for (const e of entries.slice().sort((a,b) => a.localOff - b.localOff)) {
    if (e.localOff < end) throw new Error('Overlapping ZIP entries');
    end = e.end;
  }
  return entries;
}

// Reserve before decoding. A forged small size is a hard decoder limit,
// and a forged large one cannot exceed the remaining archive budget.
/** @param {Uint8Array | ArrayBuffer | ArrayBufferView | string} bytes @param {ZipReadOptions} [opts] @returns {ZipArchive} */
function open(bytes, opts = {}) {
  /** @type {Map<string, ZipDirectoryEntry>} */ const entries = new Map();
  /** @type {Map<string, Uint8Array>} */ const files = new Map();
  for (const e of parseDirectory(bytes, opts))
    if (!e.name.endsWith('/')) entries.set(e.name, e);
  let left = opts.maxTotalBytes ?? (256 << 20);
  /** @param {ZipDirectoryEntry} e @param {number} [limit] */
  function reserve(e, limit = opts.maxBytes ?? (128 << 20)) {
    if (e.rawSize > Math.min(limit, left) || e.compSize > limit)
      throw new Error('ZIP entry is too big');
    if (e.method !== 0 && e.method !== 8)
      throw new Error('Unsupported ZIP compression method');
    if (!e.method && e.rawSize !== e.compSize) throw new Error('Wrong ZIP entry size');
    left -= e.rawSize;
  }
  /** @param {ZipDirectoryEntry} e @param {Uint8Array} raw @returns {Uint8Array} */
  function keep(e, raw) {
    if (raw.length !== e.rawSize) throw new Error('Wrong ZIP entry size');
    if (!(opts.skipZeroCrc && !e.crc) && crc32(raw) !== e.crc)
      throw new Error('CRC32 mismatch in ZIP entry');
    files.set(e.name, raw);
    return raw;
  }
  /** @param {string} name @param {number} [limit] @returns {Promise<Uint8Array | undefined>} */
  async function get(name, limit) {
    const e = entries.get(normName(name));
    if (!e) return undefined;
    if (files.has(e.name)) return files.get(e.name);
    reserve(e, limit);
    return keep(e, e.method ? await inflateRaw(e) : e.slice.slice());
  }
  function sync() {
    for (const e of entries.values()) {
      reserve(e);
      keep(e, e.method ? inflateSync(e) : e.slice.slice());
    }
    return files;
  }
  return { names: [...entries.keys()], get, files, sync };
}

/** @param {Uint8Array | ArrayBuffer | ArrayBufferView | string} bytes @param {ZipReadOptions} [opts] @returns {Map<string, Uint8Array>} */
function read(bytes, opts = {}) {
  return open(bytes, opts).sync();
}

/** @param {Uint8Array | ArrayBuffer | ArrayBufferView | string} bytes @param {ZipReadOptions} [opts] @returns {Promise<Map<string, Uint8Array>>} */
async function readAsync(bytes, opts = {}) {
  const archive = open(bytes, opts);
  for (const name of archive.names) await archive.get(name);
  return archive.files;
}

/** @param {Uint8Array | ArrayBuffer | ArrayBufferView | string} bytes @returns {boolean} */
const isZip = bytes => {
  const u = toBytes(bytes);
  return u.length >= 4 && u[0] === 0x50 && u[1] === 0x4B && (u[2] === 0x03 || u[2] === 0x05 || u[2] === 0x07);
};

/** @type {S88ZipApi} */
const api = { crc32, isZip, write, writeAsync, read, readAsync, open, parseDirectory };
root.S88Zip = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
