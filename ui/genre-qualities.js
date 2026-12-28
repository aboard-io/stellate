// STELLATE 88 — Multi-Curve Overlapping Genre Qualities Transform Engine
// Six bar-aligned curve lines (Energy, Complexity, Tension, Groove, Space, Warmth)
// that reshape notes, harmony, swing, timing, dynamics, filter & FX across sections.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const QUALITIES = [
  { id: 'energy',     short: S88L10n.t('ui-genre-qualities-eng-short'), name: 'Energy',     col: '#E52521', get desc() { return msg('genre-quality-energy'); } },
  { id: 'complexity', short: S88L10n.t('ui-genre-qualities-cmp-short'), name: 'Complexity', col: '#1D5BFF', get desc() { return msg('genre-quality-complexity'); } },
  { id: 'tension',    short: S88L10n.t('ui-genre-qualities-ten-short'), name: 'Tension',    col: '#7B2CBF', get desc() { return msg('genre-quality-tension'); } },
  { id: 'groove',     short: S88L10n.t('ui-genre-qualities-grv-short'), name: 'Groove',     col: '#FFB800', get desc() { return msg('genre-quality-groove'); } },
  { id: 'space',      short: S88L10n.t('ui-genre-qualities-spc-short'), name: 'Space',      col: '#0099CC', get desc() { return msg('genre-quality-space'); } },
  { id: 'warmth',     short: S88L10n.t('ui-genre-qualities-wrm-short'), name: 'Warmth',     col: '#00A859', get desc() { return msg('genre-quality-warmth'); } },
];

const ARC_ORDER = ['wave', 'build', 'drop', 'climax', 'flat'];

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function pc(n) { return ((Math.round(n) % 12) + 12) % 12; }
function deepClone(x) { return JSON.parse(JSON.stringify(x)); }

// Deterministic hash in [0, 1) so repeated applies stay musical & stable
function hash01(a, b, c) {
  let h = ((a * 374761393) + (b * 668265263) + (c * 2147483647)) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function scalePcs(key, scaleName) {
  const isMin = /MINOR|AEOLIAN|DORIAN|PHRYGIAN/i.test(String(scaleName || ''));
  const ivs = isMin ? MINOR_SCALE : MAJOR_SCALE;
  return ivs.map(i => pc((key || 0) + i));
}

function snapToScale(midi, pcs) {
  let best = midi;
  let bestDist = 99;
  for (let d = -2; d <= 2; d++) {
    const cand = midi + d;
    if (pcs.includes(pc(cand)) && Math.abs(d) < bestDist) {
      best = cand;
      bestDist = Math.abs(d);
    }
  }
  return clamp(best, 24, 108);
}

function cleanPoints(pts, totalBars) {
  const tb = Math.max(1, Number(totalBars) || 8);
  const arr = (Array.isArray(pts) ? pts : [])
    .filter(p => p && Number.isFinite(Number(p.bar)) && Number.isFinite(Number(p.val)))
    .map(p => ({
      bar: clamp(Math.round(Number(p.bar) * 4) / 4, 0, tb),
      val: clamp(Math.round(Number(p.val) * 100) / 100, 0, 1),
    }))
    .sort((a, b) => a.bar - b.bar);

  // Deduplicate exact same bar (keep last)
  const dedup = [];
  for (const p of arr) {
    if (dedup.length && Math.abs(dedup[dedup.length - 1].bar - p.bar) < 0.01) {
      dedup[dedup.length - 1].val = p.val;
    } else {
      dedup.push(p);
    }
  }
  if (!dedup.length) return [{ bar: 0, val: 0.5 }, { bar: tb, val: 0.5 }];
  if (dedup[0].bar > 0.01) dedup.unshift({ bar: 0, val: dedup[0].val });
  else dedup[0].bar = 0;
  if (dedup[dedup.length - 1].bar < tb - 0.01) dedup.push({ bar: tb, val: dedup[dedup.length - 1].val });
  else dedup[dedup.length - 1].bar = tb;
  return dedup;
}

function sampleCurve(pts, bar) {
  if (!Array.isArray(pts) || !pts.length) return 0.5;
  const b = Number(bar) || 0;
  if (b <= pts[0].bar) return clamp(pts[0].val, 0, 1);
  if (b >= pts[pts.length - 1].bar) return clamp(pts[pts.length - 1].val, 0, 1);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    if (b >= p0.bar && b <= p1.bar) {
      const span = Math.max(0.0001, p1.bar - p0.bar);
      const t = (b - p0.bar) / span;
      return clamp(p0.val + (p1.val - p0.val) * t, 0, 1);
    }
  }
  return 0.5;
}

