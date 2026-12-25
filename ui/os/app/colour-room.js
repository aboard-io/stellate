// STELLATE 88 app: THE SURFACE OF THE LESSONS IN FORM AND COLOUR (docs/THEORY-PLAN.md; the words are ui/spl/libraries/scoring.spl,
// the lessons ui/spl/studios/theory-form and theory-colour). An example of the theory shelf goes round: its parts are lanes, and its
// marks cut it into blocks. You do things to it: tap where a block starts, name the blocks that are alike, put them in another
// order, bring parts in and take them out, give a part another instrument, move it an octave, tune it a little apart from its
// neighbour, hand the notes of one line from player to player. Every check is of what you did, and a step says what it starts from.
//   checks, each inside {piece: {..}} so that no other surface answers them:
//            tapped {n, on}   letters [..]   order [names]   layers {PART: [blocks]}   heard [parts]   sound {part, any}
//            span {part, lo, hi}   level | beats {part, lo, hi}   handed {changes, using}   guessed N   made N   kept
//   ON is what to tap: "starts" (each block), "new" (a block unlike the one before), "beats", or a block's name
//   blocks are counted from 1. A block's name is its mark up to the colon: "Refrain: the tune you know" is Refrain
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, Doc = window.S88Doc, L = window.S88L, W = window.S88World;
const step = () => /** @type {any} */ (A.roomStep()), asks = (/** @type {any} */ s) => s && s.check && s.check.piece || null, mine = () => { const r = A.room(); return !!r && r.surface === 'colour' && !!U.room.id; };
const wait = (/** @type {number} */ ms) => new Promise(res => setTimeout(res, ms));
const clone = (/** @type {any} */ v) => JSON.parse(JSON.stringify(v));
const HAND = 7, MOST = 256; // (the pad your hand plays; a pattern's most steps)
/** what is going on. score: the example as notes. order: which of its blocks, one after another. off: a part's blocks (as they stand) that are
 * silent. own: whose each note of the line is, or null where every part has its own */
const st = { id: '', t: /** @type {number[]} */ ([]), hand: -1, score: /** @type {any} */ (null), blocks: /** @type {any[]} */ ([]), order: /** @type {number[]} */ ([]), off: /** @type {Record<string, number[]>} */ ({}), quiet: /** @type {string[]} */ ([]),
  sound: /** @type {Record<string, string>} */ ({}), oct: /** @type {Record<string, number>} */ ({}), level: /** @type {Record<string, number>} */ ({}), fine: /** @type {Record<string, number>} */ ({}), own: /** @type {number[] | null} */ (null), letters: /** @type {string[]} */ ([]),
  secret: '', wrong: '', guessed: 0, was: -1, kept: false, lag: 0, taps: /** @type {any[]} */ ([]), raw: /** @type {number[]} */ ([]), n: 0, last: -1, count: 0, flash: 0, first: /** @type {string[]} */ ([]), view: /** @type {any} */ (null) };
const thing = () => /** @type {any} */ (W.get(st.id)), names = () => st.score ? st.score.parts.map((/** @type {any} */ p) => p.name) : [], partOf = (/** @type {any} */ n) => names().indexOf(String(n));
const write = (/** @type {Op[]} */ ops, /** @type {string} */ label) => { if (ops.length) Doc.dispatch(ops, { label, history: false }); };
const short = (/** @type {string} */ says) => String(says).split(':')[0].trim();

