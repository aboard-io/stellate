// PURE PHRASE VARIATION TRANSFORMS (docs/STELLATE88.md; ui/os/music/phrase-vary.js).
// Zero DOM / headless pure music-theory transforms over Stellate note lists (reusing S88Phrase).
// Defines window.S88PhraseVary (and module.exports in Node).
(function (root) {
'use strict';
const P = root.S88Phrase || (typeof require === 'function' ? /** @type {any} */ (require)('./phrase.js') : null);
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const r2 = (/** @type {number} */ x) => Math.round(x * 100) / 100;
const startOf = (/** @type {any} */ x) => (x.s || 0) + (x.o || 0) / 100;

/** Convert continuous step time to integer step `s` + hundredth-step offset `o` (0..99). */
function packTime(/** @type {number} */ t, /** @type {any} */ base = {}) {
  const at = Math.max(0, t);
  let s = Math.floor(at + 1e-6);
  let o = Math.round((at - s) * 100);
  if (o >= 100) { s += 1; o = 0; }
  if (o < 0) o = 0;
  const out = { ...base, s };
  if (o) out.o = o; else delete out.o;
  delete out.id; delete out.lines; delete out.ink;
  return out;
}

/** Normalize a note copy with clamped fields and clean time. */
function cleanNote(/** @type {any} */ x, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ l, /** @type {number} */ v) {
  const out = packTime(t, x);
  out.n = clamp(Math.round(n), 0, 127);
  out.l = clamp(r2(l), 0.05, 256);
  out.v = clamp(Math.round(v ?? x.v ?? 100), 1, 127);
  if (x.vc != null) out.vc = clamp(Math.round(x.vc), 1, 4);
  return out;
}

function extra({w,ph,cl,...x}) { return x; }

/** Enforce collision safety per (vc, n): deduplicate simultaneous hits (< 0.125 step) and trim overlaps. */
function collisionSafe(/** @type {any[]} */ notes) {
  const groups = new Map();
  for (const x of notes) {
    const key = (x.vc || 1) + ':' + x.n;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...x });
  }
  const out = /** @type {any[]} */ ([]);
  for (const list of groups.values()) {
    list.sort((a, b) => startOf(a) - startOf(b) || (b.l || 1) - (a.l || 1));
    const kept = /** @type {any[]} */ ([]);
    for (const x of list) {
      const prev = kept[kept.length - 1];
      if (!prev) { kept.push(x); continue; }
      const t0 = startOf(prev), t1 = startOf(x), dt = t1 - t0;
      if (dt < 0.125) {
        if ((x.l || 1) > (prev.l || 1)) kept[kept.length - 1] = x;
        continue;
      }
      if (t0 + (prev.l || 1) > t1 - 0.005) {
        prev.l = clamp(r2(dt), 0.05, 256);
      }
      kept.push(x);
    }
    out.push(...kept);
  }
  return out.sort((a, b) => startOf(a) - startOf(b) || a.n - b.n || (a.vc || 1) - (b.vc || 1));
}

const KINDS = [
  { id: 'repeat', label: 'Repeat Phrase', group: 'form', tip: 'Exact repeat of the selected phrase' },
  { id: 'transpose', label: 'Transpose', group: 'pitch', tip: 'Shift chromatically by semitones or octaves' },
  { id: 'sequence', label: 'Diatonic Sequence', group: 'pitch', tip: 'Shift along the song scale by scale degrees' },
  { id: 'invert', label: 'Invert Melody', group: 'pitch', tip: 'Mirror intervals upside down around the first note' },
  { id: 'retro', label: 'Retrograde', group: 'rhythm', tip: 'Reverse the phrase backwards in time' },
  { id: 'diminution', label: 'Diminution (2x Faster)', group: 'rhythm', tip: 'Halve note durations to play twice as fast' },
  { id: 'augmentation', label: 'Augmentation (0.5x Slower)', group: 'rhythm', tip: 'Double note durations and spacing' },
  { id: 'embellish', label: 'Embellish & Ornament', group: 'melody', tip: 'Add scalewise passing and neighbor tones on sustained notes' },
  { id: 'harmonize', label: 'Harmonize', group: 'harmony', tip: 'Add parallel scale harmony voices without unison collisions' },
  { id: 'arpeggiate', label: 'Arpeggiate', group: 'harmony', tip: 'Break chords or spans into flowing arpeggiated figures' },
  { id: 'alberti', label: 'Alberti Pattern', group: 'harmony', tip: 'Transform into a classic broken-chord Alberti accompaniment' },
  { id: 'simplify', label: 'Simplify', group: 'melody', tip: 'Reduce to strong-beat structural skeleton notes' },
  { id: 'shape', label: 'Dynamic & Articulation Shape', group: 'expression', tip: 'Apply crescendo/diminuendo ramp or staccato/legato contour' },
  { id: 'ending', label: '2nd Ending Variant', group: 'form', tip: 'Create a resolved 2nd-ending cadence variation' },
];

