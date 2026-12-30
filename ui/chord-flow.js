// THE CHORDS ALONG TIME, IN THE HAND: what the row over the song (ui/daw-rows.js) and the flow at the top of the chord editor
// (ui/room-harmony.js) have in common. Both show the chords of a part on its beats, and in both a chord is chosen, moved, made
// longer, turned, copied, added to and taken out in the same way, by a hand, a finger or the keyboard. Every one of them is a
// command, and one step to undo. The chord that is chosen is S88State.U.chords { p, sel }, so the two always agree.
// Defines window.S88ChordFlow: a function of the page's helpers (g).
(function (W) {
'use strict';
const msg = W.S88L10n.t, M = W.S88, A = W.S88App, H = W.S88Chords, Why = W.S88ChordWhy, P = W.S88Plain, { menu } = P;
const S = () => M.song, chosen = W.S88State.U.chords, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const FAR = 6, TURN = 24; // px: how far a hand goes before it means it, and from one inversion to the next
let gestures = 0;

W.S88ChordFlow = g => {
const { U, act, say } = g;
/** while a line is in the hand: the chords as they would be if it were let go now. The song has them once it is @type {{ id: string, list: any[] } | null} */ let trying = null;
/** the chords of a progression, as they are to be drawn */
const shown = pr => !pr ? [] : trying?.id === pr.id ? trying.list : pr.chords;

// ======================================================================= the chords of a part
/** the chords part K plays, and where. turns: they go round again before the part ends, so the last of them leads to the first */
function of(k = U.k) {
  const s = S(), scene = g.sceneAt(k) || {}, p = Math.max(0, s.progs.findIndex(x => x.id === scene.prog)), pr = s.progs[p];
  const list = shown(pr), total = list.reduce((a, c) => a + (c.beats || 4), 0), room = s.sections[k] ? g.secBars(s.sections[k]) * 4 : total;
  const shares = !pr ? [] : s.sections.map((_, j) => j).filter(j => { const id = (g.sceneAt(j) || {}).prog; return (s.progs.find(x => x.id === id) || s.progs[0]) === pr; });
  return { k, p, pr, list, total, room, shares, turns: total > 0 && total < room };
}
/** which of them is chosen: the first, while the chosen one is of other chords */
const at = c => chosen.p === c.p ? clamp(chosen.sel, 0, Math.max(0, c.list.length - 1)) : 0;
const starts = H.starts;
const name = ch => Why.name(ch, S());
/** its inversion in words, and what its lowest note does there: "1st inversion, bass steps up to F". Nothing for a chord on its root */
function turnOf(c, i) {
  const ch = c.list[i]; if (!ch || ch.voicing || ch.bass || !ch.inv) return null;
  /** @type {Record<string, string>} */
  const TURNS = { root: 'harmony-turn-root', first: 'harmony-turn-first', second: 'harmony-turn-second', third: 'harmony-turn-third' };
  const v = Why.inversions(c.list, S(), i, c).find(x => x.on);
  return v ? { short: msg(TURNS[v.turn] || 'harmony-turn-root'), brief: msg('harmony-turn-and-why', { turn: msg(TURNS[v.turn] || 'harmony-turn-root'), why: W.S88L10n.fromKey(v.why.brief, v.why.a) }), v } : null;
}

// ======================================================================= hearing
let next = 0;
const sound = notes => { M.start(); A.hearNotes(notes, S()); };
/** a chord as it lies among its neighbours */
function hear(c, i) { clearTimeout(next); const v = H.voiced(c.list, S())[i]; if (v) sound(v.notes); }
/** the chord before it, and then this one: a move is heard as a move */
function hearMove(list, i, before) {
  clearTimeout(next);
  const V = H.voiced(list, S()); if (!V[i]) return;
  if (!V[before]) return sound(V[i].notes);
  sound(V[before].notes); next = setTimeout(() => sound(V[i].notes), 600);
}

// ======================================================================= what is said once it is done
/** what an edit in the song's row does out of sight: a part that ends before its chords do, and the other parts that play them */
function tell(c) {
  if (c.total > c.room && c.list.length) return say(msg('chords-run-past', { part: g.secName(c.k), bars: c.room / 4, lost: c.total - c.room }));
  if (c.shares.length > 1) say(msg('chords-changed-in', { count: c.shares.length, parts: W.S88L10n.list([...new Set(c.shares.map(g.secName))]) }));
}

// ======================================================================= the edits
/** chosen, and heard */
function pick(k, i, quiet) {
  const c = of(k); if (!c.list[i]) return;
  U.k = k; A.U.arrange.at = k; Object.assign(chosen, { p: c.p, sel: i });
  if (!quiet) hear(c, i);
  g.paint();
}
/** taken out. The chord before it goes on in its time, so that the rest stay on their bars; close: they move up instead */
function remove(k, i, close) {
  const c = of(k);
  if (c.list.length < 2) return say(msg('chords-one-is-left'));
  Object.assign(chosen, { p: c.p }); act('chord.remove', { p: c.p, i, fill: !close });
}
/** the beats of a bar in this song */
const barLong = () => W.S88Piece.metre(S()).bar / 4;
/** a length as a hand means it: whole beats, halves of a bar (a bar of three holds two chords alike), or half of what it was */
const meant = (n, was) => { const half = barLong() / 2, near = [Math.round(n), Math.round(n / half) * half, was / 2].filter(x => x > 0); return near.sort((a, b) => Math.abs(n - a) - Math.abs(n - b))[0] || 1; };
const beats = (k, i, n, id, was = 0) => { const c = of(k), now = c.list[i]?.beats || 4, to = clamp(meant(n, was), 0.25, 64); Object.assign(chosen, { p: c.p, sel: i }); return to !== now && act('chord.beats', { p: c.p, i, beats: to }, id); };
/** the change after a chord a beat later or sooner, or less where there is no room for a beat. Never so far that a chord is gone */
function nudge(k, i, d, id) {
  const c = of(k), { line } = H.around(c.list, i); Object.assign(chosen, { p: c.p, sel: i });
  for (const by of [1, 0.5, 0.25]) { const now = H.moveLine(c.list, i, H.beat(line + d * by)); if (now?.length === c.list.length) return act('chord.line', { p: c.p, i, at: H.beat(line + d * by) }, id); }
  return say(msg('chords-no-shorter'));
}
/** (beats: what chord.beats takes) */
const LONGEST = 64;
/** a beat of time put in after a chord, or taken out: what comes after it moves along */
const stretch = (k, i, d, id) => { const c = of(k), to = (c.list[i].beats || 4) + d; Object.assign(chosen, { p: c.p, sel: i }); return to < H.LEAST || d > 0 && to > LONGEST ? say(msg('chords-no-shorter')) : act('chord.beats', { p: c.p, i, beats: to }, id); };
/** two of it, at a beat of the progression or in its middle: the second is chosen, to be made another */
function split(k, i, at) {
  const c = of(k), a = { p: c.p, i, ...at != null && { at } }; Object.assign(chosen, { p: c.p, sel: i });
  if (!W.S88C.when('chord.split', a)) return say(W.S88C.whyNot('chord.split', a));
  return act('chord.split', a) && g.paint();
}
const move = (k, i, to, id) => { const c = of(k); if (to < 0 || to >= c.list.length || to === i) return false; Object.assign(chosen, { p: c.p }); return act('chord.move', { p: c.p, i, to }, id); };
const copy = (k, i, id) => { const c = of(k); Object.assign(chosen, { p: c.p }); return act('chord.duplicate', { p: c.p, i }, id); };
/** one step up or down through the inversions there are. Silent at either end: there is no more */
function turn(k, i, d, id) {
  const c = of(k); Object.assign(chosen, { p: c.p, sel: i });
  return W.S88C.when('chord.invert', { p: c.p, i, d }) && act('chord.invert', { p: c.p, i, d }, id);
}
/** a chord put after I, as long as that one, and heard after it */
function add(k, i, ch) {
  const c = of(k), from = c.list[i];
  Object.assign(chosen, { p: c.p }); if (!act('chord.add', { p: c.p, i: from ? i : -1, chord: { ...ch, beats: from ? from.beats : barLong() } })) return;
  hearMove(of(k).list, from ? i + 1 : 0, from ? i : -1);
}
/** these chords for this part alone: the others keep theirs */
function own(k) {
  const s = S(), E = W.S88Edits, sc = g.sceneAt(k) || {}, id = 'own' + (++gestures), i = at(of(k));
  if (s.sections.filter(x => x.scene === sc.id).length > 1 && !act('section.unlink', { k }, id)) return;
  if (!act('scene.newProg', { k: E.sceneIndex(S(), S().sections[k].scene), open: false }, id)) return;
  Object.assign(chosen, { p: of(k).p, sel: i });
  say(msg('harmony-only-changes-now', { part: g.secName(k) })); g.paint();
}

// ======================================================================= menus
/** what a menu hangs from, found again when the page was drawn since */
const still = el => el.isConnected ? el : document.querySelector(`[data-k="${CSS.escape(el.dataset.k)}"]`) || document.body;
/** chords to put after this one */
function adding(el, k, i) {
  const c = of(k), l = Why.offers(c.list, S(), c.list.length ? i : -1, c);
  menu(el, [{ head: c.list[i] ? msg('chords-after', { chord: name(c.list[i]) }) : msg('harmony-to-start') }, { label: msg('chords-line') + '\u2026', go: () => typing(still(el), k) }, ...l.map(f => ({ label: f.name, go: () => add(k, i, f.chord) }))], { label: msg('chords-add') });
}
/** the line, in a menu of its own */
function typing(el, k) { menu(el, [line(k, () => P.closeMenu?.())], { label: msg('chords-line') }); requestAnimationFrame(() => document.querySelector('.pl-pop .ch-type')?.focus()); }
/** all that can be done with a chord. open: the editor at it, where it is not already there. at: the beat that was pressed */
function actions(el, k, i, open, at) {
  const c = of(k), ch = c.list[i]; if (!ch) return;
  pick(k, i, true);
  const inv = Why.inversions(c.list, S(), i, c), on = inv.findIndex(v => v.on);
  const done = f => () => { f(); tell(of(k)); };
  menu(still(el), [{ head: msg('chords-in', { chord: name(ch), part: g.secName(k) }) },
    { label: msg('chords-hear'), go: () => hear(of(k), i) },
    open && { label: msg('chords-edit') + '\u2026', go: open },
    { label: msg('chords-add-after') + '\u2026', go: () => adding(still(el), k, i) },
    { label: msg('chords-line') + '\u2026', go: () => typing(still(el), k) },
    { label: msg('chords-copy'), go: done(() => copy(k, i)) },
    { label: msg('chords-split'), off: (ch.beats || 4) < 2 * H.LEAST, go: done(() => split(k, i, W.S88C.when('chord.split', { p: c.p, i, at }) ? at : null)) }, '-',
    { label: msg('chords-earlier'), off: !i, go: done(() => move(k, i, i - 1)) }, { label: msg('chords-later'), off: i === c.list.length - 1, go: done(() => move(k, i, i + 1)) },
    { label: msg('chords-longer'), off: (c.list[i + 1]?.beats ?? 4) <= H.LEAST, go: done(() => nudge(k, i, 1)) },
    { label: msg('chords-shorter'), off: (ch.beats || 4) <= H.LEAST, go: done(() => nudge(k, i, -1)) },
    { label: msg('chords-put-beat'), go: done(() => stretch(k, i, 1)) },
    { label: msg('chords-take-beat'), off: (ch.beats || 4) < 1 + H.LEAST, go: done(() => stretch(k, i, -1)) }, '-',
    { label: msg('chords-turn-up'), off: on >= 0 && !inv[on + 1], go: done(() => turn(k, i, 1)) },
    { label: msg('chords-turn-down'), off: on === 0, go: done(() => turn(k, i, -1)) },
    c.shares.length > 1 && { label: msg('harmony-different-chords-for'), go: () => own(k) },
    '-', { label: msg('chords-close-up'), bad: true, off: c.list.length < 2, go: done(() => remove(k, i, true)) },
    { label: msg('app-delete'), bad: true, off: c.list.length < 2, go: done(() => remove(k, i)) }], { label: name(ch) });
}

// ======================================================================= the keyboard, on a chord that has it
/** Left and Right go along the chords: with Alt they carry the chord, with Shift they move the change after it, and with both all that
 *  comes after goes along. Up and Down turn it.
 *  o: { focus(i), enter(), tell } focus: the chord to stand on next. Whether the key was one of these */
function keys(ev, k, i, o) {
  const side = { ArrowLeft: -1, ArrowRight: 1 }[ev.key], rise = { ArrowUp: 1, ArrowDown: -1 }[ev.key], c = of(k), mod = ev.metaKey || ev.ctrlKey;
  let to = i;
  if (side && !mod) {
    if (ev.shiftKey) (ev.altKey ? stretch : nudge)(k, i, side, 'len' + c.p + '.' + i);
    else { to = clamp(i + side, 0, c.list.length - 1); if (to !== i) ev.altKey ? move(k, i, to) : pick(k, to); }
  } else if (rise && !mod && !ev.altKey) turn(k, i, rise);
  else if (ev.key === 'Delete' || ev.key === 'Backspace') { remove(k, i); to = Math.min(i, of(k).list.length - 1); }
  else if (mod && ev.key.toLowerCase() === 'd') { copy(k, i); to = i + 1; }
  else if (ev.key === '+' || ev.key === '=' && !mod) adding(ev.currentTarget, k, i);
  else if (ev.key === 'Enter' || ev.key === ' ') (o.enter || (() => pick(k, i)))();
  else return false;
  ev.preventDefault(); ev.stopPropagation();
  if (o.tell && of(k).list !== c.list) tell(of(k));
  if (ev.key !== '+' && ev.key !== '=') o.focus?.(to);
  return true;
}

// ======================================================================= the hand
/** Which way the hand goes says what it does: along, the chord goes to another place (with Alt, a copy of it does); up or down, it is
 *  turned, one inversion at a time. view: { beat(x) beats from the first chord, redraw(), turns, tell }
 *  @returns {{ far: boolean }} whether it went anywhere, for the press that comes after */
function body(ev, k, i, view) {
  const was = { far: false }, id = 'chord' + (++gestures), x0 = ev.clientX, y0 = ev.clientY, copies = ev.altKey, grip = view.beat(ev.clientX) - starts(of(k).list)[i];
  let way = '', here = i, turns = 0;
  const go = q => {
    const dx = q.clientX - x0, dy = q.clientY - y0;
    if (!way) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < FAR) return;
      way = view.turns === false || Math.abs(dx) >= Math.abs(dy) ? 'along' : 'round'; was.far = true; P.dragging = true;
      const c = of(k); Object.assign(chosen, { p: c.p, sel: i });
      if (way === 'along' && copies && copy(k, i, id)) here = i + 1;
    }
    if (way === 'round') {
      const want = Math.round(-dy / TURN); let moved = false;
      while (turns !== want) { const d = want > turns ? 1 : -1; if (!turn(k, i, d, id)) break; turns += d; moved = true; }
      if (moved) view.redraw();
      return;
    }
    // (to the place that begins nearest to where the hand holds its beginning, among the others as they lie without it: so it
    // never jumps back and forth between two of different lengths)
    const { list } = of(k), others = list.filter((_, j) => j !== here), ends = [...starts(others), others.reduce((a, c) => a + (c.beats || 4), 0)], begins = view.beat(q.clientX) - grip;
    const to = ends.reduce((best, b, j) => Math.abs(b - begins) < Math.abs(ends[best] - begins) ? j : best, 0);
    if (to !== here && move(k, here, to, id)) { here = to; view.redraw(); }
  };
  // (a press that went nowhere draws nothing: the click that comes after it still finds what was pressed)
  const over = () => { if (!way) return; setTimeout(() => { was.far = false; }, 0); if (view.tell) tell(of(k)); g.paint(); };
  W.S88Hold.start(ev, { move: go, end: over, cancel: () => { if (!way) return; Object.assign(chosen, { sel: i }); view.redraw(); g.paint(); }, waits: true });
  return was;
}
/** The beats, and what of them, that something is put on: by itself what can be aimed at, or what was chosen for the song (Snap).
 *  wide: the px of a beat. Returns { by, thirds }, in beats */
function grid(wide, view) {
  const m = W.S88Piece.metre(S()), bar = m.bar / 4, snap = g.TR?.hand?.snap ?? 'auto', beat = m.beat === m.one ? Math.min(1, m.beat / 4) : m.beat / 4;
  if (snap === 0) return { by: 0.25, thirds: true };
  if (snap !== 'auto') return { by: snap >= 0.5 ? bar * snap : snap * 4, thirds: false };
  // (a beat of three eighths is shared by them)
  const by = view.by || [[0.25, 44], [0.5, m.beat === m.one ? 24 : 12], [beat, 3 / beat]].find(([, px]) => wide >= px)?.[0] || bar;
  return { by, thirds: wide >= 18 && threes() };
}
/** whether anything here goes in threes: a chord that begins on a third of a beat, or notes that do. Looked for once in each state of the song */
let looked = { tracks: null, progs: null, yes: false };
function threes() {
  const { tracks, progs } = S(), third = v => Math.abs(v * 3 - Math.round(v * 3)) < 0.02 && Math.abs(v * 4 - Math.round(v * 4)) > 0.05;
  // (most of the notes that are off the sixteenths: a played part, a little early and late, is no triplet)
  const inThrees = tr => { const by = 4 / (W.S88Cells?.steps(tr) || 16); return (tr.patterns || []).some(p => { const off = (p.notes || []).map(n => n.s * by).filter(b => Math.abs(b * 4 - Math.round(b * 4)) > 0.05); return off.length > 2 && off.filter(third).length > off.length / 2; }); };
  if (looked.tracks !== tracks || looked.progs !== progs) looked = { tracks, progs, yes: progs.some(p => starts(p.chords).some(third)) || tracks.some(inThrees) };
  return looked.yes;
}
/** A place among them, near V beats from the start of part K, and between two others (they may be anything). own: a place that is always one of them */
function near(k, v, wide, view, { from = -Infinity, to = Infinity, own = null } = {}) {
  v = clamp(v, from, to);
  const { by, thirds } = grid(wide, view), zero = (g.secStart?.(k) || 0) * 4, all = own == null ? [] : [own];
  for (const u of thirds ? [by, 1 / 3] : [by]) for (const f of [Math.floor, Math.ceil]) all.push(H.beat(f((v + zero) / u) * u - zero));
  const ok = all.filter(x => x >= from - 1e-6 && x <= to + 1e-6);
  return ok.length ? ok.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) - 1e-9 ? b : a) : null;
}
/** The line after a chord, in the hand. One chord gets longer and the next one shorter, and nothing else moves; the last line is the end of
 *  the progression. With Alt what comes after goes along. Taken all the way to the other end of a chord, it takes that chord out. The song
 *  is changed once, when it is let go: until then the chords are drawn as they would be.
 *  view: { wide() px of a beat, redraw(), tell, along() px that the page has gone by meanwhile, stands(beat | null) where the line is now, in
 *  beats from the start of the part, keep: the chosen chord stays so. (With along it is the song's own row, and nothing there is longer than its part.) by: the beats it goes by }. lap: which time round
 *  @returns {{ far: boolean }} whether it went anywhere, for the press that comes after */
