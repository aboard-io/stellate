// STELLATE 88 app: THE ACOUSTICS PHYSICAL MODELING SURFACE (ui/spl/studios/theory-acoustics/*.spl).
// Drives real Stellate modeled instruments (GUITAR, PHYS bowed, WIND, BRASS, PIANO, STRUCK, FORMANT)
// using their genuine engine parameters (pos, posY, posZ, damp, snap, breath, cons). All edits go through S88Ops/S88C.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, L = window.S88L;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const copy = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const wait = (/** @type {number} */ ms) => A.roomWait(ms);
const step = () => /** @type {any} */ (A.roomStep());
const mine = () => { const r = A.room(); return !!r && r.surface === 'acoustics' && !!U.room.id; };

const PARAMS = /** @type {Record<string, { label: string, lo: number, hi: number, unit: string, hint: string }>} */ ({
  pos: { label: 'Contact / position', lo: 0, hi: 127, unit: '%', hint: 'Where the string, tube, bar, or tract is excited or shaped' },
  posY: { label: 'Pressure / depth', lo: 0, hi: 127, unit: '%', hint: 'Bow pressure, pickup place, bore depth, stiffness, or jaw height' },
  posZ: { label: 'Speed / resonance', lo: 0, hi: 127, unit: '%', hint: 'Bow speed, overblow velocity, body resonance, or formant focus' },
  damp: { label: 'Damping', lo: 0, hi: 100, unit: '%', hint: 'How quickly upper partials lose energy' },
  snap: { label: 'Attack / hardness', lo: 0, hi: 100, unit: '%', hint: 'Plectrum edge, hammer hardness, tonguing, or consonant burst' },
  breath: { label: 'Noise / air', lo: 0, hi: 100, unit: '%', hint: 'Rosin scrape, breath turbulence, or aspiration noise' },
});

const PHRASES = /** @type {Record<string, number[][]>} */ ({
  plucked: [[40, 0, 12], [47, 12, 10], [52, 22, 10], [55, 32, 12], [59, 44, 10], [64, 54, 10]],
  bowed: [[48, 0, 16], [55, 16, 16], [51, 32, 16], [58, 48, 16]],
  winds: [[60, 0, 10], [62, 10, 6], [64, 16, 10], [67, 26, 12], [65, 38, 10], [64, 48, 16]],
  struck: [[60, 0, 8], [64, 8, 8], [67, 16, 8], [72, 24, 16], [67, 40, 8], [64, 48, 16]],
  formants: [[57, 0, 16], [60, 16, 16], [64, 32, 16], [62, 48, 16]],
});

const st = {
  family: 'plucked',
  model: 'Nylon guitar, model',
  vals: /** @type {Record<string, number>} */ ({ pos: 64, posY: 64, posZ: 0, damp: 50, snap: 50, breath: 0 }),
  from: /** @type {Record<string, number>} */ ({}),
  compared: /** @type {Set<string>} */ (new Set()),
  moved: /** @type {Set<string>} */ (new Set()),
  kept: false,
  was: -1,
};

const toPct = (/** @type {string} */ k, /** @type {number} */ v) => {
  const p = PARAMS[k];
  return p ? Math.round(((v - p.lo) / (p.hi - p.lo || 1)) * 100) : Math.round(v);
};

function findPatch(/** @type {string} */ name) {
  const p = L.presetNamed && L.presetNamed('patches', name);
  if (p && p.patch) return copy(p.patch);
  // safe fallback synthesized patch if preset index is not yet loaded in minimal environments
  return copy(M.newPatch ? M.newPatch() : M.song.tracks[0].patch);
}

function readOpVals(/** @type {any} */ patch) {
  const o = (patch && patch.ops && patch.ops[0]) || {};
  return {
    pos: clamp(Number(o.pos ?? 64), 0, 127),
    posY: clamp(Number(o.posY ?? 64), 0, 127),
    posZ: clamp(Number(o.posZ ?? 0), 0, 127),
    damp: clamp(Number(o.damp ?? 50), 0, 100),
    snap: clamp(Number(o.snap ?? 50), 0, 100),
    breath: clamp(Number(o.breath ?? 0), 0, 100),
  };
}

function applyModel(/** @type {string} */ modelName, /** @type {Record<string, number> | undefined} */ overrides) {
  st.model = modelName;
  st.compared.add(modelName);
  const patch = findPatch(modelName);
  const base = readOpVals(patch);
  st.vals = { ...base, ...(overrides || {}) };
  if (patch.ops && patch.ops[0]) {
    for (const k of Object.keys(PARAMS)) patch.ops[0][k] = st.vals[k];
  }
  const t = M.song.tracks[0];
  if (t) {
    Doc.dispatch([O.set(['tracks', 0, 'patch'], patch), O.set(['tracks', 0, 'name'], modelName.replace(/, model$/, '').toUpperCase().slice(0, 12))], { label: 'ACOUSTICS ' + modelName });
  }
}

