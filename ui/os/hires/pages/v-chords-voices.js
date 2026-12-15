// STELLATE 88 page: CHORDS's VOICES view (V.chordVoices, drawn by v-chords.js). Each chord of the sequence is a column
// as wide as its beats, its notes bars on a piano roll with the keys at the left, and lines show how each voice moves
// to the next chord. Drag a note up or down: it snaps to the chord's tones in any octave (Shift or Alt: any note), it
// sounds as it moves, and the chord keeps what was made (chord.voicing: an inversion where it is one, else the notes
// themselves; one undo step a drag). Over each column: its number, its name, AUTO (voice-led) or MINE, and RESET.
// Under the roll the bass lane: each chord's lowest note, a click doubles the root below (chord.addBass); and the
// pedals: a double-click holds the chord's bass under it, its right edge dragged across the chords after holds it
// longer, a double-click on one takes it away (chord.pedal). The chord LOOP plays is lit.
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C, H = window.S88Chords;
const HEAD = 34, LANE = 22, KW = 26, EDGE = 7;
const BLACK = [1, 3, 6, 8, 10];
const mod12 = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
/** @type {number[] | null} the roll's lowest and highest notes, last drawn */
let range = null;
const pcName = (/** @type {Song} */ s, /** @type {number} */ pc) => H.rootNames(s)[mod12(pc)];

