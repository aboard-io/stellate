// The band: a genre's sounds, kits, automation and transforms put on a song.

import { clamp, clone, Doc, M, O, song, SPL } from './base.js';
import { bandState } from './state.js';
import { AUTO_PARAMS } from './tables.js';
import { previewNote } from './transport.js';
import { getTrackOpsState } from './row-ops.js';
import { applyPresetToTrack } from './sound.js';

export function neural9DefaultEnv(ca, cb, pa, cat, drive) {
  const cStr = String(cat || '');
  const isPad = /Pad|Granular|FX|Drone|Atmos/i.test(cStr) || ca === 4 || (pa >= 88 && pa <= 95);
  const isBowed = /Strings|Bowed/i.test(cStr) || (ca === 5 && (drive || 0) >= 49) || (pa >= 40 && pa <= 44) || (pa >= 48 && pa <= 51);
  const isChoir = /Vocal|Choir/i.test(cStr) || ca === 7 || (pa >= 52 && pa <= 55);
  const isOrgan = /Organ/i.test(cStr) || (pa >= 16 && pa <= 23);
  const isBass = /Bass/i.test(cStr) || (pa >= 32 && pa <= 39);
  const isLeadOrWind = /Lead|Brass|Winds|Synth/i.test(cStr) || ca === 1 || ca === 3 || ca === 8 || (pa >= 56 && pa <= 87);
  const isPluck = /Bell|Modal|Guitar|Pluck|Piano/i.test(cStr) || ca === 6 || (ca === 5 && (drive || 0) < 49) || (pa >= 0 && pa <= 15) || (pa >= 24 && pa <= 31) || (pa >= 45 && pa <= 47);

  if (isPad) return { a: 140, d: 900, s: 92, r: 850 };
  if (isBowed) return { a: 75, d: 600, s: 92, r: 520 };
  if (isChoir) return { a: 90, d: 600, s: 92, r: 620 };
  if (isOrgan) return { a: 12, d: 200, s: 96, r: 160 };
  if (isBass && !isPluck) return { a: 3, d: 420, s: 78, r: 180 };
  if (isLeadOrWind && !isPluck) return { a: 6, d: 500, s: 88, r: 320 };
  if (isPluck) return { a: 2, d: 1600, s: 22, r: 450 };
  if (ca === 2) return { a: 6, d: 500, s: 88, r: 320 };
  return { a: 4, d: 520, s: 86, r: 300 };
}

export async function applyPhysModelPreset(trackIdx, phys) {
  const s = song();
  const tr = s && s.tracks && s.tracks[trackIdx];
  if (!tr || !phys) return;
  if (phys.kind === 'ACU') {
    const kit = window.S88ModelKit.build(SPL.meta, SPL.neural9Instrument);
    applyPresetToTrack(trackIdx,await kit.preset(phys.id));
    return;
  }
  const nextPatch = clone(tr.patch || (M.defaultPatch ? M.defaultPatch() : { name: phys.name, algo: 11, filter: 0, ops: [] }));
  nextPatch.name = String(phys.name || phys.kind).slice(0, 24);
  nextPatch.algo = 11;
  nextPatch.filter = 0;
  if (!Array.isArray(nextPatch.ops) || !nextPatch.ops.length) nextPatch.ops = [{}, {}, {}, {}];
  while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
  nextPatch.ops[0] = Object.assign({}, nextPatch.ops[0], buildPhysOp0FromSpec(phys));
  for (let oi = 1; oi < 4; ++oi) nextPatch.ops[oi] = Object.assign({}, nextPatch.ops[oi], { type: 'OFF' });
  Doc.dispatch([O.set(['tracks', trackIdx, 'patch'], nextPatch)], { label: 'LOAD ' + nextPatch.name });
  previewNote(trackIdx, 60, 650);
}

function buildPhysOp0FromSpec(phys) {
  return window.S88ModelKit.native(phys);
}

