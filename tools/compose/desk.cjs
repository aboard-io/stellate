// THE NOTE EDITOR WITH NO PAGE, and a hand to work it. The rows, the places, the tools and the presses are the page's own code
// (ui/daw-note-space.js, ui/daw-note-hands.js), in a window of the size that the editor has on a desk of 1440 by 900; the hand is
// the command-graph package's. What is only pressed (a menu, a button, a track) stands about where the page has it.
//   const d = await desk(); d.tool('roll.draw'); d.note(0, 67, 2); d.go(1, 3); console.log(d.weigh())
'use strict';
const { begin } = require('./session.cjs');
const KEYS = 64, ROLL = { x: 325, y: 740, w: 1097, h: +(process.env.HIGH || 195) }, STEP = 14, ROW = 15; // (the grid's window, and its scale before anybody zooms: ui/daw-notes.js measure)
/** where in a sixteenth a hand aims: 0 its left edge, 0.5 its middle */ const AIM = +(process.env.AIM ?? 0.5);
const TOOLS = ['roll.select', 'roll.draw', 'roll.brush', 'roll.eraser', 'roll.scissors', 'roll.glue', 'roll.loudness', 'roll.line'];

/** @param {any} [H] a headless app that runs already (a test's) */
async function desk(H) {
  const b = H ? { H, C: window.S88C, M: window.S88, P: window.S88Phrase, song: () => window.S88.song } : await begin(), { C, M } = b, A = window.S88App, E = window.S88Edits, S = () => M.song, R = () => A.U.roll;
  window.S88Plain ||= {};
  require('../../ui/daw-note-space.js'); require('../../ui/daw-note-hands.js'); require('../../ui/kit/hold.js');
  const hand = C.hand; hand.clear(); // (the app's own, so what is pressed here is in the graph as pointer.*)
  const U = { k: 0, t: 0, len: 0, pad: 0 }, handsOf = window.S88DawNoteHands({ U });
  const tr = () => S().tracks[U.t], pi = () => E.sceneOf(S(), U.k)?.pats[U.t] ?? -1, raw = () => tr().patterns[pi()];
  const pitch = (t = U.t) => window.S88Heard.view(S(), S().tracks[t], E.sectionStart(S(), U.k) * 16);
  const pat = () => pitch().pattern(raw());
  const aim = () => { A.U.track = U.t; A.U.page = 'notes'; if (pi() >= 0) R().editCell = { k: U.k, t: U.t, p: pi(), existing: true }; };
  const exec = (id, args = {}, o = {}) => { aim(); return C.exec(id, C.get(id)?.args?.heardAt ? { ...args, heardAt: pitch().from } : args, { confirmed: true, ...o }); };
  const run = (id, args, merge, label) => exec(id, args, { ...(merge && { merge }), ...(label && { label }) });
  const mate = () => { const h = window.S88Piece.hands(S(), U.t); return h.left < 0 ? -1 : h.left === U.t ? h.right : h.left; };
  const other = () => { const q = mate(), p = q < 0 ? -1 : E.sceneOf(S(), U.k)?.pats[q] ?? -1; return p < 0 ? [] : pitch(q).pattern(S().tracks[q].patterns[p]).notes; };
  /** the other hand comes to the front, and the grid stays where it is */
  const toOther = () => { const q = mate(); if (q < 0) return false; run('track.hand'); U.t = q; const at = [left, top]; made = ''; open(); if (pat().notes.length) [left, top] = at; return true; };
  /** 'right', 'left', or '' */
  const which = () => { const h = window.S88Piece.hands(S(), U.t); return h.left < 0 || h.right < 0 ? '' : h.left === U.t ? 'left' : 'right'; };
  let left = 0, top = null, space = null, hands = null, made = '';
  const rows = () => window.S88DawNoteSpace.rowsOf({ notes: pat().notes, other: other(), drum: tr().mode === 3, pads: 16, fold: +(process.env.FOLD ?? (R().fold | 0)), pad: U.pad, inKey: n => M.inScale(n, S()) }).rows;
  const sw = () => Math.max((ROLL.w) / pat().len, R().zoom.notes.x || STEP), RH = () => R().zoom.notes.y || ROW;
  const sel = () => R().selKey === U.t + ':' + pi() ? R().sel : [];
  /** the editor is made for the pattern in front, and first seen as the page shows it: the notes in the middle, or the middle of the keys */
  function open() {
    const key = [U.k, U.t, pi(), pat().len].join();
    if (made === key) return;
    made = key; left = 0;
    const ns = pat().notes.map(n => n.n), mid = window.S88DawNoteSpace.middle({ notes: ns, hand: which() }), l = rows();
    top = Math.max(0, l.findIndex(n => n <= mid) * RH() - ROLL.h / 2);
    const view = pitch();
    space = window.S88DawNoteSpace({ pat, drum: tr().mode === 3, grid: pat().len, rows, sw, RH, sel, run, hear() {}, draw() {} });
    const where = e => space.place(e.clientX - ROLL.x + left, e.clientY - ROLL.y + top), pick = idxs => run('sel.set', { idxs });
    hands = handsOf({ cv: { style: {} }, drum: tr().mode === 3, tr: tr(), pat, pitch: view, sel, grid: pat().len, rows: l, rowOf: space.rowOf, x: space.x, sw, RH, len: () => pat().len, bar: () => window.S88Piece.metre(S()).bar, snap: () => +R().snap || 0, tool: () => R().tool, run, hear() {},
      where, hit: space.hit, under: space.under, other: w => other().some(n => n.n === w.n && w.s >= n.s && w.s < n.s + n.l) && toOther(), lock: (s, n) => A.lock.row(S(), U.t, view.step(Math.round(s)), n), drag: space.drag, lasso: (ev, was, still) => space.lasso(ev, where, pick, was, still), louder: space.louder, key: key, pitches: n => [n] });
  }
  hand.put('notes', {
    box: () => ROLL,
    point: ({ s, n }) => { open(); const p = space.point(s, n); return p && { x: p.x - left + (s < pat().len ? AIM * sw() : -1), y: p.y - top }; },
    place: p => { const w = space.place(p.x + left, p.y + top); return { s: Math.round(w.s * 100) / 100, n: w.n }; },
    down(e) { open(); space.hold({}); const w = space.place(e.x + left, e.y + top); hands.down(e, w, space.hit(w), false); },
    move: e => space.off?.move?.(e), up: e => space.letGo()?.(e),
    scroll(x, y) { left = Math.max(0, Math.min(pat().len * sw() - ROLL.w, left + x)); top = Math.max(0, Math.min(rows().length * RH() - ROLL.h, top + y)); },
  });
  /** something that is pressed, and what comes of it @param {string} name @param {number} x @param {number} y @param {() => any} [does] */
  const button = (name, x, y, does) => { hand.put(name, { box: () => ({ x, y, w: 42, h: 36 }), down: () => does?.() }); return name; };
  TOOLS.forEach((id, i) => button(id, 70 + i * 42, 476, () => run(id)));
  const press = (name, x, y, does) => hand.press(button(name, x, y, does));
  /** the grid under a bare pointer, for what a hand of motions cannot say: a press that is not let go, and one that is taken away
   *  (ui/daw-notes.js does the same: S88Hold's cancel) */
  let chosen = [];
  const onPage = e => ({ pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, preventDefault() {}, stopPropagation() {}, ...e, clientX: ROLL.x + e.x, clientY: ROLL.y + e.y });
  const grid = {
    down(e) { open(); chosen = sel().slice(); space.hold({}); const w = space.place(e.x + left, e.y + top); hands.down(onPage(e), w, space.hit(w), false); },
    move: e => space.off?.move?.(onPage(e)), up: e => space.letGo()?.(onPage(e)), cancel() { space.forget(); hands.quit(); run('sel.set', { idxs: chosen }); },
    /** the pixel of a step and a pitch. AIM: where in the step */ at(s, n, aim = 0.5) { open(); const q = space.point(s, n); return q && { x: q.x - left + aim * sw(), y: q.y - top }; },
    see(n) { open(); top = Math.max(0, Math.min(rows().length * RH() - ROLL.h, rows().indexOf(n) * RH() - ROLL.h / 2)); }, anew() { made = ''; hands?.quit(); },
    /** what is drawn: the notes, those that stand out, those that go */ now: () => hands.now(), get held() { return !!space.off; }, get box() { return space.box; }, get step() { return sw(); }, get row() { return RH(); },
  };
  const d = {
    ...b, hand, grid, U, sel, pat, run,
    /** one of a menu: the menu, and the choice @param {string} menu @param {string} choice @param {[string, any?][]} calls */
    menu(menu, choice, calls, x = 600, y = 8) { hand.press(button(menu, x, y)); return press(menu + ' > ' + choice, x, y + 60 + (choice.length % 6) * 36, () => { for (const [id, args] of calls) run(id, args); }); },
    press, tool: id => R().tool === { 'roll.select': 1, 'roll.draw': 0, 'roll.eraser': 4 }[id] ? null : hand.press(id),
    /** a key of the keyboard */
    key: (keys, id, args) => hand.saw({ hand: 'key', on: 'keyboard', by: keys }, () => run(id, args)),
    /** a part and a track are gone to, in the song above the notes */
    go(k, t) { if (U.k === k && U.t === t && made) return; press(`part ${k + 1}, track ${t + 1}`, 200 + k * 160, 120 + t * 48, () => { exec('section.select', { k }); exec('track.select', { t }); U.k = k; U.t = t; aim(); made = ''; }); },
    /** the other hand, by the switch in the bar */
    hand2: which => (window.S88Piece.hands(S(), U.t)[which] === U.t ? null : press('Hand > ' + which, which === 'right' ? 470 : 520, 476, toOther)),
    /** a note is written, and with Alt where it is outside the key: with a press when it is as long as the last, else drawn */
    long(s) { open(); return hands.long(s); },
    note(s, n, l) {
      const from = { s, n }, to = { s: s + l - 0.6, n }; // (as far as it is to be, just inside its last sixteenth)
      open(); hand.reach('notes', from); const as = hands.long(s), same = Math.abs(as - l) < 0.05; if (!same) hand.reach('notes', to); // (the ghost under the pointer says how long it will be)
      const keys = M.inScale(n, S()) ? undefined : { alt: true };
      return same ? hand.press('notes', from, keys) : hand.drag('notes', from, to, keys);
    },
    /** what stands between the hand and the piece */
    weigh() { return hand.friction(); },
  };
  return d;
}
module.exports = { desk };
