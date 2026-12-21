#!/usr/bin/env node
// Deterministic 516-Genre Model Upgrade for Stellate 88
// Improves harmonic validity, theme identity (breaking theme collapse),
// drum groove uniqueness (idiom-safe), metadata completeness (place + kin),
// and validated FX motion arcs while preserving flagship, modal, drone, and
// chant invariants.
//
// Usage:
//   node tools/genre_model_upgrade.mjs           # dry-run
//   node tools/genre_model_upgrade.mjs --apply   # writes ui/genres.json
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ONE_CHORD } from './genre_modal.mjs';

const require = createRequire(import.meta.url);
const APPLY = process.argv.includes('--apply');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const GENRES_PATH = path.join(ROOT, 'ui/genres.json');

global.window = global.window || {};
require(path.join(ROOT, 'ui/model.js'));
const B = require(path.join(ROOT, 'ui/stellate.js'));
const { inspect } = require(path.join(ROOT, 'tools/genre-effects.js'));

const doc = JSON.parse(fs.readFileSync(GENRES_PATH, 'utf8'));
const patches = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets/patches.json'), 'utf8'));
const kits = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets/kits.json'), 'utf8'));
B.usePresets({ patches, kits });

const genres = doc.genres;
const byName = new Map(genres.map(g => [g.name, g]));

function stableHash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}
function classifyArchetype(g) {
  const txt = `${g.name || ''} ${g.family || ''} ${g.tradition || ''} ${(g.flags || []).join(' ')}`.toUpperCase();
  if (/EXPERIMENTAL|IDM|GLITCH|NOISE|AVANT|CONCRETE|MODULAR|HYPERPOP|DECONSTRUCT|INDUSTRIAL/.test(txt) && !/ROCK|METAL/.test(txt)) return 'EXPERIMENTAL_IDM';
  if (/DRUM\+BASS|JUNGLE|BREAKBEAT|AMEN|BIG BEAT|FOOTWORK|UK BASS|BROKEN BEAT|BREAKS/.test(txt)) return 'BREAKS_DNB';
  if (/AMBIENT|DRONE|DOWNTEMPO|CHILL|DREAM POP|SHOEGAZE|NEW AGE|ETHEREAL|SPACE ROCK|VAPORWAVE|DUNGEON|EXOTICA|POST-ROCK/.test(txt)) return 'AMBIENT_DREAM';
  if (/ACID HOUSE|DEEP HOUSE|HOUSE|UK GARAGE|AMAPIANO|KWAITO|GQOM|DISCO|NU DISCO|MADCHESTER|BAGGY|BALEARIC/.test(txt)) return 'HOUSE_ACID';
  if (/TECHNO|TRANCE|RAVE|EURODANCE|HI-NRG|GABBER|HARDSTYLE|HARDCORE|GOA|PSYTRANCE|ELECTRO BODY|INDUS/.test(txt)) return 'TECHNO_RAVE';
  if (/SYNTHWAVE|SYNTHPOP|NEW WAVE|CITY POP|ITALO|BOOGIE|RETRO|OUTRUN|DARKWAVE|COLDWAVE|ELECTROPOP|K-POP|J-POP/.test(txt)) return 'SYNTH_POP_WAVE';
  if (/JAZZ|BOSSA|BEBOP|SWING|BIG BAND|RAGTIME|NU JAZZ|ACID JAZZ|SMOOTH JAZZ|FUSION|COOL|HARD BOP|MODAL|MANOUCHE|TANGO/.test(txt)) return 'JAZZ_BOSSA';
  if (/DUB|REGGAE|DANCEHALL|SKA|ROCKSTEADY|CALYPSO|SOCA|SALSA|AFRO-CUBAN|SON|MAMBO|RUMBA|CUMBIA|SAMBA|BOLERO|CHA-CHA|MERENGUE/.test(txt)) return 'DUB_REGGAE_LATIN';
  if (/HIP-HOP|HIP HOP|BOOM BAP|LO-FI|TRAP|DRILL|GRIME|TRIP HOP|CRUNK|G-FUNK|PHONK|RAP|WHISPER|NOIR-HOP|BEAT MUSIC/.test(txt)) return 'HIPHOP_LOFI';
  if (/SOUL|FUNK|R&B|NEO-SOUL|GOSPEL|MOTOWN|DISCO|QUIET STORM|NEW JACK|DOO-WOP|AFROBEAT/.test(txt)) return 'SOUL_FUNK_RNB';
  if (/ORCHESTRAL|SYMPHONIC|FILM SCORE|CLASSICAL|BAROQUE|ROMANTIC|CHAMBER|CHORALE|OPERA|MINUET|WALTZ|MARCH|MEDIEVAL|RENAISSANCE|GREGORIAN|TRAILER|EPIC/.test(txt)) return 'CLASSICAL_ORCH';
  if (/METAL|PUNK|ROCK|GRUNGE|EMO|GARAGE|SURF|PSYCH|PROG|BLUES ROCK|HARD-ROCK|GLAM|SHOEGAZE|INDIE/.test(txt)) return 'ROCK_INDIE_METAL';
  if (/FOLK|COUNTRY|BLUEGRASS|BLUES|AMERICANA|CELTIC|JIG|REEL|APPALACHIAN|SINGER|ACOUSTIC|BALLAD|FADO|FLAMENCO|IBERIAN/.test(txt)) return 'FOLK_COUNTRY_BLUES';
  return 'WORLD_TRAD';
}

