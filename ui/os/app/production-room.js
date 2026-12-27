// STELLATE 88 app: THE PRODUCTION SURFACE (ui/spl/studios/theory-production/*.spl).
// Loads a real 4-track band song (0 Drums, 1 Bass, 2 Keys, 3 Lead) with real track EQ, faders, pans, sends,
// compressor, drive, and master mix controls. Supports A/B bypass, track solo, and mono compatibility check.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, Doc = window.S88Doc, L = window.S88L;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const copy = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const wait = (/** @type {number} */ ms) => A.roomWait(ms);
const step = () => /** @type {any} */ (A.roomStep());
const mine = () => { const r = A.room(); return !!r && r.surface === 'production' && !!U.room.id; };

const NAMES = ['DRUMS', 'BASS', 'KEYS', 'LEAD'];
// (the compressor's own scales: ui/spl/effects/dynamics/compressor.spl, 1 to 20:1 and 0.1 to 100 ms, both exponential)
const ratioOf = (/** @type {number} */ v) => 20 ** (v / 100), attackOf = (/** @type {number} */ v) => 0.1 * 1000 ** (v / 100);
const CONTROLS = /** @type {Record<string, { label: string, lo: number, hi: number, unit: string, scope: 'track' | 'mix', fmt?: (v: number) => string }>} */ ({
  level: { label: 'Level', lo: 0, hi: 100, unit: '', scope: 'track', fmt: v => `${Math.round(v)}` },
  pan: { label: 'Pan', lo: -100, hi: 100, unit: '', scope: 'track', fmt: v => v === 0 ? 'Center' : v < 0 ? `${Math.abs(Math.round(v))} L` : `${Math.round(v)} R` },
  send: { label: 'Reverb send', lo: 0, hi: 100, unit: '%', scope: 'track', fmt: v => `${Math.round(v)}%` },
  eqLow: { label: 'EQ low', lo: 0, hi: 127, unit: 'dB', scope: 'track', fmt: v => `${M.eqDb(v) > 0 ? '+' : ''}${M.eqDb(v).toFixed(1)} dB` },
  eqMid: { label: 'EQ mid', lo: 0, hi: 127, unit: 'dB', scope: 'track', fmt: v => `${M.eqDb(v) > 0 ? '+' : ''}${M.eqDb(v).toFixed(1)} dB` },
  eqMidF: { label: 'EQ mid freq', lo: 0, hi: 127, unit: 'Hz', scope: 'track', fmt: v => `${Math.round(M.eqMidHz(v))} Hz` },
  eqHigh: { label: 'EQ high', lo: 0, hi: 127, unit: 'dB', scope: 'track', fmt: v => `${M.eqDb(v) > 0 ? '+' : ''}${M.eqDb(v).toFixed(1)} dB` },
  compThresh: { label: 'Threshold', lo: 0, hi: 100, unit: '%', scope: 'track', fmt: v => `${Math.round(-60 + v * 0.6)} dB` },
  compRatio: { label: 'Ratio', lo: 0, hi: 100, unit: ':1', scope: 'track', fmt: v => `${ratioOf(v).toFixed(1)}:1` },
  compAttack: { label: 'Attack', lo: 0, hi: 100, unit: 'ms', scope: 'track', fmt: v => `${attackOf(v) < 10 ? attackOf(v).toFixed(1) : Math.round(attackOf(v))} ms` },
  drive: { label: 'Drive', lo: 0, hi: 100, unit: '%', scope: 'track', fmt: v => `${Math.round(v)}%` },
  width: { label: 'Stereo width', lo: 0, hi: 200, unit: '%', scope: 'mix', fmt: v => `${Math.round(v)}%` },
  glue: { label: 'Bus glue', lo: 0, hi: 100, unit: '%', scope: 'mix', fmt: v => `${Math.round(v)}%` },
  ceiling: { label: 'Limiter ceiling', lo: -6, hi: 0, unit: 'dB', scope: 'mix', fmt: v => `${v.toFixed(1)} dB` },
  monoBass: { label: 'Mono bass', lo: 0, hi: 1, unit: '', scope: 'mix', fmt: v => v ? 'On' : 'Off' },
});

const st = {
  track: 0,
  bypass: false,
  mono: false,
  abCount: 0,
  soloed: /** @type {Set<number>} */ (new Set()),
  moved: /** @type {Set<string>} */ (new Set()),
  kept: false,
  savedMix: /** @type {any} */ (null),
};

