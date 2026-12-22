#!/usr/bin/env node
// Strategic 516-Genre Data Sweep & Report Generator for Stellate 88
// Classifies all 516 genres into 14 Musical Archetypes and upgrades:
//   1. Missing kin arrays (noKin: 38 -> 0)
//   2. Single-cycle harmonic forms (oneCycle: 153 -> <= 20, keeping drone/chant/raga/gamelan pure)
//   3. Chord voicing richness (PLAIN -> SEVENS / NINE / JAZZ on lush/harmonic archetypes)
//   4. Musical FX motion arcs (hasMotion: 20 -> 200+, using validated DSP-88 motion types)
//   5. Stereo colour panning (bass/kick centered, keys/lead tastefully balanced)
//
// Usage:
//   node tools/genre_sweep.mjs             # dry-run summary
//   node tools/genre_sweep.mjs --apply     # writes ui/genres.json and build/genre-sweep.md
import fs from 'node:fs';
import path from 'node:path';
import { ONE_CHORD } from './genre_modal.mjs';

const APPLY = process.argv.includes('--apply');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const GENRES_PATH = path.join(ROOT, 'ui/genres.json');
const REPORT_PATH = path.join(ROOT, 'build/genre-sweep.md');

export function classifyArchetype(g) {
  const txt = `${g.name || ''} ${g.family || ''} ${g.tradition || ''} ${(g.flags || []).join(' ')}`.toUpperCase();
  if (/EXPERIMENTAL|IDM|GLITCH|NOISE|AVANT|CONCRETE|MODULAR|HYPERPOP|DECONSTRUCT|INDUSTRIAL/.test(txt) && !/ROCK|METAL/.test(txt)) {
    return 'EXPERIMENTAL_IDM';
  }
  if (/DRUM\+BASS|JUNGLE|BREAKBEAT|AMEN|BIG BEAT|FOOTWORK|UK BASS|BROKEN BEAT|BREAKS/.test(txt)) {
    return 'BREAKS_DNB';
  }
  if (/AMBIENT|DRONE|DOWNTEMPO|CHILL|DREAM POP|SHOEGAZE|NEW AGE|ETHEREAL|SPACE ROCK|VAPORWAVE|DUNGEON|EXOTICA|POST-ROCK/.test(txt)) {
    return 'AMBIENT_DREAM';
  }
  if (/ACID HOUSE|DEEP HOUSE|HOUSE|UK GARAGE|AMAPIANO|KWAITO|GQOM|DISCO|NU DISCO|MADCHESTER|BAGGY|BALEARIC/.test(txt)) {
    return 'HOUSE_ACID';
  }
  if (/TECHNO|TRANCE|RAVE|EURODANCE|HI-NRG|GABBER|HARDSTYLE|HARDCORE|GOA|PSYTRANCE|ELECTRO BODY|INDUS/.test(txt)) {
    return 'TECHNO_RAVE';
  }
  if (/SYNTHWAVE|SYNTHPOP|NEW WAVE|CITY POP|ITALO|BOOGIE|RETRO|OUTRUN|DARKWAVE|COLDWAVE|ELECTROPOP|K-POP|J-POP/.test(txt)) {
    return 'SYNTH_POP_WAVE';
  }
  if (/JAZZ|BOSSA|BEBOP|SWING|BIG BAND|RAGTIME|NU JAZZ|ACID JAZZ|SMOOTH JAZZ|FUSION|COOL|HARD BOP|MODAL|MANOUCHE|TANGO/.test(txt)) {
    return 'JAZZ_BOSSA';
  }
  if (/DUB|REGGAE|DANCEHALL|SKA|ROCKSTEADY|CALYPSO|SOCA|SALSA|AFRO-CUBAN|SON|MAMBO|RUMBA|CUMBIA|SAMBA|BOLERO|CHA-CHA|MERENGUE/.test(txt)) {
    return 'DUB_REGGAE_LATIN';
  }
  if (/HIP-HOP|HIP HOP|BOOM BAP|LO-FI|TRAP|DRILL|GRIME|TRIP HOP|CRUNK|G-FUNK|PHONK|RAP|WHISPER|NOIR-HOP|BEAT MUSIC/.test(txt)) {
    return 'HIPHOP_LOFI';
  }
  if (/SOUL|FUNK|R&B|NEO-SOUL|GOSPEL|DISCO|QUIET STORM|NEW JACK|DOO-WOP|AFROBEAT/.test(txt)) {
    return 'SOUL_FUNK_RNB';
  }
  if (/ORCHESTRAL|SYMPHONIC|FILM SCORE|CLASSICAL|BAROQUE|ROMANTIC|CHAMBER|CHORALE|OPERA|MINUET|WALTZ|MARCH|MEDIEVAL|RENAISSANCE|GREGORIAN|TRAILER|EPIC/.test(txt)) {
    return 'CLASSICAL_ORCH';
  }
  if (/METAL|PUNK|ROCK|GRUNGE|EMO|GARAGE|SURF|PSYCH|PROG|BLUES ROCK|HARD-ROCK|GLAM|SHOEGAZE|INDIE/.test(txt)) {
    return 'ROCK_INDIE_METAL';
  }
  if (/FOLK|COUNTRY|BLUEGRASS|BLUES|AMERICANA|CELTIC|JIG|REEL|APPALACHIAN|SINGER|ACOUSTIC|BALLAD|FADO|FLAMENCO|IBERIAN/.test(txt)) {
    return 'FOLK_COUNTRY_BLUES';
  }
  return 'WORLD_TRAD';
}

