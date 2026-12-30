// STELLATE 88 app: THE PRODUCTION SURFACE (ui/spl/studios/theory-production/*.spl).
// Loads a real 4-track band song (0 Drums, 1 Bass, 2 Keys, 3 Lead) with real track EQ, faders, pans, sends,
// compressor, drive, and master mix controls. Supports A/B bypass, track solo, and mono compatibility check.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, L = window.S88L;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const copy = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const wait = (/** @type {number} */ ms) => A.roomWait(ms);
const step = () => /** @type {any} */ (A.roomStep());
const mine = () => { const r = A.room(); return !!r && r.surface === 'production' && !!U.room.id; };

const msg = /** @type {any} */ (window).S88L10n.t;
/** the four tracks, by their names in the song */
const NAMES = ['DRUMS', 'BASS', 'KEYS', 'LEAD'];
const nameOf = (/** @type {number} */ t) => msg('lesson-production-t-' + String(NAMES[t]).toLowerCase());
// (the compressor's own scales: ui/spl/effects/dynamics/compressor.spl, 1 to 16:1 and 0.1 to 100 ms, both exponential)
const ratioOf = (/** @type {number} */ v) => 16 ** (v / 100), attackOf = (/** @type {number} */ v) => 0.1 * 1000 ** (v / 100);
const signed = (/** @type {number} */ v, /** @type {number} */ d) => (v > 0.04 ? '+' : v < -0.04 ? '\u2212' : '') + Math.abs(v).toFixed(d);
const dB = (/** @type {number} */ v, d = 1) => msg('lesson-production-db', { n: signed(v, d) }), pc = (/** @type {number} */ v) => msg('lesson-production-percent', { n: String(Math.round(v)) });
const ms = (/** @type {number} */ v) => msg('lesson-production-ms', { n: v < 10 ? v.toFixed(1) : String(Math.round(v)) }), hz = (/** @type {number} */ v) => msg('lesson-production-hz', { n: String(Math.round(v)) });
const eqDb = { lo: 0, hi: 127, scope: 'track', fmt: (/** @type {number} */ v) => dB(M.eqDb(v)), aim: (/** @type {number} */ v) => dB(Math.round(M.eqDb(v)), 0) };
/** each control: how far it goes, where it is, how its value is said (fmt) and how a target is said (aim), in round numbers
 * @type {Record<string, { lo: number, hi: number, scope: 'track' | 'mix', fmt: (v: number) => string, aim?: (v: number) => string }>} */
