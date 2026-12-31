// EXPORT, the parts with no screen (docs/machine/export.md): the song played by an engine of its own, faster than it
// sounds, and written as WAV files, its notes as MIDI or MusicXML, or a folder of them in one zip. Runs in a Worker (export-worker.js), on
// the page, and in node (tests/export.test.mjs). The notes are written by ui/os/doc: note-score.js, midi-file.js, musicxml.js, loaded beside it. Defines S88Export.
//   openEngine(factory, roms, rate)        an engine with the machine's sounds, for one export
//   render(eng, job, io)                   plays the job's bars; the files, as Blobs, and what was measured
//   wavHeader, encoder, crc32, zip         the formats, written from their published descriptions
//   noteFiles(job, evs, rate)              the notes as files: as written, or as the engine played them
(function (root) {
'use strict';
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const BLOCK = 128, PPQ = 960, STEP = PPQ / 4, need = (/** @type {string} */ k) => root[k];
const text = (/** @type {string} */ s) => new TextEncoder().encode(s);
/** a file's name with nothing a disk refuses in it @param {unknown} s @param {string} [or] */
const safe = (s, or = 'Untitled') => String(s == null ? '' : s).replace(/[\u0000-\u001f\/\\:*?"<>|]/g, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, 60) || or;

// ======================================================================= WAV
/** a format's name -> its bits; floating point or not */
const FORMATS = { '16': { bits: 16, float: false }, '24': { bits: 24, float: false }, '32f': { bits: 32, float: true } };
/** build an EBU Tech 3285 Broadcast WAV `bext` chunk (v1, even-byte padded) @param {any} meta @param {number} rate @param {number} bits @param {boolean} isFloat */
function bextChunk(meta, rate, bits, isFloat) {
  const m = meta && typeof meta === 'object' ? meta : {};
  const now = m.date instanceof Date ? m.date : new Date();
  const pad2 = (/** @type {number} */ n) => String(n).padStart(2, '0');
  const dateStr = typeof m.originationDate === 'string' ? m.originationDate.slice(0, 10) : `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const timeStr = typeof m.originationTime === 'string' ? m.originationTime.slice(0, 8) : `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
  const hist = String(m.codingHistory || `A=PCM,F=${rate},W=${bits},M=stereo,T=STELLATE${isFloat ? ' IEEE float' : ''}\r\n`);
  const histBytes = text(hist.endsWith('\r\n') ? hist : hist + '\r\n');
  const payloadLen = 602 + histBytes.length;
  const paddedLen = payloadLen + (payloadLen & 1);
  const chunk = new Uint8Array(8 + paddedLen), v = new DataView(chunk.buffer);
  const writeAscii = (/** @type {number} */ at, /** @type {string} */ s, /** @type {number} */ max) => { const b = text(String(s || '')); const n = Math.min(b.length, max); chunk.set(b.subarray(0, n), at); };
  writeAscii(0, 'bext', 4);
  v.setUint32(4, payloadLen, true);
  writeAscii(8, m.description || '', 256);
  writeAscii(8 + 256, m.originator || 'STELLATE', 32);
  writeAscii(8 + 288, m.originatorRef || `S88-${dateStr.replace(/-/g, '')}-${rate}`, 32);
  writeAscii(8 + 320, dateStr, 10);
  writeAscii(8 + 330, timeStr, 8);
  const tr = Number(m.timeReference || 0);
  v.setUint32(8 + 338, tr >>> 0, true);
  v.setUint32(8 + 342, Math.floor(tr / 4294967296) >>> 0, true);
  v.setUint16(8 + 346, 1, true); // BWF version 1
  chunk.set(histBytes, 8 + 602);
  return chunk;
}
/** the bytes before the samples: PCM or IEEE float, stereo, optional Broadcast WAV bext chunk @param {{rate:number, bits:number, float:boolean, frames:number, bext?:any}} o */
function wavHeader(o) {
  const align = o.bits / 4, data = o.frames * align, extra = o.float ? 14 : 0;
  const bext = o.bext ? bextChunk(o.bext, o.rate, o.bits, o.float) : null;
  const bextLen = bext ? bext.length : 0;
  const h = new Uint8Array(44 + extra + bextLen), v = new DataView(h.buffer);
  if (data + 36 + extra + bextLen > 0xFFFFFFFF) throw new Error('a WAV file holds 4 GB at most. Export fewer bars, or a lower rate');
  const put = (/** @type {number} */ at, /** @type {string} */ s) => { for (let i = 0; i < 4; ++i) h[at + i] = s.charCodeAt(i); };
  put(0, 'RIFF'); v.setUint32(4, 36 + extra + bextLen + data, true); put(8, 'WAVE');
  put(12, 'fmt '); v.setUint32(16, o.float ? 18 : 16, true); v.setUint16(20, o.float ? 3 : 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, o.rate, true); v.setUint32(28, o.rate * align, true); v.setUint16(32, align, true); v.setUint16(34, o.bits, true);
  let at = 36;
  if (o.float) { put(38, 'fact'); v.setUint32(42, 4, true); v.setUint32(46, o.frames, true); at = 50; }
  if (bext) { h.set(bext, at); at += bext.length; }
  put(at, 'data'); v.setUint32(at + 4, data, true);
  return h;
}
/** a writer of stereo samples as bytes. dither: triangular noise two steps wide, added before a sample is rounded to 16
 * bits, so quiet sound fades into hiss and not into distortion. over: how many samples were past full scale
 * @param {{bits:number, float:boolean, dither?:boolean, seed?:number}} o */
function encoder(o) {
  let s = (o.seed || 0x9E3779B9) >>> 0;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const me = { over: 0, peak: 0, /** @param {Float32Array} L @param {Float32Array} R */ write(L, R) {
    const n = L.length, out = new Uint8Array(n * o.bits / 4), v = new DataView(out.buffer), full = o.bits === 16 ? 32768 : 8388608;
    for (let i = 0, at = 0; i < n; ++i) for (let c = 0; c < 2; ++c) {
      const x = c ? R[i] : L[i], a = Math.abs(x);
      if (a > me.peak) me.peak = a;
      if (o.float) { v.setFloat32(at, x, true); at += 4; continue; }
      let q = x * full;
      if (o.bits === 16 && o.dither !== false) q += rnd() - rnd();
      q = Math.round(q);
      if (q > full - 1 || q < -full) { me.over++; q = q < 0 ? -full : full - 1; }
      if (o.bits === 16) { v.setInt16(at, q, true); at += 2; } else { out[at++] = q & 255; out[at++] = (q >> 8) & 255; out[at++] = (q >> 16) & 255; }
    }
    return out;
  } };
  return me;
}

// ======================================================================= ZIP (stored, not packed: sound does not shrink)
const CRC = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; ++k) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
/** @param {Uint8Array} b @param {number} [was] the sum so far, for a file in pieces */
function crc32(b, was = 0) { let c = ~was >>> 0; for (let i = 0; i < b.length; ++i) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }
/** the files of a zip as the parts of a Blob @param {{name:string, parts:any[], size:number, crc:number}[]} files @param {Date} [when] */
function zip(files, when = new Date()) {
  const parts = /** @type {any[]} */ ([]), dir = /** @type {Uint8Array[]} */ ([]);
  const time = when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1, date = Math.max(0, when.getFullYear() - 1980) << 9 | (when.getMonth() + 1) << 5 | when.getDate();
  let at = 0;
  for (const f of files) {
    const nm = text(f.name), common = (/** @type {DataView} */ v, /** @type {number} */ o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, date, true); v.setUint32(o + 10, f.crc, true); v.setUint32(o + 14, f.size, true); v.setUint32(o + 18, f.size, true); v.setUint16(o + 22, nm.length, true); };
    const h = new Uint8Array(30 + nm.length), hv = new DataView(h.buffer); hv.setUint32(0, 0x04034B50, true); common(hv, 4); h.set(nm, 30);
    const d = new Uint8Array(46 + nm.length), dv = new DataView(d.buffer); dv.setUint32(0, 0x02014B50, true); dv.setUint16(4, 20, true); common(dv, 6); dv.setUint32(42, at, true); d.set(nm, 46);
    parts.push(h, ...f.parts); dir.push(d); at += h.length + f.size;
    if (at > 0xFFFFFFFF) throw new Error('the zip would pass 4 GB. Export fewer bars, or 24-bit');
  }
  const size = dir.reduce((a, d) => a + d.length, 0), e = new Uint8Array(22), ev = new DataView(e.buffer);
  ev.setUint32(0, 0x06054B50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, size, true); ev.setUint32(16, at, true);
  return [...parts, ...dir, e];
}

// ======================================================================= the notes
/** the tempo of every sixteenth where it changes, from the seconds at each sixteenth of the song @param {ArrayLike<number>} times @param {number} from @param {number} to */
function temposOf(times, from, to) { const out = []; let was = 0; for (let s = from; s < to; ++s) { const us = Math.round((times[s + 1] - times[s]) * 4e6); if (us !== was) out.push({ t: (s - from) / 4, bpm: 6e7 / us }); was = us; } return out; }
/** seconds from the song's start -> sixteenths, by the table of times (and on at its last tempo) @param {ArrayLike<number>} times @param {number} t */
function stepAt(times, t) {
  const n = times.length - 1; let lo = 0, hi = n;
  if (t >= times[n]) return n + (t - times[n]) / Math.max(1e-9, times[n] - times[n - 1]);
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m; }
  return lo + (t - times[lo]) / Math.max(1e-12, times[lo + 1] - times[lo]);
}
/** The song as it was played: the engine's own MIDI out, each event at its sample, on each part's channel. A pad plays the drum it is, and
 * a word goes to the note that sings it.
 * @param {any} song the original track routing
 * @param {any} sc the song as written, its parts by track
 * @param {{t:number, frame:number, b:number[]}[]} evs @param {number} rate @param {ArrayLike<number>} times @param {number} from */
function played(song, sc, evs, rate, times, from) {
  const by = new Map(); for (const e of evs) { if (!by.has(e.t)) by.set(e.t, []); by.get(e.t).push(e); }
  // MIDI out belongs to the instrument. Attribute a strike to the nearest written
  // attack on that key, and keep its release with it. A unison sounds only once.
  const owner = (/** @type {any} */ p) => song.tracks[p.t].playsInto;
  for (const t of new Set(sc.parts.map(owner))) {
    if (!(t >= 0) || !by.has(t)) continue;
    const parts = sc.parts.filter((/** @type {any} */ p) => (p.t === t || owner(p) === t) && !p.drums && p.notes.length);
    if (!parts.length) continue;
    const keys = new Map(), held = new Map(), events = by.get(t);
    by.delete(t);
    for (const p of parts) {
      if (!by.has(p.t)) by.set(p.t, []);
      for (const n of p.notes) {
        if (!keys.has(n.n)) keys.set(n.n, []);
        keys.get(n.n).push({ at: n.t * 4, t: p.t });
      }
    }
    for (const attacks of keys.values()) attacks.sort((/** @type {any} */ a, /** @type {any} */ b) => b.at - a.at);
    for (const e of events) {
      const status = e.b[0] & 0xF0, key = e.b[1], attacks = keys.get(key);
      if (status === 0x90 && e.b[2] && attacks) {
        const at = stepAt(times, times[from] + e.frame / rate) - from;
        while (attacks.length > 1 && at > (attacks.at(-1).at + attacks.at(-2).at) / 2) attacks.pop();
        held.set(key, attacks.at(-1).t);
      }
      if (status >= 0x80 && status <= 0xA0) by.get(held.get(key) ?? parts[0].t).push(e);
      else for (const p of parts) by.get(p.t).push(e); // shared controls
    }
  }
  /** a stroke is a tick long at least, and the next of its key starts no sooner than it ends: in one tick a file has every end before every start */
  const apart = (/** @type {{at:number, o:number, b:number[]}[]} */ l) => { const last = new Map(); for (const x of l) if (x.o === 1 || x.o === 2) { const was = last.get(x.b[1]); x.at = Math.max(Math.round(x.at), was ? was.at + (was.o === 2 ? 1 : 0) : 0); last.set(x.b[1], x); } return l; };
  return need('S88MidiFile').heads(sc).map((/** @type {any} */ h) => {
    const ons = /** @type {number[]} */ ([]), ev = h.events.slice();
    const got = /** @type {any[]} */ ([]); for (const e of by.get(h.t) || []) { const hi = e.b[0] & 0xF0, on = hi === 0x90 && e.b[2] > 0, at = Math.max(0, (stepAt(times, times[from] + e.frame / rate) - from) * STEP), b = [hi | h.ch, ...e.b.slice(1)]; if (h.keys && hi >= 0x80 && hi <= 0xA0) b[1] = h.keys[b[1] - 36] ?? b[1]; got.push({ at, o: hi === 0x80 || (hi === 0x90 && !e.b[2]) ? 1 : on ? 2 : 0, b }); }
    for (const x of apart(got)) { if (x.o === 2) ons.push(x.at); ev.push(x); }
    for (const n of h.p.notes) if (n.w && n.w !== '-' && n.w !== '_' && ons.length) { const at = n.t * PPQ, to = ons.reduce((a, x) => Math.abs(x - at) < Math.abs(a - at) ? x : a), w = text(n.w); if (Math.abs(to - at) < STEP) ev.push({ at: to, o: 1.8, b: [0xFF, 5, w.length, ...w] }); }
    return { name: h.name, events: ev };
  });
}
/** a played part brought to the steps it is written on, for the page: swing and a player's touch are not notation */
const square = (/** @type {any} */ p, /** @type {number} */ q) => p.notes.forEach((/** @type {any} */ x) => { const a = Math.round(x.t / q), e = Math.max(a + 1, Math.round((x.t + x.d) / q)); if (Math.abs(x.t / q - a) < 0.3) { x.t = a * q; x.d = (e - a) * q; } });
/** What the score has the hands do, pizz. or con sord., given to the notes as they were played, which MIDI has no way to say: each
 *  has its written note's, the nearest of its pitch, or where none is near (an echo, an ornament) what was asked for last
 *  @param {any[]} heard in order of time @param {any[]} list as written */
const hands = (heard, list) => {
  if (!list.some(w => w.how)) return heard;
  const written = list.slice().sort((a, b) => a.t - b.t); let last = 0;
  return heard.map(x => {
    while (last + 1 < written.length && written[last + 1].t <= x.t + 1e-3) ++last;
    let own = written[last], near = 0.5;
    for (let i = last; i >= 0 && written[i].t > x.t - 0.5; --i) if (written[i].n === x.n && x.t - written[i].t < near) { own = written[i]; near = x.t - own.t; }
    for (let i = last + 1; i < written.length && written[i].t < x.t + near; ++i) if (written[i].n === x.n) { own = written[i]; break; }
    return own.how ? { ...x, how: own.how } : x;
  });
};
/** The notes as files, [{name, bytes, type}], and what they leave out. evs: what the engine played, for "played"
 * @param {ExportJob} job @param {{t:number, frame:number, b:number[]}[]} [evs] @param {number} [rate] */
function noteFiles(job, evs = [], rate = 48000) {
  if (!need('S88Lock') || !need('S88Heard')) throw new Error('Missing pitch readers for note export');
  const song = { ...job.song, ...(job.scoreMeta ? { score: job.scoreMeta } : {}) };
  if (job.singing) song.sections = song.sections.map((/** @type {Section} */ sec, /** @type {number} */ k) =>
    ({ ...sec, vowel: job.singing?.[k] }));
  const heard=job.heard ?? need('S88Heard').table(song);
  const S = need('S88Score'), MF = need('S88MidiFile'), MX = need('S88MusicXml'), name = safe(job.name || job.song.name), sc = S.fromSong(song, { from: job.from, to: job.to, grown: job.grown, heard }), files = /** @type {{name:string, bytes:Uint8Array, type:string}[]} */ ([]), left = sc.left.slice(), end = sc.end * PPQ; sc.name = name; sc.tempos = temposOf(job.times, job.from, job.to);
  const first = { name, events: MF.conductor(sc) }, tracks = job.midi === 'played' || job.musicxml === 'played' ? played(job.song, sc, evs, rate, job.times, job.from) : null, put = (/** @type {string} */ n, /** @type {Uint8Array} */ bytes) => files.push({ name: n, bytes, type: 'audio/midi' });
  if (job.midi) { const list = job.midi === 'played' ? tracks : MF.tracks(sc); put(name + '.mid', MF.file([first, ...list], end)); if (job.split) list.forEach((/** @type {any} */ t, /** @type {number} */ i) => put('MIDI/' + String(sc.parts[i].t + 1).padStart(2, '0') + ' ' + safe(t.name, 'Track') + '.mid', MF.file([first, t], end))); }
  if (job.midi) { const wide = MF.wide(first.events.map((/** @type {any} */ e) => e.us || 0)); if (wide > 1) left.push('A MIDI file has no tempo under 3.6. In this one a beat is ' + wide + ' quarter notes, and lasts as long as in the song'); }
  if (job.musicxml || job.mxl) {
    let page = sc;
    if (job.musicxml === 'played') {
      const got = MF.read(MF.file([first, ...tracks], end)), D = [2, 1, 0.5, 4 / 3, 2 / 3];
      page = { ...sc, parts: got.parts.map((/** @type {any} */ p) => { const w = sc.parts[p.trk - 1]; square(p, D[(job.song.tracks[w.t] || {}).div ?? 1] / 4); return { ...w, notes: hands(p.notes, w.notes) }; }) };
    } else if (job.musicxml === 'written' || job.musicxml === 'mxl' || job.mxl) {
      page = S.fromSong(song, { ink:job.ink, from: job.from, to: job.to, grown: job.grown, heard, preserveRepeats: true });
      page.name = name;
      if (!page.repeats?.length && !page.jumps?.length) page.tempos = sc.tempos;
    }
    const r = MX.write(page);
    if (job.musicxml === 'mxl' || job.mxl) files.push({ name: name + '.mxl', bytes: MX.writeMxlSync(page), type: 'application/vnd.recordare.musicxml' });
    if (job.musicxml && job.musicxml !== 'mxl') files.push({ name: name + '.musicxml', bytes: text(r.text), type: 'application/vnd.recordare.musicxml+xml' });
    for (const x of r.left) if (!left.includes(x)) left.push(x);
  }
  return { files, left };
}

// ======================================================================= the engine
/** @typedef {{id:number, data:Float32Array, meta:Record<string,unknown>}} ExportTakePart */
/** a file of sounds: its list, and its bytes or a Blob of them (at, bytes: where the data in it is, if that is known)
 * @typedef {{json?:string, buf?:ArrayBuffer, blob?:Blob, at?:number, bytes?:number}} RomFile */
/** @param {any} factory s88engine.js's @param {{program:WebAssembly.Module | ArrayBuffer, lib?:RomFile, tables?:RomFile, cards?:(RomFile & {name:string})[]}} roms @param {number} rate */
async function openEngine(factory, roms, rate) {
  const m = await factory.of(roms.program, { print() {}, printErr() {} });
  const str = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n) || (m._s88_heap_ask?.(n) ? m._malloc(n) : 0); if (!p) throw new Error('no memory for the song'); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(rate, BLOCK);
  const P = factory.pieces(m), read = P.open(roms); // (the files stay with whoever has them: the engine takes what the song reads)
  // P.run feeds ROMs synchronously. Keep take requests pending until
  // the render loop can await their IndexedDB transactions.
  /** @typedef {[number,string,number,number]} PieceRequest */
  const needPieces = P.need;
  /** @type {PieceRequest[]} */
  const pending = [];
  P.need = () => needPieces().filter((/** @type {PieceRequest} */ item) => {
    if (!item[1].startsWith('take/')) return true;
    pending.push(item);
    return false;
  });
  let stems = 0;
  return {
    async stream(/** @type {(id:number,k:number)=>Promise<Float32Array | Int16Array>} */ readPart) {
      P.feed(read);
      if (!pending.length) return;
      for (const [ticket,file,k,n] of pending.splice(0)) {
        const x = await readPart(Number(file.slice(5)), k);
        if (!x || x.byteLength < n || !P.put(ticket, new Uint8Array(x.buffer,x.byteOffset,n)))
          throw Error('Could not stream ' + file + ' part ' + k);
      }
      P.done();
    },
    rate, live: () => m._s88_live(1),
    call: (/** @type {string} */ cmd, /** @type {any[]} */ ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); try { return JSON.parse(P.run(read, () => m.UTF8ToString(m._s88_call(a, b)))); } finally { m._free(a); m._free(b); } },
    takePart(/** @type {ExportTakePart} */ { id, data, meta }) {
      const j = str(JSON.stringify(meta)), p = m._malloc(Math.max(4,data.byteLength));
      try {
        if (!p) throw new Error('no memory for the recording');
        m.HEAPF32.set(data, p >> 2);
        if (m._s88_take_put(id, j, p, data.length / 2) !== id) throw new Error('could not load take ' + id);
      } finally { m._free(p); m._free(j); }
    },
    // The same trace packet as the live bridge. Keep the render clock, including
    // silent blocks. The listener collects one point per four samples at 48 kHz.
    probe(/** @type {number[]} */ [kind,index,slot,a = 0,b = 1]) {
      const id = m._s88_tap_watch(kind,index,slot,10);
      if (id < 0) throw Error(m.UTF8ToString(m._s88_tap_error()));
      const p0 = new Float32Array(BLOCK), p1 = new Float32Array(BLOCK);
      const pair = [p0, p1];
      return (/** @type {number} */ n) => {
        const size = m._s88_tap_pack(id), p = m._s88_tap_data();
        if (size < 24 || m.HEAPU8[p+4] !== 10) throw Error('The engine needs stereo trace taps.');
        const count = m.HEAP32[(p+8)>>2];
        for (let i=0; i<n; i++) {
          const j = (i>>2), start = (p>>2)+6+j;
          p0[i] = j<count ? m.HEAPF32[start+a*count] : 0;
          p1[i] = j<count ? m.HEAPF32[start+b*count] : 0;
        }
        return pair;
      };
    },
    // During a render only the initial latency needs the JSON. Keep the
    // engine's normal idle cadence without decoding thousands of snapshots.
    idle: () => { m._s88_status(0); },
    status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))),
    process: (/** @type {number} */ n) => { m._s88_process(n); const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2, H = m.HEAPF32; return [H.subarray(l, l + n), H.subarray(r, r + n)]; },
    /** the block's stems: on once, then stem(k) -> [left, right] */
    openStems: (raw = false) => { if (!m._s88_stems) throw new Error('this engine is too old to make stems'); stems = m._s88_stems(raw ? 2 : 1); return { tracks: m._s88_stem_layout(0), buses: m._s88_stem_layout(1) }; },
    stem: (/** @type {number} */ k, /** @type {number} */ n) => { const p = (stems >> 2) + k * 2 * BLOCK, H = m.HEAPF32; return [H.subarray(p, p + n), H.subarray(p + BLOCK, p + BLOCK + n)]; },
    midi: () => { const n = m._s88_midi_out(), out = /** @type {{frame:number, port:number, b:number[]}[]} */ ([]); if (n > 0) { const p = m._s88_midi_out_data() >> 2; for (let i = 0; i < n; ++i) { const [f, h, x] = m.HEAP32.subarray(p + i * 3, p + i * 3 + 3); out.push({ frame: f, port: h >> 8, b: [x >> 16 & 255, x >> 8 & 255, x & 255].slice(0, h & 255) }); } } return out; },
  };
}

