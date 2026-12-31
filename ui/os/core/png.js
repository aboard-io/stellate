// STELLATE 88 system software: the song as a PNG. The picture is the song (its title, the
// arrangement as coloured clips with their notes, the chord track) drawn into a 16-colour
// indexed image; the song itself rides along in a private chunk, 'stLa':
//
//   'S88' 0x01 | u32 length of the deflated JSON | the song JSON, deflated (zlib)
//   | u16 user samples | per sample: u16 name bytes, name (UTF-8), u32 rate, u8 root,
//     u32 length of the deflated PCM, the PCM (16-bit little-endian, mono), deflated
//
// Library samples are referenced by name, not stored. Drawn tables are in the JSON already
// (song.tables). Deflate is CompressionStream('deflate'). Defines window.S88PNG.
(function () {
'use strict';
const P = window.S88PNG = /** @type {S88PNGApi} */ ({});
const te = new TextEncoder(), td = new TextDecoder();

// ======================================================================= deflate, crc
/** @param {Uint8Array} bytes @param {CompressionStream | DecompressionStream} stream */
async function pipe(bytes, stream) {
  const s = new Blob([bytes.buffer instanceof ArrayBuffer ? /** @type {Uint8Array<ArrayBuffer>} */ (bytes) : bytes.slice()]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(s).arrayBuffer());
}
P.deflate = b => pipe(b, new CompressionStream('deflate'));
P.inflate = b => pipe(b, new DecompressionStream('deflate'));
const CRC = new Uint32Array(256);
for (let n = 0; n < 256; ++n) { let c = n; for (let k = 0; k < 8; ++k) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; }
/** @param {Uint8Array} b */
const crc32 = (b, c = 0xffffffff) => { for (let i = 0; i < b.length; ++i) c = (CRC[(c ^ (b[i] ?? 0)) & 255] ?? 0) ^ (c >>> 8); return c; };
/** @param {number} v */
const u32 = v => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
/** @param {string} type @param {Uint8Array} data */
function chunk(type, data) {
  const t = te.encode(type), out = new Uint8Array(12 + data.length);
  out.set(u32(data.length), 0); out.set(t, 4); out.set(data, 8);
  const c = (crc32(data, crc32(t)) ^ 0xffffffff) >>> 0; out.set(u32(c), 8 + data.length);
  return out;
}
/** @param {Uint8Array[]} parts */
const cat = parts => { const n = parts.reduce((a, p) => a + p.length, 0), o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o; };
P.toB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, /** @type {number[]} */ (/** @type {unknown} */ (u.subarray(i, i + 0x8000)))); return btoa(s); }; // (apply takes any array-like)
P.fromB64 = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; ++i) u[i] = s.charCodeAt(i); return u; };

// ======================================================================= a tiny raster for the picture
const PAL = ['000', '223', '445', 'bbc', '778', 'eed', '9bd', '127', 'f63', 'fb2', '9d4', '3cb', '5af', '87f', 'c6e', 'fff'];
const TC = [8, 9, 10, 11, 12, 13, 14, 8];
/** @type {Record<string, number[]>} */
const FONT = { // 5 x 7, rows as 5-bit numbers
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31], 0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
  4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12], '-': [0, 0, 0, 31, 0, 0, 0], ':': [0, 12, 12, 0, 12, 12, 0], '/': [1, 1, 2, 4, 8, 16, 16], '#': [10, 10, 31, 10, 31, 10, 10],
  '+': [0, 4, 4, 31, 4, 4, 0], "'": [4, 4, 8, 0, 0, 0, 0], '!': [4, 4, 4, 4, 4, 0, 4], '?': [14, 17, 1, 2, 4, 0, 4], '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8], '&': [12, 18, 20, 8, 21, 18, 13],
  ',': [0, 0, 0, 0, 12, 4, 8], '*': [0, 4, 21, 14, 21, 4, 0], b: [16, 16, 22, 25, 17, 17, 30], '…': [0, 0, 0, 0, 0, 0, 21],
};
// the few small letters the label prints (its address, https://stellate.app), drawn when a text keeps its case
/** @type {Record<string, number[]>} */
const LOWER = { a: [0, 0, 14, 1, 15, 17, 15], e: [0, 0, 14, 17, 31, 16, 14], h: [16, 16, 22, 25, 17, 17, 17], l: [12, 4, 4, 4, 4, 4, 14],
  p: [0, 0, 30, 17, 30, 16, 16], s: [0, 0, 15, 16, 14, 1, 30], t: [8, 8, 28, 8, 8, 9, 6] };