const RANGES = /** @type {any} */ ({
  level: { lo: 0, hi: 100, scope: 'track', fmt: (/** @type {number} */ v) => String(Math.round(v)) },
  pan: { lo: -100, hi: 100, scope: 'track', fmt: (/** @type {number} */ v) => { const n = Math.abs(Math.round(v)); return n ? msg(v < 0 ? 'lesson-production-pan-left' : 'lesson-production-pan-right', { n: String(n) }) : msg('lesson-production-middle'); } },
  send: { lo: 0, hi: 100, scope: 'track', fmt: pc },
  eqLow: eqDb, eqMid: eqDb, eqHigh: eqDb,
  eqLowF: { lo: 0, hi: 127, scope: 'track', fmt: (/** @type {number} */ v) => hz(M.eqLowHz(v)) },
  eqMidF: { lo: 0, hi: 127, scope: 'track', fmt: (/** @type {number} */ v) => hz(M.eqMidHz(v)), aim: (/** @type {number} */ v) => hz(Math.round(M.eqMidHz(v) / 100) * 100) },
  compThresh: { lo: 0, hi: 100, scope: 'track', fmt: (/** @type {number} */ v) => dB(-60 + v * 0.6, 0) },
  compRatio: { lo: 0, hi: 100, scope: 'track', fmt: (/** @type {number} */ v) => ratioOf(v).toFixed(1) + ':1', aim: (/** @type {number} */ v) => Math.round(ratioOf(v)) + ':1' },
  compAttack: { lo: 0, hi: 100, scope: 'track', fmt: (/** @type {number} */ v) => ms(attackOf(v)), aim: (/** @type {number} */ v) => ms(Math.round(attackOf(v) / 5) * 5) },
  drive: { lo: 0, hi: 100, scope: 'track', fmt: pc },
  width: { lo: 0, hi: 200, scope: 'mix', fmt: pc },
  glue: { lo: 0, hi: 100, scope: 'mix', fmt: pc },
  ceiling: { lo: -6, hi: 0, scope: 'mix', fmt: (/** @type {number} */ v) => dB(v) },
  gain: { lo: -24, hi: 24, scope: 'mix', fmt: (/** @type {number} */ v) => dB(v) },
});
const CONTROLS = Object.fromEntries(Object.entries(RANGES).map(([k, r]) => [k, { ...r, get label() { return msg('lesson-production-k-' + k.toLowerCase()); } }]));
/** where a track's EQ keeps each */
const EQ_FIELD = /** @type {Record<string, string>} */ ({ eqLow: 'low', eqLowF: 'lowF', eqMid: 'mid', eqMidF: 'midF', eqHigh: 'high' });
/** the compressor as it comes: threshold, ratio, attack, release */
const COMP = /** @type {const} */ ([60, 40, 35, 10]), COMP_KNOB = /** @type {Record<string, number>} */ ({ compThresh: 0, compRatio: 1, compAttack: 2 });
/** Drive's LEVEL for each amount of it, so that the drums stay as loud as they were: what is heard is the tone, not the volume
 * (tests/lessons-all.test.mjs renders it) */
const driveLevel = (/** @type {number} */ v) => Math.max(0, 50 - 0.7 * v);
/** what the compressor's own makeup adds beyond what it takes away, dB: the part is trimmed by that, so with it and without it
 * the part is as loud. HEARD: how loud each part is to the compressor, dBFS, measured (tests/lessons-all.test.mjs) */
const HEARD = [-19, -28, -28, -28];
const compExtra = (/** @type {number} */ t, /** @type {number[]} */ p) => {
  const line = -60 + p[0] * 0.6, over = (/** @type {number} */ x) => clamp(x + 3, 0, 6) ** 2 / 12 + Math.max(x - 3, 0);
  return (over(-12.6 - line) - over(HEARD[t] - line)) * (1 - 1 / ratioOf(p[1]));
};

const st = {
  track: 0,
  bypass: false,
  mono: false,
  abCount: 0,
  solos: 0, // (the step's track heard alone: 1, and the band back again: 2)
  monos: 0, // (heard in mono: 1, and in stereo again: 2)
  moved: /** @type {Set<string>} */ (new Set()),
  seen: /** @type {Set<number>} */ (new Set()), // (the steps that have been set up)
  kept: false,
  savedMix: /** @type {any} */ (null),
};

const mixNow = () => M.song.mix || M.MIX_DEFAULTS();

/** one knob of a track's compressor or drive, in one edit: the effect is put in if the track has none (nothing is read back) */
function setInsert(/** @type {number} */ t, /** @type {string} */ type, /** @type {number} */ knob, /** @type {number} */ v, /** @type {string} */ label) {
  const list = M.song.tracks[t].inserts || [], at = list.findIndex((/** @type {any} */ x) => x && x.type === type);
  const free = list.findIndex((/** @type {any} */ x) => !x || x.type === 'OFF'), slot = at >= 0 ? at : free >= 0 ? free : list.length;
  const ins = at >= 0 ? copy(list[at]) : M.insert({ type });
  // LimitLab reads milliseconds directly, and release in tens of milliseconds.
  if (at < 0 && type === 'LIMITLAB') {
    ins.p.splice(0, 4, COMP[0], COMP[1], attackOf(COMP[2]), COMP[3]);
    ins.p[9] = 200/7;
    ins.mix = 100;
  }
  ins.p[knob] = type === 'LIMITLAB' && knob === 2 ? attackOf(v) : v;
  if (type === 'FUZZLAB') { ins.p[11] = 50; ins.p[15] = Math.round(driveLevel(v)); }
  ins.on = type === 'FUZZLAB' && !v ? 0 : 1; // (Drive at nothing is no Drive)
  const ops=A.insertOps(t,list=>{ list[slot]=ins; return list; });
  A.roomDispatch([...ops, ...(type === 'LIMITLAB' ? trimmed(t, compExtra(t, ins.p)) : [])], { label });
}
/** track T with DOWN dB off its gain as it began @returns {any[]} */
function trimmed(/** @type {number} */ t, /** @type {number} */ down) {
  const was = clean.tracks[t], less = (/** @type {any} */ p) => Math.round(((p.gain || 0) - down) * 10) / 10;
  return was.mode === 3 ? was.kit.map((/** @type {any} */ p, /** @type {number} */ i) => O.set(['tracks', t, 'kit', i, 'gain'], less(p))) : [O.set(['tracks', t, 'patch', 'gain'], less(was.patch))];
}