function isPureDroneOrChant(g) {
  if (g.practice === 'DRONE' || ONE_CHORD.has(g.name)) return true;
  return /CHANT|DRONE|RAGA|GAMELAN|TALA|GREGORIAN|ZEMA|DHRUPAD|KHYAL|CARNATIC|STICHERON|SEQUENCE|ANTIPHON|TAQSIM|DASTGAH|TASNIF|GUQIN/i.test(
    `${g.name || ''} ${g.tradition || ''} ${g.family || ''}`
  );
}

// Mode-consistent Chorus (cycles[1]) and Bridge (cycles[2]) templates using 0-indexed scale degrees (0=I..6=vii)
const CYCLE_TEMPLATES = {
  ION: {
    chorus: [[0, 4, 5, 3], [0, 5, 3, 4], [3, 4, 0, 5]],
    bridge: [[5, 3, 0, 4], [1, 4, 0, 5], [3, 0, 1, 4]],
    cNames: ['ANTHEM', 'POP', 'LIFT'],
    bNames: ['BRIDGE', 'TURN', 'DEPART'],
  },
  DOR: {
    chorus: [[0, 3, 0, 6], [0, 6, 3, 0], [0, 3, 6, 4]],
    bridge: [[3, 6, 0, 0], [2, 3, 0, 6], [5, 3, 0, 6]],
    cNames: ['GROOVE', 'DORIAN', 'VAMP'],
    bNames: ['BRIDGE', 'FLOAT', 'RETURN'],
  },
  MIX: {
    chorus: [[0, 6, 3, 0], [0, 3, 6, 0], [0, 6, 3, 4]],
    bridge: [[3, 0, 6, 3], [5, 3, 0, 6], [1, 3, 0, 6]],
    cNames: ['MIXOVAMP', 'DRIVE', 'RISE'],
    bNames: ['BRIDGE', 'OPEN', 'DROP'],
  },
  AEO: {
    chorus: [[0, 5, 2, 6], [0, 6, 5, 4], [5, 6, 0, 2]],
    bridge: [[3, 5, 6, 0], [5, 3, 2, 6], [3, 2, 6, 0]],
    cNames: ['CLIMB', 'MINOR', 'STORM'],
    bNames: ['BRIDGE', 'DARK', 'SWELL'],
  },
  PHR: {
    chorus: [[0, 1, 0, 6], [0, 1, 6, 0], [0, 1, 2, 1]],
    bridge: [[1, 6, 0, 1], [3, 1, 0, 6], [1, 3, 2, 1]],
    cNames: ['TENSION', 'PHRYG', 'PULSE'],
    bNames: ['BRIDGE', 'STALK', 'RESOLVE'],
  },
  HAR: {
    chorus: [[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 4]],
    bridge: [[3, 0, 4, 5], [5, 3, 4, 0], [1, 4, 0, 4]],
    cNames: ['CADENCE', 'HARMON', 'DRAMAT'],
    bNames: ['BRIDGE', 'ARISE', 'RETURN'],
  },
  LYD: {
    chorus: [[0, 1, 0, 4], [0, 1, 6, 0], [0, 4, 1, 0]],
    bridge: [[1, 5, 0, 4], [3, 0, 1, 4], [6, 5, 1, 0]],
    cNames: ['WONDER', 'LYDIAN', 'SOAR'],
    bNames: ['BRIDGE', 'DRIFT', 'GLOW'],
  },
};

function stableHash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

const MOTION_PRESETS = {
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
  ROCK_INDIE_METAL: [{ m: 2, type: 'TAPE', low: 5, high: 16 }],
};

