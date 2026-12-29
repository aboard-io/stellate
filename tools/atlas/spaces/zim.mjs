// A READER OF ZIM FILES, the offline Wikipedia of Kiwix, for the religions and the timeline
// (docs/ZUI-SPACES.md). Written from the format's own
// description (wiki.openzim.org/wiki/ZIM_file_format): a header, a list of MIME types, entries sorted by
// path, and clusters that hold the
// articles, each packed with zstd or xz. It reads a file at the places it is asked for and holds only a few
// clusters, so a file of gigabytes
// takes little memory. What it reads is untrusted: every number is checked against the size of the file. MIT
//   const zim = openZim('wikipedia.zim'); zim.article('Religion') -> { title, path, html }
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';

const MAGIC = 0x044d495a;
const REDIRECT = 0xffff;
const DIRENT = 2048;
const MAX_CLUSTER = 512 * 1024 * 1024;
const HELD_CLUSTERS = 24;

/** @typedef {{ index: number, ns: string, path: string, title: string, mime: number, to: number, cluster:
 * number, blob: number }} Entry */

/** @param {Buffer} b an xz stream, which node cannot unpack: the system's own xz does */
const unxz = b => execFileSync('xz', ['-dc', '--single-stream'],
  { input: b, maxBuffer: MAX_CLUSTER, stdio: ['pipe', 'pipe', 'ignore'] });

/** A page that only sends its reader on to another. Kiwix writes one where a name leads into the middle of
 * an article
 * @param {string} html @returns {string} the path it leads to, or '' */
export function sentTo(html) {
  const m = html.length < 4000 ? /http-equiv="refresh"[^>]*URL='(?:\.\/)?([^'#]+)/i.exec(html) : null;
  try { return decodeURIComponent(m?.[1] ?? ''); } catch { return ''; }
}

/** paths are sorted by their bytes, and not by letters @param {string} a @param {string} b */
const byBytes = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b));

