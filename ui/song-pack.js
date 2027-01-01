// STELLATE 88: a song or a sound packed small enough for a link (#s= and #p=). Notes become short rows, a sampler's map becomes
// columns, and a song is deflated. Exposes window.S88SongPack (and module.exports in Node).
(function () {
'use strict';
/** @typedef {{ s?: number, n?: number, l?: number, v?: number, p?: number, c?: number, r?: number, o?: number, g?: number, a?: number, w?: unknown }} LinkNote */
/** @typedef {(number | undefined)[]} NoteRow */
/** @typedef {string | number | undefined} Cell @typedef {[string, number, string | Cell[]]} Column */
/** @typedef {{ regions?: Record<string, Cell>[], __rows?: [number, Column[]] }} LinkMap */
/** what a link packs; the rest of a sound goes as it is
 * @typedef {{ name?: string, handling?: number, player?: string, sympathy?: number, materialMix?: number[], micLX?: number, micLY?: number, micRX?: number, micRY?: number, sampler?: LinkMap, mod?: ({ src?: unknown, dst?: unknown, amt?: number } | null)[] }} LinkPatch */
/** @typedef {{ notes?: (LinkNote | null)[], __nc?: NoteRow[] } | null} LinkPattern */
/** @typedef {{ patch?: LinkPatch, kit?: LinkPatch[], sounds?: { patch?: LinkPatch, kit?: LinkPatch[] }[], patterns?: LinkPattern[] }} LinkTrack */
/** @typedef {{ tracks?: LinkTrack[] }} LinkSong */
/** @typedef {{ name: string, patch: LinkPatch }} LinkSound */

/** @param {Uint8Array} bytes */
function crc8(bytes) {
  let c = 0;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i] ?? 0;
    for (let k = 0; k < 8; k++) c = (c & 0x80) ? (((c << 1) ^ 0x07) & 0xFF) : ((c << 1) & 0xFF);
  }
  return c & 0xFF;
}

// Base64url (no padding, URL-safe without escaping)
/** @param {Uint8Array} u8 */
function toB64u(u8) {
  let bin = '';
  for (const byte of u8) bin += String.fromCharCode(byte);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** @param {string} str */
function fromB64u(str) {
  const clean = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 ? '='.repeat(4 - (clean.length % 4)) : '';
  return Uint8Array.from(atob(clean + pad), c => c.charCodeAt(0));
}

// ======================================================================= DEFLATE HELPERS (Browser + Node fallback)
/** @param {Uint8Array<ArrayBuffer>} u8 */
async function deflateBytes(u8) {
  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('deflate');
    const w = cs.writable.getWriter();
    w.write(u8); w.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return { mode: 'z', data: new Uint8Array(buf) };
  }
  return { mode: 'r', data: u8 };
}
/** @param {string | undefined} mode @param {Uint8Array<ArrayBuffer>} u8 */
async function inflateBytes(mode, u8) {
  if (mode === 'z' && typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('deflate');
    const w = ds.writable.getWriter();
    w.write(u8); w.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  }
  return u8;
}

/** @param {(LinkNote | null)[]} notes */
function packNotesCompact(notes) {
  if (!Array.isArray(notes) || !notes.length) return [];
  // Sort by step so we can delta-encode note starts cleanly
  const sorted = notes.filter(nt => !!nt).sort((a, b) => (a.s || 0) - (b.s || 0) || (a.n || 0) - (b.n || 0));
  /** @type {NoteRow[]} */
  const out = [];
  let prevS = 0;
  for (const nt of sorted) {
    const s = Number(nt.s || 0);
    const ds = Number((s - prevS).toFixed(3));
    prevS = s;
    const n = nt.n != null ? nt.n : 60;
    const l = nt.l != null ? Number(Number(nt.l).toFixed(3)) : 1;
    const v = nt.v != null ? Math.round(nt.v) : 100;
    // Emit minimal tuple; include extra fields only when non-default
    const hasExtra = (nt.p != null && nt.p !== 100) || nt.c || (nt.r != null && nt.r !== 1) || nt.o || nt.g || nt.a;
    if (!hasExtra) {
      if (v === 100 && l === 1) out.push([ds, n]);
      else if (v === 100) out.push([ds, n, l]);
      else out.push([ds, n, l, v]);
    } else {
      out.push([ds, n, l, v, nt.p != null ? nt.p : 100, nt.c || 0, nt.r != null ? nt.r : 1, nt.o || 0, nt.g || 0, nt.a || 0]);
    }
  }
  return out;
}

