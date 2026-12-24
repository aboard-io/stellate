// STANDARD MIDI FILES, read and written via vendored midi-file (ui/vendor/midi-file.js, MidiFileLib) with a tolerant
// byte-level fallback when absent or recovering damaged files. No screen and no song: a file is a score (note-score.js)
// here, and a score a file. Also used by the export's worker (ui/export-worker.js), so it asks for nothing else. Defines window.S88MidiFile.
//   is(bytes)              true when it is one (MThd, or one inside a RIFF)
//   read(bytes, name)      a score: formats 0, 1 and 2, running status, tempos, time and key signatures, names, lyrics (karaoke files' too),
//                          markers, programs, drums on channel 10, volume, pan, expression, sends, bends, pressure; the pedal as longer notes
//   write(score)           the file, format 1, 960 ticks to a quarter note
//   split(score)           [{name, bytes}], a file for each part, each with the tempo and the metre
//   file(tracks, end)      tracks of events { at (ticks), b: bytes, o: an order among events at one tick } as a file
//   conductor(score), heads(score)   the first track's events, and each part's before its notes (its channel, sound and levels)
(function (root) {
'use strict';
const PPQ = 960, X = /** @type {any} */ ({ PPQ }), clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), r4 = (/** @type {number} */ x) => Math.round(x * 1e4) / 1e4;
const utf = (/** @type {string} */ s) => new TextEncoder().encode(s), tag = (/** @type {Uint8Array} */ b, /** @type {number} */ at) => String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]);
/** text as its writer meant it: UTF-8 where it is that, else Latin @param {Uint8Array} b */
const words = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); } };
const clean = (/** @type {string} */ s) => s.replace(/[\u0000-\u001f]+/g, ' ').trim();
X.is = (/** @type {Uint8Array} */ b) => b.length > 14 && (tag(b, 0) === 'MThd' || (tag(b, 0) === 'RIFF' && tag(b, 8) === 'RMID'));

