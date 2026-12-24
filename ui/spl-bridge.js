// STELLATE 88 — Real SPL Runtime Bridge (Logic + Full Home Page UI)
// Loads and executes all musical & UI SPL libraries directly through Stellate's real SPL interpreter
// (ui/os/core/spl.js -> window.S88Spl), with live in-memory SPL hot-reload support.
// Defines window.S88SplBridge.
(function (root) {
'use strict';

const M = root.S88 || {};
const H = root.S88Chords || {};

const LIB_NAMES = [
  'intervals',
  'pitch',
  'theory-tables',
  'theory',
  'motif-scale',
  'motif-time',
  'motif-pitch',
  'motif-ops',
  'transform-lanes',
  'step-compose',
  'pro-compose',
  'instrument',
  'universal-gm',
  'ui-icons',
  'ui-prim',
  'ui-kit',
  'ui-helpers-a',
  'ui-helpers-b',
  'ui-sound-drums',
  'ui-sound-src',
  'ui-track-sound',
  'ui-track-mix',
  'ui-tl-head',
  'ui-tl-video',
  'ui-tl-top',
  'ui-timeline',
  'ui-desk-strips',
  'ui-desk-final',
  'ui-desk',
  'ui-editor-grid',
  'ui-editor-docks',
  'ui-editor',
  'ui-browser',
  'ui-dialogs',
  'ui-dialogs-b',
  'ui-modals-b',
  'ui-modals-c',
  'ui-modals-hub',
  'ui-modals-d',
  'ui-modals-e',
  'ui-compose',
  'ui-home',
];

const libCache = new Map();
let session = null;
let ready = false;
let loadingPromise = null;
let callQueue = Promise.resolve();
let stats = { runs: 0, lastSteps: 0, lastRenderSteps: 0, lastError: null };

const meta = {
  lanes: [],
  deck: { time: [], pitch: [], order: [], shape: [] },
  steps: [],
  quickGenres: [],
  surpriseMelodic: [],
  surpriseDrums: [],
  proSteps: [],
  proArcs: [],
  proRecipes: { lead: [], bass: [], keys: [], drums: [] },
  gmNames: [],
  gmFamilies: [],
  n9Cores: [],
  n9Recipes: [],
  n9SoundPresets: [],
  physPresets: [],
  drumCircuits: [],
  acousticDrums: [],
  n9DrumKit: [],
  n9CoreVoices: [],
};

async function fetchLib(name, bypassCache = false) {
  if (!bypassCache && libCache.has(name)) return libCache.get(name);
  const url = 'spl/libraries/' + name + '.spl' + (bypassCache ? '?t=' + Date.now() : '');
  const res = await fetch(url, { cache: bypassCache ? 'no-store' : 'default' });
  if (!res.ok) return null;
  const text = await res.text();
  libCache.set(name, text);
  return text;
}

function makeHost(hereObj) {
  return {
    song: () => (root.S88 && root.S88.song) || {},
    here: () => hereObj || {},
    has: () => false,
    check: () => [],
    exec: () => false,
    whyNot: () => 'Pure SPL library execution',
    lib: name => fetchLib(name),
  };
}

function runQueued(fn) {
  const next = callQueue.then(fn, fn);
  callQueue = next.catch(() => {});
  return next;
}

async function bootSession() {
  const P = root.S88Spl;
  if (!P || typeof P.run !== 'function') {
    throw new Error('window.S88Spl (ui/os/core/spl.js) is not loaded');
  }
  const nextSess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const bootSrc = [
    'use "ui-home"',
    'use "transform-lanes"',
    'use "step-compose"',
    'use "pro-compose"',
    'use "motif-ops"',
    'use "theory"',
    'use "universal-gm"',
    'let __lanes = lane_defs()',
    'let __deck = deck_defs()',
    'let __steps = guide_steps()',
    'let __quick = quick_genres()',
    'let __surp_m = lane_surprise_recipes(false)',
    'let __surp_d = lane_surprise_recipes(true)',
    'let __pro_steps = pro_steps()',
    'let __pro_arcs = pro_arc_presets()',
    'let __pro_recipes = {lead: pro_role_recipes("lead"), bass: pro_role_recipes("bass"), keys: pro_role_recipes("keys"), drums: pro_role_recipes("drums")}',
    'let __gm_names = universal_gm_names()',
    'let __gm_fams = universal_gm_families()',
    'let __n9_cores = neural9_cores()',
    'let __n9_recipes = neural9_recipes()',
    'let __n9_sound_presets = neural9_sound_presets()',
    'let __phys_presets = physical_model_presets()',
    'let __drum_circuits = drum_circuit_presets()',
    'let __acoustic_drums = acoustic_drum_presets()',
    'let __n9_drum_kit = neural9_drum_kit_defaults()',
    'let __n9_core_voices = [neural9_core_voices(0), neural9_core_voices(1), neural9_core_voices(2), neural9_core_voices(3), neural9_core_voices(4), neural9_core_voices(5), neural9_core_voices(6), neural9_core_voices(7), neural9_core_voices(8), neural9_core_voices(9), neural9_core_voices(10), neural9_core_voices(11)]',
  ].join('\n');
  const r = await P.run(bootSrc, makeHost({}), nextSess);
  if (!r.ok) {
    return { ok: false, error: 'Line ' + r.line + ': ' + r.error, line: r.line };
  }
  session = nextSess;
  stats.runs += 1;
  stats.lastSteps = r.steps;
  stats.lastError = null;
  meta.lanes = session.vars.get('__lanes') || [];
  meta.deck = session.vars.get('__deck') || meta.deck;
  meta.steps = session.vars.get('__steps') || [];
  meta.quickGenres = session.vars.get('__quick') || [];
  meta.surpriseMelodic = session.vars.get('__surp_m') || [];
  meta.surpriseDrums = session.vars.get('__surp_d') || [];
  meta.proSteps = session.vars.get('__pro_steps') || [];
  meta.proArcs = session.vars.get('__pro_arcs') || [];
  meta.proRecipes = session.vars.get('__pro_recipes') || { lead: [], bass: [], keys: [], drums: [] };
  meta.gmNames = session.vars.get('__gm_names') || [];
  meta.gmFamilies = session.vars.get('__gm_fams') || [];
  meta.n9Cores = session.vars.get('__n9_cores') || [];
  meta.n9Recipes = session.vars.get('__n9_recipes') || [];
  meta.n9SoundPresets = session.vars.get('__n9_sound_presets') || [];
  meta.physPresets = session.vars.get('__phys_presets') || [];
  meta.drumCircuits = session.vars.get('__drum_circuits') || [];
  meta.acousticDrums = session.vars.get('__acoustic_drums') || [];
  meta.n9DrumKit = session.vars.get('__n9_drum_kit') || [];
  meta.n9CoreVoices = session.vars.get('__n9_core_voices') || [];
  ready = true;
  return { ok: true, steps: r.steps };
}

async function ensureReady() {
  if (ready) return true;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    await Promise.all(LIB_NAMES.map(name => fetchLib(name)));
    const res = await bootSession();
    if (!res.ok) {
      stats.lastError = 'SPL boot failed (' + res.error + ')';
      throw new Error(stats.lastError);
    }
    return true;
  })();
  try {
    return await loadingPromise;
  } catch (e) {
    loadingPromise = null;
    throw e;
  }
}