/** @param {NoteRow[]} arr */
function unpackNotesCompact(arr) {
  /** @type {LinkNote[]} */
  const out = [];
  let curS = 0;
  for (const row of arr) {
    if (!Array.isArray(row)) { out.push(row); continue; }
    curS = Number((curS + Number(row[0] || 0)).toFixed(3));
    /** @type {LinkNote} */
    const nt = { s: curS, n: row[1] != null ? row[1] : 60, l: row[2] != null ? row[2] : 1, v: row[3] != null ? row[3] : 100 };
    if (row.length > 4) {
      nt.p = row[4] != null ? row[4] : 100;
      if (row[5]) nt.c = row[5];
      nt.r = row[6] != null ? row[6] : 1;
      if (row[7]) nt.o = row[7];
      if (row[8]) nt.g = row[8];
      if (row[9]) nt.a = row[9];
    }
    out.push(nt);
  }
  return out;
}

// Place repeated values next to one another in the deflate window. Store
// sparse columns as index/value pairs, so missing fields stay absent.
/** @param {LinkMap | undefined} map */
function packRegions(map) {
  const rows=map?.regions;
  if (!map || !Array.isArray(rows) || rows.length<128) return;
  /** @type {Map<string, Cell[]>} */
  const fields=new Map();
  rows.forEach((r,i)=>{
    for (const [key,v] of Object.entries(r)) {
      let list = fields.get(key);
      if (!list) { list = []; fields.set(key, list); }
      list.push(i,v);
    }
  });
  /** @type {Column[]} */
  const columns=[];
  for (const [key,data] of fields) {
    const dense=data.length===2*rows.length;
    const values=dense?data.filter((_,i)=>i%2):data;
    // Sequential recording names otherwise dominate a large bank's link.
    const prefix=typeof values[0]==='string'?values[0].replace(/0$/,''):null;
    if (dense && prefix!=null && values.every((v,i)=>v===prefix+i)) columns.push([key,2,prefix]);
    else columns.push([key,dense?1:0,values]);
  }
  map.__rows=[rows.length,columns];
  delete map.regions;
}
/** @param {LinkMap | undefined} map */
function unpackRegions(map) {
  if (!map?.__rows) return;
  const [n,columns]=map.__rows;
  if (!Number.isInteger(n) || n<1 || n>12338 || !Array.isArray(columns)) throw Error('Invalid sampler map');
  /** @type {Record<string, Cell>[]} */
  const rows=Array.from({length:n},()=>({}));
  let count=0;
  for (const [key,kind,data] of columns) {
    if (!/^\w+$/.test(key) || key==='__proto__' || (count+=kind?n:data.length/2)>1000000)
      throw Error('Invalid sampler column');
    if (kind===2 && typeof data==='string' && data.length<1024) rows.forEach((r,i)=>{ r[key]=data+i; });
    else if (kind===1 && Array.isArray(data) && data.length===n) rows.forEach((r,i)=>{ r[key]=data[i]; });
    else if (kind===0 && Array.isArray(data) && data.length%2===0) {
      for (let i=0;i<data.length;i+=2) {
        const idx = data[i];
        if (typeof idx !== 'number' || !Number.isInteger(idx) || idx<0 || idx>=n) throw Error('Invalid region');
        const target = rows[idx];
        if (target) target[key]=data[i+1];
      }
    } else throw Error('Invalid sampler data');
  }
  map.regions=rows;
  delete map.__rows;
}
/** @param {LinkPatch | undefined} p */
function packPatch(p) {
  packRegions(p?.sampler);
  // An empty route says nothing.
  if (Array.isArray(p?.mod)) p.mod = p.mod.filter(r => r && r.src && r.dst && Math.abs(r.amt || 0) > 0);
}
/** @param {unknown} song */
function packSongForUrl(song) {
  /** @type {LinkSong} */
  const s = JSON.parse(JSON.stringify(song));
  for (const tr of (s.tracks || [])) {
    packPatch(tr.patch);
    if (Array.isArray(tr.kit)) for (const kp of tr.kit) packPatch(kp);
    if (Array.isArray(tr.sounds)) for (const sd of tr.sounds) {
      packPatch(sd.patch);
      if (Array.isArray(sd.kit)) for (const kp of sd.kit) packPatch(kp);
    }
    if (Array.isArray(tr.patterns)) {
      for (const pat of tr.patterns) {
        if (pat && Array.isArray(pat.notes) && pat.notes.length) {
          // The compact tuple has no lyric field. Keep sung patterns in the
          // existing plain form so older studios can read the words too.
          if (pat.notes.some(nt => nt && nt.w != null)) continue;
          pat.__nc = packNotesCompact(pat.notes);
          delete pat.notes;
        }
      }
    }
  }
  return s;
}

/** @param {LinkSong} s */
function unpackSongFromUrl(s) {
  const unpackPatch = (/** @type {LinkPatch | undefined} */ p) => unpackRegions(p?.sampler);
  for (const tr of (s.tracks || [])) {
    unpackPatch(tr.patch);
    if (Array.isArray(tr.kit)) for (const kp of tr.kit) unpackPatch(kp);
    if (Array.isArray(tr.sounds)) for (const sd of tr.sounds) {
      unpackPatch(sd.patch);
      if (Array.isArray(sd.kit)) for (const kp of sd.kit) unpackPatch(kp);
    }
    if (Array.isArray(tr.patterns)) {
      for (const pat of tr.patterns) {
        if (pat && Array.isArray(pat.__nc)) {
          pat.notes = unpackNotesCompact(pat.__nc);
          delete pat.__nc;
        }
      }
    }
  }
  return s;
}