const midiLib = () => { const L = /** @type {any} */ (root).MidiFileLib || (typeof globalThis !== 'undefined' ? /** @type {any} */ (globalThis).MidiFileLib : null); return L && typeof L.parseMidi === 'function' && typeof L.writeMidi === 'function' ? L : null; };
/** @param {string} s */
const rawBytes = s => Uint8Array.from(String(s || ''), c => c.charCodeAt(0) & 255);
/** @param {Uint8Array} d */
const isAscii = d => { for (let i = 0; i < d.length; ++i) if (d[i] >= 128) return false; return true; };
/** @param {number} us */
const tempoBytes = us => Uint8Array.of((us >> 16) & 255, (us >> 8) & 255, us & 255);
/** convert a clean MidiFileLib.parseMidi result into S88MidiFile's event list @param {any} parsed @param {number} unit @param {number} format */
function fromParsedMidi(parsed, unit, format) {
  const out = /** @type {any[]} */ ([]); let trk = 0, shift = 0;
  for (const track of parsed.tracks || []) {
    let tick = 0;
    for (const ev of track) {
      if (!Number.isFinite(ev.deltaTime)) throw new Error('bad delta');
      tick += ev.deltaTime; const t = shift + tick / unit;
      if (ev.meta) {
        switch (ev.type) {
          case 'endOfTrack': out.push({ t, trk, end: true }); break;
          case 'text': out.push({ t, trk, meta: 1, d: rawBytes(ev.text) }); break;
          case 'copyrightNotice': out.push({ t, trk, meta: 2, d: rawBytes(ev.text) }); break;
          case 'trackName': out.push({ t, trk, meta: 3, d: rawBytes(ev.text) }); break;
          case 'instrumentName': out.push({ t, trk, meta: 4, d: rawBytes(ev.text) }); break;
          case 'lyrics': out.push({ t, trk, meta: 5, d: rawBytes(ev.text) }); break;
          case 'marker': out.push({ t, trk, meta: 6, d: rawBytes(ev.text) }); break;
          case 'cuePoint': out.push({ t, trk, meta: 7, d: rawBytes(ev.text) }); break;
          case 'portPrefix': out.push({ t, trk, meta: 0x21, d: Uint8Array.of(ev.port & 255) }); break;
          case 'setTempo': out.push({ t, trk, meta: 0x51, d: tempoBytes(ev.microsecondsPerBeat) }); break;
          case 'timeSignature': out.push({ t, trk, meta: 0x58, d: Uint8Array.of(ev.numerator & 255, Math.max(0, Math.round(Math.log2(ev.denominator || 1))), ev.metronome & 255, (ev.thirtyseconds || 8) & 255) }); break;
          case 'keySignature': out.push({ t, trk, meta: 0x59, d: Uint8Array.of(ev.key & 255, ev.scale & 255) }); break;
          case 'sequencerSpecific': out.push({ t, trk, meta: 0x7F, d: Uint8Array.from(ev.data || []) }); break;
          case 'unknownMeta': out.push({ t, trk, meta: ev.metatypeByte, d: Uint8Array.from(ev.data || []) }); break;
          default: break;
        }
        if (ev.type === 'endOfTrack') break;
        continue;
      }
      if (ev.type === 'sysEx' || ev.type === 'endSysEx') continue;
      const ch = ev.channel & 15;
      if (ev.type === 'noteOff') out.push({ t, trk, k: 8, ch, x: ev.noteNumber & 127, y: ev.velocity & 127 });
      else if (ev.type === 'noteOn') out.push({ t, trk, k: ev.velocity ? 9 : 8, ch, x: ev.noteNumber & 127, y: ev.velocity & 127 });
      else if (ev.type === 'noteAftertouch') out.push({ t, trk, k: 10, ch, x: ev.noteNumber & 127, y: ev.amount & 127 });
      else if (ev.type === 'controller') out.push({ t, trk, k: 11, ch, x: ev.controllerType & 127, y: ev.value & 127 });
      else if (ev.type === 'programChange') out.push({ t, trk, k: 12, ch, x: ev.programNumber & 127, y: 0 });
      else if (ev.type === 'channelAftertouch') out.push({ t, trk, k: 13, ch, x: ev.amount & 127, y: 0 });
      else if (ev.type === 'pitchBend') { const raw = clamp(ev.value + 8192, 0, 16383); out.push({ t, trk, k: 14, ch, x: raw & 127, y: (raw >> 7) & 127 }); }
    }
    if (format === 2) shift = Math.max(shift, ...out.filter(e => e.trk === trk).map(e => e.t));
    ++trk;
  }
  if (!trk) throw new Error('That MIDI file has no tracks in it');
  return { list: out, format, trk, whole: true };
}
// ======================================================================= reading
/** the events of every track, times in quarter notes @param {Uint8Array} b */
function events(b) {
  if (tag(b, 0) === 'RIFF') { let at = 12; while (at + 8 < b.length && tag(b, at) !== 'data') at += 8 + (b[at + 4] | b[at + 5] << 8 | b[at + 6] << 16) + (b[at + 4] & 1); b = b.subarray(at + 8); }
  if (b.length < 14 || tag(b, 0) !== 'MThd') throw new Error('That is not a MIDI file');
  const v = new DataView(b.buffer, b.byteOffset, b.length), format = v.getUint16(8), declared = v.getUint16(10), div = v.getUint16(12), film = div & 0x8000, unit = film ? (256 - (div >> 8)) * (div & 255) / 2 : div; // (film time: counted in seconds, and 120 beats a minute put to it)
  if (!(unit > 0)) throw new Error('That MIDI file has no time in it');
  const L = midiLib();
  if (L) {
    let pos = 8 + v.getUint32(4), onlyMTrk = true, chunksFit = true, seenTrk = 0;
    while (pos < b.length) {
      if (pos + 8 > b.length) { chunksFit = false; break; }
      const cid = tag(b, pos), sz = v.getUint32(pos + 4);
      if (pos + 8 + sz > b.length) { chunksFit = false; break; }
      if (cid !== 'MTrk') onlyMTrk = false; else ++seenTrk;
      pos += 8 + sz;
    }
    if (onlyMTrk && chunksFit && seenTrk >= declared && seenTrk > 0) {
      try { const p = L.parseMidi(b); return { ...fromParsedMidi(p, unit, format), film: !!film }; } catch (e) { /* fall back to tolerant parser */ }
    }
  }
  const out = /** @type {any[]} */ ([]); let at = 8 + v.getUint32(4), trk = 0, shift = 0, whole = true;
  while (at + 8 <= b.length) {
    const id = tag(b, at), size = v.getUint32(at + 4), stop = Math.min(b.length, at + 8 + size); let p = at + 8, tick = 0, run = 0; if (at + 8 + size > b.length) whole = false; at = stop; if (id !== 'MTrk') continue;
    const vlq = () => { let x = 0, c = 0, n = 0; do { c = b[p++]; x = x * 128 + (c & 127); } while (c & 128 && p < stop && ++n < 4); return x; };
    while (p < stop) {
      tick += vlq(); if (p >= stop) break; const t = shift + tick / unit; let s = b[p]; if (s & 128) ++p; else s = run;
      if (s === 0xFF) { const type = b[p++], n = vlq(); if (type === 0x2F) { out.push({ t, trk, end: true }); break; } out.push({ t, trk, meta: type, d: b.subarray(p, Math.min(stop, p + n)) }); p += n; continue; }
      if (s === 0xF0 || s === 0xF7) { p += vlq(); continue; }
      if (s < 0x80 || s > 0xF7) { whole = false; break; } // (no status to go on with: the rest of the track cannot be read)
      if (s >= 0xF0) { p += s === 0xF2 ? 2 : s === 0xF1 || s === 0xF3 ? 1 : 0; continue; }
      run = s; const k = s >> 4, x = b[p++], y = k === 12 || k === 13 ? 0 : b[p++]; if (p > stop) { whole = false; break; } out.push({ t, trk, k: k === 9 && !y ? 8 : k, ch: s & 15, x: x & 127, y: y & 127 });
    }
    if (format === 2) shift = Math.max(shift, ...out.filter(e => e.trk === trk).map(e => e.t)); ++trk;
  }
  if (!trk) throw new Error('That MIDI file has no tracks in it');
  return { list: out, format, trk, film: !!film, whole };
}
const last = (/** @type {number[][]} */ line, /** @type {number} */ t, /** @type {number} */ or) => { let v = or, lo = 0, hi = line.length; while (lo < hi) { const m = (lo + hi) >> 1; if (line[m][0] <= t + 1e-9) { v = line[m][1]; lo = m + 1; } else hi = m; } return v; };
/** a line of values while a note sounds, as [t, v, t, v ...] from its start; null when it rests all through */
function during(/** @type {number[][]} */ line, /** @type {number} */ t, /** @type {number} */ d) {
  if (!line.length) return null; const v0 = last(line, t, 0), out = [0, v0]; let was = v0, any = !!v0;
  for (const [a, v] of line) { if (a <= t + 1e-9) continue; if (a >= t + d) break; if (v === was) continue; const x = r4(a - t); if (x - out[out.length - 2] > 0.05) out.push(r4(x - 0.005), was); out.push(x, v); was = v; any = any || !!v; }
  return any ? out : null;
}
/** the syllables of some lyric events as words on notes: "hal-" goes on into the next. A file that marks words by spaces, as karaoke files do, is read by them */
function syllables(/** @type {{t:number, s:string}[]} */ list) {
  const spaced = list.some(x => /^[ \\/]|[ \r\n]$/.test(x.s)), out = /** @type {{t:number, w:string}[]} */ ([]); let open = false;
  for (const x of list) {
    const w = clean(x.s.replace(/^[\\/]+/, ' ')).replace(/\s+/g, ' '); if (!w) { open = false; continue; }
    const l = out[out.length - 1]; if (spaced && open && l && !/^[ \\/\r\n]/.test(x.s) && !/[-_]$/.test(l.w)) l.w = l.w.slice(0, 23) + '-';
    out.push({ t: x.t, w: w.slice(0, 24) }); open = !/[ \r\n]$/.test(x.s);
  }
  return out;
}