P.URL = 'https://stellate.app';
// the disk's look, from facts about the song (the disk box draws the same): the plastic by the
// genre's family, a few kinds of music each a colour of their own (a song with no genre, black); the label's band by the
// tempo (under 90 BPM blue, under 120 green, under 140 amber, faster red). shell: the body and its lit edge, 12-bit;
// band: the palette index (8..15, the track colours). The disk box's named colours are these (gfx.js dk*)
P.SHELLS = [ // [name, body, edge, the words (comma-separated) in a family's or a genre's name that make it this]
  ['BLACK', '223', '445', ''],
  ['ELECTRONIC', '235', '358', 'HOUSE,TECHNO,TRANCE,ACID,GARAGE,DRUM+BASS,SYNTHPOP,SYNTHWAVE,IDM,BREAKBEAT,BIG BEAT,HYPERPOP,EURODANCE,AMAPIANO,GRIME,DRILL,TRAP,CHIP,ELECTRO,RAVE'],
  ['ROCK', '422', '644', 'ROCK,PUNK,METAL,GRUNGE,SURF,PSYCH,KRAUT,NEW WAVE,ROCKABILLY'],
  ['ROOTS', '432', '654', 'BLUES,SLOW BLUES,COUNTRY,BLUEGRASS,FOLK,RAGTIME,POLKA,JIG,MARCH,KLEZMER,DOO-WOP,WALTZ'],
  ['SOUL', '324', '547', 'JAZZ,JAZZ WALTZ,SWING,SOUL,NEO-SOUL,FUNK,G-FUNK,TAMBOURINE,GOSPEL,NEW JACK,DISCO,BOOM BAP,CITY POP,BALLAD,R&B,HIP HOP'],
  ['WORLD', '243', '465', 'BOSSA,SAMBA,SALSA,CUMBIA,TANGO,REGGAE,DUB,SKA,DANCEHALL,REGGAETON,AFROBEAT,HIGHLIFE,SOCA,MERENGUE,BACHATA,FLAMENCO,FADO,MARIACHI,GAMELAN,RAGA,EXOTICA,K-POP,SPY'],
  ['CHOIR', '445', '778', 'CHORALE,GREGORIAN,ORCHESTRAL,MINUET,BARBERSHOP,HYMN,CHANT'],
  ['AMBIENT', '244', '477', 'AMBIENT,DREAM POP,LO-FI,TRIP HOP,DOWNTEMPO'],
];
// the family of a genre (the composer's, when it is loaded)
P.familyOf = (genre, M) => { try { const B = M && M.band; const g = B && B.genre ? B.genre(genre) : null; return g && g.family ? String(g.family) : ''; } catch (e) { return ''; } };
// facts: {genre, family, bpm}; returns {shell: index into P.SHELLS, band: palette index}. The family is asked first,
// then the genre's own name (a whole word or name of it: ACID HOUSE is HOUSE)
P.diskLook = f => {
  /** @param {string | undefined} s @param {string} w */
  const has = (s, w) => (' ' + String(s || '').toUpperCase() + ' ').includes(' ' + w + ' ');
  let shell = 0;
  for (const s of [f.family, f.genre]) for (let k = 1; k < P.SHELLS.length && s && !shell; ++k) { const sh = P.SHELLS[k]; if (sh && sh[3].split(',').some(w => has(s, w))) shell = k; }
  const bpm = Number(f.bpm) || 120, band = bpm < 90 ? 12 : bpm < 120 ? 10 : bpm < 140 ? 9 : 8;
  return { shell, band };
};
/** @param {number} w @param {number} h @returns {Raster} */
function raster(w, h) {
  const px = new Uint8Array(w * h);
  /** @type {Raster} */
  const r = {
    w, h, px,
    rect: (x, y, rw, rh, c) => { x = Math.round(x); y = Math.round(y); rw = Math.round(rw); rh = Math.round(rh); for (let j = Math.max(0, y); j < Math.min(h, y + rh); ++j) px.fill(c, j * w + Math.max(0, x), j * w + Math.min(w, x + rw)); },
    text: (x, y, s, c, sc = 1, lean = 0, keepCase = false) => { for (const ch of keepCase ? String(s) : String(s).toUpperCase()) { const gl = (keepCase && LOWER[ch]) || FONT[ch] || FONT[ch.toUpperCase()] || FONT['?']; if (gl) for (let j = 0; j < 7; ++j) { const row = gl[j] ?? 0; for (let i = 0; i < 5; ++i) if (row & (16 >> i)) r.rect(x + i * sc + Math.round((6 - j) * lean), y + j * sc, sc, sc, c); } x += 6 * sc; } return x; },
  };
  return r;
}
// the picture of a song: a 3.5" floppy disk, 360 x 376, its label lettered by hand. The label, top to bottom: the
// coloured band; the name (elided past 14 letters) and the maker's mark; the facts on the rules; the arrangement; and
// at its foot the machine's address, https://stellate.app, in the label's 5 x 7 letters
// palette: 0 black, 1 the disk, 2 its edge, 3 the shutter, 4 the shutter's shade, 5 the label, 6 the label's rules, 7 the ink, 8..15 the track colours
P.picture = (song, M, opts = {}) => {
  const W = 360, H = 376, r = raster(W, H), rr = r.rect;
  // the plastic and the label's band, by the song (P.diskLook); opts.colour (a track colour) still sets the band
  const genre = song.band && ((song.band.moreLike && song.band.moreLike.to) || song.band.genre) || '';
  const look = P.diskLook({ genre, family: genre ? P.familyOf(genre, M) : '', ...(song.bpm !== undefined ? { bpm: song.bpm } : {}) });
  r.pal = PAL.slice(); const shell = P.SHELLS[look.shell]; if (shell) { r.pal[1] = shell[1]; r.pal[2] = shell[2]; }
  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} a @param {number} b */
  const dith = (x, y, w, h, a, b) => { for (let j = y; j < y + h; ++j) for (let i = x; i < x + w; ++i) if (i >= 0 && j >= 0 && i < W && j < H) r.px[j * W + i] = (i + j) & 1 ? a : b; };
  // the body: dark plastic, the cut corner top right, an edge catching the light
  rr(0, 0, W, H, 0); rr(2, 2, W - 4, H - 4, 1);
  for (let k = 0; k < 16; ++k) rr(W - 18 + k, 2 + k, 18 - k, 1, 0);
  rr(2, 2, W - 20, 1, 2); rr(2, 2, 1, H - 4, 2);
  // the recess the shutter slides along, and the shutter: a wide metal plate with an off-centre window
  dith(40, 3, 262, 132, 0, 1);
  const sx = 98, sw = 204, sh = 128;
  rr(sx, 2, sw, sh, 3); rr(sx, 2, sw, 2, 15); rr(sx, 2, 2, sh, 15); rr(sx + sw - 2, 2, 2, sh, 4); rr(sx, sh, sw, 2, 4);
  rr(sx + 18, 10, 2, sh - 22, 4); // the folded edge
  const wx = sx + 118, wy = 18, ww = 44, wh = 92;
  rr(wx - 2, wy - 2, ww + 4, wh + 4, 4); rr(wx, wy, ww, wh, 0); rr(wx + 4, wy + 6, ww - 8, wh - 12, 1); rr(wx + 4, wy + 6, ww - 8, 2, 2);
  rr(sx + 40, 112, 26, 6, 4); rr(sx + 40, 112, 26, 1, 15); // the slider's grip
  // the embossed arrow: insert this way
  for (let k = 0; k < 7; ++k) rr(18 + k, 20 + k, 14 - 2 * k, 1, 2);
  rr(23, 10, 4, 10, 2);
  // the two holes: write-protect (with its slider) and HD
  rr(14, H - 40, 20, 24, 0); rr(16, H - 38, 16, 9, 3); rr(16, H - 38, 16, 1, 15);
  rr(W - 34, H - 40, 20, 24, 0);
  r.text(W - 37, H - 13, 'HD', 2, 1);
  // the label: ruled, a coloured band, the maker's mark
  const lx = 44, ly = 148, lw = W - 88, lh = H - ly - 6, col = (opts.colour != null ? TC[opts.colour % 8] : undefined) ?? look.band;
  rr(lx, ly, lw, lh, 5); rr(lx, ly, lw, 8, col); rr(lx, ly + 8, lw, 1, 6);
  const ph = 64, py = ly + lh - ph - 20; // the picture of the song, and below it the address
  for (let y = ly + 44; y < py - 6; y += 14) rr(lx + 8, y, lw - 16, 1, 6);
  for (let i = 0; i < 8; ++i) rr(lx + lw - 82 + i * 3, ly + 13, 2, 8, TC[i] ?? 8);
  r.text(lx + lw - 56, ly + 14, 'STELLATE', 7, 1); r.text(lx + lw - 56, ly + 22, '88', 7, 1);
  // the name, lettered by pen: a lean and a wobble. Nine letters large, fourteen smaller; a longer one elided (…)
  // (the room: from the label's edge to the maker's stripes, 176 pixels)
  let name = String(song.name || 'UNTITLED').toUpperCase().trim() || 'UNTITLED';
  if ([...name].length > 14) name = [...name].slice(0, 13).join('').trimEnd() + '…';
  const sc = [...name].length > 9 ? 2 : 3;
  let x = lx + 10;
  [...name].forEach((ch, i) => { const dy = [0, -1, 1, 0, -1, 0, 1][(i * 5 + name.length) % 7] ?? 0; r.text(x, ly + 18 + dy, ch, 7, sc, sc / 3); x += 6 * sc + (i % 2); });
  // the facts, on the rules
  const keyName = (M.NOTE_NAMES || ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])[song.key || 0];
  const clips = song.clips || [], bars = Math.max(1, ...clips.map(c => c.bar + c.len), (song.loop || [0, 1])[1] ?? 1);
  const date = opts.date || new Date().toISOString().slice(0, 10);
  const facts = [`${song.bpm} BPM  ${keyName} ${String(song.scale || '').slice(0, 12)}`, `${(song.tracks || []).length} TRACKS  ${bars} BARS  ${date}`];
  if (song.band && song.band.genre) facts.push('THE BAND: ' + String(song.band.genre).toUpperCase().slice(0, 30));
  facts.forEach((f, i) => r.text(lx + 10, ly + 48 + i * 14, f, 7, 1));
  // the picture: the arrangement as coloured bars (or the genre's star), large
  const px = lx + 8, pw = lw - 16;
  rr(px - 1, py - 1, pw + 2, ph + 2, 6); rr(px, py, pw, ph, 15);
  if (song.band && song.band.genre && !clips.length) {
    const cx = px + pw / 2, cy = py + ph / 2;
    for (let k = -24; k <= 24; ++k) { rr(cx + k, cy, 1, 1, 7); if (Math.abs(k) < 18) rr(cx, cy + k * 0.8, 1, 1, 7); }
    rr(cx - 4, cy - 4, 9, 9, col); rr(cx - 1, cy - 1, 3, 3, 15);
  } else {
    const n = Math.max(1, (song.tracks || []).length), rh = Math.max(2, Math.floor((ph - 4) / n)), bw = (pw - 4) / bars;
    for (let b = 0; b <= bars; b += 4) rr(px + 2 + b * bw, py + 2, 1, rh * n, 6);
    for (const c of clips) rr(px + 2 + c.bar * bw, py + 2 + c.t * rh, Math.max(1, c.len * bw - 1), Math.max(1, rh - 1), TC[c.t % 8] ?? 8);
  }
  // the address, centred at the label's foot
  const uw = P.URL.length * 6 - 1;
  r.text(lx + Math.round((lw - uw) / 2), ly + lh - 14, P.URL, 7, 1, 0, true);
  return r;
};
P.PAL = PAL;

