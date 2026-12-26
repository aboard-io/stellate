// An AudioWorklet loads every file as a module: the factory has to be put on the global object to be seen by worklet.js
globalThis.S88Engine = S88Engine;
// The big files a piece at a time (src/stellate88/Pieces.h), the same for a page's worklet, a worker and node. An engine is given
// the lists of the sample library, the wavetables and a card of samples, and then what its song reads of them.
//   list(kind, json, bytes, name?)   'library', 'tables' or 'card': the list, and how many bytes of data the file has
//   need()                           [[id, file, at, bytes], ...]: wanted, and not said before
//   put(id, bytes)                   a piece that has come (null: it cannot); done(): those are in the song
//   lacked()                         the command just given wants pieces first: put them in and give it again
//   feed(read)                       where a file can be read at once: read(file, at, bytes) -> Uint8Array or null
//   run(read, give)                  a command given, what it wants put in, and given again if it lacked that
S88Engine.pieces = m => {
  const text = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const P = {
    list(kind, json, bytes, name) {
      const j = text(json), n = kind === 'card' ? text(name) : 0;
      const ok = n ? m._s88_load_card(n, j, 0, bytes) : (kind === 'library' ? m._s88_load_library : m._s88_load_tables)(j, 0, bytes);
      m._free(j); if (n) m._free(n);
      return !!ok;
    },
    need() { const s = m.UTF8ToString(m._s88_need()); return s ? JSON.parse(s) : []; },
    put(id, bytes) { const p = m._s88_piece(id, bytes ? bytes.length : 0); if (p) m.HEAPU8.set(bytes, p); return !!p; },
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
  };
  return P;
};
// where the data of a WAV is, from its first bytes: { at, bytes }
S88Engine.wavData = head => {
  const b = head instanceof Uint8Array ? head : new Uint8Array(head), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let o = 12; o + 8 <= b.length;) { const n = v.getUint32(o + 4, true); if (v.getUint32(o) === 0x64617461) return { at: o + 8, bytes: n }; o += 8 + n + (n & 1); }
  return null;
};