/** Scale-aware diatonic step helper. */
function diaStep(/** @type {number} */ n, /** @type {number} */ by, /** @type {number} */ key, /** @type {any} */ scale) {
  if (P && P.stepBy) return clamp(P.stepBy(n, by, key, scale), 0, 127);
  return clamp(n + by * 2, 0, 127);
}

/** Return triad/chord pitches around anchor pitch in the scale. */
function triadFrom(/** @type {number} */ rootMidi, /** @type {number} */ key, /** @type {any} */ scale) {
  const third = diaStep(rootMidi, 2, key, scale), fifth = diaStep(rootMidi, 4, key, scale);
  return [...new Set([rootMidi, third, fifth])].sort((a, b) => a - b);
}

/** Apply a named variation to a note list.
 * @param {any[]} notes @param {any} [opts]
 * @returns {{ notes: any[], span: number, kind: string, label: string }} */
function apply(notes, opts = {}) {
  const kind = String(opts.kind || 'repeat').toLowerCase();
  const meta = KINDS.find(k => k.id === kind) || KINDS[0];
  if (!Array.isArray(notes) || !notes.length) {
    return { notes: [], span: Math.max(1, opts.span || 16), kind: meta.id, label: meta.label };
  }
  const key = opts.key || 0, scale = opts.scale || 'MAJOR', beat = Math.max(1, opts.beat || 4);
  const from = opts.from != null ? opts.from : Math.min(...notes.map(startOf));
  const rawEnd = Math.max(...notes.map(x => startOf(x) + (x.l || 1)));
  const span = Math.max(1, opts.span != null ? opts.span : Math.ceil((rawEnd - from) / beat) * beat);
  const src = notes.map(x => ({ ...x, _t: startOf(x) - from, _l: Math.max(0.05, x.l || 1) })).sort((a, b) => a._t - b._t || a.n - b.n);

  let out = /** @type {any[]} */ ([]);
  let outSpan = span;

  if (kind === 'repeat') {
    out = src.map(x => cleanNote(x, from + x._t, x.n, x._l, x.v));
  } else if (kind === 'transpose') {
    const semi = opts.semitones ?? opts.by ?? 12;
    out = src.map(x => cleanNote(x, from + x._t, x.n + semi, x._l, x.v));
  } else if (kind === 'sequence') {
    const by = opts.steps ?? opts.by ?? 1;
    out = src.map(x => cleanNote(x, from + x._t, diaStep(x.n, by, key, scale), x._l, x.v));
  } else if (kind === 'invert') {
    const mode = opts.mode === 'chromatic' ? 'chromatic' : 'diatonic';
    const anchor = opts.anchor != null ? opts.anchor : src[0].n;
    if (mode === 'chromatic') {
      out = src.map(x => cleanNote(x, from + x._t, 2 * anchor - x.n, x._l, x.v));
    } else if (P && P.invert) {
      const pcs = P.scaleOf(key, scale);
      const deg = (/** @type {number} */ n) => {
        let b = n;
        while (!pcs.includes(((b % 12) + 12) % 12)) --b;
        return Math.floor(b / 12) * pcs.length + pcs.indexOf(((b % 12) + 12) % 12);
      };
      const d0 = deg(anchor);
      out = src.map(x => cleanNote(x, from + x._t, diaStep(anchor, d0 - deg(x.n), key, scale), x._l, x.v));
    } else {
      out = src.map(x => cleanNote(x, from + x._t, 2 * anchor - x.n, x._l, x.v));
    }
  } else if (kind === 'retro') {
    out = src.map(x => {
      const t = Math.max(0, span - x._t - x._l);
      return cleanNote(x, from + t, x.n, Math.min(x._l, span - t), x.v);
    });
  } else if (kind === 'diminution') {
    const half = src.map(x => {
      const t = r2(x._t * 0.5), l = Math.max(0.25, r2(x._l * 0.5));
      return cleanNote(x, from + t, x.n, l, x.v);
    });
    const halfSpan = Math.max(0.5, r2(span * 0.5));
    if (opts.tile !== false && halfSpan < span - 0.1) {
      const tiled = [];
      for (let off = 0; off < span - 0.05; off += halfSpan) {
        for (const q of half) {
          const qt = startOf(q) - from + off;
          if (qt < span - 0.05) tiled.push(cleanNote(q, from + qt, q.n, Math.min(q.l, span - qt), q.v));
        }
      }
      out = tiled;
    } else {
      out = half;
      outSpan = Math.max(1, Math.ceil(halfSpan));
    }
  } else if (kind === 'augmentation') {
    outSpan = span * 2;
    out = src.map(x => cleanNote(x, from + x._t * 2, x.n, x._l * 2, x.v));
  } else if (kind === 'embellish') {
    // Process each voice separately so passing/neighbor tones shorten the preceding note first (E.oneAtATime-safe)
    const byVc = new Map();
    for (const x of src) {
      const vc = x.vc || 1;
      if (!byVc.has(vc)) byVc.set(vc, []);
      byVc.get(vc).push(x);
    }
    for (const list of byVc.values()) {
      for (let i = 0; i < list.length; ++i) {
        const x = list[i], t0 = x._t, l0 = x._l;
        const sameAt = list.filter((/** @type {any} */ q, /** @type {number} */ j) => j !== i && Math.abs(q._t - t0) < 0.125);
        // Only embellish non-chordal or top note of chord when duration >= 2 steps
        const isTop = !sameAt.length || x.n >= Math.max(...sameAt.map((/** @type {any} */ q) => q.n));
        if (!isTop || l0 < 2) {
          out.push(cleanNote(x, from + t0, x.n, l0, x.v));
          continue;
        }
        const next = list.find((/** @type {any} */ q, /** @type {number} */ j) => j > i && q._t > t0 + 0.125);
        const touchNext = next && next._t <= t0 + l0 + 0.5;
        const diff = next ? next.n - x.n : 0;
        if (touchNext && Math.abs(diff) >= 2 && Math.abs(diff) <= 9) {
          // Insert diatonic passing note(s) leading to `next`
          const dir = Math.sign(diff);
          const p1 = diaStep(x.n, dir, key, scale);
          const p2 = Math.abs(diff) >= 5 && l0 >= 3 ? diaStep(x.n, dir * 2, key, scale) : null;
          if (p2 != null && p2 !== next.n && p1 !== next.n) {
            const sub = r2(l0 / 3), lMain = r2(l0 - sub * 2);
            out.push(cleanNote(x, from + t0, x.n, lMain, x.v));
            out.push(cleanNote(extra(x), from + t0 + lMain, p1, sub, Math.max(40, (x.v ?? 100) - 8)));
            out.push(cleanNote(extra(x), from + t0 + lMain + sub, p2, r2(l0 - lMain - sub), Math.max(40, (x.v ?? 100) - 6)));
          } else if (p1 !== x.n && p1 !== next.n) {
            const sub = r2(Math.min(l0 * 0.5, Math.max(0.5, Math.floor(l0 * 0.5))));
            const lMain = r2(l0 - sub);
            out.push(cleanNote(x, from + t0, x.n, lMain, x.v));
            out.push(cleanNote(extra(x), from + t0 + lMain, p1, sub, Math.max(40, (x.v ?? 100) - 8)));
          } else {
            out.push(cleanNote(x, from + t0, x.n, l0, x.v));
          }
        } else if (l0 >= 3) {
          // Upper-neighbor ornament turn: main -> upper -> main
          const sub = r2(Math.min(1, l0 / 3));
          const lHead = r2(l0 - sub * 2);
          const nb = diaStep(x.n, 1, key, scale);
          out.push(cleanNote(x, from + t0, x.n, Math.max(0.5, lHead), x.v));
          out.push(cleanNote(extra(x), from + t0 + Math.max(0.5, lHead), nb, sub, Math.max(40, (x.v ?? 100) - 10)));
          out.push(cleanNote(extra(x), from + t0 + Math.max(0.5, lHead) + sub, x.n, Math.max(0.5, r2(l0 - Math.max(0.5, lHead) - sub)), Math.max(40, (x.v ?? 100) - 5)));
        } else {
          // Short neighbor subdivision: main -> upper neighbor
          const sub = r2(l0 * 0.5);
          out.push(cleanNote(x, from + t0, x.n, sub, x.v));
          out.push(cleanNote(extra(x), from + t0 + sub, diaStep(x.n, 1, key, scale), r2(l0 - sub), Math.max(40, (x.v ?? 100) - 10)));
        }
      }
    }
  } else if (kind === 'harmonize') {
    const intervals = Array.isArray(opts.intervals) ? opts.intervals : [opts.by ?? 2];
    const seen = new Set();
    for (const x of src) {
      const vc = x.vc || 1;
      const k0 = x._t + ':' + vc + ':' + x.n;
      if (!seen.has(k0)) { seen.add(k0); out.push(cleanNote(x, from + x._t, x.n, x._l, x.v)); }
      for (const iv of intervals) {
        const hn = diaStep(x.n, iv, key, scale);
        const kh = x._t + ':' + vc + ':' + hn;
        if (!seen.has(kh)) {
          seen.add(kh);
          out.push(cleanNote(extra(x), from + x._t, hn, x._l, Math.max(30, (x.v ?? 100) - 10)));
        }
      }
    }
  } else if (kind === 'arpeggiate' || kind === 'alberti') {
    // Group notes into onset slices; break chords or sustain spans into chordal pattern
    const slices = /** @type {{ t: number, l: number, notes: any[] }[]} */ ([]);
    for (const x of src) {
      const last = slices[slices.length - 1];
      if (last && Math.abs(last.t - x._t) < 0.125) last.notes.push(x);
      else slices.push({ t: x._t, l: x._l, notes: [x] });
    }
    const subUnit = Math.max(0.5, opts.unit || (beat >= 4 ? 2 : 1));
    for (let si = 0; si < slices.length; ++si) {
      const sl = slices[si], nextT = si + 1 < slices.length ? slices[si + 1].t : span;
      const blockDur = Math.max(sl.l, Math.min(span - sl.t, nextT - sl.t));
      const pitches = sl.notes.length >= 3
        ? [...new Set(sl.notes.map(q => q.n))].sort((a, b) => a - b)
        : sl.notes.length === 2
          ? [...new Set([sl.notes[0].n, sl.notes[1].n, diaStep(sl.notes[0].n, 4, key, scale)])].sort((a, b) => a - b)
          : triadFrom(sl.notes[0].n, key, scale);
      const low = pitches[0], mid = pitches[Math.floor(pitches.length / 2)], high = pitches[pitches.length - 1];
      const count = Math.max(1, Math.round(blockDur / subUnit));
      const stepDur = r2(blockDur / count);
      const ref = sl.notes[0];
      const pattern = kind === 'alberti'
        ? [low, high, mid, high]
        : opts.direction === 'down'
          ? pitches.slice().reverse()
          : opts.direction === 'updown' && pitches.length > 2
            ? [...pitches, ...pitches.slice(1, -1).reverse()]
            : pitches;
      for (let k = 0; k < count; ++k) {
        const pt = sl.t + k * stepDur;
        if (pt >= span - 0.05) break;
        const pn = pattern[k % pattern.length];
        const vel = clamp(Math.round((ref.v ?? 100) + (k % 4 === 0 ? 4 : -6)), 20, 127);
        out.push(cleanNote(k ? extra(ref) : ref, from + pt, pn, Math.min(stepDur, span - pt), vel));
      }
    }
  } else if (kind === 'simplify') {
    // Keep downbeats / beat-aligned notes / longest or highest anchor per beat window
    const bins = new Map();
    const grid = Math.max(1, opts.grid || beat);
    for (const x of src) {
      const bin = Math.floor((x._t + 0.05) / grid) + ':' + (x.vc || 1);
      if (!bins.has(bin)) bins.set(bin, []);
      bins.get(bin).push(x);
    }
    const kept = [];
    for (const grp of bins.values()) {
      const onBeat = grp.filter((/** @type {any} */ q) => Math.abs((q._t % grid)) < 0.25);
      const pool = onBeat.length ? onBeat : [grp.reduce((/** @type {any} */ a, /** @type {any} */ b) => (b._l > a._l ? b : a))];
      for (const q of pool) kept.push(q);
    }
    kept.sort((a, b) => a._t - b._t || a.n - b.n);
    for (let i = 0; i < kept.length; ++i) {
      const x = kept[i], nxt = kept.find((q, j) => j > i && (q.vc || 1) === (x.vc || 1) && q._t > x._t + 0.125);
      const nl = nxt ? Math.min(span - x._t, Math.max(x._l, nxt._t - x._t)) : Math.min(span - x._t, Math.max(x._l, grid));
      out.push(cleanNote(x, from + x._t, x.n, nl, x.v));
    }
  } else if (kind === 'shape') {
    const contour = opts.contour || 'cresc'; // 'cresc' | 'dim' | 'arch' | 'flat'
    const art = opts.articulation || ''; // 'staccato' | 'legato' | ''
    const v0 = opts.fromVel ?? (contour === 'dim' ? 108 : contour === 'cresc' ? 48 : 56);
    const v1 = opts.toVel ?? (contour === 'dim' ? 48 : contour === 'cresc' ? 112 : 112);
    out = src.map((x, idx) => {
      const f = src.length > 1 ? x._t / Math.max(0.25, span - 0.5) : 0.5;
      const u = clamp(contour === 'arch' ? (f < 0.5 ? f * 2 : (1 - f) * 2) : f, 0, 1);
      const v = contour === 'none' ? (x.v ?? 100) : Math.round(v0 + (v1 - v0) * u);
      const l = art === 'staccato' ? Math.max(0.25, r2(x._l * 0.5)) : art === 'legato' ? r2(x._l * 1.0) : x._l;
      const j = art === 'staccato' ? 3 : art === 'legato' ? 1 : x.j;
      const next = cleanNote(x, from + x._t, x.n, l, v);
      if (j != null) next.j = j;
      void idx;
      return next;
    });
  } else if (kind === 'ending') {
    // 2nd-ending cadence variation: resolve last bar/beat towards tonic (or apply subKind on tail)
    const tailAt = Math.max(0, span - beat * 2);
    const tonicPc = ((key % 12) + 12) % 12;
    const nearestTonic = (/** @type {number} */ n) => {
      let best = n, dist = 99;
      for (let m = Math.max(0, n - 7); m <= Math.min(127, n + 7); ++m) {
        if (((m % 12) + 12) % 12 === tonicPc && Math.abs(m - n) < dist) { dist = Math.abs(m - n); best = m; }
      }
      return best;
    };
    const subKind = opts.subKind && opts.subKind !== 'ending' ? opts.subKind : '';
    if (subKind) {
      const head = src.filter(x => x._t < tailAt).map(x => cleanNote(x, from + x._t, x.n, x._l, x.v));
      const tailSrc = src.filter(x => x._t >= tailAt);
      const tail = tailSrc.length ? apply(tailSrc.map(x => cleanNote(x, from + x._t, x.n, x._l, x.v)), { ...opts, kind: subKind, from: from + tailAt, span: span - tailAt }).notes : [];
      out = head.concat(tail);
    } else {
      const maxT = Math.max(...src.map(x => x._t));
      out = src.map(x => {
        const isFinal = Math.abs(x._t - maxT) < 0.25;
        const n = isFinal ? nearestTonic(x.n) : x._t >= tailAt ? diaStep(x.n, 1, key, scale) : x.n;
        const l = isFinal ? Math.max(x._l, Math.min(beat * 2, span - x._t)) : x._l;
        return cleanNote(x, from + x._t, n, l, x.v);
      });
    }
  } else {
    out = src.map(x => cleanNote(x, from + x._t, x.n, x._l, x.v));
  }

  return { notes: collisionSafe(out), span: outSpan, kind: meta.id, label: meta.label };
}

/** Convenience wrapper returning transformed note array directly.
 * @param {any[]} notes @param {any} [opts] */
function vary(notes, opts = {}) {
  return apply(notes, opts).notes;
}

const api = {
  KINDS,
  list: () => KINDS.map(k => ({ ...k })),
  apply,
  vary,
  collisionSafe,
  packTime,
};
root.S88PhraseVary = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