// ======================================================================= PNG encode (indexed, 4 bits) and decode
P.encode = async (r, extra, meta, extraChunks) => {
  const rowB = Math.ceil(r.w / 2), raw = new Uint8Array((rowB + 1) * r.h);
  for (let y = 0; y < r.h; ++y) { raw[y * (rowB + 1)] = 0; for (let x = 0; x < r.w; x += 2) raw[y * (rowB + 1) + 1 + x / 2] = ((r.px[y * r.w + x] ?? 0) << 4) | (x + 1 < r.w ? (r.px[y * r.w + x + 1] ?? 0) : 0); }
  const ihdr = new Uint8Array([...u32(r.w), ...u32(r.h), 4, 3, 0, 0, 0]);
  const pal = r.pal || PAL, plte = new Uint8Array(pal.length * 3); pal.forEach((h, i) => { for (let k = 0; k < 3; ++k) plte[i * 3 + k] = parseInt(h[k] ?? '0', 16) * 17; });
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', plte)];
  for (const [k, v] of Object.entries(meta || {})) { const t = String(v).replace(/[^\x20-\x7e]/g, '?'); parts.push(chunk('tEXt', cat([te.encode(k), new Uint8Array([0]), te.encode(t)]))); }
  if (meta && meta.Title && /[^\x20-\x7e]/.test(meta.Title)) parts.push(chunk('iTXt', cat([te.encode('Title'), new Uint8Array([0, 0, 0, 0, 0]), te.encode(String(meta.Title))])));
  if (extra) parts.push(chunk('stLa', extra));
  for (const c of extraChunks || []) if (c && c.type && c.data) parts.push(chunk(c.type, c.data));
  parts.push(chunk('IDAT', await P.deflate(raw)), chunk('IEND', new Uint8Array(0)));
  return cat(parts);
};
P.chunks = png => {
  /** @type {{ type: string, data: Uint8Array }[]} */
  const out = []; const dv = new DataView(png.buffer, png.byteOffset, png.byteLength);
  if (png[0] !== 137 || png[1] !== 80) return out;
  for (let o = 8; o + 12 <= png.length;) { const n = dv.getUint32(o); if (o + 12 + n > png.length) break; const type = td.decode(png.subarray(o + 4, o + 8)); out.push({ type, data: png.subarray(o + 8, o + 8 + n) }); o += 12 + n; }
  return out;
};

