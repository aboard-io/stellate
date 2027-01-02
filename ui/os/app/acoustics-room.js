// STELLATE 88 app: THE ACOUSTICS PHYSICAL MODELING SURFACE (ui/spl/studios/theory-acoustics/*.spl).
// Drives real Stellate modeled instruments (GUITAR, PHYS bowed, WIND, BRASS, PIANO, STRUCK, FORMANT)
// using their genuine engine parameters (pos, posY, posZ, damp, snap, breath, cons). All edits go through S88Ops/S88C.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, E = window.S88Edits, L = window.S88L;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const copy = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const wait = (/** @type {number} */ ms) => A.roomWait(ms);
const step = () => /** @type {any} */ (A.roomStep());
const mine = () => { const r = A.room(); return !!r && r.surface === 'acoustics' && !!U.room.id; };

// The seven controls a modelled instrument may have, and how far each goes. What a control IS differs by instrument (damp is
// DECAY on a guitar, REED on a clarinet, BRASS on a trumpet), so its name and its words come from the instrument: M.kindFields.
const PARAMS = /** @type {Record<string, { lo: number, hi: number }>} */ ({
  pos: { lo: 0, hi: 127 }, posY: { lo: 0, hi: 127 }, posZ: { lo: 0, hi: 127 },
  damp: { lo: 0, hi: 100 }, snap: { lo: 0, hi: 100 }, cons: { lo: 0, hi: 100 }, breath: { lo: 0, hi: 100 },
});

const msg = /** @type {any} */ (window).S88L10n.t;

/** what is played, [key, 16th, length]: a tune for each family, and one for a step that needs its own (the step's `tune`) */
const PHRASES = /** @type {Record<string, number[][]>} */ ({
  plucked: [[40, 0, 12], [47, 12, 10], [52, 22, 10], [55, 32, 12], [59, 44, 10], [64, 54, 10]],
  bowed: [[55, 0, 16], [62, 16, 16], [60, 32, 16], [67, 48, 16]], // (what a violin and a cello can both play)
  open: [[67, 0, 4], [74, 16, 4], [69, 32, 4], [74, 48, 4]], // (short, an octave over an open string: what rings on is heard in the gaps)
  winds: [[60, 0, 10], [62, 10, 6], [64, 16, 10], [67, 26, 12], [65, 38, 10], [64, 48, 16]],
  struck: [[60, 0, 8], [64, 8, 8], [67, 16, 8], [72, 24, 16], [67, 40, 8], [64, 48, 16]],
  chord: [[48, 0, 62], [60, 8, 54], [64, 16, 46], [67, 24, 38], [72, 32, 30]], // (every key held, so that nothing but DECAY ends a note)
  formants: [[57, 0, 16], [60, 16, 16], [64, 32, 16], [62, 48, 16]],
});
/** dB on an instrument's gain, so that those a lesson compares are as loud as each other (tests/lessons-all.test.mjs) */
const TRIM = /** @type {Record<string, number>} */ ({
  'Violin, model': 2.8, 'Clarinet, model': 2, 'Flute, model': 4, 'Trumpet, model': 12, 'French horn, model': 5,
  'Marimba, model': 3, 'Tubular bells, model': 1, 'Choir aahs, model': -8, 'Choir oohs, model': -9.5,
});
const plain = (/** @type {string} */ model) => msg('lesson-acoustics-m-' + model.replace(/, model$/, '').toLowerCase().replace(/ /g, '-'));

const st = {
  family: 'plucked',
  model: 'Nylon guitar, model',
  vals: /** @type {Record<string, number>} */ ({}),
  from: /** @type {Record<string, number>} */ ({}),
  compared: /** @type {Set<string>} */ (new Set()),
  moved: /** @type {Set<string>} */ (new Set()),
  kept: false,
  tune: '',
  was: -1,
};

/** the open instrument's own controls: [key, NAME, what it does] */
function address(/** @type {any} */ patch, /** @type {string} */ k) {
  if (!patch.instrument) return ['ops', 0, k];
  const def = M.INSTRUMENTS[patch.instrument.id];
  const key = Object.keys(def.bindings).find(id => def.bindings[id] === k);
  return key && ['instrument', 'controls', key];
}
const fields = (patch = M.song.tracks[0]?.patch) => M.kindFields(M.layers(patch)[0])
  .filter((/** @type {any[]} */ f) => PARAMS[f[0]] && address(patch, f[0]));