function makePresetCurves(presetName, totalBars) {
  const tb = Math.max(4, Number(totalBars) || 8);
  const f = frac => Math.round(tb * frac * 4) / 4;
  const map = {};
  if (presetName === 'flat') {
    for (const q of QUALITIES) map[q.id] = cleanPoints([{ bar: 0, val: 0.5 }, { bar: tb, val: 0.5 }], tb);
  } else if (presetName === 'build') {
    map.energy     = cleanPoints([{ bar: 0, val: 0.28 }, { bar: f(0.5), val: 0.58 }, { bar: tb, val: 0.92 }], tb);
    map.complexity = cleanPoints([{ bar: 0, val: 0.24 }, { bar: f(0.6), val: 0.55 }, { bar: tb, val: 0.85 }], tb);
    map.tension    = cleanPoints([{ bar: 0, val: 0.20 }, { bar: f(0.75), val: 0.82 }, { bar: tb, val: 0.45 }], tb);
    map.groove     = cleanPoints([{ bar: 0, val: 0.42 }, { bar: f(0.5), val: 0.65 }, { bar: tb, val: 0.78 }], tb);
    map.space      = cleanPoints([{ bar: 0, val: 0.82 }, { bar: f(0.55), val: 0.45 }, { bar: tb, val: 0.28 }], tb);
    map.warmth     = cleanPoints([{ bar: 0, val: 0.68 }, { bar: f(0.5), val: 0.52 }, { bar: tb, val: 0.36 }], tb);
  } else if (presetName === 'drop') {
    map.energy     = cleanPoints([{ bar: 0, val: 0.35 }, { bar: f(0.45), val: 0.42 }, { bar: f(0.5), val: 0.96 }, { bar: tb, val: 0.86 }], tb);
    map.complexity = cleanPoints([{ bar: 0, val: 0.25 }, { bar: f(0.48), val: 0.70 }, { bar: f(0.52), val: 0.88 }, { bar: tb, val: 0.76 }], tb);
    map.tension    = cleanPoints([{ bar: 0, val: 0.35 }, { bar: f(0.46), val: 0.94 }, { bar: f(0.52), val: 0.32 }, { bar: tb, val: 0.55 }], tb);
    map.groove     = cleanPoints([{ bar: 0, val: 0.38 }, { bar: f(0.5), val: 0.82 }, { bar: tb, val: 0.72 }], tb);
    map.space      = cleanPoints([{ bar: 0, val: 0.86 }, { bar: f(0.48), val: 0.62 }, { bar: f(0.52), val: 0.25 }, { bar: tb, val: 0.42 }], tb);
    map.warmth     = cleanPoints([{ bar: 0, val: 0.75 }, { bar: f(0.5), val: 0.38 }, { bar: tb, val: 0.50 }], tb);
  } else if (presetName === 'climax') {
    map.energy     = cleanPoints([{ bar: 0, val: 0.35 }, { bar: f(0.35), val: 0.75 }, { bar: f(0.75), val: 0.98 }, { bar: tb, val: 0.40 }], tb);
    map.complexity = cleanPoints([{ bar: 0, val: 0.30 }, { bar: f(0.65), val: 0.90 }, { bar: tb, val: 0.32 }], tb);
    map.tension    = cleanPoints([{ bar: 0, val: 0.25 }, { bar: f(0.70), val: 0.92 }, { bar: tb, val: 0.22 }], tb);
    map.groove     = cleanPoints([{ bar: 0, val: 0.50 }, { bar: f(0.5), val: 0.76 }, { bar: tb, val: 0.48 }], tb);
    map.space      = cleanPoints([{ bar: 0, val: 0.65 }, { bar: f(0.65), val: 0.30 }, { bar: tb, val: 0.88 }], tb);
    map.warmth     = cleanPoints([{ bar: 0, val: 0.60 }, { bar: f(0.70), val: 0.35 }, { bar: tb, val: 0.82 }], tb);
  } else {
    // Default musical 'wave' arc: all 6 curves gently staggered so every line is visible
    map.energy     = cleanPoints([{ bar: 0, val: 0.45 }, { bar: f(0.35), val: 0.78 }, { bar: f(0.7), val: 0.56 }, { bar: tb, val: 0.82 }], tb);
    map.complexity = cleanPoints([{ bar: 0, val: 0.32 }, { bar: f(0.5), val: 0.68 }, { bar: f(0.85), val: 0.44 }, { bar: tb, val: 0.58 }], tb);
    map.tension    = cleanPoints([{ bar: 0, val: 0.26 }, { bar: f(0.45), val: 0.58 }, { bar: f(0.75), val: 0.74 }, { bar: tb, val: 0.30 }], tb);
    map.groove     = cleanPoints([{ bar: 0, val: 0.52 }, { bar: f(0.5), val: 0.68 }, { bar: tb, val: 0.56 }], tb);
    map.space      = cleanPoints([{ bar: 0, val: 0.72 }, { bar: f(0.4), val: 0.38 }, { bar: f(0.8), val: 0.66 }, { bar: tb, val: 0.42 }], tb);
    map.warmth     = cleanPoints([{ bar: 0, val: 0.62 }, { bar: f(0.55), val: 0.46 }, { bar: tb, val: 0.64 }], tb);
  }
  return map;
}

