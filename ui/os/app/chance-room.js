// STELLATE 88 app: THE SURFACE OF THE LESSONS ON RULES AND CHANCE (docs/THEORY-PLAN.md; the words are ui/spl/libraries/rules.spl,
// the lessons ui/spl/studios/theory-chance). One of the ten machines of os/music/chance.js goes round, and you change what it goes
// by: a count, a choice, a die thrown, a note put in. Every check is of what stands after it. The music follows at once and goes on;
// only where its length changes does it start again, from the first beat.
//   a step  set: { start: MACHINE, give: { its names } } or { give } to what stands     play: [the names you may touch now]
//           edit: true the picture takes your hand        show: [{ do: "set", name, value } | { do: "rule", name, at, to }]
//   checks  { chance: ... }, a name of their own, for a room asks every surface in turn: is { fact, value }   most { fact, n, word }   seen { name, n, word } values of a name tried   did { name, n, word }   kept
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, Doc = window.S88Doc, E = window.S88Edits, L = window.S88L, Q = window.S88Chance, W = window.S88World;
const step = () => /** @type {any} */ (A.roomStep()), mine = () => { const r = A.room(); return !!r && r.surface === 'chance' && !!U.room.id; };
const wait = (/** @type {number} */ ms) => new Promise(res => setTimeout(res, ms)), copy = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
/** the machine, its state, the song's tracks that play it; what you have tried and done in this step; cards that wait for the bar */
const st = { kind: '', v: /** @type {any} */ (null), laid: '', len: 0, tracks: /** @type {number[]} */ ([]), was: -1, kept: false, at: 0,
  seen: /** @type {Record<string, any[]>} */ ({}), did: /** @type {Record<string, number>} */ ({}), wait: /** @type {{ name: string, at?: number, to?: number }[]} */ ([]), before: /** @type {any} */ (null), seeds: /** @type {number[]} */ ([]), title: '' };
const machine = () => Q.machines[st.kind], facts = () => (st.v ? machine().facts(st.v) : {});
const write = (/** @type {Op[]} */ ops, /** @type {string} */ label) => { if (ops.length) Doc.dispatch(ops, { label, history: false }); };
const going = () => A.playing() || (!!A.chart && A.chart().state === 'PLAYING');
const go = () => { if (going()) return; if (!C.describe('transport.loop').on) C.exec('transport.loop', {}); C.exec('transport.play'); };
/** where the music is, in sixteenths from the start of what the machine plays, or null @returns {number | null} */
const place = () => { if (!A.playing() || !M.heardSteps || !st.len) return null; return M.heardSteps() % st.len; };
const list = (/** @type {number} */ t) => ['tracks', t, 'patterns', M.song.tracks[t].cur || 0, 'notes'];

