// STELLATE 88 core: FM6 and FM4 (docs/STELLATE88.md 70), the voice an operator of either kind carries: its numbers edited
// one at a time (fm.value), its banks read and written (S88Fm, os/core/fm.js) through a file, a drop or MIDI; the bank
// page's bank of 32 (U.fmBank: listed, reordered, renamed, heard, sent to a track, saved). No drawing: HI-RES's editor
// is V.fmPanel (v-fm.js) and its BANK view V.fmBankPanel, LO-RES's its FM and BANK views (lo-sound.js).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const L = window.S88L;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const A = window.S88App;
const F = window.S88Fm;
const E = window.S88Edits;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const PP = (/** @type {CommandCtx} */ c) => c.drum ? ['tracks', c.t, 'kit', Math.min(U.pad, (c.tr.kit || []).length - 1)] : ['tracks', c.t, 'patch'];
const opOf = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => { const p = /** @type {Patch | undefined} */ (O.get(c.s, PP(c))); return p ? p.ops[k] : undefined; };
const isFm = (/** @type {Partial<Operator> | null | undefined} */ o) => !!o && (o.type === 'FM6' || o.type === 'FM4');
A.fmIs = isFm;
// an FM operator's voice, whole (a short one filled from INIT)
A.fmVoice = (/** @type {Operator} */ o) => F.voice(o.type, /** @type {number[] | undefined} */ (o.fm));
// the FM operator a command means: the one it names, else the one shown wide, else the one selected, else the first
const fmK = (/** @type {CommandCtx} */ c) => { const w = A.fmWideOp(); if (w >= 0) return w; if (isFm(opOf(c, U.op | 0))) return U.op | 0; for (let k = 0; k < 4; k++) if (isFm(opOf(c, k))) return k; return -1; };
A.fmK = fmK;