function limits(/** @type {any} */ patch, /** @type {string} */ k) {
  if (!patch.instrument) return PARAMS[k];
  const path = address(patch,k);
  if (!path) return null;
  const [lo,hi] = M.INSTRUMENTS[patch.instrument.id].limits[path[2]];
  return { ...PARAMS[k],lo,hi };
}
/** one control as the instrument calls it */
const param = (/** @type {string} */ k) => {
  const f = fields().find((/** @type {any[]} */ x) => x[0] === k), name = f ? String(f[1]) : k;
  const word = name.toLowerCase(), whose = word === 'lip' && /Flute/.test(st.model) ? 'flute' : st.family;
  return PARAMS[k] && f ? { ...limits(M.song.tracks[0].patch,k), label: msg('lesson-acoustics-k-' + word), hint: msg(`lesson-acoustics-h-${whose}-${word}`) } : null;
};

const toPct = (/** @type {string} */ k, /** @type {number} */ v) => {
  const p = param(k);
  return p ? Math.round(((v - p.lo) / (p.hi - p.lo || 1)) * 100) : Math.round(v);
};

function findPatch(/** @type {string} */ name) {
  const p = L.presetNamed('patches', name);
  if (!p || !p.patch) throw new Error('No instrument called ' + name);
  return M.patch({ ...copy(p.patch), gain: (p.patch.gain || 0) + (TRIM[name] || 0) }); // (whole: a preset says only what it sets)
}

/** the instrument's own settings, with the step's over them. Nothing it does not have is written */
function applyModel(/** @type {string} */ modelName, /** @type {Record<string, number>} */ overrides = {}) {
  const patch = findPatch(modelName);
  st.model = modelName;
  st.compared.add(modelName);
  st.vals = {};
  for (const [k] of fields(patch)) {
    const path = address(patch, k);
    if (!path) continue;
    const [group, i] = path, target = patch[group][i], key = path[2];
    const {lo,hi} = limits(patch,k);
    const v = overrides[k] ?? target[key] ?? (lo+hi)/2;
    st.vals[k] = target[key] = clamp(Math.round(v), lo, hi);
  }
  // (mode 0: a track that plays notes. The new song's first track is drums, which would play its pads)
  A.roomDispatch([O.set(['tracks', 0, 'mode'], 0), O.replaceSound(['tracks', 0, 'patch'], patch),
    O.set(['tracks', 0, 'name'], modelName.replace(/, model$/, '').toUpperCase().slice(0, 12))], { label: 'ACOUSTICS ' + modelName });
}

function applyParam(/** @type {string} */ k, /** @type {number} */ v) {
  const p = param(k);
  if (!p || !(k in st.vals)) return;
  const val = clamp(Math.round(v), p.lo, p.hi);
  st.vals[k] = val;
  if (st.from[k] !== val) st.moved.add(k);
  const path = address(M.song.tracks[0].patch, k);
  if (path) A.roomDispatch([O.set(['tracks', 0, 'patch', ...path], val)], { label: 'ACOUSTICS ' + k.toUpperCase() });
}

function writePhrase(/** @type {string} */ tune) {
  if (st.tune === tune) return;
  st.tune = tune;
  const notes = PHRASES[tune].map(([n, s, l]) => M.note({ n, s, l, v: 98 }));
  A.roomDispatch([O.set(['tracks', 0, 'patterns', 0], { name: tune.toUpperCase().slice(0, 12), len: 64, notes, mangles: [], lanes: [] }),
    O.set(['tracks', 0, 'cur'], 0), O.set(['tracks', 0, 'level'], 92), O.set(['tracks', 0, 'pan'], 0), O.set(['tracks', 0, 'sends'], [])], { label: 'ACOUSTICS PHRASE' });
}

const counted = (/** @type {string} */ what, /** @type {number} */ have, /** @type {number} */ need) => ({ ...A.roomCount(have, need, ''), text: msg('lesson-acoustics-score-' + what, { n: String(Math.min(have, need)), all: String(need) }) });
function scoreOf(/** @type {any} */ c) {
  if (!c) return null;
  if (c.ac_within) {
    const { k, lo, hi } = c.ac_within;
    const p = param(k), asked = step()?.model;
    if (!p || (asked && asked !== st.model)) return null; // (another instrument's control of the same place is another control)
    const v = st.vals[k] ?? 0;
    const norm = (/** @type {number} */ x) => clamp((x - p.lo) / (p.hi - p.lo || 1), 0, 1);
    const ok = v >= lo && v <= hi;
    return A.roomMeter(msg('lesson-acoustics-aim', { what: p.label, now: String(toPct(k, v)), lo: String(toPct(k, lo)), hi: String(toPct(k, hi)) }), norm(v), norm(lo), norm(hi), ok);
  }
  if (c.ac_compared) return counted('heard', st.compared.size, c.ac_compared);
  if (c.ac_moved) return counted('moved', st.moved.size, c.ac_moved);
  if (c.ac_kept) return st.kept ? { ...A.roomCount(1, 1, ''), text: msg('lesson-beat-added') } : null;
  return undefined;
}