function ensureEq(/** @type {number} */ t) {
  const tr = M.song.tracks[t];
  if (!tr) return M.EQ_DEFAULTS();
  return tr.eq ? copy(tr.eq) : M.EQ_DEFAULTS();
}

/** one knob of a track's compressor or drive, in one edit: the effect is put in if the track has none (nothing is read back) */
function setInsert(/** @type {number} */ t, /** @type {string} */ type, /** @type {number} */ knob, /** @type {number} */ v, /** @type {string} */ label) {
  const list = M.song.tracks[t].inserts || [], at = list.findIndex((/** @type {any} */ x) => x && x.type === type);
  const free = list.findIndex((/** @type {any} */ x) => !x || x.type === 'OFF'), slot = at >= 0 ? at : free >= 0 ? free : list.length;
  const ins = at >= 0 ? copy(list[at]) : { ...M.insert({ type }), type, p: type === 'COMPRESSOR' ? [60, 40, 35, 45] : [0, 50, 40, 80] };
  ins.on = st.bypass ? 0 : 1;
  ins.p[knob] = v;
  Doc.dispatch([O.set(['tracks', t, 'inserts', slot], ins)], { label });
}

function readVal(/** @type {number} */ t, /** @type {string} */ k) {
  const tr = M.song.tracks[t];
  const mix = M.song.mix || M.MIX_DEFAULTS();
  if (k === 'width') return Number(mix.width ?? 100);
  if (k === 'glue') return Number(mix.glue ?? 0);
  if (k === 'ceiling') return Number(mix.ceiling ?? -1);
  if (k === 'monoBass') return Number(mix.monoBass ?? 1);
  if (!tr) return 0;
  if (k === 'level') return Number(tr.level ?? 80);
  if (k === 'pan') return Number(tr.pan ?? 0);
  if (k === 'send') return Number((tr.sends && tr.sends[2]) ?? 0);
  const eq = tr.eq || M.EQ_DEFAULTS();
  if (k === 'eqLow') return Number(eq.low ?? 64);
  if (k === 'eqMid') return Number(eq.mid ?? 64);
  if (k === 'eqMidF') return Number(eq.midF ?? 55);
  if (k === 'eqHigh') return Number(eq.high ?? 64);
  const comp = (tr.inserts || []).find((/** @type {any} */ x) => x && x.type === 'COMPRESSOR');
  if (k === 'compThresh') return Number(comp ? comp.p[0] : 60);
  if (k === 'compRatio') return Number(comp ? comp.p[1] : 40);
  if (k === 'compAttack') return Number(comp ? comp.p[2] : 35);
  const drv = (tr.inserts || []).find((/** @type {any} */ x) => x && x.type === 'DRIVE');
  if (k === 'drive') return Number(drv ? drv.p[0] : 0);
  return 0;
}

function writeVal(/** @type {number} */ t, /** @type {string} */ k, /** @type {number} */ raw) {
  const def = CONTROLS[k];
  if (!def) return;
  const v = k === 'ceiling' ? clamp(Math.round(raw * 2) / 2, def.lo, def.hi) : clamp(Math.round(raw), def.lo, def.hi);
  if (def.scope === 'mix') {
    const mix = copy(M.song.mix || M.MIX_DEFAULTS());
    mix[k] = v;
    Doc.dispatch([O.set(['mix'], mix)], { label: 'PROD ' + k.toUpperCase() });
    st.moved.add(k);
    return;
  }
  const tr = M.song.tracks[t];
  if (!tr) return;
  if (k === 'level' || k === 'pan') {
    Doc.dispatch([O.set(['tracks', t, k], v)], { label: 'PROD ' + k.toUpperCase() });
  } else if (k === 'send') {
    const sends = (tr.sends || [0, 0, 0]).slice();
    sends[2] = v;
    Doc.dispatch([O.set(['tracks', t, 'sends'], sends)], { label: 'PROD SEND' });
  } else if (k === 'eqLow' || k === 'eqMid' || k === 'eqMidF' || k === 'eqHigh') {
    const eq = ensureEq(t);
    eq.on = st.bypass ? 0 : 1;
    const field = k === 'eqLow' ? 'low' : k === 'eqMid' ? 'mid' : k === 'eqMidF' ? 'midF' : 'high';
    eq[field] = v;
    Doc.dispatch([O.set(['tracks', t, 'eq'], eq)], { label: 'PROD ' + k.toUpperCase() });
  } else if (k === 'compThresh' || k === 'compRatio' || k === 'compAttack') {
    setInsert(t, 'COMPRESSOR', k === 'compThresh' ? 0 : k === 'compRatio' ? 1 : 2, v, 'PROD ' + k.toUpperCase());
  } else if (k === 'drive') setInsert(t, 'DRIVE', 0, v, 'PROD DRIVE');
  st.moved.add(k);
}