function readVal(/** @type {number} */ t, /** @type {string} */ k) {
  const tr = M.song.tracks[t], mix = mixNow(), aside = st.savedMix || {};
  if (k === 'width') return Number(aside.width ?? mix.width ?? 100); // (as set, while mono or bypass has it aside)
  if (k === 'glue') return Number(aside.glue ?? mix.glue ?? 0);
  if (k === 'ceiling') return Number(mix.ceiling ?? -1);
  if (k === 'gain') return Number(mix.gain ?? 0);
  if (!tr) return 0;
  if (k === 'level') return Number(tr.level ?? 80);
  if (k === 'pan') return Number(tr.pan ?? 0);
  if (k === 'send') return Number((tr.sends || [])[0] ?? 0);
  if (EQ_FIELD[k]) return Number((tr.eq || M.EQ_DEFAULTS())[EQ_FIELD[k]] ?? 64);
  const fx = (/** @type {string} */ type) => (tr.inserts || []).find((/** @type {any} */ x) => x && x.type === type);
  if (k in COMP_KNOB) {
    const ins = fx('LIMITLAB'), i = COMP_KNOB[k] ?? 0;
    if (!ins) return COMP[i] ?? 0;
    return i === 2 ? Math.round(Math.log10(Math.max(0.1, ins.p[i]) * 10) * 100 / 3) : Number(ins.p[i]);
  }
  if (k === 'drive') return Number(fx('FUZZLAB')?.p[0] ?? 0);
  return 0;
}

function writeVal(/** @type {number} */ t, /** @type {string} */ k, /** @type {number} */ raw) {
  const def = CONTROLS[k], tr = M.song.tracks[t], label = 'PROD ' + k.toUpperCase();
  if (!def || !tr) return;
  // (what is moved is what is heard: a control moved ends the comparison that would hide it)
  if (st.bypass && !['level', 'pan', 'send', 'width'].includes(k)) hearBypass(false);
  if (st.mono && ['pan', 'width'].includes(k)) hearMono(false);
  const v = k === 'ceiling' ? clamp(Math.round(raw * 2) / 2, def.lo, def.hi) : clamp(Math.round(raw), def.lo, def.hi);
  if (def.scope === 'mix') A.roomDispatch([O.set(['mix'], { ...copy(mixNow()), [k]: v })], { label });
  else if (k === 'level' || k === 'pan') A.roomDispatch([O.set(['tracks', t, k], v)], { label });
  else if (k === 'send') A.roomDispatch([O.set(['tracks', t, 'sends'], [v].concat((tr.sends || []).slice(1)))], { label });
  else if (EQ_FIELD[k]) A.roomDispatch([O.set(['tracks', t, 'eq'], { ...copy(tr.eq || M.EQ_DEFAULTS()), on: 1, [EQ_FIELD[k]]: v })], { label });
  else if (k in COMP_KNOB) setInsert(t, 'LIMITLAB', COMP_KNOB[k], v, label);
  else if (k === 'drive') setInsert(t, 'FUZZLAB', 0, v, label);
  st.moved.add(k);
}