// ---- from what you have made to notes: the blocks in your order, less what is silent, each part where you put it
/** the line that is handed about: the notes of all the parts, in time */
const line = () => { const l = /** @type {any[]} */ ([]); st.score.parts.forEach((/** @type {any} */ p, /** @type {number} */ i) => p.notes.forEach((/** @type {any} */ n) => l.push({ ...n, p: i }))); return l.sort((a, b) => a.s - b.s || a.n - b.n); };
/** @returns {{ total: number, blocks: any[], parts: any[] }} */
function compose() {
  let at = 0; const placed = st.order.map(i => { const b = st.blocks[i], q = { ...b, i, at, from: b.at }; at += b.len; return q; });
  const src = st.own ? st.score.parts.map((/** @type {any} */ _, /** @type {number} */ i) => line().filter((_n, k) => /** @type {number[]} */ (st.own)[k] === i)) : st.score.parts.map((/** @type {any} */ p) => p.notes);
  const parts = names().map((/** @type {string} */ name, /** @type {number} */ i) => { const notes = /** @type {any[]} */ ([]), off = st.off[name] || [];
    placed.forEach((b, k) => { if (off.includes(k)) return; for (const n of src[i]) if (n.s >= b.from && n.s < b.from + b.len) notes.push({ s: n.s - b.from + b.at, n: Math.max(0, Math.min(127, n.n + 12 * (st.oct[name] || 0))), l: Math.min(n.l, b.from + b.len - n.s + (st.order[k + 1] === b.i + 1 ? MOST : 0)), v: n.v }); });
    return { name, i, sound: st.sound[name] || st.score.parts[i].sound, on: !st.quiet.includes(name), off, oct: st.oct[name] || 0, level: st.level[name] == null ? 80 : st.level[name], fine: st.fine[name] || 0, notes }; });
  return { total: Math.ceil(at / 16) * 16, blocks: placed, parts }; // (whole bars: a piece half put together ends in a rest)
}
/** the song as you have it now */
function send(label = 'THE SCORE', sounds = false) {
  const v = st.view = compose(), /** @type {Op[]} */ ops = [], len = Math.max(16, v.total);
  for (const p of v.parts) { const t = st.t[p.i], tr = M.song.tracks[t]; if (!tr) continue; const P = ['tracks', t], cur = tr.cur || 0;
    if (sounds) ops.push(...patchOps(p)); if ((tr.level == null ? 80 : tr.level) !== p.level) ops.push(O.set(P.concat('level'), p.level));
    ops.push(O.set(P.concat('patterns', cur, 'len'), len), O.set(P.concat('patterns', cur, 'notes'), p.on ? p.notes.map((/** @type {any} */ n) => M.note({ s: n.s, n: n.n, l: n.l, v: n.v })) : [])); }
  M.song.sections.forEach((s, k) => { if (s.bars !== len / 16) ops.push(O.set(['sections', k, 'bars'], len / 16)); }); write(ops, label);
}
/** a part's instrument, tuned a little up or down: every tone of it, in cents @param {any} p @returns {Op[]} */
function patchOps(p) {
  const q = L.presetNamed('patches', st.secret && p.name === asked() ? st.secret : p.sound); if (!q || !L.patchFrom) return [];
  const patch = clone(L.patchFrom(q)); if (p.fine) for (const o of patch.ops || []) if (o.type !== 'OFF') o.fine = (o.fine || 0) + p.fine; return [O.set(['tracks', st.t[p.i], 'patch'], patch)];
}

/** an example of the shelf in the lesson's song @param {string} id */
function use(id) {
  const x = W.get(id); if (!x) throw new Error('The shelf has no ' + id); const on = going(); if (on) C.exec('transport.stop');
  A.setSong(JSON.stringify(A.INIT.song()), null, { label: x.name }); Object.assign(st, { id, score: W.score(x), off: {}, quiet: [], sound: {}, oct: {}, level: {}, fine: {}, own: null, secret: '', wrong: '' });
  const got = A.worldExampleOps(M.song, x); if (!got) return; write(got.ops, x.name); st.t = names().map((/** @type {string} */ n) => M.song.tracks.findIndex(t => t.name === n && t.mode < 2));
  const m = st.score.marks.length ? st.score.marks : [{ at: 0, len: st.score.len, says: x.name }]; st.blocks = m.map((/** @type {any} */ b) => ({ at: b.at, len: b.len, says: b.says, name: short(b.says) })); st.order = st.blocks.map((_, i) => i); blank();
  // (your own hand: a woodblock on the drum track, which nothing else here plays)
  st.hand = M.song.tracks.findIndex(t => t.mode === 3); const kit = window.S88Library.named(L.presets.kits || [], 'World kit, model'), pad = kit && (kit.kit || []).find((/** @type {any} */ q) => String(q.name).toUpperCase() === 'WOODBLOCK');
  if (st.hand >= 0 && pad) write([O.set(['tracks', st.hand, 'kit', HAND], M.patch(Object.assign({ note: 60 }, A.clone(pad), { name: 'YOU' })))], 'YOUR HAND');
  U.track = U.room.track = Math.max(0, st.t[0]); (x.parts || []).forEach((/** @type {any} */ p) => { if (p.set) { if (p.set.level != null) st.level[p.name] = p.set.level; if (p.set.fine) st.fine[p.name] = p.set.fine; } }); send(x.name, true); if (on) go();
}
const blank = () => { st.letters = st.order.map((_, i) => i ? '' : 'A'); };
const going = () => A.playing() || (!!A.chart && A.chart().state === 'PLAYING'); // (asked to play counts: the engine says so a moment later)
const go = () => { if (going() || !st.order.length) return; if (!C.describe('transport.loop').on) C.exec('transport.loop', {}); C.exec('transport.play'); };
/** from the top again: the piece is another length now */
const again = () => { if (!going()) return; C.exec('transport.stop'); if (!U.room.paused) go(); };
const msStep = () => 15000 / (M.song.bpm || 120);
const place = () => { if (!A.playing() || !M.heardSteps || !st.view || !st.view.total) return null; const n = Math.max(16, st.view.total); return (((M.heardSteps() - st.lag / msStep()) % n) + n) % n; };
/** what you may have changed, as words to compare */
const keys = () => { const v = st.view || compose(); return [...st.order.map((b, i) => 'o' + i + '.' + b), ...v.parts.flatMap((/** @type {any} */ p) => [...p.off.map((/** @type {number} */ k) => 'q' + p.name + k), 's' + p.name + p.sound, 'h' + p.name + p.oct, 'l' + p.name + p.level, 'f' + p.name + p.fine, 'm' + p.name + p.on]), ...(st.own || []).map((p, i) => 'g' + i + '.' + p)]; };