// ======================================================================= the render
/** What to render. times: the seconds at each sixteenth of the song (one more than there are); from, to: sixteenths, on
 * the bars. tail: seconds after the last bar at most, 0 for none (it ends sooner once 0.5 s is under -90 dB).
 * auto: the Studio's automation, [[step, command, ...arguments]] in order
 * @typedef {{song:any, parts?:ExportTakePart[], name?:string, media?:any[], samples?:any[], rate:number, format:string, dither?:boolean, bext?:boolean|any, times:ArrayLike<number>, from:number, to:number,
 *   printDelay?:number, skipFrames?:number, stopFrame?:number, fixed?:boolean, wrap?:boolean, raw?:boolean, preMaster?:boolean, pcm?:boolean, probe?:number[], printTrack?:number, outputs?:{parts?:number[],bus?:number}, tail?:number, mix?:boolean, stems?:boolean, stemsThroughMaster?:boolean, midi?:''|'played'|'written', musicxml?:''|'played'|'written'|'mxl', mxl?:boolean, scoreMeta?:any, singing?:string[][], heard?:unknown, ink?:any, split?:boolean, grown?:any, pdc?:boolean, auto?:any[][], meter?:{num:number, den:number}}} ExportJob */

/** a file being written: bytes gathered into Blobs as it goes, so a long one need not sit in memory */
class Writer {
  /** @param {string} name @param {number} rate @param {string} format @param {boolean} dither @param {number} seed @param {any} [bext] */
  constructor(name, rate, format, dither, seed, bext = null) { const f = FORMATS[/** @type {'16'} */ (format)] || FORMATS['24']; this.name = name; this.rate = rate; this.f = f; this.bext = bext; this.enc = encoder({ ...f, dither, seed }); this.blobs = /** @type {Blob[]} */ ([]); this.now = /** @type {Uint8Array[]} */ ([]); this.held = 0; this.frames = 0; }
  /** @param {Float32Array} L @param {Float32Array} R */
  add(L, R) { const b = this.enc.write(L, R); this.now.push(b); this.held += b.length; this.frames += L.length; if (this.held > 1 << 22) this.flush(); }
  flush() { if (this.now.length) this.blobs.push(new Blob(/** @type {any} */ (this.now))); this.now = []; this.held = 0; }
  /** the finished file, cut to so many frames: its parts, its size, and its checksum when a zip will want it @param {boolean} sum @param {number} frames */
  async end(sum, frames) {
    this.flush(); this.frames = Math.min(this.frames, frames);
    for (let left = this.frames * this.f.bits / 4, i = 0; i < this.blobs.length; ++i) { if (this.blobs[i].size > left) this.blobs[i] = this.blobs[i].slice(0, left); left -= this.blobs[i].size; } const h = wavHeader({ rate: this.rate, ...this.f, frames: this.frames, bext: this.bext }), parts = [h, ...this.blobs]; let crc = 0;
    if (sum) { crc = crc32(h); for (const b of this.blobs) crc = crc32(new Uint8Array(await b.arrayBuffer()), crc); }
    return { name: this.name, parts, size: h.length + this.frames * this.f.bits / 4, crc, peak: this.enc.peak, over: this.enc.over, frames: this.frames };
  }
}