/** @param {string} file */
export function openZim(file) {
  const fd = fs.openSync(file, 'r');
  const size = fs.fstatSync(fd).size;

  /** @param {number} at @param {number} n */
  function read(at, n) {
    if (!(at >= 0 && n >= 0 && at <= size)) throw Error('a place outside the ZIM file');
    const b = Buffer.alloc(Math.min(n, size - at));
    let got = 0;
    while (got < b.length) {
      const r = fs.readSync(fd, b, got, b.length - got, at + got);
      if (!r) break;
      got += r;
    }
    return b.subarray(0, got);
  }
  /** @param {Buffer} b @param {number} at */
  const u64 = (b, at) => Number(b.readBigUInt64LE(at));

  const head = read(0, 80);
  if (head.length < 80 || head.readUInt32LE(0) !== MAGIC) throw Error('not a ZIM file');
  const entries = head.readUInt32LE(24);
  const clusters = head.readUInt32LE(28);
  const pathsAt = u64(head, 32);
  const clustersAt = u64(head, 48);
  const mimesAt = u64(head, 56);
  const mainPage = head.readUInt32LE(64);
  const checksumAt = u64(head, 72);
  if (pathsAt + entries * 8 > size || clustersAt + clusters * 8 > size) throw Error(
    'a ZIM file that is cut short');

  const mimes = read(mimesAt, 4096).toString('utf8').split('\0');
  mimes.length = Math.max(0, mimes.indexOf(''));
  const paths = read(pathsAt, entries * 8);
  const clusterPtrs = read(clustersAt, clusters * 8);

  /** @param {number} i @returns {Entry} */
  function entry(i) {
    if (!(i >= 0 && i < entries)) throw Error('no such entry');
    const at = u64(paths, i * 8);
    for (let n = DIRENT; ; n *= 4) {
      const b = read(at, n);
      const mime = b.readUInt16LE(0);
      const start = mime === REDIRECT ? 12 : 16;
      const e1 = b.indexOf(0, start);
      const e2 = e1 < 0 ? -1 : b.indexOf(0, e1 + 1);
      if (e2 < 0) {
        if (n > 1 << 20 || b.length < n) throw Error('an entry with no end');
        continue;
      }
      const name = b.toString('utf8', start, e1);
      const to = mime === REDIRECT ? b.readUInt32LE(8) : -1;
      return {
        index: i, ns: String.fromCharCode(b.readUInt8(3)), path: name, title: b.toString('utf8', e1 + 1, e2) || name,
          mime, to,
        cluster: to < 0 ? b.readUInt32LE(8) : -1, blob: to < 0 ? b.readUInt32LE(12) : -1,
      };
    }
  }

  /** @param {string} path @param {string} [ns] @returns {Entry | null} */
  function find(path, ns = 'C') {
    let lo = 0, hi = entries - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, e = entry(mid);
      const d = e.ns === ns ? byBytes(e.path, path) : e.ns < ns ? -1 : 1;
      if (!d) return e;
      if (d < 0) lo = mid + 1;
      else hi = mid - 1;
    }
    return null;
  }

  /** what an entry leads to in the end @param {Entry | null} e */
  function follow(e) {
    for (let n = 0; e && e.to >= 0; ++n) {
      if (n > 8) return null;
      e = entry(e.to);
    }
    return e;
  }

  /** @type {Map<number, { data: Buffer, wide: boolean }>} */ const held = new Map();
  /** @param {number} i */
  function cluster(i) {
    const was = held.get(i);
    if (was) {
      held.delete(i);
      held.set(i, was);
      return was;
    }
    if (!(i >= 0 && i < clusters)) throw Error('no such cluster');
    const at = u64(clusterPtrs, i * 8);
    const end = i + 1 < clusters ? u64(clusterPtrs, i * 8 + 8) : checksumAt || size;
    if (!(end > at && end - at < MAX_CLUSTER)) throw Error('a cluster of no size');
    const raw = read(at, end - at), info = raw.readUInt8(0), body = raw.subarray(1), pack = info & 15;
    const data = pack <= 1 ? body : pack === 5 ? zlib.zstdDecompressSync(body, { maxOutputLength: MAX_CLUSTER }) : pack === 4
      ? unxz(body) : null;
    if (!data) throw Error('a cluster packed in a way that is not known: ' + pack);
    const c = { data, wide: !!(info & 16) };
    held.set(i, c);
    while (held.size > HELD_CLUSTERS) held.delete(/** @type {number} */ (held.keys().next().value));
    return c;
  }

  /** @param {Entry} e */
  function blob(e) {
    const { data, wide } = cluster(e.cluster), w = wide ? 8 : 4;
    const from = (/** @type {number} */ k) => wide ? u64(data, k * 8) : data.readUInt32LE(k * 4);
    const count = from(0) / w - 1;
    if (!(e.blob >= 0 && e.blob < count)) throw Error('no such blob');
    return data.subarray(from(e.blob), from(e.blob + 1));
  }

  /** a fact about the file (Title, Date, License, Creator…) @param {string} name */
  function about(name) {
    const e = find(name, 'M');
    return e ? blob(e).toString('utf8') : '';
  }

  /** an article by its title or its path, through its redirects; null when it is not in the file @param
   * {string} name */
  function article(name) {
    for (let n = 0; n < 4; ++n) {
      const e = follow(find(name.replace(/ /g, '_')) || find(name));
      if (!e || !/^text\/html/.test(mimes[e.mime] || '')) return null;
      const html = blob(e).toString('utf8'), on = sentTo(html);
      if (!on) return { title: e.title.replace(/_/g, ' '), path: e.path, html };
      name = on;
    }
    return null;
  }

  /** where a name leads, without reading what is there: the path of the article, or '' @param {string} name
   * */
  function where(name) {
    const e = follow(find(name.replace(/ /g, '_')));
    return e && /^text\/html/.test(mimes[e.mime] || '') ? e.path : '';
  }

  /** Every name and where it leads, read once from one end to the other: a question of it then costs
   * nothing, where `where` reads the file.
   * @returns {Map<string, string>} */
  function names() {
    /** the paths, by the entry's number @type {Map<number, string>} */ const at = new Map();
    /** @type {Array<[number, number]>} */ const later = [];
    /** @type {Map<string, string>} */ const out = new Map();
    for (let i = 0; i < entries; ++i) {
      const e = entry(i);
      if (e.ns !== 'C') continue;
      at.set(i, e.path);
      if (e.to >= 0) later.push([i, e.to]);
      else if (/^text\/html/.test(mimes[e.mime] || '')) out.set(e.path, e.path);
    }
    const leads = new Map(later);
    for (const [i, to] of later) {
      let j = to;
      for (let n = 0; n < 8 && leads.has(j); ++n) j = /** @type {number} */ (leads.get(j));
      const from = at.get(i), end = at.get(j);
      if (from != null && end && out.get(end) === end) out.set(from, end);
    }
    return out;
  }

  /** Every article that is not a redirect, in the order of their clusters, which is the quick way to read
   * all of them. Of `parts` readers, each
   * has the clusters that are its own @param {number} [part] @param {number} [parts] */
  function* articles(part = 0, parts = 1) {
    /** @type {Array<[cluster: number, blob: number, i: number]>} */ const all = [];
    for (let i = 0; i < entries; ++i) {
      const e = entry(i);
      if (e.ns === 'C' && e.to < 0 && e.cluster % parts === part &&
        /^text\/html/.test(mimes[e.mime] || '')) all.push([e.cluster, e.blob, i]);
    }
    all.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, , i] of all) {
      const e = entry(i);
      yield { title: e.title.replace(/_/g, ' '), path: e.path, html: () => blob(e).toString('utf8') };
    }
  }

  /** the file's own MD5, which is its last 16 bytes, against what is in it. It reads all of it */
  function check() {
    const h = crypto.createHash('md5'), step = 1 << 24;
    for (let at = 0; at < checksumAt; at += step) h.update(read(at, Math.min(step, checksumAt - at)));
    return h.digest('hex') === read(checksumAt, 16).toString('hex');
  }

  return {
    file, size, entries, clusters, mimes, entry, find, follow, blob, about, article, where, names, articles,
      check,
    main: () => mainPage < entries ? follow(entry(mainPage)) : null,
    close: () => fs.closeSync(fd),
  };
}