/** @param {Uint8Array} bytes @param {string} [file] its name @returns {any} a score */
X.read = (bytes, file = '') => {
  const { list, format, trk: count, film, whole } = events(bytes), left = /** @type {string[]} */ ([]), S = root.S88Score, info = Array.from({ length: count }, () => ({ name: '', inst: '', port: 0, lyrics: /** @type {any[]} */ ([]), texts: /** @type {any[]} */ ([]) }));
  const tempos = /** @type {any[]} */ ([]), meters = /** @type {any[]} */ ([]), keys = /** @type {any[]} */ ([]), marks = /** @type {any[]} */ ([]); let end = 0, title = '', mode = '';
  if (!whole) left.push('The file is damaged: what could be read is here'); if (film) { left.push('The file counts film frames, not beats: it is written at 120 BPM'); tempos.push({ t: 0, bpm: 120 }); } if (format === 2) left.push('The file holds separate pieces: they follow one another');
  for (const e of list) {
    end = Math.max(end, e.t); if (e.meta == null) continue; const d = e.d, q = info[e.trk];
    if (e.meta === 3 && !q.name) q.name = clean(words(d)); else if (e.meta === 4 && !q.inst) q.inst = clean(words(d));
    else if (e.meta === 0x21 && d.length) q.port = d[0]; else if (e.meta === 0x51 && d.length >= 3) { const us = d[0] << 16 | d[1] << 8 | d[2]; if (us && !film) tempos.push({ t: e.t, bpm: 6e7 / us }); }
    else if (e.meta === 0x58 && d.length >= 2 && d[0]) meters.push({ t: e.t, num: d[0], den: 1 << Math.min(6, d[1]) }); else if (e.meta === 0x59 && d.length >= 2) keys.push({ t: e.t, fifths: clamp(d[0] << 24 >> 24, -7, 7), minor: !!d[1] });
    else if (e.meta === 5) q.lyrics.push({ t: e.t, s: words(d) }); else if (e.meta === 1) { const s = words(d), m = /^Key: \S+ (.+)$/.exec(s); if (m) mode = m[1].toLowerCase(); else q.texts.push({ t: e.t, s }); } else if (e.meta === 6 && clean(words(d))) marks.push({ t: e.t, text: clean(words(d)) });
  }
  if (mode && keys.length) keys[0].mode = mode;
  // karaoke: the words are plain texts, "@T" the title
  for (const q of info) { const at = q.texts.filter((/** @type {any} */ x) => /^@T/.test(x.s)); if (at.length && !title) title = clean(at[0].s.slice(2)); const kar = /\.kar$/i.test(file) || q.texts.some((/** @type {any} */ x) => /^[@\\/]/.test(x.s)); if (kar && !q.lyrics.length) q.lyrics = q.texts.filter((/** @type {any} */ x) => !/^@/.test(x.s)); }

  // ---- the channels: what each control says, all the way through. A channel's controls hold for every track that plays on it
  const chans = new Map(), chan = (/** @type {any} */ e) => { const id = info[e.trk].port * 16 + e.ch; if (!chans.has(id)) chans.set(id, { program: [], cc: new Map(), bend: [], press: [], key: new Map(), pedal: [], ons: new Map(), rpn: [127, 127], range: 2, off: [] }); return chans.get(id); };
  const order = list.map((e, i) => ({ e, i })).filter(x => x.e.k).sort((a, b) => a.e.t - b.e.t || a.i - b.i).map(x => x.e), put = (/** @type {number[][]} */ l, /** @type {number} */ t, /** @type {number} */ v) => { if (l.length && l[l.length - 1][0] === t) l[l.length - 1][1] = v; else l.push([t, v]); }; let mods = 0;
  for (const e of order) {
    const c = chan(e), cc = (/** @type {number} */ n, /** @type {number} */ v) => { if (!c.cc.has(n)) c.cc.set(n, []); put(c.cc.get(n), e.t, v); };
    if (e.k === 9) { if (!c.ons.has(e.x)) c.ons.set(e.x, []); c.ons.get(e.x).push(e.t); } else if (e.k === 12) put(c.program, e.t, e.x); else if (e.k === 13) put(c.press, e.t, e.x); else if (e.k === 10) { if (!c.key.has(e.x)) c.key.set(e.x, []); put(c.key.get(e.x), e.t, e.y); }
    else if (e.k === 14) put(c.bend, e.t, r4(((e.y << 7 | e.x) - 8192) / 8192 * c.range));
    else if (e.k === 11) {
      if (e.x === 101) c.rpn[0] = e.y; else if (e.x === 100) c.rpn[1] = e.y; else if (e.x === 99 || e.x === 98) c.rpn = [127, 127]; else if (e.x === 6) { if (!c.rpn[0] && !c.rpn[1]) c.range = e.y || c.range; } else if (e.x === 38) { if (!c.rpn[0] && !c.rpn[1]) c.range = Math.floor(c.range) + e.y / 100; }
      else if (e.x === 64) put(c.pedal, e.t, e.y >= 64 ? 1 : 0); else if (e.x === 121) { cc(11, 127); put(c.bend, e.t, 0); put(c.press, e.t, 0); put(c.pedal, e.t, 0); } else if (e.x === 120 || e.x === 123) c.off.push(e.t); else { if (e.x === 1 && e.y) ++mods; cc(e.x, e.y); }
    }
  }
  // ---- the notes: a part for each track, channel and program
  const parts = new Map(), open = new Map(); let held = 0;
  const done = (/** @type {any} */ n, /** @type {number} */ t) => { const c = n.c; let stop = t; if (!n.drums) { const i = c.pedal.findIndex((/** @type {number[]} */ p, /** @type {number} */ k) => p[1] && p[0] <= t && (k + 1 >= c.pedal.length || c.pedal[k + 1][0] > t)); if (i >= 0) { let up = end; for (let k = i + 1; k < c.pedal.length; ++k) if (!c.pedal[k][1]) { up = c.pedal[k][0]; break; } const again = c.ons.get(n.note.n).find((/** @type {number} */ x) => x > n.note.t); stop = Math.max(t, Math.min(up, again ?? up)); if (stop > t + 1e-6) ++held; } } n.note.d = Math.max(0.005, stop - n.note.t); };
  for (const { e } of list.map((e, i) => ({ e, i })).filter(x => x.e.k === 8 || x.e.k === 9).sort((a, b) => a.e.t - b.e.t || a.i - b.i)) {
    const c = chan(e), id = e.trk + '/' + e.ch + '/' + e.x;
    if (e.k === 8) { const l = open.get(id), n = l && l.shift(); if (n) done(n, e.t); continue; }
    const drums = e.ch === 9, program = c.program.length ? last(c.program, e.t, c.program[0][1]) : -1, key = e.trk + '/' + (info[e.trk].port * 16 + e.ch) + '/' + (drums ? 'd' : program); if (!parts.has(key)) parts.set(key, { trk: e.trk, c, drums, program, notes: [] });
    const p = parts.get(key), n = { c, drums, note: /** @type {any} */ ({ t: e.t, d: 0, n: e.x, v: e.y }) }; p.notes.push(n.note); if (!open.has(id)) open.set(id, []); open.get(id).push(n);
  }
  for (const l of open.values()) for (const n of l) done(n, Math.max(n.note.t + 0.25, n.c.off.find((/** @type {number} */ x) => x > n.note.t) ?? end)); // (never let go)
  const out = [...parts.values()].filter(p => p.notes.length).sort((a, b) => a.trk - b.trk || a.notes[0].t - b.notes[0].t).map((p, i, all) => {
    const c = p.c, q = info[p.trk], mates = all.filter(x => x.trk === p.trk), t0 = p.notes[0].t, close = Math.max(...p.notes.map((/** @type {any} */ n) => n.t + n.d)), line = (/** @type {number} */ n) => c.cc.get(n) || [], at = (/** @type {number[][]} */ l) => l.length ? last(l, t0, l[0][1]) : null;
    const said = !q.name || (format === 0 && count === 1) || mates.indexOf(p) > 0, sound = p.drums ? 'Drums' : p.program >= 0 && S ? S.GM[p.program].name : '', name = said ? q.inst && mates.length === 1 ? q.inst : sound || q.name || 'Part ' + (i + 1) : q.name;
    // volume and expression are one level: the two multiplied
    const vol = line(7), exp = line(11), both = [...new Set([...vol, ...exp].map(x => x[0]))].sort((a, b) => a - b).map(t => [t, Math.round(last(vol, t, vol.length ? vol[0][1] : 100) * last(exp, t, 127) / 127)]), moves = /** @type {Record<string, number[][]>} */ ({});
    for (const [dst, l] of /** @type {[string, number[][]][]} */ ([['LEVEL', both], ['PAN', line(10)], ['CUTOFF', line(74)], ['RESONANCE', line(71)], ['DECAY', line(75)], ['SEND C', line(91)], ['SEND B', line(93)], ['SEND A', line(94)]])) { const v0 = at(l), later = l.filter(x => x[0] > t0 + 1e-6 && x[0] < close); if (v0 != null && later.some(x => x[1] !== v0)) moves[dst] = [[0, v0], ...later]; }
    if (!p.drums) for (const n of p.notes) { const b = during(c.bend, n.t, n.d), z = during(c.key.get(n.n) || c.press, n.t, n.d); if (b) n.b = b; if (z) n.p = z; }
    return { id: 'p' + i, trk: p.trk, name, program: p.drums && p.program < 0 ? 0 : p.program, drums: p.drums, level: at(both), pan: at(line(10)), sends: [at(line(94)), at(line(93)), at(line(91))], moves, notes: p.notes };
  });
  // ---- the words, on the part they are written with, else on the part whose notes start where they do
  info.forEach((q, k) => {
    const l = syllables(q.lyrics); if (!l.length) return; const mine = out.filter(p => p.trk === k && !p.drums), from = mine.length ? mine : out.filter(p => !p.drums), fits = from.map(p => ({ p, on: new Set(p.notes.map((/** @type {any} */ n) => Math.round(n.t * 16))) })).map(x => ({ p: x.p, hits: l.filter(y => x.on.has(Math.round(y.t * 16))).length - x.p.notes.length / 1e5 })).sort((a, b) => b.hits - a.hits)[0]; let lost = 0;
    for (const y of l) { let best = null, d = 0.13; for (const n of fits ? fits.p.notes : []) { const z = Math.abs(n.t - y.t); if (z < d - 1e-9 || (best && z <= d + 1e-9 && n.n > best.n)) { best = n; d = z; } } if (best && !best.w) best.w = y.w; else ++lost; }
    if (lost) left.push(lost + (lost === 1 ? ' word has' : ' words have') + ' no note to stand on, and ' + (lost === 1 ? 'is' : 'are') + ' left out');
  });
  if (mods) left.push('The modulation wheel is left out: a sound here has a vibrato of its own'); if (held) left.push('The pedal is written as longer notes: ' + held);
  const by = (/** @type {any} */ a, /** @type {any} */ b) => a.t - b.t; for (const l of [tempos, meters, keys, marks]) l.sort(by);
  const lead = info[0] && !out.some(p => p.trk === 0) || count === 1 ? info[0].name : '', plain = /^(tempo|conductor|master|track|untitled|midi|tempo track|control track|seq)[ \d-]*$/i;
  return { name: title || (lead && !plain.test(lead) ? lead : '') || file.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, ''), tempos, meters, keys, marks, parts: out, end, left };
};

