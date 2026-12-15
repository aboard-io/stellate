(() => {
'use strict';
// THE MELODY ROOM drawn (its logic: os/app/melody.js). Under the step's words, one big grid: a row a note of the scale
// (the home note amber), a column an eighth, four bars across with the chord of each over it. The rows of each bar's
// chord are lit, brightest in the bar playing and the bar under the pointer. The tune's notes sit on it: bar 1's motif
// amber, and amber again wherever it comes back (bracketed MOTIF); a dot on each strong-beat note, green on the chord,
// red where it pulls. Over the notes, the tune's line (its contour) and its one PEAK; at the left, its range. A tap puts
// a note in, a drag along a row a longer one, a tap on a note takes it out. The step's own tool is at the bottom.
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = window.S88State.U;

/** the step's own tool, beside PLAY: ROLL to start, COPY for eight bars, NEW BED, MINOR @param {any} d */
const tools = d => {
  const play = { id: 'room.mel.play', cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play' };
  const w = d.what, out = [play];
  if (w === 'motif' || w === 'land' || (!d.notes.length && !U.room.finished)) out.push({ id: 'room.mel.roll', cmd: 'room.melody.roll', label: 'ROLL A MOTIF', icon: 'dice' });
  else if (w === 'eight') out.push({ id: 'room.mel.copy', cmd: 'room.melody.copy', label: 'COPY 1-4 TO 5-8', icon: 'dup' });
  else if (w === 'bed' || U.room.finished) out.push({ id: 'room.mel.bed', cmd: 'room.melody.bed', label: 'NEW BED', icon: 'chord' });
  else if (w === 'minor') out.push({ id: 'room.mel.minor', cmd: 'room.melody.minor', label: d.minor ? 'MAJOR' : 'MINOR', icon: 'chord' });
  return out;
};

/** @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function melody(spec, x, y, w, h) {
  G.fill(x, y - 6, w, h + 6, 'ink');
  const d = /** @type {any} */ (A.roomMelody()); if (!d) return;
  const { BAR, CELL, CPB } = A.melodyCells, live = U.room.phase !== 'show' && !d.demo;
  const ty = V.roomTop(spec, x, y, w), by = V.roomButtons(spec, x, y, w, h, tools(d));
  // the bar of small tools over the grid: the range, the key and its bed; CLEAR, SHORTER, LONGER; which four bars
  const tb = ty + 4, bh = 26;
  let rx = x + w - 20;
  const btn = (/** @type {string} */ id, /** @type {number} */ bw, /** @type {any} */ o) => { rx -= bw; K.button(id, rx, tb, bw, bh, Object.assign({ font: 'ui', icon: null }, o)); rx -= 8; };
  if (d.bars > 4) { btn('room.mel.half1', 96, { cmd: 'room.melody.half', args: { h: 1 }, label: 'BARS 5-8', on: d.half === 1, col: 'amber' }); btn('room.mel.half0', 96, { cmd: 'room.melody.half', args: { h: 0 }, label: 'BARS 1-4', on: d.half === 0, col: 'amber' }); rx -= 12; }
  if (U.room.won && !U.room.finished) { const nw = 240; rx -= nw; K.button('room.mel.next', rx, tb - 4, nw, 34, { cmd: 'room.next', label: U.room.step >= spec.lesson.length - 1 ? 'FINISH' : 'NEXT', icon: 'right', font: 'title', primary: true }); rx -= 16; } // (heard: it goes round until you press it)
  btn('room.mel.longer', 92, { cmd: 'room.melody.len', args: { d: 1 }, label: 'LONGER' });
  btn('room.mel.shorter', 92, { cmd: 'room.melody.len', args: { d: -1 }, label: 'SHORTER' });
  btn('room.mel.clear', 80, { cmd: 'room.melody.clear', label: 'CLEAR' });
  const facts = d.key + (d.minor ? ' MINOR' : ' MAJOR') + ' · ' + d.bedName + (d.range ? ' · RANGE ' + d.range.words : '');
  K.elide('room.mel.facts', x + 20, tb + bh / 2, rx - x - 28, facts, 'g11', 'ui');
  // the grid
  const lw = 58, gx = x + 20 + lw, gy = tb + bh + 26, cells = 4 * CPB, cw = Math.floor((w - 40 - lw) / cells), gw = cw * cells;
  const rows = /** @type {any[]} */ (d.rows), rh = Math.max(14, Math.min(34, Math.floor((by - 14 - gy) / rows.length))), gh = rh * rows.length;
  const s0 = d.half * 4 * BAR, X = (/** @type {number} */ s) => gx + (s - s0) / CELL * cw, rowOf = (/** @type {number} */ n) => rows.findIndex(r => r.n === n);
  const over = K.mouse.x >= gx && K.mouse.x < gx + gw && K.mouse.y >= gy && K.mouse.y < gy + gh;
  const overBar = over ? Math.floor((K.mouse.x - gx) / cw / CPB) : -1, playBar = d.play >= s0 && d.play < s0 + 4 * BAR ? Math.floor((d.play - s0) / BAR) : -1;
  for (let b = 0; b < 4; ++b) {
    const gb = d.half * 4 + b, ch = d.chords[gb], bx = gx + b * CPB * cw, lit = b === playBar || b === overBar;
    // over the bar: its number and its chord, as a numeral and a name
    K.elide('room.mel.bar' + b, bx + 4, gy - 16, 40, String(gb + 1), 'g8', 'small');
    if (ch) K.elide('room.mel.chord' + b, bx + 24, gy - 16, CPB * cw - 30, ch.num + '  ' + ch.name, lit ? 'plus' : 'white', 'title');
    rows.forEach((r, i) => {
      const tone = ch && ch.pcs.includes(r.n % 12), ry = gy + i * rh;
      for (let k = 0; k < CPB; ++k) G.fill(bx + k * cw + 1, ry + 1, cw - 2, rh - 2, tone ? (lit ? 'plusDk' : 'g5') : k % 2 ? 'g1' : 'g2');
    });
    G.fill(bx, gy - 4, 2, gh + 4, 'g8'); // (the bar line)
    G.fill(bx + 4 * cw, gy, 1, gh, 'g6'); // (beat 3, the other strong beat)
  }
  G.fill(gx + gw, gy - 4, 2, gh + 4, 'g8');
  // the rows' names, the home note amber with a line under its row; the range as a bar beside them
  rows.forEach((r, i) => { const ry = gy + i * rh;
    K.elide('room.mel.row' + i, x + 20, ry + rh / 2, lw - 10, r.name, r.home ? 'amber' : 'g10', rh >= 22 ? 'title' : 'ui');
    if (r.home) G.fill(gx, ry + rh - 1, gw, 1, 'amber'); });
  if (d.range) { const a = rowOf(d.range.hi), b = rowOf(d.range.lo); if (a >= 0 && b >= 0) G.fill(x + 12, gy + a * rh + 3, 4, (b - a + 1) * rh - 6, 'mB'); }
  // the motif's outline where the step asks for it again: bar 1's notes, framed, in bar 2 (from its first note) or bar 3
  const motif = /** @type {any[]} */ (d.motif), ghostBar = d.what === 'repeat' ? 1 : d.what === 'vary' ? 2 : -1;
  if (ghostBar >= 0 && motif.length && d.half === 0) {
    const first = d.notes.find((/** @type {any} */ q) => q.s >= ghostBar * BAR && q.s < (ghostBar + 1) * BAR), shift = d.what === 'repeat' && first ? rowOf(first.n) - rowOf(motif[0].n) : 0;
    for (const q of motif) { const i = rowOf(q.n) + shift; if (i < 0 || i >= rows.length) continue; G.frame(X(q.s + ghostBar * BAR) + 2, gy + i * rh + 2, q.l / CELL * cw - 4, rh - 4, 'mG', 2); }
  }
  // the notes: the motif and its returns amber, the rest paper; on a strong beat a dot, green on the chord, red off it
  const motifBars = new Set([0, ...d.motifs].filter(b => d.motifs.length || ['motif', 'land', 'repeat'].includes(d.what)));
  for (const q of /** @type {any[]} */ (d.notes)) {
    if (q.s < s0 || q.s >= s0 + 4 * BAR) continue;
    const i = rowOf(q.n); if (i < 0) continue;
    const nx = X(q.s), nw = Math.min(q.l, s0 + 4 * BAR - q.s) / CELL * cw, ny = gy + i * rh, mb = motifBars.has(Math.floor(q.s / BAR));
    G.fill(nx + 2, ny + 2, nw - 4, rh - 4, mb ? 'amber' : 'paper');
    if (q.s === d.sel) G.frame(nx + 1, ny + 1, nw - 2, rh - 2, 'white', 2);
    if (q.s % 8 === 0) G.fill(nx + 5, ny + rh / 2 - 3, 6, 6, d.chordTone(q.n, q.s) ? 'plusDk' : 'rec');
  }
  // the motif bracketed over the bars where it is said
  for (const b of motifBars) { const vb = b - d.half * 4; if (vb < 0 || vb > 3) continue; const bx = gx + vb * CPB * cw;
    G.fill(bx + 6, gy - 5, CPB * cw - 12, 2, 'amber'); K.elide('room.mel.motif' + b, bx + CPB * cw - 70, gy - 16, 64, 'MOTIF', 'amber', 'small', 'right'); }
  // the tune's line over its notes, and its one peak; the leaps lit on the step about them
  const pts = /** @type {any[]} */ (d.notes).filter(q => q.s >= s0 && q.s < s0 + 4 * BAR && rowOf(q.n) >= 0);
  const big = ['leap', 'shape'].includes(d.what);
  pts.forEach((q, i) => { if (!i) return; const p = pts[i - 1], dp = Math.abs(q.dp - p.dp);
    const col = d.what === 'leap' && dp >= 3 ? 'amber' : big ? 'white' : 'g8';
    G.line(X(p.s) + cw / 2, gy + rowOf(p.n) * rh + rh / 2, X(q.s) + cw / 2, gy + rowOf(q.n) * rh + rh / 2, col, big ? 3 : 1); });
  if (d.peak && d.peak.s >= s0 && d.peak.s < s0 + 4 * BAR && ['shape', 'breathe', 'eight', 'bed', 'minor', 'leap'].includes(d.what)) {
    const i = rowOf(d.peak.n), px = X(d.peak.s); G.frame(px - 1, gy + i * rh - 1, d.peak.l / CELL * cw + 2, rh + 2, d.tops === 1 ? 'plus' : 'rec', 2);
    K.elide('room.mel.peak', px, gy + i * rh - 9, 80, d.tops === 1 ? 'PEAK' : 'PEAK ×' + d.tops, d.tops === 1 ? 'plus' : 'rec', 'small'); }
  // a breath before each phrase, on the step about it: the rest marked green, or red where the phrase starts with none
  if (d.what === 'breathe' || d.what === 'eight') for (const b of /** @type {any[]} */ (d.breaths)) { if (b.s < s0 || b.s >= s0 + 4 * BAR) continue;
    const bx = X(b.s); G.fill(bx - 3, gy, 3, gh, b.ok ? 'plus' : 'rec'); K.elide('room.mel.breath' + b.s, bx - 60, gy + gh + 9, 58, b.ok ? 'BREATH' : 'NO REST', b.ok ? 'plus' : 'rec', 'small', 'right'); }
  // the playhead, and where a tap or a drag would put a note
  if (d.play >= s0 && d.play < s0 + 4 * BAR) G.fill(X(d.play), gy, 2, gh, 'white');
  const at = (/** @type {number} */ mx, /** @type {number} */ my) => ({ k: Math.max(0, Math.min(cells - 1, Math.floor((mx - gx) / cw))), i: Math.max(0, Math.min(rows.length - 1, Math.floor((my - gy) / rh))) });
  if (!live) return;
  const dr = /** @type {any} */ (K.drag);
  if (dr && K.isDrag('room.mel.grid') && dr.moved) { const a = at(dr.x0, dr.y0), b = at(K.mouse.x, K.mouse.y), k0 = Math.min(a.k, b.k), k1 = Math.max(a.k, b.k);
    G.frame(gx + k0 * cw + 1, gy + a.i * rh + 1, (k1 - k0 + 1) * cw - 2, rh - 2, 'white', 2); }
  else if (over) { const a = at(K.mouse.x, K.mouse.y); G.frame(gx + a.k * cw + 1, gy + a.i * rh + 1, cw - 2, rh - 2, 'white'); }
  K.region(gx, gy, gw, gh, { id: 'room.mel.grid', cursor: 'hand', cmd: 'room.melody.tap', tip: 'Tap for a note, drag along a row for a longer one, tap a note to take it out',
    up: (mx, my, dd) => { if (!dd) return; const a = at(dd.x0, dd.y0), b = at(mx, my), k0 = dd.moved ? Math.min(a.k, b.k) : a.k, k1 = dd.moved ? Math.max(a.k, b.k) : a.k;
      C.exec('room.melody.tap', Object.assign({ s: s0 + k0 * CELL, n: rows[a.i].n }, dd.moved && k1 > k0 ? { l: (k1 - k0 + 1) * CELL } : {})); } });
}

V.roomViews = Object.assign(V.roomViews || {}, { melody });
})();