// ======================================================================= the song in and out
// The document stores synchronous, random-access indexed frames. For
// the disk only, deflate the bytes before base64 and store a repeated
// exposure once. Do this before even the first JSON copy of the song.
P.packFrames=async song=>{
  if(!song.drawings) return song;
  const clips=song.drawings.clips.slice(),seen=new Map();
  for(const [i,c] of clips.entries()){
    if(!c?.fd) continue;
    const fd=[];
    for(const frame of c.fd){
      if(seen.has(frame)) fd.push('@'+seen.get(frame));
      else{
        seen.set(frame,seen.size);
        const raw=frame.startsWith('~');
        const bytes=P.fromB64(raw?frame.slice(1):frame);
        fd.push((raw?'!~':'!')+P.toB64(await P.deflate(bytes)));
      }
    }
    clips[i]={...c,fd};
  }
  return {...song,drawings:{...song.drawings,clips}};
};
/** @param {string} json */
async function unpackFrames(json){
  if(!json.includes('"drawings"') || !json.includes('"fd":["!')) return json;
  /** @type {RawSong} */
  const song=JSON.parse(json);
  /** @type {string[]} */
  const seen=[];
  let count=0;
  for(const c of song.drawings?.clips||[]){
    if(!c?.fd) continue;
    for(const [i,value] of c.fd.entries()){
      if(++count>64) throw Error('Too many painting frames');
      if(value.startsWith('@')){
        const old=seen[Number(value.slice(1))];
        if(old==null) throw Error('Missing painting frame');
        c.fd[i]=old;
      }else if(value.startsWith('!')){
        const raw=value.startsWith('!~');
        const b=await P.inflate(P.fromB64(value.slice(raw?2:1)));
        if(b.length>1920*1080*2) throw Error('Oversized painting frame');
        const frame=(raw?'~':'')+P.toB64(b);
        c.fd[i]=frame;seen.push(frame);
      }
    }
  }
  return JSON.stringify(song);
}
const SHA256_K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
];
/** Pure synchronous SHA-256 of raw bytes as 64 lowercase hex digits.
 * @param {Uint8Array} bytes @returns {string} */