// An explicit change from a sampled pad to a circuit. Kit slots retain
// their own decay and space overrides. Sound parameters live in SPL.
export function matchDrumDefByName(name, pi, kit) {
  const u = String(name || '').toUpperCase();
  const is808 = u.includes('808');
  const choices = [
    [/\b(KICK|BD)\b|BASS\s*DRUM/, is808 ? 147 : 148],
    [/\b(SNARE|SD)\b/, is808 ? 149 : 150],
    [/\b(CLAP|CP)\b/, 154], [/\b(OPEN|OH)\b/, 156],
    [/\b(HAT|CH|HH|SHAKER|MARACA)\b/, 155], [/TOM/, 151],
    [/\b(CONGA|BONGO)\b/, 152], [/\b(RIM|RS|SIDESTICK|STICK|WOOD|CLAVE)\b/, 153],
    [/COWBELL|\b(CB|BELL)\b/, 158], [/\b(CYMBAL|CRASH|RIDE|GONG)\b/, 157],
  ];
  const match = choices.find(([pattern]) => pattern.test(u));
  if (!match) return kit[pi];
  const prog = match[1];
  return kit.find(d => d.pa === prog) ||
    SPL.meta.n9Recipes.find(r => r.ca === 0 && r.cb === 0 && r.pa === prog && r.pb === prog);
}

// Only new band arrangements get palette and automation defaults. The engine
// compiles every instrument directly, including mixed patches and kit pads.
export async function applyBandPalette(songObj, onlyTrack = -1) {
  const arch = genreArchetypeFor(songObj);
  const palette = (songObj.band && songObj.band.palette) || 'classic';
  const useModeledDrums = palette === 'reharm'
    && ['JAZZ_BOSSA', 'SOUL_FUNK_RNB', 'FOLK_COUNTRY_BLUES', 'ROCK_INDIE_METAL', 'CLASSICAL_ORCH'].includes(arch);
  const wantsExpMorph = palette === 'experimental' || palette === 'fusion'
    || ['AMBIENT_DREAM', 'EXPERIMENTAL_IDM', 'TECHNO_RAVE', 'BREAKS_DNB', 'SYNTH_POP_WAVE'].includes(arch);

  for (let ti = 0; ti < songObj.tracks.length; ++ti) {
    if (onlyTrack >= 0 && ti !== onlyTrack) continue;
    const tr = songObj.tracks[ti];
    if (!tr) continue;
    const nmUpper = String((tr.name || '') + ' ' + ((tr.patch && tr.patch.name) || '')).toUpperCase();
    if (tr.mode === 3 && useModeledDrums) {
      const mKit = await buildModeledAcousticKit(arch === 'JAZZ_BOSSA' || /JAZZ|BRUSH/.test(nmUpper));
      if (mKit && mKit.length === 8) {
        tr.kit = mKit;
      }
      continue;
    }
    if (tr.mode !== 3 && wantsExpMorph && ti >= 2 && tr.patch && Array.isArray(tr.patch.ops)) {
      const isVox = /\b(CHOIR|CHORAL|VOX|VOICE|VOCAL|SING|SINGER)\b/.test(nmUpper);
      const isAcousticLead = palette !== 'experimental' && /\b(PIANO|GRAND|VIOLIN|CELLO|FLUTE|SAX|TRUMPET|GUITAR)\b/.test(nmUpper);
      if (!isVox && !isAcousticLead) {
        await applyExperimentalMorphLayer(tr, arch, palette, ti, nmUpper);
      }
    }
  }

  // Seed genre-informed LNE automation lanes on newly built songs (when none exist yet)
  if (!Array.isArray(songObj.automation) || songObj.automation.length === 0) {
    const seeded = seedGenreAutomationLanes(songObj, arch, palette);
    if (seeded.length) {
      songObj.automation = seeded;
    }
  }
}