// ---- what you do
const blockNamed = (/** @type {any} */ n) => st.blocks.findIndex(b => b.name === String(n));
/** which blocks there are to use, each once */
const palette = () => st.blocks.map((b, i) => ({ ...b, i })).filter((b, i, l) => l.findIndex(q => q.name === b.name) === i);
function setOrder(/** @type {number[]} */ l) { st.order = l; st.off = {}; blank(); send('THE ORDER'); again(); }
const lengthOf = (/** @type {number[]} */ l) => l.reduce((a, i) => a + st.blocks[i].len, 0);
function layer(/** @type {string} */ name, /** @type {number} */ k, /** @type {boolean} */ on) { const l = (st.off[name] || []).filter(q => q !== k); if (!on) l.push(k); st.off[name] = l.sort((a, b) => a - b); send(on ? 'A PART IN' : 'A PART OUT'); }
const layerOn = (/** @type {string} */ name, /** @type {number} */ k) => !(st.off[name] || []).includes(k);
/** a part plays something in this block, as the example has it */
const hasNotes = (/** @type {string} */ name, /** @type {number} */ k) => { const b = st.blocks[st.order[k]], p = st.score.parts[partOf(name)]; return !!b && !!p && p.notes.some((/** @type {any} */ n) => n.s >= b.at && n.s < b.at + b.len); };
function sound(/** @type {string} */ name, /** @type {string} */ to) { st.sound[name] = to; send('ANOTHER SOUND'); const p = st.view.parts[partOf(name)]; if (p) write(patchOps(p), 'ANOTHER SOUND'); }
function give(/** @type {number} */ i, /** @type {number} */ p) { const l = line(); if (!st.own) st.own = l.map(n => n.p); if (i in l) st.own[i] = p; send('A NOTE HANDED ON'); }
/** the part a hidden sound is asked of */
const asked = () => { const s = step(); return s && s.guess ? String(s.guess.part) : ''; };
function ask() { const s = step(); if (!s || !s.guess) return; const l = s.guess.among.filter((/** @type {string} */ x) => x !== st.secret); st.secret = l[Math.floor(Math.random() * l.length)]; st.wrong = ''; const p = st.view && st.view.parts[partOf(s.guess.part)]; if (p) write(patchOps(p), 'WHICH IS IT'); }
/** the beating of two notes tuned apart: how many times a second, at the note C5 */
const beats = (/** @type {number} */ cents) => 523.25 * Math.abs(2 ** (cents / 1200) - 1);