const FLAGSHIPS = new Set([
  'HOUSE', 'ACID HOUSE', 'DEEP HOUSE', 'TECHNO', 'TRANCE', 'BOSSA', 'JAZZ', 'SWING',
  'BEBOP', 'BLUES', 'REGGAE', 'DUB', 'FLAMENCO', 'SOUL', 'FUNK', 'NEO-SOUL',
  'HIP-HOP', 'BOOM BAP', 'TRAP', 'PUNK', 'METAL', 'COUNTRY', 'DRUM+BASS', 'JUNGLE',
  'SYNTHWAVE', 'AMBIENT', 'DOWNTEMPO', 'VIENNA', 'ORCHESTRAL', 'PIANO SONATA',
  'NOCTURNE', 'ETUDE', 'GAMELAN', 'TAQSIM', 'KHYAL', 'VARNAM', 'KRITI', 'DASTGAH',
  'TASNIF', 'GUQIN', 'GREGORIAN', 'STRING QT', 'DISCO', 'GOSPEL', 'SALSA', 'SAMBA',
  'SKANK', 'SKA', 'ROCKSTEADY', 'SHOEGAZE', 'DREAM POP', 'IDM', 'UK GARAGE',
]);

function isProtectedModal(g) {
  if (ONE_CHORD.has(g.name) || ['GAMELAN', 'VARNAM', 'GUQIN', 'TAQSIM', 'KHYAL', 'DASTGAH', 'TASNIF', 'KRITI'].includes(g.name)) return true;
  if (g.practice === 'DRONE' || g.tuning) return true;
  if (g.follow === 'NONE' && g.keys === 'LINE' && (g.cycles || []).flat().every(x => x === 0)) return true;
  return false;
}
function isPureDroneOrChant(g) {
  if (isProtectedModal(g)) return true;
  return /CHANT|DRONE|RAGA|GAMELAN|TALA|GREGORIAN|ZEMA|DHRUPAD|KHYAL|CARNATIC|STICHERON|SEQUENCE|ANTIPHON/i.test(
    `${g.name || ''} ${g.tradition || ''} ${g.family || ''}`
  );
}

const MISSING_PLACES = {
  'SOUL': 'Memphis',
  'SURF': 'Southern California',
  'METAL': 'Birmingham',
  'JAZZ WALTZ': 'New York',
  'JIG': 'Ireland',
  'MINUET': 'Paris',
  'BREAKBEAT': 'London',
  'TAMBOURINE': 'New Orleans',
  'SPY': 'London',
  'ORCHESTRAL': 'Vienna',
  'NEO-SOUL': 'Philadelphia',
  'DEEP HOUSE': 'Chicago',
  'PSYCH': 'San Francisco',
  'RAGA': 'Varanasi',
};