function applyParam(/** @type {string} */ k, /** @type {number} */ v) {
  const p = PARAMS[k];
  if (!p) return;
  const val = clamp(Math.round(v), p.lo, p.hi);
  st.vals[k] = val;
  if (st.from[k] !== val) st.moved.add(k);
  const t = M.song.tracks[0];
  if (t && t.patch && t.patch.ops && t.patch.ops[0]) {
    Doc.dispatch([O.set(['tracks', 0, 'patch', 'ops', 0, k], val)], { label: 'ACOUSTICS ' + k.toUpperCase() });
  }
}

function writePhrase(/** @type {string} */ family) {
  const notes = (PHRASES[family] || PHRASES.plucked).map(([n, s, l]) => M.note({ n, s, l, v: 98 }));
  const pat = { name: family.toUpperCase().slice(0, 12), len: 64, notes, mangles: [], lanes: [] };
  Doc.dispatch([
    O.set(['tracks', 0, 'patterns', 0], pat),
    O.set(['tracks', 0, 'cur'], 0),
    O.set(['tracks', 0, 'level'], 92),
    O.set(['tracks', 0, 'pan'], 0),
    O.set(['tracks', 0, 'sends'], [0, 0, 18]),
  ], { label: 'ACOUSTICS PHRASE' });
}

function scoreOf(/** @type {any} */ c) {
  if (!c) return null;
  if (c.ac_within) {
    const { k, lo, hi } = c.ac_within;
    const p = PARAMS[k] || { lo: 0, hi: 100, label: k, unit: '%' };
    const v = st.vals[k] ?? 0;
    const norm = (x) => clamp((x - p.lo) / (p.hi - p.lo || 1), 0, 1);
    const ok = v >= lo && v <= hi;
    return A.roomMeter(`${p.label}: ${toPct(k, v)}% (want ${toPct(k, lo)}-${toPct(k, hi)}%)`, norm(v), norm(lo), norm(hi), ok);
  }
  if (c.ac_compared) return A.roomCount(st.compared.size, c.ac_compared, 'MODELS HEARD');
  if (c.ac_moved) return A.roomCount(st.moved.size, c.ac_moved, 'CONTROLS SHAPED');
  if (c.ac_kept) return st.kept ? A.roomCount(1, 1, 'KEPT') : null;
  return undefined;
}

A.acousticsRoom = {
  params: PARAMS,
  now: () => ({ family: st.family, model: st.model, vals: { ...st.vals }, from: { ...st.from }, compared: [...st.compared], moved: [...st.moved], kept: st.kept, pct: (k) => toPct(k, st.vals[k] ?? 0) }),
  modelsOf: () => {
    const s = step(), r = A.room();
    const list = (s && s.models) || (r && r.models) || [st.model];
    return list.includes(st.model) ? list : [st.model, ...list];
  },
  made: () => ({ bpm: M.song.bpm, len: 64, tracks: M.song.tracks.slice(0, 1).map(copy) }),
};

const mayMove = (/** @type {string} */ k) => {
  const s = step();
  return mine() && U.room.phase !== 'show' && !!PARAMS[k] && (!s || !s.move || s.move.includes(k));
};

C.defs('studios', [
  {
    id: 'acoustics.set', args: { k: 'str', value: 'num' }, label: 'ACOUSTIC CONTROL', noIcon: 'a slider',
    tip: 'Shape a physical parameter of the modeled instrument (pos, posY, posZ, damp, snap, breath)',
    when: (c, a) => mayMove(String(a.k)),
    whyNot: (c, a) => !mine() ? 'Open an acoustics lesson first' : U.room.phase === 'show' ? 'Wait for the demonstration to finish' : !PARAMS[String(a.k)] ? 'Unknown physical parameter' : 'This step focuses on different controls',
    needs: () => mine() ? null : ['room.open', { name: 'acoustics-strings' }],
    gen: () => { const s = step(), k = s && (s.move || [])[0]; return k ? { k, value: PARAMS[k] ? Math.round((PARAMS[k].lo + PARAMS[k].hi) / 2) : 50 } : null; },
    run: (c, a) => { applyParam(String(a.k), +a.value); },
  },
  {
    id: 'acoustics.model', args: { name: 'str' }, label: (c, a) => String(a.name || 'MODEL').toUpperCase(), noIcon: 'its name',
    tip: 'Switch to another physically modeled instrument to compare its spectrum and attack',
    when: (c, a) => mine() && U.room.phase !== 'show' && !!a.name && A.acousticsRoom.modelsOf().includes(String(a.name)),
    whyNot: () => !mine() ? 'Open an acoustics lesson first' : 'Choose one of the models offered in this lesson',
    needs: () => mine() ? null : ['room.open', { name: 'acoustics-strings' }],
    gen: () => { const list = A.acousticsRoom.modelsOf(); return list.length ? { name: list[0] } : null; },
    run: (c, a) => { applyModel(String(a.name)); },
  },
  {
    id: 'acoustics.compare', args: {}, label: 'NEXT MODEL', icon: 'fwd',
    tip: 'Step to the next modeled instrument in this lesson to compare timbre',
    when: () => mine() && U.room.phase !== 'show' && A.acousticsRoom.modelsOf().length > 1,
    whyNot: () => !mine() ? 'Open an acoustics lesson first' : 'Only one model is loaded in this step',
    gen: () => ({}),
    run: () => {
      const list = A.acousticsRoom.modelsOf();
      const idx = list.indexOf(st.model);
      applyModel(list[(idx + 1) % list.length]);
    },
  },
  {
    id: 'acoustics.play', args: {}, label: () => A.playing() ? 'STOP' : 'PLAY NOTE', icon: 'play',
    tip: 'Play or stop the acoustic test phrase',
    when: () => mine(),
    whyNot: () => 'Open an acoustics lesson first',
    gen: () => ({}),
    run: () => { if (A.playing()) C.exec('transport.stop'); else C.exec('transport.play'); },
  },
  {
    id: 'acoustics.keep', args: {}, label: 'KEEP INSTRUMENT', icon: 'check',
    tip: 'Save the modeled instrument you shaped into your song',
    when: () => mine(),
    whyNot: () => 'Open an acoustics lesson first',
    gen: () => ({}),
    run: () => { st.kept = true; },
  },
]);