/** the mix with nothing done to it but its faders, pans and sends: no EQ, no effect on a track, no glue and no limiter */
function hearBypass(/** @type {boolean} */ on) {
  if (st.bypass === on) return;
  st.bypass = on;
  const mix = copy(mixNow()), ops = [];
  M.song.tracks.slice(0, 4).forEach((tr, i) => {
    if (tr.eq) ops.push(O.set(['tracks', i, 'eq'], { ...copy(tr.eq), on: on ? 0 : 1 }));
    (tr.inserts || []).forEach((ins, slot) => { if (ins && ins.type !== 'OFF') ops.push(O.set(['tracks', i, 'inserts', slot], { ...copy(ins), on: on || (ins.type === 'FUZZLAB' && !ins.p[0]) ? 0 : 1 })); if (ins && ins.type === 'LIMITLAB') ops.push(...trimmed(i, on ? 0 : compExtra(i, ins.p))); });
  });
  if (on) { st.savedMix = { ...st.savedMix, glue: mix.glue, limiter: mix.limiter }; Object.assign(mix, { glue: 0, limiter: 0 }); }
  else { const { glue, limiter, ...rest } = st.savedMix; Object.assign(mix, { glue, limiter }); st.savedMix = Object.keys(rest).length ? rest : null; }
  A.roomDispatch(ops.concat([O.set(['mix'], mix)]), { label: on ? 'PROD BYPASS ON' : 'PROD BYPASS OFF' });
}

function hearMono(/** @type {boolean} */ on) {
  if (st.mono === on) return;
  st.mono = on;
  const mix = copy(mixNow());
  if (on) { st.savedMix = { ...st.savedMix, width: mix.width }; mix.width = 0; }
  else { const { width, ...rest } = st.savedMix; mix.width = width; st.savedMix = Object.keys(rest).length ? rest : null; }
  A.roomDispatch([O.set(['mix'], mix)], { label: on ? 'PROD MONO CHECK' : 'PROD STEREO' });
}

/** A/B, mono and solo are ways of listening: none goes on into the next step, or into the song that is kept */
function listenPlain() {
  hearBypass(false);
  hearMono(false);
  const ops = M.song.tracks.flatMap((/** @type {any} */ t, /** @type {number} */ i) => t.solo ? [O.set(['tracks', i, 'solo'], 0)] : []);
  if (ops.length) A.roomDispatch(ops, { label: 'PROD ALL TRACKS' });
}

// Two bars, C, A minor, F, G, half a bar each. The bass and the drums have loud notes and quiet ones, or a compressor would have
// nothing to do; the keys have a left hand, which is what crowds a bass. [16th, key, length, velocity]
const TUNE = {
  drums: [[0, 0, 118], [6, 0, 78], [8, 0, 112], [16, 0, 118], [22, 0, 84], [24, 0, 112], [27, 0, 66], [4, 1, 116], [12, 1, 122], [15, 1, 44], [20, 1, 116], [23, 1, 40], [28, 1, 122], [31, 1, 56]].map(([s, n, v]) => [s, n, 2, v])
    .concat(Array.from({ length: 16 }, (_, i) => [i * 2, i === 15 ? 4 : 3, 1, i % 2 ? 62 : 88])),
  bass: [[0, 36, 5, 118], [6, 36, 2, 58], [8, 33, 5, 112], [14, 40, 2, 62], [16, 41, 5, 118], [22, 41, 2, 56], [24, 43, 5, 112], [30, 47, 2, 64]],
  keys: [[0, [36, 48, 55, 64, 67]], [8, [45, 52, 60, 64, 69]], [16, [41, 48, 57, 60, 65]], [24, [43, 50, 59, 62, 67]]].flatMap(([s, l]) => /** @type {number[]} */ (l).map(n => [s, n, 7, 84])),
  lead: [[0, 72, 6, 92], [6, 74, 2, 84], [8, 76, 7, 98], [16, 77, 4, 92], [20, 76, 4, 88], [24, 74, 7, 96]],
};
/** each track: its sound, its gain in dB before the effects (a loud note comes to a compressor near -12 dBFS, where the engine's
 * makeup leaves it as loud as it was), its fader, pan and send */
