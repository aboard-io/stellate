(() => {
'use strict';
// The room surfaces, each a lesson that shows one thing at a time (rooms.js runs the lesson; the words are ui/spl/libraries/room.spl). Each keeps its music going (the band's
// song, the chords round, your form) and says how far a step has got (score):
//   mix     a band's song playing, one fader (or pan, or reverb send) at a time: drums first, the bass under them,
//           the lead on top, the keys behind and to one side, space on the lead
//   chords  four chords in a key, from big numeral buttons (I ii iii IV V vi vii°): a tap puts the next chord in,
//           PLAY loops them. Each step a progression to find, the last one yours
//   form    the band's sections as big blocks (INTRO VERSE CHORUS BRIDGE SOLO OUTRO): a tap puts one at the end of
//           the song, PLAY plays the song in that order. The song grows a step at a time until it is whole
const A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88;
const wait = (/** @type {number} */ ms) => A.roomWait(ms);
const noteOn = (/** @type {number} */ t, /** @type {number} */ n, v = 100) => { try { if (M.start) M.start(); M.noteOn(t, n, v); } catch (e) { /* no engine */ } };
const noteOff = (/** @type {number} */ t, /** @type {number} */ n) => { try { M.noteOff(t, n); } catch (e) { /* no engine */ } };
const step = () => /** @type {any} */ (A.roomStep());

// ---- MIX
/** the send that is a reverb (a plate, a hall, a room, a spring), else the last */
const spaceSend = () => { const fx = /** @type {{ type: string }[]} */ (M.song.fx || []); const i = fx.findIndex(f => /PLATE|HALL|ROOM|SPRING|VERB/.test(String(f.type))); return i >= 0 ? i : Math.max(0, fx.length - 1); };
const lv = (/** @type {number} */ t) => +((M.song.tracks[t] || {}).level || 0);
const pan = (/** @type {number} */ t) => +((M.song.tracks[t] || {}).pan || 0);
const send = (/** @type {number} */ t) => +(((M.song.tracks[t] || {}).sends || [])[spaceSend()] || 0);
/** the control a mix step names, read and set: level 0..100, pan -100..100, the reverb send 0..100 */
A.roomMixControl = () => {
  const st = step(); if (!st || st.track == null) return null;
  const t = st.track | 0, what = String(st.control || 'level');
  const get = () => what === 'pan' ? pan(t) : what === 'send' ? send(t) : lv(t);
  const set = (/** @type {number} */ v) => {
    const value = Math.round(Math.max(what === 'pan' ? -100 : 0, Math.min(100, v)));
    if (what === 'pan') return A.roomExec('track.pan', { t, value });
    if (what === 'send') return A.roomExec('track.send', { t, k: spaceSend(), value });
    return A.roomExec('track.level', { t, value });
  };
  return { t, what, get, set, min: what === 'pan' ? -100 : 0, max: 100, levels: [0, 1, 2, 3].map(lv), pans: [0, 1, 2, 3].map(pan), names: [0, 1, 2, 3].map(i => String(A.band.ROLES[i])) }; // (by role: the lesson says drums, bass, keys, lead)
};
A.roomKinds.mix = {
  // The band's own balance is moved off its faders into each part's trim, so that it stands where the lesson's faders do
  // (balance): "as loud as the drums" is then so to the ear as well as to the eye. The parts the lesson has no fader for are silent.
  async open(room) {
    const song = JSON.parse(JSON.stringify(await A.bandMake(String(room.sound || 'HOUSE'), 1))), at = /** @type {number[]} */ (room.balance || []);
    song.tracks.forEach((/** @type {any} */ t, /** @type {number} */ i) => {
      if (i > 3) t.level = 0;
      else if (at[i] && t.level > 0 && t.patch) t.patch.gain = Math.max(-24, Math.min(24, (t.patch.gain || 0) + 20 * Math.log10(t.level / at[i])));
    });
    A.setSong(JSON.stringify(song), null, { label: S88L10n.t('ui-room-surfaces-the-mix-label') }); U.room.track = 0;
  },
  met(c) {
    if (c.level) { const [t, lo, hi] = c.level; return lv(t) >= lo && lv(t) <= hi; }
    if (c.under) { const [t, ref, lo, hi] = c.under, d = lv(ref) - lv(t); return lv(t) > 0 && d >= lo && d <= hi; }
    if (c.panned) { const [t, amount] = c.panned; return Math.abs(pan(t)) >= amount; }
    if (c.spaced) { const [t, lo, hi] = c.spaced; return send(t) >= lo && send(t) <= hi; }
    return undefined;
  },
  score(c) { // (where the step's control stands, and the span it must reach)
    const name = (/** @type {number} */ t) => String(A.band.ROLES[t] || 'TRACK ' + (t + 1)), ok = !!this.met?.(c), m = A.roomMeter, w = (/** @type {number} */ a, /** @type {number} */ b) => Math.round(Math.max(0, a)) + ' TO ' + Math.round(Math.min(100, b));
    if (c.level) { const [t, lo, hi] = c.level; return m(name(t) + ' ' + Math.round(lv(t)) + ' · WANT ' + w(lo, hi), lv(t) / 100, lo / 100, hi / 100, ok); }
    if (c.under) { const [t, ref, lo, hi] = c.under, a = lv(ref) - hi, b = lv(ref) - lo; return m(name(t) + ' ' + Math.round(lv(t)) + ' · WANT ' + w(a, b), lv(t) / 100, Math.max(0.01, a / 100), b / 100, ok); }
    if (c.panned) { const [t, amount] = c.panned; return m(name(t) + ' PAN ' + Math.abs(Math.round(pan(t))) + ' · WANT ' + amount + ' OR MORE', Math.abs(pan(t)) / 100, amount / 100, 1, ok); }
    if (c.spaced) { const [t, lo, hi] = c.spaced; return m(name(t) + ' REVERB ' + Math.round(send(t)) + ' · WANT ' + w(lo, hi), send(t) / 100, lo / 100, hi / 100, ok); }
    return undefined;
  },
  async act(x) {
    if (x.do === 'level') { A.roomExec('track.level', { t: x.t | 0, value: +x.value || 0 }); return true; }
    if (x.do === 'pan') { A.roomExec('track.pan', { t: x.t | 0, value: +x.value || 0 }); return true; }
    if (x.do === 'space') { A.roomExec('track.send', { t: x.t | 0, k: spaceSend(), value: +x.value || 0 }); return true; }
    if (x.do === 'glide') { // (the control moved slowly to a value, heard as it goes)
      const st = step(), k = A.roomMixControl(); if (!k) return true;
      if (!A.playing()) A.roomExec('room.play');
      const from = k.get(), to = +x.value || 0;
      for (let i = 1; i <= 12; ++i) { k.set(from + (to - from) * i / 12); await wait(160); }
      U.room.said = st && st.said ? String(st.said) : U.room.said; return true;
    }
    return false;
  },
};

// ---- CHORDS: four slots, a numeral each (or none); a key's chords built from its major scale
const MAJOR = [0, 2, 4, 5, 7, 9, 11], NUMS = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const ch = { slots: [-1, -1, -1, -1], at: -1, busy: false, k: -1, turn: 0 };
const triad = (/** @type {number} */ d) => [0, 2, 4].map(j => MAJOR[(d + j) % 7] + (d + j >= 7 ? 12 : 0) + MAJOR[0]);
const keyRoot = () => 48 + ((M.song.key | 0) % 12);
const chordName = (/** @type {number} */ d) => { const key = (M.song.key | 0) % 12, r = (key + MAJOR[d]) % 12; return ([5, 10, 3, 8, 1].includes(key) ? FLATS : SHARPS)[r] + // (a flat key spells in flats)
    (d === 6 ? '°' : [1, 2, 5].includes(d) ? 'm' : ''); };
/** a chord sounded: its triad on the keys, its root low on the bass @param {number} d @param {number} ms */
const sound = async (d, ms) => {
  const r = keyRoot(), tones = triad(d).map(x => r + 12 + x), bass = r - 12 + MAJOR[d];
  for (const n of tones) noteOn(2, n, 96);
  noteOn(1, bass, 100);
  try { await wait(ms); }
  finally {
    for (const n of tones) noteOff(2, n);
    noteOff(1, bass);
  }
};
/** the four places played, a chord a beat, TIMES round (the room's loop: until stopped). The places are read as they
 * come, so a chord tapped in is heard the next time round @param {number} times */
const playChords = async (times = 2) => {
  if (ch.busy) return;
  const turn = ++ch.turn, mine = () => ch.busy && ch.turn === turn; // (one let go may still be in its last chord as the next begins)
  ch.busy = true;
  try {
    for (let k = 0; k < times * 4; ++k) {
      ch.at = k % 4;
      const d = ch.slots[ch.at];
      if (d >= 0) await sound(d, 900); else await wait(900);
      if (!mine()) return;
    }
  } finally {
    if (ch.turn === turn) { ch.busy = false; ch.at = -1; }
  }
};
/** your own chords, until you stop them. (Shown something meanwhile, the round
 * is let go at its next chord, and the lesson starts it again) */
const loopChords = () => playChords(Infinity).catch(e => {
  if (typeof e !== 'symbol') throw e;
});
const freshChords = () => { if (ch.k !== U.room.step) Object.assign(ch, { slots: [-1, -1, -1, -1], k: U.room.step }); };
/** the chords on the table: the slots, the numerals to tap and their names in this key */
A.roomChords = () => { freshChords(); return { slots: ch.slots.slice(), at: ch.at, busy: ch.busy, nums: NUMS, names: NUMS.map((_, d) => chordName(d)) }; };
const numIndex = (/** @type {string} */ n) => NUMS.indexOf(n);
A.roomKinds.chords = {
  async open(room) { A.setSong(JSON.stringify(await A.bandMake(String(room.sound || 'SONGWRITER'), 1)), null, { label: S88L10n.t('ui-room-surfaces-chords-label') }); U.room.track = 2; },
  step() { Object.assign(ch, { slots: [-1, -1, -1, -1], k: U.room.step }); },
  keep() { const { slots, k } = A.roomCopy(ch); return () => { ch.busy = false; Object.assign(ch, { slots, k }); }; },
  stop() { ch.busy = false; },
  loop() { if (!ch.busy) loopChords(); }, // (round and round: the places as they are)
  close() { ch.busy = false; },
  met(c) {
    if (!c.chords) return undefined;
    freshChords();
    const want = /** @type {string[]} */ (c.chords);
    if (!want.every((w, i) => w ? ch.slots[i] === numIndex(w) : ch.slots[i] >= 0)) return false;
    return !c.ends || !c.ends.length || /** @type {string[]} */ (c.ends).includes(NUMS[ch.slots[3]]); // (no endings named: any)
  },
  score(c) {
    if (!c.chords) return undefined;
    freshChords();
    const want = /** @type {string[]} */ (c.chords), right = want.filter((w, i) => w ? ch.slots[i] === numIndex(w) : ch.slots[i] >= 0).length;
    return A.roomCount(right, want.length, 'CHORDS');
  },
  async act(x) {
    if (x.do !== 'progression') return false;
    const want = /** @type {string[]} */ (x.chords || []).map(numIndex), mine = ch.slots.slice(); ch.busy = false; await wait(950); // (the loop let go)
    ch.slots = want.slice(); ch.k = U.room.step;
    U.room.said = S88L10n.t('ui-room-surfaces-value-listen-said', { value: String((x.chords || []).join(' · ')) });
    await playChords(1); ch.slots = mine; return true; // (then yours back, and the loop goes on)
  },
};
/** a numeral tapped: into the first empty slot, heard @param {number} d */
const putChord = async d => {
  freshChords(); if (U.room.phase === 'goal') C.exec('room.try');
  let i = ch.slots.indexOf(-1); if (i < 0) { ch.slots = [...ch.slots.slice(1), -1]; i = 3; } // (full: the oldest out, the rest along)
  ch.slots[i] = d; U.room.touches++; A.roomTick();
  if (!ch.busy) await sound(d, 600); // (going round, it is heard in its place)
};

// ---- FORM: the band's sections as blocks; your song an order of them
let base = /** @type {any} */ (null), order = /** @type {string[]} */ ([]), playingAt = -1;
const groupOf = (/** @type {unknown} */ n) => String(n || '').replace(/\/\d+$/, '').trim();
const kindOf = (/** @type {unknown} */ n) => groupOf(n).replace(/\s+\d+$/, '') || 'SECTION';
/** a genre may name its sections after its own story: here each goes by what it does, as the lesson says it */
const byRole = (/** @type {any} */ song) => {
  const form = song.band.form, named = new Map(), count = /** @type {Record<string, number>} */ ({});
  let bar = 0;
  for (const x of song.sections) {
    const sc = song.scenes.find((/** @type {any} */ q) => q.id === x.scene);
    const at = form.find((/** @type {any} */ f) => bar >= f.start && bar < f.start + f.bars);
    bar += x.bars;
    if (!sc || !at || named.has(sc.id)) continue;
    const [name, part] = String(sc.name).split(/(?=\/\d+$)/), key = at.role + '|' + name;
    if (![...named.values()].includes(key)) count[at.role] = (count[at.role] || 0) + 1;
    named.set(sc.id, key);
    sc.name = at.role + (count[at.role] > 1 ? ' ' + count[at.role] : '') + (part || '');
  }
  return song;
};
/** the blocks: each kind of section the band's song has, in its first order */
const blocks = () => { const out = /** @type {string[]} */ ([]); for (const sc of (base ? base.scenes : [])) { const k = kindOf(sc.name); if (!out.includes(k)) out.push(k); } return out; };
/** the band's song in your order: each block the scenes of its kind's first group, with their bars */
const songOf = (/** @type {string[]} */ ks) => {
  const s = JSON.parse(JSON.stringify(base)), first = /** @type {Record<string, string>} */ ({});
  for (const sc of s.scenes) { const k = kindOf(sc.name); if (!(k in first)) first[k] = groupOf(sc.name); }
  const bars = (/** @type {string} */ id) => ((s.sections.find((/** @type {any} */ x) => x.scene === id) || { bars: 4 }).bars);
  s.sections = []; for (const k of ks) for (const sc of s.scenes.filter((/** @type {any} */ x) => groupOf(x.name) === first[k])) s.sections.push({ scene: sc.id, bars: bars(sc.id) });
  return s;
};
/** the first rule your song does not keep yet, in words */
const ruleWords = (/** @type {any} */ r) => r.first ? 'START WITH THE ' + r.first : r.prefix ? 'BEGIN ' + r.prefix.join(' · ') : r.twice ? 'THE ' + r.twice + ' TWICE'
  : r.before ? 'A ' + r.before[0] + ', THEN A ' + r.before[1] : r.last ? 'END WITH THE ' + r.last : r.min ? r.min + ' SECTIONS OR MORE' : '';
A.roomBlocks = () => {
  const st = step(), rules = /** @type {any[]} */ ((st && st.check && st.check.form) || []), miss = rules.find(r => !ruleMet(r, order));
  return { blocks: blocks(), order: order.slice(), at: playingAt, missing: miss ? ruleWords(miss) : '' };
};
const ruleMet = (/** @type {any} */ r, /** @type {string[]} */ o) => {
  if (r.first && o[0] !== r.first) return false;
  if (r.prefix && !r.prefix.every((/** @type {string} */ k, /** @type {number} */ i) => o[i] === k)) return false;
  if (r.twice && o.filter(k => k === r.twice).length < 2) return false;
  if (r.before) { const [a, b] = r.before, i = o.indexOf(a); if (i < 0 || o.indexOf(b, i + 1) < 0) return false; }
  if (r.last && o[o.length - 1] !== r.last) return false;
  if (r.min && o.length < r.min) return false;
  return true;
};
A.roomKinds.form = {
  async open(room) { base = byRole(await A.bandMake(String(room.sound || 'RETRO-SOUL'), 1)); order = []; A.setSong(JSON.stringify(base), null, { label: S88L10n.t('ui-room-surfaces-the-form-label') }); },
  keep() { const mine = order.slice(); return () => { order = mine; }; },
  met(c) { return c.form ? /** @type {any[]} */ (c.form).every(r => ruleMet(r, order)) : undefined; },
  score(c) { return !c.form ? undefined : c.form.length > 1 ? A.roomCount(/** @type {any[]} */ (c.form).filter(r => ruleMet(r, order)).length, c.form.length, 'RULES KEPT') : null; }, // (one rule: STILL TO DO says it)
  loop() { if (order.length && !A.playing()) playForm(); }, // (your song, in your order, round)
  async act(x) {
    if (x.do !== 'arrange') return false;
    const mine = order; order = /** @type {string[]} */ (x.order || []).slice(); U.room.said = order.join(' · ');
    await wait(+(x.ms || 3500)); order = mine; return true;
  },
};
/** a block tapped: onto the end of your song; a placed block tapped: out @param {string} k */
const putBlock = k => { if (U.room.phase === 'goal') C.exec('room.try'); if (order.length < 12) order.push(k); U.room.touches++; A.roomTick(); again(); };
const takeBlock = (/** @type {number} */ i) => { order.splice(i, 1); U.room.touches++; A.roomTick(); again(); };
/** the song changed while it plays: heard again from the top, in the new order */
const again = () => { if (A.playing() && !U.room.paused && !U.room.busy) { U.room.busy++; try { playForm(); } finally { U.room.busy--; } } };
const playForm = async () => {
  if (!order.length) return;
  A.setSong(JSON.stringify(songOf(order)), null, { label: S88L10n.t('ui-room-surfaces-your-form-label') });
  C.exec('section.launch', { k: 0 });
};

// ---- CUBES: one cube at a time (docs/CUBE.md), drawn big in the view that shows best what the step is about. A band's
// song plays; the keys (track 2) play a cube oscillator on GLASS (a script of the cube library makes it), the drums
// (track 0) a row the rhythm cube rewrites, the song's chords a path through the harmony cube, the keys' LFO 1 a point in
// its cube of shapes, bending their filter. A step names its cube ("wave", "lfo", "harmony", "rhythm", "chip") and its
// view; everything it asks is done with the cube's own commands
const KEYS = 2, DRUMS = 0, HAT = 3;
const CH = window.S88Chords;
/** what a step's cube is on, and how far a check has come */
const cb = { base: [0, 0, 0], lo: 0, hi: 0, lfo: 0 };
const cubeOf = (/** @type {any} */ st) => String((st && st.cube) || 'wave');
/** the keys' first operator: the cube oscillator the wave steps move @returns {Operator | null} */
const keysOp = () => { const tr = M.song.tracks[KEYS], pt = tr && /** @type {Patch | undefined} */ (tr.patch); return pt && pt.ops && pt.ops[0] && pt.ops[0].type === 'TABLE' ? pt.ops[0] : null; };
const keysPatch = () => { const tr = M.song.tracks[KEYS]; return tr ? /** @type {Patch} */ (tr.patch) : null; };
const ptOf = () => { const o = keysOp(); return o ? [o.pos | 0, o.posY | 0, o.posZ | 0] : [0, 0, 0]; };
/** the keys' LFO 1, the LFO step's: where it stands in its cube of shapes (0..127) */
const lfoOf = () => { const pt = keysPatch(), L = pt && pt.lfo ? pt.lfo[0] : null; return L || null; };
const lfoAt = () => { const L = lfoOf(); if (!L) return 0; const pl = M.lfoPlace(L.shape | 0); return (L.shape | 0) === 13 ? +L.pos || 0 : pl >= 0 ? M.lfoPlacePos(pl) : 0; };
/** the drum row the rhythm step sweeps: its hits, now */
const rowNow = () => (U.track === DRUMS ? A.rhythmRow(C.ctx()).hits.length : 0);
/** the song's first progression as a walk: each chord one move (P L R, a fifth) from the one before */
const walkLen = () => {
  const pr = (M.song.progs || [])[0]; if (!pr || !pr.chords.length) return 0;
  const path = CH.pathOf(pr.chords, M.song), same = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a.every((v, i) => v === b[i]);
  let n = 1; for (let i = 1; i < path.length; ++i) if (CH.MOVES.some(mv => same(CH.move(path[i - 1], mv).at, path[i].at))) n++; else n = 1; // (the walk at the end: the chords since the last that was not a move)
  return n;
};
/** the chip's cube registers as ticks: the macro of each axis, its values (a shorter one holds its last) */
const chipTicks = () => { const pt = keysPatch(), ch = pt && /** @type {any} */ (pt).chip; if (!ch) return null;
  const ms = ['cube', 'cubeY', 'cubeZ'].map(k => (ch[k] && Array.isArray(ch[k].v) ? ch[k].v : []));
  return { ms, n: Math.max(0, ...ms.map(v => v.length)), loop: ch.cube ? ch.cube.loop : -1 }; };
/** the step's track, selected: the drums for the rhythm cube, else the keys */
const cubeTrack = () => { const k = cubeOf(step()), t = k === 'rhythm' ? DRUMS : KEYS; U.room.track = t; if (U.track !== t && A.selectTrack) A.selectTrack(t); if (k === 'rhythm') U.pad = HAT; U.op = 0; };
/** the step's view, set on its cube (not a command: the step chose it, you did not) */
A.roomCubeId = () => ({ wave: 'op0.cube', lfo: 'rm.lfo', harmony: 'rm.harm', rhythm: 'pat.rc', chip: 'rm.chip' })[cubeOf(step())] || 'op0.cube';
const cubeView = () => { const st = step(); if (st && st.view) U.cubeView[A.roomCubeId()] = Object.assign({}, U.cubeView[A.roomCubeId()], { v: String(st.view) }); };
const cubeBegin = () => { cubeTrack(); cb.base = ptOf(); cb.lo = cb.hi = rowNow(); cb.lfo = lfoAt(); };
/** what the cube step is about, for the drawing */
A.roomCube = () => {
  const st = step(); if (!st || st.cube == null) return null;
  const op = keysOp(), c = chipTicks();
  return { kind: cubeOf(st), view: String(st.view || ''), id: A.roomCubeId(), op, chip: c, hits: rowNow(), moved: Math.round(ptOf().reduce((s, v, i) => s + Math.abs(v - cb.base[i]), 0)),
    walk: walkLen(), swept: cb.hi - cb.lo, lfo: lfoOf(), bent: Math.round(Math.abs(lfoAt() - cb.lfo)) };
};
/** the keys' LFO 1 made to be heard: a shape that is a place, a slow quarter-note sync, a route to the filter's cutoff */
const lfoReady = () => {
  const L = lfoOf();
  if (!L) return;
  const sync = { k: 0, value: 9 };
  const route = { src: 'LFO 1', dst: 'CUTOFF', amt: 45 };
  if (!C.can('lfo.pos', { k: 0 })) A.roomExec('lfo.shape', { k: 0, value: 0 });
  if (C.can('lfo.sync', sync) && (L.div | 0) === 0) A.roomExec('lfo.sync', sync);
  if (C.can('mod.wire', route)) A.roomExec('mod.wire', route);
};
const glide = async (/** @type {string} */ key, /** @type {number} */ to, ms = 1600) => {
  const op = keysOp();
  if (!op) return;
  const from = +(/** @type {any} */ (op))[key] || 0;
  for (let i = 1; i <= 16; ++i) {
    const value = Math.round(from + (to - from) * i / 16);
    A.roomExec('op.value', { k: 0, key, value }, { merge: 'room.glide.' + key });
    await wait(ms / 16);
  }
};
A.roomKinds.cube = {
  async open(room) {
    A.setSong(JSON.stringify(await A.bandMake(String(room.sound || 'HOUSE'), 1)), null, { label: S88L10n.t('ui-room-surfaces-the-cubes-label') });
    const src = await window.S88L.fetchText('spl/examples/cube-glass.spl'); if (src) await A.splRun(src); // (GLASS: bell-like waves, X the upper partials, Y odd over even, Z a fold)
    if (A.selectTrack) A.selectTrack(KEYS); U.op = 0;
    if (C.can('op.shape', { k: 0, table: 'GLASS' })) C.exec('op.shape', { k: 0, table: 'GLASS' });
    for (const [key, value] of /** @type {[string, number][]} */ ([['pos', 64], ['posY', 64], ['posZ', 32], ['drive', 0], ['rule', 0], ['wrapX', 0]])) if (C.can('op.value', { k: 0, key, value })) C.exec('op.value', { k: 0, key, value });
    U.room.track = KEYS; U.chords.p = 0; U.chords.sel = 0;
  },
  step() { cubeTrack(); cubeView(); cb.base = ptOf(); cb.lo = cb.hi = rowNow(); cb.lfo = lfoAt();
    if (cubeOf(step()) === 'lfo') { U.room.busy++; try { lfoReady(); } finally { U.room.busy--; } cb.lfo = lfoAt(); } // (LFO 1 on the keys' filter, slow enough to hear: the room's doing)
    if (cubeOf(step()) === 'harmony' && ((M.song.progs || [])[0] || { chords: [] }).chords.length !== 1) { U.room.busy++; try { C.exec('prog.path', { p: 0, path: [{ at: [0, 0, 0], beats: 4 }] }); } finally { U.room.busy--; } } }, // (the walk starts at home, one chord: the room's doing, not a move of yours)
  begin() { cubeBegin(); },
  keep() {
    const back = [A.roomKeep(cb), A.roomKeep(U.cubeView)], { op, pad } = U, { p, sel } = U.chords;
    return () => { back.forEach(f => f()); Object.assign(U, { op, pad }); Object.assign(U.chords, { p, sel }); };
  },
  loop() { if (!A.playing()) A.roomFull(); },
  met(c) {
    if (!c.cube) return undefined;
    const op = keysOp(), pt = keysPatch();
    if (c.cube === 'moved') return ptOf().reduce((s, v, i) => s + Math.abs(v - cb.base[i]), 0) >= +(c.n || 32);
    if (c.cube === 'path') { const n = op ? (op.drive | 0) - 1 : -1, p = n >= 0 && pt ? (/** @type {any} */ (pt).paths || [])[n] : null; return !!p && (p.places || []).length >= +(c.n || 3); }
    if (c.cube === 'wrap') return !!op && !!(op.wrapX || op.wrapY || op.wrapZ);
    if (c.cube === 'rule') return !!op && (op.rule | 0) === 1;
    if (c.cube === 'walk') return walkLen() >= +(c.n || 4);
    if (c.cube === 'sweep') { const h = rowNow(); cb.lo = Math.min(cb.lo, h); cb.hi = Math.max(cb.hi, h); return cb.hi - cb.lo >= +(c.n || 4); }
    if (c.cube === 'lfo') return Math.abs(lfoAt() - cb.lfo) >= +(c.n || 48);
    if (c.cube === 'chip') { const t = chipTicks(); return !!t && t.n >= +(c.n || 3) && new Set(t.ms[0]).size >= 2; }
    return false;
  },
  score(c) { // (how far: the point moved, the places on its path, the walk, the sweep, the LFO bent, the ticks)
    if (!c.cube) return undefined;
    const q = A.roomCube(), n = +(c.n || 0), C1 = A.roomCount; if (!q) return null;
    const op = q.op, pt = keysPatch(), path = op && (op.drive | 0) && pt ? (/** @type {any} */ (pt).paths || [])[(op.drive | 0) - 1] : null;
    if (c.cube === 'moved') return C1(q.moved, n || 32, 'MOVED');
    if (c.cube === 'path') return C1(path ? (path.places || []).length : 0, n || 3, 'PLACES ON ITS PATH');
    if (c.cube === 'walk') return C1(q.walk, n || 4, 'CHORDS WALKED');
    if (c.cube === 'sweep') return C1(q.swept, n || 4, 'HITS SWEPT');
    if (c.cube === 'lfo') return C1(q.bent, n || 48, 'BENT');
    if (c.cube === 'chip') return C1(q.chip ? q.chip.n : 0, n || 3, 'TICKS');
    return null;
  },
  async act(x) {
    if (x.do !== 'cube') return false;
    if (!A.playing()) A.roomExec('room.play');
    const w = String(x.what);
    if (w === 'glide') {
      U.room.said = S88L10n.t('ui-room-surfaces-the-point-goes-from-corner-to-said');
      await glide('pos', 127);
      await glide('posY', 127);
      await glide('pos', 0);
    } else if (w === 'wander') {
      U.room.said = S88L10n.t('ui-room-surfaces-wander-draws-a-path-round-the-said');
      A.roomExec('cube.wander', { k: 0 });
      await wait(4000);
    } else if (w === 'wrap') {
      U.room.said = S88L10n.t('ui-room-surfaces-x-becomes-a-circle-past-the-said');
      A.roomExec('op.value', { k: 0, key: 'wrapX', value: 1 });
      await glide('pos', 127, 2400);
    } else if (w === 'step') {
      U.room.said = S88L10n.t('ui-room-surfaces-step-the-nearest-wave-alone-the-said');
      A.roomExec('op.value', { k: 0, key: 'rule', value: 1 });
      await glide('pos', 127, 2400);
    } else if (w === 'lfo') {
      U.room.said = S88L10n.t('ui-room-surfaces-lfo-1-goes-from-sine-through-said');
      lfoReady();
      for (let i = 1; i <= 16; ++i) {
        A.roomExec('lfo.pos', { k: 0, value: Math.round(127 * i / 16) }, { merge: 'room.glide.lfo' });
        await wait(240);
      }
    } else if (w === 'walk') { U.room.said = S88L10n.t('ui-room-surfaces-r-then-l-then-a-fifth-said');
      for (const mv of ['R', 'L', 'UP']) {
        const pr = M.song.progs[0];
        A.roomExec('chord.walk', { p: 0, i: pr.chords.length - 1, move: mv });
        U.chords.sel = M.song.progs[0].chords.length - 1;
        await wait(1200);
      }
    } else if (w === 'sweep') { U.room.said = S88L10n.t('ui-room-surfaces-the-density-goes-up-a-hit-said');
      for (let i = 0; i < 5; ++i) {
        if (C.can('rhythm.density', { d: 1 })) A.roomExec('rhythm.density', { d: 1 });
        await wait(700);
      }
    } else if (w === 'ticks') { U.room.said = S88L10n.t('ui-room-surfaces-the-chip-sets-the-point-a-said');
      if (C.can('chip.add', {})) A.roomExec('chip.add');
      A.roomExec('chip.set', { mac: 5, v: [0, 127, 42, 85], loop: 0 });
      A.roomExec('chip.set', { mac: 6, v: [0, 0, 127, 127], loop: 0 });
      await wait(4000);
    }
    return true;
  },
};
/** the chip's ticks edited as a path through the keys' cube: a place is a tick of all three cube registers at once
 * (chip.place, chip.unplace: one command, one undo step) */
let chipAdds = 0; // (a merge key a tick added: its one undo step)
A.roomChipEdit = () => {
  const r = (/** @type {number} */ v) => Math.round(Math.max(0, Math.min(127, v))), tried = () => { if (U.room.phase === 'goal') C.exec('room.try'); };
  const xyz = (/** @type {number[]} */ p) => ({ x: r(p[0]), y: r(p[1]), z: r(p[2]) });
  return /** @type {CubePathEdit} */ ({ cmds: ['chip.place', 'chip.place', 'chip.unplace'],
    add: (at, p, m) => { const t = chipTicks(); if (!t) return; const mg = m || 'room.chip:' + (++chipAdds);
      if (!t.n && at > 0) C.exec('chip.place', { i: 0, x: 0, y: 0, z: 0, add: true }, { merge: mg }); // (no tick yet: the place drawn at the start is the first, in the same step)
      C.exec('chip.place', Object.assign({ i: Math.max(0, Math.min(t.n || (at > 0 ? 1 : 0), at)), add: true }, xyz(p)), { merge: mg }); tried(); },
    move: (i, p, m) => { const t = chipTicks(); if (!t || i >= t.n) return; C.exec('chip.place', Object.assign({ i }, xyz(p)), m ? { merge: m } : {}); tried(); },
    del: i => { if (C.can('chip.unplace', { i })) C.exec('chip.unplace', { i }); tried(); } });
};

C.defs('studios', [
  { id: 'room.mix.set', args: { value: 'num' }, copyKeys: 'lt', noIcon: 'a bar', when: () => !!A.roomMixControl(), whyNot: () => S88L10n.t('command-room-mix-set-why-1'), gen: () => ({ value: 50 }),
    run: (c, a) => { const k = A.roomMixControl(); if (k) { if (U.room.phase === 'goal') C.exec('room.try'); k.set(+a.value); } } },
  { id: 'room.chord', args: { d: 'int' }, copyKeys: 'l', icon: 'chord', tip: (c, a) => S88L10n.t('command-room-chord-tip', { value: String((NUMS[a.d] || '')) }), when: (c, a) => a.d >= 0 && a.d < 7 && !!step() && !!step().check && !!step().check.chords && U.room.phase !== 'show', whyNot: () => S88L10n.t('command-room-chord-why-1'), gen: () => ({ d: 0 }),
    run: async (c, a) => { await putChord(a.d | 0); } },
  { id: 'room.chord.clear', args: { i: 'int' }, copyKeys: 'lt', icon: 'eraser', when: (c, a) => a.i >= 0 && a.i < 4 && ch.slots[a.i] >= 0, whyNot: () => S88L10n.t('command-room-chord-clear-why-1'), gen: () => ({ i: 0 }),
    run: (c, a) => { ch.slots[a.i] = -1; U.room.touches++; } },
  { id: 'room.chords.play', args: {}, label: () => ch.busy ? S88L10n.t('command-room-chords-play-label') : S88L10n.t('command-room-chords-play-label-2'), icon: 'play', copyKeys: 't', when: () => !!step() && !!step().check && !!step().check.chords, whyNot: () => S88L10n.t('command-room-chords-play-why-1'), gen: () => ({}),
    run: async () => {
      const sounding = ch.busy;
      if (A.roomStop() && sounding) return;
      if (sounding) { ch.busy = false; U.room.paused = 1; return; }
      U.room.paused = 0;
      await loopChords();
    } },
  { id: 'room.block', args: { name: 'str' }, copyKeys: 'l', icon: 'pSong', tip: (c, a) => S88L10n.t('command-room-block-tip', { name: String(a.name) }), when: (c, a) => blocks().includes(a.name) && U.room.phase !== 'show', whyNot: () => S88L10n.t('command-room-block-why-1'), gen: () => ({ name: 'VERSE' }),
    run: (c, a) => { putBlock(String(a.name)); } },
  { id: 'room.block.take', args: { i: 'int' }, copyKeys: 'lt', icon: 'eraser', when: (c, a) => a.i >= 0 && a.i < order.length, whyNot: () => S88L10n.t('command-room-block-take-why-1'), gen: () => ({ i: 0 }),
    run: (c, a) => { takeBlock(a.i | 0); } },
  { id: 'room.form.play', args: {}, label: () => A.playing() ? S88L10n.t('command-room-form-play-label') : S88L10n.t('command-room-form-play-label-2'), icon: 'play', copyKeys: 't', when: () => order.length > 0, whyNot: () => S88L10n.t('command-room-form-play-why-1'), gen: () => ({}),
    run: () => {
      const sounding = A.playing();
      if (A.roomStop() && sounding) return;
      U.room.paused = sounding ? 1 : 0;
      if (sounding) C.exec('transport.stop'); else playForm();
    } },
]);
})();