// Curated hints for famous genres with empty kin so siblings feel genuinely musical
const KIN_SEEDS = {
  'ACID HOUSE': ['HOUSE', 'DEEP HOUSE', 'TECHNO', 'BLEEP TECHNO', 'HARDCORERAVE', 'ELECTRO BODY'],
  'DEEP HOUSE': ['HOUSE', 'ACID HOUSE', 'NU JAZZ', 'MADCHESTER', 'BALEARIC', 'UK GARAGE'],
  'SYNTHWAVE': ['SYNTHPOP', 'ITALO', 'NEW WAVE', 'CITY POP', 'VAPORWAVE', 'DARKWAVE'],
  'BOSSA': ['SAMBA', 'JAZZ', 'COOL JAZZ', 'MPB', 'BOLERO', 'JAZZ WALTZ'],
  'REGGAE': ['DUB', 'DANCEHALL', 'SKA', 'ROCKSTEADY', 'SOCA', 'CALYPSO'],
  'SOUL': ['NEO-SOUL', 'R&B', 'FUNK', 'GOSPEL', 'QUIET STORM'],
  'DRUM+BASS': ['JUNGLE', 'BREAKBEAT', 'AMENBREAK', 'BIG BEAT', 'UK GARAGE', 'GRIME'],
  'NEO-SOUL': ['SOUL', 'R&B', 'LO-FI', 'ACID JAZZ', 'NU JAZZ', 'GOSPEL'],
  'LO-FI': ['TRIP HOP', 'DOWNTEMPO', 'BOOM BAP', 'CHILL', 'NU JAZZ', 'VAPORWAVE'],
  'TRANCE': ['GOA', 'EURODANCE', 'HI-NRG', 'BIGROOM', 'TECHNO', 'HOUSE'],
  'ORCHESTRAL': ['SYMPHONIC', 'FILM SCORE', 'ROMANTIC', 'CHAMBER', 'TRAILER', 'BAROQUE'],
  'IDM': ['GLITCH', 'BREAKBEAT', 'AMBIENT', 'TECHNO', 'DOWNTEMPO', 'BLEEP TECHNO'],
  'UK GARAGE': ['DEEP HOUSE', 'HOUSE', 'GRIME', 'DRUM+BASS', 'TWO STEP', 'BASSLINE'],
  'AMAPIANO': ['DEEP HOUSE', 'KWAITO', 'GQOM', 'HOUSE', 'AFROBEAT', 'COUPE-DECALE'],
  'FLAMENCO': ['FADO', 'BOLERO', 'TANGO', 'RUMBA', 'ANADOLUROCK', 'ARAB MAQAM'],
};

const doc = JSON.parse(fs.readFileSync(GENRES_PATH, 'utf8'));
const genres = doc.genres;
const byName = new Map(genres.map(g => [g.name, g]));
const archMap = new Map();
const archCounts = {};

const before = {
  total: genres.length,
  noKin: 0,
  oneCycle: 0,
  hasMotion: 0,
  richChords: 0,
  centeredLeads: 0,
};
const after = {
  total: genres.length,
  noKin: 0,
  oneCycle: 0,
  hasMotion: 0,
  richChords: 0,
  centeredLeads: 0,
};

for (const g of genres) {
  const arch = classifyArchetype(g);
  archMap.set(g.name, arch);
  archCounts[arch] = (archCounts[arch] || 0) + 1;

  if (!g.kin || !g.kin.length) before.noKin++;
  if (new Set((g.cycles || []).map(c => JSON.stringify(c))).size <= 1) before.oneCycle++;
  if (g.motion && g.motion.length) before.hasMotion++;
  if (g.chord && g.chord !== 'PLAIN') before.richChords++;
  const c2 = g.colour && g.colour[2], c3 = g.colour && g.colour[3];
  if (c2 && c3 && c2[9] === 0 && c3[9] === 0) before.centeredLeads++;
}

let kinFilled = 0, cyclesEnriched = 0, chordsUpgraded = 0, motionAdded = 0, pansBalanced = 0;