function setBypass(/** @type {boolean} */ on) {
  st.bypass = on;
  st.abCount++;
  const ops = [];
  M.song.tracks.slice(0, 4).forEach((tr, i) => {
    if (tr.eq) { const eq = copy(tr.eq); eq.on = on ? 0 : 1; ops.push(O.set(['tracks', i, 'eq'], eq)); }
    (tr.inserts || []).forEach((ins, slot) => {
      if (ins && ins.type !== 'OFF') { const q = copy(ins); q.on = on ? 0 : 1; ops.push(O.set(['tracks', i, 'inserts', slot], q)); }
    });
  });
  if (ops.length) Doc.dispatch(ops, { label: on ? 'PROD BYPASS ON' : 'PROD BYPASS OFF' });
}

function setMono(/** @type {boolean} */ on) {
  st.mono = on;
  const mix = copy(M.song.mix || M.MIX_DEFAULTS());
  if (on) { st.savedMix = { width: mix.width }; mix.width = 0; }
  else mix.width = st.savedMix ? st.savedMix.width : 100;
  Doc.dispatch([O.set(['mix'], mix)], { label: on ? 'PROD MONO CHECK' : 'PROD STEREO' });
}

/** A/B, mono and solo are ways of listening: none goes on into the next step, or into the song that is kept */
function listenPlain() {
  if (st.bypass) setBypass(false);
  if (st.mono) setMono(false);
  const ops = M.song.tracks.flatMap((/** @type {any} */ t, /** @type {number} */ i) => t.solo ? [O.set(['tracks', i, 'solo'], 0)] : []);
  if (ops.length) Doc.dispatch(ops, { label: 'PROD ALL TRACKS' });
}

function seedSong() {
  const s = copy(A.INIT.song());
  s.bpm = 118;
  s.mix = { ...M.MIX_DEFAULTS(), width: 100, glue: 0, ceiling: -1, monoBass: 1 };
  while (s.tracks.length < 4) s.tracks.push(copy(s.tracks[0]));
  s.tracks = s.tracks.slice(0, 4);
  const kick = [0, 4, 8, 12].map(x => M.note({ n: 36, s: x, l: 2, v: 112 }));
  const snare = [4, 12].map(x => M.note({ n: 38, s: x, l: 2, v: 100 }));
  const hat = [0, 2, 4, 6, 8, 10, 12, 14].map(x => M.note({ n: 42, s: x, l: 1, v: 74 }));
  const bass = [[0, 36, 4], [4, 36, 4], [8, 43, 4], [12, 41, 4]].map(([x, n, l]) => M.note({ n, s: x, l, v: 98 }));
  const keys = [0, 4, 8, 12].flatMap(x => [60, 64, 67].map(n => M.note({ n, s: x, l: 4, v: 72 })));
  const lead = [[0, 72, 4], [4, 74, 4], [8, 76, 4], [12, 79, 4]].map(([x, n, l]) => M.note({ n, s: x, l, v: 88 }));
  const defs = [
    { name: 'DRUMS', mode: 3, patch: '', level: 82, pan: 0, notes: [...kick, ...snare, ...hat], sends: [0, 0, 8] },
    { name: 'BASS', mode: 0, patch: 'Finger bass, model', level: 74, pan: 0, notes: bass, sends: [0, 0, 0] },
    { name: 'KEYS', mode: 0, patch: 'Tine piano, model', level: 62, pan: -18, notes: keys, sends: [0, 0, 18] },
    { name: 'LEAD', mode: 0, patch: 'Trumpet, model', level: 76, pan: 6, notes: lead, sends: [0, 0, 26] },
  ];
  defs.forEach((d, i) => {
    const named = d.patch && L.presetNamed('patches', d.patch);
    if (named) s.tracks[i].patch = copy(named.patch);
    Object.assign(s.tracks[i], {
      name: d.name, mode: d.mode, level: d.level, pan: d.pan, sends: d.sends, mute: 0, solo: 0,
      eq: M.EQ_DEFAULTS(), inserts: [],
      patterns: [{ name: d.name, len: 16, notes: d.notes, mangles: [], lanes: [] }], cur: 0,
    });
  });
  s.scenes.forEach((/** @type {any} */ q) => { q.pats = [0, 0, 0, 0]; if (q.padMute) q.padMute = [0, 0, 0, 0]; });
  s.sections = [{ id: 'a', name: 'MIX', scene: s.scenes[0].id, bars: 1, repeat: 1 }];
  A.setSong(JSON.stringify(s), null, { label: 'PRODUCTION STUDIO' });
}

