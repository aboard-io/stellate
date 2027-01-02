// A SET PLAYED BY HAND: which clip each track plays, and what comes at the next bar. The page's grid of clips (ui/daw-live.js), a
// controller's pads (ui/os/core/control-surface.js) and a script do it by the same three commands. All of it waits for the bar.
//   live.scene i     a part, whole. Pressed again while it waits, it comes without what was taken away by hand
//   live.clip t i    one track's clip of a part. Pressed while it plays, it goes away; pressed while it waits, it does not come after
//                    all. With nothing playing, it plays alone
//   live.record on   what is played from here on is kept, bar by bar; off: it stops, and the bars become the arrangement (arrange.take)
//   live.end         everything stops at the bar, and its echoes ring for one bar more. Pressed again while it waits: it goes on. A clip
//                    pressed while it waits stays, and only the others go: a drop
//
// U.live = { scene, part, away, pats, at, due, was, engine, muted, asked, end }: the part that plays whole (-1: none), the last one pressed,
// the tracks taken away since; the pattern each track plays (-1: none) and the part it was pressed
// in; the bar this begins, and what plays till then; what the engine has on each track; how a track's mute was before the set, where
// the set changed it; the mutes on their way; and the end that waits. null: nobody plays a set.
//
// The engine can begin a pattern at a bar, but it can't rest one track. So the track is muted there, by a motion that jumps (the engine
// does it, on time), and the song is told once the bar has come. When the set is over, each mute is as it was before.
(function () {
'use strict';
const C = window.S88C, O = window.S88Ops, M = window.S88, A = window.S88App, E = window.S88Edits, Doc = window.S88Doc, U = window.S88State.U;
const BAR = 16, EARLY = 0.25; // (in steps. EARLY: what is heard is a little behind the engine, and the mute has to be there before the bar)
/** @typedef {{ scene: number, part: number, away: number[], pats: number[], at: number[], due: number, was: any, engine: number[], muted: Record<number, number>, asked: Record<number, number>, end: boolean, ran?: boolean }} Live */

const now = () => /** @type {Live | null} */ (/** @type {any} */ (U).live);
/** what is being kept: the bars so far, each the pattern every track played, and the bar that it began at @type {{ bars: number[][], from: number | null } | null} */
let kept = null;
C.engine.hold('live set kept', { get: () => kept && { from: kept.from, bars: kept.bars.slice() }, put: (/** @type {typeof kept} */ v) => { kept = v; }, passing: true });
/** a clock of its own while a set is played: the bar comes on any page, and on one that is not seen @type {any} */
let clock = 0;
const put = (/** @type {Live | null} */ l) => {
  /** @type {any} */ (U).live = l;
  if (l && !clock && !C.engine.trying) { clock = setInterval(() => { tick(); }, 40); clock.unref?.(); } // (in node it keeps nobody waiting)
  if (!l && clock) { clearInterval(clock); clock = 0; }
};
const barNow = () => (M.heardSteps ? M.heardSteps() : 0) / BAR;
const own = (/** @type {number} */ i, /** @type {number} */ t) => M.song.scenes[i]?.pats[t] ?? -1;
const param = (/** @type {number} */ t) => M.paramIndex(`t${t + 1}_mute`);
/** the parts that the song plays, each once, as they come in it */
const list = () => [...new Set(M.song.sections.map(x => E.sceneIndex(M.song, x.scene)))].filter(i => i >= 0);

/** mutes written in the song because the set has come to them: nothing to undo @param {Record<number, number>} to track: 0 or 1 */
function mute(to) {
  const ops = Object.entries(to).filter(([t, v]) => M.song.tracks[+t] && !!M.song.tracks[+t].mute !== !!v).map(([t, v]) => O.set(['tracks', +t, 'mute'], v));
  if (ops.length) Doc.dispatch(ops, { label: 'LIVE', history: false, played: true });
}
/** the set is over: each mute is as it was */
function clear() {
  const l = now(); if (!l) return;
  put(null);
  for (const t of Object.keys(l.asked)) M.motionStop(param(+t));
  mute(l.muted);
}
/** the song has stopped: so has the set, and what was kept of it is the arrangement */
function over() { clear(); if (kept) C.exec('live.record', { on: false }); }
/** a set begins over what plays now: the part, less what is muted @returns {Live} */
function begin() {
  const s = M.song, i = A.playingScene(), engine = s.tracks.map((_, t) => own(i, t));
  return { scene: i, part: i, away: [], pats: engine.map((p, t) => (s.tracks[t].mute ? -1 : p)), at: s.tracks.map(() => i), due: 0, was: null, engine, muted: {}, asked: {}, end: false };
}
/** what is heard in this bar is kept, and in any bar that went by unseen @param {number} bar */
function keep(bar) {
  if (!kept || !A.playing()) return;
  const n = Math.floor(bar), now = sounds(bar); kept.from ??= n;
  const at = n - kept.from; if (at < 0 || at >= 4096) return;
  while (kept.bars.length <= at) kept.bars.push(now);
  kept.bars[at] = now;
}
/** what has come by now @param {number} [bar] @returns {boolean} did anything? */
function tick(bar = barNow()) {
  const l = now(); if (!l) return false;
  if (!A.playing()) { if (!l.ran) return false; over(); return true; } // (the engine takes a moment to start: a set that has not been heard is not over)
  l.ran = true; keep(bar);
  const come = !!l.was && bar >= l.due;
  if (come) { const asked = l.asked; put({ ...l, was: null, asked: {} }); mute(asked); }
  const q = /** @type {Live} */ (now());
  if (q.end && !q.was && bar >= q.due + 1) { A.transport('STOP'); over(); return true; }
  // (a mute pressed beside the grid, meanwhile)
  const pats = q.pats.map((p, t) => (t in q.asked ? p : M.song.tracks[t]?.mute ? -1 : p < 0 ? q.engine[t] ?? -1 : p));
  if (!O.equal(pats, q.pats)) { put({ ...q, pats, scene: -1 }); return true; }
  return come;
}
/** what comes at the next bar, asked of the engine: PATS is what each track is to play. A pattern it has already is left to run
 * @param {Live} l @param {Partial<Live>} to @param {number[]} [has] what the engine will have there, if a whole part was launched */
function aim(l, to, has) {
  const bar = barNow(), due = Math.floor(bar) + 1, pats = /** @type {number[]} */ (to.pats), engine = (has || l.engine).slice(), muted = { ...l.muted }, asked = { ...l.asked };
  pats.forEach((p, t) => {
    if (p >= 0 && engine[t] !== p) { C.exec('pattern.queue', { t, value: p, light: true }); engine[t] = p; }
    const is = M.song.tracks[t].mute ? 1 : 0, want = p < 0 ? (engine[t] >= 0 ? 1 : is) : 0;
    if (want === (t in asked ? asked[t] : is)) return;
    if (want === is) { delete asked[t]; M.motionStop(param(t)); return; }
    if (!(t in muted)) muted[t] = is;
    asked[t] = want;
    const at = Math.max(0, (due - bar) * BAR - EARLY);
    M.motion(param(t), [{ t: 0, v: is }, { t: Math.max(0, at - 0.01), v: is }, { t: at, v: want }], 'ONCE');
  });
  put({ ...l, scene: -1, end: false, ...to, pats, due, was: l.was || { pats: l.pats, at: l.at, scene: l.scene }, engine, muted, asked });
}

/** a part, whole. What is muted by a hand, and not by the set, stays so @param {number} i */
function scene(i) {
  tick(); if (!A.playing()) clear();
  if (U.controls.mode === 'clips') U.controls.bar = /** @type {any} */ (window).S88ControlSurface.pageOf(i); // (its clips come under the pads)
  const s = M.song, has = s.tracks.map((_, t) => own(i, t)), at = has.map(() => i), l = A.playing() ? now() || begin() : null;
  const waits = !!l?.was && l.part === i, less = waits && l.scene === i ? l.away : [], again = l?.part === i, heard = has.map((p, t) => (less.includes(t) || s.tracks[t].mute && !(l && t in l.muted) ? -1 : p));
  const missing = again && heard.some((p, t) => p !== l.pats[t]); // (it plays, and the rest of it joins: nothing begins again)
  if (!missing) C.exec('scene.launch', { i, light: true });
  if (l) aim(l, { scene: less.length ? -1 : i, part: i, pats: heard, at }, missing ? undefined : has);
  else put({ scene: i, part: i, away: [], pats: heard, at, due: 0, was: null, engine: has, muted: {}, asked: {}, end: false });
}
/** one clip: it comes, it goes, or it does not come after all @param {number} t @param {number} i */
function clip(t, i) {
  tick();
  const s = M.song, p = own(i, t);
  if (!A.playing()) { clear(); // (alone: the rest of its part is muted from the start)
    const pats = s.tracks.map((_, u) => (u === t ? p : -1)), engine = s.tracks.map((_, u) => own(i, u)), muted = /** @type {Record<number, number>} */ ({}), to = /** @type {Record<number, number>} */ ({});
    s.tracks.forEach((tr, u) => { const v = u === t ? 0 : engine[u] >= 0 ? 1 : tr.mute ? 1 : 0; if (v !== (tr.mute ? 1 : 0)) { muted[u] = tr.mute ? 1 : 0; to[u] = v; } });
    mute(to); M.flush(); C.exec('scene.launch', { i, light: true });
    put({ scene: -1, part: i, away: [], pats, at: pats.map(() => i), due: 0, was: null, engine, muted, asked: {}, end: false }); return;
  }
  const l = now() || begin(), pats = l.pats.slice(), at = l.at.slice(), was = l.was;
  if (pats[t] === p && at[t] === i) { const back = was && !(was.pats[t] === p && was.at[t] === i); pats[t] = back ? was.pats[t] : -1; at[t] = back ? was.at[t] : i; }
  else { pats[t] = p; at[t] = i; }
  aim(l, { pats, at, away: l.away.filter(u => u !== t).concat(pats[t] < 0 && (was || l).pats[t] >= 0 ? [t] : []) });
}
/** the end, or not after all, or (while the echoes ring) at once */
function end() {
  tick();
  const l = now() || begin();
  if (l.end && l.was) return aim(l, { pats: l.was.pats, at: l.was.at, scene: l.was.scene });
  if (l.end) { A.transport('STOP'); return clear(); }
  aim(l, { pats: l.pats.map(() => -1), end: true });
}
/** the pattern that each track is heard to play now. -1: none @param {number} [bar] */
const sounds = (bar = barNow()) => { const l = now(), q = l && l.was && bar < l.due ? l.was : l; return M.song.tracks.map((_, t) => (q ? q.pats[t] : -1)); };
/** a clip: 'on' while it plays, 'next' when it comes at the bar, 'off' when it goes there, else '' @param {number} t @param {number} i */
function state(t, i) {
  const l = now(), p = own(i, t); if (!l || p < 0) return '';
  const is = (/** @type {any} */ q) => q.pats[t] === p && q.at[t] === i;
  return !l.was ? (is(l) ? 'on' : '') : is(l.was) ? (is(l) ? 'on' : 'off') : is(l) ? 'next' : '';
}
/** when a thing comes, for who asked by a script: the bars counted from 1 @param {string} what */
const told = what => { const l = now(); return l?.was ? `${what} at bar ${l.due + 1}` : what; };
const nice = (/** @type {string} */ s) => window.S88Settings.nice(s);
A.live = { recording: () => (kept ? kept.bars.length : null), now, list, tick, clear, over, sounds, state, own };

/** the reply of a command, and it is on the controller's own screen when that plays the clips: the eyes are there @param {string} text */
const reply = text => {
  const q = U.controls;
  if (q.mode === 'clips') { q.said = text; q.spoke = (q.spoke + 1) % 1e6; }
  return text;
};
C.defs('global', [
  { id: 'live.scene', args: { i: 'int' }, label: 'PLAY A PART', icon: 'scene', words: ['launch', 'scene', 'drop'], tip: 'The part begins at the next bar, or now when nothing plays. Press it again while it waits, and it comes without what you took away',
    when: (c, a) => !!c.s.scenes[a.i], whyNot: c => `The song has ${c.s.scenes.length} parts`, gen: (c, r) => ({ i: Math.floor(r() * c.s.scenes.length) }), run: (c, a) => { scene(a.i); const l = /** @type {Live} */ (now()), out = c.s.tracks.flatMap((x, t) => (own(a.i, t) >= 0 && l.pats[t] < 0 ? [nice(x.name) + (l.away.includes(t) ? '' : ', which is muted')] : [])); return reply(told(nice(c.s.scenes[a.i].name)) + (out.length ? '. Without ' + out.join(' and ') : '')); } },
  { id: 'live.clip', args: { t: 'int', i: 'int' }, label: 'PLAY A CLIP', icon: 'play', words: ['launch', 'layer', 'bring in', 'take away'], tip: 'One track of a part comes at the next bar. Again: it goes. With nothing playing, it plays alone',
    when: (c, a) => !!c.s.tracks[a.t]?.patterns[own(a.i, a.t)], whyNot: (c, a) => (!c.s.tracks[a.t] ? `The song has ${c.s.tracks.length} tracks` : !c.s.scenes[a.i] ? `The song has ${c.s.scenes.length} parts` : 'The track rests in this part'),
    gen: (c, r) => { const t = Math.floor(r() * c.s.tracks.length), l = c.s.scenes.flatMap((_, i) => (own(i, t) >= 0 ? [i] : [])); return l.length ? { t, i: l[Math.floor(r() * l.length)] } : null; }, run: (c, a) => { clip(a.t, a.i); const l = /** @type {Live} */ (now()), how = state(a.t, a.i), who = nice(c.s.tracks[a.t].name); return reply(l.was && !how ? who + ' stays out' : l.was && how === 'on' ? who + ' stays in' : told(who + (how === 'off' ? ' out' : ' in'))); } },
  { id: 'live.record', args: { on: 'bool?' }, label: () => (kept ? 'STOP AND KEEP IT' : 'RECORD A REMIX'), short: 'RECORD', icon: 'rec', words: ['remix', 'capture', 'keep what I play'], writes: ['scenes', 'sections', 'automation', 'tracks.*.cur'],
    tip: 'Keep what is played from here on, bar by bar. Again: it stops, and what was played is the arrangement',
    on: () => !!kept, when: c => !!kept || list().length > 0, whyNot: 'The song has no parts to play', gen: () => ({}),
    run: (c, a) => {
      if ((a.on ?? !kept) === !!kept) return C.SAME;
      if (!kept) { kept = { bars: [], from: null }; if (!A.playing() || !now()) C.exec('live.scene', { i: A.playing() ? A.playingScene() : list()[0] }); return reply('It is kept from here on'); }
      const bars = kept.bars; kept = null;
      while (bars.at(-1)?.every(p => p < 0)) bars.pop(); // (the silence at the end)
      if (A.playing()) C.exec('transport.stop'); clear();
      if (bars.length < 2) return reply('Nothing was recorded');
      C.exec('arrange.take', { bars }); return reply('What you played is the arrangement now'); } },
  { id: 'live.end', args: {}, label: 'END', icon: 'stop', words: ['finish', 'stop at the bar', 'last bar'], tip: 'Everything stops at the next bar, and the echoes ring out. Again: it goes on. A clip pressed before the bar stays, and the rest goes',
    when: () => A.playing(), whyNot: 'Start the song first', on: () => !!now()?.end, gen: () => ({}), run: () => { const was = !!now()?.end; end(); return reply(was ? (now() ? 'It goes on' : 'Stopped') : told('The end')); } },
]);

// ======================================================================= what the set could do now
C.hints('live', c => {
  const l = now(), parts = list(); if (!parts.length || !l && !U.controls.clips && U.controls.mode !== 'clips') return [];
  const name = (/** @type {number} */ t) => nice(c.s.tracks[t].name), part = (/** @type {number} */ i) => nice(c.s.scenes[i].name), first = (/** @type {number} */ i) => c.s.tracks.findIndex((_, t) => own(i, t) >= 0);
  if (!A.playing() || !l) { const i = parts[0], t = first(i); return t < 0 ? [] : [{ command: 'live.clip', args: { t, i }, why: `Begin with the ${name(t)} alone.` }, { command: 'live.scene', args: { i }, why: `Or with all of ${part(i)}.` }]; }
  const last = l.end && l.was ? l.was.pats.findLastIndex((/** @type {number} */ p) => p >= 0) : -1;
  if (last >= 0) return [{ command: 'live.clip', args: { t: last, i: l.was.at[last] }, why: `Only the ${name(last)} stays: a drop.` }, { command: 'live.end', args: {}, why: 'It goes on after all.' }];
  if (l.end) return [{ command: 'live.end', args: {}, why: 'Stop the echoes now.' }];
  const at = l.at[l.pats.findIndex(p => p >= 0)] ?? l.at[0], more = c.s.tracks.findIndex((_, t) => l.pats[t] < 0 && own(at, t) >= 0 && !l.away.includes(t) && !c.s.tracks[t].mute), on = l.pats.findIndex(p => p >= 0), next = parts[parts.indexOf(at) + 1], /** @type {any[]} */ out = [];
  // (what was taken away: back with the whole part, or left out of the one that waits)
  const gone = l.away.filter(t => own(l.part, t) >= 0).map(name).join(' and ');
  if (gone && (l.scene === l.part ? l.was : !l.was)) out.push({ command: 'live.scene', args: { i: l.part }, why: l.was ? `Again: ${part(l.part)} without ${gone}.` : `All of ${part(l.part)}, with ${gone}.` });
  if (more >= 0) out.push({ command: 'live.clip', args: { t: more, i: at }, why: `${name(more)} could come in.` });
  else if (on >= 0) out.push({ command: 'live.clip', args: { t: on, i: l.at[on] }, why: `Without the ${name(on)} there is room.` });
  if (next != null) out.push({ command: 'live.scene', args: { i: next }, why: `${part(next)} comes next in the song.` });
  out.push({ command: 'live.end', args: {}, why: 'It stops at the bar and rings out.' });
  return out;
});
})();