// ---- tapping. The start of a block is known only when it has been heard, so a tap may come after it
/** @param {any} on @returns {{ at: number[], len: number, slow: boolean }} */
function targets(on) {
  const v = st.view || compose(), len = Math.max(16, v.total); if (on === 'beats') return { at: Array.from({ length: Math.ceil(len / 4) }, (_, i) => i * 4), len, slow: false };
  const l = v.blocks.filter((/** @type {any} */ b, /** @type {number} */ k) => on === 'starts' ? true : on === 'new' ? v.blocks[(k + v.blocks.length - 1) % v.blocks.length].name !== b.name : b.name === on); return { at: l.map((/** @type {any} */ b) => b.at), len, slow: true };
}
const want = () => { const c = asks(step()); return c && c.tapped || null; };
/** @param {number | null} at where the music is, in steps */
function tap(at) {
  st.flash = Date.now(); const w = want(); if (at == null || !w) return; const g = targets(w.on); if (!g.at.length) return; let best = 0, off = 1e9;
  g.at.forEach((q, i) => { for (const lap of [-g.len, 0, g.len]) if (Math.abs(at - q - lap) < Math.abs(off)) { off = at - q - lap; best = i; } });
  const by = off * msStep(), ok = g.slow ? by > -350 && by < 1100 : Math.abs(by) <= Math.min(120, 1.8 * msStep()), fresh = ok && (best !== st.last || g.at.length === 1);
  st.taps.push({ ms: Math.round(by), ok, id: ++st.count, slow: g.slow }); if (st.taps.length > 12) st.taps.shift(); if (fresh) { st.n++; st.last = best; } else if (!ok) st.n = Math.max(0, st.n - 1);
  // (sound that comes late from a speaker without a wire makes every tap late by the same: six alike, and it is allowed for)
  if (!g.slow) { st.raw.push(by); if (st.raw.length > 6) st.raw.shift(); const mean = st.raw.reduce((a, b) => a + b, 0) / st.raw.length; if (st.raw.length === 6 && mean > 70 && st.raw.every(x => Math.abs(x - mean) < 45)) { st.lag += mean; st.raw = []; } }
}
const knock = () => { try { if (M.start) M.start(); M.noteOn(st.hand, HAND, 108); setTimeout(() => { try { M.noteOff(st.hand, HAND); } catch (e) { /* no engine */ } }, 120); } catch (e) { /* no engine */ } };

// ---- what a step starts from, and the answer of a step for one that comes after it
/** @param {any} x */
function set(x) {
  if (!x) return; if (x.use) use(x.use); if (x.bpm) write([O.set(['bpm'], x.bpm)], 'TEMPO'); if (x.order) { st.order = x.order.map(blockNamed).filter((/** @type {number} */ i) => i >= 0); st.off = {}; blank(); }
  if (x.hear) st.quiet = x.hear.length ? names().filter((/** @type {string} */ n) => !x.hear.includes(n)) : []; if (x.sound) Object.assign(st.sound, x.sound); if (x.octave) Object.assign(st.oct, x.octave); if (x.level) Object.assign(st.level, x.level); if (x.fine) Object.assign(st.fine, x.fine);
  if (x.layers) for (const [n, l] of Object.entries(x.layers)) st.off[n] = st.order.map((_, k) => k).filter(k => !(/** @type {number[]} */ (l)).includes(k + 1)); if (x.give) st.own = x.give === 'own' ? null : line().map((_, i) => Array.isArray(x.give) ? x.give[i % x.give.length] : 0);
  send('THE SCORE', true); if (x.order) again();
}
/** @param {any} c */
function done(c) {
  for (const q of c ? [c] : []) { if (q.order) set({ order: q.order }); if (q.layers) set({ layers: q.layers }); if (q.heard) set({ hear: q.heard }); if (q.letters) st.letters = q.letters.slice(); if (q.sound) set({ sound: { [q.sound.part]: q.sound.any[0] } });
    if (q.span) set({ octave: { [q.span.part]: octaveFor(q.span) } }); if (q.level) set({ level: { [q.level.part]: Math.round((q.level.lo + q.level.hi) / 2) } }); if (q.beats) set({ fine: { [q.beats.part]: centsFor((q.beats.lo + q.beats.hi) / 2) } }); if (q.handed) set({ give: Array.from({ length: q.handed.using }, (_, i) => i) }); } }
const centsFor = (/** @type {number} */ hz) => Math.round(1200 * Math.log2(1 + hz / 523.25));
/** the lowest and the highest note of a part, moved so many octaves */
const spanOf = (/** @type {string} */ name, /** @type {number} */ oct) => { const p = st.score.parts[partOf(name)], l = (p ? p.notes : []).map((/** @type {any} */ n) => n.n + 12 * oct); return [Math.min(...l), Math.max(...l)]; };
const octaveFor = (/** @type {any} */ q) => [0, -1, 1, -2, 2, -3, 3].find(o => { const [a, b] = spanOf(q.part, o); return a >= q.lo && b <= q.hi; }) || 0;
/** letters are right when the same blocks are alike, whatever they are called */
const alike = (/** @type {string[]} */ l) => { const seen = new Map(); return l.map(x => { if (!x) return ''; if (!seen.has(x)) seen.set(x, String.fromCharCode(65 + seen.size)); return seen.get(x); }); };

