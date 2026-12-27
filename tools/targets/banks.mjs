// The sound banks as the web build ships them. samples.wav and tables.wav are 39 MB and a song uses a megabyte or two, so
// each is cut in parts which a page asks for as a song needs them (ui/model.js, M.bank), and the pictures of the wavetables,
// 256 points a frame, are a file by themselves: drawing one does not read the tables.
//   banks/samples-0.bin ... banks/tables-0.bin ... banks/pictures.bin
// Three finite differences make a smooth 16-bit wave small to pack. They start afresh in each part. The WAVs ship as well,
// for a browser that cannot unpack.
import crypto from 'node:crypto';
import { gzipSync } from 'node:zlib';

export const PART = 256 << 10;
const MOST = 64, MOST_CARD = 512; // (M.MAX_TABLE_FRAMES and M.MAX_CARD_FRAMES: tests/bank-parts.test.mjs holds them together)

/** @param {Buffer} data whole 16-bit words */
export function packed(data) {
  if (data.length % 2) throw Error('Expected whole 16-bit words');
  const x = new Uint16Array(data.length / 2);
  for (let i = 0; i < x.length; ++i) x[i] = data.readUInt16LE(2 * i);
  for (let pass = 0; pass < 3; ++pass) for (let i = x.length - 1; i > 0; --i) x[i] -= x[i - 1];
  return gzipSync(Buffer.from(x.buffer), { level: 9 });
}
/** @param {Buffer} wav */
function dataOf(wav) {
  for (let o = 12; o + 8 <= wav.length;) {
    const n = wav.readUInt32LE(o + 4);
    if (wav.toString('latin1', o, o + 4) === 'data') return { size: wav.length, at: o + 8, bytes: Math.min(n, wav.length - o - 8) };
    o += 8 + n + (n & 1);
  }
  throw Error('A bank has no data');
}
/** the pictures of the sets that LIST names, one after another @param {any[]} list @param {Buffer} wav */
export function pictures(list, wav) {
  const { at, bytes } = dataOf(wav), out = [];
  for (const m of list) {
    const P = m.card && (m.pts === 1024 || m.pts === 2048) ? m.pts : 256, n = Math.min(m.card ? MOST_CARD : MOST, m.frames), r = P / 256;
    if ((m.offset * 256 + m.frames * P) * 2 > bytes) continue;
    const pic = Buffer.alloc(n * 512);
    for (let i = 0; i < n * 256; ++i) {
      let s = 0; for (let k = 0; k < r; ++k) s += wav.readInt16LE(at + (m.offset * 256 + i * r + k) * 2);
      pic.writeInt16LE(Math.round(s / r), 2 * i);
    }
    out.push(pic);
  }
  return Buffer.concat(out);
}
/** @param {(f: string) => Buffer} read @returns {{ files: [string, Buffer][], parts: any }} */
export function banks(read) {
  const files = /** @type {[string, Buffer][]} */ ([]), hash = crypto.createHash('sha256'), parts = /** @type {any} */ ({ stamp: '', part: PART });
  const put = (/** @type {string} */ name, /** @type {Buffer} */ data) => { const b = packed(data); hash.update(b); files.push(['banks/' + name + '.bin', b]); };
  for (const name of ['samples', 'tables']) {
    const wav = read(name + '.wav'); parts[name] = dataOf(wav);
    for (let k = 0; k * PART < wav.length; ++k) put(name + '-' + k, wav.subarray(k * PART, (k + 1) * PART));
  }
  const pics = pictures(JSON.parse(read('tables.json').toString('utf8')), read('tables.wav')); parts.pictures = pics.length; put('pictures', pics);
  parts.stamp = hash.digest('hex').slice(0, 16);
  return { files, parts };
}
