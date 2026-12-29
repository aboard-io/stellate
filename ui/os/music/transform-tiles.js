// STELLATE 88: PURE TRANSFORMATION TILES (docs/TRANSFORMS.md; ui/os/music/transform-tiles.js).
// One pure function per musical transformation: notes in, notes out. No DOM, no clock, deterministic seed.
// Reuses S88Phrase, S88Counterpoint, S88Harmony, S88Rhythm, S88Chords, S88Automata.
// Defines window.S88TransformTiles (and module.exports in Node).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @typedef {TransformNote} TNote */
/** @typedef {TransformCtx} TCtx */
/** @typedef {TransformTile} TTile */

/** @param {string} id @returns {unknown} */
function req(id) { return typeof require === 'function' ? require(id) : null; }
/** @param {unknown} v @returns {v is S88PhraseApi} */
function isPhrase(v) { return typeof v === 'object' && v !== null && 'scaleOf' in v; }
/** @param {unknown} v @returns {v is S88CounterpointApi} */
function isCounterpoint(v) { return typeof v === 'object' && v !== null; }
/** @param {unknown} v @returns {v is S88HarmonyApi} */
function isHarmony(v) { return typeof v === 'object' && v !== null; }
/** @param {unknown} v @returns {v is S88RhythmApi} */
function isRhythm(v) { return typeof v === 'object' && v !== null; }
/** @param {unknown} v @returns {v is S88AutomataApi} */
function isAutomata(v) { return typeof v === 'object' && v !== null && 'begin' in v; }

const pLoaded = req('./phrase.js');
const P = root.S88Phrase || (isPhrase(pLoaded) ? pLoaded : null);
const cpLoaded = req('./counterpoint.js');
const CP = root.S88Counterpoint || (isCounterpoint(cpLoaded) ? cpLoaded : null);
const haLoaded = req('./harmony.js');
const HA = root.S88Harmony || (isHarmony(haLoaded) ? haLoaded : null);
const rhLoaded = req('./rhythm.js');
const RH = root.S88Rhythm || (isRhythm(rhLoaded) ? rhLoaded : null);
const auLoaded = req('./automata.js');
const AU = root.S88Automata || (isAutomata(auLoaded) ? auLoaded : null);

/** @param {TransformParams} p @param {string} k @param {number} d @returns {number} */
const numP = (p, k, d) => {
  const v = p[k];
  if (typeof v === 'number') return v;
  if (v === undefined) return d;
  return Number(v);
};
/** @param {TransformParams} p @param {string} k @param {string} d @returns {string} */
const strP = (p, k, d) => (p[k] !== undefined ? String(p[k]) : d);
/** @param {TransformParams} p @param {string} k @returns {boolean} */
const boolP = (p, k) => Boolean(p[k]);

/** Family palette (each >= 5:1 against white & warm-paper surfaces; never used as the only cue).
 * @type {Record<TransformFamilyId, TransformFamily>} */
const FAMILIES = {
  pitch: { id: 'pitch', color: '#1448D6', order: 0 },
  time: { id: 'time', color: '#A84400', order: 1 },
  shape: { id: 'shape', color: '#00657D', order: 2 },
  voices: { id: 'voices', color: '#7B2CBF', order: 3 },
  choice: { id: 'choice', color: '#116638', order: 4 },
  flow: { id: 'flow', color: '#3D454D', order: 5 },
};

/** Standard SATB vocal ranges (MIDI): Soprano C4-G5, Alto F3-D5, Tenor C3-G4, Bass E2-D4.
 * @type {Record<string, [number, number]>} */
const VOICE_RANGES = {
  soprano: [60, 79],
  alto: [53, 74],
  tenor: [48, 67],
  bass: [40, 62],
};
const VOICE_NAMES = ['', 'soprano', 'alto', 'tenor', 'bass'];

/** Flat keys by pitch class (F=5, Bb=10, Eb=3, Ab=8, Db=1, Gb=6); sharp keys otherwise. */
const FLAT_MAJOR_KEYS = new Set([1, 3, 5, 6, 8, 10]);
const FLAT_MINOR_KEYS = new Set([0, 2, 3, 5, 7, 8, 10]);

const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const pc = (/** @type {number} */ n) => ((Math.round(n) % 12) + 12) % 12;
const r2 = (/** @type {number} */ x) => Math.round(x * 100) / 100;
const startOf = (/** @type {Pick<Note, 's' | 'o'>} */ x) => (x.s || 0) + (x.o || 0) / 100;
const minorish = (/** @type {string | undefined} */ s) => /MINOR|AEOLIAN|DORIAN|PHRYGIAN/i.test(String(s || ''));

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
  // Playback accepts only half a step in either direction.
  const ticks = Math.max(-50, Math.round(t * 100));
  const s = Math.floor((ticks + 50) / 100);
  const o = ticks - s * 100;
  /** @type {TNote} */
  const out = { ...base, s };
  if (o) out.o = o; else delete out.o;
  return out;
}

/** Normalize a note copy with clean timing and clamped MIDI / velocity. */
function makeNote(/** @type {TNote} */ base, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ l, /** @type {number} */ v) {
  const out = packTime(t, base);
  out.n = clamp(Math.round(n), 0, 127);
  out.l = Math.max(0.01, r2(l));
  out.v = clamp(Math.round(v ?? base.v ?? 96), 1, 127);
  if (base.vc != null) out.vc = clamp(Math.round(base.vc), 1, 4);
  return out;
}

/** Clone a note list safely. */
function cloneNotes(/** @type {readonly TNote[]} */ ns) {
  return (ns || []).map(x => ({ ...x }));
}

/** Sort notes canonically by start time, voice, pitch. */
function sortNotes(/** @type {readonly TNote[]} */ ns) {
  return ns.slice().sort((a, b) => startOf(a) - startOf(b) || (a.vc || 1) - (b.vc || 1) || a.n - b.n);
}

/** Collision-safe note deduplication per (voice, pitch) without dropping distinct voices. */
function cleanVoiceNotes(/** @type {readonly TNote[]} */ notes) {
  /** @type {Map<string, TNote[]>} */
  const groups = new Map();
  for (const x of notes) {
    const key = (x.vc || 1) + ':' + x.n;
    let bucket = groups.get(key);
    if (!bucket) { bucket = []; groups.set(key, bucket); }
    bucket.push({ ...x });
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
      if (dt < 0.0001) {
        if ((x.l || 1) > (prev.l || 1)) kept[kept.length - 1] = x;
        continue;
      }
      if (t0 + (prev.l || 1) > t1 - 0.005) prev.l = Math.max(0.01, r2(dt));
      kept.push(x);
    }
    out.push(...kept);
  }
  return sortNotes(out);
}

/** Scale pitch classes in [0..11] ascending from key. */
function scalePcs(/** @type {{ key?: number, scale?: string }} */ ctx) {
  if (P && P.scaleOf) return P.scaleOf(0, ctx.scale || 'MAJOR')
    .map((/** @type {number} */ i) => pc(i + (ctx.key || 0)));
  const st = minorish(ctx.scale) ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  return st.map(i => pc((ctx.key || 0) + i));
}

/** Scale step index (continuous integer across octaves) and chromatic offset from scale tone. */
function toScalePos(/** @type {number} */ midi, /** @type {Pick<TCtx, 'key' | 'scale'>} */ ctx) {
  const pcs = scalePcs(ctx), N = pcs.length;
  const k = pc(ctx.key || 0);
  const rel = midi - k;
  const oct = Math.floor(rel / 12);
  const rem = ((rel % 12) + 12) % 12;
  const steps = pcs.map(p => pc(p - k)).sort((a, b) => a - b);
  let bestDeg = 0, bestDiff = 99;
  for (let i = 0; i < N; ++i) {
    const st = steps[i] ?? 0;
    const d = rem - st;
    if (Math.abs(d) < Math.abs(bestDiff)) { bestDeg = i; bestDiff = d; }
  }
  return { deg: oct * N + bestDeg, acc: bestDiff, steps, N, k };
}

/** Convert scale degree + accidental back to MIDI pitch. */
function fromScalePos(/** @type {number} */ deg, /** @type {number} */ acc, /** @type {Pick<TCtx, 'key' | 'scale'>} */ ctx) {
  const pcs = scalePcs(ctx), N = pcs.length, k = pc(ctx.key || 0);
  const steps = pcs.map(p => pc(p - k)).sort((a, b) => a - b);
  const oct = Math.floor(deg / N);
  const idx = ((deg % N) + N) % N;
  return clamp(k + oct * 12 + (steps[idx] ?? 0) + (acc || 0), 0, 127);
}

/** Shift a MIDI note by `by` diatonic scale steps, preserving chromatic alteration. */
function stepBy(/** @type {number} */ n, /** @type {number} */ by, /** @type {Pick<TCtx, 'key' | 'scale'>} */ ctx) {
  const pos = toScalePos(n, ctx);
  return fromScalePos(pos.deg + Math.round(by), pos.acc, ctx);
}

