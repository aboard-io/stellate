// The film's breaker (src/vse88/Glitch.cpp, ui/video-glitch.wasm): what it writes is a JPEG, a wipe begins with the first
// picture whole and ends with the second, the same seed breaks it the same way, and the vectors it finds are the way a picture
// went.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const W = 640,
  H = 360,
  BYTES = W * H * 4;
const wasm = readFileSync(new URL('../ui/video-glitch.wasm', import.meta.url));
const { instance } = await WebAssembly.instantiate(wasm, { env: { emscripten_notify_memory_growth() {} } });
const g = /** @type {any} */ (instance.exports);
g._initialize();
g.gl_size(W, H);
const pic = i => new Uint8ClampedArray(g.memory.buffer, g.gl_pic(i), BYTES);
/** soft shapes, moved by dx and dy */
function scene(dx, dy, tint) {
  const d = new Uint8ClampedArray(BYTES);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = x - dx,
        v = y - dy,
        k = (y * W + x) * 4;
      d[k] = 128 + 60 * Math.sin(u / 17) + 50 * Math.cos(v / 23 + u / 41);
      d[k + 1] = 120 + 70 * Math.sin(v / 13 + u / 60);
      d[k + 2] = tint + 40 * Math.cos((u + v) / 29);
      d[k + 3] = 255;
    }
  return d;
}
const hash = () => pic(2).reduce((a, v) => (Math.imul(a, 31) + v) >>> 0, 7);
const a = scene(0, 0, 90),
  b = scene(40, 9, 170);

// a JPEG from its first mark to its last
const broken = seed => {
  pic(0).set(a);
  g.gl_break(40, 40, 0.8, 0.02, 0.3, 0, 0, seed);
  return hash();
};
const once = broken(5),
  file = new Uint8Array(g.memory.buffer, g.gl_file(), g.gl_fileSize()).slice();
assert.deepEqual([...file.slice(0, 3), ...file.slice(-2)], [0xff, 0xd8, 0xff, 0xff, 0xd9]);
assert.notEqual(broken(6), once, 'another seed, another breakage');
assert.equal(broken(5), once, 'the same seed, the same');

// the wipe: at its ends nothing is broken, and all of it is the one or the other
const cells = g.gl_cols() * g.gl_rows();
const take = t => {
  pic(0).set(a);
  pic(1).set(b);
  g.gl_take(32, 40, t, 0.45, 0.7, 0.05, 0.1, 0.45, 3);
  const second = new Uint8Array(g.memory.buffer, g.gl_state(), cells).filter(v => v === 1).length;
  return { broken: pic(2).filter((v, i) => i % 4 === 3 && v > 0).length, second };
};
assert.deepEqual(take(0), { broken: 0, second: 0 });
assert.deepEqual(take(1), { broken: 0, second: cells });
assert.ok(take(0.5).broken > W * H * 0.15, 'in the middle it is broken');

// motion: a picture moved by 6 and 4 is found to have been
pic(4).set(scene(0, 0, 90));
pic(5).set(scene(6, 4, 90));
g.gl_motion();
const middle = axis => {
  const v = new Int16Array(g.memory.buffer, g.gl_vectors(axis), cells),
    l = [];
  for (let y = 4; y < g.gl_rows() - 4; y++)
    for (let x = 4; x < g.gl_cols() - 4; x++) l.push(v[y * g.gl_cols() + x]);
  return Math.abs(l.sort((p, q) => p - q)[l.length >> 1]);
};
assert.deepEqual([middle(0), middle(1)], [6, 4]);

// ======================================================================= MP4 parser + Footage lifecycle lockdown
import vm from 'node:vm';

const mp4Src = readFileSync(new URL('../ui/os/video/mp4.js', import.meta.url), 'utf8');
const footSrc = readFileSync(new URL('../ui/os/video/footage.js', import.meta.url), 'utf8');
const veSrc = readFileSync(new URL('../ui/video-engine.js', import.meta.url), 'utf8');