function defaultCurves(totalBars) {
  return makePresetCurves('wave', totalBars);
}

function rescaleCurves(curves, nextTotalBars) {
  const tb = Math.max(1, Number(nextTotalBars) || 8);
  const out = {};
  for (const q of QUALITIES) {
    const pts = curves && Array.isArray(curves[q.id]) ? curves[q.id] : [{ bar: 0, val: 0.5 }, { bar: tb, val: 0.5 }];
    const oldEnd = Math.max(1, pts[pts.length - 1].bar || tb);
    const scaled = pts.map(p => ({ bar: (p.bar / oldEnd) * tb, val: p.val }));
    out[q.id] = cleanPoints(scaled, tb);
  }
  return out;
}

// ============================================================================
// DETERMINISTIC MULTI-QUALITY SONG TRANSFORMER
// ============================================================================
function transformSong(baselineSong, curves) {
  const src = deepClone(baselineSong || {});
  const tracks = Array.isArray(src.tracks) ? src.tracks : [];
  const scenes = Array.isArray(src.scenes) ? src.scenes : [];
  const sections = Array.isArray(src.sections) ? src.sections : [];
  const pcs = scalePcs(src.key || 0, src.scale || 'MAJOR');
  const keyPc = pc(src.key || 0);

  let totalBars = 0;
  const secRanges = sections.map(sec => {
    const bars = Math.max(1, (sec.bars || 4) * (sec.repeat || 1));
    const startBar = totalBars;
    totalBars += bars;
    return { sec, startBar, bars, midBar: startBar + bars * 0.5 };
  });
  if (totalBars < 1) totalBars = 8;

  const sampleAt = (qid, bar) => sampleCurve(curves && curves[qid], bar);

  // Average groove across song for global swing
  let avgGroove = 0;
  let grooveSamples = 0;
  for (let b = 0; b < totalBars; b += 0.5) { avgGroove += sampleAt('groove', b); grooveSamples++; }
  avgGroove = grooveSamples ? avgGroove / grooveSamples : 0.5;
  const nextSwing = avgGroove <= 0.38 ? 50 : Math.round(clamp(50 + ((avgGroove - 0.38) / 0.62) * 16, 50, 66));

  // Track which (trackIdx, patIdx) have already been claimed by an earlier section
  const claimed = new Set();
  let notesTouched = 0;
  let notesAdded = 0;
  let notesPruned = 0;
  let sectionsTransformed = 0;

  // Resolve scene object for a section (supports both index and id scene refs)
  const sceneFor = sec => {
    if (!sec) return null;
    if (typeof sec.scene === 'number' && scenes[sec.scene]) return scenes[sec.scene];
    return scenes.find(sc => sc && sc.id === sec.scene) || null;
  };

  for (let si = 0; si < secRanges.length; si++) {
    const { sec, startBar, bars, midBar } = secRanges[si];
    const sc = sceneFor(sec);
    if (!sc || !Array.isArray(sc.pats)) continue;
    sectionsTransformed++;

    for (let ti = 0; ti < tracks.length; ti++) {
      const tr = tracks[ti];
      if (!tr || !Array.isArray(tr.patterns)) continue;
      let patIdx = sc.pats[ti];
      if (typeof patIdx !== 'number' || patIdx < 0 || !tr.patterns[patIdx]) continue;

      // Unlink shared patterns when a second section visits the same patIdx
      const cKey = ti + ':' + patIdx;
      if (claimed.has(cKey)) {
        const dup = deepClone(tr.patterns[patIdx]);
        dup.name = String(dup.name || ('P' + (patIdx + 1))).slice(0, 8) + '_S' + (si + 1);
        patIdx = tr.patterns.length;
        tr.patterns.push(dup);
        sc.pats[ti] = patIdx;
      }
      claimed.add(ti + ':' + patIdx);

      const pat = tr.patterns[patIdx];
      const plen = Math.max(16, pat.len || 16);
      const isDrums = tr.mode === 3;
      const baseNotes = Array.isArray(pat.notes) ? pat.notes : [];

      const nextNotes = [];
      for (let ni = 0; ni < baseNotes.length; ni++) {
        const nt = Object.assign({}, baseNotes[ni]);
        const s = nt.s | 0;
        const nBar = startBar + ((s / 16) % bars);
        const en = sampleAt('energy', nBar);
        const cm = sampleAt('complexity', nBar);
        const tn = sampleAt('tension', nBar);
        const gr = sampleAt('groove', nBar);
        const sp = sampleAt('space', nBar);
        const wm = sampleAt('warmth', nBar);
        const r1 = hash01(ti + 1, si * 31 + s, ni + 7);
        const r2 = hash01(ti + 13, si * 17 + s, ni + 3);
        const isDownbeat = (s % 16 === 0);
        const isBeat = (s % 4 === 0);

        // 1. COMPLEXITY (low = prune off-beat notes)
        if (cm < 0.36 && !isDownbeat && !(isDrums && nt.n === 0 && isBeat)) {
          const dropProb = (0.36 - cm) / 0.36 * (isBeat ? 0.25 : 0.72);
          if (r1 < dropProb) { notesPruned++; continue; }
        }

        // 2. SPACE (very high space adds breathing rests on dense weak notes)
        if (sp > 0.74 && !isDownbeat && baseNotes.length > 6) {
          const restProb = ((sp - 0.74) / 0.26) * 0.42;
          if (r2 < restProb) { notesPruned++; continue; }
        }

        // 3. ENERGY (velocity dynamics)
        const baseVel = Number(nt.v != null ? nt.v : 96);
        const velMult = 0.62 + en * 0.68; // 0.62x .. 1.30x
        nt.v = clamp(Math.round(baseVel * velMult), 22, 127);

        // 4. TENSION (melodic pitch color)
        if (!isDrums && typeof nt.n === 'number') {
          if (tn > 0.62 && !isDownbeat && r1 < (tn - 0.55) * 1.1) {
            // Push weak notes toward tense intervals (+11 leading, +10 m7, +14 9th) or octave lift
            const shift = (tn > 0.82 && r2 > 0.5) ? 12 : (r2 > 0.5 ? 2 : -1);
            nt.n = snapToScale(nt.n + shift, pcs);
          } else if (tn < 0.32 && !isBeat) {
            // Ground stray notes closer to tonic/fifth consonance
            const d = pc(nt.n - keyPc);
            if (d === 1 || d === 6 || d === 11) nt.n = snapToScale(nt.n + (d === 11 ? 1 : -1), pcs);
          }
          // 6. WARMTH (gentle octave grounding on very bright high leads)
          if (wm > 0.76 && nt.n > 74) nt.n -= 12;
        }

        // 5. GROOVE (syncopation & pocket micro-timing)
        if (gr > 0.62 && !isDownbeat && r2 < (gr - 0.60) * 0.9) {
          const shift = (s % 4 === 2) ? (r1 > 0.5 ? -1 : 1) : 0;
          nt.s = clamp(s + shift, 0, plen - 1);
        }
        if (gr > 0.45 && (s % 2 === 1)) {
          nt.o = clamp(Math.round((nt.o || 0) + (gr - 0.45) * 32), -45, 45);
        } else if (gr < 0.30) {
          nt.o = 0;
        }

        // 6. SPACE (duration: staccato vs legato)
        if (!isDrums) {
          const baseL = Math.max(1, nt.l || 2);
          const lMult = sp < 0.35 ? (0.48 + (sp / 0.35) * 0.52) : (1.0 + Math.max(0, sp - 0.5) * 1.45);
          nt.l = clamp(Math.round(baseL * lMult), 1, Math.max(1, plen - nt.s));
        }

        nextNotes.push(nt);
        notesTouched++;
      }

      // 7. COMPLEXITY & ENERGY (additive notes / ghost hits / hats)
      const secCm = sampleAt('complexity', midBar);
      const secEn = sampleAt('energy', midBar);
      if (isDrums) {
        const occupied = new Set(nextNotes.map(x => x.s + ':' + x.n));
        // High energy adds driving offbeat hats / extra kick
        if (secEn > 0.66) {
          for (let s = 2; s < plen; s += 4) {
            if (!occupied.has(s + ':3') && !occupied.has(s + ':4')) {
              nextNotes.push({ s, n: 3, l: 1, v: clamp(Math.round(68 + secEn * 38), 50, 120) });
              occupied.add(s + ':3');
              notesAdded++;
            }
          }
        }
        // High complexity adds 16th ghost snares & hi-hats
        if (secCm > 0.60) {
          for (let s = 1; s < plen; s += 2) {
            if (hash01(ti + 5, si + 3, s) < (secCm - 0.52) * 1.15) {
              const pad = (s % 4 === 3) ? 1 : 3; // ghost snare or hat
              const vel = pad === 1 ? 42 : clamp(Math.round(54 + secEn * 32), 40, 96);
              if (!occupied.has(s + ':' + pad)) {
                nextNotes.push({ s, n: pad, l: 1, v: vel });
                occupied.add(s + ':' + pad);
                notesAdded++;
              }
            }
          }
        }
      } else if (secCm > 0.58 && nextNotes.length > 0) {
        const usedSteps = new Set(nextNotes.map(x => x.s));
        const anchor = nextNotes.slice().sort((a, b) => a.s - b.s);
        for (let i = 0; i < anchor.length; i++) {
          const a = anchor[i];
          const midS = a.s + 2;
          if (midS >= plen || usedSteps.has(midS)) continue;
          if (hash01(ti + 9, si + 11, a.s) < (secCm - 0.50) * 0.95) {
            const stepDir = hash01(ti, si, midS) > 0.5 ? 2 : -2;
            const p = snapToScale((a.n || 60) + stepDir, pcs);
            nextNotes.push({ s: midS, n: p, l: 2, v: clamp(Math.round((a.v || 90) * 0.82), 36, 118) });
            usedSteps.add(midS);
            notesAdded++;
          }
        }
      }

      pat.notes = nextNotes.sort((a, b) => a.s - b.s || a.n - b.n);

      // Shape track-level patch & send depth based on average song qualities (only on first visit)
      if (si === 0) {
        let mEn = 0, mTn = 0, mSp = 0, mWm = 0, cnt = 0;
        for (let b = 0; b < totalBars; b += 1) {
          mEn += sampleAt('energy', b);
          mTn += sampleAt('tension', b);
          mSp += sampleAt('space', b);
          mWm += sampleAt('warmth', b);
          cnt++;
        }
        if (cnt > 0) {
          mEn /= cnt; mTn /= cnt; mSp /= cnt; mWm /= cnt;
          if (tr.patch) {
            const baseCut = Number(tr.patch.cutoff != null ? tr.patch.cutoff : 90);
            const cutDelta = (mEn - 0.5) * 44 - (mWm - 0.5) * 32;
            tr.patch.cutoff = clamp(Math.round(baseCut + cutDelta), 18, 127);
            const baseRes = Number(tr.patch.res != null ? tr.patch.res : 20);
            tr.patch.res = clamp(Math.round(baseRes + (mTn - 0.5) * 38), 0, 112);
            const baseDrv = Number(tr.patch.drive != null ? tr.patch.drive : 0);
            tr.patch.drive = clamp(Math.round(baseDrv + Math.max(0, mWm - 0.45) * 42 + Math.max(0, mEn - 0.65) * 28), 0, 100);
          }
          if (Array.isArray(tr.sends) && tr.sends.length) {
            const sendMult = 0.4 + mSp * 1.15;
            tr.sends = tr.sends.map(v => clamp(Math.round((Number(v) || 0) * sendMult), 0, 100));
          }
        }
      }
    }
  }

  return {
    tracks,
    scenes,
    swing: nextSwing,
    summary: `Transformed ${sectionsTransformed} sec · ${notesTouched} notes (+${notesAdded} / -${notesPruned}) · swing ${nextSwing}%`,
  };
}