// Archetype-idiomatic theme builders (preserving exact pattern length & valid syntax [1-8.-])
const ARCH_STYLE = {
  HOUSE_ACID:       { bassDegs: [1, 1, 5, 6, 4, 3, 8], bassDensity: 0.42, compSteps: [2, 6, 10, 14], compDegs: [1, 3, 5, 7], melDegs: [1, 2, 3, 5, 6, 8], melDensity: 0.36, sustain: 0.35 },
  TECHNO_RAVE:      { bassDegs: [1, 1, 1, 5, 6, 4, 8], bassDensity: 0.56, compSteps: [2, 5, 10, 13], compDegs: [1, 5, 4, 7], melDegs: [1, 3, 4, 5, 6, 7], melDensity: 0.38, sustain: 0.25 },
  AMBIENT_DREAM:    { bassDegs: [1, 5, 4, 6],          bassDensity: 0.18, compSteps: [0, 8],         compDegs: [1, 3, 5, 6], melDegs: [1, 2, 3, 5, 6, 8], melDensity: 0.24, sustain: 0.72 },
  SYNTH_POP_WAVE:   { bassDegs: [1, 5, 6, 4, 3, 8],    bassDensity: 0.48, compSteps: [0, 4, 8, 12],  compDegs: [1, 3, 5, 6], melDegs: [1, 2, 3, 4, 5, 6, 8], melDensity: 0.42, sustain: 0.40 },
  DUB_REGGAE_LATIN: { bassDegs: [1, 3, 5, 6, 4],       bassDensity: 0.34, compSteps: [2, 6, 10, 14], compDegs: [3, 5, 1, 6], melDegs: [1, 3, 4, 5, 6, 8], melDensity: 0.32, sustain: 0.34 },
  HIPHOP_LOFI:      { bassDegs: [1, 5, 4, 6, 3],       bassDensity: 0.28, compSteps: [0, 6, 10, 14], compDegs: [3, 5, 7, 1], melDegs: [1, 3, 4, 5, 6, 7], melDensity: 0.30, sustain: 0.46 },
  JAZZ_BOSSA:       { bassDegs: [1, 3, 5, 6, 4, 2, 7], bassDensity: 0.34, compSteps: [0, 3, 6, 10, 12], compDegs: [3, 5, 7, 2], melDegs: [1, 2, 3, 4, 5, 6, 7, 8], melDensity: 0.42, sustain: 0.40 },
  SOUL_FUNK_RNB:    { bassDegs: [1, 3, 5, 6, 7, 8],    bassDensity: 0.44, compSteps: [2, 6, 10, 14], compDegs: [3, 5, 7, 1], melDegs: [1, 2, 3, 5, 6, 8], melDensity: 0.38, sustain: 0.34 },
  CLASSICAL_ORCH:   { bassDegs: [1, 5, 4, 3, 6, 2],    bassDensity: 0.24, compSteps: [0, 4, 8, 12],  compDegs: [1, 3, 5, 4], melDegs: [1, 2, 3, 4, 5, 6, 7, 8], melDensity: 0.42, sustain: 0.56 },
  BREAKS_DNB:       { bassDegs: [1, 1, 5, 6, 4, 8],    bassDensity: 0.36, compSteps: [3, 6, 11, 14], compDegs: [1, 5, 3, 6], melDegs: [1, 3, 4, 5, 6, 8], melDensity: 0.34, sustain: 0.30 },
  EXPERIMENTAL_IDM: { bassDegs: [1, 4, 5, 7, 6, 8],    bassDensity: 0.30, compSteps: [1, 5, 9, 13],  compDegs: [1, 4, 5, 7], melDegs: [1, 2, 4, 5, 6, 7, 8], melDensity: 0.36, sustain: 0.28 },
  ROCK_INDIE_METAL: { bassDegs: [1, 1, 5, 4, 6, 8],    bassDensity: 0.50, compSteps: [0, 2, 4, 6, 8, 10, 12, 14], compDegs: [1, 5, 4, 3], melDegs: [1, 2, 3, 4, 5, 6, 8], melDensity: 0.38, sustain: 0.42 },
  FOLK_COUNTRY_BLUES: { bassDegs: [1, 5, 4, 6, 3],     bassDensity: 0.30, compSteps: [2, 6, 10, 14], compDegs: [1, 3, 5, 4], melDegs: [1, 2, 3, 4, 5, 6, 8], melDensity: 0.40, sustain: 0.44 },
  WORLD_TRAD:       { bassDegs: [1, 5, 4, 2, 6],       bassDensity: 0.32, compSteps: [0, 3, 6, 9, 12], compDegs: [1, 3, 5, 6], melDegs: [1, 2, 3, 4, 5, 6, 7, 8], melDensity: 0.42, sustain: 0.38 },
};

