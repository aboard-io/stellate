// An AudioWorklet loads every file as a module: the factory has to be put on the global object to be seen by worklet.js
globalThis.S88Engine = S88Engine;
// An engine from a program already compiled, or from its bytes. A page compiles it once (WebAssembly.compile) and all its engines
// share that: the bytes, 7 MB, and the code the browser makes of them are then there once, and a second engine starts sooner
S88Engine.of = (program, o) => program instanceof WebAssembly.Module
  ? new Promise((made, failed) => S88Engine({ ...o, instantiateWasm: (imports, done) => { WebAssembly.instantiate(program, imports).then(x => done(x, program), failed); return {}; } }).then(made, failed))
  : S88Engine({ ...o, wasmBinary: program });
// The big files a piece at a time (src/stellate88/Pieces.h), the same for a page's worklet, a worker and node. An engine is given
// the lists of the sample library, the wavetables and a card of samples, and then what its song reads of them.
//   list(kind, json, bytes, name?)   'library', 'tables' or 'card': the list, and how many bytes of data the file has
//   need()                           [[id, file, at, bytes], ...]: wanted, and not said before
//   put(id, bytes)                   a piece that has come (null: it cannot); done(): those are in the song
//   lacked()                         the command just given wants pieces first: put them in and give it again
//   feed(read)                       where a file can be read at once: read(file, at, bytes) -> Uint8Array or null
//   run(read, give)                  a command given, what it wants put in, and given again if it lacked that
//   open({ lib, tables, cards })     an engine given all a page has, where files can be read at once (a worker, node, the bytes in
//                                    hand): its read. Each file: { json, buf or blob, at?, bytes? }, a card's name too
S88Engine.pieces = m => {
  const NETS = /^(singer-[a-z-]+|vox-ml)$/;
  /** the bytes of a file, whole in hand or in a blob @param {EngineFile} r @returns {{ size: number, bytes(at: number, n: number): Uint8Array }} */
  const open = r => {
    if (r.buf) { const all = new Uint8Array(r.buf); return { size: all.length, bytes: (at, n) => all.subarray(at, at + n) }; }
    const { blob } = r; return { size: blob.size, bytes: (at, n) => new Uint8Array(new FileReaderSync().readAsArrayBuffer(blob.slice(at, at + n))) };
  };
  /** @param {EngineFile} r @param {boolean} [wav] @returns {EngineSource} */
  const source = (r, wav) => {
    const { size, bytes } = open(r);
    const d = r.at != null ? { at: r.at, bytes: r.bytes } : wav ? S88Engine.wavData(bytes(0, 4096)) || { at: size, bytes: 0 } : { at: 0, bytes: size };
    return { bytes: Math.min(d.bytes, size - d.at), read: (at, n) => bytes(d.at + at, n) };
  };
  // Node's render calls are synchronous. Resolve a cold card beside the
  // engine, or in the project asset tree for a private build.
  const local = (/** @type {string} */ file) => {
    if (typeof require !== 'function' || !/^cards\/[a-z0-9-]+\.bin$/.test(file)) return null;
    const fs = require('node:fs'), path = require('node:path');
    for (const dir of [__dirname, path.resolve('ui')]) {
      const name = path.join(dir, file);
      if (fs.existsSync(name)) return source({buf: fs.readFileSync(name)});
    }
    return null;
  };
  // A worker can also be used outside the page's export flow.
  const fetched = (/** @type {string} */ file) => {
    if (typeof XMLHttpRequest === 'undefined' || typeof document !== 'undefined' || !file.startsWith('cards/')) return null;
    try { const x = new XMLHttpRequest(); x.open('GET', file, false); x.responseType = 'arraybuffer'; x.send(); return x.status === 200 ? source({ buf: x.response }) : null; } catch (e) { return null; }
  };
  const text = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n) || (m._s88_heap_ask?.(n) && m._malloc(n)); if (!p) throw new Error('no memory'); m.stringToUTF8(s, p, n); return p; };
  /** @type {EnginePieces} */ const P = {
    list(kind, json, bytes, name) {
      const j = text(json), n = kind === 'card' ? text(String(name)) : 0;
      const ok = n ? m._s88_load_card(n, j, 0, bytes) : (kind === 'library' ? m._s88_load_library : m._s88_load_tables)(j, 0, bytes);
      m._free(j); if (n) m._free(n);
      return !!ok;
    },
    need(includePending = false) { const s = m.UTF8ToString(m._s88_need(+includePending)); return s ? JSON.parse(s) : []; },
    put(id, bytes) { const p = m._s88_piece(id, bytes ? bytes.length : 0); if (p && bytes) m.HEAPU8.set(bytes, p); return !!p; },
    done: () => !!m._s88_pieces_done(),
    lacked: () => !!m._s88_lacked(),
    feed(read) {
      for (let k = 0; k < 4; ++k) { // (a song's are all said at once: again is only for what they lead to)
        const list = P.need(); if (!list.length) return;
        for (const [id, file, at, bytes] of list) P.put(id, read(file, at, bytes));
        P.done();
      }
    },
    run(read, give) { const r = give(), again = P.lacked(); P.feed(read); return again ? give() : r; },
    open({ lib, tables, cards = [] }) {
      /** @type {Record<string, EngineSource | null>} */ const files = {};
      const listed = !!(lib || tables);
      if (!listed) P.list('tables', '{}', 0);
      if (lib) { const f = files['samples'] = source(lib, true); P.list('library', lib.json, f.bytes); }
      if (tables) { const f = files['tables'] = source(tables, true); P.list('tables', tables.json, f.bytes); }
      for (const c of cards) {
        const f = source(c, false);
        if (listed && NETS.test(c.name)) files['cards/' + c.name + '.bin'] = f; // (megabytes, and most songs have no use for them)
        else if (listed && c.json && c.json !== '{}') { files[c.name] = f; P.list('card', c.json, f.bytes, c.name); }
        else { // (a small one, whole)
          const b = f.read(0, f.bytes), n = text(c.name), j = text(c.json || '{}'), p = m._malloc(b.length);
          if (!p) throw new Error('no memory for ' + c.name);
          m.HEAPU8.set(b, p); m._s88_load_card(n, j, p, b.length); m._free(n); m._free(j); m._free(p);
        }
      }
      return (file, at, n) => {
        if (!(file in files)) {
          // An explicit set of singers may omit a range for a SUNG render.
          const selected = file.startsWith('cards/singer-') && cards.some(c => c.name.startsWith('singer-'));
          files[file] = (!selected && local(file)) || fetched(file);
          if (!files[file] && /^cards\/vox-ml\.bin$/.test(file)) throw Error('Missing sound card ' + file);
        }
        const f = files[file]; return f ? f.read(at, n || f.bytes) : null;
      };
    },
  };
  return P;
};
// where the data of a WAV is, from its first bytes: { at, bytes }
S88Engine.wavData = head => {
  const b = head instanceof Uint8Array ? head : new Uint8Array(head), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let o = 12; o + 8 <= b.length;) { const n = v.getUint32(o + 4, true); if (v.getUint32(o) === 0x64617461) return { at: o + 8, bytes: n }; o += 8 + n + (n & 1); }
  return null;
};
