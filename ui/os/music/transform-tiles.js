// STELLATE 88: PURE TRANSFORMATION TILES (docs/TRANSFORMS.md; ui/os/music/transform-tiles.js).
// One pure function per musical transformation: notes in, notes out. No DOM, no clock, deterministic seed.
// Reuses S88Phrase, S88Counterpoint, S88Harmony, S88Rhythm, S88Chords, S88Automata.
// Defines window.S88TransformTiles (and module.exports in Node).
(function (root) {
'use strict';
/** @typedef {{ s: number, n: number, l: number, v?: number, o?: number, vc?: number, sp?: number, j?: number, a?: number, g?: number, r?: number, p?: number, track?: number, [k: string]: any }} TNote */
/** @typedef {{ key: string, type: 'int'|'num'|'choice'|'bool'|'str', min?: number, max?: number, step?: number, unit?: string, choices?: (string|number)[], def: any }} TParam */
/** @typedef {{ key: number, scale: string, chords: any[], barSteps: number, beatSteps: number, bars: number, drums: boolean, seed: number, against: TNote[], secondary: TNote[], library: Record<string, any>, depth: number, runProgram?: (prog: any, notes: TNote[], ctx: TCtx) => { notes: TNote[] } }} TCtx */
/** @typedef {{ id: string, family: 'pitch'|'time'|'shape'|'voices'|'choice'|'flow', icon: string, color: string, in: string, out: string, params: TParam[], run: (notes: TNote[], params: Record<string, any>, ctx: TCtx) => TNote[] }} TTile */

const P = root.S88Phrase || (typeof require === 'function' ? /** @type {any} */ (require)('./phrase.js') : null);
const CP = root.S88Counterpoint || (typeof require === 'function' ? /** @type {any} */ (require)('./counterpoint.js') : null);
const HA = root.S88Harmony || (typeof require === 'function' ? /** @type {any} */ (require)('./harmony.js') : null);
const RH = root.S88Rhythm || (typeof require === 'function' ? /** @type {any} */ (require)('./rhythm.js') : null);
const AU = root.S88Automata || (typeof require === 'function' ? /** @type {any} */ (require)('./automata.js') : null);

/** Family palette (each >= 4.5:1 against white surface; never used as the only cue). */
const FAMILIES = /** @type {Record<string, { id: string, color: string, order: number }>} */ ({
  pitch: { id: 'pitch', color: '#1D5BFF', order: 0 },
  time: { id: 'time', color: '#C85A00', order: 1 },
  shape: { id: 'shape', color: '#00758F', order: 2 },
  voices: { id: 'voices', color: '#7B2CBF', order: 3 },
  choice: { id: 'choice', color: '#157A43', order: 4 },
  flow: { id: 'flow', color: '#3D454D', order: 5 },
});

/** Standard SATB vocal ranges (MIDI), matching S88Harmony.RANGE (Bass, Tenor, Alto, Soprano). */
const VOICE_RANGES = /** @type {Record<string, [number, number]>} */ ({
  soprano: [60, 79],
  alto: [55, 74],
  tenor: [48, 67],
  bass: [40, 62],
});
const VOICE_NAMES = ['', 'soprano', 'alto', 'tenor', 'bass'];

/** Flat keys by pitch class (F=5, Bb=10, Eb=3, Ab=8, Db=1, Gb=6); sharp keys otherwise. */
const FLAT_MAJOR_KEYS = new Set([1, 3, 5, 6, 8, 10]);
const FLAT_MINOR_KEYS = new Set([0, 2, 3, 5, 7, 8, 10]);

const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const pc = (/** @type {number} */ n) => ((Math.round(n) % 12) + 12) % 12;
const r2 = (/** @type {number} */ x) => Math.round(x * 100) / 100;
const startOf = (/** @type {TNote} */ x) => (x.s || 0) + (x.o || 0) / 100;
const minorish = (/** @type {string} */ s) => /MINOR|AEOLIAN|DORIAN|PHRYGIAN/i.test(String(s || ''));

/** Deterministic Mulberry32 PRNG. */
function rng(/** @type {number} */ seed) {
  let a = (seed | 0) ^ 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Convert continuous step time to integer `s` + hundredth-step offset `o`. */
function packTime(/** @type {number} */ t, /** @type {TNote} */ base) {
  const at = Math.max(0, t);
  let s = Math.floor(at + 1e-6);
  let o = Math.round((at - s) * 100);
  if (o >= 100) { s += 1; o = 0; }
  if (o < 0) o = 0;
  const out = /** @type {TNote} */ ({ ...base, s });
  if (o) out.o = o; else delete out.o;
  return out;
}

/** Normalize a note copy with clean timing and clamped MIDI / velocity. */
function makeNote(/** @type {TNote} */ base, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ l, /** @type {number} */ v) {
  const out = packTime(t, base);
  out.n = clamp(Math.round(n), 0, 127);
  out.l = clamp(r2(l), 0.125, 256);
  out.v = clamp(Math.round(v ?? base.v ?? 96), 1, 127);
  if (base.vc != null) out.vc = clamp(Math.round(base.vc), 1, 4);
  return out;
}

/** Clone a note list safely. */
function cloneNotes(/** @type {TNote[]} */ ns) {
  return (ns || []).map(x => ({ ...x }));
}

/** Sort notes canonically by start time, voice, pitch. */
function sortNotes(/** @type {TNote[]} */ ns) {
  return ns.slice().sort((a, b) => startOf(a) - startOf(b) || (a.vc || 1) - (b.vc || 1) || a.n - b.n);
}

/** Collision-safe note deduplication per (voice, pitch) without dropping distinct voices. */
function cleanVoiceNotes(/** @type {TNote[]} */ notes) {
  /** @type {Map<string, TNote[]>} */
  const groups = new Map();
  for (const x of notes) {
    const key = (x.vc || 1) + ':' + x.n;
    if (!groups.has(key)) groups.set(key, []);
    /** @type {TNote[]} */ (groups.get(key)).push({ ...x });
  }
  /** @type {TNote[]} */
  const out = [];
  for (const list of groups.values()) {
    list.sort((a, b) => startOf(a) - startOf(b) || (b.l || 1) - (a.l || 1));
    /** @type {TNote[]} */
    const kept = [];
    for (const x of list) {
      const prev = kept[kept.length - 1];
      if (!prev) { kept.push(x); continue; }
      const t0 = startOf(prev), t1 = startOf(x), dt = t1 - t0;
      if (dt < 0.08) {
        if ((x.l || 1) > (prev.l || 1)) kept[kept.length - 1] = x;
        continue;
      }
      if (t0 + (prev.l || 1) > t1 - 0.005) prev.l = clamp(r2(dt), 0.125, 256);
      kept.push(x);
    }
    out.push(...kept);
  }
  return sortNotes(out);
}

/** Scale pitch classes in [0..11] ascending from key. */
function scalePcs(/** @type {TCtx} */ ctx) {
  if (P && P.scaleOf) return /** @type {number[]} */ (P.scaleOf(ctx.key || 0, ctx.scale || 'MAJOR'));
  const st = minorish(ctx.scale) ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  return st.map(i => pc((ctx.key || 0) + i));
}

/** Scale step index (continuous integer across octaves) and chromatic offset from scale tone. */
function toScalePos(/** @type {number} */ midi, /** @type {TCtx} */ ctx) {
  const pcs = scalePcs(ctx), N = pcs.length;
  const k = pc(ctx.key || 0);
  const rel = midi - k;
  const oct = Math.floor(rel / 12);
  const rem = ((rel % 12) + 12) % 12;
  const steps = pcs.map(p => pc(p - k)).sort((a, b) => a - b);
  let bestDeg = 0, bestDiff = 99;
  for (let i = 0; i < N; ++i) {
    const d = rem - steps[i];
    if (Math.abs(d) < Math.abs(bestDiff)) { bestDeg = i; bestDiff = d; }
  }
  return { deg: oct * N + bestDeg, acc: bestDiff, steps, N, k };
}

/** Convert scale degree + accidental back to MIDI pitch. */
function fromScalePos(/** @type {number} */ deg, /** @type {number} */ acc, /** @type {TCtx} */ ctx) {
  const pcs = scalePcs(ctx), N = pcs.length, k = pc(ctx.key || 0);
  const steps = pcs.map(p => pc(p - k)).sort((a, b) => a - b);
  const oct = Math.floor(deg / N);
  const idx = ((deg % N) + N) % N;
  return clamp(k + oct * 12 + steps[idx] + (acc || 0), 0, 127);
}

/** Shift a MIDI note by `by` diatonic scale steps, preserving chromatic alteration. */
function stepBy(/** @type {number} */ n, /** @type {number} */ by, /** @type {TCtx} */ ctx) {
  const pos = toScalePos(n, ctx);
  return fromScalePos(pos.deg + Math.round(by), pos.acc, ctx);
}

/** Spell accidental `sp` (-1 flat, 0 natural/key-default, 1 sharp) according to key and harmonic context. */
function spellFor(/** @type {number} */ n, /** @type {TCtx} */ ctx, /** @type {boolean} */ dominantContext) {
  const k = pc((ctx.key || 0) + (dominantContext ? 7 : 0));
  const isMin = minorish(ctx.scale);
  const p = pc(n);
  const pcs = scalePcs({ ...ctx, key: k });
  const useFlats = isMin ? FLAT_MINOR_KEYS.has(k) : FLAT_MAJOR_KEYS.has(k);
  const BLACK = new Set([1, 3, 6, 8, 10]);
  if (!BLACK.has(p)) return 0;
  // Raised leading tone in minor (e.g. G# in A minor, C# in D minor) is always spelled sharp
  if (isMin && p === pc(k + 11)) return 1;
  if (pcs.includes(p)) return useFlats ? -1 : 1;
  return useFlats ? -1 : 1;
}

/** Active chord pitch classes at a step, falling back to tonic triad. */
function chordPcsAt(/** @type {number} */ step, /** @type {TCtx} */ ctx) {
  const beat = ctx.beatSteps || 4;
  if (Array.isArray(ctx.chords) && ctx.chords.length) {
    let at = 0;
    const total = ctx.chords.reduce((a, c) => a + (c.beats || 4) * beat, 0) || (ctx.barSteps || 16);
    const wrapped = total > 0 ? ((step % total) + total) % total : 0;
    for (const ch of ctx.chords) {
      const len = (ch.beats || 4) * beat;
      if (wrapped >= at && wrapped < at + len) {
        const rootPc = ch.root != null ? pc(ch.root) : pc((ctx.key || 0) + (scalePcs(ctx)[ch.deg || 0] || 0));
        const q = String(ch.q || 'MAJ').toUpperCase();
        const ivs = q.includes('DIM') ? [0, 3, 6] : q.includes('AUG') ? [0, 4, 8] : q.includes('MIN') || q === 'M' || q === 'M7' ? [0, 3, 7] : [0, 4, 7];
        return ivs.map(i => pc(rootPc + i));
      }
      at += len;
    }
  }
  const pcs = scalePcs(ctx);
  return [pcs[0], pcs[2 % pcs.length], pcs[4 % pcs.length]];
}

/** Nearest MIDI pitch whose pitch class is in `allowed`. */
function nearestIn(/** @type {number} */ n, /** @type {number[]} */ allowed) {
  let best = n, dist = 99;
  for (let d = 0; d <= 6; ++d) {
    if (d === 0 && allowed.includes(pc(n))) return n;
    if (n + d <= 127 && allowed.includes(pc(n + d)) && d < dist) { dist = d; best = n + d; }
    if (n - d >= 0 && allowed.includes(pc(n - d)) && d <= dist) { dist = d; best = n - d; }
  }
  return best;
}

/** Compute phrase start and bar-aligned span for a note list. */
function spanOf(/** @type {TNote[]} */ ns, /** @type {TCtx} */ ctx) {
  if (!ns.length) return { from: 0, to: ctx.barSteps || 16, span: ctx.barSteps || 16 };
  const bar = ctx.barSteps || 16;
  const minS = Math.min(...ns.map(startOf));
  const maxE = Math.max(...ns.map(x => startOf(x) + (x.l || 1)));
  const from = Math.floor(minS / bar) * bar;
  const to = Math.max(from + bar, Math.ceil(maxE / bar) * bar);
  return { from, to, span: to - from };
}

/** Fit a line into `[lo, hi]` by whole-octave shift first, then gentle octave-folding of outliers. */
function fitRange(/** @type {TNote[]} */ ns, /** @type {number} */ lo, /** @type {number} */ hi) {
  if (!ns.length) return [];
  const avg = ns.reduce((a, x) => a + x.n, 0) / ns.length;
  const mid = (lo + hi) / 2;
  const octShift = Math.round((mid - avg) / 12) * 12;
  return ns.map(x => {
    let n = x.n + octShift;
    while (n < lo) n += 12;
    while (n > hi) n -= 12;
    if (n < lo) n = lo;
    if (n > hi) n = hi;
    return { ...x, n };
  });
}

// ========================================================================= Counterpoint & voice-leading engine

/** Interval consonance class: 'perfect' (0, 7), 'imperfect' (3, 4, 8, 9), 'dissonant' (1, 2, 5, 6, 10, 11). */
function ivKind(/** @type {number} */ iv) {
  const c = pc(Math.abs(iv));
  if (c === 0 || c === 7) return 'perfect';
  if (c === 3 || c === 4 || c === 8 || c === 9) return 'imperfect';
  return 'dissonant';
}

/** Check all pairs of voices for parallel 5ths/8ves, unprepared strong-beat dissonance, crossing, and SATB range.
 * @param {TNote[]} notes @param {TCtx} ctx */
function checkVoices(notes, ctx) {
  /** @type {Map<number, TNote[]>} */
  const byVoice = new Map();
  for (const x of sortNotes(notes || [])) {
    const v = clamp(Math.round(x.vc || 1), 1, 4);
    if (!byVoice.has(v)) byVoice.set(v, []);
    /** @type {TNote[]} */ (byVoice.get(v)).push(x);
  }
  const vIds = [...byVoice.keys()].sort((a, b) => a - b); // 1=Soprano (highest) .. 4=Bass (lowest)
  /** @type {{ step: number, rule: string, voices: number[], text: string }[]} */
  const issues = [];
  const seen = new Set();
  const addIssue = (/** @type {number} */ step, /** @type {string} */ rule, /** @type {number[]} */ voices, /** @type {string} */ text) => {
    const k = Math.round(step * 4) + ':' + rule + ':' + voices.join(',');
    if (seen.has(k)) return;
    seen.add(k);
    issues.push({ step: r2(step), rule, voices, text });
  };

  // 1. SATB range check per voice
  for (const v of vIds) {
    const range = VOICE_RANGES[VOICE_NAMES[v]];
    if (!range) continue;
    for (const x of /** @type {TNote[]} */ (byVoice.get(v))) {
      if (x.n < range[0] || x.n > range[1]) {
        addIssue(startOf(x), 'range', [v], 'Voice ' + v + ' (' + VOICE_NAMES[v] + ') out of range at step ' + x.s);
      }
    }
  }

  if (vIds.length < 2) {
    return { ok: issues.length === 0, issues, stats: { voices: vIds.length, parallel: 0, dissonance: 0, crossing: 0, range: issues.length } };
  }

  const times = [...new Set((notes || []).map(x => r2(startOf(x))))].sort((a, b) => a - b);
  const soundingAt = (/** @type {number} */ v, /** @type {number} */ t) => {
    const list = /** @type {TNote[]} */ (byVoice.get(v)) || [];
    for (let i = list.length - 1; i >= 0; --i) {
      const x = list[i], s0 = startOf(x);
      if (t >= s0 - 1e-4 && t < s0 + (x.l || 1) - 1e-4) return x;
    }
    return null;
  };

  const beat = ctx.beatSteps || 4;
  // 2. Pairwise checks across all sounding times
  for (let ai = 0; ai < vIds.length; ++ai) {
    for (let bi = ai + 1; bi < vIds.length; ++bi) {
      const hiV = vIds[ai], loV = vIds[bi]; // hiV has lower number => higher voice (1=S, 2=A, 3=T, 4=B)
      /** @type {{ t: number, a: TNote, b: TNote } | null} */
      let prev = null;
      for (const t of times) {
        const a = soundingAt(hiV, t), b = soundingAt(loV, t);
        if (!a || !b) { prev = null; continue; }
        // Voice crossing: higher voice drops below lower voice
        if (a.n < b.n) {
          addIssue(t, 'crossing', [hiV, loV], 'Voice ' + hiV + ' crosses below voice ' + loV + ' at step ' + t);
        }
        // Strong-beat unprepared dissonance (neither voice held from earlier as a suspension)
        const onBeat = Math.abs(t % beat) < 0.05;
        const iv = a.n - b.n;
        const k = ivKind(iv);
        const aFresh = Math.abs(startOf(a) - t) < 0.05;
        const bFresh = Math.abs(startOf(b) - t) < 0.05;
        if (onBeat && k === 'dissonant' && aFresh && bFresh) {
          // A fourth between upper voices (not involving the lowest sounding voice) is consonant in 3+ voice counterpoint
          const lowestSounding = Math.min(...vIds.map(v => soundingAt(v, t)?.n ?? 999));
          const isUpperFourth = pc(Math.abs(iv)) === 5 && b.n > lowestSounding;
          if (!isUpperFourth) {
            addIssue(t, 'dissonance', [hiV, loV], 'Unprepared dissonance between voices ' + hiV + ' and ' + loV + ' at step ' + t);
          }
        }
        // Parallel 5ths, 8ves, unisons (both voices move to a new pitch)
        if (prev && (prev.a.n !== a.n && prev.b.n !== b.n)) {
          const iv1 = prev.a.n - prev.b.n;
          const iv2 = a.n - b.n;
          const p1 = pc(Math.abs(iv1)), p2 = pc(Math.abs(iv2));
          if ((p2 === 0 || p2 === 7) && p1 === p2) {
            const label = p2 === 7 ? 'Parallel fifths' : 'Parallel octaves';
            addIssue(t, 'parallel', [hiV, loV], label + ' between voices ' + hiV + ' and ' + loV + ' at step ' + t);
          }
        }
        prev = { t, a, b };
      }
    }
  }

  const count = (/** @type {string} */ r) => issues.filter(x => x.rule === r).length;
  return {
    ok: issues.length === 0,
    issues,
    stats: {
      voices: vIds.length,
      parallel: count('parallel'),
      dissonance: count('dissonance'),
      crossing: count('crossing'),
      range: count('range'),
    },
  };
}

/** Generate a rules-checked counterpoint / countersubject line against `against` voices.
 * Avoids parallel 5ths/8ves, unprepared strong-beat dissonances, voice crossings, and out-of-range pitches. */
function generateCounterpoint(/** @type {TNote[]} */ ownNotes, /** @type {TNote[]} */ againstNotes, /** @type {Record<string, any>} */ params, /** @type {TCtx} */ ctx) {
  const beat = ctx.beatSteps || 4;
  const bar = ctx.barSteps || 16;
  const style = String(params.style || 'countersubject');
  const ownVc = clamp(Math.round(params.voice || (ownNotes[0]?.vc ?? 1)), 1, 4);
  const rangeKey = params.range && params.range !== 'auto' ? String(params.range) : VOICE_NAMES[ownVc];
  const [rLo, rHi] = VOICE_RANGES[rangeKey] || [48, 79];

  // Determine the time window to fill with counterpoint
  const ownEnd = ownNotes.length ? Math.max(...ownNotes.map(x => startOf(x) + (x.l || 1))) : 0;
  const againstStart = againstNotes.length ? Math.min(...againstNotes.map(startOf)) : 0;
  const againstEnd = againstNotes.length ? Math.max(...againstNotes.map(x => startOf(x) + (x.l || 1))) : ownEnd + bar * 2;

  let winFrom = style === 'countersubject' || style === 'free' ? Math.max(ownEnd, againstStart) : againstStart;
  let winTo = params.span > 0 ? winFrom + params.span : Math.max(againstEnd, winFrom + bar * 2);
  if (winTo <= winFrom) {
    winFrom = ownEnd;
    winTo = ownEnd + bar * 2;
  }

  // Group other voices by vc
  /** @type {Map<number, TNote[]>} */
  const otherVoices = new Map();
  for (const x of againstNotes || []) {
    const v = clamp(Math.round(x.vc || 1), 1, 4);
    if (v === ownVc) continue;
    if (!otherVoices.has(v)) otherVoices.set(v, []);
    /** @type {TNote[]} */ (otherVoices.get(v)).push(x);
  }
  const otherAt = (/** @type {number} */ t) => {
    /** @type {{ vc: number, note: TNote }[]} */
    const out = [];
    for (const [v, list] of otherVoices.entries()) {
      for (let i = list.length - 1; i >= 0; --i) {
        const x = list[i], s0 = startOf(x);
        if (t >= s0 - 1e-4 && t < s0 + (x.l || 1) - 1e-4) { out.push({ vc: v, note: x }); break; }
      }
    }
    return out;
  };

  // Build complementary rhythmic grid over [winFrom, winTo)
  /** @type {{ t: number, l: number }[]} */
  const slots = [];
  const stepUnit = style === 'first' ? beat : style === 'second' ? beat / 2 : style === 'fourth' ? beat : beat / 2;
  let cur = winFrom;
  let idx = 0;
  while (cur < winTo - 1e-4) {
    const rem = winTo - cur;
    const active = otherAt(cur);
    const otherMovingFast = active.some(a => (a.note.l || beat) <= beat / 2);
    let dur = stepUnit;
    if (style === 'countersubject' || style === 'free') {
      // Rhythmic complementarity: move in quarters/eighths when subject holds, hold half/quarter when subject runs
      const posInBar = Math.round(cur) % bar;
      if (rem <= beat) dur = rem;
      else if (otherMovingFast) dur = Math.min(rem, beat);
      else if (posInBar === 0 || posInBar === beat * 2) dur = Math.min(rem, (idx % 3 === 0 ? beat : beat / 2));
      else dur = Math.min(rem, beat / 2);
    } else if (style === 'fourth') {
      dur = Math.min(rem, beat);
    } else {
      dur = Math.min(rem, stepUnit);
    }
    slots.push({ t: cur, l: r2(dur) });
    cur = r2(cur + dur);
    idx++;
  }

  // Allowed scale pitches inside [rLo, rHi] (plus raised leading tone in minor near cadence)
  const pcs = scalePcs(ctx);
  const ltPc = pc((ctx.key || 0) + 11);
  const isMin = minorish(ctx.scale);
  /** @type {number[]} */
  const pool = [];
  for (let m = rLo; m <= rHi; ++m) {
    if (pcs.includes(pc(m))) pool.push(m);
  }
  if (!pool.length) pool.push(Math.round((rLo + rHi) / 2));

  // Starting anchor from last note of ownNotes
  const lastOwn = ownNotes.length ? ownNotes[ownNotes.length - 1] : null;
  let prevPitch = lastOwn ? clamp(lastOwn.n, rLo, rHi) : pool[Math.floor(pool.length / 2)];

  const rand = rng((ctx.seed || 1) + ownVc * 97);
  /** @type {TNote[]} */
  const generated = [];

  /** All event times of other voices strictly inside (t0, t1). */
  const otherEventsIn = (/** @type {number} */ t0, /** @type {number} */ t1) => {
    /** @type {number[]} */
    const ts = [];
    for (const list of otherVoices.values()) {
      for (const x of list) {
        const s0 = startOf(x);
        if (s0 > t0 + 0.01 && s0 < t1 - 0.01) ts.push(s0);
      }
    }
    return [...new Set(ts)].sort((a, b) => a - b);
  };

  /** Score a candidate pitch `n` at slot index `si` given `pPitch` (sounding just before `slot.t`). Returns -1e9 if illegal. */
  const scorePitch = (/** @type {number} */ n, /** @type {number} */ si, /** @type {number} */ pPitch) => {
    const slot = slots[si];
    const t = slot.t;
    const onBeat = Math.abs(t % beat) < 0.05;
    const othersNow = otherAt(t);
    const othersBefore = t > 0 ? otherAt(t - 0.02) : [];
    const midTimes = otherEventsIn(t, t + slot.l);

    // Hard rule 1: range
    if (n < rLo || n > rHi) return -1e9;

    let score = 0;

    // Hard rule 2: no voice crossing at onset or at any mid-slot attack of another voice
    for (const o of othersNow) {
      if (ownVc < o.vc && n < o.note.n) return -1e9;
      if (ownVc > o.vc && n > o.note.n) return -1e9;
    }
    for (const mt of midTimes) {
      for (const o of otherAt(mt)) {
        if (ownVc < o.vc && n < o.note.n) return -1e9;
        if (ownVc > o.vc && n > o.note.n) return -1e9;
      }
    }

    // Hard rule 3: consonance & parallel 5ths/8ves against EVERY sounding voice
    const lowestNow = othersNow.length ? Math.min(n, ...othersNow.map(o => o.note.n)) : n;
    for (const o of othersNow) {
      const iv = Math.abs(n - o.note.n);
      const k = ivKind(iv);
      const isUpperFourth = pc(iv) === 5 && Math.min(n, o.note.n) > lowestNow;
      if (onBeat && k === 'dissonant' && !isUpperFourth) return -1e9;
      if (!onBeat && k === 'dissonant') {
        if (Math.abs(n - pPitch) > 2 || n === pPitch) return -1e9;
        score -= 4;
      }
      if (k === 'imperfect') score += 14;
      else if (k === 'perfect') score += (iv === 0 ? -8 : 4);

      // Check parallel 5ths / 8ves against what sounded immediately before `t`
      const po = othersBefore.find(q => q.vc === o.vc);
      if (po && po.note.n !== o.note.n && pPitch !== n) {
        const p1 = pc(Math.abs(pPitch - po.note.n));
        const p2 = pc(Math.abs(n - o.note.n));
        if ((p2 === 0 || p2 === 7) && p1 === p2) return -1e9;
        const dOwn = Math.sign(n - pPitch), dOth = Math.sign(o.note.n - po.note.n);
        if (dOwn !== 0 && dOwn === -dOth) score += 10;
        else if (dOwn === dOth && k === 'perfect' && Math.abs(n - pPitch) > 2) score -= 18;
      }
      if (Math.abs(o.vc - ownVc) === 1 && iv > (ownVc === 4 || o.vc === 4 ? 19 : 14)) score -= 6;
    }

    // Soft check: avoid harsh dissonance when another voice enters on a beat while we hold
    for (const mt of midTimes) {
      if (Math.abs(mt % beat) < 0.05) {
        const mOthers = otherAt(mt);
        const lowM = Math.min(n, ...mOthers.map(q => q.note.n));
        for (const o of mOthers) {
          if (Math.abs(startOf(o.note) - mt) < 0.05) {
            const iv = Math.abs(n - o.note.n);
            if (ivKind(iv) === 'dissonant' && !(pc(iv) === 5 && Math.min(n, o.note.n) > lowM)) {
              score -= 12;
            }
          }
        }
      }
    }

    // Melodic quality: prefer smooth stepwise motion, penalize static repeats & awkward leaps
    const stepDist = Math.abs(n - pPitch);
    if (stepDist === 0) score -= 16;
    else if (stepDist <= 2) score += 14;
    else if (stepDist <= 4) score += 7;
    else if (stepDist === 6) return -1e9;
    else if (stepDist <= 7) score += 2;
    else if (stepDist > 9) score -= 24;

    const cPcs = chordPcsAt(t, ctx);
    if (onBeat && cPcs.includes(pc(n))) score += 6;
    if (si === slots.length - 1 && (pc(n) === pc(ctx.key || 0) || pc(n) === pc((ctx.key || 0) + 7))) score += 10;

    const center = (rLo + rHi) / 2;
    score -= Math.abs(n - center) * 0.25;
    score += (rand() - 0.5) * 0.5;
    return score;
  };

  for (let si = 0; si < slots.length; ++si) {
    const slot = slots[si];
    const cands = pool.slice();
    if (isMin && si === slots.length - 2) {
      for (let m = rLo; m <= rHi; ++m) if (pc(m) === ltPc && !cands.includes(m)) cands.push(m);
    }

    let bestPitch = -1, bestTotal = -1e12;
    const othersNow = otherAt(slot.t);
    for (const cand of cands) {
      const s0 = scorePitch(cand, si, prevPitch);
      if (s0 <= -1e8) continue;
      let total = s0;
      if (si + 1 < slots.length) {
        let bestNext = -1e9;
        for (const nxt of cands) {
          const isDiss = othersNow.some(o => ivKind(Math.abs(cand - o.note.n)) === 'dissonant');
          if (isDiss && (Math.abs(nxt - cand) < 1 || Math.abs(nxt - cand) > 2)) continue;
          const s1 = scorePitch(nxt, si + 1, cand);
          if (s1 > bestNext) bestNext = s1;
        }
        if (bestNext <= -1e8) continue;
        total += bestNext * 0.45;
      }
      if (total > bestTotal) { bestTotal = total; bestPitch = cand; }
    }

    if (bestPitch < 0) {
      // Fallback: avoid crossing, strong-beat dissonance, and parallels first, then minimize leap
      let fb = prevPitch, fbScore = -1e12;
      const othersBefore = slot.t > 0 ? otherAt(slot.t - 0.02) : [];
      const onBeatFb = Math.abs(slot.t % beat) < 0.05;
      for (const cand of cands) {
        const cross = othersNow.some(o => (ownVc < o.vc && cand < o.note.n) || (ownVc > o.vc && cand > o.note.n));
        const lowFb = othersNow.length ? Math.min(cand, ...othersNow.map(o => o.note.n)) : cand;
        const diss = onBeatFb && othersNow.some(o => {
          const iv = Math.abs(cand - o.note.n);
          return ivKind(iv) === 'dissonant' && !(pc(iv) === 5 && Math.min(cand, o.note.n) > lowFb);
        });
        const par = othersNow.some(o => {
          const po = othersBefore.find(q => q.vc === o.vc);
          if (!po || po.note.n === o.note.n || prevPitch === cand) return false;
          const p1 = pc(Math.abs(prevPitch - po.note.n)), p2 = pc(Math.abs(cand - o.note.n));
          return (p2 === 0 || p2 === 7) && p1 === p2;
        });
        const sc = (cross ? -100000 : 0) + (diss ? -20000 : 0) + (par ? -10000 : 0) - Math.abs(cand - prevPitch);
        if (sc > fbScore) { fbScore = sc; fb = cand; }
      }
      bestPitch = fb;
    }

    const sp = spellFor(bestPitch, ctx, false);
    const note = /** @type {TNote} */ ({
      s: Math.floor(slot.t + 1e-6),
      n: bestPitch,
      l: slot.l,
      v: clamp(Math.round((lastOwn?.v ?? 92) - 4), 50, 115),
      vc: ownVc,
    });
    if (sp) note.sp = sp;
    if (lastOwn?.track != null) note.track = lastOwn.track;
    const packed = packTime(slot.t, note);
    generated.push(packed);
    prevPitch = bestPitch;
  }

  // Countersubject / free modes append continuation after the voice's subject/answer; species replaces
  if (style === 'countersubject' || style === 'free') {
    return cleanVoiceNotes(cloneNotes(ownNotes).concat(generated));
  }
  return cleanVoiceNotes(generated);
}

// ========================================================================= Tile definitions (46 tiles, 6 families)

/** @type {TTile[]} */
const LIST = [
  // ============================================================== PITCH
  {
    id: 'transpose', family: 'pitch', icon: 'tx:transpose', color: FAMILIES.pitch.color, in: 'notes', out: 'notes',
    params: [
      { key: 'mode', type: 'choice', choices: ['step', 'semitone'], def: 'step' },
      { key: 'amount', type: 'int', min: -24, max: 24, step: 1, def: 2 },
    ],
    run(notes, p, ctx) {
      if (ctx.drums) return cloneNotes(notes);
      const amt = Math.round(p.amount || 0);
      if (!amt) return cloneNotes(notes);
      return notes.map(x => {
        const nn = p.mode === 'semitone' ? clamp(x.n + amt, 0, 127) : stepBy(x.n, amt, ctx);
        const sp = spellFor(nn, ctx, false);
        const out = { ...x, n: nn };
        if (sp) out.sp = sp; else delete out.sp;
        return out;
      });
    },
  },
  {
    id: 'invert', family: 'pitch', icon: 'tx:invert', color: FAMILIES.pitch.color, in: 'notes', out: 'notes',
    params: [
      { key: 'mode', type: 'choice', choices: ['diatonic', 'chromatic'], def: 'diatonic' },
      { key: 'axis', type: 'choice', choices: ['first', 'middle', 'root', 'note'], def: 'first' },
      { key: 'note', type: 'int', min: 24, max: 96, step: 1, def: 60 },
    ],
    run(notes, p, ctx) {
      if (!notes.length || ctx.drums) return cloneNotes(notes);
      const sorted = sortNotes(notes);
      let anchor = sorted[0].n;
      if (p.axis === 'middle') {
        const lo = Math.min(...sorted.map(x => x.n)), hi = Math.max(...sorted.map(x => x.n));
        anchor = Math.round((lo + hi) / 2);
      } else if (p.axis === 'root') {
        const oct = Math.floor(sorted[0].n / 12);
        anchor = oct * 12 + pc(ctx.key || 0);
      } else if (p.axis === 'note') {
        anchor = clamp(Math.round(p.note ?? 60), 0, 127);
      }
      if (p.mode === 'chromatic') {
        return notes.map(x => ({ ...x, n: clamp(2 * anchor - x.n, 0, 127) }));
      }
      const aPos = toScalePos(anchor, ctx);
      return notes.map(x => {
        const pos = toScalePos(x.n, ctx);
        const nn = fromScalePos(2 * aPos.deg - pos.deg, -pos.acc, ctx);
        return { ...x, n: nn };
      });
    },
  },
  {
    id: 'mirror', family: 'pitch', icon: 'tx:mirror', color: FAMILIES.pitch.color, in: 'notes', out: 'notes',
    params: [
      { key: 'axis', type: 'choice', choices: ['tonic', 'dominant', 'middle'], def: 'tonic' },
    ],
    run(notes, p, ctx) {
      if (!notes.length || ctx.drums) return cloneNotes(notes);
      const sorted = sortNotes(notes);
      const oct = Math.floor(sorted[0].n / 12);
      const pcs = scalePcs(ctx);
      let axisDeg = oct * pcs.length;
      if (p.axis === 'dominant') axisDeg = oct * pcs.length + Math.min(4, pcs.length - 1);
      else if (p.axis === 'middle') {
        const dLo = Math.min(...sorted.map(x => toScalePos(x.n, ctx).deg));
        const dHi = Math.max(...sorted.map(x => toScalePos(x.n, ctx).deg));
        axisDeg = Math.round((dLo + dHi) / 2);
      }
      return notes.map(x => {
        const pos = toScalePos(x.n, ctx);
        return { ...x, n: fromScalePos(2 * axisDeg - pos.deg, -pos.acc, ctx) };
      });
    },
  },
  {
    id: 'octave', family: 'pitch', icon: 'tx:octave', color: FAMILIES.pitch.color, in: 'notes', out: 'notes',
    params: [
      { key: 'shift', type: 'int', min: -3, max: 3, step: 1, def: 1 },
      { key: 'double', type: 'bool', def: 0 },
    ],
    run(notes, p, ctx) {
      if (ctx.drums) return cloneNotes(notes);
      const sh = Math.round(p.shift ?? 1) * 12;
      const moved = notes.map(x => ({ ...x, n: clamp(x.n + sh, 0, 127) }));
      if (!p.double) return moved;
      return cleanVoiceNotes(cloneNotes(notes).concat(moved.map(x => ({ ...x, v: clamp(Math.round((x.v ?? 96) * 0.85), 1, 127) }))));
    },
  },
  {
    id: 'fold', family: 'pitch', icon: 'tx:fold', color: FAMILIES.pitch.color, in: 'notes', out: 'notes',
    params: [
      { key: 'low', type: 'int', min: 24, max: 96, step: 1, def: 48 },
      { key: 'high', type: 'int', min: 36, max: 108, step: 1, def: 72 },
    ],
    run(notes, p, ctx) {
      if (ctx.drums) return cloneNotes(notes);
      const lo = Math.min(p.low ?? 48, p.high ?? 72);
      const hi = Math.max(lo + 11, p.high ?? 72);
      return fitRange(notes, lo, hi);
    },
  },
  {
    id: 'answer', family: 'pitch', icon: 'tx:answer', color: FAMILIES.pitch.color, in: 'notes', out: 'notes',
    params: [
      { key: 'mode', type: 'choice', choices: ['tonal', 'real'], def: 'tonal' },
      { key: 'interval', type: 'choice', choices: ['fifth', 'fourth'], def: 'fifth' },
      { key: 'octave', type: 'int', min: -2, max: 2, step: 1, def: 0 },
    ],
    run(notes, p, ctx) {
      if (!notes.length || ctx.drums) return cloneNotes(notes);
      const sorted = sortNotes(notes);
      const pcs = scalePcs(ctx), N = pcs.length;
      const baseStep = p.interval === 'fourth' ? -3 : 4; // up a 5th (+4 steps) or down a 4th (-3 steps)
      const octDelta = Math.round(p.octave || 0) * N;
      const isTonal = p.mode !== 'real';

      // Classical tonal answer rule: in the head of the subject (first 3 notes / first bar),
      // a prominent dominant (degree 4) answers to tonic (degree 0, i.e. +3 instead of +4)
      // when the subject starts on dominant or leaps tonic <-> dominant at the head.
      const head = sorted.slice(0, Math.min(4, sorted.length));
      const headDegs = head.map(x => ((toScalePos(x.n, ctx).deg % N) + N) % N);
      const needsTonalMutation = isTonal && (
        headDegs[0] === 4 ||
        (headDegs.length >= 2 && ((headDegs[0] === 0 && headDegs[1] === 4) || (headDegs[0] === 4 && headDegs[1] === 0))) ||
        (headDegs.length >= 3 && headDegs[0] === 0 && headDegs[2] === 4)
      );
      const headCut = sorted[0].s + (ctx.barSteps || 16);

      return sorted.map((x, i) => {
        const pos = toScalePos(x.n, ctx);
        const modDeg = ((pos.deg % N) + N) % N;
        let shift = baseStep + octDelta;
        // Mutate dominant -> tonic in the head of a tonal answer (and leading-tone to dominant if chromatic)
        if (needsTonalMutation && i < 4 && startOf(x) < headCut && modDeg === 4 && pos.acc === 0) {
          shift = (p.interval === 'fourth' ? -4 : 3) + octDelta;
        }
        let nn = fromScalePos(pos.deg + shift, pos.acc, ctx);
        // Dominant-key inflection: raised 4th of tonic (= leading tone of dominant) when approaching dominant tonic
        const next = sorted[i + 1];
        if (next && !minorish(ctx.scale) && modDeg === 6 && (((toScalePos(next.n, ctx).deg % N) + N) % N) === 0) {
          // Leading tone of tonic -> leading tone of dominant (raised 4th = +1 semitone from diatonic 4th)
          const domKey = pc((ctx.key || 0) + 7);
          const domLt = pc(domKey + 11);
          if (pc(nn) !== domLt && pc(nn + 1) === domLt) nn = clamp(nn + 1, 0, 127);
        }
        const sp = spellFor(nn, ctx, true);
        const out = { ...x, n: nn };
        if (sp) out.sp = sp; else delete out.sp;
        return out;
      });
    },
  },
  {
    id: 'snap', family: 'pitch', icon: 'tx:snap', color: FAMILIES.pitch.color, in: 'notes', out: 'notes',
    params: [
      { key: 'to', type: 'choice', choices: ['key', 'chord'], def: 'key' },
      { key: 'beats', type: 'choice', choices: ['all', 'strong'], def: 'all' },
    ],
    run(notes, p, ctx) {
      if (ctx.drums) return cloneNotes(notes);
      const pcs = scalePcs(ctx);
      const beat = ctx.beatSteps || 4;
      return notes.map(x => {
        if (p.beats === 'strong' && Math.abs(startOf(x) % beat) > 0.1) return { ...x };
        const allowed = p.to === 'chord' ? chordPcsAt(startOf(x), ctx) : pcs;
        const nn = nearestIn(x.n, allowed);
        const sp = spellFor(nn, ctx, false);
        const out = { ...x, n: nn };
        if (sp) out.sp = sp; else delete out.sp;
        return out;
      });
    },
  },
  {
    id: 'widen', family: 'pitch', icon: 'tx:widen', color: FAMILIES.pitch.color, in: 'notes', out: 'notes',
    params: [
      { key: 'factor', type: 'num', min: -2, max: 3, step: 0.25, def: 1.5 },
    ],
    run(notes, p, ctx) {
      if (!notes.length || ctx.drums) return cloneNotes(notes);
      const f = Number(p.factor ?? 1.5);
      const sorted = sortNotes(notes);
      const a0 = toScalePos(sorted[0].n, ctx);
      return notes.map(x => {
        const pos = toScalePos(x.n, ctx);
        const d = Math.round((pos.deg - a0.deg) * f);
        return { ...x, n: fromScalePos(a0.deg + d, pos.acc, ctx) };
      });
    },
  },

  // ============================================================== TIME
  {
    id: 'reverse', family: 'time', icon: 'tx:reverse', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'scope', type: 'choice', choices: ['phrase', 'bar'], def: 'phrase' },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const bar = ctx.barSteps || 16;
      if (p.scope === 'bar') {
        return sortNotes(notes.map(x => {
          const t = startOf(x), b0 = Math.floor(t / bar) * bar, rel = t - b0, l = x.l || 1;
          const nt = Math.max(0, bar - rel - l);
          return makeNote(x, b0 + nt, x.n, Math.min(l, bar - nt), x.v ?? 96);
        }));
      }
      const { from, span } = spanOf(notes, ctx);
      return sortNotes(notes.map(x => {
        const rel = startOf(x) - from, l = x.l || 1;
        const nt = Math.max(0, span - rel - l);
        return makeNote(x, from + nt, x.n, Math.min(l, span - nt), x.v ?? 96);
      }));
    },
  },
  {
    id: 'augment', family: 'time', icon: 'tx:augment', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'factor', type: 'num', min: 1.5, max: 4, step: 0.5, def: 2 },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const f = clamp(Number(p.factor ?? 2), 1, 8);
      const { from } = spanOf(notes, ctx);
      return sortNotes(notes.map(x => makeNote(x, from + (startOf(x) - from) * f, x.n, (x.l || 1) * f, x.v ?? 96)));
    },
  },
  {
    id: 'diminish', family: 'time', icon: 'tx:diminish', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'factor', type: 'num', min: 0.25, max: 0.75, step: 0.25, def: 0.5 },
      { key: 'tile', type: 'bool', def: 0 },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const f = clamp(Number(p.factor ?? 0.5), 0.125, 1);
      const { from, span } = spanOf(notes, ctx);
      const shrunk = notes.map(x => makeNote(x, from + (startOf(x) - from) * f, x.n, Math.max(0.25, (x.l || 1) * f), x.v ?? 96));
      if (!p.tile) return sortNotes(shrunk);
      const subSpan = Math.max(1, span * f);
      /** @type {TNote[]} */
      const out = [];
      for (let off = 0; off < span - 0.05; off += subSpan) {
        for (const q of shrunk) {
          const qt = startOf(q) - from + off;
          if (qt < span - 0.05) out.push(makeNote(q, from + qt, q.n, Math.min(q.l, span - qt), q.v ?? 96));
        }
      }
      return cleanVoiceNotes(out);
    },
  },
  {
    id: 'rotate', family: 'time', icon: 'tx:rotate', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'steps', type: 'int', min: -32, max: 32, step: 1, def: 4 },
      { key: 'scope', type: 'choice', choices: ['phrase', 'bar'], def: 'phrase' },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const by = Number(p.steps || 0);
      if (!by) return cloneNotes(notes);
      const bar = ctx.barSteps || 16;
      if (p.scope === 'bar') {
        return sortNotes(notes.map(x => {
          const t = startOf(x), b0 = Math.floor(t / bar) * bar;
          const nt = (((t - b0 + by) % bar) + bar) % bar;
          return makeNote(x, b0 + nt, x.n, Math.min(x.l || 1, bar - nt), x.v ?? 96);
        }));
      }
      const maxStart = Math.max(...notes.map(startOf));
      const minStart = Math.min(...notes.map(startOf));
      const from = Math.floor(minStart / bar) * bar;
      const span = Math.max(bar, Math.ceil((maxStart - from + 0.01) / bar) * bar);
      return sortNotes(notes.map(x => {
        const nt = (((startOf(x) - from + by) % span) + span) % span;
        return makeNote(x, from + nt, x.n, x.l || 1, x.v ?? 96);
      }));
    },
  },
  {
    id: 'shift', family: 'time', icon: 'tx:shift', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'bars', type: 'num', min: 0, max: 16, step: 0.5, def: 2, unit: 'bars' },
      { key: 'beats', type: 'num', min: -16, max: 16, step: 0.5, def: 0, unit: 'beats' },
      { key: 'steps', type: 'int', min: -32, max: 32, step: 1, def: 0 },
    ],
    run(notes, p, ctx) {
      const bar = ctx.barSteps || 16, beat = ctx.beatSteps || 4;
      const dt = (Number(p.bars || 0) * bar) + (Number(p.beats || 0) * beat) + Number(p.steps || 0);
      if (!dt) return cloneNotes(notes);
      return sortNotes(notes.map(x => makeNote(x, Math.max(0, startOf(x) + dt), x.n, x.l || 1, x.v ?? 96)));
    },
  },
  {
    id: 'repeat', family: 'time', icon: 'tx:repeat', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'times', type: 'int', min: 1, max: 8, step: 1, def: 2 },
      { key: 'gap', type: 'int', min: 0, max: 32, step: 1, def: 0 },
      { key: 'fade', type: 'int', min: 0, max: 100, step: 5, def: 0, unit: '%' },
      { key: 'step', type: 'int', min: -12, max: 12, step: 1, def: 0 },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const times = clamp(Math.round(p.times ?? 2), 1, 8);
      const { span } = spanOf(notes, ctx);
      const stride = p.gap > 0 ? p.gap : span;
      const fade = clamp(Number(p.fade || 0), 0, 100) / 100;
      const dStep = Math.round(p.step || 0);
      /** @type {TNote[]} */
      const out = [];
      for (let k = 0; k < times; ++k) {
        const gain = Math.pow(1 - fade * 0.5, k);
        for (const x of notes) {
          const nn = dStep && !ctx.drums ? stepBy(x.n, dStep * k, ctx) : x.n;
          out.push(makeNote(x, startOf(x) + k * stride, nn, x.l || 1, clamp(Math.round((x.v ?? 96) * gain), 10, 127)));
        }
      }
      return cleanVoiceNotes(out);
    },
  },
  {
    id: 'quantize', family: 'time', icon: 'tx:quantize', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'grid', type: 'choice', choices: [0.5, 1, 2, 4, 8], def: 1 },
      { key: 'amount', type: 'int', min: 0, max: 100, step: 5, def: 100, unit: '%' },
    ],
    run(notes, p) {
      const g = Math.max(0.25, Number(p.grid || 1));
      const amt = clamp(Number(p.amount ?? 100), 0, 100) / 100;
      return cleanVoiceNotes(notes.map(x => {
        const t = startOf(x);
        const q = Math.round(t / g) * g;
        return makeNote(x, t + (q - t) * amt, x.n, x.l || 1, x.v ?? 96);
      }));
    },
  },
  {
    id: 'swing', family: 'time', icon: 'tx:swing', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'amount', type: 'int', min: 0, max: 75, step: 5, def: 35, unit: '%' },
      { key: 'grid', type: 'choice', choices: [2, 4], def: 2 },
    ],
    run(notes, p) {
      const amt = clamp(Number(p.amount ?? 35), 0, 75) / 100;
      const g = Number(p.grid || 2); // 2 = 16th swing (odd steps), 4 = 8th swing (odd 8ths)
      const shift = amt * 0.6 * (g / 2);
      return sortNotes(notes.map(x => {
        const t = startOf(x);
        const phase = Math.round(t / (g / 2)) % 2;
        return makeNote(x, phase === 1 ? t + shift : t, x.n, x.l || 1, x.v ?? 96);
      }));
    },
  },
  {
    id: 'stretto', family: 'time', icon: 'tx:stretto', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'distance', type: 'int', min: 2, max: 32, step: 2, def: 8, unit: 'steps' },
      { key: 'answer', type: 'bool', def: 1 },
      { key: 'truncate', type: 'bool', def: 0 },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const dist = clamp(Math.round(p.distance ?? 8), 1, 64);
      const { from, to } = spanOf(notes, ctx);
      const src = p.answer && !ctx.drums ? BY_ID.answer.run(notes, { mode: 'tonal', interval: 'fifth', octave: 0 }, ctx) : cloneNotes(notes);
      return sortNotes(src.map(x => {
        const nt = startOf(x) + dist;
        if (p.truncate && nt >= to) return null;
        const nl = p.truncate ? Math.min(x.l || 1, Math.max(0.25, to - nt)) : (x.l || 1);
        return makeNote(x, Math.max(from, nt), x.n, nl, x.v ?? 96);
      }).filter(Boolean));
    },
  },
  {
    id: 'humanize', family: 'time', icon: 'tx:humanize', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'timing', type: 'int', min: 0, max: 50, step: 2, def: 16, unit: '%' },
      { key: 'velocity', type: 'int', min: 0, max: 40, step: 2, def: 14 },
    ],
    run(notes, p, ctx) {
      const rand = rng((ctx.seed || 1) + 313);
      const tm = clamp(Number(p.timing ?? 16), 0, 50) / 100;
      const vl = clamp(Number(p.velocity ?? 14), 0, 40);
      return sortNotes(notes.map(x => {
        const dt = (rand() * 2 - 1) * tm * 0.4;
        const dv = Math.round((rand() * 2 - 1) * vl);
        return makeNote(x, Math.max(0, startOf(x) + dt), x.n, x.l || 1, clamp((x.v ?? 96) + dv, 12, 127));
      }));
    },
  },
  {
    id: 'legato', family: 'time', icon: 'tx:legato', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'mode', type: 'choice', choices: ['legato', 'staccato', 'gate'], def: 'legato' },
      { key: 'gate', type: 'int', min: 15, max: 120, step: 5, def: 100, unit: '%' },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const sorted = sortNotes(notes);
      const { to } = spanOf(sorted, ctx);
      const g = clamp(Number(p.gate ?? 100), 15, 120) / 100;
      if (p.mode === 'staccato') {
        return sorted.map(x => ({ ...x, l: clamp(r2((x.l || 1) * Math.min(0.5, g)), 0.25, 256), j: 3 }));
      }
      if (p.mode === 'gate') {
        return sorted.map(x => ({ ...x, l: clamp(r2((x.l || 1) * g), 0.125, 256) }));
      }
      return sorted.map((x, i) => {
        const t0 = startOf(x);
        const nxt = sorted.find((q, j) => j > i && (q.vc || 1) === (x.vc || 1) && startOf(q) > t0 + 0.05);
        const gap = nxt ? startOf(nxt) - t0 : Math.min(ctx.beatSteps || 4, Math.max(x.l || 1, to - t0));
        return { ...x, l: clamp(r2(gap * g), 0.25, 256), j: 1 };
      });
    },
  },
  {
    id: 'euclid', family: 'time', icon: 'tx:euclid', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'hits', type: 'int', min: 1, max: 16, step: 1, def: 5 },
      { key: 'steps', type: 'int', min: 4, max: 32, step: 1, def: 16 },
      { key: 'rotate', type: 'int', min: 0, max: 15, step: 1, def: 0 },
    ],
    run(notes, p, ctx) {
      const steps = clamp(Math.round(p.steps ?? 16), 2, 32);
      const hits = clamp(Math.round(p.hits ?? 5), 1, steps);
      const rot = Math.round(p.rotate || 0);
      const mask = P && P.spread ? P.spread(hits, steps, rot) : Array.from({ length: steps }, (_, i) => ((i * hits) % steps) < hits);
      const src = notes.length ? sortNotes(notes) : [{ s: 0, n: ctx.drums ? 0 : 60 + pc(ctx.key || 0), l: 1, v: 100 }];
      const { from } = notes.length ? spanOf(notes, ctx) : { from: 0 };
      /** @type {TNote[]} */
      const out = [];
      let pi = 0;
      for (let i = 0; i < steps; ++i) {
        const hit = RH ? (mask[i] === true || mask[i] === 1) : !!mask[i];
        if (!hit) continue;
        const base = src[pi % src.length];
        out.push(makeNote(base, from + i, base.n, 1, i % 4 === 0 ? Math.min(127, (base.v ?? 96) + 10) : (base.v ?? 96)));
        pi++;
      }
      return out;
    },
  },

  // ============================================================== SHAPE
  {
    id: 'slice', family: 'shape', icon: 'tx:slice', color: FAMILIES.shape.color, in: 'notes', out: 'notes',
    params: [
      { key: 'part', type: 'choice', choices: ['head', 'tail', 'first', 'last', 'subdivide'], def: 'head' },
      { key: 'bars', type: 'num', min: 0.5, max: 8, step: 0.5, def: 1, unit: 'bars' },
      { key: 'cuts', type: 'int', min: 2, max: 8, step: 1, def: 2 },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const sorted = sortNotes(notes);
      const { from, to, span } = spanOf(sorted, ctx);
      const bar = ctx.barSteps || 16;
      if (p.part === 'subdivide') {
        const cuts = clamp(Math.round(p.cuts ?? 2), 2, 8);
        /** @type {TNote[]} */
        const out = [];
        for (const x of sorted) {
          const d = Math.max(0.25, r2((x.l || 1) / cuts));
          for (let k = 0; k < cuts; ++k) out.push(makeNote(x, startOf(x) + k * d, x.n, d, x.v ?? 96));
        }
        return out;
      }
      const len = Math.min(span, Math.max(2, Number(p.bars ?? 1) * bar));
      if (p.part === 'tail' || p.part === 'last') {
        const cut = Math.max(from, to - len);
        return sorted.filter(x => startOf(x) >= cut - 0.05).map(x => makeNote(x, startOf(x) - cut + from, x.n, Math.min(x.l || 1, to - startOf(x)), x.v ?? 96));
      }
      const cut = from + len;
      return sorted.filter(x => startOf(x) < cut - 0.05).map(x => makeNote(x, startOf(x), x.n, Math.min(x.l || 1, cut - startOf(x)), x.v ?? 96));
    },
  },
  {
    id: 'thin', family: 'shape', icon: 'tx:thin', color: FAMILIES.shape.color, in: 'notes', out: 'notes',
    params: [
      { key: 'mode', type: 'choice', choices: ['skeleton', 'every2', 'dropWeak', 'density'], def: 'skeleton' },
      { key: 'keep', type: 'int', min: 20, max: 100, step: 5, def: 50, unit: '%' },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const sorted = sortNotes(notes);
      const beat = ctx.beatSteps || 4;
      if (p.mode === 'every2') return sorted.filter((_, i) => i % 2 === 0);
      if (p.mode === 'dropWeak') return sorted.filter(x => Math.abs(startOf(x) % beat) < 0.25 || (x.v ?? 96) >= 100);
      if (p.mode === 'density') {
        const rand = rng((ctx.seed || 1) + 701);
        const keep = clamp(Number(p.keep ?? 50), 10, 100) / 100;
        return sorted.filter((x, i) => i === 0 || rand() < keep);
      }
      // Skeleton: keep beat-anchored or longest note per beat bin and sustain to next
      /** @type {Map<string, TNote[]>} */
      const bins = new Map();
      for (const x of sorted) {
        const k = Math.floor((startOf(x) + 0.05) / beat) + ':' + (x.vc || 1);
        if (!bins.has(k)) bins.set(k, []);
        /** @type {TNote[]} */ (bins.get(k)).push(x);
      }
      /** @type {TNote[]} */
      const kept = [];
      for (const grp of bins.values()) {
        const on = grp.filter(q => Math.abs(startOf(q) % beat) < 0.25);
        const pick = on.length ? on[0] : grp.reduce((a, b) => ((b.l || 1) > (a.l || 1) ? b : a));
        kept.push({ ...pick });
      }
      const res = sortNotes(kept);
      for (let i = 0; i < res.length; ++i) {
        const x = res[i], nxt = res.find((q, j) => j > i && (q.vc || 1) === (x.vc || 1) && startOf(q) > startOf(x) + 0.1);
        if (nxt) x.l = clamp(r2(startOf(nxt) - startOf(x)), 0.25, 256);
      }
      return res;
    },
  },
  {
    id: 'fill', family: 'shape', icon: 'tx:fill', color: FAMILIES.shape.color, in: 'notes', out: 'notes',
    params: [
      { key: 'mode', type: 'choice', choices: ['roll', 'snare', 'passing'], def: 'roll' },
      { key: 'beats', type: 'int', min: 1, max: 4, step: 1, def: 2, unit: 'beats' },
      { key: 'density', type: 'int', min: 2, max: 8, step: 1, def: 4 },
    ],
    run(notes, p, ctx) {
      const bar = ctx.barSteps || 16, beat = ctx.beatSteps || 4;
      const { from, to } = spanOf(notes, ctx);
      const fillLen = Math.min(to - from, Math.max(beat, Math.round(p.beats ?? 2) * beat));
      const cut = to - fillLen;
      const step = Math.max(0.5, beat / clamp(Math.round(p.density ?? 4), 1, 8));
      if (p.mode === 'passing' && !ctx.drums) {
        return BY_ID.ornament.run(notes, { style: 'passing', amount: 2 }, ctx);
      }
      const kept = notes.filter(x => startOf(x) < cut - 0.05);
      const count = Math.max(1, Math.round(fillLen / step));
      const baseNote = notes[notes.length - 1] || { s: 0, n: ctx.drums ? 1 : 60 + pc(ctx.key || 0), l: 1, v: 96 };
      /** @type {TNote[]} */
      const hits = [];
      for (let k = 0; k < count; ++k) {
        const t = cut + k * step;
        const frac = count > 1 ? k / (count - 1) : 1;
        const vel = clamp(Math.round(58 + frac * 62), 30, 127);
        // On drums: snare (1) -> tom (5) cascade; on pitched: ascending scale run
        const nn = ctx.drums
          ? (p.mode === 'snare' ? 1 : (k >= count - 2 ? 5 : 1))
          : stepBy(baseNote.n, k - Math.floor(count / 2), ctx);
        hits.push(makeNote(baseNote, t, nn, Math.max(0.5, step * 0.9), vel));
      }
      return cleanVoiceNotes(kept.concat(hits));
    },
  },
  {
    id: 'ornament', family: 'shape', icon: 'tx:ornament', color: FAMILIES.shape.color, in: 'notes', out: 'notes',
    params: [
      { key: 'style', type: 'choice', choices: ['passing', 'neighbor', 'trill', 'turn'], def: 'passing' },
      { key: 'amount', type: 'int', min: 1, max: 3, step: 1, def: 1 },
    ],
    run(notes, p, ctx) {
      if (!notes.length || ctx.drums) return cloneNotes(notes);
      const sorted = sortNotes(notes);
      /** @type {TNote[]} */
      const out = [];
      for (let i = 0; i < sorted.length; ++i) {
        const x = sorted[i], t0 = startOf(x), l0 = x.l || 1;
        if (l0 < 2) { out.push({ ...x }); continue; }
        const nxt = sorted.find((q, j) => j > i && (q.vc || 1) === (x.vc || 1) && startOf(q) > t0 + 0.1);
        const vel = Math.max(40, (x.v ?? 96) - 8);
        if (p.style === 'trill') {
          const sub = Math.max(0.5, l0 / (2 * clamp(p.amount || 1, 1, 3) + 2));
          const steps = Math.max(2, Math.round(l0 / sub));
          const up = stepBy(x.n, 1, ctx);
          for (let k = 0; k < steps; ++k) {
            out.push(makeNote(x, t0 + k * sub, k % 2 ? up : x.n, Math.min(sub, l0 - k * sub), k === 0 ? (x.v ?? 96) : vel));
          }
        } else if (p.style === 'turn' || (p.style === 'neighbor' && l0 >= 3)) {
          const sub = r2(Math.min(1, l0 / 4));
          const up = stepBy(x.n, 1, ctx), dn = stepBy(x.n, -1, ctx);
          if (p.style === 'turn') {
            out.push(makeNote(x, t0, x.n, sub, x.v ?? 96));
            out.push(makeNote(x, t0 + sub, up, sub, vel));
            out.push(makeNote(x, t0 + sub * 2, x.n, sub, vel));
            out.push(makeNote(x, t0 + sub * 3, dn, Math.max(0.5, l0 - sub * 3), vel));
          } else {
            const head = r2(l0 - sub * 2);
            out.push(makeNote(x, t0, x.n, head, x.v ?? 96));
            out.push(makeNote(x, t0 + head, up, sub, vel));
            out.push(makeNote(x, t0 + head + sub, x.n, sub, vel));
          }
        } else if (nxt && startOf(nxt) <= t0 + l0 + 0.5 && Math.abs(nxt.n - x.n) >= 2 && Math.abs(nxt.n - x.n) <= 8) {
          const dir = Math.sign(nxt.n - x.n);
          const p1 = stepBy(x.n, dir, ctx);
          const sub = r2(Math.min(l0 * 0.5, Math.max(0.5, l0 / 2)));
          out.push(makeNote(x, t0, x.n, r2(l0 - sub), x.v ?? 96));
          out.push(makeNote(x, t0 + l0 - sub, p1, sub, vel));
        } else {
          const sub = r2(l0 * 0.5);
          out.push(makeNote(x, t0, x.n, sub, x.v ?? 96));
          out.push(makeNote(x, t0 + sub, stepBy(x.n, 1, ctx), r2(l0 - sub), vel));
        }
      }
      return cleanVoiceNotes(out);
    },
  },
  {
    id: 'sequence', family: 'shape', icon: 'tx:sequence', color: FAMILIES.shape.color, in: 'notes', out: 'notes',
    params: [
      { key: 'steps', type: 'int', min: -7, max: 7, step: 1, def: -1 },
      { key: 'times', type: 'int', min: 1, max: 4, step: 1, def: 3 },
      { key: 'gap', type: 'int', min: 0, max: 16, step: 1, def: 0 },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const times = clamp(Math.round(p.times ?? 3), 1, 4);
      const stepAmt = Math.round(p.steps ?? -1);
      const { span } = spanOf(notes, ctx);
      const stride = p.gap > 0 ? p.gap : span;
      /** @type {TNote[]} */
      const out = [];
      for (let k = 0; k < times; ++k) {
        for (const x of notes) {
          const nn = ctx.drums ? x.n : stepBy(x.n, stepAmt * k, ctx);
          const sp = spellFor(nn, ctx, false);
          const note = makeNote(x, startOf(x) + k * stride, nn, x.l || 1, x.v ?? 96);
          if (sp) note.sp = sp; else delete note.sp;
          out.push(note);
        }
      }
      return cleanVoiceNotes(out);
    },
  },
  {
    id: 'rhythmMap', family: 'shape', icon: 'tx:rhythmMap', color: FAMILIES.shape.color, in: 'notes', out: 'notes',
    params: [
      { key: 'source', type: 'choice', choices: ['secondary', 'reverse', 'rotate'], def: 'secondary' },
      { key: 'rotate', type: 'int', min: -8, max: 8, step: 1, def: 1 },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const sorted = sortNotes(notes);
      const pitches = sorted.map(x => x.n);
      if (p.source === 'secondary' && Array.isArray(ctx.secondary) && ctx.secondary.length) {
        const rhythmSrc = sortNotes(ctx.secondary);
        return rhythmSrc.map((r, i) => ({ ...r, n: pitches[i % pitches.length] }));
      }
      if (p.source === 'reverse') {
        const revP = pitches.slice().reverse();
        return sorted.map((x, i) => ({ ...x, n: revP[i] }));
      }
      const k = ((Math.round(p.rotate || 1) % pitches.length) + pitches.length) % pitches.length;
      return sorted.map((x, i) => ({ ...x, n: pitches[(i + k) % pitches.length] }));
    },
  },
  {
    id: 'arpeggiate', family: 'shape', icon: 'tx:arpeggiate', color: FAMILIES.shape.color, in: 'notes', out: 'notes',
    params: [
      { key: 'pattern', type: 'choice', choices: ['up', 'down', 'updown', 'alberti'], def: 'up' },
      { key: 'rate', type: 'choice', choices: [1, 2, 4], def: 2 },
    ],
    run(notes, p, ctx) {
      if (!notes.length || ctx.drums) return cloneNotes(notes);
      const sorted = sortNotes(notes);
      const { to } = spanOf(sorted, ctx);
      const unit = Math.max(0.5, Number(p.rate || 2));
      /** @type {{ t: number, l: number, items: TNote[] }[]} */
      const slices = [];
      for (const x of sorted) {
        const last = slices[slices.length - 1];
        if (last && Math.abs(last.t - startOf(x)) < 0.1) last.items.push(x);
        else slices.push({ t: startOf(x), l: x.l || 1, items: [x] });
      }
      /** @type {TNote[]} */
      const out = [];
      for (let i = 0; i < slices.length; ++i) {
        const sl = slices[i], nextT = i + 1 < slices.length ? slices[i + 1].t : to;
        const dur = Math.max(sl.l, Math.min(to - sl.t, nextT - sl.t));
        const ps = sl.items.length >= 3
          ? [...new Set(sl.items.map(q => q.n))].sort((a, b) => a - b)
          : [sl.items[0].n, stepBy(sl.items[0].n, 2, ctx), stepBy(sl.items[0].n, 4, ctx)].sort((a, b) => a - b);
        const low = ps[0], mid = ps[Math.floor(ps.length / 2)], high = ps[ps.length - 1];
        const seq = p.pattern === 'alberti' ? [low, high, mid, high]
          : p.pattern === 'down' ? ps.slice().reverse()
          : p.pattern === 'updown' && ps.length > 2 ? [...ps, ...ps.slice(1, -1).reverse()]
          : ps;
        const cnt = Math.max(1, Math.round(dur / unit));
        const step = r2(dur / cnt);
        const ref = sl.items[0];
        for (let k = 0; k < cnt; ++k) {
          out.push(makeNote(ref, sl.t + k * step, seq[k % seq.length], step, clamp((ref.v ?? 96) + (k % 4 === 0 ? 4 : -6), 24, 127)));
        }
      }
      return cleanVoiceNotes(out);
    },
  },
  {
    id: 'dynamics', family: 'shape', icon: 'tx:dynamics', color: FAMILIES.shape.color, in: 'notes', out: 'notes',
    params: [
      { key: 'shape', type: 'choice', choices: ['cresc', 'dim', 'arch', 'accent', 'flat'], def: 'cresc' },
      { key: 'low', type: 'int', min: 20, max: 110, step: 2, def: 52 },
      { key: 'high', type: 'int', min: 40, max: 127, step: 2, def: 112 },
    ],
    run(notes, p, ctx) {
      if (!notes.length) return [];
      const sorted = sortNotes(notes);
      const { from, span } = spanOf(sorted, ctx);
      const lo = clamp(Number(p.low ?? 52), 1, 127), hi = clamp(Number(p.high ?? 112), 1, 127);
      const beat = ctx.beatSteps || 4;
      return sorted.map(x => {
        const f = clamp((startOf(x) - from) / Math.max(1, span - 1), 0, 1);
        let v = x.v ?? 96;
        if (p.shape === 'cresc') v = Math.round(lo + (hi - lo) * f);
        else if (p.shape === 'dim') v = Math.round(hi + (lo - hi) * f);
        else if (p.shape === 'arch') v = Math.round(lo + (hi - lo) * (f < 0.5 ? f * 2 : (1 - f) * 2));
        else if (p.shape === 'accent') v = Math.abs(startOf(x) % beat) < 0.1 ? hi : lo;
        else v = Math.round((lo + hi) / 2);
        return { ...x, v: clamp(v, 1, 127) };
      });
    },
  },
  {
    id: 'codetta', family: 'shape', icon: 'tx:codetta', color: FAMILIES.shape.color, in: 'notes', out: 'notes',
    params: [
      { key: 'beats', type: 'int', min: 0, max: 8, step: 1, def: 2, unit: 'beats' },
      { key: 'target', type: 'choice', choices: ['auto', 'dominant', 'tonic'], def: 'auto' },
    ],
    run(notes, p, ctx) {
      if (!notes.length || ctx.drums) return cloneNotes(notes);
      const beats = clamp(Math.round(p.beats ?? 2), 0, 8);
      if (beats === 0) return cloneNotes(notes);
      const sorted = sortNotes(notes);
      const last = sorted[sorted.length - 1];
      const pcs = scalePcs(ctx), N = pcs.length;
      const lastPos = toScalePos(last.n, ctx);
      const lastDeg = ((lastPos.deg % N) + N) % N;
      // In auto mode, only insert a codetta bridge when the subject ends off tonic/dominant
      if (p.target === 'auto' && (lastDeg === 0 || lastDeg === 4)) {
        return sorted;
      }
      const wantDeg = p.target === 'tonic' ? 0 : 4;
      const targetMidi = nearestIn(last.n, [pcs[wantDeg % N]]);
      const beat = ctx.beatSteps || 4;
      const startAt = r2(startOf(last) + (last.l || 1));
      const steps = Math.max(2, beats * 2);
      const unit = r2((beats * beat) / steps);
      const startDeg = lastPos.deg, endDeg = toScalePos(targetMidi, ctx).deg;
      const ownVc = clamp(Math.round(last.vc || 1), 1, 4);
      const [cLo, cHi] = VOICE_RANGES[VOICE_NAMES[ownVc]] || [40, 79];
      const againstList = Array.isArray(ctx.against) ? ctx.against : [];
      /** @type {TNote[]} */
      const bridge = [];
      let prevN = last.n;
      for (let k = 0; k < steps; ++k) {
        const at = startAt + k * unit;
        const u = (k + 1) / steps;
        const ideal = clamp(fromScalePos(Math.round(startDeg + (endDeg - startDeg) * u), 0, ctx), cLo, cHi);
        const sounding = againstList.filter(o => (o.vc || 1) !== ownVc && at >= startOf(o) - 0.01 && at < startOf(o) + (o.l || 1) - 0.01);
        let nn = ideal;
        if (sounding.length) {
          let best = ideal, bestSc = -1e9;
          for (let m = cLo; m <= cHi; ++m) {
            if (!pcs.includes(pc(m))) continue;
            const cross = sounding.some(o => (ownVc < (o.vc || 1) && m < o.n) || (ownVc > (o.vc || 1) && m > o.n));
            if (cross) continue;
            const diss = Math.abs(at % beat) < 0.05 && sounding.some(o => ivKind(Math.abs(m - o.n)) === 'dissonant');
            if (diss) continue;
            const sc = -Math.abs(m - ideal) * 2 - Math.abs(m - prevN);
            if (sc > bestSc) { bestSc = sc; best = m; }
          }
          nn = best;
        }
        prevN = nn;
        const sp = spellFor(nn, ctx, p.target === 'dominant');
        const nt = makeNote(last, at, nn, unit, clamp((last.v ?? 96) - 6, 48, 120));
        if (sp) nt.sp = sp; else delete nt.sp;
        bridge.push(nt);
      }
      return cleanVoiceNotes(sorted.concat(bridge));
    },
  },

  // ============================================================== VOICES
  {
    id: 'voice', family: 'voices', icon: 'tx:voice', color: FAMILIES.voices.color, in: 'notes', out: 'voices',
    params: [
      { key: 'voice', type: 'int', min: 1, max: 4, step: 1, def: 1 },
      { key: 'range', type: 'choice', choices: ['auto', 'soprano', 'alto', 'tenor', 'bass', 'free'], def: 'auto' },
      { key: 'spell', type: 'bool', def: 1 },
    ],
    run(notes, p, ctx) {
      const vc = clamp(Math.round(p.voice ?? 1), 1, 4);
      const rk = p.range === 'auto' ? VOICE_NAMES[vc] : String(p.range || 'free');
      const range = VOICE_RANGES[rk];
      const fitted = (!ctx.drums && range) ? fitRange(notes, range[0], range[1]) : cloneNotes(notes);
      return fitted.map(x => {
        const out = { ...x, vc, track: vc - 1 };
        if (p.spell !== 0 && !ctx.drums) {
          const sp = spellFor(out.n, ctx, false);
          if (sp) out.sp = sp; else delete out.sp;
        }
        return out;
      });
    },
  },
  {
    id: 'copyVoice', family: 'voices', icon: 'tx:copyVoice', color: FAMILIES.voices.color, in: 'notes', out: 'voices',
    params: [
      { key: 'voice', type: 'int', min: 1, max: 4, step: 1, def: 2 },
      { key: 'shift', type: 'int', min: -24, max: 24, step: 1, def: -12 },
    ],
    run(notes, p, ctx) {
      const vc = clamp(Math.round(p.voice ?? 2), 1, 4);
      const sh = Math.round(p.shift ?? -12);
      const copy = notes.map(x => ({ ...x, n: ctx.drums ? x.n : clamp(x.n + sh, 0, 127), vc, track: vc - 1 }));
      return cleanVoiceNotes(cloneNotes(notes).concat(copy));
    },
  },
  {
    id: 'harmonize', family: 'voices', icon: 'tx:harmonize', color: FAMILIES.voices.color, in: 'notes', out: 'voices',
    params: [
      { key: 'mode', type: 'choice', choices: ['third', 'sixth', 'fifth', 'triad', 'custom'], def: 'third' },
      { key: 'interval', type: 'int', min: -7, max: 7, step: 1, def: 2 },
      { key: 'velScale', type: 'int', min: 50, max: 100, step: 5, def: 85, unit: '%' },
    ],
    run(notes, p, ctx) {
      if (!notes.length || ctx.drums) return cloneNotes(notes);
      const ivs = p.mode === 'third' ? [2] : p.mode === 'sixth' ? [-2] : p.mode === 'fifth' ? [4] : p.mode === 'triad' ? [2, 4] : [Math.round(p.interval ?? 2)];
      const vs = clamp(Number(p.velScale ?? 85), 30, 100) / 100;
      /** @type {TNote[]} */
      const out = cloneNotes(notes);
      for (const x of notes) {
        for (const iv of ivs) {
          const nn = stepBy(x.n, iv, ctx);
          out.push(makeNote(x, startOf(x), nn, x.l || 1, clamp(Math.round((x.v ?? 96) * vs), 20, 127)));
        }
      }
      return cleanVoiceNotes(out);
    },
  },
  {
    id: 'voicing', family: 'voices', icon: 'tx:voicing', color: FAMILIES.voices.color, in: 'notes', out: 'voices',
    params: [
      { key: 'style', type: 'choice', choices: ['close', 'open', 'drop2', 'smooth'], def: 'smooth' },
      { key: 'voices', type: 'int', min: 3, max: 4, step: 1, def: 4 },
    ],
    run(notes, p, ctx) {
      if (!notes.length || ctx.drums) return cloneNotes(notes);
      const sorted = sortNotes(notes);
      const nV = clamp(Math.round(p.voices ?? 4), 3, 4);
      /** @type {TNote[]} */
      const out = [];
      let prevChord = /** @type {number[] | null} */ (null);
      for (const x of sorted) {
        const cPcs = chordPcsAt(startOf(x), ctx);
        let chord = [x.n];
        for (let k = 1; k < nV; ++k) {
          const wantPc = cPcs[k % cPcs.length];
          let cand = nearestIn(x.n - k * 4, [wantPc]);
          while (cand >= chord[chord.length - 1]) cand -= 12;
          if (cand < 36) cand += 12;
          chord.push(cand);
        }
        chord.sort((a, b) => a - b);
        if (p.style === 'drop2' && chord.length >= 3) {
          chord[chord.length - 2] = clamp(chord[chord.length - 2] - 12, 36, 96);
          chord.sort((a, b) => a - b);
        } else if (p.style === 'open' && chord.length >= 3) {
          chord[1] = clamp(chord[1] - 12, 36, 96);
          chord.sort((a, b) => a - b);
        } else if (p.style === 'smooth' && prevChord) {
          chord = chord.map((n, i) => {
            const ref = prevChord ? prevChord[Math.min(i, prevChord.length - 1)] : n;
            let best = n;
            for (const o of [-12, 0, 12]) {
              const c = n + o;
              if (c >= 36 && c <= 84 && Math.abs(c - ref) < Math.abs(best - ref)) best = c;
            }
            return best;
          }).sort((a, b) => a - b);
        }
        prevChord = chord;
        chord.forEach((n, idx) => {
          const vc = clamp(nV - idx, 1, 4);
          out.push({ ...makeNote(x, startOf(x), n, x.l || 1, clamp((x.v ?? 96) - (idx === chord.length - 1 ? 0 : 8), 30, 127)), vc });
        });
      }
      return cleanVoiceNotes(out);
    },
  },
  {
    id: 'counterpoint', family: 'voices', icon: 'tx:counterpoint', color: FAMILIES.voices.color, in: 'notes', out: 'voices',
    params: [
      { key: 'style', type: 'choice', choices: ['countersubject', 'free', 'first', 'second', 'fourth'], def: 'countersubject' },
      { key: 'voice', type: 'int', min: 0, max: 4, step: 1, def: 0 },
      { key: 'range', type: 'choice', choices: ['auto', 'soprano', 'alto', 'tenor', 'bass'], def: 'auto' },
      { key: 'span', type: 'int', min: 0, max: 128, step: 8, def: 0, unit: 'steps' },
    ],
    run(notes, p, ctx) {
      if (ctx.drums) return cloneNotes(notes);
      const against = Array.isArray(ctx.against) && ctx.against.length ? ctx.against : (Array.isArray(ctx.secondary) ? ctx.secondary : []);
      return generateCounterpoint(notes, against, p, ctx);
    },
  },
  {
    id: 'bass', family: 'voices', icon: 'tx:bass', color: FAMILIES.voices.color, in: 'notes', out: 'voices',
    params: [
      { key: 'style', type: 'choice', choices: ['walking', 'pedal', 'octaves', 'roots'], def: 'walking' },
      { key: 'low', type: 'int', min: 36, max: 52, step: 1, def: 40 },
      { key: 'high', type: 'int', min: 52, max: 64, step: 1, def: 58 },
    ],
    run(notes, p, ctx) {
      if (ctx.drums) return cloneNotes(notes);
      const beat = ctx.beatSteps || 4, bar = ctx.barSteps || 16;
      const { from, to } = spanOf(notes, ctx);
      const lo = p.low ?? 40, hi = Math.max(lo + 12, p.high ?? 58);
      const fitBass = (/** @type {number} */ midi) => {
        let m = midi;
        while (m < lo) m += 12;
        while (m > hi) m -= 12;
        return clamp(m, lo, hi);
      };
      /** @type {TNote[]} */
      const out = [];
      let prev = fitBass(48 + pc(ctx.key || 0));
      for (let t = from; t < to - 0.05; t += beat) {
        const cPcs = chordPcsAt(t, ctx);
        const nextPcs = chordPcsAt(t + beat, ctx);
        const root = fitBass(48 + cPcs[0]);
        const pos = Math.round((t - from) / beat) % 4;
        let n = root;
        if (p.style === 'pedal') {
          n = fitBass(48 + pc(ctx.key || 0));
        } else if (p.style === 'octaves') {
          n = pos % 2 === 1 ? fitBass(root + 12) : root;
        } else if (p.style === 'roots') {
          n = pos === 2 ? fitBass(48 + cPcs[2 % cPcs.length]) : root;
        } else {
          // Walking bass: beat 1 root, beat 2 third/step, beat 3 fifth, beat 4 chromatic/diatonic approach to next root
          if (pos === 0) n = root;
          else if (pos === 1) n = fitBass(nearestIn(prev + 2, cPcs));
          else if (pos === 2) n = fitBass(48 + cPcs[2 % cPcs.length]);
          else {
            const nxtRoot = fitBass(48 + nextPcs[0]);
            const approach = nxtRoot > prev ? nxtRoot - 1 : nxtRoot + 1;
            n = fitBass(approach);
          }
        }
        prev = n;
        const sp = spellFor(n, ctx, false);
        const nt = /** @type {TNote} */ ({ s: Math.round(t), n, l: beat * 0.9, v: pos === 0 ? 104 : 90, vc: 4, track: 3 });
        if (sp) nt.sp = sp;
        out.push(nt);
      }
      return out;
    },
  },

  // ============================================================== CHOICE
  {
    id: 'every', family: 'choice', icon: 'tx:every', color: FAMILIES.choice.color, in: 'notes', out: 'notes',
    params: [
      { key: 'n', type: 'int', min: 2, max: 8, step: 1, def: 2 },
      { key: 'offset', type: 'int', min: 0, max: 7, step: 1, def: 0 },
      { key: 'unit', type: 'choice', choices: ['note', 'bar'], def: 'note' },
    ],
    run(notes, p, ctx) {
      const n = clamp(Math.round(p.n ?? 2), 1, 16);
      const off = ((Math.round(p.offset || 0) % n) + n) % n;
      const bar = ctx.barSteps || 16;
      const sorted = sortNotes(notes);
      if (p.unit === 'bar') {
        return sorted.filter(x => (Math.floor(startOf(x) / bar) % n) === off);
      }
      return sorted.filter((_, i) => (i % n) === off);
    },
  },
  {
    id: 'onBar', family: 'choice', icon: 'tx:onBar', color: FAMILIES.choice.color, in: 'notes', out: 'notes',
    params: [
      { key: 'from', type: 'int', min: 1, max: 16, step: 1, def: 1 },
      { key: 'to', type: 'int', min: 1, max: 16, step: 1, def: 4 },
      { key: 'invert', type: 'bool', def: 0 },
    ],
    run(notes, p, ctx) {
      const bar = ctx.barSteps || 16;
      const a = Math.min(p.from ?? 1, p.to ?? 4) - 1;
      const b = Math.max(p.from ?? 1, p.to ?? 4) - 1;
      return sortNotes(notes).filter(x => {
        const bi = Math.floor(startOf(x) / bar);
        const inside = bi >= a && bi <= b;
        return p.invert ? !inside : inside;
      });
    },
  },
  {
    id: 'chance', family: 'choice', icon: 'tx:chance', color: FAMILIES.choice.color, in: 'notes', out: 'notes',
    params: [
      { key: 'prob', type: 'int', min: 0, max: 100, step: 5, def: 75, unit: '%' },
    ],
    run(notes, p, ctx) {
      const prob = clamp(Number(p.prob ?? 75), 0, 100) / 100;
      if (prob >= 1) return cloneNotes(notes);
      if (prob <= 0) return [];
      const rand = rng((ctx.seed || 1) + 509);
      return sortNotes(notes).filter(() => rand() < prob);
    },
  },
  {
    id: 'filter', family: 'choice', icon: 'tx:filter', color: FAMILIES.choice.color, in: 'notes', out: 'notes',
    params: [
      { key: 'when', type: 'choice', choices: ['high', 'low', 'long', 'short', 'onBeat', 'offBeat'], def: 'onBeat' },
      { key: 'threshold', type: 'int', min: 0, max: 127, step: 1, def: 60 },
    ],
    run(notes, p, ctx) {
      const beat = ctx.beatSteps || 4;
      const thr = Number(p.threshold ?? 60);
      return sortNotes(notes).filter(x => {
        if (p.when === 'high') return x.n >= thr;
        if (p.when === 'low') return x.n <= thr;
        if (p.when === 'long') return (x.l || 1) >= Math.max(1, thr / 16);
        if (p.when === 'short') return (x.l || 1) < Math.max(1, thr / 16);
        const on = Math.abs(startOf(x) % beat) < 0.15;
        return p.when === 'onBeat' ? on : !on;
      });
    },
  },
  {
    id: 'byVoice', family: 'choice', icon: 'tx:byVoice', color: FAMILIES.choice.color, in: 'voices', out: 'notes',
    params: [
      { key: 'voice', type: 'int', min: 1, max: 4, step: 1, def: 1 },
    ],
    run(notes, p) {
      const vc = clamp(Math.round(p.voice ?? 1), 1, 4);
      return sortNotes(notes).filter(x => (x.vc || 1) === vc);
    },
  },
  {
    id: 'life', family: 'choice', icon: 'tx:life', color: FAMILIES.choice.color, in: 'notes', out: 'notes',
    params: [
      { key: 'rule', type: 'choice', choices: ['life', 'rule30', 'rule90', 'rule110'], def: 'life' },
      { key: 'steps', type: 'int', min: 1, max: 8, step: 1, def: 2 },
      { key: 'density', type: 'int', min: 20, max: 90, step: 5, def: 50, unit: '%' },
    ],
    run(notes, p, ctx) {
      const rows = 8, cols = Math.min(32, ctx.barSteps || 16);
      const pcs = scalePcs(ctx);
      const baseMidi = notes.length ? Math.min(...notes.map(x => x.n)) : (ctx.drums ? 0 : 60 + pc(ctx.key || 0));
      const { from } = notes.length ? spanOf(notes, ctx) : { from: 0 };
      const cells = new Uint8Array(rows * cols);
      if (notes.length) {
        for (const x of notes) {
          const c = ((Math.round(startOf(x) - from) % cols) + cols) % cols;
          const r = ctx.drums ? clamp(x.n, 0, rows - 1) : clamp(Math.round((x.n - baseMidi) / 2), 0, rows - 1);
          cells[r * cols + c] = 1;
        }
      } else {
        cells[3 * cols + 0] = 1; cells[3 * cols + 4] = 1; cells[4 * cols + 8] = 1;
      }
      const ruleName = p.rule === 'rule30' ? 'RULE 30' : p.rule === 'rule90' ? 'RULE 90' : p.rule === 'rule110' ? 'RULE 110' : 'LIFE';
      let frame = cells;
      if (AU && AU.begin) {
        const sim = AU.begin({ rule: ruleName, rows, cols, wrap: 1, seed: ctx.seed || 1, cells: Array.from(cells) });
        frame = sim.frame(clamp(Math.round(p.steps ?? 2), 1, 8));
      }
      /** @type {TNote[]} */
      const out = [];
      const maxNotes = Math.max(4, Math.round((rows * cols * clamp(Number(p.density ?? 50), 10, 90)) / 200));
      for (let c = 0; c < cols; ++c) {
        for (let r = 0; r < rows; ++r) {
          if (!frame[r * cols + c]) continue;
          const n = ctx.drums ? r : fromScalePos(toScalePos(baseMidi, ctx).deg + r, 0, ctx);
          out.push({ s: from + c, n: clamp(n, 0, 127), l: 1, v: 92, vc: 1 });
          if (out.length >= maxNotes) break;
        }
        if (out.length >= maxNotes) break;
      }
      return cleanVoiceNotes(out);
    },
  },

  // ============================================================== FLOW
  {
    id: 'split', family: 'flow', icon: 'tx:split', color: FAMILIES.flow.color, in: 'notes', out: 'branch',
    params: [],
    run(notes) { return cloneNotes(notes); },
  },
  {
    id: 'join', family: 'flow', icon: 'tx:join', color: FAMILIES.flow.color, in: 'branch', out: 'notes',
    params: [
      { key: 'dedupe', type: 'bool', def: 1 },
    ],
    run(notes, p) {
      return p.dedupe === 0 ? sortNotes(cloneNotes(notes)) : cleanVoiceNotes(notes);
    },
  },
  {
    id: 'loop', family: 'flow', icon: 'tx:loop', color: FAMILIES.flow.color, in: 'notes', out: 'notes',
    params: [
      { key: 'times', type: 'int', min: 2, max: 8, step: 1, def: 2 },
      { key: 'step', type: 'int', min: -7, max: 7, step: 1, def: 0 },
      { key: 'delay', type: 'int', min: 0, max: 32, step: 2, def: 0 },
    ],
    run(notes, p, ctx) {
      return BY_ID.repeat.run(notes, { times: p.times ?? 2, gap: p.delay || 0, fade: 0, step: p.step || 0 }, ctx);
    },
  },
  {
    id: 'program', family: 'flow', icon: 'tx:program', color: FAMILIES.flow.color, in: 'notes', out: 'notes',
    params: [
      { key: 'ref', type: 'str', def: '' },
    ],
    run(notes, p, ctx) {
      const ref = String(p.ref || '').trim();
      if (!ref || (ctx.depth || 0) >= 4 || !ctx.runProgram) return cloneNotes(notes);
      const target = ctx.library && ctx.library[ref];
      if (!target) return cloneNotes(notes);
      return ctx.runProgram(target, notes, { ...ctx, depth: (ctx.depth || 0) + 1 }).notes;
    },
  },
  {
    id: 'sticky', family: 'flow', icon: 'tx:sticky', color: FAMILIES.flow.color, in: 'notes', out: 'notes',
    params: [
      { key: 'kind', type: 'choice', choices: ['bright', 'warm', 'echo', 'space', 'happy', 'sad', 'dreamy', 'dark'], def: 'echo' },
      { key: 'amount', type: 'int', min: 0, max: 100, step: 5, def: 50, unit: '%' },
    ],
    run(notes, p, ctx) {
      const amt = clamp(Number(p.amount ?? 50), 0, 100);
      if (amt === 0 || !notes.length) return cloneNotes(notes);
      const k = String(p.kind || 'echo');
      // Musical note-level realization of Canvas sticky moods/effects
      if (k === 'echo') return BY_ID.repeat.run(notes, { times: amt > 60 ? 3 : 2, gap: 4, fade: 45, step: 0 }, ctx);
      if (k === 'bright' || k === 'happy') return BY_ID.harmonize.run(notes, { mode: 'third', velScale: Math.round(50 + amt * 0.4) }, ctx);
      if (k === 'warm' || k === 'dark') return BY_ID.octave.run(notes, { shift: -1, double: amt > 40 ? 1 : 0 }, ctx);
      if (k === 'space' || k === 'dreamy') return BY_ID.legato.run(notes, { mode: 'legato', gate: Math.round(90 + amt * 0.2) }, ctx);
      if (k === 'sad') return BY_ID.dynamics.run(notes, { shape: 'dim', low: 45, high: Math.round(70 + amt * 0.3) }, ctx);
      return cloneNotes(notes);
    },
  },
];

/** @type {Record<string, TTile>} */
const BY_ID = Object.fromEntries(LIST.map(t => [t.id, t]));

/** Merge tile defaults with partial params. */
function defaultsOf(/** @type {string} */ id, /** @type {Record<string, any>} */ given = {}) {
  const tile = BY_ID[id];
  /** @type {Record<string, any>} */
  const out = {};
  if (!tile) return { ...given };
  for (const pr of tile.params) {
    out[pr.key] = given && given[pr.key] !== undefined ? given[pr.key] : pr.def;
  }
  return out;
}

const api = {
  FAMILIES,
  VOICE_RANGES,
  VOICE_NAMES,
  LIST,
  BY_ID,
  get: (/** @type {string} */ id) => BY_ID[id] || null,
  byFamily: (/** @type {string} */ fam) => LIST.filter(t => t.family === fam),
  defaultsOf,
  checkVoices,
  cleanVoiceNotes,
  sortNotes,
  cloneNotes,
  spanOf,
  stepBy,
  spellFor,
  fitRange,
  startOf,
  packTime,
  rng,
  HA,
  CP,
};

root.S88TransformTiles = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