A.roomKinds.acoustics = /** @type {any} */ ({
  replay: true,
  async open(/** @type {any} */ room) {
    if (A.playing()) A.roomExec('transport.stop');
    await Promise.all([A.worldReady(), L.presetsReady('patches')]);
    const s = copy(A.INIT.song());
    s.bpm = room.tempo || 96;
    s.tracks = s.tracks.slice(0, 1);
    s.scenes.forEach((/** @type {any} */ q) => { q.pats = [0]; if (q.padMute) q.padMute = [0]; });
    s.sections = [{ id: 'a', name: 'STUDY', scene: s.scenes[0].id, bars: 1, repeat: 1 }];
    A.setSong(JSON.stringify(s), null, { label: room.title });
    st.family = room.family || 'plucked';
    st.compared = new Set();
    st.moved = new Set();
    st.kept = false;
    st.was = -1;
    writePhrase(st.family);
    const first = room.lesson[0];
    applyModel((first && first.model) || (room.models && room.models[0]) || 'Nylon guitar, model', first && first.start);
    st.from = { ...st.vals };
    U.room.track = 0;
  },
  close() { if (A.playing()) A.roomExec('transport.stop'); },
  keep() {
    const was = {
      family: st.family, model: st.model, vals: copy(st.vals), from: copy(st.from),
      compared: new Set(st.compared), moved: new Set(st.moved), kept: st.kept, was: st.was,
    };
    return () => {
      st.family = was.family; st.model = was.model; st.vals = was.vals; st.from = was.from;
      st.compared = was.compared; st.moved = was.moved; st.kept = was.kept; st.was = was.was;
    };
  },
  step() {
    const k = U.room.step, l = A.room().lesson, s = l[k];
    if (!s) return;
    if (!(s.keep && k === st.was + 1 && st.moved.size)) {
      applyModel(s.model || st.model, s.start);
    }
    st.from = { ...st.vals };
    st.moved = new Set();
    st.kept = false;
    st.was = k;
    U.room.track = 0;
  },
  begin() {
    st.from = { ...st.vals };
    st.moved = new Set();
    st.kept = false;
    const s = step();
    if (s && s.check && s.check.ac_compared) st.compared = new Set([st.model]);
  },
  met(/** @type {any} */ c) {
    if (!c) return undefined;
    if (c.ac_kept) return st.kept;
    const sc = scoreOf(c);
    return sc ? sc.ok : undefined;
  },
  score: scoreOf,
  async act(/** @type {any} */ x) {
    if (!mine()) return false;
    const s = step();
    if (x.do === 'compare') {
      for (const m of A.acousticsRoom.modelsOf()) {
        U.room.said = m.replace(/, model$/, '');
        applyModel(m);
        await wait(x.ms || 1400);
        if (!mine()) return true;
      }
      return true;
    }
    if (x.do === 'answer' && s && s.to) {
      const { model, k, v } = s.to;
      if (model && model !== st.model) applyModel(model);
      const from = st.vals[k] ?? 0;
      for (let i = 1; i <= 12 && mine(); ++i) {
        applyParam(k, from + ((v - from) * i) / 12);
        await wait(45);
      }
      applyParam(k, v);
      await wait(x.ms || 1000);
      return true;
    }
    return false;
  },
});
})();