/** Infer the subject's true key/scale when the song's key does not fit the subject notes. */
function inferSubjectKey(/** @type {readonly TNote[]} */ notes, /** @type {number} */ songKey, /** @type {string} */ songScale) {
  const sKey = pc(songKey || 0);
  const sScale = String(songScale || 'MAJOR');
  if (!notes || !notes.length) return { key: sKey, scale: sScale, inferred: false };
  const sorted = sortNotes(notes);
  const firstNote = sorted[0];
  const lastNote = sorted[sorted.length - 1];
  if (!firstNote || !lastNote) return { key: sKey, scale: sScale, inferred: false };
  /** @type {number[]} */
  const w = Array(12).fill(0);
  let totalW = 0;
  for (const x of sorted) {
    const wt = Math.min(4, Math.max(0.5, x.l || 1));
    const idx = pc(x.n);
    w[idx] = (w[idx] ?? 0) + wt;
    totalW += wt;
  }
  const songPcs = new Set(scalePcs({ key: sKey, scale: sScale }));
  let inSong = 0;
  for (let p = 0; p < 12; ++p) if (songPcs.has(p)) inSong += w[p] ?? 0;
  const songIsMin = minorish(sScale);
  const hasMin3 = (w[pc(sKey + 3)] ?? 0) > 0;
  const hasMaj3 = (w[pc(sKey + 4)] ?? 0) > 0;
  const thirdConflict = (!songIsMin && hasMin3 && !hasMaj3) || (songIsMin && hasMaj3 && !hasMin3);
  if (!thirdConflict && totalW > 0 && inSong / totalW >= 0.92) {
    return { key: sKey, scale: sScale, inferred: false };
  }
  const firstPc = pc(firstNote.n);
  const secondNote = sorted[1];
  const secondPc = secondNote ? pc(secondNote.n) : -1;
  const lastPc = pc(lastNote.n);
  const KS = [
    [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
    [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
  ];
  const mean = (/** @type {readonly number[]} */ a) => a.reduce((x, y) => x + y, 0) / 12;
  const wm = mean(w);
  let best = { score: -1e9, key: sKey, scale: sScale };
  for (let m = 0; m < 2; ++m) {
    const isMin = m === 1;
    const scaleName = isMin ? 'MINOR' : 'MAJOR';
    const baseSteps = isMin ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const ksRow = KS[m];
    if (!ksRow) continue;
    const pm = mean(ksRow);
    for (let k = 0; k < 12; ++k) {
      const set = new Set(baseSteps.map(i => pc(k + i)));
      let fit = 0;
      for (let p = 0; p < 12; ++p) {
        const wp = w[p] ?? 0;
        if (set.has(p)) fit += wp;
        else if (isMin && p === pc(k + 11)) fit += wp * 0.88; // harmonic minor leading tone
        else if (isMin && p === pc(k + 9)) fit += wp * 0.65;  // melodic minor raised 6th
      }
      let score = totalW > 0 ? (fit / totalW) * 4.5 : 0;
      if (lastPc === k) score += 2.4;
      else if (lastPc === pc(k + 7)) score += 1.0;
      else if (lastPc === pc(k + (isMin ? 3 : 4))) score += 0.5;
      if (firstPc === k) score += 1.5;
      else if (firstPc === pc(k + 7)) score += 1.25;
      if ((firstPc === k && secondPc === pc(k + 7)) || (firstPc === pc(k + 7) && secondPc === k)) score += 1.6;
      const own3 = w[pc(k + (isMin ? 3 : 4))] ?? 0;
      const opp3 = w[pc(k + (isMin ? 4 : 3))] ?? 0;
      if (own3 > 0 && opp3 === 0) score += 1.1;
      else if (own3 === 0 && opp3 > 0) score -= 2.4;
      let a = 0, b = 0, c = 0;
      for (let i = 0; i < 12; ++i) {
        const x = (ksRow[i] ?? 0) - pm, y = (w[(i + k) % 12] ?? 0) - wm;
        a += x * y; b += x * x; c += y * y;
      }
      score += 1.2 * (a / Math.sqrt(b * c || 1));
      if (k === sKey) score += 0.3;
      if (score > best.score + 1e-9) best = { score, key: k, scale: scaleName };
    }
  }
  const changed = best.key !== sKey || minorish(best.scale) !== songIsMin;
  return { key: best.key, scale: best.scale, inferred: changed };
}

/** Detect the minimal repeating subject bar range inside a pattern/selection (e.g. 2 bars repeated across 4 or 8 bars). */
function detectSubjectBars(/** @type {readonly TNote[]} */ notes, /** @type {number} */ barSteps = 16) {
  const bar = Math.max(4, barSteps || 16);
  if (!notes || !notes.length) return { fromBar: 0, toBar: 0, bars: 0, notes: [] };
  const sorted = sortNotes(notes);
  const minS = Math.min(...sorted.map(startOf));
  const maxE = Math.max(...sorted.map(x => startOf(x) + (x.l || 1)));
  const b0 = Math.max(0, Math.floor(minS / bar));
  const b1 = Math.max(b0, Math.ceil((maxE - 0.01) / bar) - 1);
  const totalBars = b1 - b0 + 1;
  const sigOf = (/** @type {number} */ startBar, /** @type {number} */ lenBars) => {
    const s0 = startBar * bar, s1 = (startBar + lenBars) * bar;
    return sorted
      .filter(x => startOf(x) >= s0 - 0.01 && startOf(x) < s1 - 0.01)
      .map(x => Math.round((startOf(x) - s0) * 10) + ':' + x.n + ':' + Math.round((x.l || 1) * 10))
      .join('|');
  };
  for (const L of [1, 2, 3, 4]) {
    if (L >= totalBars || totalBars % L !== 0) continue;
    const headSig = sigOf(b0, L);
    if (!headSig) continue;
    let repeats = true;
    for (let k = 1; k < totalBars / L; ++k) {
      if (sigOf(b0 + k * L, L) !== headSig) { repeats = false; break; }
    }
    if (repeats) {
      const cut = (b0 + L) * bar;
      const subNotes = sorted.filter(x => startOf(x) < cut - 0.01).map(x => ({ ...x }));
      return { fromBar: b0, toBar: b0 + L - 1, bars: L, notes: subNotes };
    }
  }
  return { fromBar: b0, toBar: b1, bars: totalBars, notes: sorted.map(x => ({ ...x })) };
}

/** Spell accidental `sp` (-1 flat, 0 natural/key-default, 1 sharp) according to key and harmonic context. */
function spellFor(/** @type {number} */ n, /** @type {Pick<TCtx, 'key' | 'scale'>} */ ctx, /** @type {boolean} */ dominantContext) {
  const k = pc((ctx.key || 0) + (dominantContext ? 7 : 0));
  const isMin = minorish(ctx.scale);
  const p = pc(n);
  const pcs = scalePcs({ ...ctx, key: k });
  const useFlats = isMin ? FLAT_MINOR_KEYS.has(k) : FLAT_MAJOR_KEYS.has(k);
  const BLACK = new Set([1, 3, 6, 8, 10]);
  if (!BLACK.has(p)) return 0;
  // Raised leading tone in minor (e.g. G# in A minor, F# in G minor, C# in D minor) is always spelled sharp
  if (isMin && p === pc(k + 11)) return 1;
  // Raised 4th (leading tone to dominant, e.g. D# in A minor, F# in C major, A# in E minor) is spelled sharp
  if (p === pc(k + 6)) return 1;
  if (pcs.includes(p)) return useFlats ? -1 : 1;
  // Lowered 2nd (Neapolitan) or minor 3rd/6th/7th borrowed from parallel minor: flat
  if (p === pc(k + 1) || p === pc(k + 3) || p === pc(k + 8) || p === pc(k + 10)) return -1;
  return useFlats ? -1 : 1;
}

/** Active chord pitch classes at a step, falling back to tonic triad. */
function chordPcsAt(/** @type {number} */ step, /** @type {TCtx} */ ctx) {
  const beat = ctx.beatSteps || 4;
  if (ctx.chordAt) return ctx.chordAt(step);
  if (Array.isArray(ctx.chords) && ctx.chords.length) {
    let at = 0;
    const total = ctx.chords.reduce((a, c) => a + (c.beats || 4) * beat, 0) || (ctx.barSteps || 16);
    const wrapped = total > 0 ? ((step % total) + total) % total : 0;
    for (const ch of ctx.chords) {
      const len = (ch.beats || 4) * beat;
      if (wrapped >= at && wrapped < at + len) {
        const sPcs = scalePcs(ctx);
        const degIdx = typeof ch.deg === 'number' ? ch.deg : Number(ch.deg || 0);
        const rootPc = ch.root != null ? pc(Number(ch.root)) : (sPcs[Number.isFinite(degIdx) ? degIdx : 0] ?? 0);
        const q = String(ch.q || 'MAJ').toUpperCase();
        const ivs = q.includes('DIM') ? [0, 3, 6] : q.includes('AUG') ? [0, 4, 8] : q.includes('MIN') || q === 'M' || q === 'M7' ? [0, 3, 7] : [0, 4, 7];
        return ivs.map(i => pc(rootPc + i));
      }
      at += len;
    }
  }
  const pcs = scalePcs(ctx);
  return [pcs[0] ?? 0, pcs[2 % pcs.length] ?? 4, pcs[4 % pcs.length] ?? 7];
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
function spanOf(/** @type {readonly Note[]} */ ns, /** @type {{ barSteps?: number }} */ ctx = {}) {
  if (!ns.length) return { from: 0, to: ctx.barSteps || 16, span: ctx.barSteps || 16 };
  const bar = ctx.barSteps || 16;
  // A pickup or a late attack belongs to its written bar. An offset alone
  // must not add another bar when a phrase is reversed a second time.
  const minS = Math.min(...ns.map(x => x.s));
  const maxE = Math.max(...ns.map(x => Math.min(x.s, startOf(x)) + (x.l || 1)));
  const from = Math.max(0, Math.floor(minS / bar)) * bar;
  const to = Math.max(from + bar, Math.ceil(maxE / bar) * bar);
  return { from, to, span: to - from };
}

/** Fit a line into `[lo, hi]` by minimal whole-octave shift (0 if it already fits!).
 * If `preferBelow` is finite, prefers the highest octave fitting inside `[lo, hi]` whose mean sits below `preferBelow`. */
function fitRange(/** @type {readonly TNote[]} */ ns, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ preferBelow = Infinity) {
  if (!ns.length) return [];
  const minN = Math.min(...ns.map(x => x.n));
  const maxN = Math.max(...ns.map(x => x.n));
  const avg = ns.reduce((a, x) => a + x.n, 0) / ns.length;
  /** @type {number[]} */
  const valid = [];
  for (let k = -4; k <= 4; ++k) {
    if (minN + k * 12 >= lo && maxN + k * 12 <= hi) valid.push(k);
  }
  if (valid.length) {
    if (valid.includes(0) && avg <= preferBelow) return cloneNotes(ns);
    const below = valid.filter(k => avg + k * 12 <= preferBelow);
    const pickFrom = below.length ? below : valid;
    pickFrom.sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
    const sh = (pickFrom[0] ?? 0) * 12;
    return sh === 0 ? cloneNotes(ns) : ns.map(x => ({ ...x, n: clamp(x.n + sh, 0, 127) }));
  }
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
 * @param {readonly TNote[]} notes @param {{ beatSteps?: number }} [ctx] */
function checkVoices(notes, ctx) {
  /** @type {Map<number, TNote[]>} */
  const byVoice = new Map();
  for (const x of sortNotes(notes || [])) {
    const v = clamp(Math.round(x.vc || 1), 1, 4);
    let list = byVoice.get(v);
    if (!list) { list = []; byVoice.set(v, list); }
    list.push(x);
  }
  const vIds = [...byVoice.keys()].sort((a, b) => a - b); // 1=Soprano (highest) .. 4=Bass (lowest)
  /** @type {{ step: number, rule: string, voices: number[], text: string }[]} */
  const issues = [];
  const seen = new Set();
  const addIssue = (/** @type {number} */ step, /** @type {string} */ rule, /** @type {number[]} */ voices, /** @type {string} */ text) => {
    const k = r2(step) + ':' + rule + ':' + voices.join(',');
    if (seen.has(k)) return;
    seen.add(k);
    issues.push({ step: r2(step), rule, voices, text });
  };

  // 1. SATB range check per voice
  for (const v of vIds) {
    const vName = VOICE_NAMES[v] || '';
    const range = VOICE_RANGES[vName];
    const vList = byVoice.get(v);
    if (!range || !vList) continue;
    for (const x of vList) {
      if (x.n < range[0] || x.n > range[1]) {
        addIssue(startOf(x), 'range', [v], 'Voice ' + v + ' (' + vName + ') out of range at step ' + x.s);
      }
    }
  }

  if (vIds.length < 2) {
    return { ok: issues.length === 0, issues, stats: { voices: vIds.length, parallel: 0, dissonance: 0, crossing: 0, range: issues.length } };
  }

  // Sweep attacks once. A chord may contain a parallel in an inner part.
  // Match notes by pitch order within each voice across consecutive attacks.
  const sorted = sortNotes(notes);
  const beat = ctx?.beatSteps || 4;
  /** @type {TNote[][]} */
  let sounding = [[], [], [], [], []];
  for (let i = 0; i < sorted.length;) {
    const curNote = sorted[i];
    if (!curNote) break;
    const t = r2(startOf(curNote));
    const prev = sounding;
    sounding = prev.map(list => list.filter(x => r2(startOf(x) + (x.l || 1)) > t));
    while (i < sorted.length) {
      const nextNote = sorted[i];
      if (!nextNote || !Object.is(r2(startOf(nextNote)), t)) break;
      i++;
      const bucket = sounding[clamp(Math.round(nextNote.vc || 1), 1, 4)];
      if (bucket) bucket.push(nextNote);
    }
    for (const list of sounding) list.sort((a, b) => a.n - b.n);
    const bottom = Math.min(...vIds.map(v => sounding[v]?.[0]?.n ?? 999));
    const onBeat = Math.abs(t - Math.round(t / beat) * beat) < 0.05;
    for (const high of vIds) for (const low of vIds) {
      if (low <= high) continue;
      const pair = [high, low];
      const where = ' between voices ' + high + ' and ' + low + ' at step ' + t;
      const highList = sounding[high] || [];
      const lowList = sounding[low] || [];
      for (const [ai, a] of highList.entries()) {
        for (const [bi, b] of lowList.entries()) {
          if (a.n < b.n) addIssue(t, 'crossing', pair, 'Crossing' + where);
          if (r2(startOf(a)) !== t || r2(startOf(b)) !== t) continue;
          const interval = pc(Math.abs(a.n - b.n));
          const upperFourth = interval === 5 && Math.min(a.n, b.n) > bottom;
          if (onBeat && ivKind(interval) === 'dissonant' && !upperFourth) {
            addIssue(t, 'dissonance', pair, 'Unprepared dissonance' + where);
          }
          const x = prev[high]?.[ai], y = prev[low]?.[bi];
          if (!x || !y || (a.n - x.n) * (b.n - y.n) <= 0) continue;
          if (interval !== pc(Math.abs(x.n - y.n))) continue;
          if (interval === 7 || interval === 0) {
            const label = interval === 7 ? 'Parallel fifths' : 'Parallel octaves';
            addIssue(t, 'parallel', pair, label + where);
          }
        }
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

/** Compute a true tonal or real fugue answer of `notes` in the dominant key (`key + 7`). */
function buildAnswerNotes(/** @type {readonly TNote[]} */ notes, /** @type {{ mode?: string, interval?: string, octave?: number }} */ p, /** @type {TCtx} */ ctx) {
  if (!notes.length || ctx.drums) return cloneNotes(notes);
  const sorted = sortNotes(notes);
  const tonicCtx = { ...ctx, key: pc(ctx.key || 0), scale: ctx.scale || 'MAJOR' };
  const isTonal = p.mode !== 'real';
  const downFourth = p.interval === 'fourth';
  const octOffset = Math.round(p.octave || 0);

  const interval = (downFourth ? -5 : 7) + octOffset * 12;
  const degree = (/** @type {TNote} */ x) => pc(x.n - tonicCtx.key);
  // Answer the opening dominant (including repetitions) with the tonic.
  let head = 0;
  while (head < sorted.length) {
    const hNote = sorted[head];
    if (!hNote || degree(hNote) !== 0) break;
    head++;
  }
  let end = head;
  while (end < sorted.length) {
    const eNote = sorted[end];
    if (!eNote || degree(eNote) !== 7) break;
    end++;
  }

  // A final raised fourth resolving to V establishes the dominant.
  // Answer that cadence back in the home key, including its leading tone.
  const last = sorted.length - 1;
  let cadence = last + 1;
  const lastN = sorted[last];
  const prevN = last > 0 ? sorted[last - 1] : undefined;
  if (last > 0 && lastN && prevN && degree(lastN) === 7 && degree(prevN) === 6) {
    cadence = last - 1;
    const preCad = cadence > 0 ? sorted[cadence - 1] : undefined;
    if (cadence > 0 && preCad && degree(preCad) === 2) cadence--;
  }
  const mapNote = (/** @type {TNote} */ x, /** @type {number} */ i) => {
    const mutate = isTonal && ((i >= head && i < end) || i >= cadence);
    const bestMidi = clamp(x.n + interval - (mutate ? 2 : 0), 0, 127);
    const sp = spellFor(bestMidi, tonicCtx, !mutate);
    const out = { ...x, n: bestMidi };
    if (sp) out.sp = sp; else delete out.sp;
    return out;
  };

  return sorted.map(mapNote);
}

/** Deterministically synthesize ONE singable, octave-invertible Countersubject template for `(subject, ctx)`.
 * Returns `{ leadRest, subjSpan, entries: { relT, l, degInDom, acc, v }[] }` where each note is valid BOTH
 * in dominant key above the Answer AND in tonic key above the Subject (invertible counterpoint at the octave!). */
function generateCountersubjectTemplate(/** @type {readonly TNote[]} */ subjectNotes, /** @type {TCtx} */ ctx) {
  const subj = sortNotes(subjectNotes || []);
  if (!subj.length) return { leadRest: 0, subjSpan: ctx.barSteps || 16, entries: [] };
  const bar = ctx.barSteps || 16;
  const beat = ctx.beatSteps || 4;
  const { from: sFrom, span: subjSpan } = spanOf(subj, ctx);
  const relSubj = subj.map(x => ({ ...x, s: x.s - sFrom }));
  const tonicCtx = { ...ctx, key: pc(ctx.key || 0), scale: ctx.scale || 'MAJOR' };
  const domCtx = { ...tonicCtx, key: pc(tonicCtx.key + 7), scale: tonicCtx.scale };
  const N = scalePcs(tonicCtx).length;
  const isMin = minorish(tonicCtx.scale);

  // Build dominant-key Answer (down a 4th, like Alto) and tonic-key Subject (down an octave, like Tenor)
  const relAns = buildAnswerNotes(relSubj, { mode: 'tonal', interval: 'fourth', octave: 0 }, tonicCtx);
  const headDegs = relSubj.slice(0, 3).map(x => ((toScalePos(x.n, tonicCtx).deg % N) + N) % N);
  const hasBeat2Mutation = headDegs.length >= 2 && headDegs[0] === 0 && (headDegs[1] === 4 || (headDegs[1] === 0 && headDegs[2] === 4));

  // Expressive initial rest so the entering Subject/Answer head (and any tonal mutation!) is heard clearly
  const leadRest = hasBeat2Mutation
    ? Math.min(2 * beat, Math.max(beat, subjSpan - beat))
    : beat;

  const noteAt = (/** @type {TNote[]} */ list, /** @type {number} */ t) => {
    for (let i = list.length - 1; i >= 0; --i) {
      const x = list[i];
      if (!x) continue;
      const s0 = startOf(x);
      if (t >= s0 - 1e-4 && t < s0 + (x.l || 1) - 1e-4) return x;
    }
    return null;
  };

  // Build complementary, bar-aligned rhythm for the CS over [leadRest, subjSpan)
  /** @type {{ relT: number, l: number }[]} */
  const slots = [];
  let cur = leadRest;
  let slotIdx = 0;
  while (cur < subjSpan - 1e-4) {
    const barEnd = (Math.floor(cur / bar) + 1) * bar;
    const remBar = barEnd - cur;
    const remAll = subjSpan - cur;
    const limit = Math.min(remBar, remAll);
    const sNote = noteAt(relSubj, cur);
    const subjFast = sNote && (sNote.l || beat) <= beat / 2 + 0.05;
    let dur = beat;
    if (remAll <= beat + 0.05) {
      dur = remAll;
    } else if (subjFast) {
      // Subject runs in eighths -> CS holds steady quarters (or half on strong beat if bar allows)
      dur = (Math.abs(cur % bar) < 0.05 && limit >= beat * 2 && slotIdx % 2 === 0) ? beat * 2 : Math.min(limit, beat);
    } else {
      // Subject has longer notes -> CS weaves complementary flowing eighths & quarters
      const onBeat = Math.abs(cur % beat) < 0.05;
      if (onBeat && limit >= beat && slotIdx % 3 === 1) dur = beat;
      else dur = Math.min(limit, beat / 2);
    }
    slots.push({ relT: r2(cur), l: r2(dur) });
    cur = r2(cur + dur);
    slotIdx++;
  }
  if (!slots.length) return { leadRest, subjSpan, entries: [] };

  // Candidate scale degrees in domCtx sitting cleanly above relAns (within Soprano [60, 79])
  const ansLo = Math.min(...relAns.map(x => x.n));
  const ansHi = Math.max(...relAns.map(x => x.n));
  const domPcs = scalePcs(domCtx);
  const domLtPc = pc(domCtx.key + 11);
  const baseDomDeg = toScalePos(Math.max(62, ansLo + 5), domCtx).deg;
  /** @type {{ deg: number, acc: number, domMidi: number }[]} */
  const degPool = [];
  for (let d = baseDomDeg - 2; d <= baseDomDeg + 11; ++d) {
    const m = fromScalePos(d, 0, domCtx);
    if (m >= 60 && m <= 78 && domPcs.includes(pc(m))) {
      degPool.push({ deg: d, acc: 0, domMidi: m });
    }
  }
  if (!degPool.length) degPool.push({ deg: baseDomDeg, acc: 0, domMidi: clamp(fromScalePos(baseDomDeg, 0, domCtx), 60, 78) });

  // Reference anchor in tonicCtx (one octave below Soprano -> Alto over Tenor)
  const relSubjTenor = relSubj.map(x => ({ ...x, n: x.n - 12 }));
  const tonicMidiOf = (/** @type {number} */ degInDom, /** @type {number} */ acc) => {
    // Same scale degree in tonicCtx, placed one fifth below domMidi (so Alto sits above Tenor = relSubj - 12)
    const dm = fromScalePos(degInDom, acc, domCtx);
    const modD = ((degInDom % N) + N) % N;
    const ideal = dm - 7;
    let best = ideal, dist = 99;
    for (let oct = 0; oct <= 9; ++oct) {
      const cand = fromScalePos(oct * N + modD, acc, tonicCtx);
      if (Math.abs(cand - ideal) < dist) { dist = Math.abs(cand - ideal); best = cand; }
    }
    return best;
  };

  /** Check legality of candidate against a target voice (Answer in domCtx or Subject in tonicCtx). */
  const pairCheck = (/** @type {number} */ curM, /** @type {number | null} */ prevM, /** @type {TNote[]} */ voice, /** @type {number} */ t, /** @type {number} */ dur) => {
    const oNow = noteAt(voice, t);
    const oPrev = prevM != null && t > 0 ? noteAt(voice, t - 0.02) : null;
    if (!oNow) return { ok: true, score: 0 };
    const iv = curM - oNow.n;
    // Must stay above the accompanying voice (at least unison, prefer 3rd..10th)
    if (iv < 0 || iv > 19) return { ok: false, score: -1e9 };
    const onBeat = Math.abs(t % beat) < 0.05;
    const strongBeat = Math.abs(t % bar) < 0.05 || (bar === 16 && Math.abs((t % bar) - 2 * beat) < 0.05);
    const k = ivKind(iv);
    const ivPc = pc(iv);
    let score = 0;
    if (onBeat) {
      if (k === 'dissonant') return { ok: false, score: -1e9 };
      // Invertible counterpoint at the octave: avoid bare 5th on strong beat (inverts to 4th!)
      if (strongBeat && ivPc === 7) return { ok: false, score: -1e9 };
      if (k === 'imperfect') score += 22; // 3rds and 6ths are the gold standard!
      else if (iv === 12) score += 6;
      else if (iv === 0) score -= 12;
      else score -= 4; // weak-beat 5th allowed sparingly
    } else {
      if (k === 'dissonant') {
        if (prevM == null || Math.abs(curM - prevM) > 2 || curM === prevM) return { ok: false, score: -1e9 };
        score -= 2; // stepwise passing/neighbor tone
      } else if (k === 'imperfect') {
        score += 12;
      }
    }
    // Check mid-slot attacks of the other voice (no crossing, no parallel 5/8, avoid harsh beat dissonance)
    for (const ev of voice) {
      const es = startOf(ev);
      if (es > t + 0.01 && es < t + dur - 0.01) {
        if (curM < ev.n) return { ok: false, score: -1e9 };
        if (Math.abs(es % beat) < 0.05 && ivKind(Math.abs(curM - ev.n)) === 'dissonant') {
          score -= 18;
        }
      }
    }
    // Parallel 5ths / 8ves & direct 5ths / 8ves into beats
    if (prevM != null && oPrev && prevM !== curM && oPrev.n !== oNow.n) {
      const p1 = pc(Math.abs(prevM - oPrev.n));
      const p2 = pc(Math.abs(curM - oNow.n));
      if ((p2 === 0 || p2 === 7) && p1 === p2) return { ok: false, score: -1e9 };
      const d1 = Math.sign(curM - prevM), d2 = Math.sign(oNow.n - oPrev.n);
      if (d1 === -d2) score += 14; // contrary motion!
      else if (d1 === d2 && onBeat && (p2 === 0 || p2 === 7)) return { ok: false, score: -1e9 }; // direct 5th/8ve
    }
    return { ok: true, score };
  };

  // Beam search (width 18) across slots to find a genuine, arching, invertible Countersubject melody!
  const BEAM = 18;
  /** @type {{ score: number, path: { deg: number, acc: number, domMidi: number, tonMidi: number }[] }[]} */
  let beam = [{ score: 0, path: [] }];
  const rand = rng((ctx.seed ?? 1) + 419);

  for (let si = 0; si < slots.length; ++si) {
    const sl = slots[si];
    if (!sl) continue;
    const isLast = si === slots.length - 1;
    const isPenult = si === slots.length - 2;
    const cands = degPool.slice();
    // Allow raised leading tone in minor on penultimate note approaching dominant tonic
    if (isMin && isPenult) {
      for (const base of degPool) {
        if (((base.deg % N) + N) % N === 6) {
          const rm = fromScalePos(base.deg, 1, domCtx);
          if (rm >= 60 && rm <= 78 && pc(rm) === domLtPc) cands.push({ deg: base.deg, acc: 1, domMidi: rm });
        }
      }
    }
    /** @type {{ score: number, path: { deg: number, acc: number, domMidi: number, tonMidi: number }[] }[]} */
    const nextBeam = [];
    for (const state of beam) {
      const prev = state.path.length ? state.path[state.path.length - 1] ?? null : null;
      const prev2 = state.path.length >= 2 ? state.path[state.path.length - 2] ?? null : null;
      for (const c of cands) {
        const tonM = tonicMidiOf(c.deg, c.acc);
        const ckDom = pairCheck(c.domMidi, prev ? prev.domMidi : null, relAns, sl.relT, sl.l);
        if (!ckDom.ok) continue;
        const ckTon = pairCheck(tonM, prev ? prev.tonMidi : null, relSubjTenor, sl.relT, sl.l);
        if (!ckTon.ok) continue;

        let sc = state.score + ckDom.score * 0.6 + ckTon.score * 0.6;
        if (prev) {
          const leap = Math.abs(c.domMidi - prev.domMidi);
          // Forbid tritones and augmented 2nds (e.g. Eb <-> F# in G minor!)
          if (leap === 6) continue;
          if (isMin && leap === 3 && Math.abs(c.deg - prev.deg) === 1) continue;
          // Raised leading tone MUST resolve UP by 1 semitone to the tonic!
          if (isMin && prev.acc === 1 && ((prev.deg % N) + N) % N === 6 && c.domMidi !== prev.domMidi + 1) continue;
          // If previous note was an off-beat dissonance, MUST resolve by step!
          const prevSl = slots[si - 1];
          const prevAns = prevSl ? noteAt(relAns, prevSl.relT) : null;
          if (prevAns && ivKind(Math.abs(prev.domMidi - prevAns.n)) === 'dissonant') {
            if (leap < 1 || leap > 2) continue;
          }
          if (leap === 0) sc -= (sl.l <= beat / 2 ? 36 : 18);
          else if (leap <= 2) sc += 20; // singable stepwise line
          else if (leap <= 4) sc += 8;  // expressive 3rd
          else if (leap <= 5) sc -= 2;  // 4th (sparingly)
          else if (leap <= 7) sc -= 16; // discourage big 5th leaps in CS
          else continue;
          // Discourage two leaps in a row in the same direction or zigzag leaps
          if (prev2 && Math.abs(prev.domMidi - prev2.domMidi) >= 4 && leap >= 4) sc -= 22;
          // Discourage static back-and-forth A-B-A oscillation
          if (prev2 && prev2.domMidi === c.domMidi) sc -= 14;
          // Reward stepwise recovery after a leap >= 4
          if (prev2 && Math.abs(prev.domMidi - prev2.domMidi) >= 4) {
            const dPrev = Math.sign(prev.domMidi - prev2.domMidi);
            const dNow = Math.sign(c.domMidi - prev.domMidi);
            if (dNow === -dPrev && leap <= 2) sc += 14;
          }
        } else {
          // Opening note of CS: start on a clear consonant 3rd, 6th, or tonic/dominant tone
          const dMod = ((c.deg % N) + N) % N;
          if (dMod === 0 || dMod === 2 || dMod === 4) sc += 8;
        }
        // Graceful melodic arch: gently rise toward middle, settle toward end
        const frac = slots.length > 1 ? si / (slots.length - 1) : 0.5;
        const archTarget = ansHi + 5 + Math.sin(frac * Math.PI) * 4;
        sc -= Math.abs(c.domMidi - archTarget) * 0.6;
        if (isLast) {
          const dMod = ((c.deg % N) + N) % N;
          if (dMod === 0 || dMod === 2 || dMod === 4) sc += 14;
        }
        sc += (rand() - 0.5) * 0.25;
        nextBeam.push({ score: sc, path: state.path.concat([{ deg: c.deg, acc: c.acc, domMidi: c.domMidi, tonMidi: tonM }]) });
      }
    }
    if (!nextBeam.length) {
      // A tonal mutation can require a different interval over the returning subject.
      // Relax the transposition while checking both pairs of voices.
      for (const state of beam) {
        const prev = state.path.at(-1);
        for (const c of cands) {
          const dom = pairCheck(c.domMidi, prev?.domMidi ?? null, relAns, sl.relT, sl.l);
          if (!dom.ok) continue;
          const ideal = tonicMidiOf(c.deg, c.acc);
          for (let m = 53; m <= 74; m++) {
            const ton = pairCheck(m, prev?.tonMidi ?? null, relSubjTenor, sl.relT, sl.l);
            if (!ton.ok) continue;
            const leap = prev ? Math.abs(c.domMidi - prev.domMidi) + Math.abs(m - prev.tonMidi) : 0;
            const alteration = toScalePos(m, tonicCtx).acc ? 12 : 0;
            const score = state.score + (dom.score + ton.score) / 2
              - leap - 6 * Math.abs(m - ideal) - alteration;
            nextBeam.push({ score, path: state.path.concat({ ...c, tonMidi: m }) });
          }
        }
      }
    }
    nextBeam.sort((a, b) => b.score - a.score);
    beam = nextBeam.slice(0, BEAM);
  }

  const best = beam[0];
  if (!best || !best.path.length) return { leadRest, subjSpan, entries: [] };
  /** @type {TransformCsEntry[]} */
  const entries = [];
  for (let i = 0; i < best.path.length; ++i) {
    const pt = best.path[i];
    const sl = slots[i];
    if (!pt || !sl) continue;
    entries.push({
      relT: sl.relT,
      l: sl.l,
      degInDom: pt.deg,
      acc: pt.acc,
      domMidi: pt.domMidi,
      tonMidi: pt.tonMidi,
      v: i === 0 ? 92 : (Math.abs(sl.relT % beat) < 0.05 ? 90 : 84),
    });
  }
  return { leadRest, subjSpan, entries };
}

/** Generate a rules-checked counterpoint / countersubject line against `against` voices.
 * Avoids parallel 5ths/8ves, unprepared strong-beat dissonances, voice crossings, and out-of-range pitches. */
function generateCounterpoint(/** @type {TNote[]} */ ownNotes, /** @type {TNote[]} */ againstNotes, /** @type {TransformParams} */ params, /** @type {TCtx} */ ctx) {
  if (!ownNotes.length && !againstNotes.length) return [];
  const beat = ctx.beatSteps || 4;
  const bar = ctx.barSteps || 16;
  const style = strP(params, 'style', 'countersubject');
  const ownVc = clamp(Math.round(numP(params, 'voice', 0) || (ownNotes[0]?.vc ?? 1)), 1, 4);
  const rangeParam = strP(params, 'range', 'auto');
  const rangeKey = rangeParam && rangeParam !== 'auto' ? rangeParam : (VOICE_NAMES[ownVc] || 'soprano');
  const [rLo, rHi] = VOICE_RANGES[rangeKey] || [48, 79];

  const ownEnd = ownNotes.length ? Math.max(...ownNotes.map(x => startOf(x) + (x.l || 1))) : 0;
  const againstStart = againstNotes.length ? Math.min(...againstNotes.map(startOf)) : 0;
  const againstEnd = againstNotes.length ? Math.max(...againstNotes.map(x => startOf(x) + (x.l || 1))) : ownEnd + bar * 2;
  const subjectRef = Array.isArray(ctx.subject) && ctx.subject.length ? ctx.subject : ownNotes;
  const subjSpan = subjectRef.length ? spanOf(subjectRef, ctx).span : bar * 2;

  // Group other voices by vc
  /** @type {Map<number, TNote[]>} */
  const otherVoices = new Map();
  for (const x of againstNotes || []) {
    const v = clamp(Math.round(x.vc || 1), 1, 4);
    if (v === ownVc) continue;
    let bucket = otherVoices.get(v);
    if (!bucket) { bucket = []; otherVoices.set(v, bucket); }
    bucket.push(x);
  }
  const otherAt = (/** @type {number} */ t) => {
    /** @type {{ vc: number, note: TNote }[]} */
    const out = [];
    for (const [v, list] of otherVoices.entries()) {
      for (let i = list.length - 1; i >= 0; --i) {
        const x = list[i];
        if (!x) continue;
        const s0 = startOf(x);
        if (t >= s0 - 1e-4 && t < s0 + (x.l || 1) - 1e-4) { out.push({ vc: v, note: x }); break; }
      }
    }
    return out;
  };

  // ---- Mode A: Reusable invertible Countersubject (stays the same with each entry!)
  const spanParam = numP(params, 'span', 0);
  if (style === 'countersubject' && subjectRef.length) {
    const csWinFrom = Math.ceil(ownEnd / bar - 1e-6) * bar;
    const csWinTo = spanParam > 0 ? csWinFrom + spanParam : csWinFrom + subjSpan;
    const tpl = ctx.csTemplate || generateCountersubjectTemplate(subjectRef, ctx);
    const useDom = ownVc === 1 || ownVc === 3; // Soprano over Alto (dom), Tenor over Bass (dom); Alto over Tenor (tonic)
    const octAdj = ownVc === 3 ? -12 : 0;      // Tenor sings the exact CS an octave below Soprano
    const lastOwn = ownNotes.length ? ownNotes[ownNotes.length - 1] ?? null : null;
    /** @type {TNote[]} */
    const csNotes = [];
    for (const e of tpl.entries) {
      const t = r2(csWinFrom + e.relT);
      if (t >= csWinTo - 0.01) break;
      let m = (useDom ? e.domMidi : e.tonMidi) + octAdj;
      while (m < rLo) m += 12;
      while (m > rHi) m -= 12;
      const sp = spellFor(m, ctx, useDom);
      /** @type {TNote} */
      const nt = {
        s: Math.floor(t + 1e-6),
        n: clamp(m, rLo, rHi),
        l: r2(Math.min(e.l, csWinTo - t)),
        v: e.v,
        vc: ownVc,
      };
      if (sp) nt.sp = sp;
      if (lastOwn?.track != null) nt.track = lastOwn.track;
      csNotes.push(packTime(t, nt));
    }
    return cleanVoiceNotes(cloneNotes(ownNotes).concat(csNotes));
  }

  // ---- Mode B: Rules-checked free counterpoint (with expressive rests!) or species counterpoint
  let winFrom = style === 'free' ? Math.ceil(ownEnd / bar - 1e-6) * bar : againstStart;
  let winTo = spanParam > 0 ? winFrom + spanParam : Math.max(againstEnd, winFrom + subjSpan);
  if (winTo <= winFrom + 0.05) return cloneNotes(ownNotes);

  // Build bar-aligned rhythmic grid with expressive breathing rests at new entries!
  /** @type {{ t: number, l: number }[]} */
  const slots = [];
  const stepUnit = style === 'first' ? beat : style === 'second' ? beat / 2 : style === 'fourth' ? beat : beat;
  let cur = winFrom;
  while (cur < winTo - 1e-4) {
    const barEnd = (Math.floor(cur / bar) + 1) * bar;
    const remBar = barEnd - cur;
    const remAll = winTo - cur;
    const limit = Math.min(remBar, remAll);

    // Expressive breathing rest when a new lower entry begins (lets the entering voice shine!)
    if (style === 'free' && Math.abs((cur - winFrom) % subjSpan) < 0.05) {
      const restLen = Math.min(limit, bar >= 16 ? beat * 2 : beat);
      cur = r2(cur + restLen);
      continue;
    }

    const active = otherAt(cur);
    const otherMovingFast = active.some(a => (a.note.l || beat) <= beat / 2 + 0.05);
    let dur = stepUnit;
    if (style === 'free') {
      // Calm, breathable quarters and half notes so the Subject + CS duet remains transparent!
      if (limit <= beat + 0.05) dur = limit;
      else if (otherMovingFast && limit >= beat * 2 && Math.abs((cur % bar)) < 0.05) dur = beat * 2;
      else dur = Math.min(limit, beat);
    } else {
      dur = Math.min(limit, stepUnit);
    }
    slots.push({ t: r2(cur), l: r2(dur) });
    cur = r2(cur + dur);
  }
  if (!slots.length) return cloneNotes(ownNotes);

  // Allowed scale pitches inside [rLo, rHi] (in tonic or dominant key depending on which entry is sounding!)
  const tonicPcs = scalePcs(ctx);
  const domPcs = scalePcs({ ...ctx, key: pc((ctx.key || 0) + 7) });
  const poolFor = (/** @type {number} */ t) => {
    // Entries 2 & 4 (odd multiples of subjSpan: bars 3-4, 7-8) are in dominant key; entries 1 & 3 (bars 1-2, 5-6) in tonic!
    const entryIdx = Math.floor((t + 0.01) / subjSpan);
    const useDom = entryIdx % 2 === 1;
    const pcs = useDom ? domPcs : tonicPcs;
    /** @type {number[]} */
    const p = [];
    for (let m = rLo; m <= rHi; ++m) {
      if (pcs.includes(pc(m))) p.push(m);
    }
    return { pool: p.length ? p : [Math.round((rLo + rHi) / 2)], useDom };
  };

  const lastOwn = ownNotes.length ? ownNotes[ownNotes.length - 1] ?? null : null;
  const startPitch = lastOwn ? clamp(lastOwn.n, rLo, rHi) : Math.round((rLo + rHi) / 2);
  const rand = rng((ctx.seed ?? 1) + ownVc * 97);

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

  const scorePitch = (/** @type {number} */ n, /** @type {number} */ si, /** @type {number} */ pPitch, /** @type {number} */ p2Pitch, /** @type {boolean} */ afterRest) => {
    const slot = slots[si];
    if (!slot) return -1e9;
    const t = slot.t;
    const onBeat = Math.abs(t % beat) < 0.05;
    const othersNow = otherAt(t);
    const othersBefore = (!afterRest && t > 0) ? otherAt(t - 0.02) : [];
    const midTimes = otherEventsIn(t, t + slot.l);

    if (n < rLo || n > rHi) return -1e9;
    let score = 0;

    // Hard rule: no voice crossing at onset or mid-slot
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

    // Hard rule: consonance & no parallel 5ths/8ves against EVERY sounding voice
    const lowestNow = othersNow.length ? Math.min(n, ...othersNow.map(o => o.note.n)) : n;
    for (const o of othersNow) {
      const iv = Math.abs(n - o.note.n);
      const k = ivKind(iv);
      const isUpperFourth = pc(iv) === 5 && Math.min(n, o.note.n) > lowestNow;
      if (onBeat && k === 'dissonant' && !isUpperFourth) return -1e9;
      if (!onBeat && k === 'dissonant') {
        if (afterRest || Math.abs(n - pPitch) > 2 || n === pPitch) return -1e9;
        score -= 4;
      }
      if (k === 'imperfect') score += 14;
      else if (k === 'perfect') score += (iv === 0 ? -28 : 4);

      const po = othersBefore.find(q => q.vc === o.vc);
      if (po && po.note.n !== o.note.n && pPitch !== n) {
        const p1 = pc(Math.abs(pPitch - po.note.n));
        const p2 = pc(Math.abs(n - o.note.n));
        if ((p2 === 0 || p2 === 7) && p1 === p2) return -1e9;
        const dOwn = Math.sign(n - pPitch), dOth = Math.sign(o.note.n - po.note.n);
        if (dOwn !== 0 && dOwn === -dOth) score += 10;
        else if (dOwn === dOth && onBeat && (p2 === 0 || p2 === 7)) score -= 24;
      }
      if (Math.abs(o.vc - ownVc) === 1 && iv > (ownVc === 4 || o.vc === 4 ? 19 : 14)) score -= 6;
    }

    // Penalize mid-slot unison or beat dissonance when another voice moves while we hold
    for (const mt of midTimes) {
      const mOthers = otherAt(mt);
      const lowM = Math.min(n, ...mOthers.map(q => q.note.n));
      for (const o of mOthers) {
        if (Math.abs(startOf(o.note) - mt) < 0.05) {
          const iv = Math.abs(n - o.note.n);
          if (iv === 0) score -= 18;
          if (Math.abs(mt % beat) < 0.05 && ivKind(iv) === 'dissonant' && !(pc(iv) === 5 && Math.min(n, o.note.n) > lowM)) {
            score -= 14;
          }
        }
      }
    }

    const stepDist = Math.abs(n - pPitch);
    if (!afterRest) {
      if (stepDist === 0) score -= 18;
      else if (stepDist <= 2) score += 16;
      else if (stepDist <= 4) score += 7;
      else if (stepDist === 6) return -1e9;
      else if (stepDist === 5) score += 0;
      else if (stepDist <= 7) score -= 12;
      else score -= 34;
      if (n === p2Pitch) score -= 18;
    }

    const center = (rLo + rHi) / 2 + (ownVc === 1 ? 2 : 0);
    score -= Math.abs(n - center) * 0.25;
    score += (rand() - 0.5) * 0.3;
    return score;
  };

  // Beam search (width 12) prevents local dead-ends / corner-squeezes in 4-part free counterpoint
  const FBEAM = 12;
  /** @type {{ score: number, path: { n: number, useDom: boolean }[] }[]} */
  let fBeam = [{ score: 0, path: [] }];
  for (let si = 0; si < slots.length; ++si) {
    const slot = slots[si];
    if (!slot) continue;
    const prevSlot = si > 0 ? slots[si - 1] : undefined;
    const afterRest = !prevSlot || (slot.t - (prevSlot.t + prevSlot.l)) > 0.25;
    const { pool: cands, useDom } = poolFor(slot.t);
    /** @type {{ score: number, path: { n: number, useDom: boolean }[] }[]} */
    const nextBeam = [];
    for (const st of fBeam) {
      const pPitch = st.path.length ? (st.path[st.path.length - 1]?.n ?? startPitch) : startPitch;
      const p2Pitch = st.path.length >= 2 ? (st.path[st.path.length - 2]?.n ?? pPitch) : pPitch;
      for (const cand of cands) {
        const s0 = scorePitch(cand, si, pPitch, p2Pitch, afterRest);
        if (s0 <= -1e8) continue;
        nextBeam.push({ score: st.score + s0, path: st.path.concat([{ n: cand, useDom }]) });
      }
    }
    if (!nextBeam.length) {
      // Fallback: avoid crossing, strong-beat dissonance, and parallels first, then minimize leap
      const othersNow = otherAt(slot.t);
      const othersBefore = (!afterRest && slot.t > 0) ? otherAt(slot.t - 0.02) : [];
      const onBeatFb = Math.abs(slot.t % beat) < 0.05;
      for (const st of fBeam.slice(0, 4)) {
        const pPitch = st.path.length ? (st.path[st.path.length - 1]?.n ?? startPitch) : startPitch;
        for (const cand of cands) {
          const cross = othersNow.some(o => (ownVc < o.vc && cand < o.note.n) || (ownVc > o.vc && cand > o.note.n));
          const lowFb = othersNow.length ? Math.min(cand, ...othersNow.map(o => o.note.n)) : cand;
          const diss = onBeatFb && othersNow.some(o => {
            const iv = Math.abs(cand - o.note.n);
            return ivKind(iv) === 'dissonant' && !(pc(iv) === 5 && Math.min(cand, o.note.n) > lowFb);
          });
          const par = othersNow.some(o => {
            const po = othersBefore.find(q => q.vc === o.vc);
            if (!po || po.note.n === o.note.n || pPitch === cand) return false;
            const p1 = pc(Math.abs(pPitch - po.note.n)), p2 = pc(Math.abs(cand - o.note.n));
            return (p2 === 0 || p2 === 7) && p1 === p2;
          });
          const sc = st.score + (cross ? -100000 : 0) + (diss ? -20000 : 0) + (par ? -10000 : 0) - Math.abs(cand - pPitch);
          nextBeam.push({ score: sc, path: st.path.concat([{ n: cand, useDom }]) });
        }
      }
    }
    nextBeam.sort((a, b) => b.score - a.score);
    fBeam = nextBeam.slice(0, FBEAM);
  }

  /** @type {TNote[]} */
  const generated = [];
  const chosenPath = fBeam[0]?.path || [];
  for (let si = 0; si < chosenPath.length; ++si) {
    const slot = slots[si];
    const stepChoice = chosenPath[si];
    if (!slot || !stepChoice) continue;
    const { n: bestPitch, useDom } = stepChoice;
    const sp = spellFor(bestPitch, ctx, useDom);
    /** @type {TNote} */
    const note = {
      s: Math.floor(slot.t + 1e-6),
      n: bestPitch,
      l: slot.l,
      v: clamp(Math.round((lastOwn?.v ?? 90) - 6), 48, 110),
      vc: ownVc,
    };
    if (sp) note.sp = sp;
    if (lastOwn?.track != null) note.track = lastOwn.track;
    generated.push(packTime(slot.t, note));
  }

  if (style === 'free') {
    return cleanVoiceNotes(cloneNotes(ownNotes).concat(generated));
  }
  return cleanVoiceNotes(generated);
}

/** Solve a clean 4-voice authentic cadence (bar N: predominant -> V with raised leading tone, bar N+1: I)
 * jointly across all present voices so there are ZERO parallels, ZERO crossings, and proper resolution. */
function solveCadenceNoteList(/** @type {TNote[]} */ ownNotes, /** @type {TNote[]} */ againstNotes, /** @type {TCtx} */ ctx) {
  const lastNote = ownNotes[ownNotes.length - 1];
  if (!lastNote) return [];
  const bar = ctx.barSteps || 16;
  const beat = ctx.beatSteps || 4;
  const ownVc = clamp(Math.round(ownNotes[0]?.vc || 1), 1, 4);
  const all = cloneNotes(ownNotes).concat(againstNotes || []);
  // Cadence begins on the barline right after the exposition ends (before any earlier voice already added its cadence!)
  const subjSpan = Array.isArray(ctx.subject) && ctx.subject.length ? spanOf(ctx.subject, ctx).span : bar * 2;
  const voicesPresent = new Set(all.map(x => clamp(Math.round(x.vc || 1), 1, 4)));
  const expectedExpoEnd = Math.max(bar * 2, voicesPresent.size * subjSpan);
  // Find max end among notes strictly before any existing cadence bar (>= expectedExpoEnd)
  const preCad = all.filter(x => startOf(x) < expectedExpoEnd - 0.01);
  const rawEnd = preCad.length ? Math.max(...preCad.map(x => startOf(x) + (x.l || 1))) : Math.max(...ownNotes.map(x => startOf(x) + (x.l || 1)));
  const cadStart = Math.ceil(rawEnd / bar - 1e-6) * bar;

  const k = pc(ctx.key || 0);
  const isMin = minorish(ctx.scale);
  const thirdPc = pc(k + (isMin ? 3 : 4));
  const subdomPc = pc(k + 5);
  const sixthPc = pc(k + (isMin ? 8 : 9));
  const domPc = pc(k + 7);
  const leadPc = pc(k + 11);
  const superPc = pc(k + 2);

  // Determine the last pitch before cadStart for every voice (1..4)
  /** @type {Record<number, number>} */
  const lastByVc = {};
  for (let v = 1; v <= 4; ++v) {
    const vNotes = all.filter(x => clamp(Math.round(x.vc || 1), 1, 4) === v && startOf(x) < cadStart - 0.01).sort((a, b) => startOf(a) - startOf(b));
    const tail = vNotes[vNotes.length - 1];
    if (tail) lastByVc[v] = tail.n;
  }

  // Canonical SATB chord voicings for iv/IV -> V -> I inside [lo, hi]
  // Pick a clean voice-led progression [predom, dom, tonic] per voice (S=1, A=2, T=3, B=4)
  const fit = (/** @type {number} */ pClass, /** @type {number} */ target, /** @type {number} */ lo, /** @type {number} */ hi) => {
    let best = clamp(target, lo, hi), dist = 999;
    for (let m = lo; m <= hi; ++m) {
      if (pc(m) === pClass && Math.abs(m - target) < dist) { dist = Math.abs(m - target); best = m; }
    }
    return best;
  };

  // Evaluate standard SATB authentic cadence patterns (IV/iv -> V -> I, ii6 -> V -> I, and V6/4 -> V -> I; ALL end on complete tonic triad!)
  /** @type {[[number, number, number, number], [number, number, number, number], [number, number, number, number]][]} */
  const patterns = [
    [[k, sixthPc, subdomPc, subdomPc], [leadPc, domPc, superPc, domPc], [k, domPc, thirdPc, k]],
    [[sixthPc, subdomPc, k, subdomPc], [domPc, superPc, leadPc, domPc], [domPc, thirdPc, k, k]],
    [[subdomPc, k, sixthPc, subdomPc], [superPc, leadPc, domPc, domPc], [thirdPc, k, domPc, k]],
    [[subdomPc, k, sixthPc, subdomPc], [leadPc, superPc, domPc, domPc], [k, thirdPc, domPc, k]],
    [[k, thirdPc, k, sixthPc], [leadPc, domPc, superPc, domPc], [k, domPc, thirdPc, k]],
    [[thirdPc, k, sixthPc, sixthPc], [superPc, leadPc, domPc, domPc], [thirdPc, k, domPc, k]],
    [[superPc, sixthPc, subdomPc, subdomPc], [leadPc, domPc, superPc, domPc], [k, domPc, thirdPc, k]],
    [[k, domPc, k, thirdPc], [leadPc, domPc, superPc, domPc], [k, domPc, thirdPc, k]],
    [[domPc, k, domPc, thirdPc], [superPc, leadPc, domPc, domPc], [thirdPc, k, domPc, k]],
    [[domPc, thirdPc, k, thirdPc], [domPc, superPc, leadPc, domPc], [domPc, thirdPc, k, k]],
  ];
  if (!isMin) {
    patterns.push([[subdomPc, sixthPc, superPc, superPc], [superPc, leadPc, domPc, domPc], [thirdPc, k, domPc, k]]);
    patterns.push([[sixthPc, subdomPc, superPc, superPc], [leadPc, domPc, superPc, domPc], [k, domPc, thirdPc, k]]);
  }

  /** @type {readonly [number, number][]} */
  const vRanges = [
    VOICE_RANGES.soprano || [60, 79],
    VOICE_RANGES.alto || [53, 74],
    VOICE_RANGES.tenor || [48, 67],
    VOICE_RANGES.bass || [40, 62],
  ];
  /** @type {readonly [number, number, number, number]} */
  const defaultTargets = [71, 64, 57, 46];
  const hasPar = (/** @type {readonly number[]} */ c1, /** @type {readonly number[]} */ c2) => {
    for (let i = 0; i < 4; ++i) for (let j = i + 1; j < 4; ++j) {
      const a1 = c1[i] ?? 0, a2 = c2[i] ?? 0, b1 = c1[j] ?? 0, b2 = c2[j] ?? 0;
      if (a1 === a2 || b1 === b2) continue;
      const p1 = pc(Math.abs(a1 - b1)), p2 = pc(Math.abs(a2 - b2));
      if ((p2 === 0 || p2 === 7) && p1 === p2) return true;
    }
    return false;
  };
  const hasCross = (/** @type {readonly number[]} */ ch) =>
    (ch[0] ?? 0) < (ch[1] ?? 0) || (ch[1] ?? 0) < (ch[2] ?? 0) || (ch[2] ?? 0) < (ch[3] ?? 0);

  const prevCh = [1, 2, 3, 4].map((v, i) => lastByVc[v] ?? defaultTargets[i] ?? 60);
  /** @type {[number[], number[], number[]] | null} */
  let bestChords = null;
  let bestSc = -1e12;

  for (const pat of patterns) {
    for (const sBias of [0, -12, 12]) {
      for (const tBias of [0, -12]) {
        for (const bBias of [0, -12, 12]) {
          const bias = [sBias, 0, tBias, bBias];
          const ch0 = pat[0].map((pClass, i) => {
            const rngI = vRanges[i] || [40, 79];
            return fit(pClass, (lastByVc[i + 1] ?? defaultTargets[i] ?? 60) + (bias[i] ?? 0), rngI[0], rngI[1]);
          });
          const ch1 = pat[1].map((pClass, i) => {
            const rngI = vRanges[i] || [40, 79];
            return fit(pClass, ch0[i] ?? 60, rngI[0], rngI[1]);
          });
          const ch2 = pat[2].map((pClass, i) => {
            const rngI = vRanges[i] || [40, 79];
            const c1v = ch1[i] ?? 60;
            return fit(pClass, c1v + (i === 3 && c1v > 50 ? -7 : 0), rngI[0], rngI[1]);
          });
          if (hasCross(ch0) || hasCross(ch1) || hasCross(ch2)) continue;
          if (hasPar(prevCh, ch0) || hasPar(ch0, ch1) || hasPar(ch1, ch2)) continue;
          // Forbid awkward melodic tritones in any voice entering or inside the cadence
          let badMel = false;
          for (let i = 0; i < 4; ++i) {
            const pv = prevCh[i] ?? 60, c0v = ch0[i] ?? 60, c1v = ch1[i] ?? 60, c2v = ch2[i] ?? 60;
            if (Math.abs(c0v - pv) === 6 || Math.abs(c1v - c0v) === 6 || Math.abs(c2v - c1v) === 6) badMel = true;
            if (pc(c1v) === leadPc && c2v !== c1v + 1) badMel = true;
          }
          if (badMel) continue;
          let sc = 0;
          for (let i = 0; i < 4; ++i) {
            const pv = prevCh[i] ?? 60, c0v = ch0[i] ?? 60, c1v = ch1[i] ?? 60, c2v = ch2[i] ?? 60;
            const d0 = Math.abs(c0v - pv);
            const d1 = Math.abs(c1v - c0v);
            const d2 = Math.abs(c2v - c1v);
            sc -= d0 * 1.6 + d1 * 1.2 + d2 * 1.5;
            if (i < 3 && d0 > 7) sc -= 30;
            if (i < 3 && d1 > 7) sc -= 35;
            if (i < 3 && d2 > 7) sc -= 45;
            if (i < 2 && c2v - (ch2[i + 1] ?? 0) > 12) sc -= 18;
            if (i < 2 && c1v - (ch1[i + 1] ?? 0) > 12) sc -= 12;
            if (i < 3 && c2v === (ch2[i + 1] ?? -1)) sc -= 14; // avoid unison collapse in final chord
          }
          if (sc > bestSc) { bestSc = sc; bestChords = [ch0, ch1, ch2]; }
        }
      }
    }
  }

  if (!bestChords) {
    // Guaranteed-valid fallback in SATB center
    const b1 = fit(subdomPc, 45, 40, 52), b2 = fit(domPc, b1 + 2, 40, 55), b3 = fit(k, 48, 40, 55);
    const t1 = fit(subdomPc, 55, 48, 64), t2 = fit(superPc, t1 - 2, 48, 64), t3 = fit(thirdPc, t2 + 1, 48, 64);
    const a1 = fit(sixthPc, 62, 55, 70), a2 = fit(domPc, a1 - 2, 55, 70), a3 = fit(domPc, a2, 55, 70);
    const s1 = fit(k, 72, 62, 79), s2 = fit(leadPc, s1 - 1, 62, 79), s3 = fit(k, s2 + 1, 62, 79);
    bestChords = [[s1, a1, t1, b1], [s2, a2, t2, b2], [s3, a3, t3, b3]];
  }

  const vi = ownVc - 1;
  const preDur = bar >= 16 ? beat * 2 : beat;
  const domDur = bar - preDur;
  const tonDur = bar;
  const mk = (/** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ l, /** @type {number} */ v) => {
    const sp = spellFor(n, ctx, false);
    const nt = makeNote(lastNote, t, n, l, v);
    nt.vc = ownVc;
    if (sp) nt.sp = sp; else delete nt.sp;
    return nt;
  };
  const cadNotes = [
    mk(cadStart, bestChords[0][vi] ?? lastNote.n, preDur, 92),
    mk(cadStart + preDur, bestChords[1][vi] ?? lastNote.n, domDur, 96),
    mk(cadStart + bar, bestChords[2][vi] ?? lastNote.n, tonDur, 94),
  ];
  return cleanVoiceNotes(cloneNotes(ownNotes).concat(cadNotes));
}

/** Run a registered tile by id (used by composite tiles).
 * @param {string} id @param {TNote[]} notes @param {TransformParams} params @param {TCtx} ctx @returns {TNote[]} */
function runTile(id, notes, params, ctx) {
  const tile = BY_ID[id];
  return tile ? tile.run(notes, params, ctx) : cloneNotes(notes);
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
      const amt = Math.round(numP(p, 'amount', 0));
      if (!amt) return cloneNotes(notes);
      const mode = strP(p, 'mode', 'step');
      return notes.map(x => {
        const nn = mode === 'semitone' ? clamp(x.n + amt, 0, 127) : stepBy(x.n, amt, ctx);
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
      const first = sorted[0];
      if (!first) return cloneNotes(notes);
      let anchor = first.n;
      const axis = strP(p, 'axis', 'first');
      if (axis === 'middle') {
        const lo = Math.min(...sorted.map(x => x.n)), hi = Math.max(...sorted.map(x => x.n));
        anchor = Math.round((lo + hi) / 2);
      } else if (axis === 'root') {
        const oct = Math.floor((first.n - pc(ctx.key)) / 12);
        anchor = oct * 12 + pc(ctx.key || 0);
      } else if (axis === 'note') {
        anchor = clamp(Math.round(numP(p, 'note', 60)), 0, 127);
      }
      if (strP(p, 'mode', 'diatonic') === 'chromatic') {
        return notes.map(x => ({ ...x, n: clamp(2 * anchor - x.n, 0, 127) }));
      }
      const aPos = toScalePos(anchor, ctx);
      return notes.map(x => {
        const pos = toScalePos(x.n, ctx);
        const nn = fromScalePos(2 * aPos.deg - pos.deg, 2 * aPos.acc - pos.acc, ctx);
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
      const first = sorted[0];
      if (!first) return cloneNotes(notes);
      const oct = Math.floor((first.n - pc(ctx.key)) / 12);
      const pcs = scalePcs(ctx);
      let axisDeg = oct * pcs.length;
      const axis = strP(p, 'axis', 'tonic');
      if (axis === 'dominant') axisDeg = oct * pcs.length + Math.min(4, pcs.length - 1);
      else if (axis === 'middle') {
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
      const sh = Math.round(numP(p, 'shift', 1)) * 12;
      const moved = notes.map(x => ({ ...x, n: clamp(x.n + sh, 0, 127) }));
      if (!boolP(p, 'double')) return moved;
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
      const lowP = numP(p, 'low', 48);
      const highP = numP(p, 'high', 72);
      const lo = Math.min(lowP, highP);
      const hi = Math.max(lo + 11, highP);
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
      return buildAnswerNotes(notes, {
        mode: strP(p, 'mode', 'tonal'),
        interval: strP(p, 'interval', 'fifth'),
        octave: numP(p, 'octave', 0),
      }, ctx);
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
      const beats = strP(p, 'beats', 'all');
      const to = strP(p, 'to', 'key');
      return notes.map(x => {
        if (beats === 'strong' && Math.abs(startOf(x) % beat) > 0.1) return { ...x };
        const allowed = to === 'chord' ? chordPcsAt(startOf(x), ctx) : pcs;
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
      const f = numP(p, 'factor', 1.5);
      const sorted = sortNotes(notes);
      const first = sorted[0];
      if (!first) return cloneNotes(notes);
      const a0 = toScalePos(first.n, ctx);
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
      if (strP(p, 'scope', 'phrase') === 'bar') {
        return sortNotes(notes.map(x => {
          const b0 = Math.floor(x.s / bar) * bar;
          const rel = startOf(x) - b0, l = x.l || 1;
          // A tied note belongs to its attack bar. Keep the whole duration.
          const nt = ((bar - rel - l + 0.5) % bar + bar) % bar - 0.5;
          return packTime(b0 + nt, x);
        }));
      }
      const { from, span } = spanOf(notes, ctx);
      return sortNotes(notes.map(x => {
        const rel = startOf(x) - from, l = x.l || 1;
        return packTime(from + span - rel - l, x);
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
      const f = clamp(numP(p, 'factor', 2), 1, 8);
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
      const f = clamp(numP(p, 'factor', 0.5), 0.125, 1);
      const { from, span } = spanOf(notes, ctx);
      const shrunk = notes.map(x => makeNote(x, from + (startOf(x) - from) * f, x.n, (x.l || 1) * f, x.v ?? 96));
      if (!boolP(p, 'tile')) return sortNotes(shrunk);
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
      const by = numP(p, 'steps', 0);
      if (!by) return cloneNotes(notes);
      const bar = ctx.barSteps || 16;
      if (strP(p, 'scope', 'phrase') === 'bar') {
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
      { key: 'subject', type: 'bool', def: 0 },
      { key: 'bars', type: 'num', min: 0, max: 16, step: 0.5, def: 2, unit: 'bars' },
      { key: 'beats', type: 'num', min: -16, max: 16, step: 0.5, def: 0, unit: 'beats' },
      { key: 'steps', type: 'int', min: -32, max: 32, step: 1, def: 0 },
    ],
    run(notes, p, ctx) {
      const bar = ctx.barSteps || 16, beat = ctx.beatSteps || 4;
      const delay = boolP(p, 'subject') ? spanOf(ctx.subject || notes, ctx).span : numP(p, 'bars', 0) * bar;
      const dt = delay + numP(p, 'beats', 0) * beat + numP(p, 'steps', 0);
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
      const times = clamp(Math.round(numP(p, 'times', 2)), 1, 8);
      const { span } = spanOf(notes, ctx);
      const gap = numP(p, 'gap', 0);
      const stride = gap > 0 ? gap : span;
      const fade = clamp(numP(p, 'fade', 0), 0, 100) / 100;
      const dStep = Math.round(numP(p, 'step', 0));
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
      const g = Math.max(0.25, numP(p, 'grid', 1));
      const amt = clamp(numP(p, 'amount', 100), 0, 100) / 100;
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
      const amt = clamp(numP(p, 'amount', 35), 0, 75) / 100;
      const g = numP(p, 'grid', 2); // 2 = 16th swing (odd steps), 4 = 8th swing (odd 8ths)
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
      const dist = clamp(Math.round(numP(p, 'distance', 8)), 1, 64);
      const { from, to } = spanOf(notes, ctx);
      const src = boolP(p, 'answer') && !ctx.drums ? runTile('answer', notes, { mode: 'tonal', interval: 'fifth', octave: 0 }, ctx) : cloneNotes(notes);
      const trunc = boolP(p, 'truncate');
      /** @type {TNote[]} */
      const out = [];
      for (const x of src) {
        const nt = startOf(x) + dist;
        if (trunc && nt >= to) continue;
        const nl = trunc ? Math.min(x.l || 1, Math.max(0.25, to - nt)) : (x.l || 1);
        out.push(makeNote(x, Math.max(from, nt), x.n, nl, x.v ?? 96));
      }
      return sortNotes(out);
    },
  },
  {
    id: 'humanize', family: 'time', icon: 'tx:humanize', color: FAMILIES.time.color, in: 'notes', out: 'notes',
    params: [
      { key: 'timing', type: 'int', min: 0, max: 50, step: 2, def: 16, unit: '%' },
      { key: 'velocity', type: 'int', min: 0, max: 40, step: 2, def: 14 },
    ],
    run(notes, p, ctx) {
      const rand = rng((ctx.seed ?? 1) + 313);
      const tm = clamp(numP(p, 'timing', 16), 0, 50) / 100;
      const vl = clamp(numP(p, 'velocity', 14), 0, 40);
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
      const g = clamp(numP(p, 'gate', 100), 15, 120) / 100;
      const mode = strP(p, 'mode', 'legato');
      if (mode === 'staccato') {
        return sorted.map(x => ({ ...x, l: clamp(r2((x.l || 1) * Math.min(0.5, g)), 0.25, 256), j: 3 }));
      }
      if (mode === 'gate') {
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
      const steps = clamp(Math.round(numP(p, 'steps', 16)), 2, 32);
      const hits = clamp(Math.round(numP(p, 'hits', 5)), 1, steps);
      const rot = Math.round(numP(p, 'rotate', 0));
      const mask = P && P.spread ? P.spread(hits, steps, rot) : Array.from({ length: steps }, (_, i) => ((i * hits) % steps) < hits);
      /** @type {TNote[]} */
      const src = notes.length ? sortNotes(notes) : [{ s: 0, n: ctx.drums ? 0 : 60 + pc(ctx.key || 0), l: 1, v: 100 }];
      const { from } = notes.length ? spanOf(notes, ctx) : { from: 0 };
      /** @type {TNote[]} */
      const out = [];
      let pi = 0;
      for (let i = 0; i < steps; ++i) {
        const hit = RH ? (mask[i] === true || mask[i] === 1) : !!mask[i];
        if (!hit) continue;
        const base = src[pi % src.length];
        if (!base) continue;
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
      const part = strP(p, 'part', 'head');
      if (part === 'subdivide') {
        const cuts = clamp(Math.round(numP(p, 'cuts', 2)), 2, 8);
        /** @type {TNote[]} */
        const out = [];
        for (const x of sorted) {
          const d = x.l / cuts;
          for (let k = 0; k < cuts; ++k) {
            const t = r2(startOf(x) + k * d);
            const end = r2(startOf(x) + (k + 1) * d);
            if (end > t) out.push(makeNote(x, t, x.n, end - t, x.v ?? 96));
          }
        }
        return out;
      }
      const len = Math.min(span, Math.max(2, numP(p, 'bars', 1) * bar));
      if (part === 'tail' || part === 'last') {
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
      const mode = strP(p, 'mode', 'skeleton');
      if (mode === 'every2') return sorted.filter((_, i) => i % 2 === 0);
      if (mode === 'dropWeak') return sorted.filter(x => Math.abs(startOf(x) % beat) < 0.25 || (x.v ?? 96) >= 100);
      if (mode === 'density') {
        const rand = rng((ctx.seed ?? 1) + 701);
        const keep = clamp(numP(p, 'keep', 50), 10, 100) / 100;
        return sorted.filter((_x, i) => i === 0 || rand() < keep);
      }
      // Skeleton: keep beat-anchored or longest note per beat bin and sustain to next
      /** @type {Map<string, TNote[]>} */
      const bins = new Map();
      for (const x of sorted) {
        const k = Math.floor((startOf(x) + 0.05) / beat) + ':' + (x.vc || 1);
        let bucket = bins.get(k);
        if (!bucket) { bucket = []; bins.set(k, bucket); }
        bucket.push(x);
      }
      /** @type {TNote[]} */
      const kept = [];
      for (const grp of bins.values()) {
        const on = grp.filter(q => Math.abs(startOf(q) % beat) < 0.25);
        const pick = on[0] ?? grp.reduce((a, b) => ((b.l || 1) > (a.l || 1) ? b : a));
        if (pick) kept.push({ ...pick });
      }
      const res = sortNotes(kept);
      for (let i = 0; i < res.length; ++i) {
        const x = res[i];
        if (!x) continue;
        const nxt = res.find((q, j) => j > i && (q.vc || 1) === (x.vc || 1) && startOf(q) > startOf(x) + 0.1);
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
      const beat = ctx.beatSteps || 4;
      const { from, to } = spanOf(notes, ctx);
      const fillLen = Math.min(to - from, Math.max(beat, Math.round(numP(p, 'beats', 2)) * beat));
      const cut = to - fillLen;
      const step = Math.max(0.5, beat / clamp(Math.round(numP(p, 'density', 4)), 1, 8));
      const mode = strP(p, 'mode', 'roll');
      if (mode === 'passing' && !ctx.drums) {
        return runTile('ornament', notes, { style: 'passing', amount: 2 }, ctx);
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
          ? (mode === 'snare' ? 1 : (k >= count - 2 ? 5 : 1))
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
      const style = strP(p, 'style', 'passing');
      const amount = numP(p, 'amount', 1);
      /** @type {TNote[]} */
      const out = [];
      for (let i = 0; i < sorted.length; ++i) {
        const x = sorted[i];
        if (!x) continue;
        const t0 = startOf(x), l0 = x.l || 1;
        if (l0 < 2) { out.push({ ...x }); continue; }
        const nxt = sorted.find((q, j) => j > i && (q.vc || 1) === (x.vc || 1) && startOf(q) > t0 + 0.1);
        const vel = Math.max(40, (x.v ?? 96) - 8);
        if (style === 'trill') {
          const sub = Math.max(0.5, l0 / (2 * clamp(amount || 1, 1, 3) + 2));
          const steps = Math.max(2, Math.round(l0 / sub));
          const up = stepBy(x.n, 1, ctx);
          for (let k = 0; k < steps; ++k) {
            out.push(makeNote(x, t0 + k * sub, k % 2 ? up : x.n, Math.min(sub, l0 - k * sub), k === 0 ? (x.v ?? 96) : vel));
          }
        } else if (style === 'turn' || (style === 'neighbor' && l0 >= 3)) {
          const sub = r2(Math.min(1, l0 / 4));
          const up = stepBy(x.n, 1, ctx), dn = stepBy(x.n, -1, ctx);
          if (style === 'turn') {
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
      const times = clamp(Math.round(numP(p, 'times', 3)), 1, 4);
      const stepAmt = Math.round(numP(p, 'steps', -1));
      const { span } = spanOf(notes, ctx);
      const gap = numP(p, 'gap', 0);
      const stride = gap > 0 ? gap : span;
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
      const source = strP(p, 'source', 'secondary');
      if (source === 'secondary' && Array.isArray(ctx.secondary) && ctx.secondary.length) {
        const rhythmSrc = sortNotes(ctx.secondary);
        return rhythmSrc.map((r, i) => ({ ...r, n: pitches[i % pitches.length] ?? r.n }));
      }
      if (source === 'secondary') return cloneNotes(sorted);
      if (source === 'reverse') {
        const revP = pitches.slice().reverse();
        return sorted.map((x, i) => ({ ...x, n: revP[i] ?? x.n }));
      }
      const k = ((Math.round(numP(p, 'rotate', 1)) % pitches.length) + pitches.length) % pitches.length;
      return sorted.map((x, i) => ({ ...x, n: pitches[(i + k) % pitches.length] ?? x.n }));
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
      const unit = Math.max(0.5, numP(p, 'rate', 2));
      const pattern = strP(p, 'pattern', 'up');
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
        const sl = slices[i];
        if (!sl) continue;
        const ref = sl.items[0];
        if (!ref) continue;
        const nextSl = slices[i + 1];
        const nextT = nextSl ? nextSl.t : to;
        const dur = Math.min(nextT - sl.t, Math.max(...sl.items.map(q => q.l)));
        const ps = sl.items.length >= 2
          ? [...new Set(sl.items.map(q => q.n))].sort((a, b) => a - b)
          : [ref.n, stepBy(ref.n, 2, ctx), stepBy(ref.n, 4, ctx)].sort((a, b) => a - b);
        const low = ps[0] ?? ref.n;
        const mid = ps[Math.floor(ps.length / 2)] ?? ref.n;
        const high = ps[ps.length - 1] ?? ref.n;
        const seq = pattern === 'alberti' ? [low, high, mid, high]
          : pattern === 'down' ? ps.slice().reverse()
          : pattern === 'updown' && ps.length > 2 ? [...ps, ...ps.slice(1, -1).reverse()]
          : ps;
        const cnt = Math.max(1, Math.round(dur / unit));
        const step = dur / cnt;
        for (let k = 0; k < cnt; ++k) {
          out.push(makeNote(ref, sl.t + k * step, seq[k % seq.length] ?? ref.n, step, clamp((ref.v ?? 96) + (k % 4 === 0 ? 4 : -6), 24, 127)));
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
      const lo = clamp(numP(p, 'low', 52), 1, 127), hi = clamp(numP(p, 'high', 112), 1, 127);
      const beat = ctx.beatSteps || 4;
      const shape = strP(p, 'shape', 'cresc');
      return sorted.map(x => {
        const f = clamp((startOf(x) - from) / Math.max(1, span - 1), 0, 1);
        let v = x.v ?? 96;
        if (shape === 'cresc') v = Math.round(lo + (hi - lo) * f);
        else if (shape === 'dim') v = Math.round(hi + (lo - hi) * f);
        else if (shape === 'arch') v = Math.round(lo + (hi - lo) * (f < 0.5 ? f * 2 : (1 - f) * 2));
        else if (shape === 'accent') v = Math.abs(startOf(x) % beat) < 0.1 ? hi : lo;
        else v = Math.round((lo + hi) / 2);
        return { ...x, v: clamp(v, 1, 127) };
      });
    },
  },
  {
    id: 'codetta', family: 'shape', icon: 'tx:codetta', color: FAMILIES.shape.color, in: 'notes', out: 'notes',
    params: [
      { key: 'beats', type: 'int', min: 0, max: 8, step: 1, def: 2, unit: 'beats' },
      { key: 'target', type: 'choice', choices: ['auto', 'dominant', 'tonic', 'cadence'], def: 'auto' },
    ],
    run(notes, p, ctx) {
      if (!notes.length || ctx.drums) return cloneNotes(notes);
      const target = strP(p, 'target', 'auto');
      if (target === 'cadence') {
        const against = Array.isArray(ctx.against) ? ctx.against : [];
        return solveCadenceNoteList(notes, against, ctx);
      }
      const beats = clamp(Math.round(numP(p, 'beats', 2)), 0, 8);
      if (beats === 0) return cloneNotes(notes);
      const sorted = sortNotes(notes);
      const last = sorted[sorted.length - 1];
      if (!last) return sorted;
      const pcs = scalePcs(ctx), N = pcs.length;
      const lastPos = toScalePos(last.n, ctx);
      const lastDeg = ((lastPos.deg % N) + N) % N;
      // In auto mode, only insert a codetta bridge when the subject ends off tonic/dominant
      if (target === 'auto' && (lastDeg === 0 || lastDeg === 4)) {
        return sorted;
      }
      const wantDeg = target === 'tonic' ? 0 : 4;
      const targetPc = pcs[wantDeg % N] ?? 0;
      const targetMidi = nearestIn(last.n, [targetPc]);
      const beat = ctx.beatSteps || 4;
      const startAt = r2(startOf(last) + (last.l || 1));
      const steps = Math.max(2, beats * 2);
      const unit = r2((beats * beat) / steps);
      const startDeg = lastPos.deg, endDeg = toScalePos(targetMidi, ctx).deg;
      const ownVc = clamp(Math.round(last.vc || 1), 1, 4);
      const [cLo, cHi] = VOICE_RANGES[VOICE_NAMES[ownVc] || ''] || [40, 79];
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
        const sp = spellFor(nn, ctx, target === 'dominant');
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
      if (!notes.length) return [];
      const vc = clamp(Math.round(numP(p, 'voice', 1)), 1, 4);
      const rangeParam = strP(p, 'range', 'auto');
      const rk = rangeParam === 'auto' ? (VOICE_NAMES[vc] || 'free') : rangeParam;
      const range = VOICE_RANGES[rk];
      // Voice 1 (Subject) stays EXACTLY as written (pitch & explicit spelling); lower voices stay below higher voices!
      let preferBelow = Infinity;
      if (vc > 1 && Array.isArray(ctx.against) && ctx.against.length) {
        const higher = ctx.against.filter(x => (x.vc || 1) < vc);
        if (higher.length) {
          const higherAvg = higher.reduce((a, x) => a + x.n, 0) / higher.length;
          preferBelow = higherAvg - 3;
        }
      }
      const fitted = (!ctx.drums && range)
        ? (vc === 1 ? cloneNotes(notes) : fitRange(notes, range[0], range[1], preferBelow))
        : cloneNotes(notes);
      const doSpell = boolP(p, 'spell');
      return fitted.map((x, idx) => {
        const orig = notes[idx];
        const out = { ...x, vc, track: vc - 1 };
        if (doSpell && !ctx.drums) {
          // Preserve explicit spelling on input notes (e.g. subject); otherwise spell by (inferred) key
          if (orig && orig.sp != null && orig.sp !== 0) {
            out.sp = orig.sp;
          } else {
            const sp = spellFor(out.n, ctx, false);
            if (sp) out.sp = sp; else delete out.sp;
          }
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
      const vc = clamp(Math.round(numP(p, 'voice', 2)), 1, 4);
      const sh = Math.round(numP(p, 'shift', -12));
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
      const mode = strP(p, 'mode', 'third');
      const ivs = mode === 'third' ? [2] : mode === 'sixth' ? [5] : mode === 'fifth' ? [4] : mode === 'triad' ? [2, 4] : [Math.round(numP(p, 'interval', 2))];
      const vs = clamp(numP(p, 'velScale', 85), 30, 100) / 100;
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
      const nV = clamp(Math.round(numP(p, 'voices', 4)), 3, 4);
      const style = strP(p, 'style', 'smooth');
      /** @type {TNote[]} */
      const out = [];
      /** @type {number[] | null} */
      let prevChord = null;
      for (const x of sorted) {
        const cPcs = chordPcsAt(startOf(x), ctx);
        let chord = [x.n];
        for (let k = 1; k < nV; ++k) {
          const wantPc = cPcs[k % cPcs.length] ?? 0;
          let cand = nearestIn(x.n - k * 4, [wantPc]);
          const tail = chord[chord.length - 1] ?? x.n;
          while (cand >= tail) cand -= 12;
          if (cand < 36) cand += 12;
          chord.push(cand);
        }
        chord.sort((a, b) => a - b);
        if (style === 'drop2' && chord.length >= 3) {
          const idx = chord.length - 2;
          chord[idx] = clamp((chord[idx] ?? 60) - 12, 36, 96);
          chord.sort((a, b) => a - b);
        } else if (style === 'open' && chord.length >= 3) {
          chord[1] = clamp((chord[1] ?? 60) - 12, 36, 96);
          chord.sort((a, b) => a - b);
        } else if (style === 'smooth' && prevChord) {
          const prevRef = prevChord;
          chord = chord.map((n, i) => {
            const ref = prevRef[Math.min(i, prevRef.length - 1)] ?? n;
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
      const lo = numP(p, 'low', 40), hi = Math.max(lo + 12, numP(p, 'high', 58));
      const style = strP(p, 'style', 'walking');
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
        const root = fitBass(48 + (cPcs[0] ?? 0));
        const pos = Math.round(((t - from) % bar) / beat);
        let n = root;
        if (style === 'pedal') {
          n = fitBass(48 + pc(ctx.key || 0));
        } else if (style === 'octaves') {
          n = pos % 2 === 1 ? fitBass(root + 12) : root;
        } else if (style === 'roots') {
          n = pos === 2 ? fitBass(48 + (cPcs[2 % cPcs.length] ?? 0)) : root;
        } else {
          // Walking bass: beat 1 root, beat 2 third/step, beat 3 fifth, beat 4 chromatic/diatonic approach to next root
          if (pos === 0) n = root;
          else if (pos === 1) n = fitBass(nearestIn(prev + 2, cPcs));
          else if (pos === 2) n = fitBass(48 + (cPcs[2 % cPcs.length] ?? 0));
          else {
            const nxtRoot = fitBass(48 + (nextPcs[0] ?? 0));
            const approach = nxtRoot > prev ? nxtRoot - 1 : nxtRoot + 1;
            n = fitBass(approach);
          }
        }
        prev = n;
        const sp = spellFor(n, ctx, false);
        /** @type {TNote} */
        const nt = { s: Math.round(t), n, l: beat * 0.9, v: pos === 0 ? 104 : 90, vc: 4, track: 3 };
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
      const n = clamp(Math.round(numP(p, 'n', 2)), 1, 16);
      const off = ((Math.round(numP(p, 'offset', 0)) % n) + n) % n;
      const bar = ctx.barSteps || 16;
      const sorted = sortNotes(notes);
      if (strP(p, 'unit', 'note') === 'bar') {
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
      const fromP = numP(p, 'from', 1);
      const toP = numP(p, 'to', 4);
      const a = Math.min(fromP, toP) - 1;
      const b = Math.max(fromP, toP) - 1;
      const inv = boolP(p, 'invert');
      return sortNotes(notes).filter(x => {
        const bi = Math.floor(startOf(x) / bar);
        const inside = bi >= a && bi <= b;
        return inv ? !inside : inside;
      });
    },
  },
  {
    id: 'chance', family: 'choice', icon: 'tx:chance', color: FAMILIES.choice.color, in: 'notes', out: 'notes',
    params: [
      { key: 'prob', type: 'int', min: 0, max: 100, step: 5, def: 75, unit: '%' },
    ],
    run(notes, p, ctx) {
      const prob = clamp(numP(p, 'prob', 75), 0, 100) / 100;
      if (prob >= 1) return cloneNotes(notes);
      if (prob <= 0) return [];
      const rand = rng((ctx.seed ?? 1) + 509);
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
      const thr = numP(p, 'threshold', 60);
      const when = strP(p, 'when', 'onBeat');
      return sortNotes(notes).filter(x => {
        if (when === 'high') return x.n >= thr;
        if (when === 'low') return x.n <= thr;
        if (when === 'long') return (x.l || 1) >= Math.max(1, thr / 16);
        if (when === 'short') return (x.l || 1) < Math.max(1, thr / 16);
        const on = Math.abs(startOf(x) % beat) < 0.15;
        return when === 'onBeat' ? on : !on;
      });
    },
  },
  {
    id: 'byVoice', family: 'choice', icon: 'tx:byVoice', color: FAMILIES.choice.color, in: 'voices', out: 'notes',
    params: [
      { key: 'voice', type: 'int', min: 1, max: 4, step: 1, def: 1 },
    ],
    run(notes, p) {
      const vc = clamp(Math.round(numP(p, 'voice', 1)), 1, 4);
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
      if (!AU) return cloneNotes(notes);
      const rows = 8, cols = Math.min(32, ctx.barSteps || 16);
      const low = notes.length ? Math.min(...notes.map(x => x.n)) : 60 + pc(ctx.key || 0);
      const base = toScalePos(low, ctx).deg;
      const { from } = notes.length ? spanOf(notes, ctx) : { from: 0 };
      const cells = [];
      for (const x of notes) {
        const c = ((Math.round(startOf(x) - from) % cols) + cols) % cols;
        const row = ctx.drums ? x.n : toScalePos(x.n, ctx).deg - base;
        cells.push(c + 256 * clamp(row, 0, rows - 1));
      }
      if (!notes.length) cells.push(768, 772, 1032);
      const ruleName = strP(p, 'rule', 'life');
      const rule = ruleName === 'life' ? 'B3/S23' : ruleName.replace('rule', 'W');
      const sim = AU.begin({ rule, rows, cols, wrap: 1, seed: ctx.seed ?? 1, cells });
      const frame = sim.frame(clamp(Math.round(numP(p, 'steps', 2)), 1, 8)).cells;
      /** @type {TNote[]} */
      const out = [];
      const maxNotes = Math.max(4, Math.round((rows * cols * clamp(numP(p, 'density', 50), 10, 90)) / 200));
      for (let c = 0; c < cols; ++c) {
        for (let r = 0; r < rows; ++r) {
          if (!frame[r * cols + c]) continue;
          const n = ctx.drums ? r : fromScalePos(base + r, 0, ctx);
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
      return !boolP(p, 'dedupe') ? sortNotes(cloneNotes(notes)) : cleanVoiceNotes(notes);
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
      return runTile('repeat', notes, { times: numP(p, 'times', 2), gap: numP(p, 'delay', 0), fade: 0, step: numP(p, 'step', 0) }, ctx);
    },
  },
  {
    id: 'program', family: 'flow', icon: 'tx:program', color: FAMILIES.flow.color, in: 'notes', out: 'notes',
    params: [
      { key: 'ref', type: 'str', def: '' },
    ],
    run(notes, p, ctx) {
      const ref = strP(p, 'ref', '').trim();
      if (!ref || !ctx.runProgram) return cloneNotes(notes);
      const target = ctx.library && ctx.library[ref];
      if (!target) throw new Error('Unknown program ' + ref);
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
      const amt = clamp(numP(p, 'amount', 50), 0, 100);
      if (amt === 0 || !notes.length) return cloneNotes(notes);
      const k = strP(p, 'kind', 'echo');
      // Musical note-level realization of Canvas sticky moods/effects
      if (k === 'echo') return runTile('repeat', notes, { times: amt > 60 ? 3 : 2, gap: 4, fade: 45, step: 0 }, ctx);
      if (k === 'bright' || k === 'happy') return runTile('harmonize', notes, { mode: 'third', velScale: Math.round(50 + amt * 0.4) }, ctx);
      if (k === 'warm' || k === 'dark') return runTile('octave', notes, { shift: -1, double: amt > 40 ? 1 : 0 }, ctx);
      if (k === 'space' || k === 'dreamy') return runTile('legato', notes, { mode: 'legato', gate: Math.round(90 + amt * 0.2) }, ctx);
      if (k === 'sad') return runTile('dynamics', notes, { shape: 'dim', low: 45, high: Math.round(70 + amt * 0.3) }, ctx);
      return cloneNotes(notes);
    },
  },
];

/** @type {Record<string, TTile>} */
const BY_ID = Object.fromEntries(LIST.map(t => [t.id, t]));

/** Merge tile defaults with partial params. */
function defaultsOf(/** @type {string} */ id, /** @type {TransformParams} */ given = {}) {
  const tile = BY_ID[id];
  /** @type {TransformParams} */
  const out = {};
  if (!tile) return { ...given };
  for (const pr of tile.params) {
    const val = given ? given[pr.key] : undefined;
    out[pr.key] = val !== undefined ? val : pr.def;
  }
  return out;
}

/** @type {S88TransformTilesApi} */
const api = {
  FAMILIES,
  VOICE_RANGES,
  VOICE_NAMES,
  LIST,
  BY_ID,
  get: (/** @type {string} */ id) => Object.hasOwn(BY_ID, id) ? (BY_ID[id] ?? null) : null,
  byFamily: (/** @type {string} */ fam) => LIST.filter(t => t.family === fam),
  defaultsOf,
  inferSubjectKey,
  detectSubjectBars,
  generateCountersubjectTemplate,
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
