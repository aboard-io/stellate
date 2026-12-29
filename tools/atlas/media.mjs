// The picture of a media file, for the map (docs/ZUI.md, 17): a sound is its waveform, a MIDI file its notes, a font its letters. A picture is a picture already. MIT
import fsp from 'node:fs/promises';
/** @typedef {{ svg: string, note: string, sort: 'audio' | 'notes' | 'font' }} Picture */
/** a sound in columns: the lowest and the highest in each @typedef {{ lo: number[], hi: number[], seconds: number, rate: number, channels: number }} Peaks */
/** a note from a to b, in seconds. k: its key @typedef {{ a: number, b: number, k: number, track: number }} MidiNote */
/** a stretch of one tempo: from which tick and which second, and how long a tick is @typedef {{ t: number, s: number, k: number }} Stretch */
/** what a loop inside a list reads of it, which is there @param {ArrayLike<number>} l @param {number} i */
const num = (l, i) => l[i] ?? 0;
export const MEDIA_EXTS = new Set(['wav', 'mp3', 'mid', 'midi', 'ttf', 'otf', 'woff', 'woff2']);
const W = 2400, H = 900, INK = '#1846c7', PAPER = '#ffffff';
/** @type {Record<string, string>} */
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (/** @type {string} */ s) => s.replace(/[&<>"]/g, c => ESC[c] ?? c);
const svg = (/** @type {string} */ inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" rx="24" fill="${PAPER}"/>${inner}</svg>`;
const clock = (/** @type {number} */ s) => s < 10 ? s.toFixed(1) + ' s' : s < 60 ? Math.round(s) + ' s' : Math.floor(s / 60) + ':' + String(Math.round(s % 60) % 60).padStart(2, '0');

/** the lowest and highest of a WAV in `n` columns, all its channels together @param {Buffer} b @returns {Peaks | null} */
export function wavPeaks(b, n = 600) {
  if (b.length < 12 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') return null;
  /** @type {{ tag: number, ch: number, rate: number, bits: number } | null} */
  let f = null;
  let at = 12;
  while (at + 8 <= b.length) {
    const id = b.toString('latin1', at, at + 4), size = b.readUInt32LE(at + 4), p = at + 8;
    if (id === 'fmt ' && p + 16 <= b.length) { let tag = b.readUInt16LE(p); if (tag === 0xfffe && size >= 26 && p + 26 <= b.length) tag = b.readUInt16LE(p + 24); f = { tag, ch: b.readUInt16LE(p + 2), rate: b.readUInt32LE(p + 4), bits: b.readUInt16LE(p + 14) }; }
    if (id === 'data') {
      if (!f || !f.ch || !f.rate) return null;
      const B = f.bits / 8;
      /** @type {((i: number) => number) | null} */
      const get = f.tag === 3 && B === 4 ? i => b.readFloatLE(i) : f.tag === 3 && B === 8 ? i => b.readDoubleLE(i) : f.tag !== 1 ? null : B === 1 ? i => (num(b, i) - 128) / 128 : B === 2 ? i => b.readInt16LE(i) / 32768 : B === 3 ? i => b.readIntLE(i, 3) / 8388608 : B === 4 ? i => b.readInt32LE(i) / 2147483648 : null;
      if (!get) return null;
      const all = Math.floor(Math.min(size, b.length - p) / B), frames = Math.floor(all / f.ch), cols = Math.min(n, frames);
      /** @type {number[]} */ const lo = [];
      /** @type {number[]} */ const hi = [];
      if (!frames) return null;
      // (every sample of a short one; of a long one enough of each column that no loud place is missed)
      for (let c = 0; c < cols; ++c) { const a = Math.floor(c * frames / cols) * f.ch, z = Math.floor((c + 1) * frames / cols) * f.ch, step = Math.max(1, Math.floor((z - a) / 8192)); let l = 1, h = -1; for (let i = a; i < z; i += step) { const v = get(p + i * B); if (v < l) l = v; if (v > h) h = v; } lo.push(Math.max(-1, l)); hi.push(Math.min(1, h)); }
      return { lo, hi, seconds: frames / f.rate, rate: f.rate, channels: f.ch };
    }
    at = p + size + (size & 1);
  }
  return null;
}
/** how loud an MP3 is as it goes, from the gain each of its frames says, with nothing decoded @param {Buffer} b @returns {Peaks | null} */
export function mp3Peaks(b, n = 600) {
  let at = b.toString('latin1', 0, 3) === 'ID3' && b.length > 10 ? 10 + ((num(b, 6) & 127) << 21 | (num(b, 7) & 127) << 14 | (num(b, 8) & 127) << 7 | num(b, 9) & 127) : 0, seconds = 0, rate = 0, channels = 0;
  /** @type {number[]} */ const g = [];
  while (at + 40 < b.length) {
    if (b[at] !== 0xff || (num(b, at + 1) & 0xe0) !== 0xe0) { ++at; continue; } const one = num(b, at + 1), two = num(b, at + 2), ver = one >> 3 & 3, lay = one >> 1 & 3, bi = two >> 4, ri = two >> 2 & 3; if (ver === 1 || lay !== 1 || !bi || bi === 15 || ri === 3) { ++at; continue; }
    const v1 = ver === 3, kb = num(v1 ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160], bi); rate = num([44100, 48000, 32000], ri) / (v1 ? 1 : ver === 2 ? 2 : 4); channels = num(b, at + 3) >> 6 === 3 ? 1 : 2;
    let bit = (at + 4 + (one & 1 ? 0 : 2)) * 8 + (v1 ? channels === 1 ? 18 : 20 : channels === 1 ? 9 : 10) + 21; let gain = 0; for (let i = 0; i < 8; ++i, ++bit) gain = gain << 1 | num(b, bit >> 3) >> (7 - (bit & 7)) & 1;
    g.push(gain); seconds += (v1 ? 1152 : 576) / rate; at += Math.floor((v1 ? 144 : 72) * kb * 1000 / rate) + (two >> 1 & 1);
  }
  if (g.length < 2) return null;
  const top = Math.max(...g), cols = Math.min(n, g.length);
  /** @type {number[]} */ const hi = [];
  for (let c = 0; c < cols; ++c) { let m = 0; for (let i = Math.floor(c * g.length / cols); i < Math.floor((c + 1) * g.length / cols); ++i) m = Math.max(m, num(g, i)); hi.push(Math.min(1, 2 ** ((m - top) / 8))); } return { lo: hi.map(v => -v), hi, seconds, rate, channels };
}
/** the notes of a MIDI file, in seconds @param {Buffer} b @returns {MidiNote[] | null} */
export function midiNotes(b) {
  if (b.length < 14 || b.toString('latin1', 0, 4) !== 'MThd') return null;
  const div = b.readUInt16BE(12);
  /** @type {MidiNote[]} */ const notes = [];
  /** @type {Array<[t: number, us: number]>} */ const tempo = [[0, 500000]];
  let at = 8 + b.readUInt32BE(4), track = 0;
  while (at + 8 <= b.length) {
    const size = b.readUInt32BE(at + 4), isTrack = b.toString('latin1', at, at + 4) === 'MTrk', end = Math.min(b.length, at + 8 + size); let p = at + 8, t = 0, run = 0; at = at + 8 + size; if (!isTrack) continue;
    /** @type {Map<number, number>} */ const on = new Map();
    const vlq = () => { let v = 0, c = 128; while (c & 128 && p < end) { c = num(b, p++); v = v * 128 + (c & 127); } return v; };
    while (p < end) {
      t += vlq(); if (p >= end) break; let s = num(b, p); if (s & 128) ++p; else s = run; if (!s) break;
      if (s === 0xff) { const type = b[p++], n = vlq(); if (type === 0x51 && n === 3 && p + 3 <= end) tempo.push([t, b.readUIntBE(p, 3)]); p += n; continue; }
      if (s >= 0xf0) { p += vlq(); continue; } run = s; const kind = s >> 4, k = num(b, p), v = num(b, p + 1); p += kind === 12 || kind === 13 ? 1 : 2; if (kind !== 8 && kind !== 9 || p > end) continue; const key = (s & 15) * 128 + k, was = on.get(key); if (was != null) { notes.push({ a: was, b: t, k, track }); on.delete(key); } if (kind === 9 && v) on.set(key, t);
    }
    for (const [key, a] of on) notes.push({ a, b: t, k: key & 127, track }); ++track;
  }
  if (!notes.length) return null; tempo.sort((x, y) => x[0] - y[0]);
  /** @type {Stretch[]} */ const marks = [];
  let s = 0; tempo.forEach(([t, us]) => { const was = marks.at(-1); if (was) s += (t - was.t) * was.k; marks.push({ t, s, k: div & 0x8000 ? 1 / ((256 - (div >> 8)) * (div & 255) || 1) : us / 1e6 / (div || 1) }); });
  const mark = (/** @type {number} */ i) => marks[i] ?? { t: 0, s: 0, k: 0 }, sec = (/** @type {number} */ t) => { let i = 0, z = marks.length - 1; while (i < z) { const m = (i + z + 1) >> 1; if (mark(m).t <= t) i = m; else z = m - 1; } const q = mark(i); return q.s + (t - q.t) * q.k; }; for (const q of notes) { q.a = sec(q.a); q.b = sec(q.b); } return notes;
}

/** @param {string} abs @param {string} ext @returns {Promise<Picture | null>} null when it cannot be read as what it says it is */
export async function picture(abs, ext) {
  const b = await fsp.readFile(abs), P = 40;
  if (ext === 'wav' || ext === 'mp3') {
    const q = ext === 'wav' ? wavPeaks(b) : mp3Peaks(b); if (!q) return null; const n = q.hi.length, w = (W - 2 * P) / n, k = (H / 2 - P) / Math.max(0.02, ...q.hi.map(Math.abs), ...q.lo.map(Math.abs)), Y = (/** @type {number} */ v) => (H / 2 - v * k).toFixed(1); let d = `M${P} ${Y(num(q.hi, 0))}`;
    for (let i = 0; i < n; ++i) d += `L${(P + (i + 0.5) * w).toFixed(1)} ${(+Y(num(q.hi, i)) - 2).toFixed(1)}`; for (let i = n - 1; i >= 0; --i) d += `L${(P + (i + 0.5) * w).toFixed(1)} ${(+Y(num(q.lo, i)) + 2).toFixed(1)}`;
    return { svg: svg(`<path d="${d}Z" fill="${INK}"/>`), note: `${clock(q.seconds)}, ${q.rate / 1000} kHz, ${q.channels === 1 ? 'mono' : q.channels === 2 ? 'stereo' : q.channels + ' channels'}`, sort: 'audio' };
  }
  if (ext === 'mid' || ext === 'midi') {
    const l = midiNotes(b); if (!l) return null; let end = 0.001, lo = 127, hi = 0; for (const q of l) { end = Math.max(end, q.b); lo = Math.min(lo, q.k); hi = Math.max(hi, q.k); } const y = (H - 2 * P) / Math.max(12, hi - lo + 1), hues = [INK, '#a33d00', '#0b6b3a', '#7b2cbf', '#8a5a00', '#a3195b'];
    /** @type {Map<string, string>} */ const by = new Map();
    for (const q of l) { const c = hues[q.track % hues.length] ?? INK; by.set(c, (by.get(c) || '') + `M${(P + q.a / end * (W - 2 * P)).toFixed(1)} ${(H - P - (q.k - lo + 1) * y).toFixed(1)}h${Math.max(3, (q.b - q.a) / end * (W - 2 * P)).toFixed(1)}v${(y * 0.86).toFixed(1)}H${(P + q.a / end * (W - 2 * P)).toFixed(1)}z`); }
    return { svg: svg([...by].map(([c, d]) => `<path d="${d}" fill="${c}"/>`).join('')), note: `${l.length.toLocaleString('en')} notes, ${clock(end)}`, sort: 'notes' };
  }
  const sig = b.toString('latin1', 0, 4), type = sig === 'wOF2' ? 'woff2' : sig === 'wOFF' ? 'woff' : sig === 'OTTO' ? 'otf' : sig === '\0\x01\0\0' || sig === 'true' ? 'ttf' : ''; if (!type) return null;
  const line = (/** @type {string} */ t, /** @type {number} */ y, /** @type {number} */ z) => `<text x="${P * 2}" y="${y}" font-family="f" font-size="${z}" fill="#1c1f1e">${esc(t)}</text>`;
  return { svg: svg(`<style>@font-face{font-family:f;src:url(data:font/${type};base64,${b.toString('base64')})}</style>` + line('Aa', 400, 400) + `<text x="1000" y="270" font-family="f" font-size="120" fill="#1c1f1e">ABCDEFGHIJKLM</text><text x="1000" y="410" font-family="f" font-size="120" fill="#1c1f1e">NOPQRSTUVWXYZ</text>` + line('abcdefghijklmnopqrstuvwxyz', 620, 130) + line('0123456789 & ? ! # % ( )', 800, 130)), note: '', sort: 'font' };
}