// Helper: build minimal valid ISO-BMFF MP4 blobs for edge-case testing.
function box(type, ...parts) {
  const body = Buffer.concat(parts.map(p => (Buffer.isBuffer(p) ? p : Buffer.from(p))));
  const head = Buffer.alloc(8);
  head.writeUInt32BE(8 + body.length, 0);
  head.write(type, 4, 4, 'ascii');
  return Buffer.concat([head, body]);
}
function u32(v) { const b = Buffer.alloc(4); b.writeUInt32BE(v >>> 0, 0); return b; }
function i32(v) { const b = Buffer.alloc(4); b.writeInt32BE(v | 0, 0); return b; }
function u16(v) { const b = Buffer.alloc(2); b.writeUInt16BE(v & 0xffff, 0); return b; }
function u64(v) {
  const b = Buffer.alloc(8);
  b.writeUInt32BE(Math.floor(v / 4294967296) >>> 0, 0);
  b.writeUInt32BE((v >>> 0), 4);
  return b;
}

function buildTestMp4(opts) {
  const {
    w = 640, h = 360, scale = 30000, step = 1000, frames = 10,
    turn = 0, tkhdVer = 0, sound = false, bframes = false, cttsVer = 1,
    useCo64 = false, truncateBy = 0, sampleSize = 16, mdatOffset = 200,
  } = opts || {};
  // tkhd rotation matrix (a, b) at offset 40 (v0) or 52 (v1).
  const rotMat = [[0x00010000, 0], [0, 0x00010000], [-0x00010000, 0], [0, -0x00010000]][turn & 3];
  const tkhdHead = Buffer.alloc(tkhdVer ? 52 : 40);
  tkhdHead[0] = tkhdVer;
  const mat = Buffer.concat([i32(rotMat[0]), i32(rotMat[1]), Buffer.alloc(28)]);
  const tkhd = box('tkhd', tkhdHead, mat, Buffer.alloc(8));

  const mdhdBuf = Buffer.alloc(24);
  mdhdBuf.writeUInt32BE(scale, 12);
  const mdhd = box('mdhd', mdhdBuf);
  const hdlr = box('hdlr', Buffer.alloc(8), Buffer.from('vide', 'ascii'), Buffer.alloc(12));

  // avc1 visual sample entry (78 bytes header + avcC box)
  const avcC = box('avcC', Buffer.from([1, 0x42, 0xe0, 0x1f, 0xff, 0xe1, 0, 0]));
  const entryHead = Buffer.alloc(78);
  entryHead.writeUInt16BE(w, 24);
  entryHead.writeUInt16BE(h, 26);
  const avc1 = box('avc1', entryHead, avcC);
  const stsd = box('stsd', Buffer.alloc(4), u32(1), avc1);

  const stts = box('stts', Buffer.alloc(4), u32(1), u32(frames), u32(step));
  const stsz = box('stsz', Buffer.alloc(4), u32(sampleSize), u32(frames));
  const stsc = box('stsc', Buffer.alloc(4), u32(1), u32(1), u32(frames), u32(1));
  // Keyframe every 4 frames (1-based indices)
  const keys = [];
  for (let i = 0; i < frames; i += 4) keys.push(u32(i + 1));
  const stss = box('stss', Buffer.alloc(4), u32(keys.length), ...keys);

  let ctts = Buffer.alloc(0);
  if (bframes && frames >= 4) {
    // Reorder pattern per 4-frame mini-GOP: I(0), P(+2), B(-1), B(-1)
    const entries = [];
    for (let i = 0; i < frames; i++) {
      const m = i % 4;
      const off = m === 0 ? step : m === 1 ? step * 3 : 0;
      entries.push(u32(1), cttsVer === 0 ? u32(off) : i32(off - step));
    }
    const cttsHead = Buffer.alloc(4);
    cttsHead[0] = cttsVer;
    ctts = box('ctts', cttsHead, u32(frames), ...entries);
  }

  const mdatBodyLen = Math.max(0, frames * sampleSize - truncateBy);
  const chunkBox = useCo64
    ? box('co64', Buffer.alloc(4), u32(1), u64(mdatOffset))
    : box('stco', Buffer.alloc(4), u32(1), u32(mdatOffset));

  const stbl = box('stbl', stsd, stts, ctts, stss, stsc, stsz, chunkBox);
  const minf = box('minf', stbl);
  const mdia = box('mdia', mdhd, hdlr, minf);
  const vTrak = box('trak', tkhd, mdia);

  const extra = [];
  if (sound) {
    const sHdlr = box('hdlr', Buffer.alloc(8), Buffer.from('soun', 'ascii'), Buffer.alloc(12));
    extra.push(box('trak', box('mdia', mdhd, sHdlr, box('minf', box('stbl', stsd)))));
  }
  const ftyp = box('ftyp', Buffer.from('isom\0\0\0\0isom', 'ascii'));
  const moov = box('moov', vTrak, ...extra);
  if (useCo64) {
    // Sparse virtual Blob for 1-hour footage (never allocates gigabytes in RAM!).
    const full = Buffer.concat([ftyp, moov]);
    const totalSize = mdatOffset + mdatBodyLen;
    return {
      size: totalSize,
      type: 'video/mp4',
      slice(a, b) {
        const lo = Math.max(0, a | 0);
        const hi = Math.min(totalSize, b == null ? totalSize : b);
        return {
          async arrayBuffer() {
            const len = Math.max(0, hi - lo);
            const buf = new Uint8Array(len);
            if (lo < full.length) buf.set(full.subarray(lo, Math.min(full.length, hi)), 0);
            return buf.buffer;
          },
        };
      },
    };
  }
  const padLen = Math.max(0, mdatOffset - (ftyp.length + moov.length + 8));
  const pad = padLen > 0 ? box('free', Buffer.alloc(Math.max(0, padLen - 8))) : Buffer.alloc(0);
  // Recalculate exact chunk offset right after ftyp + moov + mdat header.
  const pre = Buffer.concat([ftyp, moov]);
  const realOffset = pre.length + 8;
  // Patch stco with exact offset
  const stcoIdx = pre.indexOf(Buffer.from('stco', 'ascii'));
  pre.writeUInt32BE(realOffset, stcoIdx + 12);
  const mdat = box('mdat', Buffer.alloc(mdatBodyLen));
  const raw = Buffer.concat([pre, mdat]);
  return new Blob([raw], { type: 'video/mp4' });
}