/** a song's takes and its own samples, put in an engine @param {any} eng @param {{media?:any[], samples?:any[], parts?:ExportTakePart[]}} job */
function carryIn(eng, job) {
  for (const part of job.parts || []) eng.takePart(part);
  for (const { id, pcm, ...meta } of job.media || []) for (let k = 0, l = Array.isArray(pcm) ? pcm : [pcm]; k < l.length; ++k) if (eng.call('audioPut', id, { ...meta, ...(k ? { more: 1 } : {}), ...(k + 1 < l.length ? { open: 1 } : {}) }, l[k]) !== id) throw new Error('could not load the take ' + (meta.name || id));
  for (const s of job.samples || []) {
    let i;
    if (s.stereo) {
      const ticket = eng.call('sampleBegin', s.frames, s.rate);
      if (!(ticket > 0)) throw Error('No room for ' + s.name);
      for (const [k,part] of s.stereo.entries()) {
        if (eng.call('samplePart', ticket, k*32768, part) !== true) {
          eng.call('sampleEnd', ticket);
          throw Error('Could not load ' + s.name);
        }
      }
      i = eng.call('sampleEnd', ticket, s.rate, s.name, +!!s.wrap);
    } else i = eng.call('importPcm', s.pcm, s.rate, s.name, s.channels||1, +!!s.wrap);
    if (!Number.isInteger(i) || i < 0) throw Error('Could not load ' + s.name);
    if (s.zone) eng.call('sampleZone', i, s.zone);
  }
}
/** the song ready in an engine: its takes and its own samples in it, a second of silence run (an engine new to a song
 * glides to its tempo) @param {any} eng @param {ExportJob} job */
