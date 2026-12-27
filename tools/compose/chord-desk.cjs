// THE CHORD EDITOR WITH NO PAGE, and a hand to work it. What a drag on a chord does, which chords are offered and in what order is the
// page's own code (ui/chord-flow.js, ui/os/music/chord-why.js); where things stand is about where the page has them at 1440 by 900
// (ui/room-harmony.js), and the hand is the command-graph package's.
//   const d = await chordDesk(); d.know(chord); d.typed('C Am F G'); d.edge(1, 2)
'use strict';
const { begin } = require('./session.cjs');
const FLOW = { x: 210, y: 130, w: 1190, h: 60 };
async function chordDesk() {
  const b = await begin(), { C, M } = b, A = window.S88App, H = window.S88Chords, E = window.S88Edits, Why = window.S88ChordWhy, U = { k: 0 }, S = () => M.song;
  let held = null;
  window.S88Plain = { menu() {}, ...window.S88Plain }; window.S88Hold = { start(ev, o) { held = o; } };
  window.S88L10n ||= { t: k => k, list: l => l.join(', ') };
  require('../../ui/chord-flow.js');
  const run = (id, args, merge) => C.exec(id, args, { confirmed: true, ...(merge && { merge }) });
  const g = { U, TR: { hand: { snap: 'auto' } }, act: run, say() {}, sceneAt: k => E.sceneOf(S(), k), secBars: q => q.bars, secName: k => 'Part ' + (k + 1), paint() {} };
  A.hearNotes = () => {};
  const F = window.S88ChordFlow(g), hand = C.hand; hand.clear();
  const c = () => F.of(), i = () => F.at(c()), wide = () => Math.max(FLOW.w / Math.max(1, c().total), 20), starts = () => F.starts(c().list);
  const view = { wide, beat: x => (x - FLOW.x) / wide(), redraw() {} };
  const what = { sure: null };
  hand.put('chords', {
    box: () => ({ ...FLOW, w: Math.max(FLOW.w, c().total * wide()) + 4000 }),
    point: ({ j, end, x, y }) => { if (x != null) return { x, y }; const q = c().list[j]; return q && { x: starts()[j] * wide() + (end ? q.beats * wide() - 4 : Math.min(20, q.beats * wide() / 2)), y: 30 }; },
    down(e) { const x = e.x / wide(), j = starts().findLastIndex(q => q <= x + 0.001), q = c().list[j]; what.sure = j; held = null; if ((starts()[j] + q.beats - x) * wide() < 9) F.edge(e, U.k, j, view); else F.body(e, U.k, j, view); what.at = [e.clientX, e.clientY]; },
    move: e => held?.move?.(e),
    up(e) { held?.end?.(e); if (Math.hypot(e.clientX - what.at[0], e.clientY - what.at[1]) < 6) F.pick(U.k, what.sure, true); held = null; },
  });
  const press = (name, x, y, does) => { hand.put(name, { box: () => ({ x, y, w: 42, h: 42 }), down: () => does?.() }); return hand.press(name); };
  const same = (a, t) => M.chordPcs(a, S().key || 0, S().scale)?.root === M.chordPcs(t, S().key || 0, S().scale)?.root && String(a.q || 'MAJ') === String(t.q || 'MAJ');
  let does = 'add';
  const d = {
    ...b, near: 0, far: 0, missed: {}, F, hand, run, H, U, c, i, press, same,
    /** what a press on a chord will do: put it after, or in place of, the one that is chosen */
    does(v) { if (does !== v) { does = v; press('A press ' + v, 900, 330); } },
    pick(j) { if (i() !== j) hand.press('chords', { j }); },
    /** a chord is found and pressed: among those that are offered, or on the circle, and its kind and lowest note are set after
     * @param {any} t @param {'add' | 'set'} mode */
    find(t, mode) {
      if (mode === 'set' && same(c().list[i()], t)) return d.low(t); // (it is that chord already)
      d.does(mode); const at = i(), l = Why.offers(c().list, S(), at, { turns: c().turns, set: mode === 'set' }), n = l.findIndex(f => same(f.chord, t)); const last = c().list[mode === 'set' ? at - 1 : at], from = (mode === 'set' ? 'set ' : '') + (last ? H.symbol({ ...last, inv: 0, bass: undefined }, S()) : '');
      const take = ch => { if (mode === 'add') F.add(U.k, at, ch); else run('prog.chords', { p: c().p, chords: c().list.map((x, j) => (j === at ? { deg: ch.deg, root: ch.root, q: ch.q, inv: ch.inv || 0, beats: x.beats } : x)) }); };
      if (n >= 0) ++d.near, press('Offered ' + (n + 1), 660 + (n % 2) * 360, 380 + (n >> 1) * 120, () => take(l[n].chord));
      else {
        const small = ['MIN', 'M7', 'M6', 'MIN9', 'DIM', 'M7B5'].includes(String(t.q)), pc = M.chordPcs(t, S().key || 0, S().scale).root, fifth = pc * 7 % 12;
        const ch = H.chordAt({ at: [...H.latticeOf(pc - (S().key || 0)), small ? 1 : 0], beats: 4 }, S());
        press('Circle ' + pc + (small ? 'm' : ''), 330 + 120 * Math.sin(fifth * Math.PI / 6), 820 - 120 * Math.cos(fifth * Math.PI / 6), () => take(ch)); ++d.far; const m = from + '>' + H.symbol({ ...t, inv: 0, bass: undefined }, S()); d.missed[m] = (d.missed[m] || 0) + 1;
      }
      d.kind(t); d.low(t);
    },
    kind(t) { const q = c().list[i()], v = H.QUALS.indexOf(String(t.q || 'MAJ')); if (String(q.q || 'MAJ') !== String(t.q || 'MAJ')) press('Kind ' + t.q, 230 + (v % 6) * 60, 640 + Math.floor(v / 6) * 42, () => run('chord.q', { p: c().p, i: i(), value: v })); },
    low(t) {
      const q = c().list[i()];
      if ((q.inv || 0) !== (t.inv || 0)) press('Lowest ' + (t.inv || 0), 230 + (t.inv || 0) * 90, 560, () => run('chord.inv', { p: c().p, i: i(), value: t.inv || 0 }));
      if ((q.bass || '') !== (t.bass || '')) { press('Bass', 230, 760); press('Bass ' + (t.bass || 'as it is'), 230, 800, () => run('chord.bass', { p: c().p, i: i(), value: t.bass ? H.rootPc({ root: t.bass }, S()) : -1 })); }
    },
    /** what the hand goes by: 'auto', or a part of a bar, or 0 for anywhere */
    snap(v) { if (g.TR.hand.snap !== v) { g.TR.hand.snap = v; press('Snap ' + v, 280, 100); } },
    /** the line after it is dragged: the next one gives, or has, the difference */
    long(j, beats) { const q = c().list[j]; if (Math.abs(q.beats - beats) < 0.01) return; const w = wide(), from = { j, end: true }, was = q.beats; hand.drag('chords', from, { x: starts()[j] * w + was * w - 4 + (beats - was) * w, y: 30 }); },
    out(j, close) { d.pick(j); press('Remove', 560, 420, () => F.remove(U.k, j, close)); },
    /** pressed twice at a beat of the progression, or in its middle */
    split(j, at) { hand.press('chords', at == null ? { j } : { x: at * wide(), y: 30 }); F.split(U.k, j, at); },
    move(j, by) { d.pick(j); for (let n = 0; n < Math.abs(by); ++n) press(by > 0 ? 'Later' : 'Earlier', by > 0 ? 500 : 460, 420, () => F.move(U.k, j + n * Math.sign(by), j + (n + 1) * Math.sign(by))); },
    copy(j) { d.pick(j); press('Copy', 530, 420, () => F.copy(U.k, j)); },
    /** the line: a press in it, what is typed, Enter. keys: how many keys that is */
    async typed(text, keys = text.length) { hand.press((hand.put('Type chords', { box: () => ({ x: 230, y: 200, w: 900, h: 42 }), down() {} }), 'Type chords')); let r; for (let n = 0; n < 1; ++n) r = await C.run('prog.write', { p: c().p, text }); d.keys = (d.keys || 0) + keys + 1; return r; },
  };
  return d;
}
module.exports = { chordDesk };