// ======================================================================= writing
const vlq = (/** @type {number} */ n) => { const b = [n & 127]; while ((n = Math.floor(n / 128)) > 0) b.unshift(n & 127 | 128); return b; }, meta = (/** @type {number} */ type, /** @type {ArrayLike<number>} */ d) => [0xFF, type, ...vlq(d.length), ...Array.from(d)];
const META_TEXT = /** @type {Record<number, string>} */ ({ 1: 'text', 2: 'copyrightNotice', 3: 'trackName', 4: 'instrumentName', 5: 'lyrics', 6: 'marker', 7: 'cuePoint' });
/** convert one raw event byte array to a MidiFileLib event object @param {number} deltaTime @param {number[]} b */
function toWriterEvent(deltaTime, b) {
  const s = b[0];
  if (s === 0xFF) {
    const type = b[1]; let p = 2, n = 0, c = 0; do { c = b[p++]; n = n * 128 + (c & 127); } while (c & 128 && p < b.length);
    const d = Uint8Array.from(b.slice(p, p + n));
    if (type === 0x2F) return { deltaTime, meta: true, type: 'endOfTrack' };
    if (type === 0x21 && d.length >= 1) return { deltaTime, meta: true, type: 'portPrefix', port: d[0] };
    if (type === 0x51 && d.length >= 3) return { deltaTime, meta: true, type: 'setTempo', microsecondsPerBeat: (d[0] << 16) | (d[1] << 8) | d[2] };
    if (type === 0x58 && d.length >= 2) return { deltaTime, meta: true, type: 'timeSignature', numerator: d[0], denominator: 1 << d[1], metronome: d.length >= 3 ? d[2] : 24, thirtyseconds: d.length >= 4 ? d[3] : 8 };
    if (type === 0x59 && d.length >= 2) return { deltaTime, meta: true, type: 'keySignature', key: d[0] << 24 >> 24, scale: d[1] };
    if (type === 0x7F) return { deltaTime, meta: true, type: 'sequencerSpecific', data: Array.from(d) };
    // Non-ASCII UTF-8 bytes go via unknownMeta so midi-file preserves exact byte length and encoding.
    if (META_TEXT[type] && isAscii(d)) return { deltaTime, meta: true, type: META_TEXT[type], text: String.fromCharCode(...d) };
    return { deltaTime, meta: true, type: 'unknownMeta', metatypeByte: type, data: Array.from(d) };
  }
  if (s === 0xF0) return { deltaTime, type: 'sysEx', data: b.slice(1) };
  if (s === 0xF7) return { deltaTime, type: 'endSysEx', data: b.slice(1) };
  const k = s >> 4, ch = s & 15;
  if (k === 8) return { deltaTime, type: 'noteOff', channel: ch, noteNumber: b[1], velocity: b[2] };
  if (k === 9) return { deltaTime, type: 'noteOn', channel: ch, noteNumber: b[1], velocity: b[2] };
  if (k === 10) return { deltaTime, type: 'noteAftertouch', channel: ch, noteNumber: b[1], amount: b[2] };
  if (k === 11) return { deltaTime, type: 'controller', channel: ch, controllerType: b[1], value: b[2] };
  if (k === 12) return { deltaTime, type: 'programChange', channel: ch, programNumber: b[1] };
  if (k === 13) return { deltaTime, type: 'channelAftertouch', channel: ch, amount: b[1] };
  if (k === 14) return { deltaTime, type: 'pitchBend', channel: ch, value: ((b[2] << 7) | b[1]) - 0x2000 };
  return null;
}
/** @param {{name:string, events:{at:number, b:number[], o?:number}[]}[]} tracks @param {number} [end] the tick the song ends on */
X.file = (tracks, end = 0) => {
  const L = midiLib();
  if (L) {
    const mfTracks = tracks.map((t, k) => {
      const evs = t.events.map((e, i) => ({ ...e, at: Math.max(0, Math.round(e.at)), i })).sort((x, y) => x.at - y.at || (x.o || 0) - (y.o || 0) || x.i - y.i);
      const out = /** @type {any[]} */ ([toWriterEvent(0, meta(3, utf(t.name)))]); let was = 0;
      for (const e of evs) { const w = toWriterEvent(e.at - was, e.b); if (!w) { was = e.at; continue; } out.push(w); was = e.at; }
      out.push({ deltaTime: k ? 0 : Math.max(0, Math.round(end) - was), meta: true, type: 'endOfTrack' });
      return out;
    });
    return Uint8Array.from(L.writeMidi({ header: { format: 1, numTracks: tracks.length, ticksPerBeat: PPQ }, tracks: mfTracks }, { running: false }));
  }
  const u32 = (/** @type {number} */ n) => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255], chunks = [Uint8Array.from([...utf('MThd'), ...u32(6), 0, 1, tracks.length >> 8, tracks.length & 255, PPQ >> 8, PPQ & 255])];
  tracks.forEach((t, k) => {
    const b = [0, ...meta(3, utf(t.name))]; let was = 0; const evs = t.events.map((e, i) => ({ ...e, at: Math.max(0, Math.round(e.at)), i })).sort((x, y) => x.at - y.at || (x.o || 0) - (y.o || 0) || x.i - y.i);
    for (const e of evs) { for (const x of vlq(e.at - was)) b.push(x); for (const x of e.b) b.push(x); was = e.at; }
    b.push(...vlq(k ? 0 : Math.max(0, Math.round(end) - was)), 0xFF, 0x2F, 0); chunks.push(Uint8Array.from([...utf('MTrk'), ...u32(b.length)]), Uint8Array.from(b));
  });
  const all = new Uint8Array(chunks.reduce((a, c) => a + c.length, 0)); let at = 0; for (const c of chunks) { all.set(c, at); at += c.length; } return all;
};
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** the key, the metre and the section names, and the tempos unless they are written elsewhere @param {any} sc @param {boolean} [tempo] */
X.conductor = (sc, tempo = true) => [
  ...sc.meters.map((/** @type {any} */ m) => ({ at: m.t * PPQ, o: -2, b: [0xFF, 0x58, 4, clamp(m.num | 0, 1, 255), Math.round(Math.log2(m.den || 4)), m.den === 8 && m.num % 3 === 0 ? 36 : 96 / (m.den || 4), 8] })),
  ...sc.keys.flatMap((/** @type {any} */ k) => [{ at: k.t * PPQ, o: -2, b: [0xFF, 0x59, 2, k.fifths & 255, k.minor ? 1 : 0] }, ...(k.scale && !/^(MAJOR|MINOR)$/.test(k.scale) ? [{ at: k.t * PPQ, o: -2, b: meta(1, utf('Key: ' + NOTES[k.key] + ' ' + k.scale)) }] : [])]),
  ...(tempo ? sc.tempos.map((/** @type {any} */ x) => { const us = clamp(Math.round(6e7 / x.bpm), 1, 0xFFFFFF); return { at: x.t * PPQ, o: -1, b: [0xFF, 0x51, 3, us >> 16 & 255, us >> 8 & 255, us & 255] }; }) : []),
  ...sc.marks.map((/** @type {any} */ m) => ({ at: m.t * PPQ, o: 0, b: meta(6, utf(m.text)) }))];
