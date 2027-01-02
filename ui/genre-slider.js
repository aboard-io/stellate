// STELLATE 88 Genre Slider (docs/GENRE-SLIDER.md): a pure module with no DOM and no global
// mutable state. Given a song, a target genre (or a mixture of two genres), per-layer positions
// (0..100) and a seed, returns a new valid song and a plain-language account of what changed and
// why. Defines window.S88GenreSlider (and module.exports in Node).
(function (/** @type {any} */ root) {
'use strict';

/** @type {readonly { id: GenreSliderLayerId, name: string, window: [number, number] }[]} */
const LAYERS = Object.freeze([
  { id: 'feel',        name: 'Feel',           window: [5, 55] },
  { id: 'drums',       name: 'Drums',          window: [10, 60] },
  { id: 'bass',        name: 'Bass',           window: [15, 65] },
  { id: 'harmony',     name: 'Harmony',        window: [25, 75] },
  { id: 'scale',       name: 'Scale & tuning', window: [35, 85] },
  { id: 'ornament',    name: 'Ornament',       window: [45, 90] },
  { id: 'instruments', name: 'Instruments',    window: [55, 95] },
  { id: 'formMix',     name: 'Form & mix',     window: [65, 100] },
]);

/** @type {readonly GenreSliderLayerId[]} */
const LAYER_IDS = Object.freeze(LAYERS.map(l => l.id));

const DEGREES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MODAL_SCALES = new Set(['SHUR', 'HOMAYUN', 'CHAHARGAH', 'HIJAZ', 'PELOG']);
const TUNE_DIALS = [
  'graces', 'trills', 'turns', 'melisma', 'slides', 'bends', 'tremolo',
  'lilt', 'swells', 'accents', 'rubato', 'pauses',
];

/** @param {number} v @param {number} a @param {number} b */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** @param {number} a @param {number} n */
const mod = (a, n) => ((a % n) + n) % n;
/** @template T @param {T} x @returns {T} */
const clone = x => JSON.parse(JSON.stringify(x));
/** @param {number} a @param {number} b @param {number} t */
const lerp = (a, b, t) => a + (b - a) * t;

/** Deterministic hash in [0, 2^32) from integers/strings. @param {...(number | string)} parts */
function hash(...parts) {
  let h = 2166136261;
  for (const p of parts) {
    const s = String(p);
    for (let i = 0; i < s.length; ++i) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return (h ^ (h >>> 15)) >>> 0;
}

/** @param {...(number | string)} parts */
const h01 = (...parts) => (hash(...parts) % 100000) / 100000;

/** @param {GenreSliderDeps | undefined} deps */
function resolveDeps(deps) {
  const M = deps?.M || root.S88;
  const band = deps?.band || M?.band;
  const S = deps?.S || root.S88Schema;
  if (!M || !band) throw new Error('S88GenreSlider needs S88 and S88.band');
  return { M, band, S };
}
const sendsOf = () => root.S88SendsToBuses || require('./os/doc/sends-to-buses.js');

/** @param {number} pos
 * @param {Partial<Record<GenreSliderLayerId, number>> | null} [overrides]
 * @param {Record<string, number>} [crossings] */
function layerPositions(pos, overrides, crossings = {}) {
  const p = clamp(Math.round(Number(pos) || 0), 0, 100);
  /** @type {Record<GenreSliderLayerId, number>} */
  const out = {
    feel: 0, drums: 0, bass: 0, harmony: 0,
    scale: 0, ornament: 0, instruments: 0, formMix: 0,
  };
  for (const l of LAYERS) {
    if (p && overrides && overrides[l.id] != null && Number.isFinite(Number(overrides[l.id]))) {
      out[l.id] = clamp(Math.round(Number(overrides[l.id])), 0, 100);
    } else if (p <= 0) {
      out[l.id] = 0;
    } else if (p >= 100) {
      out[l.id] = 100;
    } else {
      const [lo, hi] = l.window;
      const mid = crossings[l.id] ?? (lo + hi) / 2;
      const half = (hi - lo) / 2;
      // Compress only the half that would run off an end of the ruler.
      const width = Math.min(half, p < mid ? mid : 100 - mid);
      out[l.id] = clamp(Math.round(50 + 50 * (p - mid) / Math.max(1, width)), 0, 100);
    }
  }
  return out;
}

/** Meter pulse descriptor from a song. @param {any} song @param {any} band */
function songPulse(song, band) {
  const m = song?.meter;
  if (m && m.num && m.den) {
    const id = Array.isArray(m.groups) && m.groups.length
      ? m.groups.join('')
      : String(m.num) + String(m.den);
    const found = band.meters?.find((/** @type {any} */ x) => x.id === id);
    if (found) return found;
    const stepPerBeat = m.den === 8 ? 2 : m.den === 2 ? 8 : 4;
    const groups = Array.isArray(m.groups) && m.groups.length
      ? m.groups.map((/** @type {number} */ g) => g * stepPerBeat)
      : m.num === 6 && m.den === 8 ? [6, 6]
      : m.num === 9 && m.den === 8 ? [6, 6, 6]
      : m.num === 12 && m.den === 8 ? [3, 3, 3, 3]
      : Array(m.num).fill(stepPerBeat);
    let steps = 0;
    const starts = groups.map((/** @type {number} */ g) => { const at = steps; steps += g; return at; });
    return {
      id, name: (m.groups?.length ? m.groups.join('+') : m.num) + '/' + m.den,
      steps: Math.max(4, steps), beat: groups[0] || 4, starts, block: 1,
      transport: Math.max(4, steps),
    };
  }
  if (song?.band?.meter) return band.pulse(song.band.meter);
  const lens = (song?.tracks || [])
    .flatMap((/** @type {any} */ t) => (t.patterns || []).map((/** @type {any} */ p) => p.len))
    .filter((/** @type {number} */ n) => n > 0);
  if (lens.length && lens.every((/** @type {number} */ n) => n % 12 === 0 && n % 16 !== 0)) {
    return band.pulse('34');
  }
  return band.pulse('44');
}

/** Convert a BandPulse into a schema-valid song.meter object. @param {any} pulse */
function pulseToSongMeter(pulse) {
  const id = String(pulse.id || '44');
  if (id === '44') return { num: 4, den: 4 };
  if (id === '34') return { num: 3, den: 4 };
  if (id === '24') return { num: 2, den: 4 };
  if (id === '54') return { num: 5, den: 4 };
  if (id === '68') return { num: 6, den: 8 };
  if (id === '98') return { num: 9, den: 8 };
  if (id === '128') return { num: 12, den: 8 };
  if (id === '38') return { num: 3, den: 8 };
  if (id === '58') return { num: 5, den: 8, groups: [2, 3] };
  if (id === '78') return { num: 7, den: 8, groups: [2, 2, 3] };
  if (id === '322') return { num: 7, den: 8, groups: [3, 2, 2] };
  if (id === '2223') return { num: 9, den: 8, groups: [2, 2, 2, 3] };
  if (id === '3223') return { num: 10, den: 8, groups: [3, 2, 2, 3] };
  if (id === '22322') return { num: 11, den: 8, groups: [2, 2, 3, 2, 2] };
  const m = /^(\d+)\/(\d+)$/.exec(pulse.name || '');
  return m ? { num: +m[1], den: +m[2] } : { num: 4, den: 4 };
}

/** Identify track roles (0 drums, 1 bass, 2 chords, 3 lead) and the song's tune skeleton. */
/** @param {any} song @param {any} band */
function extractTune(song, band) {
  const tracks = song.tracks || [];
  const raw = band.membersOf ? band.membersOf(song) : tracks.map(() => -1);
  const roles = raw.slice();
  const pitched = tracks
    .map((/** @type {any} */ t, /** @type {number} */ i) => ({ t, i }))
    .filter((/** @type {any} */ x) => x.t.mode !== 3 && x.t.mode !== 4 &&
      (x.t.patterns || []).some((/** @type {any} */ p) => (p.notes || []).length > 0));

  /** @param {any} tr */
  const meanPitch = tr => {
    const ns = (tr.patterns || []).flatMap((/** @type {any} */ p) => p.notes || []);
    return ns.length ? ns.reduce((/** @type {number} */ a, /** @type {any} */ n) => a + n.n, 0) / ns.length : 0;
  };

  let leadTrack = roles.indexOf(3);
  if (leadTrack < 0 || !pitched.some((/** @type {any} */ x) => x.i === leadTrack)) {
    if (pitched.length) {
      leadTrack = pitched.slice().sort((/** @type {any} */ a, /** @type {any} */ b) =>
        meanPitch(b.t) - meanPitch(a.t))[0].i;
    } else leadTrack = -1;
    if (leadTrack >= 0) roles[leadTrack] = 3;
  }

  let bassTrack = roles.indexOf(1);
  if (bassTrack < 0 || bassTrack === leadTrack) {
    const others = pitched.filter((/** @type {any} */ x) =>
      x.i !== leadTrack && roles[x.i] !== 3 && roles[x.i] !== 2);
    const byName = others.find((/** @type {any} */ x) =>
      /BASS|LEFT HAND|CELLO|DRONE|LOW/i.test(x.t.name || ''));
    if (byName) bassTrack = byName.i;
    else if (others.length) {
      bassTrack = others.slice().sort((/** @type {any} */ a, /** @type {any} */ b) =>
        meanPitch(a.t) - meanPitch(b.t))[0].i;
    } else bassTrack = -1;
    if (bassTrack >= 0) roles[bassTrack] = 1;
  }

  let chordsTrack = roles.indexOf(2);
  if (chordsTrack === leadTrack || chordsTrack === bassTrack) chordsTrack = -1;
  if (chordsTrack < 0) {
    const cand = pitched.find((/** @type {any} */ x) =>
      x.i !== leadTrack && x.i !== bassTrack && roles[x.i] !== 3 && roles[x.i] !== 1);
    if (cand) { chordsTrack = cand.i; roles[chordsTrack] = 2; }
  }

  const pulse = songPulse(song, band);
  const strongSet = new Set(pulse.starts);
  /** @type {Array<{ pat: number, bar: number, s: number, n: number, phraseEnd: boolean }>} */
  const skeleton = [];
  /** @type {Map<number, number[]>} */
  const barPcs = new Map();

  if (leadTrack >= 0) {
    const tr = tracks[leadTrack];
    (tr.patterns || []).forEach((/** @type {any} */ pat, /** @type {number} */ pi) => {
      const byStep = /** @type {Map<number, any>} */ (new Map());
      for (const nt of pat.notes || []) {
        const prev = byStep.get(nt.s);
        if (!prev || nt.n > prev.n) byStep.set(nt.s, nt);
      }
      const top = [...byStep.values()].sort((a, b) => a.s - b.s);
      const bars = Math.max(1, Math.ceil((pat.len || pulse.steps) / pulse.steps));
      for (let b = 0; b < bars; ++b) {
        const b0 = b * pulse.steps, b1 = b0 + pulse.steps;
        const inBar = top.filter(nt => nt.s >= b0 && nt.s < b1);
        const strong = inBar.filter(nt => strongSet.has(mod(nt.s - b0, pulse.steps)));
        const pick = strong.length ? strong : inBar.slice(0, 1);
        const end = b === bars - 1 || (b + 1) % 4 === 0;
        const last = inBar[inBar.length - 1];
        if (end && last && !pick.includes(last)) pick.push(last);
        for (const nt of pick) {
          const phraseEnd = (b === bars - 1 || (b + 1) % 4 === 0) &&
            nt === pick[pick.length - 1];
          skeleton.push({ pat: pi, bar: b, s: nt.s, n: nt.n, phraseEnd });
          const pcs = barPcs.get(b) || [];
          pcs.push(mod(nt.n, 12));
          barPcs.set(b, pcs);
        }
      }
    });
  }

  return { leadTrack, bassTrack, chordsTrack, roles, pulse, skeleton, barPcs };
}

/** Measure strong-beat contour preservation between original and transformed song. */
/** @param {any} orig @param {any} next @param {any} band */
function measureContour(orig, next, band) {
  const a = extractTune(orig, band);
  const sa = a.skeleton;
  const dst = songPulse(next, band);
  const tr = next.tracks[a.leadTrack];
  const tops = (tr?.patterns || []).map((/** @type {any} */ pat) => {
    const byStep = new Map();
    for (const n of pat.notes) byStep.set(n.s, Math.max(n.n, byStep.get(n.s) ?? -1));
    return byStep;
  });
  const aligned = sa.map(x => tops[x.pat]?.get(mapTime(x.s, a.pulse, dst)));
  let matched = 0, total = 0;
  let phraseEndsKept = true;
  for (let i = 0; i < sa.length; i++) {
    const present = aligned[i] != null;
    const first = !i || sa[i].pat !== sa[i - 1].pat;
    const same = present && (first || (aligned[i - 1] != null &&
      Math.sign(sa[i].n - sa[i - 1].n) === Math.sign(aligned[i] - aligned[i - 1])));
    if (!first || sa.length === 1 || !present) {
      total++;
      if (same) matched++;
    }
    if (sa[i].phraseEnd && (!same || Math.abs(aligned[i] - sa[i].n) > 2)) {
      phraseEndsKept = false;
    }
  }
  return { matched, total, ratio: total ? matched / total : 1, phraseEndsKept };
}

/** Pick the main non-empty pattern from a built reference song. @param {any} ref @param {number} t */
function mainPattern(ref, t) {
  if (t < 0 || !ref?.tracks?.[t]) return null;
  const pats = ref.tracks[t].patterns || [];
  const counts = /** @type {Map<number, number>} */ (new Map());
  for (const sec of ref.sections || []) {
    const sc = (ref.scenes || []).find((/** @type {any} */ x) => x.id === sec.scene);
    const p = sc?.pats?.[t];
    if (p != null && p >= 0 && (pats[p]?.notes?.length || 0) > 0) {
      counts.set(p, (counts.get(p) || 0) + sec.bars * (sec.repeat || 1));
    }
  }
  const best = [...counts].sort((a, b) => b[1] - a[1])[0];
  return best ? pats[best[0]] : pats.find((/** @type {any} */ p) => (p.notes || []).length > 0) || pats[0] || null;
}

/** Build a pure target descriptor from one genre or a mixture of two genres. */
/** @param {GenreSliderDeps | undefined} deps @param {GenreSliderTargetSpec} spec @param {number} [seed] */
function makeTarget(deps, spec, seed = 1) {
  if (spec && typeof spec === 'object' && 'isTarget' in spec && spec.isTarget) return spec;
  const { M, band, S } = resolveDeps(deps);
  const sd = (seed | 0) || 1;
  const rawA = typeof spec === 'string' ? spec : (spec.genre || spec.primary || 'JAZZ');
  const rawB = typeof spec === 'string' ? '' : (spec.blendGenre || spec.secondary || '');
  const nameA = String(rawA).toUpperCase().trim();
  const nameB = String(rawB || '').toUpperCase().trim();
  const wPct = nameB && nameB !== nameA
    ? clamp(Math.round(Number(typeof spec === 'object' ? (spec.blendAmount ?? spec.mix ?? 50) : 0)), 0, 100)
    : 0;
  if (wPct === 100) return makeTarget(deps, nameB, seed);
  const gA = band.genre(nameA);
  if (!gA) throw new Error('Unknown genre: ' + nameA);
  const gB = wPct > 0 ? band.genre(nameB) : null;
  if (wPct > 0 && !gB) throw new Error('Unknown blend genre: ' + nameB);

  // (read as a file is: a band's sounds and effects are written short, and a song that is open takes only whole ones)
  /** @param {string} genre */
  const built = genre => S.readSong(band.build(null, { genre, seed: sd }));
  const refA = built(nameA);
  const refB = gB ? built(nameB) : null;
  const w = wPct / 100;

  const scaleA = band.scaleOfGenre(nameA) || 'MAJOR';
  const scaleB = gB ? (band.scaleOfGenre(nameB) || 'MINOR') : scaleA;
  // (the tuning is the built song's own: a scale's name in the machine is only its nearest twelve keys)
  const bMicro = !!(refB && (refB.tuning || MODAL_SCALES.has(scaleB)));
  const aMicro = !!(refA.tuning || MODAL_SCALES.has(scaleA));

  // Scale & tuning: modal/microtonal secondary wins once weight >= 25% (e.g. Jazz + Dastgah -> SHUR)
  const useBScale = gB && (aMicro === bMicro ? w >= 0.5 : bMicro ? w >= 0.25 : w > 0.75);
  const scale = useBScale ? scaleB : scaleA;
  const tuning = clone((useBScale ? refB : refA).tuning || null);

  // Tempo (log-BPM) & swing
  const bpmA = refA.bpm || gA.bpm || 120;
  const bpmB = refB ? (refB.bpm || gB.bpm || 120) : bpmA;
  const bpm = clamp(Math.round(Math.exp(lerp(Math.log(bpmA), Math.log(bpmB), w))), 40, 220);
  const swingA = refA.swing || 50, swingB = refB ? (refB.swing || 50) : swingA;
  const swing = clamp(Math.round(
    gB && swingA > 54 && swingB <= 53 ? lerp(swingA, Math.max(54, swingB), w * 0.55)
      : lerp(swingA, swingB, w)
  ), 50, 75);
  const swingDiv = w > 0.6 && refB ? (refB.swingDiv || 16) : (refA.swingDiv || 16);

  // Meter: primary governs up to 60%, secondary above
  const meterId = w > 0.6 && gB ? (gB.meter || '44') : (gA.meter || '44');
  const pulse = band.pulse(meterId);

  // Role tracks from refA and refB, sending to the buses of the one whose mix it is
  const share = gB ? band.productionShare(gA.year, gB.year, wPct) : 0;
  const later = gA.year && gB?.year && gA.year !== gB.year ? gB.year > gA.year : nameB < nameA;
  const mixRef = refB && (share > 50 || (share === 50 && later)) ? refB : refA;
  /** @param {any} ref @param {number} t */
  const taken = (ref, t) => { const tr = clone(ref.tracks[t]); if (ref !== mixRef) tr.sends = sendsOf().sent(tr.sends, sendsOf().like(ref, mixRef), mixRef.buses.length); return tr; };
  /** @param {any} ref */
  const byRole = ref => {
    const m = band.membersOf(ref), out = [-1, -1, -1, -1];
    m.forEach((/** @type {number} */ r, /** @type {number} */ t) => {
      if (r >= 0 && out[r] < 0) out[r] = t;
    });
    return out;
  };
  const rA = byRole(refA), rB = refB ? byRole(refB) : [-1, -1, -1, -1];
  const hasDrumsA = rA[0] >= 0 && !!mainPattern(refA, rA[0])?.notes?.length;
  const hasDrumsB = !!(refB && rB[0] >= 0 && mainPattern(refB, rB[0])?.notes?.length);
  const drumRef = (hasDrumsB && (!hasDrumsA || w >= 0.65)) ? refB : (hasDrumsA ? refA : null);
  const drumTrackIdx = drumRef === refB ? rB[0] : (drumRef ? rA[0] : -1);
  const drumTrack = drumRef && drumTrackIdx >= 0 ? taken(drumRef, drumTrackIdx) : null;
  const drumPattern = drumRef && drumTrackIdx >= 0 ? clone(mainPattern(drumRef, drumTrackIdx)) : null;

  // Bass & chords & lead reference tracks (when mixing Jazz + Dastgah at 35..75%, keep rhythm section
  // from primary and colour chords/lead from secondary)
  /** @param {number} role */
  const pickTrack = role => {
    const tA = rA[role] >= 0 ? taken(refA, rA[role]) : null;
    const tB = refB && rB[role] >= 0 ? taken(refB, rB[role]) : null;
    if (!tB) return tA ? clone(tA) : null;
    if (!tA) return clone(tB);
    if (role === 0) return drumTrack ? clone(drumTrack) : clone(tA);
    if (role === 1) return w >= 0.7 ? clone(tB) : clone(tA);
    if (role === 2) return w >= 0.35 ? clone(tB) : clone(tA);
    return w >= 0.6 ? clone(tB) : clone(tA);
  };
  const roleTracks = [pickTrack(0), pickTrack(1), pickTrack(2), pickTrack(3)];

  // Chord style: keep harmonic richness when blending with a modal/drone genre
  const chordRich = (/** @type {string} */ c) => ({ PLAIN: 0, DOM7: 1, SEVENS: 2, NINE: 3, JAZZ: 4 }[c] ?? 0);
  const chordStyle = gB && w >= 0.7 && chordRich(gB.chord) >= chordRich(gA.chord)
    ? gB.chord
    : (gB && chordRich(gB.chord) > chordRich(gA.chord) && w >= 0.35 ? gB.chord : (gA.chord || 'PLAIN'));

  // Merged dials (weighted union of both genres' dials)
  /** @type {Record<string, number>} */
  const dials = {};
  const dA = gA.dials || {}, dB = gB?.dials || {};
  for (const k of new Set([...Object.keys(dA), ...Object.keys(dB)])) {
    const va = dA[k] ?? 0, vb = dB[k] ?? 0;
    const v = Math.round(gB ? (va * (1 - w * 0.5) + vb * Math.min(1, w * 1.4)) : va);
    if (v > 0) dials[k] = clamp(v, 0, 100);
  }

  // Bass & comping styles
  const bassStyle = (w >= 0.7 && gB?.bassline?.style) || gA.bassline?.style ||
    (gA.walk ? 'walking' : gB?.practice === 'flexible' && w >= 0.7 ? 'drone' : 'root');
  const compStyle = (w >= 0.65 && gB?.comping?.style) || gA.comping?.style || 'plain';
  const plan = (w >= 0.6 && gB?.plan) || gA.plan || 'SONG';
  const buses = clone(mixRef.buses || []);
  const mix = clone(mixRef.mix || {});
  // Programs are local to the reference. Bind them only on the destination.
  delete mix.inserts;
  delete mix.joins;
  const producer = mixRef === refB ? gB : gA;
  const strips = (mixRef === refB ? rB : rA).map((/** @type {number} */ i) => i < 0 ? null : mixRef.tracks[i]);

  const name = gB ? `${nameA} + ${nameB} (${wPct}%)` : nameA;
  return {
    isTarget: true,
    name,
    primaryName: nameA,
    secondaryName: gB ? nameB : '',
    blendAmount: wPct,
    bpm,
    swing,
    swingDiv,
    pulse,
    meter: pulseToSongMeter(pulse),
    scale,
    tuning,
    chordStyle,
    bassStyle,
    compStyle,
    plan,
    dials,
    hasDrums: !!(drumTrack && drumPattern && drumPattern.notes.length),
    drumTrack,
    drumPattern,
    roleTracks,
    strips, producer,
    buses,
    mix,
    genreA: gA,
    genreB: gB,
    style: gA.style || band.styleOf?.(gA) || 'pop',
    idiomProg: (band.genreSequences?.(nameA, { scale }) || []).slice(0, 3),
    secondaryProg: gB ? (band.genreSequences?.(nameB, { scale }) || []).slice(0, 2) : [],
    M,
    band,
  };
}

// ===================================================================== Layer 1: Feel & Meter
/** Map a step inside one bar monotonically from srcPulse to dstPulse (docs/GENRE-SLIDER.md). */
/** @param {number} step @param {any} src @param {any} dst */
function remapBarStep(step, src, dst) {
  const s = clamp(Math.round(step), 0, Math.max(0, src.steps - 1));
  if (src.steps === dst.steps && src.id === dst.id) return s;
  // 3/4 (12) -> 4/4 (16): beat 1 [0..3] -> [0..7], beat 2 [4..7] -> [8..11], beat 3 [8..11] -> [12..15]
  if (src.id === '34' && dst.id === '44') {
    if (s < 4) return s * 2;
    return s + 4;
  }
  // 3/4 (12) -> 6/8 (12): beat 1 [0..3] -> [0..5], beat 2 [4..7] -> [6..8], beat 3 [8..11] -> [9..11]
  if (src.id === '34' && dst.id === '68') {
    if (s < 4) return Math.round((s / 4) * 6);
    if (s < 8) return 6 + Math.round(((s - 4) * 3) / 4);
    return 9 + Math.round(((s - 8) * 3) / 4);
  }
  // 4/4 (16) -> 3/4 (12): beats 1-2 [0..7] -> [0..7], beats 3-4 [8..15] -> [8..11]
  if (src.id === '44' && dst.id === '34') {
    if (s < 8) return s;
    return 8 + Math.floor((s - 8) / 2);
  }
  // 4/4 (16) -> 6/8 (12): beats 1-2 [0..7] -> [0..5], beats 3-4 [8..15] -> [6..11]
  if (src.id === '44' && dst.id === '68') {
    if (s < 8) return Math.round((s * 6) / 8);
    return 6 + Math.round(((s - 8) * 6) / 8);
  }
  // 6/8 (12) -> 4/4 (16): pulse 1 [0..5] -> beats 1-2 [0..7], pulse 2 [6..11] -> beats 3-4 [8..15]
  if (src.id === '68' && dst.id === '44') {
    if (s < 6) return Math.floor((s * 8) / 6);
    return 8 + Math.floor(((s - 6) * 8) / 6);
  }
  // General monotonic group mapping spanning the full target bar
  const sg = src.starts || [0], dg = dst.starts || [0];
  let gi = 0;
  for (let i = 0; i < sg.length; ++i) if (s >= sg[i]) gi = i;
  const s0 = sg[gi], s1 = gi + 1 < sg.length ? sg[gi + 1] : src.steps;
  const dgi = Math.floor(gi * dg.length / sg.length);
  const next = Math.floor((gi + 1) * dg.length / sg.length);
  const d0 = dg[dgi], d1 = dg[next] ?? dst.steps;
  const frac = (s - s0) / Math.max(1, s1 - s0);
  return clamp(Math.floor(d0 + frac * (d1 - d0)), 0, dst.steps - 1);
}

/** @param {number} s @param {any} src @param {any} dst */
function mapTime(s, src, dst) {
  return Math.floor(s / src.steps) * dst.steps + remapBarStep(s % src.steps, src, dst);
}

/** @param {any} pat @param {any} srcPulse @param {any} dstPulse */
function remapPatternMeter(pat, srcPulse, dstPulse) {
  const at = (/** @type {number} */ s) => mapTime(s, srcPulse, dstPulse);
  const newLen = Math.max(at(pat.len), at(pat.len - 1) + 1);
  for (const nt of pat.notes) {
    const end = nt.s + nt.l;
    const start = at(nt.s);
    const whole = Math.floor(end);
    const stop = lerp(at(whole), at(whole + 1), end - whole);
    nt.l = clamp(stop - start, 1, 256);
    nt.s = start;
  }
  if (Array.isArray(pat.lanes)) {
    pat.lanes = pat.lanes.map((/** @type {any} */ l) => {
      const targetSteps = l.steps || newLen;
      const old = l.vals || [];
      if (!old.length) return { ...l, vals: Array(targetSteps).fill(-1) };
      const vals = Array.from({ length: targetSteps }, (_, i) =>
        old[Math.min(old.length - 1, Math.floor((i * old.length) / targetSteps))]);
      return { ...l, vals };
    });
  }
  if (Array.isArray(pat.subs) && pat.subs.length) {
    pat.subs = pat.subs
      .filter((/** @type {any} */ u) => u && u.s + u.len <= newLen);
  }
  pat.len = newLen;
}

/** @param {any} out @param {any} target @param {number} v @param {any} tune */
function applyFeel(out, target, v, tune) {
  if (v <= 0) return { id: 'feel', name: 'Feel', pos: 0, changed: false, summary: 'Original feel kept.' };
  const f = v / 100;
  const parts = [];
  const oldBpm = out.bpm || 120;
  const newBpm = root.S88.bpmIn(Math.round(Math.exp(lerp(Math.log(oldBpm), Math.log(target.bpm), f))));
  if (newBpm !== oldBpm) {
    out.bpm = newBpm;
    parts.push(`tempo ${oldBpm} → ${newBpm} BPM`);
  }
  if (v >= 20) {
    const sf = clamp((v - 20) / 80, 0, 1);
    const oldSwing = out.swing || 50;
    const newSwing = clamp(Math.round(lerp(oldSwing, target.swing, sf)), 50, 75);
    if (newSwing !== oldSwing) {
      out.swing = newSwing;
      parts.push(`swing ${oldSwing}% → ${newSwing}%`);
    }
  }
  if (v >= 50) {
    if (out.swingDiv !== target.swingDiv) {
      out.swingDiv = target.swingDiv;
      parts.push(`swing on 1/${target.swingDiv}`);
    }
    if (target.pulse.id !== tune.pulse.id) {
      const srcP = tune.pulse, dstP = target.pulse;
      // A pattern cannot exceed 256 steps. Keep the source meter rather than cut a tail.
      const fits = out.tracks.every((/** @type {any} */ tr) => tr.mode === 4 ||
        tr.patterns.every((/** @type {any} */ p) =>
          mapTime(p.len, srcP, dstP) <= 256 && mapTime(p.len - 1, srcP, dstP) < 256));
      if (!fits) return {
        id: 'feel', name: 'Feel', pos: v, changed: !!parts.length, summary: parts.join(', '),
      };
      for (const tr of out.tracks) {
        if (tr.mode === 4) continue;
        for (const pat of tr.patterns || []) remapPatternMeter(pat, srcP, dstP);
      }
      const ratio = dstP.transport / Math.max(1, srcP.transport);
      for (const sec of out.sections || []) {
        sec.bars = clamp(Math.round((sec.bars || 4) * ratio), 1, 256);
      }
      out.meter = clone(target.meter);
      if (out.band) out.band.meter = dstP.id;
      const rule = srcP.id === '34' && dstP.id === '44'
        ? 'beat 1 held across beats 1–2, beats 2–3 on 3–4'
        : srcP.id === '34' && dstP.id === '68'
          ? 'grouped into two dotted pulses (0, 6)'
          : 'accents mapped to target pulses';
      parts.push(`meter ${srcP.name} → ${dstP.name} (${rule})`);
    }
  }
  return {
    id: 'feel',
    name: 'Feel',
    pos: v,
    changed: parts.length > 0,
    summary: parts.length ? parts.join('; ') : 'Feel aligned with target.',
  };
}

// ===================================================================== Layer 2: Drums
/** @param {any} out @param {any} target @param {number} v @param {any} M @param {any} band @param {number} seed */
function applyDrums(out, target, v, M, band, seed) {
  if (v <= 0) return { id: 'drums', name: 'Drums', pos: 0, changed: false, summary: 'Original drums kept.' };
  const pulse = songPulse(out, band);
  const barSteps = pulse.steps;
  let drumIdx = out.tracks.findIndex((/** @type {any} */ t) => t.mode === 3);

  // Case A: target has drums
  if (target.hasDrums && target.drumPattern) {
    if (v < 20) {
      return { id: 'drums', name: 'Drums', pos: v, changed: false, summary: 'Waiting for entry (20%).' };
    }
    let addedTrack = false;
    if (drumIdx < 0 && out.tracks.length < (M.MAX_TRACKS || 32)) {
      const baseKit = target.drumTrack?.kit
        ? clone(target.drumTrack.kit)
        : Array.from({ length: 8 }, (_, k) => Object.assign(M.patch({}), { name: 'PAD ' + (k + 1), note: 36 + k }));
      const newTr = M.newTrack(out.tracks.length, {
        name: 'DRUMS',
        mode: 3,
        kit: baseKit,
        patch: clone(baseKit[0]),
        level: target.drumTrack?.level ?? 76,
        sends: [0, 0, 12],
        follow: 'OFF',
      });
      const firstLen = out.tracks[0]?.patterns?.[0]?.len || barSteps;
      newTr.patterns = [{ name: 'DRUMS', len: clamp(firstLen, barSteps, 256), notes: [], mangles: [], lanes: [] }];
      newTr.cur = 0;
      out.tracks.push(newTr);
      drumIdx = out.tracks.length - 1;
      for (const sc of out.scenes || []) {
        sc.pats = (sc.pats || []).concat([0]);
        if (Array.isArray(sc.padMute)) sc.padMute.push(0);
      }
      for (const sec of out.sections || []) {
        if (Array.isArray(sec.pc)) sec.pc.push(-1);
      }
      addedTrack = true;
    }
    if (drumIdx < 0) {
      return { id: 'drums', name: 'Drums', pos: v, changed: false, summary: 'Track limit reached.' };
    }

    const tr = out.tracks[drumIdx];
    const srcNotes = clone(target.drumPattern.notes || []);
    const srcLen = target.drumPattern.len || 16;
    const srcPulse = target.pulse;

    const lanes = new Set([3, 4, 6, 7]); // timekeeper: hat, open hat, rim, bell
    let stageDesc = 'timekeeper (hat/ride/rim)';
    if (v >= 40) { lanes.add(1); lanes.add(2); stageDesc = 'timekeeper + backbeat'; }
    if (v >= 65) { lanes.add(0); stageDesc = 'timekeeper + backbeat + kick'; }
    if (v >= 85) { lanes.add(5); stageDesc = 'full groove + fills'; }

    const includeGhosts = v >= 85;
    for (const pat of tr.patterns || []) {
      const pLen = pat.len || barSteps;
      const keepExisting = addedTrack
        ? []
        : (pat.notes || []).filter((/** @type {any} */ nt) => !lanes.has(nt.n));
      /** @type {any[]} */
      const nextNotes = keepExisting.slice();
      const bars = Math.max(1, Math.floor(pLen / barSteps));
      for (let b = 0; b < bars; ++b) {
        const srcBar = (b * srcPulse.steps) % srcLen;
        for (const nt of srcNotes) {
          if (!lanes.has(nt.n)) continue;
          if (!includeGhosts && (nt.v || 100) < 52) continue;
          if (nt.s < srcBar || nt.s >= srcBar + srcPulse.steps) continue;
          const sIn = nt.s - srcBar;
          const mapped = srcPulse.steps === barSteps ? sIn : remapBarStep(sIn, srcPulse, pulse);
          const at = b * barSteps + mapped;
          if (at < 0 || at >= pLen) continue;
          nextNotes.push(M.note({
            s: at,
            n: clamp(nt.n, 0, Math.max(0, (tr.kit?.length || 8) - 1)),
            l: 1,
            v: clamp(Math.round(nt.v || 90), 1, 127),
            o: clamp(nt.o || 0, -48, 48),
          }));
        }
      }
      // Guarantee non-empty drum pattern
      if (!nextNotes.length) {
        const hat = Math.min(3, Math.max(0, (tr.kit?.length || 8) - 1));
        for (let s = 0; s < pLen; s += Math.max(2, pulse.beat)) {
          nextNotes.push(M.note({ s, n: hat, l: 1, v: s % barSteps === 0 ? 84 : 64 }));
        }
      }
      const seen = new Set();
      pat.notes = nextNotes
        .sort((a, b) => a.s - b.s || a.n - b.n)
        .filter(nt => {
          const k = nt.s + ':' + nt.n;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
    }
    return {
      id: 'drums',
      name: 'Drums',
      pos: v,
      changed: true,
      summary: (addedTrack ? 'Added kit: ' : 'Shifted to ') + stageDesc + '.',
    };
  }

  // Case B: target is drumless (e.g. Dastgah)
  if (drumIdx < 0) {
    return { id: 'drums', name: 'Drums', pos: v, changed: false, summary: 'Target is drumless; kept acoustic.' };
  }
  const tr = out.tracks[drumIdx];
  let desc = 'untouched';
  for (const pat of tr.patterns || []) {
    const orig = pat.notes || [];
    if (!orig.length) continue;
    let kept = orig;
    if (v >= 85) {
      // Never empty an existing part: keep a soft frame/rim pulse on bar downbeats
      const rim = Math.min(6, Math.max(0, (tr.kit?.length || 8) - 1));
      kept = [M.note({ s: 0, n: rim, l: 1, v: 26 })];
      desc = 'thinned to a quiet downbeat pulse (target is drumless)';
    } else if (v >= 60) {
      kept = orig.filter((/** @type {any} */ nt) => nt.s % barSteps === 0 && nt.n !== 5);
      if (!kept.length) kept = [M.note({ ...orig[0], v: 36 })];
      desc = 'thinned to downbeats only';
    } else if (v >= 35) {
      kept = orig.filter((/** @type {any} */ nt) => nt.n !== 5 && nt.n !== 2 && (nt.v || 100) >= 55);
      if (!kept.length) kept = orig.slice(0, 1);
      desc = 'dropped toms, claps, and ghost hits';
    } else {
      kept = orig.filter((/** @type {any} */ nt) => nt.n !== 5 || h01(seed, nt.s, 7) > 0.5);
      if (!kept.length) kept = orig.slice(0, 1);
      desc = 'softened fills';
    }
    pat.notes = kept;
  }
  return { id: 'drums', name: 'Drums', pos: v, changed: true, summary: desc[0].toUpperCase() + desc.slice(1) + '.' };
}

// ===================================================================== Scale & Chord Helpers
/** @param {any} M @param {string} scaleName */
function scaleSteps(M, scaleName) {
  return M.scaleSteps(scaleName) || [0, 2, 4, 5, 7, 9, 11];
}

/** Witness note (shahed) relative semitone(s) for a scale. @param {string} scaleName */
function witnessRel(scaleName) {
  if (scaleName === 'SHUR') return 5; // 4th degree (shahed of Dastgah-e Shur)
  if (scaleName === 'HIJAZ') return 5;
  if (scaleName === 'HOMAYUN' || scaleName === 'CHAHARGAH') return 7;
  if (scaleName === 'PELOG') return 7;
  return 7; // dominant / 5th in standard 7-note modes
}

/** Nearest MIDI pitch in `steps` around `key`, breaking ties to preserve contour direction. */
/** @param {number} n @param {number} key @param {number[]} steps @param {number} dir */
function snapToSteps(n, key, steps, dir) {
  const pc = mod(n - key, 12);
  if (steps.includes(pc)) return clamp(n, 0, 127);
  for (let d = 1; d <= 6; ++d) {
    const downOk = n >= d && steps.includes(mod(pc - d, 12));
    const upOk = n + d <= 127 && steps.includes(mod(pc + d, 12));
    if (downOk && upOk) {
      return clamp(dir < 0 ? n - d : n + d, 0, 127);
    }
    if (downOk) return clamp(n - d, 0, 127);
    if (upOk) return clamp(n + d, 0, 127);
  }
  return clamp(n, 0, 127);
}

/** Move `n` by `k` steps inside `steps` around `key`. */
/** @param {number} n @param {number} k @param {number} key @param {number[]} steps */
function stepInScale(n, k, key, steps) {
  let cur = snapToSteps(n, key, steps, k);
  const dir = Math.sign(k);
  let left = Math.abs(k);
  while (left > 0 && cur > 0 && cur < 127) {
    cur += dir;
    if (steps.includes(mod(cur - key, 12))) left--;
  }
  return snapToSteps(cur, key, steps, -dir);
}

/** Root pitch class of a chord in a song. @param {any} ch @param {any} song @param {any} M */
function chordRootPc(ch, song, M) {
  if (ch.root) {
    const letter = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[String(ch.root[0]).toUpperCase()] ?? 0;
    const acc = ch.root[1] === 'b' ? -1 : ch.root[1] === '#' ? 1 : 0;
    return mod(letter + acc, 12);
  }
  const steps = scaleSteps(M, song.scale || 'MAJOR');
  const deg7 = steps.length === 7 ? steps : [0, 2, 4, 5, 7, 9, 11];
  const m = /^(b|#)?([ivIV]+)$/.exec(ch.deg || 'I');
  const di = m ? Math.max(0, DEGREES.indexOf(m[2].toUpperCase())) : 0;
  const acc = m && m[1] === 'b' ? -1 : m && m[1] === '#' ? 1 : 0;
  return mod((song.key || 0) + deg7[di] + acc, 12);
}

/** Chord pitch classes for a chord. @param {any} ch @param {any} song @param {any} M */
function chordPcs(ch, song, M) {
  const pc = chordRootPc(ch, song, M);
  const iv = root.S88Chords.intervals(ch.q);
  return iv.map((/** @type {number} */ x) => mod(pc + x, 12));
}

/** Whether a candidate chord fits a bar's strong-beat tune pitch classes without a minor-2nd clash. */
/** @param {number[]} cPcs @param {number[]} tunePcs */
function chordFitsTune(cPcs, tunePcs) {
  if (!tunePcs.length) return true;
  for (const tp of tunePcs) {
    const minDist = Math.min(...cPcs.map(cp => {
      const d = mod(tp - cp, 12);
      return Math.min(d, 12 - d);
    }));
    if (minDist === 1) return false; // harsh minor 2nd clash against a strong-beat tune note
  }
  return true;
}

/** Each accent is a chord member or a ninth, eleventh or thirteenth above the root.
 * @param {number[]} pcs @param {number[]} accents */
function coversTune(pcs, accents) {
  return chordFitsTune(pcs, accents) && accents.every(p =>
    pcs.includes(p) || [2, 5, 9].includes(mod(p - pcs[0], 12)));
}

/** Put a pitch class into a MIDI range [lo, hi]. @param {number} pc @param {number} lo @param {number} hi */
function pitchInRange(pc, lo, hi) {
  let n = lo + mod(pc - lo, 12);
  while (n > hi) n -= 12;
  while (n < lo) n += 12;
  return clamp(n, 0, 127);
}

// ===================================================================== Layer 3: Bass
/** @param {any} out @param {any} target @param {number} v @param {any} tune @param {any} M @param {any} band @param {number} seed */
function applyBass(out, target, v, tune, M, band, seed) {
  if (v <= 33) return {
    id: 'bass', name: 'Bass', pos: v, changed: false, summary: 'Original bass kept.' };
  const bi = tune.bassTrack;
  if (bi < 0 || !out.tracks[bi]) {
    return { id: 'bass', name: 'Bass', pos: v, changed: false, summary: 'No separate bass part to move.' };
  }
  const tr = out.tracks[bi];
  const pulse = songPulse(out, band);
  const barSteps = pulse.steps;
  const beat = Math.max(2, pulse.beat);
  const steps = scaleSteps(M, out.scale || 'MAJOR');
  const key = out.key || 0;
  const isDrone = /drone/i.test(target.bassStyle || '') ||
    target.primaryName === 'DASTGAH' ||
    (target.secondaryName === 'DASTGAH' && target.blendAmount >= 70);
  const isWalking = /walk|two/i.test(target.bassStyle || '') || target.primaryName === 'JAZZ';

  const prog = out.progs?.[0]?.chords || [];
  const bpb = Math.max(1, pulse.transport / 4);
  /** @param {number} bar @param {number} fallbackPc */
  const barRoot = (bar, fallbackPc) => {
    if (!prog.length || (prog.length === 1 && prog[0].beats >= 12)) return fallbackPc;
    const totalBeats = prog.reduce((/** @type {number} */ a, /** @type {any} */ c) => a + (c.beats || 4), 0) || 4;
    let pos = (bar * bpb) % totalBeats;
    for (const c of prog) {
      if (pos < (c.beats || 4)) return chordRootPc(c, out, M);
      pos -= (c.beats || 4);
    }
    return chordRootPc(prog[0], out, M);
  };

  let stage = 'articulation lean';
  for (const pat of tr.patterns || []) {
    const orig = (pat.notes || []).slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.s - b.s || a.n - b.n);
    if (!orig.length) continue;
    const pLen = pat.len || barSteps;
    const bars = Math.max(1, Math.floor(pLen / barSteps));

    if (v <= 66) {
      /** @type {any[]} */
      const next = [];
      for (let b = 0; b < bars; ++b) {
        const b0 = b * barSteps, b1 = b0 + barSteps;
        const inBar = orig.filter((/** @type {any} */ nt) => nt.s >= b0 && nt.s < b1);
        const anchor = inBar[0] || orig[0];
        const rootN = pitchInRange(mod(anchor.n, 12), 36, 55);
        const nextBar = orig.find((/** @type {any} */ nt) => nt.s >= b1 && nt.s < b1 + barSteps);
        const nextRoot = nextBar ? pitchInRange(mod(nextBar.n, 12), 36, 55) : rootN;
        if (isDrone) {
          next.push(M.note({ s: b0, n: rootN, l: barSteps, v: 82 }));
        } else {
          for (let s = 0; s < barSteps; s += beat) {
            const biStep = Math.floor(s / beat);
            let n = rootN;
            if (biStep === 1) n = stepInScale(rootN, 2, key, steps);
            else if (biStep === 2) n = stepInScale(rootN, 4, key, steps);
            else if (biStep >= 3) n = stepInScale(nextRoot, nextRoot >= rootN ? -1 : 1, key, steps);
            next.push(M.note({ s: b0 + s, n: clamp(n, 33, 60), l: Math.max(1, beat - (isWalking ? 0 : 1)), v: biStep ? 82 : 94 }));
          }
        }
      }
      pat.notes = next.filter(n => n.s < pLen);
      stage = isDrone ? 'sustained roots on strong beats' : 'strong-beat roots with target rhythm';
    } else {
      /** @type {any[]} */
      const next = [];
      for (let b = 0; b < bars; ++b) {
        const b0 = b * barSteps;
        const inBar = orig.filter((/** @type {any} */ nt) => nt.s >= b0 && nt.s < b0 + barSteps);
        const fallbackPc = mod((inBar[0] || orig[0]).n, 12);
        const pc = barRoot(b, fallbackPc);
        const nextPc = barRoot((b + 1) % bars, fallbackPc);
        const rootN = pitchInRange(pc, 36, 53);
        const nextRoot = pitchInRange(nextPc, 36, 53);
        if (isDrone) {
          const home = pitchInRange(key, 36, 48);
          next.push(M.note({ s: b0, n: home, l: barSteps, v: 80 }));
        } else if (isWalking) {
          const beats = Math.max(2, Math.floor(barSteps / beat));
          for (let k = 0; k < beats; ++k) {
            const s = b0 + k * beat;
            let n = rootN;
            if (k === 1) n = stepInScale(rootN, (hash(seed, b, 1) % 2) ? 2 : 1, key, steps);
            else if (k === 2) n = stepInScale(rootN, 4, key, steps);
            else if (k === beats - 1) n = stepInScale(nextRoot, nextRoot > rootN ? -1 : 1, key, steps);
            next.push(M.note({ s, n: clamp(n, 33, 60), l: beat, v: k === 0 ? 96 : 84 }));
          }
        } else {
          const fifth = stepInScale(rootN, 4, key, steps);
          next.push(M.note({ s: b0, n: rootN, l: Math.min(beat, barSteps), v: 96 }));
          const mid = Math.min(barSteps - 2, Math.floor(barSteps / 2));
          if (mid > 0) next.push(M.note({ s: b0 + mid, n: fifth, l: Math.max(1, beat - 1), v: 86 }));
          if (barSteps >= 12) {
            const lead = barSteps - 2;
            next.push(M.note({ s: b0 + lead, n: stepInScale(nextRoot, -1, key, steps), l: 2, v: 80 }));
          }
        }
      }
      pat.notes = next.filter(n => n.s < pLen);
      stage = isDrone ? 'modal drone bass' : isWalking ? 'walking bass on active chord roots' : 'target groove bass on chord roots';
    }
  }
  return { id: 'bass', name: 'Bass', pos: v, changed: true, summary: stage[0].toUpperCase() + stage.slice(1) + '.' };
}

// ===================================================================== Layer 4: Harmony
/** Respell chord quality in target vocabulary without clashing against strong-beat tune notes. */
/** @param {any} ch @param {string} style @param {number[]} tunePcs @param {any} song @param {any} M */
function respellSafe(ch, style, tunePcs, song, M) {
  const q0 = ch.q || 'MAJ';
  const { minor, dim, dominant, open } = root.S88Chords.family(q0);
  if (open) return q0;
  const dom = dominant || /^V$/i.test(ch.deg || '');
  const cands = style === 'JAZZ'
    ? (dim ? ['M7B5', 'DIM'] : minor ? ['M7', 'MIN9', 'M6', 'MIN'] : dom ? ['7', '9', 'MAJ'] : ['MAJ7', '6', 'ADD9', 'MAJ'])
    : style === 'NINE'
      ? (dim ? ['M7B5', 'DIM'] : minor ? ['MIN9', 'M7', 'MIN'] : dom ? ['9', '7', 'MAJ'] : ['ADD9', 'MAJ7', 'MAJ'])
      : style === 'SEVENS'
        ? (dim ? ['M7B5', 'DIM'] : minor ? ['M7', 'MIN'] : dom ? ['7', 'MAJ'] : ['MAJ7', 'MAJ'])
        : style === 'DOM7'
          ? (dim ? ['M7B5', 'DIM'] : minor ? ['M7', 'MIN'] : ['7', 'MAJ'])
          : (dim ? ['DIM'] : minor ? ['MIN'] : ['MAJ']);
  for (const cand of cands) {
    const test = { ...ch, q: cand };
    if (chordFitsTune(chordPcs(test, song, M), tunePcs)) return cand;
  }
  return q0;
}

/** @param {any} out @param {any} target @param {number} v @param {any} tune @param {any} M @param {any} band */
function applyHarmony(out, target, v, tune, M, band) {
  if (v < 25) return {
    id: 'harmony', name: 'Harmony', pos: v, changed: false, summary: 'Original harmony kept.',
  };
  const pulse = songPulse(out, band);
  const bpb = Math.max(1, pulse.transport / 4);
  const steps = scaleSteps(M, out.scale || 'MAJOR');
  const key = out.key || 0;
  const isModal = MODAL_SCALES.has(target.scale) &&
    (!target.secondaryName || target.blendAmount >= 65);

  // Ensure progs exists; if it's a single placeholder chord on a multi-bar piece, infer per-bar diatonic chords
  if (!Array.isArray(out.progs) || !out.progs.length) {
    out.progs = [{ id: 'p1', name: 'HOME', chords: [{ deg: 'I', q: 'MAJ', inv: 0, beats: bpb }] }];
  }
  const firstProg = out.progs[0];
  if (v >= 60 && firstProg.chords.length <= 1 && tune.barPcs.size >= 2) {
    const nBars = Math.min(8, Math.max(4, tune.barPcs.size));
    /** @type {any[]} */
    const inferred = [];
    for (let b = 0; b < nBars; ++b) {
      const tPcs = tune.barPcs.get(b) || [key];
      const degOrder = b === nBars - 1 ? [0] : b === nBars - 2 ? [4, 1, 3, 0] : [0, 3, 4, 5, 1, 2];
      let chosen = { ...firstProg.chords[0], beats: bpb };
      for (const di of degOrder) {
        if (di >= steps.length) continue;
        const deg = DEGREES[di];
        const third = mod(steps[(di + 2) % steps.length] - steps[di], 12);
        const q = third === 3 ? 'MIN' : 'MAJ';
        const cand = { deg, q, inv: 0, beats: bpb };
        const pcs = chordPcs(cand, out, M);
        if (coversTune(pcs, tPcs)) {
          chosen = cand;
          break;
        }
      }
      inferred.push(chosen);
    }
    firstProg.chords = inferred;
  }

  let respelled = 0, reharmed = 0;
  if (v >= 25) {
    for (const pr of out.progs) {
      pr.chords.forEach((/** @type {any} */ ch, /** @type {number} */ ci) => {
        const tPcs = tune.barPcs.get(ci) || [];
        const qNew = respellSafe(ch, target.chordStyle, tPcs, out, M);
        if (qNew !== ch.q) { ch.q = qNew; respelled++; }
      });
    }
  }

  if (v >= 60) {
    // Stage 3: idiomatic reharmonisation under the kept tune where tune notes allow
    const jazzIdiom = [
      { deg: 'II', q: 'M7' }, { deg: 'V', q: '7' }, { deg: 'I', q: 'MAJ7' }, { deg: 'VI', q: 'M7' },
    ];
    const modalIdiom = [
      { deg: 'I', q: 'MIN' }, { deg: 'bII', q: 'MAJ' }, { deg: 'I', q: 'MIN' }, { deg: 'VII', q: 'MAJ' },
    ];
    const idiom = isModal ? modalIdiom : jazzIdiom;
    for (const pr of out.progs) {
      const len = pr.chords.length;
      pr.chords.forEach((/** @type {any} */ ch, /** @type {number} */ ci) => {
        if (ci === len - 1) return; // keep phrase-end cadence arrival anchored
        const tPcs = tune.barPcs.get(ci) || [];
        const cand = idiom[ci % idiom.length];
        const test = { ...ch, deg: cand.deg, root: '', q: cand.q };
        const safeQ = respellSafe(test, target.chordStyle, tPcs, out, M);
        const pcs = chordPcs({ ...test, q: safeQ }, out, M);
        if (coversTune(pcs, tPcs)) {
          if (ch.deg !== cand.deg || ch.q !== safeQ) {
            ch.deg = cand.deg;
            delete ch.root;
            ch.q = safeQ;
            reharmed++;
          }
        }
      });
    }
  }

  // Keep song.prog text synced with progs[0]
  if (out.progs[0]?.chords?.length) {
    const text = out.progs[0].chords.map((/** @type {any} */ ch) => root.S88Chords.symbol(ch, out)).join(' ');
    out.prog = {
      text: text.slice(0, 4000),
      bars: clamp(Math.round((out.progs[0].chords[0].beats || 4) / 4), 1, 16),
    };
  }

  // Update dedicated chords/comping track (never the lead tune track)
  const ci = tune.chordsTrack;
  if (ci >= 0 && out.tracks[ci] && ci !== tune.leadTrack && v >= 35) {
    const tr = out.tracks[ci];
    const barSteps = pulse.steps;
    const isSyncComp = /jazz|comp|skank|latin/i.test(target.compStyle || '');
    for (const pat of tr.patterns || []) {
      const pLen = pat.len || barSteps;
      const bars = Math.max(1, Math.floor(pLen / barSteps));
      /** @type {any[]} */
      const notes = [];
      for (let b = 0; b < bars; ++b) {
        const ch = out.progs[0].chords[b % out.progs[0].chords.length];
        const pcs = chordPcs(ch, out, M).slice(0, 4);
        const hits = isSyncComp && barSteps >= 12 ? [0, 6, Math.min(barSteps - 2, 10)] : [0, Math.floor(barSteps / 2)];
        for (const hs of hits) {
          const at = b * barSteps + hs;
          if (at >= pLen) continue;
          for (const pc of pcs) {
            notes.push(M.note({ s: at, n: pitchInRange(pc, 52, 68), l: isSyncComp ? 2 : Math.max(2, Math.floor(barSteps / 2)), v: hs === 0 ? 78 : 66 }));
          }
        }
      }
      if (notes.length) pat.notes = notes;
    }
    tr.follow = 'DEGREE';
  }
  // Only the harmony layer changes chord follow. Protect every designated lead.
  out.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ i) => {
    if (tune.roles[i] === 3) tr.follow = 'OFF';
  });

  const parts = [];
  if (respelled) parts.push(`respelled ${respelled} chord${respelled === 1 ? '' : 's'} (${target.chordStyle.toLowerCase()})`);
  if (reharmed) parts.push(`reharmonised ${reharmed} bar${reharmed === 1 ? '' : 's'} under the kept tune`);
  if (!parts.length) parts.push('kept chords consonant under the tune');
  const txt = parts.join('; ');
  return { id: 'harmony', name: 'Harmony', pos: v, changed: respelled > 0 || reharmed > 0 || v >= 35, summary: txt[0].toUpperCase() + txt.slice(1) + '.' };
}

// ===================================================================== Layer 5: Scale & Tuning
// Find a path through nearby scale degrees for the source accents. A greedy snap can turn
// a rising semitone into a repeated note. A cadence must also land near its original pitch.
/** @param {any} tune @param {any} pulse @param {number} key @param {number[]} steps */
function tunePath(tune, pulse, key, steps) {
  /** @typedef {{ pitch:number, cost:number, prev?:Point }} Point */
  /** @type {Map<number, Map<number, number>>} */
  const result = new Map();
  for (const item of tune.skeleton) {
    if (!result.has(item.pat)) result.set(item.pat, new Map());
    result.get(item.pat)?.set(mapTime(item.s, tune.pulse, pulse), item.n);
  }
  for (const line of result.values()) {
    const notes = [...line];
    /** @type {Point[]} */
    let path = [];
    notes.forEach(([, n], i) => {
      const dir = i ? Math.sign(n - notes[i - 1][1]) : 0;
      /** @type {Point[]} */
      const next = [];
      for (let pitch = Math.max(0, n - 2); pitch <= Math.min(127, n + 2); pitch++) {
        if (!steps.includes(mod(pitch - key, 12))) continue;
        let best = Infinity, prev;
        for (const pt of path) {
          const cost = pt.cost + (Math.sign(pitch - pt.pitch) === dir ? 0 : 1000);
          if (cost < best) { best = cost; prev = pt; }
        }
        const home = mod(n - key, 12) === 0;
        next.push({ pitch, cost: (prev ? best : 0) + (pitch - n) ** 2 * (home ? 50 : 1), prev });
      }
      path = next;
    });
    let point = path.sort((a, b) => a.cost - b.cost)[0];
    for (let i = notes.length - 1; point && i >= 0; i--) {
      line.set(notes[i][0], point.pitch);
      if (!point.prev) break;
      point = point.prev;
    }
  }
  return result;
}

/** @param {any} out @param {any} target @param {number} v @param {any} M
 * @param {any} tune @param {any} band */
function applyScale(out, target, v, M, tune, band) {
  if (v < 35) return {
    id: 'scale', name: 'Scale & tuning', pos: v, changed: false,
    summary: 'Original scale and tuning kept.',
  };
  const key = out.key || 0;
  const srcScale = out.scale || 'MAJOR';
  const dstScale = target.scale || 'MAJOR';
  const srcSteps = scaleSteps(M, srcScale);
  const dstSteps = scaleSteps(M, dstScale);
  const finalPc = 0;
  const witness = witnessRel(dstScale);

  const diffIndices = dstSteps
    .map((/** @type {number} */ pc, /** @type {number} */ idx) => ({ idx, pc, srcPc: srcSteps[idx] }))
    .filter((/** @type {{ idx: number, pc: number, srcPc: number }} */ x) => x.srcPc !== x.pc && x.pc !== finalPc && x.pc !== witness);

  const full = v >= 65;
  /** @type {number[]} */
  let activeSteps = dstSteps;
  if (!full) {
    const take = Math.max(1, Math.ceil((v / 65) * Math.max(1, diffIndices.length)));
    const active = srcSteps.slice();
    for (let i = 0; i < Math.min(take, diffIndices.length); ++i) {
      const d = diffIndices[i];
      if (d.idx < active.length) active[d.idx] = d.pc;
    }
    activeSteps = [...new Set(active)].sort((a, b) => a - b);
  }

  const path = tunePath(tune, songPulse(out, band), key, activeSteps);
  let movedNotes = 0;
  let retuned = full && (srcScale !== dstScale ||
    JSON.stringify(out.tuning || null) !== JSON.stringify(target.tuning || null));
  for (const tr of out.tracks) {
    if (tr.mode === 3 || tr.mode === 4) continue;
    if (full && tr.tuning) {
      retuned = true;
      delete tr.tuning;
    }
    for (const [pi, pat] of tr.patterns.entries()) {
      const line = tr === out.tracks[tune.leadTrack] ? path.get(pi) : null;
      const tops = new Map();
      if (line) for (const n of pat.notes) tops.set(n.s, Math.max(n.n, tops.get(n.s) ?? -1));
      let prevOrig = -1;
      for (const nt of pat.notes || []) {
        const rel = mod(nt.n - key, 12);
        const dir = prevOrig >= 0 ? Math.sign(nt.n - prevOrig) : 0;
        prevOrig = nt.n;
        const accent = line?.get(nt.s);
        if (accent != null) {
          const pitch = nt.n === tops.get(nt.s) ? accent :
            Math.min(accent, snapToSteps(nt.n, key, activeSteps, dir));
          if (pitch !== nt.n) movedNotes++;
          nt.n = pitch;
          continue;
        }
        if (rel === finalPc || (rel === witness && activeSteps.includes(witness))) continue;
        if (activeSteps.includes(rel)) continue;
        const snapped = snapToSteps(nt.n, key, activeSteps, dir);
        if (snapped !== nt.n) {
          nt.n = snapped;
          movedNotes++;
        }
      }
      for (const sub of pat.subs || []) {
        for (const vr of sub.vars || []) {
          for (const nt of vr.notes || []) {
            const abs = clamp(nt.n + (sub.lo || 0), 0, 127);
            const rel = mod(abs - key, 12);
            if (activeSteps.includes(rel)) continue;
            const snapped = snapToSteps(abs, key, activeSteps, 0);
            nt.n = clamp(snapped - (sub.lo || 0), 0, Math.max(0, (sub.hi || 127) - (sub.lo || 0)));
          }
        }
      }
    }
  }

  if (full) {
    out.scale = dstScale;
    if (target.tuning) out.tuning = clone(target.tuning);
    else if (out.tuning) out.tuning = null;
  }

  const keyName = NOTE_NAMES[key] || 'C';
  const witnessName = NOTE_NAMES[mod(key + witness, 12)] || '';
  const tuningNote = full && target.tuning ? ` with ${target.tuning.name} tuning` : '';
  const summary = full
    ? `${srcScale} → ${keyName} ${dstScale}${tuningNote}; final ${keyName} and witness ${witnessName} kept (${movedNotes} notes moved).`
    : `Characteristic degrees toward ${keyName} ${dstScale} (${movedNotes} notes moved); final ${keyName} kept.`;
  return { id: 'scale', name: 'Scale & tuning', pos: v, movedNotes,
    changed: movedNotes > 0 || retuned, summary };
}

// ===================================================================== Layer 6: Ornament
/** @param {any} out @param {any} target @param {number} v @param {any} tune @param {any} M @param {any} band @param {number} seed */
function applyOrnament(out, target, v, tune, M, band, seed) {
  if (v <= 0) return { id: 'ornament', name: 'Ornament', pos: 0, changed: false, summary: 'No target ornaments added.' };
  const li = tune.leadTrack;
  const f = v / 100;
  const dials = target.dials || {};
  const steps = scaleSteps(M, out.scale || 'MAJOR');
  const key = out.key || 0;
  const pulse = songPulse(out, band);
  const strongSet = new Set(pulse.starts);

  const activeNames = TUNE_DIALS.filter(k => (dials[k] || 0) > 0);
  let addedOrns = 0, timed = 0, dynamics = false;

  if (li >= 0 && out.tracks[li]) {
    const tr = out.tracks[li];
    const graceW = ((dials.graces || 0) + (dials.slides || 0)) / 100 * f;
    const trillW = ((dials.trills || 0) + (dials.turns || 0) + (dials.melisma || 0) + (dials.tremolo || 0)) / 100 * f;
    const liltAmt = Math.round(((dials.lilt || 0) / 100) * 28 * f);
    const swellAmt = ((dials.swells || 0) + (dials.accents || 0)) / 100 * f;

    for (const pat of tr.patterns || []) {
      const pLen = pat.len || pulse.steps;
      const orig = (pat.notes || []).slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.s - b.s || a.n - b.n);
      const usedSteps = new Set(orig.map((/** @type {any} */ nt) => nt.s));
      /** @type {any[]} */
      const extra = [];

      orig.forEach((/** @type {any} */ nt, /** @type {number} */ idx) => {
        const sInBar = mod(nt.s, pulse.steps);
        const isStrong = strongSet.has(sInBar);

        if (!isStrong && liltAmt > 0) {
          nt.o = clamp((nt.o || 0) + liltAmt, -48, 48);
          timed++;
        }
        if (swellAmt > 0) {
          const mul = isStrong ? 1 + 0.1 * swellAmt : 1 - 0.14 * swellAmt;
          const velocity = clamp(Math.round((nt.v || 96) * mul), 20, 126);
          if (velocity !== nt.v) dynamics = true;
          nt.v = velocity;
        }
        if (trillW > 0.08 && (nt.l || 1) >= 3 && h01(seed, pat.name || idx, nt.s, 19) < Math.min(0.65, trillW)) {
          const tailAt = nt.s + Math.floor(nt.l / 2);
          if (tailAt < pLen && !usedSteps.has(tailAt) && !strongSet.has(mod(tailAt, pulse.steps))) {
            const up = stepInScale(nt.n, 1, key, steps);
            const origL = nt.l;
            nt.l = Math.max(1, tailAt - nt.s);
            extra.push(M.note({
              s: tailAt,
              n: up,
              l: 1,
              v: clamp((nt.v || 90) - 14, 16, 120),
              g: (dials.slides || 0) > 0 ? 1 : 0,
            }));
            usedSteps.add(tailAt);
            const backAt = tailAt + 1;
            if (backAt < nt.s + origL && backAt < pLen && !usedSteps.has(backAt) &&
                !strongSet.has(mod(backAt, pulse.steps))) {
              extra.push(M.note({
                s: backAt,
                n: nt.n,
                l: Math.max(1, nt.s + origL - backAt),
                v: clamp((nt.v || 90) - 8, 16, 120),
              }));
              usedSteps.add(backAt);
            }
            addedOrns++;
          }
        } else if (graceW > 0.08 && nt.s > 0 && !usedSteps.has(nt.s - 1) &&
          !strongSet.has(mod(nt.s - 1, pulse.steps)) &&
          h01(seed, pat.name || idx, nt.s, 23) < Math.min(0.5, graceW)) {
          const app = stepInScale(nt.n, (dials.slides || 0) > (dials.graces || 0) ? -1 : 1, key, steps);
          extra.push(M.note({
            s: nt.s - 1,
            n: app,
            l: 1,
            v: clamp((nt.v || 90) - 18, 16, 118),
            o: 28,
            g: (dials.slides || 0) > 0 ? 1 : 0,
          }));
          usedSteps.add(nt.s - 1);
          addedOrns++;
        }
      });

      if (extra.length) {
        pat.notes = orig.concat(extra).sort((/** @type {any} */ a, /** @type {any} */ b) => a.s - b.s || a.n - b.n);
      }
    }
  }

  let rubatoAdded = false;
  const rubatoAmt = ((dials.rubato || 0) + (dials.pauses || 0) * 0.5) / 100 * f;
  if (rubatoAmt >= 0.15) {
    const totalBars = (out.sections || []).reduce(
      (/** @type {number} */ a, /** @type {any} */ s) => a + (s.bars || 4) * (s.repeat || 1), 0
    ) || 4;
    const baseBpm = out.bpm || 120;
    /** @type {Array<{ bar: number, bpm: number, to: string }>} */
    const pts = [];
    const stepBars = Math.max(2, Math.min(4, Math.floor(totalBars / 2) || 2));
    for (let b = 0; b < totalBars && pts.length < 240; b += stepBars) {
      const span = Math.min(stepBars, totalBars - b);
      pts.push({ bar: b, bpm: clamp(Math.round(baseBpm * (1 - 0.04 * rubatoAmt) * 10) / 10, M.BPM_MIN, M.BPM_MAX), to: 'LINE' });
      if (span >= 2) {
        pts.push({ bar: b + span * 0.5, bpm: clamp(Math.round(baseBpm * (1 + 0.06 * rubatoAmt) * 10) / 10, M.BPM_MIN, M.BPM_MAX), to: 'LINE' });
        pts.push({ bar: b + span - 0.25, bpm: clamp(Math.round(baseBpm * (1 - 0.12 * rubatoAmt) * 10) / 10, M.BPM_MIN, M.BPM_MAX), to: 'LINE' });
      }
    }
    if (pts.length) {
      out.tempo = pts;
      rubatoAdded = true;
    }
  }

  const done = [];
  if (addedOrns) done.push(`${addedOrns} scale ornament${addedOrns === 1 ? '' : 's'} (${activeNames.slice(0, 3).join(', ') || 'graces'})`);
  if (timed) done.push('micro-timing lilt');
  if (rubatoAdded) done.push('phrase rubato curve');
  return {
    id: 'ornament',
    name: 'Ornament',
    pos: v,
    addedOrns,
    changed: addedOrns > 0 || timed > 0 || rubatoAdded || dynamics,
    summary: done.length ? done.join('; ') + '.' : 'Subtle articulation shading.',
  };
}

// ===================================================================== Layer 7: Instruments
/** @param {any} out @param {any} target @param {number} v @param {any} tune @param {any} band */
function applyInstruments(out, target, v, tune, band) {
  if (v <= 0) return { id: 'instruments', name: 'Instruments', pos: 0, changed: false, summary: 'Original instruments kept.' };
  // Chair thresholds in role order: drums, bass, chords, lead.
  const thresholds = [20, 45, 70, 90];
  const trims = band.SOUND_TRIMS || {};
  /** @type {string[]} */
  const swapped = [];
  /** @type {string[]} */
  const handed = [];
  const secs = out.sections || [];
  const midSec = secs.length >= 2 ? Math.floor(secs.length / 2) : -1;

  out.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ ti) => {
    if (tr.mode === 4) return;
    const role = tr.mode === 3 ? 0 : (tune.roles[ti] >= 0 ? tune.roles[ti] : (ti === tune.leadTrack ? 3 : 2));
    const thr = thresholds[role] ?? 75;
    if (v < thr) return;
    const rt = target.roleTracks[role];
    if (!rt) return;

    const soundName = rt.sound || rt.patch?.name || (role === 0 ? 'Target kit' : 'Target sound');
    const inHandover = v < 100 && v < thr + 14 && midSec > 0 && (tr.sounds || []).length < 15;

    if (inHandover) {
      const entry = role === 0
        ? { name: String(soundName).slice(0, 24), kit: clone(rt.kit), patch: clone(rt.patch || rt.kit?.[0]) }
        : { name: String(soundName).slice(0, 24), patch: clone(rt.patch) };
      tr.sounds = (tr.sounds || []).slice();
      tr.sounds.push(entry);
      const soundSlot = tr.sounds.length;
      secs.forEach((/** @type {any} */ sec, /** @type {number} */ si) => {
        if (!Array.isArray(sec.pc)) sec.pc = Array(out.tracks.length).fill(-1);
        while (sec.pc.length < out.tracks.length) sec.pc.push(-1);
        sec.pc[ti] = si >= midSec ? soundSlot : 0;
      });
      handed.push(`${tr.name} → ${soundName} at section ${midSec + 1}`);
    } else {
      if (role === 0 && rt.kit) {
        tr.kit = clone(rt.kit);
        tr.patch = clone(rt.patch || rt.kit[0]);
      } else if (rt.patch) {
        tr.patch = clone(rt.patch);
        if (tr.mode !== 3 && rt.mode !== 3 && rt.mode !== 4) tr.mode = rt.mode;
      }
      if (rt.sound) {
        const oldTrim = trims[tr.sound] || 0;
        const newTrim = trims[rt.sound] || 0;
        const dDb = newTrim - oldTrim;
        if (dDb) tr.level = clamp(Math.round((tr.level || 80) * Math.pow(10, dDb / 20) * 10) / 10, 1, 100);
        tr.sound = rt.sound;
      }
      swapped.push(`${tr.name} → ${soundName}`);
    }
  });
  const parts = [];
  if (swapped.length) parts.push('switched ' + swapped.join(', '));
  if (handed.length) parts.push('phrase-end handover: ' + handed.join(', '));
  return {
    id: 'instruments',
    name: 'Instruments',
    pos: v,
    swaps: swapped.length + handed.length,
    changed: swapped.length > 0 || handed.length > 0,
    summary: parts.length ? parts.join('; ') + '.' : 'Waiting for chair handover threshold.',
  };
}