const PARTS = [
  { name: 'DRUMS', kit: 'Room kit, model', notes: TUNE.drums, gain: 5, level: 78, pan: 0, send: 4 },
  { name: 'BASS', patch: 'Finger bass, model', notes: TUNE.bass, gain: 2, level: 70, pan: 0, send: 0 },
  { name: 'KEYS', patch: 'Tine piano, model', notes: TUNE.keys, gain: 2, level: 56, pan: -18, send: 6 },
  { name: 'LEAD', patch: 'Trumpet, model', notes: TUNE.lead, gain: 5, level: 76, pan: 6, send: 14 },
];
let clean = /** @type {any} */ (null); // (the song as it began, for the first step to begin on again)

function seedSong() {
  const s = copy(A.INIT.song()), LB = window.S88Library;
  s.bpm = 104;
  s.mix = { ...M.MIX_DEFAULTS(), width: 100, glue: 0, ceiling: -1, monoBass: 1, gain: -2 }; // (with the faders right, the peaks stay off the limiter)
  s.buses = [A.busWith(s, { type: 'VERBLAB', name: msg('lesson-production-reverb') })];
  s.buses[0].inserts[0].gain = 9; // (a hall you can hear at a send of a quarter)
  while (s.tracks.length < 4) s.tracks.push(copy(s.tracks[0]));
  s.tracks = s.tracks.slice(0, 4);
  PARTS.forEach((d, i) => {
    const kit = d.kit && LB.named(L.presets.kits || [], d.kit), named = d.patch && L.presetNamed('patches', d.patch), louder = (/** @type {any} */ p) => ({ ...copy(p), gain: (p.gain || 0) + d.gain });
    if (kit) s.tracks[i].kit = kit.kit.map((/** @type {any} */ p) => louder(M.patch(p)));
    if (named) s.tracks[i].patch = louder(named.patch);
    if (!kit && !named) throw new Error('No sound called ' + (d.kit || d.patch));
    Object.assign(s.tracks[i], {
      name: d.name, mode: kit ? 3 : 0, level: d.level, pan: d.pan, sends: [d.send], mute: 0, solo: 0, eq: M.EQ_DEFAULTS(), inserts: [],
      patterns: [{ name: d.name, len: 32, notes: d.notes.map(([at, n, l, v]) => M.note({ s: at, n, l, v })), mangles: [], lanes: [] }], cur: 0,
    });
  });
  s.scenes.forEach((/** @type {any} */ q) => { q.pats = [0, 0, 0, 0]; if (q.padMute) q.padMute = [0, 0, 0, 0]; });
  s.sections = [{ id: 'a', name: 'MIX', scene: s.scenes[0].id, bars: 2, repeat: 1 }];
  A.setSong(JSON.stringify(s), null, { label: 'PRODUCTION STUDIO' });
  clean = copy({ tracks: M.song.tracks, mix: M.song.mix });
}

const inside = (/** @type {any} */ c) => { const v = readVal(c.track ?? 0, c.k); return v >= c.lo && v <= c.hi; };
const setUp = (/** @type {any} */ s) => { for (const q of s.setup || []) writeVal(q.track ?? s.track ?? 0, q.k, q.v); };

/** step K as it begins. Whatever a step before it asks for and does not have (it was skipped, or never opened) is done first, so
 * that each step stands on the ones before: a comparison always has something to compare */