export function genreArchetypeFor(songObj) {
  if (songObj && songObj.band && songObj.band.archetype) return String(songObj.band.archetype);
  const gName = songObj && songObj.band && songObj.band.genre;
  const gObj = gName && M.band && M.band.genre ? M.band.genre(gName) : null;
  if (gObj && M.band && typeof M.band.classifyArchetype === 'function') {
    return M.band.classifyArchetype(gObj);
  }
  const nm = String((gName || (songObj && songObj.name) || '')).toUpperCase();
  if (/JAZZ|BOSSA|SWING|BEBOP/.test(nm)) return 'JAZZ_BOSSA';
  if (/AMBIENT|DRONE|DREAM|CHILL|DOWNTEMPO/.test(nm)) return 'AMBIENT_DREAM';
  if (/ACID|HOUSE|DISCO|GARAGE/.test(nm)) return 'HOUSE_ACID';
  if (/TECHNO|TRANCE|RAVE/.test(nm)) return 'TECHNO_RAVE';
  if (/DUB|REGGAE|SKA|SALSA|SAMBA/.test(nm)) return 'DUB_REGGAE_LATIN';
  if (/IDM|GLITCH|EXPERIMENTAL|HYPERPOP/.test(nm)) return 'EXPERIMENTAL_IDM';
  if (/DRUM\+BASS|JUNGLE|BREAK/.test(nm)) return 'BREAKS_DNB';
  if (/SYNTHWAVE|SYNTHPOP|NEW WAVE|CITY POP/.test(nm)) return 'SYNTH_POP_WAVE';
  if (/SOUL|FUNK|R&B|GOSPEL/.test(nm)) return 'SOUL_FUNK_RNB';
  if (/ORCHEST|CLASSICAL|BAROQUE|CHORALE|SYMPHON/.test(nm)) return 'CLASSICAL_ORCH';
  if (/LO-FI|HIP|BOOM BAP|TRAP|DRILL|GRIME/.test(nm)) return 'HIPHOP_LOFI';
  if (/ROCK|METAL|PUNK|INDIE|SURF/.test(nm)) return 'ROCK_INDIE_METAL';
  if (/FOLK|COUNTRY|BLUES|CELTIC|FLAMENCO|FADO/.test(nm)) return 'FOLK_COUNTRY_BLUES';
  return 'WORLD_TRAD';
}