async function call(fnName, ...args) {
  await ensureReady();
  return runQueued(async () => {
    const P = root.S88Spl;
    const hereObj = {};
    const argExprs = [];
    for (let i = 0; i < args.length; ++i) {
      const k = 'a' + i;
      hereObj[k] = args[i] === undefined ? null : args[i];
      argExprs.push('here.' + k);
    }
    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const src = 'let __out = ' + fnName + '(' + argExprs.join(', ') + ')';
    const r = await P.run(src, makeHost(hereObj), session);
    const dt = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
    stats.runs += 1;
    stats.lastSteps = r.steps;
    stats.lastMs = Math.round(dt * 100) / 100;
    if (fnName === 'render_home') {
      stats.lastRenderSteps = r.steps;
      stats.lastRenderMs = stats.lastMs;
    }
    if (!r.ok) {
      stats.lastError = fnName + ' line ' + r.line + ': ' + r.error;
      throw new Error('SPL ' + stats.lastError);
    }
    stats.lastError = null;
    return session.vars.get('__out');
  });
}

// Hot-reload an SPL library in memory, reverting automatically if parsing or boot fails
async function reloadLibrary(name, newSource) {
  await ensureReady();
  return runQueued(async () => {
    const prev = libCache.get(name);
    libCache.set(name, newSource);
    const res = await bootSession();
    if (!res.ok) {
      if (prev !== undefined) libCache.set(name, prev);
      else libCache.delete(name);
      return res;
    }
    return { ok: true, steps: res.steps };
  });
}