// ===================================================================== Layer 8: Form & Mix
/** @param {any} out @param {any} target @param {number} v @param {any} tune */
function applyFormMix(out, target, v, tune) {
  if (v < 65) return {
    id: 'formMix', name: 'Form & mix', pos: v, changed: false,
    summary: 'Original form and mix kept.',
  };
  const f = v / 100;
  const parts = [];
  const Q = sendsOf(), into = Q.takeReturns(out, { buses: target.buses, tracks: [] }), many = out.buses.length;

  out.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ ti) => {
    if (tr.mode === 4) return;
    const role = tr.mode === 3 ? 0 : (tune.roles[ti] >= 0 ? tune.roles[ti] : 2);
    const rt = target.strips?.[role] || target.roleTracks[role];
    if (!rt) return;
    if (Array.isArray(rt.sends)) {
      const goal = Q.sent(rt.sends, into, many);
      tr.sends = goal.map((/** @type {number} */ x, /** @type {number} */ i) => clamp(Math.round(lerp((tr.sends || [])[i] || 0, x, f)), 0, 100));
    }
    if (typeof rt.pan === 'number') {
      tr.pan = clamp(Math.round(lerp(tr.pan || 0, rt.pan, f)), -100, 100);
    }
    if (rt.eq) {
      tr.eq = clone(rt.eq);
    }
    if (Array.isArray(rt.inserts)) {
      tr.inserts = clone(rt.inserts);
      // (and the wires between them, not those of the effects that were there)
      if (rt.joins) tr.joins = clone(rt.joins); else delete tr.joins;
    }
  });
  parts.push(`sends & pan ${v}% toward ${target.name}`);

  if (target.buses.length) {
    out.mix = Object.assign({}, out.mix || {}, {
      glue: clamp(Math.round(lerp(out.mix?.glue || 0, target.mix?.glue || 0, f)), 0, 100),
      tape: clamp(Math.round(lerp(out.mix?.tape || 0, target.mix?.tape || 0, f)), 0, 100),
      monoHz: clamp(Math.round(lerp(out.mix?.monoHz || 120, target.mix?.monoHz || 100, f)), 40, 300),
    });
    if (target.producer) target.band.finishProduction(out, target.producer, v);
    parts.push('send effects & master bus matched');
  }

  if (v >= 80 && (out.sections || []).length >= 2) {
    const secs = out.sections;
    const isArc = target.plan === 'ARC' || target.secondaryName === 'DASTGAH';
    const sceneScale = /** @type {Map<string, number>} */ (new Map());
    secs.forEach((/** @type {any} */ sec, /** @type {number} */ si) => {
      const pos = secs.length > 1 ? si / (secs.length - 1) : 0.5;
      const curve = isArc
        ? 0.82 + 0.24 * Math.sin(pos * Math.PI)
        : 0.88 + 0.16 * (si % 2);
      const mul = lerp(1, curve, (v - 80) / 20);
      if (!sceneScale.has(sec.scene)) sceneScale.set(sec.scene, mul);
    });
    const scaledPats = new Set();
    for (const sc of out.scenes || []) {
      const mul = sceneScale.get(sc.id);
      if (!mul || Math.abs(mul - 1) < 0.01) continue;
      (sc.pats || []).forEach((/** @type {number} */ p, /** @type {number} */ ti) => {
        const key = ti + ':' + p;
        const tr = out.tracks[ti];
        if (p < 0 || !tr || tr.mode === 4 || scaledPats.has(key)) return;
        scaledPats.add(key);
        const pat = tr.patterns[p];
        if (!pat) return;
        // Section dynamics belong to the mixer. Keep the written attacks intact.
        const lanes = pat.lanes ||= [];
        const level = lanes.find((/** @type {any} */ l) => l.dst === 'LEVEL');
        const gain = (/** @type {number} */ x) => x < 0 ? x : clamp(Math.round(x * mul), 0, 127);
        if (level) level.vals = level.vals.map(gain);
        else if (lanes.length < 32) {
          const value = gain((tr.level ?? 80) * 1.27);
          lanes.push({ dst: 'LEVEL', vals: Array(pat.len).fill(value) });
        }
      });
    }
    parts.push(isArc ? 'arc dynamic contour across sections' : 'section contrast shaped');
  }

  const txt = parts.join('; ');
  return { id: 'formMix', name: 'Form & mix', pos: v, changed: true, summary: txt[0].toUpperCase() + txt.slice(1) + '.' };
}