// Binary container for optical floppy strip & compact storage: 'S88B' 0x01 mode(z/r) + deflated packed JSON
/** @param {unknown} song */
async function encodeSongBytes(song) {
  const rawJson = JSON.stringify(song);
  const packed = JSON.stringify(packSongForUrl(song));
  const u8 = new TextEncoder().encode(packed);
  const { mode, data } = await deflateBytes(u8);
  const out = new Uint8Array(6 + data.length);
  out[0] = 0x53; out[1] = 0x38; out[2] = 0x38; out[3] = 0x42; // 'S88B'
  out[4] = 1; // version
  out[5] = mode === 'z' ? 1 : 0;
  out.set(data, 6);
  return { bytes: out, rawBytes: rawJson.length, packedBytes: out.length, mode };
}

/** @param {Uint8Array<ArrayBuffer> | null | undefined} bytes */
async function decodeSongBytes(bytes) {
  if (!bytes || bytes.length < 7) return null;
  if (bytes[0] !== 0x53 || bytes[1] !== 0x38 || bytes[2] !== 0x38 || bytes[3] !== 0x42) return null;
  if (bytes[4] !== 1) return null;
  const mode = bytes[5] === 1 ? 'z' : 'r';
  const raw = await inflateBytes(mode, bytes.subarray(6));
  const json = new TextDecoder().decode(raw);
  return unpackSongFromUrl(JSON.parse(json));
}

/** @param {unknown} song @param {string} [baseUrl] */
async function encodeSongUrl(song, baseUrl) {
  const rawJson = JSON.stringify(song);
  const packed = JSON.stringify(packSongForUrl(song));
  const te = new TextEncoder();
  const u8 = te.encode(packed);
  const { mode, data } = await deflateBytes(u8);
  const hash = '#s=1' + mode + '.' + toB64u(data);
  const base = baseUrl != null ? baseUrl : (typeof location !== 'undefined' ? (location.origin + location.pathname + location.search) : '');
  return {
    hash,
    url: base + hash,
    chars: hash.length,
    rawBytes: rawJson.length,
    packedBytes: data.length,
  };
}

/** @param {string} hash */
async function decodeSongHash(hash) {
  const h = String(hash || '');
  const m = h.match(/^#?s=1([zr])\.([A-Za-z0-9\-_]+)$/);
  if (!m) return null;
  const raw = await inflateBytes(m[1], fromB64u(m[2] ?? ''));
  const json = new TextDecoder().decode(raw);
  return unpackSongFromUrl(JSON.parse(json));
}

// A sound's link holds the sound as it is, after one byte that says whether the rest arrived whole.
/** @param {{ name?: string, patch?: { name?: string } }} track */
function encodePreset(track) {
  /** @type {LinkPatch} */
  const patch = JSON.parse(JSON.stringify(track.patch || track));
  packPatch(patch);
  const body = new TextEncoder().encode(JSON.stringify({ name: patch.name || track.name || '', patch }));
  const out = new Uint8Array(body.length + 1);
  out.set(body, 1);
  out[0] = crc8(body);
  return out;
}

/** @param {Uint8Array | null | undefined} bytes @returns {LinkSound | null} */
function decodePreset(bytes) {
  if (!bytes || bytes.length < 3) return null;
  const body = bytes.subarray(1);
  if (crc8(body) !== bytes[0]) return null;
  let sound;
  try { sound = JSON.parse(new TextDecoder().decode(body)); } catch { return null; }
  if (!sound?.patch || typeof sound.patch !== 'object') return null;
  unpackRegions(sound.patch.sampler);
  return sound;
}

/** @param {Parameters<typeof encodePreset>[0]} track @param {string} [baseUrl] */
function encodePresetUrl(track, baseUrl) {
  const bytes = encodePreset(track);
  const hash = '#p=' + toB64u(bytes);
  const base = baseUrl != null ? baseUrl : (typeof location !== 'undefined' ? (location.origin + location.pathname + location.search) : '');
  return { hash, url: base + hash, bytes: bytes.length, chars: hash.length };
}

/** @param {string} hash */
function decodePresetHash(hash) {
  const h = String(hash || '');
  const m = h.match(/^#?p=([A-Za-z0-9\-_]+)$/);
  if (!m) return null;
  return decodePreset(fromB64u(m[1] ?? ''));
}

const S88SongPack = {
  encodePreset,
  decodePreset,
  encodePresetUrl,
  decodePresetHash,
  encodeSongBytes,
  decodeSongBytes,
  encodeSongUrl,
  decodeSongHash,
};
Reflect.set(typeof window !== 'undefined' ? window : globalThis, 'S88SongPack', S88SongPack);
if (typeof module !== 'undefined' && module.exports) module.exports = S88SongPack;
})();