async function restoreLibrary(name) {
  await ensureReady();
  return runQueued(async () => {
    const text = await fetchLib(name, true);
    if (text == null) return { ok: false, error: 'Could not load ' + name + '.spl' };
    const res = await bootSession();
    return res.ok ? { ok: true, text, steps: res.steps } : res;
  });
}

async function runScript(src, hereObj) {
  await ensureReady();
  const P = root.S88Spl;
  const localSess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await P.run(src, makeHost(hereObj || {}), localSess);
  stats.runs += 1;
  stats.lastSteps = r.steps;
  if (!r.ok) stats.lastError = 'line ' + r.line + ': ' + r.error;
  else stats.lastError = null;
  return {
    ok: r.ok,
    out: r.out || [],
    error: r.error || '',
    line: r.line || 0,
    steps: r.steps || 0,
    vars: localSess.vars,
  };
}

function chordInfoFor(song, chordObj) {
  if (!chordObj) return null;
  const key = (song && song.key) || 0;
  const scaleName = (song && song.scale) || 'MAJOR';
  if (M.chordPcs) {
    const info = M.chordPcs(chordObj, key, scaleName);
    if (info && Array.isArray(info.tones) && info.tones.length) {
      return { root: ((info.root % 12) + 12) % 12, tones: info.tones.slice() };
    }
  }
  if (H && H.rootPc && H.intervals) {
    const r = ((H.rootPc(chordObj, { key, scale: scaleName }) % 12) + 12) % 12;
    return { root: r, tones: H.intervals(chordObj.q).slice() };
  }
  return null;
}

function progForSection(song, secIdx) {
  if (!song || !song.progs || !song.progs.length) return null;
  const sec = song.sections && song.sections[secIdx];
  const sc = sec && (song.scenes || []).find(x => x.id === sec.scene);
  return (song.progs || []).find(p => sc && p.id === sc.prog) || song.progs[0];
}

async function chordsForBars(song, secIdx, numBars) {
  const pr = progForSection(song, secIdx);
  if (!pr || !pr.chords || !pr.chords.length) return Array.from({ length: numBars }, () => null);
  const out = [];
  for (let b = 0; b < numBars; ++b) {
    const idx = await call('chord_at_bar_index', pr.chords, b);
    out.push(idx >= 0 ? pr.chords[idx] : pr.chords[0]);
  }
  return out;
}

async function applyLanesToPattern(song, secIdx, trackIdx, baseNotes, baseLen, numBars, state) {
  const tr = song.tracks[trackIdx];
  const isDrums = !!(tr && tr.mode === 3);
  const barSteps = 16;
  const barChordObjs = await chordsForBars(song, secIdx, numBars);
  const barChords = barChordObjs.map(ch => chordInfoFor(song, ch));
  const splState = {
    lanes: state.lanes || {},
    grids: state.grids || {},
    layers: Array.isArray(state.layers) ? state.layers : [],
    locked: Array.isArray(state.locked) ? state.locked : [],
    fit_on: state.fitOn !== false,
    ops: Array.isArray(state.ops) ? state.ops : [],
  };
  return call(
    'apply_lanes_pattern',
    baseNotes || [],
    baseLen || 16,
    numBars,
    barSteps,
    (song && song.key) || 0,
    (song && song.scale) || 'MAJOR',
    barChords,
    isDrums,
    splState
  );
}