A.colourRoom = {
  now: () => { const v = st.view || { total: 0, blocks: [], parts: [] }; return { id: st.id, thing: thing(), total: v.total, blocks: v.blocks, parts: v.parts, palette: palette(), letters: st.letters, own: st.own, line: st.own ? line() : [], secret: st.secret, wrong: st.wrong, guessed: st.guessed, kept: st.kept }; },
  at: place, taps: () => st.taps, flash: () => st.flash, lag: () => st.lag, targets, wants: want, beats, layerOn, hasNotes, span: (name, oct) => spanOf(name, oct == null ? st.oct[name] || 0 : oct),
  /** the piece as you have made it: an example of your own, written as those of the shelf are */
  made: () => { const v = compose(), x = thing(), id = st.id.split('/')[0] + '/mine/' + st.id.split('/').pop();
    return { id, thing: { ...clone(x), id, bpm: M.song.bpm, sure: 'own', parts: v.parts.filter(p => p.on && p.notes.length).map(p => ({ name: p.name, sound: p.sound, text: W2(p.notes, v.total), ...(p.level !== 80 || p.fine ? { set: { ...(p.level !== 80 ? { level: p.level } : {}), ...(p.fine ? { fine: p.fine } : {}) } } : {}) })), marks: v.blocks.map(b => ({ at: b.at, len: b.len, says: b.says })) } }; },
  /** what an example's part says of its level and its tuning, as changes to its track: for whoever puts it in a song @param {number} t @param {any} q @param {Patch} patch */
  setOps: (t, q, patch) => [...(q.level != null ? [O.set(['tracks', t, 'level'], q.level)] : []), ...(q.fine ? [O.set(['tracks', t, 'patch'], Object.assign(clone(patch), { ops: clone(patch.ops).map((/** @type {any} */ o) => o.type === 'OFF' ? o : Object.assign(o, { fine: (o.fine || 0) + q.fine })) }))] : [])],
};
const LETTERS = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
/** notes as an example's text: what S88World's voice() reads. Notes that start together are one chord, as long as its first @param {any[]} notes @param {number} total */
function W2(notes, total) {
  const l = notes.slice().sort((a, b) => a.s - b.s || a.n - b.n), out = /** @type {string[]} */ ([]); let at = 0;
  for (let i = 0; i < l.length;) { const s = l[i].s, c = l.filter(n => n.s === s), next = (l[i + c.length] || { s: total }).s, len = Math.max(1, Math.min(c[0].l, next - s)), w = c.map(n => LETTERS[n.n % 12] + (Math.floor(n.n / 12) - 1)); if (s > at) out.push('-@' + (s - at)); out.push((w.length > 1 ? '[' + w.join(',') + ']' : w[0]) + '@' + len + (c[0].v > 110 ? '!' : c[0].v < 70 ? '?' : '')); at = s + len; i += c.length; }
  if (at < total) out.push('-@' + (total - at)); return out.join(' ');
}