function makeCellRow(len, rand, opts) {
  const arr = Array(len).fill('.');
  const { degs, density, sustain, forceStart, stepPool } = opts;
  let lastDeg = degs[0];
  let holding = false;
  for (let i = 0; i < len; i++) {
    const allowed = stepPool ? stepPool.includes(i % 16) : true;
    const trigger = (forceStart && i === 0) || (allowed && rand() < density);
    if (trigger) {
      let d;
      if (forceStart && i === 0) d = degs[0];
      else if (rand() < 0.65) {
        // Stepwise motion preferred for singable lines
        const idx = degs.indexOf(lastDeg);
        const shift = rand() < 0.5 ? 1 : -1;
        d = degs[Math.max(0, Math.min(degs.length - 1, (idx >= 0 ? idx : 0) + shift))];
      } else {
        d = degs[Math.floor(rand() * degs.length)];
      }
      arr[i] = String(d);
      lastDeg = d;
      holding = rand() < sustain;
    } else if (holding && i > 0 && rand() < sustain) {
      arr[i] = '-';
    } else {
      holding = false;
      arr[i] = '.';
    }
  }
  if (!arr.some(c => /[1-8]/.test(c))) arr[0] = String(degs[0]);
  return arr.join('');
}

function generateThemeSet(g, arch, attempt) {
  const rand = rng(stableHash(`${g.name}::theme::${attempt}`));
  const st = ARCH_STYLE[arch] || ARCH_STYLE.WORLD_TRAD;
  const orig = Array.isArray(g.themes) && g.themes.length === 3 ? g.themes : ['1---5---1---5---', '..5...5...5...5.', '1-3-5---4-3-2-1-'];
  const l0 = orig[0].length || 16;
  const l1 = orig[1].length || 16;
  const l2 = orig[2].length || 16;

  // Preserve pentatonic/modal note vocabulary if original only uses subset (e.g., 1,2,3,5,6)
  const origMelDegs = [...new Set((orig[2] || '').match(/[1-8]/g) || [])].map(Number);
  const melDegs = origMelDegs.length >= 3 && origMelDegs.length <= 5 ? origMelDegs : st.melDegs;

  // Check if comp is offbeat skank (reggae/dub/ska) -> keep offbeat step positions strictly!
  const isSkank = /REGGAE|DUB|SKA|ROCKSTEADY|ROOTS|LOVERS/.test(`${g.name} ${g.family || ''}`.toUpperCase())
    || (orig[1].startsWith('..') && orig[1].replace(/[^1-8]/g, '').length <= 4);
  const compPool = isSkank ? [2, 6, 10, 14] : st.compSteps;
  const compDensity = isSkank ? 0.85 : Math.min(0.68, 0.35 + rand() * 0.32);

  // Bass: always anchor tonic on step 0 unless pure ambient/reggae pocket
  const bassPool = Array.from({ length: l0 }, (_, i) => i);
  const bass = makeCellRow(l0, rand, {
    degs: st.bassDegs,
    density: Math.max(0.16, Math.min(0.68, st.bassDensity + (rand() - 0.5) * 0.22)),
    sustain: st.sustain * 0.85,
    forceStart: !isSkank,
    stepPool: bassPool,
  });
  const comp = makeCellRow(l1, rand, {
    degs: st.compDegs,
    density: compDensity,
    sustain: isSkank ? 0.1 : st.sustain * 0.65,
    forceStart: !isSkank && compPool.includes(0) && rand() < 0.65,
    stepPool: compPool,
  });
  const melody = makeCellRow(l2, rand, {
    degs: melDegs,
    density: Math.max(0.22, Math.min(0.62, st.melDensity + (rand() - 0.5) * 0.20)),
    sustain: st.sustain,
    forceStart: rand() < 0.55,
  });
  return [bass, comp, melody];
}