// ===================================================================== Main Entry Point
/** Move `song` toward `targetSpec` at the given layer positions and seed. Pure, deterministic. */
/** @param {any} song @param {GenreSliderTargetSpec} targetSpec @param {GenreSliderOpts} [opts] */
function slide(song, targetSpec, opts = {}) {
  const { M, band, S } = resolveDeps(opts.deps);
  const seed = (opts.seed == null ? 1 : opts.seed | 0) || 1;
  const layers = layerPositions(opts.position ?? (opts.layers ? 1 : 0),
    opts.layers || opts.held, opts.crossings);
  const target = makeTarget({ M, band, S }, targetSpec, seed);
  const allZero = LAYER_IDS.every(id => layers[id] === 0);

  if (allZero) {
    const exact = clone(song);
    const account = LAYERS.map(l => ({
      id: l.id, name: l.name, pos: 0, changed: false, summary: 'Original ' + l.name.toLowerCase() + ' kept.',
    }));
    return {
      song: exact,
      targetName: target.name,
      layers,
      account,
      summary: 'At 0%: original song unchanged.',
      metrics: { contourRatio: 1, outOfScale: 0, emptyParts: 0 },
    };
  }

  const out = clone(song);
  const tune = extractTune(out, band);
  const account = [
    applyFeel(out, target, layers.feel, tune),
    applyDrums(out, target, layers.drums, M, band, seed),
    applyBass(out, target, layers.bass, tune, M, band, seed),
    applyHarmony(out, target, layers.harmony, tune, M, band),
    applyScale(out, target, layers.scale, M, tune, band),
    applyOrnament(out, target, layers.ornament, tune, M, band, seed),
    applyInstruments(out, target, layers.instruments, tune, band),
    applyFormMix(out, target, layers.formMix, tune),
  ];

  const contour = measureContour(song, out, band);
  const dstSteps = scaleSteps(M, out.scale || 'MAJOR');
  let outOfScale = 0, emptyParts = 0;
  for (const tr of out.tracks || []) {
    if (tr.mode === 4) continue;
    const totalNotes = (tr.patterns || []).reduce((/** @type {number} */ a, /** @type {any} */ p) => a + (p.notes || []).length, 0);
    if (!totalNotes) emptyParts++;
    if (tr.mode !== 3) {
      for (const pat of tr.patterns || []) {
        for (const nt of pat.notes || []) {
          if (!dstSteps.includes(mod(nt.n - (out.key || 0), 12))) outOfScale++;
        }
      }
    }
  }

  const active = account.filter(a => a.changed);
  const summary = active.length
    ? `${target.name}: ` + active.map(a => a.summary).join(' ')
    : `${target.name}: no layer crossed yet.`;

  return {
    song: out,
    targetName: target.name,
    layers,
    account,
    summary,
    metrics: { contourRatio: contour.ratio, outOfScale, emptyParts },
  };
}

const API = {
  LAYERS,
  LAYER_IDS,
  layerPositions,
  makeTarget,
  extractTune,
  measureContour,
  remapBarStep,
  slide,
};

root.S88GenreSlider = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
