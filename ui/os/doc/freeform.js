// STELLATE 88 Free-Form linear track helpers (pure math, zero DOM, zero audio).
// Defines window.S88FreeForm (and module.exports in node): timebase conversion
// (SECONDS / BEATS / SMPTE), tempo-map integration, piecewise-linear warp points,
// fade curve gain evaluation, continuous clip move/resize/split, and marker helpers.
(function (/** @type {typeof globalThis} */ root) {
'use strict';

/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
/** @param {number} b @returns {number} */
const bpmIn = b => (root.S88 || require('../../model.js')).bpmIn(b); // (as slow and as fast as a tempo goes: ui/model.js)
/** @param {unknown} v @param {number} [def] @returns {number} */
const finite = (v, def = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : def);

const TIME_BASES = ['SECONDS', 'BEATS', 'SMPTE'];
const FREE_KINDS = ['MIDI', 'AUDIO'];
const AUTO_MODES = ['READ', 'TOUCH', 'LATCH', 'WRITE'];
const FADE_CURVES = ['LINEAR', 'EQUAL', 'SCURVE', 'EXP'];
const SMPTE_RATES = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60];

// ======================================================================= Tempo integration
/** @param {FreeFormSong | null | undefined} song */
function sortedTempo(song) {
  const base = bpmIn(finite(song && song.bpm, 120));
  const pts = song && Array.isArray(song.tempo) ? song.tempo : [];
  if (!pts.length) {
    /** @type {{ bar: number; bpm: number; to: string }[]} */
    const empty = [];
    return { base, pts: empty };
  }
  const clean = pts
    .filter(p => p && typeof p.bar === 'number' && typeof p.bpm === 'number')
    .map(p => ({ bar: Math.max(0, p.bar), bpm: bpmIn(p.bpm), to: p.to || 'HOLD' }))
    .sort((a, b) => a.bar - b.bar);
  return { base, pts: clean };
}

/** Integral of dt/dBeat over [0, dBeats] for a segment transitioning b0 -> b1 with shape `to`.
 * @param {number} dBeats @param {number} b0 @param {number} b1 @param {string} to */
function segTime(dBeats, b0, b1, to) {
  if (dBeats <= 0) return 0;
  if (to === 'HOLD' || Math.abs(b1 - b0) < 1e-6) return dBeats * 60 / b0;
  // Exact Simpson integration (matches Tempo.cpp shapes closely).
  const N = Math.max(8, Math.ceil(dBeats * 8));
  const h = dBeats / N;
  /** @param {number} u */
  const bpmAt = u => {
    const t = clamp(u / dBeats, 0, 1);
    const e = to === 'LATE' ? t * t : to === 'EARLY' ? 1 - (1 - t) * (1 - t) : t;
    return b0 + (b1 - b0) * e;
  };
  let sum = 60 / bpmAt(0) + 60 / bpmAt(dBeats);
  for (let i = 1; i < N; ++i) sum += (i % 2 ? 4 : 2) * (60 / bpmAt(i * h));
  return sum * h / 3;
}

/** @param {number} targetSec @param {number} dBeats @param {number} b0 @param {number} b1 @param {string} to */
function segBeatAt(targetSec, dBeats, b0, b1, to) {
  if (targetSec <= 0) return 0;
  if (to === 'HOLD' || Math.abs(b1 - b0) < 1e-6) return targetSec * b0 / 60;
  let lo = 0, hi = dBeats;
  for (let i = 0; i < 32; ++i) {
    const mid = (lo + hi) * 0.5;
    if (segTime(mid, b0, b1, to) < targetSec) lo = mid; else hi = mid;
  }
  return (lo + hi) * 0.5;
}

/** @param {number} beats @param {FreeFormSong | null | undefined} [song] */
function beatsToSeconds(beats, song) {
  const b = Math.max(0, finite(beats, 0));
  if (b === 0) return 0;
  const { base, pts } = sortedTempo(song);
  const first = pts[0];
  if (!first) return b * 60 / base;
  let sec = 0, cur = 0;
  if (first.bar * 4 > 0) {
    const lead = Math.min(b, first.bar * 4);
    sec += lead * 60 / base;
    cur += lead;
    if (cur >= b) return sec;
  }
  for (let i = 0; i < pts.length; ++i) {
    const p = pts[i], next = pts[i + 1];
    if (!p) continue;
    if (!next) return sec + (b - cur) * 60 / p.bpm;
    const endBeat = next.bar * 4;
    if (endBeat <= cur) continue;
    const segLen = endBeat - cur;
    if (b <= endBeat) return sec + segTime(b - cur, p.bpm, next.bpm, p.to);
    sec += segTime(segLen, p.bpm, next.bpm, p.to);
    cur = endBeat;
  }
  return sec;
}

/** @param {number} sec @param {FreeFormSong | null | undefined} [song] */
function secondsToBeats(sec, song) {
  const s = Math.max(0, finite(sec, 0));
  if (s === 0) return 0;
  const { base, pts } = sortedTempo(song);
  const first = pts[0];
  if (!first) return s * base / 60;
  let rem = s, cur = 0;
  if (first.bar * 4 > 0) {
    const leadBeats = first.bar * 4;
    const leadSec = leadBeats * 60 / base;
    if (rem <= leadSec) return rem * base / 60;
    rem -= leadSec;
    cur = leadBeats;
  }
  for (let i = 0; i < pts.length; ++i) {
    const p = pts[i], next = pts[i + 1];
    if (!p) continue;
    if (!next) return cur + rem * p.bpm / 60;
    const segBeats = Math.max(0, next.bar * 4 - cur);
    const tSeg = segTime(segBeats, p.bpm, next.bpm, p.to);
    if (rem <= tSeg) return cur + segBeatAt(rem, segBeats, p.bpm, next.bpm, p.to);
    rem -= tSeg;
    cur = next.bar * 4;
  }
  return cur;
}

/** @param {number} sec @param {number} [fps] */
function formatSmpte(sec, fps = 30) {
  const rate = finite(fps, 30) > 0 ? fps : 30;
  const s = Math.max(0, finite(sec, 0));
  const fpsInt = Math.max(1, Math.round(rate));
  const totalFrames = Math.floor(s * rate + 1e-6);
  const ff = totalFrames % fpsInt;
  const totalSec = Math.floor(s + 1e-9);
  const ss = totalSec % 60;
  const mm = Math.floor(totalSec / 60) % 60;
  const hh = Math.floor(totalSec / 3600);
  /** @param {number} n */
  const p2 = n => String(n).padStart(2, '0');
  return `${p2(hh)}:${p2(mm)}:${p2(ss)}:${p2(ff)}`;
}

/** @param {number} sec */
function formatSeconds(sec) {
  const s = Math.max(0, finite(sec, 0));
  const mm = Math.floor(s / 60);
  const rem = s - mm * 60;
  return `${mm}:${rem.toFixed(2).padStart(5, '0')}`;
}

/** @param {number} beats */
function formatBeats(beats) {
  const b = Math.max(0, finite(beats, 0));
  const bar = Math.floor(b / 4) + 1;
  const beat = Math.floor(b % 4) + 1;
  const sub = Math.floor(((b % 1) * 4)) + 1;
  return `${bar}.${beat}.${sub}`;
}

/** @param {number} val @param {string} timeBase @param {FreeFormSong | null | undefined} [song] @param {number} [fps] */
function formatTime(val, timeBase, song, fps = 30) {
  void song;
  if (timeBase === 'BEATS') return formatBeats(val);
  if (timeBase === 'SMPTE') return formatSmpte(val, fps);
  return formatSeconds(val);
}

/** @param {number} val @param {string} timeBase @param {FreeFormSong | null | undefined} [song] */
const toSeconds = (val, timeBase, song) => (timeBase === 'BEATS' ? beatsToSeconds(val, song) : Math.max(0, finite(val, 0)));
/** @param {number} sec @param {string} timeBase @param {FreeFormSong | null | undefined} [song] */
const fromSeconds = (sec, timeBase, song) => (timeBase === 'BEATS' ? secondsToBeats(sec, song) : Math.max(0, finite(sec, 0)));

/** @param {Pick<FreeClip, 'start' | 'dur'>} clip @param {string} timeBase @param {FreeFormSong | null | undefined} [song] */
function clipSongRange(clip, timeBase, song) {
  const s0 = toSeconds(clip.start || 0, timeBase, song);
  const s1 = toSeconds((clip.start || 0) + (clip.dur || 0), timeBase, song);
  const b0 = timeBase === 'BEATS' ? Math.max(0, clip.start || 0) : secondsToBeats(s0, song);
  const b1 = timeBase === 'BEATS' ? Math.max(b0, (clip.start || 0) + (clip.dur || 0)) : secondsToBeats(s1, song);
  return { startSec: s0, endSec: s1, durSec: Math.max(0, s1 - s0), startBeat: b0, endBeat: b1, durBeat: Math.max(0, b1 - b0) };
}

// ======================================================================= Warp points
/** @param {unknown} pts @returns {[number, number][]} */
function normalizeWarpPts(pts) {
  if (!Array.isArray(pts)) return [];
  /** @type {[number, number][]} */
  const clean = [];
  for (const p of pts) {
    if (Array.isArray(p) && p.length >= 2 && typeof p[0] === 'number' && Number.isFinite(p[0]) && typeof p[1] === 'number' && Number.isFinite(p[1])) {
      clean.push([Math.max(0, p[0]), Math.max(0, p[1])]);
    }
  }
  clean.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  /** @type {[number, number][]} */
  const out = [];
  for (const p of clean) {
    const last = out[out.length - 1];
    if (last && Math.abs(last[0] - p[0]) < 1e-6) out[out.length - 1] = p;
    else out.push(p);
  }
  return out.slice(0, 256);
}

/** @param {readonly [number, number][] | null | undefined} pts @param {number} x @param {boolean} reverse @returns {number} */
function mapPts(pts, x, reverse) {
  const list = normalizeWarpPts(pts);
  const pFirst = list[0];
  if (!pFirst) return x;
  const a = reverse ? 1 : 0, b = reverse ? 0 : 1;
  if (list.length === 1) return x + (pFirst[b] - pFirst[a]);
  const sorted = reverse ? list.slice().sort((p, q) => p[1] - q[1]) : list;
  const s0 = sorted[0], s1 = sorted[1];
  if (!s0 || !s1) return x;
  if (x <= s0[a]) {
    const da = s1[a] - s0[a];
    if (Math.abs(da) < 1e-12) return s0[b];
    const slope = clamp((s1[b] - s0[b]) / da, 0.05, 20);
    return s0[b] + (x - s0[a]) * slope;
  }
  for (let i = 0; i + 1 < sorted.length; ++i) {
    const p0 = sorted[i], p1 = sorted[i + 1];
    if (!p0 || !p1) continue;
    if (x <= p1[a] || i + 2 === sorted.length) {
      const da = p1[a] - p0[a];
      if (Math.abs(da) < 1e-12) return p1[b];
      return p0[b] + ((x - p0[a]) / da) * (p1[b] - p0[b]);
    }
  }
  const sLast = sorted[sorted.length - 1];
  return sLast ? sLast[b] : x;
}

/** @param {readonly [number, number][] | null | undefined} pts @param {number} src */
const warpSrcToDst = (pts, src) => mapPts(pts, src, false);
/** @param {readonly [number, number][] | null | undefined} pts @param {number} dst */
const warpDstToSrc = (pts, dst) => mapPts(pts, dst, true);

// ======================================================================= Fades
/** @param {number} t @param {number} dur @param {number} [fadeIn] @param {number} [fadeOut] @param {string} [curve] */
function fadeGain(t, dur, fadeIn = 0, fadeOut = 0, curve = 'EQUAL') {
  if (!(dur > 0)) return 1;
  /** @param {number} u */
  const shape = u => {
    const x = clamp(u, 0, 1);
    if (curve === 'LINEAR') return x;
    if (curve === 'SCURVE') return x * x * (3 - 2 * x);
    if (curve === 'EXP') return x * x;
    return Math.sin(x * Math.PI * 0.5);
  };
  let g = 1;
  if (fadeIn > 1e-9 && t < fadeIn) g *= shape(t / fadeIn);
  if (fadeOut > 1e-9 && dur - t < fadeOut) g *= shape((dur - t) / fadeOut);
  return g;
}

// ======================================================================= Clips & Markers
/** @param {string} [prefix] */
/** chance falls the same way when the same is done again (C.dice) */
const chance = () => (typeof window === 'undefined' ? Math.random : window.S88?.dice || Math.random)();
const newId = (prefix = 'fc') => `${prefix}_${Math.floor(chance() * 36 ** 5).toString(36)}${Math.floor(chance() * 36 ** 5).toString(36)}`;

/** @param {Partial<FreeClip> | null | undefined} raw @returns {FreeClip} */
function tidyClip(raw) {
  /** @type {[number, number][]} */
  const emptyWarp = [];
  /** @type {FreeClipNote[]} */
  const emptyNotes = [];
  /** @type {FreeClipCc[]} */
  const emptyCc = [];
  /** @type {FreeClip} */
  const c = Object.assign({
    id: newId('fc'),
    start: 0,
    dur: 4,
    offset: 0,
    rate: 1,
    pitchSemi: 0,
    gainDb: 0,
    fadeIn: 0,
    fadeOut: 0,
    fadeCurve: 'EQUAL',
    warpPts: emptyWarp,
    loop: 0,
    mute: 0,
    media: 0,
    notes: emptyNotes,
    cc: emptyCc,
    name: '',
    color: '',
  }, raw || {});
  c.id = String(c.id || newId('fc')).slice(0, 32);
  c.start = Math.max(0, finite(c.start, 0));
  c.dur = Math.max(0.001, finite(c.dur, 4));
  c.offset = Math.max(0, finite(c.offset, 0));
  c.rate = clamp(finite(c.rate, 1), 0.0625, 16);
  c.pitchSemi = clamp(finite(c.pitchSemi, 0), -48, 48);
  c.gainDb = clamp(finite(c.gainDb, 0), -60, 24);
  c.fadeIn = clamp(finite(c.fadeIn, 0), 0, c.dur);
  c.fadeOut = clamp(finite(c.fadeOut, 0), 0, c.dur);
  c.fadeCurve = FADE_CURVES.includes(c.fadeCurve) ? c.fadeCurve : 'EQUAL';
  c.warpPts = normalizeWarpPts(c.warpPts);
  c.loop = c.loop ? 1 : 0;
  c.mute = c.mute ? 1 : 0;
  c.media = Math.max(0, Math.round(finite(c.media, 0)));
  c.name = String(c.name || '').slice(0, 40);
  c.color = String(c.color || '').slice(0, 16);
  c.notes = Array.isArray(c.notes) ? c.notes.slice(0, 8192).map(n => ({
    t: Math.max(0, finite(n.t, 0)),
    dur: Math.max(0.001, finite(n.dur, 0.25)),
    pitch: clamp(Math.round(finite(n.pitch, 60)), 0, 127),
    vel: clamp(Math.round(finite(n.vel, 100)), 1, 127),
    chan: clamp(Math.round(finite(n.chan, 0)), 0, 15),
    bend: clamp(finite(n.bend, 0), -8192, 8191),
  })) : [];
  c.cc = Array.isArray(c.cc) ? c.cc.slice(0, 8192).map(k => ({
    t: Math.max(0, finite(k.t, 0)),
    cc: clamp(Math.round(finite(k.cc, 1)), 0, 127),
    val: clamp(Math.round(finite(k.val, 0)), 0, 127),
  })) : [];
  return c;
}

/** @param {FreeClip} clip @param {number} start */
const moveClip = (clip, start) => tidyClip({ ...clip, start: Math.max(0, finite(start, clip.start)) });

/** @param {FreeClip} clip @param {number | null | undefined} start @param {number | null | undefined} dur @param {number | null | undefined} [offset] */
function resizeClip(clip, start, dur, offset) {
  const nextStart = start == null ? clip.start : Math.max(0, finite(start, clip.start));
  const nextDur = dur == null ? clip.dur : Math.max(0.001, finite(dur, clip.dur));
  const nextOffset = offset == null ? clip.offset : Math.max(0, finite(offset, clip.offset));
  return tidyClip({
    ...clip,
    start: nextStart,
    dur: nextDur,
    offset: nextOffset,
    fadeIn: Math.min(clip.fadeIn || 0, nextDur),
    fadeOut: Math.min(clip.fadeOut || 0, nextDur),
  });
}

/** @param {FreeClip} clip @param {number} at @returns {FreeClip[]} */
function splitClip(clip, at) {
  const local = at - clip.start;
  if (!(local > 0.001 && local < clip.dur - 0.001)) return [clip];
  const srcCut = clip.warpPts && clip.warpPts.length ? warpDstToSrc(clip.warpPts, local) : local;
  /** @type {FreeClipNote[]} */
  const leftNotes = [];
  /** @type {FreeClipNote[]} */
  const rightNotes = [];
  for (const n of clip.notes || []) {
    const nEnd = n.t + n.dur;
    if (nEnd <= local * clip.rate + 1e-6) leftNotes.push({ ...n });
    else if (n.t >= local * clip.rate - 1e-6) rightNotes.push({ ...n, t: Math.max(0, n.t - local * clip.rate) });
    else {
      leftNotes.push({ ...n, dur: Math.max(0.001, local * clip.rate - n.t) });
      rightNotes.push({ ...n, t: 0, dur: Math.max(0.001, nEnd - local * clip.rate) });
    }
  }
  /** @type {FreeClipCc[]} */
  const leftCc = [];
  /** @type {FreeClipCc[]} */
  const rightCc = [];
  for (const k of clip.cc || []) {
    if (k.t < local * clip.rate) leftCc.push({ ...k });
    else rightCc.push({ ...k, t: Math.max(0, k.t - local * clip.rate) });
  }
  const left = tidyClip({
    ...clip,
    dur: local,
    fadeOut: Math.min(clip.fadeOut || 0, local * 0.5),
    notes: leftNotes,
    cc: leftCc,
    warpPts: (clip.warpPts || []).filter(p => p[1] <= local),
  });
  const right = tidyClip({
    ...clip,
    id: newId('fc'),
    start: clip.start + local,
    dur: clip.dur - local,
    offset: (clip.offset || 0) + srcCut * clip.rate,
    fadeIn: Math.min(clip.fadeIn || 0, (clip.dur - local) * 0.5),
    notes: rightNotes,
    cc: rightCc,
    warpPts: (clip.warpPts || []).filter(p => p[1] >= local).map(p => {
      /** @type {[number, number]} */
      const pt = [Math.max(0, p[0] - srcCut), Math.max(0, p[1] - local)];
      return pt;
    }),
  });
  return [left, right];
}

/** @param {FreeClip} clip @param {string} fromTB @param {string} toTB @param {FreeFormSong | null | undefined} [song] */
function convertClipTimeBase(clip, fromTB, toTB, song) {
  if (fromTB === toTB || (fromTB !== 'BEATS' && toTB !== 'BEATS')) return tidyClip(clip);
  const s0 = toSeconds(clip.start, fromTB, song);
  const s1 = toSeconds(clip.start + clip.dur, fromTB, song);
  const newStart = fromSeconds(s0, toTB, song);
  const newEnd = fromSeconds(s1, toTB, song);
  const scale = clip.dur > 1e-6 ? (newEnd - newStart) / clip.dur : 1;
  return tidyClip({
    ...clip,
    start: newStart,
    dur: Math.max(0.001, newEnd - newStart),
    fadeIn: (clip.fadeIn || 0) * scale,
    fadeOut: (clip.fadeOut || 0) * scale,
    warpPts: (clip.warpPts || []).map(p => {
      /** @type {[number, number]} */
      const pt = [p[0] * scale, p[1] * scale];
      return pt;
    }),
    notes: (clip.notes || []).map(n => ({ ...n, t: n.t * scale, dur: Math.max(0.001, n.dur * scale) })),
    cc: (clip.cc || []).map(k => ({ ...k, t: k.t * scale })),
  });
}

/** @param {Partial<FreeMarker>} [raw] @returns {FreeMarker} */
const makeMarker = (raw = {}) => ({
  id: String(raw.id || newId('mk')).slice(0, 32),
  name: String(raw.name || 'MARKER').slice(0, 40),
  timeBase: typeof raw.timeBase === 'string' && TIME_BASES.includes(raw.timeBase) ? raw.timeBase : 'BEATS',
  at: Math.max(0, finite(raw.at, 0)),
  color: String(raw.color || '').slice(0, 16),
});

/** @param {Pick<FreeMarker, 'at' | 'timeBase'>} marker @param {FreeFormSong | null | undefined} [song] */
const markerToSeconds = (marker, song) => toSeconds(marker.at || 0, marker.timeBase || 'BEATS', song);

/** @type {S88FreeFormApi} */
const FF = {
  TIME_BASES, FREE_KINDS, AUTO_MODES, FADE_CURVES, SMPTE_RATES,
  beatsToSeconds, secondsToBeats, formatSmpte, formatSeconds, formatBeats, formatTime,
  toSeconds, fromSeconds, clipSongRange, normalizeWarpPts, warpSrcToDst, warpDstToSrc,
  fadeGain, newId, tidyClip, moveClip, resizeClip, splitClip, convertClipTimeBase,
  makeMarker, markerToSeconds,
};

root.S88FreeForm = FF;
if (typeof module !== 'undefined' && module.exports) module.exports = FF;
})(typeof window !== 'undefined' ? window : globalThis);