// Idiom-safe drum micro-variation: only embellishes hi-hat/ride/rim/clap/tom lanes
// while keeping every kick & snare anchor untouched so four-on-the-floor, backbeat,
// one-drop, and train-beat rules stay 100% intact.
function varyDrums(g, attempt) {
  const src = g.drums || {};
  const lanes = Object.keys(src);
  if (!lanes.length) return src;
  const out = {};
  for (const k of lanes) out[k] = src[k];
  const len = (src.H || src.K || src.S || src[lanes[0]] || '').length || 16;
  if (len < 8) return out;
  const rand = rng(stableHash(`${g.name}::drum::${attempt}`));

  // Pick a safe embellishment lane (never modify K or S)
  const isTraditional = /WALTZ|MARCH|FOLK|COUNTRY|MINUET|TANGO/.test(g.name.toUpperCase());
  const pickLane = out.H ? 'H' : out.O ? 'O' : out.R ? 'R' : out.C ? 'C' : (out.T ? 'T' : null);
  if (pickLane) {
    const arr = out[pickLane].split('');
    const changes = 1 + (attempt % 2);
    for (let c = 0; c < changes; c++) {
      const idx = 1 + Math.floor(rand() * (len - 1));
      if (pickLane === 'H' && idx % 2 === 1) {
        arr[idx] = arr[idx] === 'x' ? '.' : 'x';
      } else if (arr[idx] === '.') {
        arr[idx] = 'x';
      }
    }
    // Keep at least 6 H/S hits if country train beat
    const trainCount = ((out.S || '').match(/x/g) || []).length + ((pickLane === 'H' ? arr.join('') : (out.H || '')).match(/x/g) || []).length;
    if (/COUNTRY|CTRY|BLUEGRASS|HONKY|OUTLAW|NASHVILLE|WEST SWING|AMERICANA|TRUCKER/.test(g.name.toUpperCase()) && trainCount < 6) {
      for (let i = 0; i < len; i += 2) arr[i] = 'x';
    }
    // Keep trap 16th hats intact
    if (g.name.toUpperCase().includes('TRAP') && ((arr.join('').match(/x/g) || []).length < 8)) {
      for (let i = 0; i < len; i += 2) arr[i] = 'x';
    }
    out[pickLane] = arr.join('');
  }
  // Optionally add subtle rim/open-hat accent on non-traditional colliding genres
  if (!isTraditional && !out.R && rand() < 0.45 && attempt >= 1) {
    const r = Array(len).fill('.');
    const pos = [3, 7, 11, 13, 15].filter(i => i < len);
    r[pos[Math.floor(rand() * pos.length)]] = 'x';
    out.R = r.join('');
  } else if (!isTraditional && !out.O && out.H && rand() < 0.45) {
    const o = Array(len).fill('.');
    const pos = [2, 6, 10, 14].filter(i => i < len);
    o[pos[Math.floor(rand() * pos.length)]] = 'x';
    out.O = o.join('');
  }
  return out;
}

const MOTION_POOL = {
  HOUSE_ACID:       [{ m: 3, type: 'DIODE CLIP', low: 4, high: 16 }, { m: 2, type: 'BBD', low: 6, high: 20 }],
  TECHNO_RAVE:      [{ m: 3, type: 'DIODE CLIP', low: 6, high: 20 }, { m: 2, type: 'HALL 16', low: 8, high: 22 }],
  AMBIENT_DREAM:    [{ m: 2, type: 'CLOUD', low: 10, high: 28 }, { m: 3, type: 'TANK', low: 10, high: 26 }],
  SYNTH_POP_WAVE:   [{ m: 2, type: 'BBD', low: 8, high: 24 }, { m: 3, type: 'TAPE', low: 6, high: 18 }],
  DUB_REGGAE_LATIN: [{ m: 2, type: 'FIR ECHO', low: 8, high: 26 }, { m: 3, type: 'BBD', low: 8, high: 24 }],
  HIPHOP_LOFI:      [{ m: 2, type: 'VINYL', low: 10, high: 26 }, { m: 3, type: 'TAPE', low: 8, high: 22 }],
  JAZZ_BOSSA:       [{ m: 3, type: 'HALL 16', low: 4, high: 14 }, { m: 2, type: 'TAPE', low: 4, high: 12 }],
  SOUL_FUNK_RNB:    [{ m: 2, type: 'TAPE', low: 5, high: 16 }, { m: 3, type: 'HALL 16', low: 5, high: 14 }],
  CLASSICAL_ORCH:   [{ m: 2, type: 'HALL 16', low: 6, high: 18 }, { m: 3, type: 'TANK', low: 6, high: 16 }],
  BREAKS_DNB:       [{ m: 3, type: 'DIODE CLIP', low: 6, high: 18 }, { m: 2, type: 'FIR ECHO', low: 8, high: 22 }],
  EXPERIMENTAL_IDM: [{ m: 2, type: 'CLOUD', low: 12, high: 30 }, { m: 3, type: 'VHS', low: 10, high: 28 }],
  ROCK_INDIE_METAL: [{ m: 2, type: 'TAPE', low: 5, high: 16 }, { m: 3, type: 'HALL 16', low: 4, high: 12 }],
  FOLK_COUNTRY_BLUES: [{ m: 2, type: 'HALL 16', low: 4, high: 12 }, { m: 3, type: 'TAPE', low: 4, high: 12 }],
  WORLD_TRAD:       [{ m: 2, type: 'HALL 16', low: 5, high: 14 }, { m: 3, type: 'TAPE', low: 4, high: 12 }],
};