async function transformTrackPatterns(song, trackIdx, ops, fitStrong = true) {
  const tr = song.tracks[trackIdx];
  if (!tr || !tr.patterns) return song;
  const isDrums = tr.mode === 3;
  const barSteps = 16;
  const chObj = (song.progs && song.progs[0] && song.progs[0].chords && song.progs[0].chords[0]) || null;
  const chInfo = chordInfoFor(song, chObj);
  const chRoot = chInfo ? chInfo.root : null;
  const chTones = chInfo ? chInfo.tones : null;
  const key = (song && song.key) || 0;
  const scaleName = (song && song.scale) || 'MAJOR';

  for (const pat of tr.patterns) {
    if (!pat || !pat.notes || !pat.notes.length) continue;
    const next = await call(
      'transform_pattern_notes',
      pat.notes,
      pat.len || 16,
      barSteps,
      key,
      scaleName,
      chRoot,
      chTones,
      isDrums,
      ops,
      !!fitStrong
    );
    if (Array.isArray(next) && next.length) pat.notes = next;
  }
  return song;
}

function formatLaneScript({ trackName, sceneName, numBars, key, scaleName, isDrums, state }) {
  const lanesJson = JSON.stringify(state.lanes || {});
  const lockedJson = JSON.stringify(state.locked || []);
  const opsJson = JSON.stringify(state.ops || []);
  return [
    '# Stellate 88 SPL — Transform Automation Lanes',
    '# Track: ' + trackName + '  |  Scene: ' + sceneName + ' (' + numBars + ' bars)',
    'use "transform-lanes"',
    '',
    'let state = {',
    '  lanes: ' + lanesJson + ',',
    '  locked: ' + lockedJson + ',',
    '  fit_on: ' + (state.fitOn !== false ? 'true' : 'false') + ',',
    '  ops: ' + opsJson,
    '}',
    '',
    'let out = apply_lanes_pattern(',
    '  here.base_notes,',
    '  here.base_len,',
    '  ' + numBars + ',',
    '  16,',
    '  ' + (key || 0) + ',',
    '  ' + JSON.stringify(scaleName || 'MAJOR') + ',',
    '  here.bar_chords,',
    '  ' + (isDrums ? 'true' : 'false') + ',',
    '  state',
    ')',
    'say "Generated " + str(len(out)) + " notes via SPL"',
  ].join('\n');
}

function getLibrarySource(name) {
  return libCache.get(name) || '';
}

// one more library in the running session (the component library page's examples)
async function useLibrary(name) {
  await ensureReady(); await fetchLib(name);
  return runQueued(async () => { const r = await root.S88Spl.run('use "' + name + '"', makeHost({}), session); if (!r.ok) throw new Error(name + ' line ' + r.line + ': ' + r.error); });
}