// ============================================================================
// INTERACTIVE 60FPS SVG POINTER CONTROLLER
// ============================================================================
let _bound = false;
let _host = null;

function bindGenreQualPointer(host) {
  _host = host;
  if (_bound || typeof document === 'undefined') return;
  _bound = true;

  let drag = null;
  const H_PAD = 8;

  const toCoords = (svg, ev) => {
    const r = svg.getBoundingClientRect();
    const bars = Math.max(1, Number(svg.getAttribute('data-gq-bars')) || 8);
    const bar = clamp(((ev.clientX - r.left) / Math.max(1, r.width)) * bars, 0, bars);
    const val = clamp(1 - (ev.clientY - r.top - H_PAD) / Math.max(1, r.height - H_PAD * 2), 0, 1);
    return { bar: Math.round(bar * 4) / 4, val: Math.round(val * 100) / 100 };
  };

  const paintLiveCurve = (svg, qid, pts) => {
    const bars = Math.max(1, Number(svg.getAttribute('data-gq-bars')) || 8);
    const vb = (svg.getAttribute('viewBox') || '0 0 896 84').split(' ').map(Number);
    const w = vb[2] || 896, h = vb[3] || 84;
    const sorted = pts.slice().sort((a, b) => a.bar - b.bar);
    const coords = sorted.map(p => `${((p.bar / bars) * w).toFixed(1)},${((1 - p.val) * (h - H_PAD * 2) + H_PAD).toFixed(1)}`).join(' ');
    const line = svg.querySelector(`polyline[data-gq-line="${qid}"]`);
    if (line) line.setAttribute('points', coords);
    const area = svg.querySelector(`polygon[data-gq-area="${qid}"]`);
    if (area) area.setAttribute('points', `0,${h - H_PAD} ${coords} ${w},${h - H_PAD}`);
  };

  document.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || !_host) return;
    const target = ev.target;
    if (!target || !target.closest) return;

    const ptEl = target.closest('circle[data-gq-pt]');
    if (ptEl) {
      const svg = ptEl.closest('svg#genre-qual-svg');
      if (!svg) return;
      ev.preventDefault();
      ev.stopPropagation();
      const qid = ptEl.getAttribute('data-gq-q') || _host.getActive();
      const pi = Number(ptEl.getAttribute('data-gq-pt')) || 0;
      const curves = _host.getCurves();
      const pts = curves && curves[qid] ? deepClone(curves[qid]) : null;
      if (!pts || !pts[pi]) return;
      if (qid !== _host.getActive()) _host.setActive(qid);
      const isEnd = (pi === 0 || pi === pts.length - 1);
      drag = { svg, qid, pi, pts, isEnd, ptEl };
      return;
    }

    const lineEl = target.closest('polyline[data-gq-line]');
    if (lineEl) {
      const qid = lineEl.getAttribute('data-gq-line');
      if (qid && qid !== _host.getActive()) {
        ev.preventDefault();
        ev.stopPropagation();
        _host.setActive(qid);
        return;
      }
    }

    const svg = target.closest('svg#genre-qual-svg');
    if (!svg) return;
    const qid = _host.getActive();
    const curves = _host.getCurves();
    const bars = Math.max(1, Number(svg.getAttribute('data-gq-bars')) || 8);
    const { bar, val } = toCoords(svg, ev);
    const next = cleanPoints(((curves && curves[qid]) || []).concat([{ bar, val }]), bars);
    _host.onCurveChange(qid, next, true);
  });

  window.addEventListener('pointermove', ev => {
    if (!drag || !_host) return;
    const { bar, val } = toCoords(drag.svg, ev);
    const bars = Math.max(1, Number(drag.svg.getAttribute('data-gq-bars')) || 8);
    const p = drag.pts[drag.pi];
    if (!p) return;
    if (!drag.isEnd) p.bar = bar;
    p.val = val;
    const vb = (drag.svg.getAttribute('viewBox') || '0 0 896 84').split(' ').map(Number);
    const w = vb[2] || 896, h = vb[3] || 84;
    drag.ptEl.setAttribute('cx', ((p.bar / bars) * w).toFixed(1));
    drag.ptEl.setAttribute('cy', ((1 - p.val) * (h - H_PAD * 2) + H_PAD).toFixed(1));
    paintLiveCurve(drag.svg, drag.qid, drag.pts);
  });

  window.addEventListener('pointerup', () => {
    if (!drag || !_host) return;
    const bars = Math.max(1, Number(drag.svg.getAttribute('data-gq-bars')) || 8);
    const cleaned = cleanPoints(drag.pts, bars);
    const qid = drag.qid;
    drag = null;
    _host.onCurveChange(qid, cleaned, true);
  });

  document.addEventListener('dblclick', ev => {
    if (!_host) return;
    const ptEl = ev.target && ev.target.closest ? ev.target.closest('circle[data-gq-pt]') : null;
    if (!ptEl) return;
    const svg = ptEl.closest('svg#genre-qual-svg');
    if (!svg) return;
    ev.preventDefault();
    ev.stopPropagation();
    const qid = ptEl.getAttribute('data-gq-q') || _host.getActive();
    const pi = Number(ptEl.getAttribute('data-gq-pt')) || 0;
    const curves = _host.getCurves();
    const pts = curves && curves[qid] ? deepClone(curves[qid]) : [];
    if (pts.length <= 2 || pi === 0 || pi === pts.length - 1) return;
    pts.splice(pi, 1);
    const bars = Math.max(1, Number(svg.getAttribute('data-gq-bars')) || 8);
    _host.onCurveChange(qid, cleanPoints(pts, bars), true);
  });
}

root.S88GenreQual = {
  QUALITIES,
  ARC_ORDER,
  cleanPoints,
  sampleCurve,
  makePresetCurves,
  defaultCurves,
  rescaleCurves,
  transformSong,
  bindGenreQualPointer,
};
})(typeof window !== 'undefined' ? window : globalThis);
