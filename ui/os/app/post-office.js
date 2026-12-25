// STELLATE 88 core: THE POST OFFICE's commands (docs/POST-OFFICE.md). The people and the letters are in the engine
// (src/stellate88/PostOffice.h), in the insert POST OFFICE. Its knobs are insert.param's, one undo step each. What a
// hand does here (the bell, a letter moved, the snail) is played, not written: it does not change the song. No drawing.
(function () {
'use strict';
const M = window.S88, A = /** @type {any} */ (window.S88App), C = window.S88C, O = window.S88Ops;
const NAME = 'POST OFFICE', COLS = 8, ROWS = 4;
const DOES = /** @type {const} */ (['SAW', 'RETURN', 'NEXTDOOR', 'SNAIL', 'CLOSING', 'LOST']);
const DOES_TIPS = /** @type {Record<string, string>} */ ({
  SAW: 'Miss Frith saws the newest letter into four',
  RETURN: 'Miss Frith turns the newest letter round and returns it to sender',
  NEXTDOOR: 'Len leaves the newest letter with the wrong neighbour',
  SNAIL: 'Miss Frith posts the snail, and with it all the highs it has eaten',
  CLOSING: 'Len takes everything on the wall at once, a sixteenth apart',
  LOST: 'The letter behind the wall is found and goes out on the next beat',
});

const off = (/** @type {Insert} */ x) => x.on === 0;
/** where the song's post office is: {t, slot}, on track t, or on the first track that has one. Of two on a track, the first that is on (the engine's status is that one's) @param {Song} s @param {number} [t] */
const office = (s, t) => {
  for (let k = t ?? 0; k < (t == null ? s.tracks.length : t + 1); ++k) {
    const slot = s.tracks[k] ? A.inserts(s.tracks[k]).reduce((/** @type {number} */ found, /** @type {Insert} */ x, /** @type {number} */ i, /** @type {Insert[]} */ l) => (x && x.type === NAME && (found < 0 || (off(l[found]) && !off(x))) ? i : found), -1) : -1;
    if (slot >= 0) return { t: k, slot };
  }
  return null;
};
/** the one meant: on the track asked for, else on the selected one, else the song's first @param {Song} s @param {number} [t] */
const which = (s, t) => (t != null ? office(s, t) : office(s, A.U.track) || office(s));
A.postOffice = which;
/** what the engine last said of it, or null @param {Song} s @param {number} [t] */
A.postNow = (s = M.song, t) => { const at = which(s, t); return (at && /** @type {any} */ (M).postNow?.[at.t]) || null; };
A.postDoes = DOES;

const open = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!which(c.s, a.t);
const NONE = 'Open a post office on a track first';
const inWall = (/** @type {any} */ row, /** @type {any} */ col) => row >= 0 && row < ROWS && col >= 0 && col < COLS && row % 1 === 0 && col % 1 === 0;
const NOHOLE = 'The wall has rows 0 to 3 and holes 0 to 7';
const hole = (/** @type {number} */ row, /** @type {number} */ col) => row * COLS + col;
/** a hand on the counter: straight to the engine @param {CommandCtx} c @param {CommandArgs} a @param {string} what @param {any[]} more */
const act = (c, a, what, ...more) => {
  const at = which(c.s, a.t);
  if (!at) return null;
  M.flush();
  return Promise.resolve(M.start ? M.start() : null).then(() => M.call('postAct', at.t, at.slot, what, ...more)).then(() => null);
};
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const needs = (/** @type {CommandCtx} */ c) => (which(c.s) ? null : ['post.use', {}]);
const roomOn = (/** @type {Song} */ s, /** @type {number} */ t) => (s.tracks[t] ? A.insertFree(A.inserts(s.tracks[t])) : -1);
const hand = { when: open, whyNot: NONE, needs };

C.defs('mix', [
  { id: 'post.use', args: { t: 'int?' }, label: 'OPEN A POST OFFICE', icon: 'fx:' + NAME, writes: ['tracks'],
    tip: 'Put a post office on this track: every note is posted and delivered later',
    when: (c, a) => { const t = a.t ?? c.t, k = roomOn(c.s, t); return !office(c.s, t) && k >= 0 && k < A.insMax({ t }); },
    whyNot: (c, a) => { const t = a.t ?? c.t; return !c.s.tracks[t] ? 'Say which track: t=2' : office(c.s, t) ? 'This track has a post office' : 'Three inserts at most'; },
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length) }),
    run: (c, a) => {
      const t = a.t ?? c.t, k = roomOn(c.s, t);
      return A.insOps(c.s, { t }, (/** @type {Insert[]} */ l) => { while (l.length < k) l.push(M.insert({ type: 'OFF' })); l[k] = M.insert({ type: NAME }); return l; });
    } },
  { id: 'post.bell', args: { t: 'int?' }, label: 'RING THE BELL', icon: 'noteHit', ...hand,
    tip: 'Ring the bell on the counter. It is posted like anything else', gen: () => ({}), run: (c, a) => act(c, a, 'BELL') },
  { id: 'post.put', args: { row: 'int', col: 'int', t: 'int?' }, label: 'PUT IN A HOLE', icon: 'pencil', needs,
    tip: 'Put a copy of the newest letter in a pigeonhole, to be heard when Len comes to it',
    when: (c, a) => open(c, a) && inWall(a.row, a.col), whyNot: (c, a) => (open(c, a) ? NOHOLE : NONE),
    gen: (_c, r) => ({ row: rnd(r, ROWS), col: rnd(r, COLS) }), run: (c, a) => act(c, a, 'PUT', hole(a.row, a.col)) },
  { id: 'post.move', args: { row: 'int', col: 'int', toRow: 'int', toCol: 'int', t: 'int?' }, label: 'MOVE A LETTER', icon: 'hand', needs,
    tip: 'Move what is in a pigeonhole to another, so that it is heard then',
    when: (c, a) => open(c, a) && inWall(a.row, a.col) && inWall(a.toRow, a.toCol), whyNot: (c, a) => (open(c, a) ? NOHOLE : NONE),
    gen: (_c, r) => ({ row: rnd(r, ROWS), col: rnd(r, COLS), toRow: rnd(r, ROWS), toCol: rnd(r, COLS) }),
    run: (c, a) => act(c, a, 'MOVE', hole(a.row, a.col), hole(a.toRow, a.toCol)) },
  { id: 'post.snail', args: { row: 'int', col: 'int', t: 'int?' }, label: 'MOVE THE SNAIL', icon: 'hand', needs,
    tip: 'Put the snail in a pigeonhole. It eats the highs of what it finds there',
    when: (c, a) => open(c, a) && inWall(a.row, a.col), whyNot: (c, a) => (open(c, a) ? NOHOLE : NONE),
    gen: (_c, r) => ({ row: rnd(r, ROWS), col: rnd(r, COLS) }), run: (c, a) => act(c, a, 'SNAIL', hole(a.row, a.col)) },
  { id: 'post.do', args: { id: 'str', t: 'int?' }, label: 'MAKE A MISTAKE', icon: 'dice', needs,
    tip: (_c, a) => DOES_TIPS[String(a.id)] || 'Have one of the six mistakes made now, by hand',
    opts: () => DOES.map(id => ({ label: id, value: id })),
    when: (c, a) => open(c, a) && DOES.includes(a.id), whyNot: (c, a) => (open(c, a) ? 'No mistake called ' + a.id : NONE),
    gen: (_c, r) => ({ id: DOES[rnd(r, DOES.length)] }), run: (c, a) => act(c, a, 'DO', a.id) },
  { id: 'post.nextDoor', args: { track: 'int?', t: 'int?' }, label: 'NEXT DOOR', icon: 'mixRoute', writes: ['tracks'], needs,
    tip: 'The track whose instrument plays what is left with the wrong neighbour. Without a track, none does',
    get: (c, a) => { const at = which(c.s, a.t); return at ? (A.inserts(c.s.tracks[at.t])[at.slot].p[6] || 0) - 1 : -1; },
    when: (c, a) => { const at = which(c.s, a.t); return !!at && (a.track == null || a.track < 0 || (!!c.s.tracks[a.track] && a.track !== at.t)); },
    whyNot: (c, a) => (!open(c, a) ? NONE : c.s.tracks[a.track] ? 'A track cannot be its own neighbour' : 'No such track'),
    gen: (c, r) => { const at = which(c.s), k = rnd(r, c.s.tracks.length); return { track: at && k === at.t ? -1 : k }; },
    run: (c, a) => {
      const at = /** @type {{ t: number, slot: number }} */ (which(c.s, a.t)), to = a.track == null || a.track < 0 ? 0 : a.track + 1;
      return A.insOps(c.s, { t: at.t }, (/** @type {Insert[]} */ l) => {
        const p = (l[at.slot].p || []).slice(), def = M.insert({ type: NAME }).p;
        while (p.length < def.length) p.push(def[p.length]);
        p[6] = to;
        l[at.slot] = { ...l[at.slot], p };
        return l;
      });
    } },
]);
})();