A.acousticsRoom = {
  param,
  now: () => ({ family: st.family, model: st.model, vals: { ...st.vals }, from: { ...st.from }, compared: [...st.compared], moved: [...st.moved], kept: st.kept, pct: (/** @type {string} */ k) => toPct(k, st.vals[k] ?? 0) }),
  plain,
  /** the instruments to choose from: those the step compares, or the one it is about */
  modelsOf: () => /** @type {string[]} */ (step()?.models || [st.model]),
  made: () => ({ bpm: M.song.bpm, len: 64, tracks: M.song.tracks.slice(0, 1).map(copy) }),
};

const mayMove = (/** @type {string} */ k) => {
  const s = step();
  return mine() && U.room.phase !== 'show' && k in st.vals && (!s || !s.move || s.move.includes(k));
};

C.defs('studios', [
  {
    id: 'acoustics.set', args: { k: 'str', value: 'num' }, label: 'ACOUSTIC CONTROL', noIcon: 'a slider',
    tip: 'Move the control this step is about',
    when: (c, a) => mayMove(String(a.k)),
    whyNot: (c, a) => !mine() ? 'Open an acoustics lesson first' : U.room.phase === 'show' ? 'Wait for the demonstration to finish' : !(String(a.k) in st.vals) ? 'This instrument has no such control' : 'This step is about another control',
    needs: () => mine() ? null : ['studio.open', { name: 'acoustics-strings' }],
    gen: () => { const s = step(), k = s && (s.move || [])[0]; return k ? { k, value: PARAMS[k] ? Math.round((PARAMS[k].lo + PARAMS[k].hi) / 2) : 50 } : null; },
    run: (c, a) => { applyParam(String(a.k), +a.value); },
  },
  {
    id: 'acoustics.model', args: { name: 'str' }, label: (c, a) => String(a.name || 'MODEL').toUpperCase(), noIcon: 'its name',
    tip: 'Hear the tune on this instrument',
    when: (c, a) => mine() && U.room.phase !== 'show' && !!a.name && A.acousticsRoom.modelsOf().includes(String(a.name)),
    whyNot: () => !mine() ? 'Open an acoustics lesson first' : 'Choose an instrument of this step',
    needs: () => mine() ? null : ['studio.open', { name: 'acoustics-strings' }],
    gen: () => { const list = A.acousticsRoom.modelsOf(); return list.length ? { name: list[0] } : null; },
    run: (c, a) => { applyModel(String(a.name)); },
  },
  {
    id: 'acoustics.compare', args: {}, label: 'NEXT MODEL', icon: 'right',
    tip: 'Hear the tune on the next instrument of this step',
    when: () => mine() && U.room.phase !== 'show' && A.acousticsRoom.modelsOf().length > 1,
    whyNot: () => !mine() ? 'Open an acoustics lesson first' : 'This step has one instrument',
    gen: () => ({}),
    run: () => {
      const list = A.acousticsRoom.modelsOf();
      const idx = list.indexOf(st.model);
      applyModel(list[(idx + 1) % list.length]);
    },
  },
  {
    id: 'acoustics.play', args: {}, label: () => A.playing() ? 'STOP' : 'PLAY', icon: 'play',
    tip: 'Play the tune, or stop it',
    when: () => mine(),
    whyNot: () => 'Open an acoustics lesson first',
    gen: () => ({}),
    run: () => { if (A.playing()) C.exec('transport.stop'); else C.exec('transport.play'); },
  },
  {
    id: 'acoustics.keep', args: {}, label: 'ADD TO MY SONG', icon: 'check',
    tip: 'Put the instrument, as you have made it, in the song you came from',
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
    st.tune = '';
    const first = room.lesson[0];
    writePhrase(first.tune || st.family);
    applyModel((first && first.model) || (room.models && room.models[0]) || 'Nylon guitar, model', first && first.start);
    st.from = { ...st.vals };
    U.room.track = 0;
  },
  close() { if (A.playing()) A.roomExec('transport.stop'); },
  keep() {
    const was = {
      family: st.family, model: st.model, vals: copy(st.vals), from: copy(st.from),
      compared: new Set(st.compared), moved: new Set(st.moved), kept: st.kept, was: st.was, tune: st.tune,
    };
    return () => {
      st.family = was.family; st.model = was.model; st.vals = was.vals; st.from = was.from;
      st.compared = was.compared; st.moved = was.moved; st.kept = was.kept; st.was = was.was; st.tune = was.tune;
    };
  },
  step() {
    const k = U.room.step, l = A.room().lesson, s = l[k];
    if (!s) return;
    if (!(s.keep && k === st.was + 1)) applyModel(s.model || st.model, s.start); // (what was made goes on into the step that keeps it)
    writePhrase(s.tune || st.family);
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
        U.room.said = plain(m);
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