// Track counts and changes
const counts = {
  cyclesFixed: 0,
  placesFilled: 0,
  kinExpanded: 0,
  themesUniquified: 0,
  drumsUniquified: 0,
  motionAdded: 0,
  motionReverted: 0,
};

// 1. Fix VIENNA and DOWNTEMPO single-chord verse cycles[0], and restore pure modal cycles
for (const [nm, newCyc] of [['VIENNA', [0, 5, 3, 6]], ['DOWNTEMPO', [0, 3, 5, 4]]]) {
  const g = byName.get(nm);
  if (g && Array.isArray(g.cycles) && g.cycles.length && g.cycles[0].every(x => x === 0)) {
    g.cycles[0] = newCyc;
    counts.cyclesFixed++;
  }
}
for (const nm of ['GUQIN', 'TAQSIM', 'DASTGAH', 'TASNIF']) {
  const g = byName.get(nm);
  if (g && JSON.stringify(g.cycles) !== '[[0,0,0,0],[0,0,0,0],[0,0,0,0]]') {
    g.cycles = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    counts.cyclesFixed++;
  }
}

// 2. Backfill missing place metadata
for (const g of genres) {
  if ((!g.place || !String(g.place).trim()) && MISSING_PLACES[g.name]) {
    g.place = MISSING_PLACES[g.name];
    counts.placesFilled++;
  }
}

// 3. Expand thin kin arrays (< 4 valid unique siblings -> 6)
for (const g of genres) {
  const arch = classifyArchetype(g);
  const existing = (Array.isArray(g.kin) ? g.kin : []).filter(k => byName.has(k) && k !== g.name);
  const seen = new Set([g.name, ...existing]);
  if (existing.length < 4) {
    const picked = [...existing];
    const candidates = genres
      .filter(o => !seen.has(o.name))
      .map(o => {
        let score = 0;
        if (o.tradition && o.tradition === g.tradition) score += 50;
        if (o.family && o.family === g.family) score += 35;
        if (classifyArchetype(o) === arch) score += 25;
        if (o.mode === g.mode) score += 10;
        score -= Math.min(20, Math.abs((o.bpm || 120) - (g.bpm || 120)) / 3);
        return { name: o.name, score };
      })
      .sort((a, b) => b.score - a.score);
    for (const c of candidates) {
      if (picked.length >= 6) break;
      if (!seen.has(c.name)) { seen.add(c.name); picked.push(c.name); }
    }
    g.kin = picked;
    counts.kinExpanded++;
  }
}

// 4. Break theme collapse while preserving flagship & modal/drone anchors
const seenThemes = new Set();
// Sort so flagships & protected modal genres claim their original theme FIRST
const themeOrder = [...genres].sort((a, b) => {
  const pa = (isProtectedModal(a) ? 0 : FLAGSHIPS.has(a.name) ? 1 : 2);
  const pb = (isProtectedModal(b) ? 0 : FLAGSHIPS.has(b.name) ? 1 : 2);
  if (pa !== pb) return pa - pb;
  return a.name.localeCompare(b.name);
});
for (const g of themeOrder) {
  const origKey = JSON.stringify(g.themes || []);
  if (!seenThemes.has(origKey) || isProtectedModal(g)) {
    seenThemes.add(origKey);
    continue;
  }
  const arch = classifyArchetype(g);
  let chosen = null;
  for (let attempt = 1; attempt <= 24; attempt++) {
    const cand = generateThemeSet(g, arch, attempt);
    const ck = JSON.stringify(cand);
    if (!seenThemes.has(ck)) {
      chosen = cand;
      seenThemes.add(ck);
      break;
    }
  }
  if (chosen) {
    g.themes = chosen;
    counts.themesUniquified++;
  }
}