// ======================================================================= the numbers, as they read
const NOTE = (/** @type {number} */ v) => M.noteName(v + 21);
const SIGNED = (/** @type {number} */ z) => (/** @type {number} */ v) => (v - z > 0 ? '+' : '') + (v - z);
const CURVES = ['-LIN', '-EXP', '+EXP', '+LIN'];
const LFO6 = ['TRIANGLE', 'SAW DOWN', 'SAW UP', 'SQUARE', 'SINE', 'S&H'], LFO4 = ['SAW UP', 'SQUARE', 'TRIANGLE', 'S&H'];
const SHIFT = ['OFF', '48 DB', '24 DB', '12 DB'];
/** a number's [label, tip, opts or fmt] (an operator's tip says which) @typedef {[string, string, (string[] | ((v: number) => string))?]} FmParam */
/** @type {FmParam[]} */
const OP6 = [
  ['R1', 'Envelope rate 1: how fast it climbs to L1. 99 at once'], ['R2', 'Envelope rate 2: how fast it moves on to L2'],
  ['R3', 'Envelope rate 3: how fast it moves on to L3, where it holds'], ['R4', 'Envelope rate 4: how fast it falls to L4 at the key\'s release'],
  ['L1', 'Envelope level 1, the attack\'s peak'], ['L2', 'Envelope level 2'], ['L3', 'Envelope level 3: held while the key is down'], ['L4', 'Envelope level 4: where it starts and ends'],
  ['BREAK', 'Level scaling\'s break point: the key it changes either side of', NOTE], ['L DEPTH', 'Level scaling below the break point: how far'],
  ['R DEPTH', 'Level scaling above the break point: how far'], ['L CURVE', 'Level scaling below the break point: its curve', CURVES],
  ['R CURVE', 'Level scaling above the break point: its curve', CURVES], ['RATE KEY', 'Higher keys run its envelope faster'],
  ['AMP MOD', 'How much the LFO moves its level'], ['VEL', 'How much velocity moves its level'], ['LEVEL', 'Its output level: loudness, or as a modulator brightness'],
  ['MODE', 'A ratio of the key, or a fixed pitch', ['RATIO', 'FIXED']], ['COARSE', 'The ratio (0 is a half), or fixed: 1, 10, 100, 1000 hertz'],
  ['FINE', 'The ratio raised by a percent, or the fixed pitch by a hundredth of a decade'], ['DETUNE', 'A few cents either way', SIGNED(7)],
];
/** @type {FmParam[]} */
const G6 = [
  ['P RATE 1', 'Pitch envelope rate 1'], ['P RATE 2', 'Pitch envelope rate 2'], ['P RATE 3', 'Pitch envelope rate 3'], ['P RATE 4', 'Pitch envelope rate 4, at the release'],
  ['P LEVEL 1', 'Pitch envelope level 1: 50 is the note', SIGNED(50)], ['P LEVEL 2', 'Pitch envelope level 2: 50 is the note', SIGNED(50)],
  ['P LEVEL 3', 'Pitch envelope level 3, held: 50 is the note', SIGNED(50)], ['P LEVEL 4', 'Pitch envelope level 4, start and end: 50 is the note', SIGNED(50)],
  ['ALGORITHM', 'Which operators modulate which, and which you hear', (v) => String(v + 1)], ['FEEDBACK', 'The feedback loop: from a sine towards a saw and noise'],
  ['KEY SYNC', 'Each note starts the oscillators at zero', ['OFF', 'ON']], ['LFO SPEED', 'The LFO\'s speed'], ['LFO DELAY', 'How long the LFO waits after the key'],
  ['PITCH MOD', 'The LFO\'s vibrato'], ['AMP MOD', 'The LFO\'s tremolo, on the operators that take it'], ['LFO SYNC', 'Each note restarts the LFO', ['OFF', 'ON']],
  ['LFO WAVE', 'The LFO\'s wave', LFO6], ['PITCH SENS', 'How much the vibrato moves the pitch'], ['TRANSPOSE', 'The voice moved by semitones', SIGNED(24)],
];
/** @type {FmParam[]} */
const OP4 = [
  ['ATTACK', 'How fast it rises. 31 at once'], ['DECAY 1', 'How fast it falls to D1 LEVEL'], ['DECAY 2', 'How fast it falls on from D1 LEVEL while held. 0 holds'],
  ['RELEASE', 'How fast it falls at the key\'s release'], ['D1 LEVEL', 'Where the first decay stops: 15 no fall'], ['LEVEL KEY', 'Higher keys softer'],
  ['RATE KEY', 'Higher keys run its envelope faster'], ['EG BIAS', 'The mod wheel\'s pull on its level'], ['AMP MOD', 'The LFO moves its level', ['OFF', 'ON']],
  ['VEL', 'How much velocity moves its level'], ['LEVEL', 'Its output level: loudness, or as a modulator brightness'], ['COARSE', 'Its ratio, from the table: 0.50 to 25.95'],
  ['DETUNE', 'A few cents either way', SIGNED(3)],
];
/** @type {FmParam[]} */
const G4 = [
  ['ALGORITHM', 'Which operators modulate which, and which you hear', (v) => String(v + 1)], ['FEEDBACK', 'Operator 4 into itself: from a sine towards a saw'],
  ['LFO SPEED', 'The LFO\'s speed'], ['LFO DELAY', 'How long the LFO waits after the key'], ['PITCH MOD', 'The LFO\'s vibrato'], ['AMP MOD', 'The LFO\'s tremolo'],
  ['LFO SYNC', 'Each note restarts the LFO', ['OFF', 'ON']], ['LFO WAVE', 'The LFO\'s wave', LFO4], ['PITCH SENS', 'How much the vibrato moves the pitch'],
  ['AMP SENS', 'How much the tremolo moves the level'], ['TRANSPOSE', 'The voice moved by semitones', SIGNED(24)], ['MONO', 'Kept in the file: the track sets mono', ['POLY', 'MONO']],
  ['BEND', 'Kept in the file: the track sets the bend'], ['GLIDE MODE', 'Kept in the file', ['FULL', 'FINGERED']], ['GLIDE', 'Kept in the file: the sound sets glide'],
  ['FOOT VOL', 'Kept in the file'], ['SUSTAIN', 'Kept in the file', ['OFF', 'ON']], ['PORTA', 'Kept in the file', ['OFF', 'ON']], ['CHORUS', 'Kept in the file', ['OFF', 'ON']],
  ['WHEEL P', 'Kept in the file: routes set the wheel'], ['WHEEL A', 'Kept in the file: routes set the wheel'], ['BREATH P', 'Kept in the file'], ['BREATH A', 'Kept in the file'],
  ['BREATH B', 'Kept in the file'], ['BREATH E', 'Kept in the file'],
];
/** @type {FmParam[]} */
const X4 = [['MODE', 'A ratio of the key, or a fixed pitch', ['RATIO', 'FIXED']], ['RANGE', 'Fixed: its octave, 8 hertz to 1 kilohertz up'],
  ['FINE', 'The ratio raised in sixteenths, or fixed hertz added'], ['WAVE', 'Its wave: 1 a sine, the others bent or halved', ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8']],
  ['EG SHIFT', 'Its envelope squeezed to the top of its range', SHIFT]];
// number i of a kind: its param, and the operator it belongs to (0: the voice's)
/** @param {string} kind @param {number} i @returns {{ p: FmParam, op: number }} */
function param(kind, i) {
  if (kind === 'FM6') { if (i < 126) return { p: OP6[i % 21], op: 6 - Math.floor(i / 21) }; if (i < 145) return { p: G6[i - 126], op: 0 }; return { p: ['NAME', 'A character of its name'], op: 0 }; }
  if (i < 52) return { p: OP4[i % 13], op: F.ORDER4[Math.floor(i / 13)] };
  if (i < 77) return { p: G4[i - 52], op: 0 };
  if (i < 87) return { p: ['NAME', 'A character of its name'], op: 0 };
  if (i < 93) return { p: ['P ENV', 'Kept in the file: its pitch envelope'], op: 0 };
  if (i < 113) return { p: X4[(i - 93) % 5], op: F.ORDER4[Math.floor((i - 93) / 5)] };
  return { p: /** @type {FmParam[]} */ ([['REVERB', 'The release slowed past its last part'], ['FOOT P', 'Kept in the file'], ['FOOT A', 'Kept in the file']])[i - 113], op: 0 };
}
A.fmParam = param;
A.fmLabel = (/** @type {string} */ kind, /** @type {number} */ i) => param(kind, i).p[0];
// how a number reads (its choice's name, or as formatted, or itself)
A.fmFmt = (/** @type {string} */ kind, /** @type {number} */ i) => { const x = param(kind, i).p[2]; return Array.isArray(x) ? (/** @type {number} */ v) => x[v] || String(v) : x || ((/** @type {number} */ v) => String(v)); };
A.fmOpts = (/** @type {string} */ kind, /** @type {number} */ i) => { const x = param(kind, i).p[2]; return Array.isArray(x) ? x : null; };
// where an operator's number is (op 1..6 or 1..4, its field by name)
A.fmAt = (/** @type {string} */ kind, /** @type {number} */ op, /** @type {string} */ key) => {
  const j = (kind === 'FM6' ? OP6 : OP4).findIndex(p => p[0] === key); if (j >= 0) return F.opAt(kind, op) + j;
  const x = X4.findIndex(p => p[0] === key); return x >= 0 && kind === 'FM4' ? F.xAt(op) + x : -1;
};
A.fmG = (/** @type {string} */ kind, /** @type {string} */ key) => F.AT[kind][key];

// ======================================================================= the wide editor (HI-RES) and the operator shown
// (SOUND draws an FM operator's card the width of all four while it is open: V.fmWideOp)
A.fmWideOp = () => { const k = U.fmWide, pt = A.patch(); return k != null && k >= 0 && U.fmWideT === U.track && pt && pt.ops[k] && isFm(pt.ops[k]) ? k : -1; };

// ======================================================================= a voice as a sound, and in
/** a sound of one FM operator, A, heard alone, the filter open @param {string} kind @param {number[]} fm @param {string} name */
A.fmPatch = (kind, fm, name) => {
  const p = D.initPatch(); p.name = name; p.algo = M.ALGO_LAYER != null ? M.ALGO_LAYER : 11; p.filter = 0;
  const o = Object.assign(D.initOp(), M.opTypeDefaults(kind), { type: kind, wave: 0, unison: 1, fm: fm.slice(0, F.LEN[kind]) });
  p.ops = /** @type {Operator[]} */ ([o]).concat([1, 2, 3].map(() => D.initOp()));
  return p;
};
const BANK_MAX = 14;
// the voices a file holds, saved as user presets in a category of the file's name; one voice also put on the sound in
// front (in place of its first FM operator of that kind, else in A); then FILES shows them. What it says, and how many
/** @param {string} file @param {ArrayLike<number>} bytes @returns {Promise<{ ok: boolean, n: number, text: string }>} */
A.fmImport = async (file, bytes) => {
  const r = F.parse(bytes);
  if (!r.voices.length && r.perfs.length) { // (performances alone: the bank page shows them with its bank)
    const b = A.fmBankOf(U.fmBank ? U.fmBank.kind : 'FM4'); b.perfs = b.perfs.concat(r.perfs); b.kept = b.kept.concat(r.kept);
    const t = r.perfs.length + (r.perfs.length === 1 ? ' performance' : ' performances') + ' read'; Host.say(t); return { ok: true, n: 0, text: t };
  }
  if (!r.voices.length) { const t = r.errors.length ? 'No voices read from ' + file + ': ' + r.errors[0] : file + ' holds no FM voices'; Host.say(t); return { ok: false, n: 0, text: t }; }
  const cat = (String(file || 'BANK').replace(/\.[a-z0-9]+$/i, '').toUpperCase().replace(/[^A-Z0-9 .\-]/g, ' ').replace(/\s+/g, ' ').trim() || 'BANK').slice(0, BANK_MAX);
  const taken = new Set((L.user.patches || []).map(u => u.name));
  for (const v of r.voices) {
    const base = (v.name || 'VOICE').toUpperCase().slice(0, BANK_MAX); let name = base;
    for (let n = 2; taken.has(name); n++) name = base.slice(0, BANK_MAX - String(n).length - 1) + ' ' + n;
    taken.add(name);
    await L.api('savePreset', 'patches', name, JSON.stringify({ name, cat, patch: A.fmPatch(v.kind, v.fm, name) }));
  }
  await L.refreshUser('patches');
  if (r.voices.length === 1) {
    const v = r.voices[0], c = C.ctx(), pt = A.patch();
    if (pt && c.tr && !c.drum) {
      let k = pt.ops.findIndex(o => o.type === v.kind); if (k < 0) k = 0;
      const o = Object.assign(O.clone(pt.ops[k]), k >= 0 && pt.ops[k].type === v.kind ? {} : Object.assign(M.opTypeDefaults(v.kind), { type: v.kind, wave: 0, unison: 1 }), { fm: v.fm.slice() });
      window.S88Doc.dispatch([O.set(PP(c).concat('ops', k), o)], { label: 'FM VOICE IN' });
    }
  } else { Object.assign(U.files, { tab: 2, kind: 'patches', cat, q: '', feel: 'ALL', sel: -1 }); Host.go('files'); }
  if (r.voices.length > 1 || r.perfs.length || r.kept.length) { // (the bank page takes the file: its first kind's voices, what came with them)
    const kind = r.voices.length ? r.voices[0].kind : 'FM4', mine = r.voices.filter(v => v.kind === kind).slice(0, 32);
    U.fmBank = { kind, name: cat, voices: Array.from({ length: 32 }, (_, i) => mine[i] ? mine[i].fm.slice() : F.INIT[kind].slice()), perfs: r.perfs, kept: r.kept }; U.fmSlot = 0;
  }
  const t = (r.voices.length === 1 ? r.voices[0].name + ' read' : r.voices.length + ' voices read into ' + cat) + (r.perfs.length ? ', ' + r.perfs.length + (r.perfs.length === 1 ? ' performance' : ' performances') : '') + (r.errors.length ? '. ' + r.errors.length + ' not: ' + r.errors[0] : '');
  Host.say(t); return { ok: true, n: r.voices.length, text: t };
};
// the voices of a kind among the user presets: those in the category of the one named as the sound in front, else all
/** @param {string} kind @param {string} name @returns {{ cat: string, list: number[][] }} */
const userBank = (kind, name) => {
  const all = (L.user.patches || []).map(u => { try { return /** @type {{ name: string, cat?: string, patch?: Patch }} */ (typeof u.json === 'string' ? JSON.parse(u.json) : u.json); } catch (e) { return null; } })
    .filter(p => !!p && !!p.patch && (p.patch.ops || []).some(o => o && o.type === kind));
  const me = all.find(p => p && p.name === name), cat = me && me.cat ? me.cat : '';
  const list = all.filter(p => !cat || (p && p.cat === cat)).slice(0, 32).map(p => { const o = /** @type {Operator} */ ((/** @type {Patch} */ (/** @type {any} */ (p).patch)).ops.find(q => q && q.type === kind)); return A.fmVoice(o); });
  return { cat: cat || 'USER', list };
};
A.fmUserBank = userBank;
const safe = (/** @type {string} */ s) => String(s || 'VOICE').trim().replace(/[^A-Za-z0-9 _\-]/g, '').replace(/\s+/g, '_') || 'VOICE';
// ======================================================================= the bank page's bank
// the one loaded (LOAD BANK), else one made from the user presets of the kind (as SAVE BANK gathers them), INIT past them
/** @param {string} kind @returns {FmBank} */
A.fmBankOf = kind => {
  if (U.fmBank && U.fmBank.kind === kind) return U.fmBank;
  const pt = A.patch(), b = userBank(kind, pt ? pt.name : '');
  U.fmBank = { kind, name: b.cat, voices: Array.from({ length: 32 }, (_, i) => b.list[i] ? b.list[i].slice() : F.INIT[kind].slice()), perfs: [], kept: [] };
  return U.fmBank;
};
// the kind the page shows: the FM operator's in front, else the bank's, else FM6
const bankKind = (/** @type {CommandCtx} */ c) => { const k = fmK(c), o = k >= 0 ? opOf(c, k) : null; return o ? o.type : U.fmBank ? U.fmBank.kind : 'FM6'; };
A.fmBankNow = (/** @type {CommandCtx} */ c) => A.fmBankOf(bankKind(c));
const slotOk = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (a.i | 0) >= 0 && (a.i | 0) < 32 && a.i === (a.i | 0);
const genSlot = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => ({ i: rnd(r, 32) });
// a voice onto a track's sound: in place of its first FM operator of the kind, else in A (made that kind)
/** @param {number} t @param {string} kind @param {number[]} fm @param {{ label: string, merge?: string }} o */
const toTrack = (t, kind, fm, o) => {
  const tr = M.song.tracks[t]; if (!tr || tr.mode === 3 || !tr.patch) return false;
  const ops = tr.patch.ops; let k = ops.findIndex(q => q && q.type === kind); const same = k >= 0; if (k < 0) k = 0;
  const op = Object.assign(O.clone(ops[k]), same ? {} : Object.assign(M.opTypeDefaults(kind), { type: kind, wave: 0, unison: 1 }), { fm: fm.slice() });
  window.S88Doc.dispatch([O.set(['tracks', t, 'patch', 'ops', k], op)], o); return true;
};
// a performance played (spec 70.3): each instrument it uses (NOTES above 0) a track with its voice. A new track while the
// song has room, then the non-drum tracks from the one selected on. NOTES 1 is MONO; the voice's TRANSPOSE moved by the
// note shift; DETUNE 2 cents a step from 7 (the operator's fine); VOL 0..99 the level 0..100; OUT I left, II right,
// I+II centre, none muted; CH its MIDI channel (16 is omni: as it was). Where an instrument's range is not the whole
// keyboard the performance is a split: the song's zones become one an instrument (range, channel), every instrument's.
// A voice past the bank's 32 (the module's preset banks, not here) plays INIT.
/** @param {Song} s @param {FmBank} b @param {number} pi @param {number} t0 @returns {{ ops: Op[], tracks: number[], zones: number }} */
A.fmPerfOps = (s, b, pi, t0) => {
  const pf = b.perfs[pi], out = /** @type {{ ops: Op[], tracks: number[], zones: number }} */ ({ ops: [], tracks: [], zones: 0 }); if (!pf || b.kind !== 'FM4') return out;
  const used = Array.from({ length: F.PERF.INST }, (_, i) => F.inst(pf.data, i)).filter(q => q.NOTES > 0); if (!used.length) return out;
  const tr = F.AT.FM4.TRPS;
  let d = s; const push = (/** @type {Op[]} */ ops) => { out.ops.push(...ops); d = O.applyAll(d, ops); };
  const free = s.tracks.map((q, i) => i).filter(i => s.tracks[i].mode !== 3), fill = free.filter(i => i >= t0).concat(free.filter(i => i < t0));
  const max = A.maxTracks(); let fi = 0;
  for (const q of used) {
    const n = !q['VOICE HI'] && q.VOICE < 32 ? q.VOICE : -1, fm = (n >= 0 ? b.voices[n] : F.INIT.FM4).slice();
    fm[tr] = Math.max(0, Math.min(48, (fm[tr] | 0) + q.SHIFT - 24));
    const name = (F.name('FM4', fm) || 'VOICE').slice(0, 10), patch = A.fmPatch('FM4', fm, name); patch.ops[0].fine = (q.DETUNE - 7) * 2;
    const set = { mode: q.NOTES === 1 ? 1 : 0, level: Math.round(q.VOL * 100 / 99), pan: [0, -100, 100, 0][q.OUT & 3], mute: q.OUT ? 0 : 1 };
    let t;
    if (d.tracks.length < max) { t = d.tracks.length; push(E.addTrack(d, Object.assign({ name, patch }, set))); }
    else { while (fi < fill.length && out.tracks.includes(fill[fi])) fi++; if (fi >= fill.length) break; t = fill[fi++];
      push([O.set(['tracks', t, 'patch'], patch), O.set(['tracks', t, 'name'], name)].concat(Object.keys(set).map(k => O.set(['tracks', t, k], /** @type {any} */ (set)[k])))); }
    if (q.CH < 16) push([O.set(['tracks', t, 'midiCh'], q.CH + 1)]);
    out.tracks.push(t);
  }
  const ins = used.slice(0, out.tracks.length);
  if (ins.some(q => q.LOW > 0 || q.HIGH < 127)) {
    const zs = ins.map((q, j) => ({ t: out.tracks[j], lo: Math.min(q.LOW, q.HIGH), hi: Math.max(q.LOW, q.HIGH), ch: q.CH < 16 ? q.CH + 1 : 0 })).slice(0, 8);
    push([O.set(['zones'], zs)]); out.zones = zs.length;
  }
  return out;
};
/** @type {ReturnType<typeof setTimeout> | null} */
let hearOff = null;

// MIDI in: a voice or a bank, read while LISTEN is on
M.onMidiSysex = b => { if (!U.fmListen || !F.looks(b)) return; A.fmImport('MIDI IN', b).then(r => { if (r.ok) U.fmListen = false; }); };

// ======================================================================= commands
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} */
const needFm = c => fmK(c) >= 0 ? null : ['op.kind', { k: U.op | 0, type: 'FM6' }];
const kOk = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => isFm(opOf(c, a.k | 0));
const genK = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const k = fmK(c); return { k: k >= 0 ? k : rnd(r, 4) }; };
C.defs('fm', [
  { id: 'fm.value', args: { k: 'int', i: 'int' }, label: (c, a) => { const o = opOf(c, a.k | 0); return o && isFm(o) ? A.fmLabel(o.type, a.i | 0) : 'AN FM NUMBER'; }, noIcon: 'a field',
    when: (c, a) => { const o = opOf(c, a.k | 0); return !!o && isFm(o) && a.i >= 0 && a.i < F.LEN[o.type]; }, needs: needFm,
    tip: (c, a) => { const o = opOf(c, a.k | 0); if (!o || !isFm(o)) return 'A number of an FM voice'; const q = param(o.type, a.i | 0); return (q.op ? 'Operator ' + q.op + ': ' : '') + q.p[1]; },
    value: { path: (c, a) => PP(c).concat('ops', a.k, 'fm', a.i), min: () => 0, max: (c, a) => { const o = opOf(c, a.k | 0); return o && isFm(o) ? F.MAX[o.type][a.i | 0] : 127; },
      def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const o = opOf(c, a.k | 0); return o && isFm(o) ? F.INIT[o.type][a.i | 0] : 0; } },
    gen: (c, r) => { const k = fmK(c); if (k < 0) return null; const o = /** @type {Operator} */ (opOf(c, k)); // (any but the name's, and FM4's kept pitch envelope)
      let i = rnd(r, o.type === 'FM6' ? 145 : 100); if (o.type === 'FM4' && i >= 77) i += 16; return { k, i, value: rnd(r, F.MAX[o.type][i] + 1) }; } },
  { id: 'fm.wide', args: { k: 'int' }, label: (c, a) => A.fmWideOp() === (a.k | 0) ? 'NARROW' : 'EDIT', icon: (c, a) => 'T_' + ((opOf(c, a.k | 0) || {}).type || 'FM6'), when: kOk, needs: needFm, on: (c, a) => A.fmWideOp() === (a.k | 0),
    tip: (c, a) => A.fmWideOp() === (a.k | 0) ? 'Back to four operators side by side' : 'Edit the voice across the whole width: its operators, envelopes and algorithm', gen: genK,
    run: (c, a) => { U.fmWide = A.fmWideOp() === (a.k | 0) ? -1 : a.k | 0; U.fmWideT = U.track; U.op = a.k | 0; if (U.page !== 'sound') Host.go('sound'); } },
  { id: 'fm.op', args: { k: 'int', op: 'int' }, label: (c, a) => 'OP ' + a.op, noIcon: 'its number', when: (c, a) => { const o = opOf(c, a.k | 0); return !!o && isFm(o) && a.op >= 1 && a.op <= (o.type === 'FM6' ? 6 : 4); }, needs: needFm,
    on: (c, a) => (U.fmOp || 1) === a.op, tip: (c, a) => 'Show operator ' + a.op, gen: (c, r) => { const k = fmK(c); return k < 0 ? null : { k, op: 1 + rnd(r, 4) }; }, run: (c, a) => { U.fmOp = a.op; } },
  { id: 'fm.view', args: { v: 'int' }, label: 'FM VIEW', short: (c, a) => ['ENVELOPE', 'KEYS', 'BANK'][a.v] || 'ENVELOPE', noIcon: 'its label', on: (c, a) => (U.fmView || 0) === a.v, when: (c, a) => a.v === 0 || a.v === 1 || a.v === 2,
    tip: (c, a) => ['Each operator\'s envelope, level and pitch', 'Each operator\'s keyboard scaling and velocity', 'The bank of 32: hear, send, reorder, rename, save'][a.v] || '', gen: (c, r) => ({ v: rnd(r, 3) }), run: (c, a) => { U.fmView = a.v; } },
  { id: 'fm.name', args: { k: 'int' }, label: 'VOICE NAME', noIcon: 'text', when: kOk, needs: needFm, tip: 'Name the voice: ten characters, as the file holds it',
    prompt: { title: 'THE VOICE\'S NAME', text: 'Ten characters:', value: c => { const k = fmK(c), o = k >= 0 ? opOf(c, k) : null; return o ? F.name(o.type, A.fmVoice(o)) : ''; }, max: 10, upper: true },
    gen: (c, r) => { const k = fmK(c); return k < 0 ? null : { k, value: 'VOICE ' + rnd(r, 99) }; },
    run: (c, a) => { const o = /** @type {Operator} */ (opOf(c, a.k | 0)), fm = F.setName(o.type, A.fmVoice(o), String(a.value || '')); return [O.set(PP(c).concat('ops', a.k, 'fm'), fm)]; } },
  { id: 'fm.export', args: { k: 'int' }, label: 'SAVE VOICE', short: 'SAVE', icon: 'save', when: kOk, needs: needFm, tip: 'Save the voice as a file (.syx) the original reads', gen: genK,
    run: (c, a) => { const o = /** @type {Operator} */ (opOf(c, a.k | 0)), fm = A.fmVoice(o), name = F.name(o.type, fm);
      if (!Host.download(safe(name) + '.syx', F.single(o.type, fm), 'application/octet-stream')) Host.say('The file could not be saved here'); else Host.say('Saved ' + name); } },
  { id: 'fm.exportBank', args: { k: 'int' }, label: 'SAVE BANK', short: 'BANK', icon: 'save', when: kOk, needs: needFm,
    tip: 'Save a bank of 32 (.syx): the user presets of this kind in this sound\'s category', gen: genK,
    run: (c, a) => { const o = /** @type {Operator} */ (opOf(c, a.k | 0)), pt = /** @type {Patch} */ (A.patch()), b = userBank(o.type, pt.name);
      const list = b.list.length ? b.list : [A.fmVoice(o)];
      if (!Host.download(safe(b.cat) + '.syx', F.bank(o.type, list), 'application/octet-stream')) Host.say('The file could not be saved here'); else Host.say('Saved a bank of ' + list.length + (list.length < 32 ? ', the rest INIT' : '')); } },
  { id: 'fm.import', args: {}, label: 'LOAD BANK', short: 'LOAD', icon: 'folder', tip: 'Read a six- or four-operator bank or voice (.syx) into your presets', gen: () => ({}),
    run: () => Host.pickFile(['syx']).then(f => { if (f) return A.fmImport(f.name, f.bytes).then(() => null); return null; }) },
  { id: 'fm.send', args: { k: 'int' }, label: 'SEND VOICE', short: 'SEND', icon: 'play', when: kOk, needs: needFm, tip: 'Send the voice out over MIDI, to a synth that reads it', gen: genK,
    run: (c, a) => { const o = /** @type {Operator} */ (opOf(c, a.k | 0)), b = F.single(o.type, A.fmVoice(o));
      return M.enableMidi().then(() => { const n = M.midiSysex(b, 0); Host.say(n ? 'Sent to ' + n + (n === 1 ? ' output' : ' outputs') : 'No MIDI output to send to'); return null; }); } },
  // ---- the bank page: 32 slots, the slot picked (U.fmSlot); a slot heard, sent, moved, named, stored; the bank saved
  { id: 'fm.slot', args: { i: 'int' }, label: (c, a) => { const b = A.fmBankNow(c), v = b.voices[a.i | 0]; return String((a.i | 0) + 1).padStart(2, '0') + ' ' + (v ? F.name(b.kind, v) : ''); }, noIcon: 'its name',
    when: slotOk, on: (c, a) => (U.fmSlot | 0) === a.i, tip: 'Pick this slot of the bank', gen: genSlot, run: (c, a) => { U.fmSlot = a.i | 0; } },
  { id: 'fm.slotHear', args: { i: 'int' }, label: 'HEAR', icon: 'speaker', when: (c, a) => slotOk(c, a) && !c.drum, whyNot: 'A drum track has no sound to hear it on',
    tip: 'Put the slot\'s voice on the sound and play a note', gen: genSlot,
    run: (c, a) => { const b = A.fmBankNow(c), n = Math.max(24, Math.min(96, 60 + (U.oct | 0) * 12)); U.fmSlot = a.i | 0;
      if (!toTrack(c.t, b.kind, b.voices[a.i | 0], { label: 'FM HEAR', merge: 'fm.hear' })) return;
      if (M.start) M.start(); if (hearOff) { clearTimeout(hearOff); if (M.noteOff) M.noteOff(c.t, n); }
      if (M.noteOn) M.noteOn(c.t, n, 100); hearOff = setTimeout(() => { hearOff = null; if (M.noteOff) M.noteOff(c.t, n); }, 700); } },
  { id: 'fm.slotSend', args: { i: 'int', t: 'int?' }, label: 'SEND', icon: 'right', when: (c, a) => { const tr = c.s.tracks[a.t != null ? a.t : c.t]; return slotOk(c, a) && !!tr && tr.mode !== 3; },
    whyNot: 'Pick a track that is not a drum track', tip: (c, a) => 'Put the slot\'s voice on ' + ((c.s.tracks[a.t != null ? a.t : c.t] || { name: 'the track' }).name || 'the track'),
    gen: (c, r) => ({ i: rnd(r, 32), t: rnd(r, c.s.tracks.length) }),
    run: (c, a) => { const b = A.fmBankNow(c), t = a.t != null ? a.t : c.t, v = b.voices[a.i | 0]; if (toTrack(t, b.kind, v, { label: 'FM SEND' })) Host.say(F.name(b.kind, v) + ' to ' + (c.s.tracks[t].name || 'the track')); } },
  { id: 'fm.slotMove', args: { i: 'int', d: 'int' }, label: (c, a) => a.d < 0 ? 'UP' : 'DOWN', icon: (c, a) => a.d < 0 ? 'up' : 'down', when: (c, a) => slotOk(c, a) && (a.d === -1 || a.d === 1) && (a.i | 0) + a.d >= 0 && (a.i | 0) + a.d < 32,
    whyNot: 'The slot is at the end of the bank', tip: (c, a) => a.d < 0 ? 'Move the slot up the bank' : 'Move the slot down the bank', gen: (c, r) => ({ i: 1 + rnd(r, 30), d: r() < 0.5 ? -1 : 1 }),
    run: (c, a) => { const b = A.fmBankNow(c), i = a.i | 0, j = i + a.d, v = b.voices; [v[i], v[j]] = [v[j], v[i]]; U.fmSlot = j; } },
  { id: 'fm.slotName', args: { i: 'int' }, label: 'NAME', icon: 'rename', when: slotOk, tip: 'Rename the slot\'s voice: ten characters',
    prompt: { title: 'THE VOICE\'S NAME', text: 'Ten characters:', value: (c, a) => { const b = A.fmBankNow(c); return F.name(b.kind, b.voices[a.i | 0] || []); }, max: 10, upper: true },
    gen: (c, r) => ({ i: rnd(r, 32), value: 'SLOT ' + rnd(r, 99) }), run: (c, a) => { const b = A.fmBankNow(c); F.setName(b.kind, b.voices[a.i | 0], String(a.value || '')); } },
  { id: 'fm.slotStore', args: { i: 'int' }, label: 'STORE', icon: 'save', when: (c, a) => { const k = fmK(c), o = k >= 0 ? opOf(c, k) : null; return slotOk(c, a) && !!o && o.type === A.fmBankNow(c).kind; },
    whyNot: 'The sound has no FM operator of the bank\'s kind', needs: needFm, tip: 'Store the sound\'s FM voice in the slot', gen: genSlot,
    run: (c, a) => { const b = A.fmBankNow(c), v = A.fmVoice(/** @type {Operator} */ (opOf(c, fmK(c)))); b.voices[a.i | 0] = v.slice(); Host.say(F.name(b.kind, v) + ' in slot ' + ((a.i | 0) + 1)); } },
  { id: 'fm.perfSend', args: { p: 'int' }, label: 'SEND', icon: 'right', when: (c, a) => { const b = A.fmBankNow(c); return b.kind === 'FM4' && !!b.perfs[a.p | 0] && a.p === (a.p | 0); },
    whyNot: 'No such performance in a four-operator bank', tip: 'Make tracks of the performance: each instrument its voice, keys, level and pan',
    gen: (c, r) => { const b = A.fmBankNow(c); return b.perfs.length ? { p: rnd(r, b.perfs.length) } : null; },
    run: (c, a) => { const b = A.fmBankNow(c), pf = b.perfs[a.p | 0], r = A.fmPerfOps(c.s, b, a.p | 0, c.t);
      if (!r.tracks.length) { Host.say('The performance plays no instrument here'); return; }
      if (window.S88Doc.dispatch(r.ops, { label: 'PERFORMANCE' })) Host.say((pf.name || 'PERFORMANCE') + ': ' + r.tracks.length + (r.tracks.length === 1 ? ' track' : ' tracks') + (r.zones ? ', ' + r.zones + ' zones' : '')); } },
  { id: 'fm.bankSave', args: {}, label: 'SAVE BANK', short: 'SAVE', icon: 'save', tip: 'Save the bank of 32 as a file (.syx), its performances with it', gen: () => ({}),
    run: c => { const b = A.fmBankNow(c);
      if (!Host.download(safe(b.name) + '.syx', F.bankFile(b.kind, b.voices, b), 'application/octet-stream')) Host.say('The file could not be saved here'); else Host.say('Saved ' + b.name); } },
  { id: 'fm.listen', args: {}, label: 'LISTEN', icon: 'rec', on: () => !!U.fmListen, tip: () => U.fmListen ? 'Stop waiting for a voice over MIDI' : 'Wait for a voice or a bank sent over MIDI, and read it in', gen: () => ({}),
    run: () => { U.fmListen = !U.fmListen; if (U.fmListen) { M.enableMidi(); Host.say('Waiting for a voice over MIDI'); } } },
]);
})();