export async function buildModeledAcousticKit(isJazz) {
  const defs = isJazz
    ? [
        { name: 'JAZZ KICK',   prog: 159, level: 90, pan: 0,   posY: 50, posZ: 44, damp: 54, snap: 52, cons: 54, breath: 24, d: 340 },
        { name: 'JAZZ SNARE',  prog: 161, level: 86, pan: -4,  posY: 56, posZ: 64, damp: 50, snap: 66, cons: 62, breath: 28, d: 280 },
        { name: 'BRUSH SNARE', prog: 163, level: 82, pan: -6,  posY: 58, posZ: 62, damp: 56, snap: 52, cons: 58, breath: 34, d: 300 },
        { name: 'JAZZ HAT',    prog: 167, level: 78, pan: 16,  posY: 50, posZ: 52, damp: 24, snap: 64, cons: 68, breath: 22, d: 140 },
        { name: 'OPEN HAT',    prog: 168, level: 80, pan: 18,  posY: 50, posZ: 56, damp: 72, snap: 58, cons: 66, breath: 32, d: 460 },
        { name: 'JAZZ TOM',    prog: 164, level: 84, pan: 12,  posY: 52, posZ: 48, damp: 58, snap: 56, cons: 56, breath: 26, d: 380 },
        { name: 'SIDE STICK',  prog: 166, level: 82, pan: -10, posY: 54, posZ: 50, damp: 32, snap: 72, cons: 66, breath: 20, d: 160 },
        { name: 'JAZZ RIDE',   prog: 169, level: 82, pan: 22,  posY: 46, posZ: 58, damp: 70, snap: 54, cons: 70, breath: 36, d: 680 },
      ]
    : [
        { name: 'ROOM KICK',   prog: 160, level: 90, pan: 0,   posY: 48, posZ: 46, damp: 58, snap: 58, cons: 56, breath: 30, d: 380 },
        { name: 'ROOM SNARE',  prog: 162, level: 88, pan: -4,  posY: 52, posZ: 70, damp: 54, snap: 72, cons: 64, breath: 34, d: 320 },
        { name: 'SIDE STICK',  prog: 166, level: 80, pan: -8,  posY: 54, posZ: 50, damp: 30, snap: 72, cons: 64, breath: 22, d: 160 },
        { name: 'JAZZ HAT',    prog: 167, level: 76, pan: 16,  posY: 50, posZ: 54, damp: 22, snap: 66, cons: 68, breath: 24, d: 130 },
        { name: 'OPEN HAT',    prog: 168, level: 78, pan: 18,  posY: 50, posZ: 58, damp: 74, snap: 60, cons: 66, breath: 34, d: 480 },
        { name: 'FLOOR TOM',   prog: 165, level: 84, pan: 16,  posY: 48, posZ: 50, damp: 64, snap: 58, cons: 52, breath: 32, d: 460 },
        { name: 'JAZZ TOM',    prog: 164, level: 84, pan: -12, posY: 52, posZ: 48, damp: 56, snap: 58, cons: 58, breath: 28, d: 360 },
        { name: 'AC CRASH',    prog: 170, level: 80, pan: -20, posY: 52, posZ: 64, damp: 80, snap: 60, cons: 72, breath: 42, d: 880 },
      ];
  const kit = [];
  for (const d of defs) {
    const instObj = await SPL.neural9Instrument(0, 0, d.prog, d.prog);
    if (!instObj) return null;
    kit.push({
      name: d.name, algo: 11, filter: 0, cut: 127, res: 0, drive: 0, grit: 0,
      keytrack: 0, fenv: 0, menv: { a: 1, d: d.d, s: 0, r: 120 },
      glide: 0, glideMode: 0, accent: 50, panMode: 0, width: 100,
      bits: 16, rate: 0, crush: 0, age: 0, level: d.level, note: 60, choke: 0,
      speech: { rate: 100, size: 100, vib: 30, glide: 35 },
      lfo: [], mod: [],
      ops: [
        {
          type: 'BUILT', inst: instObj, level: 100, pan: d.pan, coarse: 0, fine: 0,
          fixed: 0, hz: 440, ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 68,
          pos: 0, posY: d.posY, posZ: d.posZ, damp: d.damp, snap: d.snap, cons: d.cons, breath: d.breath,
          pw: 50, fb: 50, env: { a: 1, d: d.d, s: 0, r: 120 },
        },
        { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' },
      ],
    });
  }
  return kit;
}

export async function applyExperimentalMorphLayer(tr, arch, palette, ti, nmUpper) {
  const cubeChoices = {
    AMBIENT_DREAM:    { cubeA: 35, coreB: 4, progB: 46, cubeB: 0,  matMode: 1, matAmt: 22 }, // VOWEL CUBE + Grain
    EXPERIMENTAL_IDM: { cubeA: 36, coreB: 8, progB: 11, cubeB: 0,  matMode: 5, matAmt: 32 }, // ANALOG CUBE + West Coast fold
    TECHNO_RAVE:      { cubeA: 36, coreB: 6, progB: 14, cubeB: 0,  matMode: 2, matAmt: 24 }, // ANALOG CUBE + Modal ring
    BREAKS_DNB:       { cubeA: 39, coreB: 8, progB: 80, cubeB: 0,  matMode: 1, matAmt: 28 }, // ORGAN CUBE + West Coast
    SYNTH_POP_WAVE:   { cubeA: 36, coreB: 10, progB: 3, cubeB: 0,  matMode: 0, matAmt: 0  }, // ANALOG CUBE + ADD B3
    JAZZ_BOSSA:       { cubeA: 58, coreB: 4, progB: 11, cubeB: 0,  matMode: 0, matAmt: 0  }, // GRAND CUBE + Grain vibes
    SOUL_FUNK_RNB:    { cubeA: 39, coreB: 10, progB: 4, cubeB: 0,  matMode: 0, matAmt: 0  }, // ORGAN CUBE + ADD Organ
  };
  const cfg = cubeChoices[arch] || { cubeA: 36, coreB: 4, progB: 46, cubeB: 0, matMode: 1, matAmt: 24 };
  const isPad = ti === 2 || /PAD|KEYS|CHORD|STRING|ORGAN|PIANO/.test(nmUpper);
  const instA = await SPL.neural9Instrument(11, 11, 0, 0);
  const instB = await SPL.neural9Instrument(cfg.coreB, cfg.coreB, cfg.progB, cfg.progB);
  if (!instA || !instB) return false;
  const ddA = instA.parts && instA.parts.find(pt => pt && pt.kind === 'ddsp');
  if (ddA) {
    ddA.set = Object.assign({}, ddA.set || {}, {
      coreA: 11, coreB: 11, cubeIdx: cfg.cubeA, pcmA: -1, pcmB: -1, pcmStart: 0, pcmLoop: 1, pcmRev: 0,
    });
  }
  const ddB = instB.parts && instB.parts.find(pt => pt && pt.kind === 'ddsp');
  if (ddB && cfg.coreB === 11) {
    ddB.set = Object.assign({}, ddB.set || {}, { coreA: 11, coreB: 11, cubeIdx: cfg.cubeB });
  }
  const np = clone(tr.patch);
  np.algo = 11;
  if (!Array.isArray(np.ops)) np.ops = [];
  while (np.ops.length < 4) np.ops.push({ type: 'OFF', level: 0 });
  const envA = isPad ? { a: 28, d: 800, s: 88, r: 520 } : { a: 6, d: 600, s: 78, r: 360 };
  const envB = isPad ? { a: 45, d: 950, s: 84, r: 640 } : { a: 12, d: 750, s: 72, r: 420 };
  np.ops[0] = {
    type: 'BUILT', inst: instA, level: 96, pan: -14, coarse: 0, fine: 0, fixed: 0, hz: 440,
    ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 55,
    pos: 0, posY: 60, posZ: 62, damp: 50, snap: 24, cons: 66, breath: 44, pw: 50, fb: 50, env: envA,
  };
  np.ops[1] = {
    type: 'BUILT', inst: instB, level: 82, pan: 14, coarse: 0, fine: 6, fixed: 0, hz: 440,
    ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 50,
    pos: 0, posY: 54, posZ: 56, damp: 58, snap: 28, cons: 62, breath: 52, pw: 50, fb: 50, env: envB,
  };
  np.ops[2] = { type: 'OFF', level: 0 };
  np.ops[3] = { type: 'OFF', level: 0 };
  np.lfo = [
    { shape: 0, rate: 18, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 },
    { shape: 1, rate: 11, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 },
    { shape: 0, rate: 7,  div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 },
  ];
  np.mod = [
    { src: 2,  dst: 'OP A TABLE Y', amt: 62, via: 0 },
    { src: 3,  dst: 'OP A TABLE Z', amt: 52, via: 0 },
    { src: 12, dst: 'OP A DAMP',    amt: 42, via: 0 },
  ];
  np.n9Mat = (palette === 'experimental' && cfg.matMode > 0) ? [[1, 0, cfg.matMode, cfg.matAmt]] : [];
  tr.patch = np;
  tr.vecOn = 1;
  tr.vecX = 46;
  tr.vecY = 50;
  tr.vecOrbit = 1;
  return true;
}

function seedGenreAutomationLanes(songObj, arch, palette) {
  if (!songObj || !Array.isArray(songObj.tracks) || !Array.isArray(songObj.sections) || !songObj.sections.length) return [];
  const totalBars = Math.max(8, songObj.sections.reduce((acc, sc) => acc + (sc.bars || 4) * (sc.repeat || 1), 0));
  const melodicIdx = songObj.tracks.findIndex((t, i) => t && t.mode !== 3 && i >= 2);
  const tKeys = melodicIdx >= 0 ? melodicIdx : songObj.tracks.findIndex(t => t && t.mode !== 3);
  if (tKeys < 0) return [];
  const tLead = (songObj.tracks.length - 1 !== tKeys && songObj.tracks[songObj.tracks.length - 1].mode !== 3)
    ? songObj.tracks.length - 1
    : tKeys;
  const pDef = id => AUTO_PARAMS.find(p => p.id === id);
  const mkLane = (idx, paramId, track, pts) => {
    const pd = pDef(paramId);
    if (!pd || track < 0) return null;
    return {
      id: 'auto_' + (idx + 1),
      name: pd.label,
      target: { track, param: pd.id, label: pd.label.slice(0, 24), k: 0, lo: pd.lo, hi: pd.hi, module: '', knob: '' },
      mode: 'override',
      on: 1,
      points: pts.map(p => ({ bar: clamp(Number(p[0].toFixed(2)), 0, totalBars), val: clamp(Number(p[1].toFixed(3)), 0, 1), curve: p[2] || 'smooth' })),
    };
  };
  const b1 = totalBars * 0.25, b2 = totalBars * 0.50, b3 = totalBars * 0.75;
  const out = [];
  if (palette === 'experimental' || arch === 'AMBIENT_DREAM' || arch === 'EXPERIMENTAL_IDM') {
    out.push(mkLane(0, 'n9_matter', tKeys, [[0, 0.18, 'smooth'], [b1, 0.72, 'smooth'], [b2, 0.34, 'smooth'], [b3, 0.88, 'smooth'], [totalBars, 0.22, 'smooth']]));
    out.push(mkLane(1, 'n9_drive',  tKeys, [[0, 0.30, 'smooth'], [b1, 0.58, 'smooth'], [b2, 0.82, 'smooth'], [b3, 0.42, 'smooth'], [totalBars, 0.28, 'smooth']]));
    out.push(mkLane(2, 'n9_bright', tLead, [[0, 0.42, 'smooth'], [b2, 0.84, 'smooth'], [b3, 0.90, 'smooth'], [totalBars, 0.46, 'smooth']]));
  } else if (arch === 'HOUSE_ACID' || arch === 'TECHNO_RAVE' || arch === 'BREAKS_DNB' || arch === 'SYNTH_POP_WAVE') {
    out.push(mkLane(0, 'cutoff',    tKeys, [[0, 0.34, 'linear'], [b1, 0.78, 'linear'], [b2, 0.52, 'smooth'], [b3, 0.92, 'linear'], [totalBars, 0.36, 'linear']]));
    out.push(mkLane(1, 'n9_matter', tLead, [[0, 0.26, 'smooth'], [b1, 0.68, 'smooth'], [b2, 0.44, 'smooth'], [b3, 0.86, 'smooth'], [totalBars, 0.30, 'smooth']]));
    out.push(mkLane(2, 'sendA',     tKeys, [[0, 0.22, 'linear'], [b1 - 1, 0.62, 'linear'], [b1, 0.28, 'step'], [b3 - 1, 0.68, 'linear'], [totalBars, 0.40, 'smooth']]));
  } else if (arch === 'DUB_REGGAE_LATIN') {
    out.push(mkLane(0, 'sendB',  tKeys, [[0, 0.18, 'step'], [b1 - 1, 0.78, 'step'], [b1, 0.22, 'step'], [b2 - 1, 0.82, 'step'], [b2, 0.20, 'step'], [b3 - 1, 0.80, 'step'], [totalBars, 0.35, 'smooth']]));
    out.push(mkLane(1, 'cutoff', tKeys, [[0, 0.56, 'smooth'], [b1, 0.74, 'smooth'], [b2, 0.48, 'smooth'], [b3, 0.78, 'smooth'], [totalBars, 0.52, 'smooth']]));
  } else {
    out.push(mkLane(0, 'n9_bright', tLead, [[0, 0.48, 'smooth'], [b1, 0.72, 'smooth'], [b2, 0.60, 'smooth'], [b3, 0.82, 'smooth'], [totalBars, 0.46, 'smooth']]));
    out.push(mkLane(1, 'n9_matter', tKeys, [[0, 0.42, 'smooth'], [b1, 0.64, 'smooth'], [b2, 0.50, 'smooth'], [b3, 0.70, 'smooth'], [totalBars, 0.44, 'smooth']]));
    out.push(mkLane(2, 'n9_space',  tKeys, [[0, 0.30, 'smooth'], [b2, 0.56, 'smooth'], [b3, 0.62, 'smooth'], [totalBars, 0.36, 'smooth']]));
  }
  return out.filter(Boolean);
}

export function seedGenreOpsLanes(songObj) {
  if (!songObj || !Array.isArray(songObj.tracks) || !Array.isArray(songObj.sections) || !songObj.sections.length) return;
  const arch = genreArchetypeFor(songObj);
  const tDrum = songObj.tracks.findIndex(t => t && t.mode === 3);
  const tLead = songObj.tracks.length - 1;
  const key = (ti, op, slot, label) => {
    const opsSt = getTrackOpsState(songObj, ti);
    if (!opsSt.active_layers.some(l => l.op === op)) {
      opsSt.active_layers.push({ key: op + ':' + slot, op, voice: -1, label });
    }
  };
  if (tDrum >= 0) {
    if (arch === 'JAZZ_BOSSA' || arch === 'SOUL_FUNK_RNB' || arch === 'FOLK_COUNTRY_BLUES') {
      key(tDrum, 'human', 0, 'Humanize');
    } else if (arch === 'HOUSE_ACID' || arch === 'TECHNO_RAVE' || arch === 'BREAKS_DNB') {
      key(tDrum, 'ratch', 0, 'Ratchet');
    }
  }
  if (tLead >= 0 && songObj.tracks[tLead] && songObj.tracks[tLead].mode !== 3) {
    if (arch === 'AMBIENT_DREAM' || arch === 'CLASSICAL_ORCH') {
      key(tLead, 'stretch', 0, 'Stretch');
    } else if (arch === 'EXPERIMENTAL_IDM' || arch === 'DUB_REGGAE_LATIN') {
      key(tLead, 'echo', 0, 'Note Echo');
    } else {
      key(tLead, 'vel', 0, 'Velocity');
    }
  }
}

export async function ensureBandReady() {
  if (bandState.ready) { await SPL.ensureReady(); return true; }
  if (bandState.loading) {
    while (bandState.loading) await new Promise(r => setTimeout(r, 40));
    return bandState.ready;
  }
  const B = M && M.band;
  if (!B || typeof B.build !== 'function') {
    bandState.error = 'Band composer (stellate.js) is not loaded.';
    return false;
  }
  bandState.loading = true;
  try {
    const [genresDoc, castDoc, patchesDoc, kitsDoc] = await Promise.all([
      fetch('genres.json').then(r => r.json()),
      fetch('cast.json').then(r => r.json()),
      fetch('presets/patches.json').then(r => r.json()),
      fetch('presets/kits.json').then(r => r.json()),
      SPL.ensureReady(),
    ]);
    B.setGenres(genresDoc);
    if (B.setCast) B.setCast(castDoc);
    B.usePresets({ patches: patchesDoc, kits: kitsDoc });
    bandState.ready = true;
    bandState.error = null;
    return true;
  } catch (e) {
    bandState.error = String((e && e.message) || e);
    return false;
  } finally {
    bandState.loading = false;
  }
}
