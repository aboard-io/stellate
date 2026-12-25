// The notes found in a recording, as data (docs/PITCH.md, "Sung notes"). A clip keeps them in clip.sung; the recording is
// never changed. Every edit here is a function from notes to notes. No engine, no screen. Defines S88Sung.
//   a note   { a, b, was, to?, drift?, vib?, bend?, gain?, throat?, start?, end? }: frames of the take, semitones (60 is C4)
//   what is not said is as sung, so a note that says only a, b and was sounds as it did
(function (root) {
'use strict';
const MOST = 20000;
/** the settings of a note: [least, most, as sung] @type {Record<string, [number, number, number]>} */
const SETTINGS = { drift: [0, 100, 100], vib: [0, 200, 100], bend: [0, 100, 100], gain: [-60, 24, 0], throat: [-12, 12, 0] };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const cents = v => Math.round(v * 1000) / 1000; // (a tenth of a cent is kept)

/** a note as it is kept: in range, and with nothing said that is as sung */
function tidy(n) {
  const a = Math.max(0, Math.round(n.a)), b = Math.max(a + 1, Math.round(n.b)), was = cents(clamp(n.was, 0, 127));
  const o = { a, b, was };
  if (n.to != null && Math.abs(n.to - was) > 0.0005) o.to = cents(clamp(n.to, 0, 127));
  for (const k in SETTINGS) {
    const [lo, hi, plain] = SETTINGS[k];
    if (n[k] == null) continue;
    const v = Math.round(clamp(Number(n[k]) || 0, lo, hi) * 100) / 100;
    if (v !== plain) o[k] = v;
  }
  const start = n.start == null ? a : Math.max(0, Math.round(n.start)), end = n.end == null ? b : Math.max(start + 1, Math.round(n.end));
  if (start !== a) o.start = start;
  if (end !== b) o.end = end;
  return o;
}
/** a clip's notes */
const notes = clip => (clip && clip.sung && clip.sung.notes) || [];
/** a clip with these notes: in order, none over another. None at all: the clip has no such field */
function put(clip, list) {
  const { sung, ...rest } = clip; void sung;
  const out = [];
  for (const n of list.map(tidy).sort((x, y) => x.a - y.a || x.b - y.b)) {
    const last = out[out.length - 1];
    if (last && n.a < last.b) { if (n.b <= last.b) continue; n.a = last.b; }
    out.push(tidy(n));
    if (out.length === MOST) break;
  }
  return out.length ? { ...rest, sung: { v: 1, notes: out } } : rest;
}
/** what a listen found, in place of the notes in the part it heard */
const found = (clip, list, from, len) => put(clip, notes(clip).filter(n => n.b <= from || n.a >= from + len).concat(list.map(n => ({ a: n.a, b: n.b, was: n.was }))));

const start = n => n.start ?? n.a, end = n => n.end ?? n.b, pitch = n => n.to ?? n.was;
/** whether a note sounds other than as it was sung */
const edited = n => Object.keys(n).some(k => k !== 'a' && k !== 'b' && k !== 'was');
/** the numbers of the notes a clip plays, from its frames */
const played = (clip, from, len) => notes(clip).flatMap((n, i) => (end(n) > from && start(n) < from + len ? [i] : []));
/** some notes changed, the others as they are */
const change = (list, idx, fn) => { const on = new Set(idx); return list.map((n, i) => (on.has(i) ? tidy(fn(n, i)) : n)); };

// ---- pitch
/** the pitch a key of the keyboard has in a tuning (schema.js, S.tuning), in semitones, or null for a key that plays nothing. As Scala.cpp has it */
function keyPitch(tuning, songKey, n) {
  const sc = tuning && tuning.scale; if (!sc || !sc.length) return n;
  if (n < (tuning.first ?? 0) || n > (tuning.last ?? 127)) return null;
  const root = tuning.keyed ? 60 + (songKey || 0) : tuning.root ?? 60, map = tuning.map || [], size = tuning.size || map.length, turn = tuning.octave || sc.length;
  const cents = q => {
    let d = q - root;
    if (size) { const i = ((d % size) + size) % size, m = map.length ? map[i] ?? -1 : i; if (m < 0) return null; d = Math.floor(d / size) * turn + m; }
    const deg = ((d % sc.length) + sc.length) % sc.length; return Math.floor(d / sc.length) * sc[sc.length - 1] + (deg ? sc[deg - 1] : 0);
  };
  const c = cents(n), ref = tuning.ref >= 0 && tuning.hz > 0 ? cents(tuning.ref) : null;
  return c == null ? null : ref == null ? root + c / 100 : 69 + 12 * Math.log2(tuning.hz / 440) + (c - ref) / 100;
}
/** the nearest of some pitches, in order from the lowest */
function nearest(pitches, p) {
  let lo = 0, hi = pitches.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (pitches[m] < p) lo = m + 1; else hi = m; }
  return lo && p - pitches[lo - 1] <= pitches[lo] - p ? pitches[lo - 1] : pitches[lo];
}
/** some pitches further on, in steps of the pitches allowed: from the nearest one, or from p when it lies between two */
function stepped(pitches, p, by) {
  const near = nearest(pitches, p), i = pitches.indexOf(near), between = Math.abs(near - p) > 0.005 && Math.sign(near - p) === Math.sign(by);
  return pitches[clamp(i + by - (between ? Math.sign(by) : 0), 0, pitches.length - 1)];
}
/** towards the nearest right pitch, by so much of the way (0 to 100). A note moved by hand keeps the place it was moved to:
 * what goes is how far out it was sung. 0 is that much out again, so a note never moved is as sung */
const snap = (list, idx, pitches, amount = 100, drift) => change(list, idx, n => {
  const right = nearest(pitches, pitch(n)), out = n.was - nearest(pitches, n.was);
  return { ...n, to: right + out * (1 - clamp(amount, 0, 100) / 100), ...(drift == null ? {} : { drift }) };
});
/** how far towards right some notes are, 0 to 100, as snap would say it */
function tuned(list, pitches) {
  let out = 0, left = 0;
  for (const n of list) { const w = Math.abs(n.was - nearest(pitches, n.was)); out += w; left += Math.min(w, Math.abs(pitch(n) - nearest(pitches, pitch(n)))); }
  return out < 0.005 ? 100 : Math.round(100 * (1 - left / out));
}
const set = (list, idx, to) => change(list, idx, n => ({ ...n, ...to }));
const reset = (list, idx) => change(list, idx, n => ({ a: n.a, b: n.b, was: n.was }));

// ---- time. A note begins and ends inside the room its neighbours leave
const room = (list, i, all) => [i ? end(list[i - 1]) : 0, i + 1 < list.length ? start(list[i + 1]) : all];
/** where a note begins and ends, in frames. least: the shortest it can be */
function time(list, i, from, to, all, least = 1) {
  const [lo, hi] = room(list, i, all), n = list[i];
  const e = to == null ? end(n) : clamp(to, Math.min(hi, start(n) + least), hi), s = from == null ? start(n) : clamp(from, lo, Math.max(lo, (to == null ? end(n) : e) - least));
  return change(list, [i], x => ({ ...x, start: s, end: Math.max(e, s + 1) }));
}
/** some notes earlier or later together, as far as there is room for all of them */
function shift(list, idx, by, all) {
  const on = new Set(idx); let lo = -Infinity, hi = Infinity;
  for (const i of idx) {
    if (!list[i]) continue;
    const [a, b] = room(list, i, all);
    if (!on.has(i - 1)) lo = Math.max(lo, a - start(list[i]));
    if (!on.has(i + 1)) hi = Math.min(hi, b - end(list[i]));
  }
  const d = Math.round(clamp(by, lo, hi)) || 0;
  return change(list, idx, n => ({ ...n, start: start(n) + d, end: end(n) + d }));
}
/** the start of each note taken to where line(frame) says, by so much of the way. Notes that touched go on touching */
function quantise(list, idx, line, amount, all, least = 1) {
  const on = new Set(idx), out = list.map(n => ({ ...n }));
  const touch = (i, j) => i >= 0 && j < list.length && start(list[j]) - end(list[i]) <= least;
  list.forEach((n, i) => {
    if (!on.has(i)) return;
    const s0 = start(n), before = i ? out[i - 1] : null, joined = touch(i - 1, i);
    const lo = !before ? 0 : joined ? start(before) + least : end(before), hi = (i + 1 < list.length && !on.has(i + 1) ? start(list[i + 1]) : all) - least;
    const s = Math.round(clamp(s0 + (line(s0) - s0) * clamp(amount, 0, 100) / 100, lo, Math.max(lo, hi)));
    out[i].start = s; out[i].end = Math.max(s + 1, Math.min(end(n) + s - s0, hi + least));
    if (before && (joined || end(before) > s)) before.end = s;
  });
  return out.map(tidy);
}

// ---- what the ear got wrong. middle(a, b): the pitch sung between two frames, when it is known
/** a note cut in two at a frame of the take */
function split(list, i, at, middle, least = 1) {
  const n = list[i]; if (!n) return list;
  const f = Math.round(at); if (f - n.a < least || n.b - f < least) return list;
  const cut = Math.round(start(n) + (end(n) - start(n)) * (f - n.a) / (n.b - n.a)), by = pitch(n) - n.was;
  const part = (a, b, s, e) => { const was = (middle && middle(a, b)) ?? n.was; return tidy({ ...n, a, b, was, to: n.to == null ? null : was + by, start: s, end: e }); };
  return [...list.slice(0, i), part(n.a, f, start(n), cut), part(f, n.b, cut, end(n)), ...list.slice(i + 1)];
}
/** the frame of the take that is heard at a frame, inside a note that may have been moved or stretched */
const sungAt = (n, f) => n.a + (f - start(n)) * (n.b - n.a) / Math.max(1, end(n) - start(n));
/** each run of neighbours made one note, with the settings of its longest. A note alone is joined to the next */
function join(list, idx, middle) {
  const on = [...new Set(idx)].filter(i => list[i]).sort((x, y) => x - y); if (on.length === 1 && list[on[0] + 1]) on.push(on[0] + 1);
  const out = [], put1 = run => {
    if (run.length < 2) return out.push(...run);
    const long = run.reduce((x, y) => (y.b - y.a > x.b - x.a ? y : x)), a = run[0].a, b = run[run.length - 1].b, all = run.reduce((s, n) => s + n.b - n.a, 0);
    const was = (middle && middle(a, b)) ?? run.reduce((s, n) => s + n.was * (n.b - n.a), 0) / all;
    out.push(tidy({ ...long, a, b, was, to: long.to == null ? null : was + long.to - long.was, start: start(run[0]), end: end(run[run.length - 1]) }));
  };
  let run = []; const set1 = new Set(on);
  list.forEach((n, i) => { if (set1.has(i)) run.push(n); else { put1(run); run = []; out.push(n); } }); put1(run);
  return out;
}
const remove = (list, idx) => { const on = new Set(idx); return list.filter((_, i) => !on.has(i)); };

// ---- the curve: { hop, from, semis: [number or null], loud: [dB] }, as the engine measured it
const span = (curve, a, b) => [Math.max(0, Math.ceil((a - curve.from) / curve.hop)), Math.min(curve.semis.length, Math.ceil((b - curve.from) / curve.hop))];
/** the middle pitch sung between two frames, or null */
function middle(curve, a, b) {
  if (!curve) return null;
  const v = curve.semis.slice(...span(curve, a, b)).filter(p => p != null).sort((x, y) => x - y);
  return v.length ? cents(v.length % 2 ? v[v.length >> 1] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null;
}
/** the loudest a note gets, in dB, or null */
function loudest(curve, a, b) { if (!curve) return null; const v = curve.loud.slice(...span(curve, a, b)); return v.length ? Math.max(...v) : null; }

const api = { MOST, SETTINGS, tidy, notes, put, found, start, end, pitch, edited, played, change, keyPitch, nearest, stepped, snap, tuned, set, reset, time, shift, quantise, split, sungAt, join, remove, span, middle, loudest };
root.S88Sung = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
