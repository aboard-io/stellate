// THE STATUS READ (docs/REST.md): how the engine stands, as numbers. The engine writes only what has changed, a block of sixteen numbers
// at a time, and says once what stands at each place (src/stellate88/StatusOut.h has the marks, StudioStatus.cpp the walk that makes both).
// This is the one reader of it. The file is in the page and, for the ring, where the engine runs.
//   S88Status.reader()    take(words, from): what has changed, put in; status(): an object of the shape the text has (EngineStatus). A
//                         member is made when it is asked for, and is the same object until a number in it changes, so that who
//                         keeps one keeps what it was, and who compares two knows whether to draw
//   S88Status.ring(sab)   the way from the engine to the page through shared memory: write, read. Nobody sends anything
(root => {
'use strict';
const X = /** @type {any} */ ({}), BLOCK = 16, HEAD = 6;

// ======================================================================= the layout
const utf8 = typeof TextDecoder === 'function' ? new TextDecoder() : null;
/** @typedef {{ k: number, at: number, end: number, n?: number, names?: string[], of?: any, all?: any[], keys?: string[], may?: number[], v?: any, seen?: number }} Node */
const NUM = 1, BIG = 2, YES = 3, SAID = 4, NTH = 5, NAME = 6, WORD = 7, TEXT = 8, MAYBE = 14, ROWS = 15, EACH = 16, OPTION = 17; // (the marks)
const FIXED = 32, LIST = 33, OBJECT = 34, NUMBERS = 35, TENTHS = 36; // (and what this makes of them)
/** what stands where. A list of numbers alone is one thing, not many @param {string} text @returns {Node} */
function layout(text) {
  let i = 0, at = 0;
  const till = (/** @type {string} */ c) => { const j = text.indexOf(c, i), s = text.slice(i, j); i = j + 1; return s; };
  const list = (/** @type {number} */ k, /** @type {number} */ from, /** @type {Node[]} */ all) => {
    const first = all[0], plain = first && (first.k === NUM || first.k === NTH) && all.every(x => x.k === first.k && x.n === first.n);
    /** @type {Node} */
    const node = { k: k === ROWS ? ROWS : plain ? first.k === NUM ? NUMBERS : TENTHS : LIST, at: from, end: at, all, n: first?.n };
    if (k === ROWS && plain) node.of = first.k === NUM ? NUMBERS : TENTHS;
    return node;
  };
  /** @returns {Node} */
  const one = () => {
    const from = at, c = text.charCodeAt(i);
    if (c < 32) {
      ++i;
      switch (c) {
        case NUM: case YES: case SAID: case WORD: case TEXT: ++at; return { k: c, at: from, end: at };
        case BIG: at += 2; return { k: c, at: from, end: at };
        case NTH: { const n = +till(';'); ++at; return { k: c, at: from, end: at, n }; }
        case NAME: { const names = JSON.parse(till(']') + ']'); ++at; return { k: c, at: from, end: at, names }; }
        case MAYBE: { ++at; const of = one(); return { k: c, at: from, end: at, of }; }
        case ROWS: case EACH: {
          const n = +till(';'), all = []; if (c === ROWS) ++at;
          for (let k = 0, back = i; k < n; ++k) { i = back; all.push(one()); }
          return list(c, from, all);
        }
      }
      throw new Error('a status that is not known: ' + c);
    }
    if (text[i] === '[') {
      const all = []; ++i;
      while (text[i] !== ']') { if (text[i] === ',') ++i; all.push(one()); }
      ++i; return list(EACH, from, all);
    }
    if (text[i] === '{') {
      const all = [], keys = [], may = []; ++i;
      while (text[i] !== '}') {
        if (text[i] === ',') ++i;
        if (text.charCodeAt(i) === OPTION) { ++i; may.push(at++); } else may.push(-1);
        ++i; keys.push(till('"')); ++i; all.push(one());
      }
      ++i; return { k: OBJECT, at: from, end: at, all, keys, may };
    }
    const m = /** @type {RegExpExecArray} */ (/^(?:null|true|false|"[^"]*"|[-+.\de]+)/.exec(text.slice(i, i + 40)));
    i += m[0].length; return { k: FIXED, at, end: at, v: JSON.parse(m[0]) };
  };
  return one();
}

// ======================================================================= the reader
X.reader = () => {
  const layouts = /** @type {Map<number, { top: Node, Status: any }>} */ (new Map()), words = /** @type {string[]} */ (['']);
  let F = new Float32Array(0), U = new Uint32Array(0), marks = new Uint32Array(0), stamp = 0, now = 0, status = /** @type {any} */ (null);
  const D = new Float64Array(1), DU = new Uint32Array(D.buffer);
  const moved = (/** @type {Node} */ x) => { for (let b = x.at >> 4, e = (x.end - 1) >> 4; b <= e; ++b) if (marks[b] > /** @type {number} */ (x.seen)) return true; return false; };
  /** @param {Node} x @returns {any} */
  const value = x => {
    const at = x.at;
    switch (x.k) {
      case NUM: return F[at];
      case BIG: DU[0] = U[at]; DU[1] = U[at + 1]; return D[0];
      case YES: return U[at] === 1;
      case SAID: { const v = F[at]; return Number.isInteger(v) ? v : +v.toPrecision(4); }
      case NTH: return F[at] / /** @type {number} */ (x.n);
      case NAME: return F[at] < 0 ? null : /** @type {string[]} */ (x.names)[F[at]];
      case WORD: return words[F[at]];
      case MAYBE: return U[at] === 1 ? value(x.of) : null;
      case FIXED: return x.v;
    }
    if (x.seen !== undefined && !moved(x)) return x.v; // (as it was: the same one)
    x.seen = stamp;
    return x.v = made(x);
  };
  /** @param {Node} x */
  const made = x => {
    const all = /** @type {Node[]} */ (x.all);
    if (x.k === TEXT) return JSON.parse(words[F[x.at]] || 'null');
    if (x.k === OBJECT) {
      const o = /** @type {any} */ ({}), keys = /** @type {string[]} */ (x.keys), may = /** @type {number[]} */ (x.may);
      for (let i = 0; i < keys.length; ++i) if (may[i] < 0 || U[may[i]] === 1) o[keys[i]] = value(all[i]);
      return o;
    }
    const many = x.k === ROWS, n = many ? F[x.at] : all.length, k = many ? x.of : x.k, out = new Array(n), at = x.at + (many ? 1 : 0);
    if (k === NUMBERS) for (let i = 0; i < n; ++i) out[i] = F[at + i];
    else if (k === TENTHS) for (let i = 0, by = /** @type {number} */ (x.n); i < n; ++i) out[i] = F[at + i] / by;
    else for (let i = 0; i < n; ++i) out[i] = value(all[i]);
    return out;
  };
  /** the status of a layout: its members are asked for one at a time @param {string} text */
  const learn = text => {
    const top = layout(text), keys = /** @type {string[]} */ (top.keys), all = /** @type {Node[]} */ (top.all), may = /** @type {number[]} */ (top.may);
    class Status { toJSON() { const o = /** @type {any} */ ({}); for (const k of keys) { const v = /** @type {any} */ (this)[k]; if (v !== undefined) o[k] = v; } return o; } }
    keys.forEach((k, i) => Object.defineProperty(Status.prototype, k, { enumerable: true, get: () => (may[i] < 0 || U[may[i]] === 1 ? value(all[i]) : undefined) }));
    return { top, Status };
  };
  return {
    /** what has changed. (The words are copied out: whoever sent them may have them back) @param {Int32Array | Uint32Array} w @param {number} [p] */
    take(w, p = 0) {
      const id = w[p + 1], places = Math.ceil(w[p + 2] / BLOCK) * BLOCK, n = w[p + 3], size = w[p + 4];
      let q = p + HEAD + n * (BLOCK + 1);
      if (size) {
        const bytes = new Uint8Array(size), from = q * 4 + w.byteOffset, whole = new Uint8Array(w.buffer); for (let i = 0; i < size; ++i) bytes[i] = whole[from + i];
        const text = /** @type {TextDecoder} */ (utf8).decode(bytes), cut = text.indexOf('\x1d');
        if (w[p + 5] & 1) layouts.set(id, learn(text.slice(0, cut)));
        for (const s of text.slice(cut + 1).split('\x1e')) if (s) { const j = s.indexOf('\x1f'); words[+s.slice(0, j)] = s.slice(j + 1); }
      }
      ++stamp;
      if (id !== now) { // (everything stands somewhere else)
        F = new Float32Array(places); U = new Uint32Array(F.buffer); marks = new Uint32Array(places / BLOCK).fill(stamp); now = id;
      }
      q = p + HEAD;
      for (let b = 0; b < n; ++b) {
        const block = w[q++]; marks[block] = stamp;
        for (let i = 0, to = block * BLOCK; i < BLOCK; ++i) U[to + i] = w[q++];
      }
      status = null;
    },
    /** how it stands: another object after each change */
    status() { const l = layouts.get(now); return status || (status = l ? new l.Status() : null); },
  };
};

// ======================================================================= the ring
// In shared memory: the engine writes, the page reads, each at its own time. What is written is [the block of sound it was made after, the
// words]; the page takes those whose sound has been heard. If the page sleeps (it has read all there was, and asks for no frame) it is
// sent one word, `stir`. If the page stops for long there is no room: then nothing is written, and the next says all that changed since
const WROTE = 0, READ = 1, SLEEPS = 2, BEATS = 3, ALL = 4, PLAYS = 5; // (ALL: what was made up to that block is not waited for)
const WALL = 0, BEHIND = 1, NOW = 2, DUE = 3, SIZE = 1 << 16, FRONT = 128;
X.bytes = FRONT + SIZE * 4;
X.STIR = { type: 'stir' };
/** @param {SharedArrayBuffer} sab */
X.ring = sab => {
  const H = new Int32Array(sab, 0, 16), T = new Float64Array(sab, 64, 8), W = new Int32Array(sab, FRONT, SIZE), M = SIZE - 1;
  const load = (/** @type {number} */ k) => Atomics.load(H, k);
  let flat = new Int32Array(1024);
  return { H, T,
    // ---- the engine's side
    /** room for all there could be to say */
    room: () => SIZE - ((load(WROTE) - load(READ)) | 0) > SIZE / 2,
    /** makes nothing. @param {Int32Array} heap @param {number} p @param {number} block @returns {boolean} whether the page sleeps, and is to be told */
    write(heap, p, block) {
      const n = heap[p]; let at = load(WROTE);
      W[at++ & M] = block;
      for (let i = 0; i < n; ++i) W[(at + i) & M] = heap[p + i];
      Atomics.store(H, WROTE, (at + n) | 0);
      return load(SLEEPS) === 1 && Atomics.exchange(H, SLEEPS, 0) === 1;
    },
    /** a status was due: the engine lives. @param {number} wall @param {number} behind @param {number} now @param {number} due */
    beat(wall, behind, now, due) { T[WALL] = wall; T[BEHIND] = behind; T[NOW] = now; T[DUE] = due; Atomics.add(H, BEATS, 1); },
    /** (asleep, with nothing to say) */
    lives() { Atomics.add(H, BEATS, 1); },
    /** what has been made until now is not waited for (a Stop) @param {number} block */
    all(block) { Atomics.store(H, ALL, block); },
    plays: () => H[PLAYS] === 1,
    // ---- the page's
    /** what has been heard by now, put into a reader @param {any} reader @param {number} heard the blocks heard @returns {number} how many there were */
    read(reader, heard) {
      let n = 0;
      for (;;) {
        const at = load(READ), left = (load(WROTE) - at) | 0;
        if (left <= 0) return n;
        const block = W[at & M];
        if (block > 0 && block >= heard && block > load(ALL)) return n;
        const size = W[(at + 1) & M];
        if (flat.length < size) flat = new Int32Array(size * 2);
        for (let i = 0; i < size; ++i) flat[i] = W[(at + 1 + i) & M];
        Atomics.store(H, READ, (at + 1 + size) | 0);
        reader.take(flat); ++n;
      }
    },
    /** there is something not read yet */
    waits: () => load(WROTE) !== load(READ),
    /** the page asks for no more frames, and wants to be told. false: something came meanwhile */
    sleep() { Atomics.store(H, SLEEPS, 1); return load(WROTE) === load(READ) || Atomics.exchange(H, SLEEPS, 0) !== 1; },
    awake() { Atomics.store(H, SLEEPS, 0); },
    beats: () => load(BEATS),
    playing(/** @type {boolean} */ on) { H[PLAYS] = on ? 1 : 0; },
  };
};
root.S88Status = X;
if (typeof module !== 'undefined') module.exports = X;
})(/** @type {any} */ (globalThis));