function applyStepSetup(/** @type {any} */ s) {
  if (!s) return;
  listenPlain();
  st.track = s.track ?? 0;
  U.room.track = st.track;
  st.moved = new Set();
  st.abCount = 0;
  st.kept = false;
  if (Array.isArray(s.setup)) {
    for (const item of s.setup) writeVal(item.track ?? st.track, item.k, item.v);
    st.moved = new Set();
  }
}

function scoreOf(/** @type {any} */ c) {
  if (!c) return null;
  if (c.pr_within) {
    const { track, k, lo, hi } = c.pr_within;
    const def = CONTROLS[k];
    if (!def) return null;
    const v = readVal(track ?? st.track, k);
    const norm = (/** @type {number} */ x) => clamp((x - def.lo) / (def.hi - def.lo || 1), 0, 1);
    const fmt = def.fmt || ((/** @type {number} */ x) => String(Math.round(x)));
    const tName = def.scope === 'mix' ? 'MIX' : NAMES[track ?? st.track];
    return A.roomMeter(`${tName} ${def.label}: ${fmt(v)} (want ${fmt(lo)} to ${fmt(hi)})`, norm(v), norm(lo), norm(hi), v >= lo && v <= hi);
  }
  if (c.pr_ab) return A.roomCount(st.abCount, c.pr_ab, 'A/B SWITCHES');
  if (c.pr_soloed != null) return st.soloed.has(c.pr_soloed) ? A.roomCount(1, 1, 'SOLOED') : A.roomCount(0, 1, 'SOLO ' + NAMES[c.pr_soloed]);
  if (c.pr_mono) return st.mono ? A.roomCount(1, 1, 'MONO CHECKED') : A.roomCount(0, 1, 'CHECK MONO');
  if (c.pr_moved) return A.roomCount(st.moved.size, c.pr_moved, 'CONTROLS ADJUSTED');
  if (c.pr_kept) return st.kept ? A.roomCount(1, 1, 'KEPT') : null;
  return undefined;
}

A.productionRoom = {
  ratioOf, attackOf,
  names: NAMES,
  controls: CONTROLS,
  read: readVal,
  now: () => ({
    track: st.track, bypass: st.bypass, mono: st.mono, abCount: st.abCount,
    soloed: [...st.soloed], moved: [...st.moved], kept: st.kept,
    levels: M.song.tracks.slice(0, 4).map(t => t.level ?? 80),
    pans: M.song.tracks.slice(0, 4).map(t => t.pan ?? 0),
    sends: M.song.tracks.slice(0, 4).map(t => (t.sends && t.sends[2]) ?? 0),
    eq: M.song.tracks.slice(0, 4).map(t => t.eq || M.EQ_DEFAULTS()),
    mix: M.song.mix || M.MIX_DEFAULTS(),
  }),
};