function sha256Bytes(bytes) {
  const len = bytes.length;
  const total = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(total);
  buf.set(bytes);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, Math.floor(len / 0x20000000), false);
  dv.setUint32(total - 4, (len << 3) >>> 0, false);
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  const rotr = (/** @type {number} */ x, /** @type {number} */ n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; ++i) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; ++i) {
      const s0 = rotr(w[i - 15] ?? 0, 7) ^ rotr(w[i - 15] ?? 0, 18) ^ ((w[i - 15] ?? 0) >>> 3);
      const s1 = rotr(w[i - 2] ?? 0, 17) ^ rotr(w[i - 2] ?? 0, 19) ^ ((w[i - 2] ?? 0) >>> 10);
      w[i] = ((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) >>> 0;
    }
    let a = h[0] ?? 0, b = h[1] ?? 0, c = h[2] ?? 0, d = h[3] ?? 0;
    let e = h[4] ?? 0, f = h[5] ?? 0, g = h[6] ?? 0, hh = h[7] ?? 0;
    for (let i = 0; i < 64; ++i) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + (SHA256_K[i] ?? 0) + (w[i] ?? 0)) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] = ((h[0] ?? 0) + a) >>> 0; h[1] = ((h[1] ?? 0) + b) >>> 0;
    h[2] = ((h[2] ?? 0) + c) >>> 0; h[3] = ((h[3] ?? 0) + d) >>> 0;
    h[4] = ((h[4] ?? 0) + e) >>> 0; h[5] = ((h[5] ?? 0) + f) >>> 0;
    h[6] = ((h[6] ?? 0) + g) >>> 0; h[7] = ((h[7] ?? 0) + hh) >>> 0;
  }
  return h.map(v => v.toString(16).padStart(8, '0')).join('');
}
P.sha256Bytes = sha256Bytes;
P.MAX_EXT_STATE_BLOB = 64 * 1024 * 1024;
P.MAX_EXT_STATE_TOTAL = 128 * 1024 * 1024;