const live = () => mine() && U.room.phase !== 'show', no = () => 'Open a lesson in form or colour first', hasPart = (/** @type {any} */ c, /** @type {any} */ a) => live() && partOf(a.part) >= 0, one = () => names()[0] || 'TUNE';
C.defs('studios', [
  { id: 'colour.tap', args: { at: 'num?' }, label: 'TAP', icon: 'hand', tip: 'Tap when you hear a new part start. How far off you were is measured', when: live, whyNot: no, gen: () => ({}), run: (c, a) => { knock(); tap(a.at == null ? place() : a.at); } },
  { id: 'colour.letter', args: { block: 'int', letter: 'str?' }, label: 'NAME A BLOCK', noIcon: 'its letter', tip: 'Give a block a letter. Blocks that are alike have the same one', when: (c, a) => live() && a.block >= 1 && a.block <= st.order.length, whyNot: () => 'No such block here', gen: () => ({ block: 1 }), run: (c, a) => { const l = 'ABCD', k = a.block - 1; st.letters[k] = a.letter ? String(a.letter).toUpperCase().slice(0, 1) : st.letters[k] ? l[(l.indexOf(st.letters[k]) + 1) % l.length] : 'A'; } },
  { id: 'colour.block', args: { name: 'str' }, label: (c, a) => String(a.name || 'A BLOCK').toUpperCase(), noIcon: 'its name', tip: 'Put this block at the end of the piece', when: (c, a) => live() && blockNamed(a.name) >= 0 && lengthOf(st.order) + st.blocks[blockNamed(a.name)].len <= MOST, whyNot: () => 'No such block, or the piece is as long as it can be', gen: () => ({ name: st.blocks[0] ? st.blocks[0].name : 'A' }), run: (c, a) => { setOrder(st.order.concat(blockNamed(a.name))); go(); } },
  { id: 'colour.unblock', args: { block: 'int' }, label: 'TAKE A BLOCK OUT', icon: 'del', tip: 'Take this block out of the piece', when: (c, a) => live() && a.block >= 1 && a.block <= st.order.length, whyNot: () => 'No such block here', gen: () => ({ block: 1 }), run: (c, a) => { setOrder(st.order.filter((_, i) => i !== a.block - 1)); } },
  { id: 'colour.layer', args: { part: 'str', block: 'int', on: 'bool?' }, label: 'A PART IN OR OUT', noIcon: 'its name', tip: 'Let a part play in a block, or leave it out', when: (c, a) => hasPart(c, a) && a.block >= 1 && a.block <= st.order.length, whyNot: () => 'No such part or block here', on: (c, a) => layerOn(String(a.part), a.block - 1), gen: () => ({ part: one(), block: 1 }), run: (c, a) => { const n = String(a.part), k = a.block - 1; layer(n, k, a.on == null ? !layerOn(n, k) : a.on); } },
  { id: 'colour.part', args: { part: 'str' }, label: (c, a) => String(a.part || 'A PART'), noIcon: 'its name', tip: 'Hear this part or leave it out', on: (c, a) => !st.quiet.includes(String(a.part)), when: hasPart, whyNot: () => 'No such part here', gen: () => ({ part: one() }), run: (c, a) => { const n = String(a.part); st.quiet = st.quiet.includes(n) ? st.quiet.filter(x => x !== n) : st.quiet.concat(n); send('THE PARTS HEARD'); } },
  { id: 'colour.sound', args: { part: 'str', name: 'str' }, label: (c, a) => String(a.name || 'A SOUND').toUpperCase(), noIcon: 'its name', tip: 'Give this part another instrument', when: (c, a) => hasPart(c, a) && !!L.presetNamed('patches', String(a.name)), whyNot: () => 'No such part or sound', gen: () => ({ part: one(), name: 'Flute, model' }), run: (c, a) => { sound(String(a.part), String(a.name)); } },
  { id: 'colour.octave', args: { part: 'str', by: 'int' }, label: (c, a) => a.by < 0 ? 'OCTAVE DOWN' : 'OCTAVE UP', icon: 'up', tip: 'Move a part an octave', when: (c, a) => hasPart(c, a) && Math.abs((st.oct[String(a.part)] || 0) + a.by) <= 3, whyNot: () => 'It goes three octaves either way', gen: () => ({ part: one(), by: 1 }), run: (c, a) => { const n = String(a.part); st.oct[n] = (st.oct[n] || 0) + a.by; send('AN OCTAVE'); } },
  { id: 'colour.level', args: { part: 'str', value: 'int' }, label: 'HOW LOUD', noIcon: 'a slider', tip: 'How loud a part is, 0 to 100', when: hasPart, whyNot: () => 'No such part here', gen: () => ({ part: one(), value: 60 }), run: (c, a) => { st.level[String(a.part)] = Math.max(0, Math.min(100, a.value)); send('HOW LOUD'); } },
  { id: 'colour.apart', args: { part: 'str', cents: 'int' }, label: 'TUNED APART', noIcon: 'a slider', tip: 'Tune a part higher than it was, in hundredths of a semitone', when: hasPart, whyNot: () => 'No such part here', gen: () => ({ part: one(), cents: 20 }), run: (c, a) => { const n = String(a.part); st.fine[n] = Math.max(-100, Math.min(100, a.cents)); send('TUNED APART'); write(patchOps(st.view.parts[partOf(n)]), 'TUNED APART'); } },
  { id: 'colour.give', args: { note: 'int', part: 'str' }, label: 'HAND A NOTE ON', noIcon: 'a place on the lane', tip: 'Give a note of the line to another player', when: (c, a) => hasPart(c, a) && a.note >= 1 && a.note <= line().length, whyNot: () => 'No such note or part here', gen: () => ({ note: 1, part: one() }), run: (c, a) => { give(a.note - 1, partOf(a.part)); } },
  { id: 'colour.guess', args: { name: 'str' }, label: (c, a) => String(a.name || 'THIS ONE').toUpperCase(), noIcon: 'its name', tip: 'Say which instrument is playing', when: () => live() && !!asked(), whyNot: () => 'Nothing is asked here', gen: () => ({ name: 'Flute, model' }), run: (c, a) => { if (String(a.name) === st.secret) { st.guessed++; if (!(st.guessed >= (asks(step()).guessed || 1))) ask(); } else { st.wrong = String(a.name); } } },
  { id: 'colour.keep', args: {}, label: 'ADD TO MY SONG', icon: 'check', tip: 'Put the piece, as you have made it, in the song you came from', when: () => mine() && !!st.id, whyNot: no, gen: () => ({}), run: () => { st.kept = true; } },
]);