/** @param {Rect} r @param {number} p */
V.chordVoices = (r, p) => {
  const s = M.song, pr = s.progs[p];
  if (!pr) return;
  const chs = pr.chords, A = window.S88App, playing = A.playingChord(p), sel = U.chords.sel;
  const total = Math.max(1, chs.reduce((a, ch) => a + Math.max(0.25, ch.beats || 4), 0));
  const gx = r.x + KW, gw = r.w - KW;
  /** @type {number[]} */
  const xs = []; let beat = 0;
  chs.forEach(ch => { xs.push(Math.round(gx + beat * gw / total)); beat += Math.max(0.25, ch.beats || 4); });
  xs.push(gx + gw);
  const colAt = (/** @type {number} */ mx) => { for (let i = 0; i < chs.length; ++i) if (mx >= xs[i] && mx < xs[i + 1]) return i; return mx >= gx + gw ? chs.length - 1 : -1; };
  const voiced = H.voiced(chs, s);

  // ---- over each column: its number in its colour, its name, AUTO or MINE, and RESET
  G.well(r.x, r.y, r.w, HEAD, 'well');
  chs.forEach((ch, i) => {
    const x0 = xs[i], w = xs[i + 1] - x0, v = voiced[i], on = i === sel, lit = i === playing, colour = /** @type {Colour} */ ('t' + (i % 8));
    if (lit) G.fill(x0 + 1, r.y + 1, w - 2, HEAD - 2, 'plus'); else if (on) G.fill(x0 + 1, r.y + 1, w - 2, HEAD - 2, 'select');
    G.fill(x0, r.y + 3, 1, HEAD - 6, 'wellLine2');
    K.region(x0 + 1, r.y, w - 2, HEAD, { id: 'ch.v.c' + i, cursor: 'finger', cmd: 'chord.select', args: { p, i }, tip: 'Choose ' + V.chordLetters(ch, s), click: () => C.exec('chord.select', { p, i }) });
    if (w >= 18) { G.disc(x0 + 10, r.y + 10, 7, 'ink'); G.disc(x0 + 10, r.y + 10, 6, colour); const t = String(i + 1), tw = G.tw(t, 'small'); K.label('ch.v.no' + i, Math.round(x0 + 10 - tw / 2), r.y + 10, tw + 1, t, 'ink', 'small'); }
    const reset = v.mine && w >= 64, ink = /** @type {Colour} */ (on || lit ? 'white' : 'wellHi');
    if (w >= 40) K.elide('ch.v.n' + i, x0 + 20, r.y + 10, w - 24, V.chordLetters(ch, s), ink, 'ui');
    if (w >= 30) K.elide('ch.v.m' + i, x0 + 5, r.y + 25, w - (reset ? 52 : 8), v.mine ? 'MINE' : 'AUTO', v.mine ? 'amber' : on || lit ? 'white' : 'wellText', 'small');
    if (reset) K.button('ch.v.r' + i, x0 + w - 48, r.y + HEAD - 16, 44, 14, { cmd: 'chord.voicing', args: { p, i, notes: null }, label: 'RESET', icon: null, font: 'small' });
  });

  // ---- the roll: the octaves the notes are in, two at least (held still while a note is dragged)
  const all = voiced.flatMap(v => v.notes), ry = r.y + HEAD + 2, rh = r.h - HEAD - 2 - 2 * LANE - 4;
  const dragging = !!(K.drag && K.drag.h && K.drag.h.id === 'ch.v.roll' && range);
  const lo = dragging ? range[0] : Math.floor((Math.min(...all, 60) - 3) / 12) * 12, hi = dragging ? range[1] : Math.max(lo + 24, Math.ceil((Math.max(...all, 60) + 3) / 12) * 12);
  range = [lo, hi];
  const row = rh / (hi - lo), yOf = (/** @type {number} */ n) => ry + rh - (n - lo + 1) * row, noteAt = (/** @type {number} */ my) => Math.floor(lo + (ry + rh - my) / row);
  V.chordVoices.last = { xs, lo, hi, ry, rh, row }; // (what was drawn, for whoever asks: the tests)
  G.well(r.x, ry, r.w, rh, 'well');
  for (let n = lo; n < hi; ++n) { const y = yOf(n), blk = BLACK.includes(n % 12);
    G.fill(r.x, Math.round(y), KW, Math.max(1, Math.round(row)), blk ? 'g2' : 'g12');
    if (n % 12 === 0) { G.fill(gx, Math.round(y + row) - 1, gw, 1, 'wellLine2'); if (row >= 6) K.label('ch.v.k' + n, r.x + 2, y + row / 2, KW - 3, 'C' + (n / 12 - 1), 'ink', 'small'); } }
  chs.forEach((ch, i) => { if (i === playing) G.fill(xs[i] + 1, ry, xs[i + 1] - xs[i] - 2, rh, 'wellBar'); else if (i === sel) G.frame(xs[i], ry, xs[i + 1] - xs[i], rh, 'select'); G.fill(xs[i], ry, 1, rh, 'wellLine2'); });
  const bar = (/** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ n, /** @type {Colour} */ col) => {
    if (n < lo || n >= hi) return; G.fill(Math.round(x0), Math.round(yOf(n)), Math.max(2, Math.round(x1 - x0)), Math.max(2, Math.round(row - 1)), col); };
  // the voices: how each tone moves to the next chord's (the same voice: the same place from the bottom)
  voiced.forEach((v, i) => { if (!i) return; const pv = voiced[i - 1].tones;
    v.tones.forEach((n, k) => { const m = pv[Math.min(k, pv.length - 1)]; if (m == null || n === m || n < lo || n >= hi || m < lo || m >= hi) return;
      G.line(xs[i] - 2, Math.round(yOf(m) + row / 2), xs[i] + 2, Math.round(yOf(n) + row / 2), 'wellText', 1); }); });
  voiced.forEach((v, i) => { const x0 = xs[i] + 3, x1 = xs[i + 1] - 3, colour = /** @type {Colour} */ ('t' + (i % 8));
    if (v.pedal != null && v.pedal >= lo && v.pedal < hi) { const y = Math.round(yOf(v.pedal)), h = Math.max(3, Math.round(row - 1)); // (a pedal: held, an outline across the column)
      G.fill(xs[i], y, xs[i + 1] - xs[i], h, 'amber'); if (h >= 5) G.fill(xs[i], y + 2, xs[i + 1] - xs[i], h - 4, 'well'); else G.fill(xs[i], y + 1, xs[i + 1] - xs[i], 1, 'well'); }
    if (v.bass != null) bar(x0, x1, v.bass, 'wellText');
    v.tones.forEach(n => { bar(x0, x1, n, i === sel ? 'select' : colour); if (v.mine && n >= lo && n < hi) G.fill(Math.round(x0), Math.round(yOf(n)) - 1, 3, Math.max(2, Math.round(row - 1)) + 2, 'white'); }); }); // (MINE: a white tick at each note's start)
  if (!chs.length) K.label('ch.v.none', gx + 12, ry + rh / 2, gw - 24, 'No chords yet. Add one on SEQUENCE', 'wellText', 'ui');
  // a note pressed sounds and chooses its chord; dragged, it goes to another tone of the chord (Shift or Alt: any note)
  const toneAt = (/** @type {number} */ i, /** @type {number} */ my) => { const ts = voiced[i] ? voiced[i].tones : [], n = noteAt(my);
    let best = -1, bd = 2; ts.forEach((t, k) => { const d = Math.abs(t - n); if (d < bd) { bd = d; best = k; } }); return best; };
  K.region(gx, ry, gw, rh, { id: 'ch.v.roll', cursor: 'finger', cursorDrag: 'ns', cmds: ['chord.voicing', 'chord.select'],
    tip: 'Drag a note to another tone of the chord. Shift lets it go to any note',
    down: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag), i = colAt(mx); if (i < 0) return;
      if (i !== U.chords.sel) C.exec('chord.select', { p, i });
      const k = toneAt(i, my); if (k < 0) return;
      const v = voiced[i]; d.voice = { i, k, notes0: v.tones.slice(), cur: v.tones[k] }; A.hearNotes([v.tones[k]], s); },
    move: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); if (!d || !d.voice || !d.moved) return; const dv = d.voice, ch = M.song.progs[p] && M.song.progs[p].chords[dv.i]; if (!ch) return;
      const base = H.voicingRoot(ch, M.song); let n = Math.max(base - 48, Math.min(base + 48, noteAt(my)));
      if (!K.mouse.shift && !K.mouse.alt) { const c = M.chordPcs(ch, M.song.key || 0, M.song.scale || 'MAJOR'); if (c) { const pcs = c.tones.map(t => mod12(c.root + t)).concat(ch.bass ? [c.bass] : []);
        for (let e = 0; e <= 6; ++e) { if (pcs.includes(mod12(n - e))) { n -= e; break; } if (pcs.includes(mod12(n + e))) { n += e; break; } } } }
      if (n === dv.cur || dv.notes0.some((/** @type {number} */ m, /** @type {number} */ k) => k !== dv.k && m === n)) return;
      const notes = dv.notes0.slice(); notes[dv.k] = n; dv.cur = n;
      C.exec('chord.voicing', { p, i: dv.i, notes }, { merge: 'drag:' + d.t0 }); A.hearNotes([n], M.song); } });

  // ---- the bass lane: each chord's lowest note; a click doubles the root below (ADD BASS)
  const by = ry + rh + 2, py = by + LANE + 2;
  G.well(r.x, by, r.w, LANE * 2 + 2, 'well');
  G.icon('noteOctaveDown', r.x + (KW - 12) / 2, by + (LANE - 12) / 2, 'wellText', null, 12); // (the bass, and under it the pedals)
  G.icon('noteTie', r.x + (KW - 12) / 2, py + (LANE - 12) / 2, 'wellText', null, 12);
  chs.forEach((ch, i) => { const x0 = xs[i] + 1, w = xs[i + 1] - xs[i] - 2, v = voiced[i]; if (w < 8) return;
    const low = v.bass != null ? v.bass : v.tones[0], name = low != null ? pcName(s, low) + (Math.floor(low / 12) - 1) : '';
    /** @type {ButtonOpts} */
    const o = { cmd: 'chord.addBass', args: { p, i }, label: v.bass != null ? '+' + name : name, font: 'small', col: 'amber', ink: 'ink' }; if (w < 70) o.icon = null;
    K.button('ch.v.b' + i, x0, by + 1, w, LANE - 2, o); });
  // the pedals: a bar from the chord it starts on to the last it holds under; its right edge dragged, it holds longer
  /** @type {{ from: number, span: number, note: string }[]} */
  const runs = [];
  chs.forEach((ch, i) => { const pd = H.pedalAt(chs, i); if (pd && pd.from === i) runs.push({ from: i, span: Math.min(pd.span, chs.length - i), note: pd.note }); });
  runs.forEach((ru, k) => { const x0 = xs[ru.from] + 2, x1 = xs[Math.min(chs.length, ru.from + ru.span)] - 2;
    G.fill(x0, py + 3, x1 - x0, LANE - 6, 'amber'); G.fill(x1 - 3, py + 5, 2, LANE - 10, 'ink');
    K.elide('ch.v.pd' + k, x0 + 4, py + LANE / 2, x1 - x0 - 10, 'PEDAL ' + ru.note, 'ink', 'small'); });
  if (!runs.length) K.elide('ch.v.pdh', xs[0] + 6, py + LANE / 2, gw - 12, 'NO PEDAL: DOUBLE-CLICK UNDER A CHORD TO HOLD ITS BASS', 'wellText', 'small');
  const edgeAt = (/** @type {number} */ mx) => { for (const ru of runs) { const x1 = xs[Math.min(chs.length, ru.from + ru.span)] - 2; if (Math.abs(mx - x1) <= EDGE) return ru; } return null; };
  const bassPc = (/** @type {number} */ i) => { const v = voiced[i]; const low = v && (v.bass != null ? v.bass : v.tones[0]); return low != null ? mod12(low) : null; };
  // which chord the pedal reaches to: the one whose middle the pointer passed
  const reach = (/** @type {number} */ mx) => { let j = 0; for (let i = 0; i < chs.length; ++i) if (mx >= (xs[i] + xs[i + 1]) / 2) j = i; return j; };
  K.region(gx, py, gw, LANE, { id: 'ch.v.ped', cursor: 'finger', cursorDrag: 'ew', cmds: ['chord.pedal'],
    tip: 'Double-click to hold the bass under the chords after. Drag its end',
    down: mx => { const d = /** @type {KitDrag} */ (K.drag), ru = edgeAt(mx); if (ru) { d.pedal = { from: ru.from, note: ru.note, span: ru.span }; return; }
      const i = colAt(mx); if (i >= 0 && !H.pedalAt(chs, i) && Math.abs(mx - xs[i + 1]) <= EDGE * 2) { const pc = bassPc(i); if (pc != null) d.pedal = { from: i, note: pc, span: 0 }; } },
    move: mx => { const d = /** @type {KitDrag} */ (K.drag); if (!d || !d.pedal || !d.moved) return; const dp = d.pedal, span = Math.max(1, reach(mx) - dp.from + 1);
      if (span === dp.span) return; dp.span = span; C.exec('chord.pedal', { p, i: dp.from, note: dp.note, span }, { merge: 'drag:' + d.t0 }); },
    dbl: mx => { const i = colAt(mx == null ? -1 : mx); if (i < 0) return; const pd = H.pedalAt(M.song.progs[p].chords, i);
      if (pd) C.exec('chord.pedal', { p, i: pd.from, note: null }); else { const pc = bassPc(i); if (pc != null) C.exec('chord.pedal', { p, i, note: pc, span: 1 }); } } });
};
})();