/** each part's channel, and what it says before its first note. Drums are on channel 10. More parts than channels go on to a second port
 * @param {any} sc @returns {any[]} */
X.heads = sc => {
  let next = 0, drums = 0; return sc.parts.map((/** @type {any} */ p) => {
    let ch = 9, port = 0; if (p.drums) port = drums++; else { if (next % 16 === 9) ++next; port = next >> 4; ch = next % 16; ++next; }
    const cc = (/** @type {number} */ n, /** @type {number|null|undefined} */ v) => v == null ? [] : [{ at: 0, o: -1, b: [0xB0 | ch, n, clamp(Math.round(v), 0, 127)] }];
    return { p, t: p.t, name: p.name, ch, port, keys: p.keys, events: [...(port ? [{ at: 0, o: -4, b: meta(0x21, [port]) }] : []), ...(p.sound ? [{ at: 0, o: -3, b: meta(4, utf(p.sound)) }] : []), { at: 0, o: -2, b: [0xC0 | ch, clamp(p.program, 0, 127)] }, ...cc(7, p.moves && p.moves.LEVEL ? p.moves.LEVEL[0][1] : p.level), ...cc(10, p.pan), ...cc(91, p.sends && p.sends[2]), ...cc(93, p.sends && p.sends[1]), ...cc(94, p.sends && p.sends[0])] };
  });
};
const CC = /** @type {Record<string, number>} */ ({ LEVEL: 7, PAN: 10, CUTOFF: 74, RESONANCE: 71, DECAY: 75, 'SEND A': 94, 'SEND B': 93, 'SEND C': 91 });
/** a line [t, v, t, v ...] at a time */
const lineAt = (/** @type {number[]} */ l, /** @type {number} */ t) => { let i = 0; while (i + 2 < l.length && l[i + 2] <= t) i += 2; if (i + 2 >= l.length || t <= l[i]) return l[i + 1]; return l[i + 1] + (l[i + 3] - l[i + 1]) * (t - l[i]) / (l[i + 2] - l[i] || 1); };
/** a part's own track @param {any} h one of heads() */
function body(h) {
  const { p, ch } = h, ev = h.events.slice(), T = (/** @type {number} */ t) => Math.round(t * PPQ), bends = p.notes.some((/** @type {any} */ n) => n.b), most = bends ? Math.min(24, Math.ceil(Math.max(2, ...p.notes.flatMap((/** @type {any} */ n) => n.b ? n.b.filter((/** @type {number} */ _, /** @type {number} */ i) => i % 2).map(Math.abs) : [0])))) : 2;
  if (most > 2) for (const [c, v] of [[101, 0], [100, 0], [6, most], [38, 0], [101, 127], [100, 127]]) ev.push({ at: 0, o: -1, b: [0xB0 | ch, c, v] });
  let was = 8192; const bend = (/** @type {number} */ at, /** @type {number} */ st) => { const v = clamp(8192 + Math.round(st / most * 8192), 0, 16383); if (v !== was) ev.push({ at, o: 1.5, b: [0xE0 | ch, v & 127, v >> 7] }); was = v; };
  p.notes.forEach((/** @type {any} */ n, /** @type {number} */ i) => {
    const a = T(n.t), e = Math.max(a + 1, T(n.t + n.d)), next = p.notes[i + 1], over = next ? Math.min(e, Math.max(a, T(next.t))) : e;
    if (bends) { bend(a, n.b ? lineAt(n.b, 0) : 0); if (n.b) for (let q = a + 20; q < over; q += 20) bend(q, lineAt(n.b, (q - a) / PPQ)); }
    if (n.p) { let z = -1; for (let q = a; q < e; q += 40) { const v = clamp(Math.round(lineAt(n.p, (q - a) / PPQ)), 0, 127); if (v !== z) ev.push({ at: q, o: 3, b: [0xA0 | ch, n.n, v] }); z = v; } }
    if (n.w && n.w !== '-' && n.w !== '_') ev.push({ at: a, o: 1.8, b: meta(5, utf(n.w)) });
    ev.push({ at: a, o: 2, b: [0x90 | ch, n.n, n.v] }, { at: e, o: 1, b: [0x80 | ch, n.n, 64] });
  });
  for (const [dst, l] of Object.entries(p.moves || {})) if (CC[dst]) for (const [t, v] of /** @type {number[][]} */ (l)) ev.push({ at: T(t), o: 1.6, b: [0xB0 | ch, CC[dst], clamp(Math.round(v), 0, 127)] });
  return { name: h.name, events: ev };
}
X.tracks = (/** @type {any} */ sc) => X.heads(sc).map(body);
X.write = (/** @type {any} */ sc) => X.file([{ name: sc.name, events: X.conductor(sc) }, ...X.tracks(sc)], sc.end * PPQ);
X.split = (/** @type {any} */ sc) => X.tracks(sc).map((/** @type {any} */ t) => ({ name: t.name, bytes: X.file([{ name: sc.name, events: X.conductor(sc) }, t], sc.end * PPQ) }));
root.S88MidiFile = X; if (typeof module !== 'undefined' && module.exports) module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