/** what the machine makes, in the lesson's song. The same parts and the same length: only the notes change, and the music goes on */
function lay() {
  const q = machine().score(st.v), rec = q.rhythm ? /** @type {WorldThing} */ (Object.assign({ id: 'rhythm/mine/even' }, q.rhythm)) : null, parts = rec ? [] : q.parts, len = rec ? W.steps(rec) : q.len;
  const key = st.kind + (rec ? '' : parts.map((/** @type {any} */ p) => p.name).join()), same = st.laid === key, notes = (/** @type {any[]} */ l) => l.map(n => M.note(n));
  if (same && len === st.len) { write(rec ? [O.set(list(st.tracks[0]), notes(A.worldPattern(rec).notes))] : parts.map((/** @type {any} */ p, /** @type {number} */ i) => O.set(list(st.tracks[i]), notes(p.notes))), 'THE RULE CHANGED'); return; }
  const on = going(); if (on) C.exec('transport.stop');
  if (!same || rec) {
    A.setSong(JSON.stringify(A.INIT.song()), null, { label: st.title }); U.track = 0;
    if (rec) { const got = A.worldRhythmOps(M.song, rec); if (got) { write(got.ops, rec.name); st.tracks = [got.t]; } }
    // (each part is laid with a note in it, or a part that says nothing yet would have no track)
    else { const got = A.worldExampleOps(M.song, /** @type {any} */ ({ id: 'chance/mine/now', name: '', bpm: q.bpm, marks: [], parts: parts.map((/** @type {any} */ p) => ({ name: p.name, sound: p.sound, text: 'c4@16' })) })); if (got) write(got.ops, 'THE MACHINE'); st.tracks = parts.map((/** @type {any} */ p) => M.song.tracks.findIndex(t => t.name === p.name)); }
  }
  // (a section is whole bars: the patterns go round in it as often as it takes to come out even)
  if (!rec) { let d = M.song; const ops = /** @type {Op[]} */ ([]); parts.forEach((/** @type {any} */ p, /** @type {number} */ i) => { const l = E.replacePattern(d, st.tracks[i], d.tracks[st.tracks[i]].cur || 0, /** @type {any} */ ({ len, notes: p.notes })); ops.push(...l); d = O.applyAll(d, l); }); write(ops.concat(M.song.sections.map((_, k) => O.set(['sections', k, 'bars'], Math.min(256, Q.lcm(len, 16) / 16)))), 'THE RULE CHANGED'); }
  st.laid = key; st.len = len; U.room.track = U.track = st.tracks[0]; if (on) go();
}
const seen = (/** @type {string} */ name) => { const l = st.seen[name] = st.seen[name] || []; if (!l.includes(st.v[name])) l.push(st.v[name]); };
/** @param {string} name @param {number} value */
function set(name, value) { if (!Q.set(st.kind, st.v, name, value)) return false; seen(name); if (name === 'seed') number(); lay(); return true; }
const number = () => { if (st.v.seed != null) st.seeds = [st.v.seed, ...st.seeds.filter(x => x !== st.v.seed)].slice(0, 4); };
/** @param {string} name @param {number} [at] @param {number} [to] */
function act(name, at, to) {
  const m = machine(), f = m.acts[name]; if (!f || f(st.v, at, to) === false) return false;
  st.did[name] = (st.did[name] || 0) + 1; if (name === 'throw') number(); if (st.v.shift != null) seen('shift'); lay(); return true;
}
/** your own touch, heard at once @param {string} name @param {number} at */
function press(name, at) { const m = machine(), k = m.press && m.press(name, at); if (!k) return; const t = st.tracks[k[0]]; try { if (M.start) M.start(); M.noteOn(t, k[1], 100); setTimeout(() => { try { M.noteOff(t, k[1]); } catch (e) { /* no engine */ } }, 260); } catch (e) { /* no engine */ } }
/** a card waits for the bar line, as players do @param {string} name @param {number} [at] @param {number} [to] */
function play(name, at, to) { if (st.kind === 'cards' && A.playing()) { st.wait.push({ name, at, to }); return; } act(name, at, to); }
/** the bar line passed: the cards shown before it. Asked by the picture and by the check, so that it comes without a picture too */
function bar() { const p = place(); if (p == null) { while (st.wait.length) { const x = /** @type {any} */ (st.wait.shift()); act(x.name, x.at, x.to); } return; } const turned = Math.floor(p / 16) !== Math.floor(st.at / 16) || p < st.at; st.at = p; if (turned) while (st.wait.length) { const x = /** @type {any} */ (st.wait.shift()); act(x.name, x.at, x.to); } }

/** what a step starts from @param {any} x */
function begin(x) { if (!x || (!x.start && !x.give)) return; st.wait = []; if (x.start) { st.kind = x.start; st.v = machine().start(copy(x.give || {})); st.seeds = []; st.laid = ''; } else Object.assign(st.v, copy(x.give)); if (st.kind === 'row' && st.v.ask === 0) machine().pose(st.v); number(); lay(); }
const doing = (/** @type {any} */ x) => { if (x.do === 'set') return set(x.name, x.value); if (x.do === 'rule') { if (x.name === 'guess' && st.kind === 'row') return act('guess', st.v.ask); return act(x.name, x.at, x.to); } return false; };
/** the number of the die, where there is one: it goes with the name of what you keep */
const named = () => { const r = A.room(), n = String(r && r.thing || r && r.title || 'By rule'); return st.v && st.v.seed != null && st.kind !== 'row' ? n + ' ' + st.v.seed : n; };

A.chanceRoom = {
  now: () => ({ kind: st.kind, v: st.v, facts: facts(), knobs: st.v ? machine().knobs(st.v) : {}, waiting: st.wait.map(x => x.name), kept: st.kept, len: st.len, seeds: st.seeds.slice() }),
  at() { bar(); return place(); },
  /** what you have made, for your own song: a rhythm or an example of the shelf's form @returns {{ id?: string, thing: any }} */
  made() { const q = Q.thing(st.kind, st.v, st.kind === 'even' ? '' : named()); return q.pulses ? { thing: q } : { id: 'chance/mine/' + q.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), thing: q }; },
};

