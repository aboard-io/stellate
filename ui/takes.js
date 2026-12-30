// The Studio's recordings (docs/machine/recording.md 44.12): in the engine by id while it runs, kept in this browser's
// storage (IndexedDB) as they are made, put back when a song that plays them is opened, and carried in a song's file.
// A recording the program comes with (ui/os/doc/recordings.js) is read from its file instead, and never kept. Defines window.S88Takes. A take goes in and out in parts of 65536 frames, so the music goes on.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const M = root.S88, PART = 65536, FILE_MOST = 300 << 20, LONG = 4 * PART; // (LONG: past this many frames a take stays here, and the engine has a few seconds of it at a time)
const web = () => root.S88Web && root.S88Web.takePart ? root.S88Web : null;
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
const bytes = s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; ++i) u[i] = t.charCodeAt(i); return u; };
let first = Promise.resolve(); // this visit's own ids are given out from here on: nothing new is made before it
const info = id => (M.takes || []).find(t => t.id === id);

/** a take's frames, a part at a time: fn(Float32Array interleaved stereo, first frame) */
async function read(id, fn) {
  let t = info(id); if (!t) { await first; await sync(); t = info(id); }
  if (!t) throw new Error('This recording is not here.');
  for (let at = 0, k = 0; at < t.frames; at += PART, ++k) {
    const n = Math.min(PART, t.frames - at); let x = null;
    if (web()) x = await part(id,k);
    else { const s = await M.call('audioPcm', id, at, at + n); if (typeof s !== 'string') throw new Error('The recording could not be read.'); x = new Float32Array(bytes(s).buffer); }
    if (!x || !x.length) throw new Error('The recording could not be read.');
    await fn(x.length > n * 2 ? x.subarray(0, n * 2) : x, at);
  }
}
async function part(id,k) {
  if (info(id)?.away) return localPart(id,k);
  if (web()) return web().takePart(id,k);
  const data=await M.call('audioPcm',id,k*PART,Math.min((k+1)*PART,info(id).frames));
  if(typeof data!=='string') throw Error('The recording could not be read');
  return new Float32Array(bytes(data).buffer);
}
async function whole(id) { let t = info(id); if (!t) { await first; await sync(); t = info(id); } const out = new Float32Array((t ? t.frames : 0) * 2); await read(id, (x, at) => { out.set(x, at * 2); }); return out; }
// ---- what a take says of itself, its attacks and its tempo: found by a worker, once each
const listened = new Map();
/** @returns {Promise<{hits: number[], tempo?: {bpm: number, down: number, sure: number}}>} */
function heard(id,sensitivity=50) {
  const key=id+":"+sensitivity;
  if (listened.has(key)) return listened.get(key);
  const p = (async () => {
    const t = info(id), n = Math.min(t.frames, t.rate * 1200), x = new Float32Array(n);
    await read(id, (d, at) => { for (let i = 0; i * 2 < d.length && at + i < n; ++i) { const m = (d[i * 2] + d[i * 2 + 1]) / 2; x[at + i] = Math.abs(m) > 5e-8 ? m : d[i * 2]; } }); // (left and right turned over against each other would be silence)
    await window.S88Later?.sure();
    const w = new Worker('clip-analysis.js'); try { return await new Promise((ok, no) => { w.onmessage = e => (e.data.error ? no(new Error(e.data.error)) : ok(e.data)); w.onerror = e => no(new Error(e.message || 'it stopped')); w.postMessage({ x, rate: t.rate, sensitivity }, [x.buffer]); }); } finally { w.terminate(); }
  })();
  listened.set(key, p); p.catch(() => listened.delete(key)); return p;
}
/** the attacks within a clip (G: where it lies, S88Clips.geo), 4000 of them at most */
const inside = (G, hits) => { const l = hits.filter(q => q >= G.from - 1 && q <= G.from + G.len); return l.length > 4000 ? l.filter((_, i) => i % Math.ceil(l.length / 4000) === 0) : l; };
// ---- a take's picture: the lowest and the highest in every 64 frames, both sides together. Made of the parts as they go in, so that
// the sound need not be read back out of the engine to be drawn (ui/daw-clips.js draws it, and reads one that was made in the engine)
const PEAK = 64, pictures = new Map();
/** a part's, into the picture. at: its first frame @param {Float32Array} x @param {number} at @param {Float32Array} to */
function outlined(x, at, to) {
  for (let i = 0, n = x.length / 2, b = at / PEAK; i < n; ++b) {
    let lo = 0, hi = 0;
    for (const z = Math.min(n, i + PEAK); i < z; ++i) { const l = Math.min(x[i * 2], x[i * 2 + 1]), u = Math.max(x[i * 2], x[i * 2 + 1]); if (l < lo) lo = l; if (u > hi) hi = u; }
    to[b * 2] = lo; to[b * 2 + 1] = hi;
  }
}
/** a take put in: meta { name, bpm, rate }, its sound a part at a time (part(k) -> Float32Array). id 0: a new one. Its id */
async function put(id, meta, frames, part) {
  if (!id && web() && frames > LONG) {
    await first;
    id = await M.call('audioReserve');
    if (!(id > 0)) throw Error('Could not reserve a recording');
    const rec = { ...meta, id, frames, made: Date.now() };
    try {
      for (let k = 0; k * PART < frames; ++k) {
        const x = await part(k);
        if (x.length < 2 * Math.min(PART, frames - k * PART)) throw Error('Incomplete recording');
        const pair = x.subarray(0, 2 * Math.min(PART, frames - k * PART));
        const data = meta.pack ? Int16Array.from(pair, v => Math.max(-32768, Math.min(32767, Math.round(v * 32768)))) : pair;
        await tx('readwrite', (_, parts) => parts.put(data, [id, k]));
      }
      await tx('readwrite', takes => takes.add(rec));
      if (!await away(rec)) throw Error('Could not open the recording');
    } catch (error) {
      await root.S88Takes.forget(id).catch(() => {});
      throw error;
    }
    kept.add(id);
    known?.set(id, rec);
    await M.refreshTakes();
    return id;
  }
  const n = Math.max(1, Math.ceil(frames / PART)), picture = new Float32Array(Math.ceil(frames / PEAK) * 2);
  for (let k = 0; k < n; ++k) {
    const x = await part(k), m = { ...meta, ...(k ? { more: 1 } : {}), ...(k + 1 < n ? { open: 1 } : {}) };
    const got = web() ? await web().takePut(id, m, x) : await M.call('audioPut', id, m, b64(new Uint8Array(x.buffer, x.byteOffset, x.byteLength)));
    if (!(got > 0)) return -1;
    id = got; outlined(x, k * PART, picture);
  }
  pictures.set(id, picture);
  await M.refreshTakes(); return id;
}
/** is every sample one that 16 bits hold exactly? They are in a 16-bit WAV, at its own rate */
const sixteen = data => { for (let i = 0; i < data.length; ++i) { const v = data[i] * 32768; if (v !== Math.round(v) || v > 32767 || v < -32768) return false; } return data.length > 0; };
/** (a recording that 16 bits hold is kept in them, here and in the engine: the same sound in half the memory) */
const add = async (meta, data) => (await first, put(0, sixteen(data) ? { ...meta, pack: 1 } : meta, data.length / 2, k => data.slice(k * PART * 2, (k + 1) * PART * 2)));