// 5. Differentiate colliding drum grooves (idiom-safe, keeping flagships & drumless untouched)
const seenDrums = new Set();
for (const g of themeOrder) {
  const d = g.drums || {};
  if (!Object.keys(d).length || isProtectedModal(g)) continue;
  const dk = JSON.stringify(d);
  if (!seenDrums.has(dk)) {
    seenDrums.add(dk);
    continue;
  }
  let chosen = null;
  for (let attempt = 1; attempt <= 16; attempt++) {
    const cand = varyDrums(g, attempt);
    const ck = JSON.stringify(cand);
    if (!seenDrums.has(ck)) {
      chosen = cand;
      seenDrums.add(ck);
      break;
    }
  }
  if (chosen) {
    g.drums = chosen;
    counts.drumsUniquified++;
  }
}

// 6. Prune any dead existing motion (seed 7) and add validated FX motion arcs where missing
B.setGenres(doc);
for (const g of genres) {
  if (Array.isArray(g.motion) && g.motion.length > 0) {
    try {
      const song = B.build(null, { genre: g.name, seed: 7 });
      const alive = g.motion.filter(x => {
        const t = song.band.members[x.m];
        const targets = song.tracks.filter((tr, i) => i === t || tr.band?.layer?.of === t);
        return targets.length > 0 && targets.every(tr => {
          const idx = tr.inserts.findIndex(ins => ins && ins.type === x.type);
          return idx >= 0 && !!tr.patterns.flatMap(p => p.lanes || [])
            .find(l => l.dst === 'INSERT ' + (idx + 1) + ' MIX' && new Set(l.vals).size > 1);
        });
      });
      if (alive.length !== g.motion.length) {
        if (alive.length) g.motion = alive; else delete g.motion;
        counts.motionReverted += (g.motion ? 0 : 1);
      }
    } catch {}
    continue;
  }
  if (isPureDroneOrChant(g)) continue;
  const arch = classifyArchetype(g);
  const pool = MOTION_POOL[arch];
  if (!pool) continue;
  const h = stableHash(g.name);
  const pick = pool[h % pool.length];
  const candidate = [{ m: pick.m, type: pick.type, low: pick.low, high: pick.high }];
  const prev = g.motion;
  g.motion = candidate;
  try {
    const song = B.build(null, { genre: g.name, seed: 7 });
    const r = inspect(song);
    const t = song.band.members[pick.m];
    const tr = song.tracks[t];
    const idx = tr ? tr.inserts.findIndex(ins => ins && ins.type === pick.type) : -1;
    const moving = tr && idx >= 0 && tr.patterns.flatMap(p => p.lanes || [])
      .find(l => l.dst === 'INSERT ' + (idx + 1) + ' MIX' && new Set(l.vals).size > 1);
    if (r.issues.size === 0 && moving) {
      counts.motionAdded++;
    } else {
      if (prev === undefined) delete g.motion; else g.motion = prev;
      counts.motionReverted++;
    }
  } catch {
    if (prev === undefined) delete g.motion; else g.motion = prev;
    counts.motionReverted++;
  }
}

console.log('Upgrade summary:', JSON.stringify(counts, null, 2));
const uniqueThemesAfter = new Set(genres.map(g => JSON.stringify(g.themes))).size;
const uniqueDrumsAfter = new Set(genres.map(g => JSON.stringify(g.drums))).size;
const withMotionAfter = genres.filter(g => g.motion && g.motion.length).length;
console.log(`uniqueThemes=${uniqueThemesAfter}/516 uniqueDrums=${uniqueDrumsAfter}/516 withMotion=${withMotionAfter}/516`);

if (APPLY) {
  const topKeys = Object.keys(doc).filter(k => k !== 'genres');
  const parts = topKeys.map(k => JSON.stringify(k) + ':' + JSON.stringify(doc[k]));
  const genresStr = '[\n' + doc.genres.map(x => JSON.stringify(x)).join(',\n') + '\n]';
  parts.push('"genres":' + genresStr);
  fs.writeFileSync(GENRES_PATH, '{\n' + parts.join(',\n') + '\n}\n');
  console.log(`Wrote ${GENRES_PATH}`);
} else {
  console.log('Dry-run only. Pass --apply to write ui/genres.json');
}