function applyStep(/** @type {number} */ k) {
  const list = A.room().lesson, s = list[k];
  if (!s) return;
  listenPlain();
  if (k === 0) { A.roomDispatch([O.replaceSound(['tracks'], copy(clean.tracks)), O.set(['mix'], copy(clean.mix))], { label: 'PROD FROM THE TOP' }); st.seen.clear(); }
  for (let j = 0; j < k; ++j) {
    const q = list[j], c = q.check && q.check.pr_within;
    if (!st.seen.has(j)) setUp(q);
    if (c && q.to && !inside(c)) writeVal(q.to.track ?? 0, q.to.k, q.to.v);
    st.seen.add(j);
  }
  st.track = s.track ?? 0;
  U.room.track = st.track;
  setUp(s);
  st.seen.add(k);
  fresh();
}
/** nothing done in this step yet */
function fresh() { Object.assign(st, { moved: new Set(), abCount: 0, solos: 0, monos: 0, kept: false }); }

/** a count said in words: HAVE of NEED */
const counted = (/** @type {number} */ have, /** @type {number} */ need, /** @type {string} */ text) => ({ ...A.roomCount(have, need, ''), text });

function scoreOf(/** @type {any} */ c) {
  if (!c) return null;
  if (c.pr_within) {
    const { k, lo, hi } = c.pr_within, track = c.pr_within.track ?? st.track, def = CONTROLS[k];
    if (!def) return null;
    const v = readVal(track, k), norm = (/** @type {number} */ x) => clamp((x - def.lo) / (def.hi - def.lo || 1), 0, 1), aim = def.aim || def.fmt;
    const said = { what: def.label, now: def.fmt(v), lo: aim(lo), hi: aim(hi) };
    return A.roomMeter(def.scope === 'mix' ? msg('lesson-production-aim-mix', said) : msg('lesson-production-aim', { ...said, name: nameOf(track) }), norm(v), norm(lo), norm(hi), v >= lo && v <= hi);
  }
  if (c.pr_ab) return counted(st.abCount, c.pr_ab, msg('lesson-production-score-ab', { n: String(Math.min(st.abCount, c.pr_ab)), all: String(c.pr_ab) }));
  if (c.pr_soloed != null) return counted(st.solos, 2, msg(['lesson-production-score-solo', 'lesson-production-score-unsolo', 'lesson-production-score-soloed'][st.solos], { name: nameOf(c.pr_soloed) }));
  if (c.pr_mono) return counted(st.monos, 2, msg(['lesson-production-score-mono', 'lesson-production-score-stereo', 'lesson-production-score-monoed'][st.monos]));
  if (c.pr_moved) return counted(st.moved.size, c.pr_moved, msg('lesson-production-score-moved', { n: String(Math.min(st.moved.size, c.pr_moved)), all: String(c.pr_moved) }));
  if (c.pr_kept) return st.kept ? counted(1, 1, msg('lesson-production-kept')) : null;
  return undefined;
}

A.productionRoom = {
  ratioOf, attackOf, nameOf,
  names: NAMES,
  controls: CONTROLS,
  read: readVal,
  /** before it is kept: heard as it is, with nothing bypassed, alone or in mono */ ready: () => { listenPlain(); return true; },
  now: () => ({
    track: st.track, solo: M.song.tracks.slice(0, 4).map(t => !!t.solo), bypass: st.bypass, mono: st.mono, abCount: st.abCount, solos: st.solos, monos: st.monos, moved: [...st.moved], kept: st.kept,
    levels: NAMES.map((_, t) => readVal(t, 'level')), pans: NAMES.map((_, t) => readVal(t, 'pan')), sends: NAMES.map((_, t) => readVal(t, 'send')),
    eq: M.song.tracks.slice(0, 4).map(t => t.eq || M.EQ_DEFAULTS()),
    mix: { ...mixNow(), ...(st.savedMix || {}) }, // (as it is set, whatever is heard of it now)
  }),
};
const mayMove = (/** @type {string} */ k) => { const s = step(); return mine() && U.room.phase !== 'show' && !!CONTROLS[k] && (!s || (s.move || []).includes(k)); };