// ======================================================================= kept in this browser
let dbp = null;
const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('stellate88_takes', 1); r.onupgradeneeded = () => { r.result.createObjectStore('takes', { keyPath: 'id' }); r.result.createObjectStore('parts'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); }; }));
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(['takes', 'parts'], mode), r = fn(t.objectStore('takes'), t.objectStore('parts')); t.oncomplete = () => ok(r && 'result' in r ? r.result : true); t.onerror = t.onabort = () => no(t.error || new Error('Storage is full or closed.')); }); };
const kept = new Set(), busy = new Map(); let known = null, trouble = '';
const listKept = async () => { try { const l = await tx('readonly', t => t.getAll()); known = new Map(l.map(x => [x.id, x])); for (const x of l) kept.add(x.id); } catch (e) { known = known || new Map(); trouble = String(e && e.message || e); } return known; };
/** the takes a song plays, its comps' lanes too */
/** a song's tracks, and what each was as an audio track (ui/sound-kinds.js) */
const sounding = s => (s && s.tracks || []).flatMap(t => [t, t.kindWas?.AUDIO, t.bounce].filter(Boolean));
/** the Tape Table's recording, and its tape as it was worn when last saved */
const tapeOf = s => { const t = s && s.tapeTable && s.tapeTable.tape; return t ? [t.media, t.worn].filter(id => id > 0) : []; };
const idsOf = s => { const out = new Set(); for (const t of sounding(s)) { if (t.freeze) out.add(t.freeze.media); if (t.bounce) out.add(t.bounce.media); for (const c of t.clips || []) if (c.media > 0) out.add(c.media); for (const k of t.comps || []) for (const l of k.lanes || []) if (l.media > 0) out.add(l.media); } for (const id of tapeOf(s)) out.add(id); return out; };
async function keepOne(id) {
  const t = info(id); if (!t || t.kind === 'CUBE') return;
  await read(id, async (x, at) => { await tx('readwrite', (_, p) => p.put(t.pack ? Int16Array.from(x, v => Math.max(-32768, Math.min(32767, Math.round(v * 32768)))) : x.slice(), [id, at / PART])); });
  const rec = { id, name: t.name, bpm: t.bpm, rate: t.rate, ...(t.pack ? { pack: 1 } : {}), ...(t.mono ? { mono: 1 } : {}), frames: t.frames, made: Date.now() };
  await tx('readwrite', k => k.put(rec)); kept.add(id); if (known) known.set(id, rec);
  if (await away(rec)) await M.refreshTakes();
}
/** a long take that is kept here: the engine is told of it, and asks for the parts it plays (docs/ARCHITECTURE.md, Long recordings) */
const away = async r => web() && r.frames > LONG ? await web().takePut(r.id, { name: r.name, bpm: r.bpm, rate: r.rate, frames: r.frames, away: 1, ...(r.pack ? { pack: 1 } : {}), ...(r.mono ? { mono: 1 } : {}) }, new Float32Array(0)) === r.id : false;
/** a part of a kept take as it is stored: Float32Array, or Int16Array for one in 16 bits */
const stored = (id, k) => tx('readonly', (_, p) => p.get([id, k]));
const shipped = id => root.S88Recordings && root.S88Recordings.of(id);
/** any sound file's bytes as the browser decodes them, or null. part(k): a part of it, interleaved in stereo, made when it is asked for */
async function decoded(buf, rate) {
  const a = await new OfflineAudioContext(2, 1, rate).decodeAudioData(buf).catch(() => null); if (!a) return null;
  const l = a.getChannelData(0), r = a.numberOfChannels > 1 ? a.getChannelData(1) : l;
  // A decoder may duplicate a single channel. Keep any real stereo difference.
  const mono = l === r || l.every((v, i) => v === r[i]);
  return { rate: a.sampleRate, frames: a.length, mono, part(k) {
    const from = k * PART, n = Math.max(0, Math.min(PART, a.length - from)), x = new Float32Array(n * 2);
    for (let i = 0; i < n; ++i) { x[i * 2] = l[from + i]; x[i * 2 + 1] = r[from + i]; }
    return x;
  } };
}
async function fromProgram(r) {
  const f = await fetch(r.file); if (!f.ok) throw new Error(r.title + ' did not load');
  const s = await decoded(await f.arrayBuffer(), r.rate); if (!s) throw new Error(r.title + ' could not be read');
  return await put(r.id, { name: r.title, rate: s.rate, mono: +s.mono }, s.frames, s.part) === r.id;
}
const coming = new Map(); // (asked for twice at once, it is read once)
// Read a kept take for comparison without importing it into the engine.
async function localPart(id, k) {
  const x = await stored(id, k);
  if (!x) throw new Error('a part of the recording is missing');
  return x instanceof Int16Array ? Float32Array.from(x, v => v / 32768) : x;
}
async function bring(id) {
  const own = shipped(id); if (own) { if (!coming.has(id)) coming.set(id, fromProgram(own).finally(() => coming.delete(id))); return coming.get(id); }
  const r = known && known.get(id); if (!r) return false;
  if (await away(r)) return true;
  return await put(id, { name: r.name, bpm: r.bpm, rate: r.rate, ...(r.pack ? { pack: 1 } : {}), ...(r.mono ? { mono: 1 } : {}) }, r.frames, k => localPart(id, k)) === id;
}
// ---- a take that is not in the engine, read here instead
const drawn = new Map(); // id -> its lowest and highest in every 256 frames, made once
async function outline(id, frames) {
  const out = new Float32Array(Math.ceil(frames / 256) * 2);
  for (let k = 0; k * PART < frames; ++k) { const x = await localPart(id, k); for (let i = 0; i < x.length; ++i) { const at = ((k * PART + (i >> 1)) >> 8) * 2, v = x[i]; if (v < out[at]) out[at] = v; else if (v > out[at + 1]) out[at + 1] = v; } }
  return out;
}
/** as the engine's audioPeaks: a column's lowest and highest, cols of them between two frames */
async function peaks(id, frames, from, to, cols) {
  const N = frames, f0 = Math.min(N, Math.max(0, Math.trunc(from || 0))), f1 = Math.min(N, Math.max(f0, Math.trunc(to ?? N))), n = Math.min(4096, Math.max(1, cols || 256)), out = [];
  const near = (f1 - f0) / n < 256, parts = new Map(); let all = null;
  if (near) for (let k = f0 >> 16; k * PART < f1; ++k) parts.set(k, await localPart(id, k));
  else { if (!drawn.has(id)) { const p = outline(id, N); drawn.set(id, p); p.catch(() => drawn.delete(id)); } all = await drawn.get(id); }
  for (let c = 0; c < n; ++c) {
    const a = f0 + Math.floor((f1 - f0) * c / n), b = Math.min(N, Math.max(a + 1, f0 + Math.floor((f1 - f0) * (c + 1) / n))); let lo = 0, hi = 0;
    if (near) for (let f = a; f < b; ++f) { const x = parts.get(f >> 16), i = (f & 65535) * 2; lo = Math.min(lo, x[i], x[i + 1]); hi = Math.max(hi, x[i], x[i + 1]); }
    else for (let k = a >> 8; k <= (b - 1) >> 8; ++k) { lo = Math.min(lo, all[k * 2]); hi = Math.max(hi, all[k * 2 + 1]); }
    out.push(lo, hi);
  }
  return out;
}
/** as M.audioOut gives one */
async function carried(t) {
  const pcm = []; for (let k = 0; k * PART < t.frames; ++k) {
    const x = t.away ? await stored(t.id, k) : await part(t.id, k);
    if (!x) throw new Error('a part of the recording is missing');
    const raw = !t.away && t.pack ? Int16Array.from(x, v => Math.max(-32768, Math.min(32767, Math.round(v * 32768)))) : x;
    pcm.push(b64(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength)));
  }
  return { id: t.id, kind: t.kind, name: t.name, bpm: t.bpm || 0, rate: t.rate, ...(t.pack ? { pack: 1, bits: 16 } : {}), ...(t.mono ? { mono: 1 } : {}), pcm };
}
/** the song's takes there: those the engine lacks from storage, those storage lacks into it */
let going = null, again = false;
function sync() {
  if (going) { again = true; return going; }
  return going = (async () => {
    do {
      again = false; if (!known) await listKept();
      let got = false;
      for (const id of idsOf(M.song)) {
        const why = info(id) ? 'keep' : 'bring'; // (given up on only for the reason it failed: a take just recorded is in the song before it is known here)
        if (busy.get(id) === why) continue;
        try { if (!info(id)) { if (await bring(id)) got = true; else busy.set(id, why); } else if (!kept.has(id) && !shipped(id)) await keepOne(id); }
        catch (e) { trouble = String(e && e.message || e); busy.set(id, why); root.S88Host?.say(info(id) ? msg('takes-could-not-keep',{reason:trouble}) : msg('takes-could-not-read',{reason:trouble})); }
      }
      if (got) await M.refreshTakes();
    } while (again);
  })().finally(() => { going = null; });
}
/** those of these takes the program comes with, read in: another song's, about to be sent somewhere */
const have = async ids => { for (const id of ids) if (shipped(id) && !info(id)) await bring(id); };
const lost = song => [...idsOf(song || M.song)].filter(id => !info(id));