function edge(ev, k, i, view, lap = 0) {
  const was = { far: false }, c = of(k), { list, p, total, room } = c, { from, line, to } = H.around(list, i), last = i === list.length - 1, x0 = ev.clientX, wide = view.wide();
  const zero = lap * total, seen = view.along ? Math.min(line, room - zero) : line, gone0 = view.along?.() || 0, id = c.pr.id;
  /** what it does if it is let go now @type {[string, any] | null} */ let does = null;
  let said = '', here = ev;
  const go = q => {
    here = q;
    const dx = q.clientX - x0 + (view.along?.() || 0) - gone0;
    if (!was.far) { if (Math.abs(dx) < 4) return; was.far = true; if (!view.keep) Object.assign(chosen, { p, sel: i }); }
    const push = q.altKey, all = push ? Infinity : to; let at;
    // (what moves in every round, the end or with Alt all that comes after, has moved that often by here: the line in the hand stays under the hand)
    const want = last ? (seen + zero + dx / wide) / (lap + 1) : seen + dx / wide / (push ? lap + 1 : 1), most = last ? view.along ? Math.max(line, room / (lap + 1)) : 256 : push ? from + LONGEST : all - H.LEAST;
    // (at either end, or as near to it as a hand can tell: there one of the two is gone)
    const hair = Math.min(5 / wide, (line - from) / 2);
    if (want <= from + hair) at = list.length > 1 ? from : line;
    else if (want >= all - Math.min(hair, (all - line) / 2)) at = all;
    else if (seen < line && dx >= 0) at = line; // (the part ends before this chord does: it is as long as it was)
    else if (last || push) at = near(k, want, wide, view, { from: from + H.LEAST, to: most, own: line });
    else at = near(k, want + zero, wide, view, { from: from + H.LEAST + zero, to: most + zero, own: line + zero }) - zero;
    const key = at + ' ' + push; if (key === said) return; said = key;
    const alone = push && !last;
    if (Math.abs(at - line) < 1e-6) does = null;
    else if (alone) does = at === from ? ['chord.remove', { p, i }] : ['chord.beats', { p, i, beats: at - from }];
    else does = ['chord.line', { p, i, at }];
    const next = !does ? list : !alone ? H.moveLine(list, i, at === from || at === to ? at : H.beat(at)) : at === from ? H.takeOut(list, i) : list.map((x, j) => j === i ? { ...x, beats: H.beat(at - from) } : x);
    if (!next) { does = null; return; }
    trying = { id, list: next };
    view.redraw(); view.stands?.(at + zero + (last || push ? lap * (at - line) : 0));
  };
  // (Alt pressed or let go while the hand is still)
  const alt = e => { if (e.key === 'Alt' && was.far) { e.preventDefault(); go({ clientX: here.clientX, altKey: e.type === 'keydown' }); } };
  for (const w of ['keydown', 'keyup']) W.addEventListener?.(w, alt, true);
  const over = () => { for (const w of ['keydown', 'keyup']) W.removeEventListener?.(w, alt, true); trying = null; view.stands?.(null); };
  W.S88Hold.start(ev, { move: go, end: () => {
    over(); if (!was.far) return;
    setTimeout(() => { was.far = false; }, 0);
    const done = does && act(...does);
    if (done && view.keep && of(k).list.length < list.length) Object.assign(chosen, { p, sel: i }); // (one of the two at the line is gone: the other)
    if (done && view.tell) tell(of(k)); else view.redraw();
    g.paint();
  }, cancel: () => { over(); view.redraw(); g.paint(); } });
  return was;
}