C.defs('studios', [
  {
    id: 'prod.set', args: { k: 'str', value: 'num', track: 'int?' }, label: 'PRODUCTION CONTROL', noIcon: 'a fader',
    tip: 'Adjust an EQ band, compressor knob, fader, pan, send, drive, or master bus setting',
    when: (c, a) => mayMove(String(a.k)),
    whyNot: (c, a) => !mine() ? 'Open a production lesson first' : U.room.phase === 'show' ? 'Wait for the demonstration to finish' : !CONTROLS[String(a.k)] ? 'Unknown production control' : 'This step is about another control',
    needs: () => mine() ? null : ['studio.open', { name: 'prod-eq' }],
    gen: () => { const s = step(), k = s && (s.move || [])[0]; return k ? { k, value: Math.round((CONTROLS[k].lo + CONTROLS[k].hi) / 2), track: s.track ?? 0 } : null; },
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
    tip: 'Hear the mix with no EQ, effects, glue or limiter, and again with them',
    when: () => mine(),
    whyNot: () => 'Open a production lesson first',
    gen: () => ({}),
    run: () => { hearBypass(!st.bypass); st.abCount++; },
  },
  {
    id: 'prod.solo', args: { t: 'int?' }, label: 'SOLO', icon: 'mixSolo',
    tip: 'Hear this track alone, or the whole band again',
    when: () => mine(),
    whyNot: () => 'Open a production lesson first',
    gen: () => ({ t: st.track }),
    run: (c, a) => {
      const t = a.t ?? st.track;
      const tr = M.song.tracks[t];
      if (!tr) return;
      const on = !tr.solo, want = step()?.check?.pr_soloed;
      if (t === want) st.solos = Math.max(st.solos, on ? 1 : st.solos ? 2 : 0);
      A.roomDispatch([O.set(['tracks', t, 'solo'], on ? 1 : 0)], { label: 'PROD SOLO' });
    },
  },
  {
    id: 'prod.mono', args: {}, label: () => st.mono ? 'STEREO' : 'CHECK MONO', icon: 'mixMono',
    tip: 'Hear left and right added together, as one speaker plays them',
    when: () => mine(),
    whyNot: () => 'Open a production lesson first',
    gen: () => ({}),
    run: () => { hearMono(!st.mono); st.monos = Math.max(st.monos, st.mono ? 1 : 2); },
  },
  {
    id: 'prod.keep', args: {}, label: 'KEEP MIX', icon: 'check',
    tip: 'Keep the mix you made: the page opens it as your song',
    when: () => mine(),
    whyNot: () => 'Open a production lesson first',
    gen: () => ({}),
    run: () => { listenPlain(); st.kept = true; },
  },
]);

A.roomKinds.production = /** @type {any} */ ({
  replay: true,
  async open(/** @type {any} */ room) {
    if (A.playing()) A.roomExec('transport.stop');
    await Promise.all([A.worldReady(), L.presetsReady('patches'), L.presetsReady('kits')]);
    Object.assign(st, { bypass: false, mono: false, savedMix: null, seen: new Set() });
    seedSong();
    st.track = room.lesson[0].track ?? 0;
    fresh();
  },
  close() { if (A.playing()) A.roomExec('transport.stop'); listenPlain(); },
  keep() {
    const was = { ...st, moved: new Set(st.moved), seen: new Set(st.seen), savedMix: st.savedMix && copy(st.savedMix) };
    return () => { Object.assign(st, was); };
  },
  step() { applyStep(U.room.step); },
  begin: fresh,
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
      hearBypass(true); await wait(x.ms || 900);
      hearBypass(false); st.abCount += 2; await wait(x.ms || 900);
      return true;
    }
    if (x.do === 'solo') {
      A.roomExec('prod.solo', { t: s.track ?? st.track }); await wait(x.ms || 1200);
      A.roomExec('prod.solo', { t: s.track ?? st.track });
      return true;
    }
    if (x.do === 'mono') {
      hearMono(true); await wait(x.ms || 1100);
      hearMono(false); st.monos = 2; await wait(300);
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
      await wait(x.ms || 1500); // (long enough to hear it)
      return true;
    }
    return false;
  },
});
})();