// ======================================================================= in a song's file
/** the song with its takes and its own films in it: { ...song, media: [...], footage: {...} } */
async function file(song) {
  if (root.S88Footage && song.film) song = await root.S88Footage.pack(song);
  if (song.tapeTable && M.tableSnapshot) { song = { ...song }; await M.tableSnapshot(song); }
  const ids = [...idsOf(song)]; if (!ids.length) return song;
  await sync();
  const gone = lost(song); if (gone.length) throw new Error(gone.length + (gone.length > 1 ? ' recordings are' : ' recording is') + ' not here.');
  if (ids.reduce((a, id) => a + info(id).bytes, 0) > FILE_MOST) throw new Error('The recordings are too large for one song file (300 MB). Use Export for the sound.');
  return { ...song, media: await M.audioOut(ids) };
}
/** a song from a file: its takes put in, under new ids */
async function open(song) {
  if (song && song.footage && root.S88Footage) song = await root.S88Footage.unpack(song);
  if (!song || !Array.isArray(song.media)) return song;
  await first;
  const map = await M.audioIn(song.media), { media, ...s } = song; void media;
  for (const t of sounding(s)) { if (t.bounce && map[t.bounce.media]) t.bounce.media = map[t.bounce.media]; if (t.freeze && map[t.freeze.media]) t.freeze.media = map[t.freeze.media]; for (const c of t.clips || []) if (map[c.media]) c.media = map[c.media]; for (const k of t.comps || []) for (const l of k.lanes || []) if (l.media > 0 && map[l.media]) l.media = map[l.media]; }
  for (const c of s.cubes || []) if (map[c.media]) c.media = map[c.media];
  for (const l of s.loops || []) for (const k of ['media', 'firstMedia', 'latestMedia']) if (map[l[k]]) l[k] = map[l[k]];
  const tape = s.tapeTable && s.tapeTable.tape; if (tape) for (const k of ['media', 'worn']) if (map[tape[k]]) tape[k] = map[tape[k]];
  return s;
}
/** a sound file as a take: a WAV at its own rate, the rest as the browser decodes them. Its id */
async function fromFile(f) {
  const name = String(f.name || 'Audio').replace(/\.[^.]*$/, '').slice(0, 40);
  // PCM WAV needs no full-file decode. Even a float stereo file is read
  // one part at a time, with the same decoder as the in-memory reader.
  if (web() && f.size > LONG * 2 && f.slice) {
    const header = root.S88Clips.wavSource(await f.slice(0,65536).arrayBuffer(), f.size);
    if (header && header.frames > LONG) {
      const { rate, frames, start, align, decode } = header;
      return put(0, { name, rate }, frames, async (/** @type {number} */ k) => {
        const at = start + k * PART * align;
        const bytes = await f.slice(at, at + Math.min(PART, frames - k * PART) * align).arrayBuffer();
        return decode(new DataView(bytes), 0, bytes.byteLength / align);
      });
    }
  }
  const buf = await f.arrayBuffer();
  const w = root.S88Clips.readWav(buf); /** @type {{ rate: number, frames: number, part: (k: number) => Float32Array } | null} */
  let s = w && { rate: w.rate, frames: w.data.length / 2, part: k => w.data.slice(k * PART * 2, (k + 1) * PART * 2) };
  if (!s) {
    s = await decoded(buf, M.sampleRate ? M.sampleRate() : 48000);
    if (!s) throw new Error('This browser cannot read ' + (f.name || 'that file') + '.');
  }
  if (!s.frames) throw new Error((f.name || 'That file') + ' is empty.');
  await first; const id = await put(0, { name, rate: s.rate }, s.frames, s.part); if (!(id > 0)) throw new Error('There is no room for ' + (f.name || 'that file') + '. A recording is an hour at most, and all of them 1 GB.');
  return id;
}