const NOTE = (/** @type {number} */ n) => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n % 12] + (Math.floor(n / 12) - 1);
/** @param {any} c @returns {RoomScore | null | undefined} */
function scoreOf(c) {
  const n = A.roomCount, v = st.view || compose();
  if (c.tapped) return n(st.n, c.tapped.n, 'HEARD');
  if (c.letters) { const l = alike(st.letters), w = alike(c.letters); return n(w.filter((/** @type {string} */ x, /** @type {number} */ i) => l[i] === x).length, w.length, 'NAMED'); }
  if (c.order) { const l = v.blocks.map((/** @type {any} */ b) => b.name), right = c.order.filter((/** @type {string} */ x, /** @type {number} */ i) => l[i] === x).length, over = l.length - c.order.length, sc = n(right, c.order.length, 'IN PLACE'); if (over > 0) { sc.ok = false; sc.text += ', ' + over + ' TO TAKE OUT'; } return sc; }
  if (c.layers) { let ok = 0, all = 0; for (const [name, l] of Object.entries(c.layers)) st.order.forEach((_, k) => { if (!hasNotes(name, k)) return; ++all; if (layerOn(name, k) === /** @type {number[]} */ (l).includes(k + 1)) ++ok; }); return n(ok, all, 'AS ASKED'); }
  if (c.heard) { const l = names(); return n(l.filter((/** @type {string} */ x) => !st.quiet.includes(x) === c.heard.includes(x)).length, l.length, 'PARTS AS ASKED'); }
  if (c.span) { const [a, b] = spanOf(c.span.part, st.oct[c.span.part] || 0), at = (/** @type {number} */ q) => (q - 24) / 84; return A.roomMeter(NOTE(a) + ' TO ' + NOTE(b) + ', WANT ' + NOTE(c.span.lo) + ' TO ' + NOTE(c.span.hi), at((a + b) / 2), at(c.span.lo), at(c.span.hi), a >= c.span.lo && b <= c.span.hi); }
  if (c.level) { const p = v.parts[partOf(c.level.part)], q = p ? p.level : 0; return A.roomMeter('LEVEL ' + q + ', WANT ' + c.level.lo + ' TO ' + c.level.hi, q / 100, c.level.lo / 100, c.level.hi / 100, q >= c.level.lo && q <= c.level.hi); }
  if (c.beats) { const p = v.parts[partOf(c.beats.part)], q = beats(p ? p.fine : 0); return A.roomMeter(q.toFixed(1) + ' BEATS A SECOND, WANT ' + c.beats.lo + ' TO ' + c.beats.hi, q / 15, c.beats.lo / 15, c.beats.hi / 15, q >= c.beats.lo && q <= c.beats.hi); }
  if (c.handed) { const l = st.own || line().map(x => x.p), ch = l.filter((x, i) => i && x !== l[i - 1]).length, k = new Set(l).size, sc = n(ch, c.handed.changes, 'CHANGES'); if (ch >= c.handed.changes && k < c.handed.using) { sc.ok = false; sc.text = k + ' OF ' + c.handed.using + ' PLAYERS'; } return sc; }
  if (c.guessed != null) return n(st.guessed, c.guessed, 'RIGHT');
  if (c.made != null) { const now = new Set(keys()), was = new Set(st.first), d = Math.max([...now].filter(k => !was.has(k)).length, [...was].filter(k => !now.has(k)).length); return n(d, c.made, c.made === 1 ? 'CHANGE' : 'CHANGES'); }
  return undefined;
}
/** everything you have made, to be put back when a step has been shown */
const KEEP = ['order', 'off', 'quiet', 'sound', 'oct', 'level', 'fine', 'own', 'letters', 'secret', 'n', 'last', 'taps', 'guessed', 'wrong'];
A.roomKinds.colour = /** @type {any} */ ({
  replay: true, // (each step can be set up by itself: a lesson left half way is taken up where it was)
  async open(/** @type {any} */ room) {
    if (A.playing()) C.exec('transport.stop'); await Promise.all([A.worldReady(), L.presetsReady('kits'), L.presetsReady('patches')]); st.was = -1; st.kept = false; st.lag = 0; st.guessed = 0;
    use(room.lesson.find((/** @type {any} */ s) => s.set && s.set.use).set.use);
  },
  step() {
    const k = U.room.step, l = A.room().lesson; U.room.busy++;
    try { st.secret = ''; const last = k ? asks(l[k - 1]) : null, skipped = !!last && !last.tapped && !last.guessed && !A.roomKinds.colour.met({ piece: last }); // (a step passed over is done for you, so that this one stands on it)
      if (k !== st.was + 1 && k !== st.was || k === st.was + 1 && skipped || k === 0) { let from = k; while (from > 0 && !(l[from].set && l[from].set.use)) --from; for (let i = from; i < k; ++i) { set(l[i].set); done(asks(l[i])); } }
      if (k !== st.was || k === 0) set(l[k].set); if (asks(l[k]) && asks(l[k]).letters) blank(); } finally { U.room.busy--; }
    st.was = k; U.room.track = Math.max(0, st.t[0]); st.first = keys();
  },
  begin() { st.n = 0; st.last = -1; st.taps = []; st.raw = []; st.kept = false; st.guessed = 0; st.wrong = ''; st.secret = ''; if (asked()) ask(); },
  loop() { go(); },
  met(/** @type {any} */ q) { const c = q.piece; if (!c) return undefined; if (c.kept) return st.kept; if (c.sound) { const p = st.view && st.view.parts[partOf(c.sound.part)]; return !!p && c.sound.any.includes(p.sound); } const s = scoreOf(c); return s ? s.ok : undefined; },
  score(/** @type {any} */ q) { const c = q.piece; if (!c) return undefined; if (c.kept || c.sound) return null; return scoreOf(c); },
  async act(/** @type {any} */ x) {
    if (!mine() || !['taps', 'answer'].includes(x.do)) return false; const c = asks(step()) || {}, was = clone(Object.fromEntries(KEEP.map(k => [k, /** @type {any} */ (st)[k]]))); go();
    const back = () => { Object.assign(st, was); if (mine()) { send('AS IT WAS', true); if (c && c.order) again(); } };
    if (x.do === 'taps') { // (the hand taps by itself, as the music comes to each place)
      const w = want(), end = Date.now() + 9000, g = w && targets(w.on); let last = /** @type {number | null} */ (null); while (g && Date.now() < end && mine()) { const at = place(); if (at != null) { if (last != null && at !== last) for (const q of g.at) if (last <= at ? q > last && q <= at : q > last || q <= at) { st.flash = Date.now(); knock(); } last = at; } await wait(8); } return true; }
    try { const slow = async (/** @type {() => void} */ f, ms = 420) => { if (!mine()) return; f(); await wait(ms); };
      if (c.letters) for (let i = 1; i < c.letters.length; ++i) await slow(() => { st.letters = c.letters.slice(0, i + 1).concat(Array(c.letters.length - i - 1).fill('')); }, 700);
      else if (c.order) { await slow(() => { st.order = []; st.off = {}; send(); }, 200); for (let i = 1; i <= c.order.length; ++i) await slow(() => { st.order = c.order.slice(0, i).map(blockNamed); blank(); send(); }, 350); again(); }
      else if (c.layers) for (const [name, l] of Object.entries(c.layers)) { for (let k = 0; k < st.order.length; ++k) if (hasNotes(name, k) && layerOn(name, k) !== /** @type {number[]} */ (l).includes(k + 1)) await slow(() => layer(name, k, !layerOn(name, k)), 260); }
      else if (c.beats) for (let v = st.fine[c.beats.part] || 0, to = centsFor((c.beats.lo + c.beats.hi) / 2); v !== to;) { v += Math.sign(to - v) * Math.min(4, Math.abs(to - v)); await slow(() => { st.fine[c.beats.part] = v; send('SHOWN'); write(patchOps(st.view.parts[partOf(c.beats.part)]), 'SHOWN'); }, 500); }
      else if (c.handed) for (let i = 0; i < line().length; ++i) await slow(() => give(i, i % c.handed.using), 260);
      else if (c.guessed != null) { for (const q of step().guess.among) await slow(() => { st.secret = q; U.room.said = q.split(',')[0]; write(patchOps(st.view.parts[partOf(asked())]), 'SHOWN'); }, 2600); return true; }
      else done(c);
      await wait(Math.min(7000, Math.max(3000, (st.view.total || 16) * msStep()))); } finally { back(); }
    return true;
  },
});
})();
