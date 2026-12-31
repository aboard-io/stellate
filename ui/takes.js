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

/** a take's frames, a part at a time: fn(Float32Array interleaved stereo, first frame) @param {number} id @param {(x: Float32Array, at: number) => void | Promise<void>} fn */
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
/** @param {number} id @param {number} k */
async function part(id,k) {
  if (info(id)?.away) return localPart(id,k);
  if (web()) return web().takePart(id,k);
  const data=await M.call('audioPcm',id,k*PART,Math.min((k+1)*PART,info(id).frames));
  if(typeof data!=='string') throw Error('The recording could not be read');
  return new Float32Array(bytes(data).buffer);
}
async function whole(id) { let t = info(id); if (!t) { await first; await sync(); t = info(id); } const out = new Float32Array((t ? t.frames : 0) * 2); await read(id, (x, at) => { out.set(x, at * 2); }); return out; }
// ---- what a take says of itself, its attacks and its tempo: found incrementally in parts for long takes, or by worker for short takes
const listened = new Map();
const HOP = 128, MAX_HEARD_SECS = 1200, MAX_TEMPO_SECS = 60;
/** incremental chunked peak/onset/tempo scan: reads one 65,536-frame part at a time into a reusable buffer (never a monolithic Float32Array) @param {number} id @param {{ rate: number, frames: number }} t @param {number} [sensitivity] */
async function scanChunked(id, t, sensitivity = 50) {
  const rate = t.rate, nMax = Math.min(t.frames, rate * MAX_HEARD_SECS), nHops = Math.floor(nMax / HOP);
  if (nHops < 1) return { hits: [], tempo: null };
  const kLow = 1 - Math.exp(-2 * Math.PI * 150 / rate), kMid = 1 - Math.exp(-2 * Math.PI * 2000 / rate);
  const back = Math.max(2, Math.round(0.012 * rate / HOP)), rLen = back + 1;
  const ring0 = new Float64Array(rLen), ring1 = new Float64Array(rLen), ring2 = new Float64Array(rLen);
  const all = new Float32Array(nHops), low = new Float32Array(nHops);
  const scratch = new Float32Array(PART);
  let tail = new Float32Array(HOP * 5); // previous samples for attack-start refinement across part boundaries
  const hopAt = new Int32Array(nHops); // best sample offset within each hop window
  const hopQuiet = new Float32Array(nHops), hopLoud = new Float32Array(nHops);
  let a = 0, a2 = 0, b = 0, peak = 1e-9, hop = 0, rem = 0, curLo = 0, curMi = 0, curHi = 0;
  let blockIdx = 0;
  /** @param {number} endLocal @param {Float32Array} buf @param {number} bufBase */
  const pushHop = (endLocal, buf, bufBase) => {
    const pos = hop % rLen;
    ring0[pos] = curLo; ring1[pos] = curMi; ring2[pos] = curHi;
    peak = Math.max(peak, curLo + curMi + curHi);
    const floor = peak * 1e-5;
    let sum = 0;
    const rings = [ring0, ring1, ring2], curs = [curLo, curMi, curHi];
    for (let k = 0; k < 3; ++k) {
      const ring = rings[k], cur = curs[k] ?? 0;
      let was = 0;
      if (ring) for (let j = 1; j <= back && j <= hop; ++j) was = Math.max(was, ring[(hop - j + rLen) % rLen] ?? 0);
      sum += Math.max(0, Math.log10((cur + floor) / (was + floor)));
      if (!k) low[hop] = Math.sqrt(Math.max(0, cur - was));
    }
    all[hop] = sum;
    // Record sample-accurate attack start inside this hop using only the reusable chunk + 5-hop tail.
    const hEnd = endLocal, hStart = hEnd - HOP;
    let quiet = 0, loud = 0;
    const sampleAt = (/** @type {number} */ idx) => (idx >= 0 ? buf[idx] : tail[tail.length + idx]) ?? 0;
    for (let i = hStart - HOP * 2; i < hStart; ++i) quiet = Math.max(quiet, Math.abs(sampleAt(i)));
    for (let i = hStart; i < hEnd; ++i) loud = Math.max(loud, Math.abs(sampleAt(i)));
    let at = hStart;
    while (at < hEnd && Math.abs(sampleAt(at)) < quiet + (loud - quiet) * 0.1) ++at;
    hopAt[hop] = Math.max(0, bufBase + at);
    hopQuiet[hop] = quiet;
    hopLoud[hop] = loud;
    curLo = curMi = curHi = 0;
    ++hop;
  };
  await read(id, async (d, at) => {
    if (hop >= nHops) return;
    const frames = Math.min(d.length >> 1, nMax - at);
    if (frames <= 0) return;
    for (let i = 0; i < frames; ++i) {
      const l0 = d[i * 2] ?? 0, r0 = d[i * 2 + 1] ?? 0;
      const m = (l0 + r0) / 2;
      scratch[i] = Math.abs(m) > 5e-8 ? m : l0;
    }
    for (let i = 0; i < frames && hop < nHops; ++i) {
      const v = scratch[i] ?? 0;
      a += kLow * (v - a); a2 += kLow * (a - a2); b += kMid * (v - b);
      const mid = b - a2, hi = v - b;
      curLo += a2 * a2; curMi += mid * mid; curHi += hi * hi;
      ++rem;
      if (rem === HOP) {
        rem = 0;
        pushHop(i + 1, scratch, at);
      }
    }
    // Keep the last 5 hops for the next chunk boundary.
    const keep = Math.min(tail.length, frames);
    if (keep < tail.length) tail.copyWithin(0, keep);
    tail.set(scratch.subarray(frames - keep, frames), tail.length - keep);
    if ((++blockIdx & 7) === 0) await new Promise(ok => setTimeout(ok, 0));
  });
  tail = new Float32Array(0);
  const w = Math.round(0.03 * rate / HOP), wide = Math.round(0.25 * rate / HOP);
  const prefix = new Float64Array(nHops + 1);
  for (let h = 0; h < nHops; ++h) prefix[h + 1] = (prefix[h] ?? 0) + (all[h] ?? 0);
  const scale = 2 ** ((50 - sensitivity) / 25);
  /** @type {number[]} */
  const hits = [];
  for (let h = 0; h < nHops; ++h) {
    const ah = all[h] ?? 0;
    const lo = Math.max(0, h - wide), hi = Math.min(nHops, h + wide), mean = ((prefix[hi] ?? 0) - (prefix[lo] ?? 0)) / (hi - lo);
    if (ah < 0.35 * scale || ah < mean * 2.5 * Math.sqrt(scale)) continue;
    let top = true;
    for (let j = Math.max(0, h - w); j <= Math.min(nHops - 1, h + w) && top; ++j) {
      const aj = all[j] ?? 0;
      if (aj > ah || (aj === ah && j < h)) top = false;
    }
    if (!top || !((hopLoud[h] ?? 0) > (hopQuiet[h] ?? 0))) continue;
    const hitAt = hopAt[h] ?? 0;
    if (!hits.length || hitAt - (hits[hits.length - 1] ?? 0) > 0.03 * rate) hits.push(hitAt);
  }
  const tn = Math.min(nHops, Math.floor(MAX_TEMPO_SECS * rate / HOP)), hz = rate / HOP;
  let tempo = null;
  if (tn >= hz * 1.5 && hits.length >= 4) {
    let meanAll = 0; for (let h = 0; h < tn; ++h) meanAll += all[h] ?? 0; meanAll /= tn;
    const s = new Float32Array(tn);
    for (let h = 0; h < tn; ++h) {
      const v = Math.max(0, (all[h] ?? 0) - meanAll);
      if (v > 0) for (let j = -4; j <= 4; ++j) if (h + j >= 0 && h + j < tn) s[h + j] = Math.max(s[h + j] ?? 0, v * (1 - Math.abs(j) / 5));
    }
    const ac = (/** @type {number} */ lag) => { const l0 = Math.floor(lag), f = lag - l0; let acc = 0; for (let h = 0; h + l0 + 1 < tn; ++h) acc += (s[h] ?? 0) * ((s[h + l0] ?? 0) * (1 - f) + (s[h + l0 + 1] ?? 0) * f); return acc / (tn - l0); };
    const zero = ac(0) || 1;
    const like = (/** @type {number} */ bpm0) => { const lag = 60 / bpm0 * hz; let v = 0, k = 0; for (const m of [1, 2, 4]) if (lag * m < tn * 0.6) { v += ac(lag * m); ++k; } return k ? v / k * Math.exp(-0.5 * (Math.log2(bpm0 / 118) / 0.7) ** 2) : 0; };
    let first = 0, bpm = 120, sumLike = 0, count = 0;
    for (let bpm0 = 70; bpm0 < 180; bpm0 *= 1.004) { const v = like(bpm0); sumLike += v; ++count; if (v > first) { first = v; bpm = bpm0; } }
    const tempoLen = tn * HOP, tHits = hits.filter(q => q < tempoLen);
    const settle = (/** @type {number} */ bpm0) => {
      let per = 60 / bpm0 * rate, off = 0, top = -1;
      for (let o = 0; o < per; o += HOP) { let v = 0; for (let pos = o; pos < tempoLen; pos += per) v += s[Math.min(tn - 1, Math.round(pos / HOP))] ?? 0; if (v > top) { top = v; off = o; } }
      for (const tight of [0.18, 0.1, 0.05]) {
        let k0 = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
        for (const hit of tHits) { const k = Math.round((hit - off) / per * 2) / 2, d = hit - off - k * per; if (Math.abs(d) > per * tight) continue; ++k0; sx += k; sy += hit; sxx += k * k; sxy += k * hit; }
        const det = k0 * sxx - sx * sx; if (k0 < 4 || det <= 0) break;
        const p = (k0 * sxy - sx * sy) / det; if (Math.abs(p / per - 1) > 0.05) break; per = p; off = (sy - p * sx) / k0;
      }
      let on = 0; for (const hit of tHits) { const q = (hit - off) / per * 4; if (Math.abs(q - Math.round(q)) < 0.2) ++on; }
      return { per, off, on: tHits.length ? on / tHits.length : 0 };
    };
    let pick = null, best = -1;
    if (tHits.length >= 4) for (const m of [1, 1.5, 2 / 3, 4 / 3, 3 / 4, 2, 0.5]) { const bpm0 = bpm * m; if (bpm0 < 70 || bpm0 >= 180) continue; const g = settle(bpm0), v = like(bpm0) * Math.max(0.01, g.on - 0.35) ** 2; if (v > best) { best = v; pick = g; } }
    if (pick) {
      let { per, off } = pick;
      off = ((off % per) + per) % per; if (off > per - 0.02 * rate) off -= per;
      const bar = [0, 0, 0, 0]; let k = 0;
      for (let pos = off; pos < tempoLen; pos += per, ++k) { const c = Math.round(pos / HOP); let v = 0; for (let j = -3; j <= 5; ++j) if (c + j >= 0 && c + j < tn) v = Math.max(v, low[c + j] ?? 0); const bi = k % 4; bar[bi] = (bar[bi] ?? 0) + v; }
      let d = 0; for (let j = 1; j < 4; ++j) if ((bar[j] ?? 0) > (bar[d] ?? 0) * 1.05) d = j;
      tempo = { bpm: 60 * rate / per, beat: Math.max(0, Math.round(off)), down: Math.max(0, Math.round(off + d * per)), sure: Math.max(0, Math.min(1, (pick.on - 0.4) / 0.6)) * Math.min(1, first / zero * 3 + first / (sumLike / count) / 6) };
    }
  }
  return { hits, tempo };
}
/** @returns {Promise<{hits: number[], tempo?: {bpm: number, down: number, sure: number}}>} */
function heard(id,sensitivity=50) {
  const key=id+":"+sensitivity;
  if (listened.has(key)) return listened.get(key);
  const p = (async () => {
    let t = info(id); if (!t) { await first; await sync(); t = info(id); }
    if (!t) throw new Error('This recording is not here.');
    if (t.frames > LONG || typeof Worker === 'undefined') return scanChunked(id, t, sensitivity);
    const n = t.frames, x = new Float32Array(n);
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
// Stereo min/max at Fit. Keep this small enough to reopen with the take index.
// The wave view loads finer resolutions only where the hand goes.
const coarse = (/** @type {number} */ frames) => new Int8Array(4 * Math.ceil(frames / 4096));
/** @param {Float32Array} pair @param {number} at @param {Int8Array} out */
function summarize(pair, at, out) {
  for (let i = 0, j = at / 1024; i < pair.length; j += 4) {
    let lowL = 0, highL = 0, lowR = 0, highR = 0;
    for (const end = Math.min(pair.length, i + 8192); i < end; i += 2) {
      const l=pair[i]??0, r=pair[i+1]??0;
      lowL = Math.min(lowL,l); highL = Math.max(highL,l);
      lowR = Math.min(lowR,r); highR = Math.max(highR,r);
    }
    out[j] = Math.max(-127, Math.round(lowL*127)); out[j+1] = Math.min(127, Math.round(highL*127));
    out[j+2] = Math.max(-127, Math.round(lowR*127)); out[j+3] = Math.min(127, Math.round(highR*127));
  }
}
/** a take put in: meta { name, bpm, rate }, its sound a part at a time (part(k) -> Float32Array). id 0: a new one. Its id */
async function put(id, meta, frames, part) {
  if (!id && web() && frames > LONG) {
    await first;
    id = await M.call('audioReserve');
    if (!(id > 0)) throw Error('Could not reserve a recording');
    const rec = { ...meta, id, frames, made: Date.now(), overview: frames > 64*PART ? coarse(frames) : null };
    try {
      for (let k = 0; k * PART < frames; ++k) {
        const x = await part(k);
        if (x.length < 2 * Math.min(PART, frames - k * PART)) throw Error('Incomplete recording');
        const pair = x.subarray(0, 2 * Math.min(PART, frames - k * PART));
        if (rec.overview) summarize(pair, k * PART, rec.overview);
        const data = meta.pack ? Int16Array.from(pair, v => Math.max(-32768, Math.min(32767, Math.round(v * 32768)))) : pair;
        await tx('readwrite', (_, parts) => parts.put(data, [id, k]));
      }
      await tx('readwrite', takes => takes.add(rec));
      if (!await away(rec)) throw Error('Could not open the recording');
    } catch (error) {
      await root.S88Takes.forget(id).catch(() => {});
      throw error;
    }
    if (rec.overview) pictures.set(id, rec.overview);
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
/** @param {number} id */
async function keepOne(id) {
  const t = info(id); if (!t || t.kind === 'CUBE') return;
  const overview = t.frames > 64*PART ? coarse(t.frames) : null;
  await read(id, async (x, at) => {
    if (overview) summarize(x, at, overview);
    await tx('readwrite', (_, p) => p.put(t.pack ? Int16Array.from(x, v => Math.max(-32768, Math.min(32767, Math.round(v * 32768)))) : x.slice(), [id, at / PART])); });
  const rec = { id, overview, name: t.name, bpm: t.bpm, rate: t.rate, ...(t.pack ? { pack: 1 } : {}), ...(t.mono ? { mono: 1 } : {}), frames: t.frames, made: Date.now() };
  await tx('readwrite', k => k.put(rec));
  if (overview) pictures.set(id,overview);
  kept.add(id); if (known) known.set(id, rec);
  if (await away(rec)) await M.refreshTakes();
}
/** a long take that is kept here: the engine is told of it, and asks for the parts it plays (docs/ARCHITECTURE.md, Long recordings) */
const away = async r => web() && r.frames > LONG ? await web().takePut(r.id, { name: r.name, bpm: r.bpm, rate: r.rate, frames: r.frames, away: 1, ...(r.pack ? { pack: 1 } : {}), ...(r.mono ? { mono: 1 } : {}) }, new Float32Array(0)) === r.id : false;
/** a part of a kept take as it is stored: Float32Array, or Int16Array for one in 16 bits */
const stored = (id, k) => tx('readonly', (_, p) => p.get([id, k]));
const shipped = id => root.S88Recordings && root.S88Recordings.of(id);
/** any sound file's bytes as the browser decodes them, or null. part(k): a part of it, interleaved in stereo, made when it is asked for and released on the last part @param {ArrayBuffer} buf @param {number} rate @returns {Promise<{ rate: number, frames: number, mono: boolean, release: () => void, part: (k: number) => Float32Array } | null>} */
async function decoded(buf, rate) {
  /** @type {AudioBuffer | null} */
  let a = await new OfflineAudioContext(2, 1, rate).decodeAudioData(buf).catch(() => null); if (!a) return null;
  /** @type {Float32Array | null} */
  let l = a.getChannelData(0);
  /** @type {Float32Array | null} */
  let r = a.numberOfChannels > 1 ? a.getChannelData(1) : l;
  // A decoder may duplicate a single channel. Keep any real stereo difference.
  const frames = a.length, sampleRate = a.sampleRate, mono = l === r || l.every((v, i) => v === r?.[i]);
  const release = () => { l = r = null; a = null; };
  return { rate: sampleRate, frames, mono, release, part(k) {
    const from = k * PART, n = Math.max(0, Math.min(PART, frames - from)), x = new Float32Array(n * 2);
    if (l && r) for (let i = 0; i < n; ++i) { x[i * 2] = l[from + i] ?? 0; x[i * 2 + 1] = r[from + i] ?? 0; }
    if (from + n >= frames) release();
    return x;
  } };
}
/** stream-chunk a decoded AudioBuffer directly into 65,536-frame parts and release channel references immediately @param {{ name?: string, rate?: number, bpm?: number, pack?: number, mono?: number }} meta @param {AudioBuffer | null} audioBuf */
async function putDecoded(meta, audioBuf) {
  await first;
  if (!audioBuf || !audioBuf.length) return -1;
  const frames = audioBuf.length, rate = audioBuf.sampleRate;
  /** @type {Float32Array | null} */
  let l = audioBuf.getChannelData(0);
  /** @type {Float32Array | null} */
  let r = audioBuf.numberOfChannels > 1 ? audioBuf.getChannelData(1) : l;
  const release = () => { l = r = null; audioBuf = null; };
  try {
    return await put(0, { ...meta, rate }, frames, (/** @type {number} */ k) => {
      const from = k * PART, n = Math.max(0, Math.min(PART, frames - from)), x = new Float32Array(n * 2);
      if (l && r) for (let i = 0; i < n; ++i) { x[i * 2] = l[from + i] ?? 0; x[i * 2 + 1] = r[from + i] ?? 0; }
      if (from + n >= frames) release();
      return x;
    });
  } finally {
    release();
  }
}
async function fromProgram(r) {
  const f = await fetch(r.file); if (!f.ok) throw new Error(r.title + ' did not load');
  const s = await decoded(await f.arrayBuffer(), r.rate); if (!s) throw new Error(r.title + ' could not be read');
  try { return await put(r.id, { name: r.title, rate: s.rate, mono: +s.mono }, s.frames, s.part) === r.id; }
  finally { s.release?.(); }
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
  const w = root.S88Clips.readWav(buf);
  /** @type {{ rate: number, frames: number, part: (k: number) => Float32Array, release?: () => void } | null} */
  let s = w && { rate: w.rate, frames: w.data.length / 2, part: k => w.data.slice(k * PART * 2, (k + 1) * PART * 2) };
  if (!s) {
    s = await decoded(buf, M.sampleRate ? M.sampleRate() : 48000);
    if (!s) throw new Error('This browser cannot read ' + (f.name || 'that file') + '.');
  }
  try {
    if (!s.frames) throw new Error((f.name || 'That file') + ' is empty.');
    await first; const id = await put(0, { name, rate: s.rate }, s.frames, s.part); if (!(id > 0)) throw new Error('There is no room for ' + (f.name || 'that file') + '. A recording is an hour at most, and all of them 1 GB.');
    return id;
  } finally { s.release?.(); }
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
root.S88Takes = { ready: () => first, coarse, summarize, picture: id => pictures.get(id) || known?.get(id)?.overview || null, PEAK, outlined, read, part, localPart, stored, whole, heard, inside, put, putDecoded, add, sync, have, lost, file, open, fromFile, idsOf, info, kept: listKept, forget: async id => { root.S88Takes.onForget?.(id); pictures.delete(id); drawn.delete(id); await tx('readwrite', (k, p) => { p.delete(IDBKeyRange.bound([id, 0], [id, 1e6])); return k.delete(id); }); kept.delete(id); if (known) known.delete(id); }, trouble: () => trouble };
if (root.S88Web) root.S88Web.recordings = root.S88Takes;
})(window);