// samples: [{name, rate, root, pcm: Int16Array}] (the user's own); extStates: {ref: Uint8Array}; returns the PNG bytes
P.exportSong = async (song, M, samples = [], extStates = null) => {
  const json = te.encode(typeof song === 'string' ? song : JSON.stringify(song));
  const dj = await P.deflate(json);
  const parts = [new Uint8Array([83, 56, 56, 1]), new Uint8Array(u32(dj.length)), dj, new Uint8Array([(samples.length >> 8) & 255, samples.length & 255])];
  for (const s of samples) {
    const nb = te.encode(s.name || 'SAMPLE'), pcm = new Uint8Array(s.pcm.buffer, s.pcm.byteOffset, s.pcm.byteLength), dp = await P.deflate(pcm);
    parts.push(new Uint8Array([(nb.length >> 8) & 255, nb.length & 255]), nb, new Uint8Array(u32(s.rate || 44100)), new Uint8Array([s.root || 60]), new Uint8Array(u32(dp.length)), dp);
  }
  /** @type {{ type: string; data: Uint8Array }[]} */
  const extraChunks = [];
  const stateEntries = extStates ? Object.entries(extStates).filter(([k, v]) => !!k && v instanceof Uint8Array && v.length > 0) : [];
  if (stateEntries.length) {
    const maxBlob = P.MAX_EXT_STATE_BLOB || 64 * 1024 * 1024;
    const maxTotal = P.MAX_EXT_STATE_TOTAL || 128 * 1024 * 1024;
    let totalStateBytes = 0;
    for (const [ref, bytes] of stateEntries) {
      if (bytes.length > maxBlob) {
        throw new Error('Plug-in state blob ' + ref + ' exceeds the ' + Math.max(1, Math.round(maxBlob / 1048576)) + ' MiB limit.');
      }
      totalStateBytes += bytes.length;
      if (totalStateBytes > maxTotal) {
        throw new Error('Total plug-in state exceeds the ' + Math.max(1, Math.round(maxTotal / 1048576)) + ' MiB song limit.');
      }
    }
    /** @type {Uint8Array[]} */
    const sp = [new Uint8Array([(stateEntries.length >> 8) & 255, stateEntries.length & 255])];
    for (const [ref, bytes] of stateEntries) {
      const rb = te.encode(ref);
      const db = await P.deflate(bytes);
      sp.push(new Uint8Array([(rb.length >> 8) & 255, rb.length & 255]), rb, new Uint8Array(u32(db.length)), db);
    }
    extraChunks.push({ type: 'stEs', data: cat(sp) });
  }
  /** @type {RawSong} */
  const data = typeof song === 'string' ? JSON.parse(song) : song;
  // Draw each section as one rectangle per playing track.
  /** @type {{t: number, bar: number, len: number}[]} */
  const clips = [];
  let bar = 0;
  for (const section of data.sections || []) {
    const len = (section.bars || 1) * (section.repeat || 1);
    const scene = data.scenes?.find(x => x.id === section.scene);
    scene?.pats.forEach((p, t) => { if (p >= 0 && data.tracks?.[t]) clips.push({ t, bar, len }); });
    bar += len;
  }
  const songObj = { ...data, band: data.band ?? null, clips, loop: [0, Math.max(1, bar)] };
  return P.encode(P.picture(songObj, M), cat(parts), P.meta(songObj, M), extraChunks);
};
// the readable metadata: standard tEXt keys, and the song's own
P.meta = (song, M) => {
  const clips = song.clips || [], bars = Math.max(1, ...clips.map(c => c.bar + c.len), (song.loop || [0, 1])[1] ?? 1);
  const keyName = ((M && M.NOTE_NAMES) || ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])[song.key || 0];
  return { Title: song.name || 'UNTITLED', Software: 'STELLATE', 'Creation Time': new Date().toUTCString(), Comment: 'A STELLATE song. Open this picture in STELLATE to load it.',
    bpm: song.bpm, key: keyName, scale: song.scale || '', tracks: (song.tracks || []).length, genre: (song.band && song.band.genre) || '', length: bars + ' bars' };
};
// returns {json, samples: [{name, rate, root, pcm}], extStates?} or null when the PNG carries no song
P.importSong = async png => {
  const all = P.chunks(png);
  const c = all.find(k => k.type === 'stLa'); if (!c) return null;
  const d = c.data; if (d.length < 8 || d[0] !== 83 || d[1] !== 56 || d[2] !== 56) return null;
  const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
  let o = 4; const n = dv.getUint32(o); o += 4;
  if (o + n > d.length) return null;
  const json = td.decode(await P.inflate(d.subarray(o, o + n))); o += n;
  /** @type {PngSample[]} */
  const samples = [];
  if (o + 2 <= d.length) {
    const ns = dv.getUint16(o); o += 2;
    for (let i = 0; i < ns; ++i) {
      if (o + 2 > d.length) return null;
      const nl = dv.getUint16(o); o += 2;
      if (o + nl + 9 > d.length) return null;
      const name = td.decode(d.subarray(o, o + nl)); o += nl;
      const rate = dv.getUint32(o); o += 4; const root = d[o] ?? 60; o += 1; const pl = dv.getUint32(o); o += 4;
      if (o + pl > d.length) return null;
      const raw = await P.inflate(d.subarray(o, o + pl)); o += pl;
      samples.push({ name, rate, root, pcm: new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength >> 1) });
    }
  }
  /** @type {Record<string, Uint8Array>} */
  const extStates = {};
  /** @type {string[]} */
  const extStateErrors = [];
  const maxBlob = P.MAX_EXT_STATE_BLOB || 64 * 1024 * 1024;
  const maxTotal = P.MAX_EXT_STATE_TOTAL || 128 * 1024 * 1024;
  let totalStateBytes = 0;
  const es = all.find(k => k.type === 'stEs');
  if (es && es.data.length >= 2) {
    try {
      const ed = es.data;
      const edv = new DataView(ed.buffer, ed.byteOffset, ed.byteLength);
      let eo = 0;
      const count = edv.getUint16(eo); eo += 2;
      for (let i = 0; i < count; ++i) {
        if (eo + 2 > ed.length) { extStateErrors.push('Truncated plug-in state table in PNG.'); break; }
        const rl = edv.getUint16(eo); eo += 2;
        if (eo + rl + 4 > ed.length) { extStateErrors.push('Truncated plug-in state header in PNG.'); break; }
        const ref = td.decode(ed.subarray(eo, eo + rl)); eo += rl;
        const bl = edv.getUint32(eo); eo += 4;
        if (eo + bl > ed.length) { extStateErrors.push('Truncated plug-in state chunk for ' + ref + '.'); break; }
        const compressed = ed.subarray(eo, eo + bl);
        eo += bl;
        try {
          const blob = await P.inflate(compressed);
          if (blob.length > maxBlob) {
            extStateErrors.push('Plug-in state blob ' + ref + ' exceeds size limit.');
            continue;
          }
          if (totalStateBytes + blob.length > maxTotal) {
            extStateErrors.push('Total plug-in state in song exceeds size limit.');
            continue;
          }
          if (ref.startsWith('sha256:')) {
            const actual = 'sha256:' + sha256Bytes(blob);
            if (actual !== ref) {
              extStateErrors.push('Plug-in state blob hash mismatch for ' + ref + '.');
              continue;
            }
          }
          totalStateBytes += blob.length;
          extStates[ref] = blob;
        } catch {
          extStateErrors.push('Corrupt plug-in state chunk for ' + ref + '; skipped.');
        }
      }
    } catch {
      extStateErrors.push('Corrupt plug-in state section in PNG; skipped.');
    }
  }
  return {
    json: await unpackFrames(json),
    samples,
    ...(Object.keys(extStates).length ? { extStates } : {}),
    ...(extStateErrors.length ? { extStateErrors } : {}),
  };
};
// The final shorts are counted once. While importing one file the engine
// borrows its base64 JSON and decodes into 8192-frame blocks. Publishing
// the map happens later, after the caller has freed that buffer.
P.sampleFits = async (bytes, largest, rows=0) => {
  const input=4*Math.ceil(largest/3)+4096;
  return !window.S88?.call || await window.S88.call('sampleFit',bytes,
    Math.max(input+128*1024,rows*4096),input)===true;
};
// a WAV file from 16-bit PCM, for handing an imported sample back to the engine
P.wav = (pcm, rate) => {
  const n = pcm.length * 2, b = new Uint8Array(44 + n), dv = new DataView(b.buffer);
  /** @param {number} o @param {string} t */
  const s = (o, t) => { for (let i = 0; i < t.length; ++i) b[o + i] = t.charCodeAt(i); };
  s(0, 'RIFF'); dv.setUint32(4, 36 + n, true); s(8, 'WAVE'); s(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); s(36, 'data'); dv.setUint32(40, n, true);
  b.set(new Uint8Array(pcm.buffer, pcm.byteOffset, n), 44);
  return b;
};
})();