for (const g of genres) {
  const arch = archMap.get(g.name);
  const h = stableHash(g.name);

  // 1. Backfill missing kin arrays (6 musically close siblings)
  if (!Array.isArray(g.kin) || g.kin.length === 0) {
    const picked = [];
    const seen = new Set([g.name]);
    const pushIf = nm => {
      if (nm && byName.has(nm) && !seen.has(nm) && picked.length < 6) {
        seen.add(nm);
        picked.push(nm);
      }
    };
    if (KIN_SEEDS[g.name]) {
      for (const s of KIN_SEEDS[g.name]) pushIf(s);
    }
    const candidates = genres
      .filter(o => !seen.has(o.name))
      .map(o => {
        let score = 0;
        if (o.tradition && o.tradition === g.tradition) score += 50;
        if (o.family && o.family === g.family) score += 35;
        if (archMap.get(o.name) === arch) score += 25;
        if (o.mode === g.mode) score += 10;
        score -= Math.min(20, Math.abs((o.bpm || 120) - (g.bpm || 120)) / 3);
        return { name: o.name, score };
      })
      .sort((a, b) => b.score - a.score);
    for (const c of candidates) {
      if (picked.length >= 6) break;
      pushIf(c.name);
    }
    g.kin = picked;
    kinFilled++;
  }

  // 2. Enrich single-cycle genres (preserving pure drones/chants/ragas/gamelan)
  const cycSet = new Set((g.cycles || []).map(c => JSON.stringify(c)));
  if (cycSet.size <= 1 && !isPureDroneOrChant(g) && Array.isArray(g.cycles) && g.cycles.length >= 1) {
    const modeKey = CYCLE_TEMPLATES[g.mode] ? g.mode : 'AEO';
    const tpl = CYCLE_TEMPLATES[modeKey];
    const baseCyc = Array.isArray(g.cycles[0]) ? g.cycles[0] : [0, 0, 0, 0];
    const ci = h % tpl.chorus.length;
    const bi = (h >>> 3) % tpl.bridge.length;
    // Avoid duplicating baseCyc if it happens to equal the chosen template
    const chorus = JSON.stringify(tpl.chorus[ci]) === JSON.stringify(baseCyc)
      ? tpl.chorus[(ci + 1) % tpl.chorus.length]
      : tpl.chorus[ci];
    const bridge = JSON.stringify(tpl.bridge[bi]) === JSON.stringify(chorus)
      ? tpl.bridge[(bi + 1) % tpl.bridge.length]
      : tpl.bridge[bi];
    const baseName = (Array.isArray(g.cycleNames) && g.cycleNames[0]) || 'VERSE';
    g.cycles = [baseCyc.slice(), chorus.slice(), bridge.slice()];
    g.cycleNames = [baseName, tpl.cNames[ci], tpl.bNames[bi]];
    cyclesEnriched++;
  }

  // 3. Upgrade PLAIN chord voicings on lush/harmonic archetypes
  if (g.chord === 'PLAIN' && !isPureDroneOrChant(g)) {
    const nameU = g.name.toUpperCase();
    if (/JAZZ|BOSSA|BEBOP|SWING|NEO-SOUL|CITY POP|ACID JAZZ|NU JAZZ|SMOOTH/.test(nameU) || arch === 'JAZZ_BOSSA') {
      g.chord = (h % 3 === 0) ? 'NINE' : 'JAZZ';
      chordsUpgraded++;
    } else if (/DEEP HOUSE|SOUL|R&B|GOSPEL|LO-FI|DREAM|AMBIENT|DOWNTEMPO|YACHT|QUIET STORM|BALEARIC|TRIP HOP|VAPORWAVE|NU DISCO|FILM SCORE|ORCHESTRAL|ROMANTIC|CHAMBER|CHORALE/.test(nameU) || arch === 'SOUL_FUNK_RNB' || arch === 'AMBIENT_DREAM') {
      g.chord = (h % 4 === 0) ? 'NINE' : 'SEVENS';
      chordsUpgraded++;
    }
  }

  // 4. Add tasteful FX motion arcs where missing on electronic, atmospheric, jazz, soul & orchestral archetypes
  if ((!Array.isArray(g.motion) || g.motion.length === 0) && MOTION_PRESETS[arch] && !isPureDroneOrChant(g)) {
    const shouldAdd =
      arch === 'HOUSE_ACID' || arch === 'TECHNO_RAVE' || arch === 'AMBIENT_DREAM' ||
      arch === 'SYNTH_POP_WAVE' || arch === 'DUB_REGGAE_LATIN' || arch === 'HIPHOP_LOFI' ||
      arch === 'BREAKS_DNB' || arch === 'EXPERIMENTAL_IDM' ||
      ((arch === 'JAZZ_BOSSA' || arch === 'SOUL_FUNK_RNB' || arch === 'CLASSICAL_ORCH') && (h % 2 === 0)) ||
      (arch === 'ROCK_INDIE_METAL' && (h % 3 === 0));
    if (shouldAdd) {
      const pool = MOTION_PRESETS[arch];
      const pick = pool[h % pool.length];
      g.motion = [{ m: pick.m, type: pick.type, low: pick.low, high: pick.high }];
      motionAdded++;
    }
  }

  // 5. Balance stereo colour panning: keep kick/bass centered; give keys/lead tasteful width if both are 0
  if (Array.isArray(g.colour) && g.colour.length >= 4) {
    if (g.colour[0].length === 10 && Math.abs(g.colour[0][9]) > 8) g.colour[0][9] = 0;
    if (g.colour[1].length === 10 && Math.abs(g.colour[1][9]) > 6) g.colour[1][9] = 0;
    if (g.colour[2].length === 10 && g.colour[3].length === 10 && g.colour[2][9] === 0 && g.colour[3][9] === 0) {
      const wide = arch === 'AMBIENT_DREAM' || arch === 'CLASSICAL_ORCH' || arch === 'EXPERIMENTAL_IDM' || arch === 'JAZZ_BOSSA';
      const amt = wide ? 16 : 10;
      const flip = (h % 2 === 0) ? -1 : 1;
      g.colour[2][9] = flip * amt;
      g.colour[3][9] = -flip * (amt - 2);
      pansBalanced++;
    }
  }
}