C.defs('studios', [
  {
    id: 'prod.set', args: { k: 'str', value: 'num', track: 'int?' }, label: 'PRODUCTION CONTROL', noIcon: 'a fader',
    tip: 'Adjust an EQ band, compressor knob, fader, pan, send, drive, or master bus setting',
    when: (c, a) => mine() && U.room.phase !== 'show' && !!CONTROLS[String(a.k)],
    whyNot: (c, a) => !mine() ? 'Open a production lesson first' : U.room.phase === 'show' ? 'Wait for the demonstration to finish' : 'Unknown production control',
    needs: () => mine() ? null : ['room.open', { name: 'prod-eq' }],
    gen: () => ({ k: 'eqMid', value: 50, track: 1 }),
    run: (c, a) => { writeVal(a.track ?? st.track, String(a.k), +a.value); },
  },
  {
    id: 'prod.track', args: { t: 'int' }, label: (c, a) => NAMES[a.t] || 'TRACK', noIcon: 'a track',
    tip: 'Select Drums, Bass, Keys, or Lead to inspect and mix',
    when: (c, a) => mine() && a.t >= 0 && a.t < 4,
    whyNot: () => !mine() ? 'Open a production lesson first' : 'Choose track 0 (Drums) to 3 (Lead)',
    gen: () => ({ t: 0 }),
    run: (c, a) => { st.track = a.t | 0; U.room.track = st.track; },
  },
  {
    id: 'prod.bypass', args: {}, label: () => st.bypass ? 'ENGAGE FX' : 'BYPASS A/B', icon: 'mixBypass',
    tip: 'Toggle EQ and dynamics processing on and off to A/B compare',
    when: () => mine(),
    whyNot: () => 'Open a production lesson first',
    gen: () => ({}),
    run: () => { setBypass(!st.bypass); },
  },
  {
    id: 'prod.solo', args: { t: 'int?' }, label: 'SOLO', icon: 'mixSolo',
    tip: 'Solo a track to hear problem frequencies or transients in isolation',
    when: () => mine(),
    whyNot: () => 'Open a production lesson first',
    gen: () => ({ t: st.track }),
    run: (c, a) => {
      const t = a.t ?? st.track;
      const tr = M.song.tracks[t];
      if (!tr) return;
      const on = !tr.solo;
      if (on) st.soloed.add(t);
      Doc.dispatch([O.set(['tracks', t, 'solo'], on ? 1 : 0)], { label: 'PROD SOLO' });
    },
  },
  {
    id: 'prod.mono', args: {}, label: () => st.mono ? 'STEREO' : 'CHECK MONO', icon: 'mixMono',
    tip: 'Collapse the stereo mix to mono to check balance and low-end compatibility',
    when: () => mine(),
    whyNot: () => 'Open a production lesson first',
    gen: () => ({}),
    run: () => { setMono(!st.mono); },
  },
  {
    id: 'prod.keep', args: {}, label: 'KEEP MIX', icon: 'check',
    tip: 'Finish and mark this mix study ready to keep',
    when: () => mine(),
    whyNot: () => 'Open a production lesson first',
    gen: () => ({}),
    run: () => { st.kept = true; },
  },
]);

A.roomKinds.production = /** @type {any} */ ({
  replay: true,
  async open(/** @type {any} */ room) {
    if (A.playing()) A.roomExec('transport.stop');
    await Promise.all([A.worldReady(), L.presetsReady('patches')]);
    st.soloed = new Set();
    st.mono = false;
    st.bypass = false;
    seedSong();
    applyStepSetup(room.lesson[0]);
  },
  close() { if (A.playing()) A.roomExec('transport.stop'); listenPlain(); },
  keep() {
    const was = {
      track: st.track, bypass: st.bypass, mono: st.mono, abCount: st.abCount,
      soloed: new Set(st.soloed), moved: new Set(st.moved), kept: st.kept,
      savedMix: st.savedMix ? copy(st.savedMix) : null,
    };
    return () => {
      st.track = was.track; st.bypass = was.bypass; st.mono = was.mono; st.abCount = was.abCount;
      st.soloed = was.soloed; st.moved = was.moved; st.kept = was.kept; st.savedMix = was.savedMix;
    };
  },
  step() {
    applyStepSetup(A.room().lesson[U.room.step]);
  },
  begin() {
    st.moved = new Set();
    st.abCount = 0;
    st.kept = false;
  },
  met(/** @type {any} */ c) {
    if (!c) return undefined;
    if (c.pr_kept) return st.kept;
    const sc = scoreOf(c);
    return sc ? sc.ok : undefined;
  },
  score: scoreOf,
  async act(/** @type {any} */ x) {
    if (!mine()) return false;
    const s = step();
    if (x.do === 'bypass') {
      setBypass(true); await wait(x.ms || 900);
      setBypass(false); await wait(x.ms || 900);
      return true;
    }
    if (x.do === 'solo') {
      C.exec('prod.solo', { t: s.track ?? st.track }); await wait(x.ms || 1200);
      C.exec('prod.solo', { t: s.track ?? st.track });
      return true;
    }
    if (x.do === 'mono') {
      setMono(true); await wait(x.ms || 1100);
      setMono(false);
      return true;
    }
    if (x.do === 'answer' && s && s.to) {
      const { track, k, v } = s.to;
      const t = track ?? st.track;
      const from = readVal(t, k);
      for (let i = 1; i <= 10 && mine(); ++i) {
        writeVal(t, k, from + ((v - from) * i) / 10);
        await wait(45);
      }
      writeVal(t, k, v);
      return true;
    }
    return false;
  },
});
})();