const API = {
  LIB_NAMES,
  useLibrary,
  meta,
  stats: () => ({ ...stats, ready, loadedLibs: session ? [...session.loaded] : [] }),
  ensureReady,
  call,
  reloadLibrary,
  restoreLibrary,
  runScript,
  renderHome: (songSnap, uiState, hostCtx) => call('render_home', songSnap, uiState, hostCtx),
  cofCellFromPoint: (keyPc, scaleSteps, keyNames, sx, sy) =>
    call('cof_cell_from_point', keyPc, scaleSteps, keyNames, sx, sy),
  renderLaneSvg: (lane, nBars, cyc, locked, vals, div = 1, noteTs = []) =>
    call('render_lane_svg_rich', lane, nBars, cyc, locked, vals, div, noteTs || []),
  chordInfoFor,
  chordsForBars,
  expandPatternBars: (notes, patLen, numBars, barSteps = 16) =>
    call('motif_expand_bars', notes || [], patLen || 16, numBars, barSteps),
  applyLanesToPattern,
  transformTrackPatterns,
  laneF2V: (ax, f) => call('lane_f2v', ax, f),
  laneRepeatCycle: (arr, cycleLen, numBars) => call('lane_repeat_cycle', arr || [], cycleLen, numBars),
  opLabels: ops => call('motif_op_labels', ops || []),
  findSiblingGenres: (genre, allGenres, count = 4) => call('find_sibling_genres', genre, allGenres, count),
  featuredSectionIndex: (sections, scenes) => call('featured_section_index', sections || [], scenes || []),
  sectionStartBar: (sections, secIdx) => call('section_start_bar', sections || [], secIdx),
  roleTrackIndex: (tracks, bandMembers, roleIdx) => call('role_track_index', tracks || [], bandMembers || [], roleIdx),
  stepVariationPlan: (stepId, genreName, siblings, baseSeed, roll, hasAltProg, altProgName, altProgText) =>
    call('step_variation_plan', stepId, genreName, siblings || [], baseSeed, roll, !!hasAltProg, altProgName || '', altProgText || ''),
  compactSections: (sections, maxBars = 28) => call('compact_sections', sections || [], maxBars),
  risingLiftCurve: numBars => call('rising_lift_curve', numBars),
  proBuildSectionNotes: (role, motifNotes, numBars, barSteps, keyPc, scaleName, barChords, recipeId) =>
    call('pro_build_section_notes', role, motifNotes || [], numBars, barSteps, keyPc, scaleName, barChords || [], recipeId),
  proStarterMotif: (role, keyPc, scaleName, styleId) =>
    call('pro_starter_motif', role, keyPc, scaleName, styleId),
  universalGmInstrument: prog => call('universal_gm_instrument', prog),
  universalGmContinuum: (progA, progB) => call('universal_gm_continuum', progA, progB),
  universalGmChip: (progA, progB, chipMode = 0) => call('universal_gm_chip', progA, progB, chipMode),
  neural9Instrument: (coreA, coreB, progA, progB) => call('neural9_instrument', coreA, coreB, progA, progB),
  getLibSource: name => libCache.get(name) || null,
  getStats: () => Object.assign({}, stats),
  formatLaneScript,
  getLibrarySource,
};