// Run MP4 + Footage + clipTime inside an isolated sandbox with mock VideoDecoder + IndexedDB.
{
  const idbStore = new Map();
  let quotaFail = false;
  const makeReq = fn => {
    const req = { result: undefined, error: null, onsuccess: null, onerror: null };
    queueMicrotask(() => {
      try {
        req.result = fn();
        if (req.onsuccess) req.onsuccess();
      } catch (e) {
        req.error = e;
        if (req.onerror) req.onerror();
      }
    });
    return req;
  };
  const mockIdb = {
    open() {
      const req = { result: null, error: null, onupgradeneeded: null, onsuccess: null, onerror: null };
      const db = {
        objectStoreNames: { contains: () => true },
        createObjectStore: () => {},
        transaction() {
          const tx = { oncomplete: null, onerror: null, onabort: null, error: null };
          const settle = fn => {
            const r = { result: undefined, error: null };
            queueMicrotask(() => {
              try {
                r.result = fn();
                if (tx.oncomplete) tx.oncomplete();
              } catch (e) {
                tx.error = r.error = e;
                if (tx.onerror) tx.onerror();
              }
            });
            return r;
          };
          tx.objectStore = () => ({
            get: id => settle(() => idbStore.get(id)),
            getAll: () => settle(() => [...idbStore.values()]),
            put: val => settle(() => {
              if (quotaFail) {
                const err = new Error('QuotaExceeded');
                err.name = 'QuotaExceededError';
                throw err;
              }
              idbStore.set(val.id, val);
              return val.id;
            }),
            delete: id => settle(() => { idbStore.delete(id); }),
          });
          return tx;
        },
      };
      queueMicrotask(() => {
        req.result = db;
        if (req.onsuccess) req.onsuccess();
      });
      return req;
    },
  };

  class MockEncodedVideoChunk {
    constructor(o) { Object.assign(this, o); }
  }
  class MockVideoDecoder {
    constructor(o) {
      this._cb = o;
      this.state = 'unconfigured';
      this._q = [];
    }
    static async isConfigSupported() { return { supported: true }; }
    configure(cfg) { this._cfg = cfg; this.state = 'configured'; }
    decode(chunk) {
      this._q.push(chunk);
      queueMicrotask(() => {
        if (this.state === 'closed') return;
        const c = this._q.shift();
        if (!c) return;
        this._cb.output({
          timestamp: c.timestamp,
          displayWidth: this._cfg.codedWidth,
          displayHeight: this._cfg.codedHeight,
          close() {},
        });
      });
    }
    async flush() {
      await new Promise(ok => setTimeout(ok, 2));
    }
    close() { this.state = 'closed'; this._q.length = 0; }
  }

  const hostSays = [];
  const clipsMap = new Map();
  const sb = {
    window: null,
    navigator: { deviceMemory: 8, userAgent: 'Node', storage: { estimate: async () => ({ quota: 1e9, usage: 1e6 }) } },
    indexedDB: mockIdb,
    VideoDecoder: MockVideoDecoder,
    EncodedVideoChunk: MockEncodedVideoChunk,
    S88Host: { say: m => hostSays.push(m) },
    Blob,
    DataView,
    Uint8Array,
    Uint8ClampedArray,
    Int32Array,
    Float64Array,
    ArrayBuffer,
    Map,
    Set,
    Promise,
    Error,
    Math,
    Number,
    String,
    Object,
    Array,
    JSON,
    Date,
    RegExp,
    btoa,
    crypto: globalThis.crypto,
    setTimeout,
    clearTimeout,
    isFinite,
    fetch: async url => {
      if (url === 'clips/index.json') {
        return { ok: true, json: async () => [...clipsMap.keys()].map(id => ({ id, name: id, file: id + '.mp4', w: 640, h: 360, fps: 30, secs: 1 })) };
      }
      if (url.startsWith('clips/')) {
        const id = url.slice(6, -4);
        const blob = clipsMap.get(id);
        return blob ? { ok: true, blob: async () => blob } : { ok: false };
      }
      if (url.startsWith('data:')) {
        const b64Part = url.split(',')[1] || '';
        const buf = Buffer.from(b64Part, 'base64');
        return { ok: true, blob: async () => new Blob([buf], { type: 'video/mp4' }) };
      }
      return { ok: false };
    },
  };
  sb.window = sb;
  vm.runInNewContext(mp4Src, sb);
  vm.runInNewContext(footSrc, sb);
  vm.runInNewContext(veSrc, sb);

  const Mp4 = sb.S88Mp4;
  const F = sb.S88Footage;
  const VE = sb.S88VideoEngine;

  // 1. Real built-in clip parsing
  const clockBuf = readFileSync(new URL('../ui/clips/f-clock.mp4', import.meta.url));
  const clockMeta = await Mp4.read(new Blob([clockBuf], { type: 'video/mp4' }));
  assert.equal(clockMeta.samples.length, 128);
  assert.ok(Math.abs(clockMeta.secs - 128 / 24) < 0.01);

  // 2. Odd rate (23.976 fps = 24000/1001)
  const oddBlob = buildTestMp4({ scale: 24000, step: 1001, frames: 24, sound: false });
  const odd = await Mp4.read(oddBlob);
  assert.ok(Math.abs(odd.secs - (24 * 1001) / 24000) < 1e-4, '23.976 fps exact duration');
  assert.equal(odd.sound, false, 'no sound detected cleanly');

  // 3. With sound
  const withSound = await Mp4.read(buildTestMp4({ frames: 8, sound: true }));
  assert.equal(withSound.sound, true);

  // 4. Rotation (0, 90, 180, 270) for tkhd v0 and v1
  for (const ver of [0, 1]) {
    for (const turn of [0, 1, 2, 3]) {
      const m = await Mp4.read(buildTestMp4({ frames: 4, turn, tkhdVer: ver }));
      assert.equal(m.turn, turn, `rotation turn=${turn} tkhd v${ver}`);
    }
  }

  // 5. 1-frame film keeps its true stts duration (e.g. 2.5s)
  const oneFrame = await Mp4.read(buildTestMp4({ scale: 1000, step: 2500, frames: 1 }));
  assert.equal(oneFrame.samples.length, 1);
  assert.ok(Math.abs(oneFrame.secs - 2.5) < 1e-4, '1-frame film duration from stts');

  // 6. Broken / truncated end trims missing trailing frames cleanly
  const brokenEnd = await Mp4.read(buildTestMp4({ frames: 12, sampleSize: 32, truncateBy: 80 }));
  assert.equal(brokenEnd.truncated, true);
  assert.equal(brokenEnd.samples.length, 9, '3 incomplete trailing frames trimmed cleanly');

  // 7. B-frames (ctts v0 unsigned & v1 signed): decoded in one pass without redundant resets
  for (const ver of [0, 1]) {
    const bfBlob = buildTestMp4({ frames: 12, bframes: true, cttsVer: ver });
    const bf = await Mp4.read(bfBlob);
    assert.equal(bf.samples.length, 12);
    assert.equal(Math.min(...bf.samples.map(s => s.time)), 0);
  }
  clipsMap.set('bframe', buildTestMp4({ frames: 16, bframes: true, cttsVer: 1 }));
  F._reset();
  const bfFilm = F.film('bframe');
  const resetsBefore = F.stats.resets;
  const s3 = await bfFilm.exact(0.1, 1, 'bf');
  assert.ok(s3 && s3.i === 3);
  const s1 = await bfFilm.exact(0.0334, 1, 'bf');
  assert.ok(s1 && s1.i === 1);
  assert.ok(F.stats.resets - resetsBefore <= 2, 'B-frame window should not thrash resets');

  // 8. 1-hour footage (108,000 frames @ 30fps, 64-bit co64, sparse blob never reading mdat)
  const tHr = performance.now();
  const hourBlob = buildTestMp4({ scale: 30, step: 1, frames: 108000, useCo64: true, sampleSize: 4096, mdatOffset: 1 << 20 });
  const hourMeta = await Mp4.read(hourBlob);
  assert.equal(hourMeta.samples.length, 108000);
  assert.ok(Math.abs(hourMeta.secs - 3600) < 0.01, '1-hour film parsed accurately');
  assert.ok(performance.now() - tHr < 1500, '1-hour table parse stays fast');

  // 9. 40 clips on the line: global decoder pool capped at maxDecoders(4), memory <= BYTES, all closed
  F._reset();
  F.maxDecoders(4);
  F.room(12 << 20);
  for (let i = 0; i < 40; i++) {
    clipsMap.set('clip' + i, buildTestMp4({ w: 320, h: 180, frames: 20, scale: 30, step: 1 }));
  }
  for (let i = 0; i < 40; i++) {
    const f = F.film('clip' + i);
    const sh = await f.exact(0.2, 1, 'lane' + i);
    assert.ok(sh && sh.w === 320);
  }
  // Concurrent decode burst across 12 films must also stay <= maxDecoders(4)
  const burst = await Promise.all(
    Array.from({ length: 12 }, (_, i) => F.film('clip' + i).exact(0.4, 1, 'burst' + i))
  );
  assert.ok(burst.every(sh => sh && sh.i === 12), 'all 12 concurrent exact() decodes resolved');
  assert.ok(F.stats.peakDecoders <= 4, 'global decoder pool capped at 4 across 40 clips, got ' + F.stats.peakDecoders);
  assert.ok(F.stats.closedDecoders > 0, 'decoders reclaimed and closed across clips');
  assert.ok(F.stats.bytes <= 12 << 20, 'frame cache memory strictly bounded');
  // Forward + reverse reuse on one film
  const rFilm = F.film('clip0');
  const revShot = await rFilm.exact(0.5, -1, 'rev');
  assert.ok(revShot && revShot.i === 15);
  const revPrev = await rFilm.exact(0.4, -1, 'rev');
  assert.ok(revPrev && revPrev.i === 12);
  F.close();
  assert.equal(F.stats.openDecoders, 0, 'all decoders closed cleanly');

  // 10. clipTime speed, reverse, loops (LOOP, PING, HOLD, ONCE)
  assert.equal(VE.clipTime({ loop: 'ONCE', rate: 1 }, 2, 3, 6), null, 'ONCE returns null after end');
  assert.ok(VE.clipTime({ loop: 'HOLD', rate: 1 }, 2, 5, 10).at > 1.99, 'HOLD holds last frame');
  const pingRev = VE.clipTime({ loop: 'PING', rate: 1 }, 2, 2.5, 5);
  assert.ok(Math.abs(pingRev.at - 1.5) < 1e-3 && pingRev.dir === -1, 'PING reverses cleanly');
  const revClip = VE.clipTime({ loop: 'LOOP', rate: 2, rev: true }, 4, 0.5, 1);
  assert.ok(Math.abs(revClip.at - 3.0) < 1e-3 && revClip.dir === -1, 'rev + 2x speed');

  // 11. Persistence over reload & QuotaExceededError refusal
  F._reset();
  const validFilmBlob = buildTestMp4({ frames: 12, scale: 24, step: 1, sound: false });
  const card = await F.add(validFilmBlob, 'Holiday.mov');
  assert.match(card.ref, /^own:[0-9a-f]{16}$/);
  assert.equal((await F.mine()).length, 1);
  const use = await F.usage();
  assert.equal(use.count, 1);
  assert.ok(use.bytes > 0 && use.quota === 1e9);

  // Corrupt file fails BEFORE writing to IndexedDB (even when quotaFail is true!)
  quotaFail = true;
  await assert.rejects(
    () => F.add(new Blob(['not-an-mp4'], { type: 'video/mp4' }), 'Bad.mp4'),
    /not an MP4|cannot read/i
  );

  // A good film that the browser will not keep is held while the page is open, and says that it is
  const validFilm2 = buildTestMp4({ frames: 16, scale: 30, step: 1 });
  const held = await F.add(validFilm2, 'TooBig.mp4');
  assert.equal(held.session, true, 'it is said that it will not be kept');
  assert.ok(await F.film(held.ref).exact(0.1, 1), 'it plays all the same');
  assert.equal((await F.mine()).length, 2);
  const along = await F.pack({ film: { scenes: [{ objects: [{ kind: 'CLIP', clip: held.ref }] }] } });
  assert.equal(along.footage.length, 1, 'it goes along in the song\'s file');
  await F.remove(held.ref);

  // pack() and unpack() when browser refuses room: falls back to session memory and warns user
  quotaFail = false;
  const packed = await F.pack({ film: { scenes: [{ objects: [{ kind: 'CLIP', clip: card.ref }] }] } });
  assert.ok(Array.isArray(packed.footage) && packed.footage.length === 1);
  idbStore.clear();
  F._reset();
  quotaFail = true;
  hostSays.length = 0;
  const unpacked = await F.unpack(packed);
  assert.equal('footage' in unpacked, false);
  assert.ok(hostSays.some(m => /storage is full/i.test(m)), 'unpack warns when IDB refuses room');
  const sessionShot = await F.film(card.ref).exact(0.1, 1);
  assert.ok(sessionShot && sessionShot.w === 640, 'session fallback still decodes unpacked film');

  // remove() frees storage & closes decoders
  quotaFail = false;
  await F.remove(card.ref);
  assert.equal((await F.mine()).length, 0);
  assert.equal(F.stats.openDecoders, 0);
}

console.log('PASS video-breaker');