// ======================================================================= the line
/** what is typed and not written yet, over the chords it was begun from: the page may be drawn again meanwhile @type {{ k: number, was: string, text: string } | null} */ let draft = null;
/** The chords as a line that is typed. What it says is told while it is typed; Enter writes it, Escape leaves it as it was. done: after it is written.
 *  slim: the field alone, one line high; Write, and what is wrong with it, are there once something else is typed */
function line(k, done, slim) {
  const { h } = P, t = msg, c = of(k), s = S(), bar = barLong(), now = H.write(c.list, s, { bar }), id = 'line-says-' + k; if (draft && (draft.k !== k || draft.was !== now)) draft = null;
  const told = v => { const r = H.read(v, S(), { bar }), no = r.error || r.chords.length && W.S88C.whyNot('prog.write', { p: c.p, text: v }); return no ? [no, true, r] : [r.chords.length ? t('chords-line-long', { chords: r.chords.length, bars: Math.round(r.bars * 100) / 100 }) : t('chords-line-how'), false, r]; };
  const says = h('p', { class: 'ch-says', id, 'aria-live': 'polite' }, t('chords-line-how'));
  const input = h('input', { class: 'ch-type', 'data-k': 'chords:line', type: 'text', value: draft?.text ?? now, placeholder: 'C Am F G', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': t('chords-line'), 'aria-describedby': id, title: slim ? t('chords-line') + '. ' + t('chords-line-how') : null,
    oninput: e => { draft = { k, was: now, text: e.target.value }; box.classList.toggle('changed', e.target.value !== now); const [x, bad] = told(e.target.value); says.textContent = e.target.value === now ? t('chords-line-how') : x; says.classList.toggle('bad', bad); input.setAttribute('aria-invalid', String(bad)); },
    onkeydown: e => { e.stopPropagation(); if (e.key === 'Escape' && input.value !== now) { e.preventDefault(); input.value = now; draft = null; says.textContent = t('chords-line-how'); says.classList.remove('bad'); box.classList.remove('changed'); } if (e.key === 'Enter') { e.preventDefault(); put(); } } });
  const put = () => {
    const [x, bad, r] = told(input.value); if (bad || !r.chords.length) { says.textContent = x; says.classList.add('bad'); const at = r.at ?? 0; if (r.word) input.setSelectionRange(at, at + r.word.length); input.focus(); return; }
    draft = null; Object.assign(chosen, { p: of(k).p, sel: 0 }); act('prog.write', { p: of(k).p, text: input.value }); done?.(); g.paint(); tell(of(k));
  };
  if (draft) { const [x, bad] = told(draft.text); says.textContent = x; says.classList.toggle('bad', bad); }
  const box = h('div', { class: 'ch-line' + (slim ? ' slim' : '') + (draft && draft.text !== now ? ' changed' : '') }, slim ? input : h('label', null, t('chords-line'), input), h('button', { type: 'button', class: 'pl-b', 'data-k': 'chords:write', onclick: put }, t('chords-line-write')), says);
  return box;
}

return { line, typing, of, shown, at, starts, name, turnOf, hear, hearMove, pick, remove, beats, nudge, stretch, split, near, barLong, move, copy, turn, add, own, adding, actions, keys, body, edge, tell, chosen };
};
})(/** @type {any} */ (window));