const live = () => mine() && !!st.v && U.room.phase !== 'show', acts = () => (st.v ? Object.keys(machine().acts) : []), knob = (/** @type {any} */ a) => st.v && machine().knobs(st.v)[String(a.name)];
C.defs('studios', [
  { id: 'chance.set', args: { name: 'str', value: 'num' }, label: 'CHANGE THE RULE', noIcon: 'its own name', tip: 'Give the machine of this lesson another number or choice, by the name of what changes', when: (c, a) => live() && (a.name == null || !!knob(a)), whyNot: () => (live() ? 'This machine has no such setting' : 'Open a lesson on rules and chance first'), gen: () => ({ name: st.v ? Object.keys(machine().knobs(st.v))[0] : 'steps', value: 1 }), run: (c, a) => { set(a.name, a.value); } },
  { id: 'chance.do', args: { name: 'str', at: 'int?', to: 'int?' }, label: 'DO IT', noIcon: 'its own name', tip: 'Do one thing the machine of this lesson can do: throw, swap, put a note in, show a card', when: (c, a) => live() && (a.name == null || acts().includes(a.name)), whyNot: () => (live() ? 'This machine cannot do that' : 'Open a lesson on rules and chance first'), gen: () => ({ name: acts()[0] || 'throw', at: 0, to: 0 }), run: (c, a) => { press(a.name, a.at); play(a.name, a.at, a.to); } },
  { id: 'chance.seed', args: { value: 'int?' }, label: 'NEW NUMBER', icon: 'random', tip: 'Throw again with a new number, or go back to one: the same number gives the same music', when: () => live() && st.v.seed != null && acts().includes('throw'), whyNot: () => 'Nothing here is left to chance', gen: () => ({ value: 88 }), run: (c, a) => { if (a.value == null) act('throw'); else set('seed', a.value); } },
  { id: 'chance.keep', args: {}, label: 'ADD TO MY SONG', icon: 'check', tip: 'Put what the rule has made in the song you came from', when: () => mine() && !!st.v, whyNot: () => 'Open a lesson on rules and chance first', gen: () => ({}), run: () => { st.kept = true; } },
]);

/** @param {any} c @returns {RoomScore | null | undefined} */
function scoreOf(c) {
  const n = A.roomCount, word = (/** @type {any} */ q) => String(q.word || '').toUpperCase();
  if (c.most) return n(Number(facts()[c.most.fact]) || 0, c.most.n, word(c.most));
  if (c.seen) return n((st.seen[c.seen.name] || []).filter((/** @type {number} */ x) => x >= 0).length, c.seen.n, word(c.seen));
  if (c.did) return n(st.did[c.did.name] || 0, c.did.n, word(c.did));
  return undefined;
}
A.roomKinds.chance = /** @type {any} */ ({
  replay: true, // (each step can be set up by itself: a lesson left half way is taken up where it was)
  async open(/** @type {any} */ room) {
    if (A.playing()) C.exec('transport.stop'); await Promise.all([A.worldReady(), L.presetsReady('kits'), L.presetsReady('patches')]);
    // (what you did is there to be heard until you press Next: the next step often starts the machine from somewhere else)
    for (const x of room.lesson) if (x.check && !x.keep && x.check.listened == null) x.check = { ...x.check, waits: true };
    Object.assign(st, { kind: '', v: null, laid: '', was: -1, kept: false, wait: [], seeds: [], title: room.title }); A.setSong(JSON.stringify(A.INIT.song()), null, { label: room.title });
  },
  step() {
    const k = U.room.step, l = A.room().lesson; U.room.busy++;
    try { if (k !== st.was + 1 && k !== st.was || k === 0) { let from = k; while (from > 0 && !(l[from].set && l[from].set.start)) --from; for (let i = from; i < k; ++i) { begin(l[i].set); (l[i].show || []).forEach(doing); } }
      if (k !== st.was || k === 0) begin(l[k].set);
      // (the last step left with nothing of yours in it, the one before it skipped: then there is what it would have shown)
      if (l[k].keep && k === st.was + 1 && !U.room.done[k - 1]) (l[k - 1].show || []).forEach(doing); if (l[k].keep && st.v.parts) { st.v.one = 0; lay(); } } finally { U.room.busy--; }
    st.was = k;
  },
  begin() { st.did = {}; st.seen = {}; st.kept = false; if (st.v) { if (st.v.was !== undefined) st.v.was = null; for (const k of Object.keys(machine().knobs(st.v))) seen(k); } },
  keep() {
    const was = copy({ kind: st.kind, v: st.v, laid: st.laid, len: st.len, tracks: st.tracks, seeds: st.seeds });
    return () => { Object.assign(st, was); st.wait = []; if (st.tracks.length) U.room.track = st.tracks[0]; };
  },
  loop() { go(); },
  met(/** @type {any} */ x) { const c = x.chance; if (!c) return undefined; if (st.wait.length) bar(); if (c.is) return facts()[c.is.fact] === c.is.value; if (c.kept) return st.kept; const s = scoreOf(c); return s ? s.ok : undefined; },
  score(/** @type {any} */ x) { const c = x.chance; if (!c) return undefined; const s = c.is || c.kept ? null : scoreOf(c); return s && s.need < 2 ? null : s; },
  async act(/** @type {any} */ x) {
    if (!mine() || (x.do !== 'set' && x.do !== 'rule')) return false; go(); await wait(350); doing(x); await wait(x.ms || 500); return true;
  },
});
})();