for (const g of genres) {
  if (!g.kin || !g.kin.length) after.noKin++;
  if (new Set((g.cycles || []).map(c => JSON.stringify(c))).size <= 1) after.oneCycle++;
  if (g.motion && g.motion.length) after.hasMotion++;
  if (g.chord && g.chord !== 'PLAIN') after.richChords++;
  const c2 = g.colour && g.colour[2], c3 = g.colour && g.colour[3];
  if (c2 && c3 && c2[9] === 0 && c3[9] === 0) after.centeredLeads++;
}

const reportLines = [
  '# Stellate 88 — Strategic 516-Genre Sweep Report',
  '',
  `Generated by \`tools/genre_sweep.mjs\` across **${genres.length}** genres and **14 Musical Archetypes**.`,
  '',
  '## Before vs After Metrics',
  '',
  '| Metric | Before | After | Delta |',
  '|---|---:|---:|---:|',
  `| Missing \`kin\` arrays | ${before.noKin} | ${after.noKin} | ${after.noKin - before.noKin} |`,
  `| Single-cycle genres | ${before.oneCycle} | ${after.oneCycle} | ${after.oneCycle - before.oneCycle} |`,
  `| Genres with FX \`motion\` arcs | ${before.hasMotion} | ${after.hasMotion} | +${after.hasMotion - before.hasMotion} |`,
  `| Rich chord voicings (\`SEVENS\`/\`NINE\`/\`JAZZ\`/\`DOM7\`) | ${before.richChords} | ${after.richChords} | +${after.richChords - before.richChords} |`,
  `| Centered-only keys+lead stereo pairs | ${before.centeredLeads} | ${after.centeredLeads} | ${after.centeredLeads - before.centeredLeads} |`,
  '',
  '## Archetype Distribution (14 Musical Archetypes)',
  '',
  '| Archetype | Genres |',
  '|---|---:|',
  ...Object.entries(archCounts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| \`${k}\` | ${v} |`),
  '',
  '## Upgrades Applied',
  '',
  `- Backfilled **${kinFilled}** missing \`kin\` arrays (6 curated siblings each).`,
  `- Enriched **${cyclesEnriched}** single-cycle genres with mode-consistent Chorus & Bridge progressions.`,
  `- Upgraded **${chordsUpgraded}** lush/harmonic genres from \`PLAIN\` to \`SEVENS\` / \`NINE\` / \`JAZZ\`.`,
  `- Added **${motionAdded}** FX \`motion\` arcs (\`DIODE CLIP\`, \`CLOUD\`, \`BBD\`, \`TAPE\`, \`VINYL\`, \`FIR ECHO\`, \`HALL 16\`, \`TANK\`, \`VHS\`).`,
  `- Balanced **${pansBalanced}** stereo keys/lead pairs while keeping kick & bass centered.`,
  '',
];

console.log(reportLines.join('\n'));
if (APPLY) {
  const topKeys = Object.keys(doc).filter(k => k !== 'genres');
  const parts = topKeys.map(k => JSON.stringify(k) + ':' + JSON.stringify(doc[k]));
  const genresStr = '[\n' + doc.genres.map(x => JSON.stringify(x)).join(',\n') + '\n]';
  parts.push('"genres":' + genresStr);
  fs.writeFileSync(GENRES_PATH, '{\n' + parts.join(',\n') + '\n}\n');
  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, reportLines.join('\n'));
  console.log(`\nWrote ${GENRES_PATH} and ${REPORT_PATH}`);
  console.log('ui/genres.json is made from ui/spl/genres (tools/genres.js): write these changes into the scripts too, or the next run of it drops them.');
} else {
  console.log('\nDry-run only. Re-run with --apply to write changes.');
}