const clone = v => JSON.parse(JSON.stringify(v)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** a NEURON program (meta.n9SoundPresets) as a patch, on what BASE has besides its voices: { patch, vec } */
async function programPatch(preset, base) {
  const nextPatch = clone(base || M.patch({}));
  nextPatch.name = String(preset.name || 'NEURON').slice(0, 24);
  nextPatch.algo = 11;
  nextPatch.filter = preset.filter != null ? preset.filter : 0;
  nextPatch.cut = preset.cut != null ? preset.cut : 127;
  nextPatch.res = preset.res != null ? preset.res : 0;
  nextPatch.fenv = preset.fenv != null ? preset.fenv : 0;
  nextPatch.drive = preset.drive != null ? preset.drive : 0;
  if (preset.menv) nextPatch.menv = clone(preset.menv);
  nextPatch.n9Input = [];
  nextPatch.n9Mat = Array.isArray(preset.n9_mat) ? clone(preset.n9_mat) : [];
  nextPatch.mod = Array.isArray(preset.mod) ? clone(preset.mod) : [];
  if (Array.isArray(preset.lfo) && preset.lfo.length > 0) {
    const baseLfo = Array.isArray(nextPatch.lfo) ? clone(nextPatch.lfo) : [];
    for (let li = 0; li < preset.lfo.length; li++) {
      const pl = preset.lfo[li];
      if (!pl) continue;
      const prev = baseLfo[li] || { shape: 0, rate: 50, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 };
      baseLfo[li] = Object.assign({}, prev, {
        shape: pl.shape != null ? clamp(Math.round(pl.shape), 0, 13) : prev.shape,
        rate: pl.rate != null ? clamp(Number(pl.rate), 0, 127) : prev.rate,
        div: pl.div != null ? clamp(Math.round(pl.div), 0, 20) : prev.div,
        delay: pl.delay != null ? clamp(Number(pl.delay), 0, 10000) : prev.delay,
        retrig: pl.retrig != null ? (pl.retrig ? 1 : 0) : prev.retrig,
        uni: pl.uni != null ? (pl.uni ? 1 : 0) : prev.uni,
        depth: pl.depth != null ? clamp(Number(pl.depth), 0, 100) : (prev.depth != null ? prev.depth : 100),
      });
    }
    nextPatch.lfo = baseLfo;
  }
  nextPatch.ops = [];
  const pv = Array.isArray(preset.voices) ? preset.voices : [];
  for (let oi = 0; oi < 4; oi++) {
    const vp = pv[oi];
    if (!vp || !vp.on) {
      nextPatch.ops.push({ type: 'OFF', level: 0, ratio: 3, fine: 0, coarse: 0, fixed: 0, hz: 440, pan: 0, env: { a: 4, d: 300, s: 80, r: 250 } });
      continue;
    }
    const isPcm = vp.core === 9;
    const coreA = isPcm ? 0 : clamp(Math.round(vp.core || 0), 0, 11);
    const progA = clamp(Math.round(vp.prog || 0), 0, 182);
    const instObj = await API.neural9Instrument(coreA, coreA, progA, progA);
    if (instObj && Array.isArray(instObj.parts)) {
      const ddNew = instObj.parts.find(pt => pt && pt.kind === 'ddsp');
      if (ddNew) {
        ddNew.set = Object.assign({}, ddNew.set || {}, {
          coreA, coreB: coreA,
          cubeIdx: vp.cube != null ? Math.round(vp.cube) : 0,
          pcmA: isPcm ? (vp.pcm != null ? vp.pcm : 0) : -1,
          pcmB: -1, pcmStart: 0, pcmLoop: 1, pcmRev: 0,
        });
      }
    }
    nextPatch.ops.push({
      type: 'BUILT', inst: instObj,
      level: vp.level != null ? vp.level : 100,
      pan: vp.pan != null ? vp.pan : 0,
      coarse: vp.semi != null ? vp.semi : 0,
      fine: vp.fine != null ? vp.fine : 0,
      fixed: vp.fixed ? 1 : 0,
      hz: vp.hz != null ? vp.hz : 440,
      ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 50,
      pos: 0,
      posY: vp.matter != null ? vp.matter : 50,
      posZ: vp.drive != null ? vp.drive : 64,
      damp: vp.uni != null ? vp.uni : 50,
      snap: vp.strike != null ? vp.strike : 0,
      cons: vp.bright != null ? vp.bright : 58,
      breath: vp.space != null ? vp.space : 40,
      pw: 50, fb: 50,
      env: vp.env ? clone(vp.env) : { a: 4, d: 500, s: 80, r: 300 },
      ...(coreA === 7 ? {
        voiceType: vp.vt != null ? vp.vt : 2,
        style: vp.style != null ? vp.style : 0,
        choir: vp.choir != null ? vp.choir : 4,
        harmony: vp.harmony != null ? vp.harmony : 0,
        effort: vp.effort != null ? vp.effort : 58,
        diction: 72,
        singRing: vp.ring != null ? vp.ring : 30,
        growl: vp.growl != null ? vp.growl : 0,
        legato: 50, vowel: 0, vibRate: 5.5,
      } : {}),
    });
  }
  return { patch: nextPatch, vec: [preset.vec_on ? 1 : 0, preset.vec_x != null ? preset.vec_x : 0, preset.vec_y != null ? preset.vec_y : 0, preset.vec_orbit || 0] };
}
API.programPatch = programPatch;

root.S88SplBridge = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