if (M) {
  const out = M.audioOut; if (out) M.audioOut = async ids => { await have(ids); const l = []; for (const id of ids) { const t = info(id); l.push(...(t && (t.away || web() && t.kind !== 'CUBE') ? [await carried(t)] : await out([id]))); } return l; }; // (a file, an export and a deck are given them too)
  const decodePcm = (/** @type {string} */ s, /** @type {number | undefined} */ bits) => { const u = bytes(s); return bits === 16 ? Float32Array.from(new Int16Array(u.buffer, u.byteOffset, u.byteLength >> 1), v => v / 32768) : new Float32Array(u.buffer, u.byteOffset, u.byteLength >> 2); };
  const load = M.audioIn; if (load) M.audioIn = async list => {
    const w = web();
    if (!w) return load(list);
    /** @type {Record<number, number>} */
    const map = {};
    for (const m of list || []) {
      if (!m || !m.pcm) continue;
      if (m.kind === 'CUBE') { Object.assign(map, await load([m])); continue; }
      const parts = Array.isArray(m.pcm) ? m.pcm : [m.pcm], each = m.bits === 16 ? 4 : 8;
      const lens = parts.map(s => ((s.length * 3 >> 2) - (s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0)) / each);
      const total = lens.reduce((a, n) => a + n, 0);
      let id = 0;
      if (total > LONG && lens.slice(0, -1).every(n => n === PART)) id = await put(0, { name: m.name, bpm: m.bpm, rate: m.rate, ...(m.pack ? { pack: 1 } : {}), ...(m.mono ? { mono: 1 } : {}) }, total, (/** @type {number} */ k) => decodePcm(parts[k] || '', m.bits));
      else for (const [meta, pcm] of M.mediaPuts(m)) if (id >= 0 && w.takePut) id = await w.takePut(id, meta, decodePcm(pcm, m.bits));
      if (id > 0) map[m.id] = id;
    }
    await M.refreshTakes();
    return map;
  };
  const near = M.audioPeaks; if (near) M.audioPeaks = async (id, from, to, cols) => { const t = info(id); return t && t.away ? peaks(id, t.frames, from, to, cols) : near(id, from, to, cols); };
  const was = M.onTakes; M.onTakes = () => { if (was) was(); sync(); };
  first = Promise.resolve(M.ready).then(async () => { await listKept(); await M.call('audioNext', 1000000 + Math.floor(Math.random() * 0x3F000000)); await M.refreshTakes(); }).catch(() => {}); // (ids of this visit's own: another tab's takes keep theirs)
  if (root.S88Doc) root.S88Doc.listeners.push(() => { for (const id of idsOf(M.song)) if (!info(id) || !kept.has(id) && !shipped(id)) { sync(); return; } });
}
root.S88Takes = { ready: () => first, picture: id => pictures.get(id) || null, PEAK, outlined, read, part, localPart, stored, whole, heard, inside, put, add, sync, have, lost, file, open, fromFile, idsOf, info, kept: listKept, forget: async id => { pictures.delete(id); await tx('readwrite', (k, p) => { p.delete(IDBKeyRange.bound([id, 0], [id, 1e6])); return k.delete(id); }); kept.delete(id); if (known) known.delete(id); }, trouble: () => trouble };
})(window);