function load(eng, job) {
  carryIn(eng, job);
  const song = JSON.parse(JSON.stringify(job.song));
  if (job.midi === 'played' || job.musicxml === 'played') (song.tracks || []).forEach((/** @type {any} */ t, /** @type {number} */ k) => { if (t.mode !== 4) { t.midiPort = 1 + (k >> 4); t.midiOutCh = 1 + k % 16; } });
  const prepare = () => {
    if (eng.call('setSong', JSON.stringify(song), 1) !== true) throw new Error('the engine would not take the song');
    if (job.pdc === false) eng.call('settings', { pdc: 0 });
    for (let i = 0; i < eng.rate; i += BLOCK) { eng.process(BLOCK); if (i % (BLOCK * 64) === 0) eng.status(); }
    return eng.status().left || [];
  };
  let left = prepare();
  const singers = eng.call('singer') || {}, missed = (singers.tracks || []).filter((/** @type {number} */ _, /** @type {number} */ i) => singers.singers[i].some((/** @type {number} */ id) => !singers.cards.includes(id)));
  // Streaming can refuse a Singer card and leave that line silent. Select
  // SUNG on the render copy only. Check the replacement just like the original.
  if (missed.length && left.length && left.every((/** @type {{kind:string,what:string}} */ x) =>
    x.kind === 'sound' && x.what === 'THE SINGER')) {
    for (const t of missed) {
      const track = song.tracks[t];
      for (const part of [track, ...track.sounds || []]) {
        const voice = need('S88').singerOf(part.patch);
        if (voice) voice.engine = 5; // SE_SUNG in Speech.h
      }
    }
    left = prepare();
  }
  if (left.length) throw Error('Could not load ' + left.map((/** @type {{kind:string,what?:string}} */ x) => x.what || x.kind).join(', '));
  return {song, missed};
}

/** Plays the job. io.progress(0..1), io.stopped() -> true to give up, io.rest() -> a promise: a moment for messages.
 * Resolves to null when stopped, else { files: [{name, parts, size, crc, peak, over, frames}], midi, stems, seconds, info }
 * @param {any} eng @param {ExportJob} job @param {{readPart?:(id:number,k:number)=>Promise<Float32Array | Int16Array>, samples?:(l:Float32Array,r:Float32Array)=>void, progress?:(p:number)=>void, stopped?:()=>boolean, rest?:()=>Promise<void>, sum?:boolean}} [io] */
async function render(eng, job, io = {}) {
  // Use the same catch-up budget as a listening engine after a seek.
  eng.live?.();
  const {song:prepared, missed} = load(eng, job);
  const rate = eng.rate, song = job.song, name = safe(job.name || song.name), times = job.times, secs = (times[job.to] ?? 0) - (times[job.from] ?? 0), stopAt = job.stopFrame ?? Math.round(secs * rate), skip = job.skipFrames || 0;
  const probe = job.probe && eng.probe(job.probe);
  const single = job.printTrack;
  const outputs = single == null ? null : eng.openStems(job.raw);
  const slots = job.preMaster ? [outputs.tracks + outputs.buses] : job.outputs?.parts ?? [job.outputs?.bus != null ?
    outputs.tracks + job.outputs.bus : single];
  // A studio may divide its voices among several tracks.
  const combL = new Float32Array(BLOCK), combR = new Float32Array(BLOCK);
  const combined = [combL, combR];
  const print = (/** @type {number} */ n) => {
    if (slots.length === 1) return eng.stem(slots[0],n);
    combL.fill(0); combR.fill(0);
    for (const k of slots) {
      const pair = eng.stem(k,n);
      for (let i = 0; i < n; ++i) { combL[i] += pair[0][i]; combR[i] += pair[1][i]; }
    }
    return combined;
  };
  const throughMaster = !!(job.stems && job.stemsThroughMaster);
  const lay = job.stems && !throughMaster ? eng.openStems() : null, dither = job.dither !== false, w = new Map(), evs = /** @type {{t:number, frame:number, b:number[]}[]} */ ([]);
  const bextFor = (/** @type {string} */ desc) => job.bext ? { ...(typeof job.bext === 'object' ? job.bext : {}), description: desc, originator: 'STELLATE' } : null;
  const st = eng.status().mix || {}, late = st.latency || 0, pdc = (st.pdc && st.pdc.total) || 0;
  if (single != null && pdc) job.printDelay = st.pdc.tracks?.[single] || 0; // (how late the engine's output is: taken off, so bar 1 is at 0)
  const mixW = job.mix !== false ? new Writer(name + '.wav', rate, job.wrap ? '32f' : job.format, dither, 1, bextFor(name)) : null;
  // the stems: a track or a bus that goes to the mix by itself, and what is left of the mix (the loops, a coloured desk's
  // bend, the click): these add up to it. What goes through a bus is there too, apart: it is in the bus's
  const labels = /** @type {{k:number, name:string, sum:boolean}[]} */ ([]);
  if (lay) {
    const tr = song.tracks || [], gr = song.buses || [], two = (/** @type {number} */ n) => String(n).padStart(2, '0'), cased = (/** @type {any} */ s, /** @type {string} */ or) => safe(s, or);
    for (let t = 0; t < Math.min(tr.length, lay.tracks); ++t) { const g = tr[t].out | 0, sub = g > 0 && g <= gr.length; labels.push({ k: t, sum: !sub, name: (sub ? 'Stems/In buses/' : 'Stems/') + two(t + 1) + ' ' + cased(tr[t].name, 'Track') + '.wav' }); }
    for (let g = 0; g < Math.min(gr.length, lay.buses); ++g) { const o = gr[g].out | 0, sub = o > 0 && o <= gr.length; labels.push({ k: lay.tracks + g, sum: !sub, name: (sub ? 'Stems/In buses/' : 'Stems/') + 'Bus ' + (g + 1) + ' ' + cased(gr[g].name, '').replace(/^(Untitled|Bus \d+)$/, '') + '.wav' }); }
    for (const l of labels) { l.name = l.name.replace(/ +\.wav$/, '.wav'); w.set(l, new Writer(l.name, rate, job.format, dither, 10 + l.k, bextFor(name + ' - ' + l.name.replace(/^.*\//, '').replace(/\.wav$/, '')))); }
  }
  const pre = lay ? new Writer('Stems/Mix before the master.wav', rate, job.format, dither, 5, bextFor(name + ' - Pre-master')) : null, rest = lay ? new Writer('Stems/Rest of the mix.wav', rate, job.format, dither, 6, bextFor(name + ' - Rest of mix')) : null;
  let restPeak = 0;
  const SIZE = 4096, big = () => [new Float32Array(SIZE), new Float32Array(SIZE)];
  const mixB = big(), stemB = labels.map(big), preB = big(), restB = big();
  let mixN = 0, stemN = 0;
  // `late` samples of the mix and `pdc` of the stems go before the first that counts
  let mixSkip = skip + (single == null ? late : pdc), stemSkip = skip + pdc, quiet = 0;
  const flushMix = () => {
    if (mixN && io.samples) io.samples(mixB[0].subarray(0, mixN), mixB[1].subarray(0, mixN));
    if (mixN && mixW) mixW.add(mixB[0].slice(0, mixN), mixB[1].slice(0, mixN));
    mixN = 0;
  };
  const flushStems = () => { if (stemN) { labels.forEach((l, i) => w.get(l).add(stemB[i][0].slice(0, stemN), stemB[i][1].slice(0, stemN))); if (pre && rest) { pre.add(preB[0].slice(0, stemN), preB[1].slice(0, stemN)); rest.add(restB[0].slice(0, stemN), restB[1].slice(0, stemN)); } } stemN = 0; };
  // one block, up to n frames; returns its peak
  const block = (/** @type {number} */ n, /** @type {number} */ done, /** @type {number} */ endMix, /** @type {number} */ endStem) => {
    const mix = eng.process(n);
    const o = probe ? probe(n) : single == null ? mix : print(n);
    let pk = 0;
    for (let c = 0; c < 2; ++c) for (let i = 0; i < n; ++i) { const a = Math.abs(o[c][i]); if (a > pk) pk = a; }
    { let a = Math.min(mixSkip, n); mixSkip -= a; const e = Math.min(n, endMix - (done - (single == null ? late : pdc))); // (frame i of this block is frame done - late + i of the file)
      while (a < e) { const m = Math.min(e - a, SIZE - mixN); mixB[0].set(o[0].subarray(a, a + m), mixN); mixB[1].set(o[1].subarray(a, a + m), mixN); mixN += m; a += m; if (mixN === SIZE) flushMix(); } }
    if (lay) {
      let a = Math.min(stemSkip, n); stemSkip -= a; const e = Math.min(n, endStem - (done - pdc)), src = labels.map(l => eng.stem(l.k, n)), all = eng.stem(lay.tracks + lay.buses, n);
      while (a < e) {
        const m = Math.min(e - a, SIZE - stemN);
        for (let c = 0; c < 2; ++c) {
          labels.forEach((_, i) => stemB[i][c].set(src[i][c].subarray(a, a + m), stemN)); preB[c].set(all[c].subarray(a, a + m), stemN);
          for (let i = 0; i < m; ++i) { let v = all[c][a + i]; for (let q = 0; q < labels.length; ++q) if (labels[q].sum) v -= src[q][c][a + i]; restB[c][stemN + i] = v; if (Math.abs(v) > restPeak) restPeak = Math.abs(v); }
        }
        stemN += m; a += m; if (stemN === SIZE) flushStems();
      }
    }
    if (job.midi === 'played' || job.musicxml === 'played') for (const e of eng.midi()) if (e.b[0] < 0xF0) evs.push({ t: (e.port - 1) * 16 + (e.b[0] & 15), frame: Math.max(0, done + e.frame - pdc), b: e.b }); // (as late as the stems were: they lose the same)
    return pk;
  };
  // setText: values changed inside a text of the song that is JSON itself (the Drone Lab's state), [[path in it, value]]
  const texts = new Map(), tell = (/** @type {any[]} */ a) => {
    if (a[1] !== 'setText') { if (a[1] === 'setValues') for (const [p, v] of a[2]) if (typeof v === 'string') texts.delete(p.join('.')), texts.set(p.join('.'), { text: v, doc: null }); if (a[1] === 'setSong') texts.clear(); return eng.call(a[1], ...a.slice(2)); }
    const k = a[2].join('.'), t = texts.get(k) || { text: a[2].reduce((/** @type {any} */ o, /** @type {any} */ q) => o[q], song), doc: null }; texts.set(k, t); if (!t.doc) t.doc = JSON.parse(t.text);
    for (const [p, v] of a[3]) { let o = t.doc; for (let i = 0; i < p.length - 1; ++i) o = o[p[i]]; o[p[p.length - 1]] = v; } return eng.call('setValues', [[a[2], JSON.stringify(t.doc)]]);
  };
  // A silent gap before a late tap is still part of the performance.
  // The longest reachable read includes the pitch splice. Honour the user's cap.
  let waiting=.5;
  // Include alternate kits and rack configurations. Only a recording can
  // leave an eight-second hole. A normal room keeps the usual quiet cutoff.
  JSON.stringify(job.song, (key,x) => {
    if(x==='DELAYLAB') waiting=Math.max(waiting,6.05);
    if(x?.type==='VERBLAB' || x?.lab==='VERBLAB') {
      const p=x.p;
      if(p?.[53]>=90 && Math.round(p[4]*.11)===10) waiting=9.1;
      else if(p?.[7]>=100/12 || x.lab==='VERBLAB') waiting=Math.max(waiting,1.6);
    }
    return x;
  });
  const gap=rate*waiting;
  const auto = job.auto || [], tail = Math.max(0, job.tail == null ? 10 : job.tail), most = stopAt + Math.round(tail * rate), t0 = Date.now();
  let ai = 0, done = 0, lastStatus = 0, stopped = false, end = stopAt;
  eng.call('transport', { mode: 'SONG', rec: false, metro: false }); eng.call('locate', { bar: Math.floor(job.from / 16) }); eng.call('play', job.to - Math.floor(job.from / 16) * 16, job.from > 0); // (this much and no more: the next pass's first note may be early)
  const streams = job.parts?.some(p=>p.meta.away);
  if (streams) {
    eng.idle();
    await eng.stream(io.readPart);
  }
  const chores = async () => {
    if (done - lastStatus < rate / 30) return true;
    lastStatus = done; if (eng.idle) eng.idle(); else eng.status(); // (the engine's chores, as often as the page has them done)
    if (io.stopped && io.stopped()) return false;
    if (streams) await eng.stream(io.readPart);
    if (io.rest) await io.rest();
    if (io.progress) io.progress(Math.min(1, done / Math.max(1, stopAt + (tail ? rate : 0))));
    return true;
  };
  const more = Math.max(late, pdc);
  while (true) {
    // Without a tail the requested span is a crop of ongoing playback.
    // Stopping before PDC has drained changes the final samples of some inserts.
    if (!tail && done >= stopAt + more) break;
    if (tail && !stopped && done >= stopAt) { eng.call('stop'); stopped = true; }
    if (stopped && done >= most + more) { end = most; break; }
    if (ai < auto.length) { const pos = stepAt(times, times[job.from] + done / rate); while (ai < auto.length && auto[ai][0] <= pos + 1e-6) { tell(auto[ai++]); } }
    const left = (stopped ? most + more : stopAt) - done, n = tail ? Math.min(BLOCK, left) : BLOCK;
    const pk = block(n, done, tail ? most : stopAt, tail ? most : stopAt);
    done += n;
    if (stopped && tail && !job.fixed) { quiet = pk < 3.2e-5 ? quiet + n : 0; if (quiet >= gap + more) { end = Math.max(stopAt, done - more); break; } }
    if (!await chores()) return null;
  }
  flushMix(); flushStems();
  // (every file the same length)
  const files = [], sum = !!io.sum;
  end -= skip;
  if (mixW && job.wrap) {
    // Fold in float before quantizing. A short loop may receive many
    // revolutions of a delay. Work a take part at a time even for long songs.
    const body = stopAt - skip, source = await mixW.end(false, end);
    if (body < 1) throw Error('The loop has no samples');
    const pcm = new Blob(source.parts.slice(1)), dest = new Writer(mixW.name, rate, job.format, dither, 1, mixW.bext);

    // Match the wrap endpoints without cutting a hole in the loop.
    const fade = Math.min(Math.floor(body/2), Math.round(.002*rate));
    const delta = [0,0];
    for (let i=0; i<end; i+=body) {
      const first = new Float32Array(await pcm.slice(i*8,i*8+8).arrayBuffer());
      const last = new Float32Array(await pcm.slice((i+body-1)*8,(i+body)*8).arrayBuffer());
      for(let c=0;c<2;c++) delta[c] += ((last[c]||0)-(first[c]||0))/2;
    }
    for (let i = 0; i < body; i += 65536) {
      const n = Math.min(65536, body - i), l = new Float32Array(n), r = new Float32Array(n);
      for (let j = i; j < end; j += body) {
        const x = new Float32Array(await pcm.slice(j*8, (j+n)*8).arrayBuffer());
        for (let k=0; k<x.length/2; ++k) { l[k] += x[2*k]; r[k] += x[2*k+1]; }
      }
      for(let k=0;k<n;k++) {
        const d=Math.min(i+k,body-1-i-k);
        if(d>=fade) continue;
        const a=(i+k<fade?1:-1)*(.5+.5*Math.cos(Math.PI*d/fade));
        l[k]+=a*delta[0]; r[k]+=a*delta[1];
      }
      dest.add(l,r);
    }
    end = body;
    files.push(await dest.end(sum, end));
  } else if (mixW) files.push(await mixW.end(sum, end));
  let stems = null;
  if (lay && pre && rest) {
    const kept = []; for (const l of labels) { const x = w.get(l); if (x.enc.peak > 0) kept.push({ sum: l.sum, f: await x.end(sum, end) }); }
    const residue = restPeak > 1e-5; // (under -100 dB it is the rounding of the sum: no file)
    if (residue) kept.push({ sum: true, f: await rest.end(sum, end) });
    stems = { files: kept.map(x => x.f), adds: kept.filter(x => x.sum).map(x => x.f.name), pre: await pre.end(sum, end), rest: restPeak, throughMaster: false };
  } else if (throughMaster) {
    // Print each non-muted track soloed through its own sends + the full master bus chain.
    const active = (song.tracks || []).map((tr, t) => ({ tr, t })).filter(x => !x.tr.mute);
    const kept = [];
    for (let idx = 0; idx < active.length; ++idx) {
      if (io.stopped && io.stopped()) return null;
      await io.rest?.();
      if (io.stopped?.()) return null;
      const { tr, t } = active[idx];
      const stemName = 'Stems/Through master/' + String(t + 1).padStart(2, '0') + ' ' + safe(tr.name, 'Track') + '.wav';
      const sw = new Writer(stemName, rate, job.format, dither, 100 + t, bextFor(name + ' - ' + safe(tr.name, 'Track') + ' (through master)'));
      const soloSong = JSON.parse(JSON.stringify(prepared));
      soloSong.tracks.forEach((q, k) => { q.solo = k === t ? 1 : 0; });
      eng.call('stop');
      if (eng.call('setSong', JSON.stringify(soloSong), 1) !== true) throw new Error('the engine would not take the song');
      for (let i = 0; i < Math.round(rate * 0.15); i += BLOCK) eng.process(BLOCK);
      eng.call('transport', { mode: 'SONG', rec: false, metro: false }); eng.call('locate', { bar: Math.floor(job.from / 16) }); eng.call('play', job.to - Math.floor(job.from / 16) * 16, job.from > 0); // (this much and no more: the next pass's first note may be early)
      let sd = 0, sStop = false, sSkip = late, sQuiet = 0, sai = 0;
      const bufL = new Float32Array(SIZE), bufR = new Float32Array(SIZE); let bn = 0;
      while (true) {
        if (!(sd % (BLOCK * 64))) {
          await io.rest?.();
          if (io.stopped?.()) return null;
        }
        if (!sStop && sd >= stopAt) { eng.call('stop'); sStop = true; }
        if (sStop) { if (!tail) { if (sd >= stopAt + late) break; } else if (sd >= most + late) break; }
        if (sai < auto.length) { const pos = stepAt(times, times[job.from] + sd / rate); while (sai < auto.length && auto[sai][0] <= pos + 1e-6) tell(auto[sai++]); }
        const left = (sStop ? most + late : stopAt) - sd, n = Math.min(BLOCK, sStop && !tail ? stopAt + late - sd : left);
        const o = eng.process(n); let pk = 0;
        for (let c = 0; c < 2; ++c) for (let i = 0; i < n; ++i) { const a = Math.abs(o[c][i]); if (a > pk) pk = a; }
        let a = Math.min(sSkip, n); sSkip -= a; const e = Math.min(n, end - (sd - late));
        while (a < e) { const m = Math.min(e - a, SIZE - bn); bufL.set(o[0].subarray(a, a + m), bn); bufR.set(o[1].subarray(a, a + m), bn); bn += m; a += m; if (bn === SIZE) { sw.add(bufL.slice(0, bn), bufR.slice(0, bn)); bn = 0; } }
        sd += n;
        if (sStop && tail) { sQuiet = pk < 3.2e-5 ? sQuiet + n : 0; if (sQuiet >= gap + late) break; }
        if (io.stopped && io.stopped()) return null;
      }
      if (bn) sw.add(bufL.slice(0, bn), bufR.slice(0, bn));
      if (sw.enc.peak > 0) kept.push({ sum: false, f: await sw.end(sum, end) });
      if (io.progress) io.progress(Math.min(1, 0.5 + 0.5 * (idx + 1) / Math.max(1, active.length)));
    }
    stems = { files: kept.map(x => x.f), adds: [], pre: null, rest: 0, throughMaster: true };
  }
  const notes = job.midi || job.musicxml || job.mxl ? noteFiles(job, evs, rate) : { files: [], left: [] };
  if (io.progress) io.progress(1);
  // (without her card, or his, SUNG sings their notes: the file says what it is)
  if (missed.length) notes.left.push('The Singer did not load, so SUNG sings ' + missed.map((/** @type {number} */ t) => (song.tracks[t] || {}).name || 'Track ' + (t + 1)).join(', '));
  return { name, files, stems, notes: notes.files, left: notes.left, midi: job.midi ? notes.files[0].bytes : null, seconds: end / rate, took: (Date.now() - t0) / 1000, rate, format: job.format, late, pdc };
}

/** the folder of an export in one zip: the mix, the stems, the MIDI file, the tempo and what is what
 * @param {any} r what render() gave, its files with their sums @param {ExportJob} job */
function folder(r, job) {
  const top = r.name + '/', files = /** @type {any[]} */ ([]), put = (/** @type {any} */ f) => files.push({ ...f, name: top + f.name }), add = (/** @type {string} */ name, /** @type {Uint8Array} */ b) => put({ name, parts: [b], size: b.length, crc: crc32(b) });
  r.files.forEach(put);
  if (r.stems) { r.stems.files.forEach(put); if (r.stems.pre) put(r.stems.pre); }
  for (const f of r.notes || []) add(f.name, f.bytes);
  const lines = []; let was = 0;
  for (let s = job.from; s < job.to; ++s) { const bpm = 15 / (job.times[s + 1] - job.times[s]); if (Math.abs(bpm - was) > 0.0005) lines.push((job.times[s] - job.times[job.from]).toFixed(6) + '\t' + ((s - job.from) / 4 + 1).toFixed(2) + '\t' + bpm.toFixed(3)); was = bpm; }
  const m = job.meter || { num: 4, den: 4 };
  add('Tempo.txt', text('Time signature ' + m.num + '/' + m.den + '\nSeconds\tQuarter note\tBPM\n' + lines.join('\n') + '\n'));
  add('Read me.txt', text([r.name, '', ...r.left || [], 'Every file starts at bar ' + (job.from / 16 + 1) + ' of the song. Put them all at the same place.', r.rate + ' Hz, ' + (r.format === '32f' ? '32-bit floating point' : r.format + '-bit') + (job.bext ? ', Broadcast WAV (bext).' : '.'),
    ...(r.stems ? r.stems.throughMaster
      ? ['', 'Each stem was printed solo through its sends and the full master bus (EQ, glue, tape, limiter).']
      : ['', 'Each stem is taken after its own fader. These add up to "Mix before the master.wav":', ...r.stems.adds.map((/** @type {string} */ x) => '  ' + x), 'A track in "In buses" is already in its bus.', 'The song\'s own file is after the master: its fader, transitions, compressor and limiter.'] : []), ''].join('\n')));
  return zip(files);
}

/** what a render hands over: the one file it made, or the folder as a zip; and what to say of it @param {any} r @param {ExportJob} job */
function packed(r, job) {
  const names = [...r.files.map((/** @type {any} */ f) => f.name), ...(r.stems ? [...r.stems.files.map((/** @type {any} */ f) => f.name), ...(r.stems.pre ? [r.stems.pre.name] : [])] : []), ...(r.notes || []).map((/** @type {any} */ f) => f.name)];
  const one = names.length === 1, f = r.files[0];
  const blob = one ? !f ? new Blob([r.notes[0].bytes], { type: r.notes[0].type }) : new Blob(f.parts, { type: 'audio/wav' }) : new Blob(folder(r, job), { type: 'application/zip' });
  return { name: one ? names[0] : r.name + '.zip', blob, files: names, seconds: r.seconds, took: r.took, peak: f ? f.peak : 0, over: f ? f.over : 0, left: r.left || [] };
}

/** @param {Awaited<ReturnType<typeof render>>} r @param {ExportJob} job */
function result(r, job) {
  if (!r) return null;
  return job.pcm ? new Blob(r.files[0].parts.slice(1)) : packed(r,job);
}
root.S88Export = { result, carryIn, packed, FORMATS, BLOCK, PPQ, safe, bextChunk, wavHeader, encoder, crc32, zip, noteFiles, temposOf, stepAt, openEngine, load, render, folder };
})(typeof globalThis !== 'undefined' ? globalThis : /** @type {any} */ (self));
